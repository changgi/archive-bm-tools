#!/usr/bin/env python3
"""보존 의무 ↔ 벌칙·과태료 연결 — 법률의 벌칙·과태료 조에서 '…을 보존하지 아니한 자'를 찾아 그 의무 조문과 제재를 잇는다.

  python statutory_penalties.py --bodies 원문폴더 --names 이름표.json [--bodies … --names …] \
      --items assets/law/statutory_items.csv -o assets/law/statutory_penalties.csv

- 벌칙·과태료·양벌규정 조의 항(제재: 'N년 이하의 징역 또는 N천만원 이하의 벌금', 'N백만원 이하의 과태료')과
  그 아래 호(위반 행위: '제N조제M항을 위반하여 장부를 보존하지 아니한 자')를 짝짓는다.
- 위반 행위에 보존·보관·비치·기록·작성이 들고 '아니한/않은/거짓' 같은 낱말이 있는 것만 남긴다.
- 위반 행위가 가리키는 조(항)를 위임 추적 목록(statutory_items.csv)의 근거 경로 첫 마디와 맞대어 몇 행이 걸리는지 붙인다.
- 별표 표 행: statutory_tables.csv(같은 폴더)에서 그 법률·시행령·시행규칙의 별표가 정한 기간 행 수 — 위임 추적 행이 0이어도 기간이 별표에 있을 수 있다.
- 금액은 법률 본문의 '상한'이다. 실제 부과기준(감경·가중·위반 횟수)은 시행령 별표에 있다 — klaw_mcp get_penalties(duty=…)로 확인.
"""
import argparse
import collections
import csv
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import retention_tree as rt  # noqa: E402

PEN_TITLE = re.compile(r"벌칙|과태료|양벌|과징금|이행강제금")
SANCTION = re.compile(r"(\d+\s*년\s*이하의\s*(?:징역|금고)(?:\s*또는\s*[\d,]+\s*(?:억|천만|백만|만)?\s*원\s*이하의\s*벌금)?|[\d,]+\s*(?:억|천만|백만|만)?\s*원\s*이하의\s*(?:벌금|과태료))")
VIOL = re.compile(r"(?:보존|보관|비치|기록|작성|장부|서류)")
NEG = re.compile(r"아니한|않은|아니하거나|않거나|거짓|허위|파기|훼손")
KEEPNEG = re.compile(r"(?:보존|보관|비치|기록|작성)(?:[ㆍ·\s]*(?:또는|및)?\s*(?:보존|보관|비치|기록|작성|관리|유지))*\s*(?:을|를)?\s*(?:하지\s*)?(?:아니|않)|거짓(?:으로)?\s*(?:기록|작성)|허위로\s*(?:기록|작성)|(?:파기|훼손|변경)한")
REF = re.compile(r"제\s*(\d+)\s*조(?:의\s*(\d+))?(?:\s*제\s*(\d+)\s*항)?")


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


def gap_kind(arts, refs):
    """기간 행을 못 이은 제재 — 의무 조문을 읽어 까닭을 가름."""
    if not refs:
        return "의무 조문 못 읽음"
    m = re.match(r"(제\d+조(?:의\d+)?)(?:제(\d+)항)?", refs[0])
    body = next((b for j, t, b in arts if j == m.group(1)), "") if m else ""
    if body and m.group(2):
        body = dict(rt.hangs(body)).get(rt.CIRC[int(m.group(2)) - 1], body)
    if not body:
        return "의무 조문 못 읽음"
    if rt.PERIOD.search(body) and re.search(r"보존|보관", body):
        return "틈: 기간이 법 본문에 있음(추적 확인)"
    if re.search(r"(?:대통령령|부령|총리령|규칙)\s*(?:으로|로)\s*정하는\s*기간", body):
        return "틈: 기간을 하위 법령에 맡김(못 따라감)"
    if re.search(r"(?:대통령령|부령|총리령|규칙)\s*(?:으로|로)\s*정하는\s*바", body):
        return "방법만 맡김 — 하위 법령에도 기간 없음"
    if re.search(r"보존|보관", body):
        return "법에 기간 없음"
    return "보존 아닌 의무"


def kind_of(s):
    return "징역·벌금" if re.search(r"징역|금고", s) else "벌금" if "벌금" in s else "과태료" if "과태료" in s else ""


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--bodies", action="append", required=True)
    ap.add_argument("--names", action="append", required=True)
    ap.add_argument("--items", default=os.path.join(HERE, "..", "assets", "law", "statutory_items.csv"))
    ap.add_argument("-o", "--out", required=True)
    a = ap.parse_args()
    refuse_overwrite(a)
    names = {}
    for nf in a.names:
        for k, v in json.load(open(nf, encoding="utf-8")).items():
            if isinstance(v, dict):
                names.setdefault(k, v)
    files = {}
    for d in a.bodies:
        for f in os.listdir(d):
            k = f.rsplit(".", 1)[0]
            if k in names and names[k].get("종류") == "법률" and k not in files:
                files[k] = os.path.join(d, f)
    items = list(csv.DictReader(open(a.items, encoding="utf-8-sig"))) if os.path.exists(a.items) else []
    root = collections.Counter()
    for r in items:
        for seg in r["근거 경로"].split(" → "):
            m = re.match(r"(.+?)\s+(제\d+조(?:의\d+)?)", seg)
            if m:
                root[(m.group(1), m.group(2))] += 1
        base = re.sub(r"\s*(시행령|시행규칙)$", "", r["법령"])
        root[(base, "하위")] += 1
    tpath = os.path.join(os.path.dirname(os.path.abspath(a.items)), "statutory_tables.csv")
    tabs = collections.Counter()
    if os.path.exists(tpath):  # 별표 표로 기간을 정한 하위 법령('…기간이란 별표 5에 따른 기간을 말한다')
        for r in csv.DictReader(open(tpath, encoding="utf-8-sig")):
            if r.get("보존기간"):
                tabs[re.sub(r"\s*(시행령|시행규칙)$", "", r["법령"])] += 1
    rows = []
    for k, fn in sorted(files.items(), key=lambda x: names[x[0]]["이름"]):
        law = names[k]["이름"]
        arts = rt.articles(open(fn, encoding="utf-8", errors="ignore").read())
        for jo, title, body in arts:
            if not PEN_TITLE.search(title):
                continue
            for hp in re.split(r"(?=[①-⑳])", body):
                hn = hp[0] if hp and hp[0] in rt.CIRC else ""
                sm = SANCTION.search(hp)
                sanction = re.sub(r"\s+", " ", sm.group(1)) if sm else ""
                its = re.split(r"\s(?=\d{1,2}(?:의\d)?\.\s)", hp)
                for it in its[1:] if len(its) > 1 else [hp]:
                    t = re.sub(r"\s*<[^>]*>", "", it).strip()
                    if not (VIOL.search(t) and NEG.search(t)):
                        continue
                    if not KEEPNEG.search(t):
                        continue  # '장부 열람 요구에 응하지 아니한 자'·'자료 제출 요구를 거부'는 보존 의무 위반이 아님
                    refs = []
                    for m in REF.finditer(t):
                        j = f"제{m.group(1)}조" + (f"의{m.group(2)}" if m.group(2) else "")
                        refs.append(j + (f"제{m.group(3)}항" if m.group(3) else ""))
                    num = (re.match(r"(\d{1,2}(?:의\d)?)\.", t) or [None, ""])[1]
                    linked = sum(root.get((law, re.sub(r"제\d+항$", "", x)), 0) for x in refs)
                    vt = "보존·보관" if re.search(r"보존|보관", t) else "비치" if "비치" in t else "거짓 기록·작성" if re.search(r"거짓|허위", t) and not re.search(r"(?:기록|작성)[^.]{0,8}(?:하지\s*)?(?:아니|않)", t) else "기록·작성"
                    linked_tab = tabs.get(law, 0)
                    src_kind = "위임 추적" if linked else ("별표 표" if linked_tab else gap_kind(arts, refs))
                    rows.append({"기간 찾은 곳": src_kind, "법률": law, "벌칙 조": f"{jo}({title})", "항": hn, "호": num, "제재": sanction, "제재 종류": kind_of(sanction or hp), "위반 유형": vt,
                                 "의무 조문": " · ".join(dict.fromkeys(refs)), "위반 행위": re.sub(r"^\d{1,2}(?:의\d)?\.\s*", "", t)[:240],
                                 "위임 추적 행(같은 조)": linked, "하위 법령 행": root.get((law, "하위"), 0), "별표 표 행": tabs.get(law, 0)})
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, "w", encoding="utf-8-sig", newline="") as f:
        cols = ["기간 찾은 곳", "법률", "벌칙 조", "항", "호", "제재", "제재 종류", "위반 유형", "의무 조문", "위반 행위", "위임 추적 행(같은 조)", "하위 법령 행", "별표 표 행"]
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)
    c = collections.Counter(r["제재 종류"] for r in rows)
    print(f"법률 {len(files)}개에서 보존·기록 의무 위반 제재 {len(rows)}건(법률 {len({r['법률'] for r in rows})}개) — " + " · ".join(f"{k or '미상'} {v}" for k, v in c.most_common()) + f" → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
