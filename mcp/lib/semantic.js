// 처분 판정 개정 영향(Semantic Diff) — 오프라인 Z3 증명 결과를 읽기 전용으로 제공한다.
//   데이터: data/semantic-diff.json (scripts/z3_semantic_diff.py --all --artifact 로 생성)
//           data/law-graph.json     (scripts/build_law_graph.py)
//   서버에서 z3 를 돌리지 않는다 — Vercel 함수에 파이썬·Z3 가 없어도 같은 답이 나오고,
//   실행 비용·응답 시간이 고정된다. 같은 데이터면 같은 바이트.
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'data');
let CACHE = null;

export function loadSemantic() {
  if (CACHE) return CACHE;
  const diff = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'semantic-diff.json'), 'utf8'));
  const graph = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'law-graph.json'), 'utf8'));
  CACHE = { diff, graph, byId: new Map(diff.results.map((r) => [r.meta.amendment, r])) };
  return CACHE;
}

export function presets() {
  const { diff } = loadSemantic();
  return diff.results.map((r) => ({
    id: r.meta.amendment,
    title: r.meta.amendment_title || r.meta.amendment,
    changes: r.meta.changes,
    counts: r.counts,
  }));
}

// 처분 판정 3갈래 이름 — 화면·문서와 같은 말을 쓴다
export const DECISIONS = { D1_TRANSFER: '이관', D2_HOLD: '보류', D3_REVIEW: '평가심의' };

export function ruleLabel(id) {
  return DECISIONS[id] || id;
}

export function report({ preset = 'long_20y', rule = '', examples = 2 } = {}) {
  const { diff, graph, byId } = loadSemantic();
  const res = byId.get(String(preset).trim());
  if (!res) {
    return { error: `프리셋 '${preset}' 이 없습니다. 쓸 수 있는 것: ${presets().map((p) => p.id).join(', ')}` };
  }
  const pick = rule ? res.rules.filter((r) => r.id === rule || ruleLabel(r.id) === rule) : res.rules;
  const nEx = Math.max(0, Math.min(3, Number(examples) || 0));
  return {
    preset: res.meta.amendment,
    title: res.meta.amendment_title || '',
    changes: res.meta.changes,
    counts: res.counts,
    sha256: res.sha256,
    graph: {
      nodes: graph.stats.nodes,
      edges: graph.stats.edges,
      standards: graph.meta.standards,
      laws: graph.meta.laws,
      judging_tools: graph.stats.judging_tools,
      tools: graph.meta.tools,
    },
    rules: pick.map((r) => ({
      id: r.id,
      decision: ruleLabel(r.id),
      verdict: r.verdict,
      note: r.note || '',
      direction: r.direction || '',
      laws: r.laws || [],
      examples: (r.examples || []).slice(0, nEx),
    })),
  };
}
