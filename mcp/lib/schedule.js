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
import { judgeRow, summarize, toDocHTML } from './batch.js';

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
