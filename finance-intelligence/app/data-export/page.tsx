import type { Metadata } from 'next';
import { DATASETS, TASKS } from '@/lib/export';
import { fmt, kst } from '@/lib/analytics';
import PageHero from '@/components/kpi/PageHero';
import Icon from '@/components/layout/Icon';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '데이터 다운로드' };

export default async function Page() {
  const info = await Promise.all(DATASETS.map(async (d) => {
    try { const rows = await d.rows(); return { id: d.id, n: rows.length, at: (rows[0] as any)?.collected_at ?? null, error: null }; }
    catch (e: any) { return { id: d.id, n: null, at: null, error: e?.message ?? String(e) }; }
  }));
  const meta = Object.fromEntries(info.map((x) => [x.id, x]));

  return (
    <div className="fi-page">
      <PageHero kicker="운영" title="데이터 다운로드"
        lead="과제별 수집·분석 데이터를 CSV로 내려받아 사내 DB에 적재합니다. UTF-8 · 쉼표 구분 · 첫 행 헤더 · 모든 행에 collected_at 포함.">
        <div className="fi-export-actions">
          <a className="fi-btn" href="/api/export/all.zip"><Icon name="download" size={15} />전체 ZIP (CSV + schema.sql)</a>
          <a className="fi-btn" href="/api/export/schema.sql"><Icon name="db" size={15} />테이블 정의 schema.sql</a>
        </div>
      </PageHero>

      {TASKS.map((t) => {
        const sets = DATASETS.filter((d) => d.task === t.id);
        return (
          <section key={t.id} className="fi-panel">
            <div className="fi-panel-head">
              <h3>{t.title}</h3>
              <span className="fi-note">{t.source} · {t.schedule}</span>
              <a className="fi-btn fi-export-zip" href={`/api/export/${t.id}.zip`}><Icon name="download" size={15} />{t.title} ZIP</a>
            </div>
            <div className="fi-tablewrap">
              <table className="fi-table fi-export-table">
                <thead><tr><th>파일 · 테이블</th><th>내용</th><th className="num">행 수</th><th>기본키</th><th>기준 시각</th><th>컬럼</th><th /></tr></thead>
                <tbody>
                  {sets.map((d) => {
                    const x = meta[d.id];
                    return (
                      <tr key={d.id}>
                        <th scope="row"><b>{d.title}</b><br /><code>{d.id}.csv</code></th>
                        <td className="wrap">{d.desc}</td>
                        <td className="num">{x.n == null ? '–' : fmt(x.n)}</td>
                        <td><code>{d.pk.length ? d.pk.join(', ') : '–'}</code></td>
                        <td>{x.error ? <span className="fi-state bad"><i className="dot bad" />조회 실패</span> : x.at ? kst(x.at) : '–'}</td>
                        <td className="wrap"><details><summary>{d.cols.length}개</summary><ul className="fi-cols">{d.cols.map((c) => <li key={c.key}><code>{c.key}</code> {c.type} · {c.desc}</li>)}</ul></details></td>
                        <td><a className="fi-btn" href={`/api/export/${d.id}.csv`} aria-label={`${d.title} CSV 다운로드`}><Icon name="download" size={15} />CSV</a></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      <p className="fi-foot">앱 리뷰 원문은 개인정보 최소화를 위해 저장하지 않으므로 집계표만 제공합니다. 금리 공시는 다운로드 시점에 금감원에서 실시간 조회합니다. BOM 없는 파일이 필요하면 주소 끝에 <code>?bom=0</code>을 붙이세요.</p>
    </div>
  );
}
