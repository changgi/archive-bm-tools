#!/usr/bin/env python3
"""기관별 법정 업무 지도 — 법령 원문에서 '누가(기관) 무엇을(업무) 어떤 성격(의무·권한)으로' 하는지를 뽑는다.

입력: 국가법령정보센터에서 받은 법령 원문(법령ID.txt)과 이름표(JSON: 법령ID → {이름, 종류, 시행} 또는 문자열).
출력(산출 폴더, UTF-8 BOM CSV):
  laws.csv          법령마다 종류·소관부처·담당과·목적(제1조)·목적이 지키려는 가치
  institutions.csv  직제(대통령령)의 '○○부는 …사무를 관장한다' — 기관이 존재하는 이유, 소속기관
  units.csv         직제 시행규칙의 '○○과장은 다음 사항을 분장한다' — 과 단위 업무(BRM 단위과제와 맞대는 단위)
  mandates.csv      조문 문장마다 주체(원문)·기관(정규화)·기관 유형·성격(의무/권한/규정)·업무 유형·대상·문장
  delegations.csv   '…의 권한은 …에게 위임/위탁한다' — 누가 누구에게 사무를 넘기는지
  overlaps.csv      같은 업무 유형·같은 대상을 둘 이상 기관이 맡는 곳(중복·겹침 후보)
  agencies.csv      기관마다 소관 법령 수, 의무·권한 문장 수, 업무 유형 분포, 겹치는 기관
이 스크립트는 원문을 읽기만 한다(네트워크·외부 API 없음). 결과는 '후보'이며 해석·판단은 사람이 한다.

사용:
  python mandate_map.py --bodies 원문폴더 --names 이름표.json [--bodies … --names …] -o 산출/기관업무
"""
import argparse
import collections
import csv
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "retention-review", "scripts"))
try:
    import retention_tree as rt  # 조문 나누기·부칙 경계·화면 꼬리 지우기를 같이 씀
except Exception:  # noqa: BLE001
    rt = None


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


ART = re.compile(r"(?<![가-힣])(제\d+(?:-\d+)?조(?:의\d+)?)\s*\(([^)]{1,60})\)")
CIRC = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳"

# 법령 머리말의 소관부처 '교육부 ( 학생건강정책과 ), 044-203-6543'
OWNER = re.compile(r"([가-힣ㆍ·]{2,30}?(?:부|처|청|원|위원회|본부|실|관|원회|청사|국회|법원|헌법재판소|감사원|위원회사무처|사무처))\s*\(\s*([^()]{1,40}?)\s*\)\s*,\s*[\d\-~ ,]{6,}")

# 주체: 문장(항·호) 맨 앞쪽 '○○장관은'·'시장ㆍ군수ㆍ구청장은'·'국가와 지방자치단체는'
ACTOR = re.compile(
    r"^(?:[^.]{0,40}?(?:따라|위하여|경우에는|때에는|불구하고)\s*,?\s*)?"
    r"((?:[가-힣ㆍ·「」\s]{0,40}?)(?:장관|처장|청장|원장|위원장|위원회|본부장|총장|이사장|소장|관장|"
    r"시ㆍ도지사|시·도지사|도지사|특별시장|광역시장|시장|군수|구청장|교육감|교육장|지방자치단체의\s*장|"
    r"지방자치단체|국가|공단|공사|진흥원|연구원|센터|협회|은행|위원회의\s*위원장|감사원|국회|법원|기관의\s*장|"
    r"행정기관의\s*장|공공기관의\s*장|공공기관|중앙행정기관의\s*장|의장|지방의회|기록관장|기록관|과장|실장|국장|담당관|사업소장))\s*(?:은|는|이|가)\s")

MODAL = [("의무", re.compile(r"(?:하여야|해야|하여야만)\s*(?:한다|하며|하고|할)|(?:아니\s*된다|못한다)")),
         ("권한", re.compile(r"할\s*수\s*있다|할\s*수\s*있으며|할\s*수\s*있고")),
         ("규정", re.compile(r"한다\.?$|한다\s|정한다|둔다|본다|관장한다|분장한다"))]

# 업무 유형(앞에 있을수록 먼저 봄)
ACTS = [
    ("위임·위탁", r"위임한다|위탁한다|위임할\s*수|위탁할\s*수|대행하게"),
    ("계획 수립", r"(?:기본|종합|시행|연차|실행|관리|중장기)?\s*계획(?:을)?\s*(?:수립|세우|마련)|계획의\s*수립"),
    ("허가·인가·승인", r"허가|인가|승인|면허"),
    ("등록·신고 수리", r"등록|신고를\s*받|신고를\s*수리|신고하여야|신고한"),
    ("지정·인증", r"지정|인증|검정|자격"),
    ("점검·검사·조사", r"점검|검사|조사|확인|측정|감시|모니터링"),
    ("지도·감독", r"감독|지도|감사|시정"),
    ("처분·제재", r"취소|정지|폐쇄|명령|과징금|과태료|부과|징수|몰수|처분|제재|고발"),
    ("지원·보조", r"지원|보조|융자|출연|보상|지급|감면"),
    ("육성·진흥", r"육성|진흥|활성화|촉진|장려|보급"),
    ("교육·홍보", r"교육|훈련|홍보|연수|캠페인"),
    ("평가·심의", r"평가|심의|의결|심사|자문"),
    ("통계·정보", r"통계|실태조사|데이터|정보시스템|전산|정보를\s*(?:구축|관리)|정보망"),
    ("기록·보존", r"보존|보관|기록|비치|장부|대장"),
    ("공개·공고", r"공개|공고|고시|게시|공표|열람"),
    ("설치·운영", r"설치|운영|두어야|둘\s*수|설립"),
    ("협의·통보", r"협의|요청|협조|통보|통지|보고|제출"),
    ("기준 제정", r"기준을\s*정|정하여\s*고시|정한다"),
    ("인사·조직", r"임명|위촉|해촉|선임|해임|임용|대표하고|총괄|소집|직무를\s*대행|구성한다|둔다"),
]
ACTS = [(n, re.compile(p)) for n, p in ACTS]

VALUES = [  # 제1조(목적)에서 지키려는 가치
    ("국민 건강", r"건강|보건|질병|위생"), ("생명·안전", r"안전|생명|신체|재해|재난|사고"),
    ("환경", r"환경|자연|생태|기후|오염"), ("복지·삶의 질", r"복지|삶의\s*질|생활\s*안정|빈곤|돌봄"),
    ("권리·권익", r"권리|권익|인권|보호받|피해자|소비자"), ("경제·산업", r"경제|산업|기업|시장|투자|무역|고용"),
    ("공정·투명", r"공정|투명|청렴|책임|부패"), ("질서·공공복리", r"질서|공공복리|공공의\s*이익|공익"),
    ("국가안보", r"안보|국방|안전보장|군사"), ("문화·교육", r"문화|예술|교육|체육|관광|학술"),
    ("과학기술·정보", r"과학|기술|정보화|데이터|디지털|지능정보"), ("지역·균형", r"지역|균형|농어촌|지방"),
    ("재정·조세", r"재정|조세|세입|예산|국고"), ("행정 효율", r"효율|능률|간소|행정\s*서비스"),
]
VALUES = [(n, re.compile(p)) for n, p in VALUES]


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


def clean(t):
    t = re.sub(r"\s+", " ", t)
    if rt is not None:
        t = rt.WEBJUNK.sub(" ", t)
    return t


def head_and_body(t):
    """원문 → (머리말, 본문 조문들) — 본문은 부칙 앞까지."""
    t = clean(t)
    first = re.search(r"(?<![가-힣])제\s*1\s*조(?:의\d+)?\s*\(", t)
    head = t[:first.start()] if first else t[:600]
    arts = rt.articles(t) if rt is not None else []
    return head, arts


def owners(head):
    out = []
    for m in OWNER.finditer(head):
        org = re.sub(r"^.*?\]\s*", "", m.group(1)).strip()
        if org and (org, m.group(2).strip()) not in out:
            out.append((org, m.group(2).strip()))
    return out


def local_type(org):
    if org.endswith("교육청"):
        return "교육청"
    return "광역자치단체" if re.search(r"(?:특별시|광역시|특별자치시|도|특별자치도)$", org) else "기초자치단체"


def local_agency(who, org, agency, typ):
    w = re.sub(r"\s+", "", who)
    if re.search(r"의장|의회", w):
        return f"{org}의회", "지방의회"
    if typ in ("지자체", "교육청", "국가·지자체") or re.fullmatch(r"(?:시장|군수|구청장|도지사|지사|교육감|교육장|단체장|자치단체장)(?:등)?", w):
        return org, local_type(org)
    if re.fullmatch(r"기록관(?:장)?", w):
        return f"{org} 기록관", "지자체 부서"
    if re.fullmatch(r"(?:[가-힣]{1,12}(?:실|국|과|담당관|단|센터|사업소|소))(?:장)?", w):  # '기획조정실장은' — 그 지자체의 부서
        return f"{org} {w}", "지자체 부서"
    return agency, typ


def norm_agency(actor, law_owner):
    a = re.sub(r"[「」]", "", re.sub(r"\s+", " ", actor)).strip()
    a = re.sub(r"^(?:이\s*경우|다만|또한|그리고)\s*,?\s*", "", a)
    a = re.sub(r"^.*(?:따라|위하여|경우에는|때에는|불구하고)\s*,?\s*", "", a).strip()
    if re.search(r"국가\s*(?:와|및|또는)\s*지방자치단체", a):
        return "국가·지방자치단체", "국가·지자체"
    if re.search(r"시ㆍ도지사|시·도지사|특별시장|광역시장|도지사", a) and re.search(r"시장|군수|구청장", a.replace("특별시장", "").replace("광역시장", "")):
        return "광역·기초자치단체", "지자체"
    if re.search(r"시ㆍ도지사|시·도지사|특별시장|광역시장|도지사|특별자치시장|특별자치도지사", a):
        return "광역자치단체(시ㆍ도)", "지자체"
    if re.search(r"시장|군수|구청장", a):
        return "기초자치단체(시ㆍ군ㆍ구)", "지자체"
    if re.search(r"교육감", a):
        return "시ㆍ도교육청", "교육청"
    if re.search(r"교육장", a):
        return "교육지원청", "교육청"
    if re.search(r"지방자치단체", a):
        return "지방자치단체", "지자체"
    if re.fullmatch(r"국가", a):
        return "국가", "국가"
    m = re.search(r"([가-힣ㆍ·]{1,20}?부)장관$", a.replace(" ", "")) or re.search(r"([가-힣ㆍ·]{1,20}?(?:처|청))장$", a.replace(" ", ""))
    if m:
        return m.group(1), {"부": "부", "처": "처", "청": "청"}[m.group(1)[-1]]
    if re.fullmatch(r"(?:주무부\s*)?장관|소관\s*중앙행정기관의\s*장", a):
        return (law_owner or "소관 장관"), "부"
    m = re.search(r"([가-힣ㆍ·\s]{1,30}?위원회)(?:의\s*위원장|\s*위원장)?$", a)
    if m:
        return m.group(1).replace(" ", ""), "위원회"
    if re.search(r"관계\s*(?:중앙)?행정기관의\s*장|중앙행정기관의\s*장", a):
        return "관계 중앙행정기관", "중앙행정기관"
    if re.search(r"공기업\s*[ㆍ·]\s*준정부기관", a):
        return "공기업·준정부기관", "공공기관"  # 공운법이 공기업·준정부기관에만 지우는 의무(경영평가·임원 임명 등)
    if re.search(r"^(?:지방자치단체\s*)?출자\s*[ㆍ·]\s*출연\s*기관", a):
        return "지방출자출연기관(일반)", "지방출자출연기관"
    if re.fullmatch(r"(?:관계\s*|해당\s*)?지방의회(?:의\s*의장)?", a):
        return "지방의회(일반)", "지방의회"
    if re.search(r"공공기관|기관의\s*장|행정기관의\s*장", a):
        return "공공기관(일반)", "공공기관"
    m = re.search(r"([가-힣ㆍ·]{2,30}?(?:공단|공사|진흥원|연구원|센터|협회|은행|원))(?:장|\s*이사장|\s*원장)?$", a.replace(" ", ""))
    if m:
        return m.group(1), "공공기관"
    m = re.search(r"([가-힣ㆍ·]{2,30}?(?:본부|소|관))(?:장)?$", a.replace(" ", ""))
    if m:
        return m.group(1), "소속기관"
    return a[-20:], "기타"


ALIAS = re.compile(r"(?:「([^」]{2,40})」|([가-힣ㆍ·]{2,40}?))\s*(?:\([^()]{0,40}\)\s*)?\(\s*이하\s*(?:이\s*(?:조|항|장|절)에서\s*)?[“\"']([^”\"']{1,12})[”\"']\s*(?:이)?라\s*한다\s*\)")


def aliases(arts):
    """'국민건강보험공단(이하 “공단”이라 한다)' → {'공단': '국민건강보험공단'} — 법 안에서 줄여 부르는 주체를 본디 이름으로."""
    out = {}
    for _, _, b in arts:
        mk = re.search(r"([가-힣ㆍ·]{2,30}의\s*장)\s*\(\s*이하\s*[“\"']기관장[”\"']", b)  # '공기업ㆍ준정부기관의 장(이하 “기관장”이라 한다)'
        if mk and "기관장" not in out:
            out["기관장"] = mk.group(1)
        for m in ALIAS.finditer(b):
            full = (m.group(1) or m.group(2) or "").strip()
            short = m.group(3).strip()
            if re.search(r"(?:위원회|공단|공사|진흥원|연구원|센터|협회|은행|원|청|처|부|본부|재단|조합|기관|법원|위원장|원장|이사장|단)$", short) and full and short not in out:
                out[short] = re.sub(r"^.*?(?:에\s*따른|에\s*따라\s*설립된|에\s*의한|의)\s+", "", full)[-30:]
    return out


def split_actors(actor):
    """'성평등가족부장관 또는 시장ㆍ군수ㆍ구청장' → 둘. '국가와 지방자치단체'는 한 묶음으로 둠."""
    if re.search(r"국가\s*(?:와|및|또는)\s*지방자치단체", actor):
        return [actor]
    parts = re.split(r"\s*(?:,|또는|및)\s*|(?<=장관)\s*(?:과|와)\s*|(?<=청장)\s*(?:과|와)\s*|(?<=처장)\s*(?:과|와)\s*", actor)
    parts = [p for p in parts if p and len(p) >= 2]
    return parts or [actor]


def sentences(body):
    """조 본문 → [(항, 문장)] — 항(①…)을 나누고, 호는 앞 문장에 붙여 둔다."""
    parts = re.split(r"(?=[①-⑳])", body)
    out = []
    for p in parts:
        hn = p[0] if p and p[0] in CIRC else ""
        txt = p[1:].strip() if hn else p.strip()
        for s in re.split(r"(?<=다)\.\s+", txt):
            if len(s) > 8:
                out.append((hn, s.strip()))
    return out


def object_of(s, verb_at):
    pre = s[:verb_at]
    m = list(re.finditer(r"([가-힣ㆍ·\s]{2,40}?)(?:을|를)\s", pre))
    if not m:
        return ""
    o = m[-1].group(1).strip()
    o = re.sub(r"^.*(?:따라|위하여|경우|때|에\s*대하여|관하여|관한)\s+", "", o)
    return o[-30:]


STOP = set("다음 해당 관련 필요한 사항 그 이 각 등의 등 호의 호 항 조 경우 경우에는 때 위원 위원회 사무 업무 업무의 일부 전부 사항을 바 것 수 자 기준 방법 절차 내용 결과 그밖에 필요 범위 소관 관계".split())


GENERIC = set("서류 자료 정보 사업 경비 비용 기관 단체 사실 실태 실태조사 이행 여부 보고 금액 공동이용 등기사항증명서 정관 의결 설립 예산 지급 자금 전문기관 전담기관 소속 공무원 직원 하여금 어느 해당하면 갖춘 연도별 행정적ㆍ재정적 포상금 보상금 출연금 과징금 회의록 분과위원회 인증 조사가 기간 결과 내용 현황 대상 자 법인 시설 장비 사항 계획 업무 사무 기술 정보시스템 운영 관리 지원 증명서 신청서 서식 비용의 일부".split())
GENERIC |= set("장에게 효율적 효율적인 독촉 해당하는지 여부 있는지 시정 물건 장부ㆍ서류 업무수행 지정이 이용 활동 수수료 수당 자격 교육기관 전문인력 조사ㆍ분석 연장 처리기간 등록취소 지정취소 설립허가 설립인가 소위원회 실시계획 종합계획 통계 하여금 소속공무원 해당하면 갖춘 어느 양성기관 전문인력 위원 회의 안건 의견 협의회".split())
COMMON = re.compile(r"기록물|기록관|관인|접수ㆍ발송|문서|예산|회계|결산|임용|복무|인사|보안|정보공개|민원|감사|청사|물품|국회|홍보|정원|직제|급여|후생|교육훈련|규제개혁|법령|송무|소송|비상계획|당직|개인정보|정보보안|전산|정보화|성과관리|성평등|청렴|공직기강")
JUNK_END = r"(?:한다|에서|과|와|으로|에게|하여|하고|이나|이며|으며|하지|하는|된|한|할|련된|련한|요한|부터|까지|ㆍ시행|ㆍ개정|ㆍ감독|ㆍ보급|ㆍ개발|ㆍ종합)$"
JUNK_WORD = ("본조신설 전문개정 제목개정 시행령 위원회 중앙행정기관 공공기관 지방자치단체 국내외 국제기구 프로그램 서비스 시스템 홈페이지 네트워크 "
             "협의체 활성화 데이터베이스 표준화 콘텐츠 외국인 일자리 속하지 아니하 필요한 관련된 수립ㆍ시행 중장기 연구ㆍ개발 연구개발 지도ㆍ감독 관리ㆍ감독 "
             "제정ㆍ개정 국유재산 활용한 데이터 말한다 조에서 대내외 관계기관 유관기관 소속기관 수립ㆍ종합 전문가 사회적 특별법 대국민 협력체계 협력사업 "
             "교육과정 매뉴얼 컨설팅 지원사업 인프라 모니터링 기술개발 연구개발사업 신기술 호부터 호까지 관련한 개발ㆍ보급 국제기구와 관계기관과 유관기관과").split()
JUNK = re.compile(JUNK_END + "|^(?:" + "|".join(JUNK_WORD) + ")$")
ACTNOUN = set("지정 신청 승인 허가 인가 등록 신고 검사 조사 점검 지원 보조 교육 홍보 평가 심의 계획 기본계획 시행계획 설치 운영 관리 보존 보관 기록 공개 공고 고시 처분 취소 정지 부과 징수 육성 진흥 감독 지도 확인 실시 수립 시행 통보 제출 요청 협의 위탁 위임".split())


def key_of(obj):
    """대상 문구 → 겹침 판정용 열쇠(끝의 실질 명사 1~2개). 토씨·활용 어미가 붙은 낱말은 뺌."""
    w = re.findall(r"[가-힣ㆍ·]{2,}", obj)
    w = [x for x in w if x not in STOP and not re.search(r"(?:는|은|을|를|의|에|로|으로|와|과|하는|한|된|할|하여|하고|이나|에서|부터|까지|따라|대하여|관한|위한|른|던|인|적인|으며|이며|및|또는|[^ㆍ]이|[^ㆍ]가|도|만|한다|로서|하였|였|[^ㆍ]나|하게|되어|되|어|기본법|법)$", x)
         and x not in ACTNOUN]
    return " ".join(w[-2:]) if w else ""


def rcv_clean(r):
    """'…에 따라 다음 각 호의 권한을 지방고용노동관서의 장' → '지방고용노동관서의 장'."""
    r = re.sub(r"\s+", " ", r).strip()
    r = re.sub(r"^.*(?:따라|따른|의하여|의한|권한을|업무를|사무를|사항을|일부를|전부를|각 호의|어느 하나에 해당하는)\s+", "", r)
    r = re.sub(r"^(?:을|를|조 에|조에|으로|로)\s+", "", r)
    return r[-30:]


def actor_clean(a):
    """'위원회의 회의는 위원장' 같은 잘못 잡힌 앞부분을 떼고 마지막 주체 말마디만."""
    a = re.sub(r"^.*(?:은|는|이|가|을|를|에|에서|으로|로)\s+(?=\S)", "", a.strip()) if re.search(r"(?:은|는|을|를)\s", a) else a.strip()
    return a


REG_KEY = lambda n: re.sub(r"[\sㆍ·ᆞ]|\(재\)|재단법인|\(주\)|주식회사|\(사\)|사단법인|㈜|농업회사법인", "", n or "")
COURT = re.compile(r"(?:법원|헌법재판소|법원장지원)$")
JUDICIAL_SUB = {"사법연수원", "법원공무원교육원", "사법정책연구원", "헌법재판연구원", "법원도서관"}
INDEP = {"감사원": "헌법기관", "중앙선거관리위원회": "헌법기관", "선거관리위원회": "헌법기관", "선거연수원": "헌법기관 소속",
         "감사교육원": "헌법기관 소속", "감사연구원": "헌법기관 소속", "국가정보원": "대통령 소속기관", "국가안보실": "대통령 소속기관",
         "대통령비서실": "대통령 소속기관", "대통령경호처": "대통령 소속기관", "국가인권위원회": "독립기관", "고위공직자범죄수사처": "독립기관",
         "한국은행": "특수법인(중앙은행)", "금융감독원": "공공기관(무자본 특수법인)"}
NOISE = re.compile(r"(?:^|의|과|와|및|인|회)(?:부|공동)?위원$|^(?:경우|거쳐|이법에따른|위원장과)|^(?:공동|협의회의|심의회의|위원회의|위원회)위원$|.{2,}(?<!국회)(?<!지방의회)의원$")
GENERIC_INST = re.compile(r"^(?:지방공사|항만공사|연구원|교육원|연수원|지원센터|개발센터|신고센터|대학병원|치과병원|평생교육진흥원|센터|공단|공사|진흥원|협회)$")
SUB_INST = re.compile(r"(?:심판원|평가원|표준원|교육원|심사원|소년원|연수원|정보분석원|안전원|조사원|과학원|품질관리원|검역본부|관리소|사무소|출장소)$")


def load_registry(d):
    """기관 명부를 이름 열쇠로 읽는다 — 앞의 명부가 우선(중앙행정기관 > 정부기구도 > 책임운영기관 > 공공기관·지방공공기관 > 행정기관위원회 > 정부24 소속기관 > 지자체)."""
    reg = {}
    if not d or not os.path.isdir(d):
        return reg

    def rd(fn):
        f = os.path.join(d, fn)
        return list(csv.DictReader(open(f, encoding="utf-8-sig"))) if os.path.exists(f) else []

    def put(name, typ, src, up="", rel=""):
        reg.setdefault(REG_KEY(name), {"유형": typ, "명부": src, "주무·시도": up, "관계": rel, "명부 이름": name})
    for r in rd("constitutional_bodies.csv"):
        put(r["기관"], "헌법기관" if "사법" not in r["구분"] else "사법부", "헌법 · " + r["근거"], "", "헌법기관")
    for r in rd("central_agencies.csv"):
        put(r["기관"], r["구분"], "정부조직법", "", "중앙행정기관")
    CH = {"대통령 소속기관": "대통령 소속기관", "독립기관": "독립기관", "대통령·독립 소속기관": "대통령 소속기관", "대통령·국무총리 보좌기관": "대통령 소속기관",
          "헌법상 대통령자문기구": "대통령 자문기구", "독립 직위": "독립기관"}
    for r in rd("central_org_chart.csv"):
        if r["기구도 구분"] in CH:
            put(r["기관"], CH[r["기구도 구분"]], "정부기구도", r["상위"], "대통령·국무총리 소속")
    for r in rd("responsible_agencies.csv"):
        put(r["기관"], "소속기관", "책임운영기관 · " + r["유형(2026 시행령 별표1)"], r["소속 중앙행정기관"], "소속기관(책임운영기관)")
    for r in rd("administrative_committees.csv"):
        put(r["위원회"], "행정위원회" if r["성격(행정/자문)"] == "행정" else "자문위원회", "행정기관위원회 현황 · " + r["근거유형"], r["주관부처"], f"{r['소속']} 소속 위원회")
    classes = []
    for r in rd("subordinate_agencies.csv"):
        typ = "합의제행정기관" if r["구분"] == "합의제·위원회" else "소속기관"
        put(r["기관"], typ, "직제 · " + r["구분"], r["소속(설치 기관)"], f"소속기관({r['구분']})")
        if len(REG_KEY(r["기관"])) >= 3:
            classes.append((REG_KEY(r["기관"]), {"유형": typ, "명부": f"직제 · {r['구분']} — '{r['기관']}' 계열", "주무·시도": r["소속(설치 기관)"],
                                                "관계": f"소속기관({r['구분']})", "명부 이름": r["기관"]}))
    reg["__classes__"] = sorted(classes, key=lambda x: -len(x[0]))
    for r in rd("public_institutions.csv"):
        if r["구분"] == "공공기관":
            t = "공공기관(" + ("공기업" if r["유형"].startswith("공기업") else "준정부기관" if r["유형"].startswith("준정부") else "기타공공기관") + ")"
            put(r["기관"], t, "ALIO · " + r["유형"], r["주무기관·시도"], r.get("소속·산하 관계", "중앙 산하기관"))
        else:
            up = r["주무기관·시도"] + (" " + r["시군구(설립)"] if r.get("시군구(설립)") and r["시군구(설립)"] not in ("본청", r["주무기관·시도"]) else "")
            put(r["기관"], r["구분"], "행정안전부 현황 · " + r["유형"], up.strip(), r.get("소속·산하 관계", "지자체 산하기관"))
    for r in rd("government_funded_institutes.csv"):
        put(r["기관"], "공공기관(정부출연연구기관)", "출연연 설립법 별표 · " + r["소관 연구회"], r["소관 연구회"], "중앙부처 출연기관(정부출연연구기관)")
    for r in rd("gov24_sites.csv"):
        if r["소속·산하 판정"].startswith("소속기관"):
            put(r["기관명(정리)"], "소속기관", "정부24 누리집", r["소관 기관"], "소속기관")
    for r in rd("statutory_associations.csv"):
        if not r["단체"].startswith("("):
            put(r["단체"], "법정 단체", "법정 단체 · " + r["세부 유형"], "", "법정 단체(민간 — 법률로 설립, 정부 위탁·감독)")
    ls = rd("local_subordinate_agencies.csv")
    own = collections.Counter(REG_KEY(x) for r in ls for x in {r["기관"], r.get("약칭") or r["기관"]})  # 이름만으로 하나로 정해지는 것
    for r in ls:
        short = r["지자체"].split()[-1]
        for nm in {r["기관"], r.get("약칭") or r["기관"]}:
            if own[REG_KEY(nm)] == 1 and "계열 이름" not in r["구분"] and (
                    r["구분"] == "교육지원청" or "기록원" in nm or REG_KEY(nm).startswith((REG_KEY(r["지자체"]).replace("교육청", ""), REG_KEY(short)))):
                put(nm, "지자체 소속기관", f"행정기구 설치 조례 · {r['구분']}", r["지자체"], f"지자체 소속기관({r['구분']})")
        for nm in {f"{g} {n}" for g in (r["지자체"], short) for n in (r["기관"], r.get("약칭") or r["기관"])}:
            put(nm, "지자체 소속기관", f"행정기구 설치 조례 · {r['구분']}", r["지자체"], f"지자체 소속기관({r['구분']})")
    for r in rd("local_governments.csv"):
        put(r["기관"], r["계층"], f"자치법규 지자체 · {r['종류']}", r["상위 광역"], r["계층"] if r["계층"] == "지방자치단체조합" else "지방자치단체")
    for r in rd("aliases.csv"):  # 옛 이름·누리집 이름 → 정식 이름의 명부 정보
        info = reg.get(REG_KEY(r["정식 이름"]))
        if isinstance(info, dict) and REG_KEY(r["별칭"]) not in reg:
            reg[REG_KEY(r["별칭"])] = dict(info, 명부=info["명부"] + f" (별칭 → {r['정식 이름']})")
    return reg


def retype(name, typ, reg, inst_names=()):
    """법 문장에서 뽑은 기관 유형을 기관 명부로 바로잡는다 — (유형, 명부 대조)."""
    k = re.sub(r"^.{2,40}?법에따른(?=.{2,})", "", REG_KEY(name))  # '한국수자원공사법에 따른 한국수자원공사'
    if name in INDEP and INDEP[name].startswith("헌법"):
        return INDEP[name], "헌법"
    if k in reg and k != "__classes__":
        return reg[k]["유형"], reg[k]["명부"]
    for cls, info in reg.get("__classes__", []):  # '서울지방국세청' ← 직제의 '지방국세청', '안양교도소' ← '교도소'
        if k.endswith(cls) and 1 <= len(k) - len(cls) <= 8 and re.fullmatch(r"[가-힣]+", k[:len(k) - len(cls)]):
            return info["유형"], info["명부"]
    if NOISE.search(k):
        return "잡음(주체 아님)", ""
    if name in INDEP:
        return INDEP[name], "정부조직법·헌법"
    if COURT.search(k):
        return "사법부", ""
    if name in JUDICIAL_SUB:
        return "사법부 소속", ""
    if k in ("지방공사", "지방공단", "지방직영기업", "지방공기업"):
        return "지방공기업", "지방공기업법"
    if typ in ("공공기관", "기타", "소속기관"):
        if GENERIC_INST.search(k):
            return "공공기관(일반 명칭)", ""
        if name in inst_names or k.startswith("국립"):
            return "소속기관", "직제"
        if SUB_INST.search(k) and not k.startswith("한국"):
            return "소속기관", "이름(○○원·○○소)"
        if re.search(r"(?:협회|은행|조합|중앙회|연합회|공제회)$", k) and typ == "공공기관":
            return "민간·단체", "명부 밖(설립 근거 법률을 못 찾음 — 임의 단체 후보)"
    return typ, ""


SUBST = {"허가·인가·승인", "등록·신고 수리", "지정·인증", "점검·검사·조사", "지도·감독", "처분·제재", "지원·보조", "육성·진흥",
         "교육·홍보", "계획 수립", "통계·정보", "기록·보존", "설치·운영"}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--bodies", action="append", required=True)
    ap.add_argument("--names", action="append", required=True)
    ap.add_argument("--items", help="위임 추적 목록(statutory_items.csv) — 기관별 법정 보존 의무 수를 붙임")
    ap.add_argument("--local-orgs", action="append", default=[], help="자치법규 일련번호 → 지자체 이름 JSON — '시장은'·'군수는'·'교육감은'을 그 지자체로")
    ap.add_argument("--registry", default=os.path.join(HERE, "..", "assets", "registry"), help="기관 명부 폴더(central_agencies.csv · public_institutions.csv) — 기관 유형을 명부로 바로잡음")
    ap.add_argument("-o", "--out", required=True)
    a = ap.parse_args()
    refuse_overwrite(a)
    lorg = {}
    for f in a.local_orgs:
        lorg.update(json.load(open(f, encoding="utf-8")))
    if rt is None:
        print("retention_tree.py를 불러오지 못했습니다(retention-review 스킬이 같은 플러그인에 있어야 합니다).", file=sys.stderr)
        return 2
    names = {}
    for nf in a.names:
        for k, v in json.load(open(nf, encoding="utf-8")).items():
            if isinstance(v, str):
                nm = re.sub(r"\s*\[시행.*$", "", v).strip()
                kind = (re.search(r"\[(?:[^\]]*?)(법률|대통령령|총리령|[가-힣]+부령|[가-힣]+규칙)\s*제", v) or [None, ""])[1]
                names.setdefault(k, {"이름": nm, "종류": kind, "시행": ""})
            else:
                names.setdefault(k, v)
    files = {}
    for d in a.bodies:
        for f in os.listdir(d):
            k = f.rsplit(".", 1)[0]
            if k in names and k not in files:
                files[k] = os.path.join(d, f)
    os.makedirs(a.out, exist_ok=True)
    laws, insts, units, mands, dels = [], [], [], [], []
    for n, (k, fn) in enumerate(sorted(files.items(), key=lambda x: names[x[0]]["이름"])):
        if n % 500 == 0:
            print(f"  {n}/{len(files)} …", flush=True)
        meta = names[k]
        t = open(fn, encoding="utf-8", errors="ignore").read()
        head, arts = head_and_body(t)
        own = owners(head)
        owner = own[0][0] if own else ""
        org = lorg.get(k, "")
        if org and org in meta["이름"]:  # '중구' → '서울특별시 중구'(자치법규 이름 앞머리)
            org = meta["이름"][:meta["이름"].find(org) + len(org)].strip()
        if org and not own:
            own, owner = [(org, "")], org
        alias = aliases(arts)
        purpose = next((b for j, ti, b in arts if j == "제1조" and "목적" in ti), "")
        purpose = re.sub(r"\s*[<\[](?:개정|전문개정|신설)[^>\]]*[>\]]", "", purpose).strip()
        vals = [nm for nm, rx in VALUES if rx.search(purpose)]
        laws.append({"법령ID": k, "법령": meta["이름"], "종류": meta.get("종류", ""), "시행": meta.get("시행", ""),
                     "소관부처": " · ".join(dict.fromkeys(o for o, _ in own)), "담당과": " · ".join(f"{o} {d}" for o, d in own),
                     "목적": purpose[:400], "지키려는 가치": " · ".join(vals), "조문 수": len(arts)})
        name = meta["이름"]
        if name.endswith("직제"):
            inst = re.sub(r"\s*(?:와|과)\s*그\s*소속기관\s*직제$|\s*직제$", "", name)
            duty = next((b for j, ti, b in arts if ti.strip() == "직무"), "")
            subs = next((b for j, ti, b in arts if ti.strip() == "소속기관"), "")
            insts.append({"기관": inst, "근거": name, "직무": re.sub(r"\s*(?:<[^>]*>|\[[^\]]*(?:개정|신설)[^\]]*\])", "", duty)[:600],
                          "소속기관": re.sub(r"\s*<[^>]*>", "", subs)[:600]})
        if name.endswith("직제 시행규칙"):
            inst = re.sub(r"\s*(?:와|과)\s*그\s*소속기관\s*직제\s*시행규칙$|\s*직제\s*시행규칙$", "", name)
            for j, ti, b in arts:
                for m in re.finditer(r"([가-힣ㆍ·\d]{2,30}?)(?:과장|담당관|팀장|국장|관장|실장|단장|소장|센터장)은\s*다음\s*사항을\s*분장한다\.?\s*(?:<[^>]*>\s*)?(.*?)(?=(?:[①-⑳]|\s[가-힣ㆍ·\d]{2,30}?(?:과장|담당관|팀장|국장|관장|실장|단장|소장|센터장)은\s*다음\s*사항을\s*분장한다|$))", b):
                    unit = m.group(1)
                    for item in re.split(r"\s(?=\d{1,2}(?:의\d)?\.\s)", " " + m.group(2)):
                        item = re.sub(r"^\s*\d{1,2}(?:의\d)?\.\s*", "", item).strip()
                        item = re.sub(r"\s*<[^>]*>", "", item)
                        if len(item) >= 4:
                            units.append({"기관": inst, "조직단위": unit, "분장 사무": item[:200], "근거": f"{name} {j}"})
        for j, ti, b in arts:
            if j == "제1조" or re.search(r"목적|정의", ti):
                continue
            for hn, s in sentences(b):
                am = ACTOR.match(s)
                if not am:
                    continue
                acts = split_actors(actor_clean(am.group(1)))
                modal = next((nm for nm, rx in MODAL if rx.search(s)), "규정")
                rest = s[am.end():]
                act, at = "기타", None
                for nm, rx in ACTS:
                    mm = rx.search(rest)
                    if mm:
                        act, at = nm, am.end() + mm.start()
                        break
                obj = object_of(s, at) if at else ""
                if at and not obj:  # '종합 안전ㆍ위생점검을 … 실시' — 업무 낱말이 든 말마디를 대상으로
                    wm = re.search(r"((?:[가-힣ㆍ·]+\s){0,2}[가-힣ㆍ·]*)$", s[:at])
                    tail = re.match(r"[가-힣ㆍ·]*", s[at:]).group(0)
                    obj = ((wm.group(1) if wm else "") + tail).strip()[-30:]
                for one in acts:
                    who = alias.get(one.strip(), one)
                    if re.fullmatch(r"(?:처장|청장|원장|본부장|소장|관장|총장|기관장|위원장)", who.strip()) and owner and owner[-1] in "처청원부회":
                        who = owner + ("장관" if owner.endswith("부") else "장" if owner[-1] in "처청" else "")
                    agency, typ = norm_agency(who, owner)
                    rm = re.fullmatch(r"(?:각\s*)?([가-힣]{2,12}기관)의\s*장", re.sub(r"\s+", " ", who.strip()))
                    if rm and agency == "공공기관(일반)":
                        if re.match(r"(?:각급|소속|하급|산하)\s*기관", rm.group(1)) and owner:
                            agency, typ = owner + " " + re.sub(r"\s", "", rm.group(1)), "소속기관"  # '각급기관의 장'·'소속기관의 장' — 그 규정을 낸 기관의 아래 기관들
                        elif not re.fullmatch(r"(?:공공|행정|관계)\s*기관", rm.group(1)):
                            agency, typ = rm.group(1), "역할 기관"  # '전문기관의 장'·'연구개발기관의 장' — 지정받아 일을 맡는 기관(법이 역할로 부름)
                    if not org and owner and re.fullmatch(r"(?:각\s*)?(?:기관의\s*장|기관장|기록관(?:장)?|처리과(?:의\s*장)?|부서의\s*장)", re.sub(r"\s+", " ", who.strip())):
                        agency, typ = (owner + " " + re.sub(r"\s+", "", who) if "기록관" in who or "처리과" in who or "부서" in who else owner), "행정규칙 소관"  # 행정규칙의 '기관의 장'·'기록관장'은 그 규칙을 낸 기관
                    if org:  # 자치법규: '시장은'·'군수는'·'구청장은'·'도지사는'·'교육감은'·'의장은' → 그 지자체(교육청·의회)
                        agency, typ = local_agency(who, org, agency, typ)
                    if typ == "기타" and re.fullmatch(r"(?:위원장|원장|이사장|공단|공사|위원회|법원|센터|협회|의장|국장|실장|과장|지방의회)", one.strip()):
                        agency, typ = (one.strip(), "사법") if one.strip() == "법원" else (f"{one.strip()}(법 안 약칭 — {name[:20]})", "기타")
                    mands.append({"법령": name, "조문": f"{j}({ti})", "항": hn, "주체": one.strip()[:40], "기관": agency, "기관 유형": typ,
                                  "소관부처": owner, "성격": modal, "업무 유형": act, "대상": obj, "대상 열쇠": key_of(obj), "문장": s[:300]})
                agency = norm_agency(alias.get(acts[0].strip(), acts[0]), owner)[0]
                if act == "위임·위탁":
                    for dm in re.finditer(r"([가-힣ㆍ·\s]{2,40}?)(?:에게|에)\s*(위임|위탁)(?:한다|할\s*수)", s):
                        dels.append({"법령": name, "조문": f"{j}({ti})", "위임자": agency, "수임자": rcv_clean(dm.group(1)),
                                     "종류": dm.group(2), "문장": s[:300]})
    reg = load_registry(a.registry)
    inst_names = {i["기관"] for i in insts}
    seen_t = {}
    for m in mands:
        key = (m["기관"], m["기관 유형"])
        if key not in seen_t:
            seen_t[key] = retype(m["기관"], m["기관 유형"], reg, inst_names)
        m["기관 유형"], m["명부 대조"] = seen_t[key]
    mands = [m for m in mands if m["기관 유형"] != "잡음(주체 아님)"]
    # 겹침: 같은 업무 유형·같은 대상 열쇠를 맡는 기관이 둘 이상
    grp = collections.defaultdict(lambda: {"기관": collections.Counter(), "법령": set()})
    for m in mands:
        if m["대상 열쇠"] and m["업무 유형"] in SUBST and (m["기관 유형"] in ("부", "처", "청", "실", "위원회", "지자체", "교육청", "국가", "국가·지자체", "지방공기업", "지방출자출연기관", "행정위원회") or m["기관 유형"].startswith("공공기관")) and m["기관"] not in ("공공기관(일반)",):
            g = grp[(m["업무 유형"], m["대상 열쇠"])]
            g["기관"][m["기관"]] += 1
            g["법령"].add(m["법령"])
    overlaps = []
    # 중앙행정기관인 위원회(정부조직법·개별 설치법)만 '중앙'으로 셈 — '분과위원회'·'○○심의위원회'는 부처 소속 합의체
    CENTRAL_COMM = {"공정거래위원회", "금융위원회", "국민권익위원회", "원자력안전위원회", "개인정보보호위원회", "방송미디어통신위원회", "방송통신위원회",
                    "국가인권위원회", "중앙선거관리위원회", "고위공직자범죄수사처", "우주항공청", "행정중심복합도시건설청", "새만금개발청"}
    central = lambda x, t: t in ("부", "처", "청") or x in CENTRAL_COMM
    typ_of = {m["기관"]: m["기관 유형"] for m in mands}
    # 여러 법에 두루 나오는 낱말('심사'·'현장'·'협약')은 겹침 열쇠가 못 됨 — 낱말마다 나오는 법령 수를 재어 거름
    wdf = collections.defaultdict(set)
    for m in mands:
        for w_ in m["대상 열쇠"].split():
            wdf[w_].add(m["법령"])
    common_w = {w_ for w_, ls_ in wdf.items() if len(ls_) > 25 or len(w_) < 2
                or re.search(r"(?:거나|한지|는지|ㆍ시행|ㆍ점검|ㆍ관리|ㆍ운영|하기|되는|해야|도록|억원|만원|위원|위원회|기관|단체|협회|전국|현장|사실관계|유효기간|감|장)$", w_)}
    for (act, key), g in grp.items():
        if not set(key.split()) - GENERIC - common_w:
            continue  # '서류'·'사업'처럼 어느 기관에나 있는 말은 겹침이 아님
        ag = [x for x in g["기관"] if x not in ("공공기관(일반)", "관계 중앙행정기관")]
        cen = [x for x in ag if central(x, typ_of.get(x, ""))]
        loc = [x for x in ag if typ_of.get(x, "") in ("지자체", "교육청", "국가", "국가·지자체")]
        if len(g["법령"]) > 15:
            continue  # 여러 법에 두루 나오는 절차 낱말('설립허가'·'지정취소')은 기관 사이 겹침이 아님
        if len(cen) >= 2 or (cen and loc):
            tool = bool(re.search(r"(?:금|료|조치|명령|신청서|신청|사항|상황|기간|사업비|행정적|재정적|아니하면|ㆍ조사|조사|확인|결과|보고)$", key))
            overlaps.append({"구분": "중앙부처 사이(수평)" if len(cen) >= 2 else "중앙-지방(수직)",
                             "겹침 성격": "공통 수단(제도 도구가 같음)" if tool else "같은 대상(제도·대상 겹침 후보)", "업무 유형": act, "대상": key,
                             "중앙 기관 수": len(cen), "기관": " · ".join(f"{x}({g['기관'][x]})" for x in sorted(ag, key=lambda x: -g["기관"][x])),
                             "법령 수": len(g["법령"]), "법령(일부)": " · ".join(sorted(g["법령"])[:8])})
    overlaps.sort(key=lambda r: (r["구분"] != "중앙부처 사이(수평)", r["겹침 성격"].startswith("공통"), -r["중앙 기관 수"], -r["법령 수"]))
    # 직제 시행규칙의 과 단위 분장 사무에서 같은 정책 낱말을 여러 부처가 맡는 곳(주제 겹침)
    term = collections.defaultdict(lambda: collections.defaultdict(list))
    for u in units:
        for w in set(re.findall(r"[가-힣]{2,}(?:[ㆍ·][가-힣]{2,})?", u["분장 사무"])):
            w = re.sub(r"(?:에\s*관한|의|에|및|과|와|을|를|등|은|는)$", "", w)
            if len(w) >= 3 and w not in GENERIC and not re.search(r"(?:관한|대한|위한|따른|하는|사항|업무|사무|총괄|조정|운영|관리|지원|계획|추진|수립|협력|개선|평가|분석|연구|홍보|교육|점검|기획|제도|법령|정책)$", w):
                term[w][u["기관"]].append(f"{u['조직단위']}: {u['분장 사무'][:60]}")
    n_inst = len({u["기관"] for u in units}) or 1
    topics = []
    for w, by in term.items():
        common = bool(COMMON.search(w))
        if len(by) >= 3 and not JUNK.search(w) and (common or len(by) <= 12):
            topics.append({"구분": "공통 행정업무" if common else "정책 주제", "정책 낱말": w, "부처 수": len(by), "부처": " · ".join(sorted(by)),
                           "분장 예": " ‖ ".join(f"{k} {v[0]}" for k, v in sorted(by.items())[:6])})
    topics.sort(key=lambda r: (r["구분"] != "정책 주제", -r["부처 수"]))
    # 기관별 요약
    keep = collections.Counter()
    if a.items and os.path.exists(a.items):
        lw2own = {l["법령"]: l["소관부처"].split(" · ")[0] for l in laws}
        for r in csv.DictReader(open_in(a.items)):
            if lw2own.get(r["법령"]):
                keep[lw2own[r["법령"]]] += 1
    agg = collections.defaultdict(lambda: {"명부": "", "유형": "", "법령": set(), "의무": 0, "권한": 0, "규정": 0, "업무": collections.Counter()})
    for m in mands:
        g = agg[m["기관"]]
        g["유형"] = m["기관 유형"]
        g["명부"] = m.get("명부 대조", "")
        g["법령"].add(m["법령"])
        g[m["성격"]] += 1
        g["업무"][m["업무 유형"]] += 1
    owned = collections.Counter()
    for l in laws:
        for o in l["소관부처"].split(" · "):
            if o:
                owned[o] += 1
    ov_by = collections.defaultdict(collections.Counter)
    for o in overlaps:
        ags = [re.sub(r"\(\d+\)$", "", x) for x in o["기관"].split(" · ")]
        for x in ags:
            for y in ags:
                if x != y:
                    ov_by[x][y] += 1
    agencies = []
    for ag, g in agg.items():
        tot = g["의무"] + g["권한"] + g["규정"]
        if tot < 3:
            continue
        agencies.append({"기관": ag, "기관 유형": g["유형"], "소관 법령 수": owned.get(ag, 0), "주체로 나오는 법령 수": len(g["법령"]),
                         "의무 문장": g["의무"], "권한 문장": g["권한"], "규정 문장": g["규정"],
                         "주요 업무 유형": " · ".join(f"{k}({v})" for k, v in g["업무"].most_common(6)),
                         "법정 보존 의무 행(소관 법령)": keep.get(ag, 0),
                         "가장 많이 겹치는 기관": " · ".join(f"{k}({v})" for k, v in ov_by[ag].most_common(5)),
                         "명부 대조": g["명부"], "주무기관·시도(명부)": reg[REG_KEY(ag)].get("주무·시도", "") if isinstance(reg.get(REG_KEY(ag)), dict) else "",
                         "소속·산하 관계(명부)": reg[REG_KEY(ag)].get("관계", "") if isinstance(reg.get(REG_KEY(ag)), dict) else ""})
    agencies.sort(key=lambda r: -(r["의무 문장"] + r["권한 문장"] + r["규정 문장"]))

    def save(fn, rows):
        if not rows:
            return
        with open(os.path.join(a.out, fn), "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader()
            w.writerows(rows)
    save("laws.csv", laws)
    save("institutions.csv", insts)
    save("units.csv", units)
    save("mandates.csv", mands)
    save("delegations.csv", dels)
    save("overlaps.csv", overlaps)
    save("topic_overlaps.csv", topics)
    save("agencies.csv", agencies)
    fw = os.path.join(a.registry or "", "framework_laws.csv")
    if os.path.exists(fw):  # 기관 유형별 기본법(지방자치법·공운법·지방공기업법·출자출연법·특별법)의 문장 — 프로필의 '유형 공통 의무'
        frows = {r["법령"]: r for r in csv.DictReader(open(fw, encoding="utf-8-sig"))}
        fd = [{"법령": m["법령"], "적용 기관": frows[m["법령"]]["적용 기관"], "조문": m["조문"], "항": m["항"], "주체": m["주체"], "기관": m["기관"],
               "주체 구분": "그 유형 기관 자신" if re.search(frows[m["법령"]]["기관 자신으로 보는 주체(정규식)"], m["주체"]) else "지정·감독하는 쪽",
               "성격": m["성격"], "업무 유형": m["업무 유형"], "대상": m["대상"], "문장": m["문장"][:240]} for m in mands if m["법령"] in frows]
        save("framework_duties.csv", fd)
    print(f"법령 {len(laws)} · 직제 기관 {len(insts)} · 과 단위 분장 {len(units)} · 업무 문장 {len(mands)} · 위임·위탁 {len(dels)} · 겹침 후보 {len(overlaps)} · 주제 겹침 {len(topics)} · 기관 {len(agencies)} → {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
