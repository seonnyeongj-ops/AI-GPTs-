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
  { table: 'raw_reputation', layer: 'Raw', desc: '우체국 평판 원문(블로그·카페·웹·동영상·보도자료)', source: 'Kakao Search' },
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
    { name: '카카오 검색 · 정책브리핑', api: 'Kakao Daum Search API', ok: hasWeb, fresh: rep ? freshness(rep.collectedAt) : null, vol: snapshot.raw_reputation, note: rep ? (freshness(rep.collectedAt).ok ? '정상' : '갱신 지연') : '검색 API 권한 대기' },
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

// ── 데이터 운영 콘솔(Main Hub) 지표: 데이터셋 SLA · 인시던트 · 다음 실행 · 월별 적재량 ──
const CRONS: Record<string, string> = { 'app-reviews.yml': '37 20 * * *', 'reputation.yml': '7 21 * * *', 'fss-data.yml': '13 22 * * 0' };

/** 단순 cron(분 시 * * 요일) 다음 실행 시각 (UTC 기준) */
function nextRun(cron: string, from = new Date()) {
  const [mi, hh, , , dow] = cron.split(' ');
  const d = new Date(from); d.setUTCSeconds(0, 0);
  for (let k = 0; k < 8 * 24 * 60; k++) {
    d.setUTCMinutes(d.getUTCMinutes() + 1);
    if (d.getUTCMinutes() === Number(mi) && d.getUTCHours() === Number(hh) && (dow === '*' || d.getUTCDay() === Number(dow))) return d.toISOString();
  }
  return null;
}

export type Dataset = {
  id: string; name: string; table: string; pipeline: string; source: string; owner: string;
  updated: string | null; slaHours: number; ageHours: number | null; ageLabel: string;
  records: number; last: number | null; avg: number | null; change: number | null; series: (number | null)[];
  state: 'ok' | 'warn' | 'bad' | 'off'; issue: string | null; dashboard: string;
};

export function opsOverview(fss: any, p: Awaited<ReturnType<typeof platformStatus>>) {
  const rep = loadReputation();
  const months: string[] = ins.months;
  const reviews = months.map((_, k) => ins.insts.reduce((s: number, i: any) => s + ins.monthly[i.id][k].n, 0));
  const filings = months.map((m) => { const k = dart.months.indexOf(m); return k < 0 ? null : dart.groups.reduce((s: number, g: any) => s + (g.monthly[k]?.n ?? 0), 0); });
  const mentions = months.map((m) => { const x = rep?.monthly.find((r: any) => r.m === m); return x ? x.n : null; });

  const vol = (series: (number | null)[], lastIdx: number) => {
    const last = series[lastIdx] ?? null;
    const hist = series.slice(Math.max(0, lastIdx - 6), lastIdx).filter((v): v is number => v != null);
    const avg = hist.length ? hist.reduce((s, v) => s + v, 0) / hist.length : null;
    return { last, avg: avg == null ? null : Math.round(avg), change: last != null && avg ? Math.round(((last - avg) / avg) * 1000) / 10 : null };
  };
  const mk = (d: Omit<Dataset, 'ageHours' | 'ageLabel' | 'state' | 'issue' | 'last' | 'avg' | 'change'> & { lastIdx: number; down?: string }): Dataset => {
    const f = d.updated ? freshness(d.updated, d.slaHours) : null;
    const v = vol(d.series, d.lastIdx);
    let state: Dataset['state'] = 'ok'; let issue: string | null = null;
    if (d.down) { state = 'bad'; issue = d.down; }
    else if (!f) { state = 'off'; issue = '데이터 없음'; }
    else if (!f.ok) { state = f.hours > d.slaHours * 3 ? 'bad' : 'warn'; issue = `신선도 SLA ${d.slaHours >= 48 ? `${d.slaHours / 24}일` : `${d.slaHours}시간`} 초과`; }
    else if (v.change != null && v.change <= -50) { state = 'warn'; issue = `적재량 급감 ${v.change}%`; }
    const { lastIdx, down, ...rest } = d;
    return { ...rest, ...v, ageHours: f ? f.hours : null, ageLabel: f ? f.label : '–', state, issue };
  };

  const datasets: Dataset[] = [
    mk({ id: 'reputation', name: '우체국 인터넷 평판', table: 'raw_reputation', pipeline: 'reputation.yml', source: 'Kakao Search · 정책브리핑', owner: '홍보·리스크', updated: rep?.collectedAt ?? null, slaHours: 36, records: rep?.totals.docs ?? 0, series: mentions, lastIdx: months.length - 2, dashboard: '/reputation', down: rep ? undefined : '네이버 검색 API 권한 없음' }),
    mk({ id: 'app_reviews', name: '은행 앱 리뷰', table: 'raw_app_reviews', pipeline: 'app-reviews.yml', source: 'Google Play · iTunes', owner: '디지털채널', updated: ins.collectedAt, slaHours: 36, records: ins.totals.docs, series: reviews, lastIdx: ins.lastFull, dashboard: '/app-reviews' }),
    mk({ id: 'dart', name: '전자공시', table: 'raw_fss', pipeline: 'fss-data.yml', source: 'OpenDART', owner: '경영기획', updated: dart.collectedAt, slaHours: 24 * 8, records: dart.totals.filings, series: filings, lastIdx: months.length - 2, dashboard: '/financial-data' }),
    mk({ id: 'fss', name: '금융상품 금리 공시', table: 'raw_fss', pipeline: '실시간 API', source: '금감원 finlife', owner: '상품기획', updated: fss.ok ? fss.fetchedAt : null, slaHours: 36, records: fss.ok ? fss.counts.deposit + fss.counts.saving + fss.counts.mortgage + fss.counts.credit : 0, series: [], lastIdx: 0, dashboard: '/financial-data', down: fss.ok ? undefined : 'finlife API 응답 실패' }),
  ];

  const incidents: { sev: 'high' | 'mid' | 'low'; title: string; target: string; detail: string; action: string }[] = [];
  for (const d of datasets) if (d.state === 'bad' || d.state === 'warn') incidents.push({ sev: d.state === 'bad' ? 'high' : 'mid', title: d.issue!, target: d.table, detail: `${d.name} · 최근 적재 ${d.ageLabel}`, action: d.id === 'reputation' ? 'GitHub Secret KAKAO_REST_API_KEY 등록 후 reputation.yml 실행' : `${d.pipeline} 실행 상태 확인` });
  if (!p.live) incidents.push({ sev: 'mid', title: 'Supabase 미연결', target: 'database', detail: '저장소 스냅샷(data/*.json) 모드로 운영 중', action: 'Vercel·GitHub에 SUPABASE_URL · SERVICE_ROLE_KEY 등록' });
  if (!geminiConfigured()) incidents.push({ sev: 'low', title: 'Gemini 미연결', target: 'ai_insights', detail: 'AI 브리핑을 규칙 기반으로 생성 중', action: 'Vercel에 GEMINI_API_KEY 등록' });

  const schedules = WORKFLOWS.map((w) => ({ ...w, next: nextRun(CRONS[w.file]) }));
  const healthy = datasets.filter((d) => d.state === 'ok').length;
  const score = Math.round((healthy / datasets.length) * 100);
  return { datasets, incidents, schedules, months, ingest: { reviews, filings, mentions }, healthy, score, rep };
}
