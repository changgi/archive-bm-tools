#!/usr/bin/env python3
"""archive-bm-tools MCP 운영 엔드포인트 실측 점검.

  initialize · tools/list · 도구 14종 실호출 · 같은 질의 여러 번 실행해 바이트 일치 확인
  24KB 한도 · stateless(세션 헤더 없이 매 요청) · 데이터 지문 표시 확인

  python3 mcp/scripts/verify_endpoint.py --url http://127.0.0.1:3121/api/mcp
  python3 mcp/scripts/verify_endpoint.py --url https://archive-bm-tools.archives.ai.kr/api/mcp --repeat 5
"""
import argparse
import hashlib
import json
import sys
import time
import urllib.error
import urllib.request

LIMIT = 23800
TOOLS_EXPECTED = 14


def post(url, payload, timeout=120):
    data = json.dumps(payload).encode()
    req = urllib.request.Request(url, data=data, method='POST', headers={
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'MCP-Protocol-Version': '2025-06-18',
    })
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, dict(r.headers), r.read().decode('utf-8', 'replace'), time.time() - t0
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode('utf-8', 'replace'), time.time() - t0


def parse(body):
    s = body.strip()
    if s.startswith('{'):
        return json.loads(s)
    out = []
    for blk in s.split('\n\n'):
        for line in blk.splitlines():
            if line.startswith('data:'):
                out.append(json.loads(line[5:].strip()))
    return out[-1] if out else {}


class Probe:
    def __init__(self, url):
        self.url = url
        self.results = []
        self.calls = 0

    def rpc(self, method, params, ident=None):
        self.calls += 1
        ident = ident or self.calls
        st, h, body, dt = post(self.url, {'jsonrpc': '2.0', 'id': ident, 'method': method, 'params': params})
        if st != 200:
            raise RuntimeError(f'{method} HTTP {st}: {body[:300]}')
        msg = parse(body)
        if 'error' in msg:
            raise RuntimeError(f'{method} JSON-RPC error: {msg["error"]}')
        return msg.get('result', {}), dt, h

    def tool(self, name, args=None):
        res, dt, _ = self.rpc('tools/call', {'name': name, 'arguments': args or {}})
        txt = '\n'.join(c.get('text', '') for c in res.get('content', []) if c.get('type') == 'text')
        raw = json.dumps(res, ensure_ascii=False, sort_keys=True).encode()
        return txt, dt, hashlib.sha256(raw).hexdigest()[:12], bool(res.get('isError'))

    def check(self, label, fn, repeat=1, expect=None):
        texts, times, hashes = [], [], []
        err = ''
        for _ in range(repeat):
            try:
                t, dt, h, iserr = fn()
            except Exception as e:  # noqa: BLE001 — 점검 스크립트는 실패를 모아 보고한다
                err = str(e)
                break
            texts.append(t)
            times.append(dt)
            hashes.append(h)
            if iserr:
                err = 'isError=true: ' + t[:200]
        size = max((len(t.encode()) for t in texts), default=0)
        ok = not err and size <= LIMIT and (expect is None or all(e in texts[0] for e in ([expect] if isinstance(expect, str) else expect))) and len(set(hashes)) == 1
        self.results.append((label, ok, size, min(times) if times else 0, len(set(hashes)), err or ''))
        return texts, hashes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url', default='http://127.0.0.1:3121/api/mcp')
    ap.add_argument('--repeat', type=int, default=3, help='바이트 일치 확인을 위한 반복 횟수')
    a = ap.parse_args()
    p = Probe(a.url)

    # 1) initialize — 세션 없이
    res, dt, h = p.rpc('initialize', {'protocolVersion': '2025-06-18', 'capabilities': {}, 'clientInfo': {'name': 'verify', 'version': '1.0'}})
    proto = res.get('protocolVersion')
    info = res.get('serverInfo') or {}
    instr = res.get('instructions') or ''
    print(f'initialize: protocol={proto} · server={info.get("name")}/{info.get("version")} · instructions={len(instr)}자 · '
          f'session_header={"yes" if h.get("Mcp-Session-Id") else "none(stateless)"}')
    assert proto == '2025-06-18', f'protocolVersion {proto}'

    # 2) tools/list
    res, dt, _ = p.rpc('tools/list', {})
    tools = res.get('tools', [])
    print(f'tools/list: {len(tools)}종')
    bad = []
    for t in tools:
        an = t.get('annotations') or {}
        print(f'  - {t["name"]:20s} desc {len(t.get("description", "")):4d}자  readOnly={an.get("readOnlyHint")} '
              f'idempotent={an.get("idempotentHint")} openWorld={an.get("openWorldHint")}')
        if not (an.get('readOnlyHint') is True and an.get('idempotentHint') is True and an.get('openWorldHint') is True):
            bad.append(t['name'])
        if len(t.get('description', '')) > 1024:
            bad.append(t['name'] + '(설명 1024자 초과)')
        params = t.get('inputSchema', {}).get('properties', {})
        for k in params.values():
            if k.get('description') and len(k['description']) > 400:
                bad.append(t['name'] + '(인자 설명 김)')
    p.results.append((f'tools/list ({TOOLS_EXPECTED}종 · readOnly/idempotent/openWorld · 설명 ≤1024자)',
                      len(tools) == TOOLS_EXPECTED and not bad, 0, dt, 1, ','.join(bad)))

    N = a.repeat
    p.check('retention_search("진료기록부")', lambda: p.tool('retention_search', {'query': '진료기록부'}), N, expect='법정 보존기간 목록')
    p.check('retention_search("없는낱말xyz") — 없는 것은 없다고', lambda: p.tool('retention_search', {'query': '없는낱말xyz'}), N, expect='없습니다')
    p.check('retention_search(source="자치법규", period="영구")', lambda: p.tool('retention_search', {'source': '자치법규', 'period': '영구', 'limit': 5}), N, expect='자치법규')
    p.check('retention_row(id=1)', lambda: p.tool('retention_row', {'id': 1}), N, expect='■ 문장')
    p.check('retention_law("의료법 시행규칙")', lambda: p.tool('retention_law', {'law': '의료법 시행규칙'}), N, expect='진료기록부')
    p.check('retention_law("의료법") — 여러 법령 후보 안내', lambda: p.tool('retention_law', {'law': '의료법'}), N, expect='의료법')
    p.check('retention_compare(진료기록부 3년 → 미달)',
            lambda: p.tool('retention_compare', {'items': [{'name': '진료기록부', 'period': '3년'}, {'name': '근로자 명부', 'period': '3년'}]}), N, expect='법정 최소 미달')
    p.check('retention_delegation("작업환경측정")', lambda: p.tool('retention_delegation', {'query': '작업환경측정'}), N, expect='위임 추적')
    p.check('retention_history("재난상황")', lambda: p.tool('retention_history', {'what': '재난상황'}), N, expect='연혁')
    p.check('transfer_schedule(2025 비전자 5년)', lambda: p.tool('transfer_schedule', {'end_year': 2025, 'form': '비전자', 'retention': '5년', 'basis_date': '2026-11-29'}), N, expect='처리과 → 기록관')
    p.check('transfer_schedule(2018 30년 · 2027 규정 · 경과조치)',
            lambda: p.tool('transfer_schedule', {'end_year': 2018, 'retention': '30년', 'rule': '2027', 'basis_date': '2027-03-02'}), N, expect='부칙 제17조①')
    p.check('bm_batch_judge(5건 — 이관·평가심의·보류·법정 미달)',
            lambda: p.tool('bm_batch_judge', {'basis_date': '2026-12-04', 'rows': [
                {'title': '인사 발령 대장', 'retention': '영구', 'year': 2021},
                {'title': '근로자 명부', 'retention': '5년', 'year': 2025},
                {'title': '진료기록부', 'retention': '3년', 'year': 2024},
                {'title': '2010년 준공 도면', 'retention': '준영구', 'year': 2010, 'format': '비전자'},
                {'title': '비밀 회의록', 'retention': '영구', 'year': 2021, 'classified': True},
            ]}), N, expect=['■ 다건 일괄 판정 — 5건', '이관 2 · 평가심의 1 · 보류 2', '법정 최소 미달', '처리과 이관 기한'])
    p.check('bm_batch_judge(1건 — 평가심의 연도)',
            lambda: p.tool('bm_batch_judge', {'basis_date': '2026-12-04', 'rows': [{'title': '근로자 명부', 'retention': '5년', 'year': 2025}]}), N,
            expect=['→ 평가심의 (2030년)', '법정 최소보다 김'])

    # ── 경계 사례 — 영구/준영구/40년/30년/10년/5년/3년/1년의 정렬과 판정 ──
    BOUND_ROWS = [
        {'title': '영구 기록', 'retention': '영구', 'year': 2020},
        {'title': '준영구 기록', 'retention': '준영구', 'year': 2020},
        {'title': '40년 기록', 'retention': '40년', 'year': 2015},
        {'title': '30년 기록', 'retention': '30년', 'year': 2021},
        {'title': '10년 기록', 'retention': '10년', 'year': 2020},
        {'title': '5년 기록', 'retention': '5년', 'year': 2025},
        {'title': '3년 기록', 'retention': '3년', 'year': 2024},
        {'title': '1년 기록', 'retention': '1년', 'year': 2025},
    ]
    LADDER = ('영구', '준영구', '40년', '30년', '10년', '5년', '3년', '1년')

    def judge_ladder():
        """요약표가 긴 기간부터 한 줄로 서는지 — 글자 위치로 순서를 확인한다."""
        t, dt, h, iserr = p.tool('bm_batch_judge', {'basis_date': '2026-12-07', 'rows': BOUND_ROWS})
        if iserr:
            raise RuntimeError('isError=true: ' + t[:200])
        pos = [t.find(f'{b} — ') for b in LADDER]
        if any(i < 0 for i in pos):
            raise RuntimeError('요약표에 빠진 기간: ' + str(dict(zip(LADDER, pos))))
        if pos != sorted(pos):
            raise RuntimeError('요약표 순서가 영구→1년이 아님: ' + str(dict(zip(LADDER, pos))))
        return t, dt, h, iserr

    p.check('bm_batch_judge(8건 — 영구/준영구/40/30/10/5/3/1 정렬·판정)', judge_ladder, N,
            expect=['■ 다건 일괄 판정 — 8건', '이관 3 · 평가심의 4 · 보류 1',
                    '영구 — 이관 1 · 평가심의 0 · 보류 0 · 계 1',
                    # 2026-12-18: 경과조치(부칙 제17조①)로 기한이 확정된 준영구 2020년 건은 이관이다.
                    #   연도 숫자(year < 2027)로 잘라 보류로 보내던 판정을 고쳤다(독립 라벨 100건 실측).
                    '준영구 — 이관 1 · 평가심의 0 · 보류 0 · 계 1',
                    '30년 — 이관 0 · 평가심의 0 · 보류 1 · 계 1',
                    '1년 — 이관 0 · 평가심의 1 · 보류 0 · 계 1'])
    p.check('bm_batch_judge(읽지 못한 기간·비밀기록물 — 둘 다 보류)',
            lambda: p.tool('bm_batch_judge', {'basis_date': '2026-12-07', 'rows': [
                {'title': '수시 기록', 'retention': '수시', 'year': 2025},
                {'title': '비밀 회의록', 'retention': '영구', 'year': 2020, 'classified': True},
            ]}), N, expect=['이관 0 · 평가심의 0 · 보류 2', '기간 미확인 1', '기간 미확인 — 이관 0 · 평가심의 0 · 보류 1', '확인: 비밀기록물'])
    p.check('transfer_schedule(2021 30년 — 30년 경계, 개정 시행령 확인)',
            lambda: p.tool('transfer_schedule', {'end_year': 2021, 'retention': '30년', 'basis_date': '2026-12-07'}), N,
            expect=['영구 이관 연도: 2027', '개정 시행령에 따라 달라질 수 있음'])
    p.check('retention_compare(진료기록부 10년 — 법정 최소와 같음)',
            lambda: p.tool('retention_compare', {'items': [{'name': '진료기록부', 'period': '10년'}]}), N,
            expect=['미달 0 · 같음 1', '법정 최소와 같음'])
    p.check('standard_lookup("PDF/A")', lambda: p.tool('standard_lookup', {'query': 'PDF/A'}), N, expect='해외표준')
    p.check('skill_catalog("이관")', lambda: p.tool('skill_catalog', {'query': '이관', 'limit': 3}), N, expect='스킬')
    p.check('bm_stats()', lambda: p.tool('bm_stats'), N, expect='sha256')
    p.check('health()', lambda: p.tool('health'), N, expect='데이터 지문')

    print()
    print('%-50s %-5s %8s %6s %4s %s' % ('점검', '결과', '최대B', '초', '해시', '비고'))
    ok_all = True
    for label, ok, size, dt, nh, err in p.results:
        ok_all = ok_all and ok
        print('%-50s %-5s %8d %6.2f %4d %s' % (label, 'PASS' if ok else 'FAIL', size, dt, nh, err[:120]))
    n_ok = sum(1 for r in p.results if r[1])
    print(f'\nRESULT: {"PASS" if ok_all else "FAIL"} — {n_ok}/{len(p.results)}건 · 같은 질의 {a.repeat}회 실행 바이트 일치(해시 1개)')
    sys.exit(0 if ok_all else 1)


if __name__ == '__main__':
    main()
