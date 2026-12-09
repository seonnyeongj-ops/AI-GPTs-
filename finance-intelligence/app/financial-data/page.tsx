import type { Metadata } from 'next';
import { loadFss } from '@/lib/fss';
import { dart, fmt, kst } from '@/lib/analytics';
import { RateSection, Sec, SoWhat } from '@/components/reports/AnalysisSections';
import Disclosure from '@/components/reports/Disclosure';
import KpiCard from '@/components/kpi/KpiCard';
import PageHero from '@/components/kpi/PageHero';
import SectionNav from '@/components/layout/SectionNav';
import { INST_COLORS } from '@/lib/analytics';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '금감원 데이터 분석' };

const BANK_ID: Record<string, string> = { 'KB국민': 'kb', '신한': 'shinhan', '하나': 'hana', '우리': 'woori', 'NH농협': 'nh' };
const TYPES = ['정기예금', '적금', '주택담보대출', '신용대출'];

export default async function Page() {
  const fss = await loadFss();
  const groups = [...dart.groups].sort((a: any, b: any) => b.riskIndex - a.riskIndex);
  const fin = dart.groups.filter((g: any) => g.fin);
  const bestRoe = [...fin].sort((a: any, b: any) => b.fin.roe - a.fin.roe)[0];
  const totalEvents = dart.groups.reduce((s: number, g: any) => s + (g.eventCounts.risk + g.eventCounts.rumor), 0);
  const byType = TYPES.map((t) => {
    const list = fss.ok ? fss.products.filter((p: any) => p.label === t && p.rate != null) : [];
    const lower = list[0]?.lowerBetter;
    const sorted = list.sort((a: any, b: any) => (lower ? a.rate - b.rate : b.rate - a.rate)).slice(0, 6);
    return { t, lower, sorted, n: list.length };
  });

  return (
    <div className="fi-page">
      <PageHero kicker="금융감독원 Open API · OpenDART" title="금리 경쟁력과 공시로 본 5대 금융그룹 리스크"
        lead={<>금융상품통합비교공시(실시간 조회)와 전자공시 {fmt(dart.totals.filings)}건(최근 12개월)을 분석했습니다. 우체국 예금·보험은 우정사업본부 소관으로 금감원 공시 대상이 아니어서 은행 간 비교 지표로 활용합니다.</>}
        meta={<><span className="fi-chip ok"><i className="dot ok" />금리 {fss.ok ? `공시 ${fss.dclsMonth} · 조회 ${kst(fss.fetchedAt)}` : '조회 실패'}</span><span className="fi-chip"><i className="dot ok" />공시 수집 {kst(dart.collectedAt)}</span></>} />

      <section className="fi-kpis">
        <KpiCard label="조회 상품 수 (은행권)" value={fss.ok ? fmt(fss.counts.deposit + fss.counts.saving + fss.counts.mortgage + fss.counts.credit) : '–'} unit="개" foot={fss.ok ? `예금 ${fss.counts.deposit} · 적금 ${fss.counts.saving} · 주담대 ${fss.counts.mortgage} · 신용 ${fss.counts.credit}` : fss.error} accent="#0f766e" />
        <KpiCard label="정기예금 최고 우대금리" value={byType[0].sorted[0] ? byType[0].sorted[0].rate.toFixed(2) : '–'} unit="%" foot={byType[0].sorted[0] ? `${byType[0].sorted[0].bank} · ${byType[0].sorted[0].name}` : ''} accent="#2563eb" />
        <KpiCard label="전자공시 (5대 그룹)" value={fmt(dart.totals.filings)} unit="건" foot="지주 + 은행 · 최근 12개월" accent="#0b1b33" />
        <KpiCard label="제재·해명 공시" value={totalEvents} unit="건" delta={`리스크 지수 최고 ${groups[0].name} (${groups[0].riskIndex})`} tone="bad" accent="#c2410c" />
        <KpiCard label="ROE 최고 그룹" value={bestRoe?.fin.roe.toFixed(1)} unit="%" foot={`${bestRoe?.name} · ${bestRoe?.fin.basis}`} accent="#16a34a" />
      </section>

      <SectionNav items={[['products', '상품 금리 순위'], ['rates', '은행별 금리'], ['dart-risk', '공시 리스크'], ['study', '이벤트 스터디'], ['scorecard', '스코어카드']]} />

      <div className="bd fi-bd">
        <Sec no="01" id="products" title="상품 유형별 금리 순위" method="금융상품통합비교공시 실시간 조회"
          lead="12개월 만기 기준 우대금리(예·적금), 최저금리(주담대), 평균금리(신용대출). 예·적금은 높을수록, 대출은 낮을수록 고객에게 유리합니다.">
          {!fss.ok ? <div className="bd-card"><p className="note warn">금감원 API 조회 실패: {fss.error}</p></div> : (
            <div className="fi-ratecards">
              {byType.map((b) => (
                <div key={b.t} className="fi-panel">
                  <div className="fi-panel-head"><h3>{b.t}</h3><span className="fi-note">{b.lower ? '낮을수록 유리' : '높을수록 유리'} · {b.n}개 상품</span></div>
                  <ol className="fi-ratelist">
                    {b.sorted.map((p: any, k: number) => (
                      <li key={p.bank + p.name + k}>
                        <span className="rk">{k + 1}</span>
                        <span className="nm"><i className="sw" style={{ background: INST_COLORS[BANK_ID[p.bank]] ?? '#94a3b8' }} /><b>{p.bank}</b><small>{p.name}</small></span>
                        <span className="v">{p.rate.toFixed(2)}%</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}
          <SoWhat>우체국 예금 금리는 금감원 비교공시 대상이 아니므로, 우체국 상품 금리를 위 순위와 나란히 놓으면 금리 경쟁력을 직접 비교할 수 있습니다(우정사업본부 금리 데이터 연결 시 자동 반영).</SoWhat>
        </Sec>
        <RateSection fss={fss} no="02" />
        <Disclosure startNo={3} />
      </div>
    </div>
  );
}
