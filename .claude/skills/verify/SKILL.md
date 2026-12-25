---
name: verify
description: "archive-bm-tools 변경이 실제로 동작하는지 E2E로 확인한다 — 정적 검증·문서 수치 동기화 → next build → next start 실행 → 실제 HTTP·MCP 엔드포인트 왕복 → MCP suite·스킬 회귀·게이트 자기시험까지 실제로 실행해 확인한다. 단위 테스트만으로 통과라고 말하지 않는다."
---

# verify — 실제로 돌려서 확인한다

변경을 끝냈다고 말하기 전에 이 스킬을 쓴다. 절차와 수치는 같은 폴더의 `verify.recipe.json` 에 있다.

## 규칙

1. 레시피의 `build` → `launch` → `checks` 순서대로 **실제로 실행**한다. 코드를 읽거나 단위 테스트만 돌리고 "됐다"고 하지 않는다.
2. 한 번에 돌리려면: `python3 <툴킷>/skills/agentic-repo-standard/scripts/repo_standard.py run --project . --out .verify`
   (툴킷 예: `work/ai-dev-toolkit/skills/agentic-repo-standard/scripts/repo_standard.py`)
3. **건너뜀(skip)은 통과가 아니다.** 서버가 안 떴거나 확인을 못 했으면 FAIL 로 보고한다. 못 잰 목표는 `unmeasured_budgets` 에 남고 통과로 세지 않는다.
4. `budgets` 의 숫자 목표를 넘으면 FAIL 이다 — `ready_ms` 는 실행 → `http://127.0.0.1:3121/` 200 준비까지 잰 ms. `ci_p90_minutes` 처럼 직접 재지 못하는 목표는 «못 쟀다(N/A)» 고 적는다.
5. 실패하면 고치고 `checks` 를 다시 돌린다. 결과는 `verify-report.json` · `verify-report.md` 에 남는다.

## 이 저장소의 레시피가 하는 일

| 단계 | 명령 | 무엇을 확인하나 |
|---|---|---|
| build | `node mcp/scripts/ci-verify.mjs` | 데이터 무결성 · 수치 일치 · 도구 14종 정의와 Tool Search 인덱스 일치 · 정직성 문구 (정적 검증 139/139) |
| build | `python3 scripts/verify_doc_sync.py --gate` | README · docs 숫자가 등록 원본과 맞나 — 지난 값이 현재 주장으로 남으면 FAIL |
| build | `cd mcp && npm run build` | `next build` 프로덕션 빌드(라우트 `/` · `/api/[transport]`) |
| launch | `cd mcp && npx next start -p 3121` → `http://127.0.0.1:3121/` | 빌드한 서버가 실제로 떠서 랜딩이 200 응답하나 (`ready_ms` 측정) |
| check | `root-200` | 랜딩 HTTP 200 |
| check | `endpoint-verify` — `python3 mcp/scripts/verify_endpoint.py --url http://127.0.0.1:3121/api/mcp --repeat 2` | initialize · tools/list 14종 · 도구 실호출 · 같은 질의 2회 바이트 일치 (22/22건) |
| check | `client-check` — `cd mcp && node scripts/client-check.mjs http://127.0.0.1:3121/api/mcp` | 실제 MCP 클라이언트(@modelcontextprotocol/sdk)로 initialize · tools/list · 도구 호출 |
| check | `mcp-suites` — `cd mcp && node scripts/test-all.mjs` | MCP suite 7/7 (rules · bounds · batch · brief · semantic · trend · search) |
| check | `skill-tests` — `RECORDS_SOFFICE_ELSEWHERE=... python3 plugins/records-skills/tests/run_tests.py` | 스킬 회귀 177/178 통과(LibreOffice 건너뜀 1은 통과로 세지 않음) |
| check | `gate-selftest` — `python3 scripts/gate_selftest.py` | 결함을 넣으면 게이트가 실제로 멈추는지 4/4 |

## 이 환경에서 못 재는 것 (정직 표기)

- **`ci_p90_minutes`** — CI 실행 시간은 워크플로가 잰다(`gh run list -R changgi/archive-bm-tools`). 레시피는 이 값을 못 잰 목표(`unmeasured_budgets`)로 남긴다.
- **배포본 왕복** — `python3 scripts/e2e_gate.py` 는 공개 주소(네트워크)가 있어야 한다. 레시피에서는 돌리지 않고, `deploy-prebuilt.yml` 배포 후 `verify_endpoint.py` 가 운영 주소로 확인한다.
- **LibreOffice 보존포맷 변환** — 이 샌드박스에는 LibreOffice 가 없다. 레시피의 `skill-tests` 는 CI 와 같은 `RECORDS_SOFFICE_ELSEWHERE` 로 1건을 건너뛰며, 실제 변환은 `records-skills 시험` 3.12 실행기가 확인한다.
- **GitHub Actions 전체** — push 뒤 `gh run list` · `gh run watch` 로 확인한다.

## 수치 목표

`budgets` 는 레시피를 고칠 때만 바꾼다. 바꾸면 이유를 한 줄 적는다.
- `ready_ms`: 8000 — 프로덕션 빌드 뒤 `next start` 기동 → 첫 `/` 200 실측(약 1.5~2.5초)에 여유를 둔 값.
- `ci_p90_minutes`: 5 — 가장 느린 워크플로(`records-skills 시험` 4판 매트릭스) 실측 1.6~3.0분, `mcp` 약 51초, `gates` 약 21초. 직접 재지 못하는 목표(unmeasured)로 남는다.
