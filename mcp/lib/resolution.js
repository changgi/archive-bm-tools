// 기록물평가심의회 의결서(.doc) — 7번 심의안건서에서 고른 대상을 그대로 받아,
//   담당자가 건별로 적은 의결 결과(폐기·이관·보존기간 재책정·보류)를 한 장으로 옮겨 적는다.
//   판정은 batch.js judgeRow가 낸 것을 그대로 쓰고(여기서 다시 판정하지 않는다), 의결은 사람이 고른 것만 쓴다.
//   import 문은 빌드 때 걷어 내고 페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   지키는 선
//     · 의결 결과를 도구가 정하지 않는다 — 고르지 않은 건은 '미정'으로 남기고, 미정이 있으면 내려받기를 막는다.
//     · 폐기·이관 집행은 하지 않는다. 의결 뒤 담당자가 기록관리시스템에서 한다.
//     · 브라우저 안에서만 만든다(서버 전송 0바이트).
//
//   근거(2026-12-05 확인, 국가법령정보센터 — 안건서와 같은 조문 표기)
//     법 제27조①        기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거친다
//     법 제27조의2①     공공기관의 장은 보존 중인 기록물의 평가·폐기를 위하여 민간 전문가를 포함한 평가심의회를 구성·운영한다
//     시행령 제43조①    생산부서 의견조회 → 전문요원 심사 → 평가심의회 심의 → 보존기간 재책정·폐기·보류
//     시행령 제43조⑤    위원은 5명 이내, 민간 전문가 2명 이상 포함
//     시행령 제26조      보존기간 기산일 = 처리가 완결된 날이 속하는 다음 연도의 1월 1일
import { agendaKind, AGENDA_OPINION } from './agenda.js';

// 의결 결과 네 가지 — 심의회가 낼 수 있는 결론. 빈 값은 '미정'(아직 적지 않음).
export const RESOLUTION_RESULTS = [
  ['폐기', '폐기'],
  ['이관', '영구기록물관리기관 이관'],
  ['재책정', '보존기간 재책정'],
  ['보류', '보류'],
];

export const RESOLUTION_LABEL = { 폐기: '폐기', 이관: '이관', 재책정: '보존기간 재책정', 보류: '보류' };

// 결과별 후속 조치 — 의결서 5장에 그대로 쓴다. 집행 주체는 언제나 담당자다.
export const RESOLUTION_MEMO = {
  폐기: '의결 뒤 기록관리시스템에서 폐기 처리하고 폐기 대장에 적는다(집행은 담당자).',
  이관: '영구기록물관리기관 이관 일정에 넣고, 기한·연장은 별지 제1호의2로 확인한다.',
  재책정: '의결한 보존기간을 기관 기록관리기준표에 반영하고 처리과에 알린다.',
  보류: '사유를 보완해 다음 회의에 다시 상정한다.',
};

const rsEsc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const rsNow = () => {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
};

// 기산일 — 처리가 완결된 날(end_year)이 속하는 다음 연도 1월 1일(시행령 제26조)
const rsStart = (endYear) => {
  const y = Number(endYear);
  return Number.isFinite(y) && y ? `${y + 1}-01-01` : '';
};

const rsResult = (v) => (RESOLUTION_RESULTS.some(([k]) => k === v) ? v : '');

export function resolutionItems(rowsIn) {
  const list = Array.isArray(rowsIn) ? rowsIn : [];
  return list.map((row, k) => {
    const r = row || {};
    const dec = r.decision || {};
    const result = rsResult(dec.result);
    return {
      no: k + 1,
      name: String(r.name || '').trim() || '(이름 없음)',
      retention: String(r.retention || ''),
      start: rsStart(r.end_year),
      opinion: AGENDA_OPINION[agendaKind(r)],
      check: String(r.check || ''),
      result,
      resultLabel: result ? RESOLUTION_LABEL[result] : '미정',
      reRetention: result === '재책정' ? String(dec.retention || '').trim() : '',
      note: String(dec.note || '').trim(),
    };
  });
}

export function resolutionCounts(itemsIn) {
  const items = Array.isArray(itemsIn) ? itemsIn : [];
  const c = { 계: items.length, 폐기: 0, 이관: 0, 재책정: 0, 보류: 0, 미정: 0 };
  for (const it of items) {
    if (!it.result) c.미정 += 1;
    else c[it.result] += 1;
  }
  return c;
}

// ── 의결서 한 부 ─────────────────────────────────────────────────────────
//   rows: 판정이 끝난 행(judgeRow 결과, row.decision = {result, retention, note}) · opts: 문서 정보
export function buildResolution(rowsIn, opts = {}) {
  const items = resolutionItems(rowsIn);
  const counts = resolutionCounts(items);
  const now = String(opts.now || rsNow());
  return {
    no: String(opts.no || '').trim() || `제${now.slice(0, 4)}-1호`,
    org: String(opts.org || '').trim() || '○○기관',
    now,
    meet: String(opts.meet || '').trim(),
    place: String(opts.place || '').trim(),
    method: String(opts.method || '').trim() || '회의 의결',
    writer: String(opts.writer || '').trim() || '기록관리 담당자',
    source: String(opts.source || ''),
    items,
    counts,
    complete: counts.계 > 0 && counts.미정 === 0,
  };
}

export function resolutionFileName(res) {
  const r = res || {};
  return `기록물평가심의회_의결서_${String(r.now || rsNow()).slice(0, 10)}.doc`;
}

// A4 공문서 — Word가 여는 HTML(.doc). 안건서와 같은 판형·같은 조문 표기를 쓴다.
export function resolutionDocHTML(res, opts = {}) {
  const r = res || buildResolution([], opts);
  const c = r.counts || resolutionCounts(r.items);
  const items = Array.isArray(r.items) ? r.items : [];

  const info = [
    ['안건번호', rsEsc(r.no)],
    ['심의 일시', r.meet ? rsEsc(r.meet) : ''],
    ['의결 일시', `${rsEsc(r.now)} (KST)`],
    ['회의 장소', r.place ? rsEsc(r.place) : ''],
    ['의결 방법', rsEsc(r.method)],
    ['작성자', rsEsc(r.writer)],
  ].map(([k, v]) => `<tr><th>${k}</th><td>${v || '&nbsp;'}</td></tr>`).join('');

  const laws = [
    '「공공기록물 관리에 관한 법률」 제27조① — 기록물을 폐기하려면 기록물관리 전문요원의 심사와 기록물평가심의회의 심의를 거쳐야 한다.',
    '같은 법 제27조의2① — 공공기관의 장은 보존 중인 기록물의 평가 및 폐기를 위하여 민간 전문가를 포함한 기록물평가심의회를 구성·운영한다.',
    '같은 법 시행령 제43조① — 생산부서 의견조회 → 기록물관리 전문요원 심사 → 기록물평가심의회 심의를 거쳐 보존기간 재책정·폐기·보류로 구분한다.',
    '같은 법 시행령 제43조⑤ — 위원은 기록물의 보존가치 평가에 적합한 5명 이내의 민간 전문가 및 소속 직원으로 구성하고, 민간 전문가를 2명 이상 포함한다.',
    '같은 법 시행령 제26조 — 보존기간의 기산일은 기록물의 처리가 완결된 날이 속하는 다음 연도의 1월 1일로 한다.',
  ].map((t, i) => `<p class="law">${i + 1}. ${rsEsc(t)}</p>`).join('');

  const summary = [
    ['폐기', c.폐기, '보존기간 만료 — 기록관리시스템에서 폐기 처리'],
    ['이관', c.이관, '영구·준영구·30년 이상 — 영구기록물관리기관 이관'],
    ['보존기간 재책정', c.재책정, '기준표에 반영할 기간을 건별로 적음'],
    ['보류', c.보류, '사유 보완 후 다음 회의에 재상정'],
    ['미정', c.미정, '의결 결과를 아직 적지 않음 — 이 문서로 결재하지 않음'],
  ].filter(([k]) => k !== '미정' || c.미정)
    .map(([k, n, m]) => `<tr><td>${rsEsc(k)}</td><td class="c">${n}</td><td>${rsEsc(m)}</td></tr>`).join('');

  const list = items.map((it) => [
    `<tr><td class="c">${it.no}</td><td><b>${rsEsc(it.name)}</b>${it.check ? `<br><span class="tag">${rsEsc(it.check)}</span>` : ''}</td>`,
    `<td class="c">${rsEsc(it.retention)}</td><td class="c">${rsEsc(it.start) || '—'}</td>`,
    `<td>${rsEsc(it.opinion)}</td><td class="c"><b>${rsEsc(it.resultLabel)}</b></td>`,
    `<td class="c">${rsEsc(it.reRetention) || '&nbsp;'}</td><td>${rsEsc(it.note) || '&nbsp;'}</td></tr>`,
  ].join('')).join('') || '<tr><td colspan="8" class="c">대상 없음</td></tr>';

  const after = [
    c.폐기 ? `폐기 ${c.폐기}건 — ${RESOLUTION_MEMO.폐기}` : '',
    c.이관 ? `이관 ${c.이관}건 — ${RESOLUTION_MEMO.이관}` : '',
    c.재책정 ? `보존기간 재책정 ${c.재책정}건 — ${RESOLUTION_MEMO.재책정}` : '',
    c.보류 ? `보류 ${c.보류}건 — ${RESOLUTION_MEMO.보류}` : '',
  ].filter(Boolean);

  const notes = [];
  if (!c.계) notes.push('대상이 없습니다 — 4번(다건 일괄 판정)·5번(처분 일정)에서 심의할 철을 고르고 7번 안건서를 거쳐 이 화면으로 오세요.');
  if (c.미정) notes.push(`미정 ${c.미정}건은 의결 결과를 적기 전입니다. 모든 건의 결과를 고른 뒤에 내려받으세요 — 미정이 있는 문서는 결재용이 아닙니다.`);
  if (r.source) notes.push(`대상 목록은 ${r.source}에서 고른 것을 그대로 이어받았습니다(안건서와 같은 목록).`);
  notes.push('이 문서는 담당자가 적은 의결 결과를 옮겨 적은 초안입니다. 의결은 심의회의 것이며, 폐기·이관 집행은 의결 뒤 담당자가 기록관리시스템에서 합니다.');

  const box = (rows) => `<div class="box">${Array.from({ length: rows }, () => '<p class="ln">&nbsp;</p>').join('')}</div>`;
  // 회차 — 안건번호의 일련번호를 그대로 쓴다(제2026-3호 → 2026년 제3차)
  const seqMatch = String(r.no || '').match(/(\d+)\s*호/);
  const session = `${String(r.now || rsNow()).slice(0, 4)}년 제${seqMatch ? Math.max(1, Number(seqMatch[1])) : 1}차 기록물평가심의회`;

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ko">
<head>
<meta charset="utf-8">
<title>기록물평가심의회 의결서 ${rsEsc(r.no)}</title>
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
.box{border:.5pt solid #666;padding:4pt 8pt;margin:4pt 0 8pt;min-height:40mm}
.box .ln{border-bottom:.4pt dotted #999;height:8mm;margin:0;font-size:8pt;color:#999}
.verdict{border:.5pt solid #666;padding:6pt 8pt;margin:4pt 0 8pt}
.verdict p{margin:0 0 5pt;font-size:10pt}
table.sign th,table.sign td{height:11mm}
table.sign td{text-align:center}
.foot{margin-top:10pt;border-top:.5pt solid #999;padding-top:5pt}
</style>
</head>
<body>
<p class="org">${rsEsc(r.org)}</p>
<h1>기록물평가심의회 의결서</h1>
<p class="sub2">${rsEsc(session)}</p>

<table class="info">
<tbody>${info}</tbody>
</table>

<h2>1. 심의 개요</h2>
<p>○ 안건: ${rsEsc(r.no)} — 단위과제 ${c.계}건 (폐기 ${c.폐기}건 · 이관 ${c.이관}건 · 보존기간 재책정 ${c.재책정}건 · 보류 ${c.보류}건${c.미정 ? ` · 미정 ${c.미정}건` : ''})</p>
<p>○ 경과: 생산부서 의견조회 → 기록물관리 전문요원 심사 → 기록물평가심의회 심의(시행령 제43조①). 심의 대상·판정 의견은 같은 목록의 심의안건서와 같습니다.</p>
<p>○ 의결: ${rsEsc(r.method)}로 아래와 같이 의결한다.</p>
<h3>적용 법령</h3>
${laws}

<h2>2. 의결 결과 요약(처분 결정 요약)</h2>
<table>
<thead><tr><th style="width:52mm">구분</th><th style="width:18mm">건수</th><th>뜻</th></tr></thead>
<tbody>${summary}</tbody>
</table>

<h2>3. 대상별 의결 내역</h2>
<table>
<colgroup><col style="width:9mm"><col style="width:34mm"><col style="width:14mm"><col style="width:20mm"><col style="width:32mm"><col style="width:22mm"><col style="width:17mm"><col></colgroup>
<thead><tr><th>연번</th><th>단위과제명</th><th>보존기간</th><th>기산일</th><th>시스템 판정 의견</th><th>의결 결과</th><th>재책정 기간</th><th>의결 사유</th></tr></thead>
<tbody>${list}</tbody>
</table>
<p class="small">기산일은 기록물의 처리가 완결된 날이 속하는 다음 연도 1월 1일입니다(시행령 제26조). '시스템 판정 의견'은 판정 엔진의 참고 의견이고, '의결 결과'는 심의회가 정한 것입니다.</p>

<h2>4. 의결 요지</h2>
<div class="verdict">
<p>○ 의결 결과: 폐기 ${c.폐기}건 · 이관 ${c.이관}건 · 보존기간 재책정 ${c.재책정}건 · 보류 ${c.보류}건</p>
<p>○ 요지: </p>
<p class="ln">&nbsp;</p>
<p class="ln">&nbsp;</p>
<p>의결 일시: 　　　　　　　　　　&nbsp;&nbsp; 의결 방법: □ 회의 의결 &nbsp; □ 서면 의결</p>
</div>

<h2>5. 후속 조치</h2>
${after.length ? after.map((t) => `<p>○ ${rsEsc(t)}</p>`).join('\n') : '<p>○ 후속 조치 없음(대상 없음).</p>'}
<p class="small">집행(폐기·이관·기준표 반영)은 의결 뒤 기록관리 담당자가 기록관리시스템에서 합니다. 이 문서는 집행을 대신하지 않습니다.</p>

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
${notes.map((n) => `<p>○ ${rsEsc(n)}</p>`).join('\n')}
${c.계 ? '' : `<h3>심의위원 검토 의견</h3>\n${box(3)}`}

<div class="foot">
<p class="small">붙임: 심의안건서 1부 · 평가심의서(건별 판정 사유) 1부 · 생산부서 의견조회 결과 1부 · 기록물관리 전문요원 심사 의견 1부</p>
<p class="small">산출 도구: archive-bm-tools records-skills · 체험 페이지 #demo · 판정 엔진 mcp/lib/batch.js · 의결서 mcp/lib/resolution.js · 법령 기준일 2026-12-05</p>
</div>
</body>
</html>`;
}
