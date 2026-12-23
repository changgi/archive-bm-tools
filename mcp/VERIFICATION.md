# 실측 기록 — archive-bm-tools MCP

> **2026-12-23 실측(Tool Search + Code Execution 요약 적용 · 도구 14종)**: Tool Search 패턴으로 메타도구 `search_tools(query, category, limit)` + 경량 도구 인덱스 `lib/tool_index.js`(14종 — 이름 == route.js server.tool 이름, CI 가 강제)를 더했고, 대용량 9종(`retention_search`·`retention_law`·`retention_compare`·`retention_delegation`·`retention_history`·`bm_batch_judge`·`standard_lookup`·`skill_catalog`·`law_semantic_diff`)에 `summary_only: z.boolean().default(false)` 를 추가했다(기본 false → 기존 응답과 바이트까지 같음, 하위 호환 100%). `summary_only=true` 는 원문 대신 집계 요약(건수·분포·표본 3건 + `원문 {n}토큰 → 요약 {m}토큰 ({saved}% 절감 · bytes_div_4)`)만 돌려준다. 검증: `ci-verify` **139/139**(도구 14종 이름 일치 · 인덱스 이름 == route 도구 14종 · summary_only 9종 선언 · search_tools formatSearchResult)[link](#) · `test-all.mjs` **7/7 suite**(신설 `test-search.mjs` 29/29) · `gate_selftest.py` 4/4 · `verify_doc_sync.py --gate` 통과(문서 14 == 실물 14 · suite 7 == 실물 7) · 로컬 핸들러 `verify_endpoint.py --repeat 2` **22/22** · SDK `client-check.mjs` **14종 + 15호출 PASS** · 소개 페이지 `make.py` 재생성(도구 14종 배지). 실측 리포트: `deliverables/agent-patterns-20261223/TOKEN_BENCHMARK_REPORT.md`.

> **2026-12-07 실측(보존기간 경계 시험 35/35 · 엔드포인트 22/22 · 소개 페이지 터치 100%)**: 영구·준영구·40년·30년·10년·5년·3년·1년이 **한 척도로 서는지**와 **판정이 갈리는 자리**(29년=평가심의 / 30년=이관 또는 개정 시행령 확인 / 종전 규정 2027년 경계)를 고정하는 `mcp/scripts/test-bounds.mjs`를 신설했습니다 — **35/35 PASS**(순위 5 · 버킷 1 · 판정 경계 15 · 법정 최소 5 · 비밀기록물 3 · 요약표 5 · 상한 1). `verify_endpoint.py`에 경계 실호출 4건을 더해 **22/22**(`--repeat 2`, 같은 질의 바이트 일치) — 8건 일괄 판정의 요약표가 영구→1년 순서인지 글자 위치로 확인하고(이관 2·평가심의 4·보류 2), 읽지 못한 기간·비밀기록물이 둘 다 보류인지, 2021년 30년이 ‘개정 시행령 확인’으로 남는지, 진료기록부 10년이 ‘법정 최소와 같음’인지 봅니다. 함께 고친 것: 소개 페이지 건너뛰기 링크가 1×1px이라 **터치 타겟 98.8%(96.0 A)**로 떨어지던 것을 화면 밖 44×44px(포커스 시 펼침)로 고쳐 **100.0 A+**로 복구. `npm test`에 경계 시험을 넣었습니다(순위 16/16 → 경계 35/35 → 일괄 183/183). 정적 검증 **136/136** · 브리핑 **57/57** · 추이 **47/47** 그대로 통과.

> **2026-12-06 실측(랜딩 12도구 정합 · 새 도메인)**: MCP 랜딩(`https://archive-bm-tools.archives.ai.kr/`)이 화면 목록을 `도구 11종`으로 손으로 적어 두어 12번째 도구 `bm_batch_judge`가 빠져 있던 것을 고쳤습니다. 이제 랜딩은 **도구 12종 전체 목록·설명(KO/EN)·도구별 실호출 예시(요청 본문 + 실측 응답 첫 줄·바이트·응답시간)**를 담고, 수치는 `lib/bm.js`의 `counts`에서 직접 읽습니다(손으로 쓴 수치 0). 실측: `tools/list` **12/12** · `readOnlyHint:true` **12/12** · `tools/call` **12/12**(0.19~0.25초 · 444~5,547B · 오류 0) · `verify_endpoint.py --repeat 5` **18/18** · SDK 클라이언트 **12/12 호출**(157~192ms) · `ci-verify` **135/135** · `next build` 통과. 랜딩 디자인 17선 **62.0 D → 100.0 A+**(7항목 만점: 넘침 0·오류 0·타이포 15·푸터 15·모션 15·터치 10·대비 10) · ui-craft **CORE 6/6 · EXT 8/9 · 95.6 A+**(남은 1건은 Next가 넣는 레거시 폴리필 스크립트의 defer/async 표기). 공개 화면 대조: 랜딩·웹 허브·`/promo/`·`/contest/`·발표 덱·3D 파사드 **6곳 모두 100.0 A+**.
>
> 엔드포인트 표기: 새 도메인 **`https://archive-bm-tools.archives.ai.kr/api/mcp`** 로 통일(문서·덱·3D·데모 대본·스크립트 기본값). 옛 `archive-bm-tools-mcp.vercel.app`은 같은 배포를 가리키는 주소로 남아 있습니다. 공개 자료의 `도구 11종`·`11도구`·`10,829`·`202판본`·`스킬 44`·`16/16` 잔재도 함께 정리(12종·11,805·216·45·18/18).
>
측정 시각 2026-12-04 23:40~23:45 KST · 엔드포인트 `https://archive-bm-tools-mcp.vercel.app/api/mcp` · 커밋 `main` (`028409b`, 12번째 도구 배포)

> 이번 회차(2026-12-04, `028409b`): **12번째 도구 `bm_batch_judge`** — 기록물 최대 50건을 한 번에 이관·평가심의·보류로 판정(건별 처리과 이관 기한·영구 이관·평가심의 연도·51종 법정 최소 대조·보존기간별 요약). `mcp/lib/batch.js`의 `judgeBatch`를 그대로 연결했고, 소개 페이지 #demo 4번 탭과 같은 코드입니다.
>
> 이전 회차(PR #32): ① `retention_compare` 단건(`name`+`period`)·프리셋(`preset="sample"`) 입력 ② 법정 최소 기준 44종 → **51종**(28개 법령, law.go.kr 현행 원문 확인 7종 추가).
>
> **2026-12-06 추가 실측(`d76ce53` · v2.28.0 · 소개 페이지 6번 탭 「결재용 A4 1장 보존기간·처분 요약 브리핑」 KO/EN)**: 정적 검증 **135/135**(브리핑 검사 10개 신설 — brief.js 상수·판정 재계산 없음·A4 @page·KO/EN·외부 전송 0·6번 탭 단추·조건 배선·BOM·해시 13종) · 일괄 판정 시험 **183/183** · 추이 시험 **47/47** · **브리핑 시험 57/57**(`node mcp/scripts/test-brief.mjs`, 신설 — 분포 153·91·102·440·464·68·11, 처분 153·981·195, 도래 2026~2035·최다 2030년 463, 깃발 2·193, 조건 8행, 빈 결과, KO/EN 문서·결재란·법령·이스케이프·긴 검색어, 파일 이름, BOM, 페이지 엔진 바이트 일치) · 운영 엔드포인트 **18/18**(`--repeat 3`, 같은 질의 3회 바이트 일치) · SDK 클라이언트 `tools/list` **12종** 통과 · Python **177/178**(LibreOffice 미설치 1건만 skip) · `next build` 통과. CI: [mcp 47639761699](https://github.com/changgi/archive-bm-tools/actions/runs/47639761699) · [deploy-prebuilt 47639761688](https://github.com/changgi/archive-bm-tools/actions/runs/47639761688) · [pages 47639760828](https://github.com/changgi/archive-bm-tools/actions/runs/47639760828) · [records-skills 시험 47639761698](https://github.com/changgi/archive-bm-tools/actions/runs/47639761698) 모두 success. 라이브 디자인 17선 감사 `/`·`/promo/`·`/contest/` **51/51 · 100.0 A+**(1920/390 가로 넘침 0px · 콘솔 오류 0 · 터치 24px 이상 · 본문 대비 5.9:1 이상 · 넓은 표 스크롤 도달), KO/EN 정합성 점검 **11/11**(판 v2.28.0·도구 12종·스킬 45종·10,084·51행·1,329행·탭 13장·브리핑 단추 일치, 도구 11종·v2.22.0 잔재 없음). 라이브 `/promo/` 6번 탭에서 실제 내려받은 **`기록물_보존기간_처분요약브리핑_20261206_중앙행정기관_8건.doc` 7,896B** · **`Records_Retention_Disposition_Brief_20261206_8rows.doc` 7,483B** · 전체 조건 **8,490B/8,041B** — 모두 **UTF-8 BOM**, 조건(중앙행정기관·2022년·“감사”·5년)과 기관명이 그대로, 외부 URL 0건, 생성 중 네트워크 요청 **0건**(서버 전송 0바이트) · 콘솔 오류 0. 내려받은 문서를 Chromium A4 인쇄(PDF)로 다시 떠 **8벌 모두 1쪽**(595×842pt) — 전체·조건·빈 결과·긴 기관명/검색어 스트레스(KO/EN) 포함. 함께 고친 것: `--shelf` 세미콜론 누락으로 서가 배경과 분포 막대 z1~z7이 적용되지 않던 문제, 공모전 페이지 390에서 534px 표가 잘리던 문제, 상단 메뉴 링크 21px 터치 높이.
>
> **2026-12-06 추가 실측(`1c54ef0` · v2.27.0 · 소개 페이지 통합 패키지 `.zip`)**: 정적 검증 **125/125**(패키지 검사 10개 신설 — 툴바·7파일 이름·store/UTF-8 0x0800·CRC32·BOM·문서 4부 엔진 호출·fetch 없음·안내 항목·진입 링크) · 일괄 판정 시험 **183/183** · 추이 시험 **47/47** · Python `compileall` 통과. CI: [mcp 47616701524](https://github.com/changgi/archive-bm-tools/actions/runs/47616701524) · [deploy-prebuilt 47616701845](https://github.com/changgi/archive-bm-tools/actions/runs/47616701845) · [pages 47616700447](https://github.com/changgi/archive-bm-tools/actions/runs/47616700447) · [records-skills 시험 47616701509](https://github.com/changgi/archive-bm-tools/actions/runs/47616701509) 모두 success. 라이브 디자인 17선 감사 `/`·`/promo/`·`/contest/` **100.0 A+**(7항목 만점 · 390 가로 넘침 0px · 콘솔 오류 0 · 터치 100%). 라이브 `/promo/`에서 실제 내려받은 **`기록물_처분감사_통합패키지_20261206.zip` 63,708B** — `zipfile.testzip() is None`, 파일 **7개**, 항목 이름 UTF-8 플래그 **0x0800**, 압축 방식 **store(0)**, 모든 텍스트 **UTF-8 BOM**, 00-안내.txt의 SHA-256 6건이 실제 파일과 일치, 생성 중 네트워크 요청 **0건**(서버 전송 0바이트) · 콘솔 오류 0. 소개 페이지(/)의 상단 메뉴 「통합 패키지」 한 번으로 `promo/?pkg=1`이 열리며 같은 ZIP이 내려받힘을 확인.
>
> **2026-12-06 추가 실측(`e690031` · v2.26.0 · 소개 페이지 13번 탭 「연도별 추이」)**: 정적 검증 **115/115** · 일괄 판정 시험 **183/183** · **추이 시험 47/47**(`node mcp/scripts/test-trend.mjs`, 이번에 신설 — 집계·비율·CSV·A4 리포트·페이지 엔진 해시) · 운영 엔드포인트 **18/18**(`--repeat 3`, 같은 질의 3회 바이트 일치) · SDK 클라이언트 `tools/list` **12종** 통과 · records-skills 시험(파이썬 **175/175**, 러너에 LibreOffice 없음) success. 도구 12종·데이터(`retention.json.gz`·`guide.json`)는 그대로이고 새 파일은 `mcp/lib/trend.js`·`mcp/scripts/test-trend.mjs`·소개 페이지입니다. CI: [mcp 47607431696](https://github.com/changgi/archive-bm-tools/actions/runs/47607431696) · [deploy-prebuilt 47607431382](https://github.com/changgi/archive-bm-tools/actions/runs/47607431382) · [pages 47607430598](https://github.com/changgi/archive-bm-tools/actions/runs/47607430598) · [records-skills 시험 47607431503](https://github.com/changgi/archive-bm-tools/actions/runs/47607431503) 모두 success. 라이브 디자인 17선 감사 `/`·`/promo/`·`/contest/` **100.0 A+**(7항목 만점 · 390 가로 넘침 0px · 콘솔 오류 0), 13번 탭에서 실제 내려받은 **CSV 2,695B**(60줄·UTF-8 BOM)·**평가심의 요약 리포트 .doc 12,405B**(UTF-8 BOM·A4·외부 URL 0건) 확인.
>
> **2026-12-06 추가 실측(`98f5b51` · v2.25.0 · 소개 페이지 12번 탭 「감사 실태 점검」)**: 정적 검증 **115/115** · 일괄 판정 시험 **183/183** · Python **177/178**(LibreOffice 미설치 1건만 skip) · 운영 엔드포인트 **18/18**(`--repeat 3`, 같은 질의 3회 바이트 일치) · 문서 변경은 소개 페이지와 `mcp/lib/survey.js`뿐이고 도구 12종·데이터(`retention.json.gz`·`guide.json`)는 그대로입니다. CI: [mcp 47588661860](https://github.com/changgi/archive-bm-tools/actions/runs/47588661860) · [deploy-prebuilt 47588661815](https://github.com/changgi/archive-bm-tools/actions/runs/47588661815) · [pages 47588714285](https://github.com/changgi/archive-bm-tools/actions/runs/47588714285) · [records-skills 시험 47588421044](https://github.com/changgi/archive-bm-tools/actions/runs/47588421044)(직전 회차 — 문서만 바꾼 커밋은 `**/*.md` 무시 규칙으로 시험을 건너뜀) 모두 success. 라이브 디자인 17선 감사 `/`·`/promo/`·`/contest/` **100.0 A+**, 라이브 1920/390 콘솔 오류 0·가로 넘침 0px, 12번 탭에서 실제 내려받은 .doc UTF-8 BOM 확인(22,900B).
>
> **2026-12-06 추가 실측(`fcc2339` · v2.24.0 · 소개 페이지 11번 탭 「인계인수 점검」)**: 정적 검증 **105/105** · 일괄 판정 시험 **161/161** · Python **177/177**(LibreOffice 제외 환경) · 로컬 엔드포인트 **18/18**(같은 질의 3회 바이트 일치) · SDK 클라이언트 통과. 문서 변경은 소개 페이지와 `mcp/lib/precheck.js`뿐이고 도구 12종·데이터(`retention.json.gz`·`guide.json`)는 그대로입니다. CI: [mcp 47581852565](https://github.com/changgi/archive-bm-tools/actions/runs/47581852565) · [deploy-prebuilt 47581852757](https://github.com/changgi/archive-bm-tools/actions/runs/47581852757) · [pages 47581851382](https://github.com/changgi/archive-bm-tools/actions/runs/47581851382) · [records-skills 시험 47581852635](https://github.com/changgi/archive-bm-tools/actions/runs/47581852635) 모두 success. 디자인 17선 감사 `/`·`/promo/`·`/contest/` 100.0 A+, 가로 넘침 0px. **`mcp/scripts/test-batch.mjs`는 CI 워크플로에 단계가 없어 로컬·수동으로 돌립니다**(App에 `workflows` 권한이 없어 워크플로 수정은 보류).

## 1. 운영 엔드포인트 — verify_endpoint.py --repeat 5

```
initialize: protocol=2025-06-18 · server=mcp-typescript server on vercel/0.1.0 · instructions=836자 · session_header=none(stateless)
tools/list: 12종

점검                                                 결과         최대B      초   해시
tools/list (12종 · readOnly/idempotent/openWorld)     PASS         0   0.33    1
retention_search("진료기록부")                          PASS      1622   0.30    1
retention_search("없는낱말xyz") — 없는 것은 없다고            PASS       372   0.21    1
retention_search(source="자치법규", period="영구")       PASS      1505   0.19    1
retention_row(id=1)                                PASS       876   0.19    1
retention_law("의료법 시행규칙")                          PASS      3116   0.18    1
retention_law("의료법") — 여러 법령 후보 안내                 PASS       401   0.19    1
retention_compare(진료기록부 3년 → 미달)                   PASS      1016   0.19    1
retention_delegation("작업환경측정")                     PASS      2935   0.20    1
retention_history("재난상황")                          PASS       408   0.18    1
transfer_schedule(2025 비전자 5년)                     PASS      1913   0.19    1
transfer_schedule(2018 30년 · 2027 규정 · 경과조치)       PASS      2102   0.18    1
bm_batch_judge(5건 — 이관·평가심의·보류·법정 미달)              PASS      3196   0.18    1
bm_batch_judge(1건 — 평가심의 연도)                       PASS      1524   0.18    1
standard_lookup("PDF/A")                           PASS       344   0.18    1
skill_catalog("이관")                                PASS      2036   0.18    1
bm_stats()                                         PASS      1489   0.19    1
health()                                           PASS       932   0.19    1

RESULT: PASS — 18/18건 · 같은 질의 5회 실행 바이트 일치(해시 1개)
```

### 1-2. 새 도구 `bm_batch_judge` — 다건 호출 실측

입력 `rows=[{title, retention, year, format?, agency?}]`, 최대 50건(51건째는 스키마에서 거절).

| 호출 | 결과 | 크기·시간 |
|---|---|---|
| 6건(영구·5년·3년·준영구·비밀·기간 미확인) | 이관 2 · 평가심의 1 · 보류 3 · 법정 최소 미달 1 · 기한 지남 4 | 3,483B · 0.26s |
| 5건(고정 기대값) `basis_date=2026-12-04` | 이관 2 · 평가심의 1 · 보류 2 — 진료기록부 3년은 **보류(법정 최소 미달, 의료법 시행규칙 10년)** | 3,196B · 0.18s |
| 1건(근로자 명부 5년 2025) | **평가심의 (2030년)** · 법정 최소보다 김(근로기준법 3년) | 1,524B · 0.18s |
| 50건(상한) | 이관 14 · 평가심의 30 · 보류 6, 보존기간 8줄 요약 | 20,950B · 0.30s — 24KB 한도 안(잘림 없음) |

판정 규칙(2026-12-04 실측 확인): 영구 2021 → **이관 (2027년)** · 준영구 2010 → 이관 (2021년, 부칙 제17조①) · 10년 2015 → 평가심의 (2025년) · 진료기록부 3년 → **보류(법정 최소 미달)** · 비밀 영구 → **보류(부칙 제19조)** · 기간 '확인 중' → 보류(기간을 읽지 못함). 같은 5건을 5회 호출해 바이트 해시 1개(재현성).

### 1-3. 새 입력 방식 (PR #32) — 같은 판정, 다른 호출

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
tools/list 12종
retention_search — 870B · 208ms      retention_row — 876B · 185ms
retention_law — 1580B · 168ms        retention_compare — 718B · 161ms
retention_delegation — 855B · 195ms  retention_history — 408B · 163ms
transfer_schedule — 1913B · 166ms    bm_batch_judge — 2435B · 176ms
standard_lookup — 340B · 165ms       skill_catalog — 2048B · 167ms
bm_stats — 1489B · 154ms             health — 932B · 167ms
RESULT: PASS — 실제 MCP 클라이언트 점검 통과 (12/12)
```

## 3. 정적 검증 — ci-verify.mjs

**39/39 PASS** — 데이터 무결성(10,084행 id 연속·법령 `3행` 예외만)·수치 일치·51종 정규식 JS 컴파일·`retention_compare` 단건/프리셋 입력·도구 **12종** 정의·**`bm_batch_judge`가 `judgeBatch`·51종 법정 최소를 그대로 쓰는지, 입력 이름(title·retention·year·format·agency)·50건 상한**·24KB 가드·stateless·icn1·정직성 문구·**규칙 모듈의 브라우저 실행 가능성·소개 페이지 엔진 해시 일치·소개 페이지 도구 수 = 라우트 도구 수(make.py가 route.js에서 셈)·일괄 판정 프리셋/법정 최소 51행 내장**. 별도로 `node mcp/scripts/test-batch.mjs` **41/41** — 기간 읽기·만료 연도·이관 일정·판정 12건·요약·CSV·공문서·붙여넣기·페이지 엔진 동일성. Python `plugins/records-skills/tests/run_tests.py` **175/175**(LibreOffice 없는 환경 — 3.12 실행기는 176/176).

## 4. CI

| 실행 | 결과 | 비고 |
|---|---|---|
| `a029c4f` mcp [47357316649](https://github.com/changgi/archive-bm-tools/actions/runs/47357316649) | success | 최종 배포 커밋 — 정적 **39/39** · 빌드 · 로컬 18/18 · SDK 12종 |
| `a029c4f` records-skills 시험 [47357316848](https://github.com/changgi/archive-bm-tools/actions/runs/47357316848) | success | Python 3.10 · 3.11 · 3.12 · 3.13 |
| `a029c4f` deploy-prebuilt [47357316830](https://github.com/changgi/archive-bm-tools/actions/runs/47357316830) | success | `vercel build` → `deploy --prebuilt` → 배포 직후 실측 PASS |
| `a029c4f` pages [47357314655](https://github.com/changgi/archive-bm-tools/actions/runs/47357314655) | success | 소개 페이지 12종·39/39 반영 |
| `028409b` mcp [47356491810](https://github.com/changgi/archive-bm-tools/actions/runs/47356491810) | success | 데이터 재생성 바이트 대조 · 정적 38/38 · 빌드 · 로컬 18/18 · SDK 12종 |
| `028409b` records-skills 시험 [47356491659](https://github.com/changgi/archive-bm-tools/actions/runs/47356491659) | success | Python 3.10 · 3.11 · 3.12 · 3.13 |
| `028409b` deploy-prebuilt [47356491674](https://github.com/changgi/archive-bm-tools/actions/runs/47356491674) | success | `vercel build` → `deploy --prebuilt` → 배포 직후 실측 PASS |
| `028409b` pages [47356489807](https://github.com/changgi/archive-bm-tools/actions/runs/47356489807) | success | 소개 페이지 12종 표기 반영 |
| PR #32 (이전) [46196691680](https://github.com/changgi/archive-bm-tools/actions/runs/46196691680) | success | 31/31 · 11종 시점 |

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
