// 심의 결과 통보서(.doc) — 7번 심의안건서 · 8번 의결서의 뒤를 이어,
//   심의회가 확정한 처분 결과(이관·폐기·보존기간 재책정·보류)를 생산부서에 알리는 A4 공문서 한 부.
//   판정·의결을 여기서 다시 정하지 않는다 — 의결서가 쓴 결과(decision.result)를 그대로 옮겨 적고,
//   기한만 같은 규칙 모듈(transfer.js)로 다시 계산한다.
//   import 문은 빌드 때 걷어 내고 페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   지키는 선
//     · 확정된 결과만 통보한다 — 의결 결과를 고르지 않은 건이 하나라도 있으면 내려받기를 막는다.
//     · 폐기·이관 집행은 하지 않는다. 통보 뒤 담당자가 기록관리시스템에서 한다.
//     · 브라우저 안에서만 만든다(서버 전송 0바이트). 주소·연락처는 담당자가 직접 채운다.
//
//   근거(2026-12-05 확인, 국가법령정보센터 — 안건서·의결서와 같은 조문 표기)
//     법 제27조①        기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거친다
//     법 제27조의2①     공공기관의 장은 보존 중인 기록물의 평가·폐기를 위하여 민간 전문가를 포함한 평가심의회를 구성·운영한다
//     시행령 제43조①    생산부서 의견조회 → 전문요원 심사 → 평가심의회 심의 → 보존기간 재책정·폐기·보류
//     시행령 제26조      보존기간 기산일 = 처리가 완결된 날이 속하는 다음 연도의 1월 1일
//     법 제19조·시행령 제31조  영구기록물관리기관 이관 대상·기한(처리과 → 기록관, 기록관 → 영구기록물관리기관)
//     시행령 별지 제1호의2     이관 기간 연장·일정 연기 목록
import { RESOLUTION_LABEL } from './resolution.js';
import { transferSchedule, todayKST } from './transfer.js';

// 통보 묶음 네 가지 — 의결서의 결과 4종과 같은 순서·같은 말.
export const NOTIFY_GROUPS = [
  ['이관', '이관 대상'],
  ['폐기', '폐기 대상'],
  ['재책정', '보존기간 재책정'],
  ['보류', '보류 대상'],
];

// 묶음마다 붙는 근거 조문 — 문서 전체의 조문 표기와 어긋나지 않게 한 곳에 모아 둔다.
export const NOTIFY_LAW = {
  이관: '법 제19조·시행령 제31조',
  폐기: '법 제27조①·시행령 제43조①',
  재책정: '법 제27조①·시행령 제43조①',
  보류: '시행령 제43조①',
};

// 묶음마다 할 일 — 통보서 5. 후속 조치에 그대로 쓴다. 집행 주체는 언제나 담당자·생산부서다.
export const NOTIFY_MEMO = {
  이관: '처리과는 기한까지 기록관으로 이관하고, 기록관은 영구기록물관리기관 이관 일정에 넣습니다. 기한을 넘기면 별지 제1호의2로 연장·연기를 협의합니다.',
  폐기: '의결대로 폐기하고 폐기 대장에 적습니다(기록관리시스템 처리, 집행은 담당자).',
  재책정: '의결한 보존기간을 기관 기록관리기준표에 반영하고 처리과에 알립니다.',
  보류: '사유를 보완해 다음 심의회에 다시 상정합니다.',
};

const ntEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ntNow = () => {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
};

const ntResult = (v) => (NOTIFY_GROUPS.some(([k]) => k === v) ? v : '');

// 후속 조치 기한 — 법에 기한이 있는 것만 날짜로 적고, 없는 것은 없다고 적는다.
export function notifyDue(row, result, todayIn) {
  const r = row || {};
  const today = String(todayIn || todayKST()).slice(0, 10);
  if (result === '이관') {
    const t = transferSchedule({
      end_year: r.end_year, form: r.form || '전자', retention: r.retention || '', org: r.org || '기록관', basis_date: today,
    });
    if (t.error) return { date: '', text: '이관 기한 확인 필요 — 생산연도를 확인하세요' };
    const due = t.office.applied;
    const perm = t.permanent && t.permanent.year ? ` · 영구기록물관리기관 ${t.permanent.year}년` : '';
    const late = due < today ? ' (기한 지남 — 별지 제1호의2)' : '';
    return { date: due, text: `처리과 → 기록관 ${due}까지${perm}${late}` };
  }
  if (result === '폐기') return { date: '', text: '법정 기한 없음 — 의결 후 기록관리시스템에서 폐기 처리·폐기 대장' };
  if (result === '재책정') return { date: '', text: '법정 기한 없음 — 기관 기록관리기준표에 반영' };
  if (result === '보류') return { date: '', text: '법정 기한 없음 — 다음 심의회 회의에 재상정' };
  return { date: '', text: '미정 — 결과를 적기 전입니다' };
}

// 법령 근거 — 묶음 조문 + 판정이 이미 계산한 법정 최소 대조(legal)를 그대로 덧붙인다.
const ntLaw = (row, result) => {
  const r = row || {};
  const legal = r.legal && r.legal.law
    ? `법정 최소 ${r.legal.per ? `${r.legal.per} ` : ''}${r.legal.law}${r.legal.art ? ` ${r.legal.art}` : ''}`
    : '';
  return [NOTIFY_LAW[result], legal].filter(Boolean).join(' · ');
};

export function notifyItems(rowsIn, opts = {}) {
  const list = Array.isArray(rowsIn) ? rowsIn : [];
  const today = String(opts.today || todayKST()).slice(0, 10);
  return list.map((row, k) => {
    const r = row || {};
    const dec = r.decision || {};
    const result = ntResult(dec.result);
    const due = notifyDue(r, result, today);
    return {
      no: k + 1,
      name: String(r.name || '').trim() || '(이름 없음)',
      dept: String(r.dept || '').trim() || '생산부서 미지정',
      retention: String(r.retention || ''),
      reRetention: result === '재책정' ? String(dec.retention || '').trim() : '',
      result,
      resultLabel: result ? RESOLUTION_LABEL[result] : '미정',
      law: result ? ntLaw(r, result) : '',
      dueDate: due.date,
      due: due.text,
      note: String(dec.note || '').trim(),
      check: String(r.check || ''),
    };
  });
}

// 부서별 묶음 — 생산부서 칸이 비어 있으면 '생산부서 미지정' 하나로 모인다.
export function notifyByDept(itemsIn) {
  const items = Array.isArray(itemsIn) ? itemsIn : [];
  const map = new Map();
  for (const it of items) {
    let line = map.get(it.dept);
    if (!line) {
      line = { dept: it.dept, 이관: 0, 폐기: 0, 재책정: 0, 보류: 0, 계: 0, items: [] };
      map.set(it.dept, line);
    }
    line.계 += 1;
    if (it.result) line[it.result] += 1;
    line.items.push(it);
  }
  return [...map.values()];
}

export function notifyCounts(itemsIn) {
  const items = Array.isArray(itemsIn) ? itemsIn : [];
  const c = { 계: items.length, 이관: 0, 폐기: 0, 재책정: 0, 보류: 0, 미정: 0 };
  for (const it of items) {
    if (!it.result) c.미정 += 1;
    else c[it.result] += 1;
  }
  return c;
}

// 보존기간 분포 — "영구 3 · 10년 5" 처럼 묶음별로 한 줄에 적는다.
const ntPeriods = (itemsIn) => {
  const items = Array.isArray(itemsIn) ? itemsIn : [];
  const order = ['영구', '준영구', '30년', '10년', '5년', '3년', '1년'];
  const seen = new Map();
  for (const it of items) {
    const p = it.result === '재책정' && it.reRetention ? `→ ${it.reRetention}` : it.retention;
    seen.set(p, (seen.get(p) || 0) + 1);
  }
  const rank = (p) => {
    const k = p.replace(/^→\s*/, '');
    const i = order.indexOf(k);
    return i < 0 ? 99 : i;
  };
  return [...seen.entries()].sort((a, b) => rank(a[0]) - rank(b[0])).map(([p, n]) => `${p} ${n}`).join(' · ');
};

// ── 통보서 한 부 ─────────────────────────────────────────────────────────
//   rows: 의결 결과(decision)가 붙은 판정 행 · opts: 문서 정보(수신·문서번호·시행일·담당자)
export function buildNotification(rowsIn, opts = {}) {
  const items = notifyItems(rowsIn, opts);
  const counts = notifyCounts(items);
  const now = String(opts.now || ntNow());
  const date = String(opts.date || now.slice(0, 10)).slice(0, 10);
  const groups = NOTIFY_GROUPS.map(([key, label]) => {
    const list = items.filter((it) => it.result === key);
    const dates = list.map((it) => it.dueDate).filter(Boolean).sort();
    return {
      key,
      label,
      count: list.length,
      periods: ntPeriods(list),
      law: NOTIFY_LAW[key],
      earliest: dates[0] || '',
      items: list,
    };
  });
  return {
    no: String(opts.no || '').trim() || `기록관-${date.slice(0, 4)}-1`,
    org: String(opts.org || '').trim() || '○○기관',
    date,
    now,
    recv: String(opts.recv || '').trim() || '각 생산부서(처리과)장',
    refNo: String(opts.refNo || '').trim(),
    refWhen: String(opts.refWhen || '').trim(),
    writer: String(opts.writer || '').trim() || '기록관리 담당자',
    contact: String(opts.contact || '').trim(),
    source: String(opts.source || ''),
    items,
    counts,
    groups,
    byDept: notifyByDept(items),
    complete: counts.계 > 0 && counts.미정 === 0,
  };
}

export function notificationFileName(nIn) {
  const n = nIn || {};
  return `기록물_처분결과_통보서_${String(n.date || todayKST()).slice(0, 10)}.doc`;
}

// A4 공문서 — Word가 여는 HTML(.doc). 시행문 서식(문서번호·수신·제목·본문·발신명의·시행/결재)으로 짠다.
export function notificationDocHTML(nIn, opts = {}) {
  const n = nIn || buildNotification([], opts);
  const c = n.counts || notifyCounts(n.items);
  const items = Array.isArray(n.items) ? n.items : [];
  const groups = Array.isArray(n.groups) ? n.groups : [];
  const byDept = Array.isArray(n.byDept) ? n.byDept : [];
  const ref = [n.refNo, n.refWhen ? `(${n.refWhen} 의결)` : ''].filter(Boolean).join(' ') || '기록물평가심의회 의결서';

  const laws = [
    '「공공기록물 관리에 관한 법률」 제27조① — 기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거쳐야 한다.',
    '같은 법 제27조의2① — 공공기관의 장은 보존 중인 기록물의 평가 및 폐기를 위하여 민간 전문가를 포함한 기록물평가심의회를 구성·운영한다.',
    '같은 법 시행령 제43조① — 생산부서 의견조회 → 기록물관리 전문요원 심사 → 기록물평가심의회 심의를 거쳐 보존기간 재책정·폐기·보류로 구분한다.',
    '같은 법 시행령 제26조 — 보존기간의 기산일은 기록물의 처리가 완결된 날이 속하는 다음 연도의 1월 1일로 한다.',
    '같은 법 제19조 및 같은 법 시행령 제31조 — 영구기록물관리기관 이관 대상과 기한(처리과 → 기록관, 기록관 → 영구기록물관리기관). 연장·연기는 별지 제1호의2.',
  ].map((t, i) => `<p class="law">${i + 1}. ${ntEsc(t)}</p>`).join('');

  // 2. 처분 확정 결과 요약 — 묶음마다 건수·보존기간·근거 조문·기한
  const groupDue = (g) => {
    if (g.key === '이관') {
      if (!g.earliest) return '건별 기한은 4. 내역';
      return g.earliest < n.date
        ? `처리과 → 기록관 ${g.earliest}까지 — 이미 지난 기한(별지 제1호의2로 연장·연기)`
        : `처리과 → 기록관 ${g.earliest}까지(건별 기한은 4. 내역)`;
    }
    if (g.key === '폐기') return '법정 기한 없음 — 의결 후 즉시 처리';
    if (g.key === '재책정') return '법정 기한 없음 — 기준표 개정 시 반영';
    return '법정 기한 없음 — 다음 회의';
  };
  const summary = groups.filter((g) => g.count).map((g) =>
    `<tr><td><b>${ntEsc(g.label)}</b></td><td class="c">${g.count}</td><td>${ntEsc(g.periods)}</td><td>${ntEsc(g.law)}</td><td>${ntEsc(groupDue(g))}</td></tr>`,
  ).join('') || '<tr><td colspan="5" class="c">대상 없음</td></tr>';

  // 3. 부서별 처분 현황
  const deptRows = byDept.map((d) => `<tr><td><b>${ntEsc(d.dept)}</b></td><td class="c">${d.이관}</td><td class="c">${d.폐기}</td><td class="c">${d.재책정}</td><td class="c">${d.보류}</td><td class="c">${d.계}</td></tr>`).join('')
    || '<tr><td colspan="6" class="c">대상 없음</td></tr>';

  // 4. 부서별 대상 내역
  const deptDetail = byDept.map((d) => {
    const rows = d.items.map((it) => [
      `<tr><td class="c">${it.no}</td><td><b>${ntEsc(it.name)}</b>${it.check ? `<br><span class="tag">${ntEsc(it.check)}</span>` : ''}</td>`,
      `<td class="c">${ntEsc(it.result === '재책정' && it.reRetention ? `→ ${it.reRetention}` : it.retention)}</td>`,
      `<td class="c"><b>${ntEsc(it.resultLabel)}</b></td><td>${ntEsc(it.law)}</td><td>${ntEsc(it.due)}</td>`,
    ].join('')).join('');
    return `<h3>${ntEsc(d.dept)} — ${d.계}건 (이관 ${d.이관} · 폐기 ${d.폐기} · 재책정 ${d.재책정} · 보류 ${d.보류})</h3>
<table>
<colgroup><col style="width:9mm"><col style="width:38mm"><col style="width:18mm"><col style="width:18mm"><col style="width:32mm"><col></colgroup>
<thead><tr><th>연번</th><th>단위과제명</th><th>보존기간</th><th>처분</th><th>근거 조문</th><th>후속 조치·기한</th></tr></thead>
<tbody>${rows}</tbody>
</table>`;
  }).join('\n') || '<p>○ 대상 없음</p>';

  const after = groups.filter((g) => g.count).map((g) => `<p>○ <b>${ntEsc(g.label)} ${g.count}건</b> — ${ntEsc(NOTIFY_MEMO[g.key])}</p>`).join('\n')
    || '<p>○ 후속 조치 없음(대상 없음).</p>';

  const notes = [];
  if (!c.계) notes.push('대상이 없습니다 — 4번(다건 일괄 판정)·5번(처분 일정)에서 심의할 철을 고르고 7번 안건서·8번 의결서를 거쳐 이 화면으로 오세요.');
  if (c.미정) notes.push(`미정 ${c.미정}건은 의결 결과를 적기 전입니다. 확정된 결과만 통보해야 하므로, 모든 건의 결과를 고른 뒤에 내려받으세요.`);
  if (n.source) notes.push(`대상 목록은 ${n.source}에서 고른 것을 7번 안건서·8번 의결서와 같은 순서로 이어받았습니다.`);
  notes.push('이 문서는 담당자가 적은 의결 결과를 옮겨 적은 통보문 초안입니다. 발신 전에 문서번호·수신·담당자 연락처를 확인하고, 폐기·이관 집행은 통보 뒤 담당자가 기록관리시스템에서 합니다.');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ko">
<head>
<meta charset="utf-8">
<title>처분 결과 통보서 ${ntEsc(n.no)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
@page{size:A4;margin:20mm 20mm 18mm 20mm}
body{font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:10.5pt;line-height:1.55;color:#111}
h1{font-size:17pt;text-align:center;letter-spacing:.22em;margin:0 0 3pt}
.sub2{text-align:center;font-size:9.5pt;color:#333;margin:0 0 12pt}
table.headline{width:100%;margin:0 0 10pt;border-bottom:.5pt solid #999}
table.headline td{border:0;padding:0 0 4pt;font-size:9pt;color:#333;font-weight:400}
table.headline td.r{text-align:right}
h2{font-size:11.5pt;margin:15pt 0 6pt;padding-bottom:3pt;border-bottom:1pt solid #333}
h3{font-size:10.5pt;margin:9pt 0 3pt}
p{margin:0 0 4pt}
table{border-collapse:collapse;width:100%;margin:4pt 0 8pt}
th,td{border:.5pt solid #666;padding:4pt 5pt;font-size:9.5pt;vertical-align:top}
th{background:#eee;font-weight:700;text-align:center;white-space:nowrap}
td.c{text-align:center;white-space:nowrap}
table.info th{width:24mm;text-align:center}
table.info td{font-weight:600}
p.law{font-size:9pt;color:#222;margin:0 0 2pt;text-indent:-9pt;padding-left:9pt;line-height:1.5}
.tag{font-size:8pt;color:#b8321c}
.small{font-size:8.5pt;color:#555;line-height:1.5}
.foot{margin-top:10pt;border-top:.5pt solid #999;padding-top:5pt}
.signb{text-align:right;margin:14pt 0 4pt;font-size:10.5pt}
table.sign th,table.sign td{height:11mm}
table.sign td{text-align:center}
table.exec{border:0;margin-top:8pt}
table.exec th,table.exec td{border:0;font-size:8.5pt;color:#444;padding:2pt 4pt}
</style>
</head>
<body>
<table class="headline"><tbody><tr><td>문서번호: ${ntEsc(n.no)}</td><td class="r">시행일: ${ntEsc(n.date)}</td></tr></tbody></table>
<h1>기록물 처분 결과 통보서</h1>
<p class="sub2">기록물평가심의회 의결 결과 통보</p>

<table class="info">
<tbody>
<tr><th>수 신</th><td>${ntEsc(n.recv)}</td></tr>
<tr><th>발 신</th><td>${ntEsc(n.org)}</td></tr>
<tr><th>제 목</th><td>기록물 처분 결과 통보(${c.계}건)</td></tr>
<tr><th>관 련</th><td>${ntEsc(ref)}</td></tr>
<tr><th>작성 일시</th><td>${ntEsc(n.now)} (KST)</td></tr>
</tbody>
</table>

<h2>1. 관련 근거 및 경과</h2>
<p>○ 「공공기록물 관리에 관한 법률」 제27조①과 같은 법 시행령 제43조①에 따라 생산부서 의견조회와 기록물관리 전문요원 심사를 거쳐 기록물평가심의회의 의결을 받았고, 그 결과를 아래와 같이 통보합니다.</p>
<p>○ 대상: 단위과제 ${c.계}건 — 이관 ${c.이관}건 · 폐기 ${c.폐기}건 · 보존기간 재책정 ${c.재책정}건 · 보류 ${c.보류}건${c.미정 ? ` · 미정 ${c.미정}건` : ''}</p>
<p>○ 의결: ${ntEsc(n.refNo || '기록물평가심의회 의결서')}${n.refWhen ? ` (${ntEsc(n.refWhen)})` : ''} — 심의 결과에 따라 처리할 것을 통보합니다.</p>
<h3>적용 법령</h3>
${laws}

<h2>2. 처분 확정 결과 요약</h2>
<table>
<thead><tr><th style="width:30mm">구분</th><th style="width:14mm">건수</th><th style="width:34mm">보존기간</th><th style="width:38mm">근거 조문</th><th>후속 조치 기한</th></tr></thead>
<tbody>${summary}</tbody>
</table>
<p class="small">폐기·보존기간 재책정·보류에는 법정 기한이 없습니다(의결 즉시 처리·기준표 반영·다음 회의). 이관만 처리과 → 기록관 기한이 법령에 정해져 있으며, 건별 기한은 4. 부서별 내역에 적었습니다.</p>

<h2>3. 부서별 처분 현황</h2>
<table>
<thead><tr><th>생산부서</th><th style="width:14mm">이관</th><th style="width:14mm">폐기</th><th style="width:16mm">재책정</th><th style="width:14mm">보류</th><th style="width:14mm">계</th></tr></thead>
<tbody>${deptRows}</tbody>
</table>

<h2>4. 부서별 대상 내역</h2>
${deptDetail}

<h2>5. 후속 조치</h2>
${after}
<p class="small">집행(폐기·이관·기준표 반영)은 통보 뒤 기록관리 담당자와 생산부서가 기록관리시스템에서 합니다. 이 문서는 집행을 대신하지 않습니다.</p>

<h2>6. 문의 및 확인할 사항</h2>
<p>○ 담당: ${ntEsc(n.writer)}${n.contact ? ` · 연락처 ${ntEsc(n.contact)}` : ' · 연락처 　　　　　　　'}</p>
${notes.map((x) => `<p>○ ${ntEsc(x)}</p>`).join('\n')}

<p class="signb">${ntEsc(n.org)}장 &nbsp; (직인 생략)</p>
<table class="sign">
<thead><tr><th style="width:20mm">구분</th><th>기안</th><th>검토</th><th>결재</th></tr></thead>
<tbody>
<tr><td>서명</td><td></td><td></td><td></td></tr>
</tbody>
</table>

<div class="foot">
<p class="small">시행: ${ntEsc(n.org)} · ${ntEsc(n.no)} · ${ntEsc(n.date)} &nbsp;&nbsp; 접수: 　　　　　　　　</p>
<p class="small">붙임: 기록물평가심의회 의결서 사본 1부 · 심의안건서 사본 1부 · 생산부서 의견조회 결과 1부</p>
<p class="small">산출 도구: archive-bm-tools records-skills · 체험 페이지 #demo · 판정 엔진 mcp/lib/batch.js · 의결 mcp/lib/resolution.js · 통보문 mcp/lib/notification.js · 법령 기준일 2026-12-05 · 이 문서는 브라우저 안에서만 만들었습니다(외부 전송 0건).</p>
</div>
</body>
</html>`;
}
