// archive-bm-tools 원격 MCP 서버 — Streamable HTTP(stateless), 프로토콜 2025-06-18.
//   공공기관 기록관리 담당자의 판단을 돕는 읽기 전용 서버. 외부 API·네트워크 없이 저장소에 커밋된 자산만 읽는다.
//   도구 13종 · 전 도구 readOnly / idempotent / openWorld · 응답 24KB 한도 · 같은 입력 → 같은 바이트
import { z } from 'zod';
import { createMcpHandler } from 'mcp-handler';
import {
  load, searchCatalog, catalogRow, lawProfile, compareMinimum, searchItems, history,
  transferSchedule, standardSearch, skillSearch, rankOf, artKey, cmp, REPO,
  judgeBatch, MAX_ROWS,
} from '../../../lib/bm.js';
import { text, clamp, cut, oneLine, excerpt } from '../../../lib/text.js';
import { report as semanticReport, presets as semanticPresets, ruleLabel } from '../../../lib/semantic.js';
import { formatSearchResult } from '../../../lib/tool_index.js';
import { countBy, distLine, savingsLine, sampleLines, oneLine as sumLine } from '../../../lib/exec_summary.js';

export const maxDuration = 60;
export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

const VERSION = '1.0.0';
const C = load().counts;
// 법정 최소 51종 기준 — 다건 판정이 건마다 대조한다(compareMinimum과 같은 행)
const MINIMA = load().MIN;

const TOOLS = [
  'retention_search', 'retention_row', 'retention_law', 'retention_compare', 'retention_delegation',
  'retention_history', 'transfer_schedule', 'bm_batch_judge', 'standard_lookup', 'skill_catalog', 'bm_stats',
  'law_semantic_diff', 'health', 'search_tools',
];

const nfmt = (n) => Number(n).toLocaleString('en-US');
const per = (r) => (r.per ? r.per : '기간 없음');

// retention_compare 프리셋 — 심사위원·빌더가 인자 없이 바로 눌러 보는 예시 4행
const SAMPLE_ROWS = [
  { name: '진료기록부', period: '3년', desc: '' },
  { name: '근로자 명부', period: '3년', desc: '' },
  { name: '개인정보 처리시스템 접속기록', period: '1년', desc: '' },
  { name: '소방훈련·교육 기록', period: '1년', desc: '' },
];

const linkOf = (r) => {
  const rows = [];
  if (r.url) rows.push(`원문: ${r.url}`);
  rows.push(`법령 전문: https://www.law.go.kr (법령명 "${r.law}")`);
  return rows.join('\n');
};

// ── 행 하나를 두세 줄로 ────────────────────────────────────────────────
function rowLine(r) {
  const head = `[${r.i}] ${r.law} ${r.art || ''}`.trim();
  const meta = [`${per(r)}`, r.nat && r.nat !== '최소 보존' ? r.nat : '최소 보존', r.vd].filter(Boolean).join(' · ');
  const out = [`${head} — ${meta}`];
  if (r.what) out.push(`   기록: ${oneLine(r.what, 120)}`);
  if (r.org) out.push(`   기관: ${r.org}`);
  return out.join('\n');
}

const handler = createMcpHandler(
  (server) => {
    const _tool = server.tool.bind(server);
    server.tool = (name, desc, schema, cb) => _tool(name, desc.slice(0, 1024), schema, {
      title: name, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true,
    }, async (args) => clamp(await cb(args)));

    // ── 1. 법정 보존기간 목록 검색 ──────────────────────────────────────
    server.tool('retention_search',
      `법정 보존기간 전수 목록(${nfmt(C.catalog)}건 · 법령·행정규칙·자치법규)에서 낱말·법령명·기간·성격으로 찾는다. "휴가 서류 며칠 보관", "개인정보 접속기록", "지자체 조례 보조금", "지나면 파기(상한)가 있는 법령" 같은 질문의 첫 도구. 결과 id로 retention_row를 부르면 원문 문장 전문이 나온다.`,
      {
        query: z.string().default('').describe('찾을 낱말(띄우면 모두 들어간 행을 먼저). 예: "휴가 서류", "개인정보 접속기록", "재난상황 기록"'),
        law: z.string().default('').describe('법령 이름 일부. 예: "의료법", "근로기준법", "○○시 조례"'),
        period: z.string().default('').describe('보존기간으로 거르기. 예: "3년", "영구", "30년"'),
        nature: z.enum(['all', 'min', 'cap']).default('all').describe('min=최소 보존(그 기간까지 보관) · cap=지나면 파기(상한)'),
        source: z.enum(['all', '법령', '행정규칙', '자치법규', '별표']).default('all').describe('법령 / 행정규칙(고시·훈령) / 자치법규(조례·규칙) / 별표·서식'),
        org: z.string().default('').describe('기관으로 거르기(행정규칙·자치법규일 때). 예: "서울특별시"'),
        verdict: z.enum(['all', 'duty', 'check', 'noduty']).default('all').describe('판정: duty=보존 의무 · check=확인 필요 · noduty=의무 아님 가능성'),
        limit: z.number().int().min(1).max(30).default(8),
        summary_only: z.boolean().default(false).describe('true면 원문 목록 대신 집계 요약(건수·분포·표본 3건·절감률)만 돌려준다(Code Execution 요약)'),
      },
      async ({ query, law, period, nature, source, org, verdict, limit, summary_only }) => {
        const r = searchCatalog({ query, law, period, nature, source, org, verdict, limit });
        if (!r.rows.length) {
          return text(`법정 보존기간 목록에서 '${query || law || '(조건)'}'에 맞는 행이 없습니다(전체 ${nfmt(C.catalog)}건).\n`
            + '· 낱말을 줄이거나(예: "휴가 서류" → "휴가") law·period 조건을 빼고 다시 시도하세요.\n'
            + '· 이 목록은 국가법령정보센터 원문에서 뽑은 보존·보관 기간만 담습니다 — 기관 기준표(단위과제)는 담지 않습니다.');
        }
        const where = [
          query ? `'${query}'` : '', law ? `법령 '${law}'` : '', period ? `기간 ${period}` : '',
          nature !== 'all' ? (nature === 'min' ? '최소 보존' : '파기 상한') : '',
          source !== 'all' ? source : '', org ? `기관 '${org}'` : '', verdict !== 'all' ? verdict : '',
        ].filter(Boolean).join(' · ');
        const lines = r.rows.map(rowLine);
        const raw = `법정 보존기간 목록 ${nfmt(C.catalog)}건 — ${where} → ${nfmt(r.total)}건`
          + (r.toks.length && r.fullCount !== r.total ? ` (모든 낱말 일치 ${nfmt(r.fullCount)}건을 먼저 보여 줍니다)` : '')
          + `\n\n${lines.join('\n')}`
          + (r.total > r.rows.length ? `\n\n…외 ${nfmt(r.total - r.rows.length)}건 — limit을 올리거나 조건을 좁히세요.` : '')
          + `\n\n※ detail: retention_row(id=…) — 원문 문장 전문 · 기산 · 의무자 · law.go.kr 링크`
          + `\n※ 법정 기간은 최소선입니다. 기관 기준표가 더 길면 그대로 두고, 짧으면 늘립니다 → retention_compare`;
        if (!summary_only) return text(raw);
        const sm = [
          `■ 법정 보존기간 검색 요약 '${query || law || '(조건)'}' — 조회 ${nfmt(r.total)}건 중 표시 ${r.rows.length}건(전체 ${nfmt(C.catalog)}건)`,
          `기간 상위: ${distLine(countBy(r.rows.map((x) => per(x)), 6))}`,
          `출처 분포: ${distLine(countBy(r.rows.map((x) => x.kind || '법령'), 6))}`,
          `성격 분포: ${distLine(countBy(r.rows.map((x) => x.nat || '최소 보존'), 4))} · 판정: ${distLine(countBy(r.rows.map((x) => x.vd || '의무'), 4))}`,
          `법령 상위: ${distLine(countBy(r.rows.map((x) => x.law), 5))}`,
          '표본:', ...sampleLines(r.rows.map((x) => `[${x.i}] ${x.law} ${x.art || ''} — ${per(x)} · ${sumLine(x.what || x.txt, 110)}`), 3),
          '→ 행 전문: retention_row(id=…) · 전체 목록: summary_only=false',
        ].join('\n');
        return text(sm + '\n' + savingsLine(raw, sm));
      });

    // ── 2. 행 상세 ─────────────────────────────────────────────────────
    server.tool('retention_row',
      'retention_search 결과의 id로 법정 보존기간 행 하나를 전문으로 읽는다 — 원문 문장 · 기산 · 의무자 · 성격 · 판정 · law.go.kr 링크. 조문 근거를 그대로 인용해야 할 때 쓴다.',
      { id: z.number().int().min(1).describe('retention_search가 보여 준 [번호]') },
      async ({ id }) => {
        const r = catalogRow(id);
        if (!r) return text(`id ${id} 행이 없습니다(목록은 1~${nfmt(C.catalog)}). retention_search로 먼저 찾으세요.`);
        const sameLaw = load().CATALOG.filter((x) => x.law === r.law).length;
        const rows = [
          `[${r.i}] ${r.law} ${r.art || ''}`,
          `보존기간: ${per(r)}${r.nat ? ` · ${r.nat}` : ''}`,
          r.kind ? `종류: ${r.kind}${r.eff ? ` · 시행 ${r.eff}` : ''}` : '',
          r.org ? `기관: ${r.org}` : '',
          r.who ? `의무자: ${r.who}` : '',
          r.what ? `기록: ${r.what}` : '',
          r.bas ? `기산: ${r.bas}` : '',
          r.vd ? `판정: ${r.vd}${r.vd === '확인 필요' ? ' — 문장에 기간이 있어도 의무인지 사람이 확인하세요' : ''}` : '',
          '',
          '■ 문장(원문 발췌)',
          r.txt || '(문장 없음)',
          '',
          '■ 근거',
          linkOf(r),
          '',
          `※ 같은 법령의 다른 행 ${nfmt(sameLaw)}건 → retention_law(law="${r.law}")`,
          '※ 항·호·단서별로 갈린 기간과 아래 법령으로 넘긴 부분(위임)은 retention_delegation으로 추적합니다.',
        ].filter((x) => x !== '');
        return text(rows.join('\n'));
      });

    // ── 3. 법령 하나의 지형 ─────────────────────────────────────────────
    server.tool('retention_law',
      '법령 하나에 흩어진 법정 보존기간을 조문 순서로 모아 보여 준다(조문별 기간 + 위임 추적 건수). "의료법 시행규칙의 기록 보존기간 전부", "근로기준법은 몇 년인가" 같은 질문에 쓴다.',
      {
        law: z.string().describe('법령 이름(정확히 또는 일부). 예: "의료법 시행규칙", "근로기준법", "산업안전보건법"'),
        limit: z.number().int().min(1).max(40).default(14),
        summary_only: z.boolean().default(false).describe('true면 원문 목록 대신 집계 요약(건수·분포·표본)만 돌려준다'),
      },
      async ({ law, limit, summary_only }) => {
        const r = lawProfile(law, limit);
        if (r.error) return text(r.error);
        if (r.candidates) {
          return text(`'${r.asked}'에 맞는 법령이 ${r.total}개입니다 — 이름을 더 구체적으로 주세요:\n`
            + r.candidates.map((c) => `- ${c}`).join('\n')
            + (r.total > r.candidates.length ? `\n…외 ${r.total - r.candidates.length}개` : ''));
        }
        const byArt = new Map();
        for (const x of r.rows) {
          const k = x.art || '(조문 미상)';
          if (!byArt.has(k)) byArt.set(k, []);
          byArt.get(k).push(x);
        }
        const entries = [...byArt.entries()].sort((a, b) => artKey(a[0]) - artKey(b[0]) || cmp(a[0], b[0]));
        // 조문 한두 개는 다 보여 주고, 많으면 limit에 맞춰 잘라낸다
        const maxBlocks = Math.max(4, Math.min(entries.length, limit));
        const blocks = entries.slice(0, maxBlocks).map(([art, xs]) => {
          const head = `■ ${art}${xs[0].eff ? ` [시행 ${xs[0].eff}]` : ''}${xs[0].org ? ` · ${xs[0].org}` : ''}`;
          const lines = xs.map((x) => `   ${per(x)} — ${oneLine(x.what || x.txt, 160)}${x.vd && x.vd !== '의무' ? ` (판정: ${x.vd})` : ''}`).join('\n');
          return `${head}\n${lines}`;
        });
        const left = entries.length - maxBlocks;
        const raw = `「${r.law}」 — 법정 보존기간 ${nfmt(r.rows.length)}건 · 조문 ${nfmt(entries.length)}개 · 위임 추적 ${nfmt(r.items.length)}건\n`
          + `출처: ${r.rows[0].src}${r.rows[0].kind ? ` · ${r.rows[0].kind}` : ''}\n\n`
          + blocks.join('\n\n')
          + (left > 0 ? `\n\n…조문 ${nfmt(left)}개 더 있음 — limit을 올리거나 retention_search(law="${r.law}", limit=30)` : '')
          + `\n\n※ 기관 기준표와 대조하려면 retention_compare(name="기록 이름", period="기준표 기간")`;
        if (!summary_only) return text(raw);
        const sm = [
          `■ 법령 지형 요약 「${r.law}」 — 보존기간 ${nfmt(r.rows.length)}건 · 조문 ${nfmt(entries.length)}개 · 위임 추적 ${nfmt(r.items.length)}건`,
          `기간 상위: ${distLine(countBy(r.rows.map((x) => per(x)), 6))}`,
          `판정 분포: ${distLine(countBy(r.rows.map((x) => x.vd || '의무'), 4))} · 출처: ${r.rows[0].src}${r.rows[0].kind ? ` · ${r.rows[0].kind}` : ''}`,
          `조문별 건수: ${distLine(countBy(r.rows.map((x) => x.art || '(조문 미상)'), 6))}`,
          '표본:', ...sampleLines(r.rows.map((x) => `${x.art || ''} — ${per(x)} · ${sumLine(x.what || x.txt, 110)}`), 3),
          '→ 전문: summary_only=false · 행: retention_row(id=…)',
        ].join('\n');
        return text(sm + '\n' + savingsLine(raw, sm));
      });

    // ── 4. 기준표 ↔ 법정 최소 대조 ──────────────────────────────────────
    server.tool('retention_compare',
      `기관 기록관리기준표의 기록 이름과 보존기간을 ${C.minimum}종 법정 최소 기준(${C.minimum_laws}개 법령 — 근로기준법·산업안전보건법·의료법 시행규칙 9종·개인정보·보조금·재난·공직자윤리·소방훈련·급식·전기·저수조·폐기물·화학물질 등)과 대조해 '법정 최소 미달'을 찾는다. 배열 없이 name+period 한 건만 넣어도 되고, preset="sample"로 예시 행을 바로 대조해 볼 수 있다. 심사·자체 점검에서 기준표가 법보다 짧게 잡힌 과제를 찾을 때 쓴다. 한 번에 20행까지.`,
      {
        items: z.array(z.object({
          name: z.string().describe('기록 이름·단위과제명. 예: "근로자 명부", "진료기록부", "개인정보 접속기록"'),
          period: z.string().describe('기관 기준표의 보존기간. 예: "3년", "5년", "준영구"'),
          desc: z.string().optional().describe('단위과제 설명(이름만으로 못 찾을 때 낱말을 넓혀 봄)'),
        })).max(20).optional().describe('대조할 기준표 행들(배열). 한 건이면 name+period를 대신 쓴다'),
        name: z.string().default('').describe('한 건만 대조할 때의 기록 이름·단위과제명. 예: "진료기록부"'),
        period: z.string().default('').describe('한 건만 대조할 때의 기관 기준표 보존기간. 예: "3년"'),
        desc: z.string().default('').describe('한 건만 대조할 때의 단위과제 설명(선택)'),
        preset: z.enum(['none', 'sample']).default('none').describe('sample=예시 4행(진료기록부·근로자 명부·개인정보 접속기록·소방훈련 기록)으로 바로 대조'),
        summary_only: z.boolean().default(false).describe('true면 원문 대조표 대신 집계 요약(판정 분포·미달 목록·표본)만 돌려준다'),
      },
      async ({ items, name, period, desc, preset, summary_only }) => {
        let rowsIn = Array.isArray(items) ? items.filter((x) => x && String(x.name || '').trim()) : [];
        let how = '배열 items';
        if (!rowsIn.length && String(name || '').trim()) {
          rowsIn = [{ name, period, desc }];
          how = '단건 name+period';
        }
        if (!rowsIn.length && preset === 'sample') {
          rowsIn = SAMPLE_ROWS.map((x) => ({ ...x }));
          how = '프리셋 sample';
        }
        if (!rowsIn.length) {
          return text('대조할 행이 없습니다 — 세 가지 중 하나로 부르세요.\n'
            + `· 한 건: retention_compare(name="진료기록부", period="3년")\n`
            + '· 여러 건: retention_compare(items=[{"name":"진료기록부","period":"3년"}, {"name":"근로자 명부","period":"3년"}])\n'
            + '· 바로 보기: retention_compare(preset="sample") — 예시 4행으로 대조');
        }
        const out = compareMinimum(rowsIn);
        const short = out.filter((x) => x.judge.startsWith('법정 최소 미달'));
        const blocks = out.map((x, k) => {
          const b = x.best;
          const base = `${k + 1}) ${x.name} — 기준표 ${x.period || '(없음)'} · ${x.judge}${x.via === '업무 설명' ? ' (업무 설명으로 찾음)' : ''}`;
          if (!b) {
            return `${base}\n   사유: 이 이름과 맞는 ${C.minimum}종 법정 최소 기준이 없습니다. 개별 법령이나 기관 자체 판단 영역일 수 있습니다 → retention_search로 확인하세요.`;
          }
          const others = x.others.length ? `\n   다른 후보: ${x.others.map((o) => `${o.what} ${o.per}(${o.law})`).join(' · ')}` : '';
          const note = b.note ? `\n   비고: ${b.note}` : '';
          return `${base}\n   근거: ${b.law} ${b.art} — ${b.what} ${b.per}${b.eff ? ` [시행 ${b.eff}]` : ''}\n`
            + `   기산: ${b.bas || '—'} · 대상: ${b.who || '—'}${note}${others}`;
        });
        const raw = `■ 기준표 ↔ 법정 최소 대조 — 기준 ${nfmt(C.minimum)}행(${C.minimum_laws}개 법령) · 입력 ${out.length}건(${how})\n`
          + `결과: 미달 ${short.length} · 같음 ${out.filter((x) => x.judge === '법정 최소와 같음').length} · 기준 없음 ${out.filter((x) => x.judge.startsWith('법정 최소 기준 없음')).length}\n\n`
          + blocks.join('\n\n')
          + `\n\n※ 법정 최소는 하한입니다. 기준표가 더 길면 그대로 두고, 짧으면 법정 기간 이상으로 고칩니다(가이드보다 법령 우선).`
          + `\n※ ${C.minimum}종에 없는 법령은 retention_search(law=…)로 조문을 확인하세요.`;
        if (!summary_only) return text(raw);
        const sm = [
          `■ 기준표 ↔ 법정 최소 대조 요약 — 입력 ${out.length}건(${how}) · 기준 ${nfmt(C.minimum)}행(${C.minimum_laws}개 법령)`,
          `판정 분포: ${distLine(countBy(out.map((x) => x.judge), 5))}`,
          short.length ? `미달 ${short.length}건: ${short.slice(0, 8).map((x) => `${x.name}(기준표 ${x.period || '(없음)'})`).join(' · ')}` : '미달 없음',
          `근거 법령 상위: ${distLine(countBy(out.map((x) => (x.best && x.best.law) || '(기준 없음)'), 5))}`,
          '표본:', ...sampleLines(out.slice(0, 3).map((x) => `${x.name} — 기준표 ${x.period || '(없음)'} → ${x.judge}`), 3),
          '→ 건별 근거: summary_only=false',
        ].join('\n');
        return text(sm + '\n' + savingsLine(raw, sm));
      });

    // ── 5. 위임 추적 ───────────────────────────────────────────────────
    server.tool('retention_delegation',
      `법률 → 시행령 → 시행규칙 → 고시로 넘어가며 정해지는 보존기간을 따라간다(위임 추적 ${nfmt(C.items)}행). '○○령으로 정하는 서류', '장관이 고시하는 물질'처럼 기간이 아래 법령에 있는 경우 어느 조문이 몇 년인지 근거 경로로 보여 준다. 예: 산업안전보건법 제164조 → 시행규칙 제241조 → 고시 30년 물질.`,
      {
        query: z.string().default('').describe('찾을 낱말. 예: "작업환경측정", "건강진단", "처방전", "접속기록"'),
        law: z.string().default('').describe('법령 이름 일부'),
        state: z.enum(['all', 'found', 'delegated', 'missing']).default('all').describe('found=기간이 그 문장에 있음 · delegated=아래 법령에서 찾아 붙임 · missing=가리키는 조문을 못 찾음'),
        limit: z.number().int().min(1).max(30).default(8),
        summary_only: z.boolean().default(false).describe('true면 원문 목록 대신 집계 요약(상태·법령·기간 분포·표본)만 돌려준다'),
      },
      async ({ query, law, state, limit, summary_only }) => {
        const r = searchItems({ query, law, state, limit });
        if (!r.rows.length) {
          return text(`위임 추적 ${nfmt(C.items)}행에서 '${query || law || '(조건)'}'에 맞는 행이 없습니다.\n`
            + '· 이 데이터는 국가법령정보센터 현행 법령 5,634개의 조문을 항·호 단위로 풀어 만든 것입니다.\n'
            + '· 낱말을 바꾸거나 state 조건을 빼고 다시 시도하세요.');
        }
        const lines = r.rows.map((x) => {
          const ho = [x.hang, x.ho].filter(Boolean).join('');
          const head = `[${x.i}] ${x.law} ${x.art || ''}${ho} — ${per(x)} · ${x.state}${x.by ? ` · ${x.by}` : ''}`;
          const rows = [head, `   기록: ${oneLine(x.what, 150)}`];
          if (x.cond) rows.push(`   조건: ${oneLine(x.cond, 120)}`);
          if (x.path) rows.push(`   근거 경로: ${oneLine(x.path, 220)}`);
          if (x.deleg && x.deleg !== x.path) rows.push(`   위임: ${oneLine(x.deleg, 140)}`);
          return rows.join('\n');
        });
        const raw = `■ 위임 추적 ${nfmt(C.items)}행 — '${query || law || '(전체)'}' → ${nfmt(r.total)}건`
          + `\n\n${lines.join('\n')}`
          + (r.total > r.rows.length ? `\n\n…외 ${nfmt(r.total - r.rows.length)}건 — limit을 올리세요.` : '')
          + `\n\n※ 상태: 확정(기간이 그 문장에 있음) · 위임 추적(아래 법령에서 찾아 붙임) · 위임 못 찾음(원문 확인) · 방법만 위임(기간 없음) · 사건 기한`
          + `\n※ 이 파일은 statutory_items.csv(${nfmt(C.items)}행) 그대로입니다.`;
        if (!summary_only) return text(raw);
        const sm = [
          `■ 위임 추적 요약 '${query || law || '(전체)'}' — 조회 ${nfmt(r.total)}건 중 표시 ${r.rows.length}건(전체 ${nfmt(C.items)}행)`,
          `상태 분포: ${distLine(countBy(r.rows.map((x) => x.state), 5))}`,
          `기간 상위: ${distLine(countBy(r.rows.map((x) => per(x)), 5))}`,
          `법령 상위: ${distLine(countBy(r.rows.map((x) => x.law), 5))}`,
          '표본:', ...sampleLines(r.rows.map((x) => `${x.law} ${x.art || ''} — ${per(x)} · ${x.state} · ${sumLine(x.what, 100)}`), 3),
          '→ 전체 목록: summary_only=false',
        ].join('\n');
        return text(sm + '\n' + savingsLine(raw, sm));
      });

    // ── 6. 연혁 ────────────────────────────────────────────────────────
    server.tool('retention_history',
      `옛 기록을 평가할 때 '생산 당시'의 법정 보존기간을 확인한다 — 법령 판본별 기간 변화(${nfmt(C.history)}행 · ${C.history_laws}법령 · ${C.history_kinds}기록 종류). 예: 재난상황의 기록 3년 → 2014년부터 5년, 진료기록부 1962년 판본부터.`,
      {
        what: z.string().default('').describe('기록 종류 또는 낱말. 예: "재난상황", "진료기록부", "간호기록부", "건강진단"'),
        law: z.string().default('').describe('법령 이름 일부. 예: "의료법 시행규칙"'),
        year: z.number().int().min(1900).max(2100).optional().describe('그 해에 시행되던 판본만 고르기. 예: 2010'),
        limit: z.number().int().min(1).max(30).default(12),
        summary_only: z.boolean().default(false).describe('true면 원문 연혁표 대신 집계 요약(기록 종류·기간 분포·표본)만 돌려준다'),
      },
      async ({ what, law, year, limit, summary_only }) => {
        const r = history({ what, law, year, limit });
        if (!r.rows.length) {
          return text(`연혁 데이터에서 '${what || law || '(조건)'}'${year ? ` · ${year}년 판본` : ''}에 맞는 행이 없습니다.\n`
            + `· 담긴 기록 종류 ${C.history_kinds}가지: ${r.kinds.slice(0, 24).join(', ')}${r.kinds.length > 24 ? ' …' : ''}\n`
            + '· 저장소에 커밋된 연혁은 이만큼이고, 전체 판본은 statutory_history.py로 law.go.kr에서 다시 만듭니다.');
        }
        const groups = new Map();
        for (const x of r.rows) {
          if (!groups.has(x.what)) groups.set(x.what, []);
          groups.get(x.what).push(x);
        }
        const blocks = [];
        for (const [whatName, xs] of groups) {
          const lines = xs.map((x) => `   ${x.from || '?'} ~ ${x.to || '현재'} : ${per(x)}${x.cond ? ` (${oneLine(x.cond, 60)})` : ''}${x.note ? ` — ${oneLine(x.note, 60)}` : ''}`);
          blocks.push(`■ ${whatName} · ${xs[0].law}\n${lines.join('\n')}`);
        }
        const raw = `■ 법정 보존기간 연혁 — '${what || law || '(전체)'}'${r.year ? ` · ${r.year}년 판본` : ''} → ${nfmt(r.rows.length)}판본\n`
          + `(연혁 데이터 ${nfmt(C.history)}행 · ${C.history_laws}법령 · ${C.history_kinds}기록 종류)\n\n`
          + blocks.slice(0, 6).join('\n\n')
          + (r.rows.length > r.shown.length ? `\n\n…${nfmt(r.rows.length - r.shown.length)}판본 더 — limit을 올리세요.` : '')
          + `\n\n※ 생산연도로 기간이 갈리면 그 해에 시행되던 판본을 쓰세요. 판본 시행일 전에 생산된 기록은 앞 판본입니다.`;
        if (!summary_only) return text(raw);
        const sm = [
          `■ 법정 보존기간 연혁 요약 '${what || law || '(전체)'}'${r.year ? ` · ${r.year}년 판본` : ''} — ${nfmt(r.rows.length)}판본`,
          `기록 종류 상위: ${distLine(countBy(r.rows.map((x) => x.what), 6))}`,
          `기간 상위: ${distLine(countBy(r.rows.map((x) => per(x)), 5))} · 법령 상위: ${distLine(countBy(r.rows.map((x) => x.law), 4))}`,
          '표본:', ...sampleLines(r.rows.map((x) => `${x.what} (${x.law}) ${x.from || '?'}~${x.to || '현재'} : ${per(x)}`), 3),
          '→ 전체 연혁표: summary_only=false',
        ].join('\n');
        return text(sm + '\n' + savingsLine(raw, sm));
      });

    // ── 7. 이관 일정 계산기 ─────────────────────────────────────────────
    server.tool('transfer_schedule',
      `기록물철 하나의 이관 기한을 계산한다 — 처리과→기록관(현행 vs 2027. 1. 1. 시행 시행령) · 기록관→영구기록물관리기관(종료연도+6, 경과조치 +11) · 비전자·비밀·기관 미설치·연장 한도·경과조치(부칙 제16·17조). 2026년 말~2027년 이관 계획의 첫 도구.`,
      {
        end_year: z.number().int().min(1900).max(2100).describe('기록물철의 종료(생산)연도. 예: 2025'),
        form: z.enum(['전자', '비전자']).default('전자').describe('형태 — 비전자(종이·서면)면 현행 규정의 기한이 1년 더 깁니다'),
        retention: z.string().default('5년').describe('보존기간. 예: "영구", "준영구", "30년", "10년", "5년", "3년", "1년"'),
        classified: z.boolean().default(false).describe('비밀기록물이면 true(부칙 제19조 확인 항목이 붙습니다)'),
        org: z.enum(['기록관', '미설치']).default('기록관').describe('기록관·특수기록관 설치 여부 — 미설치면 2027 규정은 5년 범위 연장(준기록관 확인)'),
        rule: z.enum(['auto', 'current', '2027']).default('auto').describe('auto=판정일로 고름 · current=현행(2026. 12. 31.까지) · 2027=개정 규정'),
        basis_date: z.string().default('').describe('판정일 YYYY-MM-DD. 비우면 오늘(한국 시간)'),
        moved_year: z.number().int().min(1900).max(2100).optional().describe('이미 기록관으로 이관한 해(있으면)'),
        bichi_end: z.string().default('').describe('비치기록물이면 비치 종료일 YYYY-MM-DD'),
      },
      async (a) => {
        const r = transferSchedule(a);
        if (r.error) return text(r.error);
        const i = r.input;
        const lines = [
          `■ 입력 — 종료연도 ${i.end} · ${i.form} · 보존기간 ${i.retention}${i.classified ? ' · 비밀' : ''} · 기관 ${i.org === '미설치' ? '기록관 미설치' : '기록관 있음'} · 판정일 ${i.today}`,
          `■ 처리과 → 기록관`,
          `   기산일: ${r.base} (종료된 다음 해 1월 1일 — 시행령 제26조③)`,
          `   현행 규정(2026. 12. 31.까지): ${r.office.current}까지 이관, 연장 한도 ${r.office.currentMax}`,
          `   2027. 1. 1. 시행 규정: ${r.office.next}까지 이관, 연장 한도 ${r.office.nextMax}`,
          `   적용(${i.rule === '2027' ? '2027 규정' : '현행 규정'}): ${r.office.applied}까지 · 연장 한도 ${r.office.limit}`,
          `   상태: ${r.office.state}`,
          `■ 기록관 → 영구기록물관리기관`,
          r.permanent.target
            ? `   대상(보존기간 ${i.retention}) · 영구 이관 연도: ${r.permanent.year}${i.retention.startsWith('영구') ? ' (영구 분류 — 법 제19조③ 개정 뒤에도 이관 대상)' : ' (30년 이상 — 개정 시행령에 따라 달라질 수 있음)'}`
            : `   대상 아님 — 30년 미만은 기록관 보존 후 평가·폐기(공공기록물법 제27조)`,
        ];
        if (r.notes.length) lines.push('■ 확인할 것', ...r.notes.map((n) => `- ${n}`));
        lines.push(
          '■ 근거',
          '- 공공기록물 관리에 관한 법률 시행령 제26조③·제31조·제31조의2·제32조·제40조 (대통령령 제36607호, 2026. 8. 25. 시행)',
          '- 시행규칙 제20조 · 별지 제1호의2 「이관 기간 연장·일정 연기 목록」 (2027. 1. 1. 시행)',
          '- 부칙 제16조①(비전자 2년 경과조치) · 제17조①(30년 이상 종전 10년) · 제19조(비밀기록물)',
          '- 법률 개정(2026. 10. 13. 공포 · 2027. 4. 14. 시행): 제14조의2 준기록관 · 제19조③ 이관 대상',
          '',
          '※ 여러 철(수백 건)을 한 번에 계산하고 별지 제1호의2 목록·암호화 기록물 목록까지 만들려면 저장소의 transfer-schedule 스킬(transfer_schedule.py)을 쓰세요. 이 도구는 철 하나를 즉시 계산합니다.',
        );
        return text(lines.join('\n'));
      });

    // ── 8. 다건 일괄 판정 ───────────────────────────────────────────────
    server.tool('bm_batch_judge',
      `기록물 여러 건(최대 ${MAX_ROWS}건)을 한 번에 '이관·평가심의·보류'로 나눈다 — 건마다 보존기간을 읽어 처리과→기록관 이관 기한(현행 vs 2027 규정)과 영구 이관·평가심의 연도를 계산하고, 기록 이름을 ${C.minimum}종 법정 최소와 대조해 미달이면 '보류'로 세운다. 비밀기록물(classified=true)은 보존기간과 관계없이 '보류'로 세우고 보호기간·비밀 해제 확인을 안내한다. 돌려주는 것: 판정 합계·보존기간별 요약·확인할 것, 그리고 건별 판정과 사유·법령 근거·이관 기한. "이관 대상만 골라 줘", "올해 평가심의·폐기 목록", "기준표 50건 일괄 점검" 같은 요청에 쓴다. 폐기·이관 집행과 최종 판단은 담당자가 한다.`,
      {
        rows: z.array(z.object({
          title: z.string().describe('기록물명·단위과제명. 예: "근로자 명부", "2025년 준공 도면"'),
          retention: z.string().describe('보존기간. 예: "영구", "준영구", "30년", "10년", "5년"'),
          year: z.number().int().min(1900).max(2100).describe('생산(종료)연도 4자리. 예: 2025'),
          format: z.enum(['전자', '비전자']).default('전자').describe('형태 — 비전자(종이·서면)면 현행 규정의 처리과 이관 기한이 1년 깁니다'),
          agency: z.enum(['기록관', '미설치']).default('기록관').describe('기록관·특수기록관 설치 여부 — 미설치면 2027 규정의 준기록관 확인 항목이 붙습니다'),
          classified: z.boolean().default(false).describe('비밀기록물이면 true — 보존기간과 관계없이 판정을 보류하고 부칙 제19조·보호기간 확인을 안내합니다'),
          score: z.number().min(0).max(1).optional().describe('단위과제 분류 점수(0~1, 선택). 0.15 미만이면 사람 검토 필요(needsHumanReview)로 표시하고 자동 판정을 확정하지 않습니다'),
        })).min(1).max(MAX_ROWS).describe(`판정할 기록물 배열 — 한 번에 ${MAX_ROWS}건까지`),
        basis_date: z.string().default('').describe('판정일 YYYY-MM-DD. 비우면 오늘(한국 시간)'),
        summary_only: z.boolean().default(false).describe('true면 건별 판정 전문 대신 요약(판정 합계·보존기간별 요약·확인할 것·상위 표본)만 돌려준다'),
      },
      async ({ rows, basis_date, summary_only }) => {
        // 입력 이름은 title·year·format·agency — 규칙 모듈(batch.js)은 name·end_year·form·org를 읽는다.
        const input = rows.map((x) => ({
          name: x.title, retention: x.retention, end_year: x.year,
          form: x.format, org: x.agency, classified: x.classified, score: x.score,
        }));
        const r = judgeBatch(input, { today: basis_date || undefined, minima: MINIMA });
        const yn = (y) => (y ? `${y}년` : '연도 없음');
        const summary = r.buckets.map((b) => `${b.bucket} — 이관 ${b.이관} · 평가심의 ${b.평가심의} · 보류 ${b.보류} · 계 ${b.계}`);
        const detail = r.rows.map((x) => {
          const lines = [
            `${x.no}) ${x.name || '(이름 없음)'} — ${x.retention || '(기간 없음)'} · ${yn(x.end_year)} · ${x.form} → ${x.disposition}${x.actionYear ? ` (${x.actionYear}년)` : ''}`,
            `   사유: ${x.basis}`,
          ];
          if (x.due) lines.push(`   처리과 이관 기한: ${x.due}${x.dueState ? ` · ${x.dueState}` : ''}`);
          if (x.check) lines.push(`   확인: ${x.check}`);
          if (x.needsHumanReview) lines.push(`   사람 검토: ${x.reviewNote}`);
          if (x.legal && x.legal.per) {
            lines.push(`   법정 최소: ${x.legal.judge} · 법정 ${x.legal.per}(${x.legal.law} ${x.legal.art})${x.legal.via === '업무 설명' ? ' · 업무 설명으로 찾음' : ''}`);
          }
          return lines.join('\n');
        });
        const raw = `■ 다건 일괄 판정 — ${nfmt(r.totals.계)}건 · 기준일 ${r.today}\n`
          + `판정: 이관 ${r.totals.이관} · 평가심의 ${r.totals.평가심의} · 보류 ${r.totals.보류}\n`
          + `확인할 것: 법정 최소 미달 ${r.flags.legalMiss} · 처리과 기한 지남 ${r.flags.overdue} · 확인 필요 ${r.flags.needsCheck} · 기간 미확인 ${r.flags.unreadable} · 사람 검토 ${r.needsHumanReview}\n\n`
          + `■ 보존기간별 요약\n${summary.join('\n')}\n\n`
          + `■ 건별 판정\n${detail.join('\n\n')}\n\n`
          + '※ 이관 = 영구·준영구·30년 이상(영구기록물관리기관으로) · 평가심의 = 30년 미만(법 제27조①·시행령 제43조①) · 보류 = 기간·연도를 읽지 못했거나 법정 최소 미달·개정 시행령 미확인·비밀기록물\n'
          + '※ 근거: 시행령 제36607호(2026. 8. 25. 시행) 제26조③·제31조·제32조 · 부칙 제16조①·제17조①·제19조 · 법 제19조③(2027. 4. 14. 시행)\n'
          + '※ 폐기·이관 집행은 담당자가 합니다. 조문 전문은 retention_row, 기준표 대조는 retention_compare, 철 하나의 상세 일정은 transfer_schedule로 확인하세요.\n'
          + '※ CSV·공문서(.doc) 내보내기는 같은 코드(batch.js)를 쓰는 소개 페이지 https://archive-bm-tools-web.archives.ai.kr/promo/ 일괄 판정 탭에서 합니다.';
        if (!summary_only) return text(raw);
        const flagged = r.rows.filter((x) => x.disposition === '보류' || x.needsHumanReview);
        const sm = [
          `■ 다건 일괄 판정 요약 — ${nfmt(r.totals.계)}건 · 기준일 ${r.today}`,
          `판정: 이관 ${r.totals.이관} · 평가심의 ${r.totals.평가심의} · 보류 ${r.totals.보류}`,
          `확인할 것: 법정 최소 미달 ${r.flags.legalMiss} · 처리과 기한 지남 ${r.flags.overdue} · 확인 필요 ${r.flags.needsCheck} · 기간 미확인 ${r.flags.unreadable} · 사람 검토 ${r.needsHumanReview}`,
          `■ 보존기간별 요약\n${summary.join('\n')}`,
          `판정 분포(건별): ${distLine(countBy(r.rows.map((x) => x.disposition), 4))} · 보존기간 상위: ${distLine(countBy(r.rows.map((x) => x.retention || '(기간 없음)'), 5))}`,
          flagged.length ? `보류·검토 대상 ${flagged.length}건: ${flagged.slice(0, 6).map((x) => `${x.no}) ${x.name || '(이름 없음)'} — ${x.disposition}${x.check ? `(${x.check})` : ''}`).join(' · ')}` : '보류·검토 대상 없음',
          '표본(상위 3건):', ...sampleLines(r.rows.slice(0, 3).map((x) => `${x.no}) ${x.name || '(이름 없음)'} — ${x.retention} · ${x.end_year || '—'} · ${x.disposition}${x.actionYear ? `(${x.actionYear}년)` : ''} · ${sumLine(x.basis, 90)}`), 3),
          '→ 건별 판정·사유 전문: summary_only=false',
        ].join('\n');
        return text(sm + '\n' + savingsLine(raw, sm));
      });

    // ── 9. 표준 대응표 ─────────────────────────────────────────────────
    server.tool('standard_lookup',
      `기록관리 표준·지침·해외표준·KS 전수 대응표에서 찾는다 — 국가기록포털 표준 33·지침 18·매뉴얼 12·규격·서식 5·KS 12종·해외표준 ${C.foreign}건이 어느 스킬에 어떻게 반영됐는지. "OAIS는 어디에 쓰나", "PDF/A 기준", "해외표준 중 반영한 것" 같은 질문에 쓴다.`,
      {
        query: z.string().default('').describe('낱말. 예: "PDF/A", "OAIS", "보존시설", "재난", "ISAD"'),
        scope: z.enum(['all', 'foreign', 'ks', 'nak', 'menu']).default('all').describe('foreign=해외표준 · ks=한국산업표준 · nak=국가기록원 표준 · menu=표준·지침·매뉴얼 게시물'),
        limit: z.number().int().min(1).max(20).default(6),
        summary_only: z.boolean().default(false).describe('true면 원문 대응표 대신 집계 요약(분류별 건수·표본)만 돌려준다'),
      },
      async ({ query, scope, limit, summary_only }) => {
        const r = standardSearch({ query, scope, limit });
        if (!r.total) {
          return text(`표준 대응표에서 '${query}'에 맞는 항목이 없습니다.\n`
            + `담긴 범위: 해외표준 ${r.counts.foreign} · KS ${r.counts.ks} · NAK ${r.counts.nak} · 지침·매뉴얼 ${r.counts.menu}`);
        }
        const blocks = [];
        if (r.foreign.length) {
          blocks.push(`■ 해외표준 ${r.matched.foreign}건 (전체 ${r.counts.foreign})\n`
            + r.foreign.map((x) => `- [${x.seq}] ${x.title} (${x.country} · ${x.field}) → ${x.vd}${x.memo ? `\n   ${oneLine(x.memo, 140)}` : ''}`).join('\n'));
        }
        if (r.ks.length) {
          blocks.push(`■ KS ${r.matched.ks}종 (전체 ${r.counts.ks})\n`
            + r.ks.map((x) => `- ${x.ks} ← ${x.iso}\n   범위: ${oneLine(x.scope, 150)}\n   쓰는 곳: ${oneLine(x.use, 110)}${x.caution ? `\n   주의: ${oneLine(x.caution, 110)}` : ''}`).join('\n'));
        }
        if (r.nak.length) {
          blocks.push(`■ 국가기록원 표준 ${r.matched.nak}건 (전체 ${r.counts.nak})\n`
            + r.nak.map((x) => `- ${x.std} (${x.pages}쪽) → ${x.skills}\n   ${oneLine(x.gist, 160)}`).join('\n'));
        }
        if (r.menu.length) {
          blocks.push(`■ 지침·매뉴얼 ${r.matched.menu}건 (전체 ${r.counts.menu})\n`
            + r.menu.map((x) => `- [${x.tab} ${x.year}] ${x.title} → ${oneLine(x.use, 120)}`).join('\n'));
        }
        const raw = `${blocks.join('\n\n')}\n※ 대응표 원본: ${REPO}/tree/main/plugins/records-skills/skills/records-qa-gate/references`;
        if (!summary_only) return text(raw);
        const sm = [
          `■ 표준 대응표 요약 '${query}' (${scope}) — 해외표준 ${r.matched.foreign} · KS ${r.matched.ks} · NAK ${r.matched.nak} · 지침·매뉴얼 ${r.matched.menu}건`,
          `전체 범위: 해외표준 ${r.counts.foreign} · KS ${r.counts.ks} · NAK ${r.counts.nak} · 지침·매뉴얼 ${r.counts.menu}`,
          r.foreign.length ? `해외표준 국가 분포: ${distLine(countBy(r.foreign.map((x) => x.country || '?'), 5))}` : '',
          r.ks.length ? `KS 상위: ${r.ks.slice(0, 4).map((x) => `${x.ks}←${x.iso}`).join(' · ')}` : '',
          '표본:', ...sampleLines([...r.foreign.map((x) => `${x.title} (${x.country})`), ...r.ks.map((x) => `${x.ks} ${sumLine(x.scope, 70)}`), ...r.nak.map((x) => `${x.std} ${sumLine(x.gist, 70)}`), ...r.menu.map((x) => `[${x.tab} ${x.year}] ${x.title}`)], 3),
          '→ 원문 대응표: summary_only=false',
        ].filter(Boolean).join('\n');
        return text(sm + '\n' + savingsLine(raw, sm));
      });

    // ── 10. 스킬 카탈로그 ──────────────────────────────────────────────
    server.tool('skill_catalog',
      `기록관리 스킬 45종과 시나리오 8종의 안내 — 무슨 일을 하는지, 어떤 스크립트가 있는지, 어떻게 시켜 보는지. "기록관리 자동화 뭐가 있나", "청사 이전", "폐교 인계" 같은 요청에 맞는 스킬을 찾아 준다.`,
      {
        query: z.string().default('').describe('낱말. 예: "이관", "보존기간", "청사 이전", "PDF/A", "개인정보"'),
        limit: z.number().int().min(1).max(45).default(8),
        summary_only: z.boolean().default(false).describe('true면 스킬 전문 설명 대신 이름·한 줄 요약 목록만 돌려준다'),
      },
      async ({ query, limit, summary_only }) => {
        const r = skillSearch({ query, limit });
        const skills = r.rows.map((s) => `${s.n}. ${s.name} — ${s.title || ''}\n   ${oneLine(s.desc, 220)}${s.scripts.length ? `\n   스크립트: ${s.scripts.slice(0, 6).join(', ')}` : ''}\n   ${s.doc}`);
        // 질문이 있으면 그 낱말이 닿는 시나리오만, 없으면 전체 8종
        const q = String(query || '').toLowerCase();
        const scAll = r.scenarios.filter((x) => !q || `${x.title} ${x.basis} ${x.skill} ${x.ask}`.toLowerCase().includes(q));
        const sc = (q ? scAll : r.scenarios).slice(0, q ? 4 : 8).map((x) => `${x.n}. ${x.title} — ${oneLine(x.basis, 70)}\n   ${x.ask ? `"${x.ask}"` : ''}${x.inputs.length ? ` · 입력 ${x.inputs[0]}` : ''}\n   ${x.doc}`);
        const raw = `■ 스킬 ${r.total}/${r.all}종${query ? ` — '${query}'` : ''}\n\n${skills.join('\n\n')}`
          + (r.total > r.rows.length ? `\n\n…${r.total - r.rows.length}종 더 — limit을 올리세요.` : '')
          + (sc.length ? `\n\n■ 업무 시나리오${q ? ` — '${query}'에 닿는 ${scAll.length}종` : ` ${r.scenarios.length}종`}(예제 자료·결과 포함)\n\n${sc.join('\n\n')}` : '')
          + `\n\n※ 스킬은 Claude 플러그인(records-skills)으로 설치해 씁니다: ${REPO}`;
        if (!summary_only) return text(raw);
        const sm = [
          `■ 스킬 카탈로그 요약${query ? ` '${query}'` : ''} — ${r.total}/${r.all}종 중 ${r.rows.length}종 표시`,
          `이름: ${r.rows.map((s) => s.name).join(' · ')}`,
          r.scenarios.length ? `시나리오: ${(q ? scAll.slice(0, 4) : r.scenarios.slice(0, 8)).map((x) => x.title).join(' · ')}` : '',
          '표본:', ...sampleLines(r.rows.map((s) => `${s.name} — ${sumLine(s.title || s.desc, 90)}`), 3),
          '→ 설명·스크립트·안내 링크: summary_only=false',
        ].filter(Boolean).join('\n');
        return text(sm + '\n' + savingsLine(raw, sm));
      });

    // ── 11. 데이터 통계 ────────────────────────────────────────────────
    server.tool('bm_stats',
      `이 서버의 데이터 규모와 지문 — 법정 보존기간 목록·위임 추적·연혁·${C.minimum}종 기준·표준 대응표·스킬 45종의 건수와 분포, 파일 sha256. 심사·점검용이며 언제나 같은 값이 나온다.`,
      {},
      async () => {
        const d = load();
        // 건수 많은 순 — json 정렬 때문에 들어 있는 순서는 믿지 않는다
        const dist = (obj, top = 8) => Object.entries(obj).sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])).slice(0, top).map(([k, v]) => `${k} ${nfmt(v)}`).join(' · ');
        return text(`■ archive-bm-tools MCP 데이터 v${VERSION} (기준일 ${d.RELEASE})\n`
          + `법정 보존기간 목록 ${nfmt(C.catalog)}행 — 법령 이름 ${nfmt(C.catalog_laws)}개\n`
          + `   출처: ${dist(C.catalog_sources)}\n`
          + `   성격: ${Object.entries(C.catalog_natures).map(([k, v]) => `${k} ${nfmt(v)}`).join(' · ')}\n`
          + `   판정: ${Object.entries(C.catalog_verdicts).map(([k, v]) => `${k} ${nfmt(v)}`).join(' · ')}\n`
          + `   기간(상위): ${dist(C.catalog_periods)}\n`
          + `위임 추적 ${nfmt(C.items)}행 — 법령 ${nfmt(C.items_laws)}개 · 상태: ${Object.entries(C.items_states).map(([k, v]) => `${k} ${nfmt(v)}`).join(' · ')}\n`
          + `연혁 ${nfmt(C.history)}행 — ${C.history_laws}법령 · ${C.history_kinds}기록 종류\n`
          + `${C.minimum}종 법정 최소 기준 ${nfmt(C.minimum)}행 — ${C.minimum_laws}개 법령\n`
          + `표준 대응표 — 해외표준 ${C.foreign} · KS ${C.ks} · NAK ${C.nak}\n`
          + `스킬 ${C.skills}종 · 시나리오 ${C.scenarios}종\n`
          + `■ 데이터 지문\nretention.json.gz sha256 ${d.SHA.retention}… · ${nfmt(d.SHA.bytes.retention)}B(압축 해제)\n`
          + `guide.json sha256 ${d.SHA.guide}… · ${nfmt(d.SHA.bytes.guide)}B\n`
          + `■ 만든 곳\n저장소의 실제 자산에서 build_dataset.py로 생성(손으로 쓴 값 0) — 같은 저장소 상태면 같은 바이트\n`
          + `${REPO}/tree/main/mcp\n`
          + `※ 연혁은 저장소에 커밋된 ${nfmt(C.history)}판본입니다. 전체 1,414판본은 statutory_history.py로 law.go.kr에서 다시 만듭니다.`);
      });

    // ── 13. 법령·기준표 개정 시 처분 판정 변화 ─────────────────────────
    server.tool('law_semantic_diff',
      '기록물관리법령·기준표가 바뀌면 어떤 기록물의 처분(이관·평가심의·보류)이 뒤집히는지 Z3로 증명한 결과를 보여 준다. 예: 이관 대상 기준 30년→20년이면 20년 보존 기록이 평가심의에서 이관으로 옮겨 간다. 가상 개정 실험이며 외부 전송 0바이트.',
      {
        preset: z.string().default('long_20y').describe('개정안 id. 예: long_20y(이관 30→20년) · legal_min_up(법정 최소 하한 10년) · classified_release(비밀 자동 보류 해제) · no_change(대조군)'),
        rule: z.string().default('').describe('판정 갈래만 볼 때: D1_TRANSFER·D2_HOLD·D3_REVIEW 또는 이관·보류·평가심의'),
        examples: z.number().int().min(0).max(3).default(2).describe('갈래마다 보여 줄 반례 수'),
        summary_only: z.boolean().default(false).describe('true면 반례 목록 대신 판정별 요약(갈래·건수·첫 반례)만 돌려준다'),
      },
      async ({ preset, rule, examples, summary_only }) => {
        const r = semanticReport({ preset, rule, examples });
        if (r.error) {
          const list = semanticPresets().map((p) => `- ${p.id}: ${p.title}`).join('\n');
          return text(`${r.error}\n\n${list}`);
        }
        const lines = [
          `처분 판정 개정 영향 — ${r.preset}${r.title ? ` (${r.title})` : ''}`,
          r.changes.length
            ? `변경: ${r.changes.map((c) => `${c.key} ${c.from} → ${c.to}`).join(' · ')}`
            : '변경: 없음(대조군 — 전 판정이 명세상 동등이어야 합니다)',
          `결과: 판정 변화 ${r.counts['판정 변화'] || 0} · 명세상 동등 ${r.counts['명세상 동등'] || 0} · 검토 필요 ${r.counts['검토 필요'] || 0}`,
          '',
        ];
        for (const x of r.rules) {
          lines.push(`[${x.verdict}] ${x.decision} (${x.id})`);
          if (x.verdict === '판정 변화') {
            x.examples.forEach((e, i) => {
              lines.push(`  ${i + 1}. ${Object.values(e.values).join(' · ')}`);
              lines.push(`     개정 전 ${e.old} → 개정 후 ${e.new}  (${e.direction})`);
            });
          } else {
            lines.push(`  ${x.note}`);
          }
          if (x.laws && x.laws.length) lines.push(`  근거: ${x.laws.join(' · ')}`);
          lines.push('');
        }
        lines.push(
          `■ 의존성 지도: 법령 ${r.graph.laws} · 조문·기준 ${r.graph.nodes}노드/${r.graph.edges}간선 · 판정 도구 ${r.graph.judging_tools}/${r.graph.tools}`,
          `■ 증명: 로컬 Z3(z3-solver) · 외부 전송 0 bytes · sha256 ${r.sha256.slice(0, 16)}…`,
          '※ 가상 개정 실험이며 실제 발의·시행을 전제하지 않습니다. 실제 처분 판정은 bm_batch_judge로 하고, 기준표 대조는 retention_compare로 먼저 확인하세요.',
        );
        const raw = lines.join('\n');
        if (!summary_only) return text(raw);
        const sm = [
          `■ 처분 판정 개정 영향 요약 — ${r.preset}${r.title ? ` (${r.title})` : ''}`,
          r.changes.length ? `변경: ${r.changes.map((c) => `${c.key} ${c.from} → ${c.to}`).join(' · ')}` : '변경: 없음(대조군)',
          `결과: 판정 변화 ${r.counts['판정 변화'] || 0} · 명세상 동등 ${r.counts['명세상 동등'] || 0} · 검토 필요 ${r.counts['검토 필요'] || 0}`,
          `갈래: ${r.rules.map((x) => `${x.decision}:${x.verdict}${x.id ? `(${x.id})` : ''}`).join(' · ')}`,
          ...sampleLines(r.rules.filter((x) => x.verdict === '판정 변화').map((x) => `${x.decision} — ${x.examples.length}개 반례 · ${sumLine(x.examples[0] ? Object.values(x.examples[0].values).join(' · ') : '', 90)}`), 2),
          '→ 반례·근거 전문: summary_only=false',
        ].join('\n');
        return text(sm + '\n' + savingsLine(raw, sm));
      });

    // ── 12-b. Tool Search 메타도구 — 전체 스키마 대신 경량 인덱스에서 찾는다 ──
    server.tool('search_tools',
      '도구 전체 스키마를 미리 올리지 않고 질문에 맞는 도구를 찾는 메타도구(Tool Search). 키워드·분류로 찾아 상위 limit 개의 이름·분류·한 줄 요약·필수 인자만 돌려준다(전체 inputSchema 없음) — 고른 도구만 활성화하세요. 예: query="보존기간 대조", query="이관 일정", category="retention".',
      {
        query: z.string().default('').describe('찾을 낱말·질문(한국어). 비우면 category 전체를 이름순으로'),
        category: z.enum(['all', 'retention', 'transfer', 'bm', 'standards', 'skills', 'semantic', 'meta']).default('all').describe('분류로 좁히기'),
        limit: z.number().int().min(1).max(20).default(5),
      },
      async ({ query, category, limit }) => text(formatSearchResult(query, category, limit)));

    // ── 12. 헬스체크 ───────────────────────────────────────────────────
    server.tool('health',
      '이 서버의 상태 — 프로토콜 · 도구 목록 · 데이터 지문 · 외부 의존 여부. 심사위원·모니터링용이며 언제나 같은 값이 나온다(외부 접속을 하지 않음).',
      {},
      async () => {
        const d = load();
        return text([
          `archive-bm-tools MCP v${VERSION} — Streamable HTTP(stateless) · protocol 2025-06-18 · region icn1`,
          `도구 ${TOOLS.length}종(readOnly · idempotent · openWorld): ${TOOLS.join(', ')}`,
          `데이터: 법정 보존기간 ${nfmt(C.catalog)} · 위임 추적 ${nfmt(C.items)} · 연혁 ${nfmt(C.history)} · ${C.minimum}종 기준 ${C.minimum} · 스킬 ${C.skills}`,
          `데이터 지문 sha256 retention ${d.SHA.retention}… · guide ${d.SHA.guide}…`,
          '외부 의존: 없음 — 모든 도구가 저장소에 커밋된 데이터만 읽고 계산합니다(법령 사이트·API 호출 없음).',
          '응답 한도: 24KB(넘으면 UTF-8 경계에서 자르고 사실을 알립니다). 같은 입력 → 같은 바이트.',
          `법령 기준: 저장소 데이터 기준일 ${d.RELEASE} · 공공기록물법 시행령(대통령령 제36607호, 2026. 8. 25. 시행) 반영`,
        ].join('\n'));
      });
  },
  {
    instructions: '공공기관 기록관리 담당자를 돕는 읽기 전용 커넥터입니다. (1) 법정 보존기간을 찾을 때는 retention_search → retention_row, 법령 하나를 통째로 볼 때는 retention_law를 씁니다. (2) 기관 기준표가 법보다 짧은지 볼 때는 retention_compare에 기록 이름과 기준표 기간을 넘깁니다 — 배열(items) 없이 name+period 한 건으로도 되고, preset="sample"은 예시 4행을 바로 대조합니다. (3) 항·호·단서와 아래 법령(시행령·시행규칙·고시)으로 넘어간 기간은 retention_delegation으로 근거 경로를 확인합니다. (4) 옛 기록의 생산 당시 기간은 retention_history를 씁니다. (5) 이관 기한은 transfer_schedule로 계산하고, 여러 철을 한 번에 다룰 때는 저장소의 transfer-schedule 스킬을 안내합니다. (6) 여러 건을 한 번에 판정할 때는 bm_batch_judge에 rows=[{title, retention, year, format?, agency?}]를 넘깁니다(최대 50건 — 요약 통계와 건별 판정·법령 근거·이관 기한). (7) 표준·지침·해외표준·KS는 standard_lookup, 스킬 45종은 skill_catalog로 찾습니다. (8) 법령·기준표를 바꾸면 어떤 기록물의 처분이 뒤집히는지 볼 때는 law_semantic_diff를 씁니다(개정안 id·판정 갈래·반례 수) — Z3 오프라인 증명 결과이며 실제 판정은 bm_batch_judge가 합니다. (9) 답할 때는 데이터에 있는 법령명·조문·기간만 인용하고 새로 지어내지 마세요. 이 서버의 기준에 없는 법령은 "이 서버의 기준에 없다"고 밝히고 retention_search로 확인하라고 안내하세요. (10) 도구가 많아 헷갈리면 먼저 search_tools(query=…, category=…)로 필요한 도구를 찾고, 대용량 목록은 summary_only=true 로 집계 요약만 받으세요. (11) 이 서버는 데이터만 읽고 기관 시스템에 쓰지 않습니다 — 실제 이관·폐기·공개 결정은 사람이 합니다.',
  },
  { basePath: '/api' },
);

export { handler as GET, handler as POST, handler as DELETE };
