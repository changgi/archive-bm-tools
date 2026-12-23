#!/usr/bin/env node
// 실제 MCP 클라이언트(@modelcontextprotocol/sdk)로 붙어 보는 점검 — initialize 협상 · tools/list · 도구 호출.
//   node mcp/scripts/client-check.mjs [url]
// 기본 url: http://127.0.0.1:3121/api/mcp
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const url = new URL(process.argv[2] || 'http://127.0.0.1:3121/api/mcp');
const transport = new StreamableHTTPClientTransport(url);
const client = new Client({ name: 'archive-bm-tools-check', version: '1.0.0' });
let fail = 0;
const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => { console.log('  ✗ ' + m); fail++; };

await client.connect(transport);
const sv = client.getServerVersion();
ok(`initialize — ${sv?.name}/${sv?.version}`);
const caps = client.getServerCapabilities();
ok(`capabilities — tools=${!!caps?.tools}`);

const { tools } = await client.listTools();
tools.length === 14 ? ok(`tools/list ${tools.length}종`) : bad(`tools/list ${tools.length}종`);

const calls = [
  ['search_tools', { query: '보존기간 대조', limit: 3 }, 'retention_compare'],
  ['retention_search', { query: '진료기록부', limit: 3 }, '법정 보존기간 목록'],
  ['retention_search', { query: '진료기록부', limit: 3, summary_only: true }, '요약'],
  ['retention_row', { id: 1 }, '■ 문장'],
  ['retention_law', { law: '의료법 시행규칙', limit: 4 }, '진료기록부'],
  ['retention_compare', { items: [{ name: '진료기록부', period: '3년' }] }, '법정 최소 미달'],
  ['retention_delegation', { query: '작업환경측정', limit: 2 }, '위임 추적'],
  ['retention_history', { what: '재난상황' }, '연혁'],
  ['transfer_schedule', { end_year: 2025, form: '비전자', retention: '5년', basis_date: '2026-11-29' }, '처리과 → 기록관'],
  ['bm_batch_judge', { basis_date: '2026-12-04', rows: [
    { title: '인사 발령 대장', retention: '영구', year: 2021 },
    { title: '근로자 명부', retention: '5년', year: 2025 },
    { title: '진료기록부', retention: '3년', year: 2024 },
  ] }, '■ 다건 일괄 판정'],
  ['standard_lookup', { query: 'OAIS', limit: 2 }, '해외표준'],
  ['skill_catalog', { query: '보존기간', limit: 2 }, '스킬'],
  ['law_semantic_diff', { preset: 'long_20y', examples: 1 }, '이관'],
  ['bm_stats', {}, 'sha256'],
  ['health', {}, '데이터 지문'],
];

for (const [name, args, expect] of calls) {
  const t0 = Date.now();
  const res = await client.callTool({ name, arguments: args });
  const txt = (res.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
  const ms = Date.now() - t0;
  const bytes = Buffer.byteLength(txt, 'utf8');
  if (res.isError) bad(`${name} — isError`);
  else if (!txt.includes(expect)) bad(`${name} — '${expect}' 없음`);
  else if (bytes > 23800) bad(`${name} — ${bytes}B (24KB 초과)`);
  else ok(`${name} — ${bytes}B · ${ms}ms`);
}

await client.close();
console.log(fail === 0 ? '\nRESULT: PASS — 실제 MCP 클라이언트 점검 통과' : `\nRESULT: FAIL — ${fail}건`);
process.exit(fail === 0 ? 0 : 1);
