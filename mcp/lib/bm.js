// archive-bm-tools MCP — 데이터 로더와 결정론적 조회·계산.
//   데이터: mcp/data/retention.json.gz (법정 보존기간 10,084 · 위임 추적 11,805 · 연혁 216 · 51종 기준)
//           mcp/data/guide.json         (표준 대응표 · 스킬 45종 · 시나리오 8종)
//   외부 API·네트워크 없음 — 같은 입력이면 같은 바이트가 나온다.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
// 규칙(순위·법정 최소 대조·이관 일정·다건 판정)은 순수 모듈에 있다 — 소개 페이지가 같은 코드를 브라우저에서 돌린다.
import { RANK, rankOf, compareMinimum as compareMinimumWith } from './rules.js';
import { todayKST, transferSchedule } from './transfer.js';
import { judgeBatch, judgeRow, parsePeriod, bucketOf, expiryOf, toCSV, toDocHTML, parseRows, PERIOD_BUCKETS, DISPOSITIONS, MAX_ROWS } from './batch.js';
// 보존기간 재책정 검토서 — 후보 추리기·검토안·A4 문서. 페이지도 같은 본문을 돌린다.
import { rereviewCandidates, rereviewItems, rereviewCounts, buildRereview, rereviewFileName, rereviewDocHTML,
  rereviewKind, rereviewSuggest, rereviewCeil, REREVIEW_STANDARDS, REREVIEW_REASONS, REREVIEW_KEEP } from './rereview.js';
// 기록물 인계인수·처분 사전점검 — 5문항 → 적용 조문·권고 처분·A4 체크리스트. 페이지도 같은 본문을 돌린다.
import { PRECHECK_STEPS, PRECHECK_ITEMS, PRECHECK_LAWS, PRECHECK_RECS, precheckYearChoices, precheckStepChoices,
  precheckChoice, precheckChoiceLabel, precheckAnswered, precheckAdvise, precheckItems, precheckCounts,
  buildPrecheck, precheckFileName, precheckDocHTML } from './precheck.js';
// 감사 대비 기록물 관리 실태 점검표·증빙 요약서 — 기관 유형 3종별 조문 점검 항목 + A4 문서. 페이지도 같은 본문을 돌린다.
import { SURVEY_AREAS, SURVEY_ORGS, SURVEY_LAWS, surveyOrg, surveyItems, surveyLink, surveyChecklist, surveyCounts,
  surveyAreaCounts, buildSurvey, surveyFileName, surveyEvidence, surveyDocHTML } from './survey.js';
// 다기관·연도별 처분 추이 — 기관유형별 이관·폐기·보류를 해마다 세고 CSV·A4 요약 리포트로 묶는다. 페이지도 같은 본문을 돌린다.
import { TREND_TYPES, TREND_DEFAULT_TYPES, TREND_HORIZON, TREND_MAX_SPAN, TREND_SERIES, TREND_LAWS, trendTypeList,
  trendOf, trendRun, trendCSV, trendDocHTML, trendFileName, trendCSVName } from './trend.js';
// A4 1장 보존기간·처분 요약 브리핑(KO/EN) — 지금 조건의 판정 결과를 결재용 한 장으로 묶는다. 페이지도 같은 본문을 돌린다.
import { BRIEF_PERIODS, BRIEF_DISPOSITIONS, BRIEF_LAWS, briefBuild, briefDocHTML, briefFileName } from './brief.js';

export { RANK, rankOf, todayKST, transferSchedule, judgeBatch, judgeRow, parsePeriod, bucketOf, expiryOf, toCSV, toDocHTML, parseRows, PERIOD_BUCKETS, DISPOSITIONS, MAX_ROWS };
export { rereviewCandidates, rereviewItems, rereviewCounts, buildRereview, rereviewFileName, rereviewDocHTML,
  rereviewKind, rereviewSuggest, rereviewCeil, REREVIEW_STANDARDS, REREVIEW_REASONS, REREVIEW_KEEP };
export { PRECHECK_STEPS, PRECHECK_ITEMS, PRECHECK_LAWS, PRECHECK_RECS, precheckYearChoices, precheckStepChoices,
  precheckChoice, precheckChoiceLabel, precheckAnswered, precheckAdvise, precheckItems, precheckCounts,
  buildPrecheck, precheckFileName, precheckDocHTML };
export { SURVEY_AREAS, SURVEY_ORGS, SURVEY_LAWS, surveyOrg, surveyItems, surveyLink, surveyChecklist, surveyCounts,
  surveyAreaCounts, buildSurvey, surveyFileName, surveyEvidence, surveyDocHTML };
export { TREND_TYPES, TREND_DEFAULT_TYPES, TREND_HORIZON, TREND_MAX_SPAN, TREND_SERIES, TREND_LAWS, trendTypeList,
  trendOf, trendRun, trendCSV, trendDocHTML, trendFileName, trendCSVName };
export { BRIEF_PERIODS, BRIEF_DISPOSITIONS, BRIEF_LAWS, briefBuild, briefDocHTML, briefFileName };
// 법정 최소 기준표(MIN)를 붙여 부르는 얇은 껍데기 — 호출부는 예전과 같다.
export const compareMinimum = (rowsIn, minima) => compareMinimumWith(rowsIn, minima || load().MIN);

const DATA_DIR = path.join(process.cwd(), 'data');
export const REPO = 'https://github.com/changgi/archive-bm-tools';

let CACHE = null;

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

export function load() {
  if (CACHE) return CACHE;
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(DATA_DIR, 'retention.json.gz')));
  const ret = JSON.parse(raw.toString('utf8'));
  const guideRaw = fs.readFileSync(path.join(DATA_DIR, 'guide.json'));
  const guide = JSON.parse(guideRaw.toString('utf8'));
  CACHE = {
    ret,
    guide,
    counts: ret.counts,
    CATALOG: ret.catalog,
    ITEMS: ret.items,
    HISTORY: ret.history,
    MIN: ret.minimum.map((m) => ({
      ...m,
      re: safeRe(m.word),
      skipre: safeRe(m.skip),
    })),
    RELEASE: '2026-11-21',
    SHA: {
      retention: sha(raw).slice(0, 16),
      guide: sha(guideRaw).slice(0, 16),
      bytes: { retention: raw.length, guide: guideRaw.length },
    },
  };
  CACHE.byLaw = new Map();
  for (const r of CACHE.CATALOG) {
    if (!CACHE.byLaw.has(r.law)) CACHE.byLaw.set(r.law, []);
    CACHE.byLaw.get(r.law).push(r);
  }
  CACHE.byLawItems = new Map();
  for (const r of CACHE.ITEMS) {
    if (!CACHE.byLawItems.has(r.law)) CACHE.byLawItems.set(r.law, []);
    CACHE.byLawItems.get(r.law).push(r);
  }
  return CACHE;
}

function safeRe(pattern) {
  if (!pattern) return null;
  try {
    return new RegExp(pattern);
  } catch {
    return null; // 데이터의 정규식을 읽지 못하면 그 규칙은 낱말 비교로 대신한다
  }
}

// ── 정렬·비교 (로캘에 기대지 않는 코드 단위 비교 — 어디서 돌려도 같은 순서) ──
export const cmp = (a, b) => (a === b ? 0 : a < b ? -1 : 1);
// 조문은 글자순이 아니라 번호순으로('제9조' < '제15조')
export const artKey = (s) => {
  const m = String(s == null ? '' : s).match(/제\s*(\d{1,4})\s*조(?:\s*의\s*(\d{1,3}))?/);
  if (!m) return 1e9;
  return Number(m[1]) * 1000 + Number(m[2] || 0);
};
const cmpRow = (a, b) => cmp(a.law, b.law) || artKey(a.art) - artKey(b.art) || cmp(a.art, b.art) || a.i - b.i;

const has = (hay, t) => hay.includes(t);

// ── 보존기간 순위·법정 최소 대조·이관 일정·다건 판정 ─────────────────────
//   규칙 본문은 rules.js · transfer.js · batch.js(순수 모듈)에 있다. 소개 페이지가 같은 코드를 쓴다.


// ── 1. 법정 보존기간 목록 검색 ───────────────────────────────────────────
const SRC_ALIAS = {
  법령: ['법령'],
  행정규칙: ['행정규칙'],
  자치법규: ['자치법규'],
  별표: ['별표'],
};

export function searchCatalog({ query = '', law = '', period = '', nature = 'all', source = 'all', org = '', verdict = 'all', limit = 8 }) {
  const { CATALOG } = load();
  const toks = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const lawQ = String(law || '').toLowerCase().trim();
  const orgQ = String(org || '').toLowerCase().trim();
  const perQ = String(period || '').replace(/\s+/g, '');
  const natQ = nature === 'min' ? '최소' : nature === 'cap' ? '상한' : '';
  const srcQ = SRC_ALIAS[source] || null;
  const vdQ = verdict === 'duty' ? '의무' : verdict === 'check' ? '확인 필요' : verdict === 'noduty' ? '의무 아님' : '';

  const scored = [];
  let filtered = 0;
  for (const r of CATALOG) {
    if (lawQ && !r.law.toLowerCase().includes(lawQ)) continue;
    if (orgQ && !String(r.org || '').toLowerCase().includes(orgQ)) continue;
    if (perQ && !String(r.per || '').replace(/\s+/g, '').startsWith(perQ)) continue;
    if (natQ && !String(r.nat || '').includes(natQ)) continue;
    if (srcQ && !srcQ.some((s) => String(r.src || '').includes(s))) continue;
    if (vdQ && !String(r.vd || '').includes(vdQ)) continue;
    filtered += 1;
    if (!toks.length) {
      scored.push([0, r]);
      continue;
    }
    // 낱말이 어디에 걸렸는지로 무게를 준다 — 법령·조문 3 · 기록 이름 2 · 문장 1
    const lawHay = `${r.law} ${r.art}`.toLowerCase();
    const whatHay = `${r.what} ${r.org || ''}`.toLowerCase();
    const txtHay = `${r.txt} ${r.per}`.toLowerCase();
    let score = 0;
    let hit = 0;
    for (const t of toks) {
      const s = (has(lawHay, t) ? 3 : 0) + (has(whatHay, t) ? 2 : 0) + (has(txtHay, t) ? 1 : 0);
      if (s) hit += 1;
      score += s;
    }
    if (hit > 0) scored.push([hit * 1000 + score, r]);
  }
  scored.sort((a, b) => b[0] - a[0] || cmpRow(a[1], b[1]));
  const full = toks.length ? scored.filter((x) => Math.floor(x[0] / 1000) === toks.length) : scored;
  const rows = (toks.length && full.length ? full : scored).slice(0, limit);
  return { rows: rows.map((x) => x[1]), total: scored.length, filtered, fullCount: full.length, toks };
}

export const catalogRow = (id) => load().CATALOG.find((r) => r.i === Number(id)) || null;

// ── 2. 법령 하나의 보존기간 지형 ─────────────────────────────────────────
export function lawProfile(name, limit = 14) {
  const { CATALOG, byLaw, byLawItems } = load();
  const q = String(name || '').trim();
  if (!q) return { error: '법령 이름이 필요합니다(예: law="의료법 시행규칙").' };
  const exact = byLaw.get(q);
  if (!exact) {
    const ql = q.toLowerCase();
    const cands = [...byLaw.keys()].filter((k) => k.toLowerCase().includes(ql)).sort(cmp);
    if (!cands.length) return { error: `'${q}' 로 시작하는 법령이 데이터에 없습니다. 목록은 법령 6,338개(법령·행정규칙·자치법규)입니다.` };
    if (cands.length > 1) {
      const same = cands.filter((c) => c.replace(/\s+/g, '') === q.replace(/\s+/g, ''));
      if (same.length !== 1) {
        return { candidates: cands.slice(0, 12), total: cands.length, asked: q };
      }
    }
    return lawProfile(cands[0], limit);
  }
  const rows = [...exact].sort(cmpRow);
  const items = [...(byLawItems.get(q) || [])].sort(cmpRow);
  return { law: q, rows, items, shown: rows.slice(0, limit) };
}

// ── 4. 위임 추적 ─────────────────────────────────────────────────────────
export function searchItems({ query = '', law = '', state = 'all', limit = 8 }) {
  const { ITEMS } = load();
  const toks = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const lawQ = String(law || '').toLowerCase().trim();
  const st = state === 'delegated' ? '위임 추적' : state === 'found' ? '확정' : state === 'missing' ? '위임 못 찾음' : '';
  const scored = [];
  let filtered = 0;
  for (const r of ITEMS) {
    if (lawQ && !r.law.toLowerCase().includes(lawQ)) continue;
    if (st && !String(r.state || '').includes(st)) continue;
    filtered += 1;
    if (!toks.length) {
      scored.push([0, r]);
      continue;
    }
    const hay = `${r.law} ${r.art} ${r.what} ${r.path} ${r.txt} ${r.deleg} ${r.cond}`.toLowerCase();
    const hit = toks.filter((t) => has(hay, t)).length;
    if (hit > 0) {
      // 법령·시행령·시행규칙을 먼저 — 행정규칙·자치법규는 뒤로(같은 낱말이면 기관 규정이 훨씬 많다)
      const bonus = r.src === '법령' ? 6 : 0;
      scored.push([hit * 1000 + bonus, r]);
    }
  }
  scored.sort((a, b) => b[0] - a[0] || cmpRow(a[1], b[1]));
  const full = toks.length ? scored.filter((x) => Math.floor(x[0] / 1000) === toks.length) : scored;
  const rows = (toks.length && full.length ? full : scored).slice(0, limit);
  return { rows: rows.map((x) => x[1]), total: scored.length, filtered, fullCount: full.length };
}

// ── 5. 법정 보존기간 연혁 ─────────────────────────────────────────────────
export function history({ what = '', law = '', year = null, limit = 12 }) {
  const { HISTORY } = load();
  const wQ = String(what || '').toLowerCase().trim();
  const lQ = String(law || '').toLowerCase().trim();
  const m = String(wQ).match(/\d{4}/);
  const yr = year || (m ? Number(m[0]) : null);
  const rows = HISTORY.filter((r) => {
    if (wQ && !(`${r.what} ${r.law} ${r.art}`.toLowerCase().includes(wQ.replace(/\d{4}/, '').trim()) )) return false;
    if (lQ && !r.law.toLowerCase().includes(lQ)) return false;
    if (yr) {
      const from = (r.from || '').slice(0, 10);
      const to = (r.to || '').slice(0, 10);
      if (from && to) {
        if (!(from <= `${yr}-12-31` && `${yr}-01-01` < to)) return false;
      }
    }
    return true;
  });
  rows.sort((a, b) => cmp(a.what, b.what) || cmp(a.law, b.law) || cmp(a.from, b.from) || a.i - b.i);
  const kinds = [...new Set(HISTORY.map((r) => r.what))].sort(cmp);
  return { rows, year: yr, kinds, shown: rows.slice(0, limit) };
}

// ── 6. 이관 일정 계산 ── transfer.js(순수 모듈)로 옮겼다: transferSchedule·todayKST

// ── 7. 표준 대응표·스킬 카탈로그 ─────────────────────────────────────────
export function standardSearch({ query = '', scope = 'all', limit = 8 }) {
  const { guide } = load();
  const st = guide.standards;
  const toks = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (hay) => toks.every((t) => hay.toLowerCase().includes(t));
  const out = { foreign: [], ks: [], nak: [], menu: [] };
  if (scope === 'all' || scope === 'foreign') {
    out.foreign = st.foreign.filter((r) => !toks.length || hit(`${r.title} ${r.country} ${r.field} ${r.memo} ${r.vd}`));
  }
  if (scope === 'all' || scope === 'ks') {
    out.ks = st.ks.filter((r) => !toks.length || hit(`${r.ks} ${r.iso} ${r.scope} ${r.use} ${r.caution}`));
  }
  if (scope === 'all' || scope === 'nak') {
    out.nak = st.nak.filter((r) => !toks.length || hit(`${r.std} ${r.skills} ${r.gist}`));
  }
  if (scope === 'all' || scope === 'menu') {
    out.menu = st.menu_docs.filter((r) => !toks.length || hit(`${r.tab} ${r.title} ${r.use} ${r.year}`));
  }
  const total = out.foreign.length + out.ks.length + out.nak.length + out.menu.length;
  return {
    total,
    tabs: st.menu_tabs,
    counts: { foreign: st.foreign.length, ks: st.ks.length, nak: st.nak.length, menu: st.menu_docs.length },
    foreign: out.foreign.slice(0, limit),
    ks: out.ks.slice(0, limit),
    nak: out.nak.slice(0, limit),
    menu: out.menu.slice(0, limit),
    matched: { foreign: out.foreign.length, ks: out.ks.length, nak: out.nak.length, menu: out.menu.length },
  };
}

export function skillSearch({ query = '', limit = 8 }) {
  const { guide } = load();
  const toks = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (s) => `${s.name} ${s.title} ${s.desc} ${(s.scripts || []).join(' ')}`.toLowerCase();
  let rows = !toks.length ? guide.skills : guide.skills.filter((s) => toks.every((t) => hay(s).includes(t)));
  if (!rows.length && toks.length) rows = guide.skills.filter((s) => toks.some((t) => hay(s).includes(t)));
  return { rows: rows.slice(0, limit), total: rows.length, all: guide.skills.length, scenarios: guide.scenarios };
}
