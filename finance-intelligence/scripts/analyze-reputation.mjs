// 우체국 인터넷 평판 분석 → data/reputation.json
// 입력: data/reputation-store.json (collect-reputation.mjs)
import fs from 'node:fs/promises';
import { CHANNELS, TOPICS, POS, NEG, STOP, MONTHS } from './reputation-config.mjs';

const STORE = new URL('../data/reputation-store.json', import.meta.url);
const OUT = new URL('../data/reputation.json', import.meta.url);

let store;
try { store = JSON.parse(await fs.readFile(STORE, 'utf8')); } catch {
  console.log('[reputation] 저장소 없음 → 분석 건너뜀');
  process.exit(0);
}

const r1 = (v) => Math.round(v * 10) / 10;
const now = new Date(store.collectedAt);
const months = [];
for (let k = MONTHS - 1; k >= 0; k--) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1));
  months.push(d.toISOString().slice(0, 7));
}
const mIndex = Object.fromEntries(months.map((m, i) => [m, i]));

// 감성: 긍정·부정 사전 매칭 수 차이 (제목 가중 2배)
const count = (re, s) => (s.match(new RegExp(re.source, 'g')) || []).length;
// 예방·홍보 기사('보이스피싱 피해 예방 캠페인' 등)는 범죄 단어가 있어도 부정이 아님 → 사기 관련 부정어를 빼고 긍정 1점
const PREVENT = /예방|근절|차단|막는다|막아|막았|캠페인|홍보|협약|교육|안내|주의\s?당부|지킴이|수호/;
const FRAUD_NEG = /사기|보이스\s?피싱|스미싱|피싱|피해/g;
const sentiment = (d) => {
  const prev = PREVENT.test(d.t);
  const clean = (x) => (prev ? x.replace(FRAUD_NEG, '') : x);
  const s = count(POS, d.t) * 2 + count(POS, d.d) + (prev ? 1 : 0) - (count(NEG, clean(d.t)) * 2 + count(NEG, clean(d.d)));
  return s > 0 ? 'pos' : s < 0 ? 'neg' : 'neu';
};
const josa = /(으로부터|에서는|으로는|에게서|이라는|라는|에서|에게|으로|부터|까지|처럼|보다|이나|이며|하고|했다|한다|하는|하며|해서|했던|이다|입니다|은|는|이|가|을|를|에|의|로|와|과|도|만|들)$/;
const tokens = (s) => [...new Set(s.replace(/[^가-힣A-Za-z0-9 ]/g, ' ').split(/\s+/)
  .map((w) => w.replace(josa, ''))
  .filter((w) => w.length >= 2 && w.length <= 10 && !/^\d+$/.test(w) && !/^\d+(년|월|일|명|만|억|원|건|시간|만명|개)$/.test(w) && !/^(우체국|우정)/.test(w) && !STOP.has(w) && !POS.test(w) && !NEG.test(w)))];

const docs = Object.entries(store.docs).map(([id, d]) => {
  const text = `${d.t} ${d.d}`;
  const m = (d.dt ?? d.fs)?.slice(0, 7) ?? null;
  return { id, ...d, m, s: sentiment(d), topics: TOPICS.filter((t) => t.re.test(text)).map((t) => t.id), kw: tokens(text) };
});
const dated = docs.filter((d) => d.m != null && mIndex[d.m] != null);

const blank = () => ({ n: 0, pos: 0, neu: 0, neg: 0, ch: Object.fromEntries(CHANNELS.map((c) => [c.id, 0])), tp: Object.fromEntries(TOPICS.map((t) => [t.id, { n: 0, neg: 0, pos: 0 }])) });
const monthly = months.map(blank);
const kwBy = months.map(() => new Map());
const srcBy = months.map(() => new Map());
for (const d of dated) {
  const k = mIndex[d.m]; const x = monthly[k];
  x.n++; x[d.s]++; x.ch[d.c]++;
  for (const t of d.topics) { x.tp[t].n++; if (d.s !== 'neu') x.tp[t][d.s]++; }
  for (const w of d.kw) {
    const e = kwBy[k].get(w) ?? { n: 0, neg: 0 }; e.n++; if (d.s === 'neg') e.neg++; kwBy[k].set(w, e);
  }
  const sk = `${d.c}|${d.src}`; const se = srcBy[k].get(sk) ?? { c: d.c, src: d.src, n: 0, neg: 0 }; se.n++; if (d.s === 'neg') se.neg++; srcBy[k].set(sk, se);
}

const PRI = { press: 3, media: 2, news: 1 }; // 주요 문서 정렬: 보도자료 → 언론사 RSS → 뉴스 검색
const pick = (d) => ({ id: d.id, c: d.c, t: d.t, d: d.d.slice(0, 120), l: d.l, dt: d.dt ?? d.fs, src: d.src, s: d.s, topics: d.topics });
const out = {
  generatedAt: new Date().toISOString(),
  collectedAt: store.collectedAt,
  since: store.since,
  months,
  channels: CHANNELS.map(({ id, label }) => ({ id, label })),
  topics: TOPICS.map(({ id, label }) => ({ id, label })),
  totals: {
    docs: docs.length, dated: dated.length, undated: docs.length - dated.length,
    byChannel: Object.fromEntries(CHANNELS.map((c) => [c.id, docs.filter((d) => d.c === c.id).length])),
  },
  monthly: monthly.map((x, k) => ({
    m: months[k], ...x,
    net: x.n ? r1(((x.pos - x.neg) / x.n) * 100) : null,
    negRate: x.n ? r1((x.neg / x.n) * 100) : null,
    kw: [...kwBy[k]].filter(([, e]) => e.n >= 2).sort((a, b) => b[1].n - a[1].n).slice(0, 40).map(([w, e]) => ({ w, n: e.n, neg: e.neg })),
    nSrc: new Set([...srcBy[k].values()].map((e) => e.src)).size,
    sources: [...srcBy[k].values()].sort((a, b) => b.n - a.n).slice(0, 30),
    top: {
      neg: dated.filter((d) => mIndex[d.m] === k && d.s === 'neg').sort((a, b) => (PRI[b.c] ?? 0) - (PRI[a.c] ?? 0) || (b.dt ?? '').localeCompare(a.dt ?? '')).slice(0, 8).map(pick),
      pos: dated.filter((d) => mIndex[d.m] === k && d.s === 'pos').sort((a, b) => (PRI[b.c] ?? 0) - (PRI[a.c] ?? 0) || (b.dt ?? '').localeCompare(a.dt ?? '')).slice(0, 8).map(pick),
    },
  })),
  trend: store.trend ?? null,
  method: {
    source: '구글 뉴스 RSS(검색) · 언론사 공식 RSS · 정책브리핑 보도자료 RSS',
    relevance: '제목·요약에 우체국·우정사업본부 언급 기사만 · 동일 제목 중복 제거',
    sentiment: '평판 사전 매칭(제목 기준) 긍정−부정',
    undated: '게시일 기준 집계 (KST)',
  },
};

await fs.writeFile(OUT, JSON.stringify(out));
console.log(`[reputation] 분석 완료: 문서 ${docs.length}건 (월별 집계 ${dated.length}건)`);
