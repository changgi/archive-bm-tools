# 실측 기록 — archive-bm-tools MCP

측정 시각 2026-11-29 06:45~07:10 KST · 엔드포인트 `https://archive-bm-tools-mcp.vercel.app/api/mcp` · 커밋 `main` (PR #31 머지)

## 1. 운영 엔드포인트 — verify_endpoint.py --repeat 5

```
initialize: protocol=2025-06-18 · server=mcp-typescript server on vercel/0.1.0 · instructions=637자 · session_header=none(stateless)
tools/list: 11종

점검                                                 결과         최대B      초   해시
tools/list (11종 · readOnly/idempotent/openWorld)     PASS         0   0.25    1
retention_search("진료기록부")                          PASS      1622   0.20    1
retention_search("없는낱말xyz") — 없는 것은 없다고            PASS       372   0.21    1
retention_search(source="자치법규", period="영구")       PASS      1505   0.19    1
retention_row(id=1)                                PASS       876   0.18    1
retention_law("의료법 시행규칙")                          PASS      3116   0.19    1
retention_law("의료법") — 여러 법령 후보 안내                 PASS       401   0.18    1
retention_compare(진료기록부 3년 → 미달)                   PASS       931   0.19    1
retention_delegation("작업환경측정")                     PASS      2947   0.21    1
retention_history("재난상황")                          PASS       408   0.18    1
transfer_schedule(2025 비전자 5년)                     PASS      1913   0.18    1
transfer_schedule(2018 30년 · 2027 규정 · 경과조치)       PASS      2102   0.17    1
standard_lookup("PDF/A")                           PASS       344   0.18    1
skill_catalog("이관")                                PASS      2036   0.18    1
bm_stats()                                         PASS      1488   0.18    1
health()                                           PASS       916   0.18    1

RESULT: PASS — 16/16건 · 같은 질의 5회 실행 바이트 일치(해시 1개)
```

## 2. 실제 MCP 클라이언트 (@modelcontextprotocol/sdk)

```
initialize — mcp-typescript server on vercel/0.1.0
tools/list 11종
retention_search — 870B · 205ms      retention_row — 876B · 166ms
retention_law — 1580B · 155ms        retention_compare — 633B · 160ms
retention_delegation — 855B · 179ms  retention_history — 408B · 157ms
transfer_schedule — 1913B · 199ms    standard_lookup — 340B · 153ms
skill_catalog — 2048B · 233ms        bm_stats — 1488B · 160ms
health — 916B · 154ms
RESULT: PASS — 실제 MCP 클라이언트 점검 통과 (11/11)
```

## 3. 정적 검증 — ci-verify.mjs

**30/30 PASS** — 데이터 무결성(10,084행 id 연속·법령 `3행` 예외만)·수치 일치·44종 정규식 JS 컴파일·도구 11종 정의·24KB 가드·stateless·icn1·정직성 문구.

## 4. CI

| 실행 | 결과 | 비고 |
|---|---|---|
| PR #31 `verify` [46194165894](https://github.com/changgi/archive-bm-tools/actions/runs/46194165894) | success | 데이터 재생성 바이트 대조 · 정적 30/30 · 빌드 · 로컬 16/16 · SDK |
| PR #31 `records-skills 시험` [46194165895](https://github.com/changgi/archive-bm-tools/actions/runs/46194165895) | success | Python 3.10·3.11·3.12·3.13 (기존 164 시험) |
| main `deploy-prebuilt` [46194413039](https://github.com/changgi/archive-bm-tools/actions/runs/46194413039) | success | `vercel build` → `deploy --prebuilt` → 배포 직후 실측 PASS |

## 5. 배포 설정 (Vercel 대시보드에서 직접 적용·확인)

- Ignored Build Step = **Don't build anything** (`exit 0`) — 저장 후 "Ignored build step updated" 확인
- Functions = **Standard**(1 vCPU · 2 GB) · Fluid compute 사용 · Node 26.x 빌드(로컬 빌드는 24)
- 실행 리전 **icn1** — 응답 헤더 `x-vercel-id: pdx1::icn1::…` [실측]
- 배포 방식: GitHub Actions 러너에서 `vercel build` → `vercel deploy --prebuilt --prod` → **Vercel 빌드 CPU 0**

## 6. 데이터

| 파일 | 크기 | 지문 sha256(압축 해제) |
|---|---|---|
| `data/retention.json.gz` | 1,732,608 B (15,131,976 B) | `981ee38c53d22927…` |
| `data/guide.json` | 85,576 B | `fa44539502f415c4…` |

법정 목록 10,084 · 위임 추적 10,829 · 연혁 202 · 44종 기준 44 · 스킬 44 · 시나리오 8 · 해외표준 134 · KS 10 · NAK 10.
`build_dataset.py` 재실행 시 같은 바이트(CI가 `git diff --exit-code`로 확인).
