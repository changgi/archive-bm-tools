#!/usr/bin/env python3
"""문서번호 추출: 기록물 목록의 한 열에서 문서번호를 뽑고, 물결표(~) 범위를 낱개로 펼친다.

  기획행정담당관-351-92~94   →  …-351-92, …-351-93, …-351-94
  총무과-1203~1205          →  총무과-1203, 총무과-1204, 총무과-1205
  총무과-1203~총무과-1205   →  위와 같음
  0089~0091                 →  자릿수(앞자리 0) 보존

사용:  python extract_docno.py 목록.xlsx --col 구기록물문서번호 [--id-col 철관리번호] -o 산출/문서번호.xlsx
산출:  철관리번호 / 문서번호(원문 조각) / 문서번호 전체(펼친 낱개) 3열, 범위가 너무 크면(--max-range) 펼치지 않고 표시
비고:  기존 extract_docno.py를 스킬로 승격하며 재작성한 판. 원본 스크립트가 있으면 결과를 대조할 것.
"""
import argparse
import os
import re
import sys
import zipfile

# 기관·부서명(한글·영문·숫자·괄호) + -숫자 묶음 1~3개
DOCNO = re.compile(r"([가-힣A-Za-z0-9()·]+(?:-\d+){1,3})(?:\s*~\s*((?:[가-힣A-Za-z0-9()·]+-)?(?:\d+-)*\d+))?")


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


def expand(start: str, end: str | None, max_range: int):
    if not end:
        return [start], ""
    head, last = start.rsplit("-", 1)
    end_last = end.rsplit("-", 1)[-1] if "-" in end else end
    if not (last.isdigit() and end_last.isdigit()):
        return [f"{start}~{end}"], "범위 해석 불가"
    a, b = int(last), int(end_last)
    if b < a:
        return [f"{start}~{end}"], "끝 번호가 시작보다 작음"
    if b - a + 1 > max_range:
        return [f"{start}~{end}"], f"범위 {b - a + 1}건 — 펼치지 않음(--max-range {max_range})"
    width = len(last) if last.startswith("0") else 0
    return [f"{head}-{str(n).zfill(width)}" for n in range(a, b + 1)], ""


def extract(cell: str, max_range: int):
    out = []
    for m in DOCNO.finditer(cell or ""):
        nums, note = expand(m.group(1), m.group(2), max_range)
        out.append((m.group(0), nums, note))
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("table")
    ap.add_argument("--col", default="구기록물문서번호")
    ap.add_argument("--id-col", default="철관리번호")
    ap.add_argument("--header-row", type=int, help="머리글 행 번호(기본: --col이 든 첫 행)")
    ap.add_argument("--max-range", type=int, default=500)
    ap.add_argument("-o", "--out", default="산출/문서번호.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)

    import openpyxl
    ws = openpyxl.load_workbook(a.table, read_only=True, data_only=True).worksheets[0]
    rows = [["" if v is None else str(v).strip() for v in r] for r in ws.iter_rows(values_only=True)]
    h = (a.header_row - 1) if a.header_row else next((i for i, r in enumerate(rows[:20]) if a.col in r), None)
    if h is None or a.col not in rows[h]:
        print(f"입력 오류: '{a.col}' 열을 찾지 못했습니다.", file=sys.stderr)
        return 2
    head = rows[h]
    ci, ii = head.index(a.col), (head.index(a.id_col) if a.id_col in head else None)

    wb = openpyxl.Workbook()
    out = wb.active
    out.title = "문서번호"
    out.append([a.id_col, "문서번호", "문서번호 전체", "비고"])
    n_in = n_out = 0
    for r in rows[h + 1:]:
        if ci >= len(r) or not r[ci]:
            continue
        rid = r[ii] if ii is not None and ii < len(r) else ""
        for raw, nums, note in extract(r[ci], a.max_range):
            n_in += 1
            for num in nums:
                out.append([rid, raw, num, note])
                n_out += 1
    for c, w in zip("ABCD", (18, 34, 34, 36)):
        out.column_dimensions[c].width = w
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"문서번호 조각 {n_in}개 → 낱개 {n_out}개 → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
