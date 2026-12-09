'use client';

import { useMemo, useState } from 'react';

const MIN_N = 30; // 이보다 적으면 표본 부족으로 표시
const LABEL = { pos: '긍정', neu: '중립', neg: '부정' };

const fmt = (n) => (n ?? 0).toLocaleString('ko-KR');
const sign = (v) => (v == null ? '–' : `${v > 0 ? '+' : ''}${v}`);
const round1 = (v) => Math.round(v * 10) / 10;

function heatColor(net) {
  if (net >= 40) return ['#1e3a8a', '#fff'];
  if (net >= 15) return ['#2563eb', '#fff'];
  if (net >= 0) return ['#dbeafe', '#0f172a'];
  if (net >= -15) return ['#fed7aa', '#0f172a'];
  if (net >= -40) return ['#f97316', '#0f172a'];
  return ['#9a3412', '#fff'];
}

function Stack({ pos, neu, neg, label, children }) {
  return (
    <div className="stack" role="img" aria-label={label}>
      <div className="pos" style={{ width: `${pos}%`, background: 'var(--pos)' }}>{children}</div>
      <div style={{ width: `${neu}%`, background: 'var(--neu)' }} />
      <div style={{ width: `${neg}%`, background: 'var(--neg)' }} />
    </div>
  );
}

function Trend({ months, post, avg }) {
  const vals = [...post, ...avg].filter((v) => v != null);
  const lo = Math.min(-20, Math.floor(Math.min(...vals) / 20) * 20);
  const hi = Math.max(20, Math.ceil(Math.max(...vals) / 20) * 20);
  const X = (i) => 50 + i * (550 / Math.max(months.length - 1, 1));
  const Y = (v) => 20 + ((hi - v) / (hi - lo)) * 190;
  const ticks = [];
  for (let v = lo; v <= hi; v += 20) ticks.push(v);
  const path = (arr) => {
    let d = '';
    let pen = false;
    arr.forEach((v, i) => {
      if (v == null) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)} `;
      pen = true;
    });
    return d;
  };
  const lastIdx = post.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
  return (
    <svg viewBox="0 0 620 250" width="100%" role="img" aria-label="우체국과 5대 은행 평균의 월별 순감성지수" style={{ display: 'block' }}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1="40" x2="605" y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#9ca3af' : '#e5e7eb'} strokeWidth="1" />
          <text x="32" y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#6b7280">{v}</text>
        </g>
      ))}
      <path d={path(avg)} fill="none" stroke="#9ca3af" strokeWidth="2.5" strokeDasharray="6 5" strokeLinejoin="round" />
      <path d={path(post)} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      {post.map((v, i) => v != null && (
        <circle key={i} cx={X(i)} cy={Y(v)} r="3.5" fill="#fff" stroke="#2563eb" strokeWidth="2" />
      ))}
      {months.map((m, i) => (
        <text key={m} x={X(i)} y="240" textAnchor="middle" fontSize="11" fill="#6b7280">{`${Number(m.slice(5))}월`}</text>
      ))}
      {lastIdx != null && (
        <text x={X(lastIdx) + 4} y={Y(post[lastIdx]) - 10} textAnchor="end" fontSize="12" fontWeight="700" fill="#1d4ed8">
          {Math.round(post[lastIdx])}
        </text>
      )}
    </svg>
  );
}

export default function Dashboard({ data }) {
  const [cat, setCat] = useState('all');
  const cats = data.categories;
  const catLabel = cats.find((c) => c.id === cat).label;
  const insts = data.institutions;
  const post = insts.find((i) => i.id === 'post');
  const banks = insts.filter((i) => i.id !== 'post');

  const view = useMemo(() => {
    const rows = insts.map((i) => ({ ...i.cats[cat], id: i.id, name: i.name }));
    const valid = rows.filter((r) => r.n >= MIN_N && r.net != null);
    const sorted = [...rows].sort((a, b) => (b.n >= MIN_N) - (a.n >= MIN_N) || (b.net ?? -999) - (a.net ?? -999));
    const p = rows.find((r) => r.id === 'post');
    const bankValid = valid.filter((r) => r.id !== 'post');
    const avg = bankValid.length ? round1(bankValid.reduce((s, r) => s + r.net, 0) / bankValid.length) : null;
    const rank = p.n >= MIN_N ? [...valid].sort((a, b) => b.net - a.net).findIndex((r) => r.id === 'post') + 1 : null;
    const months = data.months;
    const postTrend = post.monthly[cat].map((x) => (x.n >= 10 ? x.net : null));
    const avgTrend = months.map((_, mi) => {
      const ok = banks.map((b) => b.monthly[cat][mi]).filter((x) => x.n >= 10);
      return ok.length ? ok.reduce((s, x) => s + x.net, 0) / ok.length : null;
    });
    const total = rows.reduce((s, r) => s + r.n, 0);
    return { rows: sorted, p, avg, rank, validCount: valid.length, postTrend, avgTrend, total };
  }, [cat, insts, banks, post, data.months]);

  const { p, avg, rank } = view;
  const diff = p.n >= MIN_N && avg != null ? round1(p.net - avg) : null;
  const kw = data.postKeywords[cat];
  const samples = data.samples[cat];
  const thinPost = p.n < MIN_N;

  // 자동 인사이트
  const appP = post.cats.app;
  const appAvg = round1(banks.reduce((s, b) => s + b.cats.app.net, 0) / banks.length);
  const iosMain = (i) => i.ratings.ios[0]?.score;
  const iosBankAvg = round1(banks.reduce((s, b) => s + (iosMain(b) || 0), 0) / banks.length);
  const playMain = (i) => i.ratings.play.find((a) => a.kind === 'bank')?.score;
  const topNeg = data.postKeywords.app.neg.slice(0, 3).map((k) => `‘${k.w}’`).join(', ');

  const csv = useMemo(() => {
    const head = ['기관', ...cats.flatMap((c) => [`${c.label}_순감성`, `${c.label}_긍정%`, `${c.label}_부정%`, `${c.label}_n`])];
    const lines = insts.map((i) => [i.name, ...cats.flatMap((c) => [i.cats[c.id].net ?? '', i.cats[c.id].pos, i.cats[c.id].neg, i.cats[c.id].n])]);
    return `data:text/csv;charset=utf-8,${encodeURIComponent('﻿' + [head, ...lines].map((l) => l.join(',')).join('\n'))}`;
  }, [cats, insts]);

  const m0 = data.months[0];
  const m1 = data.months[data.months.length - 1];
  const updated = new Date(data.collectedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' });

  return (
    <main className="wrap">
      <header className="header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <div className="meta">
            <span className="badge live">실데이터</span>
            {!data.method.hasWeb && <span className="badge warn">네이버 블로그·카페·뉴스 미연동</span>}
            <span>분석 기간 {m0.replace('-', '.')} – {m1.replace('-', '.')} · 수집 {updated}</span>
          </div>
          <h1>우체국 평판 감성분석 리포트</h1>
          <p className="lead">
            앱 리뷰 · 예적금 · 카드 · 이벤트 · 보험 관련 온라인 리뷰 {fmt(data.method.totalDocs)}건으로 우체국을 5대 시중은행(KB국민 · 신한 · 하나 · 우리 · NH농협)과 비교합니다.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a className="btn" href="#method">분석 방법</a>
          <a className="btn dark" href={csv} download="sentiment_summary.csv">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
            CSV 내보내기
          </a>
        </div>
      </header>

      <nav className="tabs" aria-label="분석 분야">
        {cats.map((c) => (
          <button key={c.id} type="button" className="tab" aria-pressed={c.id === cat} onClick={() => setCat(c.id)}>
            {c.label}
          </button>
        ))}
      </nav>

      <section className="kpis" aria-label="핵심 지표">
        <div className="card kpi">
          <span className="label">우체국 순감성지수</span>
          <span className="value">{p.net ?? '–'}</span>
          <span className="sub">긍정% − 부정% · {catLabel}{thinPost ? ' · 표본 부족' : ''}</span>
        </div>
        <div className="card kpi">
          <span className="label">5대 은행 평균 대비</span>
          <span className="value" style={{ color: diff == null ? 'inherit' : diff >= 0 ? 'var(--pos-ink)' : 'var(--neg-ink)' }}>
            {diff == null ? '–' : `${sign(diff)}p`}
          </span>
          <span className="sub">5대 은행 평균 {avg ?? '–'}</span>
        </div>
        <div className="card kpi">
          <span className="label">순위 (표본 충분 기관 중)</span>
          <span className="value">{rank ?? '–'}<span style={{ fontSize: 18, fontWeight: 500, color: 'var(--muted)' }}> / {view.validCount}위</span></span>
          <span className="sub">순감성지수 기준, n≥{MIN_N}</span>
        </div>
        <div className="card kpi" style={{ gap: 10 }}>
          <span className="label">우체국 감성 분포</span>
          <Stack {...p} label={`긍정 ${p.pos}%, 중립 ${p.neu}%, 부정 ${p.neg}%`} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ color: 'var(--pos-ink)', fontWeight: 700 }}>긍정 {p.pos}%</span>
            <span style={{ color: 'var(--muted)' }}>중립 {p.neu}%</span>
            <span style={{ color: 'var(--neg-ink)', fontWeight: 700 }}>부정 {p.neg}%</span>
          </div>
        </div>
        <div className="card kpi">
          <span className="label">분석 리뷰 (우체국)</span>
          <span className="value">{fmt(p.n)}</span>
          <span className="sub">6개 기관 합계 {fmt(view.total)}건</span>
        </div>
      </section>

      <section className="grid2">
        <div className="card">
          <div className="row-head">
            <h2>기관별 감성 비교 · {catLabel}</h2>
            <div className="legend">
              <span><i className="sw" style={{ background: 'var(--pos)' }} />긍정</span>
              <span><i className="sw" style={{ background: 'var(--neu)' }} />중립</span>
              <span><i className="sw" style={{ background: 'var(--neg)' }} />부정</span>
            </div>
          </div>
          <div className="bars">
            {view.rows.map((r, k) => (
              <div key={r.id} className={`bar${r.id === 'post' ? ' me' : ''}`} style={{ opacity: r.n >= MIN_N ? 1 : 0.55 }}>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>{r.n >= MIN_N ? k + 1 : '–'}</span>
                <span style={{ fontSize: 14, fontWeight: r.id === 'post' ? 700 : 500 }}>{r.name}</span>
                <Stack {...r} label={`${r.name} 긍정 ${r.pos}%, 중립 ${r.neu}%, 부정 ${r.neg}%`}>{r.pos >= 12 ? `${Math.round(r.pos)}%` : ''}</Stack>
                <span className="net">{r.net ?? '–'}<span className="n">n={fmt(r.n)}</span></span>
              </div>
            ))}
          </div>
          <p className="note">오른쪽 숫자 = 순감성지수(긍정% − 부정%, −100~100). 흐리게 표시된 기관은 표본 {MIN_N}건 미만이라 순위에서 제외.</p>
        </div>

        <div className="card">
          <div className="row-head">
            <h2>월별 순감성 추이 · {catLabel}</h2>
            <div className="legend">
              <span><i className="sw" style={{ width: 16, height: 3, background: 'var(--pos)' }} />우체국</span>
              <span><i className="sw" style={{ width: 16, height: 3, background: '#9ca3af' }} />5대 은행 평균</span>
            </div>
          </div>
          {view.postTrend.some((v) => v != null) || view.avgTrend.some((v) => v != null) ? (
            <Trend months={data.months} post={view.postTrend} avg={view.avgTrend} />
          ) : (
            <p className="note">이 분야는 월별 표본이 부족해 추이를 그리지 않습니다.</p>
          )}
          <p className="note">월 표본 10건 미만인 달은 비워 둡니다. 점선은 5대 은행 월별 순감성의 단순 평균.</p>
        </div>
      </section>

      <section className="grid2">
        <div className="card">
          <h2>분야 × 기관 순감성 히트맵</h2>
          <div className="scroll">
            <div className="heat">
              <div className="heat-row">
                <span />
                {cats.slice(1).map((c) => (
                  <span key={c.id} className={`heat-col${c.id === cat ? ' on' : ''}`}>{c.label}</span>
                ))}
              </div>
              {insts.map((i) => (
                <div key={i.id} className="heat-row">
                  <span style={{ fontSize: 13, fontWeight: i.id === 'post' ? 700 : 500, display: 'flex', alignItems: 'center' }}>{i.name}</span>
                  {cats.slice(1).map((c) => {
                    const v = i.cats[c.id];
                    const thin = v.n < MIN_N;
                    const [bg, fg] = heatColor(v.net ?? 0);
                    return (
                      <div key={c.id} className={`cell${thin ? ' thin' : ''}${c.id === cat ? ' on' : ''}`} style={thin ? undefined : { background: bg, color: fg }}
                        title={`${i.name} ${c.label}: 순감성 ${v.net ?? '–'}, n=${v.n}`}>
                        {v.net ?? '–'}<small>n={fmt(v.n)}</small>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <div className="legend" style={{ alignItems: 'center' }}>
            {[['#9a3412', '−40 미만'], ['#f97316', '−40~−15'], ['#fed7aa', '−15~0'], ['#dbeafe', '0~15'], ['#2563eb', '15~40'], ['#1e3a8a', '40 이상']].map(([c, t]) => (
              <span key={t}><i className="sw" style={{ width: 14, height: 14, background: c }} />{t}</span>
            ))}
            <span><i className="sw cell thin" style={{ width: 14, height: 14 }} />표본 {MIN_N}건 미만</span>
          </div>
        </div>

        <div className="card">
          <h2>우체국 주요 키워드 · {catLabel}</h2>
          <div className="kw">
            {[['neg', '부정 리뷰에서 두드러진 단어', 'var(--neg-ink)', '#fff7ed', 'var(--neg)'], ['pos', '긍정 리뷰에서 두드러진 단어', 'var(--pos-ink)', '#eff6ff', 'var(--pos)']].map(([k, title, ink, track, fill]) => {
              const list = kw[k];
              const max = list[0]?.n || 1;
              return (
                <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: ink }}>{title}</span>
                  {list.length === 0 && <span className="note">표본이 적어 추출된 키워드가 없습니다.</span>}
                  {list.map((x) => (
                    <div key={x.w} className="kw-item">
                      <div className="top"><span>{x.w}</span><span style={{ color: 'var(--muted)' }}>{x.n}건</span></div>
                      <div className="track" style={{ background: track }}><div className="fill" style={{ width: `${(x.n / max) * 100}%`, background: fill }} /></div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
          <p className="note">업무 용어 사전 기준(감정어 제외). 해당 감성의 리뷰에서 반대 감성보다 자주 등장한 용어(2건 이상).</p>
        </div>
      </section>

      <section className="insight">
        <h2>핵심 인사이트</h2>
        <div className="insight-grid">
          <div>
            <span className="t" style={{ color: '#93c5fd' }}>앱 리뷰 감성</span>
            <p>
              최근 12개월 우체국뱅킹 리뷰의 순감성은 {appP.net}로, 5대 은행 주력앱 평균({appAvg})
              {appP.net >= appAvg ? `보다 ${round1(appP.net - appAvg)}p 높습니다.` : `보다 ${round1(appAvg - appP.net)}p 낮습니다.`}
              {' '}(우체국 표본 {fmt(appP.n)}건)
            </p>
          </div>
          <div>
            <span className="t" style={{ color: '#fdba74' }}>스토어 평점 격차</span>
            <p>
              App Store 누적 평점은 우체국뱅킹 {iosMain(post)}점, 5대 은행 주력앱 평균 {iosBankAvg}점입니다.
              Google Play 누적 평점은 {playMain(post)}점입니다. 누적 평점과 최근 리뷰 감성 사이의 차이도 함께 살펴볼 만합니다.
            </p>
          </div>
          <div>
            <span className="t">개선 포인트</span>
            <p>우체국 앱 부정 리뷰에서는 {topNeg || '–'} 등이 두드러집니다. 인증 · 로그인 흐름 개선이 우선 과제로 보입니다.</p>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>앱스토어 누적 평점</h2>
        <div className="scroll">
          <table style={{ minWidth: 640 }}>
            <thead>
              <tr><th>기관</th><th>앱</th><th className="num">Google Play</th><th className="num">평가 수</th><th>App Store 앱</th><th className="num">App Store</th><th className="num">평가 수</th></tr>
            </thead>
            <tbody>
              {insts.map((i) => {
                const n = Math.max(i.ratings.play.length, i.ratings.ios.length);
                return Array.from({ length: n }, (_, k) => {
                  const a = i.ratings.play[k];
                  const b = i.ratings.ios[k];
                  return (
                    <tr key={`${i.id}${k}`} className={i.id === 'post' ? 'me' : ''}>
                      <td>{k === 0 ? i.name : ''}</td>
                      <td>{a?.title ?? ''}</td>
                      <td className="num">{a?.score?.toFixed(2) ?? ''}</td>
                      <td className="num">{a ? fmt(a.ratings) : ''}</td>
                      <td>{b?.title?.split(/\s[-–(]/)[0] ?? ''}</td>
                      <td className="num">{b?.score?.toFixed(2) ?? ''}</td>
                      <td className="num">{b ? fmt(b.ratings) : ''}</td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section id="reviews" className="card">
        <div className="row-head">
          <h2>우체국 리뷰 샘플 · {catLabel}</h2>
          <span className="note">부정 · 긍정 상위(공감순)와 중립 일부</span>
        </div>
        {samples.length === 0 ? <p className="note">이 분야의 우체국 리뷰가 아직 없습니다.</p> : (
          <div className="scroll">
            <table style={{ minWidth: 720 }}>
              <thead><tr><th>날짜</th><th>출처</th><th>리뷰</th><th>감성</th><th className="num">별점</th></tr></thead>
              <tbody>
                {samples.map((r, k) => (
                  <tr key={k}>
                    <td style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>{r.date}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{r.link ? <a href={r.link} target="_blank" rel="noreferrer">{r.src}</a> : r.src}</td>
                    <td style={{ lineHeight: 1.55 }}>{r.text}</td>
                    <td><span className={`pill ${r.label}`}>{LABEL[r.label]}</span></td>
                    <td className="num">{r.stars ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="method" className="card">
        <h2>분석 방법 · 데이터 파이프라인</h2>
        <ol className="steps">
          <li><b>01 수집</b>Google Play 리뷰(기관별 주력 뱅킹앱 · 카드/페이앱, 최근 12개월 전수), App Store 누적 평점(iTunes API){data.method.hasWeb ? ', 네이버 블로그 · 카페 · 뉴스 검색 결과' : '. 네이버 검색 API는 키 연결 후 추가'}</li>
          <li><b>02 분류</b>뱅킹앱 리뷰 → 앱 리뷰, 카드/페이앱 리뷰 → 카드·페이. 본문 키워드(예금 · 금리 · 이벤트 · 보험 등)로 분야를 추가 태깅(중복 허용)</li>
          <li><b>03 감성분석</b>스토어 리뷰는 별점 기준(4–5 긍정 · 3 중립 · 1–2 부정). 웹 글은 한국어 감성 사전 + 부정어 처리. 사전과 별점 일치율 {data.method.lexiconAgreement}% (n={fmt(data.method.lexiconAgreementN)})</li>
          <li><b>04 집계 · 배포</b>기관 × 분야 × 월 집계를 JSON으로 저장 → Next.js 정적 페이지로 Vercel 배포. 매일 재수집 · 재배포</li>
        </ol>
        <p className="note">
          순감성지수 = 긍정 비율 − 부정 비율. 5대 은행 평균은 표본 {MIN_N}건 이상 기관의 단순 평균. 리뷰 작성자 정보는 수집 · 표시하지 않습니다.
          스토어 리뷰는 불만이 있을 때 더 많이 작성되는 경향이 있어 절대값보다 기관 간 상대 비교로 해석하는 것이 적절합니다.
        </p>
      </section>
    </main>
  );
}
