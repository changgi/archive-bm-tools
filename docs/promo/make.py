#!/usr/bin/env python3
"""소개 페이지 다시 만들기.

template.html에 다음을 넣어 index.html을 쓴다.
  1) README 스킬 표 → __SKILLS__
  2) docs/promo/demo.json(1클릭 체험 답) → __DEMO__
  3) 규칙 엔진 본문(mcp/lib/rules.js · transfer.js · batch.js · schedule.js · agenda.js · resolution.js · notification.js · matrix.js · rereview.js · precheck.js) → __ENGINE__
     — 브라우저에서 도는 코드가 곧 MCP 서버(bm.js)가 쓰는 코드다. import만 걷어 내고 그대로 넣는다.
     brief.js도 같은 방식 — 6번 탭의 A4 1장 결재 브리핑(KO/EN)이 서버와 같은 판정 결과를 쓴다.
  4) MCP 도구 수(route.js의 server.tool 수) → __TOOLS__ — 도구를 더하면 배지가 따라온다.
  5) 「기관공통 단위과제 준칙」 CSV 1,329행 → __UNITS__ (행 수 __UNITS_N__ · 지문 __UNITS_SHA__)
     — 검색 탭이 브라우저 안에서 찾고 CSV로 내보내는 자료. 서버에서 받아 오지 않고 페이지에 싣는다.

사용(저장소 최상위 폴더에서):
    node docs/promo/build_demo.mjs     # mcp/lib/bm.js로 1클릭 체험 답 계산 → docs/promo/demo.json
    python docs/promo/make.py          # README 스킬 표 + demo.json + 규칙 엔진 + 단위과제 준칙 → docs/promo/index.html
"""
import csv
import datetime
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
    ("mcp/lib/agenda.js", "__AGENDA_SHA__"),
    ("mcp/lib/resolution.js", "__RESOLUTION_SHA__"),
    ("mcp/lib/notification.js", "__NOTIFICATION_SHA__"),
    ("mcp/lib/matrix.js", "__MATRIX_SHA__"),
    ("mcp/lib/rereview.js", "__REREVIEW_SHA__"),
    ("mcp/lib/precheck.js", "__PRECHECK_SHA__"),
    ("mcp/lib/survey.js", "__SURVEY_SHA__"),
    ("mcp/lib/trend.js", "__TREND_SHA__"),
    ("mcp/lib/brief.js", "__BRIEF_SHA__"),
]

# 단위과제 검색 탭이 쓰는 자료 — 준칙 CSV를 열 이름 그대로 싣는다(브라우저가 이 순서로 읽는다).
UNIT_CSV = "plugins/records-skills/skills/retention-review/assets/common/common_task_criteria.csv"
UNIT_COLS = ["기관유형", "구분", "분류번호", "소기능·분류체계", "단위과제명", "보존기간",
             "업무설명", "보존기간책정사유", "기록물유형", "출처"]


def units():
    """준칙 CSV → (행 배열, 지문) — 빈 칸은 빈 문자열로 두어 열 수가 흔들리지 않게 한다."""
    path = os.path.join(ROOT, UNIT_CSV)
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    missing = [c for c in UNIT_COLS if rows and c not in rows[0]]
    if missing:
        raise SystemExit(f"단위과제 CSV에 열이 없습니다: {', '.join(missing)}")
    data = [[(r.get(c) or "").strip() for c in UNIT_COLS] for r in rows]
    digest = hashlib.sha256(open(path, "rb").read()).hexdigest()[:16]
    return data, digest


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
unit_rows, unit_sha = units()
html = html.replace("__UNITS_N__", str(len(unit_rows))).replace("__UNITS_SHA__", unit_sha)
html = html.replace("__UNITS__", json.dumps(unit_rows, ensure_ascii=False, separators=(",", ":")))
# 도구 수는 MCP 라우트가 진실 — 배지가 서버와 어긋나지 않게 파일에서 센다.
route = open(os.path.join(ROOT, "mcp/app/api/[transport]/route.js"), encoding="utf-8").read()
n_tools = len(re.findall(r"server\.tool\('", route))
html = html.replace("__TOOLS__", str(n_tools))
# 푸터의 판 번호는 마켓플레이스 정의가 진실 — 스킬을 올리면 푸터도 따라온다.
market = json.load(open(os.path.join(ROOT, ".claude-plugin", "marketplace.json"), encoding="utf-8"))
version = next((p.get("version") for p in market.get("plugins", []) if p.get("name") == "records-skills"), None)
if not version:
    raise SystemExit("marketplace.json에 records-skills 버전이 없습니다.")
html = html.replace("__VERSION__", "v" + version)
# 갱신일은 이 페이지를 다시 만든 날(KST) — 페이지를 고치면 날짜도 함께 움직인다.
html = html.replace("__UPDATED__", datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime("%Y-%m-%d"))
for rel, token in ENGINE_FILES:
    digest = hashlib.sha256(open(os.path.join(ROOT, rel), "rb").read()).hexdigest()[:16]
    html = html.replace(token, digest)
for left in ("__SKILLS__", "__DEMO__", "__ENGINE__", "__TOOLS__", "__RULES_SHA__", "__TRANSFER_SHA__", "__BATCH_SHA__", "__SCHEDULE_SHA__", "__AGENDA_SHA__", "__RESOLUTION_SHA__", "__NOTIFICATION_SHA__", "__MATRIX_SHA__", "__REREVIEW_SHA__", "__PRECHECK_SHA__", "__SURVEY_SHA__", "__TREND_SHA__", "__BRIEF_SHA__",
             "__UNITS__", "__UNITS_N__", "__UNITS_SHA__", "__VERSION__", "__UPDATED__"):
    if left in html:
        raise SystemExit(f"{left} 자리가 남아 있습니다 — template.html을 확인하세요.")
open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(html)
print(f"스킬 {len(out)}종 · 체험 {len(demo['search'])}+{len(demo['transfer'])}+{len(demo['compare'])}"
      f"+{len(demo.get('batch', []))} · 법정 최소 {len(demo.get('minima', []))}행 · MCP 도구 {n_tools}종"
      f" · 단위과제 {len(unit_rows)}행({unit_sha})"
      f" → docs/promo/index.html")
