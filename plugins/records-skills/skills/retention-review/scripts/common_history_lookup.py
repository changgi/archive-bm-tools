#!/usr/bin/env python3
"""옛 공통업무 단위과제 → 지금 공통업무 준칙 이어 찾기(개정 이력 대조).

  common_history_lookup.py 목록.xlsx [--edition 2008|2022] -o 산출/공통업무_이력대조.xlsx

목록(기준표나 철 목록)의 단위과제명을 옛 공통업무 보존기간표에서 찾고, 그 과제가 지금 어느 공통업무 단위과제로
이어졌는지(통합·명칭 변경·폐지·보존기간 조정)와 지금 보존기간을 보여 준다. 목록 보존기간이 옛 기준이나 지금 기준보다
짧으면 표시한다.

근거(국가기록원 기록관리 자료실 > 기록물분류기준 > 보존기간 책정기준, 2026-11-20 내려받음)
  - 「처리과공통업무 보존기간표(2008년)」 20과제·「기관공통업무 보존기간표(2008년)」 386과제(엑셀, 개정구분·개정결과 열 포함)
    → 개정결과의 분류번호(ATG·ANG)를 지금 「중앙행정기관 공통업무 보존기간 준칙(2022)」 과제로 연결
  - 「지방자치단체 처리과공통업무 보존기간표(2022년)」 14과제·「기관공통업무 보존기간표(2022년)」 190과제(HWPX)
    → 이름으로 지금 「지방자치단체 공통업무 보존기간 준칙」(2025) 과제와 연결
  → assets/common/common_task_history.csv(610행), 지금 기준은 assets/common/common_task_criteria.csv
"""
import argparse
import csv
import difflib
import io
import os
import re
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
HIST = os.path.join(HERE, "..", "assets", "common", "common_task_history.csv")
CUR = os.path.join(HERE, "..", "assets", "common", "common_task_criteria.csv")
RANK = {"영구": 9, "준영구": 8, "30년": 7, "20년": 6, "10년": 5, "5년": 4, "3년": 3, "2년": 2.5, "1년": 2}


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


def key(s):
    s = re.sub(r"^\((?:기관|처리과)공통\)\s*", "", s or "")
    return re.sub(r"[\s·ㆍ,()（）\-/]|및|관리$|업무$", "", s)


def load(path):
    with open(path, encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def main() -> int:
    ap = argparse.ArgumentParser(description="옛 공통업무 단위과제의 개정 이력과 지금 보존기간")
    ap.add_argument("list")
    ap.add_argument("--edition", choices=["2008", "2022"], help="옛 판 한정(기본: 둘 다)")
    ap.add_argument("--threshold", type=float, default=0.85)
    ap.add_argument("-o", "--out", default="산출/공통업무_이력대조.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    hist = [h for h in load(HIST) if not a.edition or h["판"].startswith(a.edition)]
    cur = load(CUR)
    by_code = {c["분류번호"]: c for c in cur}
    local = [c for c in cur if c["기관유형"] == "지방자치단체"]
    if a.list.lower().endswith((".xlsx", ".xlsm")):
        from openpyxl import load_workbook
        rows = [["" if v is None else str(v).strip() for v in r] for r in load_workbook(a.list, read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True)]
    else:
        rows = list(csv.reader(open_in(a.list)))
    hi = max(range(min(10, len(rows))), key=lambda i: sum(bool(c) for c in rows[i]))
    head = [re.sub(r"\s", "", h) for h in rows[hi]]
    find = lambda *ns: next((head.index(n) for n in ns if n in head), None)
    ni, pi = find("단위과제명", "단위과제", "단위업무명"), find("보존기간", "현보존기간")
    if ni is None:
        print("입력 오류: 단위과제명 열이 필요합니다.", file=sys.stderr)
        return 2
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "대조"
    ws.append(["원본 행", "단위과제명", "목록 보존기간", "옛 판", "옛 단위과제", "옛 보존기간", "개정구분", "개정결과",
               "지금 단위과제", "지금 보존기간", "유사도", "판정"])
    flagged = 0
    for n, r in enumerate(rows[hi + 1:], hi + 2):
        name = r[ni].strip() if ni < len(r) else ""
        if not name:
            continue
        per = re.sub(r"\s", "", r[pi]) if pi is not None and pi < len(r) else ""
        k = key(name)
        best, score = None, 0.0
        for h in hist:
            sc = 1.0 if key(h["단위과제명"]) == k else difflib.SequenceMatcher(None, k, key(h["단위과제명"])).ratio()
            if sc > score:
                best, score = h, sc
        if not best or score < a.threshold:
            continue
        nows = [by_code[c] for c in best["후속 분류번호"].split(",") if c and c in by_code]
        if not nows and best["판"].startswith("2022"):
            kk = key(best["단위과제명"])
            nows = [c for c in local if key(c["단위과제명"]) == kk][:1]
        now_name = " / ".join(f"{c['단위과제명']}({c['분류번호']})" for c in nows)
        now_per = max((c["보존기간"] for c in nows if c["보존기간"] in RANK), key=RANK.get, default="")
        notes = []
        if "폐지" == best["개정구분"].strip():
            notes.append("옛 판에서 폐지된 과제 — " + (best["개정내용"][:60] or "지금 과제 없음"))
        if per in RANK:
            if best["보존기간"] in RANK and RANK[per] < RANK[best["보존기간"]]:
                notes.append(f"목록({per})이 옛 기준({best['보존기간']})보다 짧음")
            if now_per and RANK[per] < RANK[now_per]:
                notes.append(f"목록({per})이 지금 기준({now_per})보다 짧음")
        if notes and any("짧음" in x for x in notes):
            flagged += 1
        ws.append([n, name, per, best["판"], best["단위과제명"], best["보존기간"], best["개정구분"], best["개정결과"],
                   now_name, now_per, f"{score:.2f}", " · ".join(notes) or "같은 흐름"])
    s = wb.create_sheet("근거")
    for row in (["2008 판", "처리과공통업무·기관공통업무 보존기간표(2008년, 시행 2008. 1. 1.) — 개정결과 분류번호로 지금 중앙 공통업무 준칙(2022)에 연결"],
                ["2022 판", "지방자치단체 처리과·기관공통업무 보존기간표(2022년, 시행 2022. 12. 8.) — 이름으로 지금 지방자치단체 공통업무 준칙(2025)에 연결"],
                ["주의", "이름 유사도로 후보를 고를 뿐이다. 통합된 과제는 지금 과제의 업무설명을 보고 담당자가 판단한다."]):
        s.append(row)
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"맞춘 과제 {ws.max_row - 1} · 확인 필요 {flagged} → {a.out}")
    return 1 if flagged else 0


if __name__ == "__main__":
    sys.exit(main())
