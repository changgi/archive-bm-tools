# 주간 유지보수 (WEEKLY_MAINTENANCE.md) — archive-bm-tools

> 매주 한 번, 사람이 아니라 **에이전트가 돌려도 되는** 점검 목록. 결과는 숫자로 적는다(예: "정적 검증 139 → 139").
> 규칙: 읽고 재는 것만 자동으로 한다. **커밋 · 푸시 · 배포 · 삭제는 사람의 승인 뒤에** 한다.
> 최종 갱신: 2026-12-25

## 체크리스트

- [ ] **죽은 코드(dead code)** — `mcp/lib/*.js` · `plugins/records-skills/skills/*/scripts/*.py` 가운데 `app/` · `mcp/scripts/` · 다른 모듈 어디서도 import·호출되지 않는 모듈과 줄 수 (`grep -L "<name>" mcp/app mcp/scripts mcp/lib`)
- [ ] **안 쓰는 의존성** — `mcp/package.json` dependencies(`mcp-handler` · `next` · `react` · `react-dom` · `zod`) 중 import 0 인 패키지와 `package-lock.json` 의 미사용 전이 의존성
- [ ] **불안정 테스트(flaky)** — 같은 시험을 3번 돌려 결과가 바뀌는 것을 표시하고 원인 한 줄: `cd mcp && node scripts/test-all.mjs` · `node mcp/scripts/ci-verify.mjs` · `python3 plugins/records-skills/tests/run_tests.py` · `python3 scripts/gate_selftest.py`
- [ ] **CI 시간** — 가장 느린 워크플로 3개의 소요 시간과 지난주 대비 증감: `gh run list -R changgi/archive-bm-tools --limit 20` (`records-skills 시험` · `mcp` · `gates` · `deploy-prebuilt`)
- [ ] **번들 · 저장소 용량** — `mcp/.next` 빌드 산출물 합계와 큰 파일 TOP 5 (`du -sh mcp/.next docs; find docs mcp/data -type f -size +5M`). `docs/` 는 GitHub Pages 공개 배포라 용량이 방문자 비용이다
- [ ] **문서 최신화** — `node scripts/measure-facts.mjs` 의 조문 10,113행 · 도구 14종 · suite 7 이 README · `docs/PRODUCT.md` · 랜딩 숫자와 맞나. `python3 scripts/verify_doc_sync.py --gate` 어긋남 0
- [ ] **의존성 · 보안** — 열린 Dependabot 경고 수, `npm audit --prefix mcp` 요약, 새 커밋에 비밀 키 · 환경변수 값이 섞이지 않았나(`git log -p -1 | grep -nE 'API_KEY=|TOKEN=|PASSWORD='`)
- [ ] **남겨 둔 표시** — 코드·스크립트의 TODO · FIXME 개수와 지난주보다 늘어난 것 (`grep -rnE "TODO|FIXME" mcp/app mcp/lib mcp/scripts scripts plugins | wc -l`)
- [ ] **크래시 · 오류 로그** — `deploy-prebuilt.yml` 배포 후 `verify_endpoint.py` 실패 여부, `mcp` · `gates` 워크플로 실패 상위 3개
- [ ] **근거 자료 감시** — `source-watch.yml`(3주마다)이 연 PR 의 변화 목록과 열린 이슈(`#555` 등)의 상태

## 보고 형식

| 항목 | 지난주 | 이번 주 | 조치(했나 / 사람이 정할 것) |
|---|---|---|---|
| 예: 정적 검증 | 139 | 139 | 없음 |
| 예: 문서 어긋남 | 0 | 0 | 없음 |

- 측정 명령과 출력은 `verify-report.json` 이나 작업 로그에 남긴다.
- 자동으로 고쳐도 되는 것은 아무것도 없다 — 발견은 적고, 바꾸는 일은 사람이 정한다.
