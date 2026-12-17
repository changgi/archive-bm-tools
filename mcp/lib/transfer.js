// 이관 일정 계산 — 순수 규칙(자료를 읽지 않는다).
//   Node(MCP 서버·빌드)와 브라우저(소개 페이지 1클릭 체험)가 같은 코드를 쓴다.
//   import 문이 없다 — 페이지에는 이 파일 본문을 그대로 넣어 돌린다(make.py).
//   근거: 공공기록물법 시행령(대통령령 제36607호, 2026. 8. 25. 시행) · 시행규칙 별지 제1호의2
//         법률 개정(2026. 10. 13. 공포 · 2027. 4. 14. 시행) · 부칙 제16조①·제17조①·제19조

// 30년 이상(영구·준영구·30년·40년…)이 영구 이관 검토 대상 — 시행령 제31조
const isLongTerm = (ret) => {
  if (/^(영구|준영구)/.test(ret)) return true;
  const m = ret.match(/^(\d{1,3})년/);
  return !!m && Number(m[1]) >= 30;
};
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
  // 이 계산이 실제로 적용한 조문 — 말로 쓴 notes 와 같은 갈래에서 모은다(판정 행의 basis 에 병기한다).
  const articles = [];
  const useArt = (...xs) => { for (const x of xs) if (!articles.includes(x)) articles.push(x); };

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
    useArt('부칙 제16조①');
    notes.push(`2027. 1. 1. 당시 기산일부터 2년 범위로 보관 중이던 비전자기록물 — 종전 규정(기산일부터 2년, ${curDue}까지). 부칙 제16조①`);
  } else if (r === 'current' && ne && base <= 2027 && 2027 < base + 2) {
    useArt('부칙 제16조①');
    notes.push(`2027. 1. 1.부터는 개정 시행령이 적용되지만, 이 철은 2027. 1. 1. 당시 기산일부터 2년 범위로 보관 중인 비전자기록물이어 종전 규정(기산일부터 2년, ${curDue}까지)을 쓸 수 있습니다 — 부칙 제16조①`);
  }
  let state;
  if (moved_year) state = `이관됨(${moved_year})`;
  else if (bichi_end) state = `비치기록물 — 비치 종료일 ${bichi_end} 다음 연도 중 기록관 이관(시행령 제31조⑥)`;
  else if (due < today) state = '기한 지남 — 이관하거나 연장 협의(별지 제1호의2)';
  else if (due.slice(0, 4) === today.slice(0, 4)) state = `${due.slice(0, 4)}년 이관 대상`;
  else state = `${due.slice(0, 4)}년 이관 예정`;

  const ret = String(retention || '').replace(/\s+/g, '');
  const isLong = isLongTerm(ret);
  let permanent = null;
  if (isLong) {
    const legacy17 = end + 6 <= 2026 && (!moved_year || Number(moved_year) <= 2026);
    const ty = legacy17 ? end + 11 : end + 6;
    permanent = ty;
    if (legacy17) {
      useArt('부칙 제17조①');
      notes.push(`개정 시행령(${ENACT}) 시행 당시 기산일부터 5년이 지난 30년 이상 기록물 — 종전 규정으로 영구 이관 연도 = 종료연도+11(${ty}). 부칙 제17조①. 그 전에 승인받은 연기는 그 일정(②)`);
    } else {
      // 종료연도+6 = 기산일부터 5년이 경과한 다음 연도 — 시행령 제40조①(법 제19조③에 따른 이관)
      useArt('시행령 제40조①', '법 제19조③');
    }
    if (!ret.startsWith('영구') && ty >= 2027) {
      notes.push(`법 제19조③ 개정(2026. 10. 13. 공포 · ${LAW_SWITCH} 시행): 영구기록물관리기관 이관 대상이 '보존기간 30년 이상'에서 '영구 분류 기록물 + 대통령령으로 정하는 기록물'로 바뀝니다. 30년·준영구는 개정 시행령(아직 미확인)에 따라 이관 여부가 정해지므로 그때 확인하세요`);
    }
    if (bichi_end && moved_year) permanent = Math.max(Number(moved_year) + 1, ty);
  }
  if (classified) {
    useArt('부칙 제19조');
    notes.push(`비밀기록물 — 영구 이관 연도는 부칙 제19조(제17조①과 같음)를 따릅니다. 보존기간 말일이 보호기간 말일보다 앞서지 않게 확인하세요(비밀기록물 관리 실무 지침)`);
  }
  if (org === '미설치') {
    useArt('법 제14조의2');
    notes.push(`기록관·특수기록관 미설치 기관 — 2027 규정은 '기산일부터 1년 안, 부득이하면 5년 범위 연장'(${newMax}까지). 2027. 4. 14.부터는 준기록관(법 제14조의2) 지정 여부를 먼저 확인하세요`);
  }
  if (r === '2027' && String(moved_year || '')) {
    notes.push('2027. 1. 1. 전에 종전 제32조③(10년 범위)으로 연장받은 철이면 종전 규정이 적용됩니다(부칙 제16조②) — 연장 승인 기록을 확인하세요');
  }
  if (/^10년|^5년|^3년|^1년|^2년|^20년/.test(ret)) {
    notes.push('30년 미만 보존기간 — 영구 이관 대상이 아닙니다. 기록관 보존기간이 끝나면 평가심의를 거쳐 폐기 또는 보존 재책정(공공기록물법 제27조①·시행령 제43조①)');
  }

  // 기산일 규정은 연도를 셀 때마다 쓰이므로 마지막에 둔다(핵심 조문을 앞세운다).
  useArt('시행령 제26조③');
  return {
    input: { end, form, retention, classified, org, rule: r, today },
    base: iso(base, 1, 1),
    office: { current: curDue, next: newDue, currentMax: curMax, nextMax: newMax, applied: due, limit, state },
    permanent: { target: isLong, year: permanent },
    articles,
    notes,
  };
}

export const TRANSFER_RULES = { SWITCH, LAW_SWITCH, ENACT, isLongTerm };
