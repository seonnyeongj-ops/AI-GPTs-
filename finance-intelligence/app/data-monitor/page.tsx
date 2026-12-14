import type { Metadata } from 'next';
import { loadReputation } from '@/lib/reputation';
import { ins, dart, summary, fmt, mLabel, freshness, kst, INST_COLORS } from '@/lib/analytics';
import { loadFss } from '@/lib/fss';
import { recentPipelineLogs, supabaseConfigured, tableCounts } from '@/lib/supabase';
import { geminiConfigured } from '@/lib/gemini';
import KpiCard from '@/components/kpi/KpiCard';
import PageHero from '@/components/kpi/PageHero';
import { StackBar } from '@/components/charts/mini';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '데이터 수집 모니터링' };

const WORKFLOWS = [
  { file: 'app-reviews.yml', name: '은행 앱 리뷰 수집·분석', cron: '매일 05:37 KST', steps: 'Google Play 리뷰 · iTunes 평점 → 감성·ABSA·회귀·이상탐지 → 커밋 · Supabase', secrets: '없음' },
  { file: 'reputation.yml', name: '우체국 인터넷 평판 수집·분석', cron: '매일 06:07 KST', steps: '구글 뉴스·언론사 RSS·정책브리핑 보도자료 수집 → 분야·감성·키워드·경보 분석 → raw_reputation · ai_insights', secrets: 'NAVER_CLIENT_ID · NAVER_CLIENT_SECRET' },
  { file: 'fss-data.yml', name: '금감원 전자공시 수집·분석', cron: '매주 월 07:13 KST', steps: 'OpenDART 공시·재무 → 공시 분류·리스크 지수·이벤트 스터디 → 커밋', secrets: 'DART_API_KEY' },
];
const TABLES = ['raw_reputation', 'raw_app_reviews', 'raw_fss', 'sentiment_results', 'topic_results', 'trend_metrics', 'ai_insights', 'pipeline_logs'];

export default async function Page() {
  const [fss, logs, counts] = await Promise.all([loadFss(), recentPipelineLogs(15), tableCounts(TABLES)]);
  const frRev = freshness(ins.collectedAt);
  const frDart = freshness(dart.collectedAt, 24 * 8);
  const rep = loadReputation();
  const sources = [
    { name: 'Google Play 리뷰', use: '앱 리뷰 본문·별점·버전·답변', how: 'google-play-scraper (일 1회)', last: kst(ins.collectedAt), vol: `${fmt(ins.totals.docs)}건`, state: frRev.ok ? 'ok' : 'warn', note: frRev.ok ? '정상' : `지연 · ${frRev.label}` },
    { name: 'Apple iTunes', use: '스토어 누적 평점', how: 'iTunes Lookup API', last: kst(ins.collectedAt), vol: `${ins.ratings.length}개 기관`, state: frRev.ok ? 'ok' : 'warn', note: frRev.ok ? '정상' : '지연' },
    { name: '금감원 금융상품 공시', use: '예·적금·대출 금리', how: 'finlife Open API (실시간 · 6시간 캐시)', last: fss.ok ? kst(fss.fetchedAt) : '–', vol: fss.ok ? `${fmt(fss.counts.deposit + fss.counts.saving + fss.counts.mortgage + fss.counts.credit)}개 상품` : '–', state: fss.ok ? 'ok' : 'bad', note: fss.ok ? `정상 · ${fss.ms}ms` : fss.error },
    { name: 'OpenDART 전자공시', use: '공시·재무(ROA·ROE)', how: 'OpenDART API (주 1회)', last: kst(dart.collectedAt), vol: `${fmt(dart.totals.filings)}건`, state: frDart.ok ? 'ok' : 'warn', note: frDart.ok ? '정상' : `지연 · ${frDart.label}` },
    { name: '뉴스 RSS · 정책브리핑', use: '우체국 평판(뉴스 기사·언론사 RSS·보도자료)', how: 'Google News RSS · 언론사 RSS (키 불필요)', last: rep ? kst(rep.collectedAt) : '–', vol: rep ? `${fmt(rep.totals.docs)}건` : '0건', state: rep ? 'ok' : 'warn', note: rep ? '정상' : '앱 권한(검색·데이터랩) 확인 필요' },
    { name: 'Supabase', use: '원천·결과 저장, 실행 로그', how: 'PostgREST', last: logs.rows[0]?.started_at ? kst(logs.rows[0].started_at) : '–', vol: counts ? `${fmt(counts.reduce((s, x) => s + (x.count ?? 0), 0))}행` : '–', state: supabaseConfigured() ? (logs.ok ? 'ok' : 'warn') : 'off', note: supabaseConfigured() ? (logs.ok ? '연결' : logs.error) : '미연결 · SUPABASE_URL 설정 필요' },
    { name: 'Google Gemini', use: 'AI 경영 브리핑 생성', how: 'Gemini API (일 1회 캐시)', last: '–', vol: '–', state: geminiConfigured() ? 'ok' : 'off', note: geminiConfigured() ? '연결' : '미연결 · GEMINI_API_KEY 설정 필요' },
  ];
  const okCount = sources.filter((s) => s.state === 'ok').length;
  const maxN = Math.max(...ins.months.map((_: string, k: number) => ins.insts.reduce((s: number, i: any) => s + ins.monthly[i.id][k].n, 0)));

  return (
    <div className="fi-page">
      <PageHero kicker="운영" title="데이터 수집 · 적재 · 품질 모니터링"
        lead="GitHub Actions가 매일 수집·분석해 저장소의 data/*.json(및 Supabase)을 갱신하고, Vercel이 자동 재배포합니다. 금감원 금리는 페이지 요청 시 실시간으로 조회합니다." />

      <section className="fi-kpis">
        <KpiCard label="연결된 데이터 소스" value={`${okCount} / ${sources.length}`} foot="정상 상태 기준" accent="#16a34a" />
        <KpiCard label="리뷰 데이터 신선도" value={frRev.label} delta={frRev.ok ? 'SLA 36시간 이내' : 'SLA 36시간 초과 — 워크플로 확인'} tone={frRev.ok ? 'good' : 'bad'} accent={frRev.ok ? '#16a34a' : '#c2410c'} />
        <KpiCard label="누적 분석 리뷰" value={fmt(ins.totals.docs)} unit="건" foot={`우체국 ${fmt(ins.totals.post)} · 5대 은행 ${fmt(ins.totals.industry)}`} accent="#2563eb" />
        <KpiCard label="감성 라벨 일치도" value={summary.method?.lexiconAgreement ?? '–'} unit="%" foot={`별점 라벨 vs 사전 기반 라벨 (n=${fmt(summary.method?.lexiconAgreementN)})`} accent="#7c3aed" />
        <KpiCard label="공시 정정 비율 (평균)" value={(dart.groups.reduce((s: number, g: any) => s + g.correctionRate, 0) / dart.groups.length).toFixed(1)} unit="%" foot="기재정정 공시 / 전체" accent="#0b1b33" />
      </section>

      <section className="fi-panel">
        <div className="fi-panel-head"><h3>파이프라인 아키텍처</h3></div>
        <ol className="fi-flowchart">
          <li><b>수집</b><span>GitHub Actions (cron)</span><small>Play · iTunes · News RSS · OpenDART</small></li>
          <li><b>적재</b><span>data/*.json · Supabase</span><small>raw_* → 결과 테이블 · pipeline_logs</small></li>
          <li><b>분석</b><span>Node 분석 스크립트</span><small>ABSA · 회귀 · 이상탐지 · 공시 분류</small></li>
          <li><b>AI</b><span>Google Gemini</span><small>경영 브리핑 · 실행 과제</small></li>
          <li><b>서비스</b><span>Vercel (Next.js · icn1)</span><small>Git push 시 자동 배포 · Analytics</small></li>
        </ol>
      </section>

      <section className="fi-panel">
        <div className="fi-panel-head"><h3>데이터 소스 상태</h3><span className="fi-note">조회 {kst(new Date().toISOString())}</span></div>
        <div className="fi-tablewrap">
          <table className="fi-table">
            <thead><tr><th>상태</th><th>소스</th><th>용도</th><th>수집 방식</th><th>최근 수집</th><th className="num">규모</th><th>비고</th></tr></thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.name}>
                  <td><span className={`fi-state ${s.state}`}><i className={`dot ${s.state}`} />{s.state === 'ok' ? '정상' : s.state === 'warn' ? '주의' : s.state === 'bad' ? '오류' : '미연결'}</span></td>
                  <th scope="row">{s.name}</th><td>{s.use}</td><td>{s.how}</td><td>{s.last}</td><td className="num">{s.vol}</td><td className="wrap">{s.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="fi-grid-2-1">
        <div className="fi-panel">
          <div className="fi-panel-head"><h3>월별 수집량 (기관별)</h3><span className="fi-note">Google Play 리뷰 · 마지막 달은 수집일까지</span></div>
          <div className="fi-volume">
            {ins.months.map((m: string, k: number) => {
              const parts = ins.insts.map((i: any) => ({ label: i.name, value: ins.monthly[i.id][k].n, color: INST_COLORS[i.id] }));
              const tot = parts.reduce((s: number, p: any) => s + p.value, 0);
              return (
                <div key={m} className="fi-vol-row">
                  <span>{m.slice(2).replace('-', '.')}</span>
                  <div style={{ width: `${(tot / maxN) * 100}%` }}><StackBar parts={parts} height={14} /></div>
                  <em>{fmt(tot)}</em>
                </div>
              );
            })}
          </div>
          <div className="legend">{ins.insts.map((i: any) => <span key={i.id}><i className="sw" style={{ background: INST_COLORS[i.id] }} />{i.name}</span>)}</div>
        </div>
        <div className="fi-panel">
          <div className="fi-panel-head"><h3>수집 워크플로</h3><span className="fi-note">.github/workflows</span></div>
          <ul className="fi-wf">
            {WORKFLOWS.map((w) => (
              <li key={w.file}><b>{w.name}</b><code>{w.file}</code><span>{w.cron}</span><small>{w.steps}</small><small>Secrets: {w.secrets}</small></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="fi-panel">
        <div className="fi-panel-head"><h3>최근 실행 로그</h3><span className="fi-note">Supabase pipeline_logs</span></div>
        {!supabaseConfigured() ? (
          <div className="fi-empty">
            <b>Supabase가 연결되지 않았습니다.</b>
            <p>Vercel 환경변수에 <code>SUPABASE_URL</code>, <code>SUPABASE_SERVICE_ROLE_KEY</code>를 등록하고 <code>supabase/schema.sql</code>을 실행하면 GitHub Actions 실행 이력이 이곳에 표시됩니다.</p>
          </div>
        ) : !logs.ok ? (
          <div className="fi-empty"><b>로그를 불러오지 못했습니다.</b><p>{logs.error}</p></div>
        ) : (
          <div className="fi-tablewrap">
            <table className="fi-table">
              <thead><tr><th>시작</th><th>워크플로</th><th>단계</th><th>결과</th><th className="num">처리 건수</th><th>메시지</th></tr></thead>
              <tbody>
                {logs.rows.map((l, k) => (
                  <tr key={l.id ?? k}><td>{kst(l.started_at)}</td><td>{l.workflow}</td><td>{l.step}</td>
                    <td><span className={`fi-state ${l.status === 'success' ? 'ok' : l.status === 'failure' ? 'bad' : 'warn'}`}><i className={`dot ${l.status === 'success' ? 'ok' : l.status === 'failure' ? 'bad' : 'warn'}`} />{l.status}</span></td>
                    <td className="num">{l.rows == null ? '–' : fmt(l.rows)}</td><td className="wrap">{l.run_url ? <a href={l.run_url} target="_blank" rel="noreferrer">{l.message || '실행 보기'}</a> : l.message}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {counts && (
          <div className="fi-counts">{counts.map((x) => <div key={x.table}><code>{x.table}</code><b>{x.count == null ? '확인 필요' : fmt(x.count)}</b></div>)}</div>
        )}
      </section>
      <p className="fi-foot">수집 기간 {mLabel(ins.months[0])} – {mLabel(ins.months.at(-1))} · 리뷰 수집 {kst(ins.collectedAt)} · 공시 수집 {kst(dart.collectedAt)}</p>
    </div>
  );
}
