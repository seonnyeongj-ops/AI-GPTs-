import type { Metadata } from 'next';
import { loadReputation } from '@/lib/reputation';
import ReputationReport, { ReputationPending } from '@/components/reports/ReputationReport';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '우체국 평판 분석' };

// 네이버 뉴스·블로그·카페·지식iN 우체국 언급 문서 → 월간 평판 리포트 (앱 리뷰·금감원 데이터 미사용)
export default function Page() {
  const rep = loadReputation();
  return <div className="fi-page fi-embed">{rep ? <ReputationReport data={rep} /> : <ReputationPending />}</div>;
}
