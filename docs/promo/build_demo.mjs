// 1클릭 체험 데이터 만들기 — MCP 서버와 같은 코드(mcp/lib/bm.js)로 답을 계산해 demo.json에 넣는다.
//   손으로 쓴 답이 아니라, 배포된 MCP가 같은 입력에 돌려주는 값 그대로다.
//   사용(저장소 최상위 폴더에서):  node docs/promo/build_demo.mjs
//   Node 22+ · mcp/data/retention.json.gz · guide.json 이 있어야 한다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const MCP = path.join(ROOT, 'mcp');
process.chdir(MCP); // lib/bm.js는 현재 폴더의 data/를 읽는다

const bm = await import(path.join(MCP, 'lib', 'bm.js'));
const d = bm.load();

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const raw = fs.readFileSync(path.join(MCP, 'data', 'retention.json.gz'));
const unzipped = (await import('node:zlib')).gunzipSync(raw);
const guideRaw = fs.readFileSync(path.join(MCP, 'data', 'guide.json'));

const cut = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

// ── 1. 보존기간 조회 ────────────────────────────────────────────────
const SEARCH_PRESETS = [
  { key: 'access', label: '개인정보 접속기록', query: '개인정보 접속기록', law: '개인정보의 안전성 확보조치 기준' },
  { key: 'disaster', label: '재난상황 기록', query: '재난상황', law: '재난 및 안전관리 기본법 시행령' },
  { key: 'worker', label: '근로자 명부', query: '근로자 명부', law: '근로기준법' },
];
const search = SEARCH_PRESETS.map((p) => {
  const r = bm.searchCatalog({ query: p.query, law: p.law, limit: 3 });
  return {
    ...p,
    total: r.total,
    fullCount: r.fullCount,
    rows: r.rows.map((x) => ({
      i: x.i, law: x.law, art: x.art || '', per: x.per || '', nat: x.nat || '', vd: x.vd || '',
      what: cut(x.what, 130), txt: cut(x.txt, 150), org: x.org || '', url: x.url || '',
    })),
  };
});

// ── 2. 폐기·이관 판정 ──────────────────────────────────────────────
const TRANSFER_PRESETS = [
  { key: 'e5', label: '2025년 · 전자 · 5년', end_year: 2025, form: '전자', retention: '5년' },
  { key: 'p_perm', label: '2025년 · 비전자 · 영구', end_year: 2025, form: '비전자', retention: '영구' },
  { key: 'e30', label: '2025년 · 전자 · 30년', end_year: 2025, form: '전자', retention: '30년' },
];
const transfer = TRANSFER_PRESETS.map((p) => {
  const r = bm.transferSchedule(p);
  return {
    ...p,
    base: r.base,
    office: { ...r.office },
    permanent: { ...r.permanent },
    notes: r.notes,
    today: r.input.today,
  };
});

// ── 3. 법령 근거 대조 (retention_compare preset=sample 과 같은 4행) ──
const SAMPLE_ROWS = [
  { name: '진료기록부', period: '3년' },
  { name: '근로자 명부', period: '3년' },
  { name: '개인정보 처리시스템 접속기록', period: '1년' },
  { name: '소방훈련·교육 기록', period: '1년' },
];
const compare = bm.compareMinimum(SAMPLE_ROWS).map((r) => ({
  name: r.name, period: r.period, judge: r.judge, via: r.via, matches: r.matches,
  best: r.best && {
    law: r.best.law, art: r.best.art, per: r.best.per, eff: r.best.eff,
    bas: r.best.bas, who: r.best.who, note: r.best.note, what: r.best.what,
  },
  others: (r.others || []).map((o) => ({ law: o.law, art: o.art, per: o.per, eff: o.eff })),
}));

// ── 4. 다건 일괄 판정 (Batch Simulator) ────────────────────────────────
//   페이지가 브라우저에서 같은 함수(bm.judgeBatch → lib/batch.js)를 돌린다. 여기서는 프리셋과
//   기대값을 만들어 두고, 시험(mcp/scripts/test-batch.mjs)과 정적 검증이 그 값을 대조한다.
const BATCH_PRESETS = [
  {
    key: 'basic', label: '8건 · 기록관 기본 세트',
    rows: [
      { name: '근로자 명부', retention: '3년', end_year: 2025, form: '전자', org: '기록관' },
      { name: '개인정보 처리시스템 접속기록', retention: '1년', end_year: 2025, form: '전자', org: '기록관' },
      { name: '진료기록부', retention: '3년', end_year: 2024, form: '전자', org: '기록관' },
      { name: '소방훈련·교육 기록', retention: '1년', end_year: 2025, form: '전자', org: '기록관' },
      { name: '2025년 준공 도면', retention: '준영구', end_year: 2025, form: '비전자', org: '기록관' },
      { name: '인사 발령 대장', retention: '영구', end_year: 2021, form: '전자', org: '기록관' },
      { name: '2010년 퇴직자 급여 대장', retention: '5년', end_year: 2010, form: '전자', org: '기록관' },
      { name: '2015년 감사 결과 보고서', retention: '10년', end_year: 2015, form: '전자', org: '기록관' },
    ],
  },
  {
    key: 'boundary', label: '6건 · 2027 개정 경계',
    rows: [
      { name: '2019년 인사 발령 대장', retention: '영구', end_year: 2019, form: '전자', org: '기록관' },
      { name: '2020년 준공 도면', retention: '준영구', end_year: 2020, form: '비전자', org: '기록관' },
      { name: '2015년 시설 관리 대장', retention: '30년', end_year: 2015, form: '전자', org: '기록관' },
      { name: '2021년 계약 서류', retention: '5년', end_year: 2021, form: '전자', org: '기록관' },
      { name: '2026년 회의록', retention: '3년', end_year: 2026, form: '전자', org: '기록관' },
      { name: '2024년 회계 철', retention: '10년', end_year: 2024, form: '비전자', org: '기록관' },
    ],
  },
  {
    key: 'audit', label: '10건 · 법정 최소 미달 점검',
    rows: [
      { name: '진료기록부', retention: '3년', end_year: 2025, form: '전자', org: '기록관' },
      { name: '재난상황의 기록', retention: '3년', end_year: 2024, form: '전자', org: '기록관' },
      { name: '소방훈련·교육 기록', retention: '1년', end_year: 2024, form: '전자', org: '기록관' },
      { name: '환자 명부', retention: '3년', end_year: 2023, form: '전자', org: '기록관' },
      { name: '근로자 명부', retention: '2년', end_year: 2025, form: '전자', org: '기록관' },
      { name: '처방전', retention: '3년', end_year: 2024, form: '전자', org: '기록관' },
      { name: '작업환경측정 결과', retention: '5년', end_year: 2022, form: '비전자', org: '기록관' },
      { name: '건강진단 결과표', retention: '5년', end_year: 2023, form: '전자', org: '기록관' },
      { name: '개인정보처리시스템 접속기록', retention: '1년', end_year: 2025, form: '전자', org: '기록관' },
      { name: '보조금 교부 결정 서류', retention: '5년', end_year: 2021, form: '전자', org: '기록관' },
    ],
  },
];

// 페이지에 넣을 법정 최소 기준(51행) — 규칙은 페이지가 rules.js로 직접 돈다
const MINIMA = d.MIN.map((m) => ({
  word: m.word || '', skip: m.skip || '', law: m.law || '', art: m.art || '', per: m.per || '',
  what: m.what || '', bas: m.bas || '', who: m.who || '', note: m.note || '', eff: m.eff || '', nat: m.nat || '',
}));

const batch = BATCH_PRESETS.map((p) => {
  const res = bm.judgeBatch(p.rows, { minima: MINIMA });
  return {
    key: p.key,
    label: p.label,
    rows: p.rows,
    expect: {
      totals: res.totals,
      buckets: res.buckets,
      rows: res.rows.map((r) => ({ bucket: r.bucket, disposition: r.disposition, actionYear: r.actionYear, check: r.check, legalKind: r.legalKind })),
      flags: res.flags,
    },
  };
});

// ── 5. 처분 일정 타임라인 — 단위과제 표본 묶음과 기대값 ────────────────
//   묶음은 저장소에 커밋된 「기관공통 단위과제 준칙」 1,329행에서 기관유형별로 고른다(이름·보존기간이 실데이터).
//   생산연도 범위는 화면이 정한다 — 과제 하나가 해마다 한 철씩 생기는 것으로 본다.
const sched = await import(path.join(MCP, 'lib', 'schedule.js'));

// 머리글 있는 쉼표 CSV — 따옴표 안의 쉼표·줄바꿈·BOM까지 읽는다.
function parseCSV(text) {
  const t = String(text).replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < t.length; i += 1) {
    const ch = t[i];
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') { cell += '"'; i += 1; } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map((h) => h.trim());
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const CRITERIA = parseCSV(fs.readFileSync(path.join(ROOT, 'plugins/records-skills/skills/retention-review/assets/common/common_task_criteria.csv'), 'utf8'));
const evenly = (list, n) => (list.length <= n ? list.slice() : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]));
const tasksOf = (type, n) => evenly(
  [...new Map(CRITERIA.filter((r) => r['기관유형'] === type && /^(영구|준영구|\d{1,2}년)$/.test(String(r['보존기간']).trim()))
    .map((r) => [String(r['단위과제명']).trim(), r])).values()],
  n,
).map((r) => ({ name: String(r['단위과제명']).trim(), retention: String(r['보존기간']).trim() }));

const BUNDLES = [
  { key: 'a', type: '중앙행정기관', note: '기관공통 준칙의 중앙행정기관 과제 — 감사·인사·재무·기록물관리 등' },
  { key: 'b', type: '지방자치단체', note: '기관공통 준칙의 지방자치단체 과제 — 인사·계약·민원·기록물관리 등' },
  { key: 'c', type: '교육(행정)기관', note: '기관공통 준칙의 교육행정기관 과제 — 학교·교육청 단위 업무' },
].map((b) => {
  const rows = tasksOf(b.type, 120);
  return { ...b, rows, label: `표본 ${b.key.toUpperCase()} · ${b.type} ${rows.length}과제` };
});

const TL_DEFAULT = { bundle: 'a', base_year: 2026, from_year: 2017, to_year: 2026, form: '전자', org: '기록관' };
const timeline = {
  default: TL_DEFAULT,
  source: {
    file: 'plugins/records-skills/skills/retention-review/assets/common/common_task_criteria.csv',
    rows: CRITERIA.length,
    note: '「기관공통 단위과제 준칙」의 단위과제명·보존기간을 그대로 쓴 표본 — 생산연도만 범위에 맞춰 배치합니다',
  },
  bundles: BUNDLES.map((b) => {
    const res = sched.disposeTimeline({ rows: b.rows, ...TL_DEFAULT, minima: MINIMA });
    return {
      key: b.key, label: b.label, note: b.note, type: b.type, rows: b.rows,
      expect: {
        unit_tasks: res.unit_tasks, records: res.records, totals: res.due.totals,
        years: res.years, past: res.past, beyond: res.beyond, undated: res.undated.rows, summary: res.summary,
      },
    };
  }),
};

const demo = {
  built: new Date().toISOString().slice(0, 10),
  release: '2026-11-21',
  counts: {
    catalog: d.counts.catalog,
    catalog_laws: d.counts.catalog_laws,
    minimum: d.counts.minimum,
    minimum_laws: d.counts.minimum_laws,
    items: d.counts.items,
    skills: d.counts.skills,
    scenarios: d.counts.scenarios,
  },
  sha: { retention: sha(unzipped), guide: sha(guideRaw), bytes: unzipped.length },
  search,
  transfer,
  compare,
  minima: MINIMA,
  batch,
  timeline,
};

const out = path.join(HERE, 'demo.json');
fs.writeFileSync(out, JSON.stringify(demo, null, 1));
console.log(`demo.json — 조회 ${search.length} · 이관 ${transfer.length} · 대조 ${compare.length} · 일괄 ${batch.length}(최소 기준 ${MINIMA.length}) · 표본 ${timeline.bundles.map((b) => `${b.key} ${b.rows.length}건`).join('/')} · 지문 ${demo.sha.retention.slice(0, 16)}…`);
