#!/usr/bin/env python3
"""대학·의료기관 보존기간 가이드 대조: 기관 기록관리기준표의 단위과제를 국가기록원 기관유형별 가이드의 표준 단위과제와
이름(유사 단위과제 포함)으로 맞춰 보고, 기준표 보존기간이 가이드보다 짧으면 표시한다. 키워드로 가이드를 찾아볼 수도 있다.

근거: 국가기록원 표준·지침·매뉴얼 > 매뉴얼(2026-11-21 내려받아 추출)
      --sector 대학: 「2021 대학 기록물 보존기간 책정기준 가이드」(2021. 11.) 4.2 표준 단위과제별 보존기간 책정기준
                     → assets/sector/university_2021.csv(201과제: 중기능·소기능·단위과제 설명·책정사유·유사 단위과제)
                     국·공립·사립 10개 대학 전문요원 협업반 작성. 비밀기록물 과제는 '개별적용'(원본 비밀의 보존기간).
      --sector 의료: 「의료기관 표준 기록관리기준표 운영 가이드」(2016. 12.) Ⅳ 단위과제별 관리기준
                     → assets/sector/medical_2016.csv(135과제: 대·중·소기능·업무설명·책정사유·공개여부·접근권한)
                     10개 국립대병원 등 의료기관 분과 작성, 의료기관 고유기능(의무). 공통기능은 공통업무 준칙(common_task_criteria)을 본다.
사용:  python sector_guide_lookup.py 기준표.xlsx --sector 대학 -o 산출/대학가이드_대조.xlsx
       python sector_guide_lookup.py --sector 의료 --find 진료비
기준표 열(머리글 이름으로 찾음): 단위과제명(단위과제), 보존기간, (선택) 단위과제코드
원칙:  이름 유사도로 후보를 고를 뿐이다. 가이드는 권고이고 발간 뒤 법령·직제가 바뀌었을 수 있으니(대학 2021·의료 2016)
       설명·책정사유를 읽고 담당자가 판단한다. 개별 법령(의료법 시행규칙 진료기록 보존기간 등)이 있으면 그 법령이 우선이다.
법정 최소: --sector 의료이면 「의료법 시행규칙」 제15조제1항(진료기록부 등의 보존, [시행 2026. 6. 12.] law.go.kr 2026-11-21 확인)의
       9종 보존기간을 단위과제명·업무설명의 낱말로 찾아, 기준표 보존기간이 법정 기간보다 짧으면 '법정 최소 미달'로 표시한다.
       (제15조① 단서: 계속 진료에 필요하면 1회에 한해 같은 기간 범위에서 연장 가능 · ② 마이크로필름·광디스크에 원본대로 수록 보존 가능)
"""
import argparse
import csv
import difflib
import io
import os
import re
import sys
import zipfile

ASSET = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "sector")
SECTOR = {"대학": ("university_2021.csv", "「2021 대학 기록물 보존기간 책정기준 가이드」(국가기록원, 2021. 11.)"),
          "의료": ("medical_2016.csv", "「의료기관 표준 기록관리기준표 운영 가이드」(국가기록원, 2016. 12.)")}
RANK = {"영구": 9, "준영구": 8, "30년": 7, "20년": 6, "10년": 5, "5년": 4, "3년": 3, "2년": 2.5, "1년": 2}
# 「의료법 시행규칙」 제15조제1항 각 호: (호, 기록 종류, 법정 기간, 찾을 낱말) — 법정 보존기간 표(assets/law/statutory_minimum.csv)에서 읽음
with open(os.path.join(ASSET, "..", "law", "statutory_minimum.csv"), encoding="utf-8-sig") as _f:
    MEDICAL_LAW = [(re.search(r"\d+호", r["조항"]).group(0), r["기록 종류"], r["최소 보존기간"], r["낱말"])
                   for r in csv.DictReader(_f) if r["법령"] == "의료법 시행규칙"]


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


def medical_law(name, desc=""):
    """단위과제명(먼저)과 설명에서 의료법 시행규칙 제15조① 해당 호를 찾아 (호, 종류, 기간)을 준다. 여러 호면 가장 긴 기간."""
    hits = [m for m in MEDICAL_LAW if re.search(m[3], name or "")] or [m for m in MEDICAL_LAW if re.search(m[3], desc or "")]
    return max(hits, key=lambda m: RANK[m[2]], default=None)


def key(s):
    return re.sub(r"[\s·ㆍ,()（）\-/]|및|등|관련|업무|관리$|운영$", "", s or "")


def load(sector):
    with open(os.path.join(ASSET, SECTOR[sector][0]), encoding="utf-8-sig") as f:
        crit = list(csv.DictReader(f))
    for c in crit:
        c["_names"] = [c["단위과제명"]] + [x.strip() for x in c.get("유사 단위과제", "").split(",") if x.strip()]
        c["_desc"] = c.get("단위과제 설명") or c.get("단위업무 설명", "")
        c["_func"] = " > ".join(x for x in (c.get("대기능", ""), c.get("중기능", ""), c.get("소기능", "")) if x)
    return crit


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("table", nargs="?")
    ap.add_argument("--sector", choices=sorted(SECTOR), required=True)
    ap.add_argument("--find", help="키워드로 가이드 단위과제 찾기")
    ap.add_argument("--threshold", type=float, default=0.8)
    ap.add_argument("-o", "--out", default="산출/가이드_대조.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    crit = load(a.sector)
    if a.find or not a.table:
        kw = re.sub(r"\s", "", a.find or "")
        hits = [c for c in crit if kw and (kw in re.sub(r"\s", "", " ".join(c["_names"]) + c["_desc"]))] if kw else crit[:20]
        for c in hits:
            print(f"{c['번호']:>3} {c['_func']} | {c['단위과제명']} | {c['보존기간']} | {c['_desc'][:60]}")
        print(f"{SECTOR[a.sector][1]} — {len(hits)}/{len(crit)}과제")
        return 0
    if a.table.lower().endswith((".xlsx", ".xlsm")):
        from openpyxl import load_workbook
        rows = [["" if v is None else str(v).strip() for v in r] for r in load_workbook(a.table, read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True)]
    else:
        rows = list(csv.reader(open_in(a.table)))
    rows = rows or [[]]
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
    cols = ["원본 행", "단위과제코드", "단위과제명", "보존기간", "가이드 번호", "가이드 기능", "가이드 단위과제", "맞춘 이름", "가이드 보존기간", "유사도", "판정", "책정사유"]
    if a.sector == "의료":
        cols += ["가이드 공개여부", "가이드 접근권한", "의료법 시행규칙 제15조①", "법정 최소", "법정 판정"]
    ws.append(cols)
    matched, short, law_short = set(), 0, []
    for n, r in enumerate(rows[hi + 1:], hi + 2):
        name = r[ni] if ni < len(r) else ""
        per = re.sub(r"\s", "", r[pi] if pi < len(r) else "")
        if not name:
            continue
        k = key(name)
        best, score, via = None, 0.0, ""
        for c in crit:
            for nm in c["_names"]:
                sc = 1.0 if key(nm) == k else difflib.SequenceMatcher(None, k, key(nm)).ratio()
                if sc > score:
                    best, score, via = c, sc, nm
        law = medical_law(name, best["_desc"] if best and score >= a.threshold else "") if a.sector == "의료" else None
        law_judge = ""
        if law:
            law_judge = "법정 최소 미달 — 기준표 보존기간을 늘림" if per in RANK and RANK[per] < RANK[law[2]] else ("충족" if per in RANK else "보존기간 표기 확인")
            if law_judge.startswith("법정"):
                law_short.append([n, name, per, law[0], law[1], law[2]])
        if not best or score < a.threshold:
            if law:
                ws.append([n, r[ci] if ci is not None and ci < len(r) else "", name, per, "", "", "", "", "", "", "가이드 대응 과제 없음", "", "", "",
                           f"{law[0]} {law[1]}", law[2], law_judge])
            continue
        matched.add(best["번호"])
        g = best["보존기간"]
        if g not in RANK:
            judge = f"가이드 '{g}' — 책정사유대로 개별 판단"
        elif per in RANK and RANK[per] < RANK[g]:
            judge = f"기준표({per})가 가이드({g})보다 짧음 — 책정 사유 확인"
            short += 1
        elif per != g:
            judge = "가이드와 다름(더 길거나 표기 다름)"
        else:
            judge = "같음"
        row = [n, r[ci] if ci is not None and ci < len(r) else "", name, per, best["번호"], best["_func"], best["단위과제명"],
               via if via != best["단위과제명"] else "", g, f"{score:.2f}", judge, best["보존기간 책정사유"][:300]]
        if a.sector == "의료":
            row += [best.get("공개여부", ""), best.get("접근권한", ""), f"{law[0]} {law[1]}" if law else "", law[2] if law else "", law_judge]
        ws.append(row)
    miss = wb.create_sheet("가이드에만 있는 과제")
    miss.append(["번호", "기능", "단위과제", "보존기간", "설명"])
    for c in crit:
        if c["번호"] not in matched:
            miss.append([c["번호"], c["_func"], c["단위과제명"], c["보존기간"], c["_desc"][:200]])
    if a.sector == "의료":
        lw = wb.create_sheet("의료법 법정 보존기간")
        lw.append(["「의료법 시행규칙」 제15조(진료기록부 등의 보존) 제1항 — 의료인·의료기관 개설자의 보존 의무 [시행 2026. 6. 12.]"])
        lw.append(["호", "기록 종류", "법정 보존기간", "찾는 낱말"])
        for m in MEDICAL_LAW:
            lw.append([m[0], m[1], m[2], m[3].replace("\\s*", "")])
        lw.append([])
        lw.append(["단서", "계속적인 진료에 필요하면 1회에 한정해 각 호 기간의 범위에서 연장 보존할 수 있다."])
        lw.append(["②·③", "마이크로필름·광디스크 등에 원본대로 수록해 보존할 수 있고, 필름 표지에 촬영 일시·촬영책임자 성명을 적고 서명 또는 날인한다."])
        lw.append(["관계", "법정 기간은 최소다. 공공기록물로서 기준표 보존기간이 더 길면 기준표대로 두고, 짧으면 기준표를 법정 기간 이상으로 고친다(가이드보다 법령 우선)."])
        lw.append([])
        lw.append(["법정 최소 미달 행"])
        lw.append(["원본 행", "단위과제명", "기준표 보존기간", "호", "기록 종류", "법정 보존기간"])
        for x in law_short:
            lw.append(x)
    s = wb.create_sheet("요약")
    for row in (["가이드", SECTOR[a.sector][1]], ["가이드 단위과제", len(crit)], ["기준표와 맞춘 과제", len(matched)], ["가이드보다 짧은 과제", short],
                *([["의료법 법정 최소 미달", len(law_short)]] if a.sector == "의료" else []),
                ["주의", "가이드는 권고다. 발간 뒤 법령·직제 변경, 개별 법령의 보존기간(우선)을 확인한다. '가이드에만 있는 과제'는 빠졌는지 이름이 다른지 본다."]):
        s.append(row)
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    extra = f" · 의료법 법정 최소 미달 {len(law_short)}" if a.sector == "의료" else ""
    print(f"{a.sector}: 가이드 {len(crit)}과제 · 맞춤 {len(matched)} · 가이드보다 짧음 {short}{extra} → {a.out}")
    return 1 if short or law_short else 0


if __name__ == "__main__":
    sys.exit(main())
