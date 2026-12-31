#!/usr/bin/env python3
"""서고·기록물 생물학적 오염 점검: ATP(RLU) 표본 측정과 서고 부유미생물(CFU/m³) 측정값으로 소독·정밀검사 대상 후보를 고른다.
근거: 국가기록원 「미소독기록물 유해충·균 모니터링 및 기준 검증 연구(3차)」 제5절 기록물 소독 선별처리 기준 수정제안
        - 표본: 이관·미소독 기록물은 서가 단별 1권, 소장기록물은 서가별 1권. ATP 채취 면적 10cm×10cm, 인쇄 번짐을 막으려 공란에서 채취
        - 기준: 1,000 RLU 이상이면 소독 대상 또는 정밀검사 대상. 측정 주기 연 1회 이상
        - 종이 재질에 따라 RLU 검출 감도가 다름(트레싱지가 가장 민감, 박엽지가 가장 낮음) — 낮게 나온 박엽지는 정밀검사로 보완 검토
      실내공기질 관리 기준(같은 연구 인용): 부유세균 800 CFU/m³, 부유곰팡이 500 CFU/m³ — 사람 건강 기준이므로 서고에서는 '초과=즉시 조치',
        평소 값보다 크게 늘면 '추세 확인'으로 본다.

사용:  python bio_check.py 측정목록.xlsx -o 산출/생물오염_점검.xlsx
목록 열(머리글 이름으로 찾음): 구분(기록물·서고), 대상(관리번호·서고명), 측정일, RLU, 부유세균, 부유곰팡이(부유진균), 재질, 곰팡이육안(Y/N), 비고
원칙:  점검·후보 선정만 한다. 소독 방법(저산소·훈증·방사선 등)과 실시는 보존처리 담당자가 정한다.
"""
import argparse
import datetime as dt
import io
import os
import re
import sys
import zipfile

ALIAS = {"구분": ["구분", "측정구분"], "대상": ["대상", "관리번호", "서고", "서고명"], "일": ["측정일", "측정일자", "일자"], "RLU": ["RLU", "ATP", "ATP(RLU)"],
         "세균": ["부유세균", "부유세균(CFU/m3)", "세균"], "진균": ["부유곰팡이", "부유진균", "부유곰팡이(CFU/m3)", "진균"], "재질": ["재질", "종이재질", "용지"],
         "육안": ["곰팡이육안", "육안곰팡이", "곰팡이"], "비고": ["비고"]}
RLU_LIMIT, BACT, FUNGI = 1000, 800, 500
# 「기록물 소독대상 선별 및 처리 매뉴얼」(2022) 3.5 소독대상 판단 개체종 — 1등급: 물리적 피해·오염, 2등급: 오염
PEST1 = re.compile(r"딱정벌레|수시렁이|빗살수염벌레|권연벌레|인삼벌레|나무좀|하늘소|좀목|\b좀\b|^좀$|흰개미")
PEST2 = re.compile(r"파리|거미|개미|바퀴|메뚜기|꼽등이|귀뚜라미|그리마|다듬이벌레")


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


def num(s):
    m = re.search(r"[\d,]+(\.\d+)?", str(s or ""))
    return float(m[0].replace(",", "")) if m else None


def read(path):
    if path.lower().endswith((".xlsx", ".xlsm")):
        from openpyxl import load_workbook
        rows = [["" if v is None else str(v).strip() for v in r] for r in load_workbook(path, read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True)]
    else:
        import csv
        rows = list(csv.reader(open_in(path)))
    if not any(str(c or "").strip() for r in rows for c in r):
        print(f"입력 오류: {path} — 내용이 없습니다(빈 파일이거나 빈 시트).", file=sys.stderr)
        raise SystemExit(2)
    head = [re.sub(r"\s", "", h) for h in rows[0]]
    idx = {k: next((head.index(re.sub(r"\s", "", a)) for a in al if re.sub(r"\s", "", a) in head), None) for k, al in ALIAS.items()}
    return idx, [r for r in rows[1:] if any(r)]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("list")
    ap.add_argument("--today")
    ap.add_argument("--traps", help="해충 트랩 결과 xlsx/csv: 서고, 수거일, 트랩(페로몬·점착), 해충(목·과·종), 개체수")
    ap.add_argument("-o", "--out", default="산출/생물오염_점검.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    today = dt.date.fromisoformat(a.today) if a.today else dt.date.today()
    idx, rows = read(a.list)
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "점검 결과"
    ws.append(["원본 행", "구분", "대상", "측정일", "측정값", "판정", "조치"])
    last = {}
    hits = 0
    for n, r in enumerate(rows, 2):
        g = lambda k, r=r: (r[idx[k]] if idx[k] is not None and idx[k] < len(r) else "").strip()
        tgt, day = g("대상"), g("일")
        rlu, b, f = num(g("RLU")), num(g("세균")), num(g("진균"))
        out = []
        if re.match(r"(Y|예|유|있)", g("육안")):
            out.append(("곰팡이 육안 확인", "격리 후 소독 대상(ATP 값과 무관) — 지퍼백·별도 상자, 담당자 보호구"))
        if rlu is not None:
            if rlu >= RLU_LIMIT:
                out.append((f"ATP {rlu:g} RLU ≥ {RLU_LIMIT}", "소독 대상 또는 정밀검사(멸균 면봉 10×10cm 채취, CFU/100cm²) 대상"))
            elif re.search(r"박엽지|습자지", g("재질")) and rlu >= RLU_LIMIT * 0.3:
                out.append((f"ATP {rlu:g} RLU(박엽지는 RLU가 낮게 나옴)", "기준 미만이지만 정밀검사로 보완 검토"))
        if b is not None and b > BACT:
            out.append((f"부유세균 {b:g} CFU/m³ > {BACT}", "서고 환기·공조 필터 점검, 담당자 보호구, 원인 확인 후 재측정"))
        if f is not None and f > FUNGI:
            out.append((f"부유곰팡이 {f:g} CFU/m³ > {FUNGI}", "곰팡이 발생원(누수·결로·고습) 확인, 해당 서고 기록물 ATP 표본 측정 확대"))
        key = (g("구분"), tgt)
        if f is not None:
            prev = last.get(key)
            if prev and prev > 0 and f >= prev * 3 and f <= FUNGI:
                out.append((f"부유곰팡이 {prev:g} → {f:g}(3배 이상 증가)", "기준 이하이나 추세 확인 — 습도·누수 점검"))
            last[key] = f
        d = None
        try:
            d = dt.date.fromisoformat(day[:10].replace(".", "-")) if day else None
        except ValueError:
            pass
        if d and (today - d).days > 365:
            out.append(("측정 1년 지남", "연 1회 이상 측정(같은 연구 제안) — 다시 측정"))
        hits += bool(out)
        for j, k in out:
            ws.append([n, g("구분"), tgt, day, g("RLU") or g("세균") or g("진균"), j, k])
    if a.traps:
        if a.traps.lower().endswith((".xlsx", ".xlsm")):
            from openpyxl import load_workbook
            tr = [["" if v is None else str(v).strip() for v in r] for r in load_workbook(a.traps, read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True)]
        else:
            import csv
            tr = list(csv.reader(open_in(a.traps)))
        th = [re.sub(r"\s", "", h) for h in tr[0]]
        col = lambda *ns: next((th.index(x) for x in ns if x in th), None)
        si, di, ki, pi, ci = col("서고", "서고명"), col("수거일", "수거일자", "일자"), col("트랩", "트랩종류"), col("해충", "개체종", "종", "목"), col("개체수", "마리")
        tw = wb.create_sheet("해충 트랩")
        tw.append(["원본 행", "서고", "수거일", "트랩", "해충", "개체수", "위해도", "판정"])
        seen1 = {}
        for n, r in enumerate(tr[1:], 2):
            gt = lambda i, r=r: r[i].strip() if i is not None and i < len(r) else ""
            pest, room = gt(pi), gt(si)
            if not pest:
                continue
            cnt = num(gt(ci)) or 0
            grade = "1등급(물리적 피해·오염)" if PEST1.search(pest) else ("2등급(오염)" if PEST2.search(pest) else "판단 개체종 아님 — 동정 확인")
            verdict = ""
            if grade.startswith("1등급") and cnt > 0:
                seen1.setdefault(room, []).append(gt(di))
                verdict = (f"1등급 해충 같은 서고 재포획({len(seen1[room])}회) — 서고 내 기록물 전량 저산소 소독 대상" if len(seen1[room]) >= 2
                           else "1등급 해충 포획 — 다음 30일 모니터링에서 다시 잡히면 서고 전량 저산소 소독")
                hits += len(seen1[room]) >= 2
            elif grade.startswith("2등급") and cnt > 0:
                verdict = "오염 해충 — 서고 청소·출입·틈새 차단, 모니터링 계속"
            tw.append([n, room, gt(di), gt(ki), pest, cnt or "", grade, verdict])
    s = wb.create_sheet("기준")
    for row in (["항목", "기준", "근거"],
                ["ATP 표본", "1,000 RLU 이상 → 소독·정밀검사 대상, 서가 단별(이관·미소독)·서가별(소장) 1권, 10×10cm 공란 채취, 연 1회 이상",
                 "국가기록원 「미소독기록물 유해충·균 모니터링 및 기준 검증 연구(3차)」 제5절"],
                ["종이 재질 감도", "트레싱지 가장 민감, 박엽지 가장 낮음 — 박엽지는 정밀검사 보완", "같은 연구"],
                ["부유세균", "800 CFU/m³", "실내공기질 관리 기준(같은 연구 인용)"],
                ["부유곰팡이", "500 CFU/m³", "실내공기질 관리 기준(2018 확대, 같은 연구 인용)"],
                ["해충 트랩", "페로몬트랩은 서고 가운데, 점착식트랩은 입구·복도 가장자리, 30일 모니터링. 1등급 해충이 같은 서고에서 다시 잡히면 서고 내 기록물 전량 저산소 소독",
                 "국가기록원 「기록물 소독대상 선별 및 처리 매뉴얼」(2022) 3장"],
                ["해충 위해도", "1등급: 딱정벌레목(수시렁이·빗살수염벌레(권연벌레·인삼벌레)·개나무좀·하늘소 등), 좀목, 흰개미목 / 2등급: 파리·거미·개미·바퀴·메뚜기(꼽등이·귀뚜라미)·그리마·다듬이벌레",
                 "같은 매뉴얼 3.5"],
                ["ATP 표본(매뉴얼)", "인수·소장 기록물 모두 복식서가 기준 1권 이상 표본, 육안검사 뒤 ATP 측정, 1,000 RLU 이상이면 반출해 화학소독", "같은 매뉴얼 1장"]):
        s.append(row)
    for i, w in enumerate((8, 10, 18, 12, 12, 34, 60)):
        ws.column_dimensions[chr(65 + i)].width = w
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"측정 {len(rows)}행 · 조치 필요 {hits}행 → {a.out}")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
