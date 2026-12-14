import type { Metadata } from 'next';
import { loadReputation } from '@/lib/reputation';
import ReputationReport, { ReputationPending } from '@/components/reports/ReputationReport';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '우체국 평판 분석' };

// 구글 뉴스·언론사 RSS·정책브리핑 보도자료의 우체국 언급 기사 → 월간 평판 리포트 (앱 리뷰·금감원 데이터 미사용)
export default function Page() {
  const rep = loadReputation();
  return <div className="fi-page">{rep ? <ReputationReport data={rep} /> : <ReputationPending />}</div>;
}
