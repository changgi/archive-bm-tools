import { load } from '../lib/bm.js';

export const dynamic = 'force-dynamic';

const TOOLS = [
  ['retention_search', '법정 보존기간 목록 10,084건을 낱말·법령·기간·성격으로 검색'],
  ['retention_row', '행 하나의 원문 문장·기산·의무자 전문'],
  ['retention_law', '법령 하나의 보존기간을 조문 순서로'],
  ['retention_compare', '기관 기준표 ↔ 44종 법정 최소 대조(미달 찾기)'],
  ['retention_delegation', '법률→시행령→시행규칙→고시 위임 사슬 추적 11,415행'],
  ['retention_history', '생산 당시 판본의 법정 기간(연혁)'],
  ['transfer_schedule', '현행 vs 2027. 1. 1. 시행 이관 기한·경과조치 계산'],
  ['standard_lookup', '표준·지침·해외표준 134·KS 12 대응표'],
  ['skill_catalog', '기록관리 스킬 45종 + 시나리오 8종 안내'],
  ['bm_stats', '데이터 규모·분포·지문(sha256)'],
  ['health', '프로토콜·도구·외부 의존 여부'],
];

const S = {
  wrap: { maxWidth: 900, margin: '0 auto', padding: '48px 24px 80px' },
  h1: { fontSize: 30, lineHeight: 1.25, margin: '0 0 12px' },
  lead: { color: '#9da7b3', fontSize: 16, lineHeight: 1.7, margin: '0 0 28px' },
  card: { border: '1px solid #30363d', borderRadius: 12, padding: '18px 20px', marginBottom: 14, background: '#161b22' },
  h2: { fontSize: 17, margin: '0 0 10px' },
  code: { background: '#21262d', padding: '2px 7px', borderRadius: 5, fontSize: 13, color: '#a5d6ff' },
  row: { display: 'flex', gap: 10, padding: '7px 0', borderTop: '1px solid #21262d', fontSize: 14 },
  name: { minWidth: 190, color: '#7ee787', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13 },
  foot: { color: '#6e7681', fontSize: 13, lineHeight: 1.7, marginTop: 28 },
};

export default function Page() {
  const d = load();
  const c = d.counts;
  return (
    <main style={S.wrap}>
      <h1 style={S.h1}>archive-bm-tools MCP</h1>
      <p style={S.lead}>
        공공기관 기록관리 담당자를 위한 읽기 전용 MCP 서버입니다. 보존기간 판단의 근거(법령 조문)와 이관 기한 계산을
        저장소에 커밋된 자산에서 바로 꺼내 줍니다 — <b>외부 API·네트워크 호출 없이</b> 같은 입력에 같은 답을 냅니다.
      </p>

      <div style={S.card}>
        <h2 style={S.h2}>연결</h2>
        <p style={{ fontSize: 14, color: '#c9d1d9', margin: '0 0 8px' }}>
          엔드포인트 <code style={S.code}>POST /api/mcp</code> · Streamable HTTP(stateless) · 프로토콜 <code style={S.code}>2025-06-18</code> · 서울 icn1
        </p>
        <p style={{ fontSize: 13, color: '#8b949e', margin: 0 }}>
          claude mcp add --transport http archive-bm-tools {'{이 주소}'}/api/mcp
        </p>
      </div>

      <div style={S.card}>
        <h2 style={S.h2}>지금 들어 있는 데이터 (기준일 {d.RELEASE})</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, fontSize: 14 }}>
          <div>법정 보존기간 <b>{c.catalog.toLocaleString('en-US')}</b>건<br /><span style={{ color: '#8b949e', fontSize: 13 }}>법령 이름 {c.catalog_laws.toLocaleString('en-US')}개 · 행정규칙·자치법규 포함</span></div>
          <div>위임 추적 <b>{c.items.toLocaleString('en-US')}</b>행<br /><span style={{ color: '#8b949e', fontSize: 13 }}>법령 {c.items_laws.toLocaleString('en-US')}개 · 항·호·단서별</span></div>
          <div>연혁 <b>{c.history}</b>판본<br /><span style={{ color: '#8b949e', fontSize: 13 }}>{c.history_laws}법령 · {c.history_kinds}기록 종류</span></div>
          <div>법정 최소 기준 <b>{c.minimum}</b>행<br /><span style={{ color: '#8b949e', fontSize: 13 }}>{c.minimum_laws}개 법령 · 기준표 대조용</span></div>
          <div>스킬 <b>{c.skills}</b>종 · 시나리오 <b>{c.scenarios}</b>종<br /><span style={{ color: '#8b949e', fontSize: 13 }}>해외표준 {c.foreign} · KS {c.ks} · NAK {c.nak}</span></div>
        </div>
      </div>

      <div style={S.card}>
        <h2 style={S.h2}>도구 {TOOLS.length}종 (모두 readOnly · idempotent)</h2>
        {TOOLS.map(([n, d2]) => (
          <div key={n} style={S.row}>
            <span style={S.name}>{n}</span>
            <span style={{ color: '#c9d1d9' }}>{d2}</span>
          </div>
        ))}
      </div>

      <p style={S.foot}>
        데이터 지문 sha256 retention <code style={S.code}>{d.SHA.retention}…</code> · guide <code style={S.code}>{d.SHA.guide}…</code><br />
        데이터는 저장소의 자산(statutory_catalog.csv 등)에서 build_dataset.py로 생성합니다. 손으로 쓴 값은 없습니다.<br />
        법령 기준: 공공기록물법 시행령(대통령령 제36607호, 2026. 8. 25. 시행) · 시행규칙 별지 제1호의2(2027. 1. 1. 시행) · 법률 개정(2027. 4. 14. 시행)<br />
        저장소 https://github.com/changgi/archive-bm-tools
      </p>
    </main>
  );
}
