import type { Metadata } from 'next';
import { summary, reviewContext } from '@/lib/analytics';
import SentimentDashboard from '@/components/reports/SentimentDashboard';
import { AbsaSection, DriverSection, IpaSection, GapSection, AlertSection, VersionSection, ResponseSection, CoocSection, TermSection, Methodology } from '@/components/reports/AnalysisSections';
import SectionNav from '@/components/layout/SectionNav';

export const metadata: Metadata = { title: '은행 앱 리뷰 분석' };

const NAV = [
  ['overview', '감성 비교'], ['absa', '강점·약점'], ['drivers', '핵심 동인'], ['ipa', 'IPA'], ['gap', '격차 분해'],
  ['alerts', '이슈 경보'], ['versions', '버전 코호트'], ['response', '응대 수준'], ['cooc', '동시 발생'], ['terms', '업무 용어'],
];

export default function Page() {
  const c = reviewContext();
  return (
    <div className="fi-page">
      <SectionNav items={NAV} />
      <div id="overview" className="fi-embed"><SentimentDashboard data={summary} /></div>
      <div className="bd fi-bd">
        <AbsaSection c={c} no="01" />
        <DriverSection c={c} no="02" />
        <IpaSection c={c} no="03" />
        <GapSection c={c} no="04" />
        <AlertSection c={c} no="05" />
        <VersionSection c={c} no="06" />
        <ResponseSection c={c} no="07" />
        <CoocSection c={c} no="08" />
        <TermSection c={c} no="09" />
        <Methodology c={c} />
      </div>
    </div>
  );
}
