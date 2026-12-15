'use client';

import { useMemo, useState } from 'react';
import type React from 'react';
import { BiFrame, BiSelect, Panel, Legend } from '../kpi/BiFrame';
import { DonutChart, HBars, ColumnChart, Bridge, BarCell, Trend, Diverging, NAVY } from '../charts/bi';
import { LineChart, INST_COLORS } from '../charts/charts';
import { IPA, Dumbbell } from '../charts/analysis';

const TABS = [
  { id: 'summary', label: '요약' },
  { id: 'aspects', label: '업무영역' },
  { id: 'issues', label: '이슈 · 버전' },
  { id: 'service', label: '응대 · 용어' },
];
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const mLabel = (m: string) => `${Number(m.slice(5))}월`;
const pTxt = (p?: number | null) => (p == null ? '–' : p < 0.001 ? '<0.001' : p.toFixed(3));

export default function AppReviewBI({ d }: { d: any }) {
  const [tab, setTab] = useState('summary');
  const [inst, setInst] = useState('post');
  const [period, setPeriod] = useState('all');
  const [trendAsp, setTrendAsp] = useState<string>(d.alerts.post[0]?.id ?? 'ekyc');

  const A: Record<string, any> = useMemo(() => Object.fromEntries(d.aspects.map((a: any) => [a.id, a])), [d]);
  const bankIds: string[] = d.insts.filter((i: any) => i.id !== 'post').map((i: any) => i.id);
  const instName = (id: string) => d.insts.find((i: any) => i.id === id)?.name;
  const k = period === 'all' ? null : Number(period);
  const upto = d.lastFull + 1;

  // 기간별 기관 지표
  const stat = (id: string, kk: number | null) => {
    if (kk == null) { const o = d.absa[id].overall; return { n: o.n, avgStar: o.avgStar, negRate: o.negRate, posRate: o.posRate, net: o.net }; }
    const m = d.monthly[id][kk]; const neg = m.negRate ?? 0; const pos = (m.net ?? 0) + neg;
    return { n: m.n, avgStar: m.avgStar, negRate: neg, posRate: pos, net: m.net };
  };
  const indStat = (kk: number | null) => {
    if (kk == null) { const o = d.industry.overall; return { n: o.n, avgStar: o.avgStar, negRate: o.negRate }; }
    let n = 0, s = 0, ng = 0;
    for (const id of bankIds) { const m = d.monthly[id][kk]; if (!m.n) continue; n += m.n; s += (m.avgStar ?? 0) * m.n; ng += (m.negRate ?? 0) * m.n; }
    return { n, avgStar: n ? r2(s / n) : null, negRate: n ? r1(ng / n) : null };
  };
  const cur = stat(inst, k);
  const ind = indStat(k);
  const prev = k != null && k > 0 ? stat(inst, k - 1) : null;
  const resp = d.response.find((r: any) => r.id === inst);
  const alerts = d.alerts[inst] ?? [];

  // 업무영역 언급(기간)
  const aspCounts = d.aspects.map((a: any) => {
    if (k == null) { const x = d.absa[inst][a.id]; return { id: a.id, label: a.label, n: x.n, neg: Math.round((x.n * x.negRate) / 100) }; }
    const x = d.monthly[inst][k].asp[a.id]; return { id: a.id, label: a.label, n: x.n, neg: x.neg };
  });
  const byN = [...aspCounts].sort((a, b) => b.n - a.n);
  const top6 = byN.slice(0, 6); const etc = byN.slice(6).reduce((s, x) => s + x.n, 0);

  const kpis = [
    { label: '리뷰 수', value: cur.n.toLocaleString('ko-KR'), unit: '건', sub: prev ? <Trend v={cur.n - prev.n} digits={0} unit="건 전월비" /> : '최근 12개월', tone: undefined },
    { label: '평균 별점', value: cur.avgStar?.toFixed(2) ?? '–', sub: <>업계 {ind.avgStar?.toFixed(2)} · <Trend v={cur.avgStar != null && ind.avgStar != null ? cur.avgStar - ind.avgStar : null} digits={2} /></> },
    { label: '부정률', value: cur.negRate?.toFixed(1) ?? '–', unit: '%', sub: <>업계 {ind.negRate?.toFixed(1)}% · <Trend v={cur.negRate != null && ind.negRate != null ? cur.negRate - ind.negRate : null} unit="p" invert /></> },
    { label: '순감성지수', value: cur.net == null ? '–' : `${cur.net > 0 ? '+' : ''}${cur.net}`, sub: '긍정률 − 부정률' },
    { label: '답변 소요', value: resp?.medianDays ?? '–', unit: '일', sub: `답변율 ${resp?.rate ?? '–'}%` },
    { label: '이슈 경보', value: alerts.length, unit: '건', sub: alerts[0] ? alerts[0].label : '없음' },
  ];

  const filters = (
    <>
      <BiSelect label="기관" value={inst} onChange={setInst} options={d.insts.map((i: any) => ({ value: i.id, label: i.name }))} />
      <BiSelect label="기간" value={period} onChange={setPeriod} options={[{ value: 'all', label: '최근 12개월' }, ...d.months.slice(0, upto).map((m: string, i: number) => ({ value: String(i), label: `${m.slice(0, 4)}년 ${mLabel(m)}` })).reverse()]} />
    </>
  );

  // 업무영역 격차 요인분해(선택 기관 vs 업계) — 빈도 효과 + 성과 효과
  const coef: Record<string, number> = Object.fromEntries(d.drivers.map((x: any) => [x.id, x.coef]));
  const gap = d.aspects.map((a: any) => {
    const s = d.absa[inst][a.id]; const i = d.industry[a.id];
    const mix = -coef[a.id] * ((s.share - i.share) / 100);
    const perf = s.n >= 5 && s.avgStar != null && i.avgStar != null ? (s.share / 100) * (i.avgStar - s.avgStar) : 0;
    return { id: a.id, label: a.label, owner: a.owner, share: s.share, indShare: i.share, star: s.avgStar, indStar: i.avgStar, n: s.n, mix, perf, loss: mix + perf };
  }).sort((a: any, b: any) => b.loss - a.loss);
  const startStar = d.industry.overall.avgStar; const endStar = d.absa[inst].overall.avgStar;
  const topGap = gap.filter((g: any) => Math.abs(g.loss) >= 0.01).slice(0, 5);
  const resid = r2(endStar - startStar + topGap.reduce((s: number, g: any) => s + g.loss, 0));

  // IPA (선택 기관)
  const ipaPts = d.aspects.map((a: any) => ({ id: a.id, label: a.label, share: d.absa[inst][a.id].share, star: d.absa[inst][a.id].avgStar, n: d.absa[inst][a.id].n, coef: coef[a.id] })).filter((p: any) => p.n >= 5 && p.star != null);
  const ipaX = ipaPts.reduce((s: number, p: any) => s + p.share, 0) / (ipaPts.length || 1);
  const ipaY = ipaPts.reduce((s: number, p: any) => s + p.star, 0) / (ipaPts.length || 1);
  ipaPts.forEach((p: any) => { p.quad = p.share >= ipaX ? (p.star < ipaY ? 'fix' : 'keep') : (p.star < ipaY ? 'watch' : 'over'); });

  const months = d.months.slice(0, upto);
  const bankAvg = (key: string) => months.map((_: string, kk: number) => { let n = 0, s = 0; for (const id of bankIds) { const m = d.monthly[id][kk]; if (m.n && m[key] != null) { n += m.n; s += m[key] * m.n; } } return n ? r2(s / n) : null; });

  // ── 핵심 발견 (수치 기반) ─────────────────────────────
  const L = d.lastFull;
  const wAvg = (id: string, ks: number[]) => { let n = 0, s = 0; for (const kk of ks) { const m = d.monthly[id][kk]; if (m?.n && m.avgStar != null) { n += m.n; s += m.avgStar * m.n; } } return { n, v: n ? r2(s / n) : null }; };
  const findings: { k: string; t: React.ReactNode }[] = [];
  {
    const best = [...d.insts].map((i: any) => ({ name: i.name, v: d.absa[i.id].overall.avgStar })).sort((a: any, b: any) => b.v - a.v)[0];
    const total = startStar - endStar;
    const losers = gap.filter((g: any) => g.loss > 0).slice(0, 3);
    const share = total > 0 ? r1((losers.reduce((s: number, g: any) => s + g.loss, 0) / total) * 100) : null;
    findings.push({ k: '격차', t: <>{instName(inst)} 평균 별점 <b>{endStar.toFixed(2)}</b> — 5대 은행 {startStar.toFixed(2)}보다 <b>{Math.abs(r2(endStar - startStar)).toFixed(2)}점 {endStar < startStar ? '낮음' : '높음'}</b> (최고 {best.name} {best.v.toFixed(2)}).{total > 0 && losers.length ? <> 격차의 {Math.min(100, share ?? 0)}%가 {losers.map((g: any) => g.label).join(' · ')}에서 발생.</> : null}</> });
    const negAll = aspCounts.reduce((s, x) => s + x.neg, 0);
    const nt = [...aspCounts].sort((a, b) => b.neg - a.neg)[0];
    const o = d.absa[inst].overall;
    if (nt?.neg) findings.push({ k: '최대 불만', t: <>부정 리뷰 {Math.round((o.n * o.negRate) / 100)}건 중 <b>{nt.label} {nt.neg}건</b>이 가장 많음 — 해당 영역 평균 별점 {d.absa[inst][nt.id].avgStar?.toFixed(2)}, 업계 {d.industry[nt.id].avgStar?.toFixed(2)}.{negAll ? '' : ''}</> });
    if (inst === 'post') {
      const sig = d.aspects.map((a: any) => ({ a, s: d.absa.post[a.id], i: d.industry[a.id] })).filter((x: any) => x.s.n >= 10 && x.i.negTest?.p < 0.05 && x.s.negRate > x.i.negRate).sort((x: any, y: any) => (y.s.negRate - y.i.negRate) - (x.s.negRate - x.i.negRate)).slice(0, 3);
      if (sig.length) findings.push({ k: '유의한 차이', t: <>업계보다 부정률이 통계적으로 높은 영역(p&lt;0.05): {sig.map((x: any, j: number) => <span key={x.a.id}>{j ? ', ' : ''}<b>{x.a.label}</b> {x.s.negRate}% vs {x.i.negRate}% (p{x.i.negTest.p < 0.001 ? "<0.001" : `=${x.i.negTest.p.toFixed(3)}`})</span>)}.</> });
    }
    const a3 = wAvg(inst, [L - 2, L - 1, L]); const b3 = wAvg(inst, [L - 5, L - 4, L - 3]);
    if (a3.v != null && b3.v != null) findings.push({ k: '추세', t: <>최근 3개월({mLabel(d.months[L - 2])}~{mLabel(d.months[L])}) 평균 별점 <b>{a3.v.toFixed(2)}</b> (리뷰 {a3.n}건), 직전 3개월 {b3.v.toFixed(2)} 대비 <b>{a3.v - b3.v >= 0 ? '+' : ''}{(a3.v - b3.v).toFixed(2)}</b>.</> });
    if (resp) {
      const rs = [...d.response].sort((a: any, b: any) => a.medianDays - b.medianDays);
      const rank = rs.findIndex((r: any) => r.id === inst) + 1;
      findings.push({ k: '응대', t: <>답변율 {resp.rate}%, 답변까지 중앙값 <b>{resp.medianDays}일</b> — 6개 기관 중 {rank}위 (최단 {rs[0].name} {rs[0].medianDays}일).</> });
    }
    if (inst === 'post') {
      const wv = d.versions.filter((x: any) => x.n >= 20).sort((a: any, b: any) => a.avgStar - b.avgStar)[0];
      if (wv) findings.push({ k: '버전', t: <>리뷰 20건 이상 버전 중 <b>{wv.v.replace('SDA', 'v')}</b> 평균 {wv.avgStar.toFixed(2)}점(n={wv.n}, {wv.from?.slice(5).replace('-', '.')}~{wv.to?.slice(5).replace('-', '.')})이 가장 낮고, 주요 불만은 {wv.topIssue}.</> });
      if (d.whatIf) findings.push({ k: '개선 효과', t: <>{d.whatIf.ids.map((id: string) => A[id]?.label).join(' · ')} 3개 영역 별점을 업계 수준으로 올리면 <b>{d.whatIf.before.toFixed(2)} → {d.whatIf.after.toFixed(2)}</b> (업계 {d.whatIf.industry.toFixed(2)}와의 격차 {r1(d.whatIf.explained * 100)}% 해소).</> });
    }
  }
  const quoteAsp = inst === 'post' ? gap.filter((g: any) => g.loss > 0 && d.quotes?.[g.id]?.neg?.length).slice(0, 3) : [];

  return (
    <BiFrame eyebrow="분석 · 고객 경험" title="은행 앱 리뷰 분석" subtitle="우체국과 5대 시중은행 모바일 앱의 Google Play 리뷰 · 별점 · 업무영역 분석" tabs={TABS} active={tab} onTab={setTab} filters={filters} kpis={kpis}>
      {tab === 'summary' && (
        <div className="bi-grid">
          <Panel title="핵심 발견" note={`${instName(inst)} · 최근 12개월 · 수집 리뷰 기준 계산`} span={3}>
            <ul className="rx-sum">{findings.map((x) => <li key={x.k}><span className="rx-k">{x.k}</span><p>{x.t}</p></li>)}</ul>
          </Panel>
          {quoteAsp.length > 0 && (
            <Panel title="대표 리뷰" note="별점을 가장 많이 깎는 영역 · 도움돼요 많은 부정 리뷰" span={3}>
              <div className="ar-quotes">
                {quoteAsp.map((g: any) => (
                  <section key={g.id}>
                    <h4>{g.label}<small>평균 {g.star?.toFixed(2)}점 · 업계 {g.indStar?.toFixed(2)}점</small></h4>
                    {d.quotes[g.id].neg.slice(0, 2).map((q: any, j: number) => (
                      <blockquote key={j}><p>{q.text}</p><footer>별점 {q.stars} · {q.date} · 도움돼요 {q.thumbs}</footer></blockquote>
                    ))}
                  </section>
                ))}
              </div>
            </Panel>
          )}
          <Panel title="감성 구성" note={k == null ? '최근 12개월' : mLabel(d.months[k])}>
            <DonutChart parts={[
              { label: '긍정', value: Math.round((cur.n * (cur.posRate ?? 0)) / 100), color: '#6172f3' },
              { label: '중립', value: Math.max(0, cur.n - Math.round((cur.n * (cur.posRate ?? 0)) / 100) - Math.round((cur.n * (cur.negRate ?? 0)) / 100)), color: '#c7d7fe' },
              { label: '부정', value: Math.round((cur.n * (cur.negRate ?? 0)) / 100), color: '#ef6820' },
            ]} center={cur.n.toLocaleString('ko-KR')} sub="리뷰 수" />
          </Panel>
          <Panel title="업무영역 언급 점유비" note="상위 6개 영역">
            <DonutChart parts={[...top6.map((x) => ({ label: x.label, value: x.n })), ...(etc ? [{ label: '기타', value: etc, color: '#e2e8f0' }] : [])]} center={aspCounts.reduce((s, x) => s + x.n, 0).toLocaleString('ko-KR')} sub="언급 수" />
          </Panel>
          <Panel title="월별 평균 별점 추이" note={`${instName(inst)} vs 5대 은행`}>
            <Legend items={[{ label: instName(inst), color: INST_COLORS[inst] }, { label: '5대 은행 평균', color: '#94a3b8', dash: true }]} />
            <LineChart labels={months.map(mLabel)} min={1} max={5} height={260} width={420} ariaLabel="월별 평균 별점"
              series={[{ name: instName(inst), color: INST_COLORS[inst], bold: true, labelLast: true, values: d.monthly[inst].slice(0, upto).map((x: any) => (x.n ? x.avgStar : null)) }, { name: '5대 은행', color: '#94a3b8', dash: true, values: bankAvg('avgStar') }]} />
          </Panel>
          <Panel title="업무영역별 부정 언급" note="부정 리뷰(1~2점) 건수">
            <HBars rows={[...aspCounts].sort((a, b) => b.neg - a.neg).slice(0, 10).map((x) => ({ id: x.id, label: x.label, value: x.neg }))} unit="건" />
          </Panel>
          <Panel title="기관별 평균 별점" note={k == null ? '최근 12개월' : mLabel(d.months[k])}>
            <HBars rows={d.insts.map((i: any) => ({ id: i.id, label: i.name, value: stat(i.id, k).avgStar ?? 0 })).sort((a: any, b: any) => b.value - a.value)} max={5} digits={2} highlight={inst} />
          </Panel>
          <Panel title="월별 리뷰 수" note={instName(inst)}>
            <ColumnChart labels={months.map(mLabel)} series={[{ name: '리뷰 수', color: '#8098f9', colors: months.map((_: string, i: number) => (k === i ? '#ef6820' : '#8098f9')), values: d.monthly[inst].slice(0, upto).map((x: any) => x.n) }]} digits={0} height={240} width={420} />
          </Panel>
          <Panel title="업무영역 업계 비교 상세" note="최근 12개월 · 유의성 = 부정률 차이 z-검정" span={3}>
            <div className="bi-tablewrap ops-nomax">
              <table className="bi-table">
                <thead><tr><th>업무영역</th><th>담당</th><th className="num">언급</th><th>언급 비중</th><th className="num">업계 비중</th><th className="num">평균 별점</th><th className="num">업계 별점</th><th className="num">별점 차이</th><th>부정률</th><th className="num">업계 부정률</th><th className="num">p</th></tr></thead>
                <tbody>
                  {d.aspects.map((a: any) => ({ a, s: d.absa[inst][a.id], i: d.industry[a.id] })).filter((x: any) => x.s.n > 0).sort((x: any, y: any) => y.s.n - x.s.n).map(({ a, s, i }: any) => (
                    <tr key={a.id}>
                      <th scope="row">{a.label}</th><td className="muted">{a.owner}</td><td className="num">{s.n}</td>
                      <td><BarCell value={s.share} max={25} unit="%" /></td><td className="num">{i.share}%</td>
                      <td className="num">{s.avgStar?.toFixed(2) ?? '–'}</td><td className="num">{i.avgStar?.toFixed(2)}</td>
                      <td className="num"><Trend v={s.avgStar != null ? s.avgStar - i.avgStar : null} digits={2} /></td>
                      <td><BarCell value={s.negRate} max={100} unit="%" color="#f4a582" /></td><td className="num">{i.negRate}%</td>
                      <td className="num">{inst === 'post' ? pTxt(i.negTest?.p) : '–'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><th>합계</th><td /><td className="num">{d.absa[inst].overall.n}</td><td /><td /><td className="num">{d.absa[inst].overall.avgStar.toFixed(2)}</td><td className="num">{d.industry.overall.avgStar.toFixed(2)}</td><td className="num"><Trend v={d.absa[inst].overall.avgStar - d.industry.overall.avgStar} digits={2} /></td><td className="num">{d.absa[inst].overall.negRate}%</td><td className="num">{d.industry.overall.negRate}%</td><td /></tr></tfoot>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {tab === 'aspects' && (
        <div className="bi-grid">
          <Panel title="업무영역별 평균 별점 비교" note={`${instName(inst)} vs 5대 은행 · 언급 많은 10개 영역 · * 부정률 차이 유의(p<0.05)`} span={2}>
            <Legend items={[{ label: instName(inst), color: '#e8590c' }, { label: '5대 은행', color: '#64748b' }]} />
            <Dumbbell name={instName(inst)} rows={d.aspects.filter((a: any) => d.absa[inst][a.id].n >= 8 && d.absa[inst][a.id].avgStar != null).sort((a: any, b: any) => d.absa[inst][b.id].n - d.absa[inst][a.id].n).slice(0, 10).map((a: any) => ({ id: a.id, label: a.label, post: d.absa[inst][a.id].avgStar, ind: d.industry[a.id].avgStar, n: d.absa[inst][a.id].n, sig: inst === 'post' && d.industry[a.id].negTest?.p < 0.05 }))} />
          </Panel>
          <Panel title="별점 격차 브리지" note="업계 평균 → 선택 기관">
            <Bridge start={startStar} end={endStar} startLabel="5대 은행" endLabel={instName(inst)} steps={[...topGap.map((g: any) => ({ label: g.label, v: -r2(g.loss) })), { label: '기타', v: resid }]} height={300} width={430} />
          </Panel>
          <Panel title="개선 우선순위 매트릭스 (IPA)" note="가로 언급 비중 · 세로 평균 별점 · 원 크기 영향도" span={2}>
            {ipaPts.length >= 3 ? <IPA ipa={{ pts: ipaPts, x: ipaX, y: ipaY }} /> : <p className="bi-empty">표본 부족</p>}
          </Panel>
          <Panel title="별점 영향 요인 (OLS)" note={`리뷰 ${d.reg.n.toLocaleString('ko-KR')}건 · R² ${d.reg.r2}`}>
            <Diverging rows={d.drivers.map((x: any) => ({ label: A[x.id].label, value: x.coef, weak: x.p >= 0.05 })).sort((a: any, b: any) => a.value - b.value)} />
            <p className="bi-note">언급 시 별점 변화(점) · 흐린 막대 = 유의하지 않음(p≥0.05)</p>
          </Panel>
          <Panel title="격차 요인분해 상세" note="손실 = 빈도 효과(언급 비중 차) + 성과 효과(별점 차)" span={3}>
            <div className="bi-tablewrap">
              <table className="bi-table">
                <thead><tr><th>#</th><th>업무영역</th><th>담당</th><th className="num">언급 비중</th><th className="num">업계 비중</th><th className="num">평균 별점</th><th className="num">업계 별점</th><th className="num">빈도 효과</th><th className="num">성과 효과</th><th>별점 손실</th></tr></thead>
                <tbody>
                  {gap.slice(0, 10).map((g: any, i: number) => (
                    <tr key={g.id}><td className="num">{i + 1}</td><th scope="row">{g.label}</th><td className="muted">{g.owner}</td><td className="num">{g.share}%</td><td className="num">{g.indShare}%</td><td className="num">{g.star?.toFixed(2) ?? '–'}</td><td className="num">{g.indStar?.toFixed(2)}</td>
                      <td className="num">{(-g.mix).toFixed(2)}</td><td className="num">{(-g.perf).toFixed(2)}</td>
                      <td>{g.loss > 0 ? <BarCell value={g.loss} max={gap[0].loss || 1} digits={2} color="#e5484d" /> : <span className="bi-trend up">+{(-g.loss).toFixed(2)}</span>}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {tab === 'issues' && (
        <div className="bi-grid">
          <Panel title={`이슈 경보 · ${d.months[d.lastFull].slice(0, 4)}년 ${mLabel(d.months[d.lastFull])}`} note="직전 6개월 대비 z≥2 또는 2배" span={3}>
            <div className="bi-alerts">
              {d.insts.flatMap((i: any) => (d.alerts[i.id] ?? []).map((a: any) => ({ ...a, inst: i }))).sort((a: any, b: any) => b.z - a.z).map((a: any) => (
                <button key={a.inst.id + a.id} className={`bi-alert${a.inst.id === inst ? ' on' : ''}`} onClick={() => { setInst(a.inst.id); setTrendAsp(a.id); }}>
                  <span className="who"><i style={{ background: INST_COLORS[a.inst.id] }} />{a.inst.name}</span>
                  <b>{a.label}</b>
                  <span className="nums"><strong>{a.cur}%</strong> 평소 {a.mean}% · z {a.z}</span>
                </button>
              ))}
            </div>
          </Panel>
          <Panel title="업무영역 부정 언급 비율 추이" note="월 리뷰 중 해당 영역 부정 리뷰 비율" span={2}
            right={<select className="bi-mini-select" value={trendAsp} onChange={(e) => setTrendAsp(e.target.value)} aria-label="업무영역 선택">{d.aspects.map((a: any) => <option key={a.id} value={a.id}>{a.label}</option>)}</select>}>
            <Legend items={[{ label: instName(inst), color: INST_COLORS[inst] }, { label: '5대 은행 평균', color: '#94a3b8', dash: true }]} />
            <LineChart labels={months.map(mLabel)} unit="%" height={230} ariaLabel="부정 언급 비율 추이"
              series={[
                { name: instName(inst), color: INST_COLORS[inst], bold: true, labelLast: true, values: d.monthly[inst].slice(0, upto).map((x: any) => (x.n ? r1((x.asp[trendAsp].neg / x.n) * 100) : null)) },
                { name: '5대 은행', color: '#94a3b8', dash: true, values: months.map((_: string, kk: number) => { const n = bankIds.reduce((s, id) => s + d.monthly[id][kk].n, 0); const ng = bankIds.reduce((s, id) => s + d.monthly[id][kk].asp[trendAsp].neg, 0); return n ? r1((ng / n) * 100) : null; }) },
              ]} />
          </Panel>
          <Panel title="업무 용어 상위" note={k == null ? `${mLabel(d.months[d.lastFull])} · ${instName(inst)}` : `${mLabel(d.months[k])} · ${instName(inst)}`}>
            <HBars rows={(d.monthly[inst][k ?? d.lastFull].terms ?? []).slice(0, 10).map((t: any) => ({ id: t.t, label: t.t, value: t.n }))} unit="건" color="#6172f3" />
          </Panel>
          <Panel title="앱 버전별 평균 별점" note="우체국뱅킹 · 버전당 8건 이상" span={2}>
            <ColumnChart labels={d.versions.map((v: any) => v.v.replace(/^[A-Z]+/, 'v'))} series={[{ name: '평균 별점', color: NAVY, colors: d.versions.map((v: any) => (v.avgStar < d.absa.post.overall.avgStar ? '#ef6820' : '#8098f9')), values: d.versions.map((v: any) => v.avgStar) }]} max={5} digits={2} height={230} />
            <p className="bi-note">주황 = 12개월 평균({d.absa.post.overall.avgStar}) 미만</p>
          </Panel>
          <Panel title="함께 발생하는 문제" note="우체국 부정 리뷰 · Lift">
            <div className="bi-tablewrap">
              <table className="bi-table compact">
                <thead><tr><th>영역 A</th><th>영역 B</th><th className="num">건</th><th>Lift</th></tr></thead>
                <tbody>{d.cooc.slice(0, 8).map((c: any) => <tr key={c.a + c.b}><td>{c.a}</td><td>{c.b}</td><td className="num">{c.n}</td><td><BarCell value={c.lift} max={4} digits={2} color={c.lift >= 1.5 ? '#ef6820' : '#c7d7fe'} /></td></tr>)}</tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {tab === 'service' && (
        <div className="bi-grid">
          <Panel title="리뷰 답변율" note="개발사 답변이 달린 비율">
            <HBars rows={[...d.response].sort((a: any, b: any) => b.rate - a.rate).map((r: any) => ({ id: r.id, label: r.name, value: r.rate }))} max={100} unit="%" digits={1} highlight={inst} />
          </Panel>
          <Panel title="답변 소요 일수" note="중앙값">
            <HBars rows={[...d.response].sort((a: any, b: any) => (a.medianDays ?? 99) - (b.medianDays ?? 99)).map((r: any) => ({ id: r.id, label: r.name, value: r.medianDays ?? 0 }))} unit="일" digits={1} highlight={inst} />
          </Panel>
          <Panel title="스토어 누적 평점" note="Google Play · App Store">
            <Legend items={[{ label: 'Play', color: NAVY }, { label: 'App Store', color: '#ef6820' }]} />
            <ColumnChart labels={d.ratings.map((r: any) => r.name)} series={[{ name: 'Play', color: NAVY, values: d.ratings.map((r: any) => r.play) }]} dots={{ color: '#ef6820', values: d.ratings.map((r: any) => r.ios) }} max={5} digits={2} height={240} width={420} />
          </Panel>
          <Panel title="우체국 특유 업무 용어" note="업계 대비 배수 2배 이상 강조 · 감정어 제외" span={3}>
            <div className="bi-tablewrap">
              <table className="bi-table">
                <thead><tr><th>업무 용어</th><th className="num">언급</th><th>우체국 비중</th><th className="num">업계 비중</th><th>업계 대비 배수</th><th>부정률</th><th className="num">업계 부정률</th></tr></thead>
                <tbody>{d.terms.slice(0, 15).map((t: any) => (
                  <tr key={t.t} className={t.liftShare >= 2 ? 'hot' : ''}><th scope="row">{t.t}</th><td className="num">{t.n}</td><td><BarCell value={t.share} max={15} unit="%" /></td><td className="num">{t.indShare}%</td>
                    <td><BarCell value={t.liftShare} max={6} digits={1} unit="배" color={t.liftShare >= 2 ? '#ef6820' : '#c7d7fe'} /></td><td><BarCell value={t.negRate} max={100} unit="%" color="#f4a582" /></td><td className="num">{t.indNeg ?? '–'}%</td></tr>
                ))}</tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </BiFrame>
  );
}
