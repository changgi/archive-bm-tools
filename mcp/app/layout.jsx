import './globals.css';

export const metadata = {
  title: 'archive-bm-tools MCP — 법정 보존기간·이관 일정 기록관리 커넥터',
  description:
    '공공기관 기록관리 담당자를 위한 원격 MCP 서버 — 읽기 전용 도구 12종 · 법정 보존기간 10,084건 · 위임 추적 11,805행 · 2027 개정 이관 일정 계산 · 다건 일괄 판정',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0d1117',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
