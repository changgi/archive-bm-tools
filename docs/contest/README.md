# 공모전 발표자료 (docs/contest)

2026 비 마이 에이전트(Be My Agent) 공모전 출품작 「기록관리 법정 기준 커넥터」(archive-bm-tools MCP)의
발표자료 허브입니다. GitHub Pages(`main` 브랜치 `/docs`)가 그대로 서빙합니다.

- 허브: https://changgi.github.io/archive-bm-tools/contest/
- 3D 발표: https://changgi.github.io/archive-bm-tools/contest/archive_bm_tools_3d_presentation.html

## 파일

| 파일 | 무엇 | 원본 |
|---|---|---|
| `index.html` | 발표 허브 (자료 6종·장면 미리보기·핵심 수치·엔드포인트) | 이 폴더에서 직접 관리 |
| `archive_bm_tools_3d_presentation.html` | 3D 인터랙티브 발표 7장면 + **자유 탐험 모드** (단일 파일, 외부 요청 0 · anime.js 타임라인 · Proton 3D 입자 · Ola 보간 · Raycaster 상세 카드) | `downloads/be_my_agent_2026/` |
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
