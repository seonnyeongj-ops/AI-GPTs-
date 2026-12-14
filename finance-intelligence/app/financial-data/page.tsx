import type { Metadata } from 'next';
import { loadFss } from '@/lib/fss';
import { dart } from '@/lib/analytics';
import FinancialBI from '@/components/reports/FinancialBI';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '금감원 데이터 분석' };

export default async function Page() {
  const fss = await loadFss();
  return <div className="fi-page"><FinancialBI fss={fss} dart={dart} /></div>;
}
