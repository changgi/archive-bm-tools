#!/usr/bin/env node
// 처분 판정 개정 영향(Semantic Diff) 정적 검증 — 서버·빌드 없이 데이터와 계산을 점검한다.
//   node mcp/scripts/test-semantic.mjs
//   1) 산출물: data/semantic-diff.json 4개 프리셋 · sha256 · 외부 전송 0바이트 표기
//   2) 판정: 대조군은 판정 변화 0(전부 명세상 동등) · 개정 3종은 기대한 갈래가 바뀐다
//   3) 반례: 값이 사람이 읽는 형태(보존기간 20년 …)이고 근거 조문이 붙는다
//   4) 의존성 지도: 노드·간선·판정 도구 수 · 51종 기준이 조문에 걸려 있다
//   5) 결정성: 같은 데이터면 같은 report() 바이트
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { report, presets, ruleLabel } from '../lib/semantic.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const results = [];
const check = (label, ok, detail = '') => results.push([label, !!ok, detail]);

const diff = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/semantic-diff.json'), 'utf8'));
const graph = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/law-graph.json'), 'utf8'));

// 1) 산출물
check('프리셋 4개', diff.results.length === 4, String(diff.results.length));
check('프리셋 id = long_20y·legal_min_up·classified_release·no_change',
  ['long_20y', 'legal_min_up', 'classified_release', 'no_change'].every((id) => diff.results.some((r) => r.meta.amendment === id)));
check('엔진 표기 = 로컬 Z3 · 외부 전송 0 bytes', diff.meta.engine.includes('z3') && diff.meta.external_send === '0 bytes');
check('결과마다 sha256 있음', diff.results.every((r) => /^[0-9a-f]{64}$/.test(r.sha256 || '')));

// 2) 판정
const by = Object.fromEntries(diff.results.map((r) => [r.meta.amendment, r]));
check('대조군은 판정 변화 0', (by.no_change.counts['판정 변화'] || 0) === 0, JSON.stringify(by.no_change.counts));
check('대조군은 전부 명세상 동등', (by.no_change.counts['명세상 동등'] || 0) === 3, JSON.stringify(by.no_change.counts));
check('이관 30→20년: 이관·평가심의 두 갈래가 바뀐다',
  by.long_20y.rules.filter((r) => r.verdict === '판정 변화').map((r) => r.id).sort().join(',') === 'D1_TRANSFER,D3_REVIEW',
  by.long_20y.rules.map((r) => `${r.id}:${r.verdict}`).join(','));
check('법정 최소 하한 10년: 세 갈래 모두 영향', (by.legal_min_up.counts['판정 변화'] || 0) === 3, JSON.stringify(by.legal_min_up.counts));
check('비밀 자동 보류 해제: 보류만 영향', (by.classified_release.counts['판정 변화'] || 0) === 1, JSON.stringify(by.classified_release.counts));

// 3) 반례
const d1 = by.long_20y.rules.find((r) => r.id === 'D1_TRANSFER');
check('이관 반례에 보존기간 20년', d1.examples.some((e) => Object.values(e.values).some((v) => v === '보존기간 20년')),
  JSON.stringify(d1.examples[0]?.values || {}));
check('반례에 개정 전/후 판정과 방향', d1.examples.every((e) => ['해당', '비해당'].includes(e.old) && ['해당 포함', '해당 제외'].includes(e.direction)));
check('근거 조문이 붙는다', d1.laws.length > 0 && d1.laws[0].includes('공공기록물'));

// 4) 의존성 지도
check('그래프 노드 100개 이상', graph.stats.nodes >= 100, String(graph.stats.nodes));
check('51종 법정 최소 기준이 기준 노드로', graph.meta.standards === 51, String(graph.meta.standards));
check('판정 도구 5/13', graph.stats.judging_tools === 5 && graph.meta.tools === 13, `${graph.stats.judging_tools}/${graph.meta.tools}`);
check('법 제19조에 이관·판정 도구가 걸린다',
  (graph.impact['LAW:공공기록물법:제19조③']?.tools || []).includes('bm_batch_judge'));
check('51종 기준 28개 법령', graph.meta.laws >= 28, String(graph.meta.laws));

// 5) report() 계약 + 결정성
const a = JSON.stringify(report({ preset: 'long_20y', examples: 2 }));
const b = JSON.stringify(report({ preset: 'long_20y', examples: 2 }));
check('report() 같은 입력 → 같은 바이트', a === b);
const r = report({ preset: 'long_20y', rule: '이관' });
check('rule 이름(한글)으로도 고를 수 있다', r.rules.length === 1 && r.rules[0].id === 'D1_TRANSFER');
check('없는 프리셋은 안내 문구', Boolean(report({ preset: 'nope' }).error));
check('presets() 4개', presets().length === 4);
check('판정 갈래 이름 매핑', ruleLabel('D3_REVIEW') === '평가심의');

// 결과
let fail = 0;
for (const [label, ok, detail] of results) {
  if (ok) console.log('  ✓ ' + label);
  else { console.log('  ✗ ' + label + (detail ? '  ' + detail : '')); fail++; }
}
console.log(`\n결과: ${results.length - fail} 통과 / ${fail} 실패`);
process.exit(fail ? 1 : 0);
