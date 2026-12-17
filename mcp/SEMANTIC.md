# 처분 판정 개정 영향 — Z3 Semantic Diff

> **한 줄** : 기록물관리법령·기준표·부칙을 바꾸면 **어떤 기록물의 처분(이관·평가심의·보류)이 뒤집히는지** 로컬 Z3 가 반례로 증명한다. 외부 전송 **0 bytes**.

## 왜 붙였나

`archive-bm-tools` 의 판정은 세 갈래다 — 이관 / 평가심의 / 보류. 이 갈래는 보존기간, 51종 법정 최소
기준, 영구·준영구 여부, 비밀기록물 여부, 그리고 시행령 부칙(제16·17·19조)이 정하는 기준값 위에 서 있다.
기준값 하나가 바뀌면(예: 이관 대상 30년 → 20년) **어떤 기록물이 어느 갈래에서 어느 갈래로 옮겨 가는지**는
지금까지 표본 몇 건으로 짐작했다.

`Law Semantic Diff`(serithemage/law-semantic-diff, Apache-2.0)의 방식 — 형식명세 + Z3 + "판정이 갈리는
사례" — 을 우리 판정 갈래에 이식하고, 51종 법정 최소 기준·28개 법령·13개 도구의 **의존성 지도**를 함께 두었다.

## 파일

| 경로 | 역할 |
|---|---|
| `data/disposition_predicates.json` | 처분 판정 3갈래의 형식 술어 · 변수 도메인 · 기준값(defaults·assumptions) |
| `data/amendments/*.json` | 가상 개정안 4종 — 이관 30→20년 · 법정 최소 하한 10년 · 비밀 자동 보류 해제 · 대조군 |
| `scripts/z3_semantic_diff.py` | Z3 판정 + 경계 반례 도출 · 결과 JSON 산출 |
| `scripts/build_law_graph.py` | 51종 기준·법령 조문·도구 의존성 지도(`data/law-graph.json`) · `--impact` · `--mermaid` |
| `data/tool-law-map.json` | 13개 도구별 근거 조문(판정하지 않는 조회 도구는 비워 둔다) |
| `lib/semantic.js` | 산출물 로더 · `report()` — 서버에서 z3 를 돌리지 않는다 |
| `app/api/[transport]/route.js` | 13번째 MCP 도구 `law_semantic_diff` |
| `scripts/test-semantic.mjs` | 정적 검증 22검사(산출물·판정·반례·지도·결정성) |

## 쓰는 법

```bash
pip install z3-solver

python3 scripts/z3_semantic_diff.py --all                       # 프리셋 4종 판정
python3 scripts/z3_semantic_diff.py --amendment data/amendments/long_20y.json
python3 scripts/z3_semantic_diff.py --all --quiet --artifact data/semantic-diff.json
python3 scripts/build_law_graph.py                              # 의존성 지도 갱신
python3 scripts/build_law_graph.py --impact "시행령 제26조"
node scripts/test-semantic.mjs                                  # 22검사
```

## 실제 출력 (이관 대상 30년 → 20년)

```
[판정 변화] D1_TRANSFER — 이관 — 영구기록물관리기관으로
   반례 1: 보존기간 20년 · 법정최소 1년 · 최소기준없음 아니오 · 영구 아니오 · 준영구 아니오 · 비밀기록물 아니오
     개정 전 비해당 → 개정 후 해당  (해당 포함)
[판정 변화] D3_REVIEW — 평가심의 — 폐기 또는 보존 재책정
   반례 1: (같은 기록) 개정 전 해당 → 개정 후 비해당  (해당 제외)
```

20년 보존 기록물은 종전 평가심의(폐기 검토)로 갔지만, 기준을 내리면 이관 대상이 된다. **이관 물량과
이관 연도 계획이 그만큼 늘어난다**는 뜻이고, 반대로 30년·준영구·영구 기록물은 영향이 없다는 것도
같은 계산이 보여 준다.

## 판정 3분류

| 판정 | 뜻 | 근거 |
|---|---|---|
| **판정 변화** | 개정 전후로 처분 갈래가 뒤집히는 기록물이 있다 | Z3 `sat` + 경계 반례 |
| **명세상 동등** | 그런 기록물이 없다 | Z3 `unsat` — 반례 없음의 증명 |
| **검토 필요** | 한쪽 술어가 도메인 안에서 발동 불가 | Z3 `unsat` (술어 단독) |

## 의존성 지도

```
노드 159 · 간선 152 (도구 인용 16 · 기준 84) · 판정 도구 5/13 · 법령 28 · 기준 51
법 제19조③  → 도구 bm_batch_judge · law_semantic_diff
시행령 제26조③ → 도구 transfer_schedule · retention_delegation
시행령 제40조① → 도구 transfer_schedule (종료연도+6 영구 이관 시기)
```

조회 도구(`standard_lookup`·`skill_catalog`·`bm_stats`·`health`)는 법령 판정을 하지 않으므로 근거를
비워 두었다 — **없는 연결을 만들지 않는 것**이 지도의 신뢰를 지킨다.

## 한계

- 판정 갈래(decision) 수준의 형식화다. 기산일·연도 계산은 여전히 `lib/transfer.js` 가 하고, 이 명세는
  그 결과를 쓰지 않는다(둘을 섞으면 검증이 아니라 재구현이 된다).
- 가상 개정 실험이며 실제 입법을 전제하지 않는다. 법률 자문이 아니다.
- 서버는 산출물만 읽는다 — 개정안을 새로 넣으려면 `z3_semantic_diff.py` 로 산출물을 다시 만들고 커밋한다.
  (Vercel 함수에 Z3 를 넣지 않는 이유: 응답 시간·비용이 고정되고, 같은 데이터면 같은 바이트가 나온다.)
