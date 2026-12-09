'use client';

import { useMemo, useState } from 'react';
import { LineChart, WordCloud } from '../charts/charts';
import { ColumnChart, DonutChart, HBars, BarCell, Diverging } from '../charts/bi';
import { BiFrame, BiSelect, Panel, Legend, PageHead } from '../kpi/BiFrame';

const mLabel = (m: string) => `${Number(m.slice(5))}월`;
const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString('ko-KR');
const r1 = (v: number) => Math.round(v * 10) / 10;
const CH_COLOR: Record<string, string> = { press: '#444ce7', web: '#2e90fa', blog: '#8098f9', cafe: '#ef6820', vclip: '#98a2b3' };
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

export default function ReputationReport({ data }: { data: any }) {
  const { months, monthly, topics, channels } = data;
  const collected = new Date(data.collectedAt);
  const [tab, setTab] = useState('overview');
  const [mi, setMi] = useState(collected.getDate() < 10 && months.length > 1 ? months.length - 2 : months.length - 1);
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
    const news = cur.sources.filter((s: any) => s.c === 'press' || s.c === 'web').slice(0, 10);
    const comm = cur.sources.filter((s: any) => s.c !== 'press' && s.c !== 'web').slice(0, 10);
    const worst = [...topicRows].filter((t: any) => t.n >= 5).sort((a: any, b: any) => (a.net ?? 0) - (b.net ?? 0))[0];
    return { topicRows, alerts, heatMax, news, comm, worst };
  }, [topics, cur, prev, mi, monthly]);

  const pct = (a: number, b?: number) => (b ? r1(((a - b) / b) * 100) : null);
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
    { label: '커뮤니티 언급', value: fmt((cur.ch.blog ?? 0) + (cur.ch.cafe ?? 0)), unit: '건', sub: <><Dl v={prev ? pct((cur.ch.blog ?? 0) + (cur.ch.cafe ?? 0), (prev.ch.blog ?? 0) + (prev.ch.cafe ?? 0)) : null} unit="%" /> 전월 대비</> },
    { label: '최다 언급 분야', value: top?.n ? top.label : '–', sub: top?.n ? `${fmt(top.n)}건 · 비중 ${r1((top.n / Math.max(1, cur.n)) * 100)}%` : '' },
    { label: '리스크 경보', value: v.alerts.length, unit: '건', sub: v.worst ? `평판 최저 ${v.worst.label}` : '경보 없음', tone: v.alerts.length ? 'down' as const : 'up' as const },
  ];

  return (
    <BiFrame eyebrow="분석 · 미디어 모니터링" title="우체국 평판 분석"
      subtitle={`블로그 · 카페 · 웹문서 · 동영상 · 정부 보도자료에서 ‘우체국 · 우정사업본부’를 언급한 문서 분석 · ${mm}${partial ? ` 1~${collected.getDate()}일` : ''}`}
      tabs={TABS} active={tab} onTab={setTab} filters={filters} kpis={kpis}>
      <div className="bi-grid">
        {tab === 'overview' && <>
          <Panel title="핵심 요약" note={`${mm} · 자동 생성`} span={2}>
            <ul className="rx-sum">
              <li><span className="rx-k">볼륨</span><p>언급 <b>{fmt(cur.n)}건</b>{prev ? <> — 전월 {fmt(prev.n)}건 대비 <Dl v={pct(cur.n, prev.n)} unit="%" /></> : null}. {channels.map((c: any) => `${c.label} ${fmt(cur.ch[c.id] ?? 0)}`).join(' · ')}</p></li>
              <li><span className="rx-k">감성</span><p>순평판 <b>{cur.net ?? '–'}</b>, 부정 비중 <b>{cur.negRate ?? '–'}%</b>{v.worst ? <> · 평판 최저 분야 <b>{v.worst.label}</b> ({v.worst.net})</> : null}</p></li>
              <li><span className="rx-k">이슈</span><p>최다 언급 <b>{top?.label ?? '–'}</b> · 핵심 키워드 <b>{cur.kw.slice(0, 5).map((k: any) => k.w).join(', ') || '–'}</b></p></li>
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

          <Panel title="언급량 추이" note="월별 · 선택 월 강조" span={2}>
            <ColumnChart labels={months.map(mLabel)} width={760} height={250} digits={0}
              series={[{ name: '언급량', color: '#a4bcfd', colors: months.map((_: string, k: number) => (k === mi ? '#ef6820' : '#a4bcfd')), values: monthly.map((x: any) => x.n) }]} />
          </Panel>
          <Panel title="감성 구성" note={mm}>
            <DonutChart center={`${cur.net ?? '–'}`} sub="순평판지수" parts={(['pos', 'neu', 'neg'] as const).map((k) => ({ label: S_LABEL[k], value: cur[k], color: S_COLOR[k] }))} />
          </Panel>

          <Panel title="순평판지수 추이" note="긍정% − 부정% · 월 10건 이상" span={2}>
            <Legend items={[{ label: '순평판지수', color: '#ef6820' }, { label: '부정 비중(%)', color: '#98a2b3' }]} />
            <LineChart labels={months.map(mLabel)} width={760} min={-100} max={100} zeroLine ariaLabel="월별 순평판지수"
              series={[
                { name: '순평판', color: '#ef6820', bold: true, labelLast: true, values: monthly.map((x: any) => (x.n >= 10 ? x.net : null)) },
                { name: '부정 비중', color: '#98a2b3', values: monthly.map((x: any) => (x.n >= 10 ? x.negRate : null)) },
              ]} />
          </Panel>
          <Panel title="채널 구성" note={mm}>
            <DonutChart center={fmt(cur.n)} sub="건" parts={channels.map((c: any) => ({ label: c.label, value: cur.ch[c.id], color: CH_COLOR[c.id] }))} />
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
              series={channels.map((c: any) => ({ name: c.label, color: CH_COLOR[c.id], bold: c.id === 'blog', values: monthly.map((x: any) => x.ch[c.id]) }))} />
          </Panel>
          <Panel title="채널 점유율" note={mm}>
            <DonutChart center={fmt(cur.n)} sub="건" parts={channels.map((c: any) => ({ label: c.label, value: cur.ch[c.id], color: CH_COLOR[c.id] }))} />
          </Panel>
          <Panel title="웹·보도 출처 Top 10" note={`${mm} · 웹문서 · 보도자료`}>
            {v.news.length ? <HBars labelWidth="36%" color="#444ce7" rows={v.news.map((s: any) => ({ id: s.src, label: s.src, value: s.n }))} unit="건" /> : <p className="bi-empty">해당 월 문서 없음</p>}
          </Panel>
          <Panel title="커뮤니티 Top 10" note="블로그 · 카페 · 동영상">
            {v.comm.length ? <HBars labelWidth="36%" color="#8098f9" rows={v.comm.map((s: any) => ({ id: `${s.c}${s.src}`, label: s.src, value: s.n }))} unit="건" /> : <p className="bi-empty">해당 월 문서 없음</p>}
          </Panel>
          <Panel title="매체별 부정 비율" note="언급 5건 이상 출처">
            <HBars labelWidth="36%" color="#f97066" unit="%" digits={1} max={100}
              rows={cur.sources.filter((s: any) => s.n >= 5).map((s: any) => ({ id: `${s.c}${s.src}`, label: s.src, value: r1((s.neg / s.n) * 100) })).sort((a: any, b: any) => b.value - a.value).slice(0, 10)} />
          </Panel>
          {data.trend && (
            <Panel title="검색 관심도" note="네이버 데이터랩 · 기간 내 최대 = 100 · 우체국 vs 4대 은행" span={3}>
              <Legend items={data.trend.groups.map((g: any) => ({ label: g.name, color: TREND_COLOR[g.name] ?? '#98a2b3' }))} />
              <LineChart labels={months.map(mLabel)} width={1180} height={250} max={100} ariaLabel="검색 관심도"
                series={data.trend.groups.map((g: any) => ({ name: g.name, color: TREND_COLOR[g.name] ?? '#98a2b3', bold: g.name === '우체국', labelLast: g.name === '우체국', values: months.map((x: string) => { const d = g.data.find((q: any) => q.m === x)?.v; return d == null ? null : r1(d); }) }))} />
            </Panel>
          )}
        </>}

        {tab === 'docs' && <>
          <Panel title="주요 부정 이슈" note={`${mm} · 보도자료·웹문서 우선 · 최신순 · 제목 클릭 시 원문`} span={3}>
            <DocTable docs={cur.top.neg} channels={channels} topics={topics} />
          </Panel>
          <Panel title="주요 긍정 이슈" note={`${mm} · 보도자료·웹문서 우선 · 최신순`} span={3}>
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
    ['카카오 REST API 키 발급', 'developers.kakao.com › 내 애플리케이션 › 앱 추가 › 앱 키 › REST API 키', 'warn'],
    ['GitHub Secret 등록', 'Settings › Secrets and variables › Actions › KAKAO_REST_API_KEY', 'off'],
    ['첫 수집 실행', 'reputation.yml 수동 실행(workflow_dispatch) → data/reputation.json 생성', 'off'],
  ];
  return (
    <div className="bi">
      <PageHead eyebrow="분석 · 미디어 모니터링" title="우체국 평판 분석" subtitle="블로그 · 카페 · 웹문서 · 동영상 · 정부 보도자료에서 ‘우체국 · 우정사업본부’ 언급 문서를 수집해 분석합니다" />
      <section className="ops-banner warn">
        <span className="ops-banner-ic">!</span>
        <div className="ops-banner-t"><b>수집 대기 — 데이터 소스 권한이 필요합니다</b><small>카카오(다음) 검색 API 키를 GitHub Secret으로 등록하면 수집이 시작됩니다</small></div>
      </section>
      <div className="bi-grid">
        <Panel title="연결 절차" note="완료 후 매일 06:07 자동 수집" span={2}>
          <ol className="rx-steps">
            {steps.map(([t, d, s], i) => <li key={t}><span className={`n ${s}`}>{i + 1}</span><div><b>{t}</b><small>{d}</small></div><span className={`bi-chip ${s}`}>{s === 'warn' ? '조치 필요' : '대기'}</span></li>)}
          </ol>
        </Panel>
        <Panel title="수집 범위" note="검색어 18종 · 5개 채널">
          <ul className="ops-list">
            <li><div className="t"><b>채널</b><small>블로그 · 카페 · 웹문서 · 동영상 (카카오 검색) · 보도자료 (정책브리핑)</small></div></li>
            <li><div className="t"><b>분야</b><small>예금·적금 · 보험 · 카드 · 디지털 · 우편·택배 · 창구 · 사칭사기 · 사회공헌 · 경영정책</small></div></li>
            <li><div className="t"><b>비용</b><small>카카오 검색 API 무료 쿼터 내 운영 (일 1회 수집)</small></div></li>
          </ul>
        </Panel>
      </div>
    </div>
  );
}
