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


def load(d, name):
    p = os.path.join(d, name)
    return list(csv.DictReader(open(p, encoding="utf-8-sig"))) if os.path.exists(p) else []


def same(a, b):
    return re.sub(r"\s", "", a) == re.sub(r"\s", "", b)


KEY = lambda n: re.sub(r"[\sㆍ·ᆞ]|\(재\)|재단법인|\(주\)|주식회사|\(사\)|사단법인|㈜|농업회사법인", "", n or "")


def registry(name):
    al = {KEY(r["별칭"]): r for r in load(os.path.join(ASSETS, "registry"), "aliases.csv")}
    if KEY(name) in al:
        out, kinds = registry(al[KEY(name)]["정식 이름"])
        return [f"- 별칭: '{name}' → 정식 이름 '{al[KEY(name)]['정식 이름']}' ({al[KEY(name)]['근거']})"] + out, kinds
    return _registry(name)


def _registry(name):
    """기관 명부(정부조직법·정부기구도·책임운영기관·ALIO·행안부 지방공공기관·행정기관위원회·정부24·지자체)에서 이 기관을 찾는다."""
    d = os.path.join(ASSETS, "registry")
    k, out, kinds = KEY(name), [], set()
    for r in load(d, "constitutional_bodies.csv"):
        if KEY(r["기관"]) == k:
            out.append(f"- {r['구분']} — 근거: {r['근거']}")
    for r in load(d, "central_agencies.csv"):
        if KEY(r["기관"]) == k:
            out.append(f"- 중앙행정기관({r['구분']}) — 근거: {r['근거']}"); kinds.add("중앙")
    for r in load(d, "central_org_chart.csv"):
        if KEY(r["기관"]) == k:
            out.append(f"- 정부기구도: {r['기구도 구분']}" + (f" · 상위 {r['상위']}" if r["상위"] else "") + f" — {r['출처']}")
    sub = load(d, "subordinate_agencies.csv")
    for r in sub:
        if KEY(r["기관"]) == k:
            out.append(f"- 소속기관 · {r['구분']} · 설치 기관 {r['소속(설치 기관)']} — 근거 {r['근거']}"); kinds.add("소속")
    if not any(KEY(r["기관"]) == k for r in sub):
        for r in sorted(sub, key=lambda r: -len(r["기관"])):
            c = KEY(r["기관"])
            if len(c) >= 3 and k.endswith(c) and 1 <= len(k) - len(c) <= 8:
                out.append(f"- 소속기관 · {r['구분']} · '{r['기관']}' 계열 · 설치 기관 {r['소속(설치 기관)']} — 근거 {r['근거']}"); kinds.add("소속")
                break
    for r in load(d, "responsible_agencies.csv"):
        if KEY(r["기관"]) == k:
            out.append(f"- 소속책임운영기관({r['유형(2026 시행령 별표1)']}) · 소속 {r['소속 중앙행정기관'] or '?'} · 2025 종합평가 {r['2025 종합평가 등급']} — {r['출처']}"); kinds.add("책임운영")
    for r in load(d, "public_institutions.csv"):
        if KEY(r["기관"]) == k:
            up = r["주무기관·시도"] + (" " + r["시군구(설립)"] if r.get("시군구(설립)") and r["시군구(설립)"] not in ("본청", r["주무기관·시도"]) else "")
            out.append(f"- {r['구분']} · {r['유형']} · {'주무기관' if r['구분'] == '공공기관' else '설립'} {up}" + (f" · 소재지 {r['소재지']}" if r["구분"] == "공공기관" and r["소재지"] else "")
                       + (f" · {r['부설기관의 모기관(ALIO)']}의 부설기관" if r.get("부설기관의 모기관(ALIO)") else "") + (f" · 설립근거 {r['설립근거']}" if r.get("설립근거") else "") + f" · {r.get('소속·산하 관계', '')} — 출처: {r['출처']} ({r['기준일']})")
            kinds.add({"공공기관": "공공기관", "지방공기업": "지방공기업", "지방출자출연기관": "출자출연"}.get(r["구분"], ""))
    for r in load(d, "government_funded_institutes.csv"):
        if KEY(r["기관"]) == k:
            out.append(f"- 정부출연연구기관 · 소관 {r['소관 연구회']} · 설립 근거 {r['설립 근거']} — 중앙부처 출연기관(산하)"); kinds.add("공공기관")
    for r in load(d, "statutory_associations.csv"):
        if KEY(r["단체"]) == k:
            out.append(f"- 법정 단체 · {r['세부 유형']} · 설립 근거 {r['설립 근거(법령 원문에서 찾음)']} — 민간 법인이지만 법률로 설립되어 정부 위탁·감독을 받음")
    for r in load(d, "administrative_committees.csv"):
        if KEY(r["위원회"]) == k:
            out.append(f"- 행정기관 소속 위원회({r['성격(행정/자문)']}위원회) · 소속 {r['소속']} · 주관 {r['주관부처']} · 근거 {r['근거법령'][:60]}({r['입법형식']}) · 설치 {r['최초 설치일']} · 존속기한 {r['존속기한'] or '미설정'} — {r['출처']}")
            kinds.add("위원회")
    for r in load(d, "gov24_sites.csv"):
        if KEY(r["기관명(정리)"]) == k and r["소속·산하 판정"] != "본부":
            out.append(f"- 정부24 누리집: {r['소관 기관']}의 {r['소속·산하 판정']}")
    for r in load(d, "local_subordinate_agencies.csv"):
        named = k in (KEY(r["기관"]), KEY(r.get("약칭") or r["기관"])) and len(k) >= 5 and "계열 이름" not in r["구분"]  # 수원교육지원청·서울기록원처럼 이름만으로 찾기
        if named or k in {KEY(g + n) for g in (r["지자체"], r["지자체"].split()[-1]) for n in (r["기관"], r.get("약칭") or r["기관"])}:
            out.append(f"- 지자체 소속기관 · {r['구분']} · 설치 지자체 {r['지자체']} — 근거 {r['근거']}"); kinds.add("지자체소속")
    for r in load(d, "local_archives.csv"):
        if k in (KEY(r["기관"]), KEY(r["설치 주체"])):
            out.append(f"- 지방 영구기록물관리기관: {r['기관']} · {r['설치 주체']} · {r['구분(공공기록물법 제11조)']} · {r['상태']}" + (f" · 개원 {r['개원일']}" if r["개원일"] else "") + f" — {r['근거·출처']}")
    for r in load(d, "local_ombudsmen.csv"):
        if k in (KEY(r["지자체"] + r["이름"]), KEY(r["지자체"].split()[-1] + r["이름"])):
            out.append(f"- 시민고충처리위원회·옴부즈만 · 설치 지자체 {r['지자체']} — 조례 {r['조례']}(시행 {r['시행일']}) · {r['확인 수준']}")
    for r in load(d, "local_governments.csv"):
        if KEY(r["기관"]) == k:
            out.append(f"- {r['계층']} · {r['종류']}" + (f" · {'세운 지자체' if r['계층'] == '지방자치단체조합' else '상위'} {r['상위 광역']}" if r["상위 광역"] else "") + f" — 근거: {r['근거']}"); kinds.add("지자체" if r["계층"] != "교육청" else "교육청")
    return out, kinds


def cur_names(cur):
    """'인천광역시 제물포구·영종구(옛 중구)' → {'인천광역시 제물포구', '인천광역시 영종구'}."""
    m = re.match(r"(\S+)\s+(.+?)(?:\(|$)", cur or "")
    return {cur} | ({m.group(1) + " " + x.strip() for x in m.group(2).split("·")} if m else set())


def children(name):
    """이 기관 아래의 소속기관·산하기관(명부 기준)."""
    d = os.path.join(ASSETS, "registry")
    k = KEY(name)
    sub = [f"{r['기관']}({r['구분']})" for r in load(d, "subordinate_agencies.csv") if KEY(r["소속(설치 기관)"]) == k]
    sub += [f"{r['기관']}(책임운영기관 {r['유형(2026 시행령 별표1)']})" for r in load(d, "responsible_agencies.csv")
            if KEY(r["소속 중앙행정기관"]) == k and not any(x.startswith(r["기관"] + "(") for x in sub)]
    cm = [r["위원회"] + ("(행정)" if r["성격(행정/자문)"] == "행정" else "") for r in load(d, "administrative_committees.csv") if KEY(r["주관부처"]) == k]
    pub = [f"{r['기관']}({r['유형']})" for r in load(d, "public_institutions.csv") if r["구분"] == "공공기관" and KEY(r["주무기관·시도"]) == k]
    pub += [f"{r['기관']}(부설기관)" for r in load(d, "public_institutions.csv") if KEY(r.get("부설기관의 모기관(ALIO)", "")) == k]
    loc = [f"{r['기관']}({r['구분']})" for r in load(d, "local_subordinate_agencies.csv") if KEY(r["지자체"]) == k]
    if loc and re.search(r"[시군구]$", k) and " " in name.strip() and not any("(사업소)" in x for x in loc):
        why = next((r["사업소 확인 결과"] for r in load(d, "local_office_checks.csv") if KEY(r["지자체"]) == k), "조례 조문 미대조")
        loc.append(f"※ 사업소 행 없음 — {why}")
    lpub = [f"{r['기관']}({r['구분']} · {r['유형']})" for r in load(d, "public_institutions.csv") if r["구분"] != "공공기관"
            and (KEY((r["주무기관·시도"] + " " + (r.get("시군구(설립)") or "")).replace(" 본청", "")) == k
                 or k in {KEY(x) for x in cur_names(r.get("현 지자체(2026 개편 반영)", ""))})]
    return sub, cm, pub, loc, lpub


FW_OF = {"공공기관": "공공기관의 운영에 관한 법률", "지방공기업": "지방공기업법", "출자출연": "지방자치단체 출자ㆍ출연 기관의 운영에 관한 법률",
         "지자체": "지방자치법", "교육청": "지방교육자치에 관한 법률", "위원회": "행정기관 소속 위원회의 설치ㆍ운영에 관한 법률", "책임운영": "책임운영기관의 설치ㆍ운영에 관한 법률"}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("agency", help="기관 이름(예: 고용노동부, 산림청, 광역자치단체(시ㆍ도))")
    ap.add_argument("--assets", default=ASSETS)
    ap.add_argument("--local", action="store_true", help="행정규칙·자치법규 지도(assets/local)로 — 지자체·교육청·지방의회·행정규칙의 '기관의 장'")
    ap.add_argument("--items", default=ITEMS)
    ap.add_argument("--top", type=int, default=15)
    ap.add_argument("-o", "--out")
    a = ap.parse_args()
    refuse_overwrite(a)
    name, top = a.agency.strip(), a.top
    top_n = top
    if a.local and a.assets == ASSETS:
        a.assets = os.path.join(ASSETS, "local")
    inst = [r for r in load(a.assets, "institutions.csv") if same(r["기관"], name)]
    units = [r for r in load(a.assets, "units.csv") if same(r["기관"], name)]
    laws = [r for r in load(a.assets, "laws.csv") if same(r["소관부처"], name)]
    ag = next((r for r in load(a.assets, "agencies.csv") if same(r["기관"], name)), None)
    reg, kinds = registry(name)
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
    L += ["## 0. 어떤 기관인가 — 기관 명부", ""] + (reg or ["- 기관 명부(정부조직법·정부기구도·책임운영기관·ALIO·행안부 지방공공기관·행정기관위원회·정부24·지자체)에 없음 — 설치 근거(직제·특별법·조례)로 성격을 확인"]) + [""]
    sub, cm, pub, loc, lpub = children(name)
    if sub or cm or pub or loc or lpub:
        L += ["## 0-1. 아래 기관 — 소속기관(정부 조직의 일부)과 산하기관(따로 세운 법인)", ""]
        if sub:
            L.append(f"- 소속기관 {len(sub)}(직제·책임운영기관): " + " · ".join(sub[:40]) + (" …" if len(sub) > 40 else ""))
        if cm:
            L.append(f"- 소속 위원회 {len(cm)}(행정기관위원회 현황, 주관): " + " · ".join(cm[:30]) + (" …" if len(cm) > 30 else ""))
        if pub:
            L.append(f"- 산하 공공기관 {len(pub)}(ALIO 주무기관): " + " · ".join(pub[:40]) + (" …" if len(pub) > 40 else ""))
        omb = [r for r in load(os.path.join(ASSETS, "registry"), "local_ombudsmen.csv") if KEY(r["지자체"]) == KEY(name)]
        if omb:
            L.append("- 고충민원 처리 기구(시민고충처리위원회·옴부즈만 조례 — 실제 구성 여부는 미확인): " + " · ".join(f"{r['이름']}({r['확인 수준']})" for r in omb))
        if loc:
            n_loc = sum(1 for x in loc if not x.startswith("※"))
            L.append(f"- 지자체 소속기관 {n_loc}(행정기구 설치 조례 — 직속기관·사업소·출장소·합의제행정기관): " + " · ".join(loc[:40]) + (" …" if len(loc) > 40 else ""))
        if lpub:
            L.append(f"- 지자체 산하기관 {len(lpub)}(행정안전부 현황 — 지방공기업·출자출연기관): " + " · ".join(lpub[:40]) + (" …" if len(lpub) > 40 else ""))
        L.append("")
    fws = sorted({FW_OF[x] for x in kinds if x in FW_OF})
    fd = [r for r in load(a.assets if not a.local else ASSETS, "framework_duties.csv") if any(r["법령"].startswith(f) for f in fws)]
    if name.startswith("서울특별시") or name in ("세종특별자치시", "제주특별자치도", "강원특별자치도", "전북특별자치도", "전남광주통합특별시") or re.match(r"(?:강원|전북)특별자치도 |전남광주통합특별시 ", name):
        top_w = name.split()[0]
        fd += [r for r in load(a.assets if not a.local else ASSETS, "framework_duties.csv") if top_w[:2] in r["적용 기관"] and r not in fd]
    if fws or fd:
        own = [r for r in fd if r["주체 구분"] == "그 유형 기관 자신"]
        sup = [r for r in fd if r["주체 구분"] != "그 유형 기관 자신"]
        L += [f"## 0-2. 유형 공통 의무 — 기본법({' · '.join(fws) or '특별법'})이 이 유형 기관 모두에 지우는 것", "",
              f"- 기관 자신의 의무·권한 {len(own)}문장 · 지정·감독하는 쪽(주무기관·운영위원회·행정안전부·지자체장 등) {len(sup)}문장"]
        for r in [x for x in own if x["성격"] == "의무"][:top_n]:
            L.append(f"- 「{r['법령']}」 {r['조문']}{r['항']} [{r['업무 유형']}] {r['문장'][:110]}")
        if fws and not fd:
            L.append("- 기본법 문장이 이 지도에 없음 — framework_duties.csv를 확인(mandate_map.py를 --registry와 함께 다시 실행)")
        L.append("")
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
