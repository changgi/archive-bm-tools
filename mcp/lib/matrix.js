// 보존기간 × 처분구분 교차 매트릭스 — 단위과제 준칙을 판정 엔진에 그대로 넣어
//   7종 보존기간 × 3종 처분(이관·폐기·보류)으로 센다. 여기서 다시 판정하지 않고 batch.js judgeRow가 낸 답만 센다.
//   import 문은 빌드 때 걷어 내고 페이지에 그대로 넣는다(make.py) — 페이지에서 도는 코드가 곧 이 파일이다.
//
//   칸의 뜻
//     이관     — 영구(준영구·30년은 2027년 개정 확인 뒤 확정)
//     폐기     — 보존기간 만료로 평가심의에 가는 건(폐기 또는 보존기간 재책정, 법 제27조①·시행령 제43조①)
//     보류     — 지금 결론을 낼 수 없는 건(개정 시행령 확인·법정 최소 미달·기간 미확인)
import { judgeRow } from './batch.js';
import { rankOf } from './rules.js';

// 매트릭스 세로축 — 준칙 CSV의 보존기간 7종 그대로
export const MATRIX_PERIODS = ['영구', '준영구', '30년', '10년', '5년', '3년', '1년'];

// 가로축 — 판정 disposition 값과 화면에 쓸 열 이름. 폐기 칸은 평가심의(= 폐기 또는 재책정)를 뜻한다.
export const MATRIX_DISPOSITIONS = [
  ['이관', '이관'],
  ['평가심의', '폐기'],
  ['보류', '보류'],
];

// 단위과제 한 줄 → 판정. 준칙 CSV 행(배열)과 {name, retention} 객체를 모두 받는다.
export function judgeUnits(rowsIn, opts = {}) {
  const rows = Array.isArray(rowsIn) ? rowsIn : [];
  const year = Number(opts.year);
  const today = opts.today;
  const minima = Array.isArray(opts.minima) ? opts.minima : [];
  return rows.map((row) => {
    const arr = Array.isArray(row);
    const name = arr ? row[4] : row && (row.name ?? row.단위과제명);
    const retention = arr ? row[5] : row && (row.retention ?? row.period);
    return judgeRow(
      { name, retention, end_year: year, form: opts.form || '전자', org: opts.org || '기록관' },
      { today, minima },
    );
  });
}

// 판정 결과 → 교차 표. cells[보존기간][disposition] = 건수, extras = 7종 밖의 기간.
export function disposeMatrix(rowsIn, opts = {}) {
  const judged = judgeUnits(rowsIn, opts);
  const cells = {};
  for (const p of MATRIX_PERIODS) cells[p] = { 이관: 0, 평가심의: 0, 보류: 0, 계: 0 };
  const extras = new Map();
  const columns = { 이관: 0, 평가심의: 0, 보류: 0 };
  const totals = { 계: judged.length };
  for (const r of judged) {
    const disp = r.disposition;
    columns[disp] += 1;
    if (cells[r.bucket]) {
      cells[r.bucket][disp] += 1;
      cells[r.bucket].계 += 1;
    } else {
      const line = extras.get(r.bucket) || { bucket: r.bucket, 이관: 0, 평가심의: 0, 보류: 0, 계: 0 };
      line[disp] += 1;
      line.계 += 1;
      extras.set(r.bucket, line);
    }
  }
  return {
    year: Number(opts.year) || null,
    periods: MATRIX_PERIODS,
    columns: MATRIX_DISPOSITIONS,
    cells,
    // 7종 밖의 기간(25년·40년…)도 긴 기간부터 — 그냥 둔 삽입 순서는 입력 순서에 따라 흔들린다
    extras: [...extras.values()].sort((a, b) => (rankOf(b.bucket) ?? -1) - (rankOf(a.bucket) ?? -1)),
    totals: { ...totals, 이관: columns.이관, 평가심의: columns.평가심의, 보류: columns.보류 },
    judged,
  };
}
