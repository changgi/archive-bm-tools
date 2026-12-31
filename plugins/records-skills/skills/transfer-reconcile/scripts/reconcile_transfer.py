#!/usr/bin/env python3
"""이관 대조: 이관 목록(엑셀·CSV)과 실제 파일 폴더를 맞대어 빠진 것·남는 것·중복을 보고한다.

사용:  python reconcile_transfer.py 이관목록.xlsx 파일폴더/ [--col 파일명] [--key-col 관리번호] -o 산출/이관대조.xlsx
       --col  : 목록에서 파일 이름(또는 상대 경로)이 든 열. 확장자는 무시하고 비교할 수 있다(--ignore-ext).
       --header-row : 머리글이 몇 번째 행인지(기본 자동: '관리번호'나 '파일명'이 든 첫 행)
원칙:  폴더는 읽기만 한다. 결과는 새 엑셀 한 개(요약·불일치 두 장).
종료:  0 일치 · 1 불일치 있음 · 2 입력 오류
"""
import argparse
import collections
import csv
import io
import os
import re
import sys
import unicodedata
import zipfile

HEAD_HINTS = ("관리번호", "파일명", "철관리번호", "기록물건등록번호", "전자파일명")


OLD_SHEETS = {".xls": "옛 엑셀(.xls)", ".xlsb": "엑셀 바이너리(.xlsb)", ".cell": "한셀(.cell)", ".ods": "ODS(.ods)"}


def note_other_sheets(a, skip=("out", "outdir"), known=()):
    """표는 첫 시트만 읽는다. 내용이 있는 시트가 더 있으면(부서별로 나눈 목록 등) 읽지 않았다고 알린다.
    known: 이 이름의 시트가 있으면 그것을 골라 읽는 스크립트(앞 단계 결과 파일)라 알리지 않는다."""
    for k, v in vars(a).items():
        for x in (v if isinstance(v, (list, tuple)) else [v]):
            if k in skip or not (isinstance(x, str) and x.lower().endswith((".xlsx", ".xlsm")) and os.path.isfile(x)):
                continue
            try:
                with zipfile.ZipFile(x) as z:
                    full = [n for n in z.namelist() if re.match(r"xl/worksheets/[^/]+\.xml$", n) and b"<row" in z.open(n).read(65536)]
                    names = re.findall(r'<sheet [^>]*?name="([^"]*)"', z.read("xl/workbook.xml").decode("utf-8", "replace"))
            except (OSError, KeyError, zipfile.BadZipFile):
                continue
            if len(full) > 1 and not set(known) & set(names):
                print(f"주의: {x} — 첫 시트 '{names[0] if names else ''}'만 읽었습니다. 내용이 있는 시트가 {len(full)}개입니다"
                      f"({', '.join(names[:8])}). 나머지는 점검하지 않았으니 한 시트로 합치거나 따로 저장해 돌리세요.", file=sys.stderr)


def refuse_old_sheet(a):
    """표 입력을 열기 전에 확인한다 — openpyxl 은 .xlsx(zip)만 읽는다. 아니면 입력 오류(2)로 까닭을 알린다.
    · .xls·.cell·.xlsb·.ods 확장자
    · 이름은 .xlsx 인데 zip 이 아님: 암호 건 엑셀(OLE 머리 D0CF11E0) 또는 문서보안(DRM)으로 잠긴 파일
    · 표를 .xlsx 로만 받는 스크립트에 .csv 등을 준 경우(openpyxl InvalidFileException)"""
    say = lambda x, why: (print(f"입력 오류: {x} — {why} "
                                "엑셀·한셀에서 '다른 이름으로 저장 → Excel 통합 문서(.xlsx)'로 저장해 그 파일을 주세요.", file=sys.stderr),
                          sys.exit(2))
    for k, v in vars(a).items():
        for x in (v if isinstance(v, (list, tuple)) else [v]):
            if not (isinstance(x, str) and os.path.isfile(x)):
                continue
            ext = os.path.splitext(x)[1].lower()
            if ext in OLD_SHEETS:
                say(x, f"{OLD_SHEETS[ext]} 파일은 읽지 못합니다.")
            if ext in (".xlsx", ".xlsm"):
                with open(x, "rb") as f:
                    head = f.read(8)
                if head[:4] != b"PK\x03\x04" and head:
                    say(x, "암호가 걸린 엑셀(또는 이름만 바꾼 옛 .xls)이라 열 수 없습니다. 암호를 풀고"
                        if head.startswith(b"\xd0\xcf\x11\xe0") else
                        "문서보안(DRM)으로 잠겼거나 .xlsx 가 아닌 파일이라 열 수 없습니다. DRM 을 해제하고")
    note_other_sheets(a)
    hook = sys.excepthook

    def _sheet_hook(t, e, tb):
        if t.__name__ == "InvalidFileException":  # openpyxl: 지원하지 않는 형식(.csv 등)
            print(f"입력 오류: 이 스크립트는 표를 .xlsx 로만 받습니다 — {e}", file=sys.stderr)
            sys.exit(2)
        hook(t, e, tb)
    sys.excepthook = _sheet_hook


def keep_text_cells(own_formulas=False):
    """openpyxl 은 '='로 시작하는 글자를 수식으로 저장한다. 기록물 제목 '=1+1 계산서'는 #NAME? 으로 깨지고,
    '=HYPERLINK(...)' 는 결과 파일을 연 사람이 누르는 링크가 된다(수식 주입). 저장 직전에 수식 칸을 글자로 되돌린다.
    own_formulas=True 인 스크립트는 자기가 만든 계산식(IF·AND·SUM·ROUND·ROUNDDOWN·ISNUMBER 와 칸 주소·사칙연산,
    따옴표 안 글자)만 수식으로 남긴다."""
    try:
        import openpyxl
    except ImportError:
        return
    if getattr(openpyxl.Workbook.save, "_text_cells", False):
        return
    ok_fn = {"IF", "AND", "SUM", "ROUND", "ROUNDDOWN", "ISNUMBER"}

    def ours(v):
        bare = re.sub(r'"[^"]*"', '""', v[1:])
        return (own_formulas and re.fullmatch(r"[A-Z0-9:+\-*/(),.<>=\s\"$%]*", bare) is not None
                and set(re.findall(r"([A-Z]+)\(", bare)) <= ok_fn)
    from openpyxl.reader.excel import ExcelReader
    read = ExcelReader.read

    def _read(self, *args, **kw):  # 불러온 통합문서에 원래 있던 수식은 그대로 둔다(사용자 서식의 합계 등)
        out = read(self, *args, **kw)
        if not getattr(self, "read_only", False):
            self.wb._own_formulas = {(ws.title, c.coordinate, c.value) for ws in self.wb.worksheets
                                     for c in list(getattr(ws, "_cells", {}).values()) if c.data_type == "f"}
        return out
    ExcelReader.read = _read
    save = openpyxl.Workbook.save

    def _save(self, *args, **kw):
        kept = getattr(self, "_own_formulas", set())
        for ws in self.worksheets:  # 실제로 있는 칸만 본다 — iter_rows 는 서식이 끝 행까지 뻗은 시트에서 100만 행을 훑는다
            for c in list(getattr(ws, "_cells", {}).values()):
                if (c.data_type == "f" and isinstance(c.value, str) and not ours(c.value)
                        and (ws.title, c.coordinate, c.value) not in kept):
                    c.data_type = "s"
        return save(self, *args, **kw)
    _save._text_cells = True
    openpyxl.Workbook.save = _save


def refuse_overwrite(a, out_attr="out"):
    """결과 경로(-o)가 입력으로 받은 파일과 같으면 입력 오류(2)로 멈춘다 — 원본은 읽기만 한다."""
    out = getattr(a, out_attr, None)
    if not isinstance(out, str) or not out:
        return
    o = os.path.normcase(os.path.realpath(out))  # 윈도는 대소문자 구별 없음
    for k, v in vars(a).items():
        if k == out_attr:
            continue
        for x in (v if isinstance(v, (list, tuple)) else [v]):
            if isinstance(x, str) and x and os.path.isfile(x) and os.path.normcase(os.path.realpath(x)) == o:
                print(f"입력 오류: 결과 파일(-o {out})이 입력 파일({x})과 같습니다 — 원본을 덮어쓰지 않습니다. 다른 이름을 주세요.", file=sys.stderr)
                raise SystemExit(2)


def open_in(path):
    """사용자가 준 글 파일(CSV·목록)을 연다. UTF-8(BOM 포함)로 안 읽히면 CP949로 읽는다 —
    한국어 엑셀의 'CSV(쉼표로 분리)' 저장은 CP949다. 둘 다 아니면 입력 오류(2)로 멈춘다."""
    with open(path, "rb") as f:
        b = f.read()
    for enc in ("utf-8-sig", "cp949"):
        try:
            return io.StringIO(b.decode(enc), newline="")
        except UnicodeDecodeError:
            pass
    print(f"입력 오류: {path} — UTF-8도 CP949도 아닌 글자 인코딩입니다. 엑셀에서 'CSV UTF-8(쉼표로 분리)'로 다시 저장하세요.", file=sys.stderr)
    raise SystemExit(2)


def norm(s: str, ignore_ext: bool) -> str:
    s = unicodedata.normalize("NFC", s.strip().replace("\\", "/")).split("/")[-1]
    return os.path.splitext(s)[0].lower() if ignore_ext else s.lower()


def read_rows(path, header_row):
    ext = os.path.splitext(path)[1].lower()
    if ext == ".xlsx":
        import openpyxl
        ws = openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets[0]
        rows = [["" if v is None else str(v).strip() for v in r] for r in ws.iter_rows(values_only=True)]
    else:
        with open_in(path) as f:
            rows = [[c.strip() for c in r] for r in csv.reader(f)]
    if header_row:
        h = header_row - 1
    else:
        h = next((i for i, r in enumerate(rows[:20]) if any(c in HEAD_HINTS for c in r)), 0)
    head = rows[h]
    return h + 1, head, [(h + 2 + i, dict(zip(head, r))) for i, r in enumerate(rows[h + 1:]) if any(r)]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("listfile")
    ap.add_argument("folder")
    ap.add_argument("--col", default="파일명")
    ap.add_argument("--key-col", default="관리번호")
    ap.add_argument("--header-row", type=int)
    ap.add_argument("--ignore-ext", action="store_true")
    ap.add_argument("-o", "--out", default="산출/이관대조.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)

    try:
        hrow, head, rows = read_rows(a.listfile, a.header_row)
    except Exception as e:
        print(f"입력 오류: {e}", file=sys.stderr)
        return 2
    if a.col not in head:
        print(f"입력 오류: '{a.col}' 열이 없습니다. 머리글({hrow}행): {head}", file=sys.stderr)
        return 2

    files = {}
    for root, _, fs in os.walk(a.folder):
        for fn in fs:
            if fn.startswith("."):
                continue
            files.setdefault(norm(fn, a.ignore_ext), []).append(os.path.relpath(os.path.join(root, fn), a.folder))

    listed = collections.defaultdict(list)
    issues = []
    for rownum, r in rows:
        name = r.get(a.col, "")
        key = r.get(a.key_col, "")
        if not name:
            issues.append(("목록 빈칸", rownum, key, "", "파일명 칸이 비어 있음"))
            continue
        listed[norm(name, a.ignore_ext)].append((rownum, key, name))

    for n, items in listed.items():
        if len(items) > 1:
            issues.append(("목록 중복", ", ".join(str(i[0]) for i in items), items[0][1], items[0][2], f"{len(items)}번 등재"))
        if n not in files:
            for rownum, key, name in items:
                issues.append(("파일 없음", rownum, key, name, "목록에는 있으나 폴더에 없음"))
        elif len(files[n]) > 1:
            issues.append(("폴더 중복", items[0][0], items[0][1], items[0][2], " / ".join(files[n])))
    for n, paths in files.items():
        if n not in listed:
            for p in paths:
                issues.append(("목록 누락", "", "", p, "폴더에는 있으나 목록에 없음"))

    import openpyxl
    wb = openpyxl.Workbook()
    s = wb.active
    s.title = "요약"
    counts = collections.Counter(i[0] for i in issues)
    s.append(["항목", "건수"])
    s.append(["목록 행", len(rows)])
    s.append(["폴더 파일", sum(len(v) for v in files.values())])
    for k in ("파일 없음", "목록 누락", "목록 중복", "폴더 중복", "목록 빈칸"):
        s.append([k, counts.get(k, 0)])
    d = wb.create_sheet("불일치")
    d.append(["유형", "목록 행", a.key_col, "파일", "설명"])
    for i in issues:
        d.append(list(i))
    for ws in (s, d):
        ws.column_dimensions["A"].width = 14
    d.column_dimensions["D"].width = 48
    d.column_dimensions["E"].width = 40
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"목록 {len(rows)}행 · 파일 {sum(len(v) for v in files.values())}개 · 불일치 {len(issues)}건 → {a.out}")
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main())
