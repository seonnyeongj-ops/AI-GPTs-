import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import DashboardLayout from '@/components/layout/DashboardLayout';
import HoverTip from '@/components/ui/HoverTip';
import './globals.css';
import './reports.css';
import './hub.css';
import './bi.css';
import './ds.css';

export const metadata: Metadata = {
  title: { default: 'Fin Intelligence', template: '%s · Fin Intelligence' },
  description: '우체국 평판 · 은행 앱 리뷰 · 금감원 데이터 · AI 보고서를 한 곳에서 보는 금융 인텔리전스 대시보드',
};
export const dynamic = 'force-dynamic';
export const preferredRegion = 'icn1';
export const viewport: Viewport = { themeColor: '#0c111d' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&display=swap" />
      </head>
      <body>
        <DashboardLayout>{children}</DashboardLayout>
        <HoverTip />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
