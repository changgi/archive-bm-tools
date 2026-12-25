# archive-bm-tools — 제품 원칙 (PRODUCT.md)

> 사람과 AI 가 **무엇을 왜 만드는지** 같은 기준으로 판단하게 하는 문서. 바꾸기 전에 읽는다.
> 최종 갱신: 2026-12-25

## 문제 (Problem)

공공기관 기록관리 담당자는 법정 보존기간을 조문 근거와 함께 찾고, 기관 기록관리기준표가 법정 최소보다 짧지 않은지 대조하고, 2027. 1. 1. 시행 시행령·2027. 4. 14. 시행 법률 개정을 반영한 이관 기한을 계산해야 한다. 근거가 법령·행정규칙·자치법규·별표와 국가기록원 표준·지침에 흩어져 있어, 건마다 원문을 찾아 대조하고 공문서 서식에 옮기는 데 시간이 든다. archive-bm-tools 는 이 반복 점검과 서식 작성을 스킬 45종과 읽기 전용 MCP 도구 14종으로 줄이고, 판단과 제출은 사람에게 남긴다.

## 사용자 (Users)

- **처리과·기록관 담당자** — 법정 보존기간·이관 기한·처분 후보를 조문 근거와 함께 확인하고, 심의안건서·의결서·통보서 같은 공문서 초안을 만든다.
- **기록관리 교육·컨설팅 실무자** — 1클릭 체험(`/promo/#demo`)과 스킬 45종으로 같은 판정을 현장에서 시연한다.
- **MCP 커넥터로 붙는 AI 비서(Claude·Cursor 등)** — 공개 엔드포인트 `https://archive-bm-tools.archives.ai.kr/api/mcp` 의 도구 14종으로 같은 조회·판정을 대신 수행한다.
- **개발·기여자** — `build_dataset.py` 와 게이트로 같은 바이트·같은 판정을 재현한다.

## 하지 않는 것 (Non-goals)

- **기관 시스템에 쓰거나 실제 이관·폐기·공개를 결정하지 않는다** — 도구는 판정 후보와 근거 조문까지만 내고, 결정은 담당자와 평가심의회가 한다(모든 MCP 도구 `readOnlyHint`).
- **실시간으로 법령 사이트·외부 API를 부르지 않는다** — MCP 서버는 저장소에 커밋된 데이터만 읽는다(외부 의존 없음, 데이터 지문 고정).
- **로그인·결제·개인정보 수집을 하지 않는다** — 공개·무인증·읽기 전용이고, 실제 기관 기록물은 저장소에 넣지 않는다(예제는 가짜 데이터).
- **법령 해석의 최종 판단을 대신하지 않는다** — 판정은 초안이며, 법적 효력은 법령 원문과 소관 기관의 해석에 있다.

## 성공 지표 (Success metrics)

숫자로 재고, 재는 명령을 함께 적는다(README 「🧪 시험 · 성분」).

- **도구 14종 · 응답 24KB 이하 · 같은 질의 같은 바이트** — `python3 mcp/scripts/verify_endpoint.py` 22/22 · `node mcp/scripts/client-check.mjs` PASS.
- **정적 검증 139/139** — 데이터 무결성·수치 일치·도구 정의·정직성 문구. `node mcp/scripts/ci-verify.mjs`.
- **MCP suite 7/7** — `cd mcp && node scripts/test-all.mjs` (rules·bounds·batch·brief·semantic·trend·search).
- **스킬 회귀 177/178 통과 (건너뜀 1)** — `python3 plugins/records-skills/tests/run_tests.py`. 건너뜀은 통과로 세지 않으며, CI 3.12 실행기가 LibreOffice 포함으로 확인한다.
- **수치 어긋남 0** — `python3 scripts/verify_doc_sync.py --gate` · 게이트 자기시험 `python3 scripts/gate_selftest.py` 4/4.
- **verify 레시피 실제 통과** — `.claude/skills/verify/verify.recipe.json` 대로 빌드 → 실행 → 확인 → `ready_ms` 예산 비교.
- **CI 초록** — `mcp` · `records-skills 시험` · `gates` · `deploy-prebuilt` 워크플로가 `main` 푸시마다 통과한다.
