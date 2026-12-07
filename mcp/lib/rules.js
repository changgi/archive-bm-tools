// 보존기간 순위·법정 최소 대조 — 순수 규칙(자료를 읽지 않는다).
//   Node(MCP 서버·빌드)와 브라우저(소개 페이지 1클릭 체험)가 같은 코드를 쓴다.
//   import 문이 없다 — 페이지에는 이 파일 본문을 그대로 넣어 돌린다(make.py).

// ── 보존기간 순위 (기준표 대조용) ─────────────────────────────────────────
//   한 척도로 줄을 세운다 — 영구 > 준영구 > 연수(숫자 그대로) > 월 > 일 > 시.
//   예전에는 영구=9·준영구=8·30년=7인데 40년=40·25년=25가 되어 40년·25년이 영구보다
//   위로 올라갔다(요약표 정렬이 [40년, 25년, 영구], 6개월이 1년보다 김). 그래서 연수는
//   연수 그대로 쓰고 영구·준영구는 그 위의 자리로 둔다.
export const RANK = { 영구: 1e6, 준영구: 1e5, '30년': 30, '20년': 20, '10년': 10, '5년': 5, '3년': 3, '2년': 2, '1년': 1 };

export function rankOf(period) {
  const raw = String(period == null ? '' : period).replace(/\s+/g, '');
  const p = raw.replace(/이상|이내|이하|정도|까지/g, '');
  if (/^영구/.test(p)) return RANK.영구;
  if (/^준영구/.test(p)) return RANK.준영구;
  // '1년 미만'은 1년보다 짧다 — 같은 자리로 보지 않는다
  const under = /미만/.test(raw) ? 0.1 : 0;
  const m = p.match(/^(\d{1,3})년/);
  if (m) return Math.max(0, (RANK[`${m[1]}년`] ?? Number(m[1])) - under);
  const mo = p.match(/^(\d{1,3})개월/);
  if (mo) return Number(mo[1]) / 12;
  const d = p.match(/^(\d{1,4})일/);
  if (d) return Number(d[1]) / 365;
  const h = p.match(/^(\d{1,4})시/);
  if (h) return Number(h[1]) / 8766;
  return null;
}

// 정규식은 처음 쓸 때 한 번만 만든다(자료 행이 그대로 들어와도 같게 동작).
const RE_CACHE = new WeakMap();
function pickRe(m, key) {
  let c = RE_CACHE.get(m);
  if (!c) {
    c = {};
    RE_CACHE.set(m, c);
  }
  if (!(key in c)) {
    const pattern = key === 'word' ? m.word : m.skip;
    let re = key === 'word' ? m.re : m.skipre;
    if (!re && pattern) {
      try {
        re = new RegExp(pattern);
      } catch {
        re = null; // 읽지 못하는 정규식은 그 규칙을 낱말 비교 없이 건너뛴다
      }
    }
    c[key] = re || null;
  }
  return c[key];
}

// ── 기관 기준표 ↔ 법정 최소 대조 ─────────────────────────────────────────
//   minima: 법정 최소 기준 행들({ word, skip, law, art, per, what, bas, who, note, eff … }).
//   이름에서 먼저 찾고, 없으면 업무 설명에서 찾는다. 가장 긴(순위 높은) 기준을 근거로 삼는다.
export function compareMinimum(rowsIn, minima) {
  const MIN = Array.isArray(minima) ? minima : [];
  const out = [];
  for (const x of rowsIn) {
    const name = String(x.name || x['단위과제명'] || x.기록종류 || '').trim();
    const period = String(x.period || x['보존기간'] || '').trim();
    const desc = String(x.desc || x['단위과제 설명'] || '').trim();
    if (!name) continue;
    const pick = (text) => MIN.filter((m) => {
      const re = pickRe(m, 'word');
      const skipre = pickRe(m, 'skip');
      return re && re.test(text) && !(skipre && skipre.test(text));
    });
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
