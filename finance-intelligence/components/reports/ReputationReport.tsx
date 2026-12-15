'use client';

import { useMemo, useState } from 'react';
import type React from 'react';
import { LineChart, WordCloud } from '../charts/charts';
import { ColumnChart, DonutChart, HBars, BarCell, Diverging } from '../charts/bi';
import { BiFrame, BiSelect, Panel, Legend, PageHead } from '../kpi/BiFrame';

const mLabel = (m: string) => `${Number(m.slice(5))}월`;
const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString('ko-KR');
const r1 = (v: number) => Math.round(v * 10) / 10;
const mergeSrc = (rows: any[]) => { const m = new Map<string, any>(); for (const r of rows) { const e = m.get(r.src) ?? { c: r.c, src: r.src, n: 0, neg: 0 }; e.n += r.n; e.neg += r.neg; m.set(r.src, e); } return [...m.values()].sort((a, b) => b.n - a.n); };
const CH_COLOR: Record<string, string> = { news: '#444ce7', media: '#8098f9', press: '#ef6820' };
const TREND_COLOR: Record<string, string> = { 우체국: '#ef6820', KB국민: '#f79009', 신한: '#444ce7', 하나: '#12b76a', 우리: '#0ba5ec' };
const S_COLOR = { pos: '#444ce7', neu: '#d0d5dd', neg: '#f04438' };
const S_LABEL: Record<string, string> = { pos: '긍정', neu: '중립', neg: '부정' };
const TABS = [{ id: 'overview', label: '개요' }, { id: 'topics', label: '분야 · 이슈' }, { id: 'channels', label: '채널 · 매체' }, { id: 'docs', label: '주요 문서' }];

function Dl({ v, unit = '', invert = false }: { v: number | null; unit?: string; invert?: boolean }) {
  if (v == null || Number.isNaN(v)) return <span className="dlt flat">–</span>;
  const good = invert ? v < 0 : v > 0;
  return <span className={`dlt ${v === 0 ? 'flat' : good ? 'up' : 'down'}`}>{v > 0 ? '▲' : v < 0 ? '▼' : ''}{Math.abs(v)}{unit}</span>;
}

function DocTable({ docs, channels, topics }: { docs: any[]; channels: any[]; topics: any[] }) {
  if (!docs.length) return <p className="bi-empty">해당 문서 없음</p>;
  const ch = (id: string) => channels.find((c) => c.id === id)?.label ?? id;
  const tp = (id: string) => topics.find((t) => t.id === id)?.label ?? id;
  return (
    <div className="bi-tablewrap">
      <table className="bi-table rx-docs">
        <thead><tr><th>감성</th><th>채널</th><th>제목</th><th>분야</th><th>출처</th><th className="num">일자</th></tr></thead>
        <tbody>
          {docs.map((d) => (
            <tr key={d.id}>
              <td><span className={`bi-chip ${d.s === 'neg' ? 'bad' : d.s === 'pos' ? 'return' : 'off'}`}>{S_LABEL[d.s]}</span></td>
              <td><span className="rx-ch"><i style={{ background: CH_COLOR[d.c] }} />{ch(d.c)}</span></td>
              <th scope="row" className="rx-title"><a href={d.l} target="_blank" rel="noopener noreferrer">{d.t}</a></th>
              <td className="muted">{d.topics.slice(0, 2).map(tp).join(' · ') || '–'}</td>
              <td className="muted">{d.src}</td>
              <td className="num muted">{d.dt?.slice(5).replace('-', '.')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


const md = (d?: string | null) => (d ? `${d.slice(5, 7)}.${d.slice(8, 10)}` : '–');
const mdKo = (d?: string | null) => (d ? `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일` : '–');
const issueName = (i: any) => [i.key, ...i.tags.slice(0, 2)].join(' · ');

/** 일별 보도 추이: 부정(빨강)·기타(파랑) 누적 막대, 상위 3일 주석 */
function DailyChart({ daily, month, partialDay }: { daily: { n: number; neg: number }[]; month: string; partialDay: number | null }) {
  const W = 760, H = 230, L = 30, B = 28, T = 26;
  const max = Math.max(4, ...daily.map((d) => d.n)) * 1.12;
  const bw = (W - L - 8) / daily.length;
  const Y = (v: number) => T + (1 - v / max) * (H - T - B);
  const peaks = daily.map((d, i) => ({ ...d, i })).filter((d) => d.n > 0).sort((a, b) => b.n - a.n).slice(0, 3).map((d) => d.i);
  const step = max > 40 ? 20 : max > 16 ? 10 : 5;
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, k) => k * step);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${mLabel(month)} 일별 보도 건수`} style={{ display: 'block' }}>
      {ticks.map((t) => <g key={t}><line x1={L} x2={W - 4} y1={Y(t)} y2={Y(t)} stroke="#eef2f7" /><text x={L - 6} y={Y(t) + 3} fontSize="11" textAnchor="end" fill="#94a3b8">{t}</text></g>)}
      {daily.map((d, i) => {
        const x = L + i * bw + bw * 0.15, w = bw * 0.7, future = partialDay != null && i + 1 > partialDay;
        return (
          <g key={i} className="ch-col" data-tip={`${mLabel(month)} ${i + 1}일\n전체 ${d.n}건\n부정 ${d.neg}건 · 긍정·중립 ${d.n - d.neg}건`}>
            <rect x={L + i * bw} y={T} width={bw} height={H - B - T} fill="transparent" />
            {d.n - d.neg > 0 && <rect className="ch-bar" x={x} y={Y(d.n)} width={w} height={Y(d.neg) - Y(d.n)} fill="#a4bcfd" rx="1" />}
            {d.neg > 0 && <rect className="ch-bar" x={x} y={Y(d.neg)} width={w} height={H - B - Y(d.neg)} fill="#f04438" rx="1" />}
            {peaks.includes(i) && <text x={x + w / 2} y={Y(d.n) - 6} fontSize="11" textAnchor="middle" fill="#101828" fontWeight="700">{d.n}</text>}
            {((i + 1) % 5 === 0 || i === 0) && <text x={x + w / 2} y={H - B + 16} fontSize="11" textAnchor="middle" fill={future ? '#cbd5e1' : '#667085'}>{i + 1}일</text>}
          </g>
        );
      })}
      <line x1={L} x2={W - 4} y1={H - B} y2={H - B} stroke="#cbd5e1" />
    </svg>
  );
}

export default function ReputationReport({ data }: { data: any }) {
  const { months, monthly, topics, channels } = data;
  const collected = new Date(data.collectedAt);
  const [tab, setTab] = useState('overview');
  // 기본: 직전 완결월 (진행 중인 달은 일부 기간이라 전월 대비가 왜곡됨)
  const [mi, setMi] = useState(months.length > 1 ? months.length - 2 : 0);
  const cur = monthly[mi];
  const prev = mi > 0 ? monthly[mi - 1] : null;
  const partial = mi === months.length - 1;
  const mm = mLabel(months[mi]);

  const v = useMemo(() => {
    const topicRows = topics.map((t: any) => {
      const x = cur.tp[t.id]; const p = prev?.tp[t.id];
      const net = x.n ? r1(((x.pos - x.neg) / x.n) * 100) : null;
      const pnet = p?.n ? r1(((p.pos - p.neg) / p.n) * 100) : null;
      return { ...t, n: x.n, pos: x.pos, neg: x.neg, net, dn: net != null && pnet != null ? r1(net - pnet) : null, dv: p?.n ? r1(((x.n - p.n) / p.n) * 100) : null, negShare: x.n ? r1((x.neg / x.n) * 100) : 0 };
    }).sort((a: any, b: any) => b.n - a.n);
    const alerts = topics.map((t: any) => {
      const c = cur.tp[t.id].neg; const hist: number[] = [];
      for (let k = Math.max(0, mi - 6); k < mi; k++) if (monthly[k].n) hist.push(monthly[k].tp[t.id].neg);
      if (hist.length < 3 || c < 5) return null;
      const mean = hist.reduce((s, x) => s + x, 0) / hist.length;
      const sd = Math.sqrt(hist.reduce((s, x) => s + (x - mean) ** 2, 0) / hist.length) || 1;
      const z = (c - mean) / sd;
      return z >= 2 || (mean > 0 && c >= mean * 2) ? { ...t, cnt: c, mean: r1(mean), z: r1(z) } : null;
    }).filter(Boolean).sort((a: any, b: any) => b.z - a.z);
    const heatMax = Math.max(1, ...monthly.flatMap((x: any) => topics.map((t: any) => x.tp[t.id].n)));
    const news = mergeSrc(cur.sources.filter((s: any) => s.c !== 'press')).slice(0, 10);
    const comm = cur.sources.filter((s: any) => s.c !== 'news').slice(0, 10);
    const worst = [...topicRows].filter((t: any) => t.n >= 5).sort((a: any, b: any) => (a.net ?? 0) - (b.net ?? 0))[0];
    return { topicRows, alerts, heatMax, news, comm, worst };
  }, [topics, cur, prev, mi, monthly]);

  const pct = (a: number, b?: number) => (b ? r1(((a - b) / b) * 100) : null);
  const issues: any[] = cur.issues ?? [];
  const nsiVals = monthly.filter((x: any) => x.n >= 10).flatMap((x: any) => [x.net, x.negRate]).filter((x: any) => x != null);
  const nsiRange = [Math.min(-20, Math.floor((Math.min(...nsiVals) - 10) / 10) * 10), Math.max(40, Math.ceil((Math.max(...nsiVals) + 10) / 10) * 10)];
  const findings = useMemo(() => {
    const f: { k: string; t: React.ReactNode }[] = [];
    const top = issues[0];
    if (prev) {
      const d = cur.n - prev.n;
      f.push({ k: '볼륨', t: <>언급 <b>{fmt(cur.n)}건</b>, 전월 {fmt(prev.n)}건 대비 <b>{d >= 0 ? '+' : ''}{fmt(d)}건 ({d >= 0 ? '+' : ''}{pct(cur.n, prev.n)}%)</b>.{top ? <> 가장 큰 이슈 ‘{issueName(top)}’ {fmt(top.n)}건이 전체의 {r1((top.n / Math.max(1, cur.n)) * 100)}%.</> : null}</> });
      const dn = cur.neg - prev.neg;
      const tdelta = topics.map((t: any) => ({ label: t.label, d: cur.tp[t.id].neg - (prev.tp[t.id]?.neg ?? 0) })).sort((a: any, b: any) => b.d - a.d)[0];
      f.push({ k: '부정', t: <>부정 <b>{fmt(cur.neg)}건 (비중 {cur.negRate ?? '–'}%)</b>, 전월 {fmt(prev.neg)}건 대비 {dn >= 0 ? '+' : ''}{fmt(dn)}건.{dn > 0 && tdelta?.d > 0 ? (tdelta.d >= dn ? <> 증가분 전부가 <b>{tdelta.label}</b> 분야에서 나옴(+{fmt(tdelta.d)}건, 다른 분야는 감소).</> : <> 증가분의 {r1((tdelta.d / dn) * 100)}%가 <b>{tdelta.label}</b> 분야(+{fmt(tdelta.d)}건).</>) : null}</> });
    }
    const negIssue = issues.filter((i) => i.neg >= 3).sort((a, b) => b.neg - a.neg)[0];
    if (negIssue) f.push({ k: '부정 이슈', t: <>‘{issueName(negIssue)}’ — {mdKo(negIssue.first)} {negIssue.firstSrc} 첫 보도, <b>{mdKo(negIssue.peak?.d)} 하루 {negIssue.peak?.n}건</b> 정점, {negIssue.nSrc}개 매체 {fmt(negIssue.n)}건 (부정 {negIssue.neg}건).</> });
    const posIssue = issues.filter((i) => i.pos >= 3).sort((a, b) => b.pos - a.pos)[0];
    if (posIssue) f.push({ k: '긍정 이슈', t: <>‘{issueName(posIssue)}’ {fmt(posIssue.n)}건 중 긍정 {posIssue.pos}건 — <a href={posIssue.rep?.l} target="_blank" rel="noopener noreferrer">“{posIssue.rep?.t}”</a> ({posIssue.rep?.src}).</> });
    const valid = monthly.map((x: any, k: number) => ({ k, net: x.net, n: x.n })).filter((x: any) => x.n >= 10 && x.net != null && x.k !== months.length - 1);
    if (cur.net != null && valid.length >= 3) {
      const rank = [...valid].sort((a: any, b: any) => a.net - b.net).findIndex((x: any) => x.k === mi) + 1;
      const best = [...valid].sort((a: any, b: any) => b.net - a.net)[0];
      if (rank > 0) f.push({ k: '평판 수준', t: <>순평판지수 <b>{cur.net}</b> — 완결된 {valid.length}개월 중 <b>{rank === 1 ? '가장 낮음' : `${rank}번째로 낮음`}</b> (최고 {best.net}, {mLabel(months[best.k])}).</> });
    }
    return f;
  }, [cur, prev, issues, topics, monthly, months, mi]);
  const negSet = new Set(cur.kw.filter((k: any) => k.neg / k.n >= 0.5).map((k: any) => k.w));
  const top = v.topicRows[0];

  const filters = (
    <BiSelect label="분석 월" value={String(mi)} onChange={(x) => setMi(Number(x))}
      options={months.map((x: string, k: number) => ({ value: String(k), label: `${x.slice(0, 4)}년 ${mLabel(x)}${k === months.length - 1 ? ' (진행 중)' : ''}` }))} />
  );
  const kpis = [
    { label: '총 언급량', value: fmt(cur.n), unit: '건', sub: <><Dl v={prev ? pct(cur.n, prev.n) : null} unit="%" /> 전월 대비</> },
    { label: '순평판지수 (NSI)', value: cur.net ?? '–', sub: <><Dl v={prev?.net != null && cur.net != null ? r1(cur.net - prev.net) : null} unit="p" /> 긍정% − 부정%</> },
    { label: '부정 비중', value: cur.negRate ?? '–', unit: '%', sub: <><Dl v={prev?.negRate != null && cur.negRate != null ? r1(cur.negRate - prev.negRate) : null} unit="p" invert /> 전월 대비</> },
    { label: '보도 매체 수', value: fmt(cur.nSrc), unit: '곳', sub: <><Dl v={prev ? pct(cur.nSrc, prev.nSrc) : null} unit="%" /> 전월 대비</> },
    { label: '최다 언급 분야', value: top?.n ? top.label : '–', sub: top?.n ? `${fmt(top.n)}건 · 비중 ${r1((top.n / Math.max(1, cur.n)) * 100)}%` : '' },
    { label: '리스크 경보', value: v.alerts.length, unit: '건', sub: v.worst ? `평판 최저 ${v.worst.label}` : '경보 없음', tone: v.alerts.length ? 'down' as const : 'up' as const },
  ];

  return (
    <BiFrame eyebrow="분석 · 미디어 모니터링" title="우체국 평판 분석"
      subtitle={`뉴스 기사 · 언론사 RSS · 정부 보도자료에서 ‘우체국 · 우정사업본부’를 언급한 문서 분석 · ${mm}${partial ? ` 1~${collected.getDate()}일` : ''}`}
      tabs={TABS} active={tab} onTab={setTab} filters={filters} kpis={kpis}>
      <div className="bi-grid">
        {tab === 'overview' && <>
          <Panel title="핵심 발견" note={`${mm}${partial ? ` 1~${collected.getDate()}일` : ''} · 수집 데이터 기준 계산`} span={2}>
            <ul className="rx-sum">
              {findings.map((x) => <li key={x.k}><span className="rx-k">{x.k}</span><p>{x.t}</p></li>)}
            </ul>
          </Panel>
          <Panel title="리스크 경보" note="분야별 부정 언급 · 직전 6개월 대비 급증(z≥2 또는 2배)">
            {v.alerts.length === 0 ? <p className="bi-empty">이번 달 급증 경보 없음</p> : (
              <div className="rx-alerts">
                {v.alerts.map((a: any) => (
                  <div key={a.id} className="bi-alert"><span className="who">리스크 경보</span><b>{a.label}</b><span className="nums"><strong>{a.cnt}건</strong>평소 {a.mean}건 · z={a.z}</span></div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="일별 보도 추이" note={`${mm} · 빨강 = 부정 · 숫자 = 상위 3일`} span={2}
            right={<Legend items={[{ label: '부정', color: '#f04438' }, { label: '긍정·중립', color: '#a4bcfd' }]} />}>
            {cur.daily ? <DailyChart daily={cur.daily} month={months[mi]} partialDay={partial ? collected.getDate() : null} /> : <p className="bi-empty">일별 데이터 없음</p>}
          </Panel>
          <Panel title="감성 구성" note={mm}>
            <DonutChart center={`${cur.net ?? '–'}`} sub="순평판지수" parts={(['pos', 'neu', 'neg'] as const).map((k) => ({ label: S_LABEL[k], value: cur[k], color: S_COLOR[k] }))} />
          </Panel>

          <Panel title="주요 이슈" note={`${mm} · 같은 핵심어를 공유하는 기사 묶음 · 기사 많은 순`} span={3}>
            {issues.length === 0 ? <p className="bi-empty">이슈로 묶일 만큼 반복된 기사가 없음</p> : (
              <div className="bi-tablewrap">
                <table className="bi-table rx-issues">
                  <thead><tr><th>이슈 (핵심어)</th><th className="num">기사</th><th>부정 · 긍정</th><th>기간</th><th>정점</th><th className="num">매체</th><th>최초 보도</th><th>대표 기사</th></tr></thead>
                  <tbody>
                    {issues.map((i: any) => (
                      <tr key={i.key}>
                        <th scope="row"><b>{i.key}</b>{i.tags.length > 0 && <small className="muted"> · {i.tags.join(' · ')}</small>}</th>
                        <td className="num">{fmt(i.n)}</td>
                        <td><span className="rx-pn"><i className="neg" style={{ width: `${(i.neg / i.n) * 100}%` }} /><i className="pos" style={{ width: `${(i.pos / i.n) * 100}%` }} /></span><small className="muted">부정 {i.neg} · 긍정 {i.pos}</small></td>
                        <td className="muted">{md(i.first)}{i.last !== i.first ? ` ~ ${md(i.last)}` : ''}</td>
                        <td>{i.peak ? <><b>{md(i.peak.d)}</b> <small className="muted">{i.peak.n}건</small></> : '–'}</td>
                        <td className="num">{i.nSrc}</td>
                        <td className="muted">{i.firstSrc}</td>
                        <td className="rx-title">{i.rep ? <a href={i.rep.l} target="_blank" rel="noopener noreferrer">{i.rep.t}</a> : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="월별 언급량" note={`선택 월 강조${months.length ? ` · ${mLabel(months.at(-1))}은 ${collected.getDate()}일까지` : ''}`} span={2}>
            <ColumnChart labels={months.map((x: string, k: number) => (k === months.length - 1 ? `${mLabel(x)}*` : mLabel(x)))} width={760} height={250} digits={0}
              series={[{ name: '언급량', color: '#a4bcfd', colors: months.map((_: string, k: number) => (k === mi ? '#ef6820' : k === months.length - 1 ? '#dbe4ff' : '#a4bcfd')), values: monthly.map((x: any) => x.n) }]} />
          </Panel>
          <Panel title="채널 구성" note={mm}>
            <DonutChart center={fmt(cur.n)} sub="건" parts={channels.map((c: any) => ({ label: c.label, value: cur.ch[c.id], color: CH_COLOR[c.id] }))} />
          </Panel>

          <Panel title="순평판지수 · 부정 비중 추이" note="월 10건 이상인 달만 표시" span={3}>
            <Legend items={[{ label: '순평판지수', color: '#ef6820' }, { label: '부정 비중(%)', color: '#98a2b3' }]} />
            <LineChart labels={months.map(mLabel)} width={1100} min={nsiRange[0]} max={nsiRange[1]} zeroLine ariaLabel="월별 순평판지수"
              series={[
                { name: '순평판', color: '#ef6820', bold: true, labelLast: true, values: monthly.map((x: any) => (x.n >= 10 ? x.net : null)) },
                { name: '부정 비중(%)', color: '#98a2b3', values: monthly.map((x: any) => (x.n >= 10 ? x.negRate : null)) },
              ]} />
          </Panel>
        </>}

        {tab === 'topics' && <>
          <Panel title="분야별 평판" note={`${mm} · 언급 많은 순`} span={2}>
            <div className="bi-tablewrap">
              <table className="bi-table">
                <thead><tr><th>분야</th><th>언급</th><th className="num">전월비</th><th className="num">긍정</th><th className="num">부정</th><th>부정 비중</th><th className="num">순평판</th><th className="num">전월비</th></tr></thead>
                <tbody>
                  {v.topicRows.map((t: any) => (
                    <tr key={t.id} className={v.alerts.some((a: any) => a.id === t.id) ? 'hot' : ''}>
                      <th scope="row">{t.label}</th>
                      <td style={{ minWidth: 120 }}><BarCell value={t.n} max={v.topicRows[0].n} digits={0} color="#c7d7fe" /></td>
                      <td className="num"><Dl v={t.dv} unit="%" /></td>
                      <td className="num">{fmt(t.pos)}</td>
                      <td className="num">{fmt(t.neg)}</td>
                      <td style={{ minWidth: 110 }}><BarCell value={t.negShare} max={100} unit="%" color="#fecdca" /></td>
                      <td className={`num rx-net ${t.net != null && t.net < 0 ? 'down' : 'up'}`}>{t.net ?? '–'}</td>
                      <td className="num"><Dl v={t.dn} unit="p" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="분야별 순평판" note="−100 ~ +100 · 옅은 막대 = 10건 미만">
            <Diverging digits={1} rows={v.topicRows.filter((t: any) => t.n >= 3).map((t: any) => ({ label: t.label, value: t.net ?? 0, weak: t.n < 10 }))} />
          </Panel>

          <Panel title="분야 × 월 언급 추이" note="색 농도 = 언급량 · 주황 = 부정 40% 이상" span={3}>
            <div className="bi-tablewrap">
              <table className="bi-table rx-heat">
                <thead><tr><th>분야</th>{months.map((x: string, k: number) => <th key={x} className={`num${k === mi ? ' sel' : ''}`}>{mLabel(x)}</th>)}</tr></thead>
                <tbody>
                  {topics.map((t: any) => (
                    <tr key={t.id}>
                      <th scope="row">{t.label}</th>
                      {monthly.map((x: any, k: number) => {
                        const c = x.tp[t.id]; const a = c.n / v.heatMax; const hot = c.n >= 5 && c.neg / c.n >= 0.4;
                        return <td key={k} className={k === mi ? 'sel' : ''} title={`${t.label} ${mLabel(x.m)} ${c.n}건 · 부정 ${c.neg}`}
                          style={{ background: c.n ? `color-mix(in srgb, ${hot ? '#ef6820' : '#444ce7'} ${Math.round(6 + a * 74)}%, white)` : undefined, color: a > 0.5 ? '#fff' : undefined }}>{c.n || ''}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="이슈 키워드" note="글자 크기 = 언급 문서 수 · 주황 = 부정 문서 50% 이상" span={2}>
            <WordCloud words={cur.kw.slice(0, 40)} colorOf={(w: any, t: number) => (negSet.has(w.w) ? (t > 0.4 ? '#c4320a' : '#ef6820') : ['#3538cd', '#444ce7', '#6172f3', '#344054', '#8098f9'][w.w.length % 5])} />
          </Panel>
          <Panel title="키워드 Top 10" note="언급 문서 · 부정 비율">
            <div className="bi-tablewrap">
              <table className="bi-table compact">
                <thead><tr><th>#</th><th>키워드</th><th className="num">문서</th><th>부정</th></tr></thead>
                <tbody>{cur.kw.slice(0, 10).map((k: any, i: number) => (
                  <tr key={k.w}><td className="muted">{i + 1}</td><th scope="row">{k.w}</th><td className="num">{fmt(k.n)}</td><td style={{ minWidth: 90 }}><BarCell value={r1((k.neg / k.n) * 100)} max={100} unit="%" color="#fecdca" /></td></tr>
                ))}</tbody>
              </table>
            </div>
          </Panel>
        </>}

        {tab === 'channels' && <>
          <Panel title="채널별 언급 추이" note="월별 문서 수" span={2}>
            <Legend items={channels.map((c: any) => ({ label: c.label, color: CH_COLOR[c.id] }))} />
            <LineChart labels={months.map(mLabel)} width={760} ariaLabel="채널별 월별 언급량"
              series={channels.map((c: any) => ({ name: c.label, color: CH_COLOR[c.id], bold: c.id === 'news', values: monthly.map((x: any) => x.ch[c.id]) }))} />
          </Panel>
          <Panel title="채널 점유율" note={mm}>
            <DonutChart center={fmt(cur.n)} sub="건" parts={channels.map((c: any) => ({ label: c.label, value: cur.ch[c.id], color: CH_COLOR[c.id] }))} />
          </Panel>
          <Panel title="보도 언론사 Top 10" note={`${mm} · 기사 수`}>
            {v.news.length ? <HBars labelWidth="36%" color="#444ce7" rows={v.news.map((s: any) => ({ id: s.src, label: s.src, value: s.n }))} unit="건" /> : <p className="bi-empty">해당 월 문서 없음</p>}
          </Panel>
          <Panel title="직접 수집 출처" note="언론사 공식 RSS · 정책브리핑">
            {v.comm.length ? <HBars labelWidth="36%" color="#8098f9" rows={v.comm.map((s: any) => ({ id: `${s.c}${s.src}`, label: s.src, value: s.n }))} unit="건" /> : <p className="bi-empty">해당 월 문서 없음</p>}
          </Panel>
          <Panel title="매체별 부정 비율" note="언급 5건 이상 출처">
            <HBars labelWidth="36%" color="#f97066" unit="%" digits={1} max={100}
              rows={cur.sources.filter((s: any) => s.n >= 5).map((s: any) => ({ id: `${s.c}${s.src}`, label: s.src, value: r1((s.neg / s.n) * 100) })).sort((a: any, b: any) => b.value - a.value).slice(0, 10)} />
          </Panel>
        </>}

        {tab === 'docs' && <>
          <Panel title="주요 부정 이슈" note={`${mm} · 보도자료 우선 · 최신순 · 제목 클릭 시 원문`} span={3}>
            <DocTable docs={cur.top.neg} channels={channels} topics={topics} />
          </Panel>
          <Panel title="주요 긍정 이슈" note={`${mm} · 보도자료 우선 · 최신순`} span={3}>
            <DocTable docs={cur.top.pos} channels={channels} topics={topics} />
          </Panel>
        </>}
      </div>
      <p className="rx-foot">출처 {data.method.source} · {data.method.relevance} · 감성 {data.method.sentiment} · {data.method.undated} · 누적 {fmt(data.totals.docs)}건 · 수집 {collected.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}</p>
    </BiFrame>
  );
}

/** 수집 전 상태 */
export function ReputationPending() {
  const steps: [string, string, string][] = [
    ['키 불필요', '구글 뉴스 RSS · 언론사 RSS · 정책브리핑 RSS는 API 키 없이 수집', 'off'],
    ['첫 수집 실행', 'reputation.yml 수동 실행(workflow_dispatch) → data/reputation.json 생성', 'off'],
  ];
  return (
    <div className="bi">
      <PageHead eyebrow="분석 · 미디어 모니터링" title="우체국 평판 분석" subtitle="뉴스 기사 · 언론사 RSS · 정부 보도자료에서 ‘우체국 · 우정사업본부’ 언급 문서를 수집해 분석합니다" />
      <section className="ops-banner warn">
        <span className="ops-banner-ic">!</span>
        <div className="ops-banner-t"><b>수집 대기 — 데이터 소스 권한이 필요합니다</b><small>reputation.yml이 실행되면 최근 12개월 기사를 수집합니다</small></div>
      </section>
      <div className="bi-grid">
        <Panel title="연결 절차" note="완료 후 매일 06:07 자동 수집" span={2}>
          <ol className="rx-steps">
            {steps.map(([t, d, s], i) => <li key={t}><span className={`n ${s}`}>{i + 1}</span><div><b>{t}</b><small>{d}</small></div><span className={`bi-chip ${s}`}>{s === 'warn' ? '조치 필요' : '대기'}</span></li>)}
          </ol>
        </Panel>
        <Panel title="수집 범위" note="검색어 18종 · 3개 채널">
          <ul className="ops-list">
            <li><div className="t"><b>채널</b><small>뉴스 기사 (구글 뉴스 RSS) · 언론사 공식 RSS · 보도자료 (정책브리핑)</small></div></li>
            <li><div className="t"><b>분야</b><small>예금·적금 · 보험 · 카드 · 디지털 · 우편·택배 · 창구 · 개인정보·보안 · 사칭사기 · 사회공헌 · 경영정책</small></div></li>
            <li><div className="t"><b>비용</b><small>무료 · API 키 불필요 (구글 뉴스 RSS는 내부 분석용 한정)</small></div></li>
          </ul>
        </Panel>
      </div>
    </div>
  );
}
