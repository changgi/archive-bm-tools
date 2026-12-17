// 다건 일괄 판정 — 여러 기록물을 한 번에 보존기간·폐기·이관으로 나눈다.
//   순수 규칙 + 같은 규칙(transfer.js·rules.js)을 그대로 쓴다. 자료를 읽지 않고 네트워크도 쓰지 않는다.
//   Node(MCP 서버가 나중에 감쌀 때)와 브라우저(소개 페이지 #demo)가 같은 코드를 쓴다.
//   import 문은 빌드 때 걷어 내고 페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   판정의 뜻
//     이관     — 영구·준영구·30년 이상: 영구기록물관리기관으로 넘길 대상(연도 계산)
//     평가심의 — 30년 미만: 보존기간이 끝나면 평가심의를 거쳐 폐기 또는 보존 재책정(법 제27조①·시행령 제43조①)
//     보류     — 지금은 정할 수 없음: 기간·연도를 읽지 못함, 법정 최소 미달, 개정 시행령 미확인,
//                비밀기록물(보존기간과 관계없이 — 보호기간·비밀 해제를 확인하기 전에는 처분을 확정하지 않는다)
import { rankOf, compareMinimum } from './rules.js';
import { transferSchedule, todayKST } from './transfer.js';

export const DISPOSITIONS = ['이관', '평가심의', '보류'];
export const MAX_ROWS = 50;

// 분류 점수가 이 값보다 낮으면 자동 판정을 확정하지 않는다 — 사람이 단위과제를 확인한다(HITL).
//   값은 분류기(task-suggest, TF-IDF 코사인)의 기본 임계값과 같은 0.15 이다.
export const MIN_SCORE = 0.15;
export const REVIEW_NOTE = `분류 점수 ${MIN_SCORE} 미만 — 제목만으로 단위과제를 정한 것이라 자동 판정을 확정하지 말고 담당자(처리과·기록관)가 단위과제·보존기간을 확인해야 합니다`;

// 요약표의 기본 줄 — 실제 입력에 다른 기간(예: 25년)이 오면 그 줄을 순위에 맞게 끼워 넣는다.
export const PERIOD_BUCKETS = ['영구', '준영구', '30년', '20년', '10년', '5년', '3년', '2년', '1년', '1년 미만', '기간 미확인'];

// ── 보존기간 읽기 ────────────────────────────────────────────────────────
export function parsePeriod(period) {
  const p = String(period == null ? '' : period).replace(/\s+/g, '').replace(/이상|이내|미만|이하|정도|까지/g, '');
  if (/^영구/.test(p)) return { kind: '영구', n: 0, years: Infinity };
  if (/^준영구/.test(p)) return { kind: '준영구', n: 0, years: Infinity };
  let m = p.match(/^(\d{1,3})년/);
  if (m) return { kind: '년', n: Number(m[1]), years: Number(m[1]) };
  m = p.match(/^(\d{1,3})개월/);
  if (m) return { kind: '월', n: Number(m[1]), years: Number(m[1]) / 12 };
  m = p.match(/^(\d{1,4})일/);
  if (m) return { kind: '일', n: Number(m[1]), years: Number(m[1]) / 365 };
  m = p.match(/^(\d{1,4})시/);
  if (m) return { kind: '시', n: Number(m[1]), years: 0 };
  return null;
}

export function bucketOf(period) {
  const p = parsePeriod(period);
  if (!p) return '기간 미확인';
  if (p.kind === '영구' || p.kind === '준영구') return p.kind;
  if (p.kind === '년') return `${p.n}년`;
  return '1년 미만';
}

// 기산일(종료 다음 해 1월 1일)부터 보존기간이 끝나는 날 — 시행령 제26조③
export function expiryOf(endYear, period) {
  const p = parsePeriod(period);
  const end = Number(endYear);
  if (!p || !end) return null;
  if (p.kind === '영구' || p.kind === '준영구') return null;
  const base = Date.UTC(end + 1, 0, 1);
  let t;
  if (p.kind === '년') t = Date.UTC(end + p.n, 11, 31);
  else if (p.kind === '월') t = Date.UTC(end + 1, p.n, 0); // 기산일 + n개월의 마지막 날
  else if (p.kind === '일') t = base + (p.n - 1) * 86400000;
  else t = base; // 시간 단위는 그날 안에 끝난다
  const d = new Date(t);
  return { year: d.getUTCFullYear(), date: d.toISOString().slice(0, 10) };
}

const isLongRetention = (period) => {
  const p = parsePeriod(period);
  if (!p) return false;
  if (p.kind === '영구' || p.kind === '준영구') return true;
  return p.kind === '년' && p.n >= 30;
};

const legalKind = (judge) => {
  const j = String(judge || '');
  if (j.startsWith('법정 최소 미달')) return '미달';
  if (j === '법정 최소와 같음') return '같음';
  if (j.startsWith('법정 최소보다 김')) return '이상';
  if (j.startsWith('법정 최소 기준 없음')) return '기준 없음';
  return '미확인';
};

// 판정 행의 근거에 병기할 조문 — 이관 일정(transfer.js)이 실제로 적용한 조문 + notes 가 인용한 조문
const NOTE_CITE_RE = /(부칙|시행령|법)\s*(제\d+조(?:의\d+)?\s*[①-⑳]?)/g;
const appliedArticles = (t) => {
  const out = Array.isArray(t.articles) ? [...t.articles] : [];
  for (const n of (t.notes || [])) {
    for (const m of String(n).matchAll(NOTE_CITE_RE)) {
      const s = `${m[1]} ${m[2].replace(/\s+/g, '')}`;
      if (!out.includes(s)) out.push(s);
    }
  }
  return out;
};
const basisWithArticles = (text, t) => {
  const arts = appliedArticles(t);
  return arts.length ? `${text}. 근거: ${arts.join('·')}` : text;
};

// ── 한 건 판정 ───────────────────────────────────────────────────────────
export function judgeRow(raw, opts = {}) {
  const today = opts.today || todayKST();
  const minima = Array.isArray(opts.minima) ? opts.minima : [];
  const name = String(raw.name ?? raw.단위과제명 ?? '').trim();
  const retention = String(raw.retention ?? raw.period ?? '').trim();
  const endRaw = raw.end_year ?? raw.year ?? '';
  const endYear = Number(String(endRaw).replace(/[^\d]/g, ''));
  const form = /비전자|종이|서면|비전/.test(String(raw.form || '')) ? '비전자' : '전자';
  const org = String(raw.org || '').includes('미설치') ? '미설치' : '기록관';
  const classified = !!raw.classified;
  const bucket = bucketOf(retention);
  // 분류 점수(선택) — 주어지고 기준 미만이면 사람 검토를 표시한다(판정 자체는 그대로 낸다).
  const scoreRaw = raw.score ?? raw.점수 ?? '';
  const scoreNum = Number(String(scoreRaw).replace(/[^\d.]/g, ''));
  const score = String(scoreRaw).trim() !== '' && Number.isFinite(scoreNum) ? scoreNum : null;
  const needsHumanReview = score != null && score < MIN_SCORE;

  const base = { name, retention, bucket, end_year: Number.isFinite(endYear) && endYear ? endYear : null, form, org, classified,
    score, needsHumanReview, reviewNote: needsHumanReview ? REVIEW_NOTE : '' };
  const fail = (basis) => ({ ...base, disposition: '보류', actionYear: null, basis, check: '', due: '', dueState: '', overdue: false, legal: null, legalKind: '미확인' });

  if (!name) return fail('기록물명(단위과제명)을 적어 주세요');
  if (!base.end_year || base.end_year < 1900 || base.end_year > 2100) return fail('생산연도를 1900~2100 사이로 적어 주세요 — 기산일의 기준입니다');
  if (!parsePeriod(retention)) return fail(`보존기간 '${retention || '(비어 있음)'}'을 읽지 못했습니다 — 영구·준영구·30년·10년·5년·3년·1년으로 적어 주세요`);

  // 법정 최소 대조 — 기록 이름으로 51종 기준과 맞춰 본다
  let legal = null;
  if (minima.length) {
    const one = compareMinimum([{ name, period: retention }], minima)[0];
    if (one) {
      legal = {
        judge: one.judge, kind: legalKind(one.judge),
        per: one.best ? one.best.per : '', law: one.best ? one.best.law : '',
        art: one.best ? one.best.art : '', what: one.best ? one.best.what : '',
        via: one.via,
      };
    }
  }
  const legalMiss = legal && legal.kind === '미달';

  const t = transferSchedule({ end_year: base.end_year, form, retention, org, classified, basis_date: today });
  const due = t.office.applied;
  const overdue = due < today;

  const row = { ...base, due, dueState: t.office.state, overdue, legal, legalKind: legal ? legal.kind : '미확인', actionYear: null, basis: '', check: '' };

  if (legalMiss) {
    return {
      ...row, disposition: '보류', actionYear: null, check: '법정 최소 미달',
      basis: `법정 최소 ${legal.per}(${legal.law} ${legal.art}) · 기준표는 ${retention} — 기준표를 먼저 고친 뒤 판정해야 합니다`,
    };
  }
  // 비밀기록물 — 보존기간 길이와 무관하게 보류한다. 보호기간이 끝나기 전에는(보존기간 말일 < 보호기간 말일)
  // 평가심의·폐기로 넘길 수 없고, 이관도 비밀 전용 장비에서 확인해야 하므로 도구가 확정하지 않는다.
  if (classified) {
    return {
      ...row, disposition: '보류', actionYear: null, check: '비밀기록물',
      basis: isLongRetention(retention)
        ? '비밀기록물 — 비밀 전용 장비에서 보호기간과 보존기간 말일을 맞춰 확인해야 합니다(부칙 제19조). 영구 이관 연도도 부칙 제19조(제17조①과 같음)를 따릅니다'
        : `비밀기록물 — 보호기간이 끝나기 전에는 ${retention}이 만료되어도 평가심의·폐기로 넘길 수 없습니다. 보존기간 말일이 보호기간 말일보다 앞서지 않는지 비밀 전용 장비에서 확인한 뒤 판정합니다(부칙 제19조·비밀기록물 관리 실무 지침)`,
    };
  }

  if (isLongRetention(retention)) {
    const year = t.permanent.year ?? null;
    if (retention.startsWith('영구')) {
      return { ...row, disposition: '이관', actionYear: year, check: overdue ? '처리과 기한 지남' : '', basis: basisWithArticles(`영구 — ${year}년까지 영구기록물관리기관으로 이관(종료연도+6)`, t) };
    }
    // 경과조치(부칙 제17조①)로 일정이 확정된 기록물은 그 연도가 2027년 이후여도 이관이다.
    //   판단 근거는 transfer.js 가 실제로 적용한 조문(t.articles)이다 — 연도 숫자로 자르면
    //   종료연도 2016~2020의 30년·준영구(이관 연도 2027~2031)가 '개정 시행령 확인' 보류로 잘못 떨어진다.
    //   2027. 4. 14. 시행 법 제19조③ 개정은 새로 이관 대상이 되는 기록물의 범위를 바꾸는 것이지,
    //   부칙 제17조①로 이미 기한이 고정된 기록물을 보류로 되돌리지 않는다.
    const legacySchedule = Array.isArray(t.articles) && t.articles.includes('부칙 제17조①');
    if (year != null && (legacySchedule || year < 2027)) {
      return { ...row, disposition: '이관', actionYear: year, check: overdue ? '처리과 기한 지남' : '', basis: basisWithArticles(`${retention} — 종전 규정으로 ${year}년 영구기록물관리기관 이관(종료연도+11${legacySchedule ? ' · 부칙 제17조① 경과조치로 일정 확정' : ''})`, t) };
    }
    return {
      ...row, disposition: '보류', actionYear: year, check: '개정 시행령 확인',
      basis: `${retention} — 2027. 4. 14. 법 제19조③ 개정으로 이관 대상이 '영구 분류 기록물 + 시행령이 정하는 기록물'로 바뀝니다. 개정 시행령을 확인한 뒤 확정(${year}년 예정)`,
    };
  }

  const exp = expiryOf(base.end_year, retention);
  return {
    ...row, disposition: '평가심의', actionYear: exp ? exp.year : null,
    check: overdue ? '처리과 기한 지남' : '',
    basis: `${retention} — ${exp ? exp.date.slice(0, 4) : '?'}년 말 보존기간 만료, 평가심의로 폐기 또는 보존 재책정(법 제27조①·시행령 제43조①)`,
  };
}

// ── 요약(보존기간별 표 + 합계 + 확인할 것) ────────────────────────────────
//   판정이 끝난 행들만 받는다. 일괄 판정(judgeBatch)과 처분 일정 시뮬레이터(schedule.js)가 같이 쓴다.
export function summarize(rowsIn) {
  const rows = Array.isArray(rowsIn) ? rowsIn : [];
  const buckets = [];
  const seen = new Map();
  for (const b of PERIOD_BUCKETS) seen.set(b, { bucket: b, 이관: 0, 평가심의: 0, 보류: 0, 계: 0 });
  for (const r of rows) {
    if (!seen.has(r.bucket)) seen.set(r.bucket, { bucket: r.bucket, 이관: 0, 평가심의: 0, 보류: 0, 계: 0 });
    const line = seen.get(r.bucket);
    line[r.disposition] += 1;
    line.계 += 1;
  }
  const order = [...seen.values()].sort((a, b) => {
    const ra = rankOf(a.bucket);
    const rb = rankOf(b.bucket);
    const sa = ra ?? (a.bucket === '기간 미확인' ? -1 : 0);
    const sb = rb ?? (b.bucket === '기간 미확인' ? -1 : 0);
    return sb - sa;
  });
  for (const line of order) if (line.계) buckets.push(line);

  const totals = { 이관: 0, 평가심의: 0, 보류: 0, 계: rows.length };
  for (const r of rows) totals[r.disposition] += 1;

  return {
    buckets,
    totals,
    flags: {
      overdue: rows.filter((r) => r.overdue).length,
      legalMiss: rows.filter((r) => r.legalKind === '미달').length,
      needsCheck: rows.filter((r) => r.disposition === '보류' && r.check !== '법정 최소 미달').length,
      unreadable: rows.filter((r) => r.bucket === '기간 미확인').length,
    },
  };
}

// ── 여러 건 판정 + 요약 ──────────────────────────────────────────────────
export function judgeBatch(rowsIn, opts = {}) {
  const today = opts.today || todayKST();
  const minima = Array.isArray(opts.minima) ? opts.minima : [];
  const rows = (Array.isArray(rowsIn) ? rowsIn : []).slice(0, MAX_ROWS)
    .map((r, k) => ({ no: k + 1, ...judgeRow(r || {}, { today, minima }) }));
  const sum = summarize(rows);
  return { today, rows, buckets: sum.buckets, totals: sum.totals, flags: sum.flags,
    needsHumanReview: rows.filter((r) => r.needsHumanReview).length };
}

// ── 내보내기: CSV ────────────────────────────────────────────────────────
const CSV_HEAD = ['연번', '기록물명', '보존기간', '생산연도', '형태', '기관', '처리과 이관기한', '판정', '판정 연도', '판정 사유', '법정 최소 대조'];

const csvCell = (v) => {
  const s = String(v == null ? '' : v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCSV(result) {
  const lines = [CSV_HEAD.map(csvCell).join(',')];
  for (const r of result.rows) {
    lines.push([
      r.no, r.name, r.retention, r.end_year || '', r.form, r.org === '미설치' ? '기록관 미설치' : '기록관',
      r.due || '', r.disposition, r.actionYear || '', r.basis,
      r.legal ? `${r.legalKind}${r.legal.per ? ` (${r.legal.per} ${r.legal.law} ${r.legal.art})` : ''}` : '',
    ].map(csvCell).join(','));
  }
  lines.push('');
  lines.push(['합계', '', '', '', '', '', '', `이관 ${result.totals.이관} · 평가심의 ${result.totals.평가심의} · 보류 ${result.totals.보류}`, '', '', ''].map(csvCell).join(','));
  return lines.join('\r\n');
}

// ── 내보내기: 공문서(.doc — Word가 여는 HTML) ────────────────────────────
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function toDocHTML(result, opts = {}) {
  const title = opts.title || '기록물 보존기간·폐기·이관 판정 결과';
  const org = opts.org || '○○기관';
  const writer = opts.writer || '기록관리 담당자';
  const date = opts.date || result.today;
  const memo = [
    `법정 최소 미달 ${result.flags.legalMiss}건`,
    `처리과 이관기한 지남 ${result.flags.overdue}건`,
    `확인 필요 ${result.flags.needsCheck}건`,
  ].join(' · ');

  // 처분 일정 시뮬레이터 내려받기면 연도별 도래 표를 앞에 둔다(일괄 판정 문서는 그대로).
  const plan = opts.plan && Array.isArray(opts.plan.rows) && opts.plan.rows.length ? opts.plan : null;
  const noSummary = plan ? '3' : '2';
  const noDetail = plan ? '4' : '3';
  const noNotes = plan ? '5' : '4';
  const planHTML = plan
    ? `<h2>2. 연도별 처분 도래</h2>
<p>○ 기준: ${esc(String(plan.base_year))}년 1월 1일 · 단위과제 ${esc(String(plan.unit_tasks || 0))}개 × 생산연도 ${esc(String(plan.from_year))}~${esc(String(plan.to_year))}년 = ${plan.sample}철</p>
<table>
<thead><tr><th>연도</th><th>처리과 → 기록관</th><th>보존기간 만료</th><th>영구 이관</th><th>확인 필요</th><th>계</th></tr></thead>
<tbody>${plan.rows.map((y) => `<tr><td class="c">${esc(String(y.year))}</td><td class="c">${y.transfer}</td><td class="c">${y.expire}</td><td class="c">${y.perm}</td><td class="c">${y.hold}</td><td class="c">${y.total}</td></tr>`).join('')}
</tbody></table>
<p class="small">기준 연도 이전 도래 ${plan.past}건 · 표시 기간 이후 ${plan.beyond}건 · 연도 미정 ${plan.undated}건 — 한 건이 이관·만료 두 기한을 함께 가질 수 있어 줄 합은 건수보다 큽니다.</p>`
    : '';

  const summary = result.buckets.map((b) => `<tr><td class="c">${esc(b.bucket)}</td><td class="c">${b.이관}</td><td class="c">${b.평가심의}</td><td class="c">${b.보류}</td><td class="c">${b.계}</td></tr>`).join('');
  const detail = result.rows.map((r) => [
    `<tr><td class="c">${r.no}</td><td>${esc(r.name)}</td><td class="c">${esc(r.retention)}</td>`,
    `<td class="c">${r.end_year || ''}</td><td class="c">${esc(r.form)}</td>`,
    `<td class="c"><b>${esc(r.disposition)}</b>${r.check ? `<br><span class="tag">${esc(r.check)}</span>` : ''}</td>`,
    `<td class="c">${r.actionYear ? `${r.actionYear}년` : '—'}</td><td>${esc(r.basis)}</td></tr>`,
  ].join('')).join('');

  const notes = [];
  if (result.flags.legalMiss) notes.push(`법정 최소 미달 ${result.flags.legalMiss}건 — 기관 기록관리기준표를 법정 기간 이상으로 먼저 고친 뒤 다시 판정합니다.`);
  if (result.flags.overdue) notes.push(`처리과 → 기록관 이관 기한이 지난 철 ${result.flags.overdue}건 — 별지 제1호의2(이관 기간 연장·일정 연기 목록)로 정리합니다.`);
  if (result.flags.needsCheck) notes.push(`개정 시행령·비밀기록물 등 확인할 것 ${result.flags.needsCheck}건 — 담당자가 근거를 확인한 뒤 확정합니다.`);
  const lowScore = (result.rows || []).filter((r) => r.needsHumanReview).length;
  if (lowScore) notes.push(`분류 점수 ${MIN_SCORE} 미만 ${lowScore}건 — 제목만 보고 고른 단위과제라 자동 판정을 확정하지 말고 처리과·기록관이 단위과제·보존기간을 확인합니다(HITL).`);
  notes.push('이 문서는 archive-bm-tools 체험 페이지가 브라우저 안에서 만든 초안입니다. 폐기·이관 집행과 최종 판단은 담당자가 합니다.');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ko">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page{size:A4;margin:20mm 20mm 18mm 20mm}
body{font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:10.5pt;line-height:1.55;color:#111}
h1{font-size:17pt;text-align:center;letter-spacing:.04em;margin:0 0 4pt}
.meta{text-align:center;font-size:9pt;color:#444;margin:0 0 14pt}
h2{font-size:11.5pt;margin:14pt 0 6pt;padding-bottom:3pt;border-bottom:1pt solid #333}
p{margin:0 0 4pt}
table{border-collapse:collapse;width:100%;margin:4pt 0 8pt}
th,td{border:.5pt solid #666;padding:4pt 5pt;font-size:9.5pt;vertical-align:top}
th{background:#eee;font-weight:700;text-align:center;white-space:nowrap}
td.c{text-align:center;white-space:nowrap}
.tag{font-size:8pt;color:#b8321c}
.small{font-size:8.5pt;color:#555}
.sign{width:100%;margin-top:10pt}
.sign td{text-align:center;height:34pt}
</style>
</head>
<body>
<h1>${esc(title)}</h1>
<p class="meta">${esc(org)} · ${esc(date)}</p>

<h2>1. 판정 개요</h2>
<p>○ 대상: ${result.totals.계}건 (${plan ? '처분 일정 시뮬레이터가 추린 표' : '브라우저에서 입력한 표'})</p>
<p>○ 판정: 이관 ${result.totals.이관}건 · 평가심의 ${result.totals.평가심의}건 · 보류 ${result.totals.보류}건</p>
<p>○ 확인할 것: ${esc(memo)}</p>
<p>○ 근거: 공공기록물 관리에 관한 법률 시행령(대통령령 제36607호, 2026. 8. 25. 시행) 제26조③·제31조·제32조, 부칙 제16조①·제17조①, 같은 법 제19조③(2027. 4. 14. 시행)</p>
${planHTML}

<h2>${noSummary}. 보존기간별 판정 요약</h2>
<table>
<thead><tr><th>보존기간</th><th>이관</th><th>평가심의</th><th>보류</th><th>계</th></tr></thead>
<tbody>${summary}
<tr><th>계</th><th>${result.totals.이관}</th><th>${result.totals.평가심의}</th><th>${result.totals.보류}</th><th>${result.totals.계}</th></tr></tbody>
</table>

<h2>${noDetail}. 기록물별 판정</h2>
<table>
<thead><tr><th>연번</th><th>기록물명</th><th>보존기간</th><th>생산연도</th><th>형태</th><th>판정</th><th>판정 연도</th><th>판정 사유</th></tr></thead>
<tbody>${detail}</tbody>
</table>

<h2>${noNotes}. 확인할 사항</h2>
${notes.map((n) => `<p>○ ${esc(n)}</p>`).join('\n')}

<table class="sign"><tr><th>작성</th><th>검토</th><th>결재</th></tr><tr><td>${esc(writer)}</td><td></td><td></td></tr></table>
<p class="small">산출 도구: archive-bm-tools records-skills · 체험 페이지 #demo · 데이터 기준일 2026-11-21</p>
</body>
</html>`;
}

// ── 붙여넣기 읽기: 탭·쉼표·세미콜론으로 나눈 줄 ──────────────────────────
//   첫 줄이 머리글이면 건너뛴다. 순서: 기록물명, 보존기간, 생산연도, [형태], [기관]
export function parseRows(text) {
  const out = [];
  const lines = String(text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  for (const line of lines) {
    const cells = line.split(/\t|,|;|\s{2,}/).map((s) => s.trim()).filter((s, i, a) => !(s === '' && i === a.length - 1));
    if (cells.length < 2) continue;
    if (out.length === 0 && /기록물명|단위과제|보존기간/.test(cells[0]) && !/\d/.test(cells[1])) continue; // 머리글
    const [name, retention, year, form, org] = cells;
    out.push({
      name: name || '', retention: retention || '', end_year: year || '',
      form: /비전자|종이|서면/.test(form || '') ? '비전자' : '전자',
      org: /미설치/.test(org || '') ? '미설치' : '기록관',
    });
  }
  return out.slice(0, MAX_ROWS);
}
