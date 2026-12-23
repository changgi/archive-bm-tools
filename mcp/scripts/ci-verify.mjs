#!/usr/bin/env node
// mcp/ 정적 검증 — 빌드·서버 없이 데이터와 도구 정의를 점검한다.
//   node mcp/scripts/ci-verify.mjs
//   1) 데이터 무결성: id 연속·중복 없음, 법령/기간 빈 값 없음, 기준(51종) 정규식이 JS에서 컴파일됨
//   2) 수치 일치: counts 가 실제 행 수와 같은지
//   3) 도구 정의: route.js 의 server.tool 14종이 예상 목록과 같은지 · Tool Search 인덱스(tool_index.js)와 이름 집합 일치 · summary_only 9종 · 전부 readOnly/idempotent 래퍼를 쓰는지
//   4) 정직성 문구: 외부 의존 없음·기준일·연혁 202판본 고지가 들어 있는지
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

// 스크립트 위치 기준(mcp/) — 어디서 부르든 같은 파일을 본다: node mcp/scripts/ci-verify.mjs
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const check = (label, ok, detail = '') => results.push([label, !!ok, detail]);

const ret = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'data/retention.json.gz'))).toString('utf8'));
const guide = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/guide.json'), 'utf8'));
const route = fs.readFileSync(path.join(ROOT, 'app/api/[transport]/route.js'), 'utf8');
const bmlib = fs.readFileSync(path.join(ROOT, 'lib/bm.js'), 'utf8');
// 순수 규칙 모듈 — 브라우저(소개 페이지)가 같은 본문을 돌린다
const ruleslib = fs.readFileSync(path.join(ROOT, 'lib/rules.js'), 'utf8');
const transferlib = fs.readFileSync(path.join(ROOT, 'lib/transfer.js'), 'utf8');
const batchlib = fs.readFileSync(path.join(ROOT, 'lib/batch.js'), 'utf8');
const agendalib = fs.readFileSync(path.join(ROOT, 'lib/agenda.js'), 'utf8');
const resolutionlib = fs.readFileSync(path.join(ROOT, 'lib/resolution.js'), 'utf8');
const notificationlib = fs.readFileSync(path.join(ROOT, 'lib/notification.js'), 'utf8');
const matrixlib = fs.readFileSync(path.join(ROOT, 'lib/matrix.js'), 'utf8');
const rereviewlib = fs.readFileSync(path.join(ROOT, 'lib/rereview.js'), 'utf8');
const prechecklib = fs.readFileSync(path.join(ROOT, 'lib/precheck.js'), 'utf8');
const schedulelib = fs.readFileSync(path.join(ROOT, 'lib/schedule.js'), 'utf8');
const surveylib = fs.readFileSync(path.join(ROOT, 'lib/survey.js'), 'utf8');
const promoHtml = fs.readFileSync(path.join(ROOT, '..', 'docs/promo/index.html'), 'utf8');
const demoJson = JSON.parse(fs.readFileSync(path.join(ROOT, '..', 'docs/promo/demo.json'), 'utf8'));
const sha16 = (abs) => crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex').slice(0, 16);
const C = ret.counts;

// 1) 데이터 무결성
const ids = ret.catalog.map((r) => r.i);
check('법정 목록 id 연속(1..N)', ids.every((v, k) => v === k + 1), `${ids.length}행`);
check('법정 목록 중복 id 없음', new Set(ids).size === ids.length);
const noLaw = ret.catalog.filter((r) => !r.law || !r.law.trim());
check('법정 목록 빈 법령은 3행 이하(행정규칙 별표·서식 잔재)', noLaw.length <= 3, `${noLaw.length}행 — 원문 링크로 확인`);
check('빈 법령 행도 원문 링크는 있음', noLaw.every((r) => r.url));
check('법정 목록 기간 없는 행은 5% 이하', ret.catalog.filter((r) => !r.per).length / ret.catalog.length < 0.05,
  `${ret.catalog.filter((r) => !r.per).length}행`);
const iids = ret.items.map((r) => r.i);
check('위임 추적 id 연속(1..N)', iids.every((v, k) => v === k + 1), `${iids.length}행`);
check('위임 추적 근거 경로 있음(위임 못 찾음 1건 제외)', ret.items.filter((r) => !r.path).length <= 2,
  `${ret.items.filter((r) => !r.path).length}행`);
check('연혁 판본 시행일 있음', ret.history.every((r) => r.from), `${ret.history.length}행`);

let badRe = [];
for (const m of ret.minimum) {
  for (const p of [m.word, m.skip]) {
    if (!p) continue;
    try {
      new RegExp(p);
    } catch {
      badRe.push(`${m.law} ${m.what}`);
    }
  }
}
check(`${ret.minimum.length}종 기준 정규식이 JS에서 읽힘`, badRe.length === 0, badRe.slice(0, 3).join(' · '));
const rankable = (p) => /^(\d+년|\d+일|\d+개월|영구|준영구)/.test(String(p).replace(/\s/g, ''));
check(`${ret.minimum.length}종 기준 기간이 모두 순위로 읽힘`, ret.minimum.every((m) => rankable(m.per)),
  ret.minimum.filter((m) => !rankable(m.per)).map((m) => `${m.law} ${m.per}`).slice(0, 3).join(','));

// 2) 수치 일치
check('counts.catalog = 실제 행', C.catalog === ret.catalog.length);
check('counts.items = 실제 행', C.items === ret.items.length);
check('counts.history = 실제 행', C.history === ret.history.length);
check('counts.minimum = 실제 행', C.minimum === ret.minimum.length);
check('counts.skills = 45', C.skills === 45 && guide.skills.length === 45);
check('counts.scenarios = 8', C.scenarios === 8 && guide.scenarios.length === 8);
check('counts.foreign = 실제 행', C.foreign === guide.standards.foreign.length);
check('행정규칙·자치법규가 목록에 실제로 있음', (C.catalog_sources['자치법규'] || 0) > 1000 && (C.catalog_sources['행정규칙'] || 0) > 1000);
check('최소 보존/파기 상한 구분 존재', (C.catalog_natures['최소 보존'] || 0) > 0 && (C.catalog_natures['지나면 파기(상한)'] || 0) > 0);

// 3) 도구 정의
const EXPECTED = ['retention_search', 'retention_row', 'retention_law', 'retention_compare', 'retention_delegation',
  'retention_history', 'transfer_schedule', 'bm_batch_judge', 'standard_lookup', 'skill_catalog', 'bm_stats',
  'law_semantic_diff', 'health', 'search_tools'];
const found = [...route.matchAll(/server\.tool\('([a-z_]+)'/g)].map((m) => m[1]);
check('도구 14종 이름 일치', found.length === 14 && EXPECTED.every((n) => found.includes(n)) && new Set(found).size === 14, found.join(','));
const toolIndexSrc = fs.readFileSync(path.join(ROOT, 'lib/tool_index.js'), 'utf8');
const indexNames = [...toolIndexSrc.matchAll(/name: '([a-z_]+)'/g)].map((m) => m[1]);
check('Tool Search 인덱스(tool_index.js) 이름 == route 도구 14종', JSON.stringify([...indexNames].sort()) === JSON.stringify([...found].sort()),
  `index만: ${indexNames.filter((n) => !found.includes(n))} · route만: ${found.filter((n) => !indexNames.includes(n))}`);
check('search_tools 가 formatSearchResult 를 호출', route.includes("server.tool('search_tools'") && route.includes('formatSearchResult(query, category, limit)'));
const SUMMARY_TOOLS = ['retention_search', 'retention_law', 'retention_compare', 'retention_delegation',
  'retention_history', 'bm_batch_judge', 'standard_lookup', 'skill_catalog', 'law_semantic_diff'];
check('summary_only 9종 도구에 선언(Code Execution 요약)', SUMMARY_TOOLS.every((n) => new RegExp(`server\\.tool\\('${n}'[\\s\\S]*?summary_only:\\s*z\\.boolean\\(\\)\\.default\\(false\\)`).test(route)),
  SUMMARY_TOOLS.filter((n) => !new RegExp(`server\\.tool\\('${n}'[\\s\\S]*?summary_only:\\s*z\\.boolean\\(\\)\\.default\\(false\\)`).test(route)).join(','));
check('전 도구 readOnly · idempotent · openWorld 래퍼', route.includes('readOnlyHint: true') && route.includes('idempotentHint: true') && route.includes('openWorldHint: true'));
check('24KB 가드(clamp) 적용', route.includes("from '../../../lib/text.js'") && route.includes('clamp('));
check('stateless(세션 헤더 없음) — 응답 경로에 세션 생성 없음', !route.includes('sessionIdGenerator'));
check('계산 리전 icn1', route.includes("preferredRegion = 'icn1'"));
check('retention_compare 단건(name+period)·프리셋(sample) 입력', route.includes("preset: z.enum(['none', 'sample'])") && route.includes('SAMPLE_ROWS') && route.includes(".max(20).optional()"))
check('bm_batch_judge — batch.js judgeBatch 그대로 연결 · 51종 법정 최소', route.includes('judgeBatch(input,') && route.includes('minima: MINIMA') && bmlib.includes('judgeBatch') && batchlib.includes('export function judgeBatch') && route.includes('MINIMA = load().MIN'))
check('bm_batch_judge 입력 title·retention·year·format·agency · 50건 상한',
  route.includes('title: z.string()') && route.includes('year: z.number().int().min(1900).max(2100)') && route.includes("format: z.enum(['전자', '비전자'])") && route.includes("agency: z.enum(['기록관', '미설치'])") && route.includes('.max(MAX_ROWS)'))
check('도구 설명 1024자 이하', [...route.matchAll(/server\.tool\('([a-z_]+)',\s*'([^']*)'/gs)].every((m) => m[2].length <= 1024));

// 4) 정직성 문구
check('health 가 외부 의존 없음을 밝힘', route.includes('외부 의존: 없음'));
check('연혁 202판본 고지', route.includes('1,414') && route.includes('저장소에 커밋된'));
check('기준일 2026-11-21 표기', bmlib.includes("RELEASE: '2026-11-21'"));
check('법령 근거(시행령 제36607호) 표기', route.includes('제36607호'));
check('없는 것을 없다고 답하는 경로', route.includes('맞는 행이 없습니다') && ruleslib.includes('법정 최소 기준 없음'));

// 5) 규칙 모듈과 일괄 판정 페이지
const pure = [ruleslib, transferlib, batchlib, agendalib, resolutionlib];
const modImports = [...batchlib.matchAll(/from '([^']+)'/g)].map((m) => m[1]).concat([...bmlib.matchAll(/from '\.\/([^']+)'/g)].map((m) => `./${m[1]}`));
check('규칙 모듈은 node: 를 쓰지 않음(브라우저에서 돔)', pure.every((s) => !s.includes("from 'node:") && !s.includes('require(')) && modImports.every((p) => p.startsWith('./')), modImports.join(','));
check('bm.js가 규칙 모듈을 그대로 내보냄', bmlib.includes("from './rules.js'") && bmlib.includes("from './transfer.js'") && bmlib.includes("from './batch.js'") && bmlib.includes('judgeBatch'));
const staleEngine = [['lib/rules.js', 'rules.js'], ['lib/transfer.js', 'transfer.js'], ['lib/batch.js', 'batch.js'], ['lib/schedule.js', 'schedule.js'], ['lib/agenda.js', 'agenda.js'], ['lib/resolution.js', 'resolution.js'], ['lib/notification.js', 'notification.js'], ['lib/matrix.js', 'matrix.js'], ['lib/rereview.js', 'rereview.js'], ['lib/precheck.js', 'precheck.js'], ['lib/survey.js', 'survey.js'], ['lib/trend.js', 'trend.js'], ['lib/brief.js', 'brief.js']]
  .filter(([rel, name]) => !promoHtml.includes(`${name} sha256:${sha16(path.join(ROOT, rel))}`));
check('소개 페이지 엔진 = 모듈 파일(해시 13종)', staleEngine.length === 0, staleEngine.map((x) => x[0]).join(','));
check('일괄 판정 탭·내려받기 버튼이 페이지에 있음', promoHtml.includes('id="panel-d"') && promoHtml.includes('id="b-doc"') && promoHtml.includes('id="b-csv"') && promoHtml.includes('id="b-paste"'));
check('소개 페이지 도구 수 = route.js 도구 수', promoHtml.includes(`도구 <b>${found.length}</b>종`), `페이지 ${(promoHtml.match(/도구 <b>(\d+)<\/b>종/) || [])[1] || '없음'}종 vs 라우트 ${found.length}종`);
check(`일괄 프리셋 ${demoJson.batch ? demoJson.batch.length : 0}종 · 법정 최소 ${demoJson.minima ? demoJson.minima.length : 0}행`, Array.isArray(demoJson.batch) && demoJson.batch.length === 3 && demoJson.batch.every((p) => p.rows.length >= 5 && p.rows.length <= 10 && p.expect && p.expect.totals) && demoJson.minima.length === ret.minimum.length);

// 6) 처분 일정 시뮬레이터 — 표본은 준칙 CSV의 실데이터, 기대값은 engine 그대로
check('처분 일정 탭·타임라인·내려받기가 페이지에 있음',
  promoHtml.includes('id="panel-e"') && promoHtml.includes('id="e-tl"') && promoHtml.includes('id="e-csv"') && promoHtml.includes('id="e-doc"'));
const TL = demoJson.timeline || {};
const tlBundles = Array.isArray(TL.bundles) ? TL.bundles : [];
check('타임라인 표본 묶음 3종 · 각 120단위과제', tlBundles.length === 3 && tlBundles.every((b) => Array.isArray(b.rows) && b.rows.length === 120 && b.expect && b.expect.records === 1200));
const criteria = fs.readFileSync(path.join(ROOT, '..', 'plugins/records-skills/skills/retention-review/assets/common/common_task_criteria.csv'), 'utf8');
const criteriaSet = new Set(criteria.split(/\r?\n/).slice(1).map((line) => {
  const cells = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i += 1; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { cells.push(cur); cur = ''; } else cur += ch;
  }
  cells.push(cur);
  return `${cells[4]?.trim()}|${cells[5]?.trim()}`;
}));
const offData = tlBundles.flatMap((b) => b.rows).filter((r) => !criteriaSet.has(`${r.name}|${r.retention}`));
check('표본 단위과제·보존기간이 준칙 CSV에 그대로 있음', offData.length === 0, `${offData.length}행 — ${offData.slice(0, 2).map((r) => r.name).join(',')}`);
const tlOk = tlBundles.every((b) => {
  const e = b.expect;
  const sum = e.years.reduce((a, y) => ({ transfer: a.transfer + y.transfer, expire: a.expire + y.expire, perm: a.perm + y.perm, hold: a.hold + y.hold, total: a.total + y.total }), { transfer: 0, expire: 0, perm: 0, hold: 0, total: 0 });
  return JSON.stringify(sum) === JSON.stringify({ transfer: e.summary.whole.transfer, expire: e.summary.whole.expire, perm: e.summary.whole.perm, hold: e.summary.whole.hold, total: e.summary.whole.total })
    && e.years.length === 10 && e.records === 1200 && e.totals.계 > 0;
});
check('타임라인 기대값 — 연도별 합 = 10년 내 합계', tlOk, tlBundles.map((b) => `${b.key}:${b.expect.totals.계}`).join(' '));
check('타임라인은 같은 규칙 모듈로 계산(schedule.js → batch.js judgeRow)',
  fs.readFileSync(path.join(ROOT, 'lib/schedule.js'), 'utf8').includes("from './batch.js'") && fs.readFileSync(path.join(ROOT, 'lib/schedule.js'), 'utf8').includes('judgeRow('));

// 7) 단위과제 1,329행 전체 검색 — 준칙 CSV가 그대로 페이지에 실려 있는지
check('단위과제 검색 탭·검색칸·보존기간 칩·CSV 버튼이 페이지에 있음',
  promoHtml.includes('id="panel-f"') && promoHtml.includes('id="u-q"') && promoHtml.includes('id="u-per"') && promoHtml.includes('id="u-csv"') && promoHtml.includes('id="u-body"'));
check('보존기간 칩 7종(전체 포함 8칸)', promoHtml.includes("const UPER=['영구','준영구','30년','10년','5년','3년','1년']"));
const unitRows = criteria.trim().split(/\r?\n/).slice(1).filter((l) => l.trim());
const unitsTag = (promoHtml.match(/const UNITS=\{n:(\d+),sha:'([0-9a-f]{16})'/) || []);
check(`준칙 CSV ${unitRows.length}행이 페이지에 실림(행 수·지문 일치)`,
  unitsTag[1] === String(unitRows.length) && unitsTag[2] === sha16(path.join(ROOT, '..', 'plugins/records-skills/skills/retention-review/assets/common/common_task_criteria.csv')),
  `페이지 ${unitsTag[1] || '없음'}행 · 지문 ${unitsTag[2] || '없음'}`);
check('검색 결과를 판정 탭으로 넘김(transferSchedule·일괄 판정 연결)',
  promoHtml.includes('function drawBFor') && promoHtml.includes('transferSchedule, TRANSFER_RULES') && promoHtml.includes("id==='u-go-d'"));
check('CSV는 UTF-8 BOM으로 내려받음', promoHtml.includes("const blob=new Blob(['\\ufeff'+text]"));

// 8) 기록물평가심의회 심의안건서(.doc) — 4·5번 결과에서 고른 철을 법 제27조·시행령 제43조 안건서로
check('심의안건서 탭·선택·생성 버튼이 페이지에 있음',
  promoHtml.includes('id="panel-g"') && promoHtml.includes('id="g-doc"') && promoHtml.includes('id="b-agenda"') && promoHtml.includes('id="e-agenda"')
  && promoHtml.includes('id="b-filter"') && promoHtml.includes('id="e-filter"') && promoHtml.includes('id="g-prev"'));
check('agenda.js — 판정은 batch.js 그대로(다시 판정하지 않음)',
  agendalib.includes("from './batch.js'") && agendalib.includes('expiryOf(') && !agendalib.includes('judgeRow(') && !agendalib.includes('fetch('));
check('agenda.js — 법 제27조·제27조의2·시행령 제43조①·⑤·기산일 근거',
  agendalib.includes('제27조①') && agendalib.includes('제27조의2①') && agendalib.includes('제43조①') && agendalib.includes('제43조⑤') && agendalib.includes('제26조'));
check('agenda.js — 의견·의결·서명란은 비워 둔다(폐기·보류를 채우지 않음)',
  agendalib.includes('심의위원 검토 의견') && agendalib.includes('심의위원 서명') && agendalib.includes('AI가 폐기·보류를 채우지 않는다'));
check('agenda.js — A4 공문서(.doc) 머리말·안건번호·작성 일시(KST)',
  agendalib.includes('@page{size:A4') && agendalib.includes('urn:schemas-microsoft-com:office:word') && agendalib.includes('(KST)'));
check('페이지가 심의안건서 함수를 엔진에서 받음', promoHtml.includes('buildAgenda') && promoHtml.includes('agendaDocHTML') && promoHtml.includes('agendaFileName'));

// 9) 기록물평가심의회 의결서(.doc) — 사람이 고른 의결 결과를 옮겨 적는다
check('의결서 탭·결과 선택·내려받기·미리보기가 페이지에 있음',
  promoHtml.includes('id="panel-h"') && promoHtml.includes('id="h-doc"') && promoHtml.includes('id="h-prev"')
  && promoHtml.includes('id="h-body"') && promoHtml.includes('id="g-to-h"') && promoHtml.includes("if(t.id==='tab-h')drawResolution()"));
check('resolution.js — 판정은 batch·agenda 그대로(다시 판정하지 않음)',
  resolutionlib.includes("from './agenda.js'") && !resolutionlib.includes('judgeRow(') && !resolutionlib.includes('fetch('));
check('resolution.js — 조문 표기 통일(법 제27조①·제27조의2①·시행령 제43조①·⑤·제26조)',
  resolutionlib.includes('제27조①') && resolutionlib.includes('제27조의2①') && resolutionlib.includes('제43조①')
  && resolutionlib.includes('제43조⑤') && resolutionlib.includes('제26조'));
check('resolution.js — 결과를 도구가 정하지 않음(미정으로 남김·내려받기 잠금)',
  resolutionlib.includes('미정') && resolutionlib.includes('고르지 않은 건은') && resolutionlib.includes('complete') && resolutionlib.includes('결재용이 아닙니다'));
check('resolution.js — A4 공문서(.doc) 머리말·처분 결정 요약·후속 조치',
  resolutionlib.includes('@page{size:A4') && resolutionlib.includes('urn:schemas-microsoft-com:office:word')
  && resolutionlib.includes('처분 결정 요약') && resolutionlib.includes('후속 조치'));
check('페이지가 의결서 함수를 엔진에서 받음', promoHtml.includes('buildResolution') && promoHtml.includes('resolutionDocHTML') && promoHtml.includes('resolutionFileName'));
check('평가심의 근거에 시행령 제41조(특수기록관) 표기가 없음',
  [route, batchlib, transferlib, agendalib, resolutionlib].every((s) => !s.includes('시행령 제41조')) && !promoHtml.includes('시행령 제41조'));
check('평가심의 근거 표기가 페이지·모듈·데이터에서 같음(법 제27조①·시행령 제43조①)',
  batchlib.includes('법 제27조①·시행령 제43조①') && transferlib.includes('제27조①·시행령 제43조①')
  && promoHtml.includes('법 제27조①·시행령 제43조①') && JSON.stringify(demoJson).includes('법 제27조①·시행령 제43조①'));

// 10) 보존기간 분포 요약 바 — 준칙 1,329행과 처분 일정 철을 7종 100% 누적 막대로
check('보존기간 분포 — 검색 탭 막대·카드·설명이 페이지에 있음',
  promoHtml.includes('id="u-dist-bar"') && promoHtml.includes('id="u-dist-cards"') && promoHtml.includes('id="u-dist-note"') && promoHtml.includes('id="u-dist-what"'));
check('보존기간 분포 — 처분 일정 탭 막대·카드·설명이 페이지에 있음',
  promoHtml.includes('id="e-dist-bar"') && promoHtml.includes('id="e-dist-cards"') && promoHtml.includes('id="e-dist-note"') && promoHtml.includes('id="e-dist-what"'));
check('보존기간 분포 — 두 탭이 같은 그리기 함수(uDistRender)를 씀',
  promoHtml.includes('function uDistRender(prefix,rows,what)') && promoHtml.includes("uDistRender('u',UROWS") && promoHtml.includes("uDistRender('e',res.rows"));
check('보존기간 분포 — 필터가 바뀌면 다시 그림(uApply에서 재계산)',
  /function uApply\(\)\{[\s\S]{0,400}uDistRender\('u',UROWS/.test(promoHtml));

// 10) 연간 기록물 이관·폐기 계획서(.doc) — 처분 일정의 세 묶음과 법령 근거
check('연간 계획서 버튼이 처분 일정 탭에 있음', promoHtml.includes('id="e-plan"') && promoHtml.includes('연간 이관·폐기 계획서'));
check('schedule.js — 연간 계획서: 법 제27조①·시행령 제26조·제43조① 근거',
  schedulelib.includes('제27조①') && schedulelib.includes('시행령 제26조') && schedulelib.includes('제43조①'));
check('schedule.js — 연간 계획서: 이관·폐기(보존기간 만료)·보류·연장 세 묶음',
  schedulelib.includes('PLAN_GROUPS') && schedulelib.includes('이관 대상') && schedulelib.includes('폐기 대상(보존기간 만료)') && schedulelib.includes('보류·연장(확인 후 확정)'));
check('schedule.js — 연간 계획서: A4 공문서(.doc) 머리말·연도별 총괄·결재란',
  schedulelib.includes('@page{size:A4') && schedulelib.includes('urn:schemas-microsoft-com:office:word') && schedulelib.includes('연도별 도래 총괄') && schedulelib.includes('작성·검토·결재'));
check('schedule.js — 연간 계획서: 도래 목록을 다시 판정하지 않음',
  !/annualPlanDocHTML[\s\S]{0,4000}judgeRow\(/.test(schedulelib));
check('페이지가 연간 계획서 함수를 엔진에서 받음',
  promoHtml.includes('annualPlanGroups') && promoHtml.includes('annualPlanDocHTML') && promoHtml.includes('annualPlanFileName'));


// 11) 📊 보존기간 × 처분구분 교차 매트릭스 — 준칙 1,329행을 판정 엔진에 그대로 넣은 교차표
check('교차 매트릭스 — 표·연도 선택·설명줄이 페이지에 있음',
  promoHtml.includes('id="m-table"') && promoHtml.includes('id="m-year"') && promoHtml.includes('id="m-body"') && promoHtml.includes('id="m-foot"') && promoHtml.includes('id="m-note"'));
check('matrix.js — 판정은 batch.js judgeRow 그대로(다시 판정하지 않음)',
  matrixlib.includes("from './batch.js'") && matrixlib.includes('judgeRow(') && !matrixlib.includes('fetch(') && !matrixlib.includes("from 'node:"));
check('matrix.js — 세로축 보존기간 7종·가로축 처분 3종(이관·평가심의→폐기·보류)',
  matrixlib.includes("MATRIX_PERIODS = ['영구', '준영구', '30년', '10년', '5년', '3년', '1년']")
  && matrixlib.includes("['이관', '이관']") && matrixlib.includes("['평가심의', '폐기']") && matrixlib.includes("['보류', '보류']"));
check('페이지가 교차 매트릭스 함수를 엔진에서 받음',
  promoHtml.includes('judgeUnits') && promoHtml.includes('disposeMatrix') && promoHtml.includes('function drawMatrix()'));
check('매트릭스 칸을 누르면 6번 탭 표를 그 교차 조건으로 거름(보존기간 칩·처분구분 셀 동기)',
  promoHtml.includes('id="u-disp"')
  && /function mApply\(per,disp\)\{[\s\S]{0,500}UPERIOD=per; UDISP=disp;[\s\S]{0,700}uApply\(\);drawMatrix\(\);[\s\S]{0,160}openTab\(document\.getElementById\('tab-f'\)\)/.test(promoHtml));

// 12) 📨 심의 결과 통보서(.doc) — 의결서가 확정한 결과를 생산부서에 알린다
check('통보서 탭·내려받기·미리보기·8번에서 넘기는 버튼이 페이지에 있음',
  promoHtml.includes('id="panel-i"') && promoHtml.includes('id="i-doc"') && promoHtml.includes('id="i-prev"')
  && promoHtml.includes('id="i-body"') && promoHtml.includes('id="h-to-i"') && promoHtml.includes("if(t.id==='tab-i')drawNotification()"));
check('notification.js — 판정·의결은 다시 하지 않음(resolution.js의 결과만 옮김)',
  notificationlib.includes("from './resolution.js'") && notificationlib.includes('RESOLUTION_LABEL') && !notificationlib.includes('judgeRow') && notificationlib.includes('decision') && !notificationlib.includes('fetch('));
check('notification.js — 확정 결과만 통보(미정이면 내려받기 잠금)',
  notificationlib.includes('complete') && notificationlib.includes('미정') && notificationlib.includes('확정된 결과만 통보'));
check('notification.js — 조문 표기(법 제27조①·제27조의2①·시행령 제43조①·제26조·법 제19조·시행령 제31조)',
  notificationlib.includes('제27조①') && notificationlib.includes('제27조의2①') && notificationlib.includes('제43조①') && notificationlib.includes('제26조')
  && notificationlib.includes('제19조') && notificationlib.includes('제31조') && notificationlib.includes('별지 제1호의2'));
check('notification.js — A4 공문서(.doc) 머리말·수신·부서별 내역·후속 조치·결재란',
  notificationlib.includes('@page{size:A4') && notificationlib.includes('urn:schemas-microsoft-com:office:word')
  && notificationlib.includes('수 신') && notificationlib.includes('부서별 대상 내역') && notificationlib.includes('5. 후속 조치') && notificationlib.includes('기안'));
check('notification.js — 폐기·재책정·보류는 법정 기한이 없음을 그대로 적음',
  notificationlib.includes('법정 기한 없음') && notificationlib.includes('처리과 → 기록관'));
check('페이지가 통보서 함수를 엔진에서 받음',
  promoHtml.includes('buildNotification') && promoHtml.includes('notificationDocHTML') && promoHtml.includes('notificationFileName'));

// 13) 📋 보존기간 재책정 검토서(.doc) — 원안 vs 권고·법정 최소·사유·결재란
check('재책정 검토서 탭·입력·표·내려받기·미리보기가 페이지에 있음',
  promoHtml.includes('id="panel-j"') && promoHtml.includes('id="r-doc"') && promoHtml.includes('id="r-body"')
  && promoHtml.includes('id="r-prev"') && promoHtml.includes('id="r-auto"') && promoHtml.includes("if(t.id==='tab-j')drawRereview()"));
check('rereview.js — 판정은 batch.js 그대로(다시 판정하지 않음)',
  rereviewlib.includes("from './batch.js'") && rereviewlib.includes('parsePeriod(') && !rereviewlib.includes('judgeRow(') && !rereviewlib.includes('fetch(') && !rereviewlib.includes("from 'node:"));
check('rereview.js — 후보 세 가지(법정 최소 미달·보존기간 만료·준영구 70년)',
  rereviewlib.includes("'legal'") && rereviewlib.includes("'expire'") && rereviewlib.includes("'semi'") && rereviewlib.includes('70년'));
check('rereview.js — 법정 최소는 7종으로 올림(2년 → 3년)',
  rereviewlib.includes('export function rereviewCeil') && rereviewlib.includes("return '3년'") && rereviewlib.includes("return '10년'"));
check('rereview.js — 조문 표기(법 제27조①·제27조의2①·시행령 제26조②~⑤·제43조①·②·시행규칙 제31조)',
  rereviewlib.includes('제27조①') && rereviewlib.includes('제27조의2①') && rereviewlib.includes('제26조②') && rereviewlib.includes('제26조③')
  && rereviewlib.includes('제26조④') && rereviewlib.includes('제26조⑤') && rereviewlib.includes('제43조①') && rereviewlib.includes('제43조②') && rereviewlib.includes('시행규칙 제31조'));
check('rereview.js — 시행령 제26조④를 협의 면제 조항으로 정확히 적음',
  rereviewlib.includes('협의 없이 확정할 수 있다') && rereviewlib.includes('유아교육법'));
check('rereview.js — 권고를 도구가 정하지 않음(검토 중·법정 최소 하한·사유 필수)',
  rereviewlib.includes('검토 중') && rereviewlib.includes('법정 최소는 하한') && rereviewlib.includes('사유 없는 재책정은 결재할 수 없습니다'));
check('rereview.js — A4 공문서(.doc) 머리말·원안→권고·결재란·정수점검 참조',
  rereviewlib.includes('@page{size:A4') && rereviewlib.includes('urn:schemas-microsoft-com:office:word')
  && rereviewlib.includes('원안 보존기간 → 재책정 권고') && rereviewlib.includes('6. 결재란') && rereviewlib.includes('정수점검'));
check('페이지가 재책정 검토서 함수를 엔진에서 받음',
  promoHtml.includes('rereviewCandidates') && promoHtml.includes('buildRereview') && promoHtml.includes('rereviewDocHTML') && promoHtml.includes('rereviewFileName'));
check('재책정 검토서 미리보기 iframe이 r-prev를 가리킴',
  promoHtml.includes("const p=document.getElementById('r-prev')") && promoHtml.includes('A4 미리보기'));

// 14) 🗂️ 기록물 인계인수·처분 사전점검 체크리스트(.doc) — 5문항 마법사 → 적용 조문·권고 처분 → A4 점검표 12항목
check('사전점검 탭·마법사·점검표·내려받기·미리보기가 페이지에 있음',
  promoHtml.includes('id="panel-k"') && promoHtml.includes('id="k-steps"') && promoHtml.includes('id="k-quiz"')
  && promoHtml.includes('id="k-checkrows"') && promoHtml.includes('id="k-doc"') && promoHtml.includes('id="k-preview"')
  && promoHtml.includes("if(t.id==='tab-k'){kDrawWizard();kDrawPrecheck()}"));
check('precheck.js — 판정은 batch.js·transfer.js·rules.js 그대로(다시 판정하지 않음)',
  prechecklib.includes("from './batch.js'") && prechecklib.includes("from './transfer.js'") && prechecklib.includes("from './rules.js'")
  && prechecklib.includes('expiryOf(') && prechecklib.includes('compareMinimum(') && prechecklib.includes('transferSchedule(')
  && !prechecklib.includes('judgeRow(') && !prechecklib.includes('fetch(') && !prechecklib.includes("from 'node:"));
check('precheck.js — 다섯 문항(유형·생산연도·보존기간·열람 빈도·분쟁·감사)',
  prechecklib.includes('export const PRECHECK_STEPS') && ['form', 'year', 'retention', 'use', 'dispute'].every((k) => prechecklib.includes(`key: '${k}'`))
  && prechecklib.includes('precheckYearChoices'));
check('precheck.js — 점검표 12항목 · 권고 네 가지(이관·폐기·보류·재책정)',
  prechecklib.includes('export const PRECHECK_ITEMS') && /no: 12,/.test(prechecklib)
  && ['이관', '폐기', '보류', '재책정'].every((k) => new RegExp(`${k}: \\{ key: '${k}'`).test(prechecklib)));
check('precheck.js — 조문 표기(법 제19조·제27조①·제27조의2①·시행령 제26조②⑤·제31조·제43조①·②·시행규칙 제31조)',
  prechecklib.includes('제19조') && prechecklib.includes('제27조①') && prechecklib.includes('제27조의2①') && prechecklib.includes('제26조②')
  && prechecklib.includes('제26조⑤') && prechecklib.includes('제31조') && prechecklib.includes('제43조①') && prechecklib.includes('제43조②') && prechecklib.includes('시행규칙 제31조'));
check('precheck.js — 분쟁·감사·확인 전에는 보류(처분 유보)로 둔다',
  prechecklib.includes('처분을 확정하지 말고') && prechecklib.includes('확인 전에는 폐기·이관을 확정하지 않습니다'));
check('precheck.js — 다섯 문항 전에는 내려받기 잠금(complete)',
  prechecklib.includes('complete: adv.answered') && prechecklib.includes('다섯 문항을 모두 고르지 않아 이 문서로 결재할 수 없습니다'));
check('precheck.js — A4 공문서(.doc) 머리말·점검표·법령 근거·결재란',
  prechecklib.includes('@page{size:A4') && prechecklib.includes('urn:schemas-microsoft-com:office:word')
  && prechecklib.includes('4. 점검표 (12항목)') && prechecklib.includes('3. 적용 조문') && prechecklib.includes('6. 결재란') && prechecklib.includes('기록물 인계인수·처분 사전점검 체크리스트'));
check('precheck.js — 문서가 바깥으로 보내지 않음(외부 전송 0)', !/(?:src|href)="https?:/.test(prechecklib) && !prechecklib.includes('fetch('));
check('페이지가 사전점검 함수를 엔진에서 받음',
  promoHtml.includes('precheckAdvise') && promoHtml.includes('precheckItems') && promoHtml.includes('buildPrecheck')
  && promoHtml.includes('precheckDocHTML') && promoHtml.includes('precheckFileName'));

// 15) 🛡️ 감사 대비 기록물 관리 실태 점검표 & 증빙 요약서(.doc) — 기관 유형 3종 → 조문별 점검표 → 증빙 요약
check('감사 대비 점검 탭·유형 선택·비교표·점검표·증빙·내려받기·미리보기가 페이지에 있음',
  promoHtml.includes('id="panel-v"') && promoHtml.includes('id="v-orgs"') && promoHtml.includes('id="v-cmprows"')
  && promoHtml.includes('id="v-checkrows"') && promoHtml.includes('id="v-evrows"') && promoHtml.includes('id="v-doc"')
  && promoHtml.includes('id="v-preview"') && promoHtml.includes("if(t.id==='tab-v')vDraw()"));
check('survey.js — 기관 유형 3종(중앙부처·지자체·공공기관) + 준칙 기관유형 연결',
  surveylib.includes('export const SURVEY_ORGS') && ['central', 'local', 'public'].every((k) => surveylib.includes(`key: '${k}'`))
  && ['중앙행정기관', '지방자치단체', '공공기관'].every((u) => surveylib.includes(`unit: '${u}'`)));
check('survey.js — 영역 5종(보존기간·폐기 심의·인계인수·비밀·비공개·보존환경)',
  surveylib.includes('export const SURVEY_AREAS') && ['retention', 'disposal', 'transfer', 'access', 'stack'].every((k) => surveylib.includes(`key: '${k}'`))
  && surveylib.includes('보존기간 책정 적정성') && surveylib.includes('폐기·평가 심의 절차 준수') && surveylib.includes('비밀·비공개 관리'));
check('survey.js — 조문별 점검 항목 26개 이상 · 증빙 자료 열',
  /export function surveyItems/.test(surveylib) && (surveylib.match(/\{ id: '/g) || []).length >= 26
  && surveylib.includes('evidence:') && surveylib.includes('시행령 제25조') && surveylib.includes('법 제34조'));
check('survey.js — 조문 표기(법 제11조·제13조①·제19조②③·제27조①·제27조의2①·제34조·제35조·제39조 / 시행령 제24조①·제25조·제26조·제31조·제31조의2·제40조④·제42조①·제43조①②⑤·제60조·제68조·제71조·제78조② / 시행규칙 제31조·별표 14·제40조의2)',
  ['제11조', '제13조①', '제19조②③', '제27조①', '제27조의2①', '제34조', '제35조', '제39조', '제24조①', '제25조', '제26조',
    '제31조', '제31조의2', '제40조④', '제42조①', '제43조①', '제43조②', '제43조⑤', '제60조', '제68조', '제71조', '제78조②', '제79조⑤', '별표 14', '제40조의2']
    .every((a) => surveylib.includes(a)));
check('survey.js — 공공기관은 자체 보존(시행령 제40조④) 항목만, 비밀 이관은 제외',
  surveylib.includes("only: ['public']") && surveylib.includes("except: ['public']") && surveylib.includes('시행령 제40조④'));
check('survey.js — 증빙이 없으면 확인 필요로 두고 미작성으로 적음',
  surveylib.includes("state = '확인 필요'") && surveylib.includes("state: '미작성'") && surveylib.includes('증빙이 화면에 없으면'));
check('survey.js — A4 공문서(.doc) 개요·판정 요약·점검표·증빙·유형 비교·법령·결재란',
  surveylib.includes('@page{size:A4') && surveylib.includes('urn:schemas-microsoft-com:office:word')
  && surveylib.includes('2. 판정 요약') && surveylib.includes('3. 실태 점검표') && surveylib.includes('4. 증빙 연계 요약')
  && surveylib.includes('5. 기관 유형별 요건 비교') && surveylib.includes('6. 법령 근거') && surveylib.includes('7. 결재란'));
check('survey.js — 문서가 바깥으로 보내지 않음(외부 전송 0)', !/(?:src|href)="https?:/.test(surveylib) && !surveylib.includes('fetch(') && !surveylib.includes("from 'node:"));
check('페이지가 감사 대비 점검 함수를 엔진에서 받음',
  promoHtml.includes('surveyChecklist') && promoHtml.includes('buildSurvey') && promoHtml.includes('surveyDocHTML')
  && promoHtml.includes('surveyEvidence') && promoHtml.includes('surveyFileName'));

// 16) 📦 처분·감사 통합 패키지(.zip) — 무압축(store) ZIP을 브라우저 안에서 만들고, 7파일을 한 번에
const pkgSrc = (promoHtml.match(/const PKG_CRC=[\s\S]*?function initDemo\(\)/) || [''])[0];
const PKG_NAMES = ['00-안내.txt', '01-보존기간-처분-교차표.csv', '02-연도별-처분추이.csv',
  '03-심의-결과-통보서.doc', '04-보존기간-재책정-검토서.doc', '05-인계인수-사전점검표.doc', '06-감사-대비-실태점검표.doc'];
check('통합 패키지 툴바·내려받기 단추·상태줄·7파일 목록이 페이지에 있음',
  promoHtml.includes('id="pkg"') && promoHtml.includes('id="pkg-dl"') && promoHtml.includes('id="pkg-status"')
  && promoHtml.includes('id="pkg-files"') && PKG_NAMES.every((n) => promoHtml.includes(n)));
check('패키지 툴바가 판 번호를 받음(자리표시자 없이 v2.x)',
  /id="pkg"[^>]*data-version="v2\.\d+\.\d+"/.test(promoHtml));
check('무압축(store) ZIP 작성기 — local/central/EOCD 서명 · method 0 · CRC32',
  pkgSrc.includes('0x04034b50') && pkgSrc.includes('0x02014b50') && pkgSrc.includes('0x06054b50')
  && pkgSrc.includes('lv.setUint16(8,0,true)') && pkgSrc.includes('0xEDB88320') && pkgSrc.includes('function pkgCRC32'));
check('파일 이름 UTF-8 플래그(0x0800) — local·central 두 헤더 모두',
  (pkgSrc.match(/setUint16\((?:6|8),0x0800,true\)/g) || []).length >= 2 && pkgSrc.includes('new TextEncoder()'));
check('모든 텍스트 파일 UTF-8 BOM — 안내·CSV·문서를 같은 함수로 감쌈',
  pkgSrc.includes("const pkgBom=s=>'\\ufeff'") && pkgSrc.includes('PKG_TD.encode(pkgBom(text))') && pkgSrc.includes('PKG_TD.encode(pkgBom(guide))'));
check('문서 네 부는 페이지 엔진이 만든 그대로(통보서·재책정·사전점검·실태점검)',
  ['notificationDocHTML(notBuild())', 'rereviewDocHTML(reBuild())', 'precheckDocHTML(kBuildRes())', 'surveyDocHTML(vBuildRes())']
    .every((s) => pkgSrc.includes(s)));
check('교차표는 matrix.js disposeMatrix · 추이는 trend.js trendCSV 그대로',
  pkgSrc.includes('BJ().disposeMatrix(UNITS.rows') && pkgSrc.includes('BJ().trendCSV(ctx.tr)'));
check('패키지 생성이 바깥으로 보내지 않음(서버 전송 0 — fetch/XHR/beacon 없음)',
  pkgSrc.length > 1000 && !/fetch\(|XMLHttpRequest|sendBeacon|navigator\.serviceWorker/.test(pkgSrc));
check('안내 파일에 조건·생성 시각(KST)·출처·파일별 SHA-256·무결성 절차가 들어감',
  ['담긴 조건', '생성 시각', '출처', 'SHA-256', '무결성 확인', 'zipfile.ZipFile'].every((s) => pkgSrc.includes(s))
  && pkgSrc.includes("crypto.subtle.digest('SHA-256'"));
check('진입 페이지(/)·공모전(/contest/)에서 통합 패키지로 한 번에 들어감',
  fs.readFileSync(path.join(ROOT, '..', 'docs/index.html'), 'utf8').includes('promo/?pkg=1#pkg')
  && fs.readFileSync(path.join(ROOT, '..', 'docs/contest/index.html'), 'utf8').includes('../promo/?pkg=1#pkg')
  && pkgSrc.includes("get('pkg')"));

// 17) 🧾 A4 1장 보존기간·처분 요약 브리핑(KO/EN) — 6번 탭의 지금 조건 그대로, 결재·공유용 한 장
const brieflib = fs.readFileSync(path.join(ROOT, 'lib/brief.js'), 'utf8');
const briefSrc = (promoHtml.match(/\/\/ ── mcp\/lib\/brief\.js ──[\s\S]*?\n\n\/\/ ──/) || [''])[0];
check('brief.js — 보존기간 7종·처분 3종·법령 근거 4조를 내보냄',
  brieflib.includes('export const BRIEF_PERIODS') && brieflib.includes('export const BRIEF_DISPOSITIONS')
  && brieflib.includes('export const BRIEF_LAWS') && brieflib.includes('export function briefBuild')
  && brieflib.includes('export function briefDocHTML') && brieflib.includes('export function briefFileName'));
check('brief.js — 판정을 다시 하지 않고 judgeRow가 낸 disp·dispYear·check만 읽음',
  brieflib.includes("['disposition', 'disp', '판정']") && brieflib.includes("['actionYear', 'dispYear', '판정연도']")
  && brieflib.includes("['check', 'dispCheck']") && !brieflib.includes('judgeRow({'));
check('brief.js — A4 한 장 인쇄(@page A4 · 13mm 여백)와 표 쪽나눔 방지',
  brieflib.includes('@page{size:A4;margin:13mm 13mm 11mm 13mm}') && brieflib.includes('page-break-inside:avoid'));
check('brief.js — KO/EN 두 벌(제목·결재란·법령 모두 번역)', brieflib.includes("'기록물 보존기간·처분 요약 브리핑'")
  && brieflib.includes("'Records Retention &amp; Disposition Brief'") && brieflib.includes("'Approval'") && brieflib.includes("'Legal basis'"));
check('brief.js — 문서가 바깥으로 보내지 않음(외부 URL·fetch·node 모듈 없음)',
  !/(?:src|href)="https?:/.test(brieflib) && !brieflib.includes('fetch(') && !brieflib.includes("from 'node:")
  && !brieflib.includes('@import') && !brieflib.includes('url('));
check('페이지 — 6번 탭에 한국어/English 브리핑 단추·기관명·상태줄이 있음',
  promoHtml.includes('id="u-brief"') && promoHtml.includes('id="u-brief-en"') && promoHtml.includes('id="u-brief-org"')
  && promoHtml.includes('id="u-brief-status"') && promoHtml.includes('A4 1장'));
check('페이지 — 지금 조건(UORG·UMYEAR·UQ·UPERIOD·UDISP)을 그대로 넘겨 브리핑을 만든다',
  /function uBrief\(lang\)\{[\s\S]{0,500}briefBuild\(UROWS,\{lang,org:UORG,year:UMYEAR,q:UQ\.trim\(\),per:UPERIOD,disp:UDISP,[\s\S]{0,200}sourceTotal:UNITS\.rows\.length/.test(promoHtml));
check('페이지 — 브리핑도 UTF-8 BOM으로 내려받고(같은 bDownload), 행이 없으면 단추가 잠긴다',
  /briefDocHTML\(b,opts\),'application\/msword'\)/.test(promoHtml) && /bb\.disabled=!n/.test(promoHtml));
check('페이지 엔진에 brief.js가 들어 있고 해시가 파일과 같음(자리표시자 없음)',
  promoHtml.includes(`brief.js sha256:${sha16(path.join(ROOT, 'lib/brief.js'))}`) && !promoHtml.includes('__BRIEF_SHA__'));

// 페이지 엔진의 모든 lib 해시 — lib/*.js를 고치고 페이지를 다시 만들지 않으면 서버와 화면의 판정이 갈라진다
const ENGINE_LIBS = ['rules', 'transfer', 'batch', 'schedule', 'agenda', 'resolution', 'notification',
  'matrix', 'rereview', 'precheck', 'survey', 'trend', 'brief'];
const staleLibs = ENGINE_LIBS.filter((n) => !promoHtml.includes(`${n}.js sha256:${sha16(path.join(ROOT, 'lib', `${n}.js`))}`));
check('페이지 엔진이 mcp/lib/*.js 와 같은 상태(13종 해시 일치 — npm run promo)',
  staleLibs.length === 0, staleLibs.length ? `다시 만들어야 함: ${staleLibs.join(', ')}` : `${ENGINE_LIBS.length}종 일치`);
check('페이지가 briefBuild·briefDocHTML·briefFileName을 엔진에서 받음',
  ['briefBuild', 'briefDocHTML', 'briefFileName'].every((f) => promoHtml.includes(f)));

let all = true;
for (const [label, ok, detail] of results) {
  all = all && ok;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
}
const n = results.filter((r) => r[1]).length;
console.log(`\nRESULT: ${all ? 'PASS' : 'FAIL'} — 정적 검증 ${n}/${results.length}`);
process.exit(all ? 0 : 1);
