import type { Metadata } from 'next';
import { ins } from '@/lib/analytics';
import AppReviewBI from '@/components/reports/AppReviewBI';

export const metadata: Metadata = { title: '은행 앱 리뷰 분석' };

export default function Page() {
  const { quotes, swot, ...d } = ins;
  return <div className="fi-page"><AppReviewBI d={d} /></div>;
}
