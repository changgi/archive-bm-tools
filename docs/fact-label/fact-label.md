# AI 신뢰성 사실 라벨 — archive-bm-tools (records-skills) records-skills v2.28.0 · 스킬 45종

- 종합 등급 **B** (최저 E) · claim 8 × TCM 7
- L1 1 · L2 7 · L3 0 · 실측 7 · 측정불가 2
- 전송 **0바이트 무전송** · 승인 게이트 P0 읽기(원본 파일을 고치지 않음) / P1 사람이 후보를 검토해 승인 / P2 외부 쓰기 없음(결과는 새 폴더·새 파일) · 강등 모델 없음 → 순수 파이썬 규칙·낱말 매칭(외부 API 0) → 확인 필요로 표시하고 담당자 판단으로 종료

| claim | 값 | 등급 | 근거 |
|---|---|---|---|
| 보존 의무 판정 정밀도 0.74 · 재현율 1.00 (L2/measured) | 0.74 정밀도 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/benchmarks/records_benchmark.md |
| 법령 조문 10,084건 판정 0.59초(17,199건/초) (L2/measured) | 10084 건 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/benchmarks/records_benchmark.md | <!-- doc-sync:keep AI-TFL 사실 라벨은 2026-12-14 실측 벤치마크(당시 10,084행 기준)를 인용한 측정 기록이다 — 지금 목록은 10,113행 -->
| 기관공통 준칙 1,329행 vs 법정 최소 51종 점검 9.70초 (L2/measured) | 1329 행 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/benchmarks/records_benchmark.md |
| 기록관리 실무 스킬 45종 (L2/measured) | 45 종 | B | https://github.com/changgi/archive-bm-tools/tree/main/plugins/records-skills/skills |
| 스킬 회귀 시험 177/178 통과(건너뜀 1은 통과로 치지 않음) (L2/measured) | 177 검사 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/benchmarks/records_benchmark.md |
| 원격 MCP 도구 14종(읽기·판정 후보) (L2/measured) | 14 종 | B | https://archive-bm-tools.archives.ai.kr/api/mcp |
| 1클릭 체험의 서버 전송 0바이트 (L2/measured) | 0 바이트 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/offline-local-sllm.md |
| 로컬 sLLM은 문장 다듬기만 하고 판정은 코드가 한다 (L1/ai) | — | E | — |

## 측정불가 (감점 없음)
- 실제 기관 문서 전체의 판정 정확도 — 표본이 사람 라벨 40문장·공개 준칙이라 우리 기관 문서 전체 성능을 보증하지 않는다
- 평가심의회 확정 대비 일치율 — 심의회 확정 결과와 대조한 표본이 아직 없다 — 판정은 후보까지다
