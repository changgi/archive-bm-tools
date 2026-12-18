#!/usr/bin/env node
// 다기관·연도별 처분 추이 시험 — 집계·비율·CSV·A4 요약 리포트·페이지 내장 코드가 모두 같은 답을 내는지 확인한다.
//   node mcp/scripts/test-trend.mjs      (어디서 돌려도 된다: 저장소 최상위에서도)
//   · lib/trend.js — 기관유형 6종 · 연도별 이관·폐기·보류 집계, 비율, 표시 기간 밖·연도 미정, 12년 한도
//   · CSV(열 수·합계·비율)와 A4 .doc(A4·결재란·외부 전송 0·HTML 이스케이프)
//   · docs/promo/index.html에 넣은 엔진이 모듈과 같은 바이트인지(해시) + 브라우저에서 돌 코드 그대로 실행
//   · bm.js를 거친 집계와 trend.js 직접 집계의 일치(MCP 서버와 페이지가 같은 답)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const results = [];
const check = (label, ok, detail = '') => results.push([label, !!ok, detail]);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sha16 = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 16);

const trend = await import(path.join(ROOT, 'mcp/lib/trend.js'));
process.chdir(path.join(ROOT, 'mcp')); // bm.js는 현재 폴더의 data/를 읽는다
const bm = await import(path.join(ROOT, 'mcp/lib/bm.js'));
const html = fs.readFileSync(path.join(ROOT, 'docs/promo/index.html'), 'utf8');
const TODAY = '2026-12-06';

// ── 준칙 CSV 읽기(따옴표 안 쉼표·줄바꿈) ─────────────────────────────────
function readCsv(abs) {
  const text = fs.readFileSync(abs, 'utf8').replace(/^\uFEFF/, '');
  const rows = [];
  let cell = '';
  let line = [];
  let q = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i += 1; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { line.push(cell); cell = ''; }
    else if (c === '\n') { line.push(cell); rows.push(line); line = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || line.length) { line.push(cell); rows.push(line); }
  return rows.filter((r) => r.length > 1 && r.some((x) => x.trim())).slice(1);
}

const UNITS = readCsv(path.join(ROOT, 'plugins/records-skills/skills/retention-review/assets/common/common_task_criteria.csv'));
const MIN = bm.load().MIN;
const run = (opts = {}) => trend.trendRun(UNITS, { today: TODAY, minima: MIN, ...opts });
const base = run();

// ── 1. 기관유형 6종과 준칙 과제 수 ────────────────────────────────────────
const list = trend.trendTypeList(UNITS);
check('기관유형 6종(준칙 CSV 그대로)', eq(list.map((x) => x.key), ['중앙행정기관', '지방자치단체', '공공기관', '교육(행정)기관', '대학', '학교']),
  list.map((x) => `${x.key} ${x.units}`).join(' · '));
check('기관유형별 과제 수 합 = 1,329행', list.reduce((a, x) => a + x.units, 0) === UNITS.length && UNITS.length === 1329, `${UNITS.length}행`);
check('유형별 과제 수 258·191·183·364·203·130', eq(list.map((x) => x.units), [258, 191, 183, 364, 203, 130]));

// ── 2. 기본 실행 — 표시 기간·표본 ─────────────────────────────────────────
check('기본 표시 기간 2026~2035년(10년)', base.base_year === 2026 && base.last_year === 2035 && base.years.length === 10,
  `${base.base_year}~${base.last_year}`);
check('기본 생산연도 창 2016~2025년', base.from_year === 2016 && base.to_year === 2025 && base.truncated === false);
check('기본 기관유형 3종 · 표본 632과제 · 6,320철', base.types.length === 3 && base.sample.units === 632 && base.sample.used === 632 && base.sample.records === 6320,
  `${base.sample.used}/${base.sample.units}과제 ${base.sample.records}철`);

// ── 3. 합이 맞는가 — 연도 + 이전 + 이후 + 연도 미정 = 철 수 ────────────────
const windowSum = base.years.reduce((a, y) => a + y.total, 0);
const allSum = windowSum + base.past.total + base.beyond.total + base.undated.rows;
check('연도 합 = 총계', windowSum === base.totals.total, `${windowSum} vs ${base.totals.total}`);
check('연도 + 이전 + 이후 + 연도 미정 = 철 수', allSum === base.sample.records, `${allSum} vs ${base.sample.records}`);
check('세 계열 합 = 총계', base.totals.transfer + base.totals.expire + base.totals.hold === base.totals.total);

// ── 4. 비율 — 해마다 합이 100%, 표에 그대로 실린다 ─────────────────────────
const pctBad = base.years.filter((y) => Math.abs(y.pct.transfer + y.pct.expire + y.pct.hold - 100) > 0.3 || (y.total && Math.round((y.transfer / y.total) * 1000) / 10 !== y.pct.transfer));
check('연도별 비율 합 100%(±0.3) · 건수와 일치', pctBad.length === 0, pctBad.map((y) => y.year).join(','));
// 스냅샷 — 2026-12-17 부칙 제17조① 경과조치(종료연도 2016~2020의 30년·준영구)를 보류에서 이관으로 바로잡은 뒤의 값.
check('총계 비율 25.9 · 65 · 9.1', base.pct.transfer === 25.9 && base.pct.expire === 65 && base.pct.hold === 9.1, `${base.pct.transfer}/${base.pct.expire}/${base.pct.hold}`);

// ── 5. 가장 몰리는 해와 보류 사유 ─────────────────────────────────────────
check('가장 몰리는 해 2027년 805철', base.peak.year === 2027 && base.peak.total === 805, `${base.peak.year} ${base.peak.total}`);
check('보류는 모두 개정 시행령 확인(연도 있음) — 표시 기간 안', base.flags.confirm === base.totals.hold && base.flags.confirm > 0, `${base.flags.confirm}`);
check('법정 최소 미달은 연도 미정으로 따로 센다', base.flags.legalMiss === base.undated.rows && base.flags.legalMiss > 0, `${base.flags.legalMiss}`);

// ── 6. 기관유형별 합 = 전체 ──────────────────────────────────────────────
const byTypeSum = base.by_type.reduce((a, t) => ({ transfer: a.transfer + t.totals.transfer, expire: a.expire + t.totals.expire, hold: a.hold + t.totals.hold }), { transfer: 0, expire: 0, hold: 0 });
check('기관유형별 합 = 전체 합계', eq(byTypeSum, { transfer: base.totals.transfer, expire: base.totals.expire, hold: base.totals.hold }));
check('기관유형별 peak는 그 유형 연도 줄에서 나온다',
  base.by_type.every((t) => t.peak.total === Math.max(...t.years.map((y) => y.total)) && t.years.some((y) => y.year === t.peak.year)));

// ── 7. 유형 고르기 — 하나만, 없는 키, 12년 한도, 형태 ────────────────────
const one = run({ types: ['대학'] });
check('유형 하나만 고르면 그 유형만', one.types.length === 1 && one.by_type.length === 1 && one.by_type[0].key === '대학' && one.sample.units === 203,
  `${one.sample.units}과제`);
check('없는 유형 키는 기본 3종으로 되돌린다', eq(run({ types: ['없는유형'] }).types.map((t) => t.key), trend.TREND_DEFAULT_TYPES));
const wide = run({ from_year: 2000, to_year: 2035 });
check('생산연도 창은 12년까지 — 2000~2035는 2000~2011로 줄이고 표시', wide.from_year === 2000 && wide.to_year === 2011 && wide.truncated === true,
  `${wide.from_year}~${wide.to_year}`);
const paper = run({ form: '비전자' });
check('형태(비전자)는 처분 연도를 바꾸지 않는다 — 처리과 기한만 바뀌므로 5번 탭이 맡는다', eq(paper.totals, base.totals) && paper.sample.records === base.sample.records,
  `${paper.totals.total}철`);
check('형태가 처리과 이관 기한은 바꾼다(같은 엔진·다른 due)', bm.judgeRow({ name: '시험', retention: '5년', end_year: 2025, form: '전자' }, { today: TODAY }).due
  !== bm.judgeRow({ name: '시험', retention: '5년', end_year: 2025, form: '비전자' }, { today: TODAY }).due);
const empty = trend.trendRun([], { today: TODAY });
check('빈 준칙이면 0으로 답하고 죽지 않는다', empty.totals.total === 0 && empty.years.length === 10 && empty.sample.records === 0);

// ── 8. 한 철은 한 해에 한 번 — 5년 과제 하나의 생산연도 추이 ──────────────
const one5 = [{ 기관유형: '중앙행정기관', 단위과제명: '시험 과제', 보존기간: '5년' }];
const solo = trend.trendRun(one5.map((r) => ['중앙행정기관', '기관공통', 'X', 'Y', r.단위과제명, r.보존기간]), { types: ['중앙행정기관'], from_year: 2016, to_year: 2025, base_year: 2026, today: TODAY });
const soloYears = solo.years.filter((y) => y.total).map((y) => y.year);
check('5년 과제 10개 생산연도 → 2021~2035 중 10개 해에 한 철씩', solo.sample.records === 10 && solo.totals.total + solo.past.total === 10 && new Set(soloYears).size === soloYears.length,
  `${soloYears.length}해 · 이전 ${solo.past.total}`);

// ── 9. CSV — 9열·합계·비율 ──────────────────────────────────────────────
const csv = trend.trendCSV(base);
const lines = csv.split('\r\n');
const dataLines = lines.filter((l) => /^(중앙행정기관|지방자치단체|공공기관|교육\(행정\)기관|대학|학교|전체 합계),/.test(l));
check('CSV 머리글 9열(기관유형·연도·이관·비율·폐기·비율·보류·비율·계)', lines[0] === '기관유형,연도,이관,이관 비율(%),폐기,폐기 비율(%),보류,보류 비율(%),계'
  && dataLines.every((l) => l.split(',').length === 9) && dataLines.length === 3 * 11 + 11 + 3, `자료 줄 ${dataLines.length}`);
check('CSV에 유형별 연도 줄 + 유형 합계 + 전체 합계', lines.filter((l) => l.startsWith('중앙행정기관,2')).length === 10
  && lines.some((l) => l.startsWith('중앙행정기관,유형 합계,')) && lines.some((l) => l.startsWith('전체 합계,합계,')));
const totalLine = lines.find((l) => l.startsWith('전체 합계,합계,'));
check('CSV 합계 줄이 표 합계와 같다', totalLine && totalLine.split(',')[2] === String(base.totals.transfer) && totalLine.split(',')[8] === String(base.totals.total), totalLine || '없음');
check('CSV 비율은 숫자(반올림 한 자리)', lines.some((l) => l.startsWith('중앙행정기관,2027,')) && lines.filter((l) => /,\d+(\.\d)?,%?/.test(l)).length > 0);
check('CSV에 기준·범위·표본 안내 줄', csv.includes('기준 연도,2026년') && csv.includes('표시 기간,2026~2035년') && csv.includes('준칙 과제(표본),632/632'));

// ── 10. A4 평가심의 요약 리포트(.doc) ────────────────────────────────────
const doc = trend.trendDocHTML(base, { no: '처분추이-2026-1', orgName: '<○○기관>', dept: '기록관', writer: '담당자', date: TODAY });
const noHttp = !/(?:src|href)="https?:/.test(doc) && !/url\(https?:/.test(doc);
check('리포트 — A4 · Word 네임스페이스 · UTF-8', doc.includes('@page{size:A4') && doc.includes('urn:schemas-microsoft-com:office:word') && doc.includes('<meta charset="utf-8">'));
check('리포트 — 제목·개요·1~6장·결재란', ['기록물 처분 연도별 추이 및 평가심의 요약 리포트', '1. 기관 유형별 비교', '2. 연도별 처분 추이', '3. 기관 유형 × 연도', '4. 확인할 것', '5. 법령 근거', '6. 결재란']
  .every((s) => doc.includes(s)));
check('리포트 — 외부 전송 0(URL·fetch 없음)', noHttp && !doc.includes('fetch(') && !doc.includes('<script'));
check('리포트 — 기관명 HTML 이스케이프', doc.includes('&lt;○○기관&gt;') && !doc.includes('<○○기관>'));
check('리포트 — 조문(법 제19조③·제27조①·시행령 제26조③·제43조①·부칙 제17조①)', ['제19조③', '제27조①', '제26조③', '제43조①', '부칙', '제17조①'].every((s) => doc.includes(s)));
check('리포트 — 표본·엔진을 그대로 적는다(음슴 없이)', doc.includes('632/632') && doc.includes('6,320') && doc.includes('mcp/lib/trend.js'));
check('파일 이름 — 기간이 들어간다', trend.trendFileName(base) === '기록물_처분추이_평가심의요약리포트_2026-2035.doc'
  && trend.trendCSVName(base) === '기록물_처분추이_비교표_2026-2035.csv');

// ── 11. 페이지 — 13번 탭과 그 배선 ───────────────────────────────────────
const tabs = [...html.matchAll(/role="tab" id="([^"]+)" aria-controls="([^"]+)"/g)].map((m) => [m[1], m[2]]);
check('페이지 탭 13장 · tab-t → panel-t', tabs.length === 13 && tabs.some(([t, p]) => t === 'tab-t' && p === 'panel-t'), `${tabs.length}장`);
// 탭 이름은 이모지 없이도 같은 이름이다 — 2026-12-16 페이지 정리에서 '13. 📈 연도별 추이' 가 '13. 연도별 추이' 로 바뀌어
// 이 검사가 실패했다. 이름(번호+낱말)으로 보고, 앞의 그림문자는 있거나 없거나로 둔다.
check('13번 탭 이름 「연도별 추이」', html.includes('id="tab-t"') && /13\.\s*(?:\p{Extended_Pictographic}\uFE0F?\s*)?연도별 추이/u.test(html));
check('13번 탭 패널 — 유형 칩·연도 표·비교표·CSV·리포트·미리보기',
  ['id="t-types"', 'id="t-body"', 'id="t-cmpbody"', 'id="t-csv"', 'id="t-doc"', 'id="t-preview"', 'id="t-reset"', 'id="call-t"', 'id="src-t"']
    .every((s) => html.includes(s)));
check('탭을 열면 그림 — open()이 tDraw를 부른다', /if\(t\.id==='tab-t'\)tDraw\(\)/.test(html));
check('탭 초기화 — initTrend(open) 호출', html.includes('initTrend(open);'));
check('페이지가 집계·문서 함수를 엔진에서 받음', ['trendRun', 'trendCSV', 'trendDocHTML', 'trendFileName', 'trendCSVName', 'trendTypeList']
  .every((s) => html.includes(s)));
check('페이지 — CSV는 UTF-8 BOM으로 내려받는다', html.includes("const blob=new Blob(['\\ufeff'+text]"));
check('페이지 — 페이지 엔진에 trend.js 해시', html.includes(`sha256:${sha16(path.join(ROOT, 'mcp/lib/trend.js'))}`) && !html.includes('__TREND_SHA__'));

// ── 12. 페이지 엔진 = 모듈 (브라우저에서 돌 코드 그대로) ───────────────────
const m = html.match(/window\.BM_BATCH=\(function\(\)\{[\s\S]*?\n\}\)\(\);/);
let page = null;
try {
  page = m ? new Function('window', `${m[0]}\nreturn window.BM_BATCH;`)({}) : null;
} catch (e) {
  check('페이지 엔진 문법', false, e.message);
}
check('페이지 엔진이 브라우저 조건에서 실행됨', !!page && typeof page.trendRun === 'function');
if (page) {
  const pageRes = page.trendRun(UNITS, { today: TODAY, minima: MIN });
  check('페이지 엔진 집계 = 모듈 집계', eq(pageRes, base));
  check('페이지 엔진이 CSV·리포트도 같은 바이트로 만든다', page.trendCSV(pageRes) === csv && page.trendDocHTML(pageRes, { no: '처분추이-2026-1', orgName: '<○○기관>', dept: '기록관', writer: '담당자', date: TODAY }) === doc);
}
check('bm.js가 추이 함수를 그대로 내보냄', typeof bm.trendRun === 'function' && typeof bm.trendDocHTML === 'function' && eq(bm.trendRun(UNITS, { today: TODAY, minima: MIN }), base));

let all = true;
for (const [label, ok, detail] of results) {
  all = all && ok;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}
const n = results.filter((r) => r[1]).length;
console.log(`\nRESULT: ${all ? 'PASS' : 'FAIL'} — 추이 시험 ${n}/${results.length}`);
process.exit(all ? 0 : 1);
