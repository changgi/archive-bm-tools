#!/usr/bin/env python3
"""기관 한 곳의 '법정 업무 프로필' — 왜 있는지(직제 직무·소관 법령의 목적), 무엇을 해야 하는지(의무·권한 업무 유형),
누구와 겹치는지(수평·수직 겹침, 과 단위 주제 겹침), 그래서 어떤 기록을 얼마나 남겨야 하는지(법정 보존 의무)를 한 장으로.

  python agency_profile.py 고용노동부 [-o 산출/고용노동부_법정업무.md] [--assets 폴더]

읽는 것(모두 이 스킬의 assets — `--local`이면 assets/local의 행정규칙·자치법규 지도, retention-review의 assets/law) — 네트워크 없음:
  institutions.csv · units.csv · laws.csv · agencies.csv · overlaps.csv · topic_overlaps.csv · delegations.csv
  registry/central_agencies.csv · registry/public_institutions.csv (기관 명부 — 정부조직법 · ALIO · 클린아이)
  ../retention-review/assets/law/statutory_items.csv (위임 추적 목록 — 소관 법령의 보존 의무)
결과는 '후보 지도'다. 겹침은 같은 낱말을 맡는 곳을 기계로 모은 것이라, 실제 중복인지는 조문을 읽고 사람이 판단한다.
"""
import argparse
import collections
import csv
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "..", "assets")
ITEMS = os.path.join(HERE, "..", "..", "retention-review", "assets", "law", "statutory_items.csv")


def load(d, name):
    p = os.path.join(d, name)
    return list(csv.DictReader(open(p, encoding="utf-8-sig"))) if os.path.exists(p) else []


def same(a, b):
    return re.sub(r"\s", "", a) == re.sub(r"\s", "", b)


KEY = lambda n: re.sub(r"[\sㆍ·]|\(재\)|재단법인|\(주\)|주식회사|\(사\)|사단법인|㈜|농업회사법인", "", n or "")


def registry(name):
    """기관 명부(정부조직법 · ALIO · 클린아이)에서 이 기관을 찾는다."""
    d = os.path.join(ASSETS, "registry")
    out = []
    for r in load(d, "central_agencies.csv"):
        if KEY(r["기관"]) == KEY(name):
            out.append(f"- 중앙행정기관({r['구분']}) — 근거: {r['근거']} (기준 {r['기준일']})")
    for r in load(d, "public_institutions.csv"):
        if KEY(r["기관"]) == KEY(name):
            where = (f" · 주무기관 {r['주무기관·시도']}" if r["구분"] == "공공기관" else f" · 시도 {r['주무기관·시도']}") if r["주무기관·시도"] else ""
            out.append(f"- {r['구분']} · {r['유형']}{where}{' · 소재지 ' + r['소재지'] if r['소재지'] else ''} — 출처: {r['출처']} (기준 {r['기준일']})")
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("agency", help="기관 이름(예: 고용노동부, 산림청, 광역자치단체(시ㆍ도))")
    ap.add_argument("--assets", default=ASSETS)
    ap.add_argument("--local", action="store_true", help="행정규칙·자치법규 지도(assets/local)로 — 지자체·교육청·지방의회·행정규칙의 '기관의 장'")
    ap.add_argument("--items", default=ITEMS)
    ap.add_argument("--top", type=int, default=15)
    ap.add_argument("-o", "--out")
    a = ap.parse_args()
    name, top = a.agency.strip(), a.top
    if a.local and a.assets == ASSETS:
        a.assets = os.path.join(ASSETS, "local")
    inst = [r for r in load(a.assets, "institutions.csv") if same(r["기관"], name)]
    units = [r for r in load(a.assets, "units.csv") if same(r["기관"], name)]
    laws = [r for r in load(a.assets, "laws.csv") if same(r["소관부처"], name)]
    ag = next((r for r in load(a.assets, "agencies.csv") if same(r["기관"], name)), None)
    reg = registry(name)
    if not (inst or units or laws or ag or reg):
        cands = sorted({r["기관"] for r in load(a.assets, "agencies.csv") if name[:2] in r["기관"]})[:20]
        print(f"'{name}'을(를) 찾지 못했습니다." + (f" 비슷한 이름: {', '.join(cands)}" if cands else ""), file=sys.stderr)
        return 2
    ov = [r for r in load(a.assets, "overlaps.csv") if re.search(r"(?:^| · )" + re.escape(name) + r"\(", r["기관"])]
    tp = [r for r in load(a.assets, "topic_overlaps.csv") if name in r["부처"].split(" · ")]
    dl = [r for r in load(a.assets, "delegations.csv") if name in r["위임자"] or name in r["수임자"]]
    lawset = {r["법령"] for r in laws}
    items = [r for r in load("", a.items) if re.sub(r"\s*(?:시행령|시행규칙)$", "", r["법령"]) in lawset or r["법령"] in lawset] if os.path.exists(a.items) else []
    L = [f"# {name} — 법정 업무 프로필", ""]
    L += ["## 0. 어떤 기관인가 — 기관 명부", ""] + (reg or ["- 정부조직법 중앙행정기관·ALIO 공공기관·클린아이 지방공공기관 명부에 없음 — 설치 근거(직제·특별법·조례)로 성격을 확인"]) + [""]
    L += ["## 1. 왜 있는가 — 직제가 정한 직무", ""]
    for r in inst:
        L.append(f"- {r['직무']} ({r['근거']})" + (f" · 소속기관: {r['소속기관']}" if r.get("소속기관") else ""))
    if not inst:
        L.append("- 직제(대통령령)에서 '…사무를 관장한다' 문장을 찾지 못함 — 설치 근거 법률·조례를 확인")
    vals = collections.Counter(v for r in laws for v in r["지키려는 가치"].split(" · ") if v)
    L += ["", f"## 2. 무엇을 지키려고 — 소관 법령 {len(laws)}개의 목적(제1조)", ""]
    if vals:
        L.append("- 목적이 지키려는 가치: " + " · ".join(f"{k}({v})" for k, v in vals.most_common(8)))
    for r in sorted(laws, key=lambda r: (r["종류"] != "법률", r["법령"]))[:top]:
        dept = r["담당과"].strip(" ,") if r["담당과"].strip(" ,") != r["소관부처"].strip() else ""
        L.append(f"- 「{r['법령']}」({r['종류'] or '자치법규·행정규칙'}{', ' + dept if dept else ''}): {r['목적'][:140]}")
    if ag:
        L += ["", "## 3. 무엇을 해야 하나 — 조문 속 주체로서", "",
              f"- 주체로 나오는 법령 {ag['주체로 나오는 법령 수']}개 · 의무 문장 {ag['의무 문장']} · 권한 문장 {ag['권한 문장']} · 규정 문장 {ag['규정 문장']}",
              f"- 업무 유형: {ag['주요 업무 유형']}"]
    if units:
        byu = collections.defaultdict(list)
        for r in units:
            byu[r["조직단위"]].append(r["분장 사무"])
        L += ["", f"## 4. 과 단위 분장 사무 — {len(byu)}개 단위 · {len(units)}개 사무 (BRM 단위과제와 맞대는 단위)", ""]
        for u, ss in list(byu.items())[:top]:
            L.append(f"- **{u}**: " + " / ".join(s[:50] for s in ss[:4]) + (f" 외 {len(ss) - 4}" if len(ss) > 4 else ""))
    L += ["", f"## 5. 누구와 겹치나 — 같은 업무·같은 대상 {len(ov)}건, 같은 정책 주제 {len(tp)}건", ""]
    for r in ov[:top]:
        L.append(f"- [{r['구분']} · {r.get('겹침 성격', '')}] {r['업무 유형']} — '{r['대상']}': {r['기관'][:160]}")
    for r in tp[:top]:
        L.append(f"- [주제] '{r['정책 낱말']}' — {r['부처 수']}개 부처: {r['부처'][:160]}")
    if dl:
        L += ["", f"## 6. 위임·위탁 — {len(dl)}건", ""]
        for r in dl[:top]:
            L.append(f"- {r['위임자']} → {r['수임자']} ({r['종류']}, 「{r['법령']}」 {r['조문']})")
    per = collections.Counter(r["보존기간"] for r in items if r["보존기간"])
    L += ["", f"## 7. 그래서 남겨야 할 기록 — 소관 법령의 법정 보존 의무 {len(items)}행", ""]
    if per:
        L.append("- 보존기간 분포: " + " · ".join(f"{k} {v}" for k, v in per.most_common(10)))
    for r in items[:top]:
        L.append(f"- 「{r['법령']}」 {r['조문']}{r['항']}{r['호'] and r['호'] + '호'} — {r['기록(항목)'][:60]}: **{r['보존기간']}** ({r['상태']})")
    L += ["", "> 기계로 모은 후보 지도다. 겹침·위임은 조문 원문을 읽고 판단하고, 보존 의무는 retention-review의 점검 표·위임 추적 목록으로 다시 확인한다."]
    txt = "\n".join(L) + "\n"
    if a.out:
        os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
        open(a.out, "w", encoding="utf-8").write(txt)
        print(f"{name}: 소관 법령 {len(laws)} · 분장 사무 {len(units)} · 겹침 {len(ov)}+{len(tp)} · 보존 의무 {len(items)}행 → {a.out}")
    else:
        sys.stdout.write(txt)
    return 0


if __name__ == "__main__":
    sys.exit(main())
