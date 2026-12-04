#!/usr/bin/env python3
"""소개 페이지 다시 만들기.

template.html에 다음을 넣어 index.html을 쓴다.
  1) README 스킬 표 → __SKILLS__
  2) docs/promo/demo.json(1클릭 체험 답) → __DEMO__
  3) 규칙 엔진 본문(mcp/lib/rules.js · transfer.js · batch.js · schedule.js) → __ENGINE__
     — 브라우저에서 도는 코드가 곧 MCP 서버(bm.js)가 쓰는 코드다. import만 걷어 내고 그대로 넣는다.
  4) MCP 도구 수(route.js의 server.tool 수) → __TOOLS__ — 도구를 더하면 배지가 따라온다.

사용(저장소 최상위 폴더에서):
    node docs/promo/build_demo.mjs     # mcp/lib/bm.js로 1클릭 체험 답 계산 → docs/promo/demo.json
    python docs/promo/make.py          # README 스킬 표 + demo.json + 규칙 엔진 → docs/promo/index.html
"""
import hashlib
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))

ENGINE_FILES = [
    ("mcp/lib/rules.js", "__RULES_SHA__"),
    ("mcp/lib/transfer.js", "__TRANSFER_SHA__"),
    ("mcp/lib/batch.js", "__BATCH_SHA__"),
    ("mcp/lib/schedule.js", "__SCHEDULE_SHA__"),
]


def plain_js(src: str) -> str:
    """모듈 본문에서 import 줄을 빼고 export 표시만 걷어 낸다(한 함수 안에 넣어 돌린다)."""
    out = []
    for line in src.splitlines():
        s = line.strip()
        if s.startswith("import ") and s.endswith(";"):
            continue
        if s.startswith("export {"):
            continue
        if s.startswith("export "):
            line = line.replace("export ", "", 1)
        out.append(line)
    return "\n".join(out)


def engine() -> str:
    """세 순수 모듈을 한 함수 본문으로 — 페이지에서 window.BM_BATCH로 쓴다."""
    parts = []
    for rel, _ in ENGINE_FILES:
        path = os.path.join(ROOT, rel)
        src = open(path, encoding="utf-8").read()
        if "node:" in src:
            raise SystemExit(f"{rel}에 node: 모듈이 있습니다 — 브라우저에서 돌 수 없습니다.")
        parts.append(f"// ── {rel} ──\n{plain_js(src)}")
    return "\n\n".join(parts)


s = open(os.path.join(ROOT, "README.md"), encoding="utf-8").read()
out = []
for icon, name, n, body in re.findall(r"<summary><b>(\S+) (.+?) \((\d+)\)</b></summary>(.*?)</details>", s, re.S):
    for m in re.finditer(r"^\| (🆕 )?\[([a-z0-9-]+)\]\([^)]*\) \| (.+?) \|$", body, re.M):
        out.append({"cat": name, "id": m.group(2), "desc": re.sub(r"🆕 ?", "", m.group(3)).replace("**", ""),
                    "new": bool(m.group(1)) or "🆕" in m.group(3)})
tpl = open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
demo_path = os.path.join(HERE, "demo.json")
demo = json.load(open(demo_path, encoding="utf-8"))

html = tpl.replace("__SKILLS__", json.dumps(out, ensure_ascii=False)).replace(
    "__DEMO__", json.dumps(demo, ensure_ascii=False, separators=(",", ":")))
html = html.replace("__ENGINE__", engine())
# 도구 수는 MCP 라우트가 진실 — 배지가 서버와 어긋나지 않게 파일에서 센다.
route = open(os.path.join(ROOT, "mcp/app/api/[transport]/route.js"), encoding="utf-8").read()
n_tools = len(re.findall(r"server\.tool\('", route))
html = html.replace("__TOOLS__", str(n_tools))
for rel, token in ENGINE_FILES:
    digest = hashlib.sha256(open(os.path.join(ROOT, rel), "rb").read()).hexdigest()[:16]
    html = html.replace(token, digest)
for left in ("__SKILLS__", "__DEMO__", "__ENGINE__", "__TOOLS__", "__RULES_SHA__", "__TRANSFER_SHA__", "__BATCH_SHA__", "__SCHEDULE_SHA__"):
    if left in html:
        raise SystemExit(f"{left} 자리가 남아 있습니다 — template.html을 확인하세요.")
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(html)
print(f"스킬 {len(out)}종 · 체험 {len(demo['search'])}+{len(demo['transfer'])}+{len(demo['compare'])}"
      f"+{len(demo.get('batch', []))} · 법정 최소 {len(demo.get('minima', []))}행 · MCP 도구 {n_tools}종"
      f" → docs/promo/index.html")
