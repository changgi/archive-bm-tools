#!/usr/bin/env python3
"""소개 페이지 다시 만들기: 저장소 README의 스킬 표와 MCP 체험 데이터를 template.html에 넣고 index.html을 쓴다.

사용(저장소 최상위 폴더에서):
    node docs/promo/build_demo.mjs     # mcp/lib/bm.js로 1클릭 체험 답 계산 → docs/promo/demo.json
    python docs/promo/make.py          # README 스킬 표 + demo.json → docs/promo/index.html
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(HERE, "..", "..", "README.md"), encoding="utf-8").read()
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
for left in ("__SKILLS__", "__DEMO__"):
    if left in html:
        raise SystemExit(f"{left} 자리가 남아 있습니다 — template.html을 확인하세요.")
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(html)
print(f"스킬 {len(out)}종 · 체험 {len(demo['search'])}+{len(demo['transfer'])}+{len(demo['compare'])} → docs/promo/index.html")
