# 보안 정책 · 취약점 제보

이 저장소는 **공공기관 기록관리 현장**에서 쓰이는 도구를 담고 있습니다. 신고해 주시는 문제는 그 현장의 기록물과 개인정보를 지키는 일입니다. 공개 이슈 대신 아래 **비공개 경로**로 알려 주세요.

## 제보하는 방법

| 경로 | 주소 |
|---|---|
| **GitHub 비공개 제보** (권장) | 저장소 → **Security** 탭 → **Report a vulnerability** → https://github.com/changgi/archive-bm-tools/security/advisories/new |
| **메일** | **chgsong@naver.com** — 제목 앞에 `[SECURITY]` |

담아 주시면 좋은 것:

- 무엇이 문제인지 한 줄 요약, 영향받는 파일·스킬·도구 이름(예: `plugins/records-skills/skills/pdfa-convert`, `mcp` 도구 `retention_search`)
- 재현 방법(명령·입력) — **실제 기관 기록물이나 개인정보는 넣지 말고** 가짜 데이터로
- 영향(정보 노출·위조·실행·서비스 거부 중 무엇인지)과 확인한 환경(Python·OS 판본)

## 다루는 범위

| 범위 안 | 범위 밖 |
|---|---|
| `plugins/records-skills/` 스크립트·보호 훅 | 이 저장소를 쓰는 사용자의 로컬 환경 설정 |
| `mcp/` MCP 서버(도구 12종)와 데이터 처리 | `law.go.kr`·국가기록포털 등 외부 기관 서비스 자체 |
| `docs/` 페이지 스크립트(브라우저 안에서 도는 판정·문서 생성) | LibreOffice·veraPDF 등 외부 프로그램의 결함(각 프로젝트에 알려 주세요) |
| 생성 문서(HWPX·DOC·PDF)의 서식·매크로 처리 | |

특히 관심 있게 보는 것:

- **개인정보**: 점검·판정 과정에서 개인정보가 예상 밖의 파일(로그·캐시·생성 문서·오류 메시지)로 새는 경우
- **원본 보호 훅 우회**: 비밀·원본 폴더 보호 훅이 꺼지거나 우회되는 경우
- **문서 생성**: HWPX·DOC·PDF를 만들 때 외부로 전송되거나, 악성 입력이 스크립트 실행으로 이어지는 경우
- **경로 탈출**: 입력 폴더 밖의 파일을 읽거나 덮어쓰는 경우

## 이 저장소에 없는 것

- **비밀 키가 없습니다.** 이 도구는 API 키 없이 동작하며, 저장소에 어떤 키도 두지 않습니다. 키처럼 보이는 값이 보이면 그것부터 알려 주세요.
- **실제 기록물이 없습니다.** 예제는 모두 가짜 데이터입니다. 실제 기록물이 섞여 들어간 것을 발견하면 즉시 알려 주세요 — 바로 내리겠습니다.

## 응답

| 단계 | 목표 |
|---|---|
| 접수 확인 | 3일 안 |
| 영향·심각도 1차 판단 | 7일 안 |
| 고침·배포 | 심각도에 따라 — 개인정보 노출·원본 보호 우회는 우선 |
| 공개 | 고침이 배포된 뒤, 제보자와 시점을 합의해 공개 |

혼자 운영하는 저장소라 위 기간을 넘길 수 있습니다. 넘길 것 같으면 먼저 알려 드립니다.

## 신고자 보호

선의로 제보해 주신 분에게 법적 조치를 취하지 않습니다. 다만 **다른 사람의 기록물·개인정보를 열람·보관·공개하는 행위**, 서비스 중단, 실제 기관 시스템에 대한 침해 시도는 이 보호에 포함되지 않습니다. 재현은 **본인이 만든 가짜 데이터와 로컬 환경**에서 해 주세요.

## 알려진 제약(취약점 아님)

- 판정·점검 결과는 **초안**입니다. 법적 효력은 법령 원문과 소관 기관의 해석에 있습니다.
- 외부 기관(law.go.kr 등)의 응답 지연·차단은 이 저장소의 결함이 아닙니다. 다만 그 때문에 개인정보가 로그에 남는 경우는 알려 주세요.

---

### English summary

Please report vulnerabilities **privately** — GitHub **Security → Report a vulnerability** (https://github.com/changgi/archive-bm-tools/security/advisories/new) or **chgsong@naver.com** with `[SECURITY]` in the subject. In scope: the records-management skills and hooks, the MCP server and its data handling, the browser-side document generation, and leakage of personal data into logs, caches or generated files. Out of scope: third-party services (law.go.kr) and third-party programs (LibreOffice, veraPDF). Acknowledgement within 3 days, initial assessment within 7. Never include real institutional records or personal data in a report — use synthetic data. Good-faith reports will not lead to legal action.
