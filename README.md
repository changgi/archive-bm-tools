<div align="center">

<img src=".github/assets/banner.svg" alt="archive-bm-tools — 기록관리 담당자를 위한 Claude 스킬 45종" width="100%">

**공공기관 기록관리 담당자를 위한 Claude 플러그인 마켓플레이스**

생산현황 통보부터 이관·보존·공개·평가·폐기까지 —<br>
반복되는 점검과 서식 작성은 스크립트가, 판단과 제출은 사람이.<br>
<sub>이 숫자를 어떻게 쟀는지는 맨 아래 <a href="#-시험">🧪 시험 · 성분</a> 에 게이트·재현 명령과 함께 있습니다.</sub>

![version](https://img.shields.io/badge/records--skills-v2.28.0-1f6feb)
![skills](https://img.shields.io/badge/스킬-45종-2da44e)
![tests](https://img.shields.io/badge/시험-190%2F191%20(1%20건너뜀)-2da44e)
![python](https://img.shields.io/badge/Python-3.10%2B-3776ab?logo=python&logoColor=white)
![law](https://img.shields.io/badge/근거-시행령%202026.8.25.-8250df)
![license](https://img.shields.io/badge/코드-MIT-lightgrey)
![docs](https://img.shields.io/badge/문서-CC%20BY%204.0-lightgrey)

**[🌐 소개 페이지](https://archive-bm-tools-web.archives.ai.kr/)** · **[🧪 1클릭 체험](https://archive-bm-tools-web.archives.ai.kr/promo/#demo)** · **[🧾 결재용 A4 1장](https://archive-bm-tools-web.archives.ai.kr/promo/#demo)** · **[📦 통합 패키지(.zip)](https://archive-bm-tools-web.archives.ai.kr/promo/#pkg)** · **[🎤 공모전 발표자료](https://archive-bm-tools-web.archives.ai.kr/contest/)** · **[📖 사용 안내](docs/README.md)** · [🚀 처음 시작하기](docs/getting-started.md) · [🧰 스킬 사용법](docs/skills.md) · [🧪 예제](examples/시나리오) · [📅 업무 달력](docs/calendar.md) · [❓ FAQ](docs/faq.md)

</div>

---

## 신뢰 표기 — 사실 라벨 · 철회 기록 · 온보딩

AI 신뢰성 사실 라벨(AI-TFL)로 **어느 정도 믿어도 되는지**를 한 장에 적었습니다. 화면에도 같은 라벨이 붙어 있습니다 — [소개 페이지 「신뢰 표기」](https://archive-bm-tools-web.archives.ai.kr/#trust).

### AI 신뢰성 사실 라벨 (AI-TFL)

- 종합 등급 **B** (최저 E) · claim 8 × TCM 7
- L1 1 · L2 7 · L3 0 · 실측 7 · 측정불가 2
- 전송 **0바이트 무전송** · 승인 게이트 P0 읽기(원본 파일을 고치지 않음) / P1 사람이 후보를 검토해 승인 / P2 외부 쓰기 없음(결과는 새 폴더·새 파일) · 강등 모델 없음 → 순수 파이썬 규칙·낱말 매칭(외부 API 0) → 확인 필요로 표시하고 담당자 판단으로 종료

| claim | 값 | 등급 | 근거 |
|---|---|---|---|
| 보존 의무 판정 정밀도 0.74 · 재현율 1.00 (L2/measured) | 0.74 정밀도 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/benchmarks/records_benchmark.md |
| 법령 조문 10,084건 판정 0.59초(17,199건/초) (L2/measured) | 10084 건 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/benchmarks/records_benchmark.md | <!-- doc-sync:keep AI-TFL 사실 라벨 — 2026-12-14 실측 벤치마크(당시 10,084행) 기록 인용 -->
| 기관공통 준칙 1,329행 vs 법정 최소 51종 점검 9.70초 (L2/measured) | 1329 행 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/benchmarks/records_benchmark.md |
| 기록관리 실무 스킬 45종 (L2/measured) | 45 종 | B | https://github.com/changgi/archive-bm-tools/tree/main/plugins/records-skills/skills |
| 스킬 회귀 시험 190/191 통과(건너뜀 1은 통과로 치지 않음) (L2/measured) | 190 검사 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/benchmarks/records_benchmark.md |
| 원격 MCP 도구 14종(읽기·판정 후보) (L2/measured) | 14 종 | B | https://archive-bm-tools.archives.ai.kr/api/mcp |
| 1클릭 체험의 서버 전송 0바이트 (L2/measured) | 0 바이트 | B | https://github.com/changgi/archive-bm-tools/blob/main/docs/offline-local-sllm.md |
| 로컬 sLLM은 문장 다듬기만 하고 판정은 코드가 한다 (L1/ai) | — | E | — |

## 측정불가 (감점 없음)
- 실제 기관 문서 전체의 판정 정확도 — 표본이 사람 라벨 40문장·공개 준칙이라 우리 기관 문서 전체 성능을 보증하지 않는다
- 평가심의회 확정 대비 일치율 — 심의회 확정 결과와 대조한 표본이 아직 없다 — 판정은 후보까지다

### 철회·수정 기록 3건

- 공개 철회 **3건** 수정 3
- 판정 대조 0건 · 판정 **PASS** · 엔진 1.0.0

| 항목 | 이전 판정 | 현재 | 사유 | 근거 | 확인일 |
|---|---|---|---|---|---|
| 보존기간 순위 — 영구·준영구와 연수 비교 (`BM-R01`) | 영구=9 · 준영구=8 · 30년=7 처럼 등급 척도와 연수를 섞어, 40년(40)·25년(25)이 영구보다 위로 올라가고 6개월이 1년보다 길게 계산됨 | 수정 | 한 척도로 줄을 다시 세웠다 — 영구 > 준영구 > 연수(숫자 그대로) > 월 > 일 > 시. 요약표 정렬이 [40년, 25년, 영구]에서 [영구, 40년, 25년 …]으로 바뀌었고, '1년 미만'이 1년과 같던 것도 바로잡았다 | 커밋 94f2e39 · mcp/lib/rules.js rankOf · scripts/test-rules.mjs 회귀 16건 | 2026-12-07 |
| 비밀기록물 처분 — 도구 설명과 규칙 (`BM-R02`) | 도구 설명은 «비밀기록물은 보존기간과 무관하게 보류»라고 했지만, 규칙은 영구·준영구·30년 이상일 때만 보류해 10년·5년 비밀기록물이 그대로 처분 대상으로 남음 | 수정 | classified=true면 기간과 무관하게 보류하고, 10년 이하는 보호기간 말일·비밀 해제 확인을 사유로 남기도록 규칙과 설명을 같게 고쳤다(부칙 제19조·비밀기록물 관리 실무 지침) | 커밋 3ebf86f · mcp/lib/batch.js · test-batch 비밀 10년·5년 케이스 14건(183/183 PASS) | 2026-12-07 |
| 법정 최소 대조 — 같은 이름이 여러 기준에 걸릴 때 (`BM-R03`) | 기준 이름이 여러 법령에 걸리면 짧은 기준을 골라 실제보다 낮은 보존기간을 «미달 아님»으로 통과시킬 수 있었음 | 수정 | 이름이 겹치면 가장 긴 기준을 골라 대조하도록 고쳤다 — 짧은 기준으로 통과시키면 미달을 놓친다 | 커밋 94f2e39 · mcp/lib/rules.js compareMinimum · test-rules 회귀 | 2026-12-07 |

판정: 철회 항목이 결과·페이지에 남아 있지 않고, 사유·근거·확인일이 공개되어 있다.

### 에이전트 준비도 — 7기둥 실측

레벨 **3** · 단계 **Enabled** (종합 1.761). 측정불가는 감점하지 않습니다.
- 기준: [docs/AGENTIC_GUIDELINES.md](docs/AGENTIC_GUIDELINES.md) · 점수: [docs/readiness/readiness.md](docs/readiness/readiness.md)
- AI가 클릭 없이 읽는 안내: [docs/llms.txt](docs/llms.txt) · MCP 주소 `https://archive-bm-tools.archives.ai.kr/api/mcp`

### 설치 없이 — 비개발자 온보딩

## 비개발자용 체험 — 설치 없이 1분

**모바일 CSV 체험**: `mobile-csv.html` 을 열어 두 표를 붙여넣고 «비교»를 누르면 바뀐 행만 보입니다. 파일은 기기 밖으로 나가지 않습니다(0바이트).

<details><summary>Claude 로 설치·실행하기 (복붙)</summary>

```text
프로젝트: archive-bm-tools (records-skills)
저장소: https://github.com/changgi/archive-bm-tools
목표: 이 저장소를 내 컴퓨터에서 실행해서 결과를 확인하고 싶습니다.

지켜야 할 규칙(어기면 작업을 멈추고 저에게 물어보세요):
1. 기존 환경 파일이 있으면 먼저 백업하세요 — `.env` 가 있으면 `.env.bak-오늘날짜` 로 복사한 뒤 작업합니다.
2. 비밀키 값을 화면·로그·커밋에 출력하지 마세요. 확인이 필요하면 앞 4자만 보여 주세요.
   새 키가 필요하면 값을 만들어 제가 vault/비밀번호 관리자에 넣게 하고, 채팅에는 남기지 마세요.
3. 파일을 바꾸기 전에 무엇을 왜 바꿀지 먼저 알려 주세요. 제가 "진행"이라고 하면 실행합니다.
4. 설치·실행이 끝나면 테스트를 돌리고 결과를 숫자로 알려 주세요: `python3 plugins/records-skills/tests/run_tests.py`
5. 실패하면 추측으로 고치지 말고, 실패한 명령과 오류 문장을 그대로 보여 주세요.

저는 Claude Code 를 씁니다. 저장소를 클론하고, 위 규칙대로 설치·실행·테스트까지 진행해 주세요.
먼저 `README` 의 빠른 시작을 읽고 계획을 3줄로 보여 주세요. 제가 "진행"이라고 하면 이어서 하세요.
```

</details>

<details><summary>ChatGPT 로 설치·실행하기 (복붙)</summary>

```text
프로젝트: archive-bm-tools (records-skills)
저장소: https://github.com/changgi/archive-bm-tools
목표: 이 저장소를 내 컴퓨터에서 실행해서 결과를 확인하고 싶습니다.

지켜야 할 규칙(어기면 작업을 멈추고 저에게 물어보세요):
1. 기존 환경 파일이 있으면 먼저 백업하세요 — `.env` 가 있으면 `.env.bak-오늘날짜` 로 복사한 뒤 작업합니다.
2. 비밀키 값을 화면·로그·커밋에 출력하지 마세요. 확인이 필요하면 앞 4자만 보여 주세요.
   새 키가 필요하면 값을 만들어 제가 vault/비밀번호 관리자에 넣게 하고, 채팅에는 남기지 마세요.
3. 파일을 바꾸기 전에 무엇을 왜 바꿀지 먼저 알려 주세요. 제가 "진행"이라고 하면 실행합니다.
4. 설치·실행이 끝나면 테스트를 돌리고 결과를 숫자로 알려 주세요: `python3 plugins/records-skills/tests/run_tests.py`
5. 실패하면 추측으로 고치지 말고, 실패한 명령과 오류 문장을 그대로 보여 주세요.

저는 ChatGPT 에서 파일을 붙여넣으며 진행합니다. 먼저 저장소 구조와 실행 순서를 3단계로 알려 주세요.
제가 파일 내용을 붙여넣으면, 바꿀 부분만 정확히 표시해 주세요(전체 덮어쓰기 금지).
설치 명령은 한 줄씩, 복사해 붙일 수 있게 주세요.
```

</details>

<details><summary>Gemini 로 설치·실행하기 (복붙)</summary>

```text
프로젝트: archive-bm-tools (records-skills)
저장소: https://github.com/changgi/archive-bm-tools
목표: 이 저장소를 내 컴퓨터에서 실행해서 결과를 확인하고 싶습니다.

지켜야 할 규칙(어기면 작업을 멈추고 저에게 물어보세요):
1. 기존 환경 파일이 있으면 먼저 백업하세요 — `.env` 가 있으면 `.env.bak-오늘날짜` 로 복사한 뒤 작업합니다.
2. 비밀키 값을 화면·로그·커밋에 출력하지 마세요. 확인이 필요하면 앞 4자만 보여 주세요.
   새 키가 필요하면 값을 만들어 제가 vault/비밀번호 관리자에 넣게 하고, 채팅에는 남기지 마세요.
3. 파일을 바꾸기 전에 무엇을 왜 바꿀지 먼저 알려 주세요. 제가 "진행"이라고 하면 실행합니다.
4. 설치·실행이 끝나면 테스트를 돌리고 결과를 숫자로 알려 주세요: `python3 plugins/records-skills/tests/run_tests.py`
5. 실패하면 추측으로 고치지 말고, 실패한 명령과 오류 문장을 그대로 보여 주세요.

저는 Gemini 를 씁니다. 저장소를 읽고 실행 순서를 표로 정리해 주세요(명령·기대 결과·실패 시 확인).
긴 파일은 필요한 부분만 인용하고, 비밀키가 들어간 줄은 절대 인용하지 마세요.
```

</details>

> 규칙: 기존 `.env` 는 `.env.bak-날짜` 로 백업하고, 비밀키 값은 출력·커밋하지 않습니다. 파일을 바꾸기 전에 먼저 확인을 받습니다.

## 📊 실측 벤치마크 (2026-12-14, 직접 돌린 값)

| 항목 | 표본 | 값 | 조건 |
|---|---|---|---|
| 보존 의무 판정 (문턱 p≥0.7) | 사람이 라벨한 **40문장**(처음 보는 문장) | 정밀 **0.74** · 재현 **1.00** | 로지스틱 회귀 · 외부 API 0 |
| 판정 처리량 | 법령 조문 **10,084건** | **0.59초** (17,199건/초) | 순수 파이썬 단일 프로세스 |
| 법정 최소 미달 점검 | 기관공통 준칙 **1,329행** vs 법정 **51종** | **9.70초** · 해당 135 · 미달 2 · 확인 필요 6 | 낱말 매칭 · 결과는 후보 |
| 스킬 회귀 시험 | 191검사 | 통과 **190** · 건너뜀 1 | 건너뜀 = LibreOffice 없음(통과로 치지 않음) |

```bash
python3 tools/benchmark_records.py --json docs/benchmarks/records_benchmark.json --md docs/benchmarks/records_benchmark.md
```

- 재현율 1.00 은 "의무 문장을 하나도 놓치지 않았다"는 뜻이고, 정밀도 0.74 는 **넷 중 하나는 의무가 아닌 문장을 의무로 올린다**는 뜻입니다. 그래서 판정은 후보이고 확정은 담당자·기록물평가심의회가 합니다.
- 표본은 사람 라벨 시험 문장·공개 준칙·공개 법령 목록입니다. **우리 기관 문서 전체의 성능을 보증하지 않습니다.** 같은 스크립트를 기관 기준표로 돌리면 그 기관 숫자가 나옵니다.
- 표·조건·한계 전문: [`docs/benchmarks/records_benchmark.md`](docs/benchmarks/records_benchmark.md) · 화면: [소개 페이지 「실측 벤치마크」](https://archive-bm-tools-web.archives.ai.kr/#bench)

## 🏢 망분리 PC에서 — 로컬 sLLM

기록물명·민원 내용은 PC 밖으로 나가지 않습니다. 1클릭 체험은 브라우저 안에서만 돌고(서버 전송 0바이트), 문장 다듬기가 필요하면 이 PC 안의 작은 모델(Ollama·vLLM·llama.cpp, `127.0.0.1`, EXAONE 3.5·Gemma 3·HyperCLOVA X SEED)에 **가린 사본**만 보여 줍니다. 모델이 없어도 대조·서식·판정은 그대로 됩니다 → [`docs/offline-local-sllm.md`](docs/offline-local-sllm.md)

## 🔗 다른 기록관리 도구와 이어 보기 (`?q=`)

판정 결과에서 다음 도구로 **같은 질의를 들고** 넘어갑니다 — 주소에 `?q=<질의>`만 붙입니다(키·로그인 없음).

| 어디서 | 어디로 | 주소 |
|---|---|---|
| 보존기간 조회·폐기·이관 판정 카드 | 법령 챗봇 「기록이」 | `https://archives-law-chatbot.onrender.com/?q=<기록물명·조문>` |
| 〃 | NARA-AI 사례 검색 | `https://nara-ai-project.archives.ai.kr/?q=<낱말>` |
| 〃 (역방향 수신) | 이 판정기 | `https://archive-bm-tools-web.archives.ai.kr/promo/?q=<질의>` |

- **받는 쪽**: `?q=`가 있으면 6번 탭(단위과제 1,329행)을 그 질의로 바로 찾고, 51종 법정 최소와 맞대어 카드로 보여 줍니다. 문장으로 넘어와도 낱말 단위로 한 번 더 찾습니다. 맞는 단위과제가 없으면 법정 최소에서 찾은 기간으로 폐기·이관 판정을 이어 갈 수 있습니다.
- **없거나 깨져도** 페이지는 그대로 동작합니다(파라미터는 `URLSearchParams`로만 읽고 화면을 깨뜨리지 않습니다).
- 생성 페이지(`docs/promo/index.html`)는 `docs/promo/template.html`에서 만들어지므로, 고칠 때는 **템플릿을 고치고** `python docs/promo/make.py`로 다시 만드세요.

## ✨ 무엇을 하나요

기록관리 담당자의 일 년은 **반복 점검**과 **서식 채우기**로 가득합니다. 등록정보를 부서별·보존기간별로 세고, 회의록 구성 요소를 하나하나 확인하고, 이관 목록과 상자를 맞춰 보고, 보존기간이 끝난 기록물로 평가심의서를 씁니다.

이 플러그인을 설치하면 Claude Code에게 **"올해 생산현황 통보서 만들어줘"** 라고 말하는 것만으로 이 일을 시작할 수 있습니다. 병원의 검사실이 혈액을 분석하고 의사가 진단하듯, **스크립트는 점검·후보·초안을 만들고 담당자는 확인하고 결정합니다.**

| 이전 | 이후 |
|---|---|
| 엑셀 피벗으로 부서×보존기간 집계, 서식 1~11에 손으로 옮겨 적기 | 입력 폴더 하나 → 통보서식 서식 1~11 자동 채움 + `통보전_확인.md` |
| 이관 목록과 실물 상자를 눈으로 대조 | 빠진 것·남는 것·이름 다른 것을 시트로 |
| 비공개 기록물 중 재분류 대상 찾기 | 올해 심의 대상과 사유 결함 후보를 자동 추출 |
| PDF/A 변환 후 "됐겠지" | veraPDF로 적합·부적합(조항)까지 확인 |

---

## 🆕 v2.28.0에서 달라진 것

- 🧾 **결재·공유용 A4 1장 보존기간·처분 요약 브리핑(.doc · 한국어/English)** — [1클릭 체험 6번 탭](https://archive-bm-tools-web.archives.ai.kr/promo/#demo). 「기관공통 단위과제 준칙」을 **키워드·기관유형·보존기간·처분구분**으로 거른 뒤, **지금 고른 생산연도 가정**까지 그대로 담아 **A4 한 장**에 묶습니다: 조건(기관유형·생산연도·검색어·보존기간·처분구분·표본) · **보존기간 분포 7종**(건수·비율) · **처분 요약**(이관·평가심의·보류 건수·비율·도래 연도·가장 몰리는 해) · **대표 과제 6행**(보존기간 긴 순) · **확인할 것**(법정 최소 미달·연도 미정·개정 시행령 확인) · **법령 근거 4조** · **결재란**. 행이 걸리지 않으면 단추가 잠기고, 문서는 **UTF-8 BOM**으로 적어 Word·한글에서 바로 열립니다(브라우저 안에서만 생성, 서버 전송 0바이트). 결재자가 종이 한 장으로 조건·분포·처분·근거를 함께 보도록 줄였습니다.
- 🔗 **brief.js 공유 엔진**: 판정은 `batch.js` `judgeRow`(페이지에서는 `matrix.js` `disposeMatrix`)가 낸 `disp·dispYear·check`를 그대로 받아 세기만 하고 다시 판정하지 않습니다. 문서 서식은 A4(13mm 여백)·표 쪽나눔 방지·8.6pt로 한 장에 맞췄고, **Chromium A4 인쇄 PDF 1쪽**을 KO/EN·전체/조건/빈 결과 여덟 벌에서 확인했습니다.
- 🧪 **브리핑 시험 신설** `node mcp/scripts/test-brief.mjs` — 분포·처분·연도·대표 과제·KO/EN 문서·BOM·파일 이름·페이지 배선·페이지 엔진 바이트 일치까지 **57/57**.
- ✅ 일괄 판정 시험 183/183 · 추이 시험 47/47 · 순위 시험 16/16 · **경계 판정 시험 35/35** · 정적 검증 136/136 · 라이브 엔드포인트 22/22 (2026-12-07 보강)
- 🔖 records-skills v2.28.0

## 🆕 v2.27.0에서 달라진 것

- 📦 **원클릭 기록물 처분·감사 통합 패키지(.zip)** — [1클릭 체험 · 통합 패키지](https://archive-bm-tools-web.archives.ai.kr/promo/#pkg). 체험 페이지의 1~13번 탭이 만든 결과를 **파일 일곱 개**로 묶어 한 번에 내려받습니다: **`00-안내.txt`**(지금 화면의 필터·조건, 생성 시각 KST, 출처, 파일별 SHA-256), **`01-보존기간-처분-교차표.csv`**(「기관공통 단위과제 준칙」 1,329행 × 보존기간 7종 × 처분 3종 · 생산연도 가정 · 합계·비율), **`02-연도별-처분추이.csv`**(기관유형 × 연도별 이관·폐기·보류), **`03-심의-결과-통보서.doc`**, **`04-보존기간-재책정-검토서.doc`**, **`05-인계인수-사전점검표.doc`**, **`06-감사-대비-실태점검표.doc`**. 문서 네 부는 각 탭이 내려주는 것과 **같은 엔진·같은 본문**이고, 의결 결과나 사전점검 답을 아직 고르지 않았으면 미정·확인 필요로 남긴 **초안**이며 그 사실을 안내 파일에 적습니다.
- 🧩 **브라우저 안 무압축(store) ZIP 생성기** — 라이브러리 없이 페이지 안에서 ZIP을 씁니다(CRC32 · central directory). 파일 이름에 **UTF-8 플래그(0x0800)**를 세우고 모든 텍스트 파일을 **UTF-8 BOM**으로 적어, 윈도우 탐색기에서 풀어도 한글 파일명이 깨지지 않고 엑셀·워드에서 바로 열립니다. ZIP은 브라우저 안에서만 만들어지며 **서버 전송 0바이트**입니다.
- 🔗 **진입점 3곳** — 소개 페이지 `/`와 공모전 발표자료 `/contest/`의 상단 메뉴·히어로에서 `promo/?pkg=1`로 들어오면 체험 페이지로 넘어가면서 패키지를 바로 만듭니다.
- ✅ 일괄 판정 시험 183/183 · 추이 시험 47/47 · 정적 검증 115/115 (기존 시험은 그대로)
- 🔖 records-skills v2.27.0

## 🆕 v2.26.0에서 달라진 것

- 📈 **다기관·연도별 처분 추이 & 평가심의 요약 리포트(.doc·.csv)** — [1클릭 체험 13번 탭](https://archive-bm-tools-web.archives.ai.kr/promo/#demo). **중앙행정기관 · 지방자치단체 · 공공기관 · 교육(행정)기관 · 대학 · 학교** 가운데 여럿을 고르면, 그 유형의 **「기관공통 단위과제 준칙」 과제**를 **생산연도 창**(기본 2016~2025, 12년까지)만큼 펼쳐(과제 하나 × 생산연도 하나 = 철 하나) 4번·5번과 **같은 판정 엔진(`batch.js` `judgeRow`)**으로 **이관·폐기·보류가 도래하는 해**를 셉니다. 해마다의 **건수와 비율**(예: 2026~2035년 이관 16.7% · 폐기 65% · 보류 18.3%)을 **기관 유형끼리 나란히** 보고, **가장 몰리는 해**, **기준 연도 이전·표시 기간 이후·연도 미정** 철, **보류 사유**(개정 시행령 확인·법정 최소 미달·기간 미확인)를 함께 적습니다. 결과는 **기관 유형 비교 · 연도별 추이 · 유형×연도 표 · 확인할 것 · 법령 근거 · 결재란**을 담은 **A4 평가심의 요약 리포트(.doc)**와 **UTF-8 BOM 비교표(.csv)**로 내려받습니다.
- 🔗 **trend.js 공유 엔진**: 판정은 `batch.js`가 하고 `trend.js`는 그 답을 기관유형·연도로 묶기만 하며 다시 판정하지 않습니다. 형태·기관은 처분 연도를 바꾸지 않으므로(처리과 기한만 바뀜) 5번 탭이 맡고, 이 탭은 기관 유형·연도만 고릅니다. 문서는 브라우저 안에서만 만들고 서버 전송 0바이트입니다.
- 🧪 **추이 시험 신설** `node mcp/scripts/test-trend.mjs` — 집계·비율·CSV·A4 리포트·페이지 엔진 해시까지 **47/47**.
- ✅ 일괄 판정 시험 183/183 · 정적 검증 115/115 (기존 시험은 그대로)
- 🔖 records-skills v2.26.0

## 🆕 v2.25.0에서 달라진 것

- 🏛️ **감사 대비 기록물 관리 실태 점검표 & 증빙 요약서(A4 .doc)** — [1클릭 체험 12번 탭](https://archive-bm-tools-web.archives.ai.kr/promo/#demo). **중앙부처 · 지자체 · 공공기관·공기업** 중 하나를 고르면 그 유형에 걸리는 **법령 조문별 점검 항목 28개**(**보존기간 책정 적정성** — 시행령 제25조·제26조①②③⑤, **폐기·평가 심의 절차** — 법 제27조①·제27조의2①·시행령 제43조①②⑤, **인계인수·이관** — 법 제19조②③·시행령 제31조·제31조의2·제32조·제40조①④, **비밀·비공개 관리** — 법 제34조·제35조·제39조·시행령 제68조·제71조, **보존환경·점검·보고** — 시행령 제60조·제78조②, 시행규칙 제31조·별표 14)을 **근거 조문·증빙 자료와 함께** 펼치고, **기관 유형 3종 요건 비교표**(관할 영구기록물관리기관·이관/자체 보존·평가·감사·항목 수)를 나란히 보여 줍니다. 이 페이지에서 방금 만든 **일괄 판정 결과 · 심의 의결서 · 재책정 검토서 · 처분 일정 기한 경과**를 그 항목의 **증빙으로 묶어** 판정을 자동으로 채우고(법정 최소 미달 → 보완 필요, 의결 미정 → 보완 필요, 이관 기한 경과 → 보완 필요), 증빙이 없으면 **‘확인 필요’로 남겨 ‘적합’으로 올리지 않습니다**. 결과는 **판정 요약 · 실태 점검표 · 증빙 연계 요약 · 유형 비교 · 법령 근거 · 결재란**을 담은 **A4 .doc**으로 내려받습니다.
- 🔗 **survey.js 공유 엔진**: 판정은 `batch.js`·`resolution.js`·`rereview.js`·`schedule.js`가 낸 숫자를 받아 ‘증빙이 있는가’만 보고 다시 판정하지 않으며, `bm.js`도 같은 함수를 내보냅니다. 문서는 브라우저 안에서만 만들고 서버 전송 0바이트입니다.
- ✅ 일괄 판정 시험 183/183 · 정적 검증 115/115
- 🔖 records-skills v2.25.0

## 🆕 v2.24.0에서 달라진 것

- 🗂️ **기록물 인계인수·처분 사전점검 체크리스트(A4 .doc)** — [1클릭 체험 11번 탭](https://archive-bm-tools-web.archives.ai.kr/promo/#demo). **기록물 유형 · 생산연도 · 보존기간 · 열람 빈도 · 분쟁·감사 여부**를 다섯 단계로 고르면 **적용 조문**(법 제19조·제27조①·제27조의2①, 시행령 제26조②·⑤·제31조·제43조①·②, 시행규칙 제31조·별표 14)과 **권고 처분**(이관·폐기·보류·재책정)을 바로 내고, **점검표 12항목(해당·확인 필요·해당 없음) + 법령 근거 + 결재란**을 한 부로 내려받습니다. 철 이름을 적으면 **51종 법정 최소와도 대조**해 미달이면 처분이 아니라 재책정을 먼저 권하고, **분쟁·감사·정보공개 청구가 걸렸거나 확인 전이면 보류**로 둡니다. 다섯 문항을 다 고르기 전에는 내려받기를 잠급니다.
- 🔗 **precheck.js 공유 엔진**: 판정은 `batch.js`(만료)·`transfer.js`(이관 기한)·`rules.js`(법정 최소)를 그대로 쓰고 다시 판정하지 않으며, `bm.js`도 같은 함수를 내보냅니다. 문서는 브라우저 안에서만 만들고 서버 전송 0바이트입니다.
- ✅ 일괄 판정 시험 161/161 · 정적 검증 105/105
- 🔖 records-skills v2.24.0

### v2.23.0에서 달라진 것

- 📋 **보존기간 재책정 검토서(A4 .doc)** — [1클릭 체험 10번 탭](https://archive-bm-tools-web.archives.ai.kr/promo/#demo). 4번(다건 일괄 판정) 표에서 **법정 최소 미달 · 보존기간 만료 · 준영구 70년 경과** 철만 후보로 추려, **원안 보존기간 vs 재책정 권고 기간**, 증감, 사유, 법령 근거, 결재란을 한 부로 만듭니다. 법정 최소가 7종 밖(예: 2년)이면 그 기간을 넘는 가장 낮은 7종(3년)으로 올려 제안하고, **법정 최소보다 짧은 권고·사유 없는 재책정은 내려받기를 잠급니다**. 정수점검·상태검사(시행규칙 제31조·별표 14) 결과는 붙임·후속 절차로 참조합니다.
- 🔗 **rereview.js 공유 엔진**: 페이지가 도는 코드가 곧 MCP 서버의 코드입니다(판정은 batch.js judgeRow 그대로, 다시 판정하지 않음). 문서는 브라우저 안에서만 만들고 서버 전송 0바이트입니다.
- 🔖 records-skills v2.23.0

### v2.22.0에서 달라진 것

- 🆕 **record-by-design**(43번째 스킬): 현용 단계에서 만든 파일이 "누가·무슨 업무로·왜·무엇과 이어져" 만들었는지와 원본 그대로임을 스스로 증명하는 기록 패키지로 만들고, 같은 메타데이터에서 여러 매개로 다시 만듭니다. `batch`로 목록 한 장에서 여러 패키지를, `catalog`로 패키지 전체의 목록·공개데이터(JSONL)·연결 그래프(JSON-LD)·검색 페이지를 만듭니다. [사용법](docs/skills.md#43-record-by-design--생산-시점-기록화)
- 🔭 **근거 자료 변화 감시**: 국가기록포털·법제처 입법예고·국가법령정보센터 33곳을 3주에 한 번(GitHub Actions) 지난번과 비교해, 새 게시물·첨부·법령 시행일이 바뀌면 보고서와 PR을 엽니다. [사용법](docs/skills.md#3-records-qa-gate--내보내기-전-품질-관문)
- 🔁 **생산 시점 기록화 자동화**: `sweep`(업무 폴더에서 새·바뀐 파일만, 바뀐 파일은 '개정' 관계), `catalog`에 OAI-PMH Dublin Core·Atom 피드·schema.org 구조화 데이터·CSVW·sitemap 추가
- 🧭 **업무과정 분석·평가 작업지**(KS X ISO TR 26122·TR 21946): 기록관리기준표를 만들거나 정비할 때 단위과제별 순차 분석·기록 요구·위험 평가, `sweep` 설정 초안까지
- 🔒 **비밀기록물 공개 지침 3종 반영**: 보존기간 말일 ≥ 보호기간 말일 계산 바로잡음, 유형별 이관 준비·재분류 검토서 시트
- 📚 **KS 12종**: 원문은 유료라 공개 초록·목차로 범위를 확인해 [대응표](plugins/records-skills/skills/records-qa-gate/references/ks-standards-2026-11-21.md)로 정리
- 🏫 **school-records**(44번째 스킬): 「2025년 학교기록물 관리 지침」 — 졸업대장·시험기록물·학교폭력·보건·급식·동의서, 이관 시기, 건명 개인정보, 문서고 대장, 폐교 인계. [사용법](docs/skills.md#44-school-records--학교기록물-점검)
- 🌐 **해외표준 134건 전수 대조**: 첨부 67건 원문을 모두 읽고 [대조표](plugins/records-skills/skills/records-qa-gate/references/foreign-standards-2026-11-21.md)로 정리(반영 12·반영됨 16·참고 99·보류 7), 서고 '참고 해외 기준'(NISO·뉴질랜드·호주), 건조 방식·외부 위탁, 원본 열람 취급 안내
- 🖼️ **전시 환경 점검**(별표 6·ANSI/NISO Z39.79: 조도·자외선·전시 기간·재전시 간격) · 🔥 **화재 예방 자체 점검표**(해외표준 문화기관용 양식 구성) · 🗺️ **기록 맥락 지도**(기관→부서→단위과제→기록, `--public-only`로 공개분만 게시)
- 🗄️ **데이터세트 평가·폐기 준비**(실행매뉴얼 2020): 보존기간+처분제약이 지난 데이터 영역 → 평가심의서, 확인용 SQL(SELECT만), 폐기 결과 기록부
- 📗 **간행물 2026 송부지침**(2026. 10.): 기관 기호표·발간주기 기호·생략대상 유형과 기관·비공개 사유 점검
- 🏺 **행정박물 관리대상 선별**(행정박물 관리지침 2021 표 4): 7개 기준 처리과·기록관 점수 → 70점 중 36점 이상 관리대상, 공직자 선물·관인 폐기공고 안내
- 🔄 **법정 보존기간 목록 자동 갱신**(`statutory_watch.py`): 3주 감시 때 '최신법령'·'최신행정규칙'에서 목록에 있는 법령이 개정되면 그 원문만 다시 읽어 보존기간 조문 변화(🆕·➖)를 보고하고 목록을 고친 PR을 엶(시행 전 개정은 알리기만). 외부 API·비용 없이 빨라짐: 이미 읽은 판본은 건너뛰고 원문은 3개씩 동시에 받아 359초 → 22초(다시 돌릴 때)
- 🧭 **보존 조문 위임 추적기**(`retention_tree.py`): 한 조문 안의 항·호·단서별 보존기간을 나누고 '○○령으로 정하는 서류'·'보존기간 연장 단서'·'장관이 고시하는 물질'을 법률 → 시행령·시행규칙 → 고시까지 끝까지 따라감(예: 산업안전보건법 제164조 → 시행규칙 제241조 → 작업환경측정 고시·근로자 건강진단 실시기준의 30년 물질). 현행 법령 5,632개 전부와 행정규칙·자치법규까지 10,751행(위임 못 찾음 120→0, 목별 기간까지), 별표 64행 붙임(특별관리물질 44종 등). 두 추출기 맞대기(`statutory_crosscheck.py`)로 추출 오류를 찾아 겹치는 조문 일치율 98.2%, 외부 API 없음
- 📜 **법정 보존기간 연혁**(`statutory_history.py`): 옛 기록을 평가할 때 생산 당시 법정 기간을 확인 — 점검 표 법령·고시 24개의 연혁 판본 1,414개에서 기록 종류별 기간 변화를 표로 정리(예: 재난상황의 기록 3년 → 2014년부터 5년). 위임 사슬의 고시도 판본마다 따라가 30년 보존 물질의 범위가 언제 바뀌었는지까지(건강진단 실시기준 2009년 판본부터), 의료 기록은 1962년 판본부터. `--find 재난상황 --year 2010`
- 🧠 **보존 의무 판정기**(`retention_judge.py`): 문장이 기록 보존 의무인지 확률로 답하는 작은 모형(255KB, 컴퓨터 안에서 계산·API 없음). 목록 10,113건에 '판정' 칸(의무 9,207·확인 필요 655·의무 아님 가능성 251)을 매겨 '24시간 운영체제 유지'·'3년간 고용 유지' 같은 잡음을 점검 후보에서 뺌. 처음 보는 문장 40개 시험에서 의무 문장을 하나도 놓치지 않음
- 🧾 **생산 시점에 보존기간 법적근거 남기기**: record-by-design이 기록 패키지를 만들 때 단위과제의 법정 보존기간·근거(예: 처방전 → 「의료법 시행규칙」 제15조①3호 2년)를 `metadata.json`·RiC-O `rico:isOrWasRegulatedBy`·사건 기록에 남기고, 정한 기간이 법정 최소보다 짧거나 파기 상한보다 길면 바로 알림. 평가 작업지의 '법규상 요구' 칸도 미리 채움
- ⚖️ **개별 법령 법정 보존기간 전수 조사·점검**(`statutory_check.py`): 국가법령정보센터 조문 검색으로 '년'·숫자 표현 28가지와 별표·서식 본문 검색으로 찾은 현행 법령 583개·별표·서식 PDF 9,730개·한글 파일 815개·행정규칙 1,703개·자치법규 3,970개(246개 지자체)의 원문에서 보존·보관 기간 10,113건을 모아(‘최소 보존’과 ‘지나면 파기(상한)’ 구분) [전체 목록](plugins/records-skills/skills/retention-review/assets/law/statutory_catalog.csv)으로 만들고(`--find`로 검색, 지자체는 `--org`로 자기 조례까지, `statutory_catalog_build.py`로 다시 만들기), 그중 기관 기준표와 맞출 51종(근로기준법·산업안전보건법·국세기본법·소방·의료법·장애인 인식개선교육·개인정보 접속기록·재난상황 기록·재산등록 자료·보조사업 자료 등)으로 '법정 최소 미달'과 맞출 보존기간을 표시
- 🏥 **의료법 법정 보존기간 점검**: 의료기관 기준표 대조에 「의료법 시행규칙」 제15조① 9종(진료기록부·수술기록 10년, 환자 명부·검사소견·방사선 사진·간호·조산 5년, 진단서 부본 3년, 처방전 2년)을 넣어 더 짧은 과제를 '법정 최소 미달'로 표시. 스킬이 근거로 쓰는 법령 4개(의료법 시행규칙·정보공개법 시행규칙·재난안전법·개인정보 보호법)를 감시 목록에 추가
- python-hwpx 7.0 호환, GitHub Actions에서 LibreOffice까지 설치해 시험

### v2.21.0

국가기록포털 **표준·지침·매뉴얼** 6개 탭(표준 33·지침 18·매뉴얼 12·규격서식 5·KS 11·해외 120)과 **기록물분류기준** 3개 메뉴를 전부 열어, 첨부 파일까지 읽고 스크립트로 옮겼습니다. 게시물마다 어느 스킬이 맡는지는 [전수 대응표](plugins/records-skills/skills/records-qa-gate/references/standards-menu-2026-11-21.md)에 있습니다.

| 영역 | 새로 할 수 있는 일 | 근거 자료 |
|---|---|---|
| 📦 청사 이전 | 새 스킬 **office-relocation** — 보유현황 통계, 평가·폐기 후보, 관리번호·레이블, 이송 박스·배가표, 점검표 | 공공기관 청사 이전 대비 기록관리 업무 매뉴얼 |
| 🏛️ 기관 통폐합 | 두 기관 이상 단위과제 맞대기 → 문제유형·통합 기록관리표 초안 | 기관 통폐합 분류체계 정비 방안 연구(2026) |
| 🗂️ 일괄등록 | RAMP 일괄등록 파일 만들기, 행정정보DB구축 결과(목록+이미지 폴더) 점검 | RAMP 일괄등록 규격(2024), 행정정보DB구축 기록물 규격(2023) |
| ⚖️ 보존기간 | 1964~1997 공문서분류표, 2012·2021 고유업무 준칙, 분류기준표 2,416건, 대학·의료기관 가이드 | 기록물분류기준 메뉴, 매뉴얼 탭 |
| 🛡️ 보존·재난 | 행정박물 응급조치, 취약 종이기록물 예방조치, 첫 상태검사 우선순위, 해충 트랩 | 지침 탭(2024·2025), 소독대상 선별 매뉴얼(2022) |
| 📷 시청각 | 사진 등록대상 선정(연사 대표·노출·흑백·저해상도) | 시청각기록물 관리지침(2024) |
| 📊 기관평가 | 2026 평가 지표별 전국 평균, 공공기관·대학 수행업무 점검표 | 2026 기관평가 결과, 2026 지침 3종 |

**바로 따라 해 보기** — [업무 시나리오 예제 8가지](examples/시나리오)에 가상 입력과 실제 결과 파일이 있습니다.

```text
우리 대학 기록관리기준표를 대학 가이드랑 비교해서 짧게 잡힌 과제 찾아줘.
DB구축 업체가 넘긴 목록이랑 이미지 폴더, 일괄등록 규격대로 점검해줘.
어제 아침 9시에 침수된 행정박물 목록이야. 응급조치 순서 정해줘.
가청이랑 나청 단위과제 목록 맞대서 통합 기록관리표 초안 만들어줘.
```

---

## ⚠️ 2027년 1월 1일부터 바뀌는 것

개정 시행령(2026. 8. 25. 공포)·시행규칙(2026. 9. 11.)의 일부 조문이 **2027. 1. 1.** 시행됩니다. [transfer-schedule](plugins/records-skills/skills/transfer-schedule)이 두 규정을 나란히 계산합니다.

| 무엇 | 지금(2026. 12. 31.까지) | 2027. 1. 1.부터 |
|---|---|---|
| 처리과 → 기록관 이관 | 매년 전년도분, 비전자는 기산일부터 2년 범위 보관 후 | **기산일부터 1년 안** |
| 이관 연장 | 기록관 미설치·수시 참고 시 기산일부터 10년 범위 | **기록관과 협의해 1년 범위**, 별지 제1호의2 목록 첨부(미설치 기관은 5년) |
| 암호화 기록물 | — | 이관 때 **암호화 기록물 목록과 해제 정보 첨부**(시행령 제31조의2) |

**2027. 4. 14.부터(법률 개정, 2026. 10. 13. 공포):** 영구기록물관리기관 이관 대상이 '보존기간 30년 이상'에서 **'영구 + 대통령령으로 정하는 기록물'**로 바뀌고, 기록관·특수기록관이 없는 기관을 위한 **준기록관**이 생깁니다. 기록물공개심의회는 7~15명(민간 3분의 2 이상)으로 늘고 **지방자치단체지정기록물**이 신설됩니다. 받치는 시행령 개정은 아직 나오지 않아, transfer-schedule은 30년·준영구에 '확인' 표시만 붙입니다([확인 기록](plugins/records-skills/skills/records-qa-gate/references/law-check-2026-11-20.md)).

**경과조치(부칙):**
- 2027. 1. 1. 당시 2년 범위로 보관 중인 비전자기록물과 그 전에 받은 연장은 **종전 규정**을 따릅니다.
- 2026. 8. 25. 당시 기산일부터 5년이 이미 지난 30년 이상 기록물(종료연도 2020년 이전)의 영구 이관은 **종전 10년** 기준입니다.
- 2028. 1. 1.부터는 자체 보존하는 **영구** 기록물도 70년 경과 후 평가합니다.

---

## 🧭 기록물 생애주기와 스킬

```mermaid
flowchart LR
    A["📝 생산·등록<br/>15종"] --> B["📦 이관·인수<br/>6종"]
    B --> C["🛡️ 보존<br/>10종"]
    C --> D["🔓 공개·활용<br/>3종"]
    D --> E["⚖️ 평가·폐기<br/>3종"]
    N["🌐 새 유형<br/>기록 3종"] -.-> A
    R["📊 기관평가<br/>보고 3종"] -.-> E
```

---

## 🚀 빠른 시작

> 처음이라면 **[처음 시작하기](docs/getting-started.md)** 를 따라 하세요. Python·Claude Code 설치부터 첫 결과까지 그림과 함께 차례로 안내합니다(30분).

| 단계 | 할 일 | 자세히 |
|---|---|---|
| ① | **Python 3.10+** 설치 (Windows는 **Git for Windows**도) + `python -m pip install openpyxl pypdf pikepdf pillow numpy python-docx "python-hwpx<7" holidays` | [1단계](docs/getting-started.md#1단계-python-설치-스크립트를-돌리는-엔진) |
| ② | **Claude Code** 설치·로그인 — Windows `irm https://claude.ai/install.ps1 \| iex` · macOS `curl -fsSL https://claude.ai/install.sh \| bash` | [2단계](docs/getting-started.md#2단계-claude-code-설치와-로그인) |
| ③ | 저장소는 **공개** — 권한 없이 바로 설치(방화벽 환경이면 `gh auth login`) | [3단계](docs/getting-started.md#3단계-저장소-접근-권한) |
| ④ | 플러그인 설치 (아래) | [4단계](docs/getting-started.md#4단계-플러그인-설치) |
| ⑤ | 작업 폴더에 [`templates/`](plugins/records-skills/templates)의 `CLAUDE.md`·`.claude/settings.json` 복사 | [5단계](docs/getting-started.md#5단계-작업-폴더-준비-한-번만) |
| ⑥ | `비밀/시험.txt 읽어줘` → **차단되면 정상** | [7단계](docs/getting-started.md#7단계-보호-장치가-켜졌는지-꼭-확인하기) |

**플러그인 설치** (Claude Code 안에서)

```text
/plugin marketplace add changgi/archive-bm-tools
/plugin install records-skills@changgi-archive-bm-tools
```

설치 범위는 **Install for you (user scope)** 를 고릅니다. `/`를 눌러 `/records-skills:…`가 보이면 끝입니다.

**기관 폴더 이름 맞추기**(선택): `/plugin configure records-skills@changgi-archive-bm-tools` (또는 `/plugin` → **Installed** → `records-skills` → **Configure options**). 비워 두면 비밀 폴더 `비밀,secret,classified`, 원본 폴더 `원본,보존,originals,preserved`를 씁니다.

**새 버전 받기**: `/plugin` → **Marketplaces** → `changgi-archive-bm-tools` → **Update marketplace** (또는 `claude plugin update records-skills@changgi-archive-bm-tools`)

**말로 시작하기** — 가상 자료 [`examples/입력/`](examples/입력)로 바로 연습할 수 있습니다([결과 미리 보기](examples/결과예시)).

```text
입력 폴더 자료로 2025년 생산분 생산현황 통보서 만들어줘.
이관 목록.xlsx랑 이관파일 폴더 대조해서 빠진 거 찾아줘.
비공개 기록물 목록에서 올해 재분류 심의 대상 뽑아줘.
보존대상 폴더 문서들 PDF/A로 바꾸고 veraPDF로 확인해줘.
```

---

## 🧰 스킬 45종

> 스킬마다 준비할 파일·말하는 법·받는 결과·주의할 점은 **[스킬 45종 사용법](docs/skills.md)**, 언제 무엇을 쓰는지는 **[연간 업무 달력](docs/calendar.md)** 에 있습니다.

<details open>
<summary><b>📝 생산·등록 (15)</b></summary>

| 스킬 | 하는 일 |
|---|---|
| [production-status-report](plugins/records-skills/skills/production-status-report) | 생산현황 통보서식 서식 1~11 채우기, 입력 폴더 일괄 실행(`run_all.py`) |
| [records-register-audit](plugins/records-skills/skills/records-register-audit) | 정리 기간 등록정보와 실물 점검표 대조(시행규칙 제14조) |
| [records-qa-gate](plugins/records-skills/skills/records-qa-gate) | 내보내기 전 목록·메타데이터·이관 패키지 품질 관문, 열 이름 맞춤(`header_check`) |
| [metadata-autofill](plugins/records-skills/skills/metadata-autofill) | 본문에서 제목·생산기관·생산일자·문서번호 후보를 근거 위치와 함께 |
| [docno-extract](plugins/records-skills/skills/docno-extract) | 문서번호 추출, 물결표(~) 범위를 낱개로 펼치기 |
| [task-suggest](plugins/records-skills/skills/task-suggest) | 제목으로 공통업무 단위과제·보존기간 후보 |
| [records-schedule-check](plugins/records-skills/skills/records-schedule-check) | 기록관리기준표 관리항목 점검(NAK 4:2025) |
| [listing-qa](plugins/records-skills/skills/listing-qa) | 목록 작성·디지털화 사업 검수 — 면표시·편철 순서·쪽수↔이미지·작업자별 표본 3%·99.9% — NAK 23, 🆕 RAMP 일괄등록 파일(2024 규격)·행정정보DB구축 일괄등록 점검(2023 규격, 이미지 폴더 포함) |
| 🆕 [official-doc-check](plugins/records-skills/skills/official-doc-check) | 공문서 표기 점검 — 날짜·시간·금액(한글 대조)·항목 기호·붙임·끝 표시 — 행정업무규정 제7조·시행규칙 제2·4조 |
| 🆕 [archival-description](plugins/records-skills/skills/archival-description) | 기록물 기술 점검 — 필수요소 6개, 일자 표기·연호 환산, 계층별 일자 — NAK 13 |
| [typed-records-check](plugins/records-skills/skills/typed-records-check) | 회의록 구성 요소 8가지, 시청각 생산정보, 🆕 사진 등록대상 선정(연사 대표·노출·흑백 변환·저해상도) — 시청각기록물 관리지침 2024 |
| [publications-check](plugins/records-skills/skills/publications-check) | 발간등록번호·발간주기·송부 책자 3부 |
| [admin-artifacts-check](plugins/records-skills/skills/admin-artifacts-check) | 행정박물 기본정보 11항목·유형 7·재질 13종·이관 기한(별표 4·5) |
| 🆕 [record-by-design](plugins/records-skills/skills/record-by-design) | 생산 시점 기록화 — 맥락(단위과제·생산자·업무활동·관계)과 증거성(SHA-256·사건 이력)을 붙인 BagIt 패키지, 메타데이터 하나에서 등록대장·공개데이터·요약 HTML·카드·RiC-O 연결 데이터, 고정성 재확인 — NAK 8·RiC-O·PREMIS |
| 🆕 [school-records](plugins/records-skills/skills/school-records) | 학교기록물 — 졸업대장·시험기록물·학교폭력·보건·급식·동의서 사안별 관리, 이관 시기(기산일부터 2년·전자 1년·연장 10년), 건명 개인정보, 문서고 대장, 폐교 인계 계획 — 2025년 학교기록물 관리 지침 |
| 🆕 [records-forms](plugins/records-skills/skills/records-forms) | 시행규칙 별지 서식 작성 — 색인목록(쪽표시 자동), 반출·반입서, 보존·복원처리서, 전자매체 수록계획서, 발간등록 신청, 폐기 금지 요청·해제·연장, 부기·정정 요청 |

</details>

<details>
<summary><b>📦 이관·인수 (6)</b></summary>

| 스킬 | 하는 일 |
|---|---|
| 🆕 [transfer-schedule](plugins/records-skills/skills/transfer-schedule) | 이관 기한 계산 — 현행·2027. 1. 1. 시행 규정(기산일부터 1년), 비치기록물 연장 신청 기한, 영구 이관 연도, 별지 제1호의2 연장 목록, 암호화 기록물 목록 |
| [transfer-reconcile](plugins/records-skills/skills/transfer-reconcile) | 이관 목록과 파일·상자 대조, 통합(전자+비전자) 이관 붙임 후보 |
| [transfer-triage](plugins/records-skills/skills/transfer-triage) | 인수·기증 폴더 첫 진단 — 포맷 분포·중복·위험 파일 |
| [format-identify](plugins/records-skills/skills/format-identify) | 내용으로 실제 포맷 식별, 확장자 불일치 |
| [agency-closure](plugins/records-skills/skills/agency-closure) | 한시·폐지·통합·전환 기관 인계인수 — 관리 주체, 유형별 이관목록, 인계인수서, 체크리스트, 3개월 통보 기한 — NAK 15, 🆕 통폐합 기관 기록관리표 통합 초안(단위과제비교표·문제유형) |
| 🆕 [office-relocation](plugins/records-skills/skills/office-relocation) | 청사 이전·문서고 이전 — 보유현황 통계, 보존기간 확인, 평가·폐기 후보, 관리번호·레이블, 이송 박스·배가표, 추진상황 점검표 — 국가기록원 청사 이전 매뉴얼 |

</details>

<details>
<summary><b>🛡️ 보존 (10)</b></summary>

| 스킬 | 하는 일 |
|---|---|
| [preservation-convert](plugins/records-skills/skills/preservation-convert) | PDF/A-1b 변환, veraPDF 검증, 날짜 맞춤 |
| [preservation-inspection](plugins/records-skills/skills/preservation-inspection) | 정수점검·상태검사 주기, 별지 제7호서식 작업지, 복원처리 계획(심화·예방·응급, 탈산 대상) — NAK 25, 🆕 첫 상태검사 우선순위·해충 트랩 판정·취약 종이기록물 예방조치(간지·보호 폴더·편철 개선) |
| [fixity-check](plugins/records-skills/skills/fixity-check) | SHA-256 기준선과 정기 대조 |
| [scan-qc](plugins/records-skills/skills/scan-qc) | 스캔 이미지 DPI·기울기·빈 면·밝기, 🆕 NAK 26 매체별 해상도·비트심도·포맷·JPEG 품질, 시청각 디지털화 점검 |
| 🆕 [media-check](plugins/records-skills/skills/media-check) | 기록매체 대장 점검(-R/+R, 4/5, 반도체 1년, 테이프 3년, 마이그레이션)과 간이 검사(복사 전·후·해시) — NAK 12 |
| [stack-environment](plugins/records-skills/skills/stack-environment) | 서고 온습도 기록을 시행령 별표 6 기준(매체별)에 견줌, 이탈 시간, 서고 면적, 장비 점검표, 🆕 NAK 11 서고 점검표·권 수 환산·검·교정 주기 |
| [box-labels](plugins/records-skills/skills/box-labels) | 보존상자 편성(생산연도·보존기간·단위과제별), 별표 6 상자 표지 PDF·HTML, 철당 100매 분권 후보 |
| 🆕 [vital-records](plugins/records-skills/skills/vital-records) | 필수기록물 필수성 평가표(기능성·고유성·증거성), 보호기간 점검, 관리목록표, 복본·분산(10km) 점검, 10월 31일 검토 기한, 재난 뒤 피해 평가·업무복구 순서 — NAK 2-2 |
| 🆕 [disaster-recovery](plugins/records-skills/skills/disaster-recovery) | 수해·화재 피해 종이기록물 응급복구 순서, 48시간 기한·즉시 냉동동결·곰팡이 분리, 포장 라벨, 재질별 건조 방법, 부속서 A·C·D·E, 대피 우선순위 — NAK 38, 필름·사진·테이프 등 종이 외 매체 — NAK 2-1, 🆕 행정박물 응급조치(재질 군·직물 48시간·구조 우선순위 1~6등급) |
| 🆕 [security-disaster-plan](plugins/records-skills/skills/security-disaster-plan) | 보안·재난관리 체크리스트, 위험평가표(발생가능성×위험도), 업무별 안전규칙, 임무카드·비상용품 점검, 재난 보고서, 영구기관 RTO·RPO — NAK 2-1 |

</details>

<details>
<summary><b>🔓 공개·활용 (3)</b></summary>

| 스킬 | 하는 일 |
|---|---|
| [access-request](plugins/records-skills/skills/access-request) | 정보공개 결정·연장·이의신청 기한(공휴일 반영), 🆕 처리대장·이의신청대장·운영실태(별지 4·11·12)·별표 수수료 계산 |
| [disclosure-reclass](plugins/records-skills/skills/disclosure-reclass) | 공개 재분류 심의 대상, 비공개 사유 결함, 이관 전 재분류, 🆕 검토서(16칸)·기준서·체크리스트 — NAK 16-1 |
| [pii-redact](plugins/records-skills/skills/pii-redact) | 주민등록번호·전화번호 등 개인정보 후보와 부분공개용 가림 목록 |

</details>

<details>
<summary><b>⚖️ 평가·폐기 (4)</b></summary>

| 스킬 | 하는 일 |
|---|---|
| [retention-review](plugins/records-skills/skills/retention-review) | 보존기간 대조 — 기관 기준표·공통업무 준칙·NAK 39 제정(안), 🆕 중앙행정기관 고유업무 준칙(2021·2012), 옛 공문서분류표(1964~1997), 기관별 분류기준표 색인(2,416건), 대학(201과제)·의료기관(135과제) 가이드 |
| [disposal-dossier](plugins/records-skills/skills/disposal-dossier) | 기록물평가심의서·의견조회표(별지 제10호), 🆕 처분결과 등록·폐기 집행 대조·위탁 폐기 점검 — NAK 5-1 |
| [email-appraisal](plugins/records-skills/skills/email-appraisal) | MBOX·EML 이메일 기록 평가 |
| 🆕 [agency-mandates](plugins/records-skills/skills/agency-mandates) | 기관별 법정 업무 지도 — 현행 법령 5,689개에서 기관(부·처·청·위원회·특행·지자체·교육청·공공기관)이 법적으로 해야 하는 일(의무·권한), 직제 직무·과 단위 분장 사무, 법의 목적이 지키려는 가치, 위임·위탁, 부처 간·중앙-지방 겹침 업무, 소관 법령의 법정 보존 기록까지 한 장(`agency_profile.py 기관명`) |

</details>

<details>
<summary><b>🌐 새 유형 기록 (3)</b></summary>

| 스킬 | 하는 일 |
|---|---|
| [web-records-check](plugins/records-skills/skills/web-records-check) | 누리집 수집 준비도(robots·사이트맵·리다이렉션), WARC 대조 |
| [dataset-schedule](plugins/records-skills/skills/dataset-schedule) | 행정정보 데이터세트 A·B①~④·C 유형 후보, 선정 협의 서식 |
| [classified-records-check](plugins/records-skills/skills/classified-records-check) | 비밀기록물 서식 10·11 — **담당자가 비밀 전용 장비에서만 실행** |

</details>

<details>
<summary><b>📊 기관평가·보고 (3)</b></summary>

| 스킬 | 하는 일 |
|---|---|
| 🆕 [system-requirements](plugins/records-skills/skills/system-requirements) | 기록관리·영구·정부산하·생산시스템 기능요건 점검표(원문 762개), 필수 충족률·미충족 — NAK 6·7·20·19 |
| [evaluation-readiness](plugins/records-skills/skills/evaluation-readiness) | 기록관리 기관평가 지표별 증빙 점검, 연간 업무 일정·캘린더(.ics)·기관장 보고 점검표 — NAK 18, 🆕 2026 평가 지표별 전국 평균, 일반·공공기관·대학 지침 수행업무 점검표 |
| [hwpx-report](plugins/records-skills/skills/hwpx-report) | 마크다운 → 한글(HWPX) 보고서, 기관 서식 채움 |

</details>

---

## 🔒 안전장치

> 세 겹의 잠금, 막는 명령 전체, 보안 담당자 검토용 요약은 **[안전장치](docs/safety.md)** 에 있습니다.

```mermaid
flowchart LR
    U["👤 담당자 요청"] --> C["🤖 Claude"]
    C --> H{"🚧 훅 검사"}
    H -- "비밀 폴더" --> X["⛔ 차단"]
    H -- "원본 쓰기" --> X
    H -- "통과" --> S["⚙️ 스크립트"]
    S --> O["📄 점검·후보<br/>초안·확인목록"]
    O --> P["✅ 담당자<br/>확인·제출"]
    S -.-> L["🧾 처리 기록"]
```

- **비밀기록물은 Claude가 열지 않습니다.** `비밀` 폴더의 읽기와 명령 실행을 훅이 막고, 비밀 관련 스킬은 담당자가 비밀 전용 장비에서 직접 실행합니다.
- **원본은 읽기만 합니다.** 결과는 언제나 새 파일로 씁니다. 산출 폴더가 비어 있지 않으면 덮어쓰지 않습니다.
- **결정은 사람이 합니다.** 폐기·이관·공개 결정과 제출은 스크립트가 하지 않습니다.
- **모든 처리를 기록합니다.** 어떤 도구가 언제 무엇을 했는지 로그로 남습니다.

---

## 📚 근거 법령과 자료

| 근거 | 확인 |
|---|---|
| 공공기록물 관리에 관한 법률·시행령(2026. 8. 25. 개정)·시행규칙(2026. 9. 11. 개정) | 국가법령정보센터(law.go.kr) 원문 |
| 「2026년 기록물관리 지침」 | 국가기록원(archives.go.kr) |
| 생산현황 통보서식, 공통업무 보존기간 준칙 | 국가기록원 공개 자료 |
| NAK 6·7·19-1~3·20 시스템 기능요건 · NAK 30 PDF/A-1b · NAK 31-1 NEO2 · NAK 24 보존시설 신축 · NAK 32-1·16-2·5-2·9(참고) · NAK 23:2017(v1.2) 목록 작성·디지털화 작업 · NAK 13:2022(v2.1) 영구기록물 기술규칙 · NAK 18:2022(v1.1) 기관장 책임과 역할 · NAK 21:2018(v1.1) 서비스 표준 · NAK 26:2023(v2.1) 디지털화 기준 · NAK 25:2026(v2.1) 종이기록물 보존·복원 · NAK 16-1:2020(v1.2) 공개관리(생산부서·기록관) · NAK 5-1:2014(v2.2) 평가·폐기(기록관용) · NAK 12:2022(v3.1) 기록매체 요건 · NAK 15:2021(v2.0) 한시·폐지기관 · NAK 2-1:2024(v1.2) 보안 및 재난관리 기준 · NAK 2-2:2025(v1.2) 필수기록물 선별·보호 · NAK 38:2024(v1.0) 재난 피해 종이기록물 응급복구 · NAK 11:2025(v2.0) 보존시설·장비·환경 기준 | 국가기록원 표준 원문 PDF (2026-11-20 내려받아 확인) |
| 국가기록포털 표준·지침·매뉴얼(지침 18·매뉴얼 12·규격서식 5) · 기록물분류기준(보존기간 책정기준·기록물분류기준표·공문서분류 및 보존기간표) | 2026-11-20~21 첨부 파일까지 내려받아 확인 — [전수 대응표](plugins/records-skills/skills/records-qa-gate/references/standards-menu-2026-11-21.md) |
| NAK 10:2026(v1.5) 확정 · NAK 17:2026(v1.4)안 · NAK 39:2026(v1.0) 제정(안) | 국가기록원 고시·예고 |
| 시행령 별표 1~6(보존기간·보존방법·상태검사·행정박물·시설환경) · 시행규칙 별표 1~16·별지 제1~25호 | 국가법령정보센터 별표·서식 원문(2026-11-20 확인 — [기록](plugins/records-skills/skills/records-qa-gate/references/law-forms-2026-11-20.md)) |
| 국가기록원 행정규칙(고시 제2025-10호로 재고시된 NAK 표준, 부기·정정 처리 기준 훈령 제224호 등) · 간행물 발간등록 안내 | 국가법령정보센터 행정규칙, 국가기록포털 |

지침에 남은 개정 전 문구(예: 비밀기록물 이관 10년)는 **개정 법령과 표준을 따릅니다.** 차이는 [`guideline-2024-notes.md`](plugins/records-skills/skills/records-qa-gate/references/guideline-2024-notes.md)에 정리했습니다.

---

## 🧪 시험 · 성분 — 이 숫자는 어떻게 쟀나

위에서 말한 효능은 모두 실측입니다. 재현 명령이 없는 숫자는 광고이므로, 재는 방법을 함께 적었습니다.

| 성분 | 지금 값 | 재는 것 | 명령 |
|---|---|---|---|
| 스킬 회귀 | **190/191 통과** (건너뜀 1: LibreOffice 없음) | 스킬 45종의 계산·보호 훅 | `python plugins/records-skills/tests/run_tests.py` |
| MCP suite | **6/6** | rules·bounds·batch·brief·semantic·trend — 빠진 suite 는 `MISSING` 으로 실패 | `cd mcp && npm test` |
| 수치 재측정 | 조문 **10,113행** · 도구 **14종** · suite 7 | 등록 원본에서 다시 센다 | `cd mcp && npm run facts` |
| 게이트 자기시험 | **4/4** | 보존기간 척도·탭 이름·suite 삭제를 일부러 깨서 멈추는가 | `python scripts/gate_selftest.py` |
| 문서–코드 수치 동기화 | **어긋남 0** | 옛 표기가 현재 주장으로 남아 있으면 실패(등록 원본과 다시 대조) | `python scripts/verify_doc_sync.py --gate` |
| **E2E 배포 관문** | **4/4** | 소개 페이지 HTTP 200 · 배포 MCP `tools/list` 13종 · `health` 호출(10,113행 응답) · 저장소 원본 계수 | `python3 scripts/e2e_gate.py` |

```bash
python3 scripts/e2e_gate.py --json reports/e2e.json   # 실제 MCP 왕복
```

E2E 관문은 네트워크가 없으면 배포 check 를 **건너뜀**으로 남깁니다(통과로 세지 않음 — `--strict` 면 실패).
실패·건너뜀은 `--issue reports/issues` 로 이슈 초안이 됩니다.

```bash
python plugins/records-skills/tests/run_tests.py     # 스킬 회귀 — 190/191 통과(건너뜀 1: LibreOffice 없음)
cd mcp && npm test                                    # MCP 서버 시험 6/6 suite (rules·bounds·batch·brief·semantic·trend)
cd mcp && npm run facts                               # 문서에 적는 수치 재측정(조문 10,113행 · 도구 14종 · suite 7)
cd mcp && npm run test:gates                          # 게이트 자기시험 + 문서–코드 수치 동기화
```

190/191 통과(LibreOffice 없는 실행기 기준, 건너뜀 1 · 2026-12-30 Python 3.13·LibreOffice 있는 환경 실측 191/191 — 3.10·3.11·3.13은 veraPDF·ffmpeg·LibreOffice 유무에 따라 1~2개가 달라짐) — 스킬 45종의 주요 계산과, 보호 훅이 Windows처럼 `python3`가 없거나 가짜일 때도 꺼지지 않는지까지 확인합니다. 필요 패키지: `openpyxl` `pypdf` `pikepdf` `pillow` `numpy` (선택: `python-docx` `python-hwpx` `holidays`, LibreOffice). Python 3.11·3.12·3.13에서 확인했고, [GitHub Actions](.github/workflows/test.yml)로 3.10~3.13을 돌립니다.

**MCP 서버 시험은 6개 suite 를 모두 돕니다.** 2026-12-17 이전 `npm test` 는 rules·bounds·batch 세 개만 돌았고, 빠져 있던 `test-trend.mjs` 가 46/47 로 실패한 채 초록이었습니다(페이지 13번 탭 이름이 이모지 없이 바뀐 것을 잡음). 지금은 `scripts/test-all.mjs` 가 6개를 차례로 돌리고, suite 파일이 없으면 `MISSING` 으로 실패합니다.

**게이트 자기시험 · 문서–코드 수치 동기화.** `scripts/gate_selftest.py` 는 일부러 결함을 넣어(보존기간 척도 붕괴·탭 이름 변경·suite 파일 삭제) 시험이 실제로 0이 아닌 코드로 멈추는지 확인하고, 끝나면 원본 바이트로 되돌려 sha256·`git status` 로 확인합니다. `scripts/verify_doc_sync.py` 는 `scripts/doc_sync_facts.json` 의 수치(조문 10,113행 · 도구 14종 · suite 6 · 스킬 시험 177)를 등록 원본에서 다시 재 대조하고, 지난 값(도구 12종 등)이 현재 주장으로 남으면 실패합니다. 공모전 제출본(`docs/contest/`)은 제출 시점 기록이라 그대로 둡니다.

---

## 📄 이용 조건

코드는 [MIT](LICENSE), 문서·설명은 CC BY 4.0입니다. 플러그인에 든 국가기록원 서식·준칙 표는 공공저작물(저작권법 제24조의2)로, 출처를 밝혀 씁니다.

<div align="center">

만든 사람 **Song Chang-gi** · [chgsong@naver.com](mailto:chgsong@naver.com) · [github.com/changgi](https://github.com/changgi)

자세한 변경 내역은 [records-skills README](plugins/records-skills/README.md)에 있습니다.

</div>
