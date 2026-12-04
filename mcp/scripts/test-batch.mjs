#!/usr/bin/env node
// 다건 일괄 판정 시험 — 규칙·요약·내보내기·페이지 내장 코드가 모두 같은 답을 내는지 확인한다.
//   node mcp/scripts/test-batch.mjs      (어디서 돌려도 된다: 저장소 최상위에서도)
//   · lib/batch.js 단위 규칙(기간 읽기·만료 연도·판정·요약·CSV·공문서·붙여넣기)
//   · demo.json 프리셋 기대값과 실제 계산의 일치
//   · docs/promo/index.html에 넣은 엔진이 모듈 파일과 같은 바이트인지(해시 표시) + 브라우저에서 돌 코드 그대로 실행
//   · bm.js를 거친 판정과 batch.js 직접 판정의 일치(MCP 서버와 페이지가 같은 답)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const results = [];
const check = (label, ok, detail = '') => results.push([label, !!ok, detail]);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sha16 = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 16);

process.chdir(path.join(ROOT, 'mcp'));
const batch = await import(path.join(ROOT, 'mcp/lib/batch.js'));
const rules = await import(path.join(ROOT, 'mcp/lib/rules.js'));
const bm = await import(path.join(ROOT, 'mcp/lib/bm.js'));
const demo = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/promo/demo.json'), 'utf8'));
const html = fs.readFileSync(path.join(ROOT, 'docs/promo/index.html'), 'utf8');
const TODAY = '2026-12-04';

// ── 1. 기간 읽기 ─────────────────────────────────────────────────────────
const buckets = [['영구', '영구'], ['준영구', '준영구'], ['30년', '30년'], ['30년이상', '30년'], ['10년', '10년'], ['5년', '5년'], ['3년', '3년'], ['2년', '2년'], ['1년', '1년'], ['6개월', '1년 미만'], ['30일', '1년 미만'], ['', '기간 미확인'], ['이상한', '기간 미확인'], ['25년', '25년']];
check('보존기간 → 요약 버킷 14종', buckets.every(([p, b]) => batch.bucketOf(p) === b), buckets.filter(([p, b]) => batch.bucketOf(p) !== b).map(([p]) => p).join(','));

// ── 2. 만료 연도(기산일 다음 해 1월 1일 + 기간) ──────────────────────────
const exp = [['2025', '1년', 2026, '2026-12-31'], ['2025', '5년', 2030, '2030-12-31'], ['2025', '6개월', 2026, '2026-06-30'], ['2025', '30일', 2026, '2026-01-30'], ['2019', '10년', 2029, '2029-12-31']];
const expBad = exp.filter(([y, p, ey, ed]) => {
  const e = batch.expiryOf(y, p);
  return !e || e.year !== ey || e.date !== ed;
});
check('만료 연도·날짜 5건', expBad.length === 0, expBad.map((x) => x.join(' ')).join(' / '));
check('영구·준영구는 만료 없음', batch.expiryOf(2025, '영구') === null && batch.expiryOf(2025, '준영구') === null);

// ── 3. 이관 일정(30년 이상 판정 포함) ────────────────────────────────────
const tr = (y, r, extra = {}) => bm.transferSchedule({ end_year: y, retention: r, basis_date: TODAY, ...extra });
check('영구 2021 → 2027년 이관', tr(2021, '영구').permanent.year === 2027);
check('영구 2019 → 경과조치로 2030년', tr(2019, '영구').permanent.year === 2030);
check('준영구 2010 → 2021년(종전 규정)', tr(2010, '준영구').permanent.year === 2021);
check('30년 2015 → 경과조치로 2026년', tr(2015, '30년').permanent.year === 2026);
check('40년도 30년 이상으로 이관 대상', tr(2010, '40년').permanent.target === true && tr(2010, '40년').permanent.year === 2021);
check('5년은 이관 대상 아님', tr(2020, '5년').permanent.target === false);

// ── 4. 한 건 판정 ────────────────────────────────────────────────────────
const J = (row) => batch.judgeRow(row, { today: TODAY, minima: demo.minima });
const cases = [
  ['영구 2021 전자', { name: '인사 발령 대장', retention: '영구', end_year: 2021, form: '전자' }, '이관', 2027],
  ['준영구 2025', { name: '2025년 준공 도면', retention: '준영구', end_year: 2025, form: '비전자' }, '보류', 2031],
  ['준영구 2010', { name: '2010년 준공 도면', retention: '준영구', end_year: 2010 }, '이관', 2021],
  ['40년 2010', { name: '장기 보존 대장', retention: '40년', end_year: 2010 }, '이관', 2021],
  ['10년 2015', { name: '2015년 감사 결과 보고서', retention: '10년', end_year: 2015 }, '평가심의', 2025],
  ['5년 2025', { name: '근로자 명부', retention: '5년', end_year: 2025 }, '평가심의', 2030],
  ['법정 최소 미달', { name: '진료기록부', retention: '3년', end_year: 2024 }, '보류', null],
  ['법정 최소와 같음', { name: '근로자 명부', retention: '3년', end_year: 2025 }, '평가심의', 2028],
  ['비밀 영구', { name: '비밀 회의록', retention: '영구', end_year: 2021, classified: true }, '보류', null],
  ['기간 못 읽음', { name: '무엇인가', retention: '보존기간 미정', end_year: 2020 }, '보류', null],
  ['연도 없음', { name: '무엇인가', retention: '5년' }, '보류', null],
  ['이름 없음', { retention: '5년', end_year: 2020 }, '보류', null],
];
const bad = cases.filter(([, row, d, y]) => {
  const r = J(row);
  return r.disposition !== d || (y != null ? r.actionYear !== y : (d === '보류' && r.actionYear !== null && row.retention !== '준영구'));
});
check('판정 12건(이관·평가심의·보류)', bad.length === 0, bad.map(([l]) => l).join(','));
check('판정마다 사유 문장이 있음', cases.every(([, row]) => String(J(row).basis || '').length > 6));
check('미달 행에 근거 법령이 붙음', (() => { const r = J({ name: '진료기록부', retention: '3년', end_year: 2024 }); return r.check === '법정 최소 미달' && r.legal.law === '의료법 시행규칙' && r.legal.per === '10년'; })());
check('처리과 기한 지남 표시', J({ name: '2010년 퇴직자 급여 대장', retention: '5년', end_year: 2010 }).check === '처리과 기한 지남');
check('기록관 미설치도 계산됨', J({ name: '무엇인가', retention: '5년', end_year: 2025, org: '미설치' }).due === '2026-12-31' || J({ name: '무엇인가', retention: '5년', end_year: 2025, org: '미설치' }).due.length === 10);

// ── 5. 여러 건 요약 ─────────────────────────────────────────────────────
const many = Array.from({ length: 60 }, (_, i) => ({ name: `기록 ${i}`, retention: ['1년', '3년', '5년', '10년', '영구', '준영구'][i % 6], end_year: 2000 + (i % 26) }));
const res = batch.judgeBatch(many, { today: TODAY, minima: demo.minima });
check(`한 번에 ${batch.MAX_ROWS}건까지만`, res.rows.length === batch.MAX_ROWS);
const sumBucket = res.buckets.reduce((a, b) => a + b.계, 0);
check('요약 줄 합계 = 전체 건수', sumBucket === res.totals.계, `${sumBucket} vs ${res.totals.계}`);
check('판정 합계 = 전체 건수', res.totals.이관 + res.totals.평가심의 + res.totals.보류 === res.totals.계);
check('같은 입력 → 같은 바이트', eq(batch.judgeBatch(many, { today: TODAY, minima: demo.minima }), res));
check('빈 표도 안전', (() => { const e = batch.judgeBatch([], { today: TODAY, minima: demo.minima }); return e.rows.length === 0 && e.totals.계 === 0 && e.buckets.every((b) => b.계 === 0); })());
check('프리셋 기대값과 일치', demo.batch.every((p) => {
  const r = batch.judgeBatch(p.rows, { today: TODAY, minima: demo.minima });
  return eq(r.totals, p.expect.totals) && eq(r.buckets, p.expect.buckets) && eq(r.flags, p.expect.flags)
    && eq(r.rows.map((x) => ({ bucket: x.bucket, disposition: x.disposition, actionYear: x.actionYear, check: x.check, legalKind: x.legalKind })), p.expect.rows);
}));

// ── 6. CSV ───────────────────────────────────────────────────────────────
const csv = batch.toCSV(batch.judgeBatch(demo.batch[0].rows, { today: TODAY, minima: demo.minima }));
const lines = csv.split('\r\n');
check('CSV 머리글 11열', lines[0] === '연번,기록물명,보존기간,생산연도,형태,기관,처리과 이관기한,판정,판정 연도,판정 사유,법정 최소 대조', lines[0]);
check('CSV 줄 수 = 머리글+8건+빈줄+합계', lines.length === 11, String(lines.length));
check('CSV 마지막 줄이 합계', lines[lines.length - 1].includes('이관 1 · 평가심의 4 · 보류 3'), lines[lines.length - 1]);
check('CSV 쉼표·따옴표 이스케이프', (() => {
  const out = batch.toCSV(batch.judgeBatch([{ name: '가,나 "다"', retention: '5년', end_year: 2020 }], { today: TODAY, minima: [] }));
  return out.includes('"가,나 ""다"""');
})());

// ── 7. 공문서(.doc) ─────────────────────────────────────────────────────
const doc = batch.toDocHTML(batch.judgeBatch(demo.batch[0].rows, { today: TODAY, minima: demo.minima }), { org: '○○기관', date: TODAY });
check('공문서 제목·기관·판정 개요', doc.includes('기록물 보존기간·폐기·이관 판정 결과') && doc.includes('○○기관') && doc.includes('이관 1건 · 평가심의 4건 · 보류 3건'));
check('공문서 Word 호환 머리말', doc.includes('urn:schemas-microsoft-com:office:word') && doc.includes('@page') && doc.includes('<meta charset="utf-8">'));
check('공문서 요약·상세 표', doc.includes('2. 보존기간별 판정 요약') && doc.includes('3. 기록물별 판정') && doc.includes('4. 확인할 사항'));
check('공문서 날짜·근거', doc.includes(TODAY) && doc.includes('대통령령 제36607호') && doc.includes('별지 제1호의2'));
check('공문서 HTML 이스케이프', (() => {
  const d = batch.toDocHTML(batch.judgeBatch([{ name: '<script>alert(1)</script>', retention: '5년', end_year: 2020 }], { today: TODAY, minima: [] }));
  return !d.includes('<script>alert(1)</script>') && d.includes('&lt;script&gt;');
})());

// ── 8. 붙여넣기 ─────────────────────────────────────────────────────────
const pasted = batch.parseRows('기록물명\t보존기간\t생산연도\n근로자 명부\t3년\t2025\n진료기록부,3년,2024,비전자,미설치\n\n한줄만\n');
check('붙여넣기 3건(머리글·빈줄·한 칸 줄 제외)', pasted.length === 2, JSON.stringify(pasted));
check('붙여넣기 형태·기관 읽기', pasted[1].form === '비전자' && pasted[1].org === '미설치' && pasted[0].end_year === '2025');
check('붙여넣기 최대 건수 제한', batch.parseRows(Array.from({ length: 80 }, (_, i) => `기록${i}\t5년\t2020`).join('\n')).length === batch.MAX_ROWS);

// ── 9. 페이지에 넣은 엔진이 모듈과 같은가 ────────────────────────────────
const markers = { 'mcp/lib/rules.js': '__RULES_SHA__', 'mcp/lib/transfer.js': '__TRANSFER_SHA__', 'mcp/lib/batch.js': '__BATCH_SHA__' };
const stale = Object.entries(markers).filter(([rel, token]) => !html.includes(`sha256:${sha16(path.join(ROOT, rel))}`) || html.includes(token));
check('페이지 엔진 해시 = 모듈 파일(3종)', stale.length === 0, stale.map(([r]) => r).join(','));
check('페이지에 자리표시자 없음', !/__[A-Z_]+__/.test(html));
const m = html.match(/window\.BM_BATCH=\(function\(\)\{[\s\S]*?\n\}\)\(\);/);
check('페이지에 엔진 IIFE가 있음', !!m);
let page = null;
if (m) {
  try {
    page = new Function('window', `${m[0]}\nreturn window.BM_BATCH;`)({});
  } catch (e) {
    check('페이지 엔진 문법', false, e.message);
  }
}
check('페이지 엔진이 브라우저 조건에서 실행됨', !!page && typeof page.judgeBatch === 'function');
if (page) {
  const pageRes = page.judgeBatch(demo.batch[0].rows, { today: TODAY, minima: demo.minima });
  check('페이지 엔진과 모듈 판정이 같음', eq(pageRes, batch.judgeBatch(demo.batch[0].rows, { today: TODAY, minima: demo.minima })));
  check('페이지 엔진 기대값 일치', eq(pageRes.totals, demo.batch[0].expect.totals));
  check('페이지 엔진이 CSV·공문서도 만든다', page.toCSV(pageRes).split('\r\n').length === 11 && page.toDocHTML(pageRes).includes('판정 결과'));
}

// ── 10. MCP 경로(bm.js)와 같은 답 ───────────────────────────────────────
const viaBm = bm.judgeBatch(demo.batch[2].rows, { today: TODAY, minima: demo.minima });
const viaLib = batch.judgeBatch(demo.batch[2].rows, { today: TODAY, minima: demo.minima });
check('bm.js 경유 = batch.js 직접', eq(viaBm, viaLib));
check('bm.js가 규칙 함수를 그대로 내보냄', bm.rankOf('준영구') === rules.rankOf('준영구') && typeof bm.transferSchedule === 'function' && typeof bm.compareMinimum === 'function');

let all = true;
for (const [label, ok, detail] of results) {
  all = all && ok;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}
const n = results.filter((r) => r[1]).length;
console.log(`\nRESULT: ${all ? 'PASS' : 'FAIL'} — 일괄 판정 시험 ${n}/${results.length}`);
process.exit(all ? 0 : 1);
