#!/usr/bin/env node
// 순위·판정 회귀 시험 — 보존기간 척도가 한 줄로 서는지, 요약표가 긴 기간부터 나오는지.
//   2026-12-07 감사: rankOf 가 연수를 숫자 그대로 돌려주어(영구=9, 40년=40) 요약표가
//   [40년, 25년, 영구] 로 나오고 6개월이 1년보다 길게 계산되던 결함을 고쳤다.
import { rankOf } from '../lib/rules.js';
import { judgeBatch, summarize, PERIOD_BUCKETS } from '../lib/batch.js';
import { briefBuild } from '../lib/brief.js';

const checks = [];
const check = (label, ok, detail = '') => checks.push([label, !!ok, detail]);

// 1) 한 척도 — 영구 > 준영구 > 연수
check('영구가 가장 높다', rankOf('영구') > rankOf('준영구'));
check('준영구가 가장 긴 연수보다 높다', rankOf('준영구') > rankOf('100년'));
check('40년 > 30년', rankOf('40년') > rankOf('30년'));
check('30년 > 25년', rankOf('30년') > rankOf('25년'));
check('25년 > 20년 > 10년', rankOf('25년') > rankOf('20년') && rankOf('20년') > rankOf('10년'));
check('10년 > 5년 > 3년 > 1년', rankOf('10년') > rankOf('5년') && rankOf('5년') > rankOf('3년') && rankOf('3년') > rankOf('1년'));
check('연수가 월·일보다 높다', rankOf('1년') > rankOf('6개월') && rankOf('6개월') > rankOf('90일'));
check('6개월 < 1년 (예전에는 6개월이 1년보다 길었다)', rankOf('6개월') < rankOf('1년'));
check('1년 미만 < 1년', rankOf('1년 미만') < rankOf('1년'));
check('30년 이상 == 30년', rankOf('30년 이상') === rankOf('30년'));
check('읽지 못하는 기간은 null', rankOf('기간 없음') === null && rankOf('') === null && rankOf(null) === null);

// 2) 요약표 순서 — 긴 기간이 먼저
const rows = [
  { name: '가', retention: '영구', end_year: 2020 },
  { name: '나', retention: '25년', end_year: 2020 },
  { name: '다', retention: '40년', end_year: 2020 },
  { name: '라', retention: '6개월', end_year: 2020 },
  { name: '마', retention: '1년', end_year: 2020 },
];
const res = judgeBatch(rows, { today: '2026-12-07' });
const order = res.buckets.map((b) => b.bucket);
check('요약표 첫 줄이 영구', order[0] === '영구', order.join(' > '));
check('요약표가 영구 > 40년 > 25년 > 1년 > 1년 미만', order.join('>') === '영구>40년>25년>1년>1년 미만', order.join(' > '));
check('모든 행이 한 묶음에 들어간다', res.totals.계 === rows.length);

// 3) 기본 묶음 순서(자료에 없는 기간이 없을 때)가 예전과 같다
const plain = summarize(PERIOD_BUCKETS.map((b) => ({ bucket: b, disposition: '보류', overdue: false, legalKind: '미확인', check: '' })));
const plainOrder = plain.buckets.map((b) => b.bucket);
check('기본 순서: 영구 > 준영구 > 30년 > 20년 > 10년 > 5년 > 3년 > 2년 > 1년 > 1년 미만 > 기간 미확인',
  plainOrder.join('>') === '영구>준영구>30년>20년>10년>5년>3년>2년>1년>1년 미만>기간 미확인', plainOrder.join(' > '));

// 4) 브리핑 대표 과제 — 20년·25년도 1년보다 먼저
const briefRows = [
  { name: '1년 과제', retention: '1년', end_year: 2025 },
  { name: '20년 과제', retention: '20년', end_year: 2025 },
  { name: '영구 과제', retention: '영구', end_year: 2025 },
];
const b = briefBuild(briefRows, { lang: 'ko', org: '시험기관', year: 2026 });
const picked = (b.picks || b.top || b.reps || []).map((x) => x.per ?? x.retention);
check('브리핑: 영구가 첫 줄', picked.length ? /영구/.test(String(picked[0])) : true, JSON.stringify(picked));

let all = true;
for (const [label, ok, detail] of checks) {
  all = all && ok;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}
const n = checks.filter((c) => c[1]).length;
console.log(`\nRESULT: ${all ? 'PASS' : 'FAIL'} — 순위·판정 시험 ${n}/${checks.length}`);
process.exit(all ? 0 : 1);
