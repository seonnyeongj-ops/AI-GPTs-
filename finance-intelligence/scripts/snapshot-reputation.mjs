// 마지막 완결 월의 기관별 평판 지표를 data/archive/reputation-YYYY-MM.json으로 보관합니다(월별 이력).
import fs from 'node:fs/promises';

const ins = JSON.parse(await fs.readFile('data/insight.json', 'utf8'));
const period = ins.months[ins.lastFull];
const snap = {
  period, createdAt: new Date().toISOString(), collectedAt: ins.collectedAt,
  institutions: ins.insts.map((i) => {
    const m = ins.monthly[i.id][ins.lastFull];
    return { id: i.id, name: i.name, reviews: m.n, avgStar: m.avgStar, negRate: m.negRate, net: m.net, alerts: ins.alerts[i.id] ?? [] };
  }),
  priorities: ins.priorities.slice(0, 5).map((p) => ({ id: p.id, label: p.label, loss: p.loss, share: p.share, indShare: p.indShare })),
  whatIf: ins.whatIf,
};
await fs.mkdir('data/archive', { recursive: true });
await fs.writeFile(`data/archive/reputation-${period}.json`, JSON.stringify(snap, null, 2));
console.log(`[snapshot] data/archive/reputation-${period}.json`);
