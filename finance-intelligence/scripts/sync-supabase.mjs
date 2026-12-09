// 분석 결과를 Supabase에 적재하고 실행 로그를 남깁니다.
// 사용: node scripts/sync-supabase.mjs --workflow app-reviews --status success [--log-only]
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY가 없으면 아무것도 하지 않고 종료합니다.
import fs from 'node:fs/promises';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const URL_ = process.env.SUPABASE_URL?.replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) { console.log('[supabase] 미설정 — 건너뜀'); process.exit(0); }

const workflow = arg('workflow', 'manual');
const status = arg('status', 'success');
const started = new Date().toISOString();

async function upsert(table, rows, onConflict) {
  if (!rows.length) return 0;
  const res = await fetch(`${URL_}/rest/v1/${table}${onConflict ? `?on_conflict=${onConflict}` : ''}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`${table} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return rows.length;
}
const readJson = async (p) => JSON.parse(await fs.readFile(p, 'utf8').catch(() => 'null'));
const now = new Date().toISOString();

let rows = 0; let message = `${workflow} ${status}`;
try {
  if (!flag('log-only')) {
    if (workflow === 'app-reviews') {
      const ins = await readJson('data/insight.json');
      rows += await upsert('trend_metrics', ins.insts.flatMap((i) => ins.monthly[i.id].map((x) => ({ inst: i.id, month: x.m, reviews: x.n, avg_star: x.avgStar, neg_rate: x.negRate, net: x.net, updated_at: now }))), 'inst,month');
      rows += await upsert('topic_results', ins.insts.flatMap((i) => ins.aspects.map((a) => ({ inst: i.id, aspect: a.id, label: a.label, mentions: ins.absa[i.id][a.id].n, share: ins.absa[i.id][a.id].share, neg_rate: ins.absa[i.id][a.id].negRate, avg_star: ins.absa[i.id][a.id].avgStar, updated_at: now }))), 'inst,aspect');
      rows += await upsert('sentiment_results', ins.insts.map((i) => { const o = ins.absa[i.id].overall; const r = ins.response.find((x) => x.id === i.id) ?? {}; return { inst: i.id, name: i.name, reviews: o.n, avg_star: o.avgStar, neg_rate: o.negRate, pos_rate: o.posRate, net: o.net, reply_rate: r.rate ?? null, reply_days: r.medianDays ?? null, updated_at: now }; }), 'inst');
      message = `리뷰 ${ins.totals.docs}건 분석 결과 적재`;
    } else if (workflow === 'fss-data') {
      const d = await readJson('data/dart-insight.json');
      rows += await upsert('raw_fss', d.groups.map((g) => ({ group_id: g.id, name: g.name, filings: g.total, risk_index: g.riskIndex, roa: g.fin?.roa ?? null, roe: g.fin?.roe ?? null, events: g.eventCounts, updated_at: now })), 'group_id');
      message = `공시 ${d.totals.filings}건 분석 결과 적재`;
    } else if (workflow === 'reputation') {
      const store = await readJson('data/reputation-store.json').catch(() => null);
      if (store) {
        const docs = Object.entries(store.docs).map(([id, d]) => ({ id, inst: 'post', source: d.c, date: d.dt ?? d.fs ?? null, title: d.t, url: d.l }));
        for (let i = 0; i < docs.length; i += 500) rows += await upsert('raw_reputation', docs.slice(i, i + 500), 'id');
      }
      const dir = await fs.readdir('data/archive').catch(() => []);
      const latest = dir.filter((f) => f.startsWith('reputation-')).sort().at(-1);
      if (latest) {
        const snap = await readJson(`data/archive/${latest}`);
        rows += await upsert('ai_insights', [{ id: latest.replace('.json', ''), kind: 'reputation-snapshot', period: snap.period, payload: snap, created_at: now }], 'id');
        message = `평판 원문 ${store ? Object.keys(store.docs).length : 0}건 · ${snap.period} 스냅샷 적재`;
      }
    }
  }
} catch (e) {
  console.error('[supabase] 적재 실패', e.message);
  await upsert('pipeline_logs', [{ workflow, step: 'sync', status: 'failure', rows, message: e.message.slice(0, 300), run_url: process.env.RUN_URL ?? null, started_at: started, finished_at: new Date().toISOString() }]).catch(() => {});
  process.exit(1);
}
await upsert('pipeline_logs', [{ workflow, step: flag('log-only') ? 'run' : 'collect+analyze+sync', status, rows, message, run_url: process.env.RUN_URL ?? null, started_at: started, finished_at: new Date().toISOString() }]);
console.log(`[supabase] ${workflow} ${status} · ${rows}행`);
