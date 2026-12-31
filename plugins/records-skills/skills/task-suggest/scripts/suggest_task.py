#!/usr/bin/env python3
"""단위과제·보존기간 후보 추천: 기록물 제목을 국가기록원 공통업무 보존기간 준칙(또는 기관 기준표)과 비교해 비슷한 단위과제 3개를 근거와 함께 제안한다.

사용:  python suggest_task.py 목록.xlsx --common 중앙행정기관 [--title-col 제목] [--top 3] -o 산출/단위과제_후보.xlsx
       python suggest_task.py 목록.xlsx --criteria 기관기준표.xlsx -o ...
       python suggest_task.py 목록.xlsx --common 중앙행정기관 -o ... --json 산출/사람검토.json
방식:  글자 2~3그램 TF-IDF 코사인 유사도(외부 패키지·인터넷 없음). 비교 대상 = 단위과제명 + 업무설명 + 기록물유형.
       목록에 현재 보존기간이 있으면 1순위 후보와 다를 때 '확인'으로 표시한다.
근거:  국가기록원 누리집 업무안내·자료 > 기록관리 자료실 > 기록물 분류기준의 공통업무 보존기간 준칙 7종(assets/common_task_criteria.csv, 2026-11-20 받음).
       시행령 제26조②③(책정표준에 따라 책정, 관할 영구기록물관리기관과 협의해 확정).
원칙:  후보일 뿐이다. 단위과제 지정·보존기간 책정은 처리과와 기록관이 한다. 점수가 낮으면(기본 0.15 미만) '후보 약함'으로 둔다.
       점수가 기준 미만인 행은 '사람 검토' 칸에 needsHumanReview=true 로 남긴다 — 자동 분류를 확정하지 않는다는 뜻이다(HITL).
"""
import argparse
import collections
import csv
import io
import json
import math
import os
import re
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
COMMON = os.path.join(HERE, "..", "..", "retention-review", "assets", "common", "common_task_criteria.csv")
REVIEW_NOTE = "분류 점수 기준({min}) 미만 — 제목만으로 고른 후보라 담당자(처리과·기록관)가 단위과제·보존기간을 확인해야 합니다"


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


def grams(s):
    s = re.sub(r"[\s\W_]+", "", str(s or ""))
    return [s[i:i + n] for n in (2, 3) for i in range(len(s) - n + 1)]


def read_any(path):
    if path.lower().endswith(".csv"):
        return list(csv.DictReader(open_in(path)))
    import openpyxl
    ws = openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets[0]
    rows = [["" if v is None else str(v).strip() for v in r] for r in ws.iter_rows(values_only=True)]
    hi = next((i for i, r in enumerate(rows[:10]) if sum(1 for c in r if c) >= 2), 0)
    head = rows[hi]
    return [dict(zip(head, r)) for r in rows[hi + 1:] if any(r)]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("listing")
    ap.add_argument("--common", help="중앙행정기관|지방자치단체|공공기관|교육(행정)기관|학교|대학")
    ap.add_argument("--criteria", help="기관 기준표(단위과제명·보존기간·업무설명 열)")
    ap.add_argument("--title-col", default="제목")
    ap.add_argument("--top", type=int, default=3)
    ap.add_argument("--min-score", type=float, default=0.15)
    ap.add_argument("-o", "--out", default="산출/단위과제_후보.xlsx")
    ap.add_argument("--json", dest="review_json", default="",
                    help="사람 검토(HITL) 표시를 기계가 읽을 JSON 으로도 남긴다(needsHumanReview 포함)")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    if a.common:
        crit = [r for r in csv.DictReader(open(COMMON, encoding="utf-8-sig")) if r["기관유형"] == a.common]
    elif a.criteria:
        crit = read_any(a.criteria)
    else:
        print("입력 오류: --common 또는 --criteria가 필요합니다.")
        return 2
    if not crit:
        print("입력 오류: 비교할 단위과제가 없습니다(기관유형 이름 확인).")
        return 2
    g = lambda r, *ks: next((r[k] for k in ks if r.get(k)), "")
    docs = [grams(g(r, "단위과제명") * 2 + " " + g(r, "업무설명", "단위과제 업무설명") + " " + g(r, "기록물유형")) for r in crit]
    df = collections.Counter(t for d in docs for t in set(d))
    N = len(docs)
    idf = {t: math.log((N + 1) / (c + 1)) + 1 for t, c in df.items()}

    def vec(tokens):
        tf = collections.Counter(tokens)
        v = {t: c * idf.get(t, math.log(N + 1) + 1) for t, c in tf.items()}
        n = math.sqrt(sum(x * x for x in v.values())) or 1.0
        return {t: x / n for t, x in v.items()}
    cv = [vec(d) for d in docs]

    # 준칙 '기록물유형' 표기 색인 — 제목이 표기와 같으면 그 과제가 가장 강한 근거다(2026-12-17 실측에서
    #   표기 그대로인 「통계관리 기본계획」이 다른 과제(5년)로 1순위가 되어 영구가 폐기로 뒤집혔다).
    def norm_title(s):
        return re.sub(r"[\s\W_]+", "", str(s or ""))
    exact = collections.defaultdict(list)
    for i, r in enumerate(crit):
        for item in re.split(r"[ㆍ•·,;]", g(r, "기록물유형")):
            key = norm_title(item)
            if len(key) >= 4 and i not in exact[key]:
                exact[key].append(i)

    items = read_any(a.listing)
    if not items or a.title_col not in items[0]:
        print(f"입력 오류: 목록에 '{a.title_col}' 열이 없습니다.")
        return 2
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "후보"
    ws.append(["원본 행", "제목", "현재 보존기간", "순위", "단위과제명", "분류번호", "보존기간", "점수", "업무설명(앞부분)", "책정사유(앞부분)", "출처", "판정", "사람 검토", "검토 권장 안내"])
    weak = diff = 0
    review_rows = []
    for n, it in enumerate(items, 2):
        title = it.get(a.title_col, "")
        q = vec(grams(title))
        ranked = sorted(((sum(q.get(t, 0) * w for t, w in c.items()), i) for i, c in enumerate(cv)), reverse=True)
        ex = exact.get(norm_title(title), [])
        exact_hit = ex[0] if len(ex) == 1 else None  # 표기가 두 과제에 걸쳐 있으면 순위를 바꾸지 않는다
        if exact_hit is not None:
            score_of = {i: sc for sc, i in ranked}
            ranked = [(sc, i) for sc, i in ranked if i != exact_hit]
            ranked.insert(0, (score_of[exact_hit], exact_hit))
        scored = ranked[:a.top]
        cur = re.sub(r"\s", "", it.get("보존기간", "") or "")
        for rank, (sc, i) in enumerate(scored, 1):
            r = crit[i]
            verdict = ""
            needs_review = False
            review_note = ""
            if rank == 1:
                if exact_hit is not None and i == exact_hit:
                    verdict = "준칙 표기 일치"
                    if cur and cur != g(r, "보존기간"):
                        verdict, diff = f"준칙 표기 일치 — 현재 {cur} ≠ 후보 {g(r, '보존기간')} 확인", diff + 1
                elif sc < a.min_score:
                    verdict, weak = "후보 약함 — 사람이 지정", weak + 1
                    needs_review = True
                    review_note = REVIEW_NOTE.format(min=a.min_score)
                elif cur and cur != g(r, "보존기간"):
                    verdict, diff = f"현재 {cur} ≠ 후보 {g(r, '보존기간')} — 확인", diff + 1
            if needs_review:
                review_rows.append({"row": n, "title": title, "unit_task": g(r, "단위과제명"),
                                    "retention": g(r, "보존기간"), "score": round(sc, 3),
                                    "needsHumanReview": True, "reviewNote": review_note})
            ws.append([n, title if rank == 1 else "", cur if rank == 1 else "", rank, g(r, "단위과제명"), g(r, "분류번호", "단위과제코드"),
                       g(r, "보존기간"), round(sc, 3), g(r, "업무설명", "단위과제 업무설명")[:80], g(r, "보존기간책정사유")[:60], g(r, "출처"), verdict,
                       ("필요 — 사람 검토" if needs_review else "") if rank == 1 else "", review_note])
    for i, w in enumerate((8, 34, 10, 6, 26, 12, 8, 7, 50, 40, 30, 26, 16, 60)):
        ws.column_dimensions[chr(65 + i)].width = w
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    if a.review_json:
        os.makedirs(os.path.dirname(a.review_json) or ".", exist_ok=True)
        with open(a.review_json, "w", encoding="utf-8") as f:
            json.dump({"kind": "task-suggest-human-review", "min_score": a.min_score,
                       "criteria": a.common or a.criteria or "", "rows": review_rows}, f, ensure_ascii=False, indent=1)
    print(f"제목 {len(items)} · 비교 단위과제 {N} · 후보 약함 {weak} · 보존기간 다름 {diff} · 사람 검토 {len(review_rows)} → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
