#!/usr/bin/env node
// measure-facts.mjs — README·문서에 적는 수치를 코드·데이터에서 다시 잰다.
//   node scripts/measure-facts.mjs
// 문서에 적힌 숫자의 유일한 출처가 되려고 만든 스크립트다. scripts/verify_doc_sync.py 의 probe 가
// 여기 값을 읽어 문서와 대조한다(문서 ↔ 코드). 규칙: 세는 대상은 «등록 원본»이다 —
// 법령 조문은 statutory_catalog.csv, 도구는 route.js 의 server.tool 등록, 스킬은 skills/ 폴더.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

// 1) 법령 조문 10,084행 — CSV 는 따옴표 안 줄바꿈이 있을 수 있어 «레코드» 로 센다
function countCsvRows(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  let rows = 0;
  let q = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '"') {
      if (q && text[i + 1] === '"') i += 1;
      else q = !q;
    } else if (c === '\n' && !q) rows += 1;
  }
  if (text.length && !text.endsWith('\n')) rows += 1;
  return Math.max(0, rows - 1); // 머리글 제외
}

const catalog = path.join(ROOT, 'plugins/records-skills/skills/retention-review/assets/law/statutory_catalog.csv');
const route = read('mcp/app/api/[transport]/route.js');

const facts = {
  catalog_rows: countCsvRows(catalog),
  mcp_tools: [...route.matchAll(/server\.tool\('([a-z_]+)'/g)].length,
  skills: fs.readdirSync(path.join(ROOT, 'plugins/records-skills/skills'), { withFileTypes: true })
    .filter((d) => d.isDirectory()).length,
  mcp_suites: fs.readdirSync(path.join(ROOT, 'mcp/scripts'))
    .filter((f) => /^test-.*\.mjs$/.test(f) && f !== 'test-all.mjs').length,
};
console.log(JSON.stringify(facts, null, 2));
