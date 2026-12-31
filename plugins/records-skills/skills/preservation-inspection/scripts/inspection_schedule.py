#!/usr/bin/env python3
"""정수점검·상태검사 일정: 보존 기록물 목록에서 다음 점검 연도와 지난 점검을 찾는다.

사용:  python inspection_schedule.py 보존목록.xlsx --year 2026 -o 산출/점검일정.xlsx
목록 열(머리글 이름으로 찾음): 관리번호, 제목, 유형(종이·행정박물·영화필름·오디오·비디오·사진·필름·전자매체 등),
       상태등급(1·2·3, 종이·행정박물만), 최근정수점검(연도 또는 날짜), 최근상태검사, 생산연도, 서고, 서가
근거:  시행규칙 제31조·별표 14 <개정 2026. 9. 11.>
         정수점검 모두 2년 / 상태검사: 종이·행정박물 1등급 30년·2등급 15년·3등급 10년, 영화필름 2년, 오디오·비디오 3년,
         사진·필름 10년, 전자기록물 등 보존매체 5년
       생산 후 70년 지난 기록물 중 영구기록물관리기관의 장이 정하는 것은 주기의 2배 범위에서 따로 정할 수 있다(--long-factor).
       점검 결과는 별지 제7호서식 '보존기록물의 정수점검·상태검사서'로 작성한다(서식 칸은 기관 서식에 맞춘다).
원칙:  일정 계산만 한다. 점검과 사후조치(복원·탈산 등)는 사람이 한다.
"""
import argparse
import collections
import os
import re
import sys
import zipfile

COUNT_CYCLE = 2
STATE = {("종이", 1): 30, ("종이", 2): 15, ("종이", 3): 10, "영화필름": 2, "오디오비디오": 3, "사진필름": 10, "전자매체": 5}
ALIAS = {"관리번호": ["관리번호", "등록번호", "철번호"], "제목": ["제목", "철제목"], "유형": ["유형", "기록물유형", "매체"],
         "등급": ["상태등급", "상태검사등급", "등급"], "정수": ["최근정수점검", "정수점검", "최근 정수점검"],
         "상태": ["최근상태검사", "상태검사", "최근 상태검사"], "생산연도": ["생산연도", "생산년도"], "서고": ["서고"], "서가": ["서가"],
         "보존기간": ["보존기간"], "재질": ["재질", "용지", "매체형태", "기록물형태"]}
FRAGILE = re.compile(r"감열|감광|청사진|트레이싱|습식복사|갱지|신문용지|저급|재활용지|자기|테이프|비디오|오디오|카세트|VHS|필름|질산|초산|아세테이트|슬라이드")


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


def kind(t):
    s = re.sub(r"\s", "", str(t))
    if "영화" in s:
        return "영화필름"
    if any(k in s for k in ("오디오", "비디오", "녹음", "녹화", "테이프")):
        return "오디오비디오"
    if any(k in s for k in ("사진", "필름", "슬라이드", "마이크로")):
        return "사진필름"
    if any(k in s for k in ("전자", "매체", "디스크", "LTO", "광디스크", "HDD")):
        return "전자매체"
    if any(k in s for k in ("종이", "문서", "도면", "카드", "행정박물", "박물", "비전자")):
        return "종이"
    return None


def year(v):
    m = re.search(r"(1[89]\d{2}|20\d{2})", str(v or ""))
    return int(m[1]) if m else None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("listing")
    ap.add_argument("--year", type=int, required=True)
    ap.add_argument("--long-factor", type=float, default=1.0, help="생산 70년 경과 지정 기록물의 주기 배수(최대 2)")
    ap.add_argument("--soon", type=int, default=1, help="며칠 아닌 몇 해 안에 돌아오면 '예정'으로 볼지")
    ap.add_argument("-o", "--out", default="산출/점검일정.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    factor = min(max(a.long_factor, 1.0), 2.0)
    import openpyxl
    ws = openpyxl.load_workbook(a.listing, read_only=True, data_only=True).worksheets[0]
    rows = [["" if v is None else str(v).strip() for v in r] for r in ws.iter_rows(values_only=True)]
    names = {n for v in ALIAS.values() for n in v}
    hi = next((i for i, r in enumerate(rows[:10]) if sum(c in names for c in r) >= 3), 0)
    head = rows[hi]
    idx = {}
    for k, al in ALIAS.items():
        for n in al:
            if n in head:
                idx[k] = head.index(n)
                break
    out = openpyxl.Workbook()
    w1 = out.active
    w1.title = "점검 일정"
    w1.append(["관리번호", "제목", "유형", "상태등급", "서고·서가", "최근 정수점검", "다음 정수점검", "최근 상태검사", "상태검사 주기(년)", "다음 상태검사", "판정"])
    prio = []
    w2 = out.create_sheet("확인 필요")
    w2.append(["원본 행", "관리번호", "내용"])
    cnt = collections.Counter()
    for n, r in enumerate(rows[hi + 1:], hi + 2):
        if not any(r):
            continue
        g = lambda k: r[idx[k]] if k in idx and idx[k] < len(r) else ""
        no, k = g("관리번호"), kind(g("유형"))
        if not k:
            w2.append([n, no, f"별표 14 구분에 맞출 수 없는 유형: '{g('유형')}'"])
            cnt["확인"] += 1
            continue
        grade = None
        if k == "종이":
            m = re.search(r"[123]", g("등급"))
            grade = int(m[0]) if m else None
            if not grade:
                w2.append([n, no, "종이·행정박물인데 상태검사 등급(1~3)이 없음 — 상태검사 주기를 정할 수 없음"])
                cnt["확인"] += 1
        cyc = STATE[(k, grade)] if k == "종이" and grade else (STATE[k] if k != "종이" else None)
        py = year(g("생산연도"))
        f = factor if (py and a.year - py >= 70) else 1.0
        cc = COUNT_CYCLE * f
        lc, ls = year(g("정수")), year(g("상태"))
        nc = int(lc + cc) if lc else None
        ns = int(ls + cyc * f) if (ls and cyc) else None
        verdict = []
        for label, nxt, last in (("정수점검", nc, lc), ("상태검사", ns, ls)):
            if last is None:
                verdict.append(f"{label} 기록 없음")
                cnt[f"{label} 기록 없음"] += 1
            elif nxt is not None and nxt < a.year:
                verdict.append(f"{label} {a.year - nxt}년 지남")
                cnt[f"{label} 지남"] += 1
            elif nxt is not None and nxt <= a.year + a.soon:
                verdict.append(f"{label} {nxt}년 예정")
                cnt[f"{label} 예정"] += 1
        if ls is None:
            per = re.sub(r"\s", "", g("보존기간"))
            frag = FRAGILE.search(" ".join((g("유형"), g("재질"), g("제목"))))
            sc = (3 if per in ("영구", "준영구") else 0) + (min((a.year - py) // 20, 5) if py else 0) + (3 if frag else 0)
            why = [x for x in (f"보존기간 {per}" if per in ("영구", "준영구") else "", f"생산 {a.year - py}년 경과" if py else "",
                               f"취약 재질({frag.group(0)})" if frag else "") if x]
            prio.append([sc, no, g("제목"), g("유형"), per, py or "", " · ".join(why)])
        w1.append([no, g("제목"), {"종이": "종이·행정박물", "오디오비디오": "오디오·비디오", "사진필름": "사진·필름", "전자매체": "전자기록물 등 보존매체"}.get(k, k),
                   grade or "", " ".join(x for x in (g("서고"), g("서가")) if x), lc or "", nc or "", ls or "",
                   (cyc * f if cyc else ""), ns or "", " · ".join(verdict) or "정상"])
    wp = out.create_sheet("첫 상태검사 우선순위")
    wp.append(["순위", "점수", "관리번호", "제목", "유형", "보존기간", "생산연도", "우선 이유"])
    for k_, x in enumerate(sorted(prio, key=lambda x: -x[0]), 1):
        wp.append([k_] + x)
    wp.append([])
    wp.append(["", "", "", "근거: 국가기록원 「기록물 상태검사 지침」(2025. 6.) 2.3.2 — 전체 대상이 원칙이나 대량이면 영구·준영구, 오래된 기록물, 보존성이 취약한 재질(감열지·감광지·트레이싱지·저급용지, 자성 오디오·비디오 테이프, 필름 매체)부터"])
    w3 = out.create_sheet("기준")
    for line in [["근거", "시행규칙 제31조·별표 14 <개정 2026. 9. 11.>"], ["정수점검", "모든 유형 2년"],
                 ["상태검사", "종이·행정박물 1등급 30년, 2등급 15년, 3등급 10년 / 영화필름 2년 / 오디오·비디오 3년 / 사진·필름 10년 / 전자기록물 등 보존매체 5년"],
                 ["70년 경과 배수", f"{factor} (영구기록물관리기관의 장이 정하는 기록물만, 최대 2배)"],
                 ["결과 서식", "별지 제7호서식 보존기록물의 정수점검·상태검사서"]]:
        w3.append(line)
    for sh, wd in ((w1, (14, 30, 18, 8, 14, 12, 12, 12, 14, 12, 34)), (w2, (8, 14, 60)), (w3, (16, 90))):
        for i, x in enumerate(wd):
            sh.column_dimensions[chr(65 + i)].width = x
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    out.save(a.out)
    print(f"{a.year}년 기준 · " + " · ".join(f"{k} {v}" for k, v in sorted(cnt.items())) + f" → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
