// 과제별 CSV · ZIP · 메타정보 다운로드
//   /api/export/<dataset>.csv        데이터셋 1개 (?bom=0 이면 BOM 없이)
//   /api/export/<dataset>.xlsx       데이터셋 1개 · 엑셀 (한셀·구버전 엑셀에서도 한글이 깨지지 않음)
//   /api/export/<task>.zip           과제의 원천·집계 CSV + 데이터 사전 + schema.sql
//   /api/export/all.zip              전체
//   /api/export/data_dictionary.csv  데이터 사전 (데이터셋·컬럼 메타정보)
//   /api/export/schema.sql           적재용 CREATE TABLE
import { DATASETS, TASKS, datasetById, toCsv, schemaSql, dictionaryCsv, zip } from '@/lib/export';
import { toXlsx } from '@/lib/xlsx';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const stamp = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
const attach = (name: string, type: string) => ({
  'Content-Type': type,
  'Content-Disposition': `attachment; filename="${name}"`,
  'Cache-Control': 'no-store',
});

export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const bom = new URL(req.url).searchParams.get('bom') !== '0';
  const m = /^([a-z_]+)\.(csv|xlsx|zip|sql)$/.exec(file);
  if (!m) return new Response('not found', { status: 404 });
  const [, id, ext] = m;
  try {
    if (ext === 'sql' && id === 'schema') return new Response(schemaSql(), { headers: attach('schema.sql', 'application/sql; charset=utf-8') });
    if (ext === 'csv' && id === 'data_dictionary') return new Response(dictionaryCsv(DATASETS, bom), { headers: attach('data_dictionary.csv', 'text/csv; charset=utf-8') });
    if (ext === 'csv') {
      const ds = datasetById(id);
      if (!ds) return new Response('not found', { status: 404 });
      return new Response(toCsv(ds, await ds.rows(), bom), { headers: attach(`${id}_${stamp()}.csv`, 'text/csv; charset=utf-8') });
    }
    if (ext === 'xlsx') {
      const ds = datasetById(id);
      if (!ds) return new Response('not found', { status: 404 });
      return new Response(toXlsx(ds, await ds.rows()), { headers: attach(`${id}_${stamp()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') });
    }
    if (ext === 'zip') {
      if (id !== 'all' && !TASKS.some((t) => t.id === id)) return new Response('not found', { status: 404 });
      const sets = id === 'all' ? DATASETS : DATASETS.filter((d) => d.task === id);
      const files: { name: string; data: string }[] = [];
      const skipped: string[] = [];
      for (const ds of sets) {
        try { files.push({ name: `${ds.layer}/${ds.id}.csv`, data: toCsv(ds, await ds.rows(), bom) }); }
        catch (e: any) { skipped.push(`${ds.id}: ${e?.message ?? e}`); }
      }
      files.push({ name: 'data_dictionary.csv', data: dictionaryCsv(sets, bom) }, { name: 'schema.sql', data: schemaSql(sets) });
      if (skipped.length) files.push({ name: 'SKIPPED.txt', data: `다음 파일은 조회에 실패해 빠졌습니다.\r\n${skipped.join('\r\n')}\r\n` });
      return new Response(zip(files), { headers: attach(`${id}_${stamp()}.zip`, 'application/zip') });
    }
    return new Response('not found', { status: 404 });
  } catch (e: any) {
    return new Response(`내보내기 실패: ${e?.message ?? e}`, { status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}
