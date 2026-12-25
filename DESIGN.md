# archive-bm-tools — 디자인 규칙 (DESIGN.md)

> 화면의 색 · 글꼴 · 간격 · 컴포넌트를 이 문서의 토큰만으로 정한다. 토큰 원본은 세 곳이다 — `docs/index.html`(`:root`, 소개 페이지) · `docs/promo/index.html`(`:root`, 1클릭 체험) · `mcp/app/globals.css`(`:root`, MCP 랜딩). 아래 값은 그 사본이므로 바꿀 때는 원본과 함께 고친다. 상세 점검은 `design-md` 스킬을 쓴다.
> 최종 갱신: 2026-12-25

## 색 (Color)

종이(#efe7da) 위 먹글씨(#1d1a16)와 붉은 도장(#b8321c)이 뼈대이고, 1클릭 체험(`docs/promo/`)은 `light-dark()` 로 밝은/어두운 두 값을 함께 쓴다. MCP 랜딩(`mcp/app/`)은 GitHub 풍의 어두운 한 가지다.

- 밝은 쪽(소개·체험 · `docs/index.html`): `--bg` #efe7da · `--bg2` #e7dccb · `--panel` #fffdf8 · `--panel2` #f8f3e9 · `--line` #d8cdbb · `--line2` #c9bda8 · `--ink` #1d1a16 · `--ink2` #2b2620 · `--mute` #5b5248
- 강조(소개·체험): `--red` #b8321c · `--red-ink` #9c2a15 · `--ok` #2f6b3a · 책판 `--board` #c9a46a · `--board2` #b68f55 · 책장 `--shelf` #3b2f22
- 어두운 쪽(체험 `light-dark()` 두 번째 값): 배경 #16130f · 패널 #221d17 · 글자 #efe7da · 보조 #b3a795 · 선 #3a3128 · 강조 #e0583f · 정상 #7bd08a
- MCP 랜딩(`mcp/app/globals.css`): `--bg` #0d1117 · `--card` #161b22 · `--card-2` #1b2330 · `--line` #2b3644 · `--ink` #e6edf3 · `--ink-2` #c9d1d9 · `--muted` #aebdcc · `--brand` #7ee787 · `--link` #a5d6ff · `--focus` #58a6ff
- 판정·상태 색은 글자 배지·문구와 함께 쓴다(색만으로 구분하지 않는다). 예: `--ok` 초록 «법정 최소 충족» / `--red` 붉음 «법정 최소 미달».

## 글꼴 (Font)

- 본문: `--font` `"IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif` (소개) · MCP 랜딩은 `system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`
- 코드·숫자·식별자: `--mono` `ui-monospace, "SF Mono", SFMono-Regular, Consolas, monospace`
- 크기: MCP 랜딩 본문 16px / 행간 1.72 · 자간 -0.01em. 소개·체험은 제목 `clamp()` 단계, 본문 16~17px / 1.7
- 굵기: 제목 700 · 강조 600 · 본문 400. 영문 문단은 `lang="en"` 으로 표기한다(`mcp/app/page.jsx` 의 lead-en).

## 간격 (Spacing)

- 소개 페이지 `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-5` 24 · `--space-6` 32 · `--space-7` 48 · `--space-8` 64 — 4px 배수
- MCP 랜딩 `--space-1` 8 · `--space-2` 14 · `--space-3` 22 · `--space-4` 32 · `--space-5` 52 · 콘텐츠 폭 `--wrap` 1040px
- 소개 페이지 콘텐츠 폭 `max-width` 1180px · 본문 읽기 폭 60ch
- 모서리: 소개 `--radius` 8px · `--radius-s` 5px · 카드·버튼 6px · MCP 랜딩 `--radius` 14px · `--radius-s` 9px
- 그림자: `--shadow-s` · `--shadow-m`(소개) · `--shadow`(MCP 랜딩) · 움직임 `--ease` `cubic-bezier(.2,.8,.2,1)` 180ms

## 컴포넌트 (Component)

- **버튼 · 링크 단추** — 최소 높이 44px(터치 목표), 좌우 여백 16~20px, 모서리 6px. MCP 랜딩 `.cta` 는 초록 바탕(`--brand`) 위 어두운 글자.
- **카드 `.panel` · 결과 카드** — `--panel` 바탕 + 1px `--line` 테두리 + 8px 모서리. 제목 → 근거 조문 → 원문 링크 순서.
- **탭(1클릭 체험 `#demo`)** — 13개 탭, 활성 탭은 `--red` 밑줄. 탭은 `role="tab"` · `aria-selected` · `aria-controls` 를 쓴다.
- **표(보존기간·대조 결과)** — 머리글 고정, 숫자는 `--mono`. 0(응답·0건)과 —(없음)을 글자로 구분한다.
- **내보내기(.doc · .csv)** — 문서 본문의 색·글꼴은 `docs/promo/` 의 생성 함수가 같은 토큰을 쓴다. CSV 는 UTF-8 BOM.
- **알림 · 오류** — `--red` 테두리 + 문장으로 이유를 적는다. `aria-live` 영역에 같은 문장을 낸다.

## 접근성 (Accessibility)

- `<html lang="ko">` — 두 페이지 모두. 영문 문단은 `lang="en"`. `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- 대비(WCAG AA 4.5:1 이상): 먹 #1d1a16 on 종이 #efe7da **14.1:1** · 보조 #5b5248 on 종이 **6.2:1** · 강조 #b8321c on 패널 #fffdf8 **5.9:1** · 정상 #2f6b3a on 패널 **6.3:1** · MCP 먹 #e6edf3 on #0d1117 **16.0:1** · 링크 #a5d6ff **12.3:1** · 브랜드 #7ee787 **12.3:1**
- 키보드 초점: `:focus-visible` 3px 실선 `outline`(`--red` · `--focus`), `outline-offset` 2~3px. 건너뛰기 링크 `.skip`(첫 탭에서 본문으로).
- 터치 목표 44×44px 이상 — 단추·내비·탭 21곳 `min-height:44px`. 390px 화면에서 가로 넘침 0.
- 모션: `@media (prefers-reduced-motion: reduce)` 면 움직임을 끈다. 아이콘·그림에 `alt` 또는 `aria-hidden`, 상태 변화는 `aria-live` 로 알린다.
- 오류 문구는 색·아이콘만으로 알리지 않고 문장으로 적는다.
