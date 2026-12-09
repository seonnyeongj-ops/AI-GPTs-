// 빅데이터 분석 보고서의 절(section) 단위 컴포넌트 — 서버 컴포넌트
// 각 절은 lib/analytics.reviewContext()의 결과(c)와 절 번호(no)를 받습니다.
import { LineChart } from '../charts/charts';
import { Dumbbell, DriverBars, IPA, Waterfall, Bars } from '../charts/analysis';
import { fmt, pTxt } from '@/lib/analytics';

export function Sec({ no, title, method, lead, children, id }) {
  return (
    <section className="bd-sec" id={id}>
      <div className="bd-sec-head">
        {no && <span className="bd-no">{no}</span>}
        <div>
          <h2>{title}</h2>
          {method && <span className="bd-method">분석 기법 · {method}</span>}
          {lead && <p>{lead}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function SoWhat({ children }) {
  return <div className="bd-sowhat"><b>시사점</b><p>{children}</p></div>;
}

export function ExecSummary({ c, no = '00' }) {
  const { ins, top, explainedTop, gapStar, ekyc, alert, lfLabel, postResp, bankDays, strengths } = c;
  return (
    <Sec no={no} title="요약: 무엇을, 왜, 어떻게" id="summary">
      <div className="bd-exec">
        <div>
          <h3>핵심 발견</h3>
          <ol>
            <li><b>별점 격차 {Math.abs(gapStar)}점 중 {explainedTop}점이 3개 영역에서 발생</b> — {top.map((p) => p.label).join(', ')}.</li>
            <li><b>비대면 본인확인 문제를 업계보다 {Math.round((ekyc.share / ekyc.indShare) * 10) / 10}배 자주 겪음</b> — 언급 비중 {ekyc.share}% vs 업계 {ekyc.indShare}% ({pTxt(ekyc.shareP)}).{alert?.id === 'ekyc' ? ` ${lfLabel}에는 부정 언급이 평소의 ${Math.round(alert.cur / alert.mean)}배로 급증.` : ''}</li>
            <li><b>답변은 하지만 늦음</b> — 답변율 {postResp.rate}%로 높지만 소요 {postResp.medianDays}일(은행 평균 {bankDays}일).</li>
            {strengths.length > 0 && <li><b>상대 우위</b> — {strengths.map((s) => s.label).join(', ')} 영역은 업계보다 별점이 높아 유지·홍보 포인트.</li>}
          </ol>
        </div>
        <div>
          <h3>권고</h3>
          <ol>
            <li><b>비대면 본인확인 실패 대응 개선</b>을 최우선 과제로 (대체 인증 즉시 안내, 실패 사유 안내).</li>
            <li><b>앱 성능 목표(SLO) 설정</b>: 기동·로그인·이체 응답시간 측정과 개선.</li>
            <li><b>리뷰 답변 SLA 3일</b> 도입, 부정 리뷰 우선 응대.</li>
          </ol>
          <p className="bd-whatif">
            <b>What-if</b> 상위 3개 영역을 업계 수준으로 개선하면 평균 별점 {ins.whatIf.before} → <b>{ins.whatIf.after}</b> (업계 {ins.whatIf.industry}) 예상
          </p>
        </div>
      </div>
    </Sec>
  );
}

export function AbsaSection({ c, no }) {
  const { dumbRows } = c;
  return (
    <Sec no={no} id="absa" title="강점과 약점: 업무영역별 벤치마크" method="속성기반 감성분석(ABSA) · 두 비율 z-검정"
      lead="같은 업무영역을 언급한 리뷰끼리 평균 별점을 비교했습니다. 주황 = 우체국이 낮음, 파랑 = 우체국이 높음, * = 부정률 차이가 통계적으로 유의(p<0.05). 우체국 언급 8건 이상 영역.">
      <div className="bd-card"><Dumbbell rows={dumbRows} /></div>
      <SoWhat>
        {dumbRows.slice(0, 2).map((r) => r.label).join('·')} 영역에서 업계 대비 열위가 가장 큽니다.
        반대로 {dumbRows.slice(-2).reverse().map((r) => r.label).join('·')}은 업계보다 별점이 높습니다. 이 영역은 업계 전반이 불만이 큰 영역이라 상대적 우위로 해석해야 합니다.
      </SoWhat>
    </Sec>
  );
}

export function DriverSection({ c, no }) {
  const { ins, driverRows, topNegDriver, ekyc, post, ind } = c;
  return (
    <Sec no={no} id="drivers" title="별점을 끌어내리는 요인" method="다중회귀 핵심동인분석(OLS, 기관 고정효과)"
      lead={`리뷰 ${fmt(ins.reg.n)}건 전체에서, 각 업무영역 언급이 별점을 몇 점 바꾸는지 추정했습니다(R²=${ins.reg.r2}). 막대 = 계수, 검은 선 = 95% 신뢰구간, 진한 색 = 유의(p<0.05).`}>
      <div className="bd-card"><DriverBars rows={driverRows} /></div>
      <SoWhat>
        ‘{topNegDriver.label}’ 문제가 언급되면 별점이 평균 {Math.abs(topNegDriver.coef)}점 낮아져 업계 공통으로 가장 치명적인 영역입니다.
        그런데 우체국은 이 영역 언급 비중이 업계의 {Math.round((ekyc.share / ekyc.indShare) * 10) / 10}배라 영향이 증폭됩니다.
        별점을 올리는 ‘혜택·이벤트’의 언급 비중은 우체국 {post.benefit.share}%, 업계 {ind.benefit.share}%입니다.
      </SoWhat>
    </Sec>
  );
}

export function IpaSection({ c, no }) {
  const { ins } = c;
  return (
    <Sec no={no} id="ipa" title="개선 우선순위 매트릭스" method="IPA(중요도-성과 분석)"
      lead="가로 = 우체국 고객이 얼마나 자주 언급하는가, 세로 = 그 영역의 만족도(평균 별점). 원 크기 = 별점 영향도(핵심동인 계수). 점선 = 영역 평균.">
      <div className="bd-card"><IPA ipa={ins.ipa} /></div>
      <SoWhat>
        ‘집중 개선’ 사분면({ins.ipa.pts.filter((p) => p.quad === 'fix').map((p) => p.label).join(', ') || '없음'})은 고객이 많이 이야기하면서도 만족도가 낮은 영역으로, 개선 효과가 가장 빨리 체감됩니다.
      </SoWhat>
    </Sec>
  );
}

export function GapSection({ c, no }) {
  const { ind, post, pri } = c;
  return (
    <Sec no={no} id="gap" title="별점 격차는 어디서 생기나" method="격차 요인분해(빈도 효과 + 성과 효과)"
      lead={`5대 은행 평균 별점(${ind.overall.avgStar})과 우체국(${post.overall.avgStar})의 차이를 업무영역별로 나눴습니다. 빈도 효과 = 문제 영역을 업계보다 자주 겪음, 성과 효과 = 같은 영역에서 업계보다 낮은 별점.`}>
      <div className="bd-card">
        <Waterfall start={ind.overall.avgStar} end={post.overall.avgStar} steps={pri.slice(0, 5).map((p) => ({ label: p.label, loss: p.loss }))} />
      </div>
      <div className="bd-card scroll">
        <table className="bd-table">
          <thead><tr><th>순위</th><th>업무영역</th><th>담당</th><th className="num">언급 비중<br />우체국 / 업계</th><th className="num">부정률<br />우체국 / 업계</th><th className="num">빈도 효과</th><th className="num">성과 효과</th><th className="num">별점 손실 합계</th><th className="num">유의성(주효과)</th></tr></thead>
          <tbody>
            {pri.slice(0, 8).map((p, k) => (
              <tr key={p.id}>
                <td className="num">{k + 1}</td><th scope="row">{p.label}</th><td>{p.owner}</td>
                <td className="num">{p.share}% / {p.indShare}%</td><td className="num">{p.negRate}% / {p.indNeg}%</td>
                <td className="num">−{Math.max(0, p.mix).toFixed(2)}</td><td className="num">−{Math.max(0, p.perf).toFixed(2)}</td>
                <td className="num"><b>−{p.loss.toFixed(2)}</b></td><td className="num">{pTxt(p.mix > p.perf ? p.shareP : p.p)}<br /><small>{p.mix > p.perf ? '언급 비중 검정' : '부정률 검정'}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Sec>
  );
}

export function AlertSection({ c, no }) {
  const { ins, lfLabel, trendSeries } = c;
  const mLabel = (m) => `${Number(m.slice(5))}월`;
  return (
    <Sec no={no} id="alerts" title="이슈 조기경보" method="시계열 이상탐지(직전 6개월 대비 z-score)"
      lead={`${lfLabel} 업무영역별 부정 언급 비율을 직전 6개월과 비교해 z≥2 또는 2배 이상이면 경보로 분류합니다.`}>
      <div className="bd-alerts">
        {ins.alerts.post.length === 0 && <div className="bd-card"><p className="note">{lfLabel} 우체국 경보 없음</p></div>}
        {ins.alerts.post.map((a) => (
          <div key={a.id} className="bd-alert">
            <span className="tag">경보</span>
            <b>{a.label}</b>
            <p>부정 언급 비율 {a.cur}% (직전 6개월 평균 {a.mean}%, z={a.z}) · {a.cnt}건</p>
          </div>
        ))}
      </div>
      <div className="bd-card">
        <div className="legend">{trendSeries.map((s) => <span key={s.name}><i className="sw" style={{ background: s.color }} />{s.name}</span>)}</div>
        <LineChart labels={ins.months.map(mLabel)} series={trendSeries} unit="%" ariaLabel="경보 영역 월별 부정 언급 비율" />
        <p className="note">세로축 = 해당 월 전체 리뷰 중 이 영역을 언급한 부정 리뷰 비율.</p>
      </div>
    </Sec>
  );
}

export function VersionSection({ c, no }) {
  const { ins, post } = c;
  return (
    <Sec no={no} id="versions" title="앱 버전별 고객 반응" method="버전 코호트 분석"
      lead="우체국뱅킹 리뷰를 작성 당시 앱 버전으로 묶어 평균 별점을 비교했습니다(버전당 8건 이상).">
      <div className="bd-card">
        <Bars items={ins.versions.map((v) => ({ k: v.v.replace(/^[A-Z]+/, 'v'), v: v.avgStar, sub: `n=${v.n}`, color: v.avgStar < post.overall.avgStar ? '#ea580c' : '#94a3b8' }))} max={5} valueFmt={(v) => v.toFixed(2)} />
        <p className="note">주황 = 12개월 평균({post.overall.avgStar})보다 낮은 버전. 버전별 최다 불만: {ins.versions.filter((v) => v.avgStar < post.overall.avgStar).map((v) => `${v.v.replace(/^[A-Z]+/, 'v')} ${v.topIssue}`).join(' · ')}</p>
      </div>
      <SoWhat>별점이 낮은 버전이 연속해서 나오면 배포 품질 문제가 구조적일 수 있습니다. 배포 직후 리뷰를 모니터링하고, 단계적으로 배포하는 체계가 필요합니다.</SoWhat>
    </Sec>
  );
}

export function ResponseSection({ c, no }) {
  const { ins, postResp, bankDays } = c;
  return (
    <Sec no={no} id="response" title="고객 응대 수준" method="응대 지표 벤치마크"
      lead="Google Play 리뷰에 대한 기관(개발사) 답변율과 답변까지 걸린 시간(중앙값).">
      <div className="bd-grid2">
        <div className="bd-card"><h3 className="bd-h3">답변율</h3>
          <Bars items={ins.response.map((r) => ({ k: r.name, v: r.rate, color: r.id === 'post' ? '#e8590c' : '#94a3b8' }))} max={110} unit="%" height={220} /></div>
        <div className="bd-card"><h3 className="bd-h3">답변 소요 일수 (중앙값)</h3>
          <Bars items={ins.response.map((r) => ({ k: r.name, v: r.medianDays ?? 0, color: r.id === 'post' ? '#e8590c' : '#94a3b8' }))} unit="일" height={220} /></div>
      </div>
      <SoWhat>우체국은 리뷰의 {postResp.rate}%에 답변하지만 답변까지 중앙값 {postResp.medianDays}일이 걸립니다. 은행 평균은 {bankDays}일입니다. 답변 속도는 비용이 적게 드는 개선 항목입니다.</SoWhat>
    </Sec>
  );
}

export function CoocSection({ c, no }) {
  const { ins } = c;
  return (
    <Sec no={no} id="cooc" title="함께 발생하는 문제" method="연관규칙 분석(동시출현 · Lift)"
      lead="우체국 부정 리뷰에서 같은 리뷰에 함께 언급된 업무영역 쌍. Lift가 1보다 크면 우연보다 자주 함께 나타납니다.">
      <div className="bd-card scroll">
        <table className="bd-table">
          <thead><tr><th>업무영역 A</th><th>업무영역 B</th><th className="num">동시 언급</th><th className="num">Lift</th><th>해석</th></tr></thead>
          <tbody>
            {ins.cooc.map((x) => (
              <tr key={x.a + x.b}><td>{x.a}</td><td>{x.b}</td><td className="num">{x.n}건</td><td className="num"><b>{x.lift}</b></td>
                <td>{x.lift >= 1.5 ? '연쇄 문제 가능성 높음 — 묶어서 개선' : x.lift >= 1 ? '함께 발생하는 경향' : '독립적'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Sec>
  );
}

export function TermSection({ c, no }) {
  const { ins } = c;
  return (
    <Sec no={no} id="terms" title="고객이 언급한 업무 용어" method="상대빈도(Lift) 분석"
      lead="감정 표현을 제외한 업무 용어만 집계했습니다. 업계 대비 배수 = 우체국 언급 비중 ÷ 5대 은행 언급 비중. 2배 이상이면 우체국 특유의 이슈입니다.">
      <div className="bd-card scroll">
        <table className="bd-table">
          <thead><tr><th>업무 용어</th><th className="num">우체국 언급</th><th className="num">언급 비중</th><th className="num">업계 비중</th><th className="num">업계 대비 배수</th><th className="num">부정률 우체국 / 업계</th></tr></thead>
          <tbody>
            {ins.terms.slice(0, 15).map((t) => (
              <tr key={t.t} className={t.liftShare >= 2 ? 'hot' : ''}>
                <th scope="row">{t.t}</th><td className="num">{t.n}건</td><td className="num">{t.share}%</td><td className="num">{t.indShare}%</td>
                <td className="num"><b>{t.liftShare ?? '–'}배</b></td><td className="num">{t.negRate}% / {t.indNeg ?? '–'}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Sec>
  );
}

export function RateSection({ fss, no }) {
  return (
    <Sec no={no} id="rates" title="은행별 상품 금리 경쟁력" method="금융감독원 공시 데이터 벤치마크"
      lead="금융감독원 금융상품통합비교공시 Open API · 12개월 만기 기준. 우체국 예금은 금감원 공시 대상이 아니어서(우정사업본부 소관) 은행 간 비교만 표시합니다.">
      {!fss.ok ? (
        <div className="bd-card"><p className="note warn">금감원 공시 데이터를 불러오지 못했습니다: {fss.error}</p></div>
      ) : (
        <div className="bd-card scroll">
          <table className="bd-table">
            <thead><tr><th>은행</th><th className="num">정기예금 최고 우대금리</th><th>대표 예금</th><th className="num">적금 최고 우대금리</th><th>대표 적금</th><th className="num">주담대 최저금리</th></tr></thead>
            <tbody>
              {fss.deposit.rows.map((r, k) => (
                <tr key={r.id}>
                  <th scope="row">{r.name}</th><td className="num">{r.prefMax?.toFixed(2) ?? '–'}%</td><td>{r.bestName ?? '–'}</td>
                  <td className="num">{fss.saving.rows[k].prefMax?.toFixed(2) ?? '–'}%</td><td>{fss.saving.rows[k].bestName ?? '–'}</td>
                  <td className="num">{fss.mortgage[k]?.minRate?.toFixed(2) ?? '–'}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">공시 기준월 {fss.dclsMonth} · 조회 {new Date(fss.fetchedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}.</p>
        </div>
      )}
    </Sec>
  );
}

export function SwotSection({ c, no }) {
  const { ins } = c;
  return (
    <Sec no={no} id="swot" title="SWOT" method="데이터 기반 자동 도출"
      lead="S·W = 업계 대비 별점 우위·열위, O = 업계 전체가 약한 영역(먼저 해결하면 차별화), T = 최근 악화 추세·경쟁사 대비 큰 열위.">
      <div className="bd-swot">
        {[['S', '강점 (Strength)', 'swot-s'], ['W', '약점 (Weakness)', 'swot-w'], ['O', '기회 (Opportunity)', 'swot-o'], ['T', '위협 (Threat)', 'swot-t']].map(([k, t, cl]) => (
          <div key={k} className={cl}>
            <h3>{t}</h3>
            <ul>{ins.swot[k].length ? ins.swot[k].map((x) => <li key={x.id + k}><b>{x.label}</b> — {x.text}{x.sig ? ' *' : ''}</li>) : <li>해당 없음</li>}</ul>
          </div>
        ))}
      </div>
    </Sec>
  );
}

export function RoadmapSection({ c, no }) {
  const { roadmap, A } = c;
  return (
    <Sec no={no} title="실행 로드맵과 성과지표(KPI)" method="우선순위·경보 기반 과제 도출" id="roadmap">
      <div className="bd-road">
        {roadmap.map((r) => (
          <div key={r.when}>
            <h3>{r.when}</h3>
            {r.items.filter((x) => x.what).map((x) => (
              <div key={x.what} className="bd-task">
                <span className="owner">{A[x.aspect]?.owner ?? '고객경험'}</span>
                <b>{x.what}</b>
                <span className="kpi">KPI · {x.kpi}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Sec>
  );
}

export function QuotesSection({ c, no }) {
  const { ins, top } = c;
  return (
    <Sec no={no} id="voc" title="근거: 고객의 목소리" lead="우선순위 상위 영역의 대표 리뷰(공감 수 순). 작성자 정보는 수집하지 않습니다.">
      <div className="bd-quotes">
        {top.map((p) => (
          <div key={p.id} className="bd-card">
            <h3 className="bd-h3">{p.label}</h3>
            {[...ins.quotes[p.id].neg, ...ins.quotes[p.id].pos].map((q, k) => (
              <blockquote key={k} className={q.stars >= 4 ? 'pos' : 'neg'}>
                “{q.text}”<cite>{q.date} · 별점 {q.stars}{q.thumbs ? ` · 공감 ${q.thumbs}` : ''}</cite>
              </blockquote>
            ))}
          </div>
        ))}
      </div>
    </Sec>
  );
}

export function Methodology({ c }) {
  return (
    <section className="bd-sec">
      <p className="note">
        데이터: Google Play 공개 리뷰(본문 · 별점 · 앱 버전 · 개발사 답변 여부, 작성자 정보 미수집), Apple iTunes Search API(누적 평점), 금융감독원 금융상품통합비교공시 Open API, OpenDART 전자공시.
        감성 = 별점 기준(4–5 긍정 · 3 중립 · 1–2 부정). 업무영역·업무 용어 = 업무 사전 기반 규칙 분류(18개 영역, 감정어 제외).
        유의성 = 두 비율 z-검정(우체국 vs 5대 은행 합산). 스토어 리뷰는 불만이 있을 때 더 많이 작성되는 경향이 있어 절대값보다 기관 간 상대 비교로 해석해야 합니다.
        리뷰 수집 {new Date(c.ins.collectedAt).toLocaleDateString('ko-KR')}.
      </p>
    </section>
  );
}
