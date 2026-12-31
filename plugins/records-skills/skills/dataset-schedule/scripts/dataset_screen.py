#!/usr/bin/env python3
"""행정정보 데이터세트 관리대상 선정(A·B·C 유형) 초안: 기관 정보시스템 목록으로 유형 후보와 근거를 달고
「데이터세트 관리대상 선정 협의 서식」 칸 순서로 채운다. 유형 확정은 기록관·관할 영구기록물관리기관 협의로 한다.

사용:  python dataset_screen.py 시스템목록.xlsx --org 기관명 -o 산출/데이터세트_관리대상_선정.xlsx
목록 열(머리글 이름으로 찾음): 시스템명, 시스템개요, 데이터세트내용(생성되는 데이터세트 내용), 부서명, 담당자, 연락처,
       DB저장(예/아니오), 연계표출(예/아니오: 다른 시스템 데이터를 보여 주기만 함), 자체생성(예/아니오: 연계 데이터로 통계 등 별도 생성),
       다른법률(근거 법률명 — 공공기록물법 아닌 다른 법률에 기록관리 특별 규정), 선정유형(이미 정한 값, 있으면 그대로 두고 점검만)
근거:  「2026년 기록물관리 지침」 제2장 5. 행정정보 데이터세트·제3장 제2절(행정정보 데이터세트의 기록관리 기준):
         A 관리대상 — 업무 관련 데이터세트를 생산·보유·활용하는 정보시스템 → 관리기준표 작성
         B 관리제외(데이터세트 기록관리 미대상) — ① DB에 업무내역이 저장되지 않는 단순 중계(공지메일·문자·웹하드)
            ② ICT 운영 기술 시스템(자료전송·화상회의 중계·침입탐지·IP관리) ③ 연계 데이터 표출만(별도 생성 데이터세트가 있으면 A)
            ④ 공공기록물법이 아닌 다른 법률에 특별 규정 — 제외사유 검토 대상
         C 관리제외(별도 기록관리 방안 적용) — 업무관리·기록관리시스템(RMS/AMS)·기관 대표 홈페이지 등.
            다만 업무 데이터세트가 기록관리체계에서 누락되면 A로 포함 가능(예: 홈페이지 ○○게시판)
         B·C는 '선정 제외 사유'를 반드시 구체적으로 적는다. 협의 서식 칸: 연번·기관명(부서명)·담당(이름·연락처)·
         시스템 명세(시스템명·시스템 개요·생성되는 데이터세트 내용)·선정유형(A,B,C)·선정 제외 사유·비고.
       시행령 제34조의3, NAK 35:2020(v1.0). 국가기록원 관할기관은 '행정정보 데이터세트 종합관리시스템'(www.darm.go.kr, 업무망)으로
       대상 선정·관리기준표·협의 — 중앙행정기관은 반드시 활용(지침 참고사항).
원칙:  후보와 근거만 단다. 유형 확정·변경(변경 시 사유 이력관리)은 기록관과 관할 영구기록물관리기관이 한다.
"""
import argparse
import os
import re
import sys
import zipfile

ALIAS = {"시스템명": ["시스템명", "정보시스템명", "시스템"], "개요": ["시스템개요", "시스템 개요", "개요", "주요기능"],
         "데이터": ["데이터세트내용", "생성되는 데이터세트 내용", "데이터세트 내용", "보유데이터"], "부서": ["부서명", "담당부서", "기관명(부서명)"],
         "담당자": ["담당자", "이름", "담당자명"], "연락처": ["연락처", "전화", "전화번호"], "db": ["DB저장", "DB 저장", "업무내역저장"],
         "표출": ["연계표출", "표출만", "연계표출만"], "생성": ["자체생성", "별도생성", "통계생성"], "법률": ["다른법률", "다른 법률", "특별규정법률"],
         "유형": ["선정유형", "선정 유형", "유형"], "사유": ["선정제외사유", "선정 제외 사유", "제외사유"]}
RELAY = r"메일발송|문자전송|문자발송|웹하드|알림톡|팩스|푸시|중계|메신저|쪽지|웹\s*메일|메일\s*시스템"
ICT = r"네트워크|NMS|TMS|트래픽|서버\s*관리|웹\s*필터링|자료전송|화상회의|차단|유해사이트|침입탐지|침입방지|IPS|IDS|IP관리|백신|방화벽|접근제어|NAC|DLP|로그관리|모니터링|패치|망연계|SSO|통합인증|보안"
RECORDS = r"업무관리시스템|온나라|전자문서\s*시스템|기록관리시스템|RMS|AMS|CAMS|전자결재|사내\s*포털|EIP"
WEB = r"홈페이지|누리집|모바일\s*앱|모바일앱|웹\s*사이트"
BOARD = r"게시판|민원|신청|접수|공모|예약"
YES = lambda v: str(v or "").strip().upper() in ("Y", "예", "O", "TRUE", "1", "있음")
NO = lambda v: str(v or "").strip().upper() in ("N", "아니오", "X", "FALSE", "0", "없음")


OLD_SHEETS = {".xls": "옛 엑셀(.xls)", ".xlsb": "엑셀 바이너리(.xlsb)", ".cell": "한셀(.cell)", ".ods": "ODS(.ods)"}


def note_other_sheets(a, skip=("out", "outdir"), known=()):
    """표는 첫 시트만 읽는다. 내용이 있는 시트가 더 있으면(부서별로 나눈 목록 등) 읽지 않았다고 알린다.
    known: 이 이름의 시트가 있으면 그것을 골라 읽는 스크립트(앞 단계 결과 파일)라 알리지 않는다."""
    for k, v in vars(a).items():
        for x in (v if isinstance(v, (list, tuple)) else [v]):
            if k in skip or not (isinstance(x, str) and x.lower().endswith((".xlsx", ".xlsm")) and os.path.isfile(x)):
                continue
            try:
                with zipfile.ZipFile(x) as z:
                    full = [n for n in z.namelist() if re.match(r"xl/worksheets/[^/]+\.xml$", n) and b"<row" in z.open(n).read(65536)]
                    names = re.findall(r'<sheet [^>]*?name="([^"]*)"', z.read("xl/workbook.xml").decode("utf-8", "replace"))
            except (OSError, KeyError, zipfile.BadZipFile):
                continue
            if len(full) > 1 and not set(known) & set(names):
                print(f"주의: {x} — 첫 시트 '{names[0] if names else ''}'만 읽었습니다. 내용이 있는 시트가 {len(full)}개입니다"
                      f"({', '.join(names[:8])}). 나머지는 점검하지 않았으니 한 시트로 합치거나 따로 저장해 돌리세요.", file=sys.stderr)


def refuse_old_sheet(a):
    """표 입력을 열기 전에 확인한다 — openpyxl 은 .xlsx(zip)만 읽는다. 아니면 입력 오류(2)로 까닭을 알린다.
    · .xls·.cell·.xlsb·.ods 확장자
    · 이름은 .xlsx 인데 zip 이 아님: 암호 건 엑셀(OLE 머리 D0CF11E0) 또는 문서보안(DRM)으로 잠긴 파일
    · 표를 .xlsx 로만 받는 스크립트에 .csv 등을 준 경우(openpyxl InvalidFileException)"""
    say = lambda x, why: (print(f"입력 오류: {x} — {why} "
                                "엑셀·한셀에서 '다른 이름으로 저장 → Excel 통합 문서(.xlsx)'로 저장해 그 파일을 주세요.", file=sys.stderr),
                          sys.exit(2))
    for k, v in vars(a).items():
        for x in (v if isinstance(v, (list, tuple)) else [v]):
            if not (isinstance(x, str) and os.path.isfile(x)):
                continue
            ext = os.path.splitext(x)[1].lower()
            if ext in OLD_SHEETS:
                say(x, f"{OLD_SHEETS[ext]} 파일은 읽지 못합니다.")
            if ext in (".xlsx", ".xlsm"):
                with open(x, "rb") as f:
                    head = f.read(8)
                if head[:4] != b"PK\x03\x04" and head:
                    say(x, "암호가 걸린 엑셀(또는 이름만 바꾼 옛 .xls)이라 열 수 없습니다. 암호를 풀고"
                        if head.startswith(b"\xd0\xcf\x11\xe0") else
                        "문서보안(DRM)으로 잠겼거나 .xlsx 가 아닌 파일이라 열 수 없습니다. DRM 을 해제하고")
    note_other_sheets(a)
    hook = sys.excepthook

    def _sheet_hook(t, e, tb):
        if t.__name__ == "InvalidFileException":  # openpyxl: 지원하지 않는 형식(.csv 등)
            print(f"입력 오류: 이 스크립트는 표를 .xlsx 로만 받습니다 — {e}", file=sys.stderr)
            sys.exit(2)
        hook(t, e, tb)
    sys.excepthook = _sheet_hook


def keep_text_cells(own_formulas=False):
    """openpyxl 은 '='로 시작하는 글자를 수식으로 저장한다. 기록물 제목 '=1+1 계산서'는 #NAME? 으로 깨지고,
    '=HYPERLINK(...)' 는 결과 파일을 연 사람이 누르는 링크가 된다(수식 주입). 저장 직전에 수식 칸을 글자로 되돌린다.
    own_formulas=True 인 스크립트는 자기가 만든 계산식(IF·AND·SUM·ROUND·ROUNDDOWN·ISNUMBER 와 칸 주소·사칙연산,
    따옴표 안 글자)만 수식으로 남긴다."""
    try:
        import openpyxl
    except ImportError:
        return
    if getattr(openpyxl.Workbook.save, "_text_cells", False):
        return
    ok_fn = {"IF", "AND", "SUM", "ROUND", "ROUNDDOWN", "ISNUMBER"}

    def ours(v):
        bare = re.sub(r'"[^"]*"', '""', v[1:])
        return (own_formulas and re.fullmatch(r"[A-Z0-9:+\-*/(),.<>=\s\"$%]*", bare) is not None
                and set(re.findall(r"([A-Z]+)\(", bare)) <= ok_fn)
    from openpyxl.reader.excel import ExcelReader
    read = ExcelReader.read

    def _read(self, *args, **kw):  # 불러온 통합문서에 원래 있던 수식은 그대로 둔다(사용자 서식의 합계 등)
        out = read(self, *args, **kw)
        if not getattr(self, "read_only", False):
            self.wb._own_formulas = {(ws.title, c.coordinate, c.value) for ws in self.wb.worksheets
                                     for c in list(getattr(ws, "_cells", {}).values()) if c.data_type == "f"}
        return out
    ExcelReader.read = _read
    save = openpyxl.Workbook.save

    def _save(self, *args, **kw):
        kept = getattr(self, "_own_formulas", set())
        for ws in self.worksheets:  # 실제로 있는 칸만 본다 — iter_rows 는 서식이 끝 행까지 뻗은 시트에서 100만 행을 훑는다
            for c in list(getattr(ws, "_cells", {}).values()):
                if (c.data_type == "f" and isinstance(c.value, str) and not ours(c.value)
                        and (ws.title, c.coordinate, c.value) not in kept):
                    c.data_type = "s"
        return save(self, *args, **kw)
    _save._text_cells = True
    openpyxl.Workbook.save = _save


def refuse_overwrite(a, out_attr="out"):
    """결과 경로(-o)가 입력으로 받은 파일과 같으면 입력 오류(2)로 멈춘다 — 원본은 읽기만 한다."""
    out = getattr(a, out_attr, None)
    if not isinstance(out, str) or not out:
        return
    o = os.path.normcase(os.path.realpath(out))  # 윈도는 대소문자 구별 없음
    for k, v in vars(a).items():
        if k == out_attr:
            continue
        for x in (v if isinstance(v, (list, tuple)) else [v]):
            if isinstance(x, str) and x and os.path.isfile(x) and os.path.normcase(os.path.realpath(x)) == o:
                print(f"입력 오류: 결과 파일(-o {out})이 입력 파일({x})과 같습니다 — 원본을 덮어쓰지 않습니다. 다른 이름을 주세요.", file=sys.stderr)
                raise SystemExit(2)


def suggest(x):
    """(유형, 세부, 근거, 확인할 것)"""
    blob = " ".join(x.get(k, "") for k in ("시스템명", "개요", "데이터"))
    head = " ".join(x.get(k, "") for k in ("시스템명", "개요"))  # 기술 시스템·중계 여부는 이름·개요로 본다(데이터 칸의 '사업모니터링' 등 오판 방지)
    if x.get("법률"):
        return "B", "④", f"다른 법률({x['법률']})에 기록관리 특별 규정", "그 법률 조항이 기록물 보존·폐기를 정하는지 확인(제외사유 검토 대상)"
    if re.search(RECORDS, head, re.I):
        return "C", "", "공공기록물법령의 별도 관리체계(전자기록생산·기록관리시스템)가 적용되는 시스템", "기관 업무 데이터세트가 기록관리체계에서 빠지는 것이 없는지 확인"
    if YES(x.get("표출")):
        if YES(x.get("생성")):
            return "A", "", "연계 데이터를 표출하지만 통계 등 데이터세트를 별도 생성·관리", ""
        return "B", "③", "다른 시스템에서 연계받은 데이터를 표출만 함", "원천 시스템이 A로 관리되는지 확인"
    if re.search(ICT, head, re.I):
        return "B", "②", "ICT 운영 등을 위한 기술적 시스템", "업무 데이터(예: 차단목록 선정 결과)가 쌓이는지 확인"
    if re.search(RELAY, head, re.I) or NO(x.get("db")):
        return "B", "①", "업무내역이 DB로 저장되지 않는 단순 중계 시스템", "발송 이력 등이 업무 기록으로 쓰이는지 확인"
    if re.search(WEB, head, re.I):
        if re.search(BOARD, x.get("시스템명", "")):
            return "A", "", "기관 대표 홈페이지의 게시판 등 업무 데이터세트가 기록관리체계에서 빠지는 경우 A로 포함(2026 지침 C유형 단서)", "그 게시판 데이터가 웹기록물 수집이나 RMS로 관리되는지 확인"
        return "C", "", "기관 대표 홈페이지·모바일 앱은 별도 관리체계(웹기록물)가 적용되는 시스템", "게시판·신청 등 업무 데이터세트가 기록관리체계에서 빠지면 그 부분만 A로 포함 검토"
    if x.get("데이터") or YES(x.get("db")):
        return "A", "", "업무와 관련하여 데이터세트를 생산·보유·활용", "관리기준표 작성(dataset_schedule.py)"
    return "", "", "판단 정보 부족", "시스템 개요·데이터세트 내용·DB 저장 여부를 채울 것"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("listing")
    ap.add_argument("--org", default="")
    ap.add_argument("-o", "--out", default="산출/데이터세트_관리대상_선정.xlsx")
    a = ap.parse_args()
    refuse_overwrite(a)
    keep_text_cells()
    refuse_old_sheet(a)
    import openpyxl
    from openpyxl.styles import Alignment, Font, PatternFill
    ws0 = openpyxl.load_workbook(a.listing, read_only=True, data_only=True).worksheets[0]
    rows = [["" if v is None else str(v).strip() for v in r] for r in ws0.iter_rows(values_only=True)]
    names = {n for v in ALIAS.values() for n in v}
    hi = next((i for i, r in enumerate(rows[:10]) if sum(c in names for c in r) >= 2), 0)
    head = rows[hi]
    idx = {k: head.index(n) for k, al in ALIAS.items() for n in al if n in head}
    items = [{k: (r[i] if i < len(r) else "") for k, i in idx.items()} for r in rows[hi + 1:] if any(r)]
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "선정 협의 서식"
    ws.append(["데이터세트 관리대상 선정 협의 서식(초안) — 「2026년 기록물관리 지침」 서식 칸 순서. 선정유형은 후보이며 협의로 확정"])
    ws.append(["연번", "기관명(부서명)", "담당 이름", "담당 연락처", "시스템명", "시스템 개요", "생성되는 데이터세트 내용", "선정유형(A, B, C)",
               "선정 제외 사유", "비고"])
    wn = wb.create_sheet("판단 근거")
    wn.append(["연번", "시스템명", "후보 유형", "세부", "근거", "확인할 것", "기존 값과 차이"])
    cnt = {"A": 0, "B": 0, "C": 0, "": 0}
    yellow = PatternFill("solid", fgColor="FFF2CC")
    for i, x in enumerate(items, 1):
        typ, sub, why, ask = suggest(x)
        given = x.get("유형", "").strip().upper()[:1]
        final = given if given in ("A", "B", "C") else typ
        reason = x.get("사유", "") or ("" if final == "A" or not final else f"{'B' + sub if final == 'B' and sub else final}: {why}")
        dept = " / ".join(v for v in (a.org, x.get("부서", "")) if v)
        ws.append([i, dept, x.get("담당자", ""), x.get("연락처", ""), x.get("시스템명", ""), x.get("개요", ""), x.get("데이터", ""), final, reason or "",
                   "후보(협의 전)" if final and not given else ("" if final else "판단 정보 부족")])
        r = ws.max_row
        if final in ("B", "C") and not x.get("사유"):
            ws.cell(r, 9).fill = yellow
        if not final:
            ws.cell(r, 8).fill = yellow
        diff = f"기존 '{given}' / 후보 '{typ}'" if given in ("A", "B", "C") and typ and given != typ else ""
        wn.append([i, x.get("시스템명", ""), typ, sub, why, ask, diff])
        cnt[final] = cnt.get(final, 0) + 1
    for c in ws[2]:
        c.font = Font(bold=True)
        c.alignment = Alignment(wrap_text=True, vertical="center")
    for col, wdt in zip("ABCDEFGHIJ", (5, 18, 8, 14, 18, 36, 36, 10, 40, 12)):
        ws.column_dimensions[col].width = wdt
    gd = wb.create_sheet("유형 기준")
    for line in (["유형", "세부", "형태", "비고"],
                 ["A 관리대상", "", "업무와 관련하여 생산·보유·활용할 목적으로 구축한 데이터세트를 가진 정보시스템", "관리기준표 작성"],
                 ["B 관리제외(데이터세트 기록관리 미대상)", "①", "업무내역이 DB로 저장되지 않는 단순 중계(공지메일발송·문자전송·웹하드 등)", "제외 사유"],
                 ["", "②", "ICT 운영 등을 위한 기술적 시스템(자료전송·화상회의 중계·침입탐지·IP관리 등)", "제외 사유"],
                 ["", "③", "타 시스템 연계 데이터를 표출만(연계 데이터로 통계 등 별도 생성하면 A)", "제외 사유"],
                 ["", "④", "공공기록물법이 아닌 '다른 법률'에 특별 규정", "제외 사유 검토 대상"],
                 ["C 관리제외(별도 기록관리 방안 적용)", "", "업무관리시스템·기록관리시스템(RMS/AMS)·기관 대표 홈페이지 등. 업무 데이터세트가 기록관리체계에서 누락되면 A 포함 가능(홈페이지 ○○게시판 등)", "제외 사유"],
                 ["근거", "", "「2026년 기록물관리 지침」 행정정보 데이터세트 관리대상 유형 구분, 시행령 제34조의3, NAK 35:2020", ""],
                 ["협의", "", "국가기록원 관할기관은 행정정보 데이터세트 종합관리시스템(www.darm.go.kr, 업무망) — 중앙행정기관 필수, 최초 협의요청은 공문 병행", ""]):
        gd.append(line)
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    wb.save(a.out)
    print(f"시스템 {len(items)}개 · A {cnt['A']} · B {cnt['B']} · C {cnt['C']} · 판단 정보 부족 {cnt['']} → {a.out}")
    print("B·C의 노란 칸(선정 제외 사유)은 구체적으로 고쳐 쓴 뒤 기록관 검토 → 관할 영구기록물관리기관 협의. A는 dataset_schedule.py로 관리기준표 초안.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
