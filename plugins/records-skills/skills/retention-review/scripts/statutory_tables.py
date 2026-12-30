#!/usr/bin/env python3
"""별표 표의 보존기간 읽기 — '보존기간은 별표 N과 같다'처럼 표로 보존기간을 정한 별표를 받아, 같은 행의 기록과 기간을 짝짓는다.

  python statutory_tables.py --targets 별표목록.json --names 이름표.json … --cache 산출/별표원문 -o assets/law/statutory_tables.csv

- 별표목록: {"법령|일련번호": ["1", "2의3"], "행정규칙|…": […], "자치법규|…": […]} — 본문에서 '보존기간 … 별표 N'을 찾아 만든 것.
- 표는 PDF를 'pdftotext -layout'으로 글자 자리를 살려 뽑은 것(statutory_byl.py와 같은 캐시)을 읽는다.
  · 기간 칸: '영구'·'준영구'·'10년'·'3년 이상'·'6개월'처럼 칸 하나를 다 차지하는 기간.
  · 기간 칸이 왼쪽이면(보존기간 | 대상기록물) 같은 번호 묶음(1. 2. …가 다시 1.로 돌아갈 때까지)이 그 기간의 기록,
    오른쪽이면(기록 이름 | 보존기간) 같은 줄과 바로 앞 이어진 줄이 그 기간의 기록.
  · 국가법령정보센터 화면 표(┌─┬─┐ 테두리, klaw_mcp get_attached_form 본문과 같은 꼴)도 칸을 나눠 읽는다.
- 판독은 '후보'다. 칸이 비뚤게 뽑힌 표는 '확인 필요'로 남기고 원문 PDF 주소를 붙인다.
"""
import argparse
import csv
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

PCELL = re.compile(r"(?:영\s*구|준\s*영\s*구|\d+\s*(?:년|개월|일)(?:\s*(?:이상|간))?|\d+\s*년\s*\d+\s*개월)")
NUM = re.compile(r"^\s*(?:\d+(?:의\d+)?[.)]|[가-하][.)]|\(\d+\))\s*")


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


def norm(p):
    p = re.sub(r"\s+", "", p)
    return p.replace("간", "")


def segs(line):
    """줄 → [(시작 자리, 글자)] — 두 칸 넘는 띄어쓰기를 칸 경계로."""
    out = []
    for m in re.finditer(r"\S+(?:\s\S+)*", line):
        out.append((m.start(), m.group(0)))
    return out


def box_blocks(text):
    """┌─┬─┐ 테두리 표 → [[줄의 칸 목록, …], …] — 행 구분선(├) 사이 줄들을 한 묶음으로."""
    text = text.translate(str.maketrans({"┃": "│", "┠": "├", "┨": "┤", "┏": "┌", "┗": "└", "┓": "┐", "┛": "┘"}))  # klaw_mcp 본문의 굵은 테두리
    blocks, cur = [], []
    for ln in text.splitlines():
        if re.match(r"\s*[├┌└]", ln):
            if cur:
                blocks.append(cur)
            cur = []
            continue
        if "│" not in ln:
            continue
        cells = [c.strip() for c in ln.strip().strip("│").split("│")]
        if cur and len(cells) != len(cur[0]):
            continue
        cur.append(cells)
    if cur:
        blocks.append(cur)
    return blocks


def box_rows(text):
    """테두리 표 → [[칸1, 칸2, …], …] (한 묶음의 줄을 칸마다 이어 붙임)."""
    return [[re.sub(r"\s+", " ", " ".join(c)).strip() for c in zip(*b)] for b in box_blocks(text)]


def from_box(text):
    out = []
    isp = lambda c: bool(PCELL.fullmatch(re.sub(r"\s+", "", c) or "-"))
    for blk in box_blocks(text):
        cells = [re.sub(r"\s+", " ", " ".join(c)).strip() for c in zip(*blk)]
        pi = [i for i, c in enumerate(cells) if isp(c)]
        if len(pi) == 1:  # 묶음 하나 = 기간 하나
            p = norm(cells[pi[0]])
            rest = " ".join(c for i, c in enumerate(cells) if i != pi[0] and c)
            for it in re.split(r"\s(?=\d{1,2}(?:의\d)?\.\s)", " " + rest):
                it = NUM.sub("", it).strip()
                if len(it) >= 3:
                    out.append((it, p))
            continue
        # 한 묶음 안에 줄마다 기간이 다른 것(1. 머리 아래 가·나·다 목) — 줄 단위로, 기간 칸이 빈 줄은 앞 줄에 이어 붙임
        col = next((k for k in range(len(blk[0])) if sum(1 for ln in blk if isp(ln[k])) >= 2), None)
        if col is None:
            continue
        cur = None
        for ln in blk:
            name = " ".join(c for k, c in enumerate(ln) if k != col and c).strip()
            if ln[col] and isp(ln[col]):
                if cur:
                    out.append(cur)
                cur = (NUM.sub("", name).strip(), norm(ln[col]))
            elif cur and name and not NUM.match(name):
                cur = (cur[0] + " " + name, cur[1])
            elif cur:
                out.append(cur)
                cur = None
        if cur:
            out.append(cur)
    return [(a, b) for a, b in out if len(a) >= 3]


def from_layout(text):
    """pdftotext -layout 글자 → [(기록, 기간)]."""
    lines = [ln.rstrip() for ln in text.splitlines()]
    # 칸이 좁아 '준영구'·'영구'가 '준영'/'구'로 두 줄에 갈려 찍힌 표 — 다시 붙임
    for i, ln in enumerate(lines):
        m = re.match(r"(\s{0,2})(준\s*영|영)(?=\s|$)", ln)
        if not m:
            continue
        for j in range(i + 1, min(i + 4, len(lines))):
            mj = re.match(r"(\s{0,2})구(?=\s|$)", lines[j])
            if mj:
                lines[i] = ln[:m.start(2)] + ("준영구" if "준" in m.group(2) else "영구") + ln[m.end(2):]
                lines[j] = lines[j][:mj.start()] + " " * (mj.end() - mj.start()) + lines[j][mj.end():]
                break
    anchors = []  # (줄 번호, 칸 자리, 기간, 같은 줄 다른 칸 글자)
    for i, ln in enumerate(lines):
        ss = segs(ln)
        lm = re.match(r"(\s{0,4})(" + PCELL.pattern + r")(?=\s|$)(?!\s*(?:이상의|미만|동안|까지|이내|이하|간\s|의\s|을|를|부터|마다))", ln)
        if lm and len(ss) > 0 and not PCELL.fullmatch(ss[0][1].strip()):
            anchors.append((i, lm.start(2), norm(lm.group(2)), ln[lm.end():].strip()))
            continue
        for x, s in ss:
            if PCELL.fullmatch(s.strip()) and len(ss) <= 4:
                anchors.append((i, x, norm(s), " ".join(t for xx, t in ss if xx != x)))
                break
    if len(anchors) < 2:
        return []
    xs = sorted(a[1] for a in anchors)
    left = xs[len(xs) // 2] <= 8  # 기간 칸이 맨 왼쪽
    out = []
    if left:
        # 기간 하나가 나타나는 곳부터 다음 기간 직전까지가 한 묶음 — 가운데 정렬로 기간이 묶음 가운데 찍힌 표는 번호 '1.'에서 묶음을 끊음
        starts = []
        for k, (i, x, p, same) in enumerate(anchors):
            j = i
            while j - 1 > (anchors[k - 1][0] if k else -1) and not re.match(r"\s*1\.\s", lines[j]) and lines[j - 1].strip() and not PCELL.fullmatch(lines[j - 1].strip()):
                j -= 1
            starts.append(j)
        for k, (i, x, p, same) in enumerate(anchors):
            st, en = starts[k], (starts[k + 1] if k + 1 < len(anchors) else len(lines))
            block = " ".join(re.sub(r"^\s*" + PCELL.pattern + r"\s+", "", re.sub(r"\s{2,}", " ", lines[q]).strip()) if q == i else re.sub(r"\s{2,}", " ", lines[q]).strip() for q in range(st, en))
            block = re.sub(r"[<＜][^<>＜＞]{0,40}[>＞]", " ", block)
            for it in re.split(r"\s(?=\d{1,2}(?:의\d)?\.\s)", " " + block):
                it = NUM.sub("", it).strip()
                it = re.sub(r"\s*" + PCELL.pattern + r"\s*$", "", it)
                if len(it) >= 4 and not re.match(r"(?:보존|대상|비고|구분)", it):
                    out.append((it, p))
    else:
        prev = -1
        for i, x, p, same in anchors:
            ctx = [re.sub(r"\s{2,}", " ", lines[q]).strip() for q in range(max(prev + 1, i - 3), i) if lines[q].strip() and not re.match(r"\s*(?:보존|구분|비고)", lines[q])]
            ctx = [c for c in ctx if not NUM.match(c) or c == ctx[-1]] if ctx else []
            name = (" ".join(ctx[-2:]) + " " + same).strip() if not NUM.match(same or "x") else same
            name = NUM.sub("", name).strip()
            if len(name) >= 2:
                out.append((name[:200], p))
            prev = i
    return out


HEAD = re.compile(r"^\s*[\[［【〔(（]\s*(" + PCELL.pattern + r")\s*[\]］】〕)）]\s*$")


def from_heads(text):
    """'[영 구]' '[준영구]' '[10년]'처럼 기간을 머리로 두고 아래에 번호 항목을 늘어놓은 별표."""
    lines = text.splitlines()
    if sum(1 for ln in lines if HEAD.match(ln)) < 2:
        return []
    out, cur, buf = [], "", []

    def flush():
        if cur and buf:
            it = re.sub(r"\s+", " ", " ".join(buf)).strip()
            it = NUM.sub("", it)
            if len(it) >= 3 and not re.match(r"삭제\b", it):
                out.append((it[:200], cur))
    for ln in lines:
        h = HEAD.match(ln)
        if h:
            flush()
            cur, buf = norm(h.group(1)), []
            continue
        if re.match(r"\s*\d+(?:의\d+)?\.\s", ln):
            flush()
            buf = [ln.strip()]
        elif buf and ln.strip():
            buf.append(ln.strip())
    flush()
    return out


PROSE = re.compile(r"(?:(?:기록|작성|발급|접수|입력|등록)\S*\s*(?:일|날)\s*(?:로|으로)?부터|부터)?\s*(" + PCELL.pattern + r")\s*(?:간|이상|동안)?\s*(?:보관|보존)")
ITEMEND = re.compile(r"[:：]\s*(" + PCELL.pattern + r")\s*$")


def from_prose(text):
    """표가 아니라 글로 쓴 별표: '1. …의 정보: 20년', '…을 기록하고 … 2년간 보관해야 한다'."""
    out = []
    paras = re.split(r"\n(?=\s*(?:\d+(?:의\d+)?\.|[가-하]\.|\d+\))\s)", text)
    for para in paras:
        one = re.sub(r"\s+", " ", para).strip()
        head = NUM.sub("", one)
        m = ITEMEND.search(head.split(" 가. ")[0]) or ITEMEND.search(head[:160])
        if m:
            out.append((head[:m.start()].strip()[:200], norm(m.group(1))))
            continue
        for s in re.split(r"(?<=다\.)\s", head):
            pm = PROSE.search(s)
            if pm and re.search(r"(?:기록|장부|서류|대장|자료|내역|일지|정보)", s[:pm.start()]):
                out.append((s[:pm.start()].strip()[:200], norm(pm.group(1))))
    return [(a, b) for a, b in out if len(a) >= 4]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--targets", required=True)
    ap.add_argument("--names", action="append", default=[], help="일련번호 → 이름 JSON(법령·행정규칙·자치법규)")
    ap.add_argument("--cache", default="산출/별표원문")
    ap.add_argument("-o", "--out", required=True)
    a = ap.parse_args()
    refuse_overwrite(a)
    import statutory_byl as sb
    names = {}
    for nf in a.names:
        for k, v in json.load(open(nf, encoding="utf-8")).items():
            names.setdefault(k, re.sub(r"\s*\[시행.*$", "", v if isinstance(v, str) else v.get("이름", "")).strip())
    byl = sb.Byl(a.cache)
    for k_, f_ in list(byl.idx.items()):  # 표가 '<표>'로만 남은 옛 한글 파일 글자는 다시 받음(표를 살려 읽기)
        if k_.startswith("txt|") and f_ and os.path.exists(os.path.join(a.cache, f_)) and "<표>" in open(os.path.join(a.cache, f_), encoding="utf-8", errors="ignore").read():
            del byl.idx[k_]
    rows = []
    tg = json.load(open(a.targets, encoding="utf-8"))
    for key, nos in sorted(tg.items()):
        kind, seq = key.split("|")
        name = names.get(seq, seq)
        byl.idx[f"seq|{name}"] = [kind, seq]
        for no in nos:
            try:
                b = byl.find(name, no, kind)
            except Exception as e:  # noqa: BLE001
                print(f"  ⚠ {name} 별표 {no}: {e}", file=sys.stderr)
                b = None
            if not b or "없음" in b or not b.get("본문"):
                rows.append({"출처": kind, "법령": name, "별표": no, "제목": (b or {}).get("제목", ""), "기록(항목)": "", "보존기간": "",
                             "판독": "별표를 받지 못함" if not b else b.get("없음", "본문 없음(한글 파일만 있거나 그림)"), "주소": (b or {}).get("주소", "")})
                continue
            body = b["본문"]
            pairs = from_heads(body) or (from_box(body) if "│" in body else from_layout(body))
            how = "표 판독"
            if not pairs:
                pairs, how = from_prose(body), "글 판독"
            if not pairs:
                rows.append({"출처": kind, "법령": name, "별표": no, "제목": b["제목"], "기록(항목)": "", "보존기간": "",
                             "판독": "표에서 기간 칸을 찾지 못함 — 원문 확인", "주소": b.get("주소", "")})
            for it, p in pairs:
                if re.match(r"\s*삭제\s*(?:[<\[][^>\]]*[>\]]\s*)*$", it):
                    continue
                rows.append({"출처": kind, "법령": name, "별표": no, "제목": b["제목"], "기록(항목)": it, "보존기간": p,
                             "판독": how, "주소": b.get("주소", "")})
        byl.save()
    with open(a.out, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["출처", "법령", "별표", "제목", "기록(항목)", "보존기간", "판독", "주소"])
        w.writeheader()
        w.writerows(rows)
    ok = sum(1 for r in rows if r["판독"] in ("표 판독", "글 판독"))
    print(f"별표 {sum(len(v) for v in tg.values())}개 → 판독 {ok}행, 받지 못함·칸 못 찾음 {len(rows) - ok}건 → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
