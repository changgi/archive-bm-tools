// 처분 일정 타임라인 — 생산연도 창과 기준 연도를 주면 해마다 무엇이 도래하는지 센다.
//   판정은 batch.js judgeRow 하나만 쓴다(그 안에서 transfer.js의 transferSchedule과 rules.js가 돈다).
//   그래서 이 페이지의 막대와 MCP의 다건 판정이 같은 입력에 같은 연도를 내놓는다 — 숫자를 따로 세지 않는다.
//   import 문은 빌드 때 걷어 내고 페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   네 가지 기한(한 철이 두 기한을 함께 가질 수 있다)
//     transfer — 처리과 → 기록관 이관 기한 (transferSchedule.office.applied, 시행령 제26조③)
//     expire   — 30년 미만 보존기간 만료 → 평가심의 (batch.js expiryOf, 법 제27조①·시행령 제43조①)
//     perm     — 30년 이상 영구기록물관리기관 이관 (transferSchedule.permanent.year, 부칙 제16조①·제17조①)
//     hold     — 2027 개정 시행령을 확인해야 확정되는 연도(준영구·30년의 예정 연도)
import { judgeRow, summarize, toDocHTML, parsePeriod } from './batch.js';

export const TIMELINE_YEARS = 10;

// 화면·문서에서 쓰는 기한 순서와 이름
export const SERIES = [
  ['transfer', '처리과 → 기록관 이관'],
  ['expire', '보존기간 만료'],
  ['perm', '영구 이관'],
  ['hold', '확인 필요'],
];

const zero = () => ({ transfer: 0, expire: 0, perm: 0, hold: 0, total: 0 });

function addTo(line, key) {
  line[key] += 1;
  line.total += 1;
}

const yearOf = (d) => {
  const m = String(d == null ? '' : d).match(/^(\d{4})/);
  return m ? Number(m[1]) : null;
};

const sumOf = (lines) => lines.reduce((a, l) => ({
  transfer: a.transfer + l.transfer, expire: a.expire + l.expire,
  perm: a.perm + l.perm, hold: a.hold + l.hold, total: a.total + l.total,
}), zero());

// 생산연도 범위와 단위과제 묶음 → 철 목록. 묶음의 과제 하나가 범위의 해마다 한 철씩 생긴다.
export function accrue(rowsIn, from, to) {
  const list = Array.isArray(rowsIn) ? rowsIn : [];
  const a = Math.trunc(Number(from));
  const b = Math.trunc(Number(to));
  if (!list.length || !Number.isFinite(a) || !Number.isFinite(b)) return list.map((r) => ({ ...r }));
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const out = [];
  for (let y = lo; y <= hi; y += 1) for (const r of list) out.push({ ...r, end_year: y });
  return out;
}

// 판정이 끝난 한 행에서 네 기한의 연도를 뽑는다 — 판정 자체는 다시 하지 않는다.
export function arrivalsOf(row) {
  const r = row || {};
  const transfer = yearOf(r.due);
  const expire = r.disposition === '평가심의' && r.actionYear ? r.actionYear : null;
  const perm = r.disposition === '이관' && r.actionYear ? r.actionYear : null;
  const hold = r.disposition === '보류' && r.check === '개정 시행령 확인' && r.actionYear ? r.actionYear : null;
  return { transfer, expire, perm, hold };
}

export function disposeTimeline(opts = {}) {
  const rowsIn = Array.isArray(opts.rows) ? opts.rows : [];
  const horizon = Math.min(30, Math.max(1, Math.trunc(Number(opts.horizon)) || TIMELINE_YEARS));
  const base = Math.trunc(Number(opts.base_year)) || yearOf(opts.today) || 2026;
  const today = String(opts.today || `${base}-01-01`).slice(0, 10);
  const minima = Array.isArray(opts.minima) ? opts.minima : [];
  const form = /비전자|종이|서면/.test(String(opts.form || '')) ? '비전자' : '전자';
  const org = String(opts.org || '').includes('미설치') ? '미설치' : '기록관';
  const from = Math.trunc(Number(opts.from_year)) || base;
  const to = Math.trunc(Number(opts.to_year)) || from;

  // 한 건씩 judgeRow — 일괄 판정(MCP)과 같은 함수다. 50건 상한은 붙이지 않는다(표본 전체를 세야 한다).
  const records = accrue(rowsIn, from, to).map((raw, k) => {
    const rec = { ...raw };
    if (!rec.form) rec.form = form; // 묶음이 형태를 정하지 않았으면 화면 선택을 따른다
    if (!rec.org) rec.org = org;
    const judged = judgeRow(rec, { today, minima });
    const arrivals = arrivalsOf(judged);
    const known = [arrivals.transfer, arrivals.expire, arrivals.perm, arrivals.hold].filter((y) => y != null);
    return { no: k + 1, ...judged, arrivals, first: known.length ? Math.min(...known) : null };
  });
  const rows = records;

  const past = zero();
  const beyond = zero();
  const undated = { ...zero(), rows: 0 };
  const years = [];
  for (let y = base; y < base + horizon; y += 1) years.push({ year: y, ...zero() });
  const byYear = new Map(years.map((line) => [line.year, line]));
  const last = base + horizon - 1;

  for (const r of rows) {
    let any = false;
    for (const [key] of SERIES) {
      const y = r.arrivals[key];
      if (y == null) continue;
      any = true;
      if (y < base) addTo(past, key);
      else if (y > last) addTo(beyond, key);
      else addTo(byYear.get(y), key);
    }
    if (!any) {
      undated.rows += 1;
      undated.total += 1;
    }
  }

  const at = (y) => byYear.get(y) || { year: y, ...zero() };
  const span = (n) => {
    const list = years.slice(0, Math.min(n, horizon));
    return { from: base, to: base + list.length - 1, ...sumOf(list) };
  };
  const summary = { this_year: at(base), next_year: at(base + 1), five_year: span(5), whole: span(horizon), past, beyond, undated };

  // 내려받을 목록 — 표시 기간 안에 기한이 오는 철(이전 기한이 지난 철도 앞으로의 기한이 있으면 넣는다).
  const upcoming = (r) => {
    const list = SERIES.map(([key]) => r.arrivals[key]).filter((y) => y != null && y >= base && y <= last);
    return list.length ? Math.min(...list) : null;
  };
  const dueRows = rows
    .map((r) => ({ ...r, upcoming: upcoming(r) }))
    .filter((r) => r.upcoming != null)
    .sort((a, b) => a.upcoming - b.upcoming || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || a.no - b.no)
    .map((r, k) => ({ ...r, no: k + 1 }));
  const sum = summarize(dueRows);
  const due = { today, rows: dueRows, buckets: sum.buckets, totals: sum.totals, flags: sum.flags };

  return {
    today, base_year: base, from_year: Math.min(from, to), to_year: Math.max(from, to),
    horizon, form, org, unit_tasks: rowsIn.length, records: records.length,
    rows, years, past, beyond, undated, summary, due,
    plan: {
      base_year: base, from_year: Math.min(from, to), to_year: Math.max(from, to),
      sample: records.length, unit_tasks: rowsIn.length, rows: years, past: past.total, beyond: beyond.total, undated: undated.rows,
    },
  };
}

// ── 내보내기: 만료·이관 도래 목록 CSV (UTF-8 BOM은 페이지가 붙인다) ──────────
const TL_HEAD = ['연번', '가장 이른 도래', '기록물명', '보존기간', '생산연도', '형태', '처리과→기록관', '보존기간 만료', '영구 이관', '확인 필요', '판정', '판정 사유'];

const tlCell = (v) => {
  const s = String(v == null ? '' : v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function timelineCSV(res) {
  const lines = [TL_HEAD.map(tlCell).join(',')];
  const y = (v) => (v == null ? '' : `${v}년`);
  for (const r of res.due.rows) {
    lines.push([
      r.no, y(r.upcoming), r.name, r.retention, r.end_year || '', r.form,
      r.due || '', y(r.arrivals.expire), y(r.arrivals.perm), y(r.arrivals.hold),
      r.disposition, r.basis,
    ].map(tlCell).join(','));
  }
  const s = res.summary;
  lines.push('');
  lines.push(['합계', '', `${res.base_year}~${res.base_year + res.horizon - 1}년 도래 ${res.due.rows.length}건`, '', '', '', '', '', '', '',
    `올해 ${s.this_year.total} · 내년 ${s.next_year.total} · 5년 ${s.five_year.total}`, ''].map(tlCell).join(','));
  return lines.join('\r\n');
}

export function timelineDocHTML(res, opts = {}) {
  const title = opts.title || `기록물 처분 일정 — ${res.base_year}년 기준 ${res.horizon}년 내 도래 목록`;
  return toDocHTML(res.due, { ...opts, title, plan: res.plan });
}

// ── 연간 기록물 이관·폐기 계획서(.doc) ────────────────────────────────────
//   처분 일정 시뮬레이터가 낸 결과(res)를 그대로 받는다 — 여기서 다시 판정하지 않는다.
//   도래 목록(res.due.rows)을 세 묶음(이관 / 폐기(보존기간 만료) / 보류·연장)으로 나누고,
//   연도별 총괄과 법령 근거를 A4 공문서 한 부로 묶는다.
//   브라우저 안에서만 만든다(서버 전송 0바이트). 폐기·이관 집행과 심의회 의결은 담당자가 한다.
export const PLAN_GROUPS = [
  ['transfer', '이관 대상', '영구·준영구·30년 이상 — 영구기록물관리기관으로 이관(법 제19조)'],
  ['expire', '폐기 대상(보존기간 만료)', '30년 미만 — 평가심의로 폐기 또는 보존기간 재책정(법 제27조①·시행령 제43조①)'],
  ['hold', '보류·연장(확인 후 확정)', '법정 최소 미달·비밀기록물·개정 시행령 확인 — 근거를 확인한 뒤 다음 회차에 다시 봅니다'],
];

const plKind = (row) => (row && row.disposition === '이관' ? 'transfer' : row && row.disposition === '평가심의' ? 'expire' : 'hold');
const plStart = (y) => (Number(y) ? `${Number(y) + 1}-01-01` : '');
const plEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plYear = (y) => (y == null || y === '' ? '—' : `${y}년`);
const plNum = (n) => String(Number(n) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// 도래 목록을 세 묶음으로 — 순서는 도래가 빠른 철부터(disposeTimeline이 이미 정렬해 둔 순서를 지킨다).
export function annualPlanGroups(res) {
  const rows = res && res.due && Array.isArray(res.due.rows) ? res.due.rows : [];
  const out = { transfer: [], expire: [], hold: [] };
  for (const r of rows) out[plKind(r || {})].push(r);
  return out;
}

export function annualPlanFileName(res) {
  const y = Number(res && (res.base_year || String(res.today || '').slice(0, 4)));
  return `기록물_이관폐기_연간계획서_${y || new Date().getUTCFullYear()}.doc`;
}

// 보존기간 구성 — "영구 120 · 준영구 10 · 30년 20"처럼 묶음 머리에 한 줄로 적는다.
const plRank = (period) => {
  const p = parsePeriod(period);
  if (!p) return -1;
  if (p.kind === '영구') return 1e9;
  if (p.kind === '준영구') return 1e8;
  return p.years;
};
const plTally = (list) => {
  const seen = new Map();
  for (const r of list) seen.set(r.retention, (seen.get(r.retention) || 0) + 1);
  return [...seen.entries()].sort((a, b) => plRank(b[0]) - plRank(a[0])).map(([k, v]) => `${k} ${v}`).join(' · ');
};

export function annualPlanDocHTML(res, opts = {}) {
  const r = res || {};
  const base = Number(r.base_year) || Number(String(r.today || '').slice(0, 4)) || 2026;
  const horizon = Number(r.horizon) || TIMELINE_YEARS;
  const from = Number(r.from_year) || base;
  const to = Number(r.to_year) || from;
  const today = String(opts.date || r.today || `${base}-01-01`);
  const when = /\d{2}:\d{2}/.test(today) ? today : today.slice(0, 10);
  const org = String(opts.org || '○○기관').trim() || '○○기관';
  const writer = String(opts.writer || '기록관리 담당자').trim() || '기록관리 담당자';
  const groups = annualPlanGroups(r);
  const counts = { transfer: groups.transfer.length, expire: groups.expire.length, hold: groups.hold.length };
  const total = counts.transfer + counts.expire + counts.hold;
  const install = r.org === '미설치' ? '기록관 미설치' : '기록관 설치';
  const sum = r.summary || {};
  const past = r.past || { transfer: 0, expire: 0, perm: 0, hold: 0, total: 0 };
  const beyond = r.beyond || { transfer: 0, expire: 0, perm: 0, hold: 0, total: 0 };
  const undated = (r.undated && r.undated.rows) || 0;
  const years = Array.isArray(r.years) ? r.years : [];
  const last = base + horizon - 1;

  const info = [
    ['기관', plEsc(org)],
    ['문서번호', ''],
    ['작성 일시', `${plEsc(when)} (KST)`],
    ['작성자', plEsc(writer)],
    ['계획 기준', `기준 연도 ${base}년 · 계획 기간 ${base}~${last}년`],
    ['대상', `단위과제 ${plNum(r.unit_tasks)}개 × 생산연도 ${from}~${to}년 = ${plNum(r.records)}철`],
    ['형태·기관', `${plEsc(r.form || '전자')} · ${install}`],
  ].map(([k, v]) => `<tr><th>${k}</th><td>${v || '&nbsp;'}</td></tr>`).join('');

  const laws = [
    '「공공기록물 관리에 관한 법률」 제27조① — 기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거쳐야 한다.',
    '같은 법 시행령 제26조 — 보존기간의 기산일은 기록물의 처리가 완결된 날이 속하는 다음 연도의 1월 1일로 하고(③), 처리과는 그 기산일부터 1년 안에 기록관으로 이관한다.',
    '같은 법 시행령 제43조① — 생산부서 의견조회 → 기록물관리 전문요원 심사 → 기록물평가심의회 심의를 거쳐 보존기간 재책정·폐기·보류로 구분한다.',
    '같은 법 제19조 — 보존기간이 30년 이상인 기록물은 영구기록물관리기관으로 이관한다(2027. 4. 14. 시행 개정으로 이관 대상이 ‘영구 분류 기록물 + 시행령이 정하는 기록물’로 바뀝니다).',
    '같은 법 시행령 제31조·제32조 및 부칙 제16조①·제17조① — 이관 기한과 연장, 개정 시행령 시행 전 기록물의 경과조치(영구 이관 = 종료연도+11년).',
    '같은 법 시행령 제43조⑤ — 기록물평가심의회는 5명 이내로 구성하고 민간 전문가를 2명 이상 포함한다.',
  ].map((t, i) => `<p class="law">${i + 1}. ${plEsc(t)}</p>`).join('');

  const yearRows = years.map((y, i) => `<tr><td class="c">${y.year}${i === 0 ? ' (기준)' : ''}</td><td class="c">${y.transfer}</td><td class="c">${y.expire}</td><td class="c">${y.perm}</td><td class="c">${y.hold}</td><td class="c"><b>${y.total}</b></td></tr>`).join('');
  const yearSum = years.reduce((a, y) => ({
    transfer: a.transfer + y.transfer, expire: a.expire + y.expire, perm: a.perm + y.perm, hold: a.hold + y.hold, total: a.total + y.total,
  }), { transfer: 0, expire: 0, perm: 0, hold: 0, total: 0 });

  const tblTransfer = groups.transfer.map((x, k) => `<tr><td class="c">${k + 1}</td><td>${plEsc(x.name)}</td><td class="c">${plEsc(x.retention)}</td><td class="c">${x.end_year || ''}</td><td class="c">${plStart(x.end_year) || '—'}</td><td class="c">${plYear(x.arrivals.transfer)}</td><td class="c"><b>${plYear(x.arrivals.perm)}</b></td><td>${plEsc(x.check || '—')}</td></tr>`).join('')
    || `<tr><td colspan="8" class="c">이관 대상 없음</td></tr>`;
  const tblExpire = groups.expire.map((x, k) => `<tr><td class="c">${k + 1}</td><td>${plEsc(x.name)}</td><td class="c">${plEsc(x.retention)}</td><td class="c">${x.end_year || ''}</td><td class="c">${plStart(x.end_year) || '—'}</td><td class="c"><b>${plYear(x.arrivals.expire)}</b></td><td>${plEsc(x.check || '—')}</td></tr>`).join('')
    || `<tr><td colspan="7" class="c">폐기 대상 없음</td></tr>`;
  const tblHold = groups.hold.map((x, k) => `<tr><td class="c">${k + 1}</td><td>${plEsc(x.name)}</td><td class="c">${plEsc(x.retention)}</td><td class="c">${x.end_year || ''}</td><td class="c">${plStart(x.end_year) || '—'}</td><td class="c">${x.actionYear ? `${x.actionYear}년(확인 후)` : '—'}</td><td>${plEsc(x.check || '확인')}</td></tr>`).join('')
    || `<tr><td colspan="7" class="c">보류·연장 대상 없음</td></tr>`;

  const steps = [
    '생산부서 의견조회 — 대상 철의 처리과에 보존기간·이관·폐기 의견을 받습니다(시행령 제43조①).',
    '기록물관리 전문요원 심사 — 보존가치를 심사하고 폐기·보존 재책정 의견을 냅니다(법 제27조①).',
    '기록물평가심의회 심의 — 보존기간 재책정·폐기·보류를 의결합니다(시행령 제43조①·⑤).',
    '집행 — 의결 결과에 따라 폐기·이관을 기록관리시스템에서 처리하고 결과를 통보합니다.',
    '이관 기한이 지난 철 — 별지 제1호의2(이관 기간 연장·일정 연기 목록)로 정리해 승인을 받습니다.',
  ].map((t, i) => `<p class="step">${i + 1}) ${plEsc(t)}</p>`).join('');

  const notes = [];
  if (past.total) notes.push(`기준 연도(${base}년) 이전에 이미 기한이 도래한 철 ${past.total}건(처리과 이관 ${past.transfer} · 보존기간 만료 ${past.expire} · 영구 이관 ${past.perm})이 있습니다 — 별지 제1호의2로 연장·일정 연기를 정리한 뒤 이 계획에 반영합니다.`);
  if (beyond.total) notes.push(`계획 기간(${last}년) 이후에 도래하는 기한 ${beyond.total}건은 이 계획의 표에 넣지 않았습니다 — 다음 해 계획에서 다시 계산합니다.`);
  if (undated) notes.push(`판정 보류로 도래 연도를 정하지 못한 철 ${undated}건은 근거를 확인한 뒤 별도로 정리합니다.`);
  if (!total) notes.push('이 조건에서는 도래하는 철이 없습니다 — 기준 연도나 생산연도 범위를 바꾸면 계획이 다시 계산됩니다.');
  notes.push('이 문서는 archive-bm-tools 체험 페이지가 브라우저 안에서 만든 초안입니다. 생산부서 의견조회·전문요원 심사·심의회 의결을 거친 뒤 담당자가 집행합니다.');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ko">
<head>
<meta charset="utf-8">
<title>기록물 이관·폐기 연간 계획서 ${base}년</title>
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
p.law{font-size:9pt;color:#222;margin:0 0 2pt;text-indent:-9pt;padding-left:9pt;line-height:1.5}
p.step{font-size:9.5pt;margin:0 0 3pt;text-indent:-9pt;padding-left:9pt}
table{border-collapse:collapse;width:100%;margin:4pt 0 8pt}
th,td{border:.5pt solid #666;padding:4pt 5pt;font-size:9.5pt;vertical-align:top}
th{background:#eee;font-weight:700;text-align:center;white-space:nowrap}
td.c{text-align:center;white-space:nowrap}
table.info th{width:26mm;text-align:center}
table.info td{font-weight:600}
.big th,.big td{font-size:9pt;padding:3pt 4pt}
.small{font-size:8.5pt;color:#555;line-height:1.5}
.box{border:.5pt solid #666;padding:6pt 8pt;margin:4pt 0 8pt}
table.sign td{text-align:center;height:16mm}
.foot{margin-top:10pt;border-top:.5pt solid #999;padding-top:5pt}
</style>
</head>
<body>
<p class="org">${plEsc(org)}</p>
<h1>기록물 이관·폐기 연간 계획서</h1>
<p class="sub2">${base}년 기준 · 계획 기간 ${base}~${last}년</p>

<table class="info"><tbody>${info}</tbody></table>

<h2>1. 계획 개요</h2>
<p>○ 목적: 보존기간이 도래한 기록물을 <b>이관 대상·폐기 대상(보존기간 만료)·보류·연장</b>으로 나누어 한 해의 처리 순서와 법령 근거를 한 부로 정리합니다.</p>
<p>○ 범위: ${plEsc(org)}의 단위과제 ${plNum(r.unit_tasks)}개에 생산연도 ${from}~${to}년을 붙인 ${plNum(r.records)}철 가운데, ${base}~${last}년에 기한이 도래하는 <b>${plNum(total)}건</b>입니다(이관 ${plNum(counts.transfer)} · 폐기 ${plNum(counts.expire)} · 보류·연장 ${plNum(counts.hold)}).</p>
<p>○ 판정: 판정은 체험 페이지의 다건 판정 엔진(mcp/lib/batch.js judgeRow)이 낸 결과를 그대로 씁니다. 화면의 판정과 이 문서의 판정이 어긋나지 않습니다.</p>
<p>○ 성격: 이 문서는 계획 초안입니다. 생산부서 의견조회·기록물관리 전문요원 심사·기록물평가심의회 의결을 거친 뒤 담당자가 집행합니다.</p>

<h2>2. 법령 근거</h2>
${laws}

<h2>3. 연도별 도래 총괄</h2>
<table>
<thead><tr><th>연도</th><th>처리과 → 기록관</th><th>보존기간 만료</th><th>영구 이관</th><th>확인 필요</th><th>계</th></tr></thead>
<tbody>${yearRows}
<tr><th>계</th><th>${yearSum.transfer}</th><th>${yearSum.expire}</th><th>${yearSum.perm}</th><th>${yearSum.hold}</th><th>${yearSum.total}</th></tr></tbody>
</table>
<p class="small">한 철이 이관과 만료 두 기한을 함께 가질 수 있어 줄 합은 철 수보다 큽니다. 표의 연도는 기한이 도래하는 해입니다.</p>

<h2>4. 이관 대상 — ${counts.transfer}건</h2>
<p>○ ${plEsc(PLAN_GROUPS[0][2])}</p>
<p class="small">보존기간 구성: ${plEsc(plTally(groups.transfer)) || '—'}</p>
<table class="big">
<colgroup><col style="width:9mm"><col><col style="width:15mm"><col style="width:15mm"><col style="width:20mm"><col style="width:20mm"><col style="width:20mm"><col style="width:32mm"></colgroup>
<thead><tr><th>연번</th><th>단위과제명</th><th>보존기간</th><th>생산연도</th><th>기산일</th><th>처리과 → 기록관</th><th>영구 이관</th><th>확인 사항</th></tr></thead>
<tbody>${tblTransfer}</tbody>
</table>

<h2>5. 폐기 대상(보존기간 만료) — ${counts.expire}건</h2>
<p>○ ${plEsc(PLAN_GROUPS[1][2])}</p>
<p class="small">보존기간 구성: ${plEsc(plTally(groups.expire)) || '—'}</p>
<table class="big">
<colgroup><col style="width:9mm"><col><col style="width:15mm"><col style="width:15mm"><col style="width:21mm"><col style="width:23mm"><col style="width:34mm"></colgroup>
<thead><tr><th>연번</th><th>단위과제명</th><th>보존기간</th><th>생산연도</th><th>기산일</th><th>보존기간 만료</th><th>확인 사항</th></tr></thead>
<tbody>${tblExpire}</tbody>
</table>

<h2>6. 보류·연장(확인 후 확정) — ${counts.hold}건</h2>
<p>○ ${plEsc(PLAN_GROUPS[2][2])}</p>
<p class="small">보존기간 구성: ${plEsc(plTally(groups.hold)) || '—'}</p>
<table class="big">
<colgroup><col style="width:9mm"><col><col style="width:15mm"><col style="width:15mm"><col style="width:21mm"><col style="width:23mm"><col style="width:34mm"></colgroup>
<thead><tr><th>연번</th><th>단위과제명</th><th>보존기간</th><th>생산연도</th><th>기산일</th><th>예정 연도</th><th>확인 사항</th></tr></thead>
<tbody>${tblHold}</tbody>
</table>

<h2>7. 추진 절차</h2>
${steps}

<h2>8. 확인할 사항</h2>
${notes.map((n) => `<p>○ ${plEsc(n)}</p>`).join('\n')}

<h2>9. 작성·검토·결재</h2>
<table class="sign">
<thead><tr><th style="width:22mm">구분</th><th style="width:40mm">직위</th><th style="width:44mm">성명</th><th>서명</th></tr></thead>
<tbody>
<tr><td>작성</td><td>기록관리 담당자</td><td>${plEsc(writer)}</td><td></td></tr>
<tr><td>검토</td><td>기록관(관리과장)</td><td></td><td></td></tr>
<tr><td>결재</td><td>기관장</td><td></td><td></td></tr>
</tbody>
</table>

<div class="foot">
<p class="small">붙임: 처분 일정 도래 목록(CSV) 1부 · 기록물평가심의회 심의안건서 1부 · 이관 기간 연장·일정 연기 목록(별지 제1호의2) 1부</p>
<p class="small">산출 도구: archive-bm-tools records-skills · 체험 페이지 #demo · 판정 엔진 mcp/lib/schedule.js·batch.js · 법령 기준일 2026-12-05 · 데이터 기준일 2026-11-21</p>
</div>
</body>
</html>`;
}
