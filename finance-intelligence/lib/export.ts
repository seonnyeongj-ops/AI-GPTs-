// 과제별 CSV 내보내기 — 사내 DB 적재용 (UTF-8 · 쉼표 구분 · 첫 행 헤더 · collected_at 포함)
import 'server-only';
import store from '../data/reputation-store.json';
import rep from '../data/reputation.json';
import ins from '../data/insight.json';
import dart from '../data/dart.json';
import { loadFss } from './fss';
// @ts-ignore — 분석 스크립트와 같은 분류 규칙 사용
import { sentiment, topicsOf } from '../scripts/reputation-classify.mjs';

type ColType = 'text' | 'date' | 'int' | 'numeric' | 'bool' | 'timestamp';
export type Col = { key: string; type: ColType; desc: string };
export type Dataset = {
  id: string; task: TaskId; title: string; desc: string; pk: string[];
  cols: Col[]; rows: () => Promise<Record<string, unknown>[]>; live?: boolean;
};
export type TaskId = 'reputation' | 'app_reviews' | 'dart' | 'fss';
export const TASKS: { id: TaskId; title: string; source: string; schedule: string }[] = [
  { id: 'reputation', title: '우체국 평판', source: '구글 뉴스 RSS · 언론사 RSS · 정책브리핑', schedule: '매일 06:07' },
  { id: 'app_reviews', title: '은행 앱 리뷰', source: 'Google Play · App Store', schedule: '매일 05:37' },
  { id: 'dart', title: '전자공시', source: 'OpenDART', schedule: '매주 월 07:13' },
  { id: 'fss', title: '금리 공시', source: '금감원 finlife', schedule: '다운로드 시 실시간 조회' },
];

const R: any = rep, I: any = ins, D: any = dart, S: any = store;
const CH: Record<string, string> = Object.fromEntries(R.channels.map((c: any) => [c.id, c.label]));
const TP: Record<string, string> = Object.fromEntries(R.topics.map((t: any) => [t.id, t.label]));
const ASP: Record<string, string> = { overall: '전체', ...Object.fromEntries(I.aspects.map((a: any) => [a.id, a.label])) };
const CAT: Record<string, string> = Object.fromEntries(D.cats.map((c: any) => [c.id, c.label]));
const INSTS: { id: string; name: string }[] = I.insts;
const c = (key: string, type: ColType, desc: string): Col => ({ key, type, desc });
const COLLECTED = c('collected_at', 'timestamp', '수집 시각 (UTC, 증분 적재 기준)');

export const DATASETS: Dataset[] = [
  // ── 우체국 평판 ─────────────────────────────
  {
    id: 'reputation_documents', task: 'reputation', title: '평판 기사 목록', desc: '수집한 기사·보도자료 1건 = 1행 (감성·분야 포함)', pk: ['doc_id'],
    cols: [c('doc_id', 'text', '문서 ID (제목 해시)'), c('published_date', 'date', '게재일'), c('month', 'text', '집계 월 YYYY-MM'), c('channel', 'text', '채널'),
      c('source', 'text', '언론사·출처'), c('title', 'text', '제목'), c('summary', 'text', '요약'), c('url', 'text', '원문 링크'),
      c('sentiment', 'text', '감성 (긍정·중립·부정)'), c('topics', 'text', '분야 (; 구분)'), c('first_seen', 'date', '최초 수집일'), COLLECTED],
    rows: async () => Object.entries(S.docs).map(([id, d]: [string, any]) => {
      const s = sentiment(d);
      return {
        doc_id: id, published_date: d.dt ?? null, month: (d.dt ?? d.fs ?? '').slice(0, 7) || null, channel: CH[d.c] ?? d.c, source: d.src ?? null,
        title: d.t, summary: d.d || null, url: d.l, sentiment: s === 'pos' ? '긍정' : s === 'neg' ? '부정' : '중립',
        topics: topicsOf(d).map((t: string) => TP[t]).join(';') || null, first_seen: d.fs ?? null, collected_at: S.collectedAt,
      };
    }).sort((a, b) => String(b.published_date).localeCompare(String(a.published_date))),
  },
  {
    id: 'reputation_monthly', task: 'reputation', title: '평판 월별 지표', desc: '월별 언급량·감성·순평판지수·채널', pk: ['month'],
    cols: [c('month', 'text', '월 YYYY-MM'), c('docs', 'int', '언급 문서 수'), c('pos', 'int', '긍정'), c('neu', 'int', '중립'), c('neg', 'int', '부정'),
      c('nsi', 'numeric', '순평판지수 (긍정−부정)/전체×100'), c('neg_rate', 'numeric', '부정 비중 %'), c('media_count', 'int', '보도 매체 수'),
      c('ch_news', 'int', '뉴스 기사'), c('ch_media', 'int', '언론사 RSS'), c('ch_press', 'int', '보도자료'), COLLECTED],
    rows: async () => R.monthly.map((m: any) => ({
      month: m.m, docs: m.n, pos: m.pos, neu: m.neu, neg: m.neg, nsi: m.net, neg_rate: m.negRate, media_count: m.nSrc ?? null,
      ch_news: m.ch.news, ch_media: m.ch.media, ch_press: m.ch.press, collected_at: R.collectedAt,
    })),
  },
  {
    id: 'reputation_topic_monthly', task: 'reputation', title: '평판 분야별 월 지표', desc: '월 × 분야 언급·긍정·부정', pk: ['month', 'topic_id'],
    cols: [c('month', 'text', '월 YYYY-MM'), c('topic_id', 'text', '분야 코드'), c('topic', 'text', '분야명'), c('docs', 'int', '언급 문서 수'), c('pos', 'int', '긍정'), c('neg', 'int', '부정'), COLLECTED],
    rows: async () => R.monthly.flatMap((m: any) => Object.entries(m.tp).map(([t, v]: [string, any]) => ({
      month: m.m, topic_id: t, topic: TP[t], docs: v.n, pos: v.pos, neg: v.neg, collected_at: R.collectedAt,
    }))),
  },
  // ── 은행 앱 리뷰 ─────────────────────────────
  {
    id: 'app_review_monthly', task: 'app_reviews', title: '앱 리뷰 월별 지표', desc: '기관 × 월 리뷰 수·평균 별점·부정률', pk: ['inst_id', 'month'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('month', 'text', '월 YYYY-MM'), c('reviews', 'int', '리뷰 수'),
      c('avg_star', 'numeric', '평균 별점'), c('neg_rate', 'numeric', '부정률 % (별점 1–2)'), c('net', 'numeric', '순감성 (긍정−부정 %p)'), COLLECTED],
    rows: async () => INSTS.flatMap((i) => I.monthly[i.id].map((m: any) => ({
      inst_id: i.id, inst: i.name, month: m.m, reviews: m.n, avg_star: m.avgStar ?? null, neg_rate: m.negRate ?? null, net: m.net ?? null, collected_at: I.collectedAt,
    }))),
  },
  {
    id: 'app_review_aspect_monthly', task: 'app_reviews', title: '앱 리뷰 업무영역별 월 지표', desc: '기관 × 월 × 업무영역 언급·부정', pk: ['inst_id', 'month', 'aspect_id'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('month', 'text', '월 YYYY-MM'), c('aspect_id', 'text', '업무영역 코드'),
      c('aspect', 'text', '업무영역명'), c('mentions', 'int', '언급 리뷰 수'), c('neg_mentions', 'int', '부정 리뷰 수'), COLLECTED],
    rows: async () => INSTS.flatMap((i) => I.monthly[i.id].flatMap((m: any) => Object.entries(m.asp ?? {}).map(([a, v]: [string, any]) => ({
      inst_id: i.id, inst: i.name, month: m.m, aspect_id: a, aspect: ASP[a] ?? a, mentions: v.n, neg_mentions: v.neg, collected_at: I.collectedAt,
    })))),
  },
  {
    id: 'app_review_aspect_summary', task: 'app_reviews', title: '앱 리뷰 업무영역별 감성 (12개월)', desc: '기관 × 업무영역 점유·부정률·평균 별점', pk: ['inst_id', 'aspect_id'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('aspect_id', 'text', '업무영역 코드 (overall = 전체)'), c('aspect', 'text', '업무영역명'),
      c('mentions', 'int', '언급 리뷰 수'), c('share', 'numeric', '점유 %'), c('neg_rate', 'numeric', '부정률 %'), c('pos_rate', 'numeric', '긍정률 %'),
      c('net', 'numeric', '순감성 %p'), c('avg_star', 'numeric', '평균 별점'), COLLECTED],
    rows: async () => INSTS.flatMap((i) => Object.entries(I.absa[i.id] ?? {}).map(([a, v]: [string, any]) => ({
      inst_id: i.id, inst: i.name, aspect_id: a, aspect: ASP[a] ?? a, mentions: v.n, share: v.share ?? null, neg_rate: v.negRate ?? null,
      pos_rate: v.posRate ?? null, net: v.net ?? null, avg_star: v.avgStar ?? null, collected_at: I.collectedAt,
    }))),
  },
  {
    id: 'app_store_ratings', task: 'app_reviews', title: '스토어 누적 평점', desc: '기관별 Google Play · App Store 평점과 평가 수', pk: ['inst_id', 'collected_at'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('play_rating', 'numeric', 'Google Play 평점'), c('play_count', 'int', 'Google Play 평가 수'),
      c('ios_rating', 'numeric', 'App Store 평점'), c('ios_count', 'int', 'App Store 평가 수'), COLLECTED],
    rows: async () => I.ratings.map((r: any) => ({
      inst_id: r.id, inst: r.name, play_rating: r.play ?? null, play_count: r.playN ?? null, ios_rating: r.ios ?? null, ios_count: r.iosN ?? null, collected_at: I.collectedAt,
    })),
  },
  {
    id: 'app_review_response', task: 'app_reviews', title: '리뷰 답변 현황', desc: '기관별 답변율·답변 소요 일수', pk: ['inst_id', 'collected_at'],
    cols: [c('inst_id', 'text', '기관 코드'), c('inst', 'text', '기관명'), c('reviews', 'int', '대상 리뷰 수'), c('answer_rate', 'numeric', '답변율 %'),
      c('neg_answer_rate', 'numeric', '부정 리뷰 답변율 %'), c('median_days', 'numeric', '답변 소요 일수 (중앙값)'), COLLECTED],
    rows: async () => I.response.map((r: any) => ({
      inst_id: r.id, inst: r.name, reviews: r.n, answer_rate: r.rate ?? null, neg_answer_rate: r.negRate ?? null, median_days: r.medianDays ?? null, collected_at: I.collectedAt,
    })),
  },
  // ── 전자공시 ─────────────────────────────
  {
    id: 'dart_filings', task: 'dart', title: '전자공시 목록', desc: '5대 금융지주·은행 공시 1건 = 1행 (유형 분류 포함)', pk: ['rcept_no'],
    cols: [c('rcept_no', 'text', '접수번호'), c('filed_date', 'date', '접수일'), c('group_id', 'text', '금융그룹 코드'), c('group_name', 'text', '금융그룹'),
      c('corp', 'text', '회사명'), c('corp_type', 'text', 'holding(지주) · bank(은행)'), c('title', 'text', '공시 제목'), c('category_id', 'text', '유형 코드'),
      c('category', 'text', '유형'), c('is_correction', 'bool', '기재정정 여부'), c('filer', 'text', '제출인'), c('remark', 'text', '비고 (DART rm)'), c('url', 'text', 'DART 원문'), COLLECTED],
    rows: async () => D.groups.flatMap((g: any) => g.filings.map((f: any) => ({
      rcept_no: f.no, filed_date: f.date, group_id: g.id, group_name: g.name, corp: f.corp, corp_type: f.kind, title: f.title, category_id: f.cat,
      category: CAT[f.cat] ?? f.cat, is_correction: !!f.correction, filer: f.filer ?? null, remark: f.rm || null,
      url: `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${f.no}`, collected_at: D.collectedAt,
    }))).sort((a: any, b: any) => b.filed_date.localeCompare(a.filed_date)),
  },
  {
    id: 'dart_financials', task: 'dart', title: '금융지주 재무', desc: '연도·보고서별 자산·자본·당기순이익 (원)', pk: ['group_id', 'year', 'report_code'],
    cols: [c('group_id', 'text', '금융그룹 코드'), c('group_name', 'text', '금융그룹'), c('holding', 'text', '지주회사'), c('year', 'int', '사업연도'),
      c('report_code', 'text', '보고서 코드 (11011 사업 · 11014 3분기 등)'), c('assets', 'numeric', '자산총계'), c('equity', 'numeric', '자본총계'), c('net_income', 'numeric', '당기순이익'), COLLECTED],
    rows: async () => D.groups.flatMap((g: any) => g.fin.map((x: any) => ({
      group_id: g.id, group_name: g.name, holding: g.holding, year: x.year, report_code: x.reprt, assets: x.assets ?? null, equity: x.equity ?? null, net_income: x.netIncome ?? null, collected_at: D.collectedAt,
    }))),
  },
  // ── 금리 공시 (실시간) ─────────────────────────────
  {
    id: 'fss_products', task: 'fss', title: '금융상품 금리', desc: '5대 은행 예금·적금·주담대·신용대출 상품별 대표 금리', pk: [], live: true,
    cols: [c('product_type', 'text', '상품 유형'), c('bank', 'text', '은행'), c('product_name', 'text', '상품명'), c('rate', 'numeric', '금리 %'),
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
export function toCsv(ds: Dataset, rows: Record<string, unknown>[], bom = true) {
  const lines = [ds.cols.map((c) => c.key).join(','), ...rows.map((r) => ds.cols.map((c) => cell(r[c.key])).join(','))];
  return (bom ? '﻿' : '') + lines.join('\r\n') + '\r\n';
}

// ── DDL (PostgreSQL 기준, 다른 DB는 타입만 바꿔 사용) ─────────────────────────────
const SQL: Record<ColType, string> = { text: 'TEXT', date: 'DATE', int: 'INTEGER', numeric: 'NUMERIC', bool: 'BOOLEAN', timestamp: 'TIMESTAMP' };
export function schemaSql() {
  const head = `-- 우체국금융 인텔리전스 · 과제별 CSV 적재용 테이블 (PostgreSQL 기준)\n-- Oracle: TEXT→VARCHAR2(4000), BOOLEAN→CHAR(1) / MySQL: TEXT 그대로, BOOLEAN→TINYINT(1)\n-- CSV: UTF-8(BOM) · 쉼표 구분 · 첫 행 헤더 · 빈 칸 = NULL\n`;
  return head + DATASETS.map((d) => {
    const items = d.cols.map((c) => ({ sql: `${c.key.padEnd(18)} ${SQL[c.type]}${d.pk.includes(c.key) ? ' NOT NULL' : ''}`, desc: c.desc }));
    if (d.pk.length) items.push({ sql: `PRIMARY KEY (${d.pk.join(', ')})`, desc: '' });
    const lines = items.map((it, k) => `  ${it.sql}${k < items.length - 1 ? ',' : ''}${it.desc ? ` -- ${it.desc}` : ''}`);
    return `\n-- ${TASKS.find((t) => t.id === d.task)!.title} · ${d.title}\nCREATE TABLE ${d.id} (\n${lines.join('\n')}\n);`;
  }).join('\n') + '\n';
}

// ── ZIP (무압축 · 의존성 없음) ─────────────────────────────
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(files: { name: string; data: string }[]) {
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const central: Uint8Array[] = []; let offset = 0;
  const d = new Date(); const dosT = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1); const dosD = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const name = enc.encode(f.name); const data = enc.encode(f.data); const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dosT, true); h.setUint16(12, dosD, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true); cd.setUint16(10, 0, true); cd.setUint16(12, dosT, true); cd.setUint16(14, dosD, true);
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
