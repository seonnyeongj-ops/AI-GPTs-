import Link from 'next/link';
import { loadFss } from '@/lib/fss';
import { ins, dart, kst, reviewContext } from '@/lib/analytics';
import { platformStatus, opsOverview, WORKFLOWS } from '@/lib/platform';
import { PageHead, KpiStrip, Panel, Legend } from '@/components/kpi/BiFrame';
import { StackedColumns, BarCell } from '@/components/charts/bi';
import { Sparkline } from '@/components/charts/mini';
import Lineage, { type LNode, type LEdge } from '@/components/ops/Lineage';
import Icon from '@/components/layout/Icon';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';

const fmt = (n?: number | null) => (n == null ? '–' : n.toLocaleString('ko-KR'));
const STATE: Record<string, [string, string]> = { ok: ['ok', '정상'], warn: ['warn', '주의'], bad: ['bad', '장애'], off: ['off', '미연결'], snap: ['off', '스냅샷'], empty: ['off', '비어 있음'] };
const SEV: Record<string, [string, string]> = { high: ['bad', '긴급'], mid: ['warn', '주의'], low: ['off', '정보'] };
const SRC_COLOR = { reviews: '#444ce7', filings: '#a4bcfd', mentions: '#ef6820' };
const short = (iso?: string | null) => { if (!iso) return '–'; const d = new Date(new Date(iso).getTime() + 9 * 36e5); return `${d.getUTCMonth() + 1}.${String(d.getUTCDate()).padStart(2, '0')} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const sum = (a: (number | null)[]) => a.reduce((s: number, v) => s + (v ?? 0), 0);

export default async function HubPage() {
  const fss = await loadFss();
  const p = await platformStatus(fss);
  const o = opsOverview(fss, p);
  const c = reviewContext();
  const ds = Object.fromEntries(o.datasets.map((d) => [d.id, d]));
  const high = o.incidents.filter((i) => i.sev === 'high').length;
  const overall = high ? 'bad' : o.incidents.some((i) => i.sev === 'mid') ? 'warn' : 'ok';
  const overallTxt = { ok: '모든 시스템 정상 운영 중', warn: '일부 구성요소 주의 필요', bad: `조치가 필요한 장애 ${high}건` }[overall];
  const next = o.schedules.filter((s) => s.next).sort((a, b) => a.next!.localeCompare(b.next!))[0];
  const label = (m: string) => `${Number(m.slice(5))}월`;
  const total12 = sum(o.ingest.reviews) + sum(o.ingest.filings) + sum(o.ingest.mentions);

  const nodes: LNode[] = [
    { id: 's-naver', col: 0, label: 'Kakao Search · 정책브리핑', sub: '블로그 · 카페 · 웹 · 동영상 · 보도자료', state: ds.reputation.state },
    { id: 's-play', col: 0, label: 'Google Play · iTunes', sub: '앱 리뷰 · 평점', state: 'ok' },
    { id: 's-dart', col: 0, label: 'OpenDART', sub: '전자공시', state: 'ok' },
    { id: 's-fss', col: 0, label: '금감원 finlife', sub: '금융상품 금리 공시', state: ds.fss.state },
    { id: 'p-rep', col: 1, label: 'reputation.yml', sub: '매일 06:07', state: ds.reputation.state },
    { id: 'p-app', col: 1, label: 'app-reviews.yml', sub: '매일 05:37', state: ds.app_reviews.state },
    { id: 'p-fss', col: 1, label: 'fss-data.yml', sub: '매주 월 07:13', state: ds.dart.state },
    { id: 'p-live', col: 1, label: '실시간 API 호출', sub: 'Vercel 서버 · 요청 시', state: ds.fss.state },
    { id: 't-rep', col: 2, label: 'raw_reputation', sub: `${fmt(ds.reputation.records)} rows`, state: ds.reputation.state },
    { id: 't-app', col: 2, label: 'raw_app_reviews', sub: `${fmt(ds.app_reviews.records)} rows`, state: ds.app_reviews.state },
    { id: 't-ana', col: 2, label: 'sentiment · topic · trend', sub: '분석 결과 테이블 3종', state: ds.app_reviews.state },
    { id: 't-fss', col: 2, label: 'raw_fss', sub: `${fmt(ds.dart.records + ds.fss.records)} rows`, state: ds.dart.state },
    { id: 't-ai', col: 2, label: 'ai_insights', sub: '월간 스냅샷 · AI 브리핑', state: 'ok' },
    { id: 'd-rep', col: 3, label: '우체국 평판 분석', sub: '/reputation', state: ds.reputation.state },
    { id: 'd-app', col: 3, label: '은행 앱 리뷰 분석', sub: '/app-reviews', state: ds.app_reviews.state },
    { id: 'd-fin', col: 3, label: '금감원 데이터 분석', sub: '/financial-data', state: ds.fss.state === 'bad' ? 'bad' : ds.dart.state },
    { id: 'd-ai', col: 3, label: 'AI 경영 보고서', sub: '/reports', state: 'ok' },
  ];
  const edges: LEdge[] = [
    ['s-naver', 'p-rep'], ['s-play', 'p-app'], ['s-dart', 'p-fss'], ['s-fss', 'p-live'],
    ['p-rep', 't-rep'], ['p-rep', 't-ai'], ['p-app', 't-app'], ['p-app', 't-ana'], ['p-fss', 't-fss'], ['p-live', 't-fss'],
    ['t-rep', 'd-rep'], ['t-app', 'd-app'], ['t-ana', 'd-app'], ['t-ana', 'd-ai'], ['t-fss', 'd-fin'], ['t-ai', 'd-ai'],
  ];

  const modules = [
    { href: '/reputation', icon: 'news', name: '우체국 평판 분석', src: 'raw_reputation', d: ds.reputation,
      metric: o.rep ? fmt(o.rep.monthly.at(-2).n) : '—', unit: o.rep ? '건' : '', sub: o.rep ? `${label(o.rep.months.at(-2))} 웹 언급량` : '수집 대기 · 카카오 API 키 등록 필요' },
    { href: '/app-reviews', icon: 'chat', name: '은행 앱 리뷰 분석', src: 'raw_app_reviews', d: ds.app_reviews,
      metric: c.post.overall.avgStar.toFixed(2), unit: '점', sub: `우체국 평균 별점 · 5대 은행 ${c.ind.overall.avgStar}점` },
    { href: '/financial-data', icon: 'bank', name: '금감원 데이터 분석', src: 'raw_fss', d: ds.dart,
      metric: fmt(dart.totals.filings), unit: '건', sub: `전자공시 · 금리 공시 ${fmt(ds.fss.records)}개 상품` },
    { href: '/reports', icon: 'spark', name: 'AI 경영 보고서', src: 'ai_insights', d: null,
      metric: String(ins.priorities.length), unit: '개', sub: '개선 우선순위 영역 · 실행 로드맵' },
  ];

  return (
    <div className="fi-page">
      <PageHead
        eyebrow="데이터 플랫폼"
        title="Main Hub"
        subtitle="우체국금융 인텔리전스 데이터 플랫폼 — 수집 · 적재 · 품질 · 분석 현황"
        meta={<>
          <span className="mono-tag">fin-intel-prod</span>
          <span className="mono-tag">PostgreSQL · Supabase</span>
          <span className="mono-tag">Vercel icn1 · 서울</span>
          <span className="mono-tag">GitHub Actions × {WORKFLOWS.length}</span>
        </>}
        actions={<>
          <Link href="/data-monitor" className="btn-s"><Icon name="monitor" size={15} />수집 모니터링</Link>
          <Link href="/reports" className="btn-s primary"><Icon name="spark" size={15} />AI 경영 보고서</Link>
        </>}
      />

      <section className={`ops-banner ${overall}`} aria-live="polite">
        <span className="ops-banner-ic"><Icon name={overall === 'ok' ? 'check' : 'alert'} size={16} /></span>
        <div className="ops-banner-t"><b>{overallTxt}</b><small>데이터셋 {o.healthy}/{o.datasets.length} 정상 · 서비스 {p.services.filter((s) => s.state === 'ok').length}/{p.services.length} 연결 · 최근 동기화 {kst(p.lastSync)}</small></div>
        <div className="ops-score" title="정상 데이터셋 비율">
          <span>Data Health</span>
          <b>{o.score}<small>/100</small></b>
          <i><em style={{ width: `${o.score}%` }} /></i>
        </div>
      </section>

      <KpiStrip kpis={[
        { label: '누적 레코드', value: fmt(p.totalRows), sub: `${p.tables.length}개 테이블` },
        { label: '정상 데이터셋', value: o.healthy, unit: `/ ${o.datasets.length}`, sub: o.healthy === o.datasets.length ? 'SLA 전부 충족' : `${o.datasets.length - o.healthy}개 점검 필요`, tone: o.healthy === o.datasets.length ? 'up' : 'down' },
        { label: '최근 적재', value: p.fresh.label, sub: p.fresh.ok ? '신선도 SLA 충족' : '신선도 SLA 36h 초과', tone: p.fresh.ok ? 'up' : 'down' },
        { label: '다음 수집 실행', value: next ? kst(next.next!).slice(-5) : '–', sub: next ? next.name : '' },
        { label: '오픈 인시던트', value: o.incidents.length, unit: '건', sub: high ? `긴급 ${high}건` : '긴급 없음', tone: high ? 'down' : 'up' },
        { label: 'RLS 보호 테이블', value: p.tables.length, unit: `/ ${p.tables.length}`, sub: 'service_role 전용 쓰기' },
      ]} />

      <div className="bi-grid">
        <Panel title="데이터셋 상태" note="신선도 · 볼륨 · 소유 부서 (Data Observability)" span={2}>
          <div className="bi-tablewrap ops-nomax">
            <table className="bi-table ops-ds">
              <thead><tr><th>데이터셋</th><th>파이프라인</th><th>신선도</th><th>월 적재량 · 12개월</th><th>상태</th></tr></thead>
              <tbody>
                {o.datasets.map((d) => {
                  const ratio = d.ageHours == null ? 1 : Math.min(1, d.ageHours / (d.slaHours * 3));
                  return (
                    <tr key={d.id}>
                      <th scope="row"><Link href={d.dashboard} className="ops-dsname">{d.name}</Link><span className="mono-tag">{d.table}</span><small className="sub ops-rec">{fmt(d.records)} rows</small></th>
                      <td><span className="ops-pipe">{d.pipeline}</span><small className="sub ops-blk">{d.source} · {d.owner}</small></td>
                      <td>
                        <div className="ops-fresh"><b>{d.ageLabel}</b><small className="sub">SLA {d.slaHours >= 48 ? `${d.slaHours / 24}일` : `${d.slaHours}h`}</small></div>
                        <span className={`ops-meter ${d.state}`} title="막대 1/3 지점 = SLA"><em style={{ width: `${Math.max(3, ratio * 100)}%` }} /><i /></span>
                      </td>
                      <td>
                        {d.series.some((v) => v != null) ? (
                          <div className="ops-vol">
                            <Sparkline values={d.series} width={96} height={28} color={d.state === 'ok' ? '#444ce7' : '#f79009'} label={`${d.name} 월별 적재량`} />
                            <div><b className="num">{fmt(d.last)}</b>{d.change != null && <span className={`dlt ${d.change >= 0 ? 'up' : 'down'}`}> {d.change > 0 ? '+' : ''}{d.change}%</span>}<small className="sub ops-blk">직전 6개월 평균 대비</small></div>
                          </div>
                        ) : <span className="sub">{d.id === 'fss' ? '요청 시 실시간 조회' : '수집 이력 없음'}</span>}
                      </td>
                      <td><span className={`bi-chip ${STATE[d.state][0]}`}><i className={`dot ${d.state}`} />{STATE[d.state][1]}</span>{d.issue && <small className="ops-issue">{d.issue}</small>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="인시던트" note={`오픈 ${o.incidents.length}건 · 자동 감지`} right={<span className={`bi-chip ${overall}`}>{overall === 'ok' ? '정상' : overall === 'warn' ? '주의' : '장애'}</span>}>
          {o.incidents.length === 0 ? <p className="bi-empty">감지된 인시던트 없음</p> : (
            <ul className="ops-inc">
              {o.incidents.map((i) => (
                <li key={i.title + i.target} className={i.sev}>
                  <div className="ops-inc-h"><span className={`bi-chip ${SEV[i.sev][0]}`}>{SEV[i.sev][1]}</span><b>{i.title}</b></div>
                  <small><span className="mono-tag">{i.target}</span> {i.detail}</small>
                  <em><Icon name="chevronR" size={12} />{i.action}</em>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="데이터 리니지" note="소스 → 파이프라인 → 테이블 → 분석 화면 · 막대 색 = 상태" span={3}
          right={<Legend items={[{ label: '정상', color: '#12b76a' }, { label: '주의', color: '#f79009' }, { label: '장애', color: '#f04438' }]} />}>
          <Lineage nodes={nodes} edges={edges} />
        </Panel>

        <Panel title="테이블 카탈로그" note={p.live ? 'public 스키마 · 실시간 레코드 수' : 'public 스키마 · Supabase 미연결 — 저장소 스냅샷 기준 레코드 수'} span={2}>
          <div className="bi-tablewrap ops-nomax">
            <table className="bi-table">
              <thead><tr><th>테이블</th><th>계층</th><th>레코드</th><th>최근 갱신</th><th>RLS</th><th>상태</th></tr></thead>
              <tbody>
                {p.tables.map((t) => (
                  <tr key={t.table}>
                    <th scope="row"><span className="ops-tbl"><Icon name="table" size={14} />{t.table}</span><small className="sub ops-blk ops-desc">{t.desc}</small></th>
                    <td><span className={`ops-layer ${t.layer.toLowerCase()}`}>{t.layer}</span></td>
                    <td style={{ minWidth: 130 }}><BarCell value={t.rows ?? 0} max={Math.max(...p.tables.map((x) => x.rows ?? 0))} digits={0} color="#c7d7fe" /></td>
                    <td className="num muted nowrap">{short(t.updated)}</td>
                    <td><span className="ops-rls"><Icon name="shield" size={13} />ON</span></td>
                    <td><span className={`bi-chip ${STATE[t.state][0]}`}>{STATE[t.state][1]}</span></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th>합계</th><td /><td className="num">{fmt(p.totalRows)}</td><td /><td /><td /></tr></tfoot>
            </table>
          </div>
        </Panel>

        <Panel title="월별 적재량" note="소스별 신규 레코드 · 12개월">
          <div className="ops-mini">
            <div><span>12개월 합계</span><b>{fmt(total12)}</b></div>
            <div><span>월 평균</span><b>{fmt(Math.round(total12 / 12))}</b></div>
          </div>
          <StackedColumns labels={o.months.map(label)} width={420} height={240}
            series={[
              { name: '앱 리뷰', color: SRC_COLOR.reviews, values: o.ingest.reviews },
              { name: '전자공시', color: SRC_COLOR.filings, values: o.ingest.filings },
              { name: '평판 언급', color: SRC_COLOR.mentions, values: o.ingest.mentions },
            ]} />
          <Legend items={[{ label: '앱 리뷰', color: SRC_COLOR.reviews }, { label: '전자공시', color: SRC_COLOR.filings }, { label: '평판 언급', color: SRC_COLOR.mentions }]} />
        </Panel>

        <Panel title="수집 스케줄" note="GitHub Actions · KST">
          <ul className="ops-list">
            {o.schedules.map((s) => (
              <li key={s.file}>
                <span className="ops-ic"><Icon name="git" size={15} /></span>
                <div className="t"><b>{s.name}</b><small><span className="mono-tag">{s.file}</span></small></div>
                <div className="r"><small>다음 실행</small><b>{short(s.next)}</b></div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="플랫폼 서비스" note="인프라 · 연결 상태">
          <ul className="ops-list">
            {p.services.map((s) => (
              <li key={s.name}>
                <span className={`ops-ic ${s.state}`}><Icon name={s.name === 'Supabase' ? 'db' : s.name === 'GitHub Actions' ? 'git' : s.name === 'Vercel' ? 'server' : 'spark'} size={15} /></span>
                <div className="t"><b>{s.name}</b><small>{s.role}</small></div>
                <span className={`bi-chip ${s.state === 'ok' ? 'ok' : s.state === 'warn' ? 'warn' : 'off'}`}>{s.note}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="소스 커넥터" note="외부 API · 최근 수집">
          <ul className="ops-list">
            {p.sources.map((s) => {
              const st = s.ok ? (s.fresh?.ok ? 'ok' : 'warn') : 'bad';
              return (
                <li key={s.name}>
                  <span className={`ops-ic ${st}`}><Icon name="flow" size={15} /></span>
                  <div className="t"><b>{s.name}</b><small>{s.api}</small></div>
                  <div className="r"><b className="num">{fmt(s.vol)}</b><small className={st}>{s.fresh ? s.fresh.label : s.note}</small></div>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="분석 화면" note="데이터셋별 결과물" span={3}>
          <div className="ops-mods">
            {modules.map((m) => (
              <Link key={m.href} href={m.href} className="ops-mod">
                <div className="ops-mod-h">
                  <span className="ops-ic"><Icon name={m.icon} size={16} /></span>
                  <b>{m.name}</b>
                  <Icon name="chevronR" size={15} className="go" />
                </div>
                <div className="ops-mod-v"><b>{m.metric}</b><small>{m.unit}</small></div>
                <p>{m.sub}</p>
                <div className="ops-mod-f">
                  <span className="mono-tag">{m.src}</span>
                  {m.d ? <span className={`bi-chip ${STATE[m.d.state][0]}`}>{m.d.state === 'ok' ? `갱신 ${m.d.ageLabel}` : STATE[m.d.state][1]}</span> : <span className="bi-chip ok">운영 중</span>}
                </div>
              </Link>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
