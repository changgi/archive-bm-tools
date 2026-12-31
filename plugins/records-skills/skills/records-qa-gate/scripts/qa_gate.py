#!/usr/bin/env python3
"""검수 게이트: 산출 목록을 기록의 4대 속성 기준으로 점검하고, 하나라도 실패하면 내보내지 않는다.

사용:
  python qa_gate.py 산출/목록.xlsx \
      [--source 원본/이관목록.xlsx --key 관리번호] \
      [--manifest 산출/bag/manifest-sha256.txt --data-dir 산출/bag] \
      [-o 산출/검수결과.md]

점검 항목
  비밀 차단 비밀 구분 열에 값이 있거나 셀에 'Ⅱ급 비밀'·'대외비' 같은 표시가 있으면 즉시 실패(AI 처리 대상 아님)
  진본성   --source를 주면 관리번호별 생산기관·생산일자가 원본 목록과 같은지
  무결성   --manifest를 주면 파일 해시가 manifest와 같은지
  신뢰성   '근거' 열이 있으면 비어 있는 행이 없는지
  이용가능성 점검할 행이 있는지, 필수 열 빈칸, 공개구분 값(공개·부분공개·비공개), 비공개 사유의 호수(1~8호)와 구체 사유,
           '공개' 행에 개인정보 후보가 남아 있는지, 생산일자 형식
종료 코드: 0 통과 · 1 실패 · 2 입력 오류
"""
import argparse
import csv
import datetime as dt
import hashlib
import io
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "pii-redact", "scripts"))
try:
    from pii_scan import scan_text  # 같은 저장소의 pii-redact 스킬을 재사용
except ImportError:
    scan_text = None

REQUIRED_DEFAULT = ["제목", "생산기관", "생산일자", "보존기간", "공개구분"]
ALIASES = {"제목": ["제목", "기록물건제목", "기록물철제목"], "관리번호": ["관리번호", "철관리번호", "기록물건등록번호"]}
DISCLOSURE = {"공개", "부분공개", "비공개"}
REASON_RX = re.compile(r"제?\s?([1-8])\s?호")
SECRET_COL_RX = re.compile(r"(비밀|보안등급|secret|classif)", re.I)
SECRET_EMPTY = {"", "-", "없음", "해당없음", "해당 없음", "일반", "n", "no", "x"}
SECRET_MARK_RX = re.compile(r"(Ⅰ|Ⅱ|Ⅲ|I{1,3}|[123])\s?급\s?비밀|대외비|(?<![가-힣])비밀기록물")
DATE_RX = re.compile(r"^\d{4}([-.]\d{1,2}([-.]\d{1,2})?)?$")
KST = dt.timezone(dt.timedelta(hours=9))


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


def read_sheets(path):
    """[(시트 이름, 머리글, [(실제 행 번호, {열: 값})])] — 엑셀은 숨은 시트까지 모두 읽는다."""
    ext = os.path.splitext(path)[1].lower()
    if ext == ".xlsx":
        import openpyxl
        raw = [(ws.title, [["" if v is None else str(v).strip() for v in r] for r in ws.iter_rows(values_only=True)])
               for ws in openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets]
    else:
        with open_in(path) as f:
            raw = [("", [[c.strip() for c in r] for r in csv.reader(f)])]
    out = []
    for name, rows in raw:
        rows = [(n, r) for n, r in enumerate(rows, 1) if any(r)]
        if not rows:
            continue
        head = rows[0][1]
        out.append((name, head, [(n, dict(zip(head, r + [""] * (len(head) - len(r))))) for n, r in rows[1:]]))
    if not out:
        raise ValueError(f"{path} — 내용이 없습니다(빈 파일이거나 빈 시트).")
    return out


def col(head, name):
    for cand in ALIASES.get(name, [name]):
        if cand in head:
            return cand
    return None


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("table")
    ap.add_argument("--required", default=",".join(REQUIRED_DEFAULT))
    ap.add_argument("--source")
    ap.add_argument("--key", default="관리번호")
    ap.add_argument("--manifest")
    ap.add_argument("--data-dir")
    ap.add_argument("-o", "--out", default="산출/검수결과.md")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()

    try:
        sheets = read_sheets(a.table)
        src_sheets = read_sheets(a.source) if a.source else []
    except Exception as e:
        print(f"입력 오류: {e}", file=sys.stderr)
        return 2
    fails = {"비밀 차단": [], "진본성": [], "무결성": [], "신뢰성": [], "이용가능성": []}
    note = []

    # 점검할 표: 첫 시트와, 머리글이 같은 시트(부서별로 나눈 목록). 나머지 시트도 비밀 표시는 본다
    head = sheets[0][1]
    tables = [t for t in sheets if set(t[1]) == set(head)]
    others = [t for t in sheets if set(t[1]) != set(head)]
    many = len(tables) > 1
    rows = [((f"{name}!" if many else "") + f"{n}행", x) for name, _, body in tables for n, x in body]
    if not rows:
        fails["이용가능성"].append("점검할 행이 없음 — 머리글만 있거나 다른 시트에 목록이 있음")
    for name, h, body in others:
        cells = [(1, c) for c in h] + [(n, v) for n, x in body for v in x.values()]
        for n, v in cells:
            m = SECRET_MARK_RX.search(v)
            if m:
                fails["비밀 차단"].append(f"{name}!{n}행 비밀 표시 발견: {m.group(0)}")
        for c in (c for c in h if SECRET_COL_RX.search(c) and "비공개" not in c):
            fails["비밀 차단"] += [f"{name}!{n}행 {c} = '{x[c]}' — 비밀기록물은 AI 처리 대상이 아님" for n, x in body if x[c].strip().lower() not in SECRET_EMPTY]
    if others:
        note.append(f"머리글이 다른 시트 {len(others)}개({', '.join(t[0] for t in others[:8])})는 비밀 표시만 보고 다른 점검은 하지 않음")

    # 비밀 차단: 비밀 구분 열 또는 비밀 표시
    secret_cols = [h for h in head if SECRET_COL_RX.search(h) and "비공개" not in h]
    for i, r in rows:
        for c in secret_cols:
            if r[c].strip().lower() not in SECRET_EMPTY:
                fails["비밀 차단"].append(f"{i} {c} = '{r[c]}' — 비밀기록물은 AI 처리 대상이 아님")
        marks = {m.group(0) for v in r.values() for m in SECRET_MARK_RX.finditer(v)}
        if marks:
            fails["비밀 차단"].append(f"{i} 비밀 표시 발견: {', '.join(sorted(marks))}")

    # 이용가능성: 필수 열
    for name in [s.strip() for s in a.required.split(",") if s.strip()]:
        c = col(head, name)
        if not c:
            fails["이용가능성"].append(f"필수 열 없음: {name}")
            continue
        for i, r in rows:
            if not r[c]:
                fails["이용가능성"].append(f"{i} {c} 빈칸")

    disc = col(head, "공개구분")
    reason = col(head, "비공개사유") or col(head, "비공개 사유")
    date = col(head, "생산일자")
    for i, r in rows:
        if disc and r[disc]:
            v = r[disc].replace(" ", "")
            if v not in DISCLOSURE:
                fails["이용가능성"].append(f"{i} 공개구분 값이 표준과 다름: '{r[disc]}'")
            elif v in ("부분공개", "비공개"):
                txt = r.get(reason, "") if reason else ""
                if not REASON_RX.search(txt):
                    fails["이용가능성"].append(f"{i} {v}인데 정보공개법 제9조 호수(1~8호)가 없음")
                elif len(REASON_RX.sub("", txt).strip(" ,·-()")) < 4:
                    fails["이용가능성"].append(f"{i} 비공개 사유가 호수뿐이고 구체 사유가 없음")
            elif v == "공개" and scan_text:
                hits = scan_text(" | ".join(r.values()))
                if hits:
                    kinds = ", ".join(sorted({h[0] for h in hits}))
                    fails["이용가능성"].append(f"{i} '공개'인데 개인정보 후보 남음: {kinds}")
        if date and r[date] and not DATE_RX.match(r[date]):
            fails["이용가능성"].append(f"{i} 생산일자 형식 확인 필요: '{r[date]}'")
    if not scan_text:
        note.append("pii-redact 스킬을 찾지 못해 개인정보 점검을 건너뜀")

    # 신뢰성: 근거 열
    ev = col(head, "근거")
    if ev:
        for i, r in rows:
            if not r[ev]:
                fails["신뢰성"].append(f"{i} 판단 근거 빈칸")
    else:
        note.append("'근거' 열이 없어 신뢰성(판단 근거) 점검을 건너뜀")

    # 진본성: 원본 목록 대조
    if a.source:
        sh = src_sheets[0][1]
        srows = [x for t in src_sheets if set(t[1]) == set(sh) for _, x in t[2]]
        k_out, k_src = col(head, a.key), col(sh, a.key)
        if not (k_out and k_src):
            fails["진본성"].append(f"대조 키 열 '{a.key}'가 한쪽에 없음")
        else:
            src = {r[k_src]: r for r in srows}
            for name in ("생산기관", "생산일자"):
                if not (col(head, name) and col(sh, name)):
                    note.append(f"'{name}' 열이 한쪽에 없어 원본과 견주지 못함")
            seen = {}
            for i, r in rows:
                if r[k_out] in seen and r[k_out]:
                    fails["진본성"].append(f"{i} {r[k_out]}: {seen[r[k_out]]}과 {a.key}가 겹침")
                seen.setdefault(r[k_out], i)
            lost = [k for k in src if k and k not in seen]
            if lost:
                note.append(f"원본 목록에 있는데 이 표에 없는 {a.key} {len(lost)}건({', '.join(lost[:5])}{' …' if len(lost) > 5 else ''}) — 일부만 뽑은 표가 아니면 빠진 것")
            for i, r in rows:
                s = src.get(r[k_out])
                if s is None:
                    fails["진본성"].append(f"{i} {r[k_out]}: 원본 목록에 없음")
                    continue
                for name in ("생산기관", "생산일자"):
                    co, cs = col(head, name), col(sh, name)
                    if co and cs and r[co] != s[cs]:
                        fails["진본성"].append(f"{i} {r[k_out]} {name} 불일치: '{r[co]}' ≠ 원본 '{s[cs]}'")
    else:
        note.append("--source가 없어 진본성(원본 대조) 점검을 건너뜀")

    # 무결성: manifest 대조
    if a.manifest:
        base = a.data_dir or os.path.dirname(a.manifest)
        listed = 0
        with open_in(a.manifest) as f:
            for line in f:
                line = line.strip("\r\n")  # 윈도 줄바꿈의 \r 이 파일 이름에 붙지 않게
                if not line.strip():
                    continue
                m = re.match(r"([0-9A-Fa-f]{64})\s+\*?(.+)$", line)  # '*'는 sha256sum -b 표시
                if not m:
                    fails["무결성"].append(f"해시 목록을 읽지 못한 줄: {line[:60]}")
                    continue
                digest, rel = m[1].lower(), m[2]
                listed += 1
                p = os.path.join(base, rel)
                if not os.path.exists(p):
                    fails["무결성"].append(f"파일 없음: {rel}")
                elif sha256(p) != digest:
                    fails["무결성"].append(f"해시 불일치: {rel}")
        if not listed:
            fails["무결성"].append("해시 목록이 비어 있음 — 대조한 파일이 없음")
    else:
        note.append("--manifest가 없어 무결성(해시) 점검을 건너뜀")

    total = sum(len(v) for v in fails.values())
    now = dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M KST")
    lines = [f"# 검수 결과 — {'통과' if total == 0 else '실패'}", "",
             f"- 대상: `{a.table}` ({len(rows)}행{f', 시트 {len(tables)}개' if many else ''})", f"- 시각: {now}", f"- 실패 {total}건", "",
             "| 속성 | 실패 | 첫 항목 |", "| --- | --- | --- |"]
    for k, v in fails.items():
        lines.append(f"| {k} | {len(v)} | {v[0] if v else '—'} |")
    for k, v in fails.items():
        if v:
            lines += ["", f"## {k}", *[f"- {x}" for x in v]]
    if note:
        lines += ["", "## 건너뛴 점검", *[f"- {x}" for x in note]]
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    with open(a.out, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"{'통과' if total == 0 else '실패'} · 실패 {total}건 · 건너뜀 {len(note)}건 → {a.out}")
    return 0 if total == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
