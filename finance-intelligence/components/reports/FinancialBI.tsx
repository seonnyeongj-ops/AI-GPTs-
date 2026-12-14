'use client';

import { useState } from 'react';
import { BiFrame, BiSelect, Panel, Legend } from '../kpi/BiFrame';
import { DonutChart, HBars, ColumnChart, Treemap, BarCell, Diverging, NAVY } from '../charts/bi';
import { INST_COLORS } from '../charts/charts';

const TABS = [
  { id: 'rates', label: '금리 비교' },
  { id: 'dart', label: '공시 리스크' },
  { id: 'study', label: '이벤트 스터디' },
  { id: 'score', label: '스코어카드' },
];
const TYPES = ['정기예금', '적금', '주택담보대출', '신용대출'];
const BANK_ID: Record<string, string> = { 'KB국민': 'kb', '신한': 'shinhan', '하나': 'hana', '우리': 'woori', 'NH농협': 'nh' };
const EVT: Record<string, string> = { risk: '제재·소송', rumor: '풍문 해명', gov: '지배구조', return: '주주환원', esg: 'ESG' };
const jo = (v?: number | null) => (v == null ? '–' : `${Math.round(v / 1e12).toLocaleString('ko-KR')}조`);

export default function FinancialBI({ fss, dart }: { fss: any; dart: any }) {
  const [tab, setTab] = useState('rates');
  const [type, setType] = useState('정기예금');
  const [grp, setGrp] = useState('all');
  const groups = dart.groups;
  const catLabel: Record<string, string> = Object.fromEntries(dart.cats.map((c: any) => [c.id, c.label]));
  const sel = grp === 'all' ? null : groups.find((g: any) => g.id === grp);

  const prods = fss.ok ? fss.products.filter((p: any) => p.label === type && p.rate != null) : [];
  const lower = prods[0]?.lowerBetter ?? (type.includes('대출'));
  const best = (bank: string) => { const r = prods.filter((p: any) => p.bank === bank).map((p: any) => p.rate); return r.length ? (lower ? Math.min(...r) : Math.max(...r)) : null; };
  const banks = Object.keys(BANK_ID);
  const top = [...prods].sort((a: any, b: any) => (lower ? a.rate - b.rate : b.rate - a.rate));
  const bestOf = (t: string) => { const l = fss.ok ? fss.products.filter((p: any) => p.label === t && p.rate != null) : []; const lw = l[0]?.lowerBetter; return l.sort((a: any, b: any) => (lw ? a.rate - b.rate : b.rate - a.rate))[0]; };
  const riskEvents = groups.reduce((s: number, g: any) => s + g.eventCounts.risk + g.eventCounts.rumor, 0);
  const roeTop = [...groups].filter((g: any) => g.fin).sort((a: any, b: any) => b.fin.roe - a.fin.roe)[0];
  const dep = bestOf('정기예금'); const sav = bestOf('적금'); const mort = bestOf('주택담보대출');

  const kpis = [
    { label: '공시 상품', value: fss.ok ? (fss.counts.deposit + fss.counts.saving + fss.counts.mortgage + fss.counts.credit).toLocaleString('ko-KR') : '–', unit: '개', sub: fss.ok ? `기준 ${fss.dclsMonth}` : '조회 실패' },
    { label: '예금 최고금리', value: dep ? dep.rate.toFixed(2) : '–', unit: '%', sub: dep?.bank },
    { label: '적금 최고금리', value: sav ? sav.rate.toFixed(2) : '–', unit: '%', sub: sav?.bank },
    { label: '주담대 최저금리', value: mort ? mort.rate.toFixed(2) : '–', unit: '%', sub: mort?.bank },
    { label: '전자공시', value: dart.totals.filings.toLocaleString('ko-KR'), unit: '건', sub: '5대 그룹 · 12개월' },
    { label: '제재·해명 공시', value: riskEvents, unit: '건', sub: `최고 ${[...groups].sort((a: any, b: any) => b.riskIndex - a.riskIndex)[0].name}` },
    { label: 'ROE 최고', value: roeTop?.fin.roe.toFixed(1), unit: '%', sub: roeTop?.name },
  ];
  const filters = (
    <>
      <BiSelect label="상품 유형" value={type} onChange={setType} options={TYPES.map((t) => ({ value: t, label: t }))} />
      <BiSelect label="금융그룹" value={grp} onChange={setGrp} options={[{ value: 'all', label: '전체' }, ...groups.map((g: any) => ({ value: g.id, label: g.name }))]} />
    </>
  );

  // 공시 유형 구성
  const catSrc = sel ? sel.byCat : groups.reduce((acc: any, g: any) => { for (const [k, v] of Object.entries(g.byCat)) acc[k] = (acc[k] || 0) + (v as number); return acc; }, {});
  const catItems = Object.entries(catSrc).map(([k, v]) => ({ label: catLabel[k] ?? k, value: v as number, id: k })).filter((x) => x.value > 0)
    .map((x) => ({ ...x, color: x.id === 'risk' ? '#c2410c' : x.id === 'rumor' ? '#7c3aed' : undefined }));
  const monthly = dart.months.map((m: string, k: number) => (sel ? sel.monthly[k]?.n ?? 0 : groups.reduce((s: number, g: any) => s + (g.monthly[k]?.n ?? 0), 0)));
  const monthlyRisk = dart.months.map((m: string, k: number) => (sel ? [sel] : groups).reduce((s: number, g: any) => s + ((g.monthly[k]?.events ?? []).filter((e: string) => e === 'risk' || e === 'rumor').length), 0));
  const evList = (sel ? [sel] : groups).flatMap((g: any) => (g.events ?? []).map((e: any) => ({ ...e, g }))).filter((e: any) => e.type !== 'return').sort((a: any, b: any) => (b.date > a.date ? 1 : -1));
  const study = (sel ? [sel] : groups).flatMap((g: any) => (g.study ?? []).map((e: any) => ({ ...e, g }))).sort((a: any, b: any) => (b.date > a.date ? 1 : -1));
  const sc = dart.scorecard;

  return (
    <BiFrame eyebrow="분석 · 공공 금융 데이터" title="금감원 데이터 분석" subtitle="금융감독원 금융상품통합비교공시 금리 · OpenDART 전자공시 리스크" tabs={TABS} active={tab} onTab={setTab} filters={filters} kpis={kpis}>
      {tab === 'rates' && (!fss.ok ? <div className="bi-panel"><p className="bi-empty">금감원 API 조회 실패: {fss.error}</p></div> : (
        <div className="bi-grid">
          <Panel title={`은행별 ${type} ${lower ? '최저' : '최고'}금리`} note={type.includes('예금') || type === '적금' ? '12개월 · 우대 포함' : '공시 금리'}>
            <ColumnChart labels={banks} series={[{ name: type, color: NAVY, colors: banks.map((b) => INST_COLORS[BANK_ID[b]]), values: banks.map(best) }]} digits={2} height={260} width={420} min={Math.max(0, Math.floor(Math.min(...banks.map(best).filter((v) => v != null)) - 1))} max={Math.ceil(Math.max(...banks.map(best).filter((v) => v != null)) + 0.5)} />
          </Panel>
          <Panel title="은행별 상품 수" note={type}>
            <DonutChart parts={banks.map((b) => ({ label: b, value: prods.filter((p: any) => p.bank === b).length, color: INST_COLORS[BANK_ID[b]] }))} center={prods.length} sub="상품" />
          </Panel>
          <Panel title={`${type} 금리 순위`} note={lower ? '낮을수록 유리' : '높을수록 유리'}>
            <HBars rows={top.slice(0, 10).map((p: any, i: number) => ({ id: p.bank + p.name + i, label: `${p.bank} ${p.name}`, value: p.rate, color: INST_COLORS[BANK_ID[p.bank]] }))} digits={2} unit="%" labelWidth="48%" max={Math.max(...top.slice(0, 10).map((p: any) => p.rate)) * 1.18} />
          </Panel>
          <Panel title="은행별 금리 매트릭스" note={`공시 기준월 ${fss.dclsMonth} · 조회 ${new Date(fss.fetchedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}`} span={3}>
            <div className="bi-tablewrap">
              <table className="bi-table">
                <thead><tr><th>은행</th><th className="num">예금 상품</th><th className="num">예금 기본 최고</th><th>예금 우대 최고</th><th>대표 예금</th><th>적금 우대 최고</th><th>대표 적금</th><th>주담대 최저</th><th className="num">주담대 평균</th></tr></thead>
                <tbody>
                  {fss.deposit.rows.map((r: any, k: number) => (
                    <tr key={r.id}>
                      <th scope="row"><i className="bi-sw" style={{ background: INST_COLORS[r.id] }} />{r.name}</th><td className="num">{r.products}</td><td className="num">{r.baseMax?.toFixed(2) ?? '–'}%</td>
                      <td><BarCell value={r.prefMax} max={5} digits={2} unit="%" /></td><td className="muted">{r.bestName ?? '–'}</td>
                      <td><BarCell value={fss.saving.rows[k].prefMax} max={8} digits={2} unit="%" /></td><td className="muted">{fss.saving.rows[k].bestName ?? '–'}</td>
                      <td><BarCell value={fss.mortgage[k]?.minRate} max={6} digits={2} unit="%" color="#f4a582" /></td><td className="num">{fss.mortgage[k]?.avgRate?.toFixed(2) ?? '–'}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      ))}

      {tab === 'dart' && (
        <div className="bi-grid">
          <Panel title="공시 유형 구성" note={sel ? sel.name : '5대 그룹 전체'} span={2}>
            <Treemap items={catItems} height={260} />
          </Panel>
          <Panel title="공시 리스크 지수" note="제재×5 + 해명×3 + 정정비율÷10">
            <HBars rows={[...groups].sort((a: any, b: any) => b.riskIndex - a.riskIndex).map((g: any) => ({ id: g.id, label: g.name, value: g.riskIndex, color: g.riskIndex >= 10 ? '#c2410c' : '#8098f9' }))} digits={1} highlight={grp === 'all' ? undefined : grp} />
          </Panel>
          <Panel title="월별 공시 건수" note="막대 공시 · 점 제재·해명" span={2}>
            <Legend items={[{ label: '공시 건수', color: NAVY }, { label: '제재·해명 (×10)', color: '#c2410c' }]} />
            <ColumnChart labels={dart.months.map((m: string) => `${Number(m.slice(5))}월`)} series={[{ name: '공시', color: '#8098f9', values: monthly }]} dots={{ color: '#c2410c', values: monthlyRisk.map((v: number) => (v ? v * 10 : null)) }} digits={0} height={230} />
          </Panel>
          <Panel title="기재정정 비율" note="정정 공시 / 전체">
            <HBars rows={[...groups].sort((a: any, b: any) => b.correctionRate - a.correctionRate).map((g: any) => ({ id: g.id, label: g.name, value: g.correctionRate }))} digits={1} unit="%" highlight={grp === 'all' ? undefined : grp} color="#6172f3" />
          </Panel>
          <Panel title="주요 이벤트 공시" note="제재·해명·지배구조·ESG · DART 원문" span={3}>
            <div className="bi-tablewrap">
              <table className="bi-table">
                <thead><tr><th>일자</th><th>그룹</th><th>유형</th><th>공시 회사</th><th>보고서명</th></tr></thead>
                <tbody>
                  {evList.slice(0, 40).map((e: any, i: number) => (
                    <tr key={e.url + i}><td className="num">{e.date}</td><th scope="row"><i className="bi-sw" style={{ background: INST_COLORS[e.g.id] }} />{e.g.name}</th>
                      <td><span className={`bi-chip ${e.type}`}>{EVT[e.type] ?? e.label}</span></td><td className="muted">{e.corp}</td><td><a href={e.url} target="_blank" rel="noreferrer">{e.title}</a></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {tab === 'study' && (
        <div className="bi-grid">
          <Panel title="공시 전후 30일 부정률 변화" note="단위 %p · 흐린 막대 = 평상 범위(|z|<2)">
            <Diverging rows={study.slice(0, 18).map((e: any) => ({ label: `${e.date.slice(2)} ${e.g.name}`, value: e.delta, weak: Math.abs(e.z) < 2 }))} digits={1} />
          </Panel>
          <Panel title="이벤트 스터디 결과" note="z = 플라시보(평상시 7일 간격 표본) 대비" span={2}>
            <div className="bi-tablewrap">
              <table className="bi-table">
                <thead><tr><th>일자</th><th>그룹</th><th>유형</th><th>이벤트</th><th className="num">부정률 전 → 후</th><th className="num">변화</th><th>z</th><th>판정</th></tr></thead>
                <tbody>
                  {study.map((e: any, i: number) => (
                    <tr key={i} className={Math.abs(e.z) >= 2 ? 'hot' : ''}><td className="num">{e.date}</td><th scope="row">{e.g.name}</th><td><span className={`bi-chip ${e.type}`}>{EVT[e.type] ?? e.label}</span></td>
                      <td><a href={e.url} target="_blank" rel="noreferrer">{e.title}</a></td><td className="num">{e.before}% → {e.after}%</td>
                      <td className="num"><span className={`bi-trend ${e.delta > 0 ? 'down' : 'up'}`}>{e.delta > 0 ? '▲' : '▼'} {Math.abs(e.delta)}p</span></td>
                      <td><BarCell value={Math.abs(e.z)} max={3} digits={2} color={Math.abs(e.z) >= 2 ? '#dc2626' : '#cbd5e1'} /></td>
                      <td>{Math.abs(e.z) >= 2 ? <span className="bi-chip bad">유의</span> : <span className="bi-chip off">평상 범위</span>}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="bi-note">유의 이벤트 {study.filter((e: any) => Math.abs(e.z) >= 2).length} / {study.length}건</p>
          </Panel>
        </div>
      )}

      {tab === 'score' && (
        <div className="bi-grid">
          <Panel title="고객 · 리뷰 평균 별점" note="최근 12개월">
            <HBars rows={[...sc].sort((a: any, b: any) => b.customerStar - a.customerStar).map((s: any) => ({ id: s.id, label: s.name, value: s.customerStar }))} max={5} digits={2} highlight="post" />
          </Panel>
          <Panel title="투자자 · ROE" note={groups[0].fin?.basis}>
            <HBars rows={[...sc].filter((s: any) => s.roe != null).sort((a: any, b: any) => b.roe - a.roe).map((s: any) => ({ id: s.id, label: s.name, value: s.roe, color: INST_COLORS[s.id] }))} digits={2} unit="%" />
          </Panel>
          <Panel title="감독 · 공시 리스크 지수" note="낮을수록 양호">
            <HBars rows={[...sc].filter((s: any) => s.riskIndex != null).sort((a: any, b: any) => a.riskIndex - b.riskIndex).map((s: any) => ({ id: s.id, label: s.name, value: s.riskIndex, color: s.riskIndex >= 10 ? '#c2410c' : '#8098f9' }))} digits={1} />
          </Panel>
          <Panel title="멀티 스테이크홀더 스코어카드" note="괄호 = 순위 · 우체국은 공시 대상 아님" span={3}>
            <div className="bi-tablewrap">
              <table className="bi-table">
                <thead><tr><th>기관</th><th>리뷰 별점</th><th className="num">부정률</th><th>ROA</th><th>ROE</th><th className="num">주주환원 공시</th><th>리스크 지수</th><th className="num">공시 건수</th><th className="num">총자산</th><th className="num">순이익(연환산)</th></tr></thead>
                <tbody>
                  {sc.map((s: any) => { const g = groups.find((x: any) => x.id === s.id); return (
                    <tr key={s.id} className={s.id === 'post' ? 'me' : ''}>
                      <th scope="row"><i className="bi-sw" style={{ background: INST_COLORS[s.id] }} />{s.name}</th>
                      <td><BarCell value={s.customerStar} max={5} digits={2} /></td><td className="num">{s.customerNeg}% <small>({s.customerStarRank})</small></td>
                      <td>{s.roa == null ? <span className="muted">–</span> : <BarCell value={s.roa} max={1.2} digits={2} unit="%" color="#a4bcfd" />}</td>
                      <td>{s.roe == null ? <span className="muted">–</span> : <BarCell value={s.roe} max={15} digits={2} unit="%" color="#a4bcfd" />}</td>
                      <td className="num">{s.returnEvents ?? '–'}{s.returnEventsRank ? <small> ({s.returnEventsRank})</small> : ''}</td>
                      <td>{s.riskIndex == null ? <span className="muted">공시 대상 아님</span> : <BarCell value={s.riskIndex} max={20} digits={1} color={s.riskIndex >= 10 ? '#f4a582' : '#cbd5e1'} />}</td>
                      <td className="num">{s.disclosures ?? '–'}</td><td className="num">{jo(g?.fin?.assets)}</td><td className="num">{jo(g?.fin?.netIncomeY)}</td>
                    </tr>); })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </BiFrame>
  );
}
