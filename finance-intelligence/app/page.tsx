import Link from 'next/link';
import { loadFss } from '@/lib/fss';
import { getBrief } from '@/lib/gemini';
import { ins, dart, kst, reviewContext } from '@/lib/analytics';
import { loadReputation } from '@/lib/reputation';
import { platformStatus, WORKFLOWS } from '@/lib/platform';
import { Panel, Legend } from '@/components/kpi/BiFrame';
import { DonutChart, ColumnChart, BarCell, NAVY } from '@/components/charts/bi';
import Icon from '@/components/layout/Icon';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

const LAYER_COLOR: Record<string, string> = { Raw: '#0b2a55', Clean: '#3a73b5', Analysis: '#6a9bd1', Monitoring: '#e8590c' };
const STATE: Record<string, [string, string]> = { ok: ['ok', '정상'], warn: ['warn', '주의'], bad: ['bad', '오류'], off: ['off', '미연결'], snap: ['warn', '스냅샷'], empty: ['off', '비어 있음'] };
const fmt = (n?: number | null) => (n == null ? '–' : n.toLocaleString('ko-KR'));

export default async function HubPage() {
  const [fss, brief] = await Promise.all([loadFss(), getBrief()]);
  const p = await platformStatus(fss);
  const c = reviewContext();
  const rep = loadReputation();
  const layers = ['Raw', 'Clean', 'Analysis', 'Monitoring'].map((l) => ({ label: l, value: p.tables.filter((t) => t.layer === l).reduce((s, t) => s + (t.rows ?? 0), 0), color: LAYER_COLOR[l] }));
  const maxRows = Math.max(...p.tables.map((t) => t.rows ?? 0));
  const reviewsByMonth = ins.months.map((_: string, k: number) => ins.insts.reduce((s: number, i: any) => s + ins.monthly[i.id][k].n, 0));
  const dartByMonth = ins.months.map((m: string) => { const k = dart.months.indexOf(m); return k < 0 ? null : dart.groups.reduce((s: number, g: any) => s + (g.monthly[k]?.n ?? 0), 0); });
  const healthTxt = p.health === 'ok' ? '전체 정상' : p.health === 'warn' ? '일부 주의' : '점검 필요';

  const modules = [
    { href: '/reputation', icon: 'pulse', name: '우체국 평판 분석', desc: '뉴스·블로그·카페 · 이슈 경보', metric: rep ? `${fmt(rep.monthly.at(-2).n)}건` : '대기', sub: rep ? `${Number(rep.months.at(-2).slice(5))}월 언급량` : '네이버 검색 API 권한 대기', src: 'raw_reputation' },
    { href: '/app-reviews', icon: 'chat', name: '5대 은행 앱 리뷰', desc: 'ABSA · 회귀 · IPA', metric: c.post.overall.avgStar.toFixed(2), sub: `우체국 별점 · 업계 ${c.ind.overall.avgStar}`, src: 'topic_results' },
    { href: '/financial-data', icon: 'bank', name: '금감원 공공 데이터', desc: '금리 공시 · 전자공시', metric: fmt(dart.totals.filings), sub: '전자공시 분석', src: 'raw_fss' },
    { href: '/reports', icon: 'spark', name: 'AI 보고서', desc: '경영 브리핑 · 실행 과제', metric: `${brief.actions.length}건`, sub: '실행 과제', src: 'ai_insights' },
  ];

  return (
    <div className="fi-page">
      <section className="dc-band">
        <div className="dc-band-top">
          <div className="bi-title">
            <span className="bi-mark" aria-hidden="true">DB</span>
            <div><h2>Data Platform Control Center</h2><small>Supabase · GitHub Actions · Vercel · Gemini — 전체 데이터 수집 및 분석 현황</small></div>
          </div>
          <div className="dc-health">
            <span className={`bi-chip ${p.health}`}><i className={`dot ${p.health}`} />{healthTxt}</span>
            <span className={`bi-chip ${p.live ? 'ok' : 'off'}`}>Supabase {p.live ? 'LIVE' : '미연결 · 스냅샷 모드'}</span>
            <small>최근 동기화 {kst(p.lastSync)}</small>
          </div>
        </div>
        <div className="bi-kpis dc-kpis">
          <div className="bi-kpi"><span>누적 데이터 레코드</span><b>{fmt(p.totalRows)}</b><em>{p.tables.length}개 테이블</em></div>
          <div className="bi-kpi"><span>운영 파이프라인</span><b>{WORKFLOWS.length}<small>개</small></b><em>GitHub Actions</em></div>
          <div className="bi-kpi"><span>수집 성공률</span><b>{Math.round((p.success / p.sources.length) * 1000) / 10}<small>%</small></b><em>{p.success} / {p.sources.length} 소스</em></div>
          <div className="bi-kpi"><span>데이터 신선도</span><b>{p.fresh.label}</b><em className={p.fresh.ok ? '' : 'warn'}>{p.fresh.ok ? 'SLA 36h 충족' : 'SLA 36h 초과'}</em></div>
          <div className="bi-kpi"><span>연동 API</span><b>{p.sources.length}<small>개</small></b><em>공공 · 민간 Open API</em></div>
          <div className="bi-kpi"><span>RLS 보호 테이블</span><b>{p.tables.length}<small>/{p.tables.length}</small></b><em>service_role 전용 쓰기</em></div>
        </div>
      </section>

      <div className="bi-grid">
        <Panel title="데이터 파이프라인 모니터링" note="수집 → 저장 → 시각화" span={2} right={<span className="bi-chip ok">자동 수집 활성</span>}>
          <ol className="dc-pipe">
            <li><span className="ic"><Icon name="refresh" /></span><b>수집</b><em>GitHub Actions</em><small>{WORKFLOWS.length}개 워크플로 · cron</small><span className="bi-chip ok">활성</span></li>
            <li><span className="ic"><Icon name="hub" /></span><b>저장</b><em>Supabase</em><small>PostgreSQL · {p.tables.length}개 테이블</small><span className={`bi-chip ${p.live ? 'ok' : 'off'}`}>{p.live ? '연결' : '미연결'}</span></li>
            <li><span className="ic"><Icon name="spark" /></span><b>분석</b><em>ETL · Gemini</em><small>ABSA · 회귀 · 이상탐지</small><span className="bi-chip ok">운영</span></li>
            <li><span className="ic"><Icon name="monitor" /></span><b>시각화</b><em>Vercel</em><small>Next.js · 서울 리전</small><span className="bi-chip ok">운영</span></li>
          </ol>
          <div className="bi-tablewrap">
            <table className="bi-table compact">
              <thead><tr><th>워크플로</th><th>스케줄 (KST)</th><th>적재 대상</th><th>상태</th></tr></thead>
              <tbody>{WORKFLOWS.map((w) => <tr key={w.file}><th scope="row">{w.name}<small className="dc-file"> {w.file}</small></th><td>{w.cron}</td><td className="muted">{w.target}</td><td><span className={`bi-chip ${p.fresh.ok ? 'ok' : 'warn'}`}>{p.fresh.ok ? '정상' : '대기'}</span></td></tr>)}</tbody>
            </table>
          </div>
        </Panel>
        <Panel title="플랫폼 서비스 상태" note="연결 · 역할">
          <ul className="dc-svc">
            {p.services.map((s) => (
              <li key={s.name}><i className={`dot ${s.state}`} /><div><b>{s.name}</b><small>{s.role}</small></div><span className={`bi-chip ${s.state}`}>{s.note}</span></li>
            ))}
          </ul>
        </Panel>

        <Panel title="Supabase 테이블 카탈로그" note={p.live ? 'public 스키마 · 실시간 레코드 수' : 'public 스키마 · Supabase 미연결 — 저장소 스냅샷(data/*.json) 기준 레코드 수'} span={3}>
          <div className="bi-tablewrap dc-nomax">
            <table className="bi-table">
              <thead><tr><th>테이블</th><th>계층</th><th>설명</th><th>레코드</th><th>소스</th><th>최근 갱신</th><th>상태</th></tr></thead>
              <tbody>
                {p.tables.map((t) => (
                  <tr key={t.table}>
                    <th scope="row"><code className="dc-code">{t.table}</code></th>
                    <td><span className="dc-layer" style={{ background: LAYER_COLOR[t.layer] }}>{t.layer}</span></td>
                    <td className="muted">{t.desc}</td>
                    <td><BarCell value={t.rows ?? 0} max={maxRows} digits={0} color="#8fb3e0" /></td>
                    <td className="muted">{t.source}</td>
                    <td className="num">{t.updated ? kst(t.updated) : '–'}</td>
                    <td><span className={`bi-chip ${STATE[t.state][0]}`}>{STATE[t.state][1]}</span></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th>합계</th><td /><td /><td className="num">{fmt(p.totalRows)}</td><td /><td /><td /></tr></tfoot>
            </table>
          </div>
        </Panel>
        <Panel title="데이터 계층 분포" note="레코드 기준">
          <DonutChart parts={layers.filter((l) => l.value > 0)} center={fmt(p.totalRows)} sub="레코드" />
          <Legend items={layers.map((l) => ({ label: `${l.label} ${fmt(l.value)}`, color: l.color }))} />
        </Panel>

        <Panel title="월별 적재량" note="리뷰 원천 · 전자공시">
          <Legend items={[{ label: '앱 리뷰', color: NAVY }, { label: '전자공시', color: '#e8590c' }]} />
          <ColumnChart labels={ins.months.map((m: string) => `${m.slice(2, 4)}.${m.slice(5)}`)} series={[{ name: '앱 리뷰', color: NAVY, values: reviewsByMonth }]} dots={{ color: '#e8590c', values: dartByMonth }} digits={0} height={260} width={430} />
        </Panel>
        <Panel title="데이터 소스 헬스체크" note="API · 최근 수집">
          <ul className="dc-src">
            {p.sources.map((s) => (
              <li key={s.name}>
                <i className={`dot ${s.ok ? (s.fresh?.ok ? 'ok' : 'warn') : 'bad'}`} />
                <div><b>{s.name}</b><small>{s.api}</small></div>
                <div className="r"><b>{fmt(s.vol)}</b><small>{s.fresh ? s.fresh.label : s.note}</small></div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="분석 모듈 현황" note="데이터 → 보고서" span={3}>
          <div className="dc-mods">
            {modules.map((m, i) => (
              <Link key={m.href} href={m.href} className="dc-mod">
                <span className="no">0{i + 1}</span>
                <span className="ic"><Icon name={m.icon} /></span>
                <div className="t"><b>{m.name}</b><small>{m.desc}</small></div>
                <div className="m"><b>{m.metric}</b><small>{m.sub}</small></div>
                <span className="bi-chip ok">운영 중</span>
                <code className="dc-code">{m.src}</code>
              </Link>
            ))}
          </div>
        </Panel>

        <Panel title="AI Executive Briefing" note={brief.source === 'gemini' ? `Gemini ${brief.model}` : '규칙 기반 · Gemini 연결 시 AI 생성'} span={2} right={<Link href="/reports" className="dc-more">보고서 열기 →</Link>}>
          <div className="dc-brief">
            <b>{brief.headline}</b>
            <ul>{brief.findings.slice(0, 3).map((f, i) => <li key={i}><span>{f.title}</span><em>{f.evidence}</em></li>)}</ul>
          </div>
        </Panel>
        <Panel title="플랫폼 공통 기능" note="CORE FEATURES">
          <div className="dc-feat">
            <div><Icon name="refresh" /><b>자동 수집 스케줄</b><small>일 · 주 · 월 cron</small></div>
            <div><Icon name="spark" /><b>자동 보고서</b><small>AI 브리핑 · PDF</small></div>
            <div><Icon name="pulse" /><b>이상징후 탐지</b><small>z-score 경보</small></div>
            <div><Icon name="hub" /><b>기간별 탐색</b><small>기관 · 월 필터</small></div>
          </div>
        </Panel>

        <Panel title="System Architecture" note="전체 시스템 설계 구조" span={3}>
          <div className="dc-arch">
            <div className="col src"><h5>DATA SOURCES</h5><span>Google Play · iTunes</span><span>금감원 finlife</span><span>OpenDART</span><span>Naver Search · DataLab</span></div>
            <i className="arr" aria-hidden="true">→</i>
            <div className="col gh"><h5>GITHUB ACTIONS</h5><span><b>Crawler</b>데이터 수집</span><span><b>ETL</b>정제 · 중복 제거</span><span><b>Analyzer</b>감성 · 통계</span></div>
            <i className="arr" aria-hidden="true">→</i>
            <div className="col sb"><h5>SUPABASE</h5><span>Raw Data</span><span>Clean Data</span><span>Analytic Results</span><span>Pipeline Logs</span></div>
            <i className="arr" aria-hidden="true">→</i>
            <div className="col ai"><h5>AI ENGINE</h5><span><b>Gemini</b>경영 브리핑</span><span><b>Rules</b>SWOT · 로드맵</span></div>
            <i className="arr" aria-hidden="true">→</i>
            <div className="col vc"><h5>VERCEL</h5><span>Main Hub</span><span>분석 대시보드 4종</span><span>Analytics · 모니터링</span></div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
