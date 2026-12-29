# archive-bm-tools — 위협 모델 (SECURITY.md)

> 위험을 재는 기준. 기능을 더할 때 **신뢰 경계**를 먼저 본다. 상세 감사는 `agent-guardrail-gate` 스킬을 쓴다.
> 취약점 제보 경로·응답 기한의 정본은 루트 [`SECURITY.md`](../SECURITY.md) 다 — 이 문서는 그 위에 자산·경계·위협을 적는다.
> 최종 갱신: 2026-12-25

## 자산 (Assets)

- **판정 데이터의 무결성** — 법정 보존기간 10,113행 · 위임 추적 11,781행 · 연혁 216행 · 51종 법정 최소 · `semantic-diff.json` · `law-graph.json`. 데이터 지문(sha256)과 `build_dataset.py` 재생성이 같은 바이트를 내야 한다.
- **공개 MCP 엔드포인트의 가용성과 정직성** — `https://archive-bm-tools.archives.ai.kr/api/mcp`(도구 14종, 읽기 전용). 같은 입력 → 같은 바이트, 24KB 응답 한도, 외부 의존 없음.
- **공개 배포면** — GitHub Pages(`archive-bm-tools-web.archives.ai.kr` 소개·1클릭 체험)와 Vercel(서울 icn1) 배포. 방문자에게 틀린 수치·틀린 판정을 보여 주지 않는 것도 자산이다.
- **사용자 로컬의 원본 기록물·개인정보** — 스킬 45종이 다루는 원본 폴더와 산출물. 스킬은 로컬에서만 돌고 서버로 전송하지 않는다(1클릭 체험 전송 0바이트).
- **배포 비밀** — GitHub Actions secret `VERCEL_TOKEN` 하나. 저장소에는 API 키가 없다.

## 행위자 (Actors)

- **방문자 · MCP 클라이언트**(Claude · Cursor 등 AI 비서) — 공개·무인증으로 `/api/mcp` 와 소개 페이지를 부른다.
- **기록관리 담당자 · 교육 실무자** — 로컬에서 스킬을 돌리고, 기관 기준표(이름·보존기간)를 붙여넣어 대조한다.
- **기여자 · 자동화 에이전트** — 커밋·PR·게이트를 만든다. 잘못 움직이는 에이전트도 같은 경계 안에서 본다.
- **악의적 입력자** — 조작된 도구 인자, 과대한 배치(50건 상한), 변조된 기준표·문서·파일 이름(경로 탈출), 생성 문서에 심는 매크로.
- **외부 서비스** — law.go.kr·국가기록포털 등. MCP 서버는 이들을 호출하지 않고, 스킬의 수집 도구만 사용자가 직접 부른다.

## 신뢰 경계 (Trust boundaries)

- **MCP JSON-RPC 입력** — `/api/mcp` 의 도구 인자(문자열·숫자·배열·enum)는 믿지 않는 입력이다. zod 스키마로 자르고, 응답은 24KB 에서 UTF-8 경계로 자른다.
- **붙여넣는 기관 기준표** — 이름·보존기간 문자열은 판정 입력이지 명령이 아니다. 판정은 규칙(`mcp/lib/rules.js`)이 하고, 결과는 «후보»로 표시한다.
- **스킬에 주는 원본 폴더·파일** — HWPX · DOC · PDF · XLSX 는 매크로·외부 링크·경로 표기를 품을 수 있다. 입력 경로 밖으로 나가지 않게 하고, 원본은 고치지 않는다(읽기 P0).
- **브라우저 체험 페이지** — 붙여넣은 표는 기기 밖으로 나가지 않는다(전송 0바이트). 페이지 스크립트는 서버를 부르지 않고 판정 엔진 사본(`docs/promo/` 의 `mcp/lib/*.js`, 해시 일치)으로 돈다.
- **배포 파이프라인** — `deploy-prebuilt.yml` 의 `VERCEL_TOKEN` 은 secret 에서만 읽고 로그에 값을 남기지 않는다.

## 위협 (Threats · STRIDE)

- **Spoofing(위장)** — 무인증 공개라 신원 위장의 영향은 낮다. 대신 «공식 기준표»처럼 보이는 붙여넣기로 미달 과제를 통과시키려는 시도가 있을 수 있다 → 판정마다 근거 조문과 «법정 최소 미달» 표시를 붙이고, 최종 판단은 담당자에게 둔다.
- **Tampering(변조)** — 데이터·판정 규칙·도구 정의의 변조 → `ci-verify` 139/139 · 데이터 sha256 지문 · `build_dataset.py` 바이트 일치 CI · `gate_selftest` 4/4 · `verify_endpoint` 22/22 바이트 일치가 잡는다.
- **Repudiation(부인)** — 판정이 언제·어느 판본 기준인지 남긴다(기준일 `basis_date`, 연혁 216행, 근거 조문·원문 링크).
- **Information disclosure(정보 노출)** — 실제 기록물·개인정보가 로그·생성 문서·예제로 새는 경우 → 예제는 가짜 데이터, 스킬은 로컬 처리·전송 0바이트, 비밀 차단 훅, 저장소에 실제 기록물 금지.
- **Denial of service(가용성)** — 큰 입력(수천 행 배치)으로 응답을 키우거나 멈추게 하기 → 배치 50건 상한 · 24KB 한도 · stateless · `maxDuration` 60 · 서울 리전.
- **Elevation of privilege(권한 상승)** — 원본 보호 훅 우회, 경로 탈출, 생성 문서의 매크로·스크립트 실행 → 입력 경로 검증, 원본 폴더 보호 훅, 생성물은 새 파일로만(외부 쓰기 없음). 스킬 결과 엑셀은 입력 글자 `=HYPERLINK(…)` 같은 수식 주입을 글자로 저장하고(`keep_text_cells`, 스크립트가 만든 계산식·불러온 서식의 원래 수식만 남김), `-o` 가 입력 파일과 같으면 덮어쓰지 않는다(`refuse_overwrite`). CSV 결과의 수식 주입(`=`·`+`·`-`·`@` 머리)은 아직 막지 않는다 — 시스템 일괄등록 값이 바뀌지 않게 하려는 보류.

## 비밀 관리 (Secrets)

- 저장소에 키·토큰·환경변수 값을 두지 않는다. MCP 서버는 API 키 없이 동작하고 외부 API 를 부르지 않는다.
- `VERCEL_TOKEN` 은 GitHub Actions secret 에만 있다. 로그·요약에 값을 찍지 않고, 새 토큰이 필요하면 금고(`vault`)나 저장소 설정에만 둔다.
- 스킬은 사용자의 원본 폴더·비밀 값을 읽지 않고, 보호 훅이 비밀·원본 경로를 막는다.
- 키처럼 보이는 값(AWS·GitHub·Slack·OpenAI·Google 키, 개인 키, 주민등록번호, 휴대전화)이 보이면 커밋하지 말고 루트 `SECURITY.md` 경로로 알린다. `repo-guard` 와 이 표준의 RS-10 이 같은 패턴을 본다.

## 취약점 신고 (Reporting)

- **경로(정본: 루트 `SECURITY.md`)** — GitHub 비공개 제보(저장소 → Security → Report a vulnerability: https://github.com/changgi/archive-bm-tools/security/advisories/new) 또는 메일 `chgsong@naver.com` 제목 앞 `[SECURITY]`.
- **응답** — 접수 확인 3일 안 · 영향·심각도 1차 판단 7일 안 · 개인정보 노출·원본 보호 우회는 우선 고침.
- **재현 데이터** — 실제 기관 기록물·개인정보 대신 가짜 데이터로, 로컬 환경에서.
- 범위 안: `plugins/records-skills/` 스킬·보호 훅, `mcp/` 서버와 데이터 처리, `docs/` 페이지 스크립트. 범위 밖: law.go.kr 등 외부 기관 서비스, LibreOffice·veraPDF 등 외부 프로그램.
