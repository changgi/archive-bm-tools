#!/usr/bin/env python3
"""보고서·공문 HWPX 만들기: 마크다운 본문을 한글(HWPX) 문서로 만들거나, 기관 서식(.hwpx)의 자리표시를 채운다.

사용:
  새 문서   python make_hwpx.py --md 보고.md -o 산출/보고.hwpx [--header "가상시 기록관"] [--page-number]
  서식 채움 python make_hwpx.py --template 기관서식.hwpx --values 값.xlsx [--md 본문.md] -o 산출/공문.hwpx
값 파일:  2열(키, 값) xlsx·csv 또는 JSON 객체.
          키 '제목'      → 서식 안 {{제목}} 을 값으로 바꾼다.
          키 '칸:수신자' → 서식 표에서 '수신자' 칸의 오른쪽 칸에 값을 넣는다.
마크다운: 제목(#~####), 문단, -/1. 목록, | 표 |, **굵게**. (python-hwpx text.append_markdown 범위)
점검:    저장 후 다시 열어 ① 스키마 검사(validate) ② 남은 {{…}} ③ 원문 줄이 모두 들어갔는지 ④ 개인정보 후보를 본다.
원칙:    결과 파일이 이미 있으면 덮어쓰지 않는다. 결재·발송은 사람이 한다. 한글 프로그램에서 열어 모양을 확인하기 전에는 완성이라 하지 않는다.
필요:    pip install python-hwpx (Apache-2.0)
"""
import argparse
import csv
import io
import json
import os
import re
import sys
import warnings
import zipfile

warnings.filterwarnings("ignore", category=DeprecationWarning)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "pii-redact", "scripts"))
try:
    from pii_scan import scan_text
except ImportError:
    scan_text = None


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


def load_values(path):
    if not path:
        return {}
    if path.lower().endswith(".json"):
        return {str(k): str(v) for k, v in json.load(open(path, encoding="utf-8")).items()}
    if path.lower().endswith(".csv"):
        rows = list(csv.reader(open_in(path)))
    else:
        import openpyxl
        rows = [["" if c is None else str(c) for c in r] for r in openpyxl.load_workbook(path, data_only=True).worksheets[0].iter_rows(values_only=True)]
    if rows and rows[0][:2] in (["키", "값"], ["key", "value"]):
        rows = rows[1:]
    return {r[0].strip(): (r[1] if len(r) > 1 else "") for r in rows if r and r[0].strip()}


def md_lines(md):
    """본문 확인용: 마크다운 표시를 걷어낸 줄들."""
    out = []
    for line in md.splitlines():
        s = line.strip()
        if not s or re.fullmatch(r"\|?\s*:?-{3,}.*", s):
            continue
        s = re.sub(r"^#{1,6}\s*|^[-*]\s+|^\d+\.\s+|\*\*|\*", "", s)
        if s.startswith("|"):
            out += [c.strip() for c in s.strip("|").split("|") if c.strip()]
        else:
            out.append(s)
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--md")
    ap.add_argument("--template")
    ap.add_argument("--values")
    ap.add_argument("--header")
    ap.add_argument("--page-number", action="store_true")
    ap.add_argument("-o", "--out", required=True)
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    if not a.md and not a.template:
        print("입력 오류: --md 또는 --template 중 하나는 있어야 합니다.")
        return 2
    if os.path.exists(a.out):
        print(f"덮어쓰지 않음: {a.out} 이(가) 이미 있습니다.")
        return 2
    try:
        from hwpx.document import HwpxDocument
    except ImportError:
        print("python-hwpx가 없습니다: pip install python-hwpx")
        return 2

    doc = HwpxDocument.open(a.template) if a.template else HwpxDocument.new()
    vals = load_values(a.values)
    filled, missing_label = 0, []
    for k, v in vals.items():
        if k.startswith("칸:"):
            label = k[2:].strip()
            hits = doc.tables.find_cell_by_label(label).get("matches", [])
            if not hits:
                missing_label.append(label)
                continue
            tables = doc.tables.all if isinstance(doc.tables.all, list) else list(doc.tables.all())
            for h in hits:
                t = tables[h["table_index"]]
                t.set_cell_text(h["target_cell"]["row"], h["target_cell"]["col"], v)
                filled += 1
        else:
            filled += doc.text.replace("{{" + k + "}}", v)
    md = open(a.md, encoding="utf-8").read() if a.md else ""
    if md:
        try:
            doc.text.append_markdown(md)  # python-hwpx 6.x
        except AttributeError:
            try:
                from hwpx_automation.markdown import append_markdown  # python-hwpx 7.0부터 따로 나뉨
            except ImportError:
                print('입력 오류: python-hwpx 7.0은 마크다운 변환이 빠졌습니다. python -m pip install "python-hwpx<7" 또는 python-hwpx-automation을 설치하세요.', file=sys.stderr)
                return 2
            append_markdown(doc, md)
    if a.header:
        try:
            doc.set_header_text(a.header)  # python-hwpx 6.x
        except AttributeError:
            doc.page.set_header(text=a.header)  # 7.0
    if a.page_number:
        doc.page.set_page_number()
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    try:
        doc.save_to_path(a.out)  # python-hwpx 6.x
    except AttributeError:
        doc.save(a.out)  # python-hwpx 7.0부터 save(path)로 합쳐짐

    chk = HwpxDocument.open(a.out)
    rep = chk.validate()
    plain = chk.text.plain()
    flat = re.sub(r"\s+", "", plain)
    left = sorted(set(re.findall(r"\{\{[^}]+\}\}", plain)))
    lost = [l for l in md_lines(md) if re.sub(r"\s+", "", l) not in flat]
    pii = scan_text(plain) if scan_text else []
    report = [f"# HWPX 점검 — {os.path.basename(a.out)}", "",
              f"- 스키마 검사(python-hwpx validate): {'통과' if rep.ok else '실패'}" + ("" if rep.ok else f" — {[str(i) for i in rep.issues][:5]}"),
              f"- 채운 값: {filled}개" + (f", 서식에 없는 칸: {', '.join(missing_label)}" if missing_label else ""),
              f"- 남은 자리표시: {', '.join(left) if left else '없음'}",
              f"- 본문 누락 줄: {len(lost)}" + ("".join(f"\n  - {l[:60]}" for l in lost[:10]) if lost else ""),
              f"- 개인정보 후보: {len(pii)}" + ("".join(f"\n  - {p[0]} {p[1]}" for p in pii[:10]) if pii else ""),
              "- 모양 확인: 한글 프로그램에서 열어 보기 전에는 완성이 아님(이 도구는 글자·구조만 점검)"]
    rp = os.path.splitext(a.out)[0] + "_점검.md"
    open(rp, "w", encoding="utf-8").write("\n".join(report) + "\n")
    ok = rep.ok and not left and not lost
    print(f"{'통과' if ok else '확인 필요'} · 값 {filled} · 남은 자리표시 {len(left)} · 누락 {len(lost)} · 개인정보 후보 {len(pii)} → {a.out}, {rp}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
