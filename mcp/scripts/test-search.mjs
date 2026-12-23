#!/usr/bin/env node
// test-search.mjs — Tool Search(search_tools·tool_index.js) + Code Execution 요약(exec_summary.js) 시험
//
//   node mcp/scripts/test-search.mjs
//   · tool_index: 인덱스 엔트리·분류·검색 순위(결정론·점수 내림차순·동점 이름순)·limit/분류 검증·inputSchema 미포함
//   · exec_summary: countBy 정렬·share 합·estTokens·savingsLine·summarizeTextBlock
//   · route.js: search_tools 등록 · summary_only 파라미터가 도구들에 있는지 · TOOL_INDEX 이름 == server.tool 이름
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOL_INDEX, CATEGORIES, searchTools, formatSearchResult, SAMPLE_QUERIES } from '../lib/tool_index.js';
import { countBy, distLine, estTokens, savingsLine, summarizeTextBlock, oneLine } from '../lib/exec_summary.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const route = readFileSync(path.join(ROOT, 'app/api/[transport]/route.js'), 'utf8');

const checks = [];
const check = (label, ok, detail = '') => checks.push([label, !!ok, detail]);

// ── 1. tool_index 정적 계약 ────────────────────────────────────────────
check('TOOL_INDEX 14종', TOOL_INDEX.length === 14, String(TOOL_INDEX.length));
const idxNames = TOOL_INDEX.map((e) => e.name);
const routeNames = [...route.matchAll(/server\.tool\('([a-z_]+)'/g)].map((m) => m[1]);
check('TOOL_INDEX 이름 == route server.tool 이름', JSON.stringify([...idxNames].sort()) === JSON.stringify([...routeNames].sort()),
  `index만: ${idxNames.filter((n) => !routeNames.includes(n))} · route만: ${routeNames.filter((n) => !idxNames.includes(n))}`);
check('이름 고유', new Set(idxNames).size === idxNames.length);
check('분류가 CATEGORIES 안', TOOL_INDEX.every((e) => CATEGORIES.includes(e.category)));
check('엔트리마다 summary(≤160자)·keywords(3~32)·args 배열',
  TOOL_INDEX.every((e) => typeof e.summary === 'string' && e.summary.length >= 10 && e.summary.length <= 160
    && Array.isArray(e.keywords) && e.keywords.length >= 3 && e.keywords.length <= 32
    && new Set(e.keywords.map((k) => String(k).toLowerCase())).size === e.keywords.length
    && Array.isArray(e.args)));
check('search_tools 가 인덱스에 있음', idxNames.includes('search_tools'));

// ── 2. 검색 계약 ──────────────────────────────────────────────────────
const exact = searchTools('retention_compare', { limit: 3 });
check('이름 정확 일치가 1순위', exact.hits[0] && exact.hits[0].name === 'retention_compare' && exact.hits[0].score >= 5, JSON.stringify(exact.hits[0]));
check('히트에 inputSchema 없음·schema_loaded=false', exact.schema_loaded === false
  && exact.hits.every((h) => !('inputSchema' in h) && !('input_schema' in h) && !('parameters' in h)));
const ko = searchTools('보존기간 대조', { limit: 5 });
check('한국어 키워드 검색', ko.hits.some((h) => h.name === 'retention_compare'), ko.hits.map((h) => h.name).join(','));
const cat = searchTools('', { category: 'retention', limit: 10 });
check('분류 필터(retention 6종)', cat.hits.length === 6 && cat.hits.every((h) => h.category === 'retention'), String(cat.hits.length));
check('빈 질의는 이름순', JSON.stringify(cat.hits.map((h) => h.name)) === JSON.stringify([...cat.hits.map((h) => h.name)].sort()));
const lim = searchTools('', { limit: 2 });
check('limit 상한', lim.hits.length === 2, String(lim.hits.length));
const clamped = searchTools('', { limit: 999 });
check('limit 999 → 20 로 자름(오류 아님)', clamped.limit === 20 && clamped.hits.length === 14, String(clamped.limit));
check('모르는 분류는 오류 안내', !!searchTools('', { category: 'nope' }).error);
const none = searchTools('존재하지않는낱말xyz');
check('없는 낱말 → 0 히트', none.hits.length === 0 && none.matched === 0);
const a = searchTools('일괄 판정', { limit: 5 }); const b = searchTools('일괄 판정', { limit: 5 });
check('결정론 — 같은 질의 같은 순위', JSON.stringify(a.hits) === JSON.stringify(b.hits));
check('점수 비증가·동점 이름순', a.hits.every((h, i) => i === 0 || a.hits[i - 1].score > h.score
  || (a.hits[i - 1].score === h.score && a.hits[i - 1].name < h.name)));
check('대표 질의가 모두 1건 이상 찾음', SAMPLE_QUERIES.every((q) => searchTools(q).hits.length > 0),
  SAMPLE_QUERIES.filter((q) => !searchTools(q).hits.length).join(','));
const txt = formatSearchResult('보존기간 대조');
check('formatSearchResult — 카드 + 활성화 안내', txt.includes('retention_compare') && txt.includes('schema_loaded=false') && txt.includes('summary_only=true'));

// ── 3. exec_summary ────────────────────────────────────────────────────
const g = countBy(['b', 'a', 'b', 'c', 'b', 'a', 'd', 'e', 'f', 'g'], 4);
check('countBy — 건수 내림차순·(기타) 접기', g.some((x) => x.value === 'b' && x.count === 3) && g.some((x) => x.value === '(기타)' && x.count === 4) && g.every((x, i) => i === 0 || g[i - 1].count >= x.count), JSON.stringify(g));
check('countBy — 합 == 입력 수', g.reduce((s, x) => s + x.count, 0) === 10);
check('countBy — share 합 ≈ 1', Math.abs(g.reduce((s, x) => s + x.share, 0) - 1) < 0.01);
check('estTokens = ceil(byte/4)', estTokens('가나다') === Math.ceil(Buffer.byteLength('가나다', 'utf8') / 4));
const sv = savingsLine('x'.repeat(4000), 'short');
check('savingsLine — 절감률 표기', /원문 약 [\d,]+토큰 → 요약 약 \d+토큰 \(\d+(\.\d+)?% 절감/.test(sv), sv);
const block = summarizeTextBlock('■ 목록\n- [tna] 하나\n- [ia] 둘\n- [tna] 셋\n- [nara] 넷', { title: '시험' });
check('summarizeTextBlock — 레코드 수·출처 분포·표본', block.includes('레코드 줄 4건') && block.includes('tna 2') && block.includes('표본'), block);
check('oneLine — 길이 제한', oneLine('가'.repeat(300), 50).length === 50);

// ── 4. route.js — summary_only 파라미터·search_tools 등록 ──────────────
const SUMMARY_TOOLS = ['retention_search', 'retention_law', 'retention_compare', 'retention_delegation',
  'retention_history', 'bm_batch_judge', 'standard_lookup', 'skill_catalog', 'law_semantic_diff'];
check('summary_only 9종 도구에 선언', SUMMARY_TOOLS.every((n) => new RegExp(`server\\.tool\\('${n}'[\\s\\S]*?summary_only:\\s*z\\.boolean\\(\\)\\.default\\(false\\)`).test(route)),
  SUMMARY_TOOLS.filter((n) => !new RegExp(`server\\.tool\\('${n}'[\\s\\S]*?summary_only:\\s*z\\.boolean\\(\\)\\.default\\(false\\)`).test(route)).join(','));
check('summary_only 기본 false 반환 경로(원문 유지)', route.includes('if (!summary_only) return text(raw);'));
check('search_tools 가 formatSearchResult 를 호출', route.includes("server.tool('search_tools'") && route.includes('formatSearchResult(query, category, limit)'));

// ── 결과 ────────────────────────────────────────────────────────────────
let failed = 0;
for (const [label, ok, detail] of checks) {
  if (!ok) { failed += 1; console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`); }
  else console.log(`  ✓ ${label}`);
}
const passed = checks.length - failed;
console.log(`\nRESULT: ${failed ? 'FAIL' : 'PASS'} — ${passed}/${checks.length}`);
process.exit(failed ? 1 : 0);
