import type { Metadata } from 'next';
import { getBrief } from '@/lib/gemini';
import { ins, dart, reviewContext, kst } from '@/lib/analytics';
import { BiFrame, Panel, Legend } from '@/components/kpi/BiFrame';
import { Bridge, ColumnChart, BarCell, NAVY } from '@/components/charts/bi';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'AI 보고서' };

const SW = [['S', '강점', 'good'], ['W', '약점', 'bad'], ['O', '기회', 'info'], ['T', '위협', 'mid']] as const;

export default async function Page() {
  const brief = await getBrief();
  const c = reviewContext();
  const riskTop = [...dart.groups].sort((a: any, b: any) => b.riskIndex - a.riskIndex)[0];
  const kpis = [
    { label: '보고 기준', value: c.lfLabel.replace('년 ', '.').replace('월', '') },
    { label: '평균 별점', value: c.post.overall.avgStar.toFixed(2), sub: `업계 ${c.ind.overall.avgStar}` },
    { label: '별점 격차', value: c.gapStar.toFixed(2), sub: `상위 3개 영역 ${c.explainedTop}` },
    { label: 'What-if 별점', value: ins.whatIf.after.toFixed(2), sub: `현재 ${ins.whatIf.before}` },
    { label: '이슈 경보', value: ins.alerts.post.length, unit: '건', sub: c.alert?.label ?? '없음' },
    { label: '실행 과제', value: brief.actions.length, unit: '건', sub: brief.source === 'gemini' ? 'Gemini 생성' : '규칙 기반' },
  ];
  const top = c.top;
  return (
    <div className="fi-page">
      <BiFrame eyebrow="인사이트" title="AI 경영 보고서" subtitle={`우체국금융 고객 경험 경영 보고서 · ${brief.source === 'gemini' ? `Google Gemini ${brief.model}` : '규칙 기반 자동 분석 (Gemini 연결 시 AI 생성)'} · ${kst(brief.generatedAt)}`} kpis={kpis}>
        <div className="bi-grid">
          <Panel title="AI 경영 브리핑" note={brief.source === 'gemini' ? 'Gemini' : '자동 요약'} span={2}>
            <div className="bi-brief">
              <h4>{brief.headline}</h4>
              <div className="bi-find">
                {brief.findings.slice(0, 4).map((f, i) => (
                  <div key={i}><span className="no">{i + 1}</span><b>{f.title}</b><em>{f.evidence}</em></div>
                ))}
              </div>
            </div>
          </Panel>
          <Panel title="개선 시나리오 (What-if)" note={`상위 3개 영역 업계 수준 개선 시`}>
            <ColumnChart labels={['현재', '개선 후', '5대 은행']} series={[{ name: '평균 별점', color: NAVY, colors: ['#ef6820', '#30a46c', NAVY], values: [ins.whatIf.before, ins.whatIf.after, ins.whatIf.industry] }]} min={2} max={3.6} digits={2} height={260} width={420} />
          </Panel>
          <Panel title="별점 격차 브리지" note="5대 은행 → 우체국 · 업무영역별 손실" span={2}>
            <Bridge start={c.ind.overall.avgStar} end={c.post.overall.avgStar} startLabel="5대 은행" endLabel="우체국"
              steps={[...c.pri.slice(0, 5).map((p: any) => ({ label: p.label, v: -Math.round(p.loss * 100) / 100 })), { label: '기타', v: Math.round((c.post.overall.avgStar - c.ind.overall.avgStar + c.pri.slice(0, 5).reduce((s: number, p: any) => s + p.loss, 0)) * 100) / 100 }]} height={260} />
          </Panel>
          <Panel title="리스크" note="AI 판단">
            <ul className="bi-risks">
              {brief.risks.map((r, i) => <li key={i}><span className={`bi-chip ${r.level === '높음' ? 'bad' : r.level === '중간' ? 'warn' : 'ok'}`}>{r.level}</span><div><b>{r.title}</b><small>{r.detail}</small></div></li>)}
              <li><span className="bi-chip off">참고</span><div><b>공시 리스크 최고 그룹</b><small>{riskTop.name} · 지수 {riskTop.riskIndex}</small></div></li>
            </ul>
          </Panel>
          <Panel title="실행 과제 · KPI" note="담당 · 기간 · 성과지표" span={3}>
            <div className="bi-tablewrap">
              <table className="bi-table">
                <thead><tr><th>#</th><th>실행 과제</th><th>담당</th><th>기간</th><th>성과지표 (KPI)</th></tr></thead>
                <tbody>{brief.actions.map((a, i) => <tr key={i}><td className="num">{i + 1}</td><th scope="row" className="wrap">{a.title}</th><td>{a.owner}</td><td><span className="bi-chip off">{a.horizon}</span></td><td className="kpi">{a.kpi}</td></tr>)}</tbody>
              </table>
            </div>
          </Panel>
          <Panel title="우선순위 상위 영역" note="손실 기여 · 언급 비중 · 부정률" span={2}>
            <div className="bi-tablewrap">
              <table className="bi-table">
                <thead><tr><th>업무영역</th><th>담당</th><th>별점 손실</th><th>언급 비중 (우체국 / 업계)</th><th>부정률</th></tr></thead>
                <tbody>{c.pri.slice(0, 6).map((p: any) => (
                  <tr key={p.id}><th scope="row">{p.label}</th><td className="muted">{p.owner}</td><td><BarCell value={p.loss} max={c.pri[0].loss} digits={2} color="#e5484d" /></td><td className="num">{p.share}% / {p.indShare}%</td><td><BarCell value={p.negRate} max={100} unit="%" color="#f4a582" /></td></tr>
                ))}</tbody>
              </table>
            </div>
          </Panel>
          <Panel title="실행 로드맵" note="단기 · 중기 · 장기">
            <ol className="bi-road">
              {c.roadmap.map((r) => (
                <li key={r.when}><b>{r.when}</b>{r.items.filter((x: any) => x.what).map((x: any) => <span key={x.what}>{x.what}</span>)}</li>
              ))}
            </ol>
          </Panel>
          <Panel title="SWOT" note="데이터 기반 자동 도출 · * 통계적 유의" span={3}>
            <div className="bi-swot">
              {SW.map(([k, t, tone]) => (
                <div key={k} className={tone}>
                  <h4><span>{k}</span>{t}</h4>
                  <ul>{ins.swot[k].length ? ins.swot[k].slice(0, 4).map((x: any) => <li key={x.id}><b>{x.label}</b><small>{x.text}{x.sig ? ' *' : ''}</small></li>) : <li><small>해당 없음</small></li>}</ul>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="고객의 목소리" note="상위 영역 대표 리뷰 · 공감 순" span={3}>
            <div className="bi-voc">
              {(() => { const seen = new Set<string>(); return top.map((p: any) => ({ p, q: ins.quotes[p.id].neg.find((x: any) => !seen.has(x.text) && seen.add(x.text)) })); })().map(({ p, q }: any) => q && (
                <figure key={p.id}><figcaption>{p.label}</figcaption><blockquote>“{q.text.length > 110 ? q.text.slice(0, 110) + '…' : q.text}”</blockquote><small>{q.date} · ★{q.stars}{q.thumbs ? ` · 공감 ${q.thumbs}` : ''}</small></figure>
              ))}
            </div>
          </Panel>
        </div>
      </BiFrame>
    </div>
  );
}
