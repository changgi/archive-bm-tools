// 기록물평가심의회 심의안건서(.doc) — 고른 철(행)을 법 제27조·시행령 제43조 절차의 안건서 한 장으로 묶는다.
//   판정은 batch.js judgeRow가 이미 낸 것을 그대로 받는다(여기서 다시 판정하지 않는다).
//   그래서 화면의 「판정」 칸과 안건서의 「시스템 판정 의견」 칸이 어긋날 수 없다.
//   import 문은 빌드 때 걷어 내고 페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   지키는 선
//     · 검토 의견·의결·서명 칸은 비워 둔다 — AI가 폐기·보류를 채우지 않는다(disposal-dossier 규칙).
//     · 폐기·이관 집행은 하지 않는다. 의결 뒤 담당자가 기록관리시스템에서 한다.
//     · 브라우저 안에서만 만든다(서버 전송 0바이트).
//
//   근거(2026-12-05 확인, 국가법령정보센터)
//     법 제27조①        기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거친다
//     법 제27조의2①     공공기관의 장은 보존 중인 기록물의 평가·폐기를 위하여 민간 전문가를 포함한 평가심의회를 구성·운영한다
//     시행령 제43조①    생산부서 의견조회 → 전문요원 심사 → 평가심의회 심의 → 보존기간 재책정·폐기·보류
//     시행령 제43조⑤    위원은 5명 이내, 민간 전문가 2명 이상 포함
//     시행령 제26조      보존기간 기산일 = 처리가 완결된 날이 속하는 다음 연도의 1월 1일
import { parsePeriod, expiryOf } from './batch.js';

// 안건 구분 — 판정 세 가지를 심의회가 다루는 세 가지로 옮긴다.
export const AGENDA_KINDS = [
  ['expire', '폐기·재책정'],
  ['transfer', '이관'],
  ['hold', '보류·확인'],
];

export const AGENDA_OPINION = {
  expire: '보존기간 만료 — 폐기 또는 보존기간 재책정',
  transfer: '영구기록물관리기관 이관 대상',
  hold: '확인 후 확정(보류)',
};

export function agendaKind(row) {
  const r = row || {};
  if (r.disposition === '이관') return 'transfer';
  if (r.disposition === '평가심의') return 'expire';
  return 'hold';
}

const agEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 작성 일시 — KST(UTC+9) 벽시계. todayKST는 날짜만 주므로 시·분까지 따로 만든다.
export function agNow() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
}

// 안건 번호 — 제2026-1호(해마다 1번부터). 담당자가 문서에서 고칠 수 있다.
export function agNo(dateKST, seq) {
  const y = String(dateKST || agNow()).slice(0, 4);
  const n = Math.max(1, Math.trunc(Number(seq)) || 1);
  return `제${y}-${n}호`;
}

// 기산일 — 처리가 완결된 날(end_year)이 속하는 다음 연도 1월 1일(시행령 제26조)
const agStart = (endYear) => {
  const y = Number(endYear);
  return Number.isFinite(y) && y ? `${y + 1}-01-01` : '';
};

// 만료·도래 예정 — 평가심의는 만료일, 이관은 이관 연도, 보류는 확인 뒤 정한다.
const agDue = (row, kind) => {
  const r = row || {};
  if (kind === 'expire') {
    const exp = r.end_year ? expiryOf(r.end_year, r.retention) : null;
    return exp ? exp.date : (r.actionYear ? `${r.actionYear}년` : '—');
  }
  if (kind === 'transfer') return r.actionYear ? `${r.actionYear}년` : '—';
  return r.actionYear ? `${r.actionYear}년(확인 후)` : '—';
};

// 법령 근거 — 항마다 붙는 근거는 판정이 이미 계산한 법정 최소 대조(legal)를 그대로 쓴다.
const agLaw = (row, kind) => {
  const r = row || {};
  const legal = r.legal && r.legal.law
    ? `${r.legal.kind === '미달' ? '법정 최소 ' : ''}${r.legal.per ? `${r.legal.per} ` : ''}${r.legal.law}${r.legal.art ? ` ${r.legal.art}` : ''}`
    : '';
  if (kind === 'transfer') return ['법 제19조', legal].filter(Boolean).join(' · ');
  if (kind === 'expire') return ['법 제27조①·시행령 제43조①', legal].filter(Boolean).join(' · ');
  return ['시행령 제43조①(확인 후 확정)', legal].filter(Boolean).join(' · ');
};

export function agItems(rowsIn) {
  const list = Array.isArray(rowsIn) ? rowsIn : [];
  return list.map((row, k) => {
    const kind = agendaKind(row);
    const p = parsePeriod(row.retention);
    return {
      no: k + 1,
      kind,
      name: String(row.name || '').trim() || '(이름 없음)',
      retention: String(row.retention || ''),
      start: agStart(row.end_year),
      due: agDue(row, kind),
      opinion: AGENDA_OPINION[kind],
      check: String(row.check || ''),
      law: agLaw(row, kind),
      basis: String(row.basis || ''),
      semiyearly: !!p && p.kind === '준영구',
      overdue: !!row.overdue,
    };
  });
}

export function agCounts(itemsIn) {
  const items = Array.isArray(itemsIn) ? itemsIn : [];
  const c = { 계: items.length, 폐기: 0, 이관: 0, 보류: 0 };
  for (const it of items) {
    if (it.kind === 'expire') c.폐기 += 1;
    else if (it.kind === 'transfer') c.이관 += 1;
    else c.보류 += 1;
  }
  return c;
}

// ── 안건서 한 부 ─────────────────────────────────────────────────────────
//   rows: 판정이 끝난 행(judgeRow 결과) · opts: 문서 정보
export function buildAgenda(rowsIn, opts = {}) {
  const items = agItems(rowsIn);
  const counts = agCounts(items);
  return {
    no: String(opts.no || '').trim() || agNo(opts.now || agNow(), 1),
    org: String(opts.org || '').trim() || '○○기관',
    now: String(opts.now || agNow()),
    meet: String(opts.meet || '').trim(),
    place: String(opts.place || '').trim(),
    writer: String(opts.writer || '').trim() || '기록관리 담당자',
    source: String(opts.source || ''),
    items,
    counts,
    flags: {
      overdue: items.filter((i) => i.overdue).length,
      semiyearly: items.filter((i) => i.semiyearly).length,
      check: items.filter((i) => i.check && i.kind !== 'expire').length,
    },
  };
}

export function agendaFileName(agenda) {
  const a = agenda || {};
  return `기록물평가심의회_심의안건서_${String(a.now || agNow()).slice(0, 10)}.doc`;
}

// A4 공문서 — Word가 여는 HTML(.doc). 표는 A4 세로 170mm 안에서 접히도록 폭을 나눠 둔다.
export function agendaDocHTML(agenda, opts = {}) {
  const a = agenda || buildAgenda([], opts);
  const c = a.counts || agCounts(a.items);
  const items = Array.isArray(a.items) ? a.items : [];

  const info = [
    ['안건번호', agEsc(a.no)],
    ['작성 일시', `${agEsc(a.now)} (KST)`],
    ['회의 일시', a.meet ? agEsc(a.meet) : ''],
    ['회의 장소', a.place ? agEsc(a.place) : ''],
    ['작성자', agEsc(a.writer)],
  ].map(([k, v]) => `<tr><th>${k}</th><td>${v || '&nbsp;'}</td></tr>`).join('');

  const laws = [
    '「공공기록물 관리에 관한 법률」 제27조① — 기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거쳐야 한다.',
    '같은 법 제27조의2① — 공공기관의 장은 보존 중인 기록물의 평가 및 폐기를 위하여 민간 전문가를 포함한 기록물평가심의회를 구성·운영한다.',
    '같은 법 시행령 제43조① — 생산부서 의견조회 → 기록물관리 전문요원 심사 → 기록물평가심의회 심의를 거쳐 보존기간 재책정·폐기·보류로 구분한다.',
    '같은 법 시행령 제43조⑤ — 위원은 기록물의 보존가치 평가에 적합한 5명 이내의 민간 전문가 및 소속 직원으로 구성하고, 민간 전문가를 2명 이상 포함한다.',
    '같은 법 시행령 제26조 — 보존기간의 기산일은 기록물의 처리가 완결된 날이 속하는 다음 연도의 1월 1일로 한다.',
  ].map((t, i) => `<p class="law">${i + 1}. ${agEsc(t)}</p>`).join('');

  const summary = [
    [`계`, c.계, '이 안건서로 심의하는 단위과제'],
    [`폐기 대상(보존기간 만료)`, c.폐기, '심의 결과에 따라 폐기 또는 보존기간 재책정'],
    [`이관 대상`, c.이관, '영구·준영구·30년 이상 — 영구기록물관리기관 이관'],
    [`보존기간 재책정·보류`, c.보류, '법정 최소 미달·비밀기록물·개정 시행령 확인 등'],
  ].map(([k, n, m]) => `<tr><td>${agEsc(k)}</td><td class="c">${n}</td><td>${agEsc(m)}</td></tr>`).join('');

  const list = items.map((it) => [
    `<tr><td class="c">${it.no}</td><td><b>${agEsc(it.name)}</b>${it.check ? `<br><span class="tag">${agEsc(it.check)}</span>` : ''}</td>`,
    `<td class="c">${agEsc(it.retention)}</td><td class="c">${agEsc(it.start) || '—'}</td>`,
    `<td class="c">${agEsc(it.due)}</td><td>${agEsc(it.opinion)}</td><td>${agEsc(it.law)}</td></tr>`,
  ].join('')).join('') || '<tr><td colspan="7" class="c">대상 없음</td></tr>';

  const notes = [];
  if (c.폐기) notes.push(`폐기 대상 ${c.폐기}건은 보존기간이 만료된 기록물입니다. 시행령 제43조①의 생산부서 의견조회와 기록물관리 전문요원 심사를 먼저 마친 뒤 이 안건을 상정합니다.`);
  if (c.이관) notes.push(`이관 대상 ${c.이관}건은 이 안건서의 심의 대상이 아니라 이관 일정 관리 대상입니다(법 제19조). 이관 기한과 연장 협의는 별도로 확인합니다.`);
  if (c.보류) notes.push(`보류·확인 ${c.보류}건은 법정 최소 미달·비밀기록물·개정 시행령 확인 등으로 지금은 결론을 낼 수 없는 건입니다. 근거를 확인한 뒤 다음 회의에 다시 올립니다.`);
  if (a.flags && a.flags.overdue) notes.push(`처리과 → 기록관 이관 기한이 지난 철 ${a.flags.overdue}건이 포함되어 있습니다 — 별지 제1호의2(이관 기간 연장·일정 연기 목록)로 정리합니다.`);
  if (a.flags && a.flags.semiyearly) notes.push(`준영구 ${a.flags.semiyearly}건은 보존기간 기산일부터 70년(동종·대량·저가치 50년)이 지난 뒤 평가합니다(시행령 제43조②, 2028. 1. 1. 시행). 이번 평가에서 70년이 지나지 않았다면 보류로 두고 다시 계산합니다.`);
  notes.push('이 문서는 archive-bm-tools가 브라우저 안에서 만든 초안입니다. 검토 의견·의결·서명은 심의위원이 직접 기재하고, 폐기·이관 집행은 의결 뒤 담당자가 기록관리시스템에서 합니다.');

  const box = (rows) => `<div class="box">${Array.from({ length: rows }, () => '<p class="ln">&nbsp;</p>').join('')}</div>`;
  // 회차 — 안건번호의 일련번호를 그대로 쓴다(제2026-3호 → 2026년 제3차)
  const seqMatch = String(a.no || '').match(/(\d+)\s*호/);
  const session = `${String(a.now || agNow()).slice(0, 4)}년 제${seqMatch ? Math.max(1, Number(seqMatch[1])) : 1}차 기록물평가심의회`;

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ko">
<head>
<meta charset="utf-8">
<title>기록물평가심의회 심의안건서 ${agEsc(a.no)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page{size:A4;margin:20mm 20mm 18mm 20mm}
body{font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:10.5pt;line-height:1.55;color:#111}
h1{font-size:17pt;text-align:center;letter-spacing:.08em;margin:0 0 3pt}
.sub2{text-align:center;font-size:9.5pt;color:#333;margin:0 0 12pt}
.org{font-size:10pt;font-weight:700;text-align:right;margin:0 0 6pt}
h2{font-size:11.5pt;margin:15pt 0 6pt;padding-bottom:3pt;border-bottom:1pt solid #333}
h3{font-size:10.5pt;margin:9pt 0 3pt}
p{margin:0 0 4pt}
table{border-collapse:collapse;width:100%;margin:4pt 0 8pt}
th,td{border:.5pt solid #666;padding:4pt 5pt;font-size:9.5pt;vertical-align:top}
th{background:#eee;font-weight:700;text-align:center;white-space:nowrap}
td.c{text-align:center;white-space:nowrap}
table.info th{width:26mm;text-align:center}
table.info td{font-weight:600}
p.law{font-size:9pt;color:#222;margin:0 0 2pt;text-indent:-9pt;padding-left:9pt;line-height:1.5}
.tag{font-size:8pt;color:#b8321c}
.small{font-size:8.5pt;color:#555;line-height:1.5}
.box{border:.5pt solid #666;padding:4pt 8pt;margin:4pt 0 8pt;min-height:42mm}
.box .ln{border-bottom:.4pt dotted #999;height:8mm;margin:0;font-size:8pt;color:#999}
.verdict{border:.5pt solid #666;padding:6pt 8pt;margin:4pt 0 8pt}
.verdict p{margin:0 0 6pt;font-size:10pt}
table.sign th,table.sign td{height:11mm}
table.sign td{text-align:center}
.foot{margin-top:10pt;border-top:.5pt solid #999;padding-top:5pt}
</style>
</head>
<body>
<p class="org">${agEsc(a.org)}</p>
<h1>기록물평가심의회 심의안건서</h1>
<p class="sub2">${agEsc(session)}</p>

<table class="info">
<tbody>${info}</tbody>
</table>

<h2>1. 심의 개요</h2>
<p>○ 대상: 단위과제 ${c.계}건 — 폐기 대상 ${c.폐기}건 · 이관 대상 ${c.이관}건 · 보존기간 재책정·보류 ${c.보류}건${a.source ? ` (${agEsc(a.source)}에서 넘어온 목록)` : ''}</p>
<p>○ 절차: 생산부서 의견조회 → 기록물관리 전문요원 심사 → 기록물평가심의회 심의 → 보존기간 재책정·폐기·보류(시행령 제43조①). 아래 목록의 의견은 시스템 판정이며, 심의 결과가 아닙니다.</p>
<p>○ 요청: 보존기간이 만료된 기록물의 <b>폐기 또는 보존기간 재책정</b>, 근거가 확인되지 않은 기록물의 <b>보류</b>를 의결하여 주시기 바랍니다.</p>
<h3>적용 법령</h3>
${laws}

<h2>2. 심의 요약</h2>
<table>
<thead><tr><th style="width:52mm">구분</th><th style="width:18mm">건수</th><th>비고</th></tr></thead>
<tbody>${summary}</tbody>
</table>

<h2>3. 안건 목록</h2>
<table>
<colgroup><col style="width:9mm"><col style="width:36mm"><col style="width:15mm"><col style="width:21mm"><col style="width:23mm"><col style="width:35mm"><col></colgroup>
<thead><tr><th>연번</th><th>단위과제명</th><th>보존기간</th><th>기산일</th><th>만료·도래 예정</th><th>시스템 판정 의견</th><th>법령 근거</th></tr></thead>
<tbody>${list}</tbody>
</table>
<p class="small">기산일은 기록물의 처리가 완결된 날이 속하는 다음 연도 1월 1일입니다(시행령 제26조). 만료·도래 예정은 보존기간을 더한 날과 이관 연도이며, 실제 처분은 심의회 의결과 기록관리시스템의 처리 결과를 따릅니다.</p>

<h2>4. 심의위원 검토 의견</h2>
${box(6)}

<h2>5. 의결</h2>
<div class="verdict">
<p>□ 원안대로 의결 &nbsp;&nbsp; □ 일부 수정 의결 &nbsp;&nbsp; □ 보류</p>
<p>의결 요지: </p>
<p class="ln">&nbsp;</p>
<p class="ln">&nbsp;</p>
<p>의결 일시: 　　　　　　　　　　&nbsp;&nbsp; 의결 방법: □ 회의 의결 &nbsp; □ 서면 의결</p>
</div>

<h2>6. 심의위원 서명</h2>
<table class="sign">
<thead><tr><th style="width:20mm">구분</th><th style="width:38mm">직위</th><th style="width:42mm">성명</th><th>서명</th></tr></thead>
<tbody>
<tr><td>위원장</td><td></td><td></td><td></td></tr>
<tr><td>위원</td><td></td><td></td><td></td></tr>
<tr><td>위원</td><td></td><td></td><td></td></tr>
<tr><td>위원</td><td></td><td></td><td></td></tr>
<tr><td>위원</td><td></td><td></td><td></td></tr>
</tbody>
</table>
<p class="small">위원은 5명 이내로 구성하고 민간 전문가를 2명 이상 포함합니다(시행령 제43조⑤). 통일·외교·안보·수사·정보 기록물을 생산하는 기관은 민간 전문가 1명 이상으로 할 수 있습니다. 간사는 기록관리 담당자가 맡습니다.</p>

<h2>7. 확인할 사항</h2>
${notes.map((n) => `<p>○ ${agEsc(n)}</p>`).join('\n')}

<div class="foot">
<p class="small">붙임: 평가심의서(건별 판정 사유) 1부 · 생산부서 의견조회 결과 1부 · 기록물관리 전문요원 심사 의견 1부</p>
<p class="small">산출 도구: archive-bm-tools records-skills · 체험 페이지 #demo · 판정 엔진 mcp/lib/batch.js · 법령 기준일 2026-12-05</p>
</div>
</body>
</html>`;
}
