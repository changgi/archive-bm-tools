#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""기록관리 판정 실측 벤치마크 — 사람이 라벨한 시험 문장으로 정밀도·재현율을, 실제 자료로 처리 시간을 잰다.

    python3 tools/benchmark_records.py
    python3 tools/benchmark_records.py --json docs/benchmarks/records_benchmark.json --md docs/benchmarks/records_benchmark.md
    python3 tools/benchmark_records.py --with-tests        # 스킬 회귀 시험(178검사)까지 시간 측정

무엇을 재는가 (전부 이 저장소의 스크립트를 실제로 돌려 나온 값)
  1) 보존 의무 판정 모델 — `assets/law/retention_judge_gold.json`(사람이 판정한 문장 143개) 중
     **처음 보는 40문장**에서 p≥0.3 · p≥0.7 두 문턱의 정밀도·재현율
  2) 판정 처리량 — `statutory_catalog.csv` 10,113건 전체에 판정을 매기는 시간
  3) 법정 최소 미달 점검 — 기관공통 준칙 1,329행을 법정 51종과 맞댈 때 걸린 시간과 결과 건수
  4) (옵션) 스킬 회귀 시험 178검사 통과 수와 시간

정직하게 밝히는 것
  - 1)의 표본은 **사람이 라벨한 시험 문장 40개**다. 실제 기관 문서 전체 성능이 아니다.
  - 2)·3)은 처리 시간·건수이지 정확도가 아니다. 틀린 판정을 세지 않는다.
  - 4)의 실패가 있으면 숨기지 않고 그대로 적는다.
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PY = sys.executable
SKILL = ROOT / "plugins" / "records-skills" / "skills" / "retention-review"
JUDGE = SKILL / "scripts" / "retention_judge.py"
STATUTORY = SKILL / "scripts" / "statutory_check.py"
CRITERIA = SKILL / "assets" / "common" / "common_task_criteria.csv"
CATALOG = SKILL / "assets" / "law" / "statutory_catalog.csv"
TESTS = ROOT / "plugins" / "records-skills" / "tests" / "run_tests.py"


def run(args, timeout=600):  # noqa: ANN001, ANN201
    t0 = time.perf_counter()
    p = subprocess.run([PY] + [str(a) for a in args], cwd=str(ROOT), capture_output=True,
                       text=True, encoding="utf-8", errors="replace", timeout=timeout)
    return p, time.perf_counter() - t0


def judge_gold() -> dict:
    """사람 라벨 40문장에서 정밀도·재현율 — 스크립트가 스스로 보고한 값을 그대로 읽는다."""
    p, sec = run([JUDGE, "--gold"])
    out = (p.stdout or "") + (p.stderr or "")
    rows = {}
    for m in re.finditer(r"(2차 검증\(처음 보는 문장\)|1차 검증|규칙 설계용)\s*\((\d+)문장\)\s*p≥([\d.]+):\s*정밀\s*([\d.]+)\s*·\s*재현\s*([\d.]+)", out):
        split, n, thr, prec, rec = m.groups()
        rows.setdefault(split, {"n": int(n), "thresholds": {}})
        rows[split]["thresholds"][thr] = {"precision": float(prec), "recall": float(rec)}
    return {"ok": p.returncode == 0, "seconds": round(sec, 2), "splits": rows, "raw": out.strip().splitlines()[:8]}


def judge_catalog() -> dict:
    p, sec = run([JUDGE, "--catalog"])
    out = (p.stdout or "").strip().splitlines()
    rows = 0
    m = re.search(r"(\d[\d,]*)건", p.stdout or "")
    if m:
        rows = int(m.group(1).replace(",", ""))
    return {"ok": p.returncode == 0, "seconds": round(sec, 2), "rows": rows,
            "summary": out[-1] if out else "", "rows_per_s": round(rows / sec) if sec and rows else None}


def statutory_check() -> dict:
    out_dir = "/tmp/records_bench_statutory"
    p, sec = run([STATUTORY, CRITERIA, "-o", out_dir], timeout=900)
    text = (p.stdout or "").strip()
    nums = {}
    for key, pat in (("laws", r"법정 보존기간 (\d+)종"), ("matched", r"해당 단위과제 (\d+)"),
                     ("short", r"법정 최소 미달 (\d+)"), ("check", r"확인 필요 (\d+)"),
                     ("over", r"파기 상한 초과 (\d+)"), ("candidates", r"전체 목록 후보\(더 김\) (\d+)")):
        m = re.search(pat, text)
        if m:
            nums[key] = int(m.group(1))
    return {"ok": p.returncode == 0, "seconds": round(sec, 2), "rows": count_rows(CRITERIA), **nums,
            "summary": text.splitlines()[-1] if text else ""}


def count_rows(path: Path) -> int:
    try:
        with open(path, encoding="utf-8-sig", errors="replace") as f:
            return max(0, sum(1 for _ in f) - 1)
    except OSError:
        return 0


def skill_tests() -> dict:
    p, sec = run([TESTS], timeout=1800)
    text = (p.stdout or "")
    m = re.search(r"(\d+)/(\d+)\s*통과", text)
    return {"ok": p.returncode == 0, "seconds": round(sec, 1),
            "passed": int(m.group(1)) if m else None, "total": int(m.group(2)) if m else None,
            "failed_lines": [ln for ln in text.splitlines() if ln.startswith("실패")][:5]}


def markdown(rep: dict) -> str:
    lines = ["| 항목 | 표본 | 값 | 조건 |", "|---|---|---|---|"]
    g = rep["judge_gold"]["splits"].get("2차 검증(처음 보는 문장)")
    if g:
        for thr, v in sorted(g["thresholds"].items()):
            lines.append(f"| 보존 의무 판정 (문턱 p≥{thr}) | 사람 라벨 {g['n']}문장(처음 보는 문장) | "
                         f"정밀 {v['precision']:.2f} · 재현 {v['recall']:.2f} | 로지스틱 회귀, 외부 API 0 |")
    c = rep["judge_catalog"]
    if c["rows"]:
        lines.append(f"| 판정 처리량 | 법령 조문 {c['rows']:,}건 | **{c['seconds']:.2f}초** "
                     f"({c['rows_per_s']:,}건/초) | 순수 파이썬, 단일 프로세스 |")
    s = rep["statutory"]
    if s.get("laws"):
        lines.append(f"| 법정 최소 미달 점검 | 기관공통 준칙 {s['rows']:,}행 vs 법정 {s['laws']}종 | "
                     f"**{s['seconds']:.2f}초** · 해당 {s.get('matched', 0)} · 미달 {s.get('short', 0)} · 확인 필요 {s.get('check', 0)} · 후보 {s.get('candidates', 0)} | 낱말 매칭 |")
    t = rep.get("tests")
    if t and t.get("total"):
        lines.append(f"| 스킬 회귀 시험 | {t['total']}검사 | {t['passed']}/{t['total']} 통과 · **{t['seconds']:.1f}초** | Python {platform.python_version()} |")
    lines += ["", f"- 환경: Python {platform.python_version()} · {platform.system()} {platform.machine()}",
              "- 표본은 사람 라벨 시험 문장·공개 준칙·공개 법령 목록이다. 실제 기관 문서 전체의 성능을 보증하지 않는다.",
              "- 처리 시간은 정확도가 아니다. 판정 결과의 확정은 기록물평가심의회·담당자가 한다."]
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", default=None)
    ap.add_argument("--md", default=None)
    ap.add_argument("--with-tests", action="store_true", help="스킬 회귀 시험 178검사까지 시간 측정")
    args = ap.parse_args()

    if not JUDGE.is_file():
        print(f"✗ 판정 스크립트가 없습니다: {JUDGE}")
        return 2

    rep = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "environment": {"python": platform.python_version(), "os": platform.system(),
                        "machine": platform.machine()},
        "judge_gold": judge_gold(),
        "judge_catalog": judge_catalog(),
        "statutory": statutory_check(),
    }
    if args.with_tests:
        rep["tests"] = skill_tests()

    md = markdown(rep)
    print(md)
    if args.json:
        Path(args.json).parent.mkdir(parents=True, exist_ok=True)
        Path(args.json).write_text(json.dumps(rep, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\nJSON → {args.json}")
    if args.md:
        Path(args.md).parent.mkdir(parents=True, exist_ok=True)
        Path(args.md).write_text(md + "\n", encoding="utf-8")
        print(f"MD → {args.md}")
    ok = all(rep[k]["ok"] for k in ("judge_gold", "judge_catalog", "statutory"))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
