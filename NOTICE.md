# NOTICE — 라이선스 범위와 제3자 고지

이 저장소는 **MIT 라이선스**입니다. `LICENSE` 파일에는 MIT 전문만 두었습니다(GitHub가 `MIT`로 인식하도록). 이 문서는 그 MIT가 **무엇에** 적용되고 **무엇에** 적용되지 않는지, 그리고 저장소가 빌려 쓰거나 인용한 제3자 자료를 한곳에 모은 것입니다.

## 1. 무엇이 MIT인가

| 대상 | 적용 | 비고 |
|---|---|---|
| **코드** — `plugins/records-skills/`의 스크립트·훅, `mcp/`의 MCP 서버, `docs/promo/make.py` 등 페이지 생성 스크립트 | **MIT** (`LICENSE`) | 상업적 이용·수정·재배포 가능 |
| **문서·설명문** — `README.md`, `docs/**/*.md`, 스킬의 `SKILL.md`·`REFERENCE.md`, 화면 문구 | **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/deed.ko) | 출처를 밝히면 자유 이용 |
| **데이터** — `mcp/data/retention.json.gz`·`guide.json`에서 만든 조회 결과·판정·요약 | **CC BY 4.0** | 아래 3절의 원자료 조건을 함께 따릅니다 |
| **이미지** — `docs/contest/assets/*.jpg`, `docs/apple-touch-icon.png`, `.github/assets/banner.svg` | 이 저장소가 만든 화면 캡처·도해 | 인용 시 출처 표기 |

출처 표기 예:

> 기록관리 스킬 45종 — Song Chang-gi, https://github.com/changgi/archive-bm-tools (CC BY 4.0)

## 2. MIT가 아닌 것

- **`docs/fonts/`의 IBM Plex Sans KR** — SIL Open Font License 1.1. 전문은 `docs/fonts/OFL.txt`에 그대로 들어 있습니다. 폰트 파일 자체를 다시 배포할 때는 OFL 조건을 따르세요.
- **인용한 외부 기준·지침의 원문** — 국가기록원 「기록물관리 지침」, NAK 표준(예: NAK 11:2025), 「비밀기록물 재분류 매뉴얼」 등은 **인용·요약**만 했고 원문을 통째로 싣지 않았습니다. 원문을 다시 쓰려면 해당 기관의 이용 조건을 확인하세요.

## 3. 데이터의 출처

`retention.json.gz`(법정 보존기간 **10,084행**), `guide.json`의 위임 추적 **11,805행**·연혁 216행·법정 최소 기준 51종은 **국가법령정보센터(law.go.kr)의 현행 법령·행정규칙·자치법규 원문**에서 추출해 구조화한 것입니다.

- 기준일: **2026-11-21** (각 행에 법령 이름·조문·기산·의무자가 함께 들어 있습니다)
- 법령·행정규칙·자치법규의 원문은 **저작권법 제7조**에 따라 저작권 보호 대상이 아닙니다. 이 저장소가 새로 만든 **추출·구조화·판정 로직과 그 결과물**에 위 1절의 조건이 적용됩니다.
- 국가기록원 서식·준칙·지침에서 가져온 표와 기재요령은 **공공저작물(저작권법 제24조의2)** 로, **출처 표시** 조건으로 씁니다. 원문 전체를 다시 배포하지는 않았습니다.
- 원문 대조는 `law.go.kr`의 해당 조문 링크로 언제든 하실 수 있습니다. 판정은 **초안**이며, 법적 효력은 원문과 소관 기관의 해석에 있습니다.
- 데이터 무결성은 `bm_stats`가 돌려주는 **SHA-256 지문**으로 확인할 수 있습니다(`retention.json.gz` `71639696…`, `guide.json` `9d0d…`).

## 4. 실행할 때 쓰는 외부 소프트웨어

저장소에 넣지 않고, 설치·실행 환경에서 각자의 라이선스를 따르는 것들입니다.

| 소프트웨어 | 쓰는 곳 | 라이선스 |
|---|---|---|
| `openpyxl` · `pypdf` · `pikepdf` · `Pillow` · `numpy` | 엑셀·PDF·HWPX 점검, 이미지 처리 | 각 프로젝트 라이선스(MIT · BSD · Apache-2.0 · HPND 등) |
| `python-hwpx` | HWPX 보고서 생성(시험 환경) | MIT |
| LibreOffice | 보존포맷 변환 시험·변환 | MPL 2.0 |
| veraPDF | PDF/A 적합성 확인 | GPL-3.0 · MPL 2.0 (별도 실행 파일) |

## 5. 문의

라이선스·인용·재배포에 관해 애매한 점은 **chgsong@naver.com**으로 알려 주세요. 자료에 문제가 있는 부분은 확인하는 대로 바로 고치거나 내립니다.

---

### English summary

This repository is **MIT-licensed** (`LICENSE` holds the plain MIT text so GitHub detects `MIT`). Documentation and explanatory text are **CC BY 4.0**; the structured datasets derived from Korean statutes are CC BY 4.0, built from law.go.kr originals that are not copyrightable under Article 7 of the Korean Copyright Act (as of 2026-11-21, with SHA-256 fingerprints published by `bm_stats`). Bundled IBM Plex Sans KR fonts are under the **SIL OFL 1.1** (`docs/fonts/OFL.txt`). Runtime tools (openpyxl, pypdf, pikepdf, Pillow, numpy, LibreOffice, veraPDF) are not vendored and keep their own licenses. Contact: **chgsong@naver.com**.
