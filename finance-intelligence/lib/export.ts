// 과제별 CSV 내보내기 — 사내 DB 적재용
//   원천(raw): 수집한 그대로의 레코드 · 집계(mart): 분석 결과 테이블
//   형식: UTF-8(BOM) · 쉼표 구분 · 첫 행 헤더 · 빈 칸 = NULL · 모든 행 collected_at
import 'server-only';
import store from '../data/reputation-store.json';
import rep from '../data/reputation.json';
import ins from '../data/insight.json';
import dart from '../data/dart.json';
import reviewsRaw from '../data/app-reviews-raw.json';
import { loadFss, loadFssRaw } from './fss';
// @ts-ignore — 분석 스크립트와 같은 분류 규칙 사용
import { sentiment, topicsOf } from '../scripts/reputation-classify.mjs';

type ColType = 'text' | 'date' | 'int' | 'numeric' | 'bool' | 'timestamp';
export type Col = { key: string; type: ColType; desc: string };
export type Layer = 'raw' | 'mart';
export type TaskId = 'reputation' | 'app_reviews' | 'dart' | 'fss';
export type Dataset = {
  id: string; task: TaskId; layer: Layer; title: string; desc: string;
  grain: string; source: string; method: string; pk: string[]; dateKey?: string;
  cols: Col[]; rows: () => Promise<Record<string, unknown>[]>;
};
export const TASKS: { id: TaskId; title: string; source: string; schedule: string }[] = [
  { id: 'reputation', title: '우체국 평판', source: '구글 뉴스 RSS · 언론사 RSS · 정책브리핑', schedule: '매일 06:07' },
  { id: 'app_reviews', title: '은행 앱 리뷰', source: 'Google Play · App Store', schedule: '매일 05:37' },
  { id: 'dart', title: '전자공시', source: 'OpenDART', schedule: '매주 월 07:13' },
  { id: 'fss', title: '금리 공시', source: '금감원 금융상품통합비교공시(finlife)', schedule: '다운로드 시 실시간 조회' },
];
export const LAYERS: Record<Layer, string> = { raw: '원천', mart: '집계' };

const R: any = rep, I: any = ins, D: any = dart, S: any = store, V: any = reviewsRaw;
const CH: Record<string, string> = Object.fromEntries(R.channels.map((c: any) => [c.id, c.label]));
const TP: Record<string, string> = Object.fromEntries(R.topics.map((t: any) => [t.id, t.label]));
const ASP: Record<string, string> = { overall: '전체', ...Object.fromEntries(I.aspects.map((a: any) => [a.id, a.label])) };
const CAT: Record<string, string> = Object.fromEntries(D.cats.map((c: any) => [c.id, c.label]));
const INSTS: { id: string; name: string }[] = I.insts;
const INST = Object.fromEntries(INSTS.map((i) => [i.id, i.name]));
const GROUP: Record<string, any> = Object.fromEntries(D.groups.map((g: any) => [g.id, g]));
const c = (key: string, type: ColType, desc: string): Col => ({ key, type, desc });
const COLLECTED = c('collected_at', 'timestamp', '수집 시각 (UTC). 증분 적재 기준');
const SENT: Record<string, string> = { pos: '긍정', neu: '중립', neg: '부정' };

// ── 금감원 finlife 원천 필드 (API 필드명 그대로) ─────────────────────────────
const FSS_BASE: Col[] = [
  c('dcls_month', 'text', '공시 제출월 YYYYMM'), c('fin_co_no', 'text', '금융회사 코드'), c('kor_co_nm', 'text', '금융회사명'),
  c('fin_prdt_cd', 'text', '금융상품 코드'), c('fin_prdt_nm', 'text', '금융상품명'), c('join_way', 'text', '가입 방법'),
  c('mtrt_int', 'text', '만기 후 이자율 (예·적금)'), c('spcl_cnd', 'text', '우대조건 (예·적금)'), c('join_deny', 'text', '가입제한 1 없음 · 2 서민전용 · 3 일부제한'),
  c('join_member', 'text', '가입대상'), c('etc_note', 'text', '기타 유의사항'), c('max_limit', 'numeric', '최고한도'),
  c('loan_inci_expn', 'text', '대출 부대비용 (대출)'), c('erly_rpay_fee', 'text', '중도상환 수수료 (대출)'), c('dly_rate', 'text', '연체 이자율 (대출)'),
  c('loan_lmt', 'text', '대출한도 (대출)'), c('crdt_prdt_type', 'text', '대출종류 코드 (신용대출)'), c('crdt_prdt_type_nm', 'text', '대출종류명 (신용대출)'),
  c('cb_name', 'text', 'CB 회사명 (신용대출)'), c('dcls_strt_day', 'text', '공시 시작일 YYYYMMDD'), c('dcls_end_day', 'text', '공시 종료일 YYYYMMDD'),
  c('fin_co_subm_day', 'text', '금융회사 제출일 YYYYMMDDHHMM'),
];
const FSS_OPT: Col[] = [
  c('dcls_month', 'text', '공시 제출월 YYYYMM'), c('fin_co_no', 'text', '금융회사 코드'), c('fin_prdt_cd', 'text', '금융상품 코드 (상품 원천과 연결)'),
  c('intr_rate_type', 'text', '저축금리 유형 S 단리 · M 복리'), c('intr_rate_type_nm', 'text', '저축금리 유형명'), c('rsrv_type', 'text', '적립 유형 S 정액 · F 자유 (적금)'),
  c('rsrv_type_nm', 'text', '적립 유형명 (적금)'), c('save_trm', 'int', '저축 기간 (개월)'), c('intr_rate', 'numeric', '저축 금리 %'), c('intr_rate2', 'numeric', '최고 우대금리 %'),
  c('mrtg_type', 'text', '담보 유형 코드 (주담대)'), c('mrtg_type_nm', 'text', '담보 유형 (주담대)'), c('rpay_type', 'text', '상환 유형 코드 (대출)'), c('rpay_type_nm', 'text', '상환 유형 (대출)'),
  c('lend_rate_type', 'text', '대출금리 유형 코드'), c('lend_rate_type_nm', 'text', '대출금리 유형'), c('lend_rate_min', 'numeric', '대출금리 최저 %'),
  c('lend_rate_max', 'numeric', '대출금리 최고 %'), c('lend_rate_avg', 'numeric', '전월 취급 평균금리 %'),
  c('crdt_prdt_type', 'text', '대출종류 코드 (신용대출)'), c('crdt_lend_rate_type', 'text', '금리구분 코드 (신용대출)'), c('crdt_lend_rate_type_nm', 'text', '금리구분 (신용대출)'),
  c('crdt_grad_1', 'numeric', '900점 초과 %'), c('crdt_grad_4', 'numeric', '801~900점 %'), c('crdt_grad_5', 'numeric', '701~800점 %'), c('crdt_grad_6', 'numeric', '601~700점 %'),
  c('crdt_grad_10', 'numeric', '501~600점 %'), c('crdt_grad_11', 'numeric', '401~500점 %'), c('crdt_grad_12', 'numeric', '301~400점 %'), c('crdt_grad_13', 'numeric', '300점 이하 %'),
  c('crdt_grad_avg', 'numeric', '평균 금리 %'),
];
const fssRow = (type: string, rec: any, cols: Col[], at: string) => {
  const known = new Set(cols.map((x) => x.key));
  const extra = Object.fromEntries(Object.entries(rec).filter(([k]) => !known.has(k)));
  return { product_type: type, ...Object.fromEntries(cols.map((x) => [x.key, rec[x.key] ?? null])), extra_json: Object.keys(extra).length ? JSON.stringify(extra) : null, collected_at: at };
};

export const DATASETS: Dataset[] = [
  // ════════ 우체국 평판 ════════
  {
    id: 'reputation_articles_raw', task: 'reputation', layer: 'raw', title: '평판 기사 원천', desc: '수집한 기사·보도자료 원본 레코드',
    grain: '기사 1건', source: '구글 뉴스 RSS 검색(18개 검색어) · 언론사 공식 RSS · 정책브리핑(korea.kr)', method: '우체국·우정사업본부 언급 기사만, 제목 기준 중복 제거, 최근 12개월',
    pk: ['doc_id'], dateKey: 'published_date',
    cols: [c('doc_id', 'text', '문서 ID (정규화한 제목의 해시)'), c('channel_code', 'text', 'news · media · press'), c('channel', 'text', '뉴스 기사 · 언론사 RSS · 보도자료'),
      c('search_query', 'text', '걸린 검색어 (; 구분)'), c('source', 'text', '언론사·출처'), c('title', 'text', '제목'), c('summary', 'text', 'RSS 요약 (없으면 NULL)'),
      c('url', 'text', '원문 링크'), c('published_date', 'date', '게재일'), c('first_seen', 'date', '최초 수집일'), COLLECTED],
    rows: async () => Object.entries(S.docs).map(([id, d]: [string, any]) => ({
      doc_id: id, channel_code: d.c, channel: CH[d.c] ?? d.c, search_query: Array.isArray(d.q) ? d.q.join(';') : d.q ?? null, source: d.src ?? null,
      title: d.t, summary: d.d || null, url: d.l, published_date: d.dt ?? null, first_seen: d.fs ?? null, collected_at: S.collectedAt,
    })).sort((a, b) => String(b.published_date).localeCompare(String(a.published_date))),
  },
  {
    id: 'reputation_articles_labeled', task: 'reputation', layer: 'mart', title: '평판 기사 분류', desc: '원천 기사에 감성·분야 라벨을 붙인 결과',
    grain: '기사 1건', source: 'reputation_articles_raw', method: '감성: 긍정·부정 사전 매칭(제목 가중 2배, 사기 예방 홍보 기사 예외) · 분야: 11개 키워드 규칙',
    pk: ['doc_id'], dateKey: 'published_date',
    cols: [c('doc_id', 'text', '문서 ID (원천과 연결)'), c('published_date', 'date', '게재일'), c('month', 'text', '집계 월 YYYY-MM'),
      c('sentiment', 'text', '긍정 · 중립 · 부정'), c('topics', 'text', '분야 (; 구분)'), COLLECTED],
    rows: async () => Object.entries(S.docs).map(([id, d]: [string, any]) => ({
      doc_id: id, published_date: d.dt ?? null, month: (d.dt ?? d.fs ?? '').slice(0, 7) || null, sentiment: SENT[sentiment(d)],
      topics: topicsOf(d).map((t: string) => TP[t]).join(';') || null, collected_at: S.collectedAt,
    })).sort((a, b) => String(b.published_date).localeCompare(String(a.published_date))),
  },
  {
    id: 'reputation_monthly', task: 'reputation', layer: 'mart', title: '평판 월별 지표', desc: '월별 언급량·감성·순평판지수·채널',
    grain: '월 1개', source: 'reputation_articles_labeled', method: 'NSI = (긍정−부정)/전체×100 · 부정 비중 = 부정/전체×100',
    pk: ['month'],
    cols: [c('month', 'text', '월 YYYY-MM'), c('docs', 'int', '언급 기사 수'), c('pos', 'int', '긍정'), c('neu', 'int', '중립'), c('neg', 'int', '부정'),
      c('nsi', 'numeric', '순평판지수'), c('neg_rate', 'numeric', '부정 비중 %'), c('media_count', 'int', '보도 매체 수'),
      c('ch_news', 'int', '뉴스 기사'), c('ch_media', 'int', '언론사 RSS'), c('ch_press', 'int', '보도자료'), COLLECTED],
    rows: async () => R.monthly.map((m: any) => ({
      month: m.m, docs: m.n, pos: m.pos, neu: m.neu, neg: m.neg, nsi: m.net, neg_rate: m.negRate, media_count: m.nSrc ?? null,
      ch_news: m.ch.news, ch_media: m.ch.media, ch_press: m.ch.press, collected_at: R.collectedAt,
    })),
  },
  {
    id: 'reputation_topic_monthly', task: 'reputation', layer: 'mart', title: '평판 분야별 월 지표', desc: '월 × 분야 언급·긍정·부정',
    grain: '월 × 분야', source: 'reputation_articles_labeled', method: '한 기사가 여러 분야에 포함될 수 있음',
    pk: ['month', 'topic_id'],
    cols: [c('month', 'text', '월 YYYY-MM'), c('topic_id', 'text', '분야 코드'), c('topic', 'text', '분야명'), c('docs', 'int', '언급 기사 수'), c('pos', 'int', '긍정'), c('neg', 'int', '부정'), COLLECTED],
    rows: async () => R.monthly.flatMap((m: any) => Object.entries(m.tp).map(([t, v]: [string, any]) => ({
      month: m.m, topic_id: t, topic: TP[t], docs: v.n, pos: v.pos, neg: v.neg, collected_at: R.collectedAt,
    }))),
  },
  // ════════ 은행 앱 리뷰 ════════
  {
    id: 'app_reviews_raw', task: 'app_reviews', layer: 'raw', title: '앱 리뷰 원천', desc: 'Google Play 리뷰 원본 (작성자 이름·프로필 제외)',
    grain: '리뷰 1건', source: 'Google Play (google-play-scraper, 최신순)', method: '6개 기관 13개 앱 · 최근 12개월 · 앱당 최대 8,000건 · 본문 없는 리뷰 제외',
    pk: ['review_id'], dateKey: 'review_date',
    cols: [c('review_id', 'text', 'Google Play 리뷰 ID'), c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('app_id', 'text', '앱 패키지 ID'),
      c('app_title', 'text', '앱 이름'), c('review_date', 'timestamp', '작성 시각 (UTC)'), c('score', 'int', '별점 1–5'), c('text', 'text', '리뷰 본문'),
      c('thumbs_up', 'int', '도움돼요 수'), c('app_version', 'text', '작성 당시 앱 버전'), c('reply_date', 'timestamp', '은행 답변 시각 (UTC, 없으면 NULL)'),
      c('reply_length', 'int', '답변 글자 수 (0 = 답변 없음)'), COLLECTED],
    rows: async () => {
      const title = Object.fromEntries(V.apps.map((a: any) => [a.app_id, a.title]));
      const k = Object.fromEntries((V.cols as string[]).map((x, i) => [x, i]));
      return V.rows.map((r: any[]) => ({
        review_id: r[k.review_id], inst_id: r[k.inst_id], inst: INST[r[k.inst_id]] ?? r[k.inst_id], app_id: r[k.app_id], app_title: title[r[k.app_id]] ?? null,
        review_date: r[k.review_date], score: r[k.score], text: r[k.text], thumbs_up: r[k.thumbs_up], app_version: r[k.app_version],
        reply_date: r[k.reply_date], reply_length: r[k.reply_length], collected_at: V.collectedAt,
      }));
    },
  },
  {
    id: 'app_list_raw', task: 'app_reviews', layer: 'raw', title: '앱 목록 · 스토어 평점', desc: '수집 대상 앱과 스토어 누적 평점 (수집 시점 스냅샷)',
    grain: '앱 1개 × 수집 시점', source: 'Google Play 앱 정보 · iTunes Lookup API', method: '매 수집 시 평점·평가 수를 새로 기록',
    pk: ['platform', 'app_id', 'collected_at'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('platform', 'text', 'android · ios'), c('app_id', 'text', '패키지 ID 또는 App Store ID'),
      c('title', 'text', '앱 이름'), c('kind', 'text', 'bank 뱅킹 · card 결제 (android)'), c('rating', 'numeric', '스토어 평점'), c('ratings', 'int', '평가 수'), COLLECTED],
    rows: async () => V.apps.map((a: any) => ({ ...a, collected_at: V.collectedAt })),
  },
  {
    id: 'app_review_monthly', task: 'app_reviews', layer: 'mart', title: '앱 리뷰 월별 지표', desc: '기관 × 월 리뷰 수·평균 별점·부정률',
    grain: '기관 × 월', source: 'app_reviews_raw', method: '감성 = 별점 4–5 긍정 · 3 중립 · 1–2 부정',
    pk: ['inst_id', 'month'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('month', 'text', '월 YYYY-MM'), c('reviews', 'int', '리뷰 수'),
      c('avg_star', 'numeric', '평균 별점'), c('neg_rate', 'numeric', '부정률 %'), c('net', 'numeric', '순감성 (긍정−부정 %p)'), COLLECTED],
    rows: async () => INSTS.flatMap((i) => I.monthly[i.id].map((m: any) => ({
      inst_id: i.id, inst: i.name, month: m.m, reviews: m.n, avg_star: m.avgStar ?? null, neg_rate: m.negRate ?? null, net: m.net ?? null, collected_at: I.collectedAt,
    }))),
  },
  {
    id: 'app_review_aspect_monthly', task: 'app_reviews', layer: 'mart', title: '앱 리뷰 업무영역별 월 지표', desc: '기관 × 월 × 업무영역 언급·부정',
    grain: '기관 × 월 × 업무영역', source: 'app_reviews_raw', method: '18개 업무영역 사전 매칭 (한 리뷰가 여러 영역에 포함 가능)',
    pk: ['inst_id', 'month', 'aspect_id'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('month', 'text', '월 YYYY-MM'), c('aspect_id', 'text', '업무영역 코드'),
      c('aspect', 'text', '업무영역명'), c('mentions', 'int', '언급 리뷰 수'), c('neg_mentions', 'int', '부정 리뷰 수'), COLLECTED],
    rows: async () => INSTS.flatMap((i) => I.monthly[i.id].flatMap((m: any) => Object.entries(m.asp ?? {}).map(([a, v]: [string, any]) => ({
      inst_id: i.id, inst: i.name, month: m.m, aspect_id: a, aspect: ASP[a] ?? a, mentions: v.n, neg_mentions: v.neg, collected_at: I.collectedAt,
    })))),
  },
  {
    id: 'app_review_aspect_summary', task: 'app_reviews', layer: 'mart', title: '앱 리뷰 업무영역별 감성 (12개월)', desc: '기관 × 업무영역 점유·부정률·평균 별점',
    grain: '기관 × 업무영역', source: 'app_reviews_raw', method: '최근 12개월 합계 · overall = 기관 전체',
    pk: ['inst_id', 'aspect_id'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('aspect_id', 'text', '업무영역 코드'), c('aspect', 'text', '업무영역명'),
      c('mentions', 'int', '언급 리뷰 수'), c('share', 'numeric', '점유 %'), c('neg_rate', 'numeric', '부정률 %'), c('pos_rate', 'numeric', '긍정률 %'),
      c('net', 'numeric', '순감성 %p'), c('avg_star', 'numeric', '평균 별점'), COLLECTED],
    rows: async () => INSTS.flatMap((i) => Object.entries(I.absa[i.id] ?? {}).map(([a, v]: [string, any]) => ({
      inst_id: i.id, inst: i.name, aspect_id: a, aspect: ASP[a] ?? a, mentions: v.n, share: v.share ?? null, neg_rate: v.negRate ?? null,
      pos_rate: v.posRate ?? null, net: v.net ?? null, avg_star: v.avgStar ?? null, collected_at: I.collectedAt,
    }))),
  },
  {
    id: 'app_review_response', task: 'app_reviews', layer: 'mart', title: '리뷰 답변 현황', desc: '기관별 답변율·답변 소요 일수',
    grain: '기관 1개', source: 'app_reviews_raw', method: '답변 소요 일수 = 작성 → 답변 시각 차이의 중앙값',
    pk: ['inst_id', 'collected_at'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('reviews', 'int', '대상 리뷰 수'), c('answer_rate', 'numeric', '답변율 %'),
      c('neg_answer_rate', 'numeric', '부정 리뷰 답변율 %'), c('median_days', 'numeric', '답변 소요 일수 (중앙값)'), COLLECTED],
    rows: async () => I.response.map((r: any) => ({
      inst_id: r.id, inst: r.name, reviews: r.n, answer_rate: r.rate ?? null, neg_answer_rate: r.negRate ?? null, median_days: r.medianDays ?? null, collected_at: I.collectedAt,
    })),
  },
  // ════════ 전자공시 ════════
  {
    id: 'dart_filings_raw', task: 'dart', layer: 'raw', title: '전자공시 원천', desc: 'OpenDART 공시검색 결과 (필드명 그대로)',
    grain: '공시 1건', source: 'OpenDART 공시검색 API (list.json)', method: '5대 금융지주와 소속 은행 · 최근 12개월',
    pk: ['rcept_no'], dateKey: 'rcept_dt',
    cols: [c('rcept_no', 'text', '접수번호 (14자리)'), c('rcept_dt', 'date', '접수일'), c('corp_name', 'text', '회사명'), c('report_nm', 'text', '보고서명'),
      c('flr_nm', 'text', '제출인'), c('rm', 'text', '비고 (유 유가증권 · 코 코스닥 · 정 정정 등)'), c('group_id', 'text', '금융그룹 코드 (수집 기준)'),
      c('corp_type', 'text', 'holding 지주 · bank 은행'), c('url', 'text', 'DART 원문 링크'), COLLECTED],
    rows: async () => D.groups.flatMap((g: any) => g.filings.map((f: any) => ({
      rcept_no: f.no, rcept_dt: f.date, corp_name: f.corp, report_nm: f.title, flr_nm: f.filer ?? null, rm: f.rm || null, group_id: g.id,
      corp_type: f.kind, url: `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${f.no}`, collected_at: D.collectedAt,
    }))).sort((a: any, b: any) => b.rcept_dt.localeCompare(a.rcept_dt)),
  },
  {
    id: 'dart_financials_raw', task: 'dart', layer: 'raw', title: '금융지주 재무 원천', desc: 'OpenDART 단일회사 주요계정 (연결, 원)',
    grain: '지주 × 사업연도 × 보고서', source: 'OpenDART 단일회사 주요계정 API (fnlttSinglAcnt.json)', method: '자산총계 · 자본총계 · 당기순이익',
    pk: ['group_id', 'bsns_year', 'reprt_code'],
    cols: [c('group_id', 'text', '금융그룹 코드'), c('corp_name', 'text', '지주회사'), c('bsns_year', 'int', '사업연도'),
      c('reprt_code', 'text', '보고서 코드 11011 사업 · 11012 반기 · 11013 1분기 · 11014 3분기'), c('assets', 'numeric', '자산총계 (원)'),
      c('equity', 'numeric', '자본총계 (원)'), c('net_income', 'numeric', '당기순이익 (원)'), COLLECTED],
    rows: async () => D.groups.flatMap((g: any) => g.fin.map((x: any) => ({
      group_id: g.id, corp_name: g.holding, bsns_year: x.year, reprt_code: x.reprt, assets: x.assets ?? null, equity: x.equity ?? null, net_income: x.netIncome ?? null, collected_at: D.collectedAt,
    }))),
  },
  {
    id: 'dart_filings_classified', task: 'dart', layer: 'mart', title: '전자공시 유형 분류', desc: '원천 공시에 유형·정정 여부를 붙인 결과',
    grain: '공시 1건', source: 'dart_filings_raw', method: '보고서명 규칙으로 11개 유형 분류',
    pk: ['rcept_no'], dateKey: 'filed_date',
    cols: [c('rcept_no', 'text', '접수번호 (원천과 연결)'), c('filed_date', 'date', '접수일'), c('group_id', 'text', '금융그룹 코드'), c('group_name', 'text', '금융그룹'),
      c('category_id', 'text', '유형 코드'), c('category', 'text', '유형'), c('is_correction', 'bool', '기재정정 여부'), COLLECTED],
    rows: async () => D.groups.flatMap((g: any) => g.filings.map((f: any) => ({
      rcept_no: f.no, filed_date: f.date, group_id: g.id, group_name: g.name, category_id: f.cat, category: CAT[f.cat] ?? f.cat, is_correction: !!f.correction, collected_at: D.collectedAt,
    }))).sort((a: any, b: any) => b.filed_date.localeCompare(a.filed_date)),
  },
  // ════════ 금리 공시 (실시간) ════════
  {
    id: 'fss_products_raw', task: 'fss', layer: 'raw', title: '금융상품 원천', desc: 'finlife 상품 기본정보 baseList (필드명 그대로)',
    grain: '상품 1개', source: 'finlife API 4종 (정기예금·적금·주택담보대출·신용대출), 은행권 020000', method: '다운로드 시점 실시간 조회 (6시간 캐시) · 알 수 없는 필드는 extra_json',
    pk: ['product_key'],
    cols: [c('product_key', 'text', '상품 키 = 상품유형|회사코드|상품코드|대출종류코드|공시월 (신용대출은 같은 상품코드에 대출종류가 여러 개)'),
      c('product_type', 'text', '정기예금 · 적금 · 주택담보대출 · 신용대출'), ...FSS_BASE, c('extra_json', 'text', '정의되지 않은 추가 필드 (JSON)'), COLLECTED],
    rows: async () => {
      const f = await loadFssRaw();
      return f.sets.flatMap((s: any) => s.base.map((r: any) => ({
        product_key: [s.type, r.fin_co_no, r.fin_prdt_cd, r.crdt_prdt_type ?? '', r.dcls_month].join('|'), ...fssRow(s.type, r, FSS_BASE, f.fetchedAt),
      })));
    },
  },
  {
    id: 'fss_options_raw', task: 'fss', layer: 'raw', title: '금융상품 금리 옵션 원천', desc: 'finlife 상품별 금리 옵션 optionList (필드명 그대로)',
    grain: '상품 × 금리 옵션 (기간·유형별)', source: 'finlife API 4종, 은행권 020000', method: '상품 원천과 fin_co_no + fin_prdt_cd로 연결',
    pk: [],
    cols: [c('product_type', 'text', '정기예금 · 적금 · 주택담보대출 · 신용대출'), ...FSS_OPT, c('extra_json', 'text', '정의되지 않은 추가 필드 (JSON)'), COLLECTED],
    rows: async () => { const f = await loadFssRaw(); return f.sets.flatMap((s: any) => s.opts.map((r: any) => fssRow(s.type, r, FSS_OPT, f.fetchedAt))); },
  },
  {
    id: 'fss_rate_summary', task: 'fss', layer: 'mart', title: '5대 은행 상품별 대표 금리', desc: '대시보드 금리 비교에 쓰는 요약',
    grain: '상품 1개 (5대 은행)', source: 'fss_products_raw · fss_options_raw', method: '예·적금 = 12개월 최고 우대금리 · 대출 = 최저금리',
    pk: [],
    cols: [c('product_type', 'text', '상품 유형'), c('bank', 'text', '은행'), c('product_name', 'text', '상품명'), c('rate', 'numeric', '대표 금리 %'),
      c('rate_basis', 'text', '금리 기준'), c('disclosure_month', 'text', '공시 시작 월 YYYY-MM'), COLLECTED],
    rows: async () => {
      const f: any = await loadFss();
      if (!f.ok) throw new Error(`금감원 API 조회 실패: ${f.error}`);
      return f.products.map((p: any) => ({
        product_type: p.label, bank: p.bank, product_name: p.name, rate: p.rate,
        rate_basis: p.lowerBetter ? '최저 금리' : '12개월 최고 우대금리', disclosure_month: p.month, collected_at: f.fetchedAt,
      }));
    },
  },
];

export const datasetById = (id: string) => DATASETS.find((d) => d.id === id);

// ── CSV ─────────────────────────────
const cell = (v: unknown) => {
  if (v == null) return '';
  const s = typeof v === 'boolean' ? (v ? 'true' : 'false') : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (header: string[], rows: unknown[][], bom: boolean) =>
  (bom ? '﻿' : '') + [header.join(','), ...rows.map((r) => r.map(cell).join(','))].join('\r\n') + '\r\n';
export const toCsv = (ds: Dataset, rows: Record<string, unknown>[], bom = true) =>
  csv(ds.cols.map((x) => x.key), rows.map((r) => ds.cols.map((x) => r[x.key])), bom);

// ── 메타정보 ─────────────────────────────
const TYPE_KO: Record<ColType, string> = { text: '문자', date: '날짜', int: '정수', numeric: '숫자', bool: '참/거짓', timestamp: '일시' };
export const typeKo = (t: ColType) => TYPE_KO[t];
export type Profile = { n: number; from: string | null; to: string | null; at: string | null; nulls: Record<string, number>; sample: Record<string, unknown> };
export async function profile(ds: Dataset): Promise<Profile> {
  const rows = await ds.rows();
  const dates = ds.dateKey ? rows.map((r) => r[ds.dateKey!]).filter(Boolean).map(String).sort() : [];
  const nulls = Object.fromEntries(ds.cols.map((x) => [x.key, rows.filter((r) => r[x.key] == null || r[x.key] === '').length]));
  const sample = Object.fromEntries(ds.cols.map((x) => [x.key, rows.find((r) => r[x.key] != null && r[x.key] !== '')?.[x.key] ?? null]));
  return { n: rows.length, from: dates[0]?.slice(0, 10) ?? null, to: dates.at(-1)?.slice(0, 10) ?? null, at: (rows[0]?.collected_at as string) ?? null, nulls, sample };
}

/** 데이터 사전: 데이터셋 1개 = 개요 행 + 컬럼 행 */
export function dictionaryCsv(sets: Dataset[] = DATASETS, bom = true) {
  const head = ['dataset_id', 'task', 'layer', 'dataset_title', 'grain', 'source', 'method', 'primary_key', 'column_no', 'column', 'type', 'nullable', 'description'];
  const rows: unknown[][] = [];
  for (const d of sets) {
    const t = TASKS.find((x) => x.id === d.task)!.title;
    d.cols.forEach((x, k) => rows.push([d.id, t, LAYERS[d.layer], d.title, d.grain, d.source, d.method, d.pk.join(' + '), k + 1, x.key, x.type, d.pk.includes(x.key) ? 'N' : 'Y', x.desc]));
  }
  return csv(head, rows, bom);
}

// ── DDL (PostgreSQL 기준) ─────────────────────────────
const SQL: Record<ColType, string> = { text: 'TEXT', date: 'DATE', int: 'INTEGER', numeric: 'NUMERIC', bool: 'BOOLEAN', timestamp: 'TIMESTAMP' };
export function schemaSql(sets: Dataset[] = DATASETS) {
  const head = `-- 우체국금융 인텔리전스 · 과제별 CSV 적재용 테이블 (PostgreSQL 기준)\n-- Oracle: TEXT→VARCHAR2(4000)·CLOB, BOOLEAN→CHAR(1) / MySQL: BOOLEAN→TINYINT(1)\n-- CSV: UTF-8(BOM) · 쉼표 구분 · 첫 행 헤더 · 빈 칸 = NULL\n`;
  return head + sets.map((d) => {
    const items = d.cols.map((x) => ({ sql: `${x.key.padEnd(22)} ${SQL[x.type]}${d.pk.includes(x.key) ? ' NOT NULL' : ''}`, desc: x.desc }));
    if (d.pk.length) items.push({ sql: `PRIMARY KEY (${d.pk.join(', ')})`, desc: '' });
    const lines = items.map((it, k) => `  ${it.sql}${k < items.length - 1 ? ',' : ''}${it.desc ? ` -- ${it.desc}` : ''}`);
    return `\n-- [${LAYERS[d.layer]}] ${TASKS.find((t) => t.id === d.task)!.title} · ${d.title} (1행 = ${d.grain})\nCREATE TABLE ${d.id} (\n${lines.join('\n')}\n);`;
  }).join('\n') + '\n';
}

// ── ZIP (무압축 · 의존성 없음) ─────────────────────────────
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let x = n; for (let k = 0; k < 8; k++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1; t[n] = x >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let x = 0xffffffff; for (let i = 0; i < b.length; i++) x = CRC[(x ^ b[i]) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
export function zip(files: { name: string; data: string }[]) {
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const central: Uint8Array[] = []; let offset = 0;
  const d = new Date(Date.now() + 9 * 3600e3);
  const dosT = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | (d.getUTCSeconds() >> 1);
  const dosD = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  for (const f of files) {
    const name = enc.encode(f.name); const data = enc.encode(f.data); const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, dosT, true); h.setUint16(12, dosD, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true); cd.setUint16(12, dosT, true); cd.setUint16(14, dosD, true);
    cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true); cd.setUint16(28, name.length, true); cd.setUint32(42, offset, true);
    parts.push(new Uint8Array(h.buffer), name, data); central.push(new Uint8Array(cd.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of all) { out.set(p, o); o += p.length; }
  return out;
}
