// 금감원 전자공시(OpenDART) 기반 평판 리스크 절 (서버 컴포넌트)
import dart from '../../data/dart-insight.json';
import ins from '../../data/insight.json';

const fmt = (n) => (n ?? 0).toLocaleString('ko-KR');
const jo = (v) => (v == null ? '–' : `${Math.round(v / 1e12).toLocaleString('ko-KR')}조`);
const TYPE_STYLE = {
  risk: { bg: '#c2410c', fg: '#fff', short: '제재' },
  rumor: { bg: '#7c3aed', fg: '#fff', short: '해명' },
  gov: { bg: '#0f172a', fg: '#fff', short: '지배' },
  return: { bg: '#2563eb', fg: '#fff', short: '환원' },
  esg: { bg: '#15803d', fg: '#fff', short: 'ESG' },
};
const SHOW_CATS = ['risk', 'rumor', 'governance', 'shareholder', 'results', 'mna', 'esg', 'issuance', 'ownership'];

function Sec({ no, title, method, lead, children, id }) {
  return (
    <section className="bd-sec" id={id}>
      <div className="bd-sec-head">
        <span className="bd-no">{no}</span>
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

export default function Disclosure({ startNo }) {
  const { groups, months, cats, scorecard } = dart;
  const catLabel = Object.fromEntries(cats.map((c) => [c.id, c.label]));
  const maxCell = Math.max(...groups.flatMap((g) => SHOW_CATS.map((c) => g.byCat[c] || 0)));
  const riskEvents = groups.flatMap((g) => g.events.filter((e) => e.type === 'risk' || e.type === 'rumor').map((e) => ({ ...e, group: g.name })))
    .sort((a, b) => b.date.localeCompare(a.date));
  const study = groups.flatMap((g) => g.study.map((s) => ({ ...s, group: g.name }))).sort((a, b) => b.date.localeCompare(a.date));
  const sigCount = study.filter((s) => Math.abs(s.z) >= 2).length;
  const topReturn = [...groups].sort((a, b) => b.eventCounts.return - a.eventCounts.return)[0];
  const topRisk = [...groups].sort((a, b) => b.riskIndex - a.riskIndex)[0];
  const n = startNo;

  return (
    <>
      <Sec no={String(n).padStart(2, '0')} id="dart-risk" title="공시로 본 5대 은행 그룹 평판 리스크" method="공시 유형 분류 · 공시 리스크 지수"
        lead={`금융감독원 전자공시(OpenDART)에서 5대 금융지주와 은행의 최근 12개월 공시 ${fmt(dart.totals.filings)}건을 수집해 11개 유형으로 분류했습니다. 우정사업본부는 공시 대상 기관이 아닙니다.`}>
        <div className="bd-card scroll">
          <table className="bd-heat">
            <thead><tr><th>그룹</th>{SHOW_CATS.map((c) => <th key={c}>{catLabel[c]}</th>)}<th>정정 비율</th><th>리스크 지수</th></tr></thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.id}>
                  <th scope="row">{g.name}</th>
                  {SHOW_CATS.map((c) => {
                    const v = g.byCat[c] || 0;
                    const hot = c === 'risk' || c === 'rumor';
                    const a = hot ? Math.min(1, v / 3) : v / maxCell;
                    return <td key={c} style={{ background: v ? (hot ? `rgba(194,65,12,${0.25 + a * 0.6})` : `rgba(100,116,139,${0.08 + a * 0.5})`) : '#f8fafc', color: (hot && v) || a > 0.6 ? '#fff' : '#111827' }}>{v || ''}</td>;
                  })}
                  <td>{g.correctionRate}%</td>
                  <td style={{ background: '#fff7ed', color: '#9a3412' }}>{g.riskIndex}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">리스크 지수 = 제재·소송·사고 공시×5 + 풍문·보도 해명×3 + 정정공시 비율(%)÷10. 정정 비율이 높으면 공시 품질 관리가 약하다는 신호로 봅니다.</p>
        </div>

        <div className="bd-card scroll">
          <h3 className="bd-h3">주요 공시 이벤트 타임라인</h3>
          <div className="legend">
            {Object.entries(TYPE_STYLE).map(([k, s]) => <span key={k}><i className="sw" style={{ background: s.bg }} />{dart.majorTypes.find((t) => t.type === k)?.label}</span>)}
          </div>
          <table className="bd-timeline">
            <thead><tr><th>그룹</th>{months.map((m) => <th key={m}>{Number(m.slice(5))}월</th>)}</tr></thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.id}>
                  <th scope="row">{g.name}</th>
                  {g.monthly.map((x) => {
                    const c = {};
                    for (const e of x.events) c[e] = (c[e] || 0) + 1;
                    return (
                      <td key={x.m}>
                        {Object.entries(c).map(([t, k]) => (
                          <span key={t} className="chip" style={{ background: TYPE_STYLE[t].bg, color: TYPE_STYLE[t].fg }} title={`${dart.majorTypes.find((y) => y.type === t)?.label} ${k}건`}>
                            {TYPE_STYLE[t].short}{k > 1 ? k : ''}
                          </span>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bd-card scroll">
          <h3 className="bd-h3">리스크·해명 공시 원문</h3>
          <table className="bd-table">
            <thead><tr><th>일자</th><th>그룹</th><th>공시 회사</th><th>유형</th><th>보고서명 (DART 원문 링크)</th></tr></thead>
            <tbody>
              {riskEvents.map((e) => (
                <tr key={e.url + e.type}>
                  <td style={{ whiteSpace: 'nowrap' }}>{e.date}</td><th scope="row">{e.group}</th><td>{e.corp}</td>
                  <td><span className="chip" style={{ background: TYPE_STYLE[e.type].bg, color: '#fff' }}>{e.label}</span></td>
                  <td><a href={e.url} target="_blank" rel="noreferrer">{e.title}</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bd-sowhat"><b>시사점</b><p>
          리스크 지수는 {topRisk.name}({topRisk.riskIndex})이 가장 높고, 주주환원·밸류업 공시는 {topReturn.name}({topReturn.eventCounts.return}건)이 가장 활발합니다.
          시중은행은 공시를 통해 투자자·감독당국에 평판을 관리합니다. 우체국은 공시 의무가 없으므로 같은 역할을 언론 모니터링과 민원 데이터로 대신해야 합니다.
        </p></div>
      </Sec>

      <Sec no={String(n + 1).padStart(2, '0')} id="study" title="공시 이벤트가 고객 반응을 바꾸나" method="이벤트 스터디 · 플라시보 검정"
        lead="제재·해명·지배구조 공시 전후 30일 동안 해당 은행 앱 리뷰의 부정률 변화를, 같은 은행의 평상시 30일 변화(7일 간격 전 기간 표본)와 비교했습니다. |z| ≥ 2면 이례적인 변화입니다.">
        <div className="bd-card scroll">
          <table className="bd-table">
            <thead><tr><th>일자</th><th>그룹</th><th>이벤트</th><th className="num">부정률 전 → 후</th><th className="num">변화</th><th className="num">z (평상시 대비)</th><th>판정</th></tr></thead>
            <tbody>
              {study.map((s) => (
                <tr key={s.date + s.type + s.group}>
                  <td style={{ whiteSpace: 'nowrap' }}>{s.date}</td><th scope="row">{s.group}</th>
                  <td><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></td>
                  <td className="num">{s.before}% → {s.after}%</td>
                  <td className="num" style={{ color: s.delta > 0 ? '#c2410c' : '#1d4ed8' }}>{s.delta > 0 ? '+' : ''}{s.delta}p</td>
                  <td className="num"><b>{s.z}</b></td>
                  <td>{Math.abs(s.z) >= 2 ? '이례적 변화' : Math.abs(s.z) >= 1.5 ? '경계(추가 확인)' : '평상시 범위'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">전후 각 30일 리뷰 20건 이상인 이벤트만 표시. 같은 날 같은 유형 공시는 1건으로 계산.</p>
        </div>
        <div className="bd-sowhat"><b>시사점</b><p>
          {sigCount === 0
            ? '분석한 공시 이벤트 중 평상시 변동을 넘어 고객 반응을 바꾼 사례는 없었습니다. 투자자·감독 관점의 평판(공시)과 고객 경험 평판(앱 리뷰)은 따로 움직이므로 지표와 담당 조직을 분리해 관리하는 것이 맞습니다.'
            : `${sigCount}건의 공시 이벤트 뒤 고객 부정 반응이 평상시보다 크게 변했습니다. 해당 이벤트는 고객 커뮤니케이션을 함께 준비해야 하는 유형입니다.`}
          {' '}z가 1.5 이상인 ‘경계’ 사례는 같은 시기에 앱 업데이트 같은 다른 요인이 있었는지 함께 확인해야 합니다.
        </p></div>
      </Sec>

      <Sec no={String(n + 2).padStart(2, '0')} id="scorecard" title="멀티 스테이크홀더 평판 스코어카드" method="다차원 지표 순위화"
        lead="고객(앱 리뷰), 투자자(수익성·주주환원), 감독·시장(공시 리스크) 세 관점을 한 표로 봅니다. 괄호 = 순위(1위가 가장 좋음).">
        <div className="bd-card scroll">
          <table className="bd-table">
            <thead>
              <tr><th rowSpan="2">기관</th><th colSpan="2" className="grp">고객</th><th colSpan="3" className="grp">투자자</th><th colSpan="2" className="grp">감독·시장</th></tr>
              <tr><th className="num">리뷰 평균 별점</th><th className="num">부정률</th><th className="num">ROA</th><th className="num">ROE</th><th className="num">주주환원 공시</th><th className="num">리스크 지수</th><th className="num">공시 건수</th></tr>
            </thead>
            <tbody>
              {scorecard.map((s) => (
                <tr key={s.id} className={s.id === 'post' ? 'hot' : ''}>
                  <th scope="row">{s.name}</th>
                  <td className="num">{s.customerStar} <small>({s.customerStarRank})</small></td>
                  <td className="num">{s.customerNeg}%</td>
                  <td className="num">{s.roa != null ? `${s.roa}%` : '공시 대상 아님'} {s.roaRank && <small>({s.roaRank})</small>}</td>
                  <td className="num">{s.roe != null ? `${s.roe}%` : '–'}</td>
                  <td className="num">{s.returnEvents ?? '–'} {s.returnEventsRank && <small>({s.returnEventsRank})</small>}</td>
                  <td className="num">{s.riskIndex ?? '–'} {s.riskIndexRank && <small>({s.riskIndexRank})</small>}</td>
                  <td className="num">{s.disclosures ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">ROA·ROE = 지주 연결 기준, {groups[0].fin.basis}. 지주 자산 규모: {groups.map((g) => `${g.name} ${jo(g.fin.assets)}`).join(' · ')}.</p>
        </div>
        <div className="bd-sowhat"><b>시사점</b><p>
          {(() => {
            const c1 = scorecard.find((s) => s.customerStarRank === 1);
            const f1 = scorecard.find((s) => s.roaRank === 1);
            return c1?.id === f1?.id
              ? `${c1.name}이 고객 평판과 수익성 모두 1위입니다. 나머지 기관은 관점별 순위가 엇갈려, 한 지표만으로 평판을 판단하면 안 됩니다.`
              : `고객 평판 1위(${c1?.name})와 수익성 1위(${f1?.name})가 달라 관점마다 순위가 다르게 나옵니다.`;
          })()}
          우체국은 고객 관점 지표만 측정됩니다(리뷰 평균 별점 {ins.absa.post.overall.avgStar}, 6개 기관 중 {scorecard.find((s) => s.id === 'post')?.customerStarRank}위). 나머지 관점은 우정사업본부 경영공시·결산 자료를 연결하면 같은 틀로 비교할 수 있습니다.
        </p></div>
      </Sec>
    </>
  );
}
