#!/usr/bin/env node
// 소개 페이지(docs/promo/index.html)의 체험 엔진을 mcp/lib/*.js 최신 본문으로 다시 만든다.
//
//   node mcp/scripts/sync-promo-engine.mjs          # 다시 만들고 바뀐 파일만 알린다
//   node mcp/scripts/sync-promo-engine.mjs --check  # 바뀔 것이 있으면 종료코드 1
//
// 왜 필요한가
//   페이지는 서버(MCP)와 같은 판정 코드를 돌려야 한다 — lib/*.js를 고치고 페이지를 다시 만들지 않으면
//   서버와 화면의 판정이 갈라진다(감사에서 실제로 확인). 빌드 때 make.py가 하던 일(주석 한 줄의 해시
//   목록 + lib 본문을 import 없이 페이지 안에 넣기)을 저장소 안에서 재현한다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // mcp/
const PAGE = path.join(ROOT, '..', 'docs', 'promo', 'index.html');
// 페이지에 들어가는 순서 — 서로를 참조하는 순서(뒤 파일이 앞 파일의 함수를 쓴다)를 지켜야 한다.
const LIBS = ['rules', 'transfer', 'batch', 'schedule', 'agenda', 'resolution', 'notification',
  'matrix', 'rereview', 'precheck', 'survey', 'trend', 'brief'];

const sha16 = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);

// lib 본문 → 페이지에 넣을 수 있는 형태: import 문 제거, export 키워드 제거
function transform(src) {
  const out = [];
  const lines = src.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^import\s/.test(line)) {
      // 여러 줄 import(... from '...';)도 한 번에 걷어 낸다
      if (!/;\s*$/.test(line)) {
        while (i + 1 < lines.length && !/;\s*$/.test(lines[i])) i += 1;
      }
      continue;
    }
    out.push(line.replace(/^export\s+(const|function|let|var|class|async\s+function)\s/, '$1 '));
  }
  return out.join('\n').replace(/\n+$/, '');
}

const page = fs.readFileSync(PAGE, 'utf8');
const pageLines = page.split('\n');

const first = pageLines.findIndex((l) => l.startsWith(`// ── mcp/lib/${LIBS[0]}.js ──`));
const glue = pageLines.findIndex((l) => /^return \{judgeBatch,/.test(l));
if (first < 0 || glue < 0) {
  console.error('페이지 구조를 찾지 못했습니다 — docs/promo/index.html 의 엔진 구간을 확인하세요.');
  process.exit(2);
}

const blocks = [];
const hashParts = [];
for (const [i, name] of LIBS.entries()) {
  const file = path.join(ROOT, 'lib', `${name}.js`);
  const raw = fs.readFileSync(file);
  hashParts.push(`${name}.js sha256:${sha16(raw)}`);
  blocks.push(`// ── mcp/lib/${name}.js ──`, transform(raw.toString('utf8')));
  if (i < LIBS.length - 1) blocks.push('');
}
const engineBody = blocks.join('\n');

// 해시 목록이 들어 있는 주석 줄(첫 lib 주석보다 몇 줄 위)을 새 해시로 바꾼다
const bannerIdx = pageLines.slice(0, first).map((l, i) => (/sha256:/.test(l) ? i : -1)).filter((i) => i >= 0).pop();
if (bannerIdx == null || first - bannerIdx > 5) {
  console.error('해시 주석 줄을 찾지 못했습니다.');
  process.exit(2);
}
const banner = pageLines[bannerIdx];
const newBanner = banner.includes('rules.js sha256:')
  ? banner.replace(/rules\.js sha256:[\s\S]*?(?= \*\/)/, hashParts.join(' · '))
  : banner;

const next = [
  ...pageLines.slice(0, bannerIdx),
  newBanner,
  ...pageLines.slice(bannerIdx + 1, first),
  ...engineBody.split('\n'),
  ...pageLines.slice(glue),
].join('\n');

const changed = next !== page;
if (process.argv.includes('--check')) {
  if (changed) console.error('페이지가 lib/*.js 와 다릅니다 — node mcp/scripts/sync-promo-engine.mjs 로 다시 만드세요.');
  process.exit(changed ? 1 : 0);
}
if (!changed) {
  console.log('이미 최신입니다.');
} else {
  fs.writeFileSync(PAGE, next);
  console.log(`docs/promo/index.html 엔진을 다시 만들었습니다 (${LIBS.length}개 lib).`);
}
