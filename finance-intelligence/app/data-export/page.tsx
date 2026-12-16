import type { Metadata } from 'next';
import { DATASETS, TASKS, LAYERS, profile, typeKo, type Dataset, type Profile } from '@/lib/export';
import { fmt, kst } from '@/lib/analytics';
import PageHero from '@/components/kpi/PageHero';
import Icon from '@/components/layout/Icon';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '데이터 다운로드' };

const show = (v: unknown) => {
  if (v == null) return '–';
  const s = String(v);
  return s.length > 48 ? `${s.slice(0, 48)}…` : s;
};

function DatasetCard({ d, p, error }: { d: Dataset; p: Profile | null; error: string | null }) {
  return (
    <article className="fi-ds">
      <header className="fi-ds-head">
        <span className={`fi-layer ${d.layer}`}>{LAYERS[d.layer]}</span>
        <h4>{d.title}</h4>
        <code>{d.id}.csv</code>
        <a className="fi-btn fi-ds-dl" href={`/api/export/${d.id}.xlsx`} aria-label={`${d.title} 엑셀 다운로드`}><Icon name="download" size={15} />엑셀</a>
        <a className="fi-btn fi-ds-csv" href={`/api/export/${d.id}.csv`} aria-label={`${d.title} CSV 다운로드`}><Icon name="download" size={15} />CSV</a>
      </header>
      <dl className="fi-ds-meta">
        <div><dt>설명</dt><dd>{d.desc}</dd></div>
        <div><dt>1행 기준</dt><dd>{d.grain}</dd></div>
        <div><dt>출처</dt><dd>{d.source}</dd></div>
        <div><dt>수집·가공</dt><dd>{d.method}</dd></div>
        <div><dt>행 수</dt><dd>{error ? <span className="fi-state bad"><i className="dot bad" />조회 실패</span> : p ? `${fmt(p.n)}행` : '–'}</dd></div>
        <div><dt>기간</dt><dd>{p?.from ? `${p.from} ~ ${p.to}` : '–'}</dd></div>
        <div><dt>기준 시각</dt><dd>{p?.at ? kst(p.at) : '–'}</dd></div>
        <div><dt>기본키</dt><dd><code>{d.pk.length ? d.pk.join(' + ') : '없음'}</code></dd></div>
      </dl>
      <details className="fi-ds-cols">
        <summary>컬럼 정의 {d.cols.length}개</summary>
        <div className="fi-tablewrap">
          <table className="fi-table fi-export-table">
            <thead><tr><th>#</th><th>컬럼</th><th>타입</th><th>설명</th><th className="num">NULL</th><th>예시 값</th></tr></thead>
            <tbody>
              {d.cols.map((x, k) => (
                <tr key={x.key}>
                  <td>{k + 1}</td>
                  <td><code>{x.key}</code>{d.pk.includes(x.key) && <span className="fi-pk">PK</span>}</td>
                  <td>{typeKo(x.type)} <small>{x.type}</small></td>
                  <td className="wrap">{x.desc}</td>
                  <td className="num">{p ? fmt(p.nulls[x.key] ?? 0) : '–'}</td>
                  <td className="wrap fi-sample">{p ? show(p.sample[x.key]) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </article>
  );
}

export default async function Page() {
  const info = await Promise.all(DATASETS.map(async (d) => {
    try { return { id: d.id, p: await profile(d), error: null as string | null }; }
    catch (e: any) { return { id: d.id, p: null, error: e?.message ?? String(e) }; }
  }));
  const meta = Object.fromEntries(info.map((x) => [x.id, x]));

  return (
    <div className="fi-page">
      <PageHero kicker="운영" title="데이터 다운로드"
        lead="과제별 원천(raw) 데이터와 집계 데이터를 CSV로 내려받아 사내 DB에 적재합니다. UTF-8 · 쉼표 구분 · 첫 행 헤더 · 빈 칸 = NULL · 모든 행 collected_at 포함.">
        <div className="fi-export-actions">
          <a className="fi-btn" href="/api/export/all.zip"><Icon name="download" size={15} />전체 ZIP</a>
          <a className="fi-btn" href="/api/export/data_dictionary.csv"><Icon name="table" size={15} />데이터 사전 (메타정보)</a>
          <a className="fi-btn" href="/api/export/schema.sql"><Icon name="db" size={15} />테이블 정의 schema.sql</a>
        </div>
      </PageHero>

      <section className="fi-panel">
        <div className="fi-panel-head"><h3>읽는 법</h3></div>
        <dl className="fi-ds-meta fi-legend">
          <div><dt><span className="fi-layer raw">원천</span></dt><dd>수집한 그대로의 레코드. 사내 DB 적재 기본 단위</dd></div>
          <div><dt><span className="fi-layer mart">집계</span></dt><dd>원천을 분석·집계한 결과. 대시보드 숫자와 같음</dd></div>
          <div><dt>ZIP 구성</dt><dd><code>raw/</code> · <code>mart/</code> CSV + <code>data_dictionary.csv</code> + <code>schema.sql</code></dd></div>
          <div><dt>증분 적재</dt><dd>기본키 기준 upsert, <code>collected_at</code>으로 최신본 판별</dd></div>
        </dl>
      </section>

      {TASKS.map((t) => (
        <section key={t.id} className="fi-panel">
          <div className="fi-panel-head">
            <h3>{t.title}</h3>
            <span className="fi-note">{t.source} · {t.schedule}</span>
            <a className="fi-btn fi-export-zip" href={`/api/export/${t.id}.zip`}><Icon name="download" size={15} />{t.title} ZIP</a>
          </div>
          <div className="fi-ds-list">
            {DATASETS.filter((d) => d.task === t.id).map((d) => <DatasetCard key={d.id} d={d} p={meta[d.id].p} error={meta[d.id].error} />)}
          </div>
        </section>
      ))}

      <p className="fi-foot">앱 리뷰 원천은 작성자 이름·프로필을 수집하지 않습니다. 금리 공시는 다운로드 시점에 금감원에서 실시간 조회합니다. CSV를 열었을 때 한글이 깨지면(한셀·구버전 엑셀) <b>엑셀</b> 버튼으로 내려받으세요. BOM 없는 파일이 필요하면 주소 끝에 <code>?bom=0</code>을 붙이세요.</p>
    </div>
  );
}
