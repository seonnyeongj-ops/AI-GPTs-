import type { Metadata } from 'next';
import { getBrief } from '@/lib/gemini';
import { ins, dart, fmt, reviewContext, kst } from '@/lib/analytics';
import AiBriefing from '@/components/ai-insights/AiBriefing';
import ActionPlan from '@/components/ai-insights/ActionPlan';
import { ExecSummary, GapSection, SwotSection, RoadmapSection, QuotesSection, Methodology, Sec } from '@/components/reports/AnalysisSections';
import SectionNav from '@/components/layout/SectionNav';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'AI 보고서' };

export default async function Page() {
  const brief = await getBrief();
  const c = reviewContext();
  return (
    <div className="fi-page">
      <header className="fi-cover">
        <div>
          <p className="fi-kicker">우체국 금융 평판 · 경영 보고서</p>
          <h2>{c.lfLabel} 금융 인텔리전스 보고서</h2>
          <p className="fi-lead">고객 리뷰 {fmt(ins.totals.docs)}건 · 전자공시 {fmt(dart.totals.filings)}건 · 금감원 상품 공시를 결합한 AI 경영 브리핑과 실행 계획입니다.</p>
        </div>
        <dl className="fi-cover-meta">
          <div><dt>보고 기준</dt><dd>{c.lfLabel}</dd></div>
          <div><dt>작성</dt><dd>{brief.source === 'gemini' ? `Google Gemini (${brief.model})` : '규칙 기반 자동 분석'}</dd></div>
          <div><dt>데이터 수집</dt><dd>{kst(ins.collectedAt, false)}</dd></div>
        </dl>
      </header>
      <SectionNav items={[['brief', 'AI 브리핑'], ['actions', '실행 과제'], ['summary', '요약'], ['gap', '격차 분해'], ['swot', 'SWOT'], ['roadmap', '로드맵'], ['voc', '고객의 목소리']]} />
      <div id="brief"><AiBriefing brief={brief} /></div>
      <div className="bd fi-bd">
        <Sec no="A" id="actions" title="AI 권고 실행 과제" method={brief.source === 'gemini' ? 'Gemini 생성 · 근거 수치 검증' : '우선순위·경보 기반 자동 도출'}
          lead="담당 조직·기간·성과지표(KPI)를 함께 제시합니다. 수치는 분석 결과에서만 인용합니다.">
          <ActionPlan actions={brief.actions} />
        </Sec>
        <ExecSummary c={c} no="01" />
        <GapSection c={c} no="02" />
        <SwotSection c={c} no="03" />
        <RoadmapSection c={c} no="04" />
        <QuotesSection c={c} no="05" />
        <Methodology c={c} />
      </div>
    </div>
  );
}
