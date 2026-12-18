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
  ['비밀 10년', { name: '비밀 회의록', retention: '10년', end_year: 2015, classified: true }, '보류', null],
  ['비밀 5년', { name: '비밀 협조문', retention: '5년', end_year: 2025, classified: true }, '보류', null],
  ['기간 못 읽음', { name: '무엇인가', retention: '보존기간 미정', end_year: 2020 }, '보류', null],
  ['연도 없음', { name: '무엇인가', retention: '5년' }, '보류', null],
  ['이름 없음', { retention: '5년', end_year: 2020 }, '보류', null],
];
const bad = cases.filter(([, row, d, y]) => {
  const r = J(row);
  return r.disposition !== d || (y != null ? r.actionYear !== y : (d === '보류' && r.actionYear !== null && row.retention !== '준영구'));
});
check('판정 14건(이관·평가심의·보류)', bad.length === 0, bad.map(([l]) => l).join(','));
check('판정마다 사유 문장이 있음', cases.every(([, row]) => String(J(row).basis || '').length > 6));
check('미달 행에 근거 법령이 붙음', (() => { const r = J({ name: '진료기록부', retention: '3년', end_year: 2024 }); return r.check === '법정 최소 미달' && r.legal.law === '의료법 시행규칙' && r.legal.per === '10년'; })());
check('처리과 기한 지남 표시', J({ name: '2010년 퇴직자 급여 대장', retention: '5년', end_year: 2010 }).check === '처리과 기한 지남');
check('기록관 미설치도 계산됨', J({ name: '무엇인가', retention: '5년', end_year: 2025, org: '미설치' }).due === '2026-12-31' || J({ name: '무엇인가', retention: '5년', end_year: 2025, org: '미설치' }).due.length === 10);

// ── 4-b. 이관 판정의 근거 조문(2026-12-17) ────────────────────────────
//   영구 이관 문장이 '종료연도+6'으로 끝나 조문이 빠져 있었다 — 이관 일정이 적용한 조문을 basis 에 병기한다.
const yPerm = J({ name: '인사 발령 대장', retention: '영구', end_year: 2025 });
check('영구 이관 사유에 근거 조문이 붙는다(시행령 제40조①·법 제19조③)',
  /근거:/.test(yPerm.basis) && yPerm.basis.includes('시행령 제40조①') && yPerm.basis.includes('법 제19조③') && /종료연도\+6/.test(yPerm.basis), yPerm.basis);
const yLegacy = J({ name: '2010년 준공 도면', retention: '준영구', end_year: 2010 });
check('경과조치 이관 사유에 부칙 제17조① 이 붙는다',
  yLegacy.disposition === '이관' && yLegacy.basis.includes('부칙 제17조①') && /종료연도\+11/.test(yLegacy.basis), yLegacy.basis);
// 경계 — 경과조치 연도가 2027년 이후로 걸리는 30년·준영구(종료연도 2016~2020)도 이관이다.
//   2026-12-17 독립 라벨 100건 실측에서 11건이 '개정 시행령 확인' 보류로 잘못 떨어졌다(연도 숫자로 잘라서).
const legacyEdge = [2016, 2017, 2018, 2019, 2020].map((y) => [y,
  J({ name: '2026년 하반기 일반용역 계약 체결 보고', retention: '30년', end_year: y }),
  J({ name: '신축 청사 설계도면', retention: '준영구', end_year: y })]);
check('경과조치 경계 — 종료연도 2016~2020의 30년·준영구도 이관(연도 = 종료연도+11)',
  legacyEdge.every(([y, a, b]) => a.disposition === '이관' && a.actionYear === y + 11 && b.disposition === '이관' && b.actionYear === y + 11),
  legacyEdge.map(([y, a]) => `${y}:${a.disposition}/${a.actionYear}`).join(','));
check('경과조치 경계 — 종료연도 2021의 30년은 이관 예정 2027년이라 보류(개정 시행령 확인)',
  (() => { const r = J({ name: '일반용역 수의계약 추진', retention: '30년', end_year: 2021 }); return r.disposition === '보류' && r.check === '개정 시행령 확인' && r.actionYear === 2027; })());
check('경과조치 경계 — 2015년 30년은 2026년 이관(연도 숫자 경계 안쪽)',
  (() => { const r = J({ name: '사무실 임차료 지출 요청', retention: '30년', end_year: 2015 }); return r.disposition === '이관' && r.actionYear === 2026; })());
// 경계 사다리 — MCP 엔드포인트 실측(verify_endpoint.py)·화면 시나리오와 같은 8건.
//   준영구 2020년이 경과조치 이관으로 바뀌는 지점을 오프라인 시험으로도 잠근다.
const ladder = batch.judgeBatch([
  { name: '영구 기록', retention: '영구', end_year: 2020 }, { name: '준영구 기록', retention: '준영구', end_year: 2020 },
  { name: '40년 기록', retention: '40년', end_year: 2015 }, { name: '30년 기록', retention: '30년', end_year: 2021 },
  { name: '10년 기록', retention: '10년', end_year: 2020 }, { name: '5년 기록', retention: '5년', end_year: 2025 },
  { name: '3년 기록', retention: '3년', end_year: 2024 }, { name: '1년 기록', retention: '1년', end_year: 2025 },
], { today: '2026-12-07', minima: demo.minima });
check('경계 사다리 — 이관 3 · 평가심의 4 · 보류 1 (준영구 2020년 = 경과조치 이관)',
  eq(ladder.totals, { 이관: 3, 평가심의: 4, 보류: 1, 계: 8 })
  && eq(ladder.buckets.map((b) => `${b.bucket}:${b.이관}/${b.평가심의}/${b.보류}`), ['영구:1/0/0', '준영구:1/0/0', '40년:1/0/0', '30년:0/0/1', '10년:0/1/0', '5년:0/1/0', '3년:0/1/0', '1년:0/1/0']),
  JSON.stringify({ t: ladder.totals, b: ladder.buckets }));
const yNe = J({ name: '평가심의 안건서', retention: '영구', end_year: 2025, form: '비전자' });
check('이관 사유의 조문은 일정 계산이 실제로 쓴 것과 같다',
  eq(yNe.basis.match(/근거: (.+)$/)?.[1].split('·') || [], bm.transferSchedule({ end_year: 2025, retention: '영구', form: '비전자', basis_date: TODAY }).articles), yNe.basis);

// ── 4-c. 저신뢰 분류(0.15 미만) 사람 검토(HITL) ─────────────────────────
const lowRow = { name: '외국 기록관리기관과의 양해각서 체결 추진', retention: '5년', end_year: 2025, score: 0.121 };
const lowJ = J(lowRow);
check('분류 점수 0.15 미만이면 needsHumanReview=true·검토 안내',
  lowJ.needsHumanReview === true && lowJ.score === 0.121 && /0\.15/.test(lowJ.reviewNote) && /확인/.test(lowJ.reviewNote), JSON.stringify({ s: lowJ.score, n: lowJ.needsHumanReview, t: lowJ.reviewNote }));
const okJ = J({ ...lowRow, score: 0.42 });
check('분류 점수가 기준 이상이면 표시하지 않는다', okJ.needsHumanReview === false && okJ.reviewNote === '' && okJ.score === 0.42);
check('점수를 안 주면 표시하지 않는다(기존 입력 그대로)', J({ name: '회의록', retention: '5년', end_year: 2025 }).needsHumanReview === false);
check('사람 검토 표시는 판정을 바꾸지 않는다', lowJ.disposition === J({ ...lowRow, score: undefined }).disposition && lowJ.actionYear === J({ ...lowRow, score: undefined }).actionYear);
check('일괄 판정이 사람 검토 건수를 센다', batch.judgeBatch([lowRow, { name: '회의록', retention: '5년', end_year: 2025, score: '0.8' }], { today: TODAY, minima: demo.minima }).needsHumanReview === 1);
check('공문서 「확인할 사항」에 사람 검토 안내가 들어간다',
  batch.toDocHTML(batch.judgeBatch([lowRow], { today: TODAY, minima: demo.minima })).includes('처리과·기록관이 단위과제·보존기간을 확인합니다'));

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
const markers = { 'mcp/lib/rules.js': '__RULES_SHA__', 'mcp/lib/transfer.js': '__TRANSFER_SHA__', 'mcp/lib/batch.js': '__BATCH_SHA__', 'mcp/lib/agenda.js': '__AGENDA_SHA__' };
const stale = Object.entries(markers).filter(([rel, token]) => !html.includes(`sha256:${sha16(path.join(ROOT, rel))}`) || html.includes(token));
check('페이지 엔진 해시 = 모듈 파일(4종)', stale.length === 0, stale.map(([r]) => r).join(','));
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

// ── 11. 처분 일정 시뮬레이터 — 같은 판정 엔진으로 연도별 도래를 센다 ──────
const sched = await import(path.join(ROOT, 'mcp/lib/schedule.js'));
const TL = demo.timeline;
check('표본 묶음 3종 · 각 120단위과제', Array.isArray(TL.bundles) && TL.bundles.length === 3 && TL.bundles.every((b) => b.rows.length === 120));
const tl = sched.disposeTimeline({ rows: TL.bundles[0].rows, ...TL.default, minima: demo.minima });
check('단위과제 120개 × 생산연도 10년 = 1,200철', tl.unit_tasks === 120 && tl.records === 1200, `${tl.unit_tasks}/${tl.records}`);
const ySum = tl.years.reduce((a, y) => ({ transfer: a.transfer + y.transfer, expire: a.expire + y.expire, perm: a.perm + y.perm, hold: a.hold + y.hold, total: a.total + y.total }), { transfer: 0, expire: 0, perm: 0, hold: 0, total: 0 });
check('연도별 합 = 10년 내 합계', eq(ySum, { transfer: tl.summary.whole.transfer, expire: tl.summary.whole.expire, perm: tl.summary.whole.perm, hold: tl.summary.whole.hold, total: tl.summary.whole.total }));
check('기한별 합 = 연도 안 + 이전 + 이후 + 미정', ['transfer', 'expire', 'perm', 'hold'].every((k) => tl.summary.whole[k] + tl.past[k] + tl.beyond[k] + (k === 'transfer' ? tl.undated.rows : 0) === tl.rows.filter((r) => r.arrivals[k] != null).length), `${tl.past.total}/${tl.beyond.total}`);
const jb = batch.judgeBatch(sched.accrue(TL.bundles[0].rows, TL.default.from_year, TL.default.to_year).slice(0, 50), { today: tl.today, minima: demo.minima });
check('일괄 판정(bm_batch_judge)과 같은 판정 — 50철', jb.rows.every((r, i) => r.disposition === tl.rows[i].disposition && r.actionYear === tl.rows[i].actionYear && r.due === tl.rows[i].due && r.check === tl.rows[i].check));
const permRow = tl.rows.find((r) => r.retention === '영구');
check('영구 이관 연도 = transfer_schedule 그대로', !!permRow && permRow.arrivals.perm === bm.transferSchedule({ end_year: permRow.end_year, retention: permRow.retention, form: permRow.form, org: permRow.org, basis_date: tl.today }).permanent.year);
check('프리셋 기대값과 일치(3묶음)', TL.bundles.every((b) => {
  const r = sched.disposeTimeline({ rows: b.rows, ...TL.default, minima: demo.minima });
  return eq(r.years, b.expect.years) && eq(r.summary, b.expect.summary) && eq(r.due.totals, b.expect.totals) && r.records === b.expect.records && eq(r.past, b.expect.past) && eq(r.beyond, b.expect.beyond);
}));
const one = [{ name: '2026년 전자 5년 철', retention: '5년', form: '전자', org: '미설치' }];
const t26 = sched.disposeTimeline({ rows: one, base_year: 2026, from_year: 2026, to_year: 2026 });
const t27 = sched.disposeTimeline({ rows: one, base_year: 2027, from_year: 2026, to_year: 2026 });
check('기준 연도를 2027로 두면 개정 시행령이 적용되어 연장 한도가 바뀜(기록관 미설치 2036→2032)',
  t26.rows[0].dueState.includes('예정') && t27.rows[0].dueState.includes('대상') && t27.today === '2027-01-01'
  && bm.transferSchedule({ end_year: 2026, retention: '5년', org: '미설치', basis_date: t26.today }).office.limit === '2036-12-31'
  && bm.transferSchedule({ end_year: 2026, retention: '5년', org: '미설치', basis_date: t27.today }).office.limit === '2032-12-31');
check('단위과제 1개 해 1년 = 철 1건', tl.rows[0].no === 1 && tl.rows.filter((r) => r.end_year === TL.default.to_year).length === 120);
const tlCsv = sched.timelineCSV(tl);
check('만료 목록 CSV — 머리글 12열 · 줄 수', tlCsv.split('\r\n')[0].split(',').length === 12 && tlCsv.split('\r\n').length === tl.due.rows.length + 3, `${tlCsv.split('\r\n').length}`);
check('만료 목록 CSV — 도래 연도가 기간 안', tl.due.rows.every((r) => r.upcoming >= tl.base_year && r.upcoming <= tl.base_year + tl.horizon - 1));
const tlDoc = sched.timelineDocHTML(tl);
check('공문서(.doc) — 연도별 도래 표가 앞에 붙음', tlDoc.includes('2. 연도별 처분 도래') && tlDoc.includes('3. 보존기간별 판정 요약') && tlDoc.includes('단위과제 120개') && tlDoc.includes('Word'));
check('공문서(.doc) — 일괄 판정 문서는 절 번호 그대로', batch.toDocHTML(jb).includes('2. 보존기간별 판정 요약') && !batch.toDocHTML(jb).includes('연도별 처분 도래'));
check('페이지 엔진에 schedule.js 해시', html.includes(`sha256:${sha16(path.join(ROOT, 'mcp/lib/schedule.js'))}`));
check('페이지 엔진이 타임라인도 돌린다', !!page && typeof page.disposeTimeline === 'function'
  && eq(page.disposeTimeline({ rows: TL.bundles[1].rows, ...TL.default, minima: demo.minima }).years, TL.bundles[1].expect.years)
  && page.timelineCSV(page.disposeTimeline({ rows: TL.bundles[1].rows, ...TL.default, minima: demo.minima })).split('\r\n').length === TL.bundles[1].expect.totals.계 + 3);

// ── 12. 기록물평가심의회 심의안건서(.doc) ──────────────────────────────────
const agenda = await import(path.join(ROOT, 'mcp/lib/agenda.js'));
const jbA = batch.judgeBatch(demo.batch[0].rows, { today: TODAY, minima: demo.minima });
const expireRows = jbA.rows.filter((r) => agenda.agendaKind(r) === 'expire');
check('안건 구분 — 평가심의→폐기·재책정 · 이관→이관 · 보류→보류',
  agenda.agendaKind({ disposition: '평가심의' }) === 'expire' && agenda.agendaKind({ disposition: '이관' }) === 'transfer'
  && agenda.agendaKind({ disposition: '보류' }) === 'hold' && agenda.agendaKind({}) === 'hold');
check('안건 번호 — 제2026-1호 형식', agenda.agNo('2026-12-05 13:40', 1) === '제2026-1호' && agenda.agNo('2026-12-05', 7) === '제2026-7호');
check('작성 일시 — KST 날짜·시분', /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(agenda.agNow()), agenda.agNow());
const ag = agenda.buildAgenda(expireRows, { no: '제2026-1호', org: '○○기관', meet: '2026-12-12 14:00', place: '○○기관 회의실', now: '2026-12-05 13:40', source: '다건 일괄 판정' });
check('심의 요약 — 만료 4건이 폐기·재책정 대상', ag.counts.계 === 4 && ag.counts.폐기 === 4 && ag.counts.이관 === 0 && ag.counts.보류 === 0, JSON.stringify(ag.counts));
check('안건 목록 — 기산일·만료예정·법령 근거',
  ag.items[0].start === '2026-01-01' && ag.items[0].due === '2028-12-31'
  && ag.items.every((i) => i.law.startsWith('법 제27조①·시행령 제43조①')), ag.items[0].law);
check('안건 목록 — 처리과 기한 지남 2건을 확인 사항에 넣음', ag.flags.overdue === 2, String(ag.flags.overdue));
const agDoc = agenda.agendaDocHTML(ag);
check('안건서 — 제목·안건번호·작성 일시(KST)·기관',
  agDoc.includes('기록물평가심의회 심의안건서') && agDoc.includes('제2026-1호') && agDoc.includes('2026-12-05 13:40 (KST)') && agDoc.includes('○○기관'));
check('안건서 — 적용 법령(법 제27조·제27조의2·시행령 제43조①·⑤)',
  agDoc.includes('제27조①') && agDoc.includes('제27조의2①') && agDoc.includes('제43조①') && agDoc.includes('제43조⑤'));
check('안건서 — 심의 요약·안건 목록·검토 의견·의결·서명란',
  agDoc.includes('2. 심의 요약') && agDoc.includes('3. 안건 목록') && agDoc.includes('4. 심의위원 검토 의견')
  && agDoc.includes('5. 의결') && agDoc.includes('6. 심의위원 서명') && agDoc.includes('위원장'));
check('안건서 — A4·Word 호환 머리말', agDoc.includes('@page{size:A4') && agDoc.includes('urn:schemas-microsoft-com:office:word') && agDoc.includes('<meta charset="utf-8">'));
check('안건서 — 의견·의결 칸은 비어 있다(폐기·보류를 채우지 않음)', !agDoc.includes('폐기로 의결') && agDoc.includes('□ 원안대로 의결'));
check('안건서 HTML 이스케이프', (() => {
  const d = agenda.agendaDocHTML(agenda.buildAgenda([{ ...batch.judgeRow({ name: '<script>alert(1)</script>', retention: '5년', end_year: 2020 }, { today: TODAY }) }], { now: TODAY }));
  return !d.includes('<script>alert(1)</script>') && d.includes('&lt;script&gt;');
})());
check('안건서 파일 이름 — 기록물평가심의회_심의안건서_날짜.doc', agenda.agendaFileName(ag) === '기록물평가심의회_심의안건서_2026-12-05.doc', agenda.agendaFileName(ag));
check('준영구가 섮이면 70년 평가 안내를 넣음', (() => {
  const semi = jbA.rows.filter((r) => r.retention === '준영구');
  const d = agenda.agendaDocHTML(agenda.buildAgenda(semi, { now: TODAY }));
  return semi.length > 0 && d.includes('70년') && d.includes('제43조②');
})());
check('빈 목록도 안건서가 된다(대상 없음 표시)', agenda.agendaDocHTML(agenda.buildAgenda([], { now: TODAY })).includes('대상 없음'));
check('페이지 엔진이 같은 안건서를 만든다', !!page && typeof page.buildAgenda === 'function' && page.agendaDocHTML(page.buildAgenda(expireRows, { no: '제2026-1호', now: '2026-12-05 13:40' })) === agenda.agendaDocHTML(agenda.buildAgenda(expireRows, { no: '제2026-1호', now: '2026-12-05 13:40' })));

// ── 13. 기록물평가심의회 의결서(.doc) — 사람이 고른 의결 결과만 옮겨 적는다 ──
const resolution = await import(path.join(ROOT, 'mcp/lib/resolution.js'));
check('의결 결과 4종(폐기·이관·재책정·보류)',
  resolution.RESOLUTION_RESULTS.length === 4 && ['폐기', '이관', '재책정', '보류'].every((k) => resolution.RESOLUTION_RESULTS.some(([v]) => v === k)));
const R4 = ['폐기', '재책정', '이관', '보류'];
const decRows = expireRows.map((r, i) => ({ ...r, decision: { result: R4[i % 4], retention: R4[i % 4] === '재책정' ? '10년' : '', note: i ? '위원 의견 반영' : '' } }));
const rs = resolution.buildResolution(decRows, { no: '제2026-1호', org: '○○기관', meet: '2026-12-12 14:00', place: '○○기관 회의실', method: '서면 의결', now: '2026-12-05 14:10', source: '다건 일괄 판정' });
check('의결 요약 — 결과별 건수', rs.counts.계 === 4 && rs.counts.폐기 === 1 && rs.counts.재책정 === 1 && rs.counts.이관 === 1 && rs.counts.보류 === 1 && rs.counts.미정 === 0, JSON.stringify(rs.counts));
check('결과를 안 고른 건은 미정으로 남김(도구가 의결을 정하지 않음)', (() => {
  const x = resolution.buildResolution(expireRows, { now: '2026-12-05 14:10' });
  return x.counts.미정 === expireRows.length && x.complete === false && x.items.every((i) => i.resultLabel === '미정');
})());
check('의결 항목 — 기산일·시스템 의견·재책정 기간',
  rs.items[0].start === '2026-01-01' && rs.items[0].opinion.includes('폐기') && rs.items[1].reRetention === '10년' && rs.items[0].reRetention === '',
  `${rs.items[0].start}/${rs.items[1].reRetention}`);
check('재책정이 아닌 건의 재책정 기간은 비움',
  resolution.buildResolution([{ ...expireRows[0], decision: { result: '폐기', retention: '10년' } }], { now: '2026-12-05' }).items[0].reRetention === '');
const rsDoc = resolution.resolutionDocHTML(rs);
check('의결서 — 제목·안건번호·기관·의결 일시(KST)',
  rsDoc.includes('기록물평가심의회 의결서') && rsDoc.includes('제2026-1호') && rsDoc.includes('2026-12-05 14:10 (KST)') && rsDoc.includes('○○기관') && rsDoc.includes('서면 의결'));
check('의결서 — 조문 표기 통일(법 제27조①·시행령 제43조①·⑤·제26조)',
  rsDoc.includes('제27조①') && rsDoc.includes('제27조의2①') && rsDoc.includes('제43조①') && rsDoc.includes('제43조⑤') && rsDoc.includes('제26조'));
check('의결서 — 처분 결정 요약·대상별 내역·후속 조치·서명란',
  rsDoc.includes('2. 의결 결과 요약(처분 결정 요약)') && rsDoc.includes('3. 대상별 의결 내역') && rsDoc.includes('4. 의결 요지')
  && rsDoc.includes('5. 후속 조치') && rsDoc.includes('6. 심의위원 서명') && rsDoc.includes('위원장'));
check('의결서 — 결과별 후속 조치 문장',
  ['폐기 1건', '이관 1건', '보존기간 재책정 1건', '보류 1건'].every((t) => rsDoc.includes(t)) && rsDoc.includes('집행은 담당자'));
check('의결서 — A4·Word 호환 머리말', rsDoc.includes('@page{size:A4') && rsDoc.includes('urn:schemas-microsoft-com:office:word') && rsDoc.includes('<meta charset="utf-8">'));
check('의결서 — 미정 문서는 결재용이 아님을 밝힘', (() => {
  const d = resolution.resolutionDocHTML(resolution.buildResolution(expireRows, { now: '2026-12-05' }));
  return d.includes('미정') && d.includes('결재용이 아닙니다');
})());
check('의결서 HTML 이스케이프', (() => {
  const d = resolution.resolutionDocHTML(resolution.buildResolution([{ ...batch.judgeRow({ name: '<script>alert(1)</script>', retention: '5년', end_year: 2020 }, { today: TODAY }), decision: { result: '폐기', note: '<b>x</b>' } }], { now: TODAY }));
  return !d.includes('<script>alert(1)</script>') && d.includes('&lt;script&gt;') && !d.includes('<b>x</b>');
})());
check('의결서 파일 이름 — 기록물평가심의회_의결서_날짜.doc', resolution.resolutionFileName(rs) === '기록물평가심의회_의결서_2026-12-05.doc', resolution.resolutionFileName(rs));
check('빈 목록도 의결서가 된다(대상 없음 표시)', resolution.resolutionDocHTML(resolution.buildResolution([], { now: TODAY })).includes('대상 없음'));
check('페이지 엔진이 같은 의결서를 만든다', !!page && typeof page.buildResolution === 'function'
  && page.resolutionDocHTML(page.buildResolution(decRows, { no: '제2026-1호', now: '2026-12-05 14:10' })) === resolution.resolutionDocHTML(resolution.buildResolution(decRows, { no: '제2026-1호', now: '2026-12-05 14:10' })));
check('페이지 엔진에 resolution.js 해시', html.includes(`sha256:${sha16(path.join(ROOT, 'mcp/lib/resolution.js'))}`));

// ── 14. 조문 표기 통일 — 평가심의 근거는 법 제27조①·시행령 제43조① ──────
//   시행령 제41조는 특수기록관 비공개 조문이다 — 평가심의 근거로 쓰면 안 된다.
const citeFiles = ['mcp/lib/batch.js', 'mcp/lib/transfer.js', 'mcp/lib/schedule.js', 'mcp/lib/agenda.js', 'mcp/lib/resolution.js', 'mcp/app/api/[transport]/route.js'];
const staleCite = citeFiles.filter((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').includes('시행령 제41조'));
check('평가심의 근거에 시행령 제41조 표기가 남아 있지 않음', staleCite.length === 0, staleCite.join(','));
check('판정 사유·페이지·데모 데이터가 같은 조문 표기(법 제27조①·시행령 제43조①)',
  batch.judgeRow({ name: '근로자 명부', retention: '3년', end_year: 2025 }, { today: TODAY }).basis.includes('법 제27조①·시행령 제43조①')
  && html.includes('법 제27조①·시행령 제43조①') && JSON.stringify(demo).includes('법 제27조①·시행령 제43조①')
  && !html.includes('시행령 제41조') && !JSON.stringify(demo).includes('시행령 제41조'));

// ── 15. 연간 기록물 이관·폐기 계획서(.doc) ────────────────────────────────
const planGroups = sched.annualPlanGroups(tl);
const planTotal = planGroups.transfer.length + planGroups.expire.length + planGroups.hold.length;
check('계획서 묶음 — 이관·폐기·보류 세 묶음 합 = 도래 철 수',
  planTotal === tl.due.rows.length
  && planGroups.transfer.every((r) => r.disposition === '이관') && planGroups.expire.every((r) => r.disposition === '평가심의') && planGroups.hold.every((r) => r.disposition === '보류'),
  `${planGroups.transfer.length}/${planGroups.expire.length}/${planGroups.hold.length} of ${tl.due.rows.length}`);
const plan = sched.annualPlanDocHTML(tl, { org: '○○기관', date: '2026-12-05' });
check('계획서 — 제목·기관·기준 연도·계획 기간',
  plan.includes('기록물 이관·폐기 연간 계획서') && plan.includes('○○기관') && plan.includes('2026년 기준 · 계획 기간 2026~2035년'));
check('계획서 — 이관·폐기·보류 절과 건수',
  plan.includes(`4. 이관 대상 — ${planGroups.transfer.length}건`)
  && plan.includes(`5. 폐기 대상(보존기간 만료) — ${planGroups.expire.length}건`)
  && plan.includes(`6. 보류·연장(확인 후 확정) — ${planGroups.hold.length}건`));
check('계획서 — 법령 근거(법 제27조①·시행령 제26조·제43조①·법 제19조)',
  plan.includes('제27조①') && plan.includes('시행령 제26조') && plan.includes('제43조①') && plan.includes('제19조'));
check('계획서 — 연도별 도래 총괄 표에 10년이 모두 있음',
  plan.includes('3. 연도별 도래 총괄') && tl.years.every((y) => plan.includes(`<td class="c">${y.year}`)));
check('계획서 — A4·Word 호환 머리말·결재란',
  plan.includes('@page{size:A4') && plan.includes('urn:schemas-microsoft-com:office:word') && plan.includes('<meta charset="utf-8">') && plan.includes('9. 작성·검토·결재'));
check('계획서 — 집행은 담당자·초안 고지', plan.includes('브라우저 안에서 만든 초안') && plan.includes('담당자가 집행합니다'));
check('계획서 — 스크립트·외부 호출 없음', !plan.includes('<script') && !plan.includes('fetch(') && !plan.includes('href="http'));
check('계획서 파일 이름 — 기록물_이관폐기_연간계획서_연도.doc',
  sched.annualPlanFileName(tl) === '기록물_이관폐기_연간계획서_2026.doc', sched.annualPlanFileName(tl));
check('계획서 — 단위과제명 HTML 이스케이프', (() => {
  const d = sched.annualPlanDocHTML({ ...tl, due: { ...tl.due, rows: [{ ...tl.due.rows[0], name: '<script>alert(1)</script>' }] } });
  return !d.includes('<script>alert(1)</script>') && d.includes('&lt;script&gt;');
})());
check('계획서 — 도래 0건이어도 한 부가 된다', (() => {
  const d = sched.annualPlanDocHTML({ ...tl, due: { ...tl.due, rows: [] } });
  return d.includes('이관 대상 없음') && d.includes('도래하는 철이 없습니다');
})());
check('페이지 엔진이 같은 계획서를 만든다', !!page && typeof page.annualPlanDocHTML === 'function'
  && page.annualPlanDocHTML(tl, { org: '○○기관', date: '2026-12-05' }) === plan
  && page.annualPlanFileName(tl) === sched.annualPlanFileName(tl));

// ── 16. 처분 결과 통보서(.doc) — 의결서가 확정한 결과를 생산부서에 알린다 ──
const notification = await import(path.join(ROOT, 'mcp/lib/notification.js'));
const decDept = decRows.map((r, i) => ({ ...r, dept: ['총무과', '총무과', '기획과', '', '기록관'][i % 5] }));
const nt = notification.buildNotification(decDept, { no: '기록관-2026-12호', org: '○○기관', date: '2026-12-05', now: '2026-12-05 14:20', refNo: '제2026-1호', refWhen: '2026-12-12 14:00', writer: '기록관리 담당자', contact: '02-000-0000', source: '다건 일괄 판정' });
check('통보서 — 확정 결과 건수가 의결서와 같음(판정·의결을 다시 하지 않음)',
  ['계', '이관', '폐기', '재책정', '보류', '미정'].every((k) => nt.counts[k] === rs.counts[k]), JSON.stringify(nt.counts));
check('통보서 — 생산부서별로 묶임(빈 칸은 미지정)',
  nt.byDept.length === 3 && nt.byDept[0].dept === '총무과' && nt.byDept[1].dept === '기획과' && nt.byDept.some((d) => d.dept === '생산부서 미지정')
  && nt.byDept.reduce((a, d) => a + d.계, 0) === nt.counts.계, nt.byDept.map((d) => `${d.dept}:${d.계}`).join(' '));
check('통보서 — 이관 기한은 transfer_schedule 그대로', (() => {
  const row = decDept.find((r) => r.decision.result === '이관');
  const it = nt.items.find((x) => x.result === '이관');
  const t = bm.transferSchedule({ end_year: row.end_year, retention: row.retention, form: row.form, org: row.org, basis_date: '2026-12-05' });
  return it.dueDate === t.office.applied && it.due.includes(t.office.applied) && /^\d{4}-\d{2}-\d{2}$/.test(it.dueDate) && !it.due.includes('undefined');
})());
check('통보서 — 폐기·재책정·보류는 법정 기한이 없음을 그대로 적음',
  nt.items.filter((x) => x.result === '폐기' || x.result === '재책정' || x.result === '보류').every((x) => x.due.startsWith('법정 기한 없음') && x.dueDate === ''));
check('통보서 — 근거 조문에 묶음 조문이 붙음',
  nt.items.find((x) => x.result === '폐기').law.startsWith('법 제27조①·시행령 제43조①')
  && nt.items.find((x) => x.result === '이관').law.startsWith('법 제19조·시행령 제31조'));
const ntDoc = notification.notificationDocHTML(nt);
check('통보서 — 문서번호·수신·발신·제목·관련',
  ntDoc.includes('문서번호: 기록관-2026-12호') && ntDoc.includes('각 생산부서(처리과)장') && ntDoc.includes('○○기관') && ntDoc.includes('제 목') && ntDoc.includes('제2026-1호'),
  ['문서번호: 기록관-2026-12호', '각 생산부서', '○○기관', '제 목', '제2026-1호'].filter((t) => !ntDoc.includes(t)).join(','));
check('통보서 — 부서별 처분 현황·부서별 대상 내역·후속 조치·결재란',
  ntDoc.includes('3. 부서별 처분 현황') && ntDoc.includes('4. 부서별 대상 내역') && ntDoc.includes('5. 후속 조치')
  && ntDoc.includes('6. 문의 및 확인할 사항') && ntDoc.includes('기안') && ntDoc.includes('직인 생략'));
check('통보서 — 후속 조치에 묶음별 할 일이 나옴',
  ntDoc.includes('이관 대상') && ntDoc.includes('폐기 대상') && ntDoc.includes('보존기간 재책정') && ntDoc.includes('보류 대상') && ntDoc.includes('집행은 담당자'));
check('통보서 — A4·Word 호환 머리말', ntDoc.includes('@page{size:A4') && ntDoc.includes('urn:schemas-microsoft-com:office:word') && ntDoc.includes('<meta charset="utf-8">'));
check('통보서 — 미정이 있으면 결재용이 아니라고 적고 잠금 상태', (() => {
  const inc = notification.buildNotification(expireRows, { now: '2026-12-05 14:20' });
  const d = notification.notificationDocHTML(inc);
  return inc.complete === false && inc.counts.미정 === expireRows.length && d.includes('확정된 결과만 통보해야') && d.includes('미정');
})());
check('통보서 — 대상 0건이어도 한 부가 된다', (() => {
  const empty = notification.buildNotification([], { now: '2026-12-05' });
  const d = notification.notificationDocHTML(empty);
  return empty.complete === false && d.includes('대상 없음') && d.includes('대상이 없습니다');
})());
check('통보서 — 생산부서명 HTML 이스케이프', (() => {
  const d = notification.notificationDocHTML(notification.buildNotification([{ ...decDept[0], dept: '<b>과</b>' }], { now: TODAY }));
  return !d.includes('<b>과</b>') && d.includes('&lt;b&gt;과&lt;/b&gt;');
})());
check('통보서 파일 이름 — 기록물_처분결과_통보서_날짜.doc', notification.notificationFileName(nt) === '기록물_처분결과_통보서_2026-12-05.doc', notification.notificationFileName(nt));
check('통보서는 스크립트·외부 호출을 쓰지 않음', !ntDoc.includes('<script') && !ntDoc.includes('fetch(') && !ntDoc.includes('href="http'));
check('페이지 엔진이 같은 통보서를 만든다', !!page && typeof page.buildNotification === 'function'
  && page.notificationDocHTML(page.buildNotification(decDept, { no: '기록관-2026-12호', date: '2026-12-05', now: '2026-12-05 14:20' }))
  === notification.notificationDocHTML(notification.buildNotification(decDept, { no: '기록관-2026-12호', date: '2026-12-05', now: '2026-12-05 14:20' })));

// ── 17. 📊 보존기간 × 처분구분 교차 매트릭스 — 준칙 1,329행을 그대로 세다 ──
const matrix = await import(path.join(ROOT, 'mcp/lib/matrix.js'));
const csvText = fs.readFileSync(path.join(ROOT, 'plugins/records-skills/skills/retention-review/assets/common/common_task_criteria.csv'), 'utf8');
const cellsOf = (line) => {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i += 1; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur); return out;
};
const unitRows = csvText.replace(/^\ufeff/, '').trim().split(/\r?\n/).slice(1).map(cellsOf);
const MX = matrix.disposeMatrix(unitRows, { year: 2025, minima: demo.minima, today: TODAY });
check('매트릭스 — 준칙 1,329행 전체를 센다', MX.totals.계 === 1329 && MX.judged.length === 1329, String(MX.totals.계));
check('매트릭스 — 칸 합 = 가로 합 = 세로 합 = 전체',
  Object.values(MX.cells).reduce((a, c) => a + c.계, 0) + MX.extras.reduce((a, x) => a + x.계, 0) === MX.totals.계
  && MX.totals.이관 + MX.totals.평가심의 + MX.totals.보류 === MX.totals.계);
check('매트릭스 — 판정은 judgeRow와 같음(앞 40행 대조)', unitRows.slice(0, 40).every((r, i) => {
  const one = batch.judgeRow({ name: r[4], retention: r[5], end_year: 2025, form: '전자', org: '기록관' }, { today: TODAY, minima: demo.minima });
  return one.disposition === MX.judged[i].disposition && one.bucket === MX.judged[i].bucket;
}));
check('매트릭스 — 영구는 모두 이관, 10년 이하는 폐기(평가심의) 또는 확인이 필요한 보류',
  MX.cells['영구'].이관 === MX.cells['영구'].계 && MX.cells['영구'].계 > 0
  && ['10년', '5년', '3년', '1년'].every((p) => MX.cells[p].이관 === 0 && MX.cells[p].평가심의 > 0)
  && MX.cells['5년'].보류 === MX.judged.filter((j) => j.bucket === '5년' && j.check === '법정 최소 미달').length);
check('매트릭스 — 생산연도를 2015로 두면 준영구·30년이 이관으로 바뀐다(부칙 제17조①)', (() => {
  const old = matrix.disposeMatrix(unitRows, { year: 2015, minima: demo.minima, today: TODAY });
  return old.cells['준영구'].이관 === old.cells['준영구'].계 && old.cells['30년'].이관 === old.cells['30년'].계
    && MX.cells['준영구'].보류 === MX.cells['준영구'].계 && MX.cells['30년'].보류 === MX.cells['30년'].계;
})());
check('매트릭스 — 7종 밖의 기간은 기타 줄로 새지 않게 모음', Array.isArray(MX.extras) && MX.extras.every((x) => x.계 > 0));
check('페이지 엔진이 같은 매트릭스를 센다', !!page && typeof page.disposeMatrix === 'function'
  && eq(page.disposeMatrix(unitRows, { year: 2025, minima: demo.minima, today: TODAY }).totals, MX.totals)
  && eq(page.disposeMatrix(unitRows, { year: 2025, minima: demo.minima, today: TODAY }).cells, MX.cells));
check('페이지 엔진에 notification.js·matrix.js 해시', html.includes(`sha256:${sha16(path.join(ROOT, 'mcp/lib/notification.js'))}`) && html.includes(`sha256:${sha16(path.join(ROOT, 'mcp/lib/matrix.js'))}`));

// ── 15. 보존기간 재책정 검토서 — 후보·법정 최소 올림·사유·결재란 ────────
const rereview = await import(path.join(ROOT, 'mcp/lib/rereview.js'));
const jbR = batch.judgeBatch(demo.batch[0].rows, { today: TODAY, minima: demo.minima });
const RC = rereview.rereviewCandidates(jbR.rows, { base_year: 2026 });
check('재책정 후보 — 법정 최소 미달 2건이 먼저, 이어 만료 4건',
  RC.length === 6 && RC[0].reKind === 'legal' && RC[1].reKind === 'legal' && RC.filter((r) => r.reKind === 'expire').length === 4,
  RC.map((r) => `${r.name}:${r.reKind}`).join(','));
check('법정 최소를 7종으로 올림 — 10년은 그대로, 2년은 3년, 20년은 30년',
  rereview.rereviewCeil('10년') === '10년' && rereview.rereviewCeil('2년') === '3년' && rereview.rereviewCeil('20년') === '30년');
check('준영구 70년 경과만 평가 후보(1960년 이하는 아직)',
  rereview.rereviewKind({ retention: '준영구', end_year: 1950, disposition: '보류' }, 2026) === 'semi'
  && rereview.rereviewKind({ retention: '준영구', end_year: 1960, disposition: '보류' }, 2026) === '');
check('이관·비밀·기간 미확인 철은 재책정 후보가 아님',
  !RC.some((r) => r.name === '인사 발령 대장' || r.name === '2025년 준공 도면' || r.bucket === '기간 미확인'));
check('법정 최소 미달 의견에 조문·권고가 붙음',
  RC[0].reOpinion.includes('의료법 시행규칙') && RC[0].reRecommend === '10년' && RC[1].reOpinion.includes('2년') && RC[1].reRecommend === '3년');
const rrItems = RC.map((r) => ({ ...r, review: { period: r.reRecommend, reason: r.reRecommend ? 'legal' : '', note: '' } }));
const rr = rereview.buildRereview(rrItems, { no: '기록관-2026-7', org: '○○기관', dept: '기록관', writer: '기록관리 담당자', date: '2026-12-05', now: '2026-12-05 15:00', target: 8, source: '다건 일괄 판정' });
check('검토서 — 재책정 2건 · 검토 중 4건 · 내려받기 가능', rr.counts.재책정 === 2 && rr.counts.검토중 === 4 && rr.complete, JSON.stringify(rr.counts));
check('검토서 — 영구 권고는 기간이 아니라 구분이 바뀜', rereview.rereviewDelta('10년', '영구') === '영구로' && rereview.rereviewDelta('5년', '10년') === '+5년' && rereview.rereviewDelta('10년', '5년') === '−5년');
const rrLow = rereview.buildRereview(RC.map((r, i) => ({ ...r, review: { period: i === 0 ? '5년' : r.reRecommend, reason: 'legal', note: '' } })), { now: '2026-12-05 15:00' });
check('검토서 — 법정 최소보다 짧은 권고는 내려받기 잠금', rrLow.counts.미달 === 1 && rrLow.complete === false);
const rrNoReason = rereview.buildRereview(RC.map((r) => ({ ...r, review: { period: r.reRecommend, reason: '', note: '' } })), { now: '2026-12-05 15:00' });
check('검토서 — 사유 없는 재책정은 내려받기 잠금', rrNoReason.counts.사유없음 === 2 && rrNoReason.complete === false);
const rrKeep = rereview.buildRereview(RC.map((r) => ({ ...r, review: { period: '현행 유지', reason: '', note: '' } })), { now: '2026-12-05 15:00' });
check('검토서 — 현행 유지는 재책정으로 세지 않음', rrKeep.counts.재책정 === 0 && rrKeep.counts.유지 === 6 && rrKeep.complete === false);
const rrDoc = rereview.rereviewDocHTML(rr);
check('검토서 — A4·원안→권고·사유·법령 근거·결재란·정수점검',
  rrDoc.includes('@page{size:A4') && rrDoc.includes('urn:schemas-microsoft-com:office:word')
  && rrDoc.includes('원안 보존기간 → 재책정 권고') && rrDoc.includes('의료법 시행규칙')
  && rrDoc.includes('6. 결재란') && rrDoc.includes('기록관장') && rrDoc.includes('시행규칙 제31조'));
check('검토서 — 문서번호·작성일·기관명이 그대로 들어감',
  rrDoc.includes('기록관-2026-7') && rrDoc.includes('2026-12-05') && rrDoc.includes('○○기관'));
check('검토서 — 바깥으로 보내는 주소가 없음(외부 전송 0)', !/(?:src|href)="https?:/.test(rrDoc));
check('페이지 엔진이 같은 검토서를 만든다', !!page && eq(page.buildRereview(rrItems, { no: '기록관-2026-7', date: '2026-12-05', now: '2026-12-05 15:00', target: 8 }).counts, rr.counts)
  && page.rereviewDocHTML(page.buildRereview(rrItems, { date: '2026-12-05', now: '2026-12-05 15:00' })).includes('보존기간 재책정 검토서'));
check('bm.js가 재책정 검토서 함수를 그대로 내보냄', typeof bm.rereviewCandidates === 'function' && typeof bm.buildRereview === 'function' && typeof bm.rereviewDocHTML === 'function');
check('페이지 엔진에 rereview.js 해시', html.includes(`sha256:${sha16(path.join(ROOT, 'mcp/lib/rereview.js'))}`));

// ── 16. 기록물 인계인수·처분 사전점검 — 다섯 문항 → 적용 조문·권고 처분·A4 점검표 12항목 ──
const pre = await import(path.join(ROOT, 'mcp/lib/precheck.js'));
const PRE_TODAY = '2026-12-06';
const ADV = (x) => pre.precheckAdvise(x, { today: PRE_TODAY, minima: demo.minima });
check('사전점검 — 다섯 문항(유형·생산연도·보존기간·열람 빈도·분쟁·감사)',
  pre.PRECHECK_STEPS.length === 5 && eq(pre.PRECHECK_STEPS.map((s) => s.key), ['form', 'year', 'retention', 'use', 'dispute']));
check('사전점검 — 점검표 12항목', pre.PRECHECK_ITEMS.length === 12 && pre.PRECHECK_ITEMS.every((it, i) => it.no === i + 1 && it.item && it.basis));
check('사전점검 — 연도 선택지 31개(올해~30년 전)', pre.precheckYearChoices(2026).length === 31 && pre.precheckYearChoices(2026)[0].v === '2026');
const preCases = [
  ['만호 5년·열람 드문·분쟁 없음 → 폐기', { form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'no' }, '폐기'],
  ['영구·30년 이상 → 이관', { form: '전자', year: 2023, retention: '영구', use: 'often', dispute: 'no' }, '이관'],
  ['준영구 → 이관', { form: '비전자', year: 2024, retention: '준영구', use: 'some', dispute: 'no' }, '이관'],
  ['기간 남음 → 보류', { form: '전자', year: 2024, retention: '5년', use: 'rare', dispute: 'no' }, '보류'],
  ['분쟁 진행 중 → 보류', { form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'yes' }, '보류'],
  ['분쟁 확인 전 → 보류', { form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'unknown' }, '보류'],
  ['만호 + 열람 잦음 → 재책정', { form: '전자', year: 2019, retention: '5년', use: 'often', dispute: 'no' }, '재책정'],
  ['법정 최소 미달(진료기록부 3년) → 재책정', { form: '전자', year: 2024, retention: '3년', use: 'rare', dispute: 'no', name: '진료기록부' }, '재책정'],
  ['준영구 70년 경과 → 보류(평가 대상)', { form: '비전자', year: 1950, retention: '준영구', use: 'rare', dispute: 'no' }, '보류'],
];
const preBad = preCases.filter(([, x, want]) => ADV(x).recommend !== want);
check('사전점검 — 아홉 가지 권고 처분이 맞음', preBad.length === 0, preBad.map(([l, x]) => `${l}→${ADV(x).recommend}`).join(', '));
check('사전점검 — 법정 최소 미달이 분쟁보다 먼저(처분 전 재책정)', ADV({ form: '전자', year: 2024, retention: '3년', use: 'rare', dispute: 'yes', name: '진료기록부' }).recommend === '재책정');
const advTr = ADV({ form: '전자', year: 2023, retention: '영구', use: 'often', dispute: 'no' });
check('사전점검 — 이관 권고에 법 제19조·시행령 제31조가 붙음', advTr.cites.some((c) => c.key === 'art19') && advTr.cites.some((c) => c.key === 'ord31') && !!advTr.transfer);
check('사전점검 — 만료 권고에 법 제27조①·시행령 제43조①이 붙음',
  ADV({ form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'no' }).cites.some((c) => c.art === '제27조①')
  && ADV({ form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'no' }).cites.some((c) => c.art === '제43조①'));
check('사전점검 — 준영구만 시행령 제43조②가 붙음', advTr.cites.every((c) => c.art !== '제43조②')
  && ADV({ form: '비전자', year: 1950, retention: '준영구', use: 'rare', dispute: 'no' }).cites.some((c) => c.art === '제43조②'));
const preItems = pre.precheckItems({ form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'no' }, ADV({ form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'no' }));
const preCnt = pre.precheckCounts(preItems);
check('사전점검 — 점검표 12항목 상태 합 = 12', preCnt.계 === 12 && preCnt.해당 + preCnt['확인 필요'] + preCnt['해당 없음'] === 12, JSON.stringify(preCnt));
check('사전점검 — 만료 철은 4·7번이 ‘해당’, 이관 미대상', preItems[3].state === '해당' && preItems[6].state === '해당' && preItems[4].state === '해당 없음');
const preFull = pre.buildPrecheck({ form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'no', name: '근로자 명부' }, { today: PRE_TODAY, now: '2026-12-06 09:00', no: '기록관-2026-9', org: '○○기관', dept: '기록관', writer: '기록관리 담당자', minima: demo.minima });
check('사전점검 — 다섯 문항을 채우면 내려받기 가능(complete)', preFull.complete === true && preFull.adv.recommend === '폐기' && preFull.counts.계 === 12);
const preHalf = pre.buildPrecheck({ form: '전자', year: 2019 }, { today: PRE_TODAY, now: '2026-12-06 09:00' });
check('사전점검 — 문항이 남으면 내려받기 잠금', preHalf.complete === false && preHalf.adv.recommend === '');
const preDoc = pre.precheckDocHTML(preFull);
check('사전점검 — A4·Word 머리말·점검표 12항목·법령 근거·결재란',
  preDoc.includes('@page{size:A4') && preDoc.includes('urn:schemas-microsoft-com:office:word')
  && preDoc.includes('4. 점검표 (12항목)') && preDoc.includes('3. 적용 조문') && preDoc.includes('6. 결재란') && preDoc.includes('기록관장'));
check('사전점검 — 점검표 ☑/☐ 표시 36칸(12항목 × 3결과)', (preDoc.match(/[☑☐]/g) || []).length === 36);
check('사전점검 — 문서에 문서번호·기관명·철 이름·권고가 들어감',
  preDoc.includes('기록관-2026-9') && preDoc.includes('○○기관') && preDoc.includes('근로자 명부') && preDoc.includes('폐기 후보'));
check('사전점검 — 바깥으로 보내는 주소가 없음(외부 전송 0)', !/(?:src|href)="https?:/.test(preDoc));
check('사전점검 — 파일 이름·UTF-8 BOM 내려받기', pre.precheckFileName(preFull) === '기록물_인계인수_처분_사전점검_체크리스트_2026-12-06.doc'
  && html.includes("const blob=new Blob(['\\ufeff'+text]"));
check('사전점검 — 페이지 엔진이 같은 권고·같은 문서를 만든다',
  !!page && page.precheckAdvise({ form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'no' }, { today: PRE_TODAY, minima: demo.minima }).recommend === '폐기'
  && eq(page.buildPrecheck({ form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'no' }, { today: PRE_TODAY, now: '2026-12-06 09:00' }).counts, pre.buildPrecheck({ form: '전자', year: 2019, retention: '5년', use: 'rare', dispute: 'no' }, { today: PRE_TODAY, now: '2026-12-06 09:00' }).counts)
  && page.precheckDocHTML(pre.buildPrecheck({ form: '전자', year: 2023, retention: '영구', use: 'often', dispute: 'no' }, { today: PRE_TODAY, now: '2026-12-06 09:00' })).includes('기록물 인계인수·처분 사전점검 체크리스트'));
check('bm.js가 사전점검 함수를 그대로 내보냄', typeof bm.precheckAdvise === 'function' && typeof bm.buildPrecheck === 'function' && typeof bm.precheckDocHTML === 'function');
check('페이지 엔진에 precheck.js 해시', html.includes(`sha256:${sha16(path.join(ROOT, 'mcp/lib/precheck.js'))}`));

// ── 17. 감사 대비 기록물 관리 실태 점검표·증빙 요약서 — 기관 유형 3종 → 조문별 점검 → 증빙 연계 → A4 ──
const sv = await import(path.join(ROOT, 'mcp/lib/survey.js'));
const SV_TODAY = '2026-12-06';
const SV_LINK = {
  batch: { n: 6, '이관': 2, '평가심의': 3, '보류': 1, legalMiss: 1, overdue: 0, needsCheck: 1 },
  resolution: { n: 3, '폐기': 2, '이관': 1, '재책정': 0, '보류': 0, '미정': 0 },
  rereview: { n: 2, '재책정': 1 },
  timeline: { past: 12, pastTransfer: 4, pastDispose: 8 },
  units: { n: 258 },
};
const svItems = (k) => sv.surveyItems(k);
check('감사 점검 — 기관 유형 3종(중앙부처·지자체·공공기관)', eq(sv.SURVEY_ORGS.map((o) => o.key), ['central', 'local', 'public'])
  && sv.SURVEY_ORGS.every((o) => o.unit && o.arch && o.review));
check('감사 점검 — 영역 5종 · 항목 28개(기관 유형별)', sv.SURVEY_AREAS.length === 5 && svItems('central').length === 28 && svItems('local').length === 28);
check('감사 점검 — 연번 1..N 연속 · 근거·증빙이 빈 항목 없음',
  svItems('central').every((it, i) => it.no === i + 1 && it.item && it.basis && it.evidence && it.areaLabel));
check('감사 점검 — 공공기관은 자체 보존 항목이 있고 비밀 이관 항목은 없음',
  svItems('public').some((it) => it.basis.includes('시행령 제40조④')) && !svItems('public').some((it) => it.basis.includes('시행령 제68조'))
  && svItems('central').some((it) => it.basis.includes('시행령 제68조')));
check('감사 점검 — 조문 표기(법 제27조①·제27조의2①·시행령 제43조①②·시행규칙 제31조·별표 14)',
  ['제27조①', '제27조의2①', '제43조①·②·⑤', '제31조·별표 14', '제40조①④'].every((a) => sv.SURVEY_LAWS.some((l) => l.art === a))
  && sv.SURVEY_LAWS.some((l) => l.art.includes('제35조①·②·④')));
const svRows = sv.surveyChecklist('central', SV_LINK);
const svCnt = sv.surveyCounts(svRows);
check('감사 점검 — 상태 합 = 항목 수(28)', svCnt.계 === 28 && svCnt.적합 + svCnt['보완 필요'] + svCnt['확인 필요'] + svCnt['해당 없음'] === 28, JSON.stringify(svCnt));
check('감사 점검 — 법정 최소 미달 1건 → 법정 최소 항목이 보완 필요',
  svRows.find((r) => r.auto === 'legal').state === '보완 필요' && /미달 1건/.test(svRows.find((r) => r.auto === 'legal').note));
check('감사 점검 — 의결 미정 0건 → 의결 항목 적합, 미정 1건이면 보완 필요',
  svRows.find((r) => r.auto === 'decision').state === '적합'
  && sv.surveyChecklist('central', { ...SV_LINK, resolution: { n: 3, '폐기': 2, '이관': 1, '재책정': 0, '보류': 0, '미정': 1 } }).find((r) => r.auto === 'decision').state === '보완 필요');
check('감사 점검 — 이관 기한 경과 4건 → 이관·연장 항목이 보완 필요',
  svRows.find((r) => r.auto === 'transfer').state === '보완 필요' && svRows.find((r) => r.auto === 'overdue').state === '보완 필요');
const svEmpty = sv.surveyCounts(sv.surveyChecklist('local', {}));
check('감사 점검 — 연계 증빙이 없으면 확인 필요로 남김(적합으로 올리지 않음)',
  svEmpty.적합 === 0 && svEmpty['확인 필요'] === 28 && svEmpty.판정 === '확인 필요', JSON.stringify(svEmpty));
const svFull = sv.buildSurvey({ org: 'public', link: SV_LINK, orgName: '한국○○공사', dept: '경영지원팀', writer: '김기록', subject: '기록물 관리 전반' },
  { now: '2026-12-06 10:00', no: '감사대비-2026-3' });
check('감사 점검 — buildSurvey를 거쳐도 의결 건수가 남음(두 번 정리해도 숫자 유지)',
  /폐기 2 · 이관 1/.test(svFull.rows.find((r) => r.auto === 'decision').note));
const svDoc = sv.surveyDocHTML(svFull);
check('감사 점검 — A4·Word 머리말·8장·결재란·기관 유형', svDoc.includes('@page{size:A4') && svDoc.includes('urn:schemas-microsoft-com:office:word')
  && ['1. 기관 유형과 적용 기준', '2. 판정 요약', '3. 실태 점검표', '4. 증빙 연계 요약', '5. 기관 유형별 요건 비교', '6. 법령 근거', '7. 결재란', '8. 확인할 사항']
    .every((h) => svDoc.includes(h))
  && svDoc.includes('기록관장') && svDoc.includes('공공기관·공기업'));
check('감사 점검 — 판정 표시 수 = 항목 수(한 항목 한 표시)',
  (svDoc.match(/[○△□—] (적합|보완 필요|확인 필요|해당 없음)/g) || []).length === 28);
check('감사 점검 — 증빙 요약에 일괄 판정·의결서·검토서·처분 일정이 들어감',
  svDoc.includes('다건 일괄 판정 결과') && svDoc.includes('6건') && svDoc.includes('기록물평가심의회 의결서')
  && svDoc.includes('보존기간 재책정 검토서') && svDoc.includes('기한 경과 12건'));
check('감사 점검 — 기관 유형 3종 비교표에 세 유형이 모두 나옴',
  sv.SURVEY_ORGS.every((o) => svDoc.includes(o.arch.slice(0, 8))));
check('감사 점검 — 문서번호·기관명·담당자·점검일이 그대로 들어감',
  svDoc.includes('감사대비-2026-3') && svDoc.includes('한국○○공사') && svDoc.includes('김기록') && svDoc.includes('2026-12-06'));
check('감사 점검 — 바깥으로 보내는 주소가 없음(외부 전송 0)', !/(?:src|href)="https?:/.test(svDoc));
check('감사 점검 — 파일 이름(.doc)과 UTF-8 BOM 내려받기', sv.surveyFileName(svFull) === '감사대비_기록물관리_실태점검_증빙요약서_2026-12-06.doc'
  && html.includes("const blob=new Blob(['\\ufeff'+text]"));
const svEvEmpty = sv.surveyEvidence(sv.buildSurvey({ org: 'central', link: {} }, { date: SV_TODAY }));
check('감사 점검 — 증빙이 없으면 미작성으로 적음(없는 증빙을 있다고 하지 않음)',
  svEvEmpty.filter((e) => e.state === '미작성').length === 3 && svEvEmpty.every((e) => !e.count.startsWith('-') && e.name));
check('감사 점검 — 페이지 엔진이 같은 판정·같은 문서를 만든다',
  !!page && eq(page.surveyChecklist('central', SV_LINK).map((r) => r.state), svRows.map((r) => r.state))
  && eq(page.buildSurvey({ org: 'public', link: SV_LINK }, { now: '2026-12-06 10:00' }).counts, sv.buildSurvey({ org: 'public', link: SV_LINK }, { now: '2026-12-06 10:00' }).counts)
  && page.surveyDocHTML(sv.buildSurvey({ org: 'local', link: SV_LINK }, { now: '2026-12-06 10:00' })).includes('감사 대비 기록물 관리 실태 점검표 및 증빙 요약서'));
check('bm.js가 감사 점검 함수를 그대로 내보냄', typeof bm.surveyChecklist === 'function' && typeof bm.buildSurvey === 'function' && typeof bm.surveyDocHTML === 'function');
check('페이지 엔진에 survey.js 해시', html.includes(`sha256:${sha16(path.join(ROOT, 'mcp/lib/survey.js'))}`));

let all = true;
for (const [label, ok, detail] of results) {
  all = all && ok;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}
const n = results.filter((r) => r[1]).length;
console.log(`\nRESULT: ${all ? 'PASS' : 'FAIL'} — 일괄 판정 시험 ${n}/${results.length}`);
process.exit(all ? 0 : 1);
