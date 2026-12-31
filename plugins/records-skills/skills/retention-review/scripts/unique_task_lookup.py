#!/usr/bin/env python3
"""중앙행정기관 고유업무 보존기간 대조: 기관 기록관리기준표의 고유 단위과제를 국가기록원 「중앙행정기관 기록물 보존기간 준칙」(2021)의
같은 기관 고유업무 단위과제(30년 이상 책정 대상)와 이름으로 맞춰 보고, 기준표의 보존기간이 준칙보다 짧으면 표시한다.

근거: 국가기록원 기록관리 자료실 > 기록물분류기준 > 보존기간 책정기준 「중앙행정기관 기록물 보존기간 준칙(2021년)」(고유, 시행 2021. 1. 1.,
      2026-11-20 내려받아 표 741개에서 추출) → assets/common/central_unique_2021.csv(44개 기관, 단위과제 4,128개: 영구 2,427·30년 939·준영구 752)
      --edition 2012: 「(2012년판) 중앙행정기관(소속기관포함) 기록물 보존기간 준칙」(시행 2012. 1. 1., 표 693개)
      → assets/common/central_unique_2012.csv(41개 기관, 4,141과제: 영구 2,428·30년 858·준영구 821·34 빈칸)
      두 판을 같은 기관·과제명으로 맞추면 2,868과제 중 96과제가 바뀜(준영구→30년 61건 등 — 바뀐 사유는 2021 준칙 원문의 책정 사유를 본다)
      준칙 적용범위: 기관 고유기능 단위과제. 공통기능은 공통업무 보존기간 준칙을 따르고, 준칙에 없는 과제는 유사 과제의 보존기간을 따르며,
      다른 법령에 특별히 정한 경우는 그 법령을 따른다(준칙 1. 일반사항).
      원자력안전위원회·개인정보보호위원회·검찰청·새만금개발청·질병관리청 등은 '추후 제정 예정'으로 빠져 있다.

사용:  python unique_task_lookup.py 기준표.xlsx --org 환경부 -o 산출/고유업무_준칙대조.xlsx
       python unique_task_lookup.py --list-orgs
기준표 열(머리글 이름으로 찾음): 단위과제명(단위과제), 보존기간, (선택) 단위과제코드
원칙:  이름 유사도로 후보를 고를 뿐이다. 기관 업무가 바뀌었을 수 있으니(2021 기준) 업무설명을 보고 담당자가 판단한다.
"""
import argparse
import csv
import difflib
import io
import os
import re
import sys
import zipfile

ASSET_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "common")
SOURCE = {"2021": "「중앙행정기관 기록물 보존기간 준칙」(2021. 1. 1. 시행)",
          "2012": "「(2012년판) 중앙행정기관(소속기관포함) 기록물 보존기간 준칙」(2012. 1. 1. 시행)"}
RANK = {"영구": 9, "준영구": 8, "30년": 7, "20년": 6, "10년": 5, "5년": 4, "3년": 3, "1년": 2}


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
    return re.sub(r"[\s·ㆍ,()（）\-/]|및|등|관련|업무|관리$|운영$", "", s or "")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("table", nargs="?")
    ap.add_argument("--org", help="준칙의 기관명(예: 환경부). --list-orgs로 확인")
    ap.add_argument("--list-orgs", action="store_true")
    ap.add_argument("--edition", choices=["2021", "2012"], default="2021",
                    help="준칙 판(기본 2021). 2012~2020 생산 기록물이나 옛 부처명(교육과학기술부·국토해양부 등)은 2012")
    ap.add_argument("--threshold", type=float, default=0.8, help="이름 유사도 기준(기본 0.8)")
    ap.add_argument("-o", "--out", default="산출/고유업무_준칙대조.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    with open(os.path.join(ASSET_DIR, f"central_unique_{a.edition}.csv"), encoding="utf-8-sig") as f:
        crit = list(csv.DictReader(f))
    orgs = sorted({c["기관"] for c in crit})
    if a.list_orgs or not a.table:
        print(f"준칙({a.edition}) 기관 {len(orgs)}곳: " + ", ".join(orgs))
        return 0
    org = next((o for o in orgs if a.org and re.sub(r"\s", "", a.org) in re.sub(r"\s", "", o)), None)
    if not org:
        print(f"입력 오류: --org '{a.org}'가 준칙 기관 목록에 없습니다. --list-orgs로 확인하세요.", file=sys.stderr)
        return 2
    mine = [c for c in crit if c["기관"] == org]
    if a.table.lower().endswith((".xlsx", ".xlsm")):
        from openpyxl import load_workbook
        rows = [["" if v is None else str(v).strip() for v in r] for r in load_workbook(a.table, read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True)]
    else:
        rows = list(csv.reader(open_in(a.table)))
    hi = max(range(min(10, len(rows))), key=lambda i: sum(bool(c) for c in rows[i]))
    head = [re.sub(r"\s", "", h) for h in rows[hi]]
    find = lambda *ns: next((head.index(n) for n in ns if n in head), None)
    ni, pi, ci = find("단위과제명", "단위과제"), find("보존기간"), find("단위과제코드", "코드", "단위과제번호")
    if ni is None or pi is None:
        print("입력 오류: 단위과제명·보존기간 열이 필요합니다.", file=sys.stderr)
        return 2
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "대조"
    ws.append(["원본 행", "단위과제코드", "단위과제명", "보존기간", "준칙 코드", "준칙 단위과제", "준칙 보존기간", "근거(별표 1)", "유사도", "판정"])
    matched, short = set(), 0
    for n, r in enumerate(rows[hi + 1:], hi + 2):
        if not any(r):
            continue
        name, per = r[ni] if ni < len(r) else "", re.sub(r"\s", "", r[pi] if pi < len(r) else "")
        if not name:
            continue
        k = key(name)
        best, score = None, 0.0
        for c in mine:
            sc = 1.0 if key(c["단위과제"]) == k else difflib.SequenceMatcher(None, k, key(c["단위과제"])).ratio()
            if sc > score:
                best, score = c, sc
        if not best or score < a.threshold:
            continue
        matched.add(best["코드"] + best["단위과제"])
        judge = "같음"
        if per in RANK and best["보존기간"] in RANK and RANK[per] < RANK[best["보존기간"]]:
            judge = f"기준표({per})가 준칙({best['보존기간']})보다 짧음 — 책정 사유 확인"
            short += 1
        elif per != best["보존기간"]:
            judge = "준칙과 다름(더 길거나 표기 다름)"
        ws.append([n, r[ci] if ci is not None and ci < len(r) else "", name, per, best["코드"], best["단위과제"], best["보존기간"], best["근거"], f"{score:.2f}", judge])
    miss = wb.create_sheet("준칙에만 있는 과제")
    miss.append(["준칙 코드", "중기능", "단위과제", "보존기간", "근거", "설명"])
    for c in mine:
        if c["코드"] + c["단위과제"] not in matched:
            miss.append([c["코드"], c["중기능"], c["단위과제"], c["보존기간"], c["근거"], c["설명"][:200]])
    s = wb.create_sheet("요약")
    for row in (["기관", org], ["준칙 단위과제", len(mine)], ["기준표와 맞춘 과제", len(matched)], ["준칙보다 짧은 과제", short],
                ["근거", f"국가기록원 {SOURCE[a.edition]} — 30년 이상 책정 고유업무"],
                ["주의", f"{a.edition}년 기준이므로 그 뒤 직제·업무 변경을 반영하지 않았다. '준칙에만 있는 과제'는 기준표에 빠졌는지, 이름이 달라 못 맞췄는지 확인한다."]):
        s.append(row)
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"{org}: 준칙 {len(mine)}과제 · 맞춤 {len(matched)} · 준칙보다 짧음 {short} → {a.out}")
    return 1 if short else 0


if __name__ == "__main__":
    sys.exit(main())
