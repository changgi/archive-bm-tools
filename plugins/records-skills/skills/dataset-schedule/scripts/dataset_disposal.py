#!/usr/bin/env python3
"""행정정보 데이터세트 평가·폐기 준비 — 관리기준표의 단위기능별 보존기간·기산일·처분제약으로 보존기간이 끝난 데이터 영역을 찾아
평가심의 상정 목록(영역별)과 폐기 결과 기록부를 만들고, 운영부서가 검증할 건수 확인 SQL을 적는다.

근거: 국가기록원 「행정정보데이터세트 기록관리 실행매뉴얼(지침종합)」(2020. 9.)
  3.3 평가 — 처분제약에 따른 보류기간과 보존기간이 모두 지난 뒤 평가심의에 상정, 데이터의 영역별(볼륨·범위·건수)로 상정
           영역별 삭제는 운영부서가 기술 검토로 전체 시스템 영향이 없음을 사전 검증
  3.4 삭제 — 폐기가 확정되면 삭제하고 결과를 기록화: 단위기능·범위·폐기량·폐기방식·폐기일시. 시스템 안은 시스템에서, 별도 스토리지·매체는 각각 파기
           삭제 SQL은 기관이 시스템에 맞게 자체 작성하고 유지보수와 충분히 검토(삭제지원 도구는 국가기록원 제공)
  1.2 관리대상 선정·관리기준표·평가심의 없이 운영부서가 임의로 삭제(백업 후 삭제 포함)하면 '기록물 무단 폐기'에 해당할 수 있음
  공공기록물법 시행령 제25조⑥·제26조·제43조(평가), NAK 35:2020

입력: 단위기능 목록(xlsx·csv) — 열: 단위기능(명), 테이블(쉼표로 여럿), 기산일컬럼, 보존기간, 처분제약(년, 소송·감사 등 보류), 연도별건수(예 '2014:1200;2015:980', 있으면)
결과: xlsx — 평가 상정 목록 · 평가심의서(영역별) · 폐기 결과 기록부(빈 칸) · 확인용 SQL(SELECT COUNT, DELETE는 주석) · 기준
이 스크립트는 DB에 접속하지 않고, 아무것도 지우지 않는다.

예) python dataset_disposal.py 단위기능.xlsx --system "가상민원시스템" --today 2026-11-21 -o 산출/데이터세트_평가.xlsx
"""
import argparse
import csv
import datetime as dt
import io
import os
import re
import sys
import zipfile

ALIAS = {"기능": ["단위기능", "단위기능명", "업무기능"], "테이블": ["테이블", "테이블명", "대상테이블"], "컬럼": ["기산일컬럼", "기산일 컬럼", "기산일"],
         "보존": ["보존기간"], "제약": ["처분제약", "처분제약(년)", "보류기간"], "건수": ["연도별건수", "연도별 건수", "건수"]}
YEARS = {"1년": 1, "3년": 3, "5년": 5, "10년": 10, "30년": 30, "준영구": None, "영구": None}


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


def load(path):
    if path.lower().endswith((".xlsx", ".xlsm")):
        import openpyxl
        rows = [["" if v is None else str(v).strip() for v in r] for r in openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True)]
    else:
        rows = [[c.strip() for c in r] for r in csv.reader(open_in(path))]
    names = {n for v in ALIAS.values() for n in v}
    hi = next((i for i, r in enumerate(rows[:10]) if sum(c in names for c in r) >= 2), 0)
    if not any(str(c or "").strip() for r in rows for c in r):
        print(f"입력 오류: {path} — 내용이 없습니다(빈 파일이거나 빈 시트).", file=sys.stderr)
        raise SystemExit(2)
    head = rows[hi]
    idx = {k: head.index(n) for k, al in ALIAS.items() for n in al if n in head}
    return [{k: (r[i] if i < len(r) else "") for k, i in idx.items()} for r in rows[hi + 1:] if any(r)]


def main() -> int:
    ap = argparse.ArgumentParser(description="행정정보 데이터세트 평가·폐기 준비(실행매뉴얼 2020 3.3·3.4)")
    ap.add_argument("listing")
    ap.add_argument("--system", default="")
    ap.add_argument("--today")
    ap.add_argument("-o", "--out", default="산출/데이터세트_평가.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    today = dt.date.fromisoformat(a.today) if a.today else dt.date.today()
    items = load(a.listing)
    if not items or "기능" not in items[0]:
        print("입력 오류: '단위기능' 열이 필요합니다.", file=sys.stderr)
        return 2
    import openpyxl
    from openpyxl.styles import Font, PatternFill
    fill = PatternFill("solid", fgColor="FFF4CC")
    wb = openpyxl.Workbook()
    ls = wb.active
    ls.title = "평가 상정 목록"
    ls.append(["단위기능", "테이블", "보존기간", "처분제약(년)", "평가 상정 가능한 기산연도(이하)", "대상 건수(연도별 합)", "확인할 것"])
    ev = wb.create_sheet("평가심의서(영역별)")
    ev.append(["연번", "시스템", "단위기능", "데이터 영역(범위)", "건수·볼륨", "보존기간", "기산일 기준", "처분제약", "처리과(운영부서) 의견(채움)",
               "시스템 영향도 검토(채움)", "기록물관리전문요원 의견(채움)", "평가심의회 결과(채움)"])
    sq = wb.create_sheet("확인용 SQL")
    sq.append(["단위기능", "테이블", "SQL(운영부서가 영향도 검증 후 사용 — 이 도구는 실행하지 않음)"])
    n_ev = 0
    for x in items:
        fn, tbls = x.get("기능", ""), [t.strip() for t in re.split(r"[,;/]", x.get("테이블", "")) if t.strip()]
        per = next((p for p in YEARS if p in x.get("보존", "")), "")
        hold = int(re.sub(r"\D", "", x.get("제약", "")) or 0)
        col = x.get("컬럼", "")
        notes = []
        if not per:
            notes.append(f"보존기간 '{x.get('보존', '')}' — 7종 중 하나로(관리기준표)")
        if not col:
            notes.append("기산일 컬럼 없음 — 업무가 끝나는 시점의 날짜 컬럼을 관리기준표에 지정")
        last = None
        if per and YEARS[per]:
            # 기산일(다음 해 1. 1.) + 보존기간 + 처분제약 이 지난 연도: 기산연도 Y의 만료 = 1. 1.(Y+1+기간+제약)
            last = today.year - 1 - YEARS[per] - hold
        elif per:
            notes.append(f"{per} — 평가·폐기 대상 아님(이관 협의 대상이면 SIARD 패키지: siard_check.py)")
        counts = {}
        for part in re.split(r"[;\n]", x.get("건수", "")):
            m = re.match(r"\s*(\d{4})\s*[:=]\s*([\d,]+)", part)
            if m:
                counts[int(m[1])] = int(m[2].replace(",", ""))
        due = sum(v for y, v in counts.items() if last is not None and y <= last)
        ls.append([fn, ", ".join(tbls), per, hold, last if last is not None else "", due if counts else "", " · ".join(notes) or "통과"])
        if last is not None and (not counts or due):
            n_ev += 1
            rng = f"{col} < {last + 1}-01-01" if col else f"기산연도 {last}년 이하"
            ev.append([n_ev, a.system, fn, rng, f"{due:,}건" if counts else "(건수 확인)", per, col, f"{hold}년" if hold else "없음", "", "", "", ""])
            for t in tbls or ["(테이블)"]:
                if col:
                    sq.append([fn, t, f"SELECT COUNT(*) FROM {t} WHERE {col} < DATE '{last + 1}-01-01';"])
                    sq.append([fn, t, f"-- (평가심의 폐기 확정·영향도 검증 후) DELETE FROM {t} WHERE {col} < DATE '{last + 1}-01-01';  -- 참조 무결성·첨부 파일 경로 먼저 확인"])
    rec = wb.create_sheet("폐기 결과 기록부")
    rec.append(["연번", "시스템", "단위기능", "폐기 범위", "폐기량(건·볼륨)", "폐기 방식(시스템 기능·삭제지원 도구·매체 파기)", "폐기 일시", "근거(평가심의 결과·문서번호)",
                "실행자(운영부서)", "확인자(기록관)", "별도 스토리지·백업 매체 처리"])
    gd = wb.create_sheet("기준")
    for row in [("평가 시점", "처분제약(소송·감사 등) 보류기간과 보존기간이 모두 지난 뒤 — 기산연도 Y의 만료는 Y+1년 1월 1일 + 보존기간 + 처분제약"),
                ("상정 단위", "데이터의 영역별(볼륨·범위·건수). 영역 삭제가 시스템 전체에 영향이 없는지 운영부서가 먼저 기술 검토"),
                ("폐기 기록화", "단위기능·범위·폐기량·폐기방식·폐기일시를 남김. 시스템 안은 시스템에서, 별도 스토리지·백업 매체도 각각 파기"),
                ("무단 폐기", "관리대상 선정·관리기준표·평가심의 없이 운영부서가 임의로 삭제(백업 후 삭제 포함)하면 기록물 무단 폐기에 해당할 수 있음"),
                ("SQL", "확인용 SELECT만 제안. DELETE는 주석으로만 두며 기관이 시스템에 맞게 작성·검증(국가기록원 삭제지원 도구 사용 가능)"),
                ("근거", "행정정보데이터세트 기록관리 실행매뉴얼(지침종합, 2020. 9.) 3.3·3.4·4.1, 시행령 제25조⑥·제43조, NAK 35:2020")]:
        gd.append(row)
    for sh in wb.worksheets:
        for c in sh[1]:
            c.font = Font(bold=True)
    for r in ev.iter_rows(min_row=2, min_col=9, max_col=12):
        for c in r:
            c.fill = fill
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"단위기능 {len(items)} · 평가 상정 영역 {n_ev} → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
