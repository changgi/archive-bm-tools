// 다기관·연도별 처분 추이 — 「기관공통 단위과제 준칙」 과제를 기관유형별로 생산연도 창에 걸쳐 판정해
//   해마다 이관·폐기·보류가 몇 철씩 도래하는지 세고, 비율 비교표(CSV)와 A4 평가심의 요약 리포트(.doc)로 묶는다.
//   판정은 batch.js judgeRow 하나만 쓴다(그 안에서 transfer.js·rules.js가 돈다) — 여기서 다시 판정하지 않는다.
//   import 문은 빌드 때 걷어 내고 페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   세는 뜻
//     이관 — 영구·준영구·30년 이상이 영구기록물관리기관으로 가는 해(판정 연도)
//     폐기 — 30년 미만이 보존기간을 마치고 평가심의로 가는 해(폐기 또는 보존기간 재책정, 법 제27조①·시행령 제43조①)
//     보류 — 지금 결론을 낼 수 없는 철(개정 시행령 확인·법정 최소 미달·비밀기록물·기간 미확인)
//   한 철은 한 해에 한 번만 센다(처분은 하나) — 5번 탭의 '도래'(한 철이 이관·만료 두 기한)와 다른 점이다.
//   기관유형은 준칙 CSV의 기관유형 6종 그대로다(중앙행정기관·지방자치단체·공공기관·교육(행정)기관·대학·학교).
import { judgeRow } from './batch.js';

// 준칙 CSV의 기관유형 6종 — key는 CSV 값 그대로, short는 좁은 화면·문서의 열 이름
export const TREND_TYPES = [
  { key: '중앙행정기관', label: '중앙행정기관', short: '중앙부처' },
  { key: '지방자치단체', label: '지방자치단체', short: '지자체' },
  { key: '공공기관', label: '공공기관', short: '공공기관' },
  { key: '교육(행정)기관', label: '교육(행정)기관', short: '교육청' },
  { key: '대학', label: '대학', short: '대학' },
  { key: '학교', label: '학교', short: '학교' },
];

// 처음 열었을 때 비교하는 세 유형 — 나머지는 눌러서 더한다
export const TREND_DEFAULT_TYPES = ['중앙행정기관', '지방자치단체', '공공기관'];

// 표시 기간(기준 연도부터)과 생산연도 창 한도
export const TREND_HORIZON = 10;
export const TREND_MAX_SPAN = 12;

// 세는 세 가지 — 순서가 곧 표의 열 순서다
export const TREND_SERIES = [
  ['transfer', '이관'],
  ['expire', '폐기'],
  ['hold', '보류'],
];

// 문서 6장에 그대로 쓰는 조문 — 화면·문서가 같은 문장을 쓴다.
export const TREND_LAWS = [
  { law: '공공기록물법', art: '제19조③', text: '영구기록물관리기관으로 이관하는 기록물의 범위와 이관 시기는 대통령령으로 정한다(2027. 4. 14. 시행).' },
  { law: '공공기록물법', art: '제27조①', text: '보존기간이 경과한 기록물은 대통령령으로 정하는 절차와 방법에 따라 평가하여 폐기 또는 보존기간 재책정을 결정한다.' },
  { law: '공공기록물법 시행령', art: '제26조③', text: '처리과는 보존기간이 끝난 기록물을 기산일(종료 다음 해 1월 1일)부터 정해진 기한 안에 기록관으로 이관한다.' },
  { law: '공공기록물법 시행령', art: '제43조①', text: '기록관은 보존기간이 경과한 기록물의 평가심의회 심의를 거쳐 폐기 또는 보존기간 재책정을 결정한다.' },
  { law: '공공기록물법 부칙', art: '제17조①', text: '2027. 4. 14. 시행 전에 생산한 30년 보존 기록물은 종전 규정(종료연도+11)에 따라 영구기록물관리기관으로 이관한다.' },
  { law: '공공기록물법 시행규칙', art: '제31조', text: '보존기간 책정·평가·폐기 절차의 서식과 정수점검 기준을 정한다.' },
];

// ── 준칙 CSV 한 줄(배열)과 {name, retention} 객체를 모두 받는다 ─────────────────
const trendTypeOf = (row) => (Array.isArray(row) ? String(row[0] || '') : String((row && (row.type ?? row.기관유형)) || ''));
const trendUnitOf = (row) => (Array.isArray(row)
  ? { name: String(row[4] || '').trim(), retention: String(row[5] || '').trim() }
  : { name: String((row && (row.name ?? row.단위과제명)) || '').trim(), retention: String((row && (row.retention ?? row.period)) || '').trim() });

// 기관유형 목록 + 그 유형의 준칙 과제 수(화면의 칩이 쓴다)
export function trendTypeList(rowsIn) {
  const rows = Array.isArray(rowsIn) ? rowsIn : [];
  return TREND_TYPES.map((t) => ({ ...t, units: rows.filter((r) => trendTypeOf(r) === t.key).length }));
}

const trZero = () => ({ transfer: 0, expire: 0, hold: 0 });
const trSum = (line) => line.transfer + line.expire + line.hold;
const trTotal = (line) => ({ ...line, total: trSum(line) });
const trPctOf = (n, total) => (total ? Math.round((n / total) * 1000) / 10 : 0);
const trPctLine = (line) => ({ transfer: trPctOf(line.transfer, trSum(line)), expire: trPctOf(line.expire, trSum(line)), hold: trPctOf(line.hold, trSum(line)) });

// 판정 한 건 → [계열, 연도] — 연도를 읽지 못한 보류는 연도 미정으로 따로 센다.
export function trendOf(row) {
  const r = row || {};
  const y = Number(r.actionYear) || null;
  if (r.disposition === '이관' && y) return ['transfer', y];
  if (r.disposition === '평가심의' && y) return ['expire', y];
  if (r.disposition === '보류' && y) return ['hold', y];
  return ['undated', null];
}

// ── 본 계산 ──────────────────────────────────────────────────────────────
//   rowsIn: 준칙 CSV 행 배열, opts: {types, from_year, to_year, base_year, horizon, form, org, today, minima}
//   과제 하나 × 생산연도 하나 = 철 하나. 그 철을 judgeRow로 판정해 처분 연도에 넣는다.
export function trendRun(rowsIn, opts = {}) {
  const rows = Array.isArray(rowsIn) ? rowsIn : [];
  const wanted = (Array.isArray(opts.types) && opts.types.length ? opts.types : TREND_DEFAULT_TYPES)
    .filter((k) => TREND_TYPES.some((t) => t.key === k));
  const types = wanted.length ? [...new Set(wanted)] : TREND_DEFAULT_TYPES.slice();

  const base = Math.trunc(Number(opts.base_year)) || 2026;
  const horizon = Math.min(20, Math.max(3, Math.trunc(Number(opts.horizon)) || TREND_HORIZON));
  const last = base + horizon - 1;
  const fromIn = Math.trunc(Number(opts.from_year)) || base - 10;
  const toIn = Math.trunc(Number(opts.to_year)) || base - 1;
  const from = Math.min(fromIn, toIn);
  const toReq = Math.max(fromIn, toIn);
  const to = Math.min(toReq, from + TREND_MAX_SPAN - 1); // 생산연도 창은 12년까지 — 준칙 1,329과제 × 12년이 한 번에 도는 한도
  const form = /비전자|종이|서면|비전/.test(String(opts.form || '')) ? '비전자' : '전자';
  const org = String(opts.org || '').includes('미설치') ? '미설치' : '기록관';
  const today = String(opts.today || `${base}-01-01`).slice(0, 10);
  const minima = Array.isArray(opts.minima) ? opts.minima : [];

  // 전체 표시 기간 줄 — 기관유형별 줄을 여기에 더한다
  const years = [];
  for (let y = base; y <= last; y += 1) years.push({ year: y, ...trZero() });
  const at = new Map(years.map((line) => [line.year, line]));
  const past = trZero();
  const beyond = trZero();
  const undated = { ...trZero(), rows: 0 };
  const flags = { confirm: 0, legalMiss: 0, secret: 0, unreadable: 0, other: 0 };
  const byType = [];
  let records = 0;
  let unitTotal = 0;

  for (const key of types) {
    const unitRows = rows.filter((r) => trendTypeOf(r) === key);
    const units = unitRows.map(trendUnitOf).filter((u) => u.name && u.retention);
    const typeYears = years.map((line) => ({ year: line.year, ...trZero() }));
    const typeAt = new Map(typeYears.map((line) => [line.year, line]));
    const typePast = trZero();
    const typeBeyond = trZero();
    const typeUndated = { ...trZero(), rows: 0 };

    for (let y = from; y <= to; y += 1) {
      for (const u of units) {
        const judged = judgeRow({ name: u.name, retention: u.retention, end_year: y, form, org }, { today, minima });
        records += 1;
        if (judged.check === '개정 시행령 확인') flags.confirm += 1;
        else if (judged.check === '법정 최소 미달') flags.legalMiss += 1;
        else if (judged.check === '비밀기록물') flags.secret += 1;
        else if (judged.bucket === '기간 미확인') flags.unreadable += 1;
        else if (judged.disposition === '보류') flags.other += 1;

        const [kind, year] = trendOf(judged);
        if (kind === 'undated') {
          typeUndated.hold += 1;
          typeUndated.rows += 1;
          undated.hold += 1;
          undated.rows += 1;
          continue;
        }
        if (year < base) { typePast[kind] += 1; past[kind] += 1; }
        else if (year > last) { typeBeyond[kind] += 1; beyond[kind] += 1; }
        else { typeAt.get(year)[kind] += 1; at.get(year)[kind] += 1; }
      }
    }

    unitTotal += unitRows.length;
    const tTotals = trTotal(typeYears.reduce((a, l) => ({ transfer: a.transfer + l.transfer, expire: a.expire + l.expire, hold: a.hold + l.hold }), trZero()));
    // 유형별 연도 줄은 계를 붙여 둔다(문서 3번 표가 그대로 쓴다)
    const peak = typeYears.reduce((best, l) => (trTotal(l).total > trTotal(best).total ? l : best), typeYears[0]);
    byType.push({
      key,
      label: (TREND_TYPES.find((t) => t.key === key) || { label: key }).label,
      short: (TREND_TYPES.find((t) => t.key === key) || { short: key }).short,
      units: unitRows.length,
      used: units.length,
      records: units.length * (to - from + 1),
      years: typeYears.map((l) => trTotal(l)),
      totals: tTotals,
      pct: trPctLine(tTotals),
      past: trTotal(typePast),
      beyond: trTotal(typeBeyond),
      undated: typeUndated.rows,
      peak: { year: peak.year, total: trTotal(peak).total },
    });
  }

  const sumLine = years.reduce((a, l) => ({ transfer: a.transfer + l.transfer, expire: a.expire + l.expire, hold: a.hold + l.hold }), trZero());
  const totals = trTotal(sumLine);
  const peak = years.reduce((best, l) => (trTotal(l).total > trTotal(best).total ? l : best), years[0]);

  return {
    today, base_year: base, horizon, last_year: last,
    from_year: from, to_year: to, truncated: to < toReq,
    form, org,
    types: types.map((k) => (TREND_TYPES.find((t) => t.key === k) || { key: k, label: k, short: k })),
    years: years.map((l) => ({ ...trTotal(l), pct: trPctLine(l) })),
    totals,
    pct: trPctLine(totals),
    peak: { year: peak.year, total: trTotal(peak).total },
    by_type: byType,
    past: trTotal(past),
    beyond: trTotal(beyond),
    undated,
    flags,
    sample: { units: unitTotal, used: byType.reduce((a, t) => a + t.used, 0), records },
  };
}

// ── 내보내기: CSV (UTF-8 BOM은 페이지가 붙인다) ─────────────────────────────
const TREND_CSV_HEAD = ['기관유형', '연도', '이관', '이관 비율(%)', '폐기', '폐기 비율(%)', '보류', '보류 비율(%)', '계'];

const trCell = (v) => {
  const s = String(v == null ? '' : v);
  return /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const trNum = (n) => String(Number(n) || 0);

function csvLine(typeLabel, year, line) {
  const p = trPctLine(line);
  return [typeLabel, year, trNum(line.transfer), p.transfer, trNum(line.expire), p.expire,
    trNum(line.hold), p.hold, trNum(trSum(line))].map(trCell).join(',');
}

export function trendCSV(res) {
  const lines = [TREND_CSV_HEAD.map(trCell).join(',')];
  for (const t of res.by_type) {
    for (const l of t.years) lines.push(csvLine(t.label, l.year, l));
    lines.push(csvLine(t.label, '유형 합계', t.totals));
  }
  lines.push('');
  for (const l of res.years) lines.push(csvLine('전체 합계', l.year, l));
  lines.push(csvLine('전체 합계', '합계', res.totals));
  lines.push('');
  const extra = [
    ['기준 연도 이전 도래', res.past],
    ['표시 기간 이후 도래', res.beyond],
    ['연도 미정(보류)', { ...res.undated }],
  ];
  for (const [label, line] of extra) lines.push(csvLine('전체 합계', label, line));
  lines.push('');
  lines.push(['구분', '값'].map(trCell).join(','));
  lines.push(['기준 연도', `${res.base_year}년`].map(trCell).join(','));
  lines.push(['표시 기간', `${res.base_year}~${res.last_year}년`].map(trCell).join(','));
  lines.push(['생산연도 창', `${res.from_year}~${res.to_year}년`].map(trCell).join(','));
  lines.push(['형태·기관', `${res.form} · ${res.org === '미설치' ? '기록관 미설치' : '기록관'}`].map(trCell).join(','));
  lines.push(['기관유형', res.types.map((t) => t.label).join(' · ')].map(trCell).join(','));
  lines.push(['준칙 과제(표본)', `${res.sample.used}/${res.sample.units}`].map(trCell).join(','));
  lines.push(['철(표본)', `${res.sample.records}`].map(trCell).join(','));
  lines.push(['판정 엔진', 'mcp/lib/batch.js judgeRow · 법령 기준일 2026-11-21'].map(trCell).join(','));
  return lines.join('\r\n');
}

// ── 내보내기: A4 평가심의 요약 리포트(.doc — Word가 여는 HTML) ────────────────
const trEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const trFmt = (n) => String(Number(n) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const trPct = (n) => `${n}%`;

export function trendDocHTML(resIn, opts = {}) {
  const r = resIn && Array.isArray(resIn.years) ? resIn : trendRun((resIn && resIn.input) || resIn || {}, opts);
  const no = opts.no || r.no || `처분추이-${r.base_year}-1`;
  const orgName = opts.orgName || '○○기관';
  const dept = opts.dept || '기록관';
  const writer = opts.writer || '기록관리 담당자';
  const date = opts.date || r.today;
  const types = r.by_type;

  const info = [
    ['문서번호', no],
    ['기관명', orgName],
    ['작성부서', dept],
    ['작성일', date],
    ['작성자', writer],
    ['기관 유형', types.map((t) => t.label).join(' · ')],
    ['기준 연도', `${r.base_year}년`],
    ['표시 기간', `${r.base_year}~${r.last_year}년 (${r.horizon}년)`],
    ['생산연도 창', `${r.from_year}~${r.to_year}년${r.truncated ? ' (12년 한도로 줄임)' : ''}`],
    ['형태 · 기관', `${r.form} · ${r.org === '미설치' ? '기록관 미설치' : '기록관'}`],
    ['표본', `준칙 ${r.sample.used}/${trFmt(r.sample.units)}과제 × ${r.to_year - r.from_year + 1}년 = ${trFmt(r.sample.records)}철`],
    ['판정 기준일', `${r.today} (KST)`],
  ].map(([k, v]) => `<tr><th>${k}</th><td>${trEsc(v) || '&nbsp;'}</td></tr>`).join('');

  const cmp = types.map((t) => `<tr><th>${trEsc(t.label)}</th><td class="c">${trFmt(t.units)}</td><td class="c">${trFmt(t.records)}</td>` +
    `<td class="c">${trFmt(t.totals.transfer)}</td><td class="c">${trPct(t.pct.transfer)}</td>` +
    `<td class="c">${trFmt(t.totals.expire)}</td><td class="c">${trPct(t.pct.expire)}</td>` +
    `<td class="c">${trFmt(t.totals.hold)}</td><td class="c">${trPct(t.pct.hold)}</td></tr>`).join('');

  const yearly = r.years.map((l) => `<tr${l.year === r.base_year ? ' class="pick"' : ''}><td class="c"><b>${l.year}</b></td>` +
    `<td class="c">${trFmt(l.transfer)}</td><td class="c">${trPct(l.pct.transfer)}</td>` +
    `<td class="c">${trFmt(l.expire)}</td><td class="c">${trPct(l.pct.expire)}</td>` +
    `<td class="c">${trFmt(l.hold)}</td><td class="c">${trPct(l.pct.hold)}</td>` +
    `<td class="c"><b>${trFmt(l.total)}</b></td></tr>`).join('');

  const matrix = types.length
    ? `<table style="table-layout:fixed">
<colgroup><col style="width:22mm">${types.map(() => '<col>').join('')}<col style="width:18mm"></colgroup>
<thead><tr><th>연도</th>${types.map((t) => `<th>${trEsc(t.short)}</th>`).join('')}<th>합계</th></tr></thead>
<tbody>${r.years.map((l) => `<tr><td class="c"><b>${l.year}</b></td>${types.map((t) => {
    const line = t.years.find((x) => x.year === l.year) || { total: 0 };
    return `<td class="c">${trFmt(line.total)}</td>`;
  }).join('')}<td class="c"><b>${trFmt(l.total)}</b></td></tr>`).join('')}
<tr class="tot"><td class="c">합계</td>${types.map((t) => `<td class="c">${trFmt(t.totals.total)}</td>`).join('')}<td class="c">${trFmt(r.totals.total)}</td></tr>
</tbody></table>
<p class="small">칸은 그 해에 처분(이관·폐기·보류)이 도래하는 철 수입니다. 연도별 이관·폐기·보류의 갈래와 비율은 위 3번 표에 있습니다.</p>`
    : '<p>고른 기관 유형이 없습니다.</p>';

  const notes = [];
  notes.push(`표시 기간 ${r.base_year}~${r.last_year}년에 이관 ${trFmt(r.totals.transfer)}철(${trPct(r.pct.transfer)}) · 폐기 ${trFmt(r.totals.expire)}철(${trPct(r.pct.expire)}) · 보류 ${trFmt(r.totals.hold)}철(${trPct(r.pct.hold)})입니다.`);
  if (r.peak.total) notes.push(`가장 많이 몰리는 해는 ${r.peak.year}년(${trFmt(r.peak.total)}철)입니다 — 그 해 심의·이관 인력과 서고 공간을 먼저 봅니다.`);
  if (r.past.total) notes.push(`기준 연도(${r.base_year}년) 이전에 이미 도래한 철이 ${trFmt(r.past.total)}철 있습니다(이관 ${trFmt(r.past.transfer)} · 폐기 ${trFmt(r.past.expire)} · 보류 ${trFmt(r.past.hold)}) — 처리과 이관기한이 지난 철은 별지 제1호의2로 정리합니다.`);
  if (r.beyond.total) notes.push(`표시 기간 뒤(${r.last_year + 1}년 이후)에 도래하는 철이 ${trFmt(r.beyond.total)}철 있습니다 — 다음 계획서에서 이어 봅니다.`);
  if (r.undated.rows) notes.push(`처분 연도를 읽지 못한 보류가 ${trFmt(r.undated.rows)}철 있습니다(법정 최소 미달·기간 미확인·비밀기록물). 근거를 확인하기 전에는 연도를 확정하지 않습니다.`);
  if (r.flags.confirm) notes.push(`개정 시행령 확인이 필요한 보류 ${trFmt(r.flags.confirm)}철 — 2027. 4. 14. 시행 법 제19조③의 개정 시행령을 확인한 뒤 확정합니다(준영구·30년).`);
  if (r.flags.legalMiss) notes.push(`법정 최소 미달 ${trFmt(r.flags.legalMiss)}철 — 기관 기록관리기준표를 법정 기간 이상으로 먼저 고친 뒤 다시 판정합니다.`);
  if (r.flags.unreadable) notes.push(`보존기간을 읽지 못한 철 ${trFmt(r.flags.unreadable)}철 — 영구·준영구·30년·10년·5년·3년·1년으로 기준표를 정리합니다.`);
  if (r.truncated) notes.push(`생산연도 창은 한 번에 12년까지 계산합니다 — 더 넓히려면 창을 나눠 두 번 돌리세요.`);
  notes.push('이 리포트는 준칙(기관공통 단위과제) 과제를 그 기관 유형의 기준표로 놓고 센 추정입니다. 실제 기관의 보유량·처분 실적과는 다를 수 있으니, 기관 기록관리기준표와 보유현황으로 다시 대조하세요.');
  notes.push('처분·이관 집행과 심의회 의결은 언제나 담당자와 심의회가 합니다. 이 문서는 그 판단을 돕는 요약입니다.');

  const laws = TREND_LAWS.map((x, i) => `<p class="law">${i + 1}. ${trEsc(x.law)} ${trEsc(x.art)} — ${trEsc(x.text)}</p>`).join('');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ko">
<head>
<meta charset="utf-8">
<title>기록물 처분 연도별 추이 및 평가심의 요약 리포트 ${trEsc(no)}</title>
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
table.info th{width:28mm;text-align:left;white-space:normal}
table.info td{font-weight:600}
table.cmp th{width:34mm;text-align:left;white-space:normal;background:#eee}
table.cmp td:first-of-type{font-weight:700}
tr.pick th,tr.pick td{background:#fdf3f0}
.tr{background:#f2f2f2;font-weight:700}
p.law{font-size:8.5pt;color:#222;margin:0 0 2pt;text-indent:-9pt;padding-left:9pt;line-height:1.45}
/* 인쇄·Word에서 표 앞 제목이 떨어지지 않고, 표가 한 줄만 넘어가지 않게 */
h2{page-break-after:avoid}
table{page-break-inside:avoid}
tr{page-break-inside:avoid}
.small{font-size:8pt;color:#555;line-height:1.45}
.tot{background:#f2f2f2;font-weight:700}
table.sign th,table.sign td{height:12mm}
table.sign td{text-align:center}
.foot{margin-top:8pt;border-top:.5pt solid #999;padding-top:4pt}
</style>
</head>
<body>
<p class="org">${trEsc(orgName)}</p>
<h1>기록물 처분 연도별 추이 및 평가심의 요약 리포트</h1>
<p class="sub2">${trEsc(no)} · ${trEsc(dept)} · ${r.base_year}~${r.last_year}년</p>

<table class="info"><tbody>${info}</tbody></table>

<h2>1. 기관 유형별 비교</h2>
<table>
<thead><tr><th>기관 유형</th><th>준칙 과제</th><th>철(표본)</th><th>이관</th><th>이관 비율</th><th>폐기</th><th>폐기 비율</th><th>보류</th><th>보류 비율</th></tr></thead>
<tbody>${cmp}
<tr class="tot"><td class="c">합계</td><td class="c">${trFmt(r.sample.units)}</td><td class="c">${trFmt(r.sample.records)}</td><td class="c">${trFmt(r.totals.transfer)}</td><td class="c">${trPct(r.pct.transfer)}</td><td class="c">${trFmt(r.totals.expire)}</td><td class="c">${trPct(r.pct.expire)}</td><td class="c">${trFmt(r.totals.hold)}</td><td class="c">${trPct(r.pct.hold)}</td></tr>
</tbody></table>
<p class="small">‘폐기’는 보존기간 만료로 평가심의에 가는 철(폐기 또는 보존기간 재책정)입니다. 비율은 그 유형의 표시 기간 도래 철 가운데 몫입니다.</p>

<h2>2. 연도별 처분 추이 (${r.base_year}~${r.last_year})</h2>
<table>
<thead><tr><th>연도</th><th>이관</th><th>이관 비율</th><th>폐기</th><th>폐기 비율</th><th>보류</th><th>보류 비율</th><th>계</th></tr></thead>
<tbody>${yearly}
<tr class="tot"><td class="c">합계</td><td class="c">${trFmt(r.totals.transfer)}</td><td class="c">${trPct(r.pct.transfer)}</td><td class="c">${trFmt(r.totals.expire)}</td><td class="c">${trPct(r.pct.expire)}</td><td class="c">${trFmt(r.totals.hold)}</td><td class="c">${trPct(r.pct.hold)}</td><td class="c">${trFmt(r.totals.total)}</td></tr>
</tbody></table>

<h2>3. 기관 유형 × 연도 (도래 철 수)</h2>
${matrix}

<h2>4. 확인할 것 · 읽는 법</h2>
${notes.map((n) => `<p>○ ${trEsc(n)}</p>`).join('\n')}

<h2>5. 법령 근거</h2>
${laws}

<h2>6. 결재란</h2>
<table class="sign">
<thead><tr><th style="width:22mm">구분</th><th style="width:40mm">직위</th><th style="width:42mm">성명</th><th>서명</th><th style="width:30mm">일자</th></tr></thead>
<tbody>
<tr><td>작성</td><td>${trEsc(dept)} 담당</td><td>${trEsc(writer)}</td><td></td><td></td></tr>
<tr><td>검토</td><td>기록관장</td><td></td><td></td><td></td></tr>
<tr><td>결재</td><td>기관장</td><td></td><td></td><td></td></tr>
</tbody>
</table>

<div class="foot">
<p class="small">붙임: 1. 연도별 추이 비교표 CSV 1부 2. 기관 기록관리기준표 사본 1부 3. 처분 일정·평가심의 안건서 1부(해당 시)</p>
<p class="small">산출 도구: archive-bm-tools records-skills · 체험 페이지 #demo · 판정 엔진 mcp/lib/batch.js · 추이 집계 mcp/lib/trend.js · 법령 기준일 2026-11-21 · 이 문서는 브라우저 안에서만 만들어졌습니다(외부 전송 0바이트).</p>
</div>
</body>
</html>`;
}

export function trendFileName(res) {
  const r = res || {};
  return `기록물_처분추이_평가심의요약리포트_${r.base_year || 2026}-${r.last_year || 2035}.doc`;
}

export function trendCSVName(res) {
  const r = res || {};
  return `기록물_처분추이_비교표_${r.base_year || 2026}-${r.last_year || 2035}.csv`;
}
