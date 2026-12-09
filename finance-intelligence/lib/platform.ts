// 데이터 플랫폼(Supabase · GitHub Actions · Vercel) 운영 현황 — Main Hub와 모니터링 화면이 공유
import 'server-only';
import { ins, dart, freshness } from './analytics';
import { supabaseConfigured, tableCounts, recentPipelineLogs } from './supabase';
import { geminiConfigured } from './gemini';
import fs from 'node:fs';
import path from 'node:path';
import { loadReputation } from './reputation';

export const TABLES = [
  { table: 'raw_app_reviews', layer: 'Raw', desc: '은행 앱 리뷰 원문', source: 'Google Play · iTunes' },
  { table: 'raw_reputation', layer: 'Raw', desc: '우체국 평판 원문(뉴스·블로그·카페·지식iN)', source: 'Naver Search' },
  { table: 'raw_fss', layer: 'Raw', desc: '금감원 상품 공시 · 전자공시', source: 'FSS · OpenDART' },
  { table: 'processed_data', layer: 'Clean', desc: '정제 · 업무영역 태깅', source: 'ETL' },
  { table: 'sentiment_results', layer: 'Analysis', desc: '기관별 감성 분석 결과', source: 'Analyzer' },
  { table: 'topic_results', layer: 'Analysis', desc: '업무영역(ABSA) 결과', source: 'Analyzer' },
  { table: 'trend_metrics', layer: 'Analysis', desc: '기관 × 월 시계열 지표', source: 'Analyzer' },
  { table: 'ai_insights', layer: 'Analysis', desc: 'AI 인사이트 · 월간 스냅샷', source: 'Gemini' },
  { table: 'pipeline_logs', layer: 'Monitoring', desc: '파이프라인 실행 로그', source: 'GitHub Actions' },
] as const;

export const WORKFLOWS = [
  { file: 'app-reviews.yml', name: '은행 앱 리뷰 수집·분석', cron: '매일 05:37', target: 'raw_app_reviews → sentiment · topic · trend' },
  { file: 'reputation.yml', name: '우체국 인터넷 평판 수집·분석', cron: '매일 06:07', target: 'raw_reputation → ai_insights' },
  { file: 'fss-data.yml', name: '금감원 전자공시 수집·분석', cron: '매주 월 07:13', target: 'raw_fss' },
];

function archiveCount() {
  try { return fs.readdirSync(path.join(process.cwd(), 'data', 'archive')).filter((f) => f.endsWith('.json')).length; } catch { return 0; }
}

export async function platformStatus(fss: any) {
  const live = supabaseConfigured();
  const [counts, logs] = await Promise.all([tableCounts(TABLES.map((t) => t.table)), recentPipelineLogs(10)]);
  const rep = loadReputation();
  const hasWeb = !!rep;
  const fssProducts = fss.ok ? fss.counts.deposit + fss.counts.saving + fss.counts.mortgage + fss.counts.credit : 0;
  // Supabase 미연결 시: 저장소 스냅샷(data/*.json) 기준으로 각 테이블에 들어갈 레코드 수
  const snapshot: Record<string, number> = {
    raw_app_reviews: ins.totals.docs,
    raw_reputation: rep?.totals.docs ?? 0,
    raw_fss: dart.totals.filings + fssProducts,
    processed_data: ins.totals.docs,
    sentiment_results: ins.insts.length,
    topic_results: ins.insts.length * ins.aspects.length,
    trend_metrics: ins.insts.length * ins.months.length,
    ai_insights: archiveCount(),
    pipeline_logs: 0,
  };
  const updated: Record<string, string> = {
    raw_app_reviews: ins.collectedAt, raw_reputation: rep?.collectedAt ?? '', raw_fss: fss.ok ? fss.fetchedAt : dart.collectedAt,
    processed_data: ins.collectedAt, sentiment_results: ins.collectedAt, topic_results: ins.collectedAt, trend_metrics: ins.collectedAt,
    ai_insights: ins.collectedAt, pipeline_logs: logs.rows[0]?.started_at ?? '',
  };
  const tables = TABLES.map((t) => {
    const c = counts?.find((x) => x.table === t.table);
    const rows = live ? c?.count ?? null : snapshot[t.table];
    const state = live ? (c?.ok ? 'ok' : 'bad') : rows ? 'snap' : 'empty';
    return { ...t, rows, updated: updated[t.table], state };
  });

  const frRev = freshness(ins.collectedAt);
  const frDart = freshness(dart.collectedAt, 24 * 8);
  const sources = [
    { name: 'Google Play 리뷰', api: 'google-play-scraper', ok: true, fresh: frRev, vol: ins.totals.docs, note: frRev.ok ? '정상' : '갱신 지연' },
    { name: 'Apple iTunes', api: 'iTunes Lookup API', ok: true, fresh: frRev, vol: ins.ratings.length, note: frRev.ok ? '정상' : '갱신 지연' },
    { name: '금감원 상품 공시', api: 'finlife Open API', ok: fss.ok, fresh: fss.ok ? freshness(fss.fetchedAt) : null, vol: fssProducts, note: fss.ok ? `응답 ${fss.ms}ms` : '조회 실패', ms: fss.ok ? fss.ms : null },
    { name: 'OpenDART 전자공시', api: 'OpenDART API', ok: true, fresh: frDart, vol: dart.totals.filings, note: frDart.ok ? '정상' : '갱신 지연' },
    { name: '네이버 검색·데이터랩', api: 'Naver Open API', ok: hasWeb, fresh: rep ? freshness(rep.collectedAt) : null, vol: snapshot.raw_reputation, note: rep ? (freshness(rep.collectedAt).ok ? '정상' : '갱신 지연') : '검색 API 권한 대기' },
  ];
  const success = sources.filter((s) => s.ok).length;
  const services = [
    { name: 'Supabase', role: 'PostgreSQL · 데이터 저장', state: live ? (logs.ok ? 'ok' : 'warn') : 'off', note: live ? (logs.ok ? '연결' : '권한 확인') : '미연결' },
    { name: 'GitHub Actions', role: '수집 · ETL 스케줄러', state: 'ok', note: `워크플로 ${WORKFLOWS.length}개` },
    { name: 'Vercel', role: 'Next.js · 서울(icn1)', state: 'ok', note: '운영 중' },
    { name: 'Google Gemini', role: 'AI 브리핑 엔진', state: geminiConfigured() ? 'ok' : 'off', note: geminiConfigured() ? '연결' : '미연결' },
  ];
  const totalRows = tables.reduce((s, t) => s + (t.rows ?? 0), 0);
  const lastSync = [ins.collectedAt, dart.collectedAt, rep?.collectedAt, logs.rows[0]?.started_at].filter(Boolean).sort().at(-1) as string;
  const health = success === sources.length && frRev.ok ? 'ok' : success >= sources.length - 1 ? 'warn' : 'bad';
  return { live, tables, sources, success, services, logs, totalRows, lastSync, health, fresh: freshness(lastSync) };
}
