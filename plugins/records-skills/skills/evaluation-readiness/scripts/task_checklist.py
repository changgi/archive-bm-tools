#!/usr/bin/env python3
"""기록관리 수행업무 점검표: 「2026년 기록물관리 지침」의 <참고> 처리과 기록관리 수행업무 리스트(28개)·기록관 기록관리 수행업무 리스트(24개)를
수행 여부(O·X) 칸이 있는 엑셀로 만들고, 채운 결과로 수행률과 미수행 항목·그 일을 돕는 킷 스킬을 정리한다.

사용:  python task_checklist.py --role 처리과|기록관|전체 [--org 기관·부서명] -o 산출/수행업무_점검표.xlsx
       python task_checklist.py --results 채운_점검표.xlsx -o 산출/수행업무_결과.xlsx
근거:  국가기록원 「2026년 기록물관리 지침」 제2장·제3장 <참고> 수행업무 리스트(2026-11-20 내려받아 확인, assets/guideline2026_tasklist.csv).
       --kind 공공기관: 「2026년 공공기관 기록물관리 지침」 처리과 수행업무 체크리스트(예시) 28·기록관 21(처리과 1-1 기록물관리책임자 지정 포함)
       --kind 대학: 「2026년 대학 기록물관리 지침」 처리과 27·기록관 18 (국가기록원 표준·지침·매뉴얼 > 지침 탭, 2026-11-21 받음)
       법령이 바뀐 항목은 '비고'에 적었다(예: 처리과 3-5 이관시기 연장 — 2027. 1. 1. 시행 시행령 제32조①).
"""
import argparse
import csv
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = {"일반": "guideline2026_tasklist.csv", "공공기관": "public2026_tasklist.csv", "대학": "university2026_tasklist.csv"}
TITLE = {"일반": "「2026년 기록물관리 지침」", "공공기관": "「2026년 공공기관 기록물관리 지침」", "대학": "「2026년 대학 기록물관리 지침」"}


OLD_SHEETS = {".xls": "옛 엑셀(.xls)", ".xlsb": "엑셀 바이너리(.xlsb)", ".cell": "한셀(.cell)", ".ods": "ODS(.ods)"}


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


def load(kind="일반"):
    with open(os.path.join(HERE, "..", "assets", ASSETS[kind]), encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--role", choices=["처리과", "기록관", "전체"], default="전체")
    ap.add_argument("--org", default="")
    ap.add_argument("--kind", choices=list(ASSETS), default="일반",
                    help="지침 종류: 일반(중앙·지자체 등, 처리과 28·기록관 24) / 공공기관(처리과 28·기록관 21) / 대학(처리과 27·기록관 18)")
    ap.add_argument("--results", help="O·X를 채운 점검표(이 스크립트가 만든 것)")
    ap.add_argument("-o", "--out", default="산출/수행업무_점검표.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    import openpyxl
    from openpyxl.styles import Font, PatternFill
    from openpyxl.worksheet.datavalidation import DataValidation
    wb = openpyxl.Workbook()
    if a.results:
        src = openpyxl.load_workbook(a.results, data_only=True)["점검표"]
        rows = [r for r in src.iter_rows(min_row=3, values_only=True) if r and r[2]]
        s = wb.active
        s.title = "요약"
        miss = wb.create_sheet("미수행·미기재")
        miss.append(["대상", "구분", "번호", "수행업무", "수행 여부", "도움 되는 킷 스킬", "비고"])
        stat = {}
        for role, sec, no, txt, ox, skill, note in [list(r) + [None] * (7 - len(r)) for r in rows]:
            v = str(ox or "").strip().upper().replace("○", "O").replace("×", "X")
            st = stat.setdefault(role, [0, 0, 0])
            st[0] += 1
            if v == "O":
                st[1] += 1
            else:
                if v not in ("X", ""):
                    v = f"{v}(확인)"
                st[2] += v == ""
                miss.append([role, sec, no, txt, v or "미기재", skill, note])
        s.append(["대상", "항목 수", "수행(O)", "수행률", "미기재"])
        for role, (n, o, blank) in stat.items():
            s.append([role, n, o, f"{o / n * 100:.0f}%" if n else "", blank])
        s.append([])
        s.append(["근거", "「2026년 기록물관리 지침」 <참고> 수행업무 리스트"])
        os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
        wb.save(a.out)
        todo = miss.max_row - 1
        print(" · ".join(f"{k} {v[1]}/{v[0]}" for k, v in stat.items()) + f" · 미수행·미기재 {todo} → {a.out}")
        return 1 if todo else 0
    items = [r for r in load(a.kind) if a.role == "전체" or r["대상"] == a.role]
    ws = wb.active
    ws.title = "점검표"
    ws.append([f"{a.org} 기록관리 수행업무 점검표 ({TITLE[a.kind]} <참고> 수행업무 리스트)".strip()])
    ws["A1"].font = Font(bold=True, size=12)
    ws.append(["대상", "구분", "번호", "수행업무", "수행 여부(O·X)", "도움 되는 킷 스킬", "비고(법령 변경 등)"])
    for c in ws[2]:
        c.font = Font(bold=True)
    dv = DataValidation(type="list", formula1='"O,X"', allow_blank=True)
    ws.add_data_validation(dv)
    yellow = PatternFill("solid", fgColor="FFF2CC")
    for r in items:
        ws.append([r["대상"], r["구분"], r["번호"], r["수행업무"], "", r["킷 스킬"], r["비고"]])
        dv.add(ws.cell(ws.max_row, 5))
        if r["비고"]:
            ws.cell(ws.max_row, 7).fill = yellow
    for col, w in zip("ABCDEFG", (8, 26, 6, 80, 12, 30, 50)):
        ws.column_dimensions[col].width = w
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"{a.kind} {a.role} {len(items)}개 항목 · 법령 변경 비고 {sum(1 for r in items if r['비고'])} → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
