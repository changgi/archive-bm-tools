# archive-bm-tools MCP — 공공기관 기록관리 원격 MCP 서버

법정 보존기간을 조문 근거와 함께 찾고, 기관 기록관리기준표가 법보다 짧은지 대조하고, 2027. 1. 1. 시행
시행령과 2027. 4. 14. 시행 법률 개정까지 반영한 이관 기한을 계산하는 **읽기 전용 MCP 서버**입니다.
이 저장소의 스킬 45종이 이미 쓰고 있는 자산(`statutory_catalog.csv` 등)을 그대로 읽어, 파일 입력 없이
질문 즉시 답합니다.

| 항목 | 값 |
|---|---|
| 엔드포인트 | `POST https://archive-bm-tools.archives.ai.kr/api/mcp` (인증 없이 공개) |
| 전송 | Streamable HTTP · **stateless**(세션 헤더 없음) · 프로토콜 `2025-06-18` |
| 실행 리전 | 서울 `icn1` |
| 도구 | **14종** — 모두 `readOnlyHint`·`idempotentHint`·`openWorldHint: true` · `search_tools`(Tool Search 메타도구) + 대용량 9종 `summary_only` |
| 응답 한도 | 24KB(UTF-8 경계에서 자르고 자른 사실을 알림) |
| 외부 의존 | **없음** — 법령 사이트·API를 호출하지 않고 저장소에 커밋된 데이터만 읽는다 |
| 재현성 | 같은 입력 → 같은 바이트 (데이터 생성물은 `build_dataset.py` 재실행 시 바이트 일치) |

## 도구

| 도구 | 하는 일 | 데이터 |
|---|---|---|
| `retention_search` | 낱말·법령·기간·성격(최소 보존/파기 상한)·출처로 법정 보존기간 검색 | 법정 목록 **10,113행** |
| `retention_row` | 행 하나의 원문 문장·기산·의무자·판정·law.go.kr 링크 | 〃 |
| `retention_law` | 법령 하나의 보존기간을 조문 순서(번호순)로 | 〃 |
| `retention_compare` | 기관 기준표(이름·보존기간)를 51종 법정 최소와 대조해 **'법정 최소 미달'** 표시 — `items` 배열·단건(`name`+`period`)·프리셋(`preset="sample"`) | 51종 기준 |
| `retention_delegation` | 법률→시행령→시행규칙→고시 위임 사슬과 항·호·단서별 기간 | 위임 추적 **11,781행** |
| `retention_history` | 생산 당시 판본의 법정 기간(기간이 언제 바뀌었는지) | 연혁 **216행** |
| `transfer_schedule` | 처리과→기록관(현행 vs 2027 규정)·기록관→영구(종료연도+6/+11)·경과조치 계산 | 법령 규칙(계산) |
| `bm_batch_judge` | 기록물 **최대 50건**을 한 번에 **이관·평가심의·보류**로 판정 — 건별 처리과 이관 기한·영구 이관·평가심의 연도와 **근거 조문**, 51종 법정 최소 대조(미달이면 보류), 보존기간별 요약 통계. 단위과제 분류 점수(`score`)를 주면 0.15 미만인 건은 **사람 검토**로 표시 | 51종 기준 + 이관 규칙(계산) |
| `standard_lookup` | 국가기록포털 표준·지침·매뉴얼·KS·해외표준 대응표 | 해외표준 134 · KS 12 · NAK 33 |
| `skill_catalog` | 기록관리 스킬 45종 · 업무 시나리오 8종 안내 | 스킬 45 · 시나리오 8 |
| `bm_stats` | 데이터 규모·분포·sha256 지문 | — |
| `law_semantic_diff` | 법령·기준표가 바뀌면 어떤 기록물의 처분이 뒤집히는지 **Z3 오프라인 증명** 결과(개정안·판정 갈래·반례) | `semantic-diff.json` · `law-graph.json` |
| `search_tools` | **Tool Search 메타도구** — 전체 스키마 대신 경량 인덱스(`lib/tool_index.js`)에서 질문에 맞는 도구를 찾는다(이름·분류·한 줄 요약·필수 인자 — inputSchema 없음) | — |
| `health` | 프로토콜·도구 목록·외부 의존 여부 | — |

> **Code Execution 요약** — `retention_search`·`retention_law`·`retention_compare`·`retention_delegation`·`retention_history`·`bm_batch_judge`·`standard_lookup`·`skill_catalog`·`law_semantic_diff` 는 `summary_only=true` 로 부르면 원문 대신 집계 요약(건수·분포·표본 3건 + `원문 {n}토큰 → 요약 {m}토큰 ({saved}% 절감)`)만 돌려준다. 기본값 `false` 는 기존 응답과 바이트까지 같다.

> **이 서버가 하지 않는 일**: 기관 시스템에 쓰기, 실제 이관·폐기·공개 결정. 판단은 담당자가 합니다.

## 데이터는 어디서 오나

`scripts/build_dataset.py`가 저장소의 실제 자산만 읽어 `data/`를 만듭니다(손으로 쓴 값 0).

| 출력 | 입력 |
|---|---|
| `data/retention.json.gz` (15.1MB → 1.7MB) | `plugins/records-skills/skills/retention-review/assets/law/statutory_catalog.csv`(10,113) · `statutory_items.csv`(11,781) · `statutory_history.csv`(216) · `statutory_minimum.csv`(51) |
| `data/guide.json` (86KB) | `records-qa-gate/references/*.md`(해외표준·KS·NAK·표준 메뉴) · `skills/*/SKILL.md` 45 · `docs/skills.md` · `examples/시나리오/README.md` |

```bash
python3 mcp/scripts/build_dataset.py --repo .    # 다시 만들기(같은 저장소 상태면 같은 바이트)
```

연혁은 저장소에 커밋된 **216행**입니다. 전체 1,414판본은 `statutory_history.py`가 law.go.kr에서
다시 만듭니다(이 서버는 네트워크를 쓰지 않으므로 커밋된 몫만 답합니다 — `retention_history`가 그 사실을 밝힙니다).

## 로컬에서

```bash
cd mcp
npm ci
python3 scripts/build_dataset.py --repo ..
npx next build && npx next start -p 3121
```

점검:

```bash
python3 scripts/verify_endpoint.py --url http://127.0.0.1:3121/api/mcp --repeat 3   # 18/18 PASS
node    scripts/client-check.mjs  http://127.0.0.1:3121/api/mcp                      # 실제 MCP SDK 클라이언트
node    scripts/ci-verify.mjs                                                          # 정적 39/39
```

## 클라이언트에 붙이기

```bash
claude mcp add --transport http archive-bm-tools https://archive-bm-tools.archives.ai.kr/api/mcp
```

## 배포

`.github/workflows/deploy-prebuilt.yml`이 `mcp/**`가 바뀐 main push에서 GitHub 러너로
`vercel build` → `vercel deploy --prebuilt --prod`를 실행합니다(**Vercel 빌드 CPU 0**).
필요한 secret은 `VERCEL_TOKEN` 하나입니다. 워크플로 원본은 `mcp/ci/`에 있습니다(워크플로 쓰기 권한이
없는 연결에서도 파일 내용을 그대로 올릴 수 있게).

## 기존 자산과의 관계

`plugins/records-skills/`(스킬 45종) · `docs/`(GitHub Pages 소개) · `examples/`는 **건드리지 않았습니다.**
`mcp/`는 독립된 Next.js 앱이며, 스킬과 같은 CSV를 읽습니다. 스킬이 파일을 받아 엑셀 보고서를 만드는
일을 한다면, 이 서버는 같은 근거를 **대화 중에 즉시** 꺼내 줍니다.
