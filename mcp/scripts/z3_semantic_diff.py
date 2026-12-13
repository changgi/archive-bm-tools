#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""처분 판정 개정 영향 검증 — 로컬 Z3 Semantic Diff (외부 전송 0 bytes).

    python3 scripts/z3_semantic_diff.py                          # 기본 프리셋(이관 기준 30→20년)
    python3 scripts/z3_semantic_diff.py --amendment data/amendments/long_20y.json
    python3 scripts/z3_semantic_diff.py --all                    # 프리셋 전부
    python3 scripts/z3_semantic_diff.py --json out.json          # 기계 판독 결과
    python3 scripts/z3_semantic_diff.py --artifact data/semantic-diff.json
    python3 scripts/z3_semantic_diff.py --rule D3_REVIEW

무엇을 하나
  1. data/disposition_predicates.json 의 형식 술어를 지금 기준값(defaults·assumptions)으로 세운다.
  2. 개정안(amendment JSON)으로 기준값을 덮어써 새 술어를 세운다.
  3. 두 술어의 판정이 갈리는 기록물이 있는지 Z3(SMT)로 **결정**하고, 있으면 그 경계에서
     **구체적 반례 기록물**(보존기간·법정 최소·영구/준영구·비밀 여부 조합)을 만들어 보여 준다.
       · 판정 변화 — 개정 전후로 경보/정상이 뒤집히는 입력이 존재한다(반례 제시)
       · 명세상 동등 — 그런 입력이 없다는 것을 Z3 가 증명했다(unsat)
       · 검토 필요 — 어느 한쪽 술어가 도메인 안에서 발동 불가(죽은 규칙)

결정성
  판정(SAT/UNSAT)은 Z3 가 하고, 반례는 임계값 경계에서 뽑은 후보 격자를 결정적으로 훑어
  '가장 작고 가장 흔한 규모'의 예시를 고른다. 같은 개정안이면 같은 반례·같은 바이트가 나온다.

지키는 것
  · 외부 전송 0 bytes — z3-solver 는 이 프로세스 안에서만 돈다. 어떤 문서·거래도 나가지 않는다.
  · 판정은 여전히 mcp/lib/batch.js 가 한다. 이 도구는 '법령·기준표를 바꾸면 어떤 기록물의 처분이
    뒤집히는가'를 사전에 확인하는 검증기이며, 실무 판정을 대체하지 않는다.
"""
from __future__ import annotations

import sys as _kofiu_sys  # KOFIU_UTF8_CONSOLE — Windows CP949 콘솔에서도 한글이 깨지지 않게
for _kofiu_stream in (_kofiu_sys.stdout, _kofiu_sys.stderr):
    try:  # pragma: no cover — 콘솔이 없는 환경(임베디드)에서는 조용히 넘어간다
        _kofiu_stream.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

import argparse
import ast
import hashlib
import itertools
import json
import os
from fractions import Fraction

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SPEC_PATH = os.path.join(ROOT, "data", "disposition_predicates.json")
AMEND_DIR = os.path.join(ROOT, "data", "amendments")

try:
    from z3 import And, Int, Not, Or, Real, RealVal, IntVal, Solver, sat, simplify
except ImportError:  # pragma: no cover — 안내 문구만 다르다
    print("z3-solver 가 필요합니다:  pip install z3-solver", file=_kofiu_sys.stderr)
    raise

# 술어식에 쓸 수 있는 것만 — 임의 코드 실행을 막는 화이트리스트
NODE_OK = (ast.Expression, ast.BoolOp, ast.UnaryOp, ast.Compare, ast.BinOp, ast.Name,
           ast.Constant, ast.Load, ast.And, ast.Or, ast.Not, ast.Eq, ast.NotEq, ast.Lt,
           ast.LtE, ast.Gt, ast.GtE, ast.Add, ast.Sub, ast.Mult, ast.USub)
BINOP = {ast.Add: lambda a, b: a + b, ast.Sub: lambda a, b: a - b, ast.Mult: lambda a, b: a * b}
CMPOP = {ast.Eq: lambda a, b: a == b, ast.NotEq: lambda a, b: a != b,
         ast.Lt: lambda a, b: a < b, ast.LtE: lambda a, b: a <= b,
         ast.Gt: lambda a, b: a > b, ast.GtE: lambda a, b: a >= b}
KRW_VARS = set()


# ── 읽기 ──────────────────────────────────────────────────────────────────
def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def base_thresholds(spec=None):
    """명세의 defaults + assumptions — 판정 기준 한 벌."""
    spec = spec or load_json(SPEC_PATH)
    env = dict(spec.get("assumptions", {}))
    env.update(spec.get("defaults", {}))
    return env


def apply_amendment(env: dict, amendment: dict):
    """개정안으로 기준값을 덮어쓴다. 모르는 키는 조용히 무시하지 않고 표시한다."""
    new = dict(env)
    changes = []
    for group in ("defaults", "thresholds", "assumptions"):
        for key, val in (amendment.get(group) or {}).items():
            changes.append({"key": key, "group": group, "from": new.get(key), "to": val,
                            "known": key in env})
            new[key] = val
    return new, changes


# ── 식 해석 ───────────────────────────────────────────────────────────────
def parse_expr(src: str) -> ast.Expression:
    tree = ast.parse(src, mode="eval")
    for node in ast.walk(tree):
        if not isinstance(node, NODE_OK):
            raise ValueError(f"술어식에 쓸 수 없는 구문: {type(node).__name__}")
    return tree


def formula_names(src: str):
    return {n.id for n in ast.walk(parse_expr(src)) if isinstance(n, ast.Name)}


def num(v):
    """int/float/Fraction → z3 수치. float 은 십진 표기 그대로(0.9 → 9/10)."""
    if isinstance(v, bool):
        return IntVal(int(v))
    if isinstance(v, int):
        return IntVal(v)
    if isinstance(v, float):
        return RealVal(str(Fraction(str(v))))
    if isinstance(v, Fraction):
        return RealVal(f"{v.numerator}/{v.denominator}")
    raise ValueError(f"수치가 아님: {v!r}")


def evaluate(tree, env: dict, consts: dict):
    """술어식을 z3 식으로. consts(변수)가 비면 값만 남은 식이 된다."""
    def ev(node):
        if isinstance(node, ast.Expression):
            return ev(node.body)
        if isinstance(node, ast.BoolOp):
            vals = [ev(v) for v in node.values]
            return And(*vals) if isinstance(node.op, ast.And) else Or(*vals)
        if isinstance(node, ast.UnaryOp):
            return Not(ev(node.operand))
        if isinstance(node, ast.Compare):
            left = ev(node.left)
            out = []
            for op, comp in zip(node.ops, node.comparators):
                right = ev(comp)
                out.append(CMPOP[type(op)](left, right))
                left = right
            return out[0] if len(out) == 1 else And(*out)
        if isinstance(node, ast.BinOp):
            return BINOP[type(node.op)](ev(node.left), ev(node.right))
        if isinstance(node, ast.Constant):
            return num(node.value)
        if isinstance(node, ast.Name):
            if node.id in consts:
                return consts[node.id]
            if node.id in env:
                return num(env[node.id])
            raise KeyError(f"술어식이 모르는 이름을 씁니다: {node.id}")
        raise ValueError(f"해석할 수 없는 구문: {type(node).__name__}")
    return ev(tree)


def eval_py(tree, values: dict) -> bool:
    """순수 파이썬으로 술어를 계산한다(반례 후보 훑기용) — z3 를 거치지 않아 빠르다."""
    def ev(node):
        if isinstance(node, ast.Expression):
            return ev(node.body)
        if isinstance(node, ast.BoolOp):
            vals = [ev(v) for v in node.values]
            return all(vals) if isinstance(node.op, ast.And) else any(vals)
        if isinstance(node, ast.UnaryOp):
            return not ev(node.operand)
        if isinstance(node, ast.Compare):
            left = ev(node.left)
            for op, comp in zip(node.ops, node.comparators):
                right = ev(comp)
                if not CMPOP[type(op)](left, right):
                    return False
                left = right
            return True
        if isinstance(node, ast.BinOp):
            return BINOP[type(node.op)](ev(node.left), ev(node.right))
        if isinstance(node, ast.Constant):
            return node.value
        if isinstance(node, ast.Name):
            return values[node.id]
        raise ValueError(f"해석할 수 없는 구문: {type(node).__name__}")
    return bool(ev(tree))


def is_true(f) -> bool:
    return bool(simplify(f))


# ── 도메인 ────────────────────────────────────────────────────────────────
def make_consts(names, vardefs):
    consts = {}
    for name in sorted(names):
        d = vardefs.get(name)
        if not d:
            raise KeyError(f"data/rule_predicates.json 의 vars 에 '{name}' 정의가 없습니다")
        consts[name] = Real(name) if d.get("type") == "real" else Int(name)
    return consts


def domain(consts, vardefs):
    return [And(c >= num(vardefs[n]["min"]), c <= num(vardefs[n]["max"])) for n, c in consts.items()]


# ── 반례 후보 ─────────────────────────────────────────────────────────────
def expr_numbers(tree, envs):
    """술어에 실제로 등장하는 임계값·가정값 + 그 곱(기준금액 × 근절 비율) — 반례 경계의 씨앗."""
    nums = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Name):
            for env in envs:
                if node.id in env and isinstance(env[node.id], (int, float)):
                    nums.add(env[node.id])
    # 기준금액 × 비율처럼 곱으로 만드는 경계(예: 1천만원 × 0.9 = 900만원)
    small = [n for n in nums if isinstance(n, (int, float)) and 0 < abs(n) <= 1000]
    big = [n for n in nums if isinstance(n, (int, float)) and abs(n) > 1000]
    for a in small:
        for b in big:
            prod = a * b
            if abs(prod) <= 10 ** 12:
                nums.add(round(prod, 4) if isinstance(prod, float) else prod)
    return sorted(nums)


def candidates_for(name, numbers, vardefs):
    """임계값 경계 근처의 후보값 — 경계값 자체를 우선하고, 이웃값으로 ±1·±1만원을 둔다."""
    d = vardefs[name]
    lo, hi = d["min"], d["max"]
    raw = []

    def add(v):
        if not isinstance(v, (int, float)):
            return
        if v < lo or v > hi:
            return
        raw.append(round(float(v), 4) if d.get("type") == "real" else int(v))

    if d.get("type") == "real":
        for n in numbers:
            if isinstance(n, (int, float)):
                for delta in (0, -0.01, 0.01):
                    add(float(n) + delta)
                if n:
                    add(min(hi, max(lo, n * 0.5)))
        for extra in (lo, 0, 0.5, 1, hi):
            add(extra)
    else:
        for n in numbers:
            if not isinstance(n, (int, float)):
                continue
            base = int(n)
            for delta in (0, -1, 1, -10000, 10000):
                add(base + delta)
            if name in KRW_VARS and base >= 100000:
                add(base // 100000 * 100000)
        add(lo)
        add(hi)
        if hi <= 20:
            for k in range(1, min(int(hi), 6) + 1):
                add(k)

    uniq = sorted(set(raw))
    if len(uniq) <= 16:
        return uniq

    def dist(v):
        return min(abs(v - n) for n in numbers if isinstance(n, (int, float)))

    uniq.sort(key=lambda v: (dist(v), v))
    return sorted(uniq[:16])


def bucket_key(name, value, vardefs):
    """반례 다양성 키 — 기간은 5년, 금액은 10만원, 비율은 소수 둘째 자리로 묶는다."""
    d = vardefs.get(name, {})
    if name in KRW_VARS:
        return int(value) // 100000
    if d.get("type") == "real":
        return round(float(value), 2)
    if d.get("unit") == "년":
        return int(value) // 5
    return int(value)


def fmt_value(name, value, vardefs):
    d = vardefs.get(name, {})
    if d.get("type") == "real":
        f = float(value)
        if d.get("unit") == "USD":
            return f"{f:,.0f} USD"
        return f"{f:.2f}".rstrip("0").rstrip(".")
    i = int(value)
    label = d.get("label", name)
    if d.get("unit") == "0/1":
        return f"{label} {'예' if i else '아니오'}"
    return f"{label} {i:,}{d.get('unit', '')}"


def weight_of(vals, vardefs):
    total = 0.0
    for name, v in vals.items():
        hi = vardefs.get(name, {}).get("max") or 1
        total += abs(float(v)) / float(hi)
    return total


def make_item(vals, tree, env_old, env_new, vardefs, numbers, order=None):
    old_hit = eval_py(tree, {**env_old, **vals})
    new_hit = eval_py(tree, {**env_new, **vals})
    edge = max((min(abs(v - n) for n in numbers if isinstance(n, (int, float)))
                for v in vals.values()), default=0)
    return {
        "values": {k: fmt_value(k, vals[k], vardefs)
                   for k in (order or sorted(vals)) if k in vals},
        "old": "해당" if old_hit else "비해당",
        "new": "해당" if new_hit else "비해당",
        "direction": ("해당 제외" if old_hit and not new_hit else
                      "해당 포함" if new_hit and not old_hit else "변화 없음"),
        "weight": round(weight_of(vals, vardefs), 6),
        "edge": round(float(edge), 4),
    }


def pick_examples(cand, max_examples):
    """임계값 경계에 딱 붙은 반례 → 방향별 하나씩 → 규모가 작은 순서."""
    cand = sorted(cand, key=lambda e: (e.get("edge", 0), e["weight"], e["direction"],
                                       json.dumps(e["values"], sort_keys=True)))
    picked, dirs = [], set()
    for e in cand:
        if e["direction"] not in dirs:
            dirs.add(e["direction"])
            picked.append(e)
    for e in cand:
        if len(picked) >= max_examples:
            break
        if e not in picked:
            picked.append(e)
    return picked[:max_examples]


def grid_examples(rule, tree, names, env_old, env_new, vardefs, max_examples):
    rule_vars = [v for v in rule.get("vars", []) if v in names]
    numbers = expr_numbers(tree, [env_old, env_new])
    axes = [candidates_for(n, numbers, vardefs) for n in names]
    if any(not a for a in axes):
        return []
    cand, seen = [], set()
    for combo in itertools.product(*axes):
        vals = dict(zip(names, combo))
        item = make_item(vals, tree, env_old, env_new, vardefs, numbers, rule_vars)
        if item["direction"] == "변화 없음":
            continue
        key = tuple(bucket_key(k, v, vardefs) for k, v in sorted(vals.items())) + (item["direction"],)
        if key in seen:
            continue
        seen.add(key)
        cand.append(item)
    return pick_examples(cand, max_examples)


def solver_examples(tree, names, consts, dom, env_old, env_new, vardefs, max_examples, rule_vars=None):
    """격자가 못 찾은 경우의 안전망 — Z3 모델을 임계값 쪽으로 당겨 정규화한다."""
    s = Solver()
    s.add(*dom)
    s.add(Or(And(evaluate(tree, env_old, consts), Not(evaluate(tree, env_new, consts))),
             And(evaluate(tree, env_new, consts), Not(evaluate(tree, env_old, consts)))))
    cand, seen, guard = [], set(), 0
    while s.check() == sat and guard < max_examples * 8:
        guard += 1
        m = s.model()
        vals = {}
        for n in names:
            v = m.eval(consts[n], model_completion=True)
            vals[n] = v.as_long() if hasattr(v, "as_long") else float(v.as_fraction())
        item = make_item(vals, tree, env_old, env_new, vardefs,
                         expr_numbers(tree, [env_old, env_new]), rule_vars)
        key = json.dumps(item["values"], sort_keys=True)
        if item["direction"] != "변화 없음" and key not in seen:
            seen.add(key)
            cand.append(item)
        s.add(Or([consts[n] != num(vals[n]) for n in names]))
    return pick_examples(cand, max_examples)


# ── 한 규칙 비교 ──────────────────────────────────────────────────────────
def compare_rule(rule, env_old, env_new, vardefs, max_examples=3):
    names_in_expr = formula_names(rule["predicate"])
    unknown = sorted(n for n in names_in_expr if n not in env_old and n not in vardefs)
    names = sorted((names_in_expr | set(rule.get("vars", []))) - set(env_old))
    consts = make_consts(names, vardefs)
    dom = domain(consts, vardefs)
    tree = parse_expr(rule["predicate"])
    old_f = evaluate(tree, env_old, consts)
    new_f = evaluate(tree, env_new, consts)

    def satisfiable(f):
        s = Solver()
        s.add(*dom)
        s.add(f)
        return s.check() == sat

    res = {
        "id": rule["id"], "name": rule["name"], "severity": rule.get("severity"),
        "laws": rule.get("laws", []), "predicate": rule["predicate"],
        "vars": names, "unknown_names": unknown,
        "fireable_old": satisfiable(old_f), "fireable_new": satisfiable(new_f),
        "examples": [], "verdict": None, "direction": None,
    }
    if not res["fireable_old"] or not res["fireable_new"]:
        res["verdict"] = "검토 필요"
        dead = [s for s, ok in (("개정 전", res["fireable_old"]), ("개정 후", res["fireable_new"])) if not ok]
        res["note"] = f"{'·'.join(dead)} 술어가 도메인 안에서 발동 불가 — 임계값을 확인하세요"
        return res

    s = Solver()
    s.add(*dom)
    s.add(Or(And(old_f, Not(new_f)), And(new_f, Not(old_f))))
    if s.check() != sat:
        res["verdict"] = "명세상 동등"
        res["note"] = "Z3: 판정이 갈리는 입력이 없음을 증명(unsat)"
        return res

    res["verdict"] = "판정 변화"
    ex = grid_examples(rule, tree, names, env_old, env_new, vardefs, max_examples)
    if not ex:  # 격자 밖(연속값 구간 등) — Z3 모델로 보완
        ex = solver_examples(tree, names, consts, dom, env_old, env_new, vardefs, max_examples,
                             [v for v in rule.get("vars", []) if v in names])
    res["examples"] = ex
    dirs = {e["direction"] for e in ex}
    res["direction"] = " · ".join(d for d in ("해당 제외", "해당 포함") if d in dirs) or None
    return res


# ── 전체 실행 ─────────────────────────────────────────────────────────────
def run(amendment_path=None, amendment=None, rule_id=None, max_examples=3):
    spec = load_json(SPEC_PATH)
    env_old = base_thresholds(spec)
    if amendment is None and amendment_path:
        amendment = load_json(amendment_path)
    amendment = amendment or {}
    env_new, changes = apply_amendment(env_old, amendment)

    out = {
        "meta": {
            "spec": spec["meta"]["name"],
            "spec_version": spec["meta"]["version"],
            "amendment": amendment.get("id") or amendment.get("title") or "(기준선)",
            "amendment_title": amendment.get("title") or "",
            "amendment_path": os.path.relpath(amendment_path, ROOT) if amendment_path else None,
            "changes": changes,
            "unknown_keys": [c["key"] for c in changes if not c["known"]],
            "rules_total": len(spec["rules"]),
            "engine": "z3-solver (local)",
            "external_send": "0 bytes",
        },
        "rules": [],
    }
    for rule in spec["rules"]:
        if rule_id and rule["id"] != rule_id:
            continue
        out["rules"].append(compare_rule(rule, env_old, env_new, spec["vars"], max_examples))

    counts = {"판정 변화": 0, "명세상 동등": 0, "검토 필요": 0}
    for r in out["rules"]:
        counts[r["verdict"]] = counts.get(r["verdict"], 0) + 1
    out["counts"] = counts
    out["sha256"] = hashlib.sha256(
        json.dumps(out, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()
    return out


def render(result) -> str:
    m = result["meta"]
    lines = ["=" * 66,
             " 처분 판정 개정 영향 검증 — Z3 Semantic Diff (외부 전송 0 bytes)",
             "=" * 66,
             f" 개정안 : {m['amendment']}" + (f" — {m['amendment_title']}" if m["amendment_title"] else "")]
    if m["changes"]:
        for c in m["changes"]:
            mark = "" if c["known"] else "  ⚠ 명세에 없는 키"
            lines.append(f"   · {c['key']}: {c['from']} → {c['to']}{mark}")
    else:
        lines.append("   · (기준선 그대로 — 개정 없음)")
    c = result["counts"]
    lines.append(f" 결과   : 판정 변화 {c.get('판정 변화', 0)} · 명세상 동등 {c.get('명세상 동등', 0)}"
                 f" · 검토 필요 {c.get('검토 필요', 0)}  (규칙 {len(result['rules'])}개)")
    lines.append("")
    for r in result["rules"]:
        lines.append(f"[{r['verdict']}] {r['id']} — {r['name']}")
        if r["verdict"] == "판정 변화":
            for k, e in enumerate(r["examples"], 1):
                lines.append(f"   반례 {k}: " + " · ".join(e["values"].values()))
                lines.append(f"     개정 전 {e['old']} → 개정 후 {e['new']}  ({e['direction']})")
        else:
            lines.append(f"   {r['note']}")
        if r.get("unknown_names"):
            lines.append(f"   ⚠ 해석하지 못한 이름: {', '.join(r['unknown_names'])}")
        lines.append("")
    lines.append(f" sha256 {result['sha256'][:16]}…  ·  Z3 로컬 실행 · 외부 전송 0 bytes")
    return "\n".join(lines)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="R1~R13 규칙 개정 영향 Z3 검증")
    ap.add_argument("--amendment", default=os.path.join(AMEND_DIR, "long_20y.json"),
                    help="개정안 JSON (기본 data/amendments/ctr_20m.json)")
    ap.add_argument("--all", action="store_true", help="data/amendments/ 프리셋 전부 실행")
    ap.add_argument("--rule", default=None, help="규칙 하나만")
    ap.add_argument("--examples", type=int, default=3, help="규칙당 반례 수(기본 3)")
    ap.add_argument("--json", default=None, help="결과를 JSON 으로 저장")
    ap.add_argument("--artifact", default=None, help="브라우저용 JSON 저장(포털 데이터)")
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args(argv)

    if not os.path.exists(SPEC_PATH):
        print(f"명세가 없습니다: {SPEC_PATH}", file=sys.stderr)
        return 2

    if a.all:
        files = sorted(f for f in os.listdir(AMEND_DIR) if f.endswith(".json"))
        if not files:
            print(f"프리셋이 없습니다: {AMEND_DIR}", file=sys.stderr)
            return 2
        bundle = {"meta": {"kind": "z3-semantic-diff-bundle", "presets": len(files),
                           "engine": "z3-solver (local)", "external_send": "0 bytes"},
                  "results": []}
        rc = 0
        for f in files:
            res = run(os.path.join(AMEND_DIR, f), rule_id=a.rule, max_examples=a.examples)
            bundle["results"].append(res)
            if not a.quiet:
                print(render(res))
                print()
            if res["meta"]["unknown_keys"]:
                rc = 1
        blob = json.dumps(bundle, ensure_ascii=False, sort_keys=True)
        bundle["sha256"] = hashlib.sha256(blob.encode("utf-8")).hexdigest()
        for target in (a.json, a.artifact):
            if target:
                with open(target, "w", encoding="utf-8") as fp:
                    json.dump(bundle, fp, ensure_ascii=False, indent=2 if target == a.json else None,
                              separators=None if target == a.json else (",", ":"))
                print(f"→ {target}")
        return rc

    res = run(a.amendment, rule_id=a.rule, max_examples=a.examples)
    if not a.quiet:
        print(render(res))
    for target in (a.json, a.artifact):
        if target:
            with open(target, "w", encoding="utf-8") as fp:
                json.dump(res, fp, ensure_ascii=False, indent=2 if target == a.json else None,
                          separators=None if target == a.json else (",", ":"))
            print(f"→ {target}")
    return 1 if res["meta"]["unknown_keys"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
