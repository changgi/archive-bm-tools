# 기록관리 스킬에 기여하기

이 저장소는 **공공기관 기록관리 담당자**가 생산현황 통보부터 이관·보존·공개·평가·폐기까지를 반복 점검과 서식으로 처리하도록 돕는 Claude 플러그인(스킬 45종 · MCP 도구 12종)입니다. 기여는 크게 세 갈래입니다 — **법령·기준이 바뀐 곳 알려 주기**, **판정이 틀린 사례 제보하기**, **코드·문서 고치기**.

> English summary at the bottom.

## 1. 먼저 — 무엇이 들어 있나

| 폴더 | 무엇 |
|---|---|
| `plugins/records-skills/skills/` | 스킬 45종. 한 스킬 = 한 업무(이관 대조, 보존기간 점검, PDF/A 변환, 공문서 표기 …) |
| `plugins/records-skills/hooks/` | 비밀·원본 폴더 보호 훅 |
| `mcp/` | MCP 서버(도구 12종) + 데이터(`mcp/data/`) + 시험 스크립트(`mcp/scripts/`) |
| `docs/` | 소개·체험 페이지(GitHub Pages), 공모전 발표자료, FAQ |
| `examples/` | 시나리오별 예제 입력·출력 |

## 2. 설치 (개발 환경)

Python **3.10 이상**이면 됩니다. Windows·macOS·Linux 모두 같은 명령을 씁니다.

```bash
git clone https://github.com/changgi/archive-bm-tools.git
cd archive-bm-tools
python -m pip install --upgrade pip
python -m pip install openpyxl pypdf pikepdf pillow numpy
# 선택: python-hwpx(Python 3.12) · python-docx · holidays · LibreOffice · veraPDF
```

파일은 **항상 UTF-8**로 읽고 씁니다(`encoding='utf-8'`). 한국어 Windows 기본 인코딩(cp949)에서도 돌아가야 하므로, 새 스크립트에서 `open()`에 인코딩을 빼지 마세요. 스킬은 `SKILL.md` 머리말(frontmatter)의 `name`·`description`으로 발견되므로, 이름을 바꾸면 참조하는 곳(`marketplace.json`·`plugin.json`·`docs/skills.md`)을 함께 고칩니다.

## 3. 시험

```bash
# ① 스킬 시험 — 약 176개 (LibreOffice 설치 시 183개, Python 판본에 따라 ±1)
python plugins/records-skills/tests/run_tests.py

# ② MCP 도구 시험 (Node 20+)
node mcp/scripts/test-batch.mjs      # 일괄 판정
node mcp/scripts/test-brief.mjs      # A4 1장 브리핑(KO/EN)
node mcp/scripts/test-trend.mjs      # 추이·순위
node mcp/scripts/test-rules.mjs      # 판정 경계
node mcp/scripts/ci-verify.mjs       # 정적 검증

# ③ 문법·매니페스트
python -m compileall -q plugins/records-skills
python -c "import json;[json.load(open(p,encoding='utf-8')) for p in ['.claude-plugin/marketplace.json','plugins/records-skills/.claude-plugin/plugin.json','plugins/records-skills/hooks/hooks.json']]"
```

CI(`.github/workflows/test.yml`)는 **Python 3.10·3.11·3.12·3.13**에서 ①을 돌립니다. 문서만 고친 커밋은 CI가 돌지 않습니다(`paths-ignore: ['docs/**', '**/*.md']`).

## 4. 고칠 때 지킬 것

- **판정은 근거와 함께.** 새 규칙·기준을 넣으면 `SKILL.md`의 「근거」에 **법령 이름·조문·확인 날짜**를 적습니다. 예: `공공기록물법 시행령 제32조① (law.go.kr 2026-11-20 확인)`.
- **초안과 확정을 구분.** 스크립트는 점검·후보·초안을 만들고, 판단과 제출은 담당자가 합니다. 자동 판정이 사람의 결재를 대신하는 문구를 넣지 않습니다.
- **개인정보를 넣지 않습니다.** 실제 기관의 기록물 원문·명부·개인정보가 담긴 예제는 올리지 않습니다. 예제는 **가짜 데이터**로 만듭니다.
- **생성 페이지는 템플릿에서.** `docs/promo/index.html`은 `docs/promo/template.html`에서 생성됩니다 — 템플릿을 고치고 `python docs/promo/make.py`로 다시 만드세요.
- **버전 세 곳**: `plugins/records-skills/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `README.md`의 배지. 바꾼 내용은 [plugins/records-skills/README.md](plugins/records-skills/README.md)의 변경 내역 맨 위에.
- **`.github/workflows/`는 함부로 고치지 않습니다.** 고쳐야 하면 PR 설명에 이유를 적어 주세요.

## 5. PR · 이슈

| 무엇 | 어떻게 |
|---|---|
| **법령·기준이 바뀌었습니다** | [이슈](../../issues/new/choose) 「법령·기준 변경」 양식 — 법령 이름·조문·시행일·원문 링크(law.go.kr) |
| **판정이 틀렸습니다** | 「버그」 양식 — 입력(가능하면 가짜로 바꾼 예제), 나온 판정, 맞는 판정, 근거 조문 |
| **코드·문서 고침** | `main`에서 브랜치를 따서 PR. PR 본문에 ① 무엇을 ② 왜(겪은 문제) ③ 어떻게 확인했는지(시험 결과) |
| **보안 문제** | 공개 이슈 대신 [SECURITY.md](SECURITY.md) |

PR은 작게 하나씩 주세요. 커밋 메시지는 `fix(retention): …`, `feat(brief): …`, `docs(readme): …`처럼 **종류(범위): 무엇을**로 씁니다. CI가 초록이면 바로 보겠습니다. 리뷰에서 근거를 물으면 조문 링크로 답해 주세요.

## 6. 연락

- 메일: **chgsong@naver.com**
- 저장소: https://github.com/changgi/archive-bm-tools
- 이용 조건: 코드 MIT, 문서·데이터 CC BY 4.0 — [NOTICE.md](NOTICE.md)

기여해 주신 내용은 같은 조건(MIT · CC BY 4.0)으로 공개됩니다.

---

### English summary

`archive-bm-tools` is a Claude plugin (45 records-management skills) and MCP server (12 tools) for Korean public-sector records managers. Install with Python 3.10+ and `openpyxl pypdf pikepdf pillow numpy`; run `python plugins/records-skills/tests/run_tests.py` and the `node mcp/scripts/test-*.mjs` suites. Please open an issue when a statute or standard changes (with the article and a law.go.kr link), or when a judgement is wrong (with a de-identified example). Pull requests: one change per PR, explain what/why/how you verified it, keep evidence with article numbers and dates, never commit real records or personal data. Security reports go to [SECURITY.md](SECURITY.md), not the public issue tracker. Contact: **chgsong@naver.com**. Contributions are published under the same terms (MIT for code, CC BY 4.0 for docs and data).
