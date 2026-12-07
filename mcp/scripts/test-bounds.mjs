#!/usr/bin/env node
// 보존기간 경계 시험 — 영구·준영구·40년·30년·10년·5년·3년·1년이
//   ① 한 줄로 서는지(순위) ② 같은 줄에 묶이는지(버킷) ③ 처분이 갈리는 자리(판정)를 고정한다.
//
//   2026-12-07 감사에서 드러난 두 가지를 다시는 놓치지 않기 위한 시험이다.
//     · rankOf 가 연수를 숫자 그대로 돌려주어 영구가 40년·25년 아래로 밀리던 정렬 결함
//     · 30년 경계(29년=평가심의 / 30년=이관 또는 개정 시행령 확인)가 문서에만 있고 시험에 없던 것
//
//   node mcp/scripts/test-bounds.mjs
import { rankOf, compareMinimum } from '../lib/rules.js';
import { judgeRow, judgeBatch, bucketOf, summarize, MAX_ROWS } from '../lib/batch.js';

const TODAY = '2026-12-07';
const checks = [];
const check = (label, ok, detail = '') => checks.push([label, !!ok, detail]);
const J = (row, minima = []) => judgeRow(row, { today: TODAY, minima });

// ── 1. 한 척도 — 여덟 칸이 빠짐없이 내려간다 ─────────────────────────────
const LADDER = ['영구', '준영구', '40년', '30년', '10년', '5년', '3년', '1년'];
const ranks = LADDER.map((p) => rankOf(p));
check('여덟 칸이 모두 읽힌다', ranks.every((r) => typeof r === 'number'), JSON.stringify(ranks));
check('영구 > 준영구 > 40년 > 30년 > 10년 > 5년 > 3년 > 1년',
  ranks.every((r, i) => i === 0 || ranks[i - 1] > r), LADDER.map((p, i) => `${p}=${ranks[i]}`).join(' '));
check('준영구는 어떤 연수보다도 위 (100년 포함)', rankOf('준영구') > rankOf('100년') && rankOf('영구') > rankOf('100년'));
check('40년 > 25년 > 30년 아님 — 30년과 40년 사이에 25년이 끼지 않는다',
  rankOf('40년') > rankOf('30년') && rankOf('30년') > rankOf('25년'));
check('1년 미만 표기는 1년보다 아래', rankOf('1년 미만') < rankOf('1년') && rankOf('6개월') < rankOf('1년'));

// ── 2. 버킷 — 같은 줄에 묶이는 자리 ──────────────────────────────────────
const BUCKETS = [['영구', '영구'], ['준영구', '준영구'], ['40년', '40년'], ['30년 이상', '30년'],
  ['30년', '30년'], ['10년', '10년'], ['5년', '5년'], ['3년', '3년'], ['1년', '1년'],
  ['6개월', '1년 미만'], ['', '기간 미확인']];
check('기간 → 버킷 11종', BUCKETS.every(([p, b]) => bucketOf(p) === b),
  BUCKETS.filter(([p, b]) => bucketOf(p) !== b).map(([p]) => p).join(','));

// ── 3. 판정 경계 — 30년이 갈림길 ─────────────────────────────────────────
const d = (row, minima) => J({ name: '시험 기록물', form: '전자', org: '기록관', ...row }, minima);

const p29 = d({ retention: '29년', end_year: 2020 });
const p30old = d({ retention: '30년', end_year: 2015 });
const p30new = d({ retention: '30년', end_year: 2021 });
const p40old = d({ retention: '40년', end_year: 2015 });
const p40new = d({ retention: '40년', end_year: 2024 });
const yonggu = d({ retention: '영구', end_year: 2020 });
const yongguNew = d({ retention: '영구', end_year: 2021 });
const jun = d({ retention: '준영구', end_year: 2020 });

check('29년은 평가심의 (30년 미만)', p29.disposition === '평가심의', p29.disposition + ' ' + p29.basis);
check('29년 만료 연도 = 2020+29 = 2049', p29.actionYear === 2049, String(p29.actionYear));
check('30년·2015는 종전 규정 이관(2026년)', p30old.disposition === '이관' && p30old.actionYear === 2026,
  `${p30old.disposition} ${p30old.actionYear}`);
check('30년·2021은 개정 시행령 확인 전 보류', p30new.disposition === '보류' && p30new.check === '개정 시행령 확인',
  `${p30new.disposition} ${p30new.check} ${p30new.actionYear}`);
check('40년·2015는 이관(종료연도+11)', p40old.disposition === '이관' && p40old.actionYear === 2026,
  `${p40old.disposition} ${p40old.actionYear}`);
check('40년·2024는 2027년 이후라 보류(개정 시행령 확인)', p40new.disposition === '보류' && p40new.actionYear === 2030,
  `${p40new.disposition} ${p40new.actionYear}`);
check('영구는 언제나 이관 — 2020년 종료는 부칙 제17조①로 2031년',
  yonggu.disposition === '이관' && yonggu.actionYear === 2031, `${yonggu.disposition} ${yonggu.actionYear}`);
check('영구·2021년 종료는 종료연도+6 = 2027년',
  yongguNew.disposition === '이관' && yongguNew.actionYear === 2027, `${yongguNew.disposition} ${yongguNew.actionYear}`);
check('영구 basis 에 종료연도+6 이 적힌다', /종료연도\+6/.test(yonggu.basis), yonggu.basis);
check('준영구도 30년 이상으로 보아 이관/보류 갈림길에 선다',
  ['이관', '보류'].includes(jun.disposition) && jun.bucket === '준영구', `${jun.disposition} ${jun.bucket}`);

// ── 4. 판정 경계 — 30년 미만은 기간이 끝난 해에 평가심의 ────────────────
const below = [['10년', 2020, 2030], ['5년', 2025, 2030], ['3년', 2024, 2027], ['1년', 2025, 2026]];
const belowBad = below.filter(([p, y, want]) => {
  const r = d({ retention: p, end_year: y });
  return r.disposition !== '평가심의' || r.actionYear !== want;
});
check('10·5·3·1년은 모두 평가심의, 만료 연도가 맞다', belowBad.length === 0,
  belowBad.map(([p]) => p).join(','));
check('평가심의 basis 에 법 제27조①·시행령 제43조① 이 적힌다',
  /법 제27조①·시행령 제43조①/.test(d({ retention: '5년', end_year: 2025 }).basis));
check('6개월은 1년 미만 버킷 + 평가심의', (() => {
  const r = d({ retention: '6개월', end_year: 2025 });
  return r.bucket === '1년 미만' && r.disposition === '평가심의';
})());
check('읽지 못하는 기간은 보류·기간 미확인', (() => {
  const r = d({ retention: '수시', end_year: 2025 });
  return r.disposition === '보류' && r.bucket === '기간 미확인' && /읽지 못했/.test(r.basis);
})());
check('생산연도가 없으면 보류', d({ retention: '5년', end_year: '' }).disposition === '보류');

// ── 5. 법정 최소 대조 경계 ───────────────────────────────────────────────
const MIN = [{ word: '진료기록부', per: '5년', law: '의료법 시행규칙', art: '제23조', what: '진료기록부' }];
const low = d({ name: '진료기록부', retention: '3년', end_year: 2020 }, MIN);
const same = d({ name: '진료기록부', retention: '5년', end_year: 2020 }, MIN);
const high = d({ name: '진료기록부', retention: '10년', end_year: 2020 }, MIN);
const cmp = compareMinimum([{ name: '진료기록부', period: '3년' }], MIN)[0];
check('법정 최소 5년 vs 기준표 3년 → 미달', /법정 최소 미달/.test(cmp.judge), cmp.judge);
check('미달은 기간과 무관하게 보류', low.disposition === '보류' && low.check === '법정 최소 미달', `${low.disposition} ${low.check}`);
check('같으면 평가심의로 진행', same.disposition === '평가심의' && same.legalKind === '같음', same.disposition);
check('기준보다 길면 이상으로 표시', high.legalKind === '이상', high.legalKind);
check('기준에 없는 이름은 기준 없음', compareMinimum([{ name: '없는 기록물', period: '1년' }], MIN)[0].judge.startsWith('법정 최소 기준 없음'));

// ── 6. 비밀기록물은 기간과 무관하게 보류 ─────────────────────────────────
const sLong = d({ retention: '40년', end_year: 2015, classified: true });
const sShort = d({ retention: '1년', end_year: 2025, classified: true });
check('비밀·40년도 보류(이관 확정하지 않음)', sLong.disposition === '보류' && sLong.check === '비밀기록물', sLong.disposition);
check('비밀·1년도 보류(보호기간 확인 전)', sShort.disposition === '보류' && sShort.check === '비밀기록물', sShort.disposition);
check('비밀 장기 보존은 부칙 제19조를 안내', /부칙 제19조/.test(sLong.basis), sLong.basis.slice(0, 40));

// ── 7. 요약표 — 여덟 칸이 한 번에, 긴 기간부터 ───────────────────────────
const rows = LADDER.map((p, i) => ({ name: `기록 ${p}`, retention: p, end_year: 2015 + i }));
const res = judgeBatch(rows, { today: TODAY });
const order = res.buckets.map((b) => b.bucket);
check('요약표가 영구 > 준영구 > 40년 > 30년 > 10년 > 5년 > 3년 > 1년',
  order.join('>') === LADDER.join('>'), order.join('>'));
check('모든 행이 한 묶음에 들어간다', res.totals.계 === LADDER.length, String(res.totals.계));
check('처분 합계 = 계', res.totals.이관 + res.totals.평가심의 + res.totals.보류 === res.totals.계);
check('버킷별 계의 합 = 전체', res.buckets.reduce((n, b) => n + b.계, 0) === LADDER.length);
check('기간 미확인은 맨 아래', summarize([...rows.map((r) => ({ bucket: bucketOf(r.retention), disposition: '보류', overdue: false, legalKind: '미확인', check: '' })),
  { bucket: '기간 미확인', disposition: '보류', overdue: false, legalKind: '미확인', check: '' }]).buckets.slice(-1)[0].bucket === '기간 미확인');

// ── 8. 상한 ──────────────────────────────────────────────────────────────
const many = Array.from({ length: MAX_ROWS + 7 }, (_, i) => ({ name: `기록 ${i}`, retention: '5년', end_year: 2020 }));
check(`${MAX_ROWS}행까지만 판정`, judgeBatch(many, { today: TODAY }).rows.length === MAX_ROWS);

let all = true;
for (const [label, ok, detail] of checks) {
  all = all && ok;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}
const n = checks.filter((c) => c[1]).length;
console.log(`\nRESULT: ${all ? 'PASS' : 'FAIL'} — 경계 판정 시험 ${n}/${checks.length}`);
process.exit(all ? 0 : 1);
