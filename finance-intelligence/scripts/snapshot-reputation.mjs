// 마지막 완결 월의 우체국 인터넷 평판 지표를 data/archive/reputation-YYYY-MM.json으로 보관합니다(월별 이력).
import fs from 'node:fs/promises';

let rep;
try { rep = JSON.parse(await fs.readFile('data/reputation.json', 'utf8')); } catch {
  console.log('[snapshot] data/reputation.json 없음 → 건너뜀');
  process.exit(0);
}
const k = rep.months.length - 2; // 진행 중인 당월 제외
const m = rep.monthly[k];
const snap = {
  period: m.m, createdAt: new Date().toISOString(), collectedAt: rep.collectedAt,
  mentions: m.n, net: m.net, negRate: m.negRate, channels: m.ch,
  topics: rep.topics.map((t) => ({ id: t.id, label: t.label, ...m.tp[t.id] })),
  keywords: m.kw.slice(0, 20),
  topNegative: m.top.neg.slice(0, 5).map(({ t, l, src, dt }) => ({ t, l, src, dt })),
};
await fs.mkdir('data/archive', { recursive: true });
await fs.writeFile(`data/archive/reputation-${m.m}.json`, JSON.stringify(snap, null, 2));
console.log(`[snapshot] data/archive/reputation-${m.m}.json`);
