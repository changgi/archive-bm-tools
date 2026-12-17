#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""기록물관리법령 ↔ 12개 도구 의존성 그래프 빌더 → data/law-graph.json

    python3 scripts/build_law_graph.py
    python3 scripts/build_law_graph.py --check
    python3 scripts/build_law_graph.py --impact "공공기록물법 제19조"
    python3 scripts/build_law_graph.py --mermaid docs/law-graph.mmd

무엇을 하나
  · data/retention.json.gz 의 법정 최소 기준 51행(28개 법령)에서 법령 → 조문 → 기준을 잇는다.
  · data/tool-law-map.json 의 도구별 근거 조문을 같은 노드에 잇는다.
  · 조문 하나가 바뀌면 **어떤 기준·도구가 함께 움직이는지**(역방향)를 뽑는다.

원칙
  · 읽기 전용 · 네트워크 없음 · 같은 원천 → 같은 바이트
  · 근거가 없는 도구는 비워 둔다(없는 연결을 만들지 않는다).
"""
from __future__ import annotations

import sys as _sys
for _s in (_sys.stdout, _sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

import argparse
import gzip
import hashlib
import json
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
RET = os.path.join(ROOT, "data", "retention.json.gz")
MAP = os.path.join(ROOT, "data", "tool-law-map.json")
OUT = os.path.join(ROOT, "data", "law-graph.json")

RE_ART = re.compile(r"제\s*\d+\s*조(?:\s*의\s*\d+)?")
# 항 표기(①~⑳)가 붙은 조문 — 판정 근거(basis)는 '제53조의2①'처럼 항까지 인용한다.
RE_ART_MARK = re.compile(r"^제\d+조(?:의\d+)?[①-⑲⑳]$")


def law_key(law):
    """'공공기록물 관리에 관한 법률' · '공공기록물법' → 같은 키."""
    s = re.sub(r"\s+", "", str(law or ""))
    s = s.replace("공공기록물관리에관한법률", "공공기록물법")
    return s


def articles_of(art):
    """'제42조·시행령 제22조②1호' → ['제42조', '시행령 제22조'] 같은 표기 조각."""
    parts = re.split(r"[·,]", str(art or ""))
    out = []
    for p in parts:
        for m in RE_ART.finditer(p):
            prefix = "시행령 " if "시행령" in p else ""
            out.append(prefix + re.sub(r"\s+", "", m.group(0)))
    return out


def build():
    ret = json.load(gzip.open(RET, "rt", encoding="utf-8"))
    tool_map = json.load(open(MAP, encoding="utf-8"))

    nodes, edges = {}, []
    def node(nid, **kw):
        if nid not in nodes:
            nodes[nid] = {"id": nid, **kw}
        return nodes[nid]

    def edge(a, b, kind, label=""):
        if a == b:
            return
        for e in edges:
            if e["from"] == a and e["to"] == b and e["kind"] == kind:
                return
        edges.append({"from": a, "to": b, "kind": kind, "label": label})

    # 법정 최소 기준 51행 → 법령 노드 + 조문 노드 + 기준 노드
    for row in ret["minimum"]:
        law = law_key(row.get("law"))
        lid = f"LAW:{law}"
        node(lid, kind="law", label=row.get("law"), article=None)
        sid = f"STD:{row['i']:02d}"
        node(sid, kind="standard", label=row.get("what") or "", article=None,
             period=row.get("per"), law=row.get("law"), art=row.get("art"),
             effective=row.get("eff"), nature=row.get("nat"))
        edge(lid, sid, "defines", f"{row.get('per')}")
        for art in articles_of(row.get("art")):
            aid = f"{lid}:{art}"
            node(aid, kind="article", label=art, law=row.get("law"), article=art)
            edge(aid, sid, "yields", row.get("per") or "")
        # 같은 조문을 항까지 적은 표기(예: 사학기관 재무ㆍ회계 규칙 제53조의2①)도 노드로 둔다.
        #   판정 행의 근거는 법정 최소 행의 조문 표기를 그대로 인용하므로, 항 노드가 없으면 해소되지 않는다.
        for part in re.split(r"[·,]", str(row.get("art") or "")):
            art = re.sub(r"\s+", "", part)
            if RE_ART_MARK.match(art):
                aid = f"{lid}:{art}"
                node(aid, kind="article", label=art, law=row.get("law"), article=art)
                edge(aid, sid, "yields", row.get("per") or "")

    # 공공기록물법 본법 조문 노드(도구 근거) — 최소 기준 표에 없을 수 있어 따로 만든다
    TOOL_LAWS = {"법": "공공기록물법", "시행령": "공공기록물법시행령"}
    def tool_law_node(ref):
        ref_l = ref.strip()
        if ref_l.startswith("부칙"):
            lid = "LAW:공공기록물법"
            art = ref_l.replace(" ", "")
            aid = f"{lid}:{art}"
            node(lid, kind="law", label="공공기록물 관리에 관한 법률", article=None)
            node(aid, kind="article", label=art, law="공공기록물 관리에 관한 법률", article=art)
            return aid
        m = re.match(r"^(법|시행령)?\s*(제.*)$", ref_l)
        if not m:
            return None
        prefix, art = m.group(1) or "법", re.sub(r"\s+", "", m.group(2))
        law_name = TOOL_LAWS.get(prefix)
        lid = f"LAW:{law_name}"
        aid = f"{lid}:{art}"
        node(lid, kind="law", label="공공기록물 관리에 관한 법률" if prefix == "법" else "공공기록물 관리에 관한 법률 시행령",
             article=None)
        node(aid, kind="article", label=art, law=law_name, article=art)
        if prefix == "시행령":
            edge(f"LAW:공공기록물법", lid, "delegates", "시행령 위임")
        return aid

    tools = []
    for t in tool_map["tools"]:
        tid = f"TOOL:{t['id']}"
        node(tid, kind="tool", label=t["id"], article=None, role=t["role"], judges=t.get("judges", False))
        tools.append(t["id"])
        for ref in t.get("laws", []):
            aid = tool_law_node(ref)
            if aid:
                edge(tid, aid, "cites", ref)

    # 역방향 색인 — 조문이 바뀌면 무엇이 움직이는가
    rev = {}
    for e in edges:
        rev.setdefault(e["to"], []).append(e["from"])
    impact = {}
    for nid, n in nodes.items():
        if n["kind"] != "article":
            continue
        seen, frontier, depth = {nid}, [nid], 0
        while frontier and depth < 3:
            nxt = []
            for cur in frontier:
                for prev in rev.get(cur, []):
                    if prev not in seen:
                        seen.add(prev)
                        nxt.append(prev)
            frontier, depth = nxt, depth + 1
        impact[nid] = {
            "tools": sorted(x.split(":", 1)[1] for x in seen if x.startswith("TOOL:")),
            "standards": sorted(x for x in seen if x.startswith("STD:")),
            "upstream": sorted(x for x in seen if x != nid and x.startswith("LAW:")),
        }

    graph = {
        "meta": {
            "name": "기록물관리법령 ↔ 도구 의존성 그래프",
            "version": "1.0.0",
            "source": ["data/retention.json.gz:minimum", "data/tool-law-map.json"],
            "tools": len(tools),
            "standards": sum(1 for n in nodes.values() if n["kind"] == "standard"),
            "laws": sum(1 for n in nodes.values() if n["kind"] == "law"),
            "articles": sum(1 for n in nodes.values() if n["kind"] == "article"),
            "external_send": "0 bytes",
        },
        "stats": {
            "nodes": len(nodes),
            "edges": len(edges),
            "cites": sum(1 for e in edges if e["kind"] == "cites"),
            "yields": sum(1 for e in edges if e["kind"] == "yields"),
            "judging_tools": sum(1 for t in tool_map["tools"] if t.get("judges")),
        },
        "nodes": sorted(nodes.values(), key=lambda n: n["id"]),
        "edges": edges,
        "impact": impact,
    }
    graph["sha256"] = hashlib.sha256(
        json.dumps(graph, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()
    return graph


def mermaid(graph, limit=40):
    lines = ["graph LR"]
    for n in graph["nodes"]:
        if n["kind"] == "law":
            lines.append(f'  {n["id"].replace(":", "_").replace(" ", "_")}["{n["label"]}"]')
    arts = [n for n in graph["nodes"] if n["kind"] == "article"][:limit]
    for n in arts:
        aid = n["id"].replace(":", "_").replace(" ", "_")
        lines.append(f'  {aid}["{n["label"]}"]')
        lines.append(f'  {n["id"].split(":")[0].replace(":", "_").replace(" ", "_")} --> {aid}')
    for n in graph["nodes"]:
        if n["kind"] == "tool":
            tid = n["id"].replace(":", "_")
            lines.append(f'  {tid}(["{n["label"]}"])')
            for e in graph["edges"]:
                if e["from"] == n["id"] and e["kind"] == "cites":
                    lines.append(f'  {tid} -.-> {e["to"].replace(":", "_").replace(" ", "_")}')
    return "\n".join(lines)


def main(argv=None):
    ap = argparse.ArgumentParser(description="기록물관리법령 ↔ 도구 의존성 그래프")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--impact", default=None, help='예: "시행령 제26조"')
    ap.add_argument("--mermaid", default=None)
    a = ap.parse_args(argv)
    graph = build()

    if a.check:
        if not os.path.exists(OUT):
            print("그래프 파일이 없습니다 — 먼저 빌드하세요.")
            return 1
        same = json.load(open(OUT, encoding="utf-8"))["sha256"] == graph["sha256"]
        print(f"nodes {graph['stats']['nodes']} · edges {graph['stats']['edges']} · "
              f"{'OK(원천과 일치)' if same else '갱신 필요'}")
        return 0 if same else 1

    if a.impact:
        q = re.sub(r"\s+", "", a.impact)
        want_decree = q.startswith("시행령")
        q = q[3:] if want_decree else q
        want_addenda = q.startswith("부칙")
        q = q[2:] if want_addenda else q
        if q.startswith("법제"):
            q = q[1:]
        hits = []
        for n in graph["nodes"]:
            if n["kind"] != "article":
                continue
            label = re.sub(r"[①②③④⑤⑥⑦⑧⑨]", "", str(n.get("article") or n.get("label")))
            is_addenda = label.startswith("부칙")
            if want_addenda != is_addenda:
                continue
            body = label[2:] if is_addenda else label
            if not (body == q or body.startswith(q + "의") or body.startswith(q)):
                continue
            law = str(n.get("law") or "")
            if want_decree != ("시행령" in law or "시행령" in str(n.get("id"))):
                continue
            hits.append(n["id"])
        if not hits:
            print("그래프에 없는 조문입니다. 예: --impact \"시행령 제26조\"")
            return 1
        for k in hits:
            print(json.dumps({"node": k, **graph["impact"][k]}, ensure_ascii=False, indent=2))
        return 0

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(graph, f, ensure_ascii=False, indent=1)
    s = graph["stats"]
    print(f"data/law-graph.json · 노드 {s['nodes']} · 간선 {s['edges']} "
          f"(인용 {s['cites']} · 기준 {s['yields']}) · 판정 도구 {s['judging_tools']}/{graph['meta']['tools']}")
    if a.mermaid:
        with open(a.mermaid, "w", encoding="utf-8") as f:
            f.write(mermaid(graph))
        print(f"→ {a.mermaid}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
