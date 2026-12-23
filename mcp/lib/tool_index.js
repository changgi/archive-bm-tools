// tool_index.js — Tool Search 지연 스키마 로딩용 경량 도구 인덱스 (archive-bm-tools MCP)
//   전체 inputSchema 를 처음부터 컨텍스트에 올리지 않고, search_tools(query, category, limit) 메타도구가
//   질문에 맞는 도구 몇 개만 돌려준다. 히트에는 inputSchema 를 싣지 않는다(schema_loaded=false).
//   ci-verify 가 route.js 의 server.tool 이름 집합 == TOOL_INDEX 이름 집합을 검사한다(인덱스가 낡지 않게).
//   외부 의존 0 · 결정론(같은 질의 → 같은 순위) · 순수 JS(브라우저에서도 돈다).

export const CATEGORIES = ['retention', 'transfer', 'bm', 'standards', 'skills', 'semantic', 'meta'];

export const TOOL_INDEX = [
  {
    name: 'retention_search', category: 'retention',
    summary: '법정 보존기간 전수 목록(법령·행정규칙·자치법규)에서 낱말·법령명·기간·성격으로 찾는다.',
    keywords: ['보존기간', '법정', '보존', '목록', '검색', '휴가', '서류', '접속기록', '조례', '보조금', '파기', '상한', '법령', '행정규칙', '자치법규'],
    args: ['query', 'law', 'period', 'limit'],
  },
  {
    name: 'retention_row', category: 'retention',
    summary: 'retention_search 결과의 id로 법정 보존기간 행 하나를 원문 문장·기산·의무자까지 전문으로 읽는다.',
    keywords: ['상세', '원문', '문장', '근거', '조문', '행', 'id', '기산', '의무자'],
    args: ['id'],
  },
  {
    name: 'retention_law', category: 'retention',
    summary: '법령 하나에 흩어진 법정 보존기간을 조문 순서로 모아 보여 준다.',
    keywords: ['법령', '조문', '지형', '의료법', '근로기준법', '산업안전보건법', '시행규칙'],
    args: ['law', 'limit'],
  },
  {
    name: 'retention_compare', category: 'retention',
    summary: '기관 기록관리기준표의 기록 이름·보존기간을 법정 최소 기준 51종과 대조해 미달을 찾는다.',
    keywords: ['대조', '기준표', '최소', '미달', '판정', '기관', '단위과제', '프리셋', 'sample'],
    args: ['items', 'name', 'period'],
  },
  {
    name: 'retention_delegation', category: 'retention',
    summary: '법률→시행령→시행규칙→고시로 넘어가는 보존기간 위임을 근거 경로로 따라간다.',
    keywords: ['위임', '추적', '근거', '경로', '고시', '시행령', '시행규칙', '작업환경측정', '건강진단', '처방전'],
    args: ['query', 'law', 'state', 'limit'],
  },
  {
    name: 'retention_history', category: 'retention',
    summary: '옛 기록의 생산 당시 법정 보존기간(법령 판본별 연혁)을 확인한다.',
    keywords: ['연혁', '역사', '판본', '옛', '생산', '재난상황', '진료기록부', '간호기록부', 'year'],
    args: ['what', 'law', 'year', 'limit'],
  },
  {
    name: 'transfer_schedule', category: 'transfer',
    summary: '기록물철 하나의 이관 기한을 계산한다 — 처리과→기록관(현행 vs 2027 시행령)·영구기관·경과조치.',
    keywords: ['이관', '일정', '기한', '영구', '기록관', '2027', '시행령', '경과조치', '비전자', '비밀', '연장'],
    args: ['end_year', 'form', 'retention'],
  },
  {
    name: 'bm_batch_judge', category: 'bm',
    summary: '기록물 여러 건(최대 50건)을 한 번에 이관·평가심의·보류로 판정하고 요약·근거를 돌려준다.',
    keywords: ['일괄', '다건', '판정', '이관', '평가심의', '보류', '배치', 'batch', 'rows', '영구', '준영구'],
    args: ['rows', 'basis_date'],
  },
  {
    name: 'standard_lookup', category: 'standards',
    summary: '기록관리 표준·지침·해외표준·KS 전수 대응표에서 낱말로 찾는다.',
    keywords: ['표준', '지침', '해외표준', 'KS', 'OAIS', 'PDF/A', 'ISAD', '매뉴얼', '규격'],
    args: ['query', 'scope'],
  },
  {
    name: 'skill_catalog', category: 'skills',
    summary: '기록관리 스킬 45종과 시나리오 8종을 찾아 준다 — 무엇을 어떻게 시키는지.',
    keywords: ['스킬', '카탈로그', '자동화', '시나리오', '청사', '이전', '폐교', '인계', 'PDF/A', '개인정보'],
    args: ['query', 'limit'],
  },
  {
    name: 'bm_stats', category: 'meta',
    summary: '이 서버의 데이터 규모·분포·지문(sha256) — 언제나 같은 값.',
    keywords: ['통계', '규모', '분포', '지문', 'sha256', '데이터', '현황'],
    args: [],
  },
  {
    name: 'law_semantic_diff', category: 'semantic',
    summary: '법령·기준표가 바뀌면 어떤 기록물의 처분이 뒤집히는지 Z3로 증명한 결과를 보여 준다.',
    keywords: ['개정', '영향', '처분', '변화', '뒤집', 'Z3', '증명', '시맨틱', 'semantic', '원자료', 'preset'],
    args: ['preset', 'rule', 'examples'],
  },
  {
    name: 'health', category: 'meta',
    summary: '서버 상태 — 버전·도구 목록·데이터 지문·외부 의존 여부.',
    keywords: ['헬스', '상태', 'health', '버전', '모니터링', '점검'],
    args: [],
  },
  {
    name: 'search_tools', category: 'meta',
    summary: '도구 전체 스키마를 미리 올리지 않고 질문에 맞는 도구를 찾는다(Tool Search 메타도구).',
    keywords: ['도구', '검색', 'tool search', '메타도구', '인덱스', 'index', '지연', 'lazy', 'search_tools'],
    args: ['query', 'category', 'limit'],
  },
];

const WORD_RE = /[0-9A-Za-z가-힣]+/g;

const tokensOf = (s) => (String(s || '').toLowerCase().match(WORD_RE) || []).filter(Boolean);

function scoreEntry(entry, qs) {
  let score = 0; const hits = [];
  const name = entry.name.toLowerCase();
  const parts = name.split('_').filter(Boolean);
  const kws = (entry.keywords || []).map((k) => String(k).toLowerCase());
  const summary = String(entry.summary || '').toLowerCase();
  const cat = String(entry.category || '').toLowerCase();
  for (const q of qs) {
    let hit = false;
    if (q === name || parts.includes(q)) { score += 5; hit = true; }
    else if (name.includes(q)) { score += 3; hit = true; }
    if (kws.includes(q)) { score += 4; hit = true; }
    else if (kws.some((k) => (k.length >= 2 && (k.includes(q) || q.includes(k))))) { score += 2; hit = true; }
    if (summary.includes(q)) { score += 1; hit = true; }
    if (q === cat || (q.length >= 2 && cat.includes(q))) { score += 2; hit = true; }
    if (hit) hits.push(q);
  }
  return { score, hits };
}

/** searchTools(query, { category, limit }) → { query, category, limit, total, matched, hits:[{name, category, summary, required_args, score, matched}], schema_loaded:false } */
export function searchTools(query, { category = 'all', limit = 5 } = {}) {
  const lim = Number.isInteger(limit) ? Math.min(20, Math.max(1, limit)) : 5;
  const cat = String(category || 'all').trim().toLowerCase();
  if (cat !== 'all' && !CATEGORIES.includes(cat)) {
    return { error: `category '${category}' 가 인덱스에 없습니다 — 있는 분류: ${CATEGORIES.join(', ')} · all` };
  }
  const pool = TOOL_INDEX.filter((e) => cat === 'all' || e.category === cat);
  const qs = tokensOf(query);
  const scored = [];
  for (const e of pool) {
    if (!qs.length) { scored.push({ e, score: 0, hits: [] }); continue; }
    const { score, hits } = scoreEntry(e, qs);
    if (score > 0) scored.push({ e, score, hits });
  }
  scored.sort((a, b) => b.score - a.score || (a.e.name < b.e.name ? -1 : a.e.name > b.e.name ? 1 : 0));
  const picked = scored.slice(0, lim);
  return {
    query: String(query || ''), category: cat, limit: lim,
    total: TOOL_INDEX.length, matched: scored.length,
    hits: picked.map(({ e, score, hits }) => ({
      name: e.name, category: e.category, summary: e.summary,
      required_args: e.args || [], score: Math.round(score * 100) / 100, matched: hits,
    })),
    schema_loaded: false,
  };
}

/** LLM 이 읽을 짧은 카드 목록 + "고른 도구만 활성화" 안내 */
export function formatSearchResult(query, category = 'all', limit = 5) {
  const r = searchTools(query, { category, limit });
  if (r.error) return `search_tools — ${r.error}`;
  const head = `search_tools('${r.query}'${r.category !== 'all' ? `, category='${r.category}'` : ''}, limit=${r.limit})`;
  if (!r.hits.length) {
    return `${head} — 일치하는 도구가 없습니다(전체 ${r.total}종).\n`
      + `· 낱말을 줄이거나 다른 표현으로 다시 검색하세요(예: 보존기간 · 이관 · 대조 · 표준).\n`
      + `· 분류로 좁히기: ${CATEGORIES.join(' · ')} — query 없이 category 만 넣어 부르면 그 분류 전체를 보여 줍니다.\n`
      + '· 전체 도구 이름은 health 로 볼 수 있습니다.';
  }
  const lines = [`${head} — ${r.matched}종 중 ${r.hits.length}종 표시(전체 ${r.total}종)`];
  r.hits.forEach((h, i) => {
    lines.push(`${i + 1}. ${h.name} [${h.category}] — ${h.summary}`
      + `  (인자: ${(h.required_args || []).join(', ') || '없음'})`);
  });
  lines.push('→ 고른 도구만 활성화: 이 도구를 바로 호출하세요. 전체 스키마는 미리 올리지 않습니다(schema_loaded=false).');
  lines.push('※ 대용량 결과는 summary_only=true 로 집계 요약만 받을 수 있습니다(원문 대신 분포·표본).');
  return lines.join('\n');
}

/** 대표 질의 — 테스트·실측용. 같은 질의 → 항상 같은 히트. */
export const SAMPLE_QUERIES = ['보존기간 대조', '이관 일정', '개정 영향', '일괄 판정', '표준 OAIS'];
