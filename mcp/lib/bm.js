// archive-bm-tools MCP — 데이터 로더와 결정론적 조회·계산.
//   데이터: mcp/data/retention.json.gz (법정 보존기간 10,084 · 위임 추적 10,829 · 연혁 202 · 44종 기준)
//           mcp/data/guide.json         (표준 대응표 · 스킬 44종 · 시나리오 8종)
//   외부 API·네트워크 없음 — 같은 입력이면 같은 바이트가 나온다.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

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

// ── 보존기간 순위 (기준표 대조용) ─────────────────────────────────────────
export const RANK = { 영구: 9, 준영구: 8, '30년': 7, '20년': 6, '10년': 5, '5년': 4, '3년': 3, '2년': 2.5, '1년': 2 };

export function rankOf(period) {
  const p = String(period == null ? '' : period).replace(/\s+/g, '').replace(/이상|이내|미만|이하|정도/g, '');
  if (/^영구/.test(p)) return 9;
  if (/^준영구/.test(p)) return 8;
  const m = p.match(/^(\d{1,3})년/);
  if (m) return RANK[`${m[1]}년`] ?? Number(m[1]);
  const d = p.match(/^(\d{1,4})일/);
  if (d) return 1.5;
  const mo = p.match(/^(\d{1,3})개월/);
  if (mo) return 1.2 + Number(mo[1]) / 100;
  return null;
}

const perEq = (a, b) => String(a || '').replace(/\s+/g, '') === String(b || '').replace(/\s+/g, '');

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

// ── 3. 기관 기준표 ↔ 44종 법정 최소 대조 ─────────────────────────────────
export function compareMinimum(rowsIn) {
  const { MIN } = load();
  const out = [];
  for (const x of rowsIn) {
    const name = String(x.name || x['단위과제명'] || x.기록종류 || '').trim();
    const period = String(x.period || x['보존기간'] || '').trim();
    const desc = String(x.desc || x['단위과제 설명'] || '').trim();
    if (!name) continue;
    const pick = (text) => MIN.filter((m) => m.re && m.re.test(text) && !(m.skipre && m.skipre.test(text)));
    let hits = pick(name);
    let via = '기록 이름';
    if (!hits.length && desc) {
      hits = pick(desc);
      via = '업무 설명';
    }
    const best = hits.length ? hits.reduce((a, b) => ((rankOf(b.per) ?? 0) > (rankOf(a.per) ?? 0) ? b : a)) : null;
    const rMe = rankOf(period);
    let judge;
    if (!best) judge = '법정 최소 기준 없음 — 기관 자체 판단';
    else if (rMe == null) judge = '기간을 읽지 못함 — 영구·준영구·30년·10년·5년·3년·1년으로 적어 주세요';
    else if (rMe < (rankOf(best.per) ?? 0)) judge = '법정 최소 미달 — 기준표를 늘려야 함';
    else if (rMe === (rankOf(best.per) ?? 0)) judge = '법정 최소와 같음';
    else judge = '법정 최소보다 김 — 문제 없음';
    out.push({ name, period, judge, via, best, others: hits.filter((h) => h !== best).slice(0, 3), matches: hits.length });
  }
  return out;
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

// ── 6. 이관 일정 계산 (2027. 1. 1. 시행 시행령 + 2027. 4. 14. 시행 법률) ──
const LONG = ['영구', '준영구', '30년'];
const isNonElectronic = (form) => /비전자|종이|서면|비전/.test(String(form || ''));

const iso = (y, m, d) => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const SWITCH = '2027-01-01'; // 시행령(대통령령 제36607호) 시행일
const LAW_SWITCH = '2027-04-14'; // 법률 개정 시행일
const ENACT = '2026-08-25'; // 개정 시행령 시행일(부칙 제17조 기준일)

export function todayKST() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function transferSchedule({ end_year, form = '전자', retention = '5년', classified = false, org = '기록관', rule = 'auto', basis_date = '', moved_year = null, bichi_end = '' }) {
  const end = Number(end_year);
  if (!end || end < 1900 || end > 2100) return { error: 'end_year(종료·생산연도)에 1900~2100 사이 연도를 주세요.' };
  const today = basis_date ? String(basis_date).slice(0, 10) : todayKST();
  const r = rule === 'auto' ? (today >= SWITCH ? '2027' : 'current') : rule;
  const ne = isNonElectronic(form);
  const base = end + 1; // 기산일 = 종료된 다음 해 1월 1일 (시행령 제26조③)
  const notes = [];

  const curDue = iso(end + (ne ? 2 : 1), 12, 31);
  const newDue = iso(base, 12, 31);
  const curMax = iso(base + 9, 12, 31);
  const newMax = iso(base + (org === '미설치' ? 5 : 1), 12, 31);
  let due = r === '2027' ? newDue : curDue;
  let limit = r === '2027' ? newMax : curMax;
  const legacy16 = r === '2027' && ne && base <= 2027 && 2027 < base + 2;
  if (legacy16) {
    due = curDue;
    limit = curMax;
    notes.push(`2027. 1. 1. 당시 기산일부터 2년 범위로 보관 중이던 비전자기록물 — 종전 규정(기산일부터 2년, ${curDue}까지). 부칙 제16조①`);
  } else if (r === 'current' && ne && base <= 2027 && 2027 < base + 2) {
    notes.push(`2027. 1. 1.부터는 개정 시행령이 적용되지만, 이 철은 2027. 1. 1. 당시 기산일부터 2년 범위로 보관 중인 비전자기록물이어 종전 규정(기산일부터 2년, ${curDue}까지)을 쓸 수 있습니다 — 부칙 제16조①`);
  }
  let state;
  if (moved_year) state = `이관됨(${moved_year})`;
  else if (bichi_end) state = `비치기록물 — 비치 종료일 ${bichi_end} 다음 연도 중 기록관 이관(시행령 제31조⑥)`;
  else if (due < today) state = '기한 지남 — 이관하거나 연장 협의(별지 제1호의2)';
  else if (due.slice(0, 4) === today.slice(0, 4)) state = `${due.slice(0, 4)}년 이관 대상`;
  else state = `${due.slice(0, 4)}년 이관 예정`;

  const ret = String(retention || '').replace(/\s+/g, '');
  const isLong = LONG.some((k) => ret.startsWith(k));
  let permanent = null;
  if (isLong) {
    const legacy17 = end + 6 <= 2026 && (!moved_year || Number(moved_year) <= 2026);
    const ty = legacy17 ? end + 11 : end + 6;
    permanent = ty;
    if (legacy17) {
      notes.push(`개정 시행령(${ENACT}) 시행 당시 기산일부터 5년이 지난 30년 이상 기록물 — 종전 규정으로 영구 이관 연도 = 종료연도+11(${ty}). 부칙 제17조①. 그 전에 승인받은 연기는 그 일정(②)`);
    }
    if (!ret.startsWith('영구') && ty >= 2027) {
      notes.push(`법 제19조③ 개정(2026. 10. 13. 공포 · ${LAW_SWITCH} 시행): 영구기록물관리기관 이관 대상이 '보존기간 30년 이상'에서 '영구 분류 기록물 + 대통령령으로 정하는 기록물'로 바뀝니다. 30년·준영구는 개정 시행령(아직 미확인)에 따라 이관 여부가 정해지므로 그때 확인하세요`);
    }
    if (bichi_end && moved_year) permanent = Math.max(Number(moved_year) + 1, ty);
  }
  if (classified) {
    notes.push(`비밀기록물 — 영구 이관 연도는 부칙 제19조(제17조①과 같음)를 따릅니다. 보존기간 말일이 보호기간 말일보다 앞서지 않게 확인하세요(비밀기록물 관리 실무 지침)`);
  }
  if (org === '미설치') {
    notes.push(`기록관·특수기록관 미설치 기관 — 2027 규정은 '기산일부터 1년 안, 부득이하면 5년 범위 연장'(${newMax}까지). 2027. 4. 14.부터는 준기록관(법 제14조의2) 지정 여부를 먼저 확인하세요`);
  }
  if (r === '2027' && String(moved_year || '')) {
    notes.push('2027. 1. 1. 전에 종전 제32조③(10년 범위)으로 연장받은 철이면 종전 규정이 적용됩니다(부칙 제16조②) — 연장 승인 기록을 확인하세요');
  }
  if (/^10년|^5년|^3년|^1년|^2년|^20년/.test(ret)) {
    notes.push('30년 미만 보존기간 — 영구 이관 대상이 아닙니다. 기록관 보존기간이 끝나면 평가심의를 거쳐 폐기 또는 보존 재책정(공공기록물법 제27조·시행령 제41조)');
  }

  return {
    input: { end, form, retention, classified, org, rule: r, today },
    base: iso(base, 1, 1),
    office: { current: curDue, next: newDue, currentMax: curMax, nextMax: newMax, applied: due, limit, state },
    permanent: { target: isLong, year: permanent },
    notes,
  };
}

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
