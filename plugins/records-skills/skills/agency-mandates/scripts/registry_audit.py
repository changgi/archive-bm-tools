#!/usr/bin/env python3
"""기관 명부 누락 점검 — 명부끼리, 그리고 원자료 총계와 맞대어 빠진 곳을 찾는다(네트워크 없음).

  python registry_audit.py [--registry assets/registry] [-o 산출/명부점검.md]

점검: ① 책임운영기관(시행령 별표1)이 직제 소속기관에서 다시 나오는가 ② 정부24 소속 후보가 직제·위원회·계열 이름으로 덮이는가
③ 지자체마다 행정기구 설치 조례의 소속기관과 행정안전부 현황의 산하기관이 있는가 ④ 유형별 개수(원자료 총계와 비교할 값).
"""
import argparse
import collections
import csv
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
KEY = lambda n: re.sub(r"[\sㆍ·ᆞ]|\(재\)|재단법인|\(주\)|주식회사|\(사\)|사단법인|㈜|농업회사법인", "", n or "")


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


def load(d, fn):
    p = os.path.join(d, fn)
    return list(csv.DictReader(open(p, encoding="utf-8-sig"))) if os.path.exists(p) else []


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--registry", default=os.path.join(HERE, "..", "assets", "registry"))
    ap.add_argument("-o", "--out")
    a = ap.parse_args()
    refuse_overwrite(a)
    d = a.registry
    sub, ra = load(d, "subordinate_agencies.csv"), load(d, "responsible_agencies.csv")
    cm, gov = load(d, "administrative_committees.csv"), load(d, "gov24_sites.csv")
    pub, lg, ls = load(d, "public_institutions.csv"), load(d, "local_governments.csv"), load(d, "local_subordinate_agencies.csv")
    L = ["# 기관 명부 누락 점검", ""]
    subk = {KEY(r["기관"]) for r in sub}
    cls = sorted((KEY(r["기관"]) for r in sub if len(KEY(r["기관"])) >= 3), key=len, reverse=True)
    miss_ra = [r["기관"] for r in ra if KEY(r["기관"]) not in subk and "없음" not in r["유형(2026 시행령 별표1)"]]
    L += [f"## 1. 책임운영기관 {len(ra)} — 직제 소속기관에 없는 곳 {len(miss_ra)}", "", "- " + (" · ".join(miss_ra) or "없음"), ""]
    cmk = {KEY(r["위원회"]) for r in cm}
    pubk = {KEY(r["기관"]) for r in pub} | {KEY(r["단체"]) for r in load(d, "statutory_associations.csv")} | {KEY(r["별칭"]) for r in load(d, "aliases.csv")} | {KEY(r["기관"]) for r in load(d, "constitutional_bodies.csv")}
    cand = [r for r in gov if r["소속·산하 판정"].startswith("소속")]
    def covered(k):
        return k in subk or k in cmk or k in pubk or any(k.endswith(c) and 1 <= len(k) - len(c) <= 8 for c in cls)
    left = [r["기관명(정리)"] + f"({r['소관 기관']})" for r in cand if not covered(KEY(r["기관명(정리)"]))]
    L += [f"## 2. 정부24 소속기관 후보 {len(cand)} — 직제·계열 이름·위원회·공공기관 명부로 덮이지 않는 곳 {len(left)}", "", "- " + (" · ".join(left) or "없음"), ""]
    have_sub = {r["지자체"] for r in ls}
    have_pub = set()
    for r in pub:
        if r["구분"] != "공공기관":
            cur = r.get("현 지자체(2026 개편 반영)", "")
            have_pub.add(cur)
            m = re.match(r"(\S+)\s+(.+?)(?:\(|$)", cur)
            if m:
                have_pub |= {m.group(1) + " " + x.strip() for x in m.group(2).split("·")}
    no_sub = [r["기관"] for r in lg if r["계층"] in ("광역자치단체", "기초자치단체") and r["기관"] not in have_sub]
    no_pub = [r["기관"] for r in lg if r["계층"] in ("광역자치단체", "기초자치단체") and r["기관"] not in have_pub]
    L += [f"## 3. 지자체 {sum(1 for r in lg if r['계층'] in ('광역자치단체', '기초자치단체'))} — 소속기관을 못 찾은 곳 {len(no_sub)}, 산하기관이 없는 곳 {len(no_pub)}", "",
          "- 소속기관 없음: " + (" · ".join(no_sub) or "없음"), f"- 산하기관 없음(행정안전부 현황에 지방공기업·출자출연기관이 없는 지자체 — 실제로 없을 수 있음): {len(no_pub)}곳", ""]
    health = {r["지자체"] for r in ls if re.search("보건소|보건의료원", r["기관"])}
    basic = [r["기관"] for r in lg if r["계층"] == "기초자치단체" and not re.search("제주시|서귀포시", r["기관"])]
    no_h = [g for g in basic if g not in health]
    # 조사·기능어가 붙은 채 뽑힌 이름, 기관이 아닌 말(회계공무원·감사대상기관·보좌기관 …), 앞말이 잘린 이름
    bad_name = (r"위하여|위해|있도록|하도록|소속으로|소속하에|가지는|권역제|^(시에|구에|군에|도에|같이)|^삭제|또는"
                r"|[을를](?=[가-힣]*(보건|건강|센터))|(면|읍|동|군|지역)에는?(?=[가-힣])|공무원$|대상기관$|증대$|지원$"
                r"|^(보좌기관|보조기관|투자기관|위원회|운영위원회|분과위원회|공적심사위원회|부본부|사업본부|평병원)$|^평역사")
    frag = [f"{r['지자체']} {r['기관']}" for r in ls if re.search(bad_name, r["기관"])]
    edu = sum(1 for r in ls if r["구분"] == "교육지원청")
    # 같은 기관이 정식 이름과 줄인 이름으로 두 번 들어간 행(예: 대전광역시인재개발원 = 인재개발원)
    own = {(r["지자체"], r["구분"], r["기관"]) for r in ls}
    dup = sorted({f"{r['지자체']} {r['기관']}" for r in ls for pre in (r["지자체"].replace(" ", ""), r["지자체"].split()[-1])
                  if r["기관"].startswith(pre) and (r["지자체"], r["구분"], r["기관"][len(pre):]) in own})
    # 행이 없는 것은 '사업소가 없다'가 아니라 '확인 못 했다'
    with_biz = {r["지자체"] for r in ls if r["구분"] == "사업소"}
    no_biz = sorted({r["지자체"] for r in ls if " " in r["지자체"] and r["지자체"][-1] in "시군구"} - with_biz)
    why = {r["지자체"]: r["사업소 확인 결과"] for r in load(d, "local_office_checks.csv")}  # 규정이 없음을 확인했거나 이름을 못 얻은 까닭
    arc = load(d, "local_archives.csv")
    L += ["## 3-1. 법률이 정한 필수 기관·이름 점검", "",
          f"- 보건소(지역보건법 제10조 — 시ㆍ군ㆍ구에 1개소) 없는 시ㆍ군ㆍ구 {len(no_h)}: " + (" · ".join(no_h) or "없음"),
          f"- 조례 문장 조각이 섞인 기관 이름 {len(frag)}: " + (" · ".join(frag) or "없음"),
          f"- 정식 이름과 줄인 이름으로 겹친 기관 {len(dup)}: " + (" · ".join(dup) or "없음"),
          f"- 교육지원청 {edu}(전국 176)",
          f"- 사업소 행이 없는 시ㆍ군ㆍ구 {len(no_biz)} — 조례 전문에 규정이 없음 {sum(1 for g in no_biz if '전문 대조' in why.get(g, ''))} · 조례 본문 검색에 「사업소」가 없음 {sum(1 for g in no_biz if '본문 검색' in why.get(g, ''))}(목록은 local_office_checks.csv)",
          "- 그 밖에 사업소는 있으나 이름을 확인하지 못했거나 대조하지 않은 곳(사업소가 없다는 뜻이 아니다): "
          + (" · ".join(g + f"({why.get(g, '조례 조문 미대조')})" for g in no_biz if not re.search("전문 대조|본문 검색", why.get(g, ""))) or "없음"),
          "- 지방 영구기록물관리기관(공공기록물법 제11조): 운영 " + (" · ".join(r["기관"] for r in arc if r["상태"] == "운영") or "없음")
          + f" / 시ㆍ도 가운데 운영을 확인하지 못한 곳 {sum(1 for r in arc if '제1항' in r['구분(공공기록물법 제11조)'] and r['상태'] != '운영')}", ""]
    cnt = collections.Counter()
    for r in pub:
        cnt[(r["구분"], r["유형"].split(" · ")[0].split("(")[0])] += 1
    L += ["## 4. 유형별 개수 — 원자료 총계와 맞대기", "", "| 명부 | 구분 | 수 |", "| --- | --- | --- |"]
    for (g, t), n in sorted(cnt.items()):
        L.append(f"| public_institutions | {g} · {t} | {n} |")
    for fn, col in [("subordinate_agencies.csv", "구분"), ("local_subordinate_agencies.csv", "구분"), ("administrative_committees.csv", "성격(행정/자문)"), ("local_governments.csv", "계층"), ("local_ombudsmen.csv", "확인 수준")]:
        for t, n in sorted(collections.Counter(r[col] for r in load(d, fn)).items()):
            L.append(f"| {fn[:-4]} | {t} | {n} |")
    txt = "\n".join(L) + "\n"
    if a.out:
        os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
        open(a.out, "w", encoding="utf-8").write(txt)
        print(f"책임운영 누락 {len(miss_ra)} · 정부24 후보 미대조 {len(left)} · 소속기관 없는 지자체 {len(no_sub)} → {a.out}")
    else:
        sys.stdout.write(txt)
    return 0


if __name__ == "__main__":
    sys.exit(main())
