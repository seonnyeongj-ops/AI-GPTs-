import type { Metadata } from 'next';
import { loadFss } from '@/lib/fss';
import { loadFssMarket } from '@/lib/fss-market';
import { dart } from '@/lib/analytics';
import FinancialBI from '@/components/reports/FinancialBI';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '금감원 데이터 분석' };

export default async function Page() {
  const [fss, market] = await Promise.all([loadFss(), loadFssMarket()]);
  return <div className="fi-page"><FinancialBI fss={fss} dart={dart} market={market} /></div>;
}
