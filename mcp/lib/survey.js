// 감사 대비 기록물 관리 실태 점검표 & 증빙 요약서(.doc)
//   기관 유형(중앙부처·지자체·공공기관·공기업)을 하나 고르면 그 유형에 걸리는 법령 조문별 점검 항목을 내고,
//   이 페이지에서 방금 만든 판정·심의 결과(일괄 판정·심의 의결·재책정·처분 일정)를 그 항목의 '증빙'으로 묶어
//   A4 한 부(점검표 + 증빙 요약 + 결재란)로 만든다.
//
//   지키는 선
//     · 판정을 여기서 다시 하지 않는다 — batch.js·schedule.js가 낸 숫자를 받아 '증빙이 있는가'만 본다.
//     · 기관 유형에 걸리지 않는 항목은 '해당 없음'으로 두고 이유(조문)를 적는다(예: 공공기관 자체 보존).
//     · 증빙이 화면에 없으면 '확인 필요'로 남긴다 — 없는 증빙을 있다고 적지 않는다.
//     · 감사 지적을 예단하지 않는다. 이 문서는 담당자가 증빙을 붙이는 틀이고, 판정·처분은 사람이 한다.
//     · 브라우저 안에서만 만든다(서버 전송 0바이트).
//
//   근거(2026-12-06 확인, 국가법령정보센터 — 다른 문서 생성기와 같은 조문 표기)
//     법 제9조            중앙기록물관리기관(국가기록원)의 설치·업무
//     법 제11조①③        시·도는 지방기록물관리기관 설치 의무, 시·군·구는 미설치 시 시·도로 이관
//     법 제13조①          대통령령으로 정하는 공공기관은 기록관을 설치·운영한다
//     법 제19조②③        처리과→기록관 이관, 30년 이상은 영구기록물관리기관으로 이관
//     법 제27조①          보존기간 경과 기록물의 폐기는 전문요원 심사와 기록물평가심의회 심의를 거친다
//     법 제27조의2①       민간 전문가를 포함한 기록물평가심의회 구성·운영
//     법 제34조           비밀기록물의 관리(보호기간·예고문·재분류)
//     법 제35조①④        공개 여부 분류와 공개 재분류(② 5년 주기, ④ 비공개 재분류 현황 공고)
//     법 제39조           비밀기록물 생산·해제·재분류 현황 통보(시행규칙 별지 제12호)
//     시행령 제24조①      정리 기간에 공개 여부·접근권한 재분류(다음 해 2월 말일까지)
//     시행령 제25조        기록관리표(기록관리기준표) 작성·고시(⑤)
//     시행령 제26조①②③⑤  보존기간 7종 구분·법정 최소·관할 기관 협의·기산일
//     시행령 제31조·제32조 처리과→기록관 이관 시기·연장(별지 제1호의2)
//     시행령 제31조의2     암호화 기록물 목록
//     시행령 제40조①④     30년 이상 영구 이관(5년), 공공기관은 자체 보존
//     시행령 제42조①      생산현황 통보(매년 8월 31일)
//     시행령 제43조①②⑤    평가 절차·준영구 70년(50년)·심의회 구성(5명 이내, 민간 2명 이상)
//     시행령 제60조·별표 6 시설·장비 및 보존환경 기준
//     시행령 제68조·제71조 비밀기록물 이관 시기·현황 통보
//     시행령 제78조②·제79조⑤ 정원의 1/4 이상 전문요원·전문교육
//     시행규칙 제31조·별표 14 정수점검(2년)·상태검사 주기
//     시행규칙 제40조의2   비공개 재분류 현황 공고(별지 제13호의2)

// ── 영역 ─────────────────────────────────────────────────────────────────
export const SURVEY_AREAS = [
  { key: 'retention', mark: 'A', label: '보존기간 책정 적정성' },
  { key: 'disposal', mark: 'B', label: '폐기·평가 심의 절차 준수' },
  { key: 'transfer', mark: 'C', label: '인계인수·이관' },
  { key: 'access', mark: 'D', label: '비밀·비공개 관리' },
  { key: 'stack', mark: 'E', label: '보존환경·점검·보고' },
];

// ── 기관 유형 세 가지 ────────────────────────────────────────────────────
//   unit: 「기관공통 단위과제 준칙」 CSV의 기관유형 값 — 화면이 그 유형의 단위과제 수를 세어 증빙에 넣는다.
export const SURVEY_ORGS = [
  {
    key: 'central', label: '중앙부처', unit: '중앙행정기관', short: '중앙부처',
    arch: '국가기록원(중앙기록물관리기관, 법 제9조)',
    keep: '영구·준영구·30년 이상은 국가기록원으로 이관합니다(법 제19조③·시행령 제40조①).',
    report: '생산현황을 매년 8월 31일까지 국가기록원에 통보합니다(시행령 제42조①).',
    review: '국가기록원 기록관리 기관평가와 감사원·자체감사 점검 대상입니다.',
    note: '기록관을 두고(법 제13조①) 기록관리표로 보존기간을 관리합니다(시행령 제25조).',
  },
  {
    key: 'local', label: '지자체', unit: '지방자치단체', short: '지자체',
    arch: '시·도기록물관리기관(법 제11조①) — 시·군·구는 자체 기관이 없으면 시·도로 이관합니다(같은 조 ③).',
    keep: '영구·준영구·30년 이상은 관할 지방기록물관리기관으로 이관합니다(법 제19조③).',
    report: '생산현황은 8월 31일까지, 기록물관리현황은 시·군·구가 2월 말까지 시·도로, 시·도가 3월 31일까지 중앙에 제출합니다.',
    review: '시·도 기록관리 기관평가와 자치단체 자체감사·행정안전부 점검 대상입니다.',
    note: '지방기록물관리기관 설치·운영은 조례로 정합니다(법 제11조①).',
  },
  {
    key: 'public', label: '공공기관·공기업', unit: '공공기관', short: '공공기관',
    arch: '자체 보존이 원칙입니다(시행령 제40조④) — 국가적 보존가치가 있어 지정된 기록물만 영구기록물관리기관으로 이관합니다.',
    keep: '공공기관 범위는 시행령 제3조로 정하고, 자체 보존 계획을 세워 이관 대신 보존·평가로 관리합니다.',
    report: '생산현황을 매년 8월 31일까지 관할 영구기록물관리기관에 통보합니다(시행령 제42조①).',
    review: '국가기록원 기록관리 평가지표(정부산하 공공기관)로 매년 실적을 점검합니다.',
    note: '기록관 설치 대상인지 시행령으로 확인하고, 자체 보존 기록물은 평가·폐기 절차를 그대로 지킵니다.',
  },
];

export function surveyOrg(key) {
  return SURVEY_ORGS.find((o) => o.key === String(key || '')) || SURVEY_ORGS[0];
}

// ── 점검 항목 ────────────────────────────────────────────────────────────
//   only: 그 기관 유형에만 해당 · except: 그 유형에는 해당 없음(이유는 note에 조문으로 적는다)
const DEFS = [
  // A. 보존기간 책정 적정성
  { id: 'table', area: 'retention', item: '기록관리표(기록관리기준표)에 단위과제별 보존기간·책정사유·공개여부·접근권한이 적혀 있는가', basis: '시행령 제25조', evidence: '기록관리표 고시본·단위과제 목록' },
  { id: 'seven', area: 'retention', item: '보존기간을 영구·준영구·30년·10년·5년·3년·1년 일곱 구분으로 책정했는가', basis: '시행령 제26조①·②', evidence: '기준표 사본(보존기간 열)' },
  { id: 'legal-min', area: 'retention', item: '법정 최소 보존기간보다 짧게 잡은 과제가 없는가', basis: '해당 법령 조문(법정 최소 51종)', evidence: '법정 최소 대조표(이 페이지 3번 탭)', auto: 'legal' },
  { id: 'base-date', area: 'retention', item: '기산일을 처리가 완결된 날이 속하는 다음 연도 1월 1일로 잡았는가', basis: '시행령 제26조⑤', evidence: '기준표 기산일 열·산출 근거' },
  { id: 'notice', area: 'retention', item: '신설·변경한 단위과제를 정리기간 뒤 관보·공보·홈페이지에 고시했는가', basis: '시행령 제25조⑤', evidence: '고시문·공보 게재본' },
  { id: 'agree', area: 'retention', item: '보존기간을 관할 영구기록물관리기관과 협의해 확정했는가', basis: '시행령 제26조③', evidence: '협의 공문·회신' },

  // B. 폐기·평가 심의 절차 준수
  { id: 'expired', area: 'disposal', item: '보존기간이 경과한 철의 목록을 뽑아 두었는가', basis: '시행령 제43조①', evidence: '만료 목록(일괄 판정 CSV)', auto: 'expired' },
  { id: 'opinion', area: 'disposal', item: '생산부서(처리과) 의견조회를 거쳤는가', basis: '시행령 제43조①', evidence: '의견조회표·회신 문서' },
  { id: 'expert', area: 'disposal', item: '기록물관리 전문요원의 심사 의견이 있는가', basis: '법 제27조①', evidence: '전문요원 심사 의견서' },
  { id: 'council', area: 'disposal', item: '기록물평가심의회를 민간 전문가 2명 이상 포함 5명 이내로 구성·운영했는가', basis: '법 제27조의2①·시행령 제43조⑤', evidence: '심의회 구성·위촉장·회의록' },
  { id: 'decision', area: 'disposal', item: '심의 결과를 의결서로 남기고 생산부서에 통보했는가', basis: '시행령 제43조①', evidence: '의결서·처분 결과 통보서(8·9번 탭)', auto: 'decision' },
  { id: 'semi', area: 'disposal', item: '준영구 기록물의 기산일부터 70년(동종·대량·저가치 50년) 경과분을 평가했는가', basis: '시행령 제43조②', evidence: '준영구 평가 대상 목록' },

  // C. 인계인수·이관
  { id: 'office', area: 'transfer', item: '처리과 기록물을 기한 안에 기록관으로 이관했는가', basis: '법 제19조②·시행령 제31조', evidence: '이관 목록·인계인수 확인서' },
  { id: 'permanent', area: 'transfer', item: '30년 이상 기록물을 영구기록물관리기관 이관 기한에 맞춰 넘겼는가', basis: '법 제19조③·시행령 제40조①', evidence: '이관 계획·이관 결과', auto: 'transfer' },
  { id: 'extend', area: 'transfer', item: '기한을 넘긴 철은 연장·연기 협의를 거쳤는가', basis: '시행령 제32조·시행규칙 별지 제1호의2', evidence: '연장·연기 협의서', auto: 'overdue' },
  { id: 'handover', area: 'transfer', item: '인계인수 확인서에 인계자·인수자 서명을 받았는가', basis: '시행령 제31조', evidence: '인계인수 확인서(서명본)' },
  { id: 'fixity', area: 'transfer', item: '전자기록물 무결성(체크섬)·비전자 상태검사 결과를 붙여 인계했는가', basis: '시행규칙 별표 14', evidence: '무결성·상태검사 결과' },
  { id: 'crypto', area: 'transfer', item: '암호화된 기록물의 목록을 만들어 함께 넘겼는가', basis: '시행령 제31조의2', evidence: '암호화 기록물 목록' },
  { id: 'self', area: 'transfer', only: ['public'], item: '자체 보존 기록물과 지정되어 이관할 기록물을 구분해 계획을 세웠는가', basis: '시행령 제40조④', evidence: '자체 보존 계획·이관 대상 목록' },

  // D. 비밀·비공개 관리
  { id: 'secret', area: 'access', item: '비밀기록물의 보호기간·예고문·재분류 이력을 관리하고 있는가', basis: '법 제34조·시행령 제71조', evidence: '비밀관리기록부·재분류 이력' },
  { id: 'secret-report', area: 'access', item: '비밀기록물 생산·해제·재분류 현황을 매년 5월 31일까지 통보했는가', basis: '법 제39조·시행규칙 별지 제12호', evidence: '비밀 생산·해제 현황 통보서' },
  { id: 'secret-transfer', area: 'access', except: ['public'], item: '비밀기록물 이관 시기(재분류·보호기간 만료·생산 후 30년의 다음 연도)를 지켰는가', basis: '시행령 제68조', evidence: '비밀기록물 이관 목록' },
  { id: 'reason', area: 'access', item: '공개 여부와 비공개 사유(정보공개법 제9조제1항 각 호)를 빠짐없이 적었는가', basis: '법 제35조①·시행령 제24조①', evidence: '비공개·부분공개 목록(사유 열)' },
  { id: 'reclass', area: 'access', item: '비공개 기록물의 5년 주기 공개 재분류를 했는가', basis: '법 제35조②', evidence: '공개 재분류 심의록' },
  { id: 'announce', area: 'access', item: '비공개로 재분류한 기록물의 유형별 현황을 공고했는가', basis: '법 제35조④·시행규칙 제40조의2', evidence: '공고문(별지 제13호의2)' },

  // E. 보존환경·점검·보고
  { id: 'stock', area: 'stack', item: '정수점검을 2년마다 하고 상태검사 이력을 관리하는가', basis: '시행규칙 제31조·별표 14', evidence: '정수점검·상태검사 결과' },
  { id: 'env', area: 'stack', item: '서고 온습도·시설·장비가 보존환경 기준 안에 있는가', basis: '시행령 제60조·별표 6', evidence: '온습도 기록·서고 점검표' },
  { id: 'staff', area: 'stack', item: '기록물관리 전문요원을 정원의 1/4 이상 두고 전문교육을 이수하게 했는가', basis: '시행령 제78조②·제79조⑤', evidence: '전문요원 배치 현황·교육 이수 기록' },
  { id: 'report', area: 'stack', item: '전년도 생산현황을 매년 8월 31일까지 통보했는가', basis: '시행령 제42조①', evidence: '생산현황 통보서(서식 1~11)' },
];

const svEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const svNow = () => {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
};

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

// 기관 유형에 걸리는 항목만 — 연번은 그 유형 안에서 1부터 다시 센다.
export function surveyItems(orgKey) {
  const org = surveyOrg(orgKey);
  return DEFS.filter((d) => (!d.only || d.only.includes(org.key)) && (!d.except || !d.except.includes(org.key)))
    .map((d, i) => ({ ...d, no: i + 1, areaLabel: (SURVEY_AREAS.find((a) => a.key === d.area) || {}).label || '' }));
}

// 화면에서 넘어오는 연계 숫자 — 없거나 이상하면 0으로 둔다(없는 증빙을 있다고 적지 않는다).
//   한 번 정리한 값을 다시 넣어도(화면 → buildSurvey → surveyChecklist) 숫자가 사라지지 않게
//   한글 키와 정리된 키(transfer·dispose…)를 모두 받는다.
const pick = (o, ko, en) => (o[ko] != null ? o[ko] : o[en]);
export function surveyLink(input) {
  const a = input || {};
  const b = a.batch || {};
  const r = a.resolution || {};
  const rr = a.rereview || {};
  const t = a.timeline || {};
  const u = a.units || {};
  return {
    batch: { n: num(b.n), transfer: num(pick(b, '이관', 'transfer')), review: num(pick(b, '평가심의', 'review')), hold: num(pick(b, '보류', 'hold')), legalMiss: num(b.legalMiss), overdue: num(b.overdue), needsCheck: num(b.needsCheck) },
    resolution: { n: num(r.n), dispose: num(pick(r, '폐기', 'dispose')), transfer: num(pick(r, '이관', 'transfer')), rereview: num(pick(r, '재책정', 'rereview')), hold: num(pick(r, '보류', 'hold')), pending: num(pick(r, '미정', 'pending')) },
    rereview: { n: num(rr.n), recommend: num(pick(rr, '재책정', 'recommend')) },
    timeline: { past: num(t.past), pastTransfer: num(t.pastTransfer), pastDispose: num(t.pastDispose) },
    units: { n: num(u.n) },
  };
}

// 항목별 판정 — 자동(auto)은 연계 숫자로만 정하고, 나머지는 담당자가 확인할 몫으로 남긴다.
export function surveyChecklist(orgKey, linkIn) {
  const link = surveyLink(linkIn);
  const items = surveyItems(orgKey);
  return items.map((it) => {
    let state = '확인 필요';
    let note = '증빙을 붙이고 담당자가 확인합니다.';
    if (it.auto === 'legal') {
      if (link.batch.n) {
        state = link.batch.legalMiss ? '보완 필요' : '적합';
        note = link.batch.legalMiss
          ? `일괄 판정 ${link.batch.n}건 중 법정 최소 미달 ${link.batch.legalMiss}건 — 처분 전에 법정 기간 이상으로 재책정합니다.`
          : `일괄 판정 ${link.batch.n}건에서 법정 최소 미달 0건입니다.`;
      } else {
        note = '4번 탭에서 철을 넣어 일괄 판정하면 자동으로 채워집니다.';
      }
    } else if (it.auto === 'expired') {
      if (link.batch.review || link.timeline.past) {
        state = '적합';
        note = `평가심의 대상 ${link.batch.review}건 · 기한 경과 ${link.timeline.past}건을 목록으로 잡았습니다.`;
      } else if (link.batch.n) {
        note = `일괄 판정 ${link.batch.n}건에서 만료 건이 없습니다 — 처분 일정(5번 탭)으로 다시 확인하세요.`;
      } else {
        note = '4번(일괄 판정)·5번(처분 일정) 탭의 결과가 이 항목의 증빙이 됩니다.';
      }
    } else if (it.auto === 'decision') {
      if (link.resolution.n) {
        state = link.resolution.pending ? '보완 필요' : '적합';
        note = link.resolution.pending
          ? `심의 대상 ${link.resolution.n}건 중 의결 미정 ${link.resolution.pending}건 — 의결서를 닫아야 통보할 수 있습니다.`
          : `심의 대상 ${link.resolution.n}건 모두 의결했습니다(폐기 ${link.resolution.dispose} · 이관 ${link.resolution.transfer} · 재책정 ${link.resolution.rereview} · 보류 ${link.resolution.hold}).`;
      } else {
        note = '7번 안건서 → 8번 의결서 → 9번 통보서를 만들면 그 문서가 증빙이 됩니다.';
      }
    } else if (it.auto === 'transfer') {
      if (link.timeline.pastTransfer) {
        state = '보완 필요';
        note = `처분 일정에서 이미 지난 이관 기한 ${link.timeline.pastTransfer}건 — 이관하거나 연장·연기 협의(별지 제1호의2)가 필요합니다.`;
      } else if (link.batch.transfer) {
        state = '적합';
        note = `이관 대상 ${link.batch.transfer}건을 판정해 이관 계획에 넣었습니다.`;
      } else {
        note = '4번(일괄 판정)·5번(처분 일정) 탭에서 이관 대상을 잡으면 채워집니다.';
      }
    } else if (it.auto === 'overdue') {
      if (link.batch.overdue || link.timeline.pastTransfer) {
        state = '보완 필요';
        note = `이관 기한이 지난 철이 있습니다(일괄 판정 ${link.batch.overdue}건 · 처분 일정 ${link.timeline.pastTransfer}건) — 연장·연기 협의서를 붙이세요.`;
      } else if (link.batch.transfer) {
        state = '적합';
        note = '이관 대상 중 기한이 지난 철이 없습니다.';
      } else {
        note = '이관 대상이 정해지면 기한을 계산해 채웁니다.';
      }
    }
    return { ...it, state, note };
  });
}

export function surveyCounts(rowsIn) {
  const rows = Array.isArray(rowsIn) ? rowsIn : [];
  const c = { 계: rows.length, 적합: 0, '보완 필요': 0, '확인 필요': 0, '해당 없음': 0 };
  for (const r of rows) {
    if (c[r.state] == null) c['확인 필요'] += 1;
    else c[r.state] += 1;
  }
  c.대상 = c.계 - c['해당 없음'];
  c.충족률 = c.대상 ? Math.round((c.적합 / c.대상) * 1000) / 10 : 0;
  c.판정 = c['보완 필요'] ? '보완 필요' : c['확인 필요'] ? '확인 필요' : c.대상 ? '적합' : '확인 필요';
  return c;
}

export function surveyAreaCounts(rowsIn) {
  const rows = Array.isArray(rowsIn) ? rowsIn : [];
  return SURVEY_AREAS.map((a) => {
    const list = rows.filter((r) => r.area === a.key);
    const c = { 계: list.length, 적합: 0, '보완 필요': 0, '확인 필요': 0, '해당 없음': 0 };
    for (const r of list) c[c[r.state] == null ? '확인 필요' : r.state] += 1;
    return { ...a, ...c };
  }).filter((a) => a.계);
}

// ── 한 부 ────────────────────────────────────────────────────────────────
export function buildSurvey(input, opts = {}) {
  const a = input || {};
  const org = surveyOrg(a.org);
  const link = surveyLink(a.link);
  const rows = surveyChecklist(org.key, link);
  const counts = surveyCounts(rows);
  const areas = surveyAreaCounts(rows);
  const now = String(opts.now || svNow());
  const date = String(opts.date || now.slice(0, 10)).slice(0, 10);
  return {
    orgKey: org.key,
    org,
    no: String(opts.no || a.no || '').trim() || `감사대비-${date.slice(0, 4)}-1`,
    orgName: String(opts.orgName || a.orgName || '').trim() || '○○기관',
    dept: String(opts.dept || a.dept || '').trim() || '기록관',
    writer: String(opts.writer || a.writer || '').trim() || '기록관리 담당자',
    subject: String(opts.subject || a.subject || '').trim() || '기록물 관리 전반',
    date,
    now,
    link,
    rows,
    counts,
    areas,
  };
}

export function surveyFileName(res) {
  const r = res || {};
  const d = String(r.date || svNow()).slice(0, 10);
  return `감사대비_기록물관리_실태점검_증빙요약서_${d}.doc`;
}

const MARK = { 적합: '○ 적합', '보완 필요': '△ 보완 필요', '확인 필요': '□ 확인 필요', '해당 없음': '— 해당 없음' };

// 증빙 묶음 — 화면에서 만든 산출물과 그 파일 이름을 그대로 적는다(없는 것은 '미작성').
export function surveyEvidence(res) {
  const l = (res && res.link) || surveyLink({});
  const d = String((res && res.date) || svNow()).slice(0, 10);
  const out = [];
  if (l.batch.n) {
    out.push({
      name: '다건 일괄 판정 결과', count: `${l.batch.n}건`, state: '있음',
      detail: `이관 ${l.batch.transfer} · 평가심의 ${l.batch.review} · 보류 ${l.batch.hold} — 법정 최소 미달 ${l.batch.legalMiss} · 이관 기한 지남 ${l.batch.overdue}`,
      file: `기록물_일괄판정_${d}.csv`,
    });
  } else out.push({ name: '다건 일괄 판정 결과', count: '0건', state: '미작성', detail: '4번 탭에서 철을 넣고 판정하면 만들어집니다.', file: '' });
  if (l.resolution.n) {
    out.push({
      name: '기록물평가심의회 의결서', count: `${l.resolution.n}건`, state: l.resolution.pending ? `미정 ${l.resolution.pending}건` : '확정',
      detail: `폐기 ${l.resolution.dispose} · 이관 ${l.resolution.transfer} · 재책정 ${l.resolution.rereview} · 보류 ${l.resolution.hold} · 미정 ${l.resolution.pending}`,
      file: `기록물평가심의회_의결서_${d}.doc`,
    });
  } else out.push({ name: '기록물평가심의회 의결서', count: '0건', state: '미작성', detail: '7번 안건서를 거쳐 8번 의결서에서 결과를 적습니다.', file: '' });
  if (l.rereview.n) {
    out.push({ name: '보존기간 재책정 검토서', count: `${l.rereview.n}건`, state: '있음', detail: `재책정 권고 ${l.rereview.recommend}건`, file: `보존기간_재책정_검토서_${d}.doc` });
  } else out.push({ name: '보존기간 재책정 검토서', count: '0건', state: '미작성', detail: '10번 탭에서 원안과 법정 최소를 대조합니다.', file: '' });
  out.push({
    name: '처분 일정(기한 도래)', count: `기한 경과 ${l.timeline.past}건`, state: l.timeline.past ? '확인 필요' : '도래 없음',
    detail: `이관 ${l.timeline.pastTransfer} · 폐기·재책정 ${l.timeline.pastDispose} — 5번 탭 10년 타임라인 기준`, file: '',
  });
  if (l.units.n) {
    out.push({
      name: '기관 유형 준칙 단위과제', count: `${l.units.n}과제`, state: '참고',
      detail: `「기관공통 단위과제 준칙」 ${(res && res.org && res.org.unit) || ''} ${l.units.n}행 — 6번 탭 검색 결과`, file: '',
    });
  }
  return out;
}

// A4 공문서 — Word·한글이 여는 HTML(.doc). 다른 생성기와 같은 판형을 쓴다.
export function surveyDocHTML(resIn, opts = {}) {
  const r = resIn && resIn.rows ? resIn : buildSurvey((resIn && resIn.input) || resIn || {}, opts);
  const o = r.org;
  const c = r.counts || surveyCounts(r.rows);
  const areas = r.areas || surveyAreaCounts(r.rows);
  const evidence = surveyEvidence(r);

  const info = [
    ['문서번호', svEsc(r.no)],
    ['기관명', svEsc(r.orgName)],
    ['기관 유형', `${svEsc(o.label)} (${svEsc(o.unit)})`],
    ['작성부서', svEsc(r.dept)],
    ['작성일', svEsc(r.date)],
    ['작성자', svEsc(r.writer)],
    ['점검 대상', svEsc(r.subject)],
    ['점검 기준일', `${svEsc(r.now)} (KST)`],
  ].map(([k, v]) => `<tr><th>${k}</th><td>${v || '&nbsp;'}</td></tr>`).join('');

  const orgRows = [
    ['관할 영구기록물관리기관', o.arch],
    ['이관·자체 보존', o.keep],
    ['보고·통보', o.report],
    ['평가·감사', o.review],
    ['설치·기준', o.note],
  ].map(([k, v]) => `<tr><th>${k}</th><td>${svEsc(v)}</td></tr>`).join('');

  const summary = areas.map((a) => `<tr><td class="c">${a.mark}</td><td>${svEsc(a.label)}</td>` +
    `<td class="c">${a.적합}</td><td class="c">${a['보완 필요']}</td><td class="c">${a['확인 필요']}</td><td class="c">${a['해당 없음']}</td><td class="c">${a.계}</td></tr>`).join('');

  let lastArea = '';
  const rows = r.rows.map((it) => {
    const head = it.area !== lastArea ? `<tr class="grp"><td colspan="4">${svEsc(it.areaLabel)}</td></tr>` : '';
    lastArea = it.area;
    return head + `<tr><td class="c">${it.no}</td>` +
      `<td>${svEsc(it.item)}<br><span class="small">근거: ${svEsc(it.basis)}</span></td>` +
      `<td>${svEsc(it.evidence)}</td>` +
      `<td class="st ${it.state === '보완 필요' ? 'need' : it.state === '적합' ? 'ok' : ''}">${MARK[it.state] || svEsc(it.state)}` +
      `${it.note ? `<br><span class="small">${svEsc(it.note)}</span>` : ''}</td></tr>`;
  }).join('');

  const evRows = evidence.map((e) => `<tr><td>${svEsc(e.name)}</td><td class="c">${svEsc(e.count)}</td><td class="c">${svEsc(e.state)}</td>` +
    `<td>${svEsc(e.detail)}${e.file ? `<br><span class="small">${svEsc(e.file)}</span>` : ''}</td></tr>`).join('');

  const cmp = SURVEY_ORGS.map((x) => `<tr${x.key === o.key ? ' class="pick"' : ''}><th>${svEsc(x.label)}</th>` +
    `<td>${svEsc(x.arch)}</td><td>${svEsc(x.review)}</td><td class="c">${surveyItems(x.key).length}항목</td></tr>`).join('');

  const laws = SURVEY_LAWS.map((x, i) => `<p class="law">${i + 1}. ${svEsc(x.law)} ${svEsc(x.art)} — ${svEsc(x.text)}</p>`).join('');

  const notes = [];
  notes.push(`이 점검표는 ${o.label} 기준 ${c.대상}항목(해당 없음 ${c['해당 없음']}항목 제외)이며, 적합 ${c.적합} · 보완 필요 ${c['보완 필요']} · 확인 필요 ${c['확인 필요']}입니다.`);
  if (c['보완 필요']) notes.push(`‘보완 필요’ ${c['보완 필요']}항목은 감사 전에 먼저 고쳐야 합니다 — 증빙을 새로 만들어 이 문서에 다시 붙이세요.`);
  if (c['확인 필요']) notes.push(`‘확인 필요’ ${c['확인 필요']}항목은 담당자가 증빙을 확인해야 합니다. 확인 전에는 ‘적합’으로 적지 않습니다.`);
  notes.push('증빙은 이 페이지에서 만든 산출물(판정 CSV·의결서·검토서)과 기관 문서를 함께 붙입니다. 산출물에 없는 증빙은 기관에서 준비합니다.');
  notes.push('이 문서는 감사 대비 점검 틀입니다. 처분·이관·공개 여부의 최종 판단과 집행은 담당자와 심의회가 합니다.');
  notes.push('점검 기준일 이후 법령·시행령이 바뀌면 조문과 기한을 다시 확인하세요(법 제19조③ 개정 2027. 4. 14. 시행 등).');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ko">
<head>
<meta charset="utf-8">
<title>감사 대비 기록물 관리 실태 점검표 및 증빙 요약서 ${svEsc(r.no)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page{size:A4;margin:18mm 18mm 16mm 18mm}
body{font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:10pt;line-height:1.5;color:#111}
h1{font-size:16pt;text-align:center;letter-spacing:.05em;margin:0 0 2pt}
.sub2{text-align:center;font-size:9pt;color:#333;margin:0 0 10pt}
.org{font-size:10pt;font-weight:700;text-align:right;margin:0 0 5pt}
h2{font-size:11pt;margin:13pt 0 5pt;padding-bottom:2pt;border-bottom:1pt solid #333}
p{margin:0 0 3pt}
table{border-collapse:collapse;width:100%;margin:3pt 0 7pt}
th,td{border:.5pt solid #666;padding:3.5pt 4.5pt;font-size:9pt;vertical-align:top}
th{background:#eee;font-weight:700;text-align:center;white-space:nowrap}
td.c{text-align:center;white-space:nowrap}
td.st{text-align:center}
td.st .small{display:block}
td.ok{color:#1c6b2f;font-weight:700}
td.need{color:#b8321c;font-weight:700}
table.info th{width:26mm}
table.info td{font-weight:600}
tr.grp td{background:#f6f6f6;font-weight:700;font-size:9pt}
tr.pick th,tr.pick td{background:#fdf3f0}
table.cmp th{width:24mm;text-align:left;white-space:normal;background:#eee}
table.cmp td:first-of-type{font-weight:700}
p.law{font-size:8.5pt;color:#222;margin:0 0 2pt;text-indent:-9pt;padding-left:9pt;line-height:1.45}
.small{font-size:8pt;color:#555;line-height:1.45}
.tot{background:#f2f2f2;font-weight:700}
table.sign th,table.sign td{height:12mm}
table.sign td{text-align:center}
.foot{margin-top:8pt;border-top:.5pt solid #999;padding-top:4pt}
</style>
</head>
<body>
<p class="org">${svEsc(r.orgName)}</p>
<h1>감사 대비 기록물 관리 실태 점검표 및 증빙 요약서</h1>
<p class="sub2">${svEsc(r.no)} · ${svEsc(r.dept)} · ${svEsc(o.label)}</p>

<table class="info"><tbody>${info}</tbody></table>

<h2>1. 기관 유형과 적용 기준</h2>
<table class="info"><tbody>${orgRows}</tbody></table>
<p class="small">기관 유형에 따라 관할 영구기록물관리기관과 이관·자체 보존, 통보 기한이 달라집니다. 이 점검표는 ${svEsc(o.label)} 기준으로 항목을 골랐습니다.</p>

<h2>2. 판정 요약</h2>
<table>
<thead><tr><th>구분</th><th>영역</th><th>적합</th><th>보완 필요</th><th>확인 필요</th><th>해당 없음</th><th>계</th></tr></thead>
<tbody>${summary}
<tr class="tot"><td class="c">계</td><td>전체</td><td class="c">${c.적합}</td><td class="c">${c['보완 필요']}</td><td class="c">${c['확인 필요']}</td><td class="c">${c['해당 없음']}</td><td class="c">${c.계}</td></tr>
</tbody></table>
<p class="small">종합 판정 — <b>${svEsc(c.판정)}</b> · 대상 ${c.대상}항목 중 적합 ${c.적합}항목(${c.충족률}%). ‘보완 필요’가 하나라도 있으면 감사 전에 먼저 고칩니다.</p>

<h2>3. 실태 점검표 (${c.계}항목)</h2>
<table style="table-layout:fixed">
<colgroup><col style="width:9mm"><col style="width:84mm"><col style="width:33mm"><col style="width:40mm"></colgroup>
<thead><tr><th>연번</th><th>점검 항목 · 근거 조문</th><th>증빙 자료</th><th>판정</th></tr></thead>
<tbody>${rows || '<tr><td colspan="4" class="c">항목 없음</td></tr>'}</tbody>
</table>

<h2>4. 증빙 연계 요약</h2>
<table style="table-layout:fixed">
<colgroup><col style="width:38mm"><col style="width:24mm"><col style="width:22mm"><col style="width:86mm"></colgroup>
<thead><tr><th>증빙</th><th>건수</th><th>상태</th><th>내용 · 파일</th></tr></thead>
<tbody>${evRows}</tbody>
</table>
<p class="small">건수는 이 페이지에서 방금 계산한 값입니다(기준일 ${svEsc(r.now)} KST). 산출물 파일 이름은 안내이며, 내려받은 파일 이름을 그대로 적어 붙이면 됩니다.</p>

<h2>5. 기관 유형별 요건 비교</h2>
<table class="cmp" style="table-layout:fixed">
<thead><tr><th>기관 유형</th><th>관할 영구기록물관리기관</th><th>평가·감사</th><th>점검 항목</th></tr></thead>
<tbody>${cmp}</tbody>
</table>

<h2>6. 법령 근거</h2>
${laws}

<h2>7. 결재란</h2>
<table class="sign">
<thead><tr><th style="width:22mm">구분</th><th style="width:40mm">직위</th><th style="width:42mm">성명</th><th>서명</th><th style="width:30mm">일자</th></tr></thead>
<tbody>
<tr><td>작성</td><td>${svEsc(r.dept)} 담당</td><td>${svEsc(r.writer)}</td><td></td><td></td></tr>
<tr><td>검토</td><td>기록관장</td><td></td><td></td><td></td></tr>
<tr><td>결재</td><td>기관장</td><td></td><td></td><td></td></tr>
</tbody>
</table>

<h2>8. 확인할 사항</h2>
${notes.map((n) => `<p>○ ${svEsc(n)}</p>`).join('\n')}

<div class="foot">
<p class="small">붙임: 1. 기록관리표(기준표) 사본 1부 2. 이 페이지 산출물(일괄 판정 CSV·의결서·재책정 검토서) 1부 3. 정수점검·상태검사 결과 1부 4. 비밀·비공개 관리 대장 사본 1부(해당 시)</p>
<p class="small">산출 도구: archive-bm-tools records-skills · 체험 페이지 #demo · 판정 엔진 mcp/lib/batch.js·schedule.js · 실태 점검 mcp/lib/survey.js · 법령 기준일 2026-12-06</p>
</div>
</body>
</html>`;
}

// 문서 6장에 그대로 쓰는 조문 — 화면·문서가 같은 문장을 쓴다.
export const SURVEY_LAWS = [
  { law: '「공공기록물 관리에 관한 법률」', art: '제11조①③', text: '시·도는 조례로 지방기록물관리기관을 설치·운영하고, 시·군·구가 자체 기관을 두지 않으면 소관 기록물을 시·도기록물관리기관으로 이관한다.' },
  { law: '같은 법', art: '제13조①', text: '대통령령으로 정하는 공공기관은 기록관을 설치·운영하여야 한다.' },
  { law: '같은 법', art: '제19조②③', text: '공공기관은 기록물을 관할 기록관으로 이관하고, 기록관은 보존기간 30년 이상 기록물을 영구기록물관리기관으로 이관한다.' },
  { law: '같은 법', art: '제27조①', text: '보존기간이 경과한 기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거쳐야 한다.' },
  { law: '같은 법', art: '제27조의2①', text: '공공기관의 장은 보존 중인 기록물의 평가·폐기를 위하여 민간 전문가를 포함한 기록물평가심의회를 구성·운영한다.' },
  { law: '같은 법', art: '제34조', text: '비밀기록물은 보호기간·예고문·재분류 절차에 따라 관리한다(비밀 전용 장비에서 다룬다).' },
  { law: '같은 법', art: '제35조①·②·④', text: '기록물의 공개 여부를 분류하고, 비공개 기록물은 5년 주기로 공개 재분류하며, 비공개로 재분류한 기록물의 유형별 현황을 공고한다.' },
  { law: '같은 법', art: '제39조', text: '비밀기록물의 생산·해제·재분류 현황을 매년 5월 31일까지 통보한다(시행규칙 별지 제12호).' },
  { law: '같은 법 시행령', art: '제24조①', text: '정리 기간에 공개 여부·접근권한을 재분류해 다음 해 2월 말일까지 확정한다.' },
  { law: '같은 법 시행령', art: '제25조', text: '기록관리표(기록관리기준표)를 작성·관리하고, 신설·변경한 단위과제는 고시한다(⑤).' },
  { law: '같은 법 시행령', art: '제26조①②③⑤', text: '보존기간을 일곱 구분으로 책정하고 법정 최소와 대조하며, 관할 영구기록물관리기관과 협의하고, 기산일은 처리가 완결된 날이 속하는 다음 연도 1월 1일로 한다.' },
  { law: '같은 법 시행령', art: '제31조·제32조', text: '처리과 기록물을 기록관으로 이관하는 시기·절차를 정하고, 기한을 지키기 어려우면 연장·연기 협의(시행규칙 별지 제1호의2)를 거친다.' },
  { law: '같은 법 시행령', art: '제31조의2', text: '암호화된 기록물은 그 목록을 작성해 이관한다.' },
  { law: '같은 법 시행령', art: '제40조①④', text: '기록관은 30년 이상 기록물을 기한 안에 영구기록물관리기관으로 이관하고, 공공기관은 자체 보존할 수 있다.' },
  { law: '같은 법 시행령', art: '제42조①', text: '기록관·특수기록관은 매년 8월 31일까지 전년도 생산현황을 통보한다.' },
  { law: '같은 법 시행령', art: '제43조①·②·⑤', text: '보존기간 경과 기록물은 생산부서 의견조회·전문요원 심사·평가심의회 심의를 거쳐 재책정·폐기·보류로 처리하고, 준영구는 기산일부터 70년(50년) 뒤 평가하며, 심의회는 5명 이내로 민간 전문가 2명 이상을 포함한다.' },
  { law: '같은 법 시행령', art: '제60조·별표 6', text: '기록물관리기관의 시설·장비와 보존환경(온습도) 기준을 정한다.' },
  { law: '같은 법 시행령', art: '제68조·제71조', text: '비밀기록물의 이관 시기와 생산·해제·재분류 현황 통보 절차를 정한다.' },
  { law: '같은 법 시행령', art: '제78조②·제79조⑤', text: '기록물관리 전문요원을 정원의 1/4 이상 두고, 비전문요원도 보직 후 6개월 안에 전문교육을 받게 한다.' },
  { law: '같은 법 시행규칙', art: '제31조·별표 14', text: '정수점검은 2년마다 하고 상태검사는 유형·등급별 주기에 따라 한다.' },
  { law: '같은 법 시행규칙', art: '제40조의2', text: '비공개로 재분류한 기록물의 유형별 현황을 별지 제13호의2로 공고한다.' },
];
