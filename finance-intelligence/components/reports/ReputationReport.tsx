'use client';

import { useMemo, useState } from 'react';
import { LineChart, WordCloud } from '../charts/charts';
import { ColumnChart, DonutChart, HBars, BarCell, Diverging } from '../charts/bi';

const mLabel = (m: string) => `${Number(m.slice(5))}월`;
const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString('ko-KR');
const r1 = (v: number) => Math.round(v * 10) / 10;
const CH_COLOR: Record<string, string> = { news: '#0b2a55', blog: '#3a73b5', cafe: '#e8590c', kin: '#94a3b8' };
const TREND_COLOR: Record<string, string> = { 우체국: '#e8590c', KB국민: '#f59f00', 신한: '#3b5bdb', 하나: '#0ca678', 우리: '#1098ad' };

function Delta({ v, unit = '', invert = false, neutral = false }: { v: number | null; unit?: string; invert?: boolean; neutral?: boolean }) {
  if (v == null || Number.isNaN(v)) return <span className="delta">–</span>;
  const good = invert ? v < 0 : v > 0;
  const cls = v === 0 || neutral ? '' : good ? 'up' : 'down';
  return <span className={`delta ${cls}`}>{v > 0 ? '▲' : v < 0 ? '▼' : ''}{Math.abs(v)}{unit} <small>전월비</small></span>;
}

function Panel({ title, sub, children, className = '' }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rp-panel ${className}`}>
      <h2><i aria-hidden="true" />{title}{sub && <small>{sub}</small>}</h2>
      {children}
    </section>
  );
}

const SENT = { pos: '긍정', neu: '중립', neg: '부정' } as const;

function DocList({ docs, channels }: { docs: any[]; channels: any[] }) {
  if (!docs.length) return <p className="note">해당 문서 없음</p>;
  const chName = (id: string) => channels.find((c) => c.id === id)?.label ?? id;
  return (
    <ul className="rpx-docs">
      {docs.map((d) => (
        <li key={d.id}>
          <span className={`rpx-ch ${d.c}`}>{chName(d.c)}</span>
          <a href={d.l} target="_blank" rel="noopener noreferrer">{d.t}</a>
          <em>{d.src} · {d.dt?.slice(5).replace('-', '.')}</em>
        </li>
      ))}
    </ul>
  );
}

export default function ReputationReport({ data }: { data: any }) {
  const { months, monthly, topics, channels } = data;
  const collected = new Date(data.collectedAt);
  const [mi, setMi] = useState(collected.getDate() < 10 && months.length > 1 ? months.length - 2 : months.length - 1);
  const m = months[mi];
  const cur = monthly[mi];
  const prev = mi > 0 ? monthly[mi - 1] : null;
  const partial = mi === months.length - 1;
  const [yy, mm] = m.split('-');

  const view = useMemo(() => {
    const topicRows = topics.map((t: any) => {
      const x = cur.tp[t.id]; const p = prev?.tp[t.id];
      const net = x.n ? r1(((x.pos - x.neg) / x.n) * 100) : null;
      const pnet = p?.n ? r1(((p.pos - p.neg) / p.n) * 100) : null;
      return { ...t, n: x.n, pos: x.pos, neg: x.neg, net, dn: net != null && pnet != null ? r1(net - pnet) : null, negShare: x.n ? r1((x.neg / x.n) * 100) : 0 };
    }).sort((a: any, b: any) => b.n - a.n);

    // 이슈 경보: 분야별 부정 언급 건수를 직전 6개월과 비교 (z ≥ 2 또는 평소의 2배 이상, 5건 이상)
    const alerts = topics.map((t: any) => {
      const c = cur.tp[t.id].neg;
      const hist: number[] = [];
      for (let k = Math.max(0, mi - 6); k < mi; k++) if (monthly[k].n) hist.push(monthly[k].tp[t.id].neg);
      if (hist.length < 3 || c < 5) return null;
      const mean = hist.reduce((s, v) => s + v, 0) / hist.length;
      const sd = Math.sqrt(hist.reduce((s, v) => s + (v - mean) ** 2, 0) / hist.length) || 1;
      const z = (c - mean) / sd;
      return z >= 2 || (mean > 0 && c >= mean * 2) ? { ...t, cnt: c, mean: r1(mean), z: r1(z) } : null;
    }).filter(Boolean).sort((a: any, b: any) => b.z - a.z);

    const heatMax = Math.max(1, ...monthly.flatMap((x: any) => topics.map((t: any) => x.tp[t.id].n)));
    const news = cur.sources.filter((s: any) => s.c === 'news').slice(0, 10);
    const comm = cur.sources.filter((s: any) => s.c !== 'news').slice(0, 10);
    return { topicRows, alerts, heatMax, news, comm };
  }, [topics, cur, prev, mi, monthly]);

  const pct = (a: number, b: number | undefined) => (b ? r1(((a - b) / b) * 100) : null);
  const topTopic = view.topicRows[0];
  const worstTopic = [...view.topicRows].filter((t: any) => t.n >= 5).sort((a: any, b: any) => (a.net ?? 0) - (b.net ?? 0))[0];
  const negSet = new Set(cur.kw.filter((k: any) => k.neg / k.n >= 0.5).map((k: any) => k.w));
  const trend = data.trend;

  return (
    <main className="rp">
      <div className="rp-top no-print">
        <label htmlFor="month">분석 월</label>
        <select id="month" value={mi} onChange={(e) => setMi(Number(e.target.value))}>
          {months.map((x: string, k: number) => <option key={x} value={k}>{x.replace('-', '년 ')}월</option>)}
        </select>
        <button type="button" className="btn" onClick={() => window.print()}>PDF로 저장 · 인쇄</button>
      </div>

      <header className="rp-head">
        <div className="rp-title">
          <strong>우체국 인터넷 평판 분석</strong>
          <span>|</span>
          <span>{yy}년 {Number(mm)}월 분석 리포트</span>
          <em>{partial ? '진행 중' : '월간'}</em>
        </div>
        <p>※ 네이버 뉴스·블로그·카페·지식iN에서 ‘우체국·우정사업본부’를 언급한 문서 {fmt(cur.n)}건 분석{partial ? ` (1일~${collected.getDate()}일)` : ''}</p>
      </header>

      <section className="rp-kpis rpx-kpis" aria-label="당월 요약">
        <div><span>총 언급량</span><b>{fmt(cur.n)}건</b><Delta v={prev ? pct(cur.n, prev.n) : null} unit="%" neutral /></div>
        <div><span>순평판지수</span><b>{cur.net ?? '–'}</b><Delta v={prev?.net != null && cur.net != null ? r1(cur.net - prev.net) : null} unit="p" /></div>
        <div><span>부정 비중</span><b>{cur.negRate ?? '–'}%</b><Delta v={prev?.negRate != null && cur.negRate != null ? r1(cur.negRate - prev.negRate) : null} unit="p" invert /></div>
        <div><span>뉴스 보도량</span><b>{fmt(cur.ch.news)}건</b><Delta v={prev ? pct(cur.ch.news, prev.ch.news) : null} unit="%" neutral /></div>
        <div><span>최다 언급 분야</span><b>{topTopic?.n ? topTopic.label : '–'}</b><span className="delta">{topTopic?.n ? `${fmt(topTopic.n)}건` : ''}</span></div>
        <div><span>리스크 경보</span><b className={view.alerts.length ? 'warn' : ''}>{view.alerts.length}건</b><span className="delta">{worstTopic ? `최저 평판: ${worstTopic.label}` : ''}</span></div>
      </section>

      <section className="rp-panel rp-brief" aria-label="이달의 요약과 이슈 경보">
        <h2><i aria-hidden="true" />이달의 요약 · 리스크 경보<small>분야별 부정 언급, 직전 6개월 대비 급증(z≥2 또는 2배)</small></h2>
        <div className="rp-brief-grid">
          <ul>
            <li>언급 <b>{fmt(cur.n)}건</b>{prev ? ` (전월 ${fmt(prev.n)}건)` : ''} · 순평판 <b>{cur.net ?? '–'}</b> · 부정 <b>{cur.negRate ?? '–'}%</b></li>
            <li>최다 언급 분야 <b>{topTopic?.label ?? '–'}</b>{worstTopic ? <> · 평판 최저 분야 <b>{worstTopic.label}</b>({worstTopic.net})</> : null}</li>
            <li>핵심 키워드 <b>{cur.kw.slice(0, 5).map((k: any) => k.w).join(' · ') || '–'}</b></li>
          </ul>
          <div className="rp-alerts">
            {view.alerts.length === 0 ? <p className="note">이번 달 급증 경보 없음</p> : view.alerts.map((a: any) => (
              <div key={a.id} className="rp-alert"><span>경보</span><b>{a.label}</b><em>부정 {a.cnt}건 (평소 {a.mean}건, z={a.z})</em></div>
            ))}
          </div>
        </div>
      </section>

      <div className="rp-grid">
        <Panel title="월별 언급량" sub="선택 월 강조">
          <ColumnChart labels={months.map(mLabel)} width={560} digits={0}
            series={[{ name: '언급량', color: '#94a3b8', colors: months.map((_: string, k: number) => (k === mi ? '#e8590c' : '#3a73b5')), values: monthly.map((x: any) => x.n) }]} />
        </Panel>

        <Panel title="채널 구성" sub={`${Number(mm)}월`}>
          <DonutChart center={fmt(cur.n)} sub="건" parts={channels.map((c: any) => ({ label: c.label, value: cur.ch[c.id], color: CH_COLOR[c.id] }))} />
        </Panel>

        <Panel title="월별 순평판지수" sub="긍정% − 부정%">
          <div className="legend">
            <span><i className="sw" style={{ background: '#e8590c' }} />순평판지수</span>
            <span><i className="sw" style={{ background: '#94a3b8' }} />부정 비중(%)</span>
          </div>
          <LineChart labels={months.map(mLabel)} width={560} min={-100} max={100} zeroLine ariaLabel="월별 순평판지수"
            series={[
              { name: '순평판', color: '#e8590c', bold: true, labelLast: true, values: monthly.map((x: any) => (x.n >= 10 ? x.net : null)) },
              { name: '부정 비중', color: '#94a3b8', values: monthly.map((x: any) => (x.n >= 10 ? x.negRate : null)) },
            ]} />
        </Panel>

        <Panel title="이슈 키워드" sub="글자 크기 = 언급 문서 수 · 주황 = 부정 문서 50% 이상">
          <WordCloud words={cur.kw.slice(0, 36)} colorOf={(w: any, t: number) => (negSet.has(w.w) ? (t > 0.4 ? '#d9480f' : '#f76707') : ['#0b2a55', '#1f4e8c', '#3a73b5', '#5c940d', '#6a9bd1'][w.w.length % 5])} />
        </Panel>

        <Panel title="분야별 평판 현황" sub={`${Number(mm)}월 · 언급 많은 순`} className="wide">
          <div className="rpx-split">
            <div className="scroll">
              <table className="rp-table rpx-table">
                <thead><tr><th>분야</th><th>언급</th><th>긍정</th><th>부정</th><th>부정 비중</th><th>순평판</th><th>전월비</th></tr></thead>
                <tbody>
                  {view.topicRows.map((t: any) => (
                    <tr key={t.id}>
                      <th>{t.label}</th>
                      <td className="num"><BarCell value={t.n} max={view.topicRows[0].n} digits={0} /></td>
                      <td className="num">{fmt(t.pos)}</td>
                      <td className="num">{fmt(t.neg)}</td>
                      <td className="num"><BarCell value={t.negShare} max={100} unit="%" color="#f4a3a3" /></td>
                      <td className={`num b ${t.net != null && t.net < 0 ? 'down' : 'up'}`}>{t.net ?? '–'}</td>
                      <td className="num"><Delta v={t.dn} unit="p" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <h3 className="rpx-h3">분야별 순평판</h3>
              <Diverging digits={1} rows={view.topicRows.filter((t: any) => t.n >= 3).map((t: any) => ({ label: t.label, value: t.net ?? 0, weak: t.n < 10 }))} />
            </div>
          </div>
        </Panel>

        <Panel title="분야 × 월 언급 추이" sub="색 진하기 = 언급량" className="wide">
          <div className="scroll">
            <table className="rp-table rpx-heat">
              <thead><tr><th>분야</th>{months.map((x: string, k: number) => <th key={x} className={k === mi ? 'sel' : ''}>{mLabel(x)}</th>)}</tr></thead>
              <tbody>
                {topics.map((t: any) => (
                  <tr key={t.id}>
                    <th>{t.label}</th>
                    {monthly.map((x: any, k: number) => {
                      const v = x.tp[t.id]; const a = v.n / view.heatMax;
                      const negHeavy = v.n >= 5 && v.neg / v.n >= 0.4;
                      return (
                        <td key={k} className={k === mi ? 'sel' : ''} title={`${t.label} ${mLabel(x.m)}: ${v.n}건 (부정 ${v.neg})`}
                          style={{ background: v.n ? `color-mix(in srgb, ${negHeavy ? '#e8590c' : '#1f4e8c'} ${Math.round(8 + a * 70)}%, white)` : undefined, color: a > 0.55 ? '#fff' : undefined }}>
                          {v.n || ''}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">주황 = 부정 문서 40% 이상인 칸</p>
        </Panel>

        <Panel title="보도 언론사 Top 10" sub={`${Number(mm)}월 뉴스`}>
          {view.news.length ? <HBars labelWidth="34%" rows={view.news.map((s: any) => ({ id: s.src, label: s.src, value: s.n }))} unit="건" /> : <p className="note">해당 월 기사 없음</p>}
        </Panel>

        <Panel title="커뮤니티 언급 Top 10" sub="블로그·카페·지식iN">
          {view.comm.length ? <HBars labelWidth="34%" color="#3a73b5" rows={view.comm.map((s: any) => ({ id: `${s.c}${s.src}`, label: s.src, value: s.n }))} unit="건" /> : <p className="note">해당 월 문서 없음</p>}
        </Panel>

        <Panel title="주요 부정 이슈" sub="뉴스 우선 · 최신순">
          <DocList docs={cur.top.neg} channels={channels} />
        </Panel>

        <Panel title="주요 긍정 이슈" sub="뉴스 우선 · 최신순">
          <DocList docs={cur.top.pos} channels={channels} />
        </Panel>

        {trend && (
          <Panel title="검색 관심도" sub="네이버 데이터랩 · 기간 내 최대=100" className="wide">
            <div className="legend">{trend.groups.map((g: any) => <span key={g.name}><i className="sw" style={{ background: TREND_COLOR[g.name] ?? '#94a3b8' }} />{g.name}</span>)}</div>
            <LineChart labels={months.map(mLabel)} width={1100} height={240} max={100} ariaLabel="검색 관심도"
              series={trend.groups.map((g: any) => ({ name: g.name, color: TREND_COLOR[g.name] ?? '#94a3b8', bold: g.name === '우체국', labelLast: g.name === '우체국', values: months.map((x: string) => { const v = g.data.find((d: any) => d.m === x)?.v; return v == null ? null : r1(v); }) }))} />
          </Panel>
        )}
      </div>

      <p className="rpx-foot">
        출처: {data.method.source} · {data.method.relevance} · 감성: {data.method.sentiment} · {data.method.undated} · 누적 {fmt(data.totals.docs)}건 · 수집 {collected.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
      </p>
    </main>
  );
}

/** 수집 전 상태 */
export function ReputationPending() {
  return (
    <main className="rp">
      <header className="rp-head">
        <div className="rp-title"><strong>우체국 인터넷 평판 분석</strong><span>|</span><span>수집 대기</span><em>준비 중</em></div>
        <p>※ 네이버 뉴스·블로그·카페·지식iN의 ‘우체국·우정사업본부’ 언급 문서를 수집해 분석합니다.</p>
      </header>
      <section className="rp-panel">
        <h2><i aria-hidden="true" />수집 파이프라인 상태</h2>
        <table className="rp-table rpx-table" style={{ minWidth: 0 }}>
          <tbody>
            <tr><th>데이터 소스</th><td>네이버 검색 API — 뉴스 · 블로그 · 카페 · 지식iN (+ 데이터랩 검색어 트렌드)</td></tr>
            <tr><th>수집 범위</th><td>우체국 금융·보험·카드·디지털·우편·택배·창구·사칭사기·사회공헌·경영정책 검색어 18종</td></tr>
            <tr><th>상태</th><td><b className="down">네이버 앱 API 권한 대기</b> — 개발자센터 › 내 애플리케이션 › API 설정에서 ‘검색’ 추가 필요</td></tr>
            <tr><th>워크플로</th><td>reputation.yml · 매일 수집 → 분석 → data/reputation.json</td></tr>
          </tbody>
        </table>
      </section>
    </main>
  );
}
