// A4 1장 보존기간·처분 요약 브리핑 — 기록물관리 담당자가 지금 고른 조건(기관유형·생산연도·검색어·
//   보존기간·처분구분)으로 걸러진 「기관공통 단위과제 준칙」 행의 판정 결과를 결재·공유용 한 장으로 묶는다.
//   판정은 여기서 다시 하지 않는다 — batch.js judgeRow(또는 matrix.js disposeMatrix)가 이미 낸
//   disp·dispYear·check를 받아 세고, 보존기간 분포·처분 요약·도래 연도·대표 과제만 정리한다.
//   문서는 KO/EN 두 벌이고, 브라우저 안에서만 만든다(서버 전송 0바이트). import 문은 빌드 때 걷어 내고
//   페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   입력 행은 두 모양을 모두 받는다.
//     · 준칙 CSV 행 배열 — [0]기관유형 [1]구분 [2]분류번호 [3]소기능 [4]단위과제명 [5]보존기간 …
//       (페이지가 disposeMatrix로 판정해 r.disp · r.dispYear · r.dispCheck를 붙여 둔 그 행)
//     · judgeRow/judgeBatch가 낸 객체 — name·retention·disposition·actionYear·check …
//
//   한 장에 담는 것: 조건 · 보존기간 분포 · 처분 요약(이관·평가심의·보류) · 도래 연도 · 대표 과제 ·
//   확인할 것 · 법령 근거 · 결재란. 종이에 넘치지 않도록 표는 6~8열, 대표 과제는 6행까지만 싣는다.

export const BRIEF_PERIODS = ['영구', '준영구', '30년', '10년', '5년', '3년', '1년'];
export const BRIEF_PERIOD_EN = { 영구: 'Permanent', 준영구: 'Semi-perm.', '30년': '30 yrs', '10년': '10 yrs', '5년': '5 yrs', '3년': '3 yrs', '1년': '1 yr', 기타: 'Other' };
export const BRIEF_DISPOSITIONS = [['transfer', '이관', 'Transfer'], ['expire', '평가심의', 'Appraisal'], ['hold', '보류', 'On hold']];
export const BRIEF_TYPE_EN = {
  '중앙행정기관': 'Central government', '지방자치단체': 'Local government', '공공기관': 'Public institution',
  '교육(행정)기관': 'Education office', '대학': 'University', '학교': 'School',
};
// 대표 과제를 고를 때 쓰는 보존기간 순위 — 긴 기간을 먼저 보여 준다(짧은 기간은 수가 많아 표를 덮는다).
//   기준 기간 7종 밖(20년·25년·40년…)도 같은 척도로 줄을 세운다 — 예전에는 표에 없는 기간이 0으로
//   떨어져 1년짜리보다 뒤로 밀렸다.
const BRIEF_RANK = { 영구: 1e6, 준영구: 1e5, '30년': 30, '20년': 20, '10년': 10, '5년': 5, '3년': 3, '1년': 1 };
const briefRank = (per) => {
  const p = String(per == null ? '' : per);
  if (Object.prototype.hasOwnProperty.call(BRIEF_RANK, p)) return BRIEF_RANK[p];
  const m = p.match(/(\d{1,3})\s*년/);
  return m ? Number(m[1]) : 0;
};
// 법령 근거 — 화면·문서가 같은 문장을 쓴다(trend.js의 6장 가운데 브리핑에 필요한 넷).
export const BRIEF_LAWS = [
  { law: '공공기록물법', art: '제19조③', en: 'Public Records Act Art. 19③', text: '영구기록물관리기관으로 이관하는 기록물의 범위와 이관 시기는 대통령령으로 정한다.', enText: 'The scope and timing of transfers to a permanent records repository are set by Presidential Decree.' },
  { law: '공공기록물법', art: '제27조①', en: 'Public Records Act Art. 27①', text: '보존기간이 경과한 기록물은 대통령령으로 정하는 절차와 방법에 따라 평가하여 폐기 또는 보존기간 재책정을 결정한다.', enText: 'Records whose retention period has ended are appraised and then disposed of or re-scheduled under Presidential Decree.' },
  { law: '공공기록물법 시행령', art: '제26조③', en: 'Enforcement Decree Art. 26③', text: '처리과는 보존기간이 끝난 기록물을 기산일부터 정해진 기한 안에 기록관으로 이관한다.', enText: 'The creating office transfers records whose retention has ended to the records center within the prescribed period.' },
  { law: '공공기록물법 시행령', art: '제43조①', en: 'Enforcement Decree Art. 43①', text: '기록관은 보존기간이 경과한 기록물의 평가심의회 심의를 거쳐 폐기 또는 보존기간 재책정을 결정한다.', enText: 'The records center decides disposal or re-scheduling through the appraisal committee.' },
];

// ── 값 읽기 — 배열(CSV 행)과 객체(판정 결과)를 같이 받는다 ────────────────
const bPick = (row, keys, idx) => {
  // 배열(CSV 행)에 페이지가 붙인 속성(r.disp·r.dispYear…)을 먼저 본다 — 없으면 열 번호.
  for (const k of keys) {
    const v = row && row[k];
    if (v != null && v !== '') return v;
  }
  if (Array.isArray(row)) return idx == null ? '' : String(row[idx] == null ? '' : row[idx]);
  return '';
};
const bName = (r) => String(bPick(r, ['name', '단위과제명'], 4) || '').trim();
const bCode = (r) => String(bPick(r, ['code', '분류번호'], 2) || '').trim();
const bType = (r) => String(bPick(r, ['type', '기관유형'], 0) || '').trim();
const bCat = (r) => String(bPick(r, ['category', '구분'], 1) || '').trim();
const bPer = (r) => String(bPick(r, ['retention', 'period', '보존기간'], 5) || '').trim();
const bDisp = (r) => String(bPick(r, ['disposition', 'disp', '판정']) || '').trim();
const bCheck = (r) => String(bPick(r, ['check', 'dispCheck']) || '').trim();
const bYear = (r) => {
  const v = bPick(r, ['actionYear', 'dispYear', '판정연도']);
  const n = Number(String(v == null ? '' : v).replace(/[^\d]/g, ''));
  return Number.isFinite(n) && n >= 1900 && n <= 2100 ? n : null;
};

const bPct1 = (n, total) => (total ? Math.round((n / total) * 1000) / 10 : 0);
const bEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const bFmt = (n) => String(Number(n) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// ── 요약 — 걸러진 행을 세기만 한다(판정하지 않는다) ──────────────────────
//   opts: {org, year, q, per, disp, sourceTotal, today, lawDate, lang}
export function briefBuild(rowsIn, opts = {}) {
  const rows = Array.isArray(rowsIn) ? rowsIn.filter((r) => r != null) : [];
  const total = rows.length;
  const periods = BRIEF_PERIODS.map((p) => ({ per: p, n: 0 }));
  let other = 0;
  const disp = { transfer: 0, expire: 0, hold: 0, other: 0 };
  const years = { min: null, max: null, undated: 0, peak: { year: null, n: 0 } };
  const flags = { legalMiss: 0, unreadable: 0, confirm: 0, secret: 0, overdue: 0 };
  const yearCount = new Map();
  const dispYears = { transfer: [], expire: [], hold: [] };
  const picks = [];

  for (const r of rows) {
    const per = bPer(r);
    const hit = periods.find((x) => x.per === per);
    if (hit) hit.n += 1; else other += 1;

    const d = bDisp(r);
    if (d === '이관') disp.transfer += 1;
    else if (d === '평가심의') disp.expire += 1;
    else if (d === '보류') disp.hold += 1;
    else disp.other += 1;

    const check = bCheck(r);
    if (check === '법정 최소 미달') flags.legalMiss += 1;
    if (check === '개정 시행령 확인') flags.confirm += 1;
    if (check === '비밀기록물') flags.secret += 1;
    if (check === '처리과 기한 지남' || r.overdue === true) flags.overdue += 1;
    if (!hit && !per) flags.unreadable += 1;

    const y = bYear(r);
    if (y) {
      if (years.min == null || y < years.min) years.min = y;
      if (years.max == null || y > years.max) years.max = y;
      yearCount.set(y, (yearCount.get(y) || 0) + 1);
      if (dispYears[d === '이관' ? 'transfer' : d === '평가심의' ? 'expire' : d === '보류' ? 'hold' : 'hold']) {
        if (d === '이관' || d === '평가심의' || d === '보류') dispYears[d === '이관' ? 'transfer' : d === '평가심의' ? 'expire' : 'hold'].push(y);
      }
    } else if (d === '보류') years.undated += 1;

    picks.push({ code: bCode(r), name: bName(r), per, disp: d, year: y, type: bType(r), category: bCat(r) });
  }
  for (const [year, n] of yearCount) {
    if (n > years.peak.n) { years.peak.year = year; years.peak.n = n; }
  }
  for (const [k, list] of Object.entries(dispYears)) {
    if (list.length) { dispYears[k] = [Math.min(...list), Math.max(...list)]; } else dispYears[k] = null;
  }

  // 대표 과제 — 보존기간이 긴 순(영구 → 1년), 같은 기간이면 도래가 빠른 순. 6행까지만 싣는다.
  //   도래 연도만으로 줄 세우면 1년짜리 짧은 과제가 여섯 줄을 다 차지해 결재자가 볼 것이 사라진다.
  picks.sort((a, b) => {
    const ar = briefRank(a.per), br = briefRank(b.per);
    if (ar !== br) return br - ar;
    const ay = a.year == null ? 9999 : a.year, by = b.year == null ? 9999 : b.year;
    if (ay !== by) return ay - by;
    return String(a.name).localeCompare(String(b.name), 'ko');
  });

  const pct = (n) => bPct1(n, total);
  return {
    lang: opts.lang === 'en' ? 'en' : 'ko',
    cond: {
      org: String(opts.org || '').trim(),
      year: Number(opts.year) || null,
      q: String(opts.q || '').trim(),
      per: String(opts.per || '').trim(),
      disp: String(opts.disp || '').trim(),
    },
    sourceTotal: Number(opts.sourceTotal) || null,
    today: String(opts.today || ''),
    lawDate: String(opts.lawDate || '2026-11-21'),
    total,
    periods: periods.map((x) => ({ ...x, pct: pct(x.n) })),
    other: { n: other, pct: pct(other) },
    disp: { ...disp, transferPct: pct(disp.transfer), expirePct: pct(disp.expire), holdPct: pct(disp.hold), otherPct: pct(disp.other) },
    dispYears,
    years,
    flags,
    top: picks.slice(0, 6),
    topMore: Math.max(0, picks.length - 6),
  };
}

// ── 문서 — A4 한 장(Word·한글에서 여는 HTML .doc) ─────────────────────────
const bTypeLabel = (v, lang) => (lang === 'en' ? (BRIEF_TYPE_EN[v] || v || 'All 6 types') : (v || '전체 6종'));
const bPerLabel = (v, lang) => (lang === 'en' ? (BRIEF_PERIOD_EN[v] || v) : v);
const bDispLabel = (v, lang) => {
  if (!v) return lang === 'en' ? 'All' : '전체';
  if (lang === 'en') return v === '이관' ? 'Transfer' : v === '평가심의' ? 'Appraisal' : v === '보류' ? 'On hold' : v;
  return v === '평가심의' ? '폐기(평가심의)' : v;
};
const bYearSpan = (span, lang) => {
  if (!span) return '—';
  if (span[0] === span[1]) return lang === 'en' ? `${span[0]}` : `${span[0]}년`;
  return lang === 'en' ? `${span[0]}–${span[1]}` : `${span[0]}~${span[1]}년`;
};

export function briefDocHTML(sumIn, opts = {}) {
  const b = sumIn && Array.isArray(sumIn.periods) ? sumIn : briefBuild(sumIn, opts);
  const lang = (opts.lang || b.lang) === 'en' ? 'en' : 'ko';
  const ko = lang === 'ko';
  const no = opts.no || opts.docNo || (ko ? `보존처분-${(b.today || '').replace(/-/g, '') || '2026'}-1` : `RET-DISP-${(b.today || '').replace(/-/g, '') || '2026'}-1`);
  const orgName = opts.orgName || '○○기관';
  const dept = opts.dept || (ko ? '기록관' : 'Records Center');
  const writer = opts.writer || (ko ? '기록관리 담당자' : 'Records Manager');
  const date = opts.date || b.today || '';
  const version = opts.version || '';

  const t = (koText, enText) => (ko ? koText : enText);
  const c = b.cond;
  const qShown = c.q ? (c.q.length > 46 ? `${c.q.slice(0, 46)}…` : c.q) : '';
  const crit = [qShown ? `${t('낱말', 'Keyword')} “${qShown}”` : '', c.per ? `${t('보존기간', 'Retention')} ${bPerLabel(c.per, lang)}` : '', c.disp ? `${t('처분', 'Disposition')} ${bDispLabel(c.disp, lang)}` : '']
    .filter(Boolean).join(' · ') || t('전체 (조건 없음)', 'All rows (no filter)');
  const sample = b.sourceTotal && b.sourceTotal !== b.total
    ? t(`${bFmt(b.total)}행 / 전체 ${bFmt(b.sourceTotal)}행`, `${bFmt(b.total)} of ${bFmt(b.sourceTotal)} rows`)
    : t(`${bFmt(b.total)}행`, `${bFmt(b.total)} rows`);

  const info = `<table class="info"><tbody>
<tr><th>${t('기관유형', 'Institution type')}</th><td>${bEsc(bTypeLabel(c.org, lang))}</td><th>${t('생산연도', 'Production year')}</th><td>${c.year ? `${c.year}${ko ? '년' : ''}` : '—'}</td></tr>
<tr><th>${t('검색 조건', 'Search criteria')}</th><td colspan="3" class="wrap">${bEsc(crit)}</td></tr>
<tr><th>${t('표본', 'Sample')}</th><td>${bEsc(sample)}</td><th>${t('판정 기준일', 'As of')}</th><td>${bEsc(date || b.today)}</td></tr>
</tbody></table>`;

  // 1. 보존기간 분포 — 7종(+기타)을 한 줄에. 0도 그대로 적는다(빠진 기간이 없다는 뜻).
  const pcols = b.periods.map((x) => `<th>${bEsc(ko ? x.per : BRIEF_PERIOD_EN[x.per] || x.per)}</th>`).join('')
    + (b.other.n ? `<th>${t('기타', 'Other')}</th>` : '');
  const pnums = b.periods.map((x) => `<td class="c">${bFmt(x.n)}</td>`).join('') + (b.other.n ? `<td class="c">${bFmt(b.other.n)}</td>` : '');
  const ppcts = b.periods.map((x) => `<td class="c">${x.pct}%</td>`).join('') + (b.other.n ? `<td class="c">${b.other.pct}%</td>` : '');
  const dist = `<table class="dist"><thead><tr><th>${t('보존기간', 'Retention')}</th>${pcols}<th>${t('계', 'Total')}</th></tr></thead>
<tbody><tr><th>${t('건수', 'Rows')}</th>${pnums}<td class="c"><b>${bFmt(b.total)}</b></td></tr>
<tr><th>${t('비율', 'Share')}</th>${ppcts}<td class="c"><b>${b.total ? '100%' : '0%'}</b></td></tr></tbody></table>`;

  // 2. 처분 요약 — 이관·평가심의·보류 건수·비율과 도래 연도.
  const drow = (kind, labelKo, labelEn, n, p, span, extra) => `<tr><th>${ko ? labelKo : labelEn}</th><td class="c"><b>${bFmt(n)}</b></td><td class="c">${p}%</td><td class="c">${bEsc(span || '—')}</td><td class="c">${bEsc(extra || '—')}</td></tr>`;
  const dsum = `<table class="dsum"><thead><tr><th>${t('처분', 'Disposition')}</th><th>${t('건수', 'Rows')}</th><th>${t('비율', 'Share')}</th><th>${t('도래 연도', 'Due years')}</th><th>${t('비고', 'Note')}</th></tr></thead><tbody>
${drow('transfer', '이관', 'Transfer', b.disp.transfer, b.disp.transferPct, bYearSpan(b.dispYears.transfer, lang), '')}
${drow('expire', '평가심의(폐기)', 'Appraisal (disposal)', b.disp.expire, b.disp.expirePct, bYearSpan(b.dispYears.expire, lang), '')}
${drow('hold', '보류', 'On hold', b.disp.hold, b.disp.holdPct, b.disp.hold ? (b.dispYears.hold ? bYearSpan(b.dispYears.hold, lang) : t('연도 미정', 'Undated')) : '—', [b.flags.legalMiss ? t(`법정 최소 미달 ${bFmt(b.flags.legalMiss)}`, `below legal minimum ${bFmt(b.flags.legalMiss)}`) : '', b.flags.confirm ? t(`개정 시행령 확인 ${bFmt(b.flags.confirm)}`, `pending decree ${bFmt(b.flags.confirm)}`) : ''].filter(Boolean).join(' · '))}
<tr class="tot"><th>${t('계', 'Total')}</th><td class="c">${bFmt(b.total)}</td><td class="c">${b.total ? '100%' : '0%'}</td><td class="c" colspan="2">${b.years.min ? t(`${bYearSpan([b.years.min, b.years.max], 'ko')} · 가장 몰리는 해 ${b.years.peak.year}년 ${bFmt(b.years.peak.n)}건`, `${bYearSpan([b.years.min, b.years.max], 'en')} · busiest ${b.years.peak.year} (${bFmt(b.years.peak.n)})`) : t('도래 연도 없음', 'No due year')}</td></tr>
</tbody></table>`;

  // 3. 대표 과제 — 6행. 없으면 한 줄로 정직하게 적는다.
  const top = b.top.length
    ? `<table class="top"><thead><tr><th>${t('분류번호', 'Code')}</th><th>${t('단위과제', 'Unit task')}</th><th>${t('보존기간', 'Retention')}</th><th>${t('판정', 'Disposition')}</th><th>${t('도래', 'Due')}</th></tr></thead><tbody>
${b.top.map((r) => `<tr><td class="c mono">${bEsc(r.code || '—')}</td><td class="wrap">${bEsc(r.name || '—')}</td><td class="c">${bEsc(bPerLabel(r.per, lang))}</td><td class="c">${bEsc(bDispLabel(r.disp, lang))}</td><td class="c">${r.year ? `${r.year}` : t('미정', 'n/a')}</td></tr>`).join('')}
</tbody></table>${b.topMore ? `<p class="small">${t(`외 ${bFmt(b.topMore)}건은 조건 그대로 6번 탭 표와 CSV에 있습니다.`, `${bFmt(b.topMore)} more rows are in the demo table and CSV under the same filter.`)}</p>` : ''}`
    : `<p>${t('지금 조건에 맞는 단위과제가 없습니다 — 검색어·기관유형·보존기간을 풀고 다시 내려받으세요.', 'No unit task matches the current filter — clear a condition and download again.')}</p>`;

  // 4. 확인할 것 — 깃발이 선 것만. 없으면 짧은 안내 한 줄.
  const notes = [];
  if (b.total) {
    notes.push(t(`표본 ${bFmt(b.total)}행 가운데 이관 ${bFmt(b.disp.transfer)} · 평가심의 ${bFmt(b.disp.expire)} · 보류 ${bFmt(b.disp.hold)}건입니다. ‘평가심의’는 보존기간 만료로 평가심의에 가는 건(폐기 또는 재책정)입니다.`,
      `Of ${bFmt(b.total)} rows: ${bFmt(b.disp.transfer)} transfer, ${bFmt(b.disp.expire)} appraisal, ${bFmt(b.disp.hold)} on hold. “Appraisal” means retention has ended and the row goes to appraisal (disposal or re-scheduling).`));
  }
  if (b.flags.legalMiss) notes.push(t(`법정 최소 미달 ${bFmt(b.flags.legalMiss)}건 — 기관 기록관리기준표를 법정 기간 이상으로 먼저 고친 뒤 다시 판정합니다.`,
    `${bFmt(b.flags.legalMiss)} rows are below the legal minimum — amend the retention schedule first, then judge again.`));
  if (b.flags.unreadable) notes.push(t(`보존기간을 읽지 못한 행 ${bFmt(b.flags.unreadable)}건 — 영구·준영구·30년·10년·5년·3년·1년으로 기준표를 정리합니다.`,
    `${bFmt(b.flags.unreadable)} rows have no readable retention — set one of the seven periods.`));
  if (b.flags.confirm) notes.push(t(`개정 시행령 확인이 필요한 보류 ${bFmt(b.flags.confirm)}건 — 2027. 4. 14. 시행 법 제19조③의 개정 시행령을 확인한 뒤 확정합니다.`,
    `${bFmt(b.flags.confirm)} transfers await the amended decree (Act Art. 19③, effective 2027-04-14).`));
  if (b.years.undated) notes.push(t(`처분 연도를 읽지 못한 보류 ${bFmt(b.years.undated)}건 — 연도를 확정하기 전에는 계획에 넣지 않습니다.`,
    `${bFmt(b.years.undated)} held rows have no due year — do not put them in the plan before the year is fixed.`));
  notes.push(t('이 브리핑은 「기관공통 단위과제 준칙」 과제를 그 조건의 표본으로 놓고 센 추정입니다 — 실제 보유량·처분 실적과 다를 수 있으니 기관 기록관리기준표와 보유현황으로 다시 대조하세요.',
    'This brief estimates the common unit-task standard under the selected filter — it can differ from actual holdings and disposition records; verify against your own retention schedule and holdings.'));
  notes.push(t('준칙은 후보이지 지정이 아닙니다 — 단위과제 지정·보존기간 책정은 처리과와 기록관이 하고, 처분·이관 집행과 심의회 의결은 담당자와 심의회가 합니다.',
    'The standard lists candidates, not designations — the creating office and records center decide retention, and the records manager and appraisal committee decide disposal and transfer.'));

  const laws = BRIEF_LAWS.map((x, i) => `<p class="law">${i + 1}. ${bEsc(ko ? `${x.law} ${x.art}` : `${x.en}`)} — ${bEsc(ko ? x.text : x.enText)}</p>`).join('');

  const title = t('기록물 보존기간·처분 요약 브리핑', 'Records Retention &amp; Disposition Brief');
  const sub = t('결재·공유용 A4 1장 요약', 'One-page summary for approval and sharing');
  const signRows = ko
    ? `<tr><td>작성</td><td>${bEsc(dept)} 담당</td><td>${bEsc(writer)}</td><td></td><td></td></tr>
<tr><td>검토</td><td>기록관장</td><td></td><td></td><td></td></tr>
<tr><td>결재</td><td>기관장</td><td></td><td></td><td></td></tr>`
    : `<tr><td>Prepared</td><td>${bEsc(dept)}</td><td>${bEsc(writer)}</td><td></td><td></td></tr>
<tr><td>Reviewed</td><td>Head of Records</td><td></td><td></td><td></td></tr>
<tr><td>Approved</td><td>Head of Agency</td><td></td><td></td><td></td></tr>`;

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="${lang}">
<head>
<meta charset="utf-8">
<title>${title} ${bEsc(no)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page{size:A4;margin:13mm 13mm 11mm 13mm}
body{font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:8.6pt;line-height:1.34;color:#111;margin:0}
h1{font-size:15pt;text-align:center;letter-spacing:.04em;margin:0 0 1pt;font-weight:700}
.sub2{text-align:center;font-size:8.4pt;color:#333;margin:0 0 6pt}
.org{font-size:9.4pt;font-weight:700;text-align:right;margin:0 0 3pt;max-width:100%;overflow-wrap:anywhere;line-height:1.25}
h2{font-size:9.4pt;margin:5.5pt 0 2.5pt;padding-bottom:1pt;border-bottom:.8pt solid #444;page-break-after:avoid}
p{margin:0 0 2pt}
table{border-collapse:collapse;width:100%;margin:2pt 0 4pt;page-break-inside:avoid}
th,td{border:.5pt solid #777;padding:2pt 3pt;font-size:8.1pt;vertical-align:middle;word-break:keep-all}
th{background:#eee;font-weight:700;text-align:center;white-space:nowrap}
td.c{text-align:center;white-space:nowrap}
td.wrap{word-break:break-all}
table.info th{width:21mm;text-align:left;white-space:nowrap}
table.info td{font-weight:600}
table.info td.wrap{font-weight:400}
table.dist th:first-child,table.dist td:first-child{width:16mm;text-align:left;background:#eee;white-space:nowrap}
table.dsum th:first-child,table.dsum td:first-child{width:26mm;text-align:left;background:#eee;white-space:nowrap}
table.dsum th:nth-child(2),table.dsum th:nth-child(3){width:16mm}
table.top th:first-child{width:19mm}
table.top th:nth-child(3){width:17mm}
table.top th:nth-child(4){width:21mm}
table.top th:nth-child(5){width:14mm}
.mono{font-family:Consolas,'Courier New',monospace;font-size:7.6pt}
tr.tot th,tr.tot td{background:#f2f2f2;font-weight:700}
p.law{font-size:7.7pt;color:#222;margin:0 0 1.2pt;text-indent:-8pt;padding-left:8pt;line-height:1.3}
.small{font-size:7.6pt;color:#555;line-height:1.3}
table.sign th,table.sign td{height:8.4mm}
table.sign td{text-align:center}
.foot{margin-top:4pt;border-top:.5pt solid #999;padding-top:2.5pt}
</style>
</head>
<body>
<p class="org">${bEsc(orgName)}</p>
<h1>${title}</h1>
<p class="sub2">${bEsc(no)} · ${bEsc(dept)} · ${bEsc(date || b.today)} · ${sub}</p>
${info}
<h2>1. ${t('보존기간 분포', 'Retention distribution')}</h2>
${dist}
<h2>2. ${t('처분 요약 — 이관·평가심의·보류', 'Disposition summary — transfer, appraisal, hold')}</h2>
${dsum}
<h2>3. ${t('대표 과제 — 보존기간이 긴 순', 'Key unit tasks — longest retention first')}</h2>
${top}
<h2>4. ${t('확인할 것', 'Points to check')}</h2>
${notes.map((n) => `<p class="small">○ ${bEsc(n)}</p>`).join('\n')}
<h2>5. ${t('법령 근거', 'Legal basis')}</h2>
${laws}
<h2>6. ${t('결재란', 'Approval')}</h2>
<table class="sign">
<thead><tr><th style="width:17mm">${t('구분', 'Stage')}</th><th style="width:36mm">${t('직위', 'Position')}</th><th style="width:38mm">${t('성명', 'Name')}</th><th>${t('서명', 'Signature')}</th><th style="width:26mm">${t('일자', 'Date')}</th></tr></thead>
<tbody>${signRows}</tbody>
</table>
<div class="foot">
<p class="small">${t(`산출 도구: archive-bm-tools records-skills${version ? ' ' + bEsc(version) : ''} · 판정 엔진 mcp/lib/batch.js judgeRow · 브리핑 mcp/lib/brief.js · 법령 기준일 ${bEsc(b.lawDate)} · 이 문서는 브라우저 안에서만 만들어졌습니다(외부 전송 0바이트).`,
    `Generated by archive-bm-tools records-skills${version ? ' ' + bEsc(version) : ''} · judge engine mcp/lib/batch.js judgeRow · brief mcp/lib/brief.js · legal basis ${bEsc(b.lawDate)} · built inside the browser only (0 bytes sent).`)}</p>
</div>
</body>
</html>`;
}

export function briefFileName(bIn, opts = {}) {
  const b = bIn || {};
  const lang = (opts.lang || b.lang) === 'en' ? 'en' : 'ko';
  const day = String(opts.date || b.today || '').replace(/-/g, '') || '2026';
  const org = (opts.org || b.cond && b.cond.org) ? String(opts.org || b.cond.org).replace(/[\\/:*?"<>|]/g, '') : '전체';
  const n = Number(b.total) || 0;
  return lang === 'en'
    ? `Records_Retention_Disposition_Brief_${day}_${n}rows.doc`
    : `기록물_보존기간_처분요약브리핑_${day}_${org}_${n}건.doc`;
}
