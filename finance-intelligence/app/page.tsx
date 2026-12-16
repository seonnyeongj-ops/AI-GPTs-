import Link from 'next/link';
import { loadFss } from '@/lib/fss';
import { loadFssMarket } from '@/lib/fss-market';
import { loadReputation } from '@/lib/reputation';
import reviewsRaw from '@/data/app-reviews-raw.json';
import repStore from '@/data/reputation-store.json';
import dartRaw from '@/data/dart.json';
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
const RAW_CSV: Record<string, string> = { reputation: 'reputation_articles_raw', app_reviews: 'app_reviews_raw', dart: 'dart_filings_raw', fss: 'fss_products_raw' };
const SRC_COLOR = { reviews: '#444ce7', filings: '#a4bcfd', mentions: '#ef6820' };
const short = (iso?: string | null) => { if (!iso) return '–'; const d = new Date(new Date(iso).getTime() + 9 * 36e5); return `${d.getUTCMonth() + 1}.${String(d.getUTCDate()).padStart(2, '0')} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const sum = (a: (number | null)[]) => a.reduce((s: number, v) => s + (v ?? 0), 0);

export default async function HubPage() {
  const [fss, market] = await Promise.all([loadFss(), loadFssMarket()]);
  const p = await platformStatus(fss);
  const o = opsOverview(fss, p);
  const c = reviewContext();
  const ds = Object.fromEntries(o.datasets.map((d) => [d.id, d]));
  const next = o.schedules.filter((s) => s.next).sort((a, b) => a.next!.localeCompare(b.next!))[0];
  const label = (m: string) => `${Number(m.slice(5))}월`;
  const total12 = sum(o.ingest.reviews) + sum(o.ingest.filings) + sum(o.ingest.mentions);

  const nodes: LNode[] = [
    { id: 's-naver', col: 0, label: '뉴스 RSS · 정책브리핑', sub: '구글 뉴스 · 언론사 RSS · 보도자료', state: ds.reputation.state },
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

  // ── 과제별 핵심 결과 (경보 없이 수치만) ─────────────────────────────
  const rep = loadReputation();
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const pctv = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 1000) / 10 : null);
  const repCard = (() => {
    if (!rep) return null;
    const m = rep.monthly.at(-2), pv = rep.monthly.at(-3), top = m.issues?.[0];
    return { lines: [
      <>{label(m.m)} 언급 <b>{fmt(m.n)}건</b>{pv ? ` (전월 대비 ${pctv(m.n, pv.n)! > 0 ? '+' : ''}${pctv(m.n, pv.n)}%)` : ''}</>,
      <>부정 비중 <b>{m.negRate}%</b> · 순평판지수 {m.net}</>,
      top ? <>최대 이슈 ‘{[top.key, ...top.tags.slice(0, 1)].join(' · ')}’ {fmt(top.n)}건</> : null,
    ] };
  })();
  const appCard = (() => {
    const L = ins.lastFull; const w = (ks: number[]) => { let n = 0, s = 0; for (const k of ks) { const x = ins.monthly.post[k]; if (x?.n && x.avgStar != null) { n += x.n; s += x.avgStar * x.n; } } return n ? r2(s / n) : null; };
    const rs = [...ins.response].sort((a: any, b: any) => a.medianDays - b.medianDays); const me = rs.find((r: any) => r.id === 'post');
    const top = [...ins.priorities].sort((a: any, b: any) => b.loss - a.loss)[0];
    return { lines: [
      <>우체국 평균 별점 <b>{c.post.overall.avgStar.toFixed(2)}</b> · 5대 은행 {c.ind.overall.avgStar.toFixed(2)}</>,
      <>최근 3개월 {w([L - 2, L - 1, L])?.toFixed(2)} · 직전 3개월 {w([L - 5, L - 4, L - 3])?.toFixed(2)}</>,
      <>별점 손실 1위 <b>{top.label}</b> · 답변 {me?.medianDays}일 ({rs.indexOf(me) + 1}/6위)</>,
    ] };
  })();
  const finCard = (() => {
    const lines: any[] = [];
    if (market.ok) { const dp = market['정기예금']; const f = dp.banks.find((b: any) => b.id); lines.push(<>예금 12개월 최고 <b>{dp.banks[0].name} {dp.banks[0].rate.toFixed(2)}%</b></>, <>5대 은행 최고 {f.name} {f.rate.toFixed(2)}% ({dp.banks.indexOf(f) + 1}/{dp.banks.length}위)</>); }
    const ev = dart.groups.reduce((s2: number, g: any) => s2 + g.eventCounts.risk + g.eventCounts.rumor, 0);
    lines.push(<>전자공시 12개월 <b>{fmt(dart.totals.filings)}건</b> · 제재·해명 {ev}건</>);
    return { lines };
  })();
  const aiCard = { lines: ins.whatIf ? [
    <>우선 개선 {ins.whatIf.ids.length}개 영역 개선 시</>,
    <>별점 <b>{ins.whatIf.before.toFixed(2)} → {ins.whatIf.after.toFixed(2)}</b></>,
    <>업계와의 격차 {Math.round(ins.whatIf.explained * 100)}% 해소</>,
  ] : [<>개선 우선순위 {ins.priorities.length}개 영역</>] };
  const modules = [
    { href: '/reputation', icon: 'news', name: '우체국 평판', card: repCard, d: ds.reputation },
    { href: '/app-reviews', icon: 'chat', name: '은행 앱 리뷰', card: appCard, d: ds.app_reviews },
    { href: '/financial-data', icon: 'bank', name: '금감원 데이터', card: finCard, d: ds.dart },
    { href: '/reports', icon: 'spark', name: 'AI 경영 보고서', card: aiCard, d: null },
  ];

  // ── 최근 30일 일별 신규 레코드 (게재·작성·접수일 기준, KST) ─────────────────────────────
  const today = new Date(Date.now() + 9 * 36e5);
  const days30 = Array.from({ length: 30 }, (_, i) => new Date(today.getTime() - (29 - i) * 864e5).toISOString().slice(0, 10));
  const idx = new Map(days30.map((d, i) => [d, i]));
  const zero = () => days30.map(() => 0);
  const dNews = zero(), dRev = zero(), dFil = zero();
  for (const x of Object.values((repStore as any).docs) as any[]) { const i = idx.get(x.dt); if (i != null) dNews[i]++; }
  { const R: any = reviewsRaw; const k = R.cols.indexOf('review_date'); for (const r of R.rows) { const kst = new Date(new Date(r[k]).getTime() + 9 * 36e5).toISOString().slice(0, 10); const i = idx.get(kst); if (i != null) dRev[i]++; } }
  for (const g of (dartRaw as any).groups) for (const f of g.filings ?? []) { const i = idx.get(f.date); if (i != null) dFil[i]++; }
  const d30 = { news: sum(dNews), rev: sum(dRev), fil: sum(dFil) };
  const tot30 = days30.map((_, i) => dNews[i] + dRev[i] + dFil[i]); const pk = tot30.indexOf(Math.max(...tot30));
  const pkApp = (() => { const R: any = reviewsRaw; const k = R.cols.indexOf('review_date'), a = R.cols.indexOf('app_id'); const c = new Map<string, number>();
    for (const r of R.rows) { if (new Date(new Date(r[k]).getTime() + 9 * 36e5).toISOString().slice(0, 10) === days30[pk]) c.set(r[a], (c.get(r[a]) ?? 0) + 1); }
    const top = [...c].sort((x, y) => y[1] - x[1])[0]; const app = R.apps.find((x: any) => x.app_id === top?.[0]); return top ? `${app?.inst ?? ''} ${app?.title ?? top[0]} 리뷰 ${fmt(top[1])}건` : ''; })();

  return (
    <div className="fi-page">
      <PageHead
        eyebrow="데이터 플랫폼"
        title="Main Hub"
        subtitle="우체국금융 인텔리전스 데이터 플랫폼 — 수집 · 적재 · 품질 · 분석 현황"
        meta={<>
          <span className="mono-tag">fin-intel-prod</span>
          {p.live && <span className="mono-tag">PostgreSQL · Supabase</span>}
          <span className="mono-tag">Vercel icn1 · 서울</span>
          <span className="mono-tag">GitHub Actions × {WORKFLOWS.length}</span>
        </>}
        actions={<>
          <Link href="/data-monitor" className="btn-s"><Icon name="monitor" size={15} />수집 모니터링</Link>
          <Link href="/reports" className="btn-s primary"><Icon name="spark" size={15} />AI 경영 보고서</Link>
        </>}
      />

      <KpiStrip kpis={[
        { label: '누적 레코드', value: fmt(p.totalRows), sub: `${p.tables.length}개 테이블` },
        { label: '최근 적재', value: p.fresh.label, sub: p.fresh.ok ? '신선도 SLA 충족' : '신선도 SLA 36h 초과', tone: p.fresh.ok ? 'up' : 'down' },
        { label: '다음 수집 실행', value: next ? kst(next.next!).slice(-5) : '–', sub: next ? next.name : '' },
        p.live ? { label: 'RLS 보호 테이블', value: p.tables.length, unit: `/ ${p.tables.length}`, sub: 'service_role 전용 쓰기' } : { label: '수집 데이터셋', value: o.datasets.length, unit: '종', sub: '평판 · 앱 리뷰 · 전자공시 · 금리' },
      ]} />

      <Panel title="과제별 핵심 결과" note="각 분석 화면의 최신 수치 · 카드를 누르면 상세 분석으로 이동" span={3}>
        <div className="ops-mods hub-find">
          {modules.map((m) => (
            <Link key={m.href} href={m.href} className="ops-mod">
              <div className="ops-mod-h">
                <span className="ops-ic"><Icon name={m.icon} size={16} /></span>
                <b>{m.name}</b>
                <Icon name="chevronR" size={15} className="go" />
              </div>
              {m.card ? <ul className="hub-lines">{m.card.lines.filter(Boolean).map((l: any, i: number) => <li key={i}>{l}</li>)}</ul> : <p className="sub">수집 대기</p>}
              <small className="sub">{m.d ? `데이터 갱신 ${m.d.ageLabel}` : '분석 결과 기반'}</small>
            </Link>
          ))}
        </div>
      </Panel>

      <div className="bi-grid">
        <Panel title="데이터셋 현황" note="신선도 · 월별 적재량 · 소유 부서 · 원천 데이터 다운로드" span={3}>
          <div className="bi-tablewrap ops-nomax">
            <table className="bi-table ops-ds">
              <thead><tr><th>데이터셋</th><th>파이프라인</th><th>신선도</th><th>월 적재량 · 12개월</th><th>원천 데이터</th></tr></thead>
              <tbody>
                {o.datasets.map((d) => {
                  const ratio = d.ageHours == null ? 1 : Math.min(1, d.ageHours / (d.slaHours * 3));
                  return (
                    <tr key={d.id}>
                      <th scope="row"><Link href={d.dashboard} className="ops-dsname">{d.name}</Link><span className="mono-tag">{d.table}</span><small className="sub ops-rec">{fmt(d.records)} rows</small></th>
                      <td><span className="ops-pipe">{d.pipeline}</span><small className="sub ops-blk">{d.source} · {d.owner}</small></td>
                      <td>
                        <div className="ops-fresh"><b>{d.ageLabel}</b><small className="sub">SLA {d.slaHours >= 48 ? `${d.slaHours / 24}일` : `${d.slaHours}h`}</small></div>
                        <span className="ops-meter neutral" title="막대 1/3 지점 = SLA"><em style={{ width: `${Math.max(3, ratio * 100)}%` }} /><i /></span>
                      </td>
                      <td>
                        {d.series.some((v) => v != null) ? (
                          <div className="ops-vol">
                            <Sparkline values={d.series} labels={o.months.map(label)} unit="건" width={96} height={28} color="#444ce7" label={`${d.name} 월별 적재량`} />
                            <div><b className="num">{fmt(d.last)}</b>{d.change != null && <span className={`dlt ${d.change >= 0 ? 'up' : 'down'}`}> {d.change > 0 ? '+' : ''}{d.change}%</span>}<small className="sub ops-blk">직전 6개월 평균 대비</small></div>
                          </div>
                        ) : <span className="sub">{d.id === 'fss' ? '요청 시 실시간 조회' : '수집 이력 없음'}</span>}
                      </td>
                      <td>{RAW_CSV[d.id] ? <span className="hub-dls"><a className="hub-dl" href={`/api/export/${RAW_CSV[d.id]}.xlsx`}><Icon name="download" size={13} />엑셀</a><a className="hub-dl" href={`/api/export/${RAW_CSV[d.id]}.csv`}><Icon name="download" size={13} />CSV</a></span> : <span className="sub">–</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="최근 30일 일별 신규 레코드" note={`게재·작성·접수일 기준 · 평판 ${fmt(d30.news)} · 앱 리뷰 ${fmt(d30.rev)} · 전자공시 ${fmt(d30.fil)} · 최다 ${Number(days30[pk].slice(5, 7))}.${Number(days30[pk].slice(8, 10))} ${fmt(tot30[pk])}건(${pkApp})`} span={2}>
          <StackedColumns labels={days30.map((d) => `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`)} width={760} height={240} every={3}
            series={[
              { name: '앱 리뷰', color: SRC_COLOR.reviews, values: dRev },
              { name: '전자공시', color: SRC_COLOR.filings, values: dFil },
              { name: '평판 언급', color: SRC_COLOR.mentions, values: dNews },
            ]} />
          <Legend items={[{ label: '앱 리뷰', color: SRC_COLOR.reviews }, { label: '전자공시', color: SRC_COLOR.filings }, { label: '평판 언급', color: SRC_COLOR.mentions }]} />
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

        <Panel title="데이터 리니지" note="소스 → 파이프라인 → 테이블 → 분석 화면" span={3}>
          <Lineage nodes={nodes.map((n) => ({ ...n, state: 'ok' }))} edges={edges} />
        </Panel>

        <Panel title="테이블 카탈로그" note={p.live ? 'public 스키마 · 실시간 레코드 수' : '저장소 스냅샷(data/*.json) 기준 레코드 수'} span={3}>
          <div className="bi-tablewrap ops-nomax">
            <table className="bi-table">
              <thead><tr><th>테이블</th><th>계층</th><th>레코드</th><th>최근 갱신</th>{p.live && <><th>RLS</th><th>상태</th></>}</tr></thead>
              <tbody>
                {p.tables.map((t) => (
                  <tr key={t.table}>
                    <th scope="row"><span className="ops-tbl"><Icon name="table" size={14} />{t.table}</span><small className="sub ops-blk ops-desc">{t.desc}</small></th>
                    <td><span className={`ops-layer ${t.layer.toLowerCase()}`}>{t.layer}</span></td>
                    <td style={{ minWidth: 130 }}><BarCell value={t.rows ?? 0} max={Math.max(...p.tables.map((x) => x.rows ?? 0))} digits={0} color="#c7d7fe" /></td>
                    <td className="num muted nowrap">{short(t.updated)}</td>
                    {p.live && <><td><span className="ops-rls"><Icon name="shield" size={13} />ON</span></td>
                    <td><span className={`bi-chip ${STATE[t.state][0]}`}>{STATE[t.state][1]}</span></td></>}
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th>합계</th><td /><td className="num">{fmt(p.totalRows)}</td><td />{p.live && <><td /><td /></>}</tr></tfoot>
            </table>
          </div>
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
              const st = 'ok';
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

      </div>
    </div>
  );
}
