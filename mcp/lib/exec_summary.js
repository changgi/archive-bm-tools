// exec_summary.js — Code Execution 요약(서버 안 집계) 공통 헬퍼 — archive-bm-tools MCP
//   대용량 결과(다건 판정·검색 목록)를 LLM 에 통째로 넘기지 않고, 서버 코드가 분포·상위·표본만 세어 돌려준다.
//   도구의 summary_only=true 경로가 쓴다(기본 false 는 기존 응답 그대로 — 100% 하위 호환).
//   토큰 추정은 bytes_div_4 = ceil(UTF-8 바이트 / 4). 외부 의존 0 · 순수 JS.

const ENC = new TextEncoder();

export const byteLen = (s) => ENC.encode(String(s ?? '')).length;
export const estTokens = (s) => Math.ceil(byteLen(s) / 4);

/** 정렬된 분포 — [{value, count, share}] · 건수 내림차순 · 동점은 값 오름차순 · top 넘으면 (기타) 한 줄 */
export function countBy(values, top = 6) {
  const m = new Map();
  for (const v of values) {
    const k = String(v ?? '(없음)').replace(/\s+/g, ' ').trim() || '(없음)';
    m.set(k, (m.get(k) || 0) + 1);
  }
  const n = values.length || 1;
  const arr = [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  let head = arr;
  let rest = 0;
  if (top > 0 && arr.length > top) {
    head = arr.slice(0, Math.max(1, top - 1));
    rest = arr.slice(Math.max(1, top - 1)).reduce((s, [, c]) => s + c, 0);
  }
  const out = head.map(([value, count]) => ({ value, count, share: Math.round((count / n) * 1000) / 1000 }));
  if (rest) out.push({ value: '(기타)', count: rest, share: Math.round((rest / n) * 1000) / 1000 });
  return out.sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
}

/** 분포 한 줄 — "값 count · 값 count · …" */
export const distLine = (groups, max = 6) => groups.slice(0, max).map((x) => `${x.value} ${x.count}`).join(' · ');

export function oneLine(s, max = 150) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : t.slice(0, max - 1) + '…';
}

/** 원문 대비 요약 절감 한 줄 — 두 텍스트의 bytes_div_4 토큰을 잰다 */
export function savingsLine(rawText, summaryText) {
  const rt = estTokens(rawText); const st = estTokens(summaryText);
  const saved = rt ? Math.round((1 - st / rt) * 1000) / 10 : 0;
  return `※ summary_only=true — 원문 대신 집계 요약. 원문 약 ${rt.toLocaleString('en-US')}토큰 → 요약 약 ${st.toLocaleString('en-US')}토큰 (${saved}% 절감 · bytes_div_4). 전체 목록은 summary_only=false 로 다시 호출.`;
}

/** 표본 목록 — 앞 n건을 max 자로 줄여 "  · …" 줄로 */
export function sampleLines(lines, n = 3, max = 150) {
  return (lines || []).slice(0, n).map((x) => `  · ${oneLine(x, max)}`);
}

/** 일반 텍스트 폴백 요약 — 레코드 줄 수·앞머리 태그 분포·표본 n건 (도구별 전용 요약이 없는 도구용) */
export function summarizeTextBlock(rawText, { title = '요약', sample = 3 } = {}) {
  const lines = String(rawText || '').split('\n');
  const rec = lines.filter((l) => /^\s*(?:[-•] |\[\d+\]|\d+\)\s|\[[A-Za-z0-9가-힣_-]+\])/.test(l));
  const tagOf = (l) => (l.match(/^\s*(?:[-•] )?\[([A-Za-z0-9가-힣_]+)\]/) || [])[1] || null;
  const tags = rec.map(tagOf).filter(Boolean);
  const out = [`■ ${title} (summary_only)`, `레코드 줄 ${rec.length}건 · 전체 ${lines.length}줄`];
  if (tags.length) out.push(`출처 분포: ${distLine(countBy(tags, 6))}`);
  if (rec.length) out.push('표본:', ...sampleLines(rec, sample));
  return out.join('\n');
}
