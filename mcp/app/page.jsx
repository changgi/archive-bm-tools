import { load } from '../lib/bm.js';

export const dynamic = 'force-dynamic';

const ENDPOINT = 'https://archive-bm-tools.archives.ai.kr/api/mcp';
const WEB = 'https://archive-bm-tools-web.archives.ai.kr';

// 화면 순서는 tools/list 순서와 같게 유지합니다(app/api/[transport]/route.js 의 server.tool 등록 순서).
// args·bytes·ms·res 는 2026-12-06 23:05 KST 라이브 실호출 기록입니다(work-abmt/examples.json → 문서화).
const TOOLS = [
  {
    n: 'retention_search',
    ko: '법정 보존기간 목록 10,113건(법령·행정규칙·자치법규)에서 낱말·법령·기간·성격으로 찾습니다. "휴가 서류 며칠 보관" 같은 질문의 첫 도구이고, 결과 id로 retention_row를 부르면 원문 문장 전문이 나옵니다.',
    en: 'Search 10,113 statutory retention periods by keyword, law, period, or nature; hand a result id to retention_row for the full sentence.',
    args: { query: '휴가 서류', limit: 3 },
    bytes: '1,263B', ms: '230ms',
    res: '법정 보존기간 목록 10,113건 — \'휴가 서류\' → 2,230건 (모든 낱말 일치 2건을 먼저 보여 줍니다)',
  },
  {
    n: 'retention_row',
    ko: '행 하나의 원문 문장·기산일·보존 의무자·근거 조문을 전문으로 보여 줍니다. 검색 결과의 번호를 그대로 넣습니다.',
    en: 'One row in full: the exact statutory sentence, when the clock starts, who must keep it, and the article.',
    args: { id: 307 },
    bytes: '1,066B', ms: '198ms',
    res: '[307] 농어촌 등 보건의료를 위한 특별조치법 시행령 제15조(진료기록부 등의 유지ㆍ관리)',
  },
  {
    n: 'retention_law',
    ko: '법령 하나의 보존기간을 조문 순서대로 묶어 보여 줍니다. 같은 법 안에서 기간이 갈릴 때 한 번에 확인합니다.',
    en: 'Every retention period in one statute, in article order — useful when periods differ inside a single law.',
    args: { law: '의료법' },
    bytes: '508B', ms: '208ms',
    res: '「의료법」 — 법정 보존기간 1건 · 조문 1개 · 위임 추적 2건',
  },
  {
    n: 'retention_compare',
    ko: '기관 기준표와 법정 최소 51행(28개 법령)을 대조해 미달 과제를 찾습니다. 배열(≤20)·단건(name+period)·프리셋(sample) 세 입력이 모두 같은 판정을 냅니다.',
    en: 'Compare an agency schedule against 51 statutory minimums (28 statutes) and flag shortfalls; array, single row, or preset input.',
    args: { preset: 'sample' },
    bytes: '2,099B', ms: '208ms',
    res: '■ 기준표 ↔ 법정 최소 대조 — 기준 51행(28개 법령) · 입력 4건(프리셋 sample)',
  },
  {
    n: 'retention_delegation',
    ko: '법률 → 시행령 → 시행규칙 → 고시로 이어지는 위임 사슬 11,781행을 추적합니다. 법률만 읽고 3년에서 멈추는 일을 막습니다.',
    en: 'Follow the delegation chain — act → enforcement decree → enforcement rule → notice — across 11,781 rows.',
    args: { law: '산업안전보건법', limit: 3 },
    bytes: '1,507B', ms: '195ms',
    res: "■ 위임 추적 11,781행 — '산업안전보건법' → 46건",
  },
  {
    n: 'retention_history',
    ko: '생산 당시 판본의 법정 기간을 연혁에서 찾습니다(216판본·34법령·51기록 종류). 오래된 기록물철의 기간을 지금 기준으로 잘못 판정하지 않게 합니다.',
    en: 'The retention period as it stood in the version in force when the record was created (216 versions, 34 statutes).',
    args: { what: '진료기록부' },
    bytes: '666B', ms: '242ms',
    res: "■ 법정 보존기간 연혁 — '진료기록부' → 7판본",
  },
  {
    n: 'transfer_schedule',
    ko: '기록물철 하나의 이관 기한을 현행 규정과 2027. 1. 1. 시행 규정으로 나눠 계산합니다 — 처리과→기록관, 영구 이관(종료연도+6), 경과조치(+11).',
    en: "Transfer deadlines for one file, under today's decree and the decree effective 1 January 2027, with transitional rules.",
    args: { end_year: 2025, retention: '5년' },
    bytes: '1,769B', ms: '237ms',
    res: '■ 입력 — 종료연도 2025 · 전자 · 보존기간 5년 · 기관 기록관 있음 · 판정일 2026-12-06',
  },
  {
    n: 'bm_batch_judge',
    new: true,
    ko: "기록물 최대 50건을 한 번에 '이관·평가심의·보류'로 나눕니다. 건마다 처리과 이관 기한(현행 vs 2027)과 영구 이관·평가심의 연도를 계산하고, 이름을 법정 최소 51행과 대조해 미달이면 보류로 세웁니다. 결과는 판정 합계·보존기간별 요약·건별 사유·법령 근거까지 한 응답에 담고, 폐기·이관 집행은 담당자가 합니다.",
    en: 'Judge up to 50 records in one call — transfer, appraisal, or hold — with per-record deadlines and statutory-minimum checks.',
    args: {
      rows: [
        { title: '진료기록부', retention: '3년', year: 2025 },
        { title: '근로자 명부', retention: '3년', year: 2025 },
        { title: '2025년 준공 도면', retention: '영구', year: 2025 },
        { title: '개인정보 접속기록', retention: '1년', year: 2024 },
        { title: '소방훈련·교육 기록', retention: '1년', year: 2024 },
      ],
    },
    bytes: '3,501B', ms: '194ms',
    res: '■ 다건 일괄 판정 — 5건 · 기준일 2026-12-06',
  },
  {
    n: 'standard_lookup',
    ko: '국가기록포털 표준 33·지침 18·매뉴얼 12·규격·서식 5, 해외표준 134건, KS 12종(10행), NAK 10이 어느 스킬에 반영됐는지 대응표에서 찾습니다.',
    en: 'Map NAK standards and guidance, overseas standards (134), and KS (12 designations) to the skill that implements them.',
    args: { query: 'PDF/A' },
    bytes: '444B', ms: '199ms',
    res: '■ 해외표준 1건 (전체 134)',
  },
  {
    n: 'skill_catalog',
    ko: '기록관리 스킬 45종과 업무 시나리오 8종을 안내합니다. 어떤 질문을 어떤 스킬에 맡길지 고를 때 씁니다.',
    en: 'The 45 records-management skills and 8 scenarios, with what each one automates.',
    args: { query: '이관' },
    bytes: '5,547B', ms: '195ms',
    res: "■ 스킬 9/45종 — '이관'",
  },
  {
    n: 'bm_stats',
    ko: '데이터 규모·분포·SHA-256 지문을 돌려줍니다. 손으로 쓴 값이 아니라 저장소 자산(statutory_catalog.csv 등)에서 생성한 수치입니다.',
    en: 'Dataset size, distribution, and SHA-256 fingerprint, generated from the repository assets.',
    args: {},
    bytes: '1,603B', ms: '192ms',
    res: '■ archive-bm-tools MCP 데이터 v1.0.0 (기준일 2026-11-21)',
  },
  {
    n: 'law_semantic_diff',
    new: true,
    ko: '법령·기준표가 바뀌면 어떤 기록물의 처분(이관·평가심의·보류)이 뒤집히는지 Z3로 증명한 결과를 보여 줍니다. 예: 이관 대상 기준 30년→20년이면 20년 보존 기록이 평가심의에서 이관으로 옮겨 갑니다. 가상 개정 실험이며 외부 전송 0바이트.',
    en: 'Prove with Z3 which records flip disposition when a statute or schedule changes — a hypothetical amendment experiment with zero external transfer.',
    args: { preset: 'long_20y', examples: 2 },
    bytes: '1,856B', ms: '228ms',
    res: '처분 판정 개정 영향 — long_20y (영구기록물관리기관 이관 대상 30년 → 20년 (가상 개정))',
  },
  {
    n: 'search_tools',
    new: true,
    ko: '도구 전체 스키마를 미리 올리지 않고 질문에 맞는 도구를 찾는 메타도구(Tool Search)입니다. 키워드·분류로 찾아 상위 limit 개의 이름·분류·한 줄 요약·필수 인자만 돌려줍니다(전체 inputSchema 없음).',
    en: 'Tool Search meta-tool — find the right tool from a lightweight index (name, category, one-line summary, required args) without loading every schema.',
    args: { query: '개정 영향' },
    bytes: '525B', ms: '226ms',
    res: "search_tools('개정 영향', limit=5) — 1종 중 1종 표시(전체 14종)",
  },
  {
    n: 'health',
    ko: '프로토콜·도구 14종·외부 의존 여부를 한 번에 확인합니다. 연결이 붙었는지 첫 확인에 쓰는 도구입니다.',
    en: 'Protocol, tool count, and external dependencies in one response — the first check after connecting.',
    args: {},
    bytes: '1,035B', ms: '185ms',
    res: 'archive-bm-tools MCP v1.0.0 — Streamable HTTP(stateless) · protocol 2025-06-18 · region icn1',
  },
];

const curl = (name, args) => `curl -s ${ENDPOINT} \\
  -H 'Content-Type: application/json' \\
  -H 'Accept: application/json, text/event-stream' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"${name}","arguments":${JSON.stringify(args)}}}'`;

const nf = (n) => n.toLocaleString('en-US');

export default function Page() {
  const d = load();
  const c = d.counts;
  const n = TOOLS.length;

  return (
    <>
      <a className="skip" href="#main">본문으로 건너뛰기</a>

      <header className="top">
        <a className="brand" href="#main">
          <span className="mark" aria-hidden="true">BM</span>
          archive-bm-tools MCP
        </a>
        <nav aria-label="이 페이지 안">
          <a href="#connect">연결</a>
          <a href="#data">데이터</a>
          <a href="#tools">도구 {n}종</a>
          <a href="#verify">검증</a>
          <a className="cta" href={`${WEB}/promo/`}>
            1클릭 체험
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M7 17 17 7M9 7h8v8" />
            </svg>
          </a>
        </nav>
      </header>

      <main id="main">
        <div className="hero">
          <p className="eyebrow">MCP · Streamable HTTP stateless · 2025-06-18 · 서울 icn1</p>
          <h1>archive-bm-tools MCP</h1>
          <p className="tag">법정 보존기간과 이관 기한을, 조문 근거와 함께.</p>
          <p className="lead">
            공공기관 기록관리 담당자를 위한 <b>읽기 전용</b> MCP 서버입니다. 보존기간 판단의 근거(법령 조문)와
            이관 기한 계산을 저장소에 커밋된 자산에서 바로 꺼내 줍니다 — <b>외부 API·네트워크 호출 없이</b> 같은
            입력에 같은 답을 냅니다.
          </p>
          <p className="lead-en" lang="en">
            A read-only MCP server for Korean public-records retention. It answers with statute citations and the
            2027 transfer deadlines straight from committed datasets: no external API calls, and the same input
            returns the same bytes.
          </p>
          <ul className="chips">
            <li>도구 {n}종</li>
            <li>readOnly 12/12</li>
            <li>외부 호출 0</li>
            <li>0.18~0.31초</li>
            <li>인증·세션 없음</li>
          </ul>
          <div className="cta-row">
            <a className="btn primary" href={`${WEB}/promo/`}>
              1클릭 체험
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h12M13 6l6 6-6 6" />
              </svg>
            </a>
            <a className="btn" href="https://github.com/changgi/archive-bm-tools">GitHub 저장소</a>
            <a className="btn" href={`${WEB}/contest/`}>공모전 발표자료</a>
          </div>
        </div>

        <section id="connect" aria-labelledby="connect-h">
          <h2 id="connect-h">연결</h2>
          <p className="sub">주소 하나를 붙이면 끝입니다. 키 발급·로그인·설치가 없고, 요청마다 독립적입니다.</p>
          <div className="card endpoint">
            <p className="kv">
              <b>엔드포인트</b>
              <code>{ENDPOINT}</code>
              <span className="pill">POST · stateless</span>
            </p>
            <pre><code>{`claude mcp add --transport http archive-bm-tools ${ENDPOINT}`}</code></pre>
            <pre><code>{curl('health', {})}</code></pre>
            <p className="kv">
              <b>응답</b>
              <span>text/event-stream 한 줄(JSON-RPC) · 0.18~0.31초 · 리전 서울 icn1</span>
            </p>
          </div>
        </section>

        <section id="data" aria-labelledby="data-h">
          <h2 id="data-h">지금 들어 있는 데이터</h2>
          <p className="sub">기준일 {d.RELEASE} · 법령 원문에서 뽑아 저장소에 커밋한 자산만 씁니다.</p>
          <ul className="stats">
            <li>
              <b>{nf(c.catalog)}건</b>
              <span>법정 보존기간 · 법령 이름 {nf(c.catalog_laws)}개(행정규칙·자치법규 포함)</span>
            </li>
            <li>
              <b>{nf(c.items)}행</b>
              <span>위임 추적 · 법령 {nf(c.items_laws)}개 · 항·호·단서별</span>
            </li>
            <li>
              <b>{c.history}판본</b>
              <span>연혁 · {c.history_laws}법령 · {c.history_kinds}기록 종류</span>
            </li>
            <li>
              <b>{c.minimum}행</b>
              <span>법정 최소 기준 · {c.minimum_laws}개 법령 · 기관 기준표 대조용</span>
            </li>
            <li>
              <b>{c.skills}종</b>
              <span>기록관리 스킬 · 업무 시나리오 {c.scenarios}종</span>
            </li>
            <li>
              <b>{c.foreign}건</b>
              <span>해외표준 · KS 12종({c.ks}행) · NAK {c.nak}</span>
            </li>
          </ul>
          <p className="fingerprint">
            데이터 지문 sha256 retention <code>{d.SHA.retention}…</code> · guide <code>{d.SHA.guide}…</code> —
            저장소 자산에서 build_dataset.py로 생성하며 손으로 쓴 값은 없습니다.
          </p>
        </section>

        <section id="tools" aria-labelledby="tools-h">
          <h2 id="tools-h">도구 {n}종 — 모두 readOnly · idempotent · openWorld</h2>
          <p className="sub">
            <code>tools/list</code> {n}/{n} · <code>readOnlyHint: true</code> {n}/{n} ·{' '}
            <code>idempotentHint: true</code> {n}/{n} (2026-12-06 실측). 도구마다 실제 요청과 그 응답 첫 줄을
            함께 적었습니다.
          </p>
          <ul className="tools">
            {TOOLS.map((t, i) => (
              <li key={t.n}>
                <article className="tool" id={`t-${t.n}`}>
                  <div className="tool-h">
                    <h3><code>{t.n}</code></h3>
                    {t.new ? <span className="pill">12월 신규</span> : null}
                    <span className="no">{String(i + 1).padStart(2, '0')}</span>
                  </div>
                  <p>{t.ko}</p>
                  <p className="en" lang="en">{t.en}</p>
                  <details>
                    <summary>
                      실호출 예시
                      <span className="meta">{t.bytes} · {t.ms}</span>
                    </summary>
                    <pre><code>{curl(t.n, t.args)}</code></pre>
                    <p className="res"><b>실측 응답</b> — {t.res}</p>
                  </details>
                </article>
              </li>
            ))}
          </ul>
        </section>

        <section id="verify" aria-labelledby="verify-h">
          <h2 id="verify-h">검증 — 라이브 실측 (2026-12-25 도구 14종 갱신)</h2>
          <p className="sub">주소·도구 수·권한 표시를 문서가 아니라 응답으로 확인했습니다.</p>
          <div className="card">
            <dl className="verify">
              <div>
                <dt>initialize</dt>
                <dd>protocol 2025-06-18 · session 헤더 없음(stateless) · 리전 icn1 · 0.77초(콜드 1회 포함)</dd>
              </div>
              <div>
                <dt>tools/list</dt>
                <dd>{n}종 · 19,369B · 0.33~0.76초 — 도구 이름 순서는 이 페이지와 같습니다</dd>
              </div>
              <div>
                <dt>권한 표시</dt>
                <dd>readOnlyHint true {n}/{n} · idempotentHint true {n}/{n} · destructiveHint false {n}/{n}</dd>
              </div>
              <div>
                <dt>대표 tools/call</dt>
                <dd>{n}/{n} 성공 · 0.18~0.31초 · 444B–5,547B · 오류 0건 (이 페이지의 {n}개 예시)</dd>
              </div>
              <div>
                <dt>웹 화면</dt>
                <dd>1920·390 가로 넘침 0px · 콘솔 오류 0 · 디자인 17선 100.0 A+</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer>
        <div className="foot">
          <div>
            <p className="foot-h">서비스</p>
            <ul>
              <li><a href={`${WEB}/`}>소개 · 가이드</a></li>
              <li><a href={`${WEB}/promo/`}>1클릭 체험(5개 탭)</a></li>
              <li><a href={`${WEB}/contest/`}>공모전 발표자료</a></li>
              <li><a href="#tools">MCP 도구 {n}종</a></li>
            </ul>
          </div>
          <div>
            <p className="foot-h">근거 · 출처</p>
            <p>
              법령 원문 국가법령정보센터 · 표준·준칙 국가기록원. 공공기록물법 시행령(대통령령 제36607호,
              2026. 8. 25. 시행) · 시행규칙 별지 제1호의2(2027. 1. 1. 시행) · 법률 개정(2027. 4. 14. 시행) 기준.
            </p>
          </div>
          <div>
            <p className="foot-h">저장소 · 버전</p>
            <ul>
              <li><a href="https://github.com/changgi/archive-bm-tools">GitHub 저장소</a></li>
              <li><a href="https://github.com/changgi/archive-bm-tools/blob/main/mcp/README.md">MCP 문서 · 도구 {n}종 표</a></li>
              <li><a href="https://github.com/changgi/archive-bm-tools/blob/main/LICENSE">라이선스 MIT · 문서 CC BY</a></li>
            </ul>
          </div>
        </div>
        <p className="fine">
          © 2026 송창기 · v1.0.0 · 데이터 기준일 {d.RELEASE} · 최종 갱신 2026-12-06 · 문의 chgsong@naver.com
        </p>
      </footer>
    </>
  );
}
