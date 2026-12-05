// 보존기간 재책정 검토서(.doc) — 4번 다건 일괄 판정 결과에서 재책정 후보를 추려,
//   담당자가 '원안 보존기간 → 재책정 권고 기간'과 사유를 적어 결재에 올리는 A4 검토서 한 부를 만든다.
//   판정은 batch.js judgeRow가 낸 것을 그대로 쓰고(여기서 다시 판정하지 않는다), 권고는 사람이 고른 것만 쓴다.
//   import 문은 빌드 때 걷어 내고 페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   지키는 선
//     · 도구는 후보와 '검토 의견'까지만 낸다. 권고 기간을 확정하지 않는다 — 고르지 않은 건은 '검토 중'으로 남긴다.
//     · 법정 최소보다 짧은 권고는 내려받기를 막는다(법정 최소는 하한).
//     · 재책정·기준표 반영·심의회 의결은 담당자가 한다. 이 문서는 검토안이다.
//     · 브라우저 안에서만 만든다(서버 전송 0바이트).
//
//   근거(2026-12-05 확인, 국가법령정보센터 — 안건서·의결서와 같은 조문 표기)
//     법 제27조①        보존기간이 경과한 기록물의 폐기는 전문요원 심사와 기록물평가심의회 심의를 거친다
//     법 제27조의2①     공공기관의 장은 보존 중인 기록물의 평가·폐기를 위하여 민간 전문가를 포함한 평가심의회를 구성·운영한다
//     시행령 제26조②    보존기간 책정표준에 따라 보존기간을 책정한다
//     시행령 제26조③    책정한 보존기간의 적절성 여부를 관할 영구기록물관리기관의 장과 협의한 후 확정한다 <신설 2026. 8. 25.>
//     시행령 제26조④    기록관 업무를 지정 부서에서 수행하는 기관과 유아교육법·초중등교육법 외 법률에 따른 각급 학교는
//                       협의 없이 보존기간을 확정할 수 있다 <신설 2026. 8. 25.>
//     시행령 제26조⑤    기산일 = 단위과제별로 처리가 완결된 날이 속하는 다음 연도의 1월 1일
//     시행령 제43조①    보존기간이 경과한 기록물은 의견조회·전문요원 심사·평가심의회 심의를 거쳐 보존기간 재책정·폐기·보류로 구분한다
//     시행령 제43조②    준영구는 기산일부터 70년(동종·대량·보존가치가 낮은 기록물 50년)이 지난 후에 평가한다
//     시행규칙 제31조·별표 14  정수점검 2년·상태검사 주기(붙임·참고)
import { parsePeriod, expiryOf } from './batch.js';

// 재책정할 수 있는 보존기간 7종(시행령 제26조①) — 이 밖의 값은 권고로 쓰지 않는다.
export const REREVIEW_STANDARDS = ['영구', '준영구', '30년', '10년', '5년', '3년', '1년'];
export const REREVIEW_KEEP = '현행 유지';

// 사유 — label은 문서에 그대로, basis는 근거 칸에 그대로 쓴다. '기타'는 비고를 반드시 적는다.
export const REREVIEW_REASONS = [
  { key: 'legal', label: '법정 최소 미달·법령 개정 반영', basis: '해당 법령 조문(법정 최소)', short: '법령' },
  { key: 'standard', label: '보존기간 책정표준·공통업무 준칙과 불일치', basis: '시행령 제26조②', short: '표준' },
  { key: 'appraisal', label: '기록물평가심의회 심의 결과 반영', basis: '시행령 제43조①', short: '심의' },
  { key: 'semi', label: '준영구 70년 경과 평가 결과', basis: '시행령 제43조②', short: '준영구' },
  { key: 'function', label: '업무·조직 기능 변경', basis: '시행령 제26조②·별표 1', short: '기능' },
  { key: 'use', label: '이용·공개·증명 수요 증가', basis: '시행령 별표 1(보존가치)', short: '이용' },
  { key: 'error', label: '원안 책정 오류 정정', basis: '시행령 제26조③', short: '정정' },
  { key: 'etc', label: '기타(비고에 직접 적음)', basis: '담당자 판단', short: '기타' },
];

export const REREVIEW_REASON_LABEL = Object.fromEntries(REREVIEW_REASONS.map((r) => [r.key, r.label]));

export const REREVIEW_KINDS = [
  ['legal', '법정 최소 미달'],
  ['expire', '보존기간 만료'],
  ['semi', '준영구 70년 평가'],
];

export const REREVIEW_KIND_LABEL = Object.fromEntries(REREVIEW_KINDS);

const rrEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const rrNow = () => {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
};

const yearKST = () => Number(new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 4));

// 기산일 — 처리가 완결된 날(end_year)이 속하는 다음 연도 1월 1일(시행령 제26조⑤)
const rrStart = (endYear) => {
  const y = Number(endYear);
  return Number.isFinite(y) && y ? `${y + 1}-01-01` : '';
};

// 보존기간 순위 — 영구 > 준영구 > 30년 > … > 1년. 7종 밖의 값도 숫자로 비교한다.
export function rereviewRank(period) {
  const p = parsePeriod(period);
  if (!p) return null;
  if (p.kind === '영구') return 1000;
  if (p.kind === '준영구') return 900;
  if (p.kind === '년') return p.n;
  if (p.kind === '월') return p.n / 12;
  if (p.kind === '일') return p.n / 365;
  return 0;
}

const rrNorm = (v) => {
  const s = String(v == null ? '' : v).replace(/\s+/g, '');
  return REREVIEW_STANDARDS.includes(s) ? s : '';
};

// 법정 최소가 7종 밖(예: 2년)이면 그 기간을 넘는 가장 낮은 7종으로 올린다 — 2년 → 3년.
//   7종은 시행령 제26조①이 정한 구분이라 2년·4년 같은 값을 권고로 쓸 수 없다.
export function rereviewCeil(period) {
  const p = parsePeriod(period);
  if (!p) return '';
  if (p.kind === '영구') return '영구';
  if (p.kind === '준영구') return '준영구';
  if (p.kind === '년') {
    if (p.n <= 1) return '1년';
    if (p.n <= 3) return '3년';
    if (p.n <= 5) return '5년';
    if (p.n <= 10) return '10년';
    if (p.n <= 30) return '30년';
    return '준영구';
  }
  return '1년'; // 월·일·시간 단위 법정 기간은 1년 안에 든다
}

const rrReason = (v) => (REREVIEW_REASONS.some((r) => r.key === v) ? v : '');

// ── 후보 추리기 ──────────────────────────────────────────────────────────
//   4번 표의 판정 결과(judgeRow)에서 사람이 재책정을 검토해야 할 철만 고른다.
//     legal  — 법정 최소 미달: 기준표를 법정 기간 이상으로 올려야 한다
//     semi   — 준영구가 기산일부터 70년(동종·대량 50년)을 지나 평가 대상이 된 철
//     expire — 보존기간이 끝나 평가심의에서 재책정·폐기·보류로 갈리는 철
export function rereviewKind(row, baseYear) {
  const r = row || {};
  if (String(r.check || '') === '법정 최소 미달' || (r.legal && r.legal.kind === '미달')) return 'legal';
  const p = parsePeriod(r.retention);
  if (!p) return '';
  const end = Number(r.end_year);
  const start = Number.isFinite(end) && end ? end + 1 : null;
  const base = Number(baseYear) || yearKST();
  if (p.kind === '준영구' && start && base - start >= 70) return 'semi';
  if (r.disposition === '평가심의') return 'expire';
  return '';
}

// 검토 의견 — 도구가 낼 수 있는 것은 '왜 후보인지'까지다. 권고 기간은 법정 최소 미달일 때만 법정 최소를 제시한다.
export function rereviewSuggest(row, kind, baseYear) {
  const r = row || {};
  const k = kind || rereviewKind(r, baseYear);
  if (k === 'legal') {
    const legal = r.legal || {};
    const per = rereviewCeil(legal.per);
    const where = [legal.law, legal.art].filter(Boolean).join(' ');
    const over = per && legal.per && String(legal.per).replace(/\s+/g, '') !== per ? `(7종 중 ${per})` : '';
    return {
      recommend: per,
      reason: 'legal',
      opinion: `법정 최소 ${legal.per || '?'}${where ? `(${where})` : ''}보다 짧음 — ${legal.per || '법정 기간'} 이상${over}으로 재책정`,
    };
  }
  if (k === 'semi') {
    const start = rrStart(r.end_year);
    return {
      recommend: '',
      reason: 'semi',
      opinion: `${start || '기산일'}부터 70년(동종·대량·보존가치가 낮은 기록물 50년) 경과 — 평가 대상(시행령 제43조②)`,
    };
  }
  if (k === 'expire') {
    const exp = expiryOf(r.end_year, r.retention);
    const year = r.actionYear || (exp ? exp.year : '');
    return {
      recommend: '',
      reason: '',
      opinion: `${r.retention} — ${year || '?'}년 말 보존기간 만료. 심의에서 재책정·폐기·보류로 구분(시행령 제43조①)`,
    };
  }
  return { recommend: '', reason: '', opinion: '' };
}

const KIND_ORDER = { legal: 0, expire: 1, semi: 2 };

export function rereviewCandidates(rowsIn, opts = {}) {
  const baseYear = Number(opts.base_year) || yearKST();
  const list = Array.isArray(rowsIn) ? rowsIn : [];
  const out = [];
  for (const row of list) {
    const kind = rereviewKind(row, baseYear);
    if (!kind) continue;
    const s = rereviewSuggest(row, kind, baseYear);
    out.push({ ...row, reKind: kind, reLabel: REREVIEW_KIND_LABEL[kind], reOpinion: s.opinion, reRecommend: s.recommend, reReason: s.reason });
  }
  return out.sort((a, b) => (KIND_ORDER[a.reKind] - KIND_ORDER[b.reKind]) || ((Number(a.no) || 0) - (Number(b.no) || 0)));
}

// ── 한 건의 검토안 ───────────────────────────────────────────────────────
//   row.review = { period, reason, note } — 담당자가 화면에서 고른 값. 없으면 '검토 중'.
export function rereviewItems(rowsIn, opts = {}) {
  const baseYear = Number(opts.base_year) || yearKST();
  const list = Array.isArray(rowsIn) ? rowsIn : [];
  return list.map((row, k) => {
    const r = row || {};
    const kind = r.reKind || rereviewKind(r, baseYear);
    const sug = rereviewSuggest(r, kind, baseYear);
    const dec = r.review || {};
    const picked = String(dec.period || '').trim();
    const period = picked === REREVIEW_KEEP ? REREVIEW_KEEP : rrNorm(picked);
    const same = !!period && period !== REREVIEW_KEEP && period === String(r.retention || '').replace(/\s+/g, '');
    const keep = period === REREVIEW_KEEP || same;
    const changed = !!period && !keep;
    const reason = changed ? rrReason(dec.reason) : '';
    const note = String(dec.note || '').trim();
    const legalPer = rrNorm(r.legal && r.legal.per);
    const belowLegal = changed && !!legalPer && (rereviewRank(period) ?? 0) < (rereviewRank(legalPer) ?? 0);
    const needNote = changed && reason === 'etc' && !note;
    const missingReason = changed && !reason;
    const statusLabel = !period ? '검토 중' : keep ? '현행 유지' : '재책정';
    return {
      no: k + 1,
      name: String(r.name || '').trim() || '(이름 없음)',
      retention: String(r.retention || ''),
      start: rrStart(r.end_year),
      end_year: Number(r.end_year) || null,
      kind,
      kindLabel: REREVIEW_KIND_LABEL[kind] || '',
      opinion: sug.opinion,
      recommend: sug.recommend,
      legal: r.legal || null,
      legalPer: r.legal && r.legal.per ? `${r.legal.per}${[r.legal.law, r.legal.art].filter(Boolean).length ? ` · ${[r.legal.law, r.legal.art].filter(Boolean).join(' ')}` : ''}` : '기준 없음',
      period,
      keep,
      changed,
      reason,
      reasonLabel: reason ? REREVIEW_REASON_LABEL[reason] : '',
      note,
      status: statusLabel,
      belowLegal,
      missingReason,
      needNote,
      delta: changed ? rereviewDelta(r.retention, period) : '',
    };
  });
}

// 증감 표기 — 영구·준영구로 올라가면 기간이 아니라 구분이 바뀐다.
export function rereviewDelta(from, to) {
  const a = parsePeriod(from);
  const b = parsePeriod(to);
  if (!b) return '';
  if (b.kind === '영구') return a && a.kind === '영구' ? '변동 없음' : '영구로';
  if (b.kind === '준영구') return a && a.kind === '준영구' ? '변동 없음' : '준영구로';
  const ra = rereviewRank(from);
  const rb = rereviewRank(to);
  if (ra == null || rb == null) return '';
  const d = Math.round((rb - ra) * 12) / 12;
  if (!d) return '변동 없음';
  if (Number.isInteger(d)) return `${d > 0 ? '+' : '−'}${Math.abs(d)}년`;
  return `${d > 0 ? '+' : '−'}${Math.abs(d)}년(월 단위)`;
}

export function rereviewCounts(itemsIn) {
  const items = Array.isArray(itemsIn) ? itemsIn : [];
  const c = { 계: items.length, 재책정: 0, 유지: 0, 검토중: 0, 연장: 0, 단축: 0, 미달: 0, 사유없음: 0, 비고없음: 0, legal: 0, expire: 0, semi: 0 };
  for (const it of items) {
    if (it.kind === 'legal') c.legal += 1;
    else if (it.kind === 'expire') c.expire += 1;
    else if (it.kind === 'semi') c.semi += 1;
    if (!it.period) { c.검토중 += 1; continue; }
    if (it.keep) { c.유지 += 1; continue; }
    c.재책정 += 1;
    if (it.delta.startsWith('+') || it.delta === '영구로' || it.delta === '준영구로') c.연장 += 1;
    else if (it.delta.startsWith('−')) c.단축 += 1;
    if (it.belowLegal) c.미달 += 1;
    if (it.missingReason) c.사유없음 += 1;
    if (it.needNote) c.비고없음 += 1;
  }
  return c;
}

// ── 검토서 한 부 ─────────────────────────────────────────────────────────
export function buildRereview(rowsIn, opts = {}) {
  const items = rereviewItems(rowsIn, opts);
  const counts = rereviewCounts(items);
  const now = String(opts.now || rrNow());
  const date = String(opts.date || now.slice(0, 10)).slice(0, 10);
  return {
    no: String(opts.no || '').trim() || `기록관-${date.slice(0, 4)}-1`,
    org: String(opts.org || '').trim() || '○○기관',
    dept: String(opts.dept || '').trim() || '기록관',
    writer: String(opts.writer || '').trim() || '기록관리 담당자',
    date,
    now,
    source: String(opts.source || ''),
    target: Number(opts.target) || 0,
    items,
    counts,
    complete: counts.계 > 0 && counts.재책정 > 0 && counts.미달 === 0 && counts.사유없음 === 0 && counts.비고없음 === 0,
  };
}

export function rereviewFileName(res) {
  const r = res || {};
  return `보존기간_재책정_검토서_${String(r.date || rrNow()).slice(0, 10)}.doc`;
}

// A4 공문서 — Word·한글이 여는 HTML(.doc). 안건서·의결서와 같은 판형을 쓴다.
export function rereviewDocHTML(res, opts = {}) {
  const r = res || buildRereview([], opts);
  const c = r.counts || rereviewCounts(r.items);
  const items = Array.isArray(r.items) ? r.items : [];

  const info = [
    ['문서번호', rrEsc(r.no)],
    ['기관명', rrEsc(r.org)],
    ['작성부서', rrEsc(r.dept)],
    ['작성일', rrEsc(r.date)],
    ['작성자', rrEsc(r.writer)],
    ['대상 건수', `재책정 후보 ${c.계}건${r.target ? ` / 일괄 판정 ${r.target}건` : ''}`],
  ].map(([k, v]) => `<tr><th>${k}</th><td>${v || '&nbsp;'}</td></tr>`).join('');

  const laws = [
    '「공공기록물 관리에 관한 법률」 제27조① — 보존기간이 경과한 기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거쳐야 한다.',
    '같은 법 제27조의2① — 공공기관의 장은 보존 중인 기록물의 평가 및 폐기를 위하여 민간 전문가를 포함한 기록물평가심의회를 구성·운영한다.',
    '같은 법 시행령 제26조② — 공공기관의 장은 업무 유형에 맞는 보존기간 책정표준에 따라 보존기간을 책정한다.',
    '같은 법 시행령 제26조③ — 책정한 보존기간의 적절성 여부를 관할 영구기록물관리기관의 장과 협의한 후 최종 확정한다. <신설 2026. 8. 25.>',
    '같은 법 시행령 제26조④ — 기록관 업무를 지정 부서에서 수행하는 공공기관과 「유아교육법」·「초·중등교육법」이 아닌 다른 법률에 따라 설립된 각급 학교는 제3항에도 불구하고 협의 없이 확정할 수 있다. <신설 2026. 8. 25.>',
    '같은 법 시행령 제26조⑤ — 보존기간의 기산일은 단위과제별로 기록물의 처리가 완결된 날이 속하는 다음 연도의 1월 1일로 한다.',
    '같은 법 시행령 제43조① — 보존기간이 경과한 기록물은 생산부서 의견조회, 기록물관리 전문요원 심사, 기록물평가심의회 심의를 거쳐 보존기간 재책정·폐기·보류로 구분하여 처리한다.',
    '같은 법 시행령 제43조② — 준영구 기록물은 보존기간 기산일부터 70년(동종·대량 기록물로서 보존가치가 낮은 기록물은 50년)이 경과한 후에 평가한다.',
    '같은 법 시행규칙 제31조·별표 14 — 보존 중인 기록물의 정수점검은 2년마다 하고, 상태검사는 유형·등급별 주기에 따라 한다(붙임 참고).',
  ].map((t, i) => `<p class="law">${i + 1}. ${rrEsc(t)}</p>`).join('');

  const target = items.map((it) => [
    `<tr><td class="c">${it.no}</td><td><b>${rrEsc(it.name)}</b>${it.kindLabel ? `<br><span class="tag">${rrEsc(it.kindLabel)}</span>` : ''}</td>`,
    `<td class="c">${rrEsc(it.retention)}</td><td class="c">${rrEsc(it.start) || '—'}</td>`,
    `<td>${rrEsc(it.legalPer)}</td><td>${rrEsc(it.opinion)}</td></tr>`,
  ].join('')).join('') || '<tr><td colspan="6" class="c">대상 없음</td></tr>';

  const advice = items.map((it) => [
    `<tr><td class="c">${it.no}</td><td><b>${rrEsc(it.name)}</b></td>`,
    `<td class="c">${rrEsc(it.retention)} → <b>${it.period ? rrEsc(it.period) : '—'}</b></td>`,
    `<td class="c">${rrEsc(it.delta) || '—'}</td>`,
    `<td>${it.reasonLabel ? rrEsc(it.reasonLabel) : (it.period ? '—' : '검토 중')}${it.note ? `<br><span class="small">${rrEsc(it.note)}</span>` : ''}</td>`,
    `<td>${it.reason ? rrEsc(rereviewBasis(it) || '') : '—'}</td></tr>`,
  ].join('')).join('') || '<tr><td colspan="6" class="c">대상 없음</td></tr>';

  const summary = [
    ['재책정', c.재책정, `연장 ${c.연장}건 · 단축 ${c.단축}건`],
    ['현행 유지', c.유지, '원안 기간을 그대로 두기로 함'],
    ['검토 중', c.검토중, '권고를 아직 적지 않음 — 차기 검토로 넘길 수 있음'],
    ['법정 최소 미달 권고', c.미달, '법정 최소보다 짧아 확정할 수 없음 — 내려받기 잠금'],
  ].filter(([k, n]) => n || k === '재책정')
    .map(([k, n, m]) => `<tr><td>${rrEsc(k)}</td><td class="c">${n}</td><td>${rrEsc(m)}</td></tr>`).join('');

  const notes = [];
  if (!c.계) notes.push('재책정 후보가 없습니다 — 4번(다건 일괄 판정)에서 법정 최소 미달·보존기간 만료 철이 있어야 검토서를 만들 수 있습니다.');
  if (c.검토중) notes.push(`검토 중 ${c.검토중}건은 권고 기간을 아직 적지 않았습니다. 이 문서로 결재하지 않거나, 차기 검토 대상으로 남겨 두세요.`);
  if (c.사유없음) notes.push(`사유를 고르지 않은 재책정 ${c.사유없음}건이 있습니다 — 사유 없는 재책정은 결재할 수 없습니다.`);
  if (c.비고없음) notes.push(`사유를 '기타'로 고른 ${c.비고없음}건은 비고에 사유를 직접 적어야 합니다.`);
  if (c.미달) notes.push(`법정 최소보다 짧은 권고 ${c.미달}건이 있습니다 — 법정 최소는 하한이므로 그 기간 이상으로 고친 뒤 다시 내려받으세요.`);
  if (r.source) notes.push(`대상은 ${r.source}의 판정 결과에서 법정 최소 미달·보존기간 만료·준영구 70년 경과 철만 추린 것입니다.`);
  notes.push('권고는 담당자의 검토안입니다. 도구는 후보와 검토 의견까지만 내고, 보존기간 확정·기준표 반영·심의회 의결은 담당자가 합니다.');
  notes.push('정수점검·상태검사에서 훼손이 확인된 철은 보존기간을 늘리는 사유가 아니라 보존처리·복원을 먼저 검토합니다.');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ko">
<head>
<meta charset="utf-8">
<title>보존기간 재책정 검토서 ${rrEsc(r.no)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page{size:A4;margin:20mm 20mm 18mm 20mm}
body{font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:10.5pt;line-height:1.55;color:#111}
h1{font-size:17pt;text-align:center;letter-spacing:.08em;margin:0 0 3pt}
.sub2{text-align:center;font-size:9.5pt;color:#333;margin:0 0 12pt}
.org{font-size:10pt;font-weight:700;text-align:right;margin:0 0 6pt}
h2{font-size:11.5pt;margin:15pt 0 6pt;padding-bottom:3pt;border-bottom:1pt solid #333}
h3{font-size:10.5pt;margin:9pt 0 3pt}
p{margin:0 0 4pt}
table{border-collapse:collapse;width:100%;margin:4pt 0 8pt}
th,td{border:.5pt solid #666;padding:4pt 5pt;font-size:9.5pt;vertical-align:top}
th{background:#eee;font-weight:700;text-align:center;white-space:nowrap}
td.c{text-align:center;white-space:nowrap}
table.info th{width:26mm;text-align:center}
table.info td{font-weight:600}
p.law{font-size:9pt;color:#222;margin:0 0 2pt;text-indent:-9pt;padding-left:9pt;line-height:1.5}
.tag{font-size:8pt;color:#b8321c}
.small{font-size:8.5pt;color:#555;line-height:1.5}
.box{border:.5pt solid #666;padding:4pt 8pt;margin:4pt 0 8pt;min-height:40mm}
.box .ln{border-bottom:.4pt dotted #999;height:8mm;margin:0;font-size:8pt;color:#999}
table.sign th,table.sign td{height:13mm}
table.sign td{text-align:center}
.foot{margin-top:10pt;border-top:.5pt solid #999;padding-top:5pt}
</style>
</head>
<body>
<p class="org">${rrEsc(r.org)}</p>
<h1>보존기간 재책정 검토서</h1>
<p class="sub2">${rrEsc(r.no)} · ${rrEsc(r.dept)}</p>

<table class="info">
<tbody>${info}</tbody>
</table>

<h2>1. 검토 개요</h2>
<p>○ 대상: ${c.계}건 — 법정 최소 미달 ${c.legal}건 · 보존기간 만료 ${c.expire}건 · 준영구 70년 경과 ${c.semi}건</p>
<p>○ 경위: 기관 기록관리기준표(기록관리표)의 원안 보존기간을 법정 최소·법정 기산일과 대조하여, 재책정을 검토할 철을 추렸습니다. 원안과 권고를 나란히 적어 결재에 올립니다.</p>
<p>○ 검토 기준일: ${rrEsc(r.now)} (KST)${r.source ? ` · 바탕: ${rrEsc(r.source)}` : ''}</p>
<p>○ 검토 방법: 후보별로 원안 보존기간, 법정 최소, 기산일, 검토 의견을 적고, 담당자가 재책정 권고 기간과 사유를 정했습니다. 권고는 심의회·기관장의 결정이 아닙니다.</p>
<h3>적용 법령</h3>
${laws}

<h2>2. 재책정 검토 대상</h2>
<table>
<colgroup><col style="width:9mm"><col style="width:38mm"><col style="width:15mm"><col style="width:20mm"><col style="width:44mm"><col></colgroup>
<thead><tr><th>연번</th><th>단위과제명</th><th>원안 보존기간</th><th>기산일</th><th>법정 최소</th><th>검토 의견</th></tr></thead>
<tbody>${target}</tbody>
</table>
<p class="small">기산일은 기록물의 처리가 완결된 날이 속하는 다음 연도 1월 1일입니다(시행령 제26조⑤). '검토 의견'은 도구가 낸 참고 의견이며, 재책정 여부와 기간은 담당자가 정합니다.</p>

<h2>3. 재책정 권고</h2>
<table>
<colgroup><col style="width:9mm"><col style="width:34mm"><col style="width:30mm"><col style="width:16mm"><col style="width:48mm"><col></colgroup>
<thead><tr><th>연번</th><th>단위과제명</th><th>원안 보존기간 → 재책정 권고</th><th>증감</th><th>사유</th><th>법령 근거</th></tr></thead>
<tbody>${advice}</tbody>
</table>

<h2>4. 검토 결과 요약</h2>
<table>
<thead><tr><th style="width:48mm">구분</th><th style="width:18mm">건수</th><th>뜻</th></tr></thead>
<tbody>${summary}</tbody>
</table>
<p>○ 재책정 권고 계: ${c.재책정}건 (연장 ${c.연장}건 · 단축 ${c.단축}건) · 현행 유지 ${c.유지}건 · 검토 중 ${c.검토중}건</p>

<h2>5. 후속 절차</h2>
<p>○ 1. 생산부서 의견조회 — 재책정 사유와 바뀐 기간을 처리과에 알리고 의견을 받습니다(시행령 제43조①).</p>
<p>○ 2. 기록관리기준표(기록관리표) 반영 — 결재된 기간을 기준표에 적고, 보존기간이 바뀐 단위과제는 고시 대상으로 정리합니다(시행령 제25조⑤).</p>
<p>○ 3. 관할 영구기록물관리기관 협의 — 확정 전에 적절성 여부를 협의합니다(시행령 제26조③). 제26조④에 해당하는 기관은 협의 없이 확정할 수 있습니다.</p>
<p>○ 4. 기록물평가심의회 — 보존기간이 경과한 기록물의 재책정·폐기·보류는 심의를 거칩니다(법 제27조①·시행령 제43조①).</p>
<p>○ 5. 정수점검·상태검사 — 2년마다 정수점검(시행규칙 제31조·별표 14)을 하고, 훼손이 확인된 철은 재책정과 별개로 보존처리·복원을 먼저 검토합니다.</p>
<p class="small">이 검토서는 처분을 집행하지 않습니다. 기준표 반영·심의회 의결·폐기·이관 집행은 담당자가 기록관리시스템에서 합니다.</p>

<h2>6. 결재란</h2>
<table class="sign">
<thead><tr><th style="width:22mm">구분</th><th style="width:40mm">직위</th><th style="width:42mm">성명</th><th>서명</th><th style="width:30mm">일자</th></tr></thead>
<tbody>
<tr><td>작성</td><td>${rrEsc(r.dept)} 담당</td><td>${rrEsc(r.writer)}</td><td></td><td></td></tr>
<tr><td>검토</td><td>기록관장</td><td></td><td></td><td></td></tr>
<tr><td>결재</td><td>기관장</td><td></td><td></td><td></td></tr>
</tbody>
</table>

<h2>7. 확인할 사항</h2>
${notes.map((n) => `<p>○ ${rrEsc(n)}</p>`).join('\n')}
${c.계 ? '' : `<h3>검토 의견</h3>\n<div class="box"><p class="ln">&nbsp;</p><p class="ln">&nbsp;</p><p class="ln">&nbsp;</p></div>`}

<div class="foot">
<p class="small">붙임: 1. 법정 최소 대조 결과 1부 2. 최근 정수점검·상태검사 결과(별지 제7호서식) 1부 3. 생산부서 의견조회 결과 1부</p>
<p class="small">산출 도구: archive-bm-tools records-skills · 체험 페이지 #demo · 판정 엔진 mcp/lib/batch.js · 검토서 mcp/lib/rereview.js · 법령 기준일 2026-12-05</p>
</div>
</body>
</html>`;
}

// 사유별 근거 — '법정 최소 미달'은 실제 조문을, 나머지는 사유 표의 basis를 쓴다.
function rereviewBasis(it) {
  if (it.reason === 'legal' && it.legal && it.legal.law) return `${it.legal.law} ${it.legal.art || ''}`.trim() + (it.legal.per ? ` ${it.legal.per}` : '');
  const r = REREVIEW_REASONS.find((x) => x.key === it.reason);
  return r ? r.basis : '';
}
