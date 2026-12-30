#!/usr/bin/env python3
"""무결성 기준선 만들기와 정기 대조 (SHA-256).

  python fixity.py baseline 보존/ -o 산출/기준선_2026-11.csv
  python fixity.py verify   보존/ 산출/기준선_2026-11.csv -o 산출/대조결과.csv

verify 결과 유형: 변경(해시 다름) · 사라짐 · 새 파일
종료 코드: 0 이상 없음 · 1 이상 있음
AIC(Archive Integrity Checker)가 설치돼 있으면 그쪽 aic-baseline / aic-check를 우선 쓰고,
이 스크립트는 AIC가 없는 PC에서 쓰는 최소판이다(같은 CSV 열 구성: path, size, sha256, mtime).
"""
import argparse
import csv
import datetime as dt
import hashlib
import io
import os
import sys

KST = dt.timezone(dt.timedelta(hours=9))


def refuse_overwrite(a, out_attr="out"):
    """결과 경로(-o)가 입력으로 받은 파일과 같으면 입력 오류(2)로 멈춘다 — 원본은 읽기만 한다."""
    out = getattr(a, out_attr, None)
    if not isinstance(out, str) or not out:
        return
    o = os.path.normcase(os.path.realpath(out))  # 윈도는 대소문자 구별 없음
    for k, v in vars(a).items():
        if k == out_attr:
            continue
        for x in (v if isinstance(v, (list, tuple)) else [v]):
            if isinstance(x, str) and x and os.path.isfile(x) and os.path.normcase(os.path.realpath(x)) == o:
                print(f"입력 오류: 결과 파일(-o {out})이 입력 파일({x})과 같습니다 — 원본을 덮어쓰지 않습니다. 다른 이름을 주세요.", file=sys.stderr)
                raise SystemExit(2)


def open_in(path):
    """사용자가 준 글 파일(CSV·목록)을 연다. UTF-8(BOM 포함)로 안 읽히면 CP949로 읽는다 —
    한국어 엑셀의 'CSV(쉼표로 분리)' 저장은 CP949다. 둘 다 아니면 입력 오류(2)로 멈춘다."""
    with open(path, "rb") as f:
        b = f.read()
    for enc in ("utf-8-sig", "cp949"):
        try:
            return io.StringIO(b.decode(enc), newline="")
        except UnicodeDecodeError:
            pass
    print(f"입력 오류: {path} — UTF-8도 CP949도 아닌 글자 인코딩입니다. 엑셀에서 'CSV UTF-8(쉼표로 분리)'로 다시 저장하세요.", file=sys.stderr)
    raise SystemExit(2)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def walk(base):
    for root, _, fs in os.walk(base):
        for fn in sorted(fs):
            p = os.path.join(root, fn)
            yield os.path.relpath(p, base).replace(os.sep, "/"), p


def baseline(base, out):
    n = 0
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    with open(out, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["path", "size", "sha256", "mtime"])
        for rel, p in walk(base):
            st = os.stat(p)
            w.writerow([rel, st.st_size, sha256(p), dt.datetime.fromtimestamp(st.st_mtime, KST).isoformat(timespec="seconds")])
            n += 1
    print(f"기준선 {n}개 파일 → {out}")
    return 0


def verify(base, ref, out):
    with open_in(ref) as f:
        known = {r["path"]: r for r in csv.DictReader(f)}
    seen, issues = set(), []
    for rel, p in walk(base):
        seen.add(rel)
        if rel not in known:
            issues.append(["새 파일", rel, "", sha256(p)])
        else:
            d = sha256(p)
            if d != known[rel]["sha256"]:
                issues.append(["변경", rel, known[rel]["sha256"], d])
    for rel in known:
        if rel not in seen:
            issues.append(["사라짐", rel, known[rel]["sha256"], ""])
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    with open(out, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["유형", "path", "기준선 sha256", "현재 sha256"])
        w.writerows(issues)
    print(f"대조 {len(seen)}개 · 이상 {len(issues)}건 → {out}")
    return 1 if issues else 0


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("baseline")
    b.add_argument("base")
    b.add_argument("-o", "--out", default="산출/기준선.csv")
    v = sub.add_parser("verify")
    v.add_argument("base")
    v.add_argument("ref")
    v.add_argument("-o", "--out", default="산출/대조결과.csv")
    a = ap.parse_args()
    refuse_overwrite(a)
    return baseline(a.base, a.out) if a.cmd == "baseline" else verify(a.base, a.ref, a.out)


if __name__ == "__main__":
    sys.exit(main())
