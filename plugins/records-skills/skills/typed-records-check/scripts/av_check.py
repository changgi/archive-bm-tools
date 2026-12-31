#!/usr/bin/env python3
"""시청각기록물 등록 점검: 등록 목록의 유형·쪽수·내용요약(생산정보)이 국가기록원 지침대로 채워졌는지 본다.

사용:  python av_check.py 시청각등록목록.xlsx [--files 원본폴더/] -o 산출/시청각_점검.xlsx
목록 열(머리글 이름으로 찾음): 등록번호, 제목, 유형(등록구분), 기록물형태, 쪽수, 내용요약, 등록일자, 과제카드명, 공개여부
근거:  공공기록물법 제23조, 시행령 제19조(시청각기록물 생산), 시행규칙 제4조 제3·4호
       국가기록원 「2026년 기록물관리 지침」 시청각기록물 등록:
         유형은 '사진·필름류' 또는 '녹음·동영상류'로 선택해야 기록물형태·내용요약 칸이 생긴다
         등록일자(시행일자)는 촬영일자와 다르므로 내용요약에 생산일자를 반드시 넣는다
         쪽수는 디지털파일이면 파일 개수, 아날로그면 매·롤·점 수
         내용요약에는 생산일자, 주요내용, 장소, 주요 인물 성명·직위(및 위치정보)를 넣는다
         동영상은 개요·시간별 촬영 세부사항을 담은 설명문을 따로 작성한다
       기록관리 평가지표 '시청각기록물 관리의 적절성'은 맥락정보 포함 여부를 본다.
원칙:  표시를 찾는 점검이다. 인물·장소가 맞는지는 사람이 확인한다. --files를 주면 등록번호로 시작하는 파일 수와 쪽수를 비교한다.
"""
import argparse
import os
import re
import sys
import zipfile

ALIAS = {"번호": ["등록번호", "생산등록번호"], "제목": ["제목", "건제목"], "유형": ["유형", "등록구분", "기록물유형", "유형구분"],
         "형태": ["기록물형태", "매체형태"], "쪽수": ["쪽수", "수량", "파일수"], "요약": ["내용요약"], "등록일": ["등록일자", "생산(접수)등록일시", "등록일시"],
         "과제": ["과제카드명", "단위과제명"], "공개": ["공개여부", "공개구분"]}
DATE = re.compile(r"(19|20)\d{2}\s*[.\-/년]\s*\d{1,2}\s*[.\-/월]\s*\d{1,2}")
PLACE = re.compile(r"장소|에서|회의실|청사|강당|센터|현장|[가-힣]+(시|군|구|동|읍|면|로|길)\b")
PERSON = re.compile(r"(장관|차관|청장|시장|군수|구청장|도지사|교육감|위원장|원장|처장|국장|과장|실장|대표|의원|총장|대통령|총리)")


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


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("listing")
    ap.add_argument("--files", help="원본 파일 폴더(파일명이 등록번호로 시작)")
    ap.add_argument("-o", "--out", default="산출/시청각_점검.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    import openpyxl
    ws0 = openpyxl.load_workbook(a.listing, read_only=True, data_only=True).worksheets[0]
    rows = [["" if v is None else str(v).strip() for v in r] for r in ws0.iter_rows(values_only=True)]
    names = {n for v in ALIAS.values() for n in v}
    hi = next((i for i, r in enumerate(rows[:10]) if sum(c in names for c in r) >= 3), 0)
    head = rows[hi]
    idx = {}
    for k, al in ALIAS.items():
        for n in al:
            if n in head:
                idx[k] = head.index(n)
                break
    files = []
    if a.files:
        for root, _, fs in os.walk(a.files):
            files += fs
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "점검"
    ws.append(["원본 행", "등록번호", "제목", "유형", "생산일자", "장소", "주요 인물", "쪽수 확인", "판정"])
    bad = 0
    for n, r in enumerate(rows[hi + 1:], hi + 2):
        if not any(r):
            continue
        g = lambda k: r[idx[k]] if k in idx and idx[k] < len(r) else ""
        typ, summ = g("유형"), g("요약")
        issues = []
        tnorm = re.sub(r"[\s·/ㆍ]", "", typ)
        if tnorm not in ("사진필름류", "녹음동영상류"):
            issues.append(f"유형 '{typ}' — 사진·필름류 / 녹음·동영상류 중 하나로")
        d = "○" if DATE.search(summ) else "✕"
        pl = "○" if PLACE.search(summ) else "✕"
        pe = "○" if PERSON.search(summ) else "△"
        if not summ:
            issues.append("내용요약 없음(생산정보 필수)")
        else:
            if d == "✕":
                issues.append("내용요약에 생산(촬영)일자 없음")
            if pl == "✕":
                issues.append("내용요약에 장소 없음")
            if pe == "△":
                issues.append("주요 인물 성명·직위 표시를 못 찾음(인물이 없으면 무시)")
        cnt = ""
        if a.files and g("번호"):
            k = sum(1 for f in files if f.startswith(g("번호")))
            if g("쪽수").isdigit() and k and int(g("쪽수")) != k:
                cnt = f"쪽수 {g('쪽수')} ≠ 파일 {k}"
                issues.append(cnt)
            elif not k:
                cnt = "파일 못 찾음"
            else:
                cnt = "일치"
        if "녹음동영상" in tnorm and not re.search(r"설명문|촬영\s*세부|시간별", summ):
            issues.append("동영상: 개요·시간별 촬영 세부사항 설명문을 따로 작성했는지 확인")
        bad += bool([x for x in issues if "무시" not in x and "확인" not in x])
        ws.append([n, g("번호"), g("제목"), typ, d, pl, pe, cnt, " · ".join(issues) or "통과"])
    for i, w in enumerate((8, 16, 30, 14, 8, 8, 8, 16, 70)):
        ws.column_dimensions[chr(65 + i)].width = w
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"시청각 {ws.max_row - 1}건 · 고칠 것 있는 건 {bad} → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
