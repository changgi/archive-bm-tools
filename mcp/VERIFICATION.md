# 실측 기록 — archive-bm-tools MCP

측정 시각 2026-11-29 07:44~07:50 KST · 엔드포인트 `https://archive-bm-tools-mcp.vercel.app/api/mcp` · 커밋 `main` (PR #32 머지 `16a80b0`)

> 이번 회차 보완(PR #32): ① `retention_compare` 단건(`name`+`period`)·프리셋(`preset="sample"`) 입력 ② 법정 최소 기준 44종 → **51종**(28개 법령, law.go.kr 현행 원문 확인 7종 추가).

## 1. 운영 엔드포인트 — verify_endpoint.py --repeat 5

```
initialize: protocol=2025-06-18 · server=mcp-typescript server on vercel/0.1.0 · instructions=706자 · session_header=none(stateless)
tools/list: 11종

점검                                                 결과         최대B      초   해시
tools/list (11종 · readOnly/idempotent/openWorld)     PASS         0   0.31    1
retention_search("진료기록부")                          PASS      1622   0.21    1
retention_search("없는낱말xyz") — 없는 것은 없다고            PASS       372   0.20    1
retention_search(source="자치법규", period="영구")       PASS      1505   0.19    1
retention_row(id=1)                                PASS       876   0.19    1
retention_law("의료법 시행규칙")                          PASS      3116   0.18    1
retention_law("의료법") — 여러 법령 후보 안내                 PASS       401   0.18    1
retention_compare(진료기록부 3년 → 미달)                   PASS      1016   0.18    1
retention_delegation("작업환경측정")                     PASS      2947   0.21    1
retention_history("재난상황")                          PASS       408   0.18    1
transfer_schedule(2025 비전자 5년)                     PASS      1913   0.19    1
transfer_schedule(2018 30년 · 2027 규정 · 경과조치)       PASS      2102   0.18    1
standard_lookup("PDF/A")                           PASS       344   0.19    1
skill_catalog("이관")                                PASS      2036   0.19    1
bm_stats()                                         PASS      1488   0.18    1
health()                                           PASS       916   0.18    1

RESULT: PASS — 16/16건 · 같은 질의 5회 실행 바이트 일치(해시 1개)
```

### 1-1. 새 입력 방식 (PR #32) — 같은 판정, 다른 호출

| 호출 | 결과 | 크기·시간 |
|---|---|---|
| `retention_compare(preset="sample")` | `입력 4건(프리셋 sample)` · 미달 2 · 같음 2 · 기준 없음 0 | 1,978B · 0.20s |
| `retention_compare(name="진료기록부", period="3년")` | `입력 1건(단건 name+period)` · 미달 1 | 724B · 0.19s |
| `retention_compare(items=[…2행])` (기존) | `입력 2건(배열 items)` — 하위 호환 | 1,016B · 0.18s |
| `retention_compare()` (아무 인자 없이) | 세 가지 호출법 안내(오류 아님) | 353B · 0.18s |

프리셋 4행: 진료기록부 3년 → **미달**(의료법 시행규칙 제15조①2호 10년) · 근로자 명부 3년 → 같음 · 개인정보 접속기록 1년 → 같음 · 소방훈련·교육 기록 1년 → **미달**(공공기관의 소방안전관리에 관한 규정 제14조③ 2년, 다른 후보: 화재예방법 시행규칙 제36조④).

## 2. 실제 MCP 클라이언트 (@modelcontextprotocol/sdk)

```
initialize — mcp-typescript server on vercel/0.1.0
tools/list 11종
retention_search — 870B · 192ms      retention_row — 876B · 176ms
retention_law — 1580B · 176ms        retention_compare — 718B · 157ms
retention_delegation — 855B · 200ms  retention_history — 408B · 166ms
transfer_schedule — 1913B · 161ms    standard_lookup — 340B · 160ms
skill_catalog — 2048B · 157ms        bm_stats — 1488B · 225ms
health — 916B · 153ms
RESULT: PASS — 실제 MCP 클라이언트 점검 통과 (11/11)
```

## 3. 정적 검증 — ci-verify.mjs

**36/36 PASS** — 데이터 무결성(10,084행 id 연속·법령 `3행` 예외만)·수치 일치·51종 정규식 JS 컴파일·`retention_compare` 단건/프리셋 입력·도구 11종 정의·24KB 가드·stateless·icn1·정직성 문구·**규칙 모듈의 브라우저 실행 가능성·소개 페이지 엔진 해시 일치·일괄 판정 프리셋/법정 최소 51행 내장**. 별도로 `node mcp/scripts/test-batch.mjs` **41/41** — 기간 읽기·만료 연도·이관 일정·판정 12건·요약·CSV·공문서·붙여넣기·페이지 엔진 동일성.

## 4. CI

| 실행 | 결과 | 비고 |
|---|---|---|
| PR #32 `verify` [46196691680](https://github.com/changgi/archive-bm-tools/actions/runs/46196691680) | success | 데이터 재생성 바이트 대조 · 정적 31/31 · 빌드 · 로컬 16/16 · SDK |
| PR #32 `records-skills 시험` [46196691692](https://github.com/changgi/archive-bm-tools/actions/runs/46196691692) | success | Python 3.10 · 3.11 · 3.12 · 3.13 (161/162, 1건은 LibreOffice 환경 skip) |
| main `deploy-prebuilt` [46196897027](https://github.com/changgi/archive-bm-tools/actions/runs/46196897027) | success | `vercel build` → `deploy --prebuilt` → 배포 직후 실측 PASS |
| PR #31 (이전) [46194165894](https://github.com/changgi/archive-bm-tools/actions/runs/46194165894) | success | 30/30 · 44종 기준 시점 |

## 5. 배포 설정 (Vercel 대시보드에서 직접 적용·확인)

- Ignored Build Step = **Don't build anything** (`exit 0`) — 저장 후 "Ignored build step updated" 확인
- Functions = **Standard**(1 vCPU · 2 GB) · Fluid compute 사용 · Node 26.x 빌드(로컬 빌드는 24)
- 실행 리전 **icn1** — 응답 헤더 `x-vercel-id: pdx1::icn1::…` [실측]
- 배포 방식: GitHub Actions 러너에서 `vercel build` → `vercel deploy --prebuilt --prod` → **Vercel 빌드 CPU 0**

## 6. 데이터

| 파일 | 크기 | 지문 sha256(압축 해제) |
|---|---|---|
| `data/retention.json.gz` | 1,733,434 B (15,135,220 B) | `c15ca5c2e1f7d103…` |
| `data/guide.json` | 85,576 B | `7129a6cfd61e8acb…` |

법정 목록 10,084 · 위임 추적 11,805 · 연혁 216 · **51종 기준 51(28개 법령)** · 스킬 45 · 시나리오 8 · 해외표준 134 · KS 10 · NAK 10.
`build_dataset.py` 재실행 시 같은 바이트(CI가 `git diff --exit-code`로 확인).

## 7. 51종 기준에 추가한 7종 (2026-11-29, law.go.kr 현행 원문 확인)

| 추가 기준 | 조문 | 기간 | 시행 |
|---|---|---|---|
| 소방훈련·교육 기록 | 공공기관의 소방안전관리에 관한 규정 제14조③ | 2년 | 2022. 12. 1. |
| 소방훈련·교육 실시 결과 기록부 | 화재의 예방 및 안전관리에 관한 법률 시행규칙 제36조④ | 2년 | 2026. 7. 1. |
| 학교급식일지·검수일지·거래명세표 | 학교급식법 시행규칙 제7조①2호 | 3년 | 2021. 6. 30. |
| 전기안전점검 결과 | 전기안전관리법 시행규칙 제19조 | 3년 | 2026. 9. 18. |
| 저수조 청소·위생점검·수질검사 결과 | 수도법 시행규칙 제22조의6 | 2년 | 2026. 7. 1. |
| 폐기물 장부 | 폐기물관리법 제36조① | 3년 | 2026. 11. 12. |
| 유해화학물질 취급시설 자체점검 결과 | 화학물질관리법 제26조① | 5년 | 2026. 10. 8. |

넣지 않은 것: '연구비' — 「국가연구개발사업의 관리 등에 관한 규정」(2020)·「…규칙」(2019)뿐이고 현행 원문을 확인하지 못해 제외했습니다.
