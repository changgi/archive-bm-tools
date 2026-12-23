#!/usr/bin/env node
// test-all.mjs — mcp/ 의 시험 suite 를 빠짐없이 한 번에 돌린다.
//
// 왜: 2026-12-17 실측에서 `npm test` 가 rules·bounds·batch 세 개만 돌고 있었고, 그 사이 `test-trend.mjs`
//     는 46/47 로 실패하고 있었다(페이지 탭 이름이 이모지 없이 바뀐 것을 잡음). 초록은 "돌린 것"의 초록일
//     뿐이라, 돌리지 않는 suite 가 있으면 저장소는 조용히 빨간 채로 남는다.
//
//   node scripts/test-all.mjs
//   node scripts/test-all.mjs --only trend,brief
//
// 각 suite 는 스스로 종료코드로 답한다(0 통과 · 그 밖은 실패). 여기서는 하나라도 0이 아니면 1로 끝난다.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SUITES = ['rules', 'bounds', 'batch', 'brief', 'semantic', 'trend', 'search'];

const args = process.argv.slice(2);
const onlyArg = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const only = onlyArg ? onlyArg.split(',').map((s) => s.trim()).filter(Boolean) : null;
const list = only ? SUITES.filter((s) => only.includes(s)) : SUITES;

const rows = [];
let failed = 0;
for (const name of list) {
  const file = path.join(HERE, `test-${name}.mjs`);
  if (!existsSync(file)) {
    console.log(`\n== test-${name}.mjs — 파일 없음`);
    rows.push([name, 'MISSING', null]);
    failed += 1;
    continue;
  }
  console.log(`\n== test-${name}.mjs`);
  const r = spawnSync(process.execPath, [file], { stdio: 'inherit', cwd: path.dirname(HERE) });
  const ok = r.status === 0;
  if (!ok) failed += 1;
  rows.push([name, ok ? 'PASS' : 'FAIL', r.status]);
}

console.log('\n──────── 시험 요약 ────────');
for (const [name, verdict, code] of rows) {
  console.log(`${verdict.padEnd(7)} test-${name}.mjs${verdict === 'PASS' ? '' : ` (exit ${code})`}`);
}
const passed = rows.filter((r) => r[1] === 'PASS').length;
console.log(`\nRESULT: ${failed ? 'FAIL' : 'PASS'} — ${passed}/${rows.length} suite`);
process.exit(failed ? 1 : 0);
