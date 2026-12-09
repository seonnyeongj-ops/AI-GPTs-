'use client';

import { useMemo, useState } from 'react';
import { LineChart, BarPair, WordCloud, MiniBar, INST_COLORS } from '../charts/charts';

const mLabel = (m) => `${Number(m.slice(5))}월`;
const fmt = (n) => (n ?? 0).toLocaleString('ko-KR');
const delta = (cur, prev) => {
  if (prev == null || cur == null) return null;
  return Math.round((cur - prev) * 10) / 10;
};
const pctChange = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);

function Delta({ v, unit = "", invert = false, neutral = false }) {
  if (v == null) return <span className="delta">–</span>;
  const good = invert ? v < 0 : v > 0;
  const cls = v === 0 || neutral ? "" : good ? "up" : "down";
  return <span className={`delta ${cls}`}>{v > 0 ? '▲' : v < 0 ? '▼' : ''}{Math.abs(v)}{unit}</span>;
}

function Panel({ title, sub, children, className = '' }) {
  return (
    <section className={`rp-panel ${className}`}>
      <h2><i aria-hidden="true" />{title}{sub && <small>{sub}</small>}</h2>
      {children}
    </section>
  );
}

export default function ReportView({ data, fss, dart }) {
  const { months, insts, topics } = data;
  const [mi, setMi] = useState(new Date(data.collectedAt).getDate() < 25 && months.length > 1 ? months.length - 2 : months.length - 1);
  const [buzzMode, setBuzzMode] = useState('count');
  const m = months[mi];
  const prevI = mi > 0 ? mi - 1 : null;
  const post = insts.find((i) => i.id === 'post');
  const banks = insts.filter((i) => i.id !== 'post');
  const collected = new Date(data.collectedAt);
  const partial = m === months.at(-1);
  const [yy, mm] = m.split('-');

  const cur = (i) => i.monthly[mi];
  const prev = (i) => (prevI != null ? i.monthly[prevI] : null);

  const view = useMemo(() => {
    const totalByMonth = months.map((_, k) => insts.reduce((s, i) => s + i.monthly[k].n, 0));
    const postByMonth = post.monthly.map((x) => x.n);
    const buzz = insts.map((i) => {
      const vals = i.monthly.map((x) => x.n);
      const base = vals.find((v) => v > 0) || 1;
      return {
        name: i.name, color: INST_COLORS[i.id], bold: i.id === 'post', labelLast: i.id === 'post',
        values: buzzMode === 'count' ? vals : vals.map((v) => Math.round((v / base) * 100)),
      };
    });
    const sent = insts.map((i) => ({
      name: i.name, color: INST_COLORS[i.id], bold: i.id === 'post', labelLast: i.id === 'post',
      values: i.monthly.map((x) => (x.n >= 10 ? x.net : null)),
    }));
    const bankAvgNet = (k) => {
      const ok = banks.map((b) => b.monthly[k]).filter((x) => x.n >= 10);
      return ok.length ? Math.round((ok.reduce((s, x) => s + x.net, 0) / ok.length) * 10) / 10 : null;
    };
    return { totalByMonth, postByMonth, buzz, sent, bankAvgNet };
  }, [months, insts, post, banks, buzzMode]);

  const pc = cur(post);
  const pp = prev(post);
  const topTopic = topics.map((t) => ({ ...t, n: pc.topics[t.id] })).sort((a, b) => b.n - a.n)[0];
  const industry = view.bankAvgNet(mi);
  const industryPrev = prevI != null ? view.bankAvgNet(prevI) : null;
  const maxN = Math.max(...insts.map((i) => cur(i).n));
  const cloudWords = pc.kw.slice(0, 36);
  const negSet = new Set(pc.kwNeg.map((k) => k.w));

  // 금감원 공시 상품: 상품군별 금리 순위 (예적금 = 12개월 최고 우대금리 높은 순, 대출 = 최저금리 낮은 순)
  const fssGroups = ['정기예금', '적금', '주택담보대출', '신용대출'];
  const fssRows = fss?.ok ? fssGroups.map((g) => {
    const all = fss.products.filter((p) => p.label === g);
    const lower = all[0]?.lowerBetter;
    const ranked = all.filter((p) => p.rate != null).sort((a, b) => (lower ? a.rate - b.rate : b.rate - a.rate));
    return { g, total: all.length, best: ranked[0]?.rate ?? null, lower, names: ranked.slice(0, 5).map((p) => `${p.bank} ${p.name} (${p.rate.toFixed(2)}%)`) };
  }) : [];
  const fssMax = Math.max(1, ...fssRows.map((r) => r.total));

  const topicMax = Math.max(1, ...insts.flatMap((i) => topics.map((t) => cur(i).topics[t.id])));

  // 이슈 경보: 선택 월의 업무영역별 부정 언급 비율을 직전 6개월과 비교 (z ≥ 2 또는 2배 이상, 3건 이상)
  const alertsOf = (inst) => data.allTopics.map((t) => {
    const rate = (k) => (inst.monthly[k].n ? (inst.monthly[k].topics[t.id] / inst.monthly[k].n) * 100 : null);
    const c = rate(mi);
    const hist = [];
    for (let k = Math.max(0, mi - 6); k < mi; k++) if (rate(k) != null) hist.push(rate(k));
    if (c == null || hist.length < 3) return null;
    const mean = hist.reduce((s, v) => s + v, 0) / hist.length;
    const sd = Math.sqrt(hist.reduce((s, v) => s + (v - mean) ** 2, 0) / hist.length) || 1;
    const z = (c - mean) / sd;
    const cnt = inst.monthly[mi].topics[t.id];
    return (z >= 2 || (mean > 0 && c >= mean * 2)) && cnt >= 3 ? { ...t, cur: Math.round(c * 10) / 10, mean: Math.round(mean * 10) / 10, z: Math.round(z * 10) / 10, cnt } : null;
  }).filter(Boolean).sort((a, b) => b.z - a.z);
  const postAlerts = alertsOf(post);
  const bankAlertsAll = banks.flatMap((b) => alertsOf(b).map((a) => ({ ...a, inst: b.name })));
  const commonIds = [...new Set(bankAlertsAll.map((a) => a.id))].filter((id) => bankAlertsAll.filter((a) => a.id === id).length >= 3);
  const common = commonIds.map((id) => ({ label: data.allTopics.find((t) => t.id === id).label, insts: bankAlertsAll.filter((a) => a.id === id).map((a) => a.inst) }));
  const bankAlerts = bankAlertsAll.filter((a) => !commonIds.includes(a.id));
  const topTerms = pc.kw.slice(0, 3).map((k) => k.w);

  return (
    <main className="rp">
      <div className="rp-top no-print">
        <label htmlFor="month">분석 월</label>
        <select id="month" value={mi} onChange={(e) => setMi(Number(e.target.value))}>
          {months.map((x, k) => <option key={x} value={k}>{x.replace('-', '년 ')}월</option>)}
        </select>
        <button type="button" className="btn" onClick={() => window.print()}>PDF로 저장 · 인쇄</button>
      </div>

      <header className="rp-head">
        <div className="rp-title">
          <strong>인터넷 평판 분석</strong>
          <span>|</span>
          <span>{yy}년 {Number(mm)}월 분석 리포트</span>
          <em>{partial ? '진행 중' : '월간'}</em>
        </div>
        <p>
          ※ {yy}년 {Number(mm)}월{partial ? ` 1일~${collected.getDate()}일` : ' 한 달 동안'} 발생한 외부 데이터(앱 리뷰, 금감원 공시)를 대상으로 분석한 결과입니다.
        </p>
      </header>

      <section className="rp-kpis" aria-label="당월 요약">
        <div><span>우체국 리뷰 건수</span><b>{fmt(pc.n)}건</b><Delta v={pp ? pctChange(pc.n, pp.n) : null} unit="%" neutral /></div>
        <div><span>우체국 순감성지수</span><b>{pc.n >= 10 ? pc.net : '표본 부족'}</b><Delta v={pp && pc.n >= 10 && pp.n >= 10 ? delta(pc.net, pp.net) : null} unit="p" /></div>
        <div><span>5대 은행 평균 순감성</span><b>{industry ?? '–'}</b><Delta v={delta(industry, industryPrev)} unit="p" /></div>
        <div><span>우체국 최다 불만 업무영역</span><b>{topTopic.n ? topTopic.label : '–'}</b><span className="delta">{topTopic.n ? `부정 리뷰 ${topTopic.n}건` : ''}</span></div>
      </section>

      <section className="rp-panel rp-brief" aria-label="이달의 요약과 이슈 경보">
        <h2><i aria-hidden="true" />이달의 요약 · 이슈 경보<small>직전 6개월 대비 부정 언급 비율 급증 영역 (z≥2 또는 2배 이상)</small></h2>
        <div className="rp-brief-grid">
          <ul>
            <li>우체국 리뷰 <b>{fmt(pc.n)}건</b>, 순감성 <b>{pc.n >= 10 ? pc.net : '표본 부족'}</b>{industry != null && pc.n >= 10 ? ` (5대 은행 평균 ${industry}, ${pc.net >= industry ? '상회' : '하회'})` : ''}.</li>
            <li>부정 리뷰에서 가장 많이 언급된 업무영역은 <b>{topTopic.n ? topTopic.label : '–'}</b>{topTopic.n ? `(${topTopic.n}건)` : ''}입니다.</li>
            <li>고객이 많이 언급한 업무 용어: <b>{topTerms.join(', ') || '–'}</b>.</li>
          </ul>
          <div className="rp-alerts">
            {postAlerts.length === 0 ? <p className="note">우체국: 이번 달 급증 경보 없음</p> : postAlerts.map((a) => (
              <div key={a.id} className="rp-alert"><span>경보</span><b>{a.label}</b><em>부정 언급 비율 {a.cur}% (평소 {a.mean}%) · {a.cnt}건</em></div>
            ))}
            {common.map((c) => (
              <div key={c.label} className="rp-alert common"><span>업계 공통</span><b>{c.label}</b><em>{c.insts.join('·')} 동시 경보 — 외부 요인(OS·보안 정책 변경 등) 점검 필요</em></div>
            ))}
            {bankAlerts.length > 0 && <p className="note">개별 기관 경보: {bankAlerts.map((a) => `${a.inst} ${a.label}(${a.cur}%)`).join(' · ')}</p>}
          </div>
        </div>
      </section>

      <div className="rp-grid">
        <Panel title="월별 수집 현황" sub="Google Play 리뷰 기준">
          <div className="legend">
            <span><i className="sw" style={{ background: '#f59f00' }} />우체국 수집건수</span>
            <span><i className="sw" style={{ background: '#ced4da' }} />전체 수집건수(6개 기관)</span>
          </div>
          <BarPair labels={months.map(mLabel)} a={view.postByMonth} b={view.totalByMonth} aName="우체국" bName="전체" />
        </Panel>

        <Panel title="이달의 이슈" sub="우체국 리뷰 업무 용어 (감정어 제외)">
          <WordCloud
            words={cloudWords}
            colorOf={(w, t) => (negSet.has(w.w) ? (t > 0.4 ? '#d9480f' : '#f76707') : t > 0.4 ? '#c2255c' : ['#1c7ed6', '#e8590c', '#5c940d', '#ae3ec9', '#f59f00'][w.w.length % 5])}
          />
          <p className="note">주황 = 언급의 절반 이상이 부정 리뷰인 용어. 글자 크기 = 언급 리뷰 수.</p>
        </Panel>

        <Panel title="월별 은행 Buzz 현황" sub="고객 리뷰 언급량">
          <div className="rp-row">
            <div className="legend">
              {insts.map((i) => <span key={i.id}><i className="sw" style={{ background: INST_COLORS[i.id] }} />{i.name}</span>)}
            </div>
            <div className="seg" role="group" aria-label="Buzz 표시 방식">
              <button type="button" aria-pressed={buzzMode === 'count'} onClick={() => setBuzzMode('count')}>건수</button>
              <button type="button" aria-pressed={buzzMode === 'index'} onClick={() => setBuzzMode('index')}>지수(첫 달=100)</button>
            </div>
          </div>
          <LineChart labels={months.map(mLabel)} series={view.buzz} ariaLabel="기관별 월별 리뷰 언급량" />
        </Panel>

        <Panel title="월별 감성지수 현황" sub="긍정% − 부정%, 월 10건 이상">
          <div className="legend">
            {insts.map((i) => <span key={i.id}><i className="sw" style={{ background: INST_COLORS[i.id] }} />{i.name}</span>)}
          </div>
          <LineChart labels={months.map(mLabel)} series={view.sent} min={-100} max={100} zeroLine ariaLabel="기관별 월별 순감성지수" />
        </Panel>

        <Panel title="당월 은행별 관련 이슈 현황" className="wide">
          <div className="scroll">
            <table className="rp-table">
              <thead>
                <tr><th>기관</th><th>건수</th><th className="num">전월비</th><th className="num">순감성</th><th colSpan="5">연관 업무 용어</th></tr>
              </thead>
              <tbody>
                {insts.map((i) => {
                  const c = cur(i);
                  const p = prev(i);
                  return (
                    <tr key={i.id} className={i.id === 'post' ? 'me' : ''}>
                      <th scope="row">{i.name}</th>
                      <td className="cnt"><MiniBar value={c.n} max={maxN} color={i.id === 'post' ? '#f59f00' : '#74c0fc'} /><span>{fmt(c.n)}건</span></td>
                      <td className="num"><Delta v={p ? pctChange(c.n, p.n) : null} unit="%" neutral /></td>
                      <td className="num" style={{ color: c.net == null ? undefined : c.net >= 0 ? '#1d4ed8' : '#c2410c', fontWeight: 700 }}>{c.n >= 10 ? c.net : '–'}</td>
                      {Array.from({ length: 5 }, (_, k) => <td key={k} className="kwcell">{c.kw[k]?.w ?? ''}</td>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="당월 주요 공시 현황" sub="금융감독원 전자공시(OpenDART) · 5대 금융지주·은행 · 증권발행·지분변동 보고 제외" className="wide">
          {(() => {
            const dm = dart?.months.indexOf(m) ?? -1;
            if (!dart || dm < 0) return <p className="note">이 달의 공시 데이터가 없습니다.</p>;
            const KEY = { risk: '제재·소송', rumor: '풍문 해명', governance: '지배구조', shareholder: '주주환원', results: '실적·IR' };
            return (
              <div className="scroll">
                <table className="rp-table">
                  <thead><tr><th>그룹</th>{Object.values(KEY).map((k) => <th key={k} className="num">{k}</th>)}<th colSpan="2">주요 공시 (DART 원문)</th></tr></thead>
                  <tbody>
                    {dart.groups.map((g) => {
                      const c = g.monthly[dm].cats;
                      const items = g.recent.filter((f) => f.date.startsWith(m)).sort((a, b) => { const r = (x) => { const i = ['risk', 'rumor', 'governance', 'shareholder', 'results'].indexOf(x.cat); return i < 0 ? 9 : i; }; return r(a) - r(b); }).slice(0, 2);
                      return (
                        <tr key={g.id}>
                          <th scope="row">{g.name}</th>
                          {Object.keys(KEY).map((k) => <td key={k} className="num" style={(k === 'risk' || k === 'rumor') && c[k] ? { background: '#ffedd5', color: '#9a3412', fontWeight: 700 } : undefined}>{c[k] || ''}</td>)}
                          {[0, 1].map((k) => <td key={k} className="kwcell" style={{ textAlign: 'left' }}>{items[k] ? <a href={items[k].url} target="_blank" rel="noreferrer">{items[k].date.slice(5)} {items[k].title}</a> : ''}</td>)}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
          <p className="note">우정사업본부는 공시 대상이 아니어서 포함되지 않습니다. 리스크(제재·소송)와 풍문 해명이 있는 칸은 주황색으로 표시합니다.</p>
        </Panel>

        <Panel title="당월 업무영역별 불만 현황" sub="부정 리뷰(1~2점)에서 업무영역별 언급 건수 · 상위 9개 영역" className="wide">
          <div className="scroll">
            <table className="rp-table">
              <thead>
                <tr><th>기관</th><th className="num">부정 리뷰</th>{topics.map((t) => <th key={t.id} className="num">{t.label}</th>)}</tr>
              </thead>
              <tbody>
                {insts.map((i) => {
                  const c = cur(i);
                  return (
                    <tr key={i.id} className={i.id === 'post' ? 'me' : ''}>
                      <th scope="row">{i.name}</th>
                      <td className="num">{fmt(c.neg)}</td>
                      {topics.map((t) => {
                        const v = c.topics[t.id];
                        const a = v / topicMax;
                        return <td key={t.id} className="num hcell" style={{ background: `rgba(247,103,7,${(a * 0.55).toFixed(2)})`, color: a > 0.6 ? '#fff' : undefined }}>{v || ''}</td>;
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="note">한 리뷰가 여러 유형에 동시에 해당할 수 있습니다.</p>
        </Panel>

        <Panel title="당월 금융상품 공시 현황" sub="금융감독원 금융상품통합비교공시 · 5대 은행 · 금리 순위" className="wide">
          {!fss?.ok ? (
            <p className="note warn">금감원 공시 데이터를 불러오지 못했습니다{fss?.error ? `: ${fss.error}` : ''}. 잠시 후 다시 확인해 주세요.</p>
          ) : (
            <div className="scroll">
              <table className="rp-table">
                <thead><tr><th>상품군</th><th>공시 상품</th><th className="num">대표 금리</th><th colSpan="5">금리 상위 상품 (예적금 = 12개월 최고 우대금리, 대출 = 최저금리)</th></tr></thead>
                <tbody>
                  {fssRows.map((r) => (
                    <tr key={r.g}>
                      <th scope="row">{r.g}</th>
                      <td className="cnt"><MiniBar value={r.total} max={fssMax} color="#ffd43b" /><span>{fmt(r.total)}건</span></td>
                      <td className="num">{r.best != null ? `${r.lower ? '최저 ' : '최고 '}${r.best.toFixed(2)}%` : '–'}</td>
                      {Array.from({ length: 5 }, (_, k) => <td key={k} className="kwcell">{r.names[k] ?? ''}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {fss?.ok && <p className="note">금감원 공시 기준월 {fss.dclsMonth ?? '–'} · 조회 {new Date(fss.fetchedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}. 우체국 상품은 금감원 공시 대상이 아니어서 포함되지 않습니다.</p>}
        </Panel>
      </div>
    </main>
  );
}
