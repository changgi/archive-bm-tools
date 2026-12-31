#!/usr/bin/env python3
"""기록관리 평가 준비 점검: 증빙 문서 목록을 2026년('25년 실적) 평가지표에 맞춰 묶고, 빠진 지표와 증빙 형식 결함을 찾는다.

사용:  python eval_readiness.py 증빙목록.xlsx --type 공공기관|교육(지원)청 --from 2025-01-01 --to 2025-12-31 [--select 3-1,3-6,3-8] -o 산출/평가준비.xlsx
증빙목록 열(머리글 이름으로 찾음): 제목, 등록번호, 등록일자(생산일자), 결재(결재일·결재 여부), 지표(직접 지정하면 우선), 파일명
지표:  assets/indicators_2026.json (국가기록원 누리집 '2026년(25년 실적) 기록관리 평가지표 설명자료' PDF 2종에서 옮김)
점검:  ① 필수지표(1-x·2-x)마다 증빙 후보가 있는지 ② 선택지표(3-x)는 4개 이하·배점 합 20점 이하인지
       ③ 증빙마다 등록번호·등록일자가 있는지, 평가기준일(--from~--to) 안인지, 결재 확인이 되는지(설명자료 제출 유의사항 Ⅲ·Ⅳ·Ⅶ)
원칙:  지표 연결은 제목 낱말로 찾은 '후보'다. 실적 판단과 점수는 평가단이 한다. 제출은 사람이 한다.
"""
import argparse
import collections
import datetime as dt
import json
import os
import re
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ALIAS = {"제목": ["제목", "문서제목", "건제목"], "번호": ["등록번호", "생산등록번호", "문서번호"], "일자": ["등록일자", "생산일자", "시행일자", "등록일"],
         "결재": ["결재", "결재일", "결재여부", "결재일자"], "지표": ["지표", "평가지표"], "파일": ["파일명", "파일"]}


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


def pdate(v):
    """날짜 칸: 2026-12-01·공문서식 2026. 12. 1.·20261201·2026년 12월 1일·엑셀 날짜. 없는 날짜는 None."""
    if isinstance(v, dt.datetime):
        return v.date()
    if isinstance(v, dt.date):
        return v
    # 구분자가 있거나 여덟 자리로 붙여 쓴 날짜만 — '2026-12'(일 없음)를 1월 2일로 읽지 않는다
    m = (re.search(r"(?<!\d)(\d{4})(?:\s*[-./년]\s*|\s+)(\d{1,2})(?:\s*[-./월]\s*|\s+)(\d{1,2})(?!\d)", str(v or ""))
         or re.search(r"(?<!\d)(\d{4})(\d{2})(\d{2})(?=\d{6}(?!\d)|\D|$)", str(v or "")))
    try:
        return dt.date(int(m[1]), int(m[2]), int(m[3])) if m else None
    except ValueError:
        return None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("listing")
    ap.add_argument("--type", required=True, choices=["공공기관", "교육(지원)청"])
    ap.add_argument("--from", dest="d0", required=True)
    ap.add_argument("--to", dest="d1", required=True)
    ap.add_argument("--select", default="", help="선택지표 id, 쉼표로(예: 3-1,3-6,3-8)")
    ap.add_argument("-o", "--out", default="산출/평가준비.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    spec = json.load(open(os.path.join(HERE, "..", "assets", "indicators_2026.json"), encoding="utf-8"))
    inds = {i["id"]: i for i in spec[a.type]}
    d0, d1 = pdate(a.d0), pdate(a.d1)
    import openpyxl
    ws = openpyxl.load_workbook(a.listing, read_only=True, data_only=True).worksheets[0]
    rows = [["" if v is None else str(v).strip() for v in r] for r in ws.iter_rows(values_only=True)]
    names = {n for v in ALIAS.values() for n in v}
    hi = next((i for i, r in enumerate(rows[:10]) if sum(c in names for c in r) >= 2), 0)
    head = rows[hi]
    idx = {k: head.index(n) for k, al in ALIAS.items() for n in al if n in head}
    docs = [(n, {k: (r[i] if i < len(r) else "") for k, i in idx.items()}) for n, r in enumerate(rows[hi + 1:], hi + 2) if any(r)]

    sel = [s.strip() for s in a.select.split(",") if s.strip()]
    problems = []
    bad_sel = [s for s in sel if s not in inds or not s.startswith("3-")]
    if bad_sel:
        problems.append(["선택지표", ", ".join(bad_sel), "3-x 지표가 아님 또는 이 기관유형에 없음"])
    pts = sum(inds[s]["pts"] for s in sel if s in inds)
    if len(sel) > 4:
        problems.append(["선택지표", ",".join(sel), f"{len(sel)}개 — 최대 4개"])
    if pts > 20:
        problems.append(["선택지표", ",".join(sel), f"배점 합 {pts}점 — 20점 이하로"])
    targets = [i for i in inds.values() if i["id"][0] in "12"] + [inds[s] for s in sel if s in inds]

    links = collections.defaultdict(list)
    fmt = []
    for n, d in docs:
        title = d.get("제목", "")
        hit = [d["지표"]] if d.get("지표") in inds else [i["id"] for i in inds.values() if any(k.replace(" ", "") in title.replace(" ", "") for k in i["kw"])]
        for h in hit:
            links[h].append((n, title))
        flaws = []
        if not d.get("번호"):
            flaws.append("등록번호 없음")
        day = pdate(d.get("일자"))
        if not day:
            flaws.append("등록일자 없음")
        elif d0 and d1 and not (d0 <= day <= d1):
            flaws.append(f"등록일자 {day} — 평가기준일({d0}~{d1}) 밖")
        if "결재" in idx and not d.get("결재"):
            flaws.append("결재 확인 안 됨(문서등록카드 등 추가자료)")
        if not hit:
            flaws.append("연결된 지표 없음")
        fmt.append([n, title, ", ".join(hit), " · ".join(flaws) or "형식 문제 없음"])

    wb = openpyxl.Workbook()
    s = wb.active
    s.title = "지표별 준비"
    avg = {}
    ap_ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "eval2026_indicator_avg.csv")
    if os.path.exists(ap_):
        import csv
        with open(ap_, encoding="utf-8-sig") as fh:
            for r in csv.DictReader(fh):
                if r["평가유형"] == a.type:
                    avg[r["지표"]] = r["정부산하 공공기관 평균"] if a.type == "공공기관" else f"교육청 {r['시·도교육청 평균'] or '-'} / 지원청 {r['교육지원청 평균'] or '-'}"
    s.append(["지표", "지표명", "배점", "구분", "증빙 후보 수", "증빙 후보(앞 3건)", "요구 증빙(설명자료)", "판정", "2026 평가 전국 평균(100점 환산)"])
    missing = 0
    for i in targets:
        c = links.get(i["id"], [])
        if not c:
            missing += 1
        s.append([i["id"], i["name"], i["pts"], "필수" if i["id"][0] in "12" else "선택", len(c), " / ".join(t for _, t in c[:3]),
                  i["evidence"], "후보 있음 — 내용 확인" if c else "증빙 없음", avg.get(i["id"], "")])
    f = wb.create_sheet("증빙 형식 점검")
    f.append(["원본 행", "제목", "연결 지표", "점검"])
    for r in fmt:
        f.append(r)
    p = wb.create_sheet("선택지표·원칙")
    p.append(["선택지표", ",".join(sel) or "(선택 안 함)", f"{len(sel)}개 · {pts}점"])
    for pr in problems:
        p.append(pr)
    p.append([])
    for rule in spec["_제출원칙"]:
        p.append(["제출 원칙", rule])
    p.append(["출처", spec["_출처"]])
    p.append(["전국 평균", "「2026년 기록관리 기관평가 결과」(국가기록원 기록협력과, 2026. 11.) 붙임3 기관 유형별·지표별 평가점수 — 평균이 낮은 지표(예: 교육지원청 인력배치 67.0·이관 76.1, 공공기관 대체 '처리과 기록물 이관' 64.6)는 증빙을 먼저 챙긴다"])
    for sh, wd in ((s, (7, 40, 6, 6, 8, 60, 50, 18, 22)), (f, (8, 50, 16, 60)), (p, (12, 70, 20))):
        for k, w in enumerate(wd):
            sh.column_dimensions[chr(65 + k)].width = w
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    nflaw = sum(1 for r in fmt if r[3] != "형식 문제 없음")
    print(f"{a.type} · 대상 지표 {len(targets)} · 증빙 없음 {missing} · 형식 결함 문서 {nflaw} · 선택지표 문제 {len(problems)} → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
