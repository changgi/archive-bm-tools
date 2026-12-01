export const metadata = {
  title: 'archive-bm-tools MCP — 법정 보존기간·이관 일정 기록관리 커넥터',
  description: '공공기관 기록관리 담당자를 위한 원격 MCP 서버 — 법정 보존기간 10,084건 · 위임 추적 11,805행 · 2027 개정 이관 일정 계산 · 기록관리 스킬 45종',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body style={{ margin: 0, background: '#0d1117', color: '#e6edf3', fontFamily: 'system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif' }}>
        {children}
      </body>
    </html>
  );
}
