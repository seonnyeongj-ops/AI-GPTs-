// 분석 데이터 접근 계층: GitHub Actions가 갱신하는 data/*.json을 읽어 화면용 지표로 가공합니다.
// Supabase가 연결되면 lib/supabase.ts가 운영 로그를 보강합니다(분석 지표 자체는 저장소 JSON이 단일 출처).
import insightJson from '../data/insight.json';
import dartJson from '../data/dart-insight.json';
import summaryJson from '../data/summary.json';

export const ins: any = insightJson;
export const dart: any = dartJson;
export const summary: any = summaryJson;

export const fmt = (n: number | null | undefined) => (n ?? 0).toLocaleString('ko-KR');
export const mLabel = (m: string) => `${Number(m.slice(5))}월`;
export const pTxt = (p: number | null | undefined) => (p == null ? '' : p < 0.001 ? 'p<0.001' : `p=${p.toFixed(3)}`);
export const r1 = (v: number) => Math.round(v * 10) / 10;
export const r2 = (v: number) => Math.round(v * 100) / 100;
export const kst = (iso: string, withTime = true) =>
  new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });

export { INST_COLORS } from '../components/charts/charts';

/** 업무영역별 실행 과제 라이브러리 (데이터로 선정된 영역에만 적용) */
export const ACTIONS: Record<string, string[]> = {
  ekyc: ['신분증 촬영 가이드(자동 초점·재촬영 안내)와 실패 사유 구체화', '얼굴인증 실패 시 타행계좌·영상통화 대체 인증 즉시 안내', '알뜰폰·명의 불일치 등 실패 유형별 원인 로그 수집'],
  speed: ['앱 기동·로그인·이체 구간 응답시간 측정(APM) 및 목표치 설정', '초기 로딩 단계 축소, 보안모듈 지연 로딩'],
  ui: ['이체·조회 핵심 동선 단계 축소', '글씨 크기·고령층 간편 모드 제공'],
  transfer: ['이체 오류 메시지를 원인·조치 중심으로 재작성', '이체한도·타행 이체 안내 개선'],
  product: ['금리 비교 콘텐츠(시중은행 대비) 앱 노출', '특판·우대금리 조건 안내 단순화'],
  onboard: ['계좌개설 단계별 이탈률 측정 및 병목 개선'],
  stability: ['배포 후 72시간 크래시·오류율 모니터링과 롤백 기준 수립'],
  update: ['단계적 배포(staged rollout)로 업데이트 장애 영향 최소화', '업데이트 후 재인증·재로그인 요구 최소화'],
  security: ['보안프로그램 설치 강제 최소화, 루팅·개발자옵션 탐지 시 해제 방법 안내'],
  login: ['간편비밀번호·생체인증 재등록 빈도 축소'],
  contact: ['앱 내 상담 연결 동선 단축(챗봇→상담원)'],
  branch: ['창구 업무의 앱 사전 예약·연계 안내'],
  ads: ['광고 팝업 노출 빈도 상한 설정'],
  inquiry: ['거래내역·증명서 발급 메뉴 접근성 개선'],
  card: ['결제·카드 메뉴 오류 메시지 개선'],
  fee: ['수수료 면제 조건 안내 강화'],
  benefit: ['혜택·이벤트 참여 동선 단순화'],
  insurance: ['보험 청구 동선 앱 내 안내 강화'],
};

/** 리뷰 분석 공통 컨텍스트 (보고서 절들이 공유) */
export function reviewContext() {
  const A: Record<string, any> = Object.fromEntries(ins.aspects.map((a: any) => [a.id, a]));
  const post = ins.absa.post;
  const ind = ins.industry;
  const lf = ins.lastFull;
  const lfLabel = `${ins.months[lf].slice(0, 4)}년 ${Number(ins.months[lf].slice(5))}월`;
  const gapStar = r2(post.overall.avgStar - ind.overall.avgStar);
  const pri = ins.priorities.filter((p: any) => p.loss > 0);
  const top = pri.slice(0, 3);
  const explainedTop = r2(top.reduce((s: number, p: any) => s + p.loss, 0));
  const postResp = ins.response.find((r: any) => r.id === 'post');
  const bankResp = ins.response.filter((r: any) => r.id !== 'post');
  const bankDays = r1(bankResp.reduce((s: number, r: any) => s + (r.medianDays ?? 0), 0) / bankResp.length);
  const alert = ins.alerts.post[0];
  const ekyc = ins.priorities.find((p: any) => p.id === 'ekyc');
  const bankIds: string[] = ins.insts.filter((i: any) => i.id !== 'post').map((i: any) => i.id);

  const dumbRows = ins.aspects
    .map((a: any) => ({ id: a.id, label: a.label, post: post[a.id].avgStar, ind: ind[a.id].avgStar, n: post[a.id].n, sig: ind[a.id].negTest.p != null && ind[a.id].negTest.p < 0.05 }))
    .filter((r: any) => r.n >= 8)
    .sort((a: any, b: any) => (a.post - a.ind) - (b.post - b.ind));
  const driverRows = ins.drivers.map((d: any) => ({ ...d, label: A[d.id].label })).sort((a: any, b: any) => a.coef - b.coef);

  const alertId = alert?.id ?? top[0]?.id;
  const trendSeries = [
    { name: `우체국 · ${A[alertId].label}`, color: '#e8590c', bold: true, labelLast: true,
      values: ins.monthly.post.map((x: any) => (x.n ? r1((x.asp[alertId].neg / x.n) * 100) : null)) },
    { name: '5대 은행 평균', color: '#64748b', dash: true,
      values: ins.months.map((_: string, k: number) => {
        const n = bankIds.reduce((s, id) => s + ins.monthly[id][k].n, 0);
        const neg = bankIds.reduce((s, id) => s + ins.monthly[id][k].asp[alertId].neg, 0);
        return n ? r1((neg / n) * 100) : null;
      }) },
  ];

  const roadmap = [
    { when: '단기 (1~3개월)', items: [
      ...(alert ? [{ aspect: alert.id, what: ACTIONS[alert.id]?.[0], kpi: `${A[alert.id].label} 부정 언급 비율 ${alert.cur}% → ${alert.mean}% (경보 이전 수준)` }] : []),
      { aspect: 'contact', what: '스토어 리뷰 답변 SLA 도입 · 부정 리뷰 우선 응대', kpi: `답변 소요 중앙값 ${postResp.medianDays}일 → 3일 이내 (은행 평균 ${bankDays}일)` },
    ] },
    { when: '중기 (3~6개월)', items: top.filter((p: any) => p.id !== alert?.id).slice(0, 2).map((p: any) => ({ aspect: p.id, what: ACTIONS[p.id]?.[0], kpi: `${p.label} 부정률 ${p.negRate}% → ${p.indNeg}% (업계 평균)` })) },
    { when: '장기 (6~12개월)', items: pri.slice(3, 5).map((p: any) => ({ aspect: p.id, what: ACTIONS[p.id]?.[0], kpi: `${p.label} 평균 별점 ${p.star} → ${p.indStar}` })) },
  ];

  return { ins, A, post, ind, lf, lfLabel, gapStar, pri, top, explainedTop, postResp, bankResp, bankDays, alert, ekyc, bankIds,
    strengths: ins.swot.S, dumbRows, driverRows, topNegDriver: driverRows[0], alertId, trendSeries, roadmap };
}
export type ReviewCtx = ReturnType<typeof reviewContext>;

/** 기관별 월간 지표 시계열 */
export function monthlySeries(id: string, key: 'avgStar' | 'negRate' | 'net' | 'n') {
  return ins.monthly[id].map((x: any) => (x.n ? x[key] : null));
}
export function bankAvgSeries(key: 'avgStar' | 'negRate') {
  const bankIds = ins.insts.filter((i: any) => i.id !== 'post').map((i: any) => i.id);
  return ins.months.map((_: string, k: number) => {
    let n = 0; let s = 0;
    for (const id of bankIds) { const x = ins.monthly[id][k]; if (x.n && x[key] != null) { n += x.n; s += x[key] * x.n; } }
    return n ? r2(s / n) : null;
  });
}

/** 기관 종합 랭킹표 (고객 · 응대 · 공시 · 재무) */
export function institutionTable() {
  return ins.insts.map((i: any) => {
    const a = ins.absa[i.id].overall;
    const resp = ins.response.find((r: any) => r.id === i.id);
    const sc = dart.scorecard.find((s: any) => s.id === i.id) ?? {};
    const rating = ins.ratings.find((r: any) => r.id === i.id) ?? {};
    const star = monthlySeries(i.id, 'avgStar');
    return {
      id: i.id, name: i.name, reviews: a.n, avgStar: a.avgStar, negRate: a.negRate, net: a.net,
      replyRate: resp?.rate, replyDays: resp?.medianDays, play: rating.play, ios: rating.ios,
      roe: sc.roe, roa: sc.roa, riskIndex: sc.riskIndex, disclosures: sc.disclosures, alerts: ins.alerts[i.id]?.length ?? 0,
      starTrend: star,
    };
  }).sort((a: any, b: any) => b.avgStar - a.avgStar);
}

/** 데이터 신선도 (수집 후 경과 시간) */
export function freshness(iso: string, slaHours = 36) {
  const h = (Date.now() - new Date(iso).getTime()) / 36e5;
  const label = h < 1 ? '1시간 이내' : h < 48 ? `${Math.round(h)}시간 전` : `${Math.round(h / 24)}일 전`;
  return { hours: h, label, ok: h <= slaHours };
}

/** 오늘 볼 이슈 피드 (리뷰 경보 + 주요 공시) */
export function issueFeed(limit = 8) {
  const items: any[] = [];
  for (const i of ins.insts) {
    for (const a of ins.alerts[i.id] ?? []) {
      items.push({ kind: 'review', inst: i.name, instId: i.id, date: ins.months[ins.lastFull], title: `${a.label} 부정 언급 급증`, detail: `${a.cur}% (평소 ${a.mean}%, z=${a.z})`, severity: a.z >= 3 ? 'high' : 'mid' });
    }
  }
  for (const g of dart.groups) {
    for (const e of g.events ?? []) {
      if (e.type === 'risk' || e.type === 'rumor') items.push({ kind: 'dart', inst: g.name, instId: g.id, date: e.date, title: e.title, detail: e.type === 'risk' ? '제재·소송·사고' : '풍문·보도 해명', url: e.url, severity: e.type === 'risk' ? 'high' : 'mid' });
    }
  }
  return items.sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, limit);
}

/** AI 보고서에 넘길 핵심 사실(근거 데이터) — 숫자는 모두 분석 결과에서 그대로 가져옵니다 */
export function factSheet() {
  const c = reviewContext();
  const tbl = institutionTable();
  return {
    기준월: c.lfLabel,
    리뷰수: { 전체: ins.totals.docs, 우체국: ins.totals.post, 은행5: ins.totals.industry },
    우체국: { 평균별점: c.post.overall.avgStar, 부정률: c.post.overall.negRate, 답변율: c.postResp.rate, 답변소요일: c.postResp.medianDays },
    업계: { 평균별점: c.ind.overall.avgStar, 부정률: c.ind.overall.negRate, 은행평균답변소요일: c.bankDays },
    별점격차_요인분해: c.pri.slice(0, 5).map((p: any) => ({ 영역: p.label, 담당: p.owner, 손실: p.loss, 빈도효과: p.mix, 성과효과: p.perf, 언급비중: p.share, 업계비중: p.indShare, 부정률: p.negRate, 업계부정률: p.indNeg })),
    이슈경보: ins.alerts.post.map((a: any) => ({ 영역: a.label, 현재: a.cur, 평소: a.mean, z: a.z })),
    강점: ins.swot.S.map((s: any) => `${s.label}: ${s.text}`),
    위협: ins.swot.T.map((s: any) => `${s.label}: ${s.text}`),
    whatIf: ins.whatIf,
    저평점버전: ins.versions.filter((v: any) => v.avgStar < c.post.overall.avgStar).map((v: any) => `${v.v} ${v.avgStar}점 (${v.topIssue})`),
    기관비교: tbl.map((t: any) => ({ 기관: t.name, 별점: t.avgStar, 부정률: t.negRate, 답변소요일: t.replyDays, ROE: t.roe, 공시리스크지수: t.riskIndex })),
    공시: { 건수: dart.totals.filings, 그룹별리스크: dart.groups.map((g: any) => ({ 그룹: g.name, 리스크지수: g.riskIndex, 제재: g.eventCounts.risk, 해명: g.eventCounts.rumor })) },
  };
}
