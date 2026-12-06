#!/usr/bin/env node
// A4 1장 보존기간·처분 요약 브리핑 시험 — 조건별 집계·비율·대표 과제·KO/EN 문서·페이지 엔진이 모두 같은 답을 내는지 확인한다.
//   node mcp/scripts/test-brief.mjs      (어디서 돌려도 된다: 저장소 최상위에서도)
//   · lib/brief.js — 보존기간 분포·처분 요약·도래 연도·깃발·대표 과제(보존기간 긴 순 6행)
//   · A4 .doc(KO/EN) — @page A4 · 결재란 · 법령 4조 · 외부 전송 0 · HTML 이스케이프 · 긴 검색어 줄임
//   · 파일 이름(KO/EN) — 금지 문자 제거 · 행 수
//   · 6번 탭 — 지금 조건(UORG·UMYEAR·UQ·UPERIOD·UDISP) 배선 · UTF-8 BOM · 빈 결과 잠금
//   · 페이지에 넣은 엔진이 모듈과 같은 답을 내는지(briefBuild·briefDocHTML 바이트 일치) · 해시
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const results = [];
const check = (label, ok, detail = '') => results.push([label, !!ok, detail]);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sha16 = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 16);

const brief = await import(path.join(ROOT, 'mcp/lib/brief.js'));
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
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i += 1; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { line.push(cell); cell = ''; }
    else if (c === '\n') { line.push(cell); rows.push(line); line = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || line.length) { line.push(cell); rows.push(line); }
  return rows.filter((r) => r.length > 1 && r.some((x) => x.trim())).slice(1);
}
const CSV = path.join(ROOT, 'plugins/records-skills/skills/retention-review/assets/common/common_task_criteria.csv');
const UNITS = readCsv(CSV);
const MIN = bm.load().MIN;
// 페이지의 disposeMatrix와 같은 순서로 판정해 행에 disp·dispYear·dispCheck를 붙인다.
const judged = (year = 2025) => UNITS.map((r) => {
  const j = bm.judgeRow({ name: r[4], retention: r[5], end_year: year, form: '전자', org: '기록관' }, { today: TODAY, minima: MIN });
  const row = r.slice();
  row.disp = j.disposition;
  row.dispYear = j.actionYear;
  row.dispCheck = j.check;
  row.overdue = j.overdue;
  return row;
});
const ALL = judged(2025);
const build = (rows, opts = {}) => brief.briefBuild(rows, { sourceTotal: UNITS.length, today: TODAY, lawDate: '2026-11-21', ...opts });
const ko = (b, opts = {}) => brief.briefDocHTML(b, { lang: 'ko', orgName: '○○기관', dept: '기록관', writer: '기록관리 담당자', date: TODAY, version: 'v2.28.0', ...opts });
const en = (b, opts = {}) => brief.briefDocHTML(b, { lang: 'en', orgName: '○○기관', dept: 'Records Center', writer: 'Records Manager', date: TODAY, version: 'v2.28.0', ...opts });

// ── 1. 상수 ────────────────────────────────────────────────────────────────
check('보존기간 7종(영구·준영구·30년·10년·5년·3년·1년)', eq(brief.BRIEF_PERIODS, ['영구', '준영구', '30년', '10년', '5년', '3년', '1년']));
check('처분 3종(이관·평가심의·보류)', eq(brief.BRIEF_DISPOSITIONS.map((x) => x[1]), ['이관', '평가심의', '보류']));
check('법령 근거 4조(법 제19조③·제27조①·시행령 제26조③·제43조①)', brief.BRIEF_LAWS.length === 4
  && brief.BRIEF_LAWS.map((x) => x.art).join('·') === '제19조③·제27조①·제26조③·제43조①');

// ── 2. 전체 조건 — 분포·처분·연도 ──────────────────────────────────────────
const base = build(ALL, { org: '', year: 2025, q: '', per: '', disp: '' });
check('전체 표본 1,329행', base.total === 1329 && base.sourceTotal === 1329, `${base.total}`);
check('보존기간 분포 153·91·102·440·464·68·11', eq(base.periods.map((x) => x.n), [153, 91, 102, 440, 464, 68, 11]),
  base.periods.map((x) => `${x.per} ${x.n}`).join(' · '));
check('분포 합 = 표본', base.periods.reduce((a, x) => a + x.n, 0) + base.other.n === base.total);
check('분포 비율 = 건수/표본(반올림 0.1%)', base.periods.every((x) => x.pct === Math.round((x.n / base.total) * 1000) / 10));
check('처분 153·981·195 · 비율 11.5·73.8·14.7', base.disp.transfer === 153 && base.disp.expire === 981 && base.disp.hold === 195
  && base.disp.transferPct === 11.5 && base.disp.expirePct === 73.8 && base.disp.holdPct === 14.7);
check('처분 합 = 표본', base.disp.transfer + base.disp.expire + base.disp.hold + base.disp.other === base.total);
check('도래 연도 2026~2035년', base.years.min === 2026 && base.years.max === 2035, `${base.years.min}~${base.years.max}`);
check('가장 몰리는 해 2030년 463건', base.years.peak.year === 2030 && base.years.peak.n === 463, `${base.years.peak.year} ${base.years.peak.n}`);
check('연도 미정 보류 2건', base.years.undated === 2, `${base.years.undated}`);
check('깃발 — 법정 최소 미달 2 · 개정 시행령 확인 193', base.flags.legalMiss === 2 && base.flags.confirm === 193,
  `legalMiss ${base.flags.legalMiss} · confirm ${base.flags.confirm}`);

// ── 3. 대표 과제 — 보존기간 긴 순 6행 ─────────────────────────────────────
check('대표 과제 6행', base.top.length === 6);
check('대표 과제는 보존기간이 긴 순(전체 표본은 영구 6행)', base.top.every((r) => r.per === '영구'),
  base.top.map((r) => `${r.per}:${r.name}`).join(' | '));
check('남은 행 수 = 표본 - 6', base.topMore === base.total - 6 && base.topMore === 1323, `${base.topMore}`);

// ── 4. 조건을 걸면 그 조건만 센다 ─────────────────────────────────────────
const filtered = ALL.filter((r) => r[0] === '중앙행정기관' && r[5] === '5년'
  && (r[4] + ' ' + r[6] + ' ' + r[7]).toLowerCase().includes('감사'));
const gov = build(filtered, { org: '중앙행정기관', year: 2022, q: '감사', per: '5년', disp: '' });
check('중앙행정기관 · 5년 · “감사” = 8행', gov.total === 8, `${gov.total}`);
check('조건 결과는 모두 평가심의 — 보류 0이면 ‘연도 미정’을 적지 않는다', gov.disp.expire === 8 && gov.disp.transfer === 0 && gov.disp.hold === 0 && !ko(gov).includes('연도 미정'));
check('조건이 요약에 그대로 남는다', gov.cond.org === '중앙행정기관' && gov.cond.year === 2022 && gov.cond.q === '감사' && gov.cond.per === '5년');
const school = build(ALL.filter((r) => r[0] === '학교'), { org: '학교', year: 2022 });
check('학교 유형 = 130행', school.total === 130, `${school.total}`);
const empty = build([], { q: '없는낱말zzz' });
check('빈 결과 — 0행·비율 0·도래 연도 없음', empty.total === 0 && empty.periods.every((x) => x.n === 0 && x.pct === 0)
  && empty.years.min === null && empty.years.peak.year === null && empty.top.length === 0);

// ── 5. 문서 — 한국어 ─────────────────────────────────────────────────────
const kdoc = ko(base);
check('KO — A4 @page · 여백 13mm', kdoc.includes('@page{size:A4;margin:13mm 13mm 11mm 13mm}'));
check('KO — 제목·부제·문서번호', kdoc.includes('기록물 보존기간·처분 요약 브리핑') && kdoc.includes('결재·공유용 A4 1장 요약')
  && kdoc.includes('보존처분-20261206-1'));
check('KO — 6개 절(분포·처분·대표·확인·법령·결재)', ['1. 보존기간 분포', '2. 처분 요약', '3. 대표 과제', '4. 확인할 것', '5. 법령 근거', '6. 결재란']
  .every((s) => kdoc.includes(s)));
check('KO — 조건(기관유형·생산연도·표본)이 문서에 있다', kdoc.includes('전체 6종') && kdoc.includes('2025년') && kdoc.includes('1,329행'));
check('KO — 결재 3단(작성·검토·결재)', kdoc.includes('<td>작성</td>') && kdoc.includes('<td>검토</td>') && kdoc.includes('<td>결재</td>'));
check('KO — 법령 4조가 그대로', brief.BRIEF_LAWS.every((x) => kdoc.includes(`${x.law} ${x.art}`)));
check('KO — 외부 전송 0바이트·브라우저 생성 문구', kdoc.includes('외부 전송 0바이트') && kdoc.includes('mcp/lib/brief.js'));
check('문서가 바깥으로 보내지 않음(외부 URL·fetch·@import·url() 없음)', !/(?:src|href)="https?:/.test(kdoc)
  && !kdoc.includes('fetch(') && !kdoc.includes('@import') && !kdoc.includes('url('));
check('문서 크기 30KB 이하(A4 한 장 분량)', Buffer.byteLength(kdoc) < 30000, `${Buffer.byteLength(kdoc)}B`);

// ── 6. 문서 — English ────────────────────────────────────────────────────
const edoc = en(base);
check('EN — English title·subtitle', edoc.includes('Records Retention &amp; Disposition Brief') && edoc.includes('One-page summary for approval and sharing'));
check('EN — 6개 절', ['1. Retention distribution', '2. Disposition summary', '3. Key unit tasks', '4. Points to check', '5. Legal basis', '6. Approval']
  .every((s) => edoc.includes(s)));
check('EN — 결재 3단(Prepared·Reviewed·Approved)', edoc.includes('<td>Prepared</td>') && edoc.includes('<td>Reviewed</td>') && edoc.includes('<td>Approved</td>'));
check('EN — 기관유형 번역(All 6 types·Central government)', edoc.includes('All 6 types') && en(build(ALL, { org: '중앙행정기관' })).includes('Central government'));
check('EN — 법령 영문 4조', brief.BRIEF_LAWS.every((x) => edoc.includes(x.en)));
check('EN — 한국어 절 제목이 남지 않음', !edoc.includes('보존기간 분포') && !edoc.includes('결재란'));
check('EN — 문서 크기 30KB 이하', Buffer.byteLength(edoc) < 30000, `${Buffer.byteLength(edoc)}B`);

// ── 7. 조건 문서 — 긴 검색어·이스케이프·한 해 도래 ─────────────────────────
const longq = '개인정보 보호 및 정보공개 청구 처리와 관련한 기록물의 관리 및 보존에 관한 업무 규정과 절차 안내';
const ldoc = ko(build([], { q: longq }));
check('긴 검색어는 46자에서 줄이고 …', ldoc.includes(`${longq.slice(0, 46)}…`) && !ldoc.includes(longq));
const evil = build([{ name: '<script>alert(1)</script>', retention: '5년', disposition: '평가심의', actionYear: 2030 }], {});
const edoc2 = ko(evil);
check('HTML 이스케이프 — 이름의 <script>가 태그로 살아나지 않음', edoc2.includes('&lt;script&gt;') && !edoc2.includes('<script>alert'));
const oneYear = build([
  { name: '가', retention: '영구', disposition: '이관', actionYear: 2030 },
  { name: '나', retention: '5년', disposition: '평가심의', actionYear: 2030 },
], {});
check('도래 연도가 한 해면 “2030년”(범위 아님)', ko(oneYear).includes('2030년') && !ko(oneYear).includes('2030~2030년'));
check('빈 결과 문서 — 0행 안내·0%·계 0', ko(empty).includes('지금 조건에 맞는 단위과제가 없습니다') && ko(empty).includes('<b>0</b>')
  && en(empty).includes('No unit task matches the current filter'));

// ── 8. 파일 이름 ─────────────────────────────────────────────────────────
const kn = brief.briefFileName(base, { lang: 'ko', org: '중앙행정기관' });
const enn = brief.briefFileName(base, { lang: 'en' });
check('KO 파일 이름 — 날짜·기관·행 수·.doc', kn === '기록물_보존기간_처분요약브리핑_20261206_중앙행정기관_1329건.doc', kn);
check('EN 파일 이름 — 날짜·행 수·.doc', enn === 'Records_Retention_Disposition_Brief_20261206_1329rows.doc', enn);
check('파일 이름에 금지 문자(\\ / : * ? " < > |)가 남지 않음', !/[\\/:*?"<>|]/.test(brief.briefFileName(base, { lang: 'ko', org: 'a/b:c*d?e"f<g>h|i' })));

// ── 9. BOM — 페이지가 붙이는 그대로 ──────────────────────────────────────
const withBom = '\uFEFF' + kdoc;
const buf = Buffer.from(withBom, 'utf8');
check('UTF-8 BOM(EF BB BF) + 한글 보존', buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF
  && buf.toString('utf8').includes('기록물 보존기간·처분 요약 브리핑'));

// ── 10. 페이지 — 6번 탭 배선 ─────────────────────────────────────────────
check('6번 탭 — 한국어/English 단추·기관명·상태줄', ['id="u-brief"', 'id="u-brief-en"', 'id="u-brief-org"', 'id="u-brief-status"']
  .every((s) => html.includes(s)));
check('uBrief — 지금 조건(UORG·UMYEAR·UQ·UPERIOD·UDISP)을 그대로 넘김',
  /briefBuild\(UROWS,\{lang,org:UORG,year:UMYEAR,q:UQ\.trim\(\),per:UPERIOD,disp:UDISP,/.test(html)
  && html.includes('sourceTotal:UNITS.rows.length'));
check('uBrief — 행이 없으면 잠그고, UTF-8 BOM으로 내려받는다', /bb\.disabled=!n/.test(html) && /be\.disabled=!n/.test(html)
  && /briefDocHTML\(b,opts\),'application\/msword'\)/.test(html) && html.includes("const blob=new Blob(['\\ufeff'+text]"));
check('uBrief — 조건·건수·외부 전송 0을 상태줄에 남김', /내려받음 — \$\{fmt\(b\.total\)\}행/.test(html) && html.includes('외부 전송 0바이트'));
check('페이지 엔진 해시 = brief.js 파일', html.includes(`brief.js sha256:${sha16(path.join(ROOT, 'mcp/lib/brief.js'))}`)
  && !html.includes('__BRIEF_SHA__'));

// ── 11. 페이지 엔진 = 모듈(브라우저에서 돌 코드 그대로) ───────────────────
const m = html.match(/window\.BM_BATCH=\(function\(\)\{[\s\S]*?\n\}\)\(\);/);
let page = null;
try { page = m ? new Function('window', `${m[0]}\nreturn window.BM_BATCH;`)({}) : null; }
catch (e) { check('페이지 엔진 문법', false, e.message); }
check('페이지 엔진이 브라우저 조건에서 실행됨', !!page && typeof page.briefBuild === 'function' && typeof page.briefDocHTML === 'function');
if (page) {
  const pageBase = page.briefBuild(ALL, { sourceTotal: UNITS.length, today: TODAY, lawDate: '2026-11-21', org: '', year: 2025, q: '', per: '', disp: '' });
  check('페이지 엔진 집계 = 모듈 집계', eq(pageBase, base));
  check('페이지 엔진 KO 문서 = 모듈 문서(같은 바이트)',
    page.briefDocHTML(pageBase, { lang: 'ko', orgName: '○○기관', dept: '기록관', writer: '기록관리 담당자', date: TODAY, version: 'v2.28.0' }) === kdoc);
  check('페이지 엔진 EN 문서 = 모듈 문서(같은 바이트)',
    page.briefDocHTML(pageBase, { lang: 'en', orgName: '○○기관', dept: 'Records Center', writer: 'Records Manager', date: TODAY, version: 'v2.28.0' }) === edoc);
  check('페이지 엔진 파일 이름 = 모듈 파일 이름',
    page.briefFileName(pageBase, { lang: 'ko', org: '중앙행정기관' }) === kn && page.briefFileName(pageBase, { lang: 'en' }) === enn);
}

// ── 12. bm.js·문서 내보내기 ───────────────────────────────────────────────
check('bm.js가 brief 함수를 그대로 내보냄', typeof bm.briefBuild === 'function' && typeof bm.briefDocHTML === 'function'
  && eq(bm.briefBuild(ALL, { sourceTotal: UNITS.length, today: TODAY, lawDate: '2026-11-21', org: '', year: 2025, q: '', per: '', disp: '' }), base));
check('준칙 CSV 지문 그대로(1,329행)', UNITS.length === 1329);

let all = true;
for (const [label, ok, detail] of results) {
  all = all && ok;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}
const n = results.filter((r) => r[1]).length;
console.log(`\nRESULT: ${all ? 'PASS' : 'FAIL'} — 브리핑 시험 ${n}/${results.length}`);
process.exit(all ? 0 : 1);
