# 공모전 발표자료 (docs/contest)

2026 비 마이 에이전트(Be My Agent) 공모전 출품작 「기록관리 법정 기준 커넥터」(archive-bm-tools MCP)의
발표자료 허브입니다. GitHub Pages(`main` 브랜치 `/docs`)가 그대로 서빙합니다.

- 허브: https://archive-bm-tools-web.archives.ai.kr/contest/
- 3D 발표: https://archive-bm-tools-web.archives.ai.kr/contest/archive_bm_tools_3d_presentation.html

## 파일

| 파일 | 무엇 | 원본 |
|---|---|---|
| `index.html` | 발표 허브 (자료 6종·장면 미리보기·핵심 수치·엔드포인트) | 이 폴더에서 직접 관리 |
| `archive_bm_tools_3d_presentation.html` | 3D 인터랙티브 발표 7장면 + **자유 탐험 모드** + **LIVING ARCHIVE**(실제 법령·관보·보존기간표 원문의 3D 부조 → 종이 밖 3D 디오라마) (단일 파일, 외부 요청 0 · anime.js 타임라인 · Proton 3D 입자 · Ola 보간 · Raycaster 상세 카드) | `downloads/be_my_agent_2026/archive_bm_tools_living.html` |
| `archive_bm_tools_presentation_deck.html` | PPT 웹덱 14장 (←/→ · N 노트 · F 전체화면 · P 인쇄) | 〃 |
| `archive_bm_tools_presentation.pptx` | 발표 원본 PPTX | 〃 |
| `archive_bm_tools_mcp_proposal.pdf` · `.md` | 기획(제안)서 | 〃 |
| `archive_bm_tools_demo_5min_script.md` | 5분 시연 대본 | 〃 |
| `assets/` | 미리보기 이미지(hero·og·scenes·deck) — 웹용으로 줄인 사본 | 〃 (콘택트 시트·장면 캡처) |

발표자료 본문은 원본 폴더에서 만들고, 갱신할 때는 **같은 파일 이름으로 교체**한 뒤 `main`에 커밋하면
Pages가 자동으로 다시 올립니다(빌드 1분 내). 허브의 카드 설명·수치는 `index.html`에서 직접 고칩니다.

## 주의

- `docs/index.html`은 `promo/`로 리다이렉트하는 기존 진입점입니다. 허브는 그 아래 `/contest/`로 분리되어 있습니다.
- 이 폴더의 `.html`·`.md`는 외부 CDN·폰트를 쓰지 않습니다(오프라인·행사장 네트워크 대비).
- 수치는 `archive_bm_tools_mcp_proposal.md` §1과 2026-11-29 운영 엔드포인트 실측값입니다. 발표 전에 다시 재면 허브의 표도 함께 고치세요.

## LIVING ARCHIVE (2026-11-30)

장면 01~05에서 실제 기록물 원문이 종이로 떠오르고, 조문이 3D 디오라마로 솟아오릅니다.
텍스처·기하는 모두 캔버스와 three.js로 그 자리에서 만들며 외부 요청은 0건입니다.

| 장면 | 원문(캔버스에 그대로) | 3D 현실화 |
|---|---|---|
| 01 영구보존 | 시행령 [별표 1] 제26조제1항 — 영구 1~5호 | 국가기록원 영구보존 서고(대리석·금빛 니치) + 황금 빛 기둥, 종이에서 이어지는 빛 샤프트 |
| 02 법전 | 시행규칙 [별표 15] 제38조·영 제61조 — 종이·잉크·필기구 기준 | 기록재료 3층(한지·잉크·판지)이 종이 위로 부상 |
| 03 위임 | 법 제19조③ "대통령령으로 정하는 기록물" + 추적된 위임 경로 3줄 | 기어 3기와 빛의 사슬, 법률→시행령→시행규칙→고시 조문판, 사슬을 타고 흐르는 빛 |
| 04 2027 | 관보 제36607호 — 부칙 제1조 시행일·제16조 경과조치 | 과거 서고가 변신 빛 커튼을 지나 미래 자동 분류 서고로, 2027. 1. 1. / 2027. 4. 14. 부상 |
| 05 스킬 | 보존기간 책정표 행(retention_row) 4행 + 기간 분포 51행 | 책정 행 카드가 표에서 뽑혀 나와 3D로 서고, 기간 배지 |

- 카메라: 장면마다 종이 위를 비행 → 디오라마 상승 → 한 프레임에 원문과 서고를 함께 담는 경로(데스크톱·모바일 별도 경로).
- 검증: 1920×1080 · 390×844 Playwright 캡처, 콘솔 에러 0, 외부 요청 0, [🎬 극장 발표] ↔ [🧭 자유 탐험] 왕복 확인.
- 콘택트 시트: `downloads/be_my_agent_2026/archive_bm_tools_living_sheet.png`
- 빌드 소스: `work/living-bm/_build/` (`src/living.js` + `build.py`) — `python3 build.py dist/lv.html`
