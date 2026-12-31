#!/usr/bin/env python3
"""기록물 전시 환경 점검 — 전시(대여 전시 포함) 목록으로 조도·자외선·전시 기간·재전시 간격을 보고, 전시 이력 기록부를 만든다.

근거:
  공공기록물법 시행령 별표 6: 전시관 조명 50~200럭스(국내 법정 범위)
  ANSI/NISO Z39.79-2001 「도서관·보존기록관 자료 전시 환경조건」(국가기록포털 해외표준 게시):
    3.1 전시 기간은 물건마다 정한다 — 빛에 민감한 자료를 반복 전시(2년에 1번 이하)할 때 통상 12주, 드물게(10년에 1번) 전시하면 더 길게, 일반적으로 52주 이하
    3.2 조도: 매우 민감 50lux 이하, 중간 민감 100lux 이하(민감도 모르면 매우 민감으로). 3.3 조도는 물건 표면에서, 설치·조명 교체 때 측정
    3.4 직사광선 금지 · 3.5.1 자외선 75 µW/lm 이하 · 3.6 전시 이력(전시명·기간·조도, 여러 쪽이면 펼친 쪽) 기록
    4.2 상대습도 설정값 35~50%, ±5%(30~55%) · 4.4 월 변화 5% 이하 · 5.1~5.2 온도 21℃ 이하 설정, ±3℃(25℃ 넘지 않음)
  수치는 기준을 그대로 옮겼고 문장은 새로 썼다. 기관 기준이 더 엄하면 기관 기준을 따른다.

입력: 전시 목록(xlsx·csv) — 열: 기록물(명), 민감도(매우·중간·낮음, 비우면 재질로 추정), 재질, 조도(lux), 자외선(µW/lm), 하루 조명시간, 시작일, 종료일,
      지난전시종료일, 쪽(펼친 쪽), 직사광선(Y), 습도설정, 온도설정
결과: xlsx — 점검 · 전시 이력 기록부 · 기준
예) python exhibit_check.py 전시목록.xlsx -o 산출/전시환경_점검.xlsx
"""
import argparse
import csv
import datetime as dt
import io
import os
import re
import sys
import zipfile

ALIAS = {"명": ["기록물", "기록물명", "자료명", "제목"], "민감": ["민감도", "빛민감도"], "재질": ["재질", "매체"], "lux": ["조도", "조도(lux)", "lux"],
         "uv": ["자외선", "자외선(µW/lm)", "UV"], "시간": ["하루 조명시간", "조명시간", "일 조명시간"], "시작": ["시작일", "전시시작"], "종료": ["종료일", "전시종료"],
         "지난": ["지난전시종료일", "직전 전시 종료일", "지난 전시"], "쪽": ["쪽", "펼친 쪽", "전시면"], "직사": ["직사광선"], "rh": ["습도설정", "상대습도 설정"],
         "온도": ["온도설정", "온도 설정"]}
VERY = r"컬러|칼라|색|수채|잉크|만년필|볼펜|펠트|사인펜|신문|산성지|직물|섬유|가죽|양피|컬러사진|청사진|감광|팩스|감열|도면 복사|복사본|채색|한지 채색|필사"
MOD = r"인쇄|먹|흑백 ?사진|젤라틴|활판|탄소|연필"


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


def d(v):
    t = re.sub(r"\s", "", str(v or ""))[:10].rstrip(".")
    for f in ("%Y-%m-%d", "%Y.%m.%d", "%Y%m%d", "%Y/%m/%d"):
        try:
            return dt.datetime.strptime(t, f).date()
        except ValueError:
            pass
    return None


def num(v):
    m = re.search(r"\d+(\.\d+)?", str(v or ""))
    return float(m.group()) if m else None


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
    ap = argparse.ArgumentParser(description="기록물 전시 환경 점검(시행령 별표 6, ANSI/NISO Z39.79)")
    ap.add_argument("listing")
    ap.add_argument("-o", "--out", default="산출/전시환경_점검.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    items = load(a.listing)
    if not items:
        print("입력 오류: 목록이 비어 있습니다.", file=sys.stderr)
        return 2
    import openpyxl
    from openpyxl.styles import Font
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "점검"
    ws.append(["기록물", "민감도(판단)", "조도", "전시 주수", "누적 노출(lux·h)", "판정"])
    hist = wb.create_sheet("전시 이력 기록부")
    hist.append(["기록물", "전시명(채움)", "시작일", "종료일", "전시 주수", "조도(lux)", "펼친 쪽", "점검 결과(빛 변화 여부)(채움)"])
    bad = 0
    for x in items:
        name = x.get("명", "")
        sens = x.get("민감", "")
        if not re.search(r"매우|중간|낮", sens):
            mat = x.get("재질", "")
            sens = "매우(추정)" if (re.search(VERY, mat) or not re.search(MOD, mat)) else "중간(추정)"
        very = sens.startswith("매우")
        lux, uv, hrs = num(x.get("lux")), num(x.get("uv")), num(x.get("시간")) or 8
        s0, s1, prev = d(x.get("시작")), d(x.get("종료")), d(x.get("지난"))
        weeks = round((s1 - s0).days / 7, 1) if s0 and s1 else None
        iss = []
        if lux is None:
            iss.append("조도 측정값 없음 — 물건 표면에서, 설치·조명 교체 때 측정(Z39.79 3.3)")
        else:
            lim = 50 if very else 100
            if lux > lim:
                iss.append(f"조도 {lux:g}lux > {lim}lux({'매우' if very else '중간'} 민감, Z39.79 3.2)")
            if lux > 200:
                iss.append("시행령 별표 6 전시관 50~200럭스를 넘음")
        if uv is not None and uv > 75:
            iss.append(f"자외선 {uv:g} µW/lm > 75(Z39.79 3.5.1) — 자외선 차단 필터")
        if re.match(r"(Y|예|있)", x.get("직사", "").strip()):
            iss.append("직사광선이 닿음 — 금지(Z39.79 3.4)")
        if weeks is not None:
            if weeks > 52:
                iss.append(f"전시 {weeks}주 > 52주(일반 상한)")
            elif very and weeks > 12:
                iss.append(f"빛에 민감한 자료 {weeks}주 > 12주(반복 전시 통상 기준) — 교체 전시·복제본 검토")
        elif not (s0 and s1):
            iss.append("전시 시작·종료일 없음 — 전시 기간은 물건마다 정함(Z39.79 3.1)")
        if prev and s0 and very and (s0 - prev).days < 730:
            iss.append(f"지난 전시 종료 뒤 {(s0 - prev).days}일 만에 재전시 — 민감 자료는 2년에 1번 이하가 통상")
        rh, tp = num(x.get("rh")), num(x.get("온도"))
        if rh is not None and not 35 <= rh <= 50:
            iss.append(f"습도 설정 {rh:g}% — 35~50%(±5%, Z39.79 4.2)")
        if tp is not None and tp > 21:
            iss.append(f"온도 설정 {tp:g}℃ — 21℃ 이하(±3℃, Z39.79 5.1)")
        if re.search(r"책|권|철|대장|일기|앨범", name + x.get("재질", "")) and not x.get("쪽"):
            iss.append("책·철 전시는 펼친 쪽을 기록(Z39.79 3.6) — 오래 전시하면 쪽을 바꿈")
        expo = round(lux * hrs * (s1 - s0).days) if (lux is not None and s0 and s1) else ""
        bad += bool(iss)
        ws.append([name, sens, lux if lux is not None else "", weeks if weeks is not None else "", expo, " · ".join(iss) or "통과"])
        hist.append([name, "", s0.isoformat() if s0 else "", s1.isoformat() if s1 else "", weeks if weeks is not None else "", lux if lux is not None else "", x.get("쪽", ""), ""])
    gd = wb.create_sheet("기준")
    for row in [("국내 법정", "시행령 별표 6 전시관 조명 50~200럭스"),
                ("조도", "매우 민감(컬러 잉크·수채·신문·감광·직물 등, 모르면 여기) 50lux 이하 · 중간 민감(먹·인쇄 잉크 고급지, 흑백 젤라틴 사진) 100lux 이하 — 비공개 시간엔 끄거나 낮춤"),
                ("자외선·직사광선", "자외선 75 µW/lm 이하, 직사광선·천창빛 금지, 조명 열 차단"),
                ("기간", "민감 자료 반복 전시(2년에 1번 이하) 통상 12주, 드물게(10년에 1번)면 더 길게, 일반 상한 52주"),
                ("습도·온도", "습도 35~50% 설정 ±5%(30~55%), 월 변화 5% 이하 · 온도 21℃ 이하 설정 ±3℃"),
                ("기록", "전시마다 이력(전시명·기간·조도·펼친 쪽)을 남기고 빛·습도·온도에 의한 변화를 정기 점검"),
                ("근거", "공공기록물법 시행령 별표 6, ANSI/NISO Z39.79-2001(국가기록포털 해외표준, 수치 인용·문장은 새로 씀)")]:
        gd.append(row)
    for sh in wb.worksheets:
        for c in sh[1]:
            c.font = Font(bold=True)
    ws.column_dimensions["A"].width = 30
    ws.column_dimensions["F"].width = 100
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"전시 {len(items)}점 · 확인할 것 {bad} → {a.out}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
