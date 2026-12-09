import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import DashboardLayout from '@/components/layout/DashboardLayout';
import './globals.css';
import './reports.css';
import './hub.css';
import './bi.css';

export const metadata: Metadata = {
  title: { default: '금융 인텔리전스 HUB', template: '%s · 금융 인텔리전스 HUB' },
  description: '우체국 평판 · 은행 앱 리뷰 · 금감원 데이터 · AI 보고서를 한 곳에서 보는 금융 인텔리전스 대시보드',
};
export const dynamic = 'force-dynamic';
export const preferredRegion = 'icn1';
export const viewport: Viewport = { themeColor: '#0b1b33' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800&display=swap" />
      </head>
      <body>
        <DashboardLayout>{children}</DashboardLayout>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
