#!/usr/bin/env python3
"""보존 취약 종이기록물 예방조치 계획: 상태검사·정리 목록으로 철마다 취약 유형(재질·구조·편철 재료·훼손 심화)을 가리고,
처리방향·조치 단위(면/철)·필요한 보존 용품과 수량, 복원 연계 대상을 정한다. 작업 뒤 후속관리 환경 기준도 붙인다.

사용:  python preventive_care.py 기록물목록.xlsx -o 산출/예방조치_계획.xlsx
목록 열(머리글 이름으로 찾음): 관리번호(철분류번호), 철제목, 매수(쪽수), 재질(감열지·팩스·청사진·사진·트레이싱지…), 규격(혼합·A3·대형…),
       편철(클립·스테이플러·핀·고무줄…), 상태(접힘·노출·바스라짐·파손·곰팡이·변색…), 해당 면(예: 3-5,8), 비고
근거:  국가기록원 「보존 취약 종이기록물 예방조치 지침」(2024. 11.)
         2.1 대상: ① 재질 취약(감열지·감광지·사진·트레이싱지) ② 구조적 취약(다규격 혼합철·거대 편철 500매 초과·편철 재료보다 큰 대형 문서·접힌 문서/도면)
                   ③ 편철 재료 취약(클립·금속핀 등 금속철, 고무줄) ④ 훼손 심화(바스라짐·심한 파손)
         2.3.3 표 1·3·5·7: 감열지·감광지·사진 → 기록면 위 간지(면 단위, 비슷하거나 얇은 두께) / 트레이싱지 → 보호 폴더
                   다규격 혼합철·거대 편철 → 편철 개선(보호 보드·벨크로, 철 단위) / 대형 문서 → 앞뒤 보호 보드 / 접힌 문서·도면 → 보호 폴더(더 두꺼운 용지)
                   금속철 → 전용 도구로 제거, 필요하면 부식방지 클립 / 고무줄 → 제거, 필요하면 벨크로
                   훼손 심화 → 보존용 봉투 밀봉(지지가 약하면 보존상자) + 복원 연계
         간지·폴더에는 처리한 면(범위)을 연필로 적는다. 기존 보존 봉투·상자와 서가 배치를 유지하고, 부피가 늘면 투입량을 조절한다.
         3 후속관리: 시행령 별표 6 — 온도 20±2℃·습도 50±5%, 보존서고 조명 100~300럭스 등
         참고: 일반문서류 철당 100매 이내 원칙(공공기록물법 시행규칙 제9조제3항)
원칙:  계획·목록만 만든다. 원본 취급과 조치는 보존 담당자가 한다. 복원·탈산 같은 직접 처리는 restoration_plan.py로 넘긴다.
"""
import argparse
import io
import os
import re
import sys
import zipfile

ALIAS = {"번호": ["관리번호", "철분류번호", "분류번호", "번호"], "제목": ["철제목", "제목", "기록물철제목"], "매수": ["매수", "쪽수", "기록물쪽수", "면수"],
         "재질": ["재질", "용지"], "규격": ["규격", "크기"], "편철": ["편철", "편철재료", "철끈"], "상태": ["상태", "훼손", "상태검사"],
         "면": ["해당면", "해당쪽", "면", "페이지"], "비고": ["비고", "특이사항"]}
RULES = [
    # (유형, 대상, 정규식, 대상 열, 처리, 단위, 용품, 두께)
    ("재질 취약", "감열지", r"감열|팩스|팩시밀리|영수증|FAX", "재질", "기록면 위에 간지 배치(기록 내용 보호)", "면", "간지", "기록물과 비슷하거나 얇게"),
    ("재질 취약", "감광지", r"감광|청사진|습식\s*복사|블루프린트", "재질", "기록면 위에 간지 배치", "면", "간지", "기록물과 비슷하거나 얇게"),
    ("재질 취약", "사진(부착)", r"(?<!청)사진|인화", "재질", "기록면 위에 간지 배치", "면", "간지", "기록물과 비슷하거나 얇게"),
    ("재질 취약", "트레이싱지", r"트레이싱|기름종이|반투명", "재질", "보호 폴더 사이에 끼움(인접 기록물 산성 전이 방지), 많으면 한 폴더에 일괄", "면", "보호 폴더", "간지와 비슷하게"),
    ("구조적 취약", "다규격 혼합철", r"혼합|다규격|여러\s*규격", "규격", "편철 개선 — 벨크로 고정 + 보호 보드 지지", "철", "보호 보드·벨크로", "기록물보다 두껍고 단단하게"),
    ("구조적 취약", "대형 문서", r"대형|노출|A2|A1|A0|B3|B2", "규격 상태", "철 앞뒤 보호 보드(노출 부분은 기록물 크기에 맞춤)", "철", "보호 보드 2장", "기록물보다 두껍고 단단하게"),
    ("구조적 취약", "접힌 문서·도면", r"접힌|접힘|접음|접혀", "상태 규격 재질", "접힌 모서리를 감싸는 보호 폴더", "면", "보호 폴더(두꺼운 보존 용지)", "기록물보다 두껍게"),
    ("편철 재료 취약", "금속철", r"클립|스테이플|호치키스|핀|금속|철침|압정|녹", "편철 상태", "전용 도구로 금속철 제거(긁힘·찢김 주의), 필요하면 부식방지 보존용 클립", "철", "금속철 제거 도구·보존용 클립", ""),
    ("편철 재료 취약", "고무줄", r"고무줄|고무밴드|밴드", "편철 상태", "고무줄 제거(탄력·오염 주의), 필요하면 벨크로", "철", "벨크로", ""),
    ("훼손 심화", "훼손 심화", r"바스라|바스러|부스러|파편|심한\s*파손|조각|곰팡이|건조화|산화|취화", "상태", "보존용 봉투(비닐백) 밀봉 분리, 지지가 약하면 보존상자 → 복원 연계", "철·면", "보존용 봉투(+보존상자)", ""),
]
ENV = [("온도", "20±2℃"), ("습도", "50±5%"), ("미세먼지(PM-10)", "50㎍/㎥"), ("이산화황(SO2)", "0.05ppm 이하"), ("산화질소(NOx)", "0.05ppm 이하"),
       ("포름알데히드(HCHO)", "120㎍/㎥"), ("휘발성유기화합물(VOC)", "400㎍/㎥"), ("조명", "보존서고 100~300럭스(자외선 차단등), 전시관 50~200럭스"),
       ("취급", "정돈된 작업환경, 장갑 또는 깨끗한 손, 마스크")]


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


def find(head, key):
    for name in ALIAS[key]:
        for i, h in enumerate(head):
            if name in h.replace(" ", ""):
                return i
    return None


def read(path):
    if path.lower().endswith((".csv", ".txt")):
        import csv
        with open_in(path) as fh:
            rows = list(csv.reader(fh))
    else:
        import openpyxl
        ws = openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets[0]
        rows = [["" if v is None else str(v).strip() for v in r] for r in ws.iter_rows(values_only=True)]
    rows = [r for r in rows if any(r)]
    head = [h.replace(" ", "") for h in rows[0]]
    col = {k: find(head, k) for k in ALIAS}
    get = lambda r, k: (r[col[k]] if col[k] is not None and col[k] < len(r) else "").strip()
    return [{k: get(r, k) for k in ALIAS} for r in rows[1:]], [k for k, v in col.items() if v is None]


def pages(spec):
    n = 0
    for part in re.split(r"[,\s]+", spec or ""):
        m = re.fullmatch(r"(\d+)\s*[-~]\s*(\d+)", part)
        if m:
            n += abs(int(m.group(2)) - int(m.group(1))) + 1
        elif part.isdigit():
            n += 1
    return n


def main() -> int:
    ap = argparse.ArgumentParser(description="보존 취약 종이기록물 예방조치 계획")
    ap.add_argument("list")
    ap.add_argument("--giant", type=int, default=500, help="거대 편철 기준 매수(지침 500)")
    ap.add_argument("-o", "--out", default="산출/예방조치_계획.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    import openpyxl
    try:
        rows, missing = read(a.list)
    except Exception as e:
        print(f"입력 오류: 목록을 읽을 수 없습니다({e})", file=sys.stderr)
        return 2
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "예방조치 계획"
    ws.append(["관리번호", "철제목", "매수", "취약 유형", "대상", "처리방향", "조치 단위", "해당 면", "보존 용품", "용지 두께", "복원 연계", "확인"])
    supply, kinds, plain, restore = {}, {}, 0, []
    for r in rows:
        hits = []
        for typ, tgt, rx, cols, act, unit, item, thick in RULES:
            text = " ".join(r[c] for c in cols.split()) + " " + r["비고"]
            if re.search(rx, text, re.I):
                hits.append((typ, tgt, act, unit, item, thick))
        n = int(re.sub(r"\D", "", r["매수"]) or 0)
        if n > a.giant:
            hits.append(("구조적 취약", "거대 편철", f"편철 개선 — 벨크로 고정 + 보호 보드 지지({n}매 > {a.giant})", "철", "보호 보드·벨크로", "기록물보다 두껍고 단단하게"))
        note = []
        if 100 < n <= a.giant:
            note.append(f"{n}매 — 일반문서류 철당 100매 이내 원칙(시행규칙 제9조제3항), 분철 검토")
        if not hits:
            plain += 1
            continue
        pg = pages(r["면"])
        for typ, tgt, act, unit, item, thick in hits:
            link = "복원·탈산 등 후속조치 연계(restoration_plan.py)" if typ == "훼손 심화" else ""
            if link:
                restore.append(r["번호"] or r["제목"])
            chk = list(note)
            if unit == "면" and not r["면"]:
                chk.append("해당 면을 적으면 용품 수량을 셈 — 간지·폴더에 처리 면을 연필로 기입")
            if typ == "재질 취약" and r["상태"] and re.search(r"휘발|흐림|안\s*보|탈색", r["상태"]):
                chk.append("내용이 이미 흐려짐 — 사본(스캔) 확보 검토")
            ws.append([r["번호"], r["제목"], n or "", typ, tgt, act, unit, r["면"], item, thick, link, " / ".join(chk)])
            kinds[typ] = kinds.get(typ, 0) + 1
            for it in item.replace("(+보존상자)", "·보존상자(필요시)").split("·"):
                it = it.strip()
                if not it:
                    continue
                q = 2 if "2장" in it else (pg or 1) if unit == "면" else 1
                it = it.replace(" 2장", "")
                supply[it] = supply.get(it, 0) + q
    s = wb.create_sheet("용품 준비")
    s.append(["보존 용품", "필요 수량(추정)", "비고"])
    for it, q in sorted(supply.items(), key=lambda x: -x[1]):
        s.append([it, q, "면 단위는 '해당 면' 수, 없으면 철당 1로 셈 — 규격 사전 조사 후 재단"])
    s.append(["공통 도구", "", "재단기·커터·커팅보드, 연필(기입용), 유해가스 흡착시트(필요시)"])
    t = wb.create_sheet("요약")
    t.append(["구분", "값"])
    t.append(["목록 철 수", len(rows)])
    t.append(["예방조치 대상 아님", plain])
    for k, v in kinds.items():
        t.append([k, v])
    t.append(["복원 연계", len(set(restore))])
    if missing:
        t.append(["못 찾은 열", ", ".join(missing)])
    t.append(["절차", "사전 준비(재료 재단·작업환경) → 처리방향 설정 → 예방조치 실시 → 후속관리"])
    t.append(["원칙", "기존 보존 봉투·상자와 서가 배치를 유지하고, 간지·폴더 투입으로 부피가 늘면 투입량을 조절한다."])
    t.append(["근거", "국가기록원 「보존 취약 종이기록물 예방조치 지침」(2024. 11.) 2.1·2.3·3, 표 1·3·5·7"])
    e = wb.create_sheet("후속관리 환경")
    e.append(["구분", "기준(시행령 별표 6, 지침 표 9)"])
    for row in ENV:
        e.append(list(row))
    wb.save(a.out)
    print(f"철 {len(rows)} · 예방조치 {sum(kinds.values())}건({', '.join(f'{k} {v}' for k, v in kinds.items())}) · 복원 연계 {len(set(restore))} → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
