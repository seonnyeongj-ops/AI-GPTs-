import Link from 'next/link';
import { loadFss } from '@/lib/fss';
import { getBrief } from '@/lib/gemini';
import { ins, dart, fmt, mLabel, reviewContext, institutionTable, issueFeed, bankAvgSeries, monthlySeries, freshness, kst, INST_COLORS } from '@/lib/analytics';
import { supabaseConfigured } from '@/lib/supabase';
import KpiCard from '@/components/kpi/KpiCard';
import AiBriefing from '@/components/ai-insights/AiBriefing';
import InstitutionTable from '@/components/tables/InstitutionTable';
import { Sparkline, Gauge, RankBars } from '@/components/charts/mini';
import { LineChart } from '@/components/charts/charts';
import Icon from '@/components/layout/Icon';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

function Module({ href, icon, title, desc, stats, children, tone }: { href: string; icon: string; title: string; desc: string; stats: { k: string; v: string; bad?: boolean }[]; children?: React.ReactNode; tone: string }) {
  return (
    <Link href={href} className="fi-module" style={{ ['--tone' as any]: tone }}>
      <div className="fi-module-head">
        <span className="fi-module-icon"><Icon name={icon} /></span>
        <div><b>{title}</b><small>{desc}</small></div>
        <Icon name="arrow" className="fi-module-go" />
      </div>
      <div className="fi-module-stats">
        {stats.map((s) => <div key={s.k}><span>{s.k}</span><b className={s.bad ? 'bad' : ''}>{s.v}</b></div>)}
      </div>
      {children && <div className="fi-module-viz">{children}</div>}
    </Link>
  );
}

export default async function HubPage() {
  const [fss, brief] = await Promise.all([loadFss(), getBrief()]);
  const c = reviewContext();
  const tbl = institutionTable();
  const feed = issueFeed(7);
  const upto = c.lf + 1; // 완결된 월까지만 추세 표시
  const months = ins.months.slice(0, upto);
  const postStar = monthlySeries('post', 'avgStar').slice(0, upto);
  const bankStar = bankAvgSeries('avgStar').slice(0, upto);
  const lastM = ins.monthly.post[c.lf];
  const prevM = ins.monthly.post[c.lf - 1];
  const totalAlerts = ins.insts.reduce((s: number, i: any) => s + (ins.alerts[i.id]?.length ?? 0), 0);
  const riskTop = [...dart.groups].sort((a: any, b: any) => b.riskIndex - a.riskIndex)[0];
  const bestDep = fss.ok ? [...fss.deposit.rows].filter((r: any) => r.prefMax != null).sort((a: any, b: any) => b.prefMax - a.prefMax)[0] : null;
  const fr = freshness([ins.collectedAt, dart.collectedAt].sort().at(-1));
  const sources = [
    { k: '앱 리뷰', ok: fr.ok }, { k: '금감원 상품', ok: fss.ok }, { k: '전자공시', ok: true }, { k: 'Supabase', ok: supabaseConfigured() }, { k: 'Gemini', ok: brief.source === 'gemini' },
  ];

  return (
    <div className="fi-page">
      <section className="fi-hubtop">
        <AiBriefing brief={brief} compact />
        <div className="fi-gaugecard">
          <span className="fi-kpi-label">우체국 앱 고객 평판 지수</span>
          <Gauge value={c.post.overall.avgStar} max={5} label="평균 별점 / 5" bench={c.ind.overall.avgStar} benchLabel="5대 은행 평균" />
          <div className="fi-gauge-legend">
            <span><i className="sw" style={{ background: '#e8590c' }} />우체국 {c.post.overall.avgStar}</span>
            <span><i className="sw bar" />5대 은행 {c.ind.overall.avgStar}</span>
          </div>
          <p className="fi-note">최근 12개월 Google Play 리뷰 {fmt(ins.totals.post)}건 기준 · 격차 {c.gapStar}점</p>
        </div>
      </section>

      <section className="fi-kpis" aria-label="핵심 지표">
        <KpiCard label="분석 리뷰" value={fmt(ins.totals.docs)} unit="건" foot={`${ins.months[0].replace('-', '.')} – ${ins.months.at(-1).replace('-', '.')} · 6개 기관`} accent="#0b1b33" />
        <KpiCard label={`우체국 평균 별점 (${mLabel(ins.months[c.lf])})`} value={lastM.avgStar.toFixed(2)} delta={`전월 대비 ${lastM.avgStar - prevM.avgStar >= 0 ? '▲' : '▼'}${Math.abs(lastM.avgStar - prevM.avgStar).toFixed(2)}`} tone={lastM.avgStar >= prevM.avgStar ? 'good' : 'bad'} accent="#e8590c">
          <Sparkline values={postStar} bench={bankStar} color="#e8590c" label="우체국 월별 평균 별점" width={92} height={30} />
        </KpiCard>
        <KpiCard label="우체국 부정 리뷰 비율" value={c.post.overall.negRate} unit="%" delta={`5대 은행 ${c.ind.overall.negRate}%`} tone="bad" accent="#c2410c" />
        <KpiCard label="리뷰 답변 소요(중앙값)" value={c.postResp.medianDays} unit="일" delta={`은행 평균 ${c.bankDays}일`} tone="bad" accent="#7c3aed" />
        <KpiCard label={`이슈 경보 (${mLabel(ins.months[c.lf])})`} value={totalAlerts} unit="건" delta={c.alert ? `우체국 · ${c.alert.label}` : '우체국 경보 없음'} tone={c.alert ? 'bad' : 'good'} accent="#dc2626" />
        <KpiCard label="전자공시 분석" value={fmt(dart.totals.filings)} unit="건" delta={`리스크 최고 ${riskTop.name} (${riskTop.riskIndex})`} tone="neutral" accent="#2563eb" />
      </section>

      <section className="fi-modules" aria-label="분석 모듈">
        <Module href="/reputation" icon="pulse" tone="#e8590c" title="우체국 평판 분석" desc="월간 인터넷 평판 리포트"
          stats={[{ k: `${mLabel(ins.months[c.lf])} 리뷰`, v: `${lastM.n}건` }, { k: '순감성지수', v: `${lastM.net > 0 ? '+' : ''}${lastM.net}`, bad: lastM.net < 0 }]}>
          <Sparkline values={monthlySeries('post', 'net').slice(0, upto)} color="#e8590c" width={260} height={44} label="우체국 월별 순감성지수" />
        </Module>
        <Module href="/app-reviews" icon="chat" tone="#2563eb" title="은행 앱 리뷰 분석" desc="18개 업무영역 · 회귀 · IPA"
          stats={[{ k: '최대 손실 영역', v: c.top[0].label, bad: true }, { k: '격차 설명', v: `${c.explainedTop}점` }]}>
          <RankBars rows={tbl.slice(0, 6).map((t: any) => ({ id: t.id, name: t.name, v: t.avgStar }))} max={5} />
        </Module>
        <Module href="/financial-data" icon="bank" tone="#0f766e" title="금감원 데이터 분석" desc="상품 공시 금리 · 전자공시"
          stats={[{ k: '예금 최고 우대금리', v: bestDep ? `${bestDep.name} ${bestDep.prefMax.toFixed(2)}%` : '조회 실패' }, { k: '공시 리스크 최고', v: `${riskTop.name}`, bad: true }]}>
          <RankBars rows={[...dart.groups].sort((a: any, b: any) => b.riskIndex - a.riskIndex).map((g: any) => ({ id: g.id, name: g.name, v: g.riskIndex, color: g.riskIndex >= 10 ? '#c2410c' : '#94a3b8' }))} digits={1} highlight="" />
        </Module>
        <Module href="/reports" icon="spark" tone="#7c3aed" title="AI 보고서" desc={brief.source === 'gemini' ? 'Gemini 경영 브리핑' : '경영 브리핑 · 실행 로드맵'}
          stats={[{ k: 'What-if 별점', v: `${ins.whatIf.before} → ${ins.whatIf.after}` }, { k: '실행 과제', v: `${brief.actions.length}건` }]}>
          <ol className="fi-mini-list">{c.top.map((p: any) => <li key={p.id}><b>{p.label}</b><span>−{p.loss.toFixed(2)}점</span></li>)}</ol>
        </Module>
        <Module href="/data-monitor" icon="monitor" tone="#475569" title="데이터 수집 모니터링" desc="파이프라인 · 데이터 품질"
          stats={[{ k: '최근 수집', v: fr.label, bad: !fr.ok }, { k: '연결 소스', v: `${sources.filter((s) => s.ok).length} / ${sources.length}` }]}>
          <ul className="fi-src-dots">{sources.map((s) => <li key={s.k}><i className={`dot ${s.ok ? 'ok' : 'off'}`} />{s.k}</li>)}</ul>
        </Module>
      </section>

      <section className="fi-grid-2-1">
        <div className="fi-panel">
          <div className="fi-panel-head"><h3>월별 평균 별점 추이</h3><span className="fi-note">우체국 vs 5대 은행 가중평균 · 완결 월 기준</span></div>
          <div className="legend"><span><i className="sw" style={{ background: INST_COLORS.post }} />우체국</span><span><i className="sw" style={{ background: '#64748b' }} />5대 은행 평균</span></div>
          <LineChart labels={months.map(mLabel)} series={[{ name: '우체국', color: INST_COLORS.post, bold: true, labelLast: true, values: postStar }, { name: '5대 은행', color: '#64748b', dash: true, values: bankStar }]} min={1} max={5} ariaLabel="월별 평균 별점" />
        </div>
        <div className="fi-panel">
          <div className="fi-panel-head"><h3>개선 우선순위 Top 5</h3><Link href="/app-reviews#gap" className="fi-link">요인분해 보기</Link></div>
          <ol className="fi-prio">
            {c.pri.slice(0, 5).map((p: any) => (
              <li key={p.id}>
                <div><b>{p.label}</b><small>{p.owner}</small></div>
                <span className="track"><span style={{ width: `${(p.loss / c.pri[0].loss) * 100}%` }} /></span>
                <em>−{p.loss.toFixed(2)}</em>
              </li>
            ))}
          </ol>
          <p className="fi-note">별점 손실 = 빈도 효과 + 성과 효과(업계 대비). 합계 {Math.abs(c.gapStar)}점 격차의 원인.</p>
        </div>
      </section>

      <section className="fi-panel">
        <div className="fi-panel-head"><h3>기관 종합 평판 랭킹</h3><span className="fi-note">고객(리뷰) · 응대 · 수익성(ROE) · 공시 리스크</span></div>
        <InstitutionTable rows={tbl} />
      </section>

      <section className="fi-panel">
        <div className="fi-panel-head"><h3>이슈 피드</h3><span className="fi-note">리뷰 이상탐지 경보 + 제재·해명 공시 (최신순)</span></div>
        <ul className="fi-feed">
          {feed.map((f: any, k: number) => (
            <li key={k} className={f.severity}>
              <span className={`fi-badge ${f.kind === 'review' ? 'bad' : 'info'}`}>{f.kind === 'review' ? '리뷰 경보' : '공시'}</span>
              <span className="fi-feed-inst"><i className="sw" style={{ background: INST_COLORS[f.instId] }} />{f.inst}</span>
              <span className="fi-feed-title">{f.url ? <a href={f.url} target="_blank" rel="noreferrer">{f.title}</a> : f.title}</span>
              <span className="fi-feed-detail">{f.detail}</span>
              <time>{f.date}</time>
            </li>
          ))}
        </ul>
      </section>

      <p className="fi-foot">데이터: Google Play 공개 리뷰 · Apple iTunes · 금감원 금융상품통합비교공시 · OpenDART · 리뷰 수집 {kst(ins.collectedAt)} · 공시 수집 {kst(dart.collectedAt)}</p>
    </div>
  );
}
