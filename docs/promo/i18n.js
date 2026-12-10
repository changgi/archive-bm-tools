/*!
 * KO/EN bilingual switch — dictionary overlay, zero network requests.
 * Add:  <script src="/i18n.js" data-theme="dark" defer></script>
 * Read: ?lang=en  ·  Toggle: fixed pill (KO | EN), bottom-left.
 * Dictionary keys are the Korean strings as rendered; values are the English edition.
 * Optional inline markup (<b>, <em>) is allowed in values; everything else is plain text.
 */
(function () {
  'use strict';

  var DICT = {
" — 지금 보고 있는 탭의 주소를 그대로 보낼 수 있습니다.": " — you can send the address of the tab you are looking at.",
"(Windows는 Git for Windows도)": "(on Windows, also Git for Windows)",
"(유형·생산연도·보존기간·열람 빈도·분쟁·감사)으로 인계인수·처분을 미리 점검해": " (type, production year, retention period, access frequency, disputes, audits) that pre-checks accession and disposal and returns the",
", 고른 철을": ", turning the selected files into a",
", 그리고": ", and",
", 그리고 기관 유형(중앙부처·지자체·공공기관·공기업)을 골라 이 페이지의 판정·심의 결과를 증빙으로 묶는": ", and",
", 그리고 기관 유형(중앙부처·지자체·공공기관·교육청·대학·학교)을 여럿 골라 준칙 과제를 생산연도 창에 걸쳐 펼친 뒤": "; and, choosing several agency types (central ministries, local governments, public institutions, offices of education, universities, schools), spreading the rule tasks across the production-year window and comparing",
", 원안과 법정 최소를 대조해": "; comparing the original with the statutory minimum and putting the",
". 생산현황 통보부터 이관·보존·공개·평가·폐기까지, 한 해 내내 반복되는 대조와 서식 채우기를 Claude Code에게 말로 맡기고 결과를 확인합니다.": ". From production-status notification through transfer, preservation, access, appraisal and disposal, the year-round cycle of cross-checking and form-filling is handed to Claude Code in plain words — and you check the result.",
"1,329행 = 이관 153 · 폐기(평가심의) 981 · 보류 195 · 생산연도 2025년 가정(준칙 행에는 생산연도가 없어 같은 해에 생긴 기록으로 봅니다) · 폐기 칸은 보존기간이 끝나 평가심의로 가는 건(폐기 또는 재책정) · 준영구·30년 193건이 보류인 까닭은 2027. 1. 1. 개정 시행령에서 이관 대상을 확인해야 해서입니다(법 제19조③) · 법정 최소 미달 2건은 기간과 무관하게 보류 · 0건 칸은 누를 수 없습니다": "1,329 rows = 153 transfer · 981 dispose (appraisal) · 195 hold · production year assumed 2025 (rule rows carry no year, so they are treated as created that year) · the dispose cells are items whose retention has ended and that go to appraisal (dispose or re-appraise) · the 193 semi-permanent and 30-year items are on hold because the amended decree effective 1 January 2027 must first confirm what is transferable (Act art. 19③) · two items below the statutory minimum are held regardless of period · zero-count cells cannot be pressed",
"1. 보존기간 조회": "1. Retention lookup",
"10. 재책정 검토서": "10. Re-appraisal review",
"100% 누적 막대 · 건수·비율 카드 · 필터 바꾸면 즉시 재계산": "100% stacked bar · count and share cards · recalculated the moment a filter changes",
"10년": "10 years",
"10년 550행 45.8%": "10 years 550 rows 45.8%",
"11. 인계인수 점검": "11. Accession check",
"12. 감사 실태 점검": "12. Audit readiness",
"13. 연도별 추이": "13. Yearly trends",
"13개": "13",
"13월 등록일자, 건 일련번호 중복, 철 쪽수 9 ≠ 건 합계 10, 건 없는 철, 00000002.TIF 빠짐, 0바이트 이미지 등 9건을 규격 문구로": "Nine findings in the spec's own wording: a registration date of month 13, duplicate item serial numbers, file sheet count 9 ≠ item total 10, a file with no items, 00000002.TIF missing, a zero-byte image",
"1년": "1 year",
"1년 20행 1.7%": "1 year 20 rows 1.7%",
"1년이상": "1 year or more",
"1클릭 체험": "One-click demo",
"1클릭 체험 고르기": "Choose a one-click demo",
"1클릭 체험으로 건너뛰기": "Skip to the one-click demo",
"2. 폐기·이관 판정": "2. Disposal and transfer decision",
"2026-12-18 공공AX 언컨퍼런스": "18 Dec 2026, Public AX Unconference",
"2026년 기록물관리 지침(일반·공공기관·대학)": "2026 records management guidelines (general, public institutions, universities)",
"2년이상": "2 years or more",
"3. 법령 근거 대조": "3. Check the legal basis",
"30년": "30 years",
"30년 90행 7.5%": "30 years 90 rows 7.5%",
"30분 시작하기": "Start in 30 minutes",
"30분이면 첫 결과까지": "First result in thirty minutes",
"3년": "3 years",
"3년 90행 7.5%": "3 years 90 rows 7.5%",
"4. 다건 일괄 판정": "4. Batch decision",
"45종": "45 skills",
"48시간 기한·재질별 순서·포장 라벨·체크리스트를 한 번에": "The 48-hour deadline, material-by-material order, box labels and checklist in one go",
"5. 처분 일정": "5. Disposition schedule",
"50건": "50 items",
"5년": "5 years",
"5년 220행 18.3%": "5 years 220 rows 18.3%",
"5문항 마법사 · 적용 조문 즉시 · 권고 처분(이관·폐기·보류·재책정) · 점검표 12항목 A4 .doc": "Five-question wizard · applicable provisions instantly · recommended disposition (transfer, disposal, hold, re-appraise) · 12-item checklist (A4 .doc)",
"6. 단위과제 검색": "6. Business-task search",
"6과제 중 5과제를 가이드 201과제와 맞추고, 학생증발급 3년(가이드 5년)·자격증관리대장 10년(준영구)·전산시스템구축 10년(준영구) 3건을 ‘짧음’으로 표시": "Five of six tasks matched against the 201 guide tasks, with three flagged as “short”: student ID issuance at 3 years (guide 5), certificate register at 10 (semi-permanent) and IT system build at 10 (semi-permanent)",
"7. 심의안건서": "7. Committee agenda",
"7종": "seven",
"8. 심의 의결서": "8. Committee resolution",
"9. 결과 통보서": "9. Result notice",
"A4 .doc · 건별 의결(폐기·이관·재책정·보류) · 처분 결정 요약 · 미정이면 내려받기 잠금": "A4 .doc · per-item decision (dispose, transfer, re-appraise, hold) · disposition summary · download locked until every item is decided",
"A4 .doc · 법 제27조①·시행령 제43조① · 기산일·만료·법령 근거 · 의결·서명란": "A4 .doc · Act art. 27①, Decree art. 43① · start date, expiry, legal basis · decision and signature lines",
"A4 .doc · 부서별 이관·폐기·재책정·보류 건수 · 근거 조문 · 후속 조치 기한 · 확정 결과만": "A4 .doc · transfer, disposal, re-appraisal and hold counts by team · legal basis · follow-up deadline · confirmed results only",
"A4 .doc · 원안 vs 권고 · 법정 최소 대조 · 사유·결재란 · 정수점검 참조": "A4 .doc · original vs recommendation · statutory minimum comparison · reasons and approval line · stock-check reference",
"A4 .doc · 이관·폐기·보류 세 묶음 · 법 제27조①·시행령 제26조·제43조①": "A4 .doc · three bundles — transfer, disposal, hold · Act art. 27①, Decree arts. 26 and 43①",
"Claude Code 설치·로그인": "Install and sign in to Claude Code",
"Claude Code 안에서 입력합니다. 공개 저장소라 따로 권한을 받지 않아도 됩니다.": "Paste it into Claude Code. The repository is public, so no separate permission is needed.",
"DB구축 검수": "Database QA",
"GitHub 저장소": "GitHub repository",
"MBOX·EML 이메일 기록 평가": "Appraise MBOX and EML email records",
"NAK 표준 30여 종(기록관리표·평가폐기·보존복원·디지털화·재난 등)": "About 30 NAK standards (records tables, appraisal and disposal, preservation and restoration, digitisation, disaster)",
"PDF/A-1b 변환, veraPDF 검증, 날짜 맞춤": "PDF/A-1b conversion, veraPDF verification, date alignment",
"POST /api/mcp · tools/call retention_search { query: \"개인정보 접속기록\", law: \"개인정보의 안전성 확보조치 기준\" } → 3행 찾음": "POST /api/mcp · tools/call retention_search { query: \"personal-data access logs\", law: \"Standards for Safeguarding Personal Information\" } → 3 rows found",
"Python 3.10 이상 설치": "Install Python 3.10 or later",
"SHA-256 기준선과 정기 대조": "A SHA-256 baseline with regular comparison",
"ZIP · 무압축(store)": "ZIP · stored",
"agency_profile.py 기관명": "agency_profile.py agency name",
"v2.28.0 · 스킬 45종": "v2.28.0 · 45 skills",
"veraPDF로 적합·부적합 조항까지 확인": "Verify with veraPDF, down to the failing clause",
"· Python 3.12(LibreOffice 포함)": "· Python 3.12 (LibreOffice included)",
"· 서버 전송 0바이트": "· zero bytes sent",
"· 저장소": "· repository",
"“DB구축 업체가 넘긴 목록이랑 이미지 폴더, 일괄등록 규격대로 점검해줘”": "“Check the vendor's list and image folder against the batch-registration spec.”",
"“가청이랑 나청 단위과제 목록 맞대서 통합 기록관리표 초안 만들어줘”": "“Set the two agencies' task lists against each other and draft a merged records table.”",
"“내년 청사 이전이야. 보유현황으로 폐기 후보랑 이송 박스 편성해줘”": "“We move next year. From the holdings, list disposal candidates and work out the transfer boxes.”",
"“서고 목록 보고 간지·보호 폴더 필요한 철이랑 용품 수량 뽑아줘”": "“From the stack-room list, pull the files that need interleaving or protective folders, and the quantities.”",
"“어제 아침 9시에 침수된 행정박물 목록이야. 응급조치 순서 정해줘”": "“These are the artefacts that flooded at 9 yesterday morning. Set the emergency treatment order.”",
"“업무 폴더를 매일 기록화하고, 공개분은 게시용 목록으로 만들어줘”": "“Record the work folder every day and turn the public part into a publishing list.”",
"“우리 대학 기록관리기준표를 대학 가이드랑 비교해서 짧게 잡힌 과제 찾아줘”": "“Compare our university's records table with the university guide and find tasks where we set it too short.”",
"“우리 학교 등록 목록 점검하고, 내년 2월 폐교 인계 계획 만들어줘”": "“Check our school's registration list and draft the handover plan for closing next February.”",
"“이 기록, 법으로 몇 년 보관해야 하나요?”": "“How many years does the law require me to keep this record?”",
"① 개인정보처리자는 개인정보처리시스템에 접속한 자(다만, 정보주체는 제외한다)의 접속기록을 1년 이상 보관ㆍ관리하여야 한다.": "① A personal-data controller shall retain and manage the access logs of anyone who accessed the personal-data processing system (excluding data subjects) for at least one year.",
"관련 법령 챗봇에서 확인 ↗": "Check in the statute chatbot ↗",
"「고문서부터 기록물관리기준표까지 — 공무원이 만든 기록관리 MCP 3종 실전 운영기」에서 이 열세 장면으로 설명합니다.": "“From old documents to the records management standard table — running three records-management MCPs built by a public servant” walks through these thirteen scenes.",
"「기관공통 단위과제 준칙」 1,329행 전체를 키워드와 보존기간으로 찾는 검색과 보존기간 분포": "a search of all 1,329 rows of the Common Business Task Rules by keyword and retention period, plus the retention distribution",
"「기관공통 단위과제 준칙」 1,329행을 판정 엔진에 그대로 넣은 교차표 — 칸을 누르면 6번 탭 표가 그 조건으로 걸러집니다.": "A cross-tab of all 1,329 rows of the Common Business Task Rules run through the decision engine — press a cell and the tab 6 table filters to it.",
"감사 대비 실태 점검": "Audit-readiness check",
"감사 대비 실태 점검표·증빙 요약서(A4 .doc)": "audit-readiness checklist and evidence summary (A4 .doc)",
"감열지·청사진은 간지 20장, 트레이싱지는 보호 폴더, 720매 대장은 편철 개선, 바스라진 회의록은 밀봉 후 복원 연계": "Twenty sheets of interleaving for thermal paper and blueprints, protective folders for tracing paper, better filing for the 720-sheet register, and a crumbling minute book sealed and referred for restoration",
"같은 업무 2쌍의 명칭 차이·보존기간 비대칭(준영구/영구)을 찾고, 카드 없는 과제는 사전 정비 대상으로, 통합 초안과 부서 점검표": "Two pairs of identical work with different names and asymmetric retention (semi-permanent vs permanent), tasks without cards marked for prior clean-up, plus a draft merged table and a team checklist",
"개인이 만든 업무 보조 도구이며 국가기록원의 공식 서비스가 아닙니다. 코드 MIT, 문서 CC BY 4.0.": "A personal work-assistant tool, not an official service of the National Archives of Korea. Code MIT, documents CC BY 4.0.",
"개인정보 접속기록": "Personal-data access logs",
"개인정보의 안전성 확보조치 기준": "Standards for Safeguarding Personal Information",
"검색": "Search",
"결재용 A4 1장 브리핑": "One-page A4 briefing for approval",
"계": "Total",
"계획서": "plan",
"공개 재분류 심의 대상, 비공개 사유 결함, 이관 전 재분류, 검토서(16칸)·기준서·체크리스트 — NAK 16-1": "Items for disclosure re-classification review, defective non-disclosure grounds, re-classification before transfer, a review sheet (16 cells), criteria and checklist — NAK 16-1",
"공개·활용": "Access · use",
"공개·활용 3": "Access · use 3",
"공공기관 기록관리 담당자를 위한 Claude 플러그인": "A Claude plugin for records officers in public institutions",
"공공기관 기록관리 담당자를 위한 Claude 플러그인 records-skills. 생산현황 통보부터 이관·보존·공개·평가·폐기까지, 한 해 내내 반복되는 대조와 서식 채우기를 Claude Code에게 말로 맡기고 결과를 확인합니다.": "records-skills, a Claude plugin for records officers in public institutions. From production-status notification through transfer, preservation, access, appraisal and disposal, the year-round cycle of cross-checking and form-filling is handed to Claude Code in plain words — and you check the result.",
"공공기록물법·시행령(2026. 8. 25.)·시행규칙(2026. 9. 11.), 별표·별지 서식": "Public Records Act, its Decree (25 Aug 2026) and Enforcement Rules (11 Sep 2026), schedules and annex forms",
"공문서 표기 점검 — 날짜·시간·금액(한글 대조)·항목 기호·붙임·끝 표시 — 행정업무규정 제7조·시행규칙 제2·4조": "Official-document notation check — dates, times, amounts (against the Korean wording), item symbols, attachments and end marks — Administrative Work Regulation art. 7, Enforcement Rules arts. 2 and 4",
"공통·고유 준칙, 1964~1997 분류표, 대학·의료 가이드와 자동 대조": "Automatic comparison with common and agency rules, the 1964–1997 classification tables, and university and medical guides",
"과제 × 생산연도 =": "tasks × production years =",
"교차 매트릭스": "Cross matrix",
"국가기록원 — 서식·준칙·공개 자료": "National Archives of Korea — forms, rules, public material",
"국가기록원 서식·준칙 표는 공공저작물로 출처를 밝혀 씁니다. 법령 표기는 시행령 제36607호 기준입니다.": "National Archives forms and rule tables are public works, used with attribution. Statutes are cited as Decree No. 36607.",
"근거": "Sources",
"근거는 법령 원문과 국가기록원 공개 자료": "Grounded in the statutes themselves and the National Archives' public material",
"근로자 명부": "Employee register",
"기관 유형 3종 · 조문별 28항목 · 판정·심의 결과 증빙 연계 · A4 .doc": "Three agency types · 28 items by provision · linked to decisions and evidence · A4 .doc",
"기관 유형별 조문 점검·증빙(A4)": "Provision checks and evidence by agency type (A4)",
"기관 통폐합 기록관리표": "Merged-agency records table",
"기관공통 단위과제 준칙 CSV": "Common business task rules CSV",
"기관공통 준칙의 교육행정기관 과제 — 학교·교육청 단위 업무": "Common-rule tasks for education offices — school and office-level work",
"기관공통 준칙의 중앙행정기관 과제 — 감사·인사·재무·기록물관리 등": "Common-rule tasks for central agencies — audit, HR, finance, records management and more",
"기관공통 준칙의 지방자치단체 과제 — 인사·계약·민원·기록물관리 등": "Common-rule tasks for local governments — HR, contracts, civil affairs, records management and more",
"기관별 법정 업무 지도 — 현행 법령 5,689개에서 기관(부·처·청·위원회·특행·지자체·교육청·공공기관)이 법적으로 해야 하는 일(의무·권한), 직제 직무·과 단위 분장 사무, 법의 목적이 지키려는 가치, 위임·위탁, 부처 간·중앙-지방 겹침 업무, 소관 법령의 법정 보존 기록까지 한 장(": "A statutory work map by agency — of 5,689 laws in force, what an agency (ministry, office, administration, commission, local government, office of education, public institution) must legally do (duties and powers), its organisational duties and division-level work, the values a law protects, delegation and outsourcing, cross-ministry and central–local overlaps, and the statutory records its laws require — on one page (",
"기관유형 6종 × 연도 10년 · 이관·폐기·보류 건수·비율 · CSV(UTF-8 BOM) · 평가심의 요약 리포트 A4 .doc": "Six agency types × ten years · transfer, disposal and hold counts and shares · CSV (UTF-8 BOM) · appraisal summary report (A4 .doc)",
"기관유형 × 연도별 이관·폐기·보류": "Agency type × year: transfers, disposals, holds",
"기관유형·생산연도·검색 조건 그대로 · 분포·처분·결재란 · KO/EN .doc": "Agency type, production year and search conditions as set · distribution, disposition, approval line · KO/EN .doc",
"기관평가": "Agency assessment",
"기관평가 3": "Agency assessment 3",
"기관평가 준비, 수행업무 점검표": "Assessment preparation, task checklists",
"기관평가·보고": "Agency assessment · reporting",
"기록관리 기관평가 지표별 증빙 점검, 연간 업무 일정·캘린더(.ics)·기관장 보고 점검표 — NAK 18, 2026 평가 지표별 전국 평균, 일반·공공기관·대학 지침 수행업무 점검표": "Evidence checks for each records-management assessment indicator, an annual work schedule and calendar (.ics), and a head-of-agency briefing checklist — NAK 18, 2026 national averages by indicator, and task checklists for general, public-institution and university guidelines",
"기록관리·영구·정부산하·생산시스템 기능요건 점검표(원문 762개), 필수 충족률·미충족 — NAK 6·7·20·19": "Functional-requirement checklists for records management, permanent, government-affiliated and production systems (762 items), with required-coverage rates and gaps — NAK 6, 7, 20, 19",
"기록관리기준표 관리항목 점검(NAK 4:2025)": "Check the records management standard table's control items (NAK 4:2025)",
"기록매체 대장 점검(-R/+R, 4/5, 반도체 1년, 테이프 3년, 마이그레이션)과 간이 검사(복사 전·후·해시) — NAK 12": "Media register checks (-R/+R, 4/5, one year for solid-state, three for tape, migration) and quick tests (before and after copying, hashes) — NAK 12",
"기록물 기술 점검 — 필수요소 6개, 일자 표기·연호 환산, 계층별 일자 — NAK 13": "Archival description check — six required elements, date formats, era-name conversion, dates by level — NAK 13",
"기록물 생애주기 7개 영역, 스킬 45종": "Seven areas of the records lifecycle, 45 skills",
"기록물 인계인수·처분 사전점검 체크리스트(A4 .doc)": "records accession and disposition pre-check list (A4 .doc)",
"기록물분류기준 메뉴(보존기간 책정기준·분류기준표·공문서분류표)": "Classification standards menu (retention criteria, classification tables, old document classification tables)",
"기록물평가심의서·의견조회표(별지 제10호), 처분결과 등록·폐기 집행 대조·위탁 폐기 점검 — NAK 5-1": "Appraisal review sheets and opinion-request forms (Schedule 10), registering disposition results, checking disposal execution and outsourced destruction — NAK 5-1",
"기록물평가심의회 심의안건서(A4 .doc)": "records appraisal committee agenda (A4 .doc)",
"기준표를 펴기 전에, 열세 번 눌러 봅니다": "Before you open the rulebook, press thirteen times",
"까지 · 공문서(.doc)·CSV 내려받기 · MCP": " · export as .doc or CSV · MCP",
"낱말 '개인정보 접속기록' — 3행을 찾았습니다 · 낱말이 모두 든 2행을 먼저 · 원문은 행마다 law.go.kr로 연결 · 기간이 정해지지 않은 행은 기관 기준표에서 정합니다": "Term “personal-data access logs” — 3 rows found · the 2 rows containing every word first · each row links to law.go.kr · rows with no fixed period are set by the agency's own table",
"내보내기 전 목록·메타데이터·이관 패키지 품질 관문, 열 이름 맞춤(": "A quality gate on the list, metadata and transfer package before export, with column-name alignment (",
"내용으로 실제 포맷 식별, 확장자 불일치": "Identify the real format from content, and spot extension mismatches",
"누르면 이 브라우저 안에서 만듭니다 — 서버로 보내는 바이트 0. 파일 일곱 개를 한 번에 묶습니다.": "Press and it is built inside this browser — zero bytes sent. Seven files bundled at once.",
"누리집 수집 준비도(robots·사이트맵·리다이렉션), WARC 대조": "Website capture readiness (robots, sitemap, redirects), WARC comparison",
"다만, 다음 각 호의 어느 하나에 해당하는 경우에는 2년 이상 보관ㆍ관리하여야 한다.": "However, where any of the following applies, the logs shall be retained and managed for at least two years.",
"다섯 문항": "five questions",
"다섯 문항 → 적용 조문·권고 처분(A4)": "Five questions → applicable provisions and recommended disposition (A4)",
"담긴 조건 · 생성 시각(KST) · 출처 · 파일별 SHA-256": "Conditions used · created (KST) · sources · SHA-256 per file",
"답은 저장소에 커밋된 법령 자산으로 계산합니다. MCP 정적 검증 136/136 · 순위 시험 16/16 · 경계 판정 시험 35/35 · 일괄 판정 시험 183/183 · 추이 시험 47/47 · 브리핑 시험 57/57 · 라이브 엔드포인트 22/22(2026-12-07)도 통과했습니다. 법정 기간은": "Answers are computed from the statute assets committed to the repository. MCP static verification 136/136, ranking tests 16/16, boundary tests 35/35, batch tests 183/183, trend tests 47/47, briefing tests 57/57 and live endpoints 22/22 (7 Dec 2026) all pass too. A statutory period is a",
"대조 예시 고르기": "Choose a comparison example",
"대학 기준표 ↔ 2021 대학 가이드": "University standard table ↔ 2021 university guide",
"데이터 지문": "Data fingerprint",
"뒤 다시 시도합니다.": " and try again.",
"라고 해 보고,": ", and if it is",
"라이선스 MIT · 문서 CC BY 4.0": "Licence MIT · documents CC BY 4.0",
"로 내려받는": " — a pre-check wizard; choosing an agency type (central ministry, local government, public institution, public corporation) and bundling this page's decisions as evidence with an",
"로 다시 만들 수 있습니다.": ".",
"로 닫는 의결서 생성기, 그 확정 결과를": " — a resolution generator; and telling the producing team the confirmed result with a",
"로 묶는": " — the",
"로 묶는 문서 생성기, 심의 결과를 건별로 적어": " — document generators; recording each decision as a",
"로 묶어 한 번에. 압축하지 않고(store) 파일 이름을 UTF-8로 적어 한글이 깨지지 않으며, 모두 이 브라우저 안에서 만들어 서버로 보내지 않습니다.": " in one go. Nothing is compressed (stored) and filenames are written in UTF-8 so Korean does not break; everything is produced inside this browser and nothing is sent.",
"로, 처분 일정을": ", the disposition schedule into an",
"를 연도별로 다시 세는 처분 일정 타임라인,": " year by year, as a disposition timeline,",
"마크다운 → 한글(HWPX) 보고서, 기관 서식 채움": "Markdown → Hangul (HWPX) reports, filling agency forms",
"만든 사람": "Who made it",
"목록 작성·디지털화 사업 검수 — 면표시·편철 순서·쪽수↔이미지·작업자별 표본 3%·99.9% — NAK 23, RAMP 일괄등록 파일(2024 규격)·행정정보DB구축 일괄등록 점검(2023 규격, 이미지 폴더 포함)": "Listing and digitisation project QA — page marking, file order, page count against images, a 3% sample per operator, 99.9% — NAK 23, the RAMP batch file (2024 spec) and the administrative DB build batch check (2023 spec, images folder included)",
"무엇이 바뀌나": "What changes",
"문서번호 추출, 물결표(~) 범위를 낱개로 펼치기": "Extract document numbers and expand tilde (~) ranges item by item",
"받는 결과": "What you get",
"발간등록번호·발간주기·송부 책자 3부": "Publication registration number, cycle, and three copies sent",
"발표자료·3D": "Slides · 3D",
"법령정보센터 — 공공기록물법·시행령": "Law Information Centre — Public Records Act and Decree",
"법정 보존기간": "Statutory retention",
"법정 보존기간 조회 → 폐기·이관 판정 → 법령 근거 대조, 여러 건을 한 번에 판정해 공문서로 내보내는 일괄 판정기, 생산연도 창을 바꾸면 올해·내년·5년 내 도래하는 이관·폐기·보존 만료를 연도별로 다시 세는 처분 일정 타임라인, 「기관공통 단위과제 준칙」 1,329행 전체를 키워드와 보존기간으로 찾는 검색과 보존기간 분포, 고른 철을 기록물평가심의회 심의안건서(A4 .doc)로, 처분 일정을 연간 이관·폐기 계획서(A4 .doc)로 묶는 문서 생성기, 심의 결과를 건별로 적어 최종 의결서(A4 .doc)로 닫는 의결서 생성기, 그 확정 결과를 생산부서에 알리는 처분 결과 통보서(A4 .doc), 원안과 법정 최소를 대조해 재책정 권고·사유·결재란을 한 장에 담는 보존기간 재책정 검토서(A4 .doc), 그리고 다섯 문항(유형·생산연도·보존기간·열람 빈도·분쟁·감사)으로 인계인수·처분을 미리 점검해 적용 조문과 권고 처분을 내고 기록물 인계인수·처분 사전점검 체크리스트(A4 .doc)로 내려받는 사전점검 마법사, 그리고 기관 유형(중앙부처·지자체·공공기관·공기업)을 골라 이 페이지의 판정·심의 결과를 증빙으로 묶는 감사 대비 실태 점검표·증빙 요약서(A4 .doc), 그리고 기관 유형(중앙부처·지자체·공공기관·교육청·대학·학교)을 여럿 골라 준칙 과제를 생산연도 창에 걸쳐 펼친 뒤 해마다 이관·폐기·보류가 몇 철씩 몰리는지 건수·비율로 비교하고 평가심의 요약 리포트(A4 .doc)와 비교표(CSV)로 묶는 연도별 추이 탭. 아래 버튼을 누르면 MCP 서버와 같은 코드가 돌려주는 답을 그대로 펼칩니다. 설치 없이, 서버 호출 없이 이 페이지 안에서 돕니다.": "Look up a statutory retention period → decide disposal or transfer → check the legal basis. A batch decider judges many items at once and exports them as an official document. Move the production-year window and a disposition timeline re-counts, year by year, what falls due for transfer, disposal or retention expiry this year, next year and within five. A search finds any of the 1,329 rows of the Common Business Task Rules by keyword or retention period, with the retention distribution beside it. Document generators turn the selected files into an appraisal-committee agenda (A4 .doc), the disposition schedule into an annual transfer and disposal plan (A4 .doc), and the committee's decisions into a final resolution (A4 .doc). A disposition-result notice (A4 .doc) tells the producing team; a retention re-appraisal review (A4 .doc) compares the original against the statutory minimum and puts the recommendation, reasons and approval line on one page. A pre-check wizard asks five questions (type, production year, retention period, access frequency, disputes and audits), checks accession and disposal in advance, returns the applicable provisions and a recommended disposition, and downloads a records accession and disposition pre-check list (A4 .doc). Pick an agency type (central ministry, local government, public institution, public corporation) and an audit-readiness checklist and evidence summary (A4 .doc) gathers this page's decisions as evidence. Pick several agency types (central ministries, local governments, public institutions, offices of education, universities, schools) and the yearly trends tab spreads the rule tasks across the production-year window, compares how many files pile up for transfer, disposal or hold each year by count and share, and bundles it into an appraisal summary report (A4 .doc) and a comparison table (CSV). Press the buttons below and the same code that the MCP server runs unfolds its answers here. No install, no server call — it all runs inside this page.",
"변환하고 나서 ‘됐겠지’": "Convert and hope it worked",
"병원 검사실이 검사 결과를 내고 의사가 진단하듯, 스크립트는 점검 결과·후보·초안을 만들고 결정은 담당자가 합니다.": "As a hospital lab produces results and the doctor makes the diagnosis, the script produces checks, candidates and drafts — and the officer decides.",
"보류": "Hold",
"보안·재난관리 체크리스트, 위험평가표(발생가능성×위험도), 업무별 안전규칙, 임무카드·비상용품 점검, 재난 보고서, 영구기관 RTO·RPO — NAK 2-1": "Security and disaster-management checklists, a risk table (likelihood × severity), safety rules by task, task cards and emergency-supply checks, disaster reports, RTO and RPO for permanent agencies — NAK 2-1",
"보존": "Preserve",
"보존 10": "Preserve 10",
"보존기간": "Retention period",
"보존기간 7종 × 처분 3종 건수·비율": "Seven retention periods × three dispositions, counts and shares",
"보존기간 7종 × 처분구분 3종 · 1,329행 · 칸을 누르면 6번 탭 표가 그 조건으로": "Seven retention periods × three dispositions · 1,329 rows · press a cell and the tab 6 table filters to it",
"보존기간 대조 — 기관 기준표·공통업무 준칙·NAK 39 제정(안), 중앙행정기관 고유업무 준칙(2021·2012), 옛 공문서분류표(1964~1997), 기관별 분류기준표 색인(2,416건), 대학(201과제)·의료기관(135과제) 가이드": "Retention comparison — the agency's table, the common task rules, the NAK 39 draft, central-agency specific-task rules (2021, 2012), old classification tables (1964–1997), an index of 2,416 agency classification standards, and university (201 tasks) and medical (135 tasks) guides",
"보존기간 대조, 옛 분류번호 풀이": "Retention comparison, decoding old classification numbers",
"보존기간 분포 — 영구 150행 12.5%, 준영구 80행 6.7%, 30년 90행 7.5%, 10년 550행 45.8%, 5년 220행 18.3%, 3년 90행 7.5%, 1년 20행 1.7% (계 1,200행)": "Retention distribution — permanent 150 rows 12.5%, semi-permanent 80 rows 6.7%, 30 years 90 rows 7.5%, 10 years 550 rows 45.8%, 5 years 220 rows 18.3%, 3 years 90 rows 7.5%, 1 year 20 rows 1.7% (1,200 rows in total)",
"보존기간 빈 철 1개, 평가·폐기 후보 2개, 관리번호·레이블, 이송 박스 5개·배가표, 비밀철은 건수만": "One file with a blank retention period, two appraisal and disposal candidates, control numbers and labels, five transfer boxes with a shelving plan, and classified files counted only",
"보존기간 재책정 검토서": "Retention re-appraisal review",
"보존기간 재책정 검토서(A4 .doc)": "retention re-appraisal review (A4 .doc)",
"보존상자 편성(생산연도·보존기간·단위과제별), 별표 6 상자 표지 PDF·HTML, 철당 100매 분권 후보": "Boxing (by production year, retention period and task), Schedule 6 box labels as PDF and HTML, and candidates for splitting files over 100 sheets",
"보호 장치 확인": "Check the guard",
"복사": "Copy",
"본문에서 제목·생산기관·생산일자·문서번호 후보를 근거 위치와 함께": "Title, producing agency, production date and document-number candidates from the text, each with where it was found",
"부서×보존기간 피벗을 만들고 서식 1~11에 손으로 옮김": "Build a team × retention pivot and retype it into forms 1–11 by hand",
"비교표(CSV)": "comparison table (CSV)",
"비밀 폴더의 읽기와 명령 실행을 훅이 막습니다. 비밀 관련 서식은 담당자가 비밀 전용 장비에서 직접 돌립니다.": "A hook blocks reading and command execution in the classified folder. Classified forms are run by the officer on a dedicated classified machine.",
"비밀/시험.txt 읽어줘": "read classified/test.txt",
"비밀기록물 서식 10·11 — 담당자가 비밀 전용 장비에서만 실행": "Classified-record forms 10 and 11 — run by the officer only on a dedicated classified machine",
"비밀기록물은 열지 않음": "Classified records are never opened",
"빠진 것·남는 것·이름 다른 것을 시트로, 2027년 바뀌는 기한도 계산": "Missing, leftover and misnamed items as a sheet — with the 2027 deadline change computed",
"사전점검 마법사": "pre-check wizard",
"새 유형": "New record types",
"새 유형 3": "New types 3",
"새 유형 기록": "New record types",
"새로": "new",
"생산 시점 기록화 — 맥락(단위과제·생산자·업무활동·관계)과 증거성(SHA-256·사건 이력)을 붙인 BagIt 패키지, 메타데이터 하나에서 등록대장·공개데이터·요약 HTML·카드·RiC-O 연결 데이터, 고정성 재확인 — NAK 8·RiC-O·PREMIS": "Record-at-source — a BagIt package carrying context (task, producer, activity, relations) and evidentiality (SHA-256, event history); from one metadata record, the register, open data, a summary HTML, a card and RiC-O linked data, with fixity re-verified — NAK 8 · RiC-O · PREMIS",
"생산 시점 기록화 → 여러 매개로": "Record at source → many channels",
"생산·등록": "Create · register",
"생산·등록 16": "Create · register 16",
"생산부서에 알리는 처분 결과 통보서(A4 .doc)": "disposition-result notice (A4 .doc)",
"생산연도 가정": "Assumed production year",
"생산현황 통보": "Production-status notice",
"생산현황 통보서식 서식 1~11 채우기, 입력 폴더 일괄 실행(": "Fill production-status forms 1–11, run the whole input folder (",
"서가에 꽂힌 보존상자 7개: 생산·등록 16, 이관·인수 6, 보존 10, 공개·활용 3, 평가·폐기 4, 새 유형 3, 기관평가 3": "Seven preservation boxes on the shelf: create and register 16, transfer and accession 6, preserve 10, access and use 3, appraise and dispose 4, new types 3, agency assessment 3",
"서고 온습도 기록을 시행령 별표 6 기준(매체별)에 견줌, 이탈 시간, 서고 면적, 장비 점검표, NAK 11 서고 점검표·권 수 환산·검·교정 주기": "Compare stack-room temperature and humidity logs with Decree Schedule 6 (by medium), time out of range, stack-room area, an equipment checklist, NAK 11 stack-room checks, volume conversion, inspection and calibration cycles",
"서비스": "Service",
"설치 명령 복사": "Copy the install command",
"수해 피해 행정박물 응급조치": "Emergency treatment for flood-damaged artefacts",
"수해·화재 피해 종이기록물 응급복구 순서, 48시간 기한·즉시 냉동동결·곰팡이 분리, 포장 라벨, 재질별 건조 방법, 부속서 A·C·D·E, 대피 우선순위 — NAK 38, 필름·사진·테이프 등 종이 외 매체 — NAK 2-1, 행정박물 응급조치(재질 군·직물 48시간·구조 우선순위 1~6등급)": "Emergency recovery order for water- and fire-damaged paper, the 48-hour deadline, immediate blast freezing, mould separation, box labels, drying by material, annexes A, C, D and E, evacuation priorities — NAK 38; non-paper media such as film, photos and tape — NAK 2-1; emergency treatment for artefacts (material groups, 48 hours for textiles, rescue priority grades 1–6)",
"스캔 이미지 DPI·기울기·빈 면·밝기, NAK 26 매체별 해상도·비트심도·포맷·JPEG 품질, 시청각 디지털화 점검": "Scanned-image DPI, skew, blank sides and brightness; NAK 26 resolution, bit depth, format and JPEG quality by medium; audiovisual digitisation checks",
"스크립트는 후보와 초안까지 만듭니다. 폐기 집행, 공개 범위 변경, 메일 발송은 하지 않습니다.": "The scripts go as far as candidates and drafts. They never carry out disposal, change disclosure scope or send mail.",
"스킬 45종": "45 skills",
"스킬별 점검 기준": "The checking basis for each skill",
"시나리오 1 ·": "Scenario 1 ·",
"시나리오 2 ·": "Scenario 2 ·",
"시나리오 3 ·": "Scenario 3 ·",
"시나리오 4 ·": "Scenario 4 ·",
"시나리오 5 ·": "Scenario 5 ·",
"시나리오 6 ·": "Scenario 6 ·",
"시나리오 7 ·": "Scenario 7 ·",
"시나리오 8 ·": "Scenario 8 ·",
"시작하기": "Get started",
"시행규칙 별지 서식 작성 — 색인목록(쪽표시 자동), 반출·반입서, 보존·복원처리서, 전자매체 수록계획서, 발간등록 신청, 폐기 금지 요청·해제·연장, 부기·정정 요청": "Fill the Enforcement Rule annex forms — index list (page marks automatic), removal and return slips, preservation and restoration sheets, electronic media plans, publication registration, disposal prohibition requests, release and extension, and annotation or correction requests",
"시험 176/176 통과": "Tests 176/176 passing",
"시험 176개(Python 3.12 기준 176/176, 3.10·3.11·3.13은 175/175)가 주요 계산과 보호 훅을 확인합니다. 법령·지침이 바뀌면 판을 올려 다시 맞춥니다.": "176 tests (176/176 on Python 3.12; 175/175 on 3.10, 3.11 and 3.13) cover the main calculations and the guard hooks. When statutes or guidelines change, the version moves up and the rules are realigned.",
"심의 의결서": "Committee resolution",
"심의안건서": "agenda",
"쓰는 곳": "Used for",
"아래 기관·자료는 모두 지어낸 것이고, 스킬이 무엇을 잡는지 보이려고 일부러 틀린 곳을 넣었습니다.": "The agencies and data below are invented, with deliberate mistakes so you can see what the skills catch.",
"안전장치": "Safeguards",
"어떤 도구가 언제 무엇을 했는지 로그로 남고, 산출물은 품질 관문(records-qa-gate)을 거칩니다.": "Which tool did what and when is written to a log, and outputs pass through a quality gate (records-qa-gate).",
"업무": "Task",
"업체가 넘긴 목록과 이미지 폴더를 표본으로 훑어봄": "Spot-check the vendor's list and image folder",
"에 입력 자료와 결과 엑셀이 있습니다. 결과는": " are the input data and result spreadsheets. The results can be rebuilt with",
"엑셀 피벗과 눈 대조를, 시트 한 장으로": "Excel pivots and eyeball checks, in a single sheet",
"여섯 가지 업무 장면, 실제 결과 파일 그대로": "Six work scenes, with the actual result files",
"연간 이관·폐기 계획서(A4 .doc)": "annual transfer and disposal plan (A4 .doc)",
"연도별 처분 도래 건수": "Items due for disposition by year",
"연도별 추이": "Yearly trends",
"영구": "Permanent",
"영구 150행 12.5%": "Permanent 150 rows 12.5%",
"영역을 고르거나 하고 싶은 일을 검색하세요.": "Pick an area, or search for the task you have in mind.",
"영역을 고르거나 하고 싶은 일을 검색하세요. 새로 표시는 v2.14~2.21에서 더하거나 넓힌 것입니다.": "Pick an area, or search for the task you have in mind. Items marked <b>new</b> were added or broadened in v2.14–2.21.",
"예: 근로자 명부": "e.g. employee register",
"예방조치·행정박물 응급조치·일괄등록·청사 이전 등": "Preventive measures, artefact emergency treatment, batch registration, office moves and more",
"예제": "Examples",
"올해·내년·5년 내 도래하는 이관·폐기·보존 만료": "transfer, disposal and retention expiry falling due this year, next year and within five",
"와": "and",
"왼쪽부터 생산·등록 16 · 이관·인수 6 · 보존 10 · 공개·활용 3 · 평가·폐기 4 · 새 유형 3 · 기관평가 3": "From left: create and register 16 · transfer and accession 6 · preserve 10 · access and use 3 · appraise and dispose 4 · new types 3 · agency assessment 3",
"원본·보존 폴더에 쓰기를 막고, 결과는 언제나 새 파일로 씁니다. 차 있는 산출 폴더는 덮어쓰지 않습니다.": "Writes to originals and preservation folders are blocked, and results always go to new files. An output folder that already has content is never overwritten.",
"원본은 읽기만": "Originals are read-only",
"원안 vs 권고 · 법정 최소 대조(A4)": "Original vs recommendation · statutory minimum comparison (A4)",
"위 설치 명령 두 줄을 Claude Code에 입력하고 설치 범위는": "Enter the two install lines above in Claude Code, and set the install scope to",
"을 내고": ", downloading a",
"을 작업 폴더에 복사합니다.": " into the working folder.",
"을 한 장에 담는": " on one page —",
"의": "from",
"의결 결과 → 생산부서 통보(A4)": "Decision results → notice to the producing team (A4)",
"의무": "Mandatory",
"이관": "Transfer",
"이관 기한 계산 — 현행·2027. 1. 1. 시행 규정(기산일부터 1년), 비치기록물 연장 신청 기한, 영구 이관 연도, 별지 제1호의2 연장 목록, 암호화 기록물 목록": "Transfer deadlines — current rules and those effective 1 January 2027 (one year from the start date), extension deadlines for on-site records, the permanent-transfer year, the Schedule 1-2 extension list, encrypted-record lists",
"이관 목록과 상자·파일을 눈으로 대조": "Compare the transfer list against boxes and files by eye",
"이관 목록과 파일·상자 대조, 통합(전자+비전자) 이관 붙임 후보": "Compare the transfer list against files and boxes, and find candidates for a combined electronic and physical transfer",
"이관·인수": "Transfer · accession",
"이관·인수 6": "Transfer · accession 6",
"이라 기관 기준표가 더 길면 그대로 두고, 짧을 때만 늘립니다. 폐기·이관 집행과 심의회 의결은 언제나 담당자가 합니다.": ": where the agency's table is longer it stays, and it is only lengthened when shorter. Carrying out disposal or transfer and the committee's decisions always rest with the officer.",
"이어서 보기": "Show the rest",
"인계인수·처분 사전점검": "Accession and disposal pre-check",
"인수·기증 폴더 첫 진단 — 포맷 분포·중복·위험 파일": "A first diagnosis of an accession or donation folder — format mix, duplicates, risky files",
"일괄 판정": "Batch decisions",
"일괄 판정 예시 고르기": "Choose a batch example",
"일괄등록 규격의 오류 문구 그대로 전수 점검, 빠진 이미지 번호까지": "Full check against the batch-registration spec wording, down to missing image numbers",
"입니다.": ".",
"입력 폴더 하나로 서식 1~11을 채우고 통보 전 확인 목록까지": "One input folder fills forms 1–11, with a pre-send checklist",
"자개 장식 목재 현판 → 염색 직물 제복(48시간까지 18시간) → 곰팡이 액자(전문가 상의) → 도자기 → 금속 순서, 상태조사표·체크리스트·키트": "Lacquered wooden plaque → dyed textile uniform (18 of the 48 hours left) → mouldy framed piece (consult a specialist) → ceramics → metal, with a condition survey sheet, checklist and kit",
"자료 출처": "Sources",
"자세한 그림 안내:": "Illustrated walkthrough:",
"자주 묻는 질문": "Frequently asked questions",
"작업 폴더 준비": "Prepare the working folder",
"잠금은 세 겹, 결정은 사람에게": "Three layers of lock, and the decision stays with people",
"재난": "Disaster",
"재난상황 기록": "Disaster situation records",
"재책정 권고·사유·결재란": "re-appraisal recommendation, reasons and approval line",
"저장소": "In the repository",
"저장소는 공개": "The repository is public",
"적용 조문과 권고 처분": "applicable provisions and a recommended disposition",
"전 스킬, 2027. 1. 1. 시행 이관 기한": "All skills; the transfer deadline effective 1 January 2027",
"전체 45": "All 45",
"점검과 서식은 스크립트가,": "The script does the checking and the forms;",
"점검과 서식은 스크립트가, 판단과 제출은 담당자가.": "The script does the checking and the forms; <b>the officer makes the call and submits.</b>",
"정리 기간 등록정보와 실물 점검표 대조(시행규칙 제14조)": "Compare the transfer-period registration data with the physical checklist (Enforcement Rule art. 14)",
"정보공개 결정·연장·이의신청 기한(공휴일 반영), 처리대장·이의신청대장·운영실태(별지 4·11·12)·별표 수수료 계산": "Information-disclosure decision, extension and objection deadlines (public holidays applied); processing and objection registers; operation status (Schedules 4, 11, 12); fee calculation",
"정수점검·상태검사 주기, 별지 제7호서식 작업지, 복원처리 계획(심화·예방·응급, 탈산 대상) — NAK 25, 첫 상태검사 우선순위·해충 트랩 판정·취약 종이기록물 예방조치(간지·보호 폴더·편철 개선)": "Stock-check and condition-check cycles, the Schedule 7 work sheet, restoration plans (in-depth, preventive, emergency; deacidification targets) — NAK 25, plus first condition-check priorities, pest-trap decisions and preventive measures for fragile paper (interleaving, protective folders, better filing)",
"제8조(접속기록의 보관 및 점검)": "Article 8 (retention and inspection of access logs)",
"제목으로 공통업무 단위과제·보존기간 후보": "Common-task and retention candidates from the title",
"제품군": "Products",
"제품군 · 47": "Products · 47",
"조회 예시 고르기": "Choose a lookup example",
"졸업대장 건명·전자 등록, 학교폭력 단위과제 흩어짐, 동의서 파기, 건명 속 학생 이름 — 관인은 승계학교가 아니라 교육(지원)청 기록관으로": "Graduation-register titles registered electronically, school-violence items scattered across tasks, consent forms destroyed, student names inside titles — and the official seal goes to the education office's records centre, not the successor school",
"종": "",
"주민등록번호·전화번호 등 개인정보 후보와 부분공개용 가림 목록": "Personal-data candidates such as resident and phone numbers, with a redaction list for partial disclosure",
"준영구": "Semi-permanent",
"준영구 80행 6.7%": "Semi-permanent 80 rows 6.7%",
"준칙 PDF를 펴 놓고 과제마다 찾아봄": "Open the rule PDF and look up each business task",
"지금 화면의 조건 그대로 — 교차표·추이(CSV)와 통보서·재책정·사전점검·감사 점검표(A4 .doc)를": "With the conditions on screen as they are — the cross-tab and trends (CSV) plus the notice, re-appraisal, pre-check and audit checklists (A4 .doc) bundled into",
"지금 화면의 조건 그대로 — 교차표·추이(CSV)와 통보서·재책정·사전점검·감사 점검표(A4 .doc)를 파일 일곱 개로 묶어 한 번에. 압축하지 않고(store) 파일 이름을 UTF-8로 적어 한글이 깨지지 않으며, 모두 이 브라우저 안에서 만들어 서버로 보내지 않습니다.": "With the conditions on screen as they are — the cross-tab and trends (CSV) plus the notice, re-appraisal, pre-check and audit checklists (A4 .doc) bundled into <b>seven files</b> in one go. Nothing is compressed (stored) and filenames are written in UTF-8 so Korean does not break; everything is produced inside this browser and nothing is sent.",
"지금까지": "Until now",
"쪽 안 이동": "Page navigation",
"차단되면 정상": "blocked, that is correct",
"처리 이력이 남음": "Every action is logged",
"처분 결과 통보서": "Disposition-result notice",
"처분·감사 통합 패키지(.zip)": "Disposition and audit bundle (.zip)",
"처음 시작하기": "Getting started",
"처음 시작하기 문서": "Getting-started document",
"철 · 만료 목록 .doc·CSV": "files · expiry list .doc and CSV",
"청사 이전 이송 계획": "Office-move transfer plan",
"청사 이전·문서고 이전 — 보유현황 통계, 보존기간 확인, 평가·폐기 후보, 관리번호·레이블, 이송 박스·배가표, 추진상황 점검표 — 국가기록원 청사 이전 매뉴얼": "Office and stack-room moves — holdings statistics, retention checks, appraisal and disposal candidates, control numbers and labels, transfer boxes and shelving plans, progress checklists — National Archives office-move manual",
"초대나 로그인 없이 받을 수 있습니다. 기관 방화벽이 막으면": "You can get it with no invitation or sign-in. If an agency firewall blocks it, run",
"최소선": "floor",
"최종 갱신": "Last updated",
"최종 의결서(A4 .doc)": "final resolution (A4 .doc)",
"취약 종이기록물 예방조치": "Preventive measures for fragile paper records",
"침수 현장에서 무엇부터 할지 매뉴얼을 뒤짐": "Flip through the manual for what to do first at a flooded site",
"타임라인 · 단위과제": "timeline · business tasks",
"탭": "tab",
"탭 13개 — 지금 보고 있는 탭의 주소를 그대로 보낼 수 있습니다.": "<b>13 tabs</b> — you can send the address of the tab you are looking at.",
"탭. 아래 버튼을 누르면 MCP 서버와 같은 코드가 돌려주는 답을 그대로 펼칩니다. 설치 없이, 서버 호출 없이 이 페이지 안에서 돕니다.": " tab. Press the buttons below and the same code the MCP server runs unfolds its answers here. No install, no server call — it all runs inside this page.",
"통합 패키지": "Bundle",
"파일 2개를 기록 패키지로, 고친 계획은 '개정'으로 이어진 새 패키지 — 게시용 목록·OAI-PMH·Atom·schema.org·맥락 지도에는 공개 2건만(부분공개 계약 제외)": "Two files become a record package; the revised plan becomes a new package linked as a revision — the publishing list, OAI-PMH, Atom, schema.org and context map carry only the two public records (the partially public contract is excluded)",
"파일 일곱 개": "seven files",
"판단과 제출은 담당자가.": "the officer makes the call and submits.",
"판정 예시 고르기": "Choose a decision example",
"평가·폐기": "Appraise · dispose",
"평가·폐기 4": "Appraise · dispose 4",
"평가심의 요약 리포트(A4 .doc)": "appraisal summary report (A4 .doc)",
"폐기": "Dispose",
"폐기·공개·제출은 사람이": "Disposal, disclosure and submission are human",
"포트폴리오": "Portfolio",
"표본 묶음 고르기": "Choose a sample set",
"표시는 v2.14~2.21에서 더하거나 넓힌 것입니다.": " marks items added or broadened in v2.14–2.21.",
"표준·지침·매뉴얼 메뉴(지침 18·매뉴얼 12·규격서식 5)": "Standards, guidelines and manuals menu (18 guidelines, 12 manuals, 5 form specs)",
"플러그인 설치": "Install the plugin",
"플러그인으로": "With the plugin",
"필수기록물 필수성 평가표(기능성·고유성·증거성), 보호기간 점검, 관리목록표, 복본·분산(10km) 점검, 10월 31일 검토 기한, 재난 뒤 피해 평가·업무복구 순서 — NAK 2-2": "Essential-records assessment (function, uniqueness, evidentiality), protection-period checks, control lists, duplicate and 10 km dispersal checks, the 31 October review deadline, post-disaster damage assessment and recovery order — NAK 2-2",
"하고": " —",
"학교기록물 — 졸업대장·시험기록물·학교폭력·보건·급식·동의서 사안별 관리, 이관 시기(기산일부터 2년·전자 1년·연장 10년), 건명 개인정보, 문서고 대장, 폐교 인계 계획 — 2025년 학교기록물 관리 지침": "School records — graduation registers, exam records, school violence, health, meals and consent forms handled by case; transfer timing (two years from the start date, one for electronic, ten-year extension); personal data in titles; stack-room registers; closure handover plans — 2025 School Records Management Guidelines",
"학교기록물 점검·폐교 인계": "School records check and closed-school handover",
"한시·폐지·통합·전환 기관 인계인수 — 관리 주체, 유형별 이관목록, 인계인수서, 체크리스트, 3개월 통보 기한 — NAK 15, 통폐합 기관 기록관리표 통합 초안(단위과제비교표·문제유형)": "Handover for temporary, abolished, merged or converted agencies — responsible body, transfer lists by type, handover documents, checklist, three-month notification deadline — NAK 15, plus a draft merged records table for merged agencies (task comparison, problem types)",
"해마다 이관·폐기·보류가 몇 철씩 몰리는지 건수·비율로 비교": "how many files pile up for transfer, disposal or hold each year, by count and share",
"행 · 법정 최소": "rows · statutory minimum",
"행 · 보존기간 칩 7종 · 검색 결과 CSV(UTF-8 BOM) · 외부 전송 0건": "rows · seven retention chips · CSV results (UTF-8 BOM) · zero external requests",
"행(28개 법령) · 도구": "rows (28 statutes) · tools",
"행정박물 기본정보 11항목·유형 7·재질 13종·이관 기한(별표 4·5)": "Eleven basic fields for administrative artefacts, seven types, thirteen materials, transfer deadlines (Schedules 4 and 5)",
"행정정보 데이터세트 A·B①~④·C 유형 후보, 선정 협의 서식": "Administrative dataset candidates by type A, B①–④ and C, with selection-consultation forms",
"행정정보DB구축 일괄등록 점검": "Batch-registration check for an administrative DB build",
"회의록 구성 요소 8가지, 시청각 생산정보, 사진 등록대상 선정(연사 대표·노출·흑백 변환·저해상도) — 시청각기록물 관리지침 2024": "The eight elements of minutes, audiovisual production data, and selecting photographs for registration (representative frames, exposure, black-and-white conversion, low resolution) — Audiovisual Records Management Guidelines 2024",
"NARA 사례 검색 ↗": "Search NARA cases ↗",
"기록물평가심의회": "Appraisal committee",
"처분 일정": "Disposition schedule",
"보존기간 × 처분구분 교차 매트릭스": "Retention × disposition cross matrix",
"보존기간 분포": "Retention distribution",
"연간 이관·폐기": "Annual transfer · disposal",
"처분·감사 통합 패키지": "Disposition and audit bundle",
"처분·감사 통합 패키지 ZIP · 무압축(store)": "Disposition and audit bundle — ZIP · stored",
"통합 패키지 내려받기(.zip)": "Download the bundle (.zip)",
"단위과제 검색": "Business-task search",
"이 탭 링크 복사": "Copy this tab's link"
};
  /* 2026-12-11 — 기록관리 도구 크로스링크(푸터 4번째 열) */
  Object.assign(DICT, {
    "기록관리 도구": "Records tools",
    "archive-tools — 고문서 조사 MCP": "archive-tools — old-document research MCP",
    "korea-archive-mcp — 43채널 통합 검색": "korea-archive-mcp — 43-channel unified search",
    "세 하네스 구조도 — 도판 3장": "Architecture of the three harnesses — three plates",
    "전시장 218점 — 제품군 허브": "Gallery of 218 works — suite hub"
  });

  /* 2026-12-11 — 6번 탭(단위과제 검색) 정적 라벨·빈 상태 문구 */
  Object.assign(DICT, {
    "단위과제 1,329행 전체 검색 — “이 업무, 준칙에 있는 과제인가요?”": "Search all 1,329 business tasks — “is this task in the rules?”",
    "찾은 결과는 지금 고른 기관유형 · 생산연도 · 검색어 · 보존기간 · 처분구분 그대로 결재·공유용 A4 1장 브리핑(.doc, 한국어/English)으로 내려받습니다 — 결재란과 법령 근거까지 한 장에 담고, 서버로 보내는 바이트는 0입니다.": "Download the result exactly as filtered — <b>agency type · production year · keyword · retention period · disposition</b> — as a <b>one-page A4 briefing for approval (.doc, Korean/English)</b>, approval line and legal basis on one sheet, with zero bytes sent to a server.",
    "키워드 — 과제명 · 업무설명 · 비고(보존기간 책정사유·기록물유형)": "Keyword — task name · description · note (reason for the period · record type)",
    "기관유형": "Agency type",
    "처분구분": "Disposition",
    "전체": "All",
    "전체 6종": "All 6 types",
    "전체 1,329": "All 1,329",
    "결재·공유용 A4 1장 브리핑 — 지금 조건 그대로": "One-page A4 briefing for approval — exactly as filtered",
    "브라우저 안에서 찾고 만듭니다 — 서버로 보내는 바이트 0": "Searched and built inside the browser — zero bytes sent to a server",
    "맞는 과제가 없습니다 — 다른 낱말로 찾거나 보존기간 칩을 ‘전체’로 두세요.": "No matching task — try another word, or set the retention chip to “All”.",
    "지금 조건에 맞는 행이 없습니다 — 조건을 풀면 분포가 다시 나옵니다.": "No rows match the current filters — clear them and the distribution returns.",
    "기관명": "Agency name",
    "보존기간 분포 —": "Retention distribution —"
  });

  var RULES = [["^(.+?) — 심의 대상으로 고르기$", "g", "$1 — select for appraisal"], ["^(.+?) 지우기$", "g", "Remove $1"], ["^(\\d+)년$", "g", "$1 years"], ["^(\\d+)건$", "g", "$1 items"], ["^(\\d+)행$", "g", "$1 rows"], ["^전체 ([\\d,]+)행$", "g", "all $1 rows"], ["^([\\d,]+)행 / 전체 ([\\d,]+)행$", "g", "$1 of $2 rows"]];
  var TITLE_EN = "records-skills — retention rules and disposition, checked thirteen ways";
  var SITE_CSS = "\nhtml[lang=\"en\"] .mtx thead th{font-size:12px}\nhtml[lang=\"en\"] .mtx tbody th,html[lang=\"en\"] .mtx tfoot th{white-space:nowrap}\nhtml[lang=\"en\"] .mcell{min-width:44px}\n";

  var KO = /[\uac00-\ud7af]/;
  var script = document.currentScript || document.querySelector('script[src*="i18n.js"]');
  var theme = (script && script.dataset && script.dataset.theme) || 'dark';
  var useBlocks = !(script && script.dataset && script.dataset.blocks === 'off');
  // Server-rendered React (Next.js) hydrates on load; touching the DOM before that
  // makes React throw removeChild errors. Sites set data-when="load" to translate after it.
  var whenLoad = !!(script && script.dataset && script.dataset.when === 'load') || window.__I18N_WHEN__ === 'load';

  var params;
  try { params = new URLSearchParams(location.search); } catch (e) { params = null; }

  /* ── 접속 환경 자동 언어 (2026-12-08) ──────────────────────────────────────
     우선순위: ① ?lang=ko|en  ② KO|EN 을 직접 눌러 저장한 localStorage  ③ 자동 판별.
     시간대가 Asia/Seoul 이거나 브라우저 언어가 ko* 이면 한국어, 그 외(해외 시간대 +
     비한국어 브라우저)면 영어. 외부 네트워크 요청 없음 — Intl·localStorage 만 쓴다. */
  var LKEY = 'ls-lang:' + (location.pathname.split('/')[1] || 'root');
  var qLang = '', savedLang = '';
  try { qLang = String((params && params.get('lang')) || '').toLowerCase(); } catch (e) { qLang = ''; }
  try { savedLang = String(localStorage.getItem(LKEY) || '').toLowerCase(); } catch (e) { savedLang = ''; }

  function autoLang() {
    try {
      var tz = '';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
      var nl = ((navigator.languages && navigator.languages[0]) || navigator.language || '').toLowerCase();
      if (tz === 'Asia/Seoul' || nl.indexOf('ko') === 0) return 'ko';
    } catch (e) { /* noop */ }
    return 'en';
  }

  var LANG = (qLang === 'ko' || qLang === 'en') ? qLang
           : (savedLang === 'ko' || savedLang === 'en') ? savedLang
           : autoLang();
  var isEN = LANG === 'en';

  /* 자동으로 정한 언어도 주소에 반영한다 — 일부 앱 스크립트가 ?lang= 을 직접 읽어
     데이터 라벨·영문 스냅샷을 고르기 때문(예: regional-balance-finder·semi-dashboard).
     방문 기록을 늘리지 않도록 replaceState 로만 바꾼다. */
  if (!qLang) {
    try {
      var u0 = new URL(location.href);
      u0.searchParams.set('lang', LANG);
      history.replaceState(null, '', u0.pathname + (u0.search || '') + u0.hash);
    } catch (e) { /* noop */ }
  }

  /* KO|EN 을 직접 누르면 그 선택을 저장한다 — 해외에서도 한국어로 고정되고 다음 방문에도 유지된다 */
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('.ls a[lang], #lang-switch a[lang]') : null;
    if (!a) return;
    var v = String(a.getAttribute('hreflang') || a.getAttribute('lang') || '').toLowerCase();
    if (v !== 'ko' && v !== 'en') return;
    try { localStorage.setItem(LKEY, v); } catch (e) { /* noop */ }
  }, true);

  function norm(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }
  function lookup(s) {
    var k = norm(s);
    if (!k || !KO.test(k)) return null;
    return Object.prototype.hasOwnProperty.call(DICT, k) ? DICT[k] : null;
  }

  /* Dynamic strings (counts, dates) — a short ordered rule list per site. */
  function ruleify(s) {
    if (!KO.test(s)) return null;
    var out = s;
    for (var i = 0; i < RULES.length; i++) {
      try { out = out.replace(new RegExp(RULES[i][0], RULES[i][1] || 'g'), RULES[i][2]); } catch (e) {}
    }
    return KO.test(out) || out === s ? null : out;
  }

  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'aria-description'];

  function applyAttrs(root) {
    var els = root.querySelectorAll('[placeholder],[aria-label],[title],[alt],[aria-description]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], a, v, t;
      for (var j = 0; j < ATTRS.length; j++) {
        a = ATTRS[j]; v = el.getAttribute(a);
        if (!v || !KO.test(v)) continue;
        t = lookup(v) || ruleify(v);
        if (t != null) el.setAttribute(a, t);
      }
    }
  }

  function applyTextNodes(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var jobs = [], n, t, r;
    while ((n = walker.nextNode())) {
      if (!n.nodeValue || !KO.test(n.nodeValue)) continue;
      t = lookup(n.nodeValue);
      if (t != null) { jobs.push([n, t, 1]); continue; }
      r = ruleify(n.nodeValue);
      if (r != null) jobs.push([n, r, 0]);
    }
    for (var i = 0; i < jobs.length; i++) {
      if (!jobs[i][2]) { jobs[i][0].nodeValue = jobs[i][1]; continue; }
      var raw = jobs[i][0].nodeValue;
      var lead = (raw.match(/^\s*/) || [''])[0];
      var trail = (raw.match(/\s*$/) || [''])[0];
      jobs[i][0].nodeValue = lead + jobs[i][1] + trail;
    }
  }

  /* Block pass: a paragraph whose Korean text is split by inline markup (<b>, <br>, <em>)
     is matched as a whole against the dictionary. Interactive or media descendants are
     never replaced, so links, buttons, images and players keep working. */
  var BLOCK_SEL = 'h1,h2,h3,h4,h5,h6,p,li,td,th,summary,figcaption,dt,dd,blockquote,caption,label,span,div,strong,em,b,small';
  var GUARD = 'a,button,input,select,textarea,img,svg,video,iframe,audio,[role="button"],[onclick]';

  function applyBlocks(root) {
    var els = root.querySelectorAll(BLOCK_SEL), i, el, t;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (el.children.length === 0) continue;
      if (!KO.test(el.textContent)) continue;
      t = lookup(el.innerText) || lookup(el.textContent) || ruleify(el.innerText);
      if (t == null) continue;
      // A block that contains links or buttons is replaced only when the EN edition
      // carries its own <a> markup (interactive parts would otherwise be lost).
      if (el.querySelector(GUARD) && t.indexOf('<a ') === -1) continue;
      el.innerHTML = t;
    }
  }

  /* 다른 기록관리 도구로 갈 때도 언어를 들고 간다 — data-xl 이 있는 링크의 ?lang= */
  function applyLinks() {
    var links = document.querySelectorAll('a[data-xl]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      try {
        var u = new URL(a.getAttribute('data-xl'), location.href);
        u.searchParams.set('lang', isEN ? 'en' : 'ko');
        a.setAttribute('href', u.href);
      } catch (e) { /* noop */ }
    }
  }

  function applyAll() {
    if (useBlocks) applyBlocks(document.body);
    applyTextNodes(document.body);
    applyAttrs(document.body);
    applyLinks();
    if (TITLE_EN && document.title !== TITLE_EN) document.title = TITLE_EN;
    document.documentElement.lang = 'en';
  }

  // ── Toggle pill ────────────────────────────────────────────────────────────
  var CSS = '' +
    '#lang-switch{position:fixed;left:12px;bottom:12px;z-index:2147483000;display:flex;align-items:center;' +
    'gap:2px;padding:3px;border-radius:999px;border:1px solid var(--ls-line);background:var(--ls-bg);' +
    '-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 22px rgba(0,0,0,.28);' +
    'font:700 12px/1 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;' +
    'letter-spacing:.04em}' +
    '#lang-switch .ls-sep{width:1px;height:16px;background:var(--ls-line)}' +
    '#lang-switch a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;height:44px;' +
    'border-radius:999px;color:var(--ls-dim);text-decoration:none;transition:background-color .18s,color .18s}' +
    '#lang-switch a:hover{color:var(--ls-ink);background:var(--ls-hover)}' +
    '#lang-switch a:focus-visible{outline:2px solid var(--ls-focus);outline-offset:2px}' +
    '#lang-switch a[aria-current="true"]{background:var(--ls-on);color:var(--ls-onink)}' +
    '#lang-switch[data-theme="dark"]{--ls-bg:rgba(16,20,30,.82);--ls-line:rgba(255,255,255,.18);--ls-ink:#f8fafc;' +
    '--ls-dim:#c8d1e0;--ls-hover:rgba(255,255,255,.10);--ls-on:#e2e8f0;--ls-onink:#0b1220;--ls-focus:#7dd3fc}' +
    '#lang-switch[data-theme="light"]{--ls-bg:rgba(255,255,255,.88);--ls-line:rgba(15,23,42,.16);--ls-ink:#0f172a;' +
    '--ls-dim:#3f4a5c;--ls-hover:rgba(15,23,42,.06);--ls-on:#0f172a;--ls-onink:#ffffff;--ls-focus:#0ea5e9}' +
    '@media print{#lang-switch{display:none}}';

  function hrefFor(lang) {
    var u;
    try { u = new URL(location.href); } catch (e) { return lang === 'en' ? '?lang=en' : '?'; }
    /* KO 도 ?lang=ko 로 남긴다 — 해외 접속자가 링크를 복사·북마크해도 한국어로 고정된다 */
    u.searchParams.set('lang', lang === 'en' ? 'en' : 'ko');
    return u.pathname + (u.search || '') + u.hash;
  }

  function buildToggle() {
    if (document.getElementById('lang-switch')) return;
    var st = document.createElement('style');
    st.textContent = CSS + SITE_CSS;
    document.head.appendChild(st);
    var box = document.createElement('div');
    box.id = 'lang-switch';
    box.setAttribute('data-theme', theme);
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Language / 언어');
    box.innerHTML =
      '<a href="' + hrefFor('ko').replace(/"/g, '%22') + '" lang="ko" hreflang="ko"' + (isEN ? '' : ' aria-current="true"') + '>KO</a>' +
      '<span class="ls-sep" aria-hidden="true"></span>' +
      '<a href="' + hrefFor('en').replace(/"/g, '%22') + '" lang="en" hreflang="en"' + (isEN ? ' aria-current="true"' : '') + '>EN</a>';
    document.body.appendChild(box);
  }

  function start() {
    buildToggle();
    if (!isEN) return;
    applyAll();
    // dynamic content (React views, hub-nav, tab panels) — re-apply as it appears
    var pending = false;
    var obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; applyAll(); }, 60);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function boot() {
    var delay = (script && script.dataset && script.dataset.delay) || window.__I18N_DELAY__ || 0;
    if (whenLoad) setTimeout(start, Number(delay) || 150);
    else start();
  }
  if (document.readyState === 'complete') boot();
  else if (whenLoad) window.addEventListener('load', boot);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
