// 기록물 인계인수·처분 사전점검 체크리스트(.doc) — 다섯 문항(유형·생산연도·보존기간·열람 빈도·분쟁·감사)을
//   받아 적용 조문과 권고 처분(이관·폐기·보류·재책정)을 내고, A4 점검표 12항목 + 법령 근거 + 결재란을 만든다.
//   판정은 batch.js expiryOf·rules.js compareMinimum이 낸 것을 그대로 쓴다(여기서 다시 계산하지 않는다).
//   import 문은 빌드 때 걷어 내고 페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   지키는 선
//     · 도구는 '권고'까지만 낸다. 처분을 확정하지 않는다 — 폐기·이관 집행과 심의회 의결은 담당자가 한다.
//     · 다섯 문항이 다 고르기 전에는 내려받기를 잠근다(점검 없이 만든 체크리스트는 결재할 수 없다).
//     · 분쟁·감사·정보공개 청구가 걸려 있거나 확인되지 않으면 권고를 '보류'로 둔다.
//     · 법정 최소보다 짧게 책정된 철은 처분이 아니라 '재책정'이 먼저다(법정 최소는 하한).
//     · 브라우저 안에서만 만든다(서버 전송 0바이트).
//
//   근거(2026-12-05 확인, 국가법령정보센터 — 다른 문서 생성기와 같은 조문 표기)
//     법 제19조         기록물의 이관 — 처리과 → 기록관, 기록관 → 영구기록물관리기관
//     법 제27조①        보존기간이 경과한 기록물의 폐기는 전문요원 심사와 기록물평가심의회 심의를 거친다
//     법 제27조의2①     공공기관의 장은 보존 중인 기록물의 평가·폐기를 위하여 민간 전문가를 포함한 평가심의회를 구성·운영한다
//     시행령 제26조②    보존기간 책정표준에 따라 보존기간을 책정한다
//     시행령 제26조⑤    기산일 = 단위과제별로 처리가 완결된 날이 속하는 다음 연도의 1월 1일
//     시행령 제31조      처리과의 기록물을 기록관으로 이관하는 시기·절차(비치기록물은 ⑥)
//     시행령 제43조①    보존기간이 경과한 기록물은 의견조회·전문요원 심사·평가심의회 심의를 거쳐 보존기간 재책정·폐기·보류로 구분한다
//     시행령 제43조②    준영구는 기산일부터 70년(동종·대량·보존가치가 낮은 기록물 50년)이 지난 후에 평가한다
//     시행규칙 제31조·별표 14  정수점검 2년·상태검사 주기(붙임·참고)
import { parsePeriod, expiryOf } from './batch.js';
import { compareMinimum } from './rules.js';
import { todayKST, transferSchedule } from './transfer.js';

// ── 다섯 문항 ─────────────────────────────────────────────────────────────
export const PRECHECK_STEPS = [
  {
    key: 'form', no: 1, title: '기록물 유형', ask: '이 철은 어떤 형태의 기록물인가요?',
    help: '유형에 따라 보존 조건과 이관·검사 주기가 달라집니다. 비전자기록물은 2027년 개정 시행령 부칙(제16조①)이 따로 적용됩니다.',
    choices: [
      { v: '전자', label: '전자기록물', hint: '행정정보시스템·전자문서·DB' },
      { v: '비전자', label: '비전자기록물', hint: '종이 문서·서면·도면' },
      { v: '행정박물', label: '행정박물', hint: '현판·인장·기념품 등' },
      { v: '시청각', label: '시청각기록물', hint: '사진·영상·음성' },
    ],
  },
  {
    key: 'year', no: 2, title: '생산연도', ask: '처리가 완결된 해는 언제인가요?',
    help: '기산일은 처리가 완결된 날이 속하는 다음 연도의 1월 1일입니다(시행령 제26조⑤). 만료·이관 기한은 이 해에서 계산합니다.',
    choices: [],
  },
  {
    key: 'retention', no: 3, title: '보존기간', ask: '기준표에 책정된 보존기간은 몇 년인가요?',
    help: '시행령 제26조①의 구분(영구·준영구·30년·10년·5년·3년·1년)으로 고릅니다. 30년 이상과 영구·준영구는 영구 이관 검토 대상입니다.',
    choices: [
      { v: '영구', label: '영구', hint: '영구 보존' },
      { v: '준영구', label: '준영구', hint: '기산일부터 70년 뒤 평가(43조②)' },
      { v: '30년', label: '30년', hint: '영구 이관 검토 대상' },
      { v: '10년', label: '10년', hint: '' },
      { v: '5년', label: '5년', hint: '' },
      { v: '3년', label: '3년', hint: '' },
      { v: '1년', label: '1년', hint: '' },
    ],
  },
  {
    key: 'use', no: 4, title: '열람 빈도', ask: '이 철을 얼마나 자주 찾나요?',
    help: '이용 수요가 높으면 보존기간이 끝난 뒤에도 재책정(연장)을 검토합니다. 열람·증명·민원 이력으로 판단합니다.',
    choices: [
      { v: 'rare', label: '거의 없음', hint: '1년에 몇 건 이하' },
      { v: 'some', label: '가끔', hint: '분기·반기 단위' },
      { v: 'often', label: '자주', hint: '월 단위' },
      { v: 'always', label: '매우 잦음', hint: '주 단위·상시' },
    ],
  },
  {
    key: 'dispute', no: 5, title: '분쟁·감사 여부', ask: '소송·감사·정보공개 청구가 걸려 있나요?',
    help: '진행 중이거나 아직 확인되지 않았으면 처분을 미룹니다(보류). 확인 전 폐기는 나중에 되돌릴 수 없습니다.',
    choices: [
      { v: 'no', label: '없음', hint: '분쟁·감사·청구 없음' },
      { v: 'yes', label: '있음 — 진행 중', hint: '소송·감사·정보공개 청구' },
      { v: 'unknown', label: '확인 필요', hint: '아직 확인하지 못함' },
    ],
  },
];

// 연도 문항의 선택지 — 올해부터 30년 전까지(기준표를 펴지 않고도 고를 수 있게).
export function precheckYearChoices(baseYear) {
  const b = Number(baseYear) || Number(String(todayKST()).slice(0, 4));
  const out = [];
  for (let y = b; y >= b - 30; y -= 1) out.push({ v: String(y), label: `${y}년`, hint: y === b ? '올해 — 아직 처리가 끝나지 않았을 수 있음' : '' });
  return out;
}

export function precheckStepChoices(step, baseYear) {
  if (!step) return [];
  if (step.key === 'year') return precheckYearChoices(baseYear);
  return Array.isArray(step.choices) ? step.choices : [];
}

export function precheckChoice(step, value) {
  if (!step) return null;
  const list = step.key === 'year' ? precheckYearChoices(String(value || '').slice(0, 4)) : precheckStepChoices(step);
  return list.find((c) => c.v === String(value == null ? '' : value)) || null;
}

export function precheckChoiceLabel(step, value) {
  const c = precheckChoice(step, value);
  if (c) return c.label;
  return value ? String(value) : '';
}

// ── 점검표 12항목 ─────────────────────────────────────────────────────────
export const PRECHECK_ITEMS = [
  { no: 1, item: '보존기간이 시행령 제26조①의 구분(영구·준영구·30년·10년·5년·3년·1년)으로 책정되어 있는가', basis: '시행령 제26조②' },
  { no: 2, item: '기산일(처리가 완결된 날이 속하는 다음 연도 1월 1일)을 확인했는가', basis: '시행령 제26조⑤' },
  { no: 3, item: '법정 최소 보존기간과 대조해 짧게 잡힌 곳이 없는가', basis: '해당 법령 조문(법정 최소)' },
  { no: 4, item: '보존기간이 이미 경과했는가', basis: '시행령 제26조⑤·제43조①' },
  { no: 5, item: '영구기록물관리기관 이관 대상(영구·준영구·30년 이상)인가', basis: '법 제19조·시행령 제31조' },
  { no: 6, item: '이관 기한을 지켰는가 — 지났으면 연장·연기 협의를 했는가', basis: '시행령 제31조·시행규칙 별지 제1호의2' },
  { no: 7, item: '기록물평가심의회 상정 대상인가(보존기간 경과·재책정·폐기·보류)', basis: '법 제27조①·시행령 제43조①' },
  { no: 8, item: '준영구 기록물의 70년(동종·대량·저가치 50년) 경과 여부를 확인했는가', basis: '시행령 제43조②' },
  { no: 9, item: '소송·감사·정보공개 청구 등 처분을 미룰 사유가 있는가', basis: '법 제27조①(처분 유보 사유 확인)' },
  { no: 10, item: '열람·증명·민원 수요를 반영해 보존기간을 다시 볼 필요가 있는가', basis: '시행령 제26조②·별표 1(보존가치)' },
  { no: 11, item: '기록물 유형별 보존·이관 조건을 확인했는가(전자·비전자·행정박물·시청각)', basis: '시행령 제31조·시행규칙 별표 14' },
  { no: 12, item: '정수점검(2년)·상태검사 이력을 확인했는가 — 훼손 철은 보존처리 우선', basis: '시행규칙 제31조·별표 14' },
];

// 적용 조문 — 화면과 문서에 같은 문장을 쓴다.
export const PRECHECK_LAWS = {
  art19: { key: 'art19', law: '「공공기록물 관리에 관한 법률」', art: '제19조', text: '기록물을 기록관과 영구기록물관리기관으로 이관하는 대상·시기·절차를 정한다. 2026. 10. 13. 공포·2027. 4. 14. 시행 개정으로 이관 대상이 ‘보존기간 30년 이상’에서 ‘영구 분류 기록물 + 대통령령으로 정하는 기록물’로 바뀐다.' },
  art27: { key: 'art27', law: '같은 법', art: '제27조①', text: '보존기간이 경과한 기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거쳐야 한다.' },
  art272: { key: 'art272', law: '같은 법', art: '제27조의2①', text: '공공기관의 장은 보존 중인 기록물의 평가 및 폐기를 위하여 민간 전문가를 포함한 기록물평가심의회를 구성·운영한다.' },
  ord26_2: { key: 'ord26_2', law: '같은 법 시행령', art: '제26조②', text: '공공기관의 장은 업무 유형에 맞는 보존기간 책정표준에 따라 보존기간을 책정한다.' },
  ord26_5: { key: 'ord26_5', law: '같은 법 시행령', art: '제26조⑤', text: '보존기간의 기산일은 단위과제별로 기록물의 처리가 완결된 날이 속하는 다음 연도의 1월 1일로 한다.' },
  ord31: { key: 'ord31', law: '같은 법 시행령', art: '제31조', text: '처리과의 기록물을 기록관으로 이관하는 시기·절차를 정한다. 이관 기한을 지키기 어려우면 연장·연기 협의(별지 제1호의2)를 거치고, 비치기록물은 비치 종료일 다음 연도에 이관한다(⑥).' },
  ord43_1: { key: 'ord43_1', law: '같은 법 시행령', art: '제43조①', text: '보존기간이 경과한 기록물은 생산부서 의견조회, 기록물관리 전문요원 심사, 기록물평가심의회 심의를 거쳐 보존기간 재책정·폐기·보류로 구분하여 처리한다.' },
  ord43_2: { key: 'ord43_2', law: '같은 법 시행령', art: '제43조②', text: '준영구 기록물은 보존기간 기산일부터 70년(동종·대량 기록물로서 보존가치가 낮은 기록물은 50년)이 경과한 후에 평가한다.' },
  rule31: { key: 'rule31', law: '같은 법 시행규칙', art: '제31조·별표 14', text: '보존 중인 기록물의 정수점검은 2년마다 하고, 상태검사는 유형·등급별 주기에 따라 한다.' },
};

// ── 권고 처분 ─────────────────────────────────────────────────────────────
export const PRECHECK_RECS = {
  이관: { key: '이관', label: '이관 — 영구기록물관리기관 이관 검토', tone: 'ok' },
  폐기: { key: '폐기', label: '폐기 후보 — 전문요원 심사·평가심의회 심의 후', tone: 'bad' },
  보류: { key: '보류', label: '보류 — 처분 유보(확인·보존 계속)', tone: '' },
  재책정: { key: '재책정', label: '재책정 — 보존기간 재산정', tone: 'bad' },
};

const preEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const preNow = () => {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
};

const FORM_NOTE = {
  전자: '전자기록물 — 이관·인계 때 전자적 상태(무결성·포맷·체크섬)를 확인하고 인계 목록과 대조합니다.',
  비전자: '비전자기록물 — 2027. 1. 1. 당시 기산일부터 2년 범위로 보관 중인 철은 종전 규정을 쓸 수 있습니다(개정 시행령 부칙 제16조①).',
  행정박물: '행정박물 — 형태·매체별 보존 조건과 전시·대여 이력, 보존상자·항온항습 상태를 함께 확인합니다.',
  시청각: '시청각기록물 — 매체 상태검사 주기(시행규칙 별표 14)와 재생 가능성을 확인하고, 필요하면 디지털 변환을 검토합니다.',
};

const USE_LABEL = { rare: '거의 없음', some: '가끔', often: '자주', always: '매우 잦음' };
const DISPUTE_LABEL = { no: '없음', yes: '있음 — 진행 중', unknown: '확인 필요' };

function preNorm(input) {
  const a = input || {};
  const year = Number(String(a.year || '').slice(0, 4));
  return {
    name: String(a.name || '').trim(),
    form: FORM_NOTE[a.form] ? a.form : '',
    year: Number.isFinite(year) && year >= 1900 && year <= 2100 ? year : 0,
    retention: ['영구', '준영구', '30년', '10년', '5년', '3년', '1년'].includes(String(a.retention || '')) ? String(a.retention) : '',
    use: USE_LABEL[a.use] ? a.use : '',
    dispute: DISPUTE_LABEL[a.dispute] ? a.dispute : '',
  };
}

export function precheckAnswered(input) {
  const a = preNorm(input);
  return !!(a.form && a.year && a.retention && a.use && a.dispute);
}

// 후보 판정 — 다섯 문항에서 권고 처분과 그 이유·조문을 낸다.
export function precheckAdvise(input, opts = {}) {
  const a = preNorm(input);
  const today = String(opts.today || todayKST()).slice(0, 10);
  const baseYear = Number(today.slice(0, 4));
  const start = a.year ? `${a.year + 1}-01-01` : '';
  const p = a.retention ? parsePeriod(a.retention) : null;
  const exp = a.year && a.retention ? expiryOf(a.year, a.retention) : null;
  const passed = !!exp && String(exp.date) < today;
  const remain = !!exp && !passed;
  const long = !!p && (p.kind === '영구' || p.kind === '준영구' || (p.kind === '년' && p.n >= 30));
  const semi = !!p && p.kind === '준영구';
  const semi70 = semi && !!start && baseYear - a.year - 1 >= 70;
  const highUse = a.use === 'often' || a.use === 'always';
  const dispute = a.dispute;

  // 법정 최소 대조 — 철 이름을 적었으면 51종 기준(28개 법령)과 맞춰 본다.
  let legal = null;
  if (a.name && a.retention && Array.isArray(opts.minima) && opts.minima.length) {
    const c = compareMinimum([{ name: a.name, period: a.retention }], opts.minima)[0];
    if (c) legal = { name: c.name, period: c.period, judge: c.judge, best: c.best || null, via: c.via, matches: c.matches };
  }
  const legalMiss = !!legal && !!legal.best && /미달/.test(legal.judge);

  // 이관 기한 — 30년 이상만 이관 일정을 계산한다(transferSchedule 그대로).
  let transfer = null;
  if (a.year && long) {
    const t = transferSchedule({ end_year: a.year, form: a.form, retention: a.retention, org: '기록관', basis_date: today });
    if (t && !t.error) transfer = { base: t.base, office: { ...t.office }, permanent: { ...t.permanent }, notes: t.notes || [] };
  }
  const overdue = !!transfer && /지남/.test(String(transfer.office.state || ''));

  const reasons = [];
  let rec = '';
  if (precheckAnswered(a)) {
    if (legalMiss) {
      const legalPer = legal.best.per || '';
      rec = '재책정';
      reasons.push({ t: `법정 최소 ${legalPer}${[legal.best.law, legal.best.art].filter(Boolean).length ? `(${[legal.best.law, legal.best.art].filter(Boolean).join(' ')})` : ''}보다 짧게 책정 — 처분 전에 법정 기간 이상으로 재책정해야 합니다.`, cite: '해당 법령 조문(법정 최소)' });
    } else if (dispute === 'yes') {
      rec = '보류';
      reasons.push({ t: '소송·감사·정보공개 청구가 진행 중 — 처분을 확정하지 말고 결론이 날 때까지 보존합니다.', cite: '법 제27조①(처분 유보 사유)' });
    } else if (dispute === 'unknown') {
      rec = '보류';
      reasons.push({ t: '분쟁·감사·정보공개 청구 유무를 아직 확인하지 못함 — 확인 전에는 폐기·이관을 확정하지 않습니다.', cite: '법 제27조①(처분 유보 사유)' });
    } else if (semi70) {
      rec = '보류';
      reasons.push({ t: `준영구 — 기산일 ${start}부터 70년(동종·대량·저가치 50년)이 지나 평가 대상입니다. 평가 결과로 재책정·폐기·보류가 갈립니다.`, cite: '시행령 제43조②' });
    } else if (long) {
      rec = '이관';
      reasons.push({ t: `${a.retention} — 영구·준영구·30년 이상은 영구 이관 검토 대상입니다.`, cite: '법 제19조·시행령 제31조' });
      if (!String(a.retention).startsWith('영구')) {
        reasons.push({ t: '법 제19조③ 개정(2027. 4. 14. 시행)으로 이관 대상이 ‘영구 분류 기록물 + 대통령령으로 정하는 기록물’로 바뀝니다 — 시행령을 확인하세요.', cite: '법 제19조③(개정)' });
      }
    } else if (passed) {
      if (highUse) {
        rec = '재책정';
        reasons.push({ t: `${a.retention} — ${exp.date} 보존기간 만료. 다만 열람 빈도가 ‘${USE_LABEL[a.use]}’라 이용 수요를 반영한 재책정(연장)을 먼저 검토합니다.`, cite: '시행령 제26조②·제43조①' });
      } else {
        rec = '폐기';
        reasons.push({ t: `${a.retention} — ${exp.date} 보존기간 만료, 열람 빈도 ‘${USE_LABEL[a.use]}’. 생산부서 의견조회·전문요원 심사·평가심의회 심의를 거쳐 폐기 후보가 됩니다.`, cite: '법 제27조①·시행령 제43조①' });
      }
    } else if (remain) {
      rec = '보류';
      reasons.push({ t: `${a.retention} — ${exp.date}까지 보존기간이 남아 있습니다. 지금은 처분하지 않고 보존을 계속합니다.`, cite: '시행령 제26조⑤' });
    } else {
      rec = '보류';
      reasons.push({ t: '만료일을 계산하지 못했습니다 — 보존기간과 생산연도를 다시 확인하세요.', cite: '시행령 제26조⑤' });
    }
    if (highUse && rec !== '재책정') reasons.push({ t: `열람 빈도 ‘${USE_LABEL[a.use]}’ — 처분 뒤에도 이용 제공 조건(이관 후 열람·증명)을 함께 정하세요.`, cite: '시행령 제26조②' });
    if (overdue) reasons.push({ t: `이관 기한(${transfer.office.applied})이 지났습니다 — 이관하거나 연장·연기 협의(별지 제1호의2)를 먼저 하세요.`, cite: '시행령 제31조' });
    if (a.form === '비전자') reasons.push({ t: FORM_NOTE['비전자'], cite: '개정 시행령 부칙 제16조①' });
    if (a.form === '시청각' || a.form === '행정박물') reasons.push({ t: FORM_NOTE[a.form], cite: '시행규칙 별표 14' });
    if (!legal) reasons.push({ t: '철 이름을 적으면 51종 법정 최소와 대조해 드립니다 — 지금은 대조하지 않았습니다.', cite: '법정 최소 대조' });
  }

  const cites = [];
  const add = (k) => { if (PRECHECK_LAWS[k] && !cites.some((c) => c.key === k)) cites.push(PRECHECK_LAWS[k]); };
  add('art27');
  add('ord26_2');
  add('ord26_5');
  add('ord43_1');
  if (long || rec === '이관' || overdue) add('art19');
  if (long || rec === '이관' || overdue) add('ord31');
  if (semi) add('ord43_2');
  if (rec === '폐기' || rec === '재책정') add('art272');
  add('rule31');
  if (legalMiss && legal.best) {
    cites.unshift({
      key: 'legal', law: legal.best.law || '법정 최소 기준', art: legal.best.art || '',
      text: `${legal.best.per || ''} 이상 보존해야 합니다${legal.best.what ? ` — ${legal.best.what}` : ''}${legal.best.bas ? ` (기산: ${legal.best.bas})` : ''}.`,
    });
  }

  const next = [];
  if (rec === '재책정') {
    next.push('보존기간 재책정 검토서를 만들어 결재에 올립니다(10번 탭 — 원안 → 권고·사유).');
    next.push('재책정이 확정되면 기록관리기준표에 반영하고, 관할 영구기록물관리기관과 협의합니다(시행령 제26조③).');
    next.push('법정 최소 미달이면 처분 계획에서 빼고, 법정 기간 이상으로 고친 뒤 다시 점검합니다.');
  } else if (rec === '이관') {
    next.push('인계 목록(철·건 단위)과 이관 기한을 확인하고, 기한이 지났으면 연장·연기 협의(별지 제1호의2)를 먼저 합니다.');
    next.push('전자기록물은 무결성·체크섬, 비전자·행정박물·시청각은 상태검사 결과를 붙여 인계합니다.');
    next.push('처리과 → 기록관 → 영구기록물관리기관 인계인수 확인서에 인계자·인수자 서명을 받습니다.');
  } else if (rec === '폐기') {
    next.push('생산부서 의견조회 → 기록물관리 전문요원 심사 → 기록물평가심의회 심의 순서를 지킵니다(시행령 제43조①).');
    next.push('심의안건서·의결서·결과 통보서를 차례로 만들어 결재·통보합니다(7~9번 탭).');
    next.push('폐기 집행과 목록 말소는 기록관리시스템에서 담당자가 합니다.');
  } else if (rec === '보류') {
    next.push('유보 사유(분쟁·감사·정보공개·평가 대상)를 해소하거나 확인한 뒤 다시 점검합니다.');
    next.push('확인 결과에 따라 재책정·폐기·이관 중 하나로 넘깁니다.');
  }
  if (rec) next.push('점검 결과와 무관하게 정수점검(2년)·상태검사 이력을 확인하고, 훼손 철은 보존처리·복원을 먼저 검토합니다.');

  return {
    answered: precheckAnswered(a),
    input: a,
    today,
    baseYear,
    start,
    expiry: exp,
    passed,
    remain,
    long,
    semi70,
    transfer,
    legal,
    recommend: rec,
    recommendLabel: rec ? PRECHECK_RECS[rec].label : '',
    tone: rec ? PRECHECK_RECS[rec].tone : '',
    reasons,
    cites,
    next,
    flags: { legalMiss, dispute: dispute === 'yes', unknown: dispute === 'unknown', highUse, semi70, passed, remain, long, overdue },
  };
}

// 점검표 12항목 — 문항 답과 판정에서 상태를 채운다(모르는 것은 '확인 필요'로 남긴다).
export function precheckItems(input, advIn) {
  const adv = advIn || precheckAdvise(input);
  const a = adv.input;
  const f = adv.flags || {};
  const exp = adv.expiry;
  const tr = adv.transfer;
  const rows = [
    { state: a.retention ? '해당' : '확인 필요', note: a.retention ? `${a.retention} — 7종 표준 구분으로 책정됨` : '보존기간을 고르지 않았습니다.' },
    { state: adv.start ? '해당' : '확인 필요', note: adv.start ? `기산일 ${adv.start}` : '생산연도를 고르지 않았습니다.' },
    {
      state: !adv.legal ? '확인 필요' : f.legalMiss || /기준 없음|읽지 못함/.test(String(adv.legal.judge)) ? '확인 필요' : '해당',
      note: !adv.legal ? '철 이름을 적으면 법정 최소 51종과 대조합니다.' : /기준 없음|읽지 못함/.test(String(adv.legal.judge)) ? `${adv.legal.judge} — 해당 법령 조문을 직접 확인` : f.legalMiss ? `법정 최소 미달 — ${adv.legal.best ? adv.legal.best.per : ''} 이상으로 재책정` : adv.legal.judge,
    },
    { state: f.passed ? '해당' : a.retention ? '해당 없음' : '확인 필요', note: exp ? `${exp.date} 만료${f.passed ? ' — 경과' : ' — 남음'}` : '만료일 없음(영구·준영구)' },
    { state: f.long ? '해당' : a.retention ? '해당 없음' : '확인 필요', note: f.long ? '영구·준영구·30년 이상 — 영구 이관 검토 대상' : '30년 미만 — 기록관 보존 뒤 평가심의' },
    {
      state: !tr ? (f.long ? '확인 필요' : '해당 없음') : f.overdue ? '확인 필요' : '해당',
      note: !tr ? (f.long ? '이관 일정을 계산하지 못했습니다.' : '이관 대상 아님') : `${tr.office.applied}까지${f.overdue ? ' — 기한 지남(별지 제1호의2)' : ` (${tr.office.state})`}`,
    },
    { state: f.passed || f.semi70 ? '해당' : a.retention ? '해당 없음' : '확인 필요', note: f.passed || f.semi70 ? '심의회 상정 + 전문요원 심사' : '지금은 상정 대상 아님' },
    { state: adv.semi70 ? '해당' : a.retention === '준영구' ? '확인 필요' : a.retention ? '해당 없음' : '확인 필요', note: adv.semi70 ? '70년 경과 — 평가 대상' : a.retention === '준영구' ? `${adv.start}부터 70년 되는 해 확인` : '' },
    { state: f.dispute ? '해당' : f.unknown ? '확인 필요' : a.dispute ? '해당 없음' : '확인 필요', note: f.dispute ? '진행 중 — 처분 유보' : f.unknown ? '확인 전 — 처분 유보' : '분쟁·감사·청구 없음' },
    { state: f.highUse ? '해당' : a.use && !f.highUse ? '해당 없음' : '확인 필요', note: a.use ? `열람 빈도 ‘${USE_LABEL[a.use]}’${f.highUse ? ' — 재책정 검토' : ''}` : '열람 빈도를 고르지 않았습니다.' },
    { state: a.form ? '해당' : '확인 필요', note: a.form ? FORM_NOTE[a.form] : '유형을 고르지 않았습니다.' },
    { state: '확인 필요', note: '정수점검 2년·상태검사 주기 — 이력은 담당자가 확인합니다.' },
  ];
  return PRECHECK_ITEMS.map((it, i) => ({ ...it, ...rows[i] }));
}

export function precheckCounts(itemsIn) {
  const items = Array.isArray(itemsIn) ? itemsIn : [];
  const c = { 계: items.length, 해당: 0, '확인 필요': 0, '해당 없음': 0 };
  for (const it of items) {
    if (c[it.state] == null) c['확인 필요'] += 1;
    else c[it.state] += 1;
  }
  return c;
}

// ── 체크리스트 한 부 ─────────────────────────────────────────────────────
export function buildPrecheck(input, opts = {}) {
  const adv = precheckAdvise(input, opts);
  const items = precheckItems(input, adv);
  const counts = precheckCounts(items);
  const now = String(opts.now || preNow());
  const date = String(opts.date || now.slice(0, 10)).slice(0, 10);
  return {
    no: String(opts.no || '').trim() || `기록관-${date.slice(0, 4)}-1`,
    org: String(opts.org || '').trim() || '○○기관',
    dept: String(opts.dept || '').trim() || '기록관',
    writer: String(opts.writer || '').trim() || '기록관리 담당자',
    date,
    now,
    subject: String(opts.subject || adv.input.name || '').trim() || '(철 이름 미기재)',
    adv,
    items,
    counts,
    complete: adv.answered,
  };
}

export function precheckFileName(res) {
  const r = res || {};
  const d = String(r.date || preNow()).slice(0, 10);
  return `기록물_인계인수_처분_사전점검_체크리스트_${d}.doc`;
}

const mark = (state, want) => (state === want ? '☑' : '☐');

// A4 공문서 — Word·한글이 여는 HTML(.doc). 다른 생성기와 같은 판형을 쓴다.
export function precheckDocHTML(res, opts = {}) {
  const r = res && res.adv ? res : buildPrecheck((res && res.input) || {}, opts);
  const a = r.adv.input;
  const adv = r.adv;
  const c = r.counts || precheckCounts(r.items);
  const items = Array.isArray(r.items) ? r.items : [];

  const info = [
    ['문서번호', preEsc(r.no)],
    ['기관명', preEsc(r.org)],
    ['작성부서', preEsc(r.dept)],
    ['작성일', preEsc(r.date)],
    ['작성자', preEsc(r.writer)],
    ['점검 대상', preEsc(r.subject)],
    ['점검 기준일', `${preEsc(r.now)} (KST)`],
  ].map(([k, v]) => `<tr><th>${k}</th><td>${v || '&nbsp;'}</td></tr>`).join('');

  const target = [
    ['기록물 유형', a.form || '—', '생산연도', a.year ? `${a.year}년` : '—'],
    ['보존기간', a.retention || '—', '기산일', adv.start || '—'],
    ['보존기간 만료', adv.expiry ? `${adv.expiry.date}${adv.passed ? ' (경과)' : ' (남음)'}` : '해당 없음(영구·준영구)', '이관 기한', adv.transfer ? adv.transfer.office.applied : (adv.long ? '계산 필요' : '이관 대상 아님')],
    ['열람 빈도', a.use ? USE_LABEL[a.use] : '—', '분쟁·감사·정보공개', a.dispute ? DISPUTE_LABEL[a.dispute] : '—'],
  ].map(([k1, v1, k2, v2]) => `<tr><th>${k1}</th><td>${preEsc(v1)}</td><th>${k2}</th><td>${preEsc(v2)}</td></tr>`).join('');

  const recText = adv.recommend || '—';
  const recLabel = adv.recommendLabel || '다섯 문항을 다 고르지 않아 권고를 내지 않았습니다.';
  const reasons = adv.reasons.length
    ? adv.reasons.map((x) => `<p class="why">○ ${preEsc(x.t)} <span class="small">[${preEsc(x.cite)}]</span></p>`).join('')
    : '<p class="why">○ 점검 결과가 비어 있습니다 — 다섯 문항(유형·생산연도·보존기간·열람 빈도·분쟁·감사)을 모두 고른 뒤 다시 만드세요.</p>';

  const laws = adv.cites.map((x, i) => `<p class="law">${i + 1}. ${preEsc(x.law)} ${preEsc(x.art)} — ${preEsc(x.text)}</p>`).join('');

  const rows = items.map((it) => `<tr><td class="c">${it.no}</td>` +
    `<td>${preEsc(it.item)}${it.note ? `<br><span class="small">${preEsc(it.note)}</span>` : ''}</td>` +
    `<td class="c small">${preEsc(it.basis)}</td>` +
    `<td class="c">${mark(it.state, '해당')}</td><td class="c">${mark(it.state, '확인 필요')}</td><td class="c">${mark(it.state, '해당 없음')}</td></tr>`).join('');

  const nextSteps = adv.next.length ? adv.next.map((t, i) => `<p>○ ${i + 1}. ${preEsc(t)}</p>`).join('') : '<p>○ 점검 결과가 나오면 후속 절차를 이곳에 적습니다.</p>';

  const notes = [];
  if (!r.complete) notes.push('다섯 문항을 모두 고르지 않아 이 문서로 결재할 수 없습니다 — 화면에서 남은 문항을 고른 뒤 다시 내려받으세요.');
  if (adv.flags.legalMiss) notes.push('법정 최소 미달 — 법정 최소는 하한입니다. 처분 계획에서 빼고 법정 기간 이상으로 재책정한 뒤 다시 점검하세요.');
  if (adv.flags.overdue) notes.push('이관 기한이 지났습니다 — 이관하거나 연장·연기 협의(별지 제1호의2)를 먼저 하고, 그 결과를 인계 목록에 적으세요.');
  if (adv.flags.dispute || adv.flags.unknown) notes.push('분쟁·감사·정보공개 청구 — 결론이 나기 전에는 폐기·이관을 확정하지 않습니다. 유보 사유와 해소 시점을 적어 두세요.');
  if (c['확인 필요']) notes.push(`‘확인 필요’ ${c['확인 필요']}항목은 담당자가 확인해야 합니다. 확인 전에는 처분을 확정하지 않습니다.`);
  notes.push('이 체크리스트는 권고입니다. 폐기·이관 집행, 기준표 반영, 평가심의회 의결은 담당자가 기록관리시스템에서 합니다.');
  notes.push('점검 기준일 이후 법령·시행령이 바뀌면 조문과 기한을 다시 확인하세요(법 제19조③ 개정 2027. 4. 14. 시행 등).');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ko">
<head>
<meta charset="utf-8">
<title>기록물 인계인수·처분 사전점검 체크리스트 ${preEsc(r.no)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page{size:A4;margin:20mm 20mm 18mm 20mm}
body{font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:10.5pt;line-height:1.55;color:#111}
h1{font-size:17pt;text-align:center;letter-spacing:.06em;margin:0 0 3pt}
.sub2{text-align:center;font-size:9.5pt;color:#333;margin:0 0 12pt}
.org{font-size:10pt;font-weight:700;text-align:right;margin:0 0 6pt}
h2{font-size:11.5pt;margin:15pt 0 6pt;padding-bottom:3pt;border-bottom:1pt solid #333}
p{margin:0 0 4pt}
table{border-collapse:collapse;width:100%;margin:4pt 0 8pt}
th,td{border:.5pt solid #666;padding:4pt 5pt;font-size:9.5pt;vertical-align:top}
th{background:#eee;font-weight:700;text-align:center;white-space:nowrap}
td.c{text-align:center;white-space:nowrap}
table.info th{width:26mm;text-align:center}
table.info td{font-weight:600}
.rec{border:1.2pt solid #b8321c;padding:6pt 8pt;margin:4pt 0 8pt}
.rec .big{font-size:14pt;font-weight:700;color:#b8321c;margin:0 0 3pt}
p.why{font-size:9pt;color:#222;margin:0 0 3pt;line-height:1.5}
p.law{font-size:9pt;color:#222;margin:0 0 2pt;text-indent:-9pt;padding-left:9pt;line-height:1.5}
.small{font-size:8.5pt;color:#555;line-height:1.5}
table.sign th,table.sign td{height:13mm}
table.sign td{text-align:center}
.foot{margin-top:10pt;border-top:.5pt solid #999;padding-top:5pt}
</style>
</head>
<body>
<p class="org">${preEsc(r.org)}</p>
<h1>기록물 인계인수·처분 사전점검 체크리스트</h1>
<p class="sub2">${preEsc(r.no)} · ${preEsc(r.dept)}</p>

<table class="info">
<tbody>${info}</tbody>
</table>

<h2>1. 점검 대상 기록물</h2>
<table>
<tbody>${target}</tbody>
</table>
<p class="small">기산일은 기록물의 처리가 완결된 날이 속하는 다음 연도 1월 1일입니다(시행령 제26조⑤). 이관 기한은 처리과 → 기록관 일정이며, 연장·연기 협의는 별지 제1호의2를 씁니다.</p>

<h2>2. 사전점검 결과 — 권고 처분</h2>
<div class="rec">
<p class="big">${preEsc(adv.recommend ? recLabel : recText)}</p>
${adv.recommend ? `<p class="small">권고는 점검 결과이며 처분 결정이 아닙니다. 폐기·이관 집행과 심의회 의결은 담당자가 합니다.</p>` : ''}
</div>
${reasons}

<h2>3. 적용 조문</h2>
${laws || '<p class="small">적용 조문이 없습니다.</p>'}

<h2>4. 점검표 (12항목)</h2>
<table>
<colgroup><col style="width:9mm"><col><col style="width:32mm"><col style="width:12mm"><col style="width:16mm"><col style="width:16mm"></colgroup>
<thead><tr><th>연번</th><th>점검 항목</th><th>근거</th><th>해당</th><th>확인 필요</th><th>해당 없음</th></tr></thead>
<tbody>${rows || '<tr><td colspan="6" class="c">항목 없음</td></tr>'}</tbody>
</table>
<p class="small">점검 결과 — 해당 ${c['해당']} · 확인 필요 ${c['확인 필요']} · 해당 없음 ${c['해당 없음']} (계 ${c.계}항목). ‘확인 필요’는 담당자가 확인해야 하며, 확인 전에는 처분을 확정하지 않습니다.</p>

<h2>5. 후속 절차</h2>
${nextSteps}

<h2>6. 결재란</h2>
<table class="sign">
<thead><tr><th style="width:22mm">구분</th><th style="width:40mm">직위</th><th style="width:42mm">성명</th><th>서명</th><th style="width:30mm">일자</th></tr></thead>
<tbody>
<tr><td>작성</td><td>${preEsc(r.dept)} 담당</td><td>${preEsc(r.writer)}</td><td></td><td></td></tr>
<tr><td>검토</td><td>기록관장</td><td></td><td></td><td></td></tr>
<tr><td>결재</td><td>기관장</td><td></td><td></td><td></td></tr>
</tbody>
</table>

<h2>7. 확인할 사항</h2>
${notes.map((n) => `<p>○ ${preEsc(n)}</p>`).join('\n')}

<div class="foot">
<p class="small">붙임: 1. 기록관리기준표 해당 과제 사본 1부 2. 최근 정수점검·상태검사 결과(별지 제7호서식) 1부 3. 이관 연장·연기 협의서(별지 제1호의2) 사본 1부(해당 시)</p>
<p class="small">산출 도구: archive-bm-tools records-skills · 체험 페이지 #demo · 판정 엔진 mcp/lib/batch.js·transfer.js·rules.js · 사전점검 mcp/lib/precheck.js · 법령 기준일 2026-12-05</p>
</div>
</body>
</html>`;
}
