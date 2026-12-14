// 실무형 인사이트 분석: data/raw/reviews.json → data/insight.json
// 기법: 속성기반 감성분석(ABSA) · 벤치마크 갭 · 두 비율 z-검정 · 핵심동인 회귀(OLS) · IPA 매트릭스
//       · 시계열 이상탐지(z-score) · 버전 영향 분석 · 응대(답변) 분석 · 속성 동시출현(lift) · What-if 시뮬레이션 · SWOT
import fs from 'node:fs/promises';
import { MONTHS } from './config.mjs';
import { ASPECTS, TERMS, aspectsOf, termsOf } from './aspects.mjs';

const raw = JSON.parse(await fs.readFile('data/raw/reviews.json', 'utf8'));
const r1 = (v) => (v == null || Number.isNaN(v) ? null : Math.round(v * 10) / 10);
const r2 = (v) => (v == null || Number.isNaN(v) ? null : Math.round(v * 100) / 100);
const label = (s) => (s >= 4 ? 'pos' : s <= 2 ? 'neg' : 'neu');

const end = new Date(raw.collectedAt);
const months = [];
for (let i = MONTHS - 1; i >= 0; i--) {
  const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
  months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
}
const lastFull = end.getDate() >= 25 ? months.length - 1 : months.length - 2; // 마지막 완성 월

// ── 문서 구성 ──
const docs = [];
for (const inst of raw.institutions) {
  for (const app of inst.apps) for (const r of app.reviews) {
    const m = r.date.slice(0, 7);
    if (!months.includes(m)) continue;
    docs.push({
      inst: inst.id, app: app.title, kind: app.kind, m, mi: months.indexOf(m), date: r.date, stars: r.score, lab: label(r.score),
      text: r.text, thumbs: r.thumbs || 0, version: r.version || null,
      replied: !!r.replyDate, replyDays: r.replyDate ? (new Date(r.replyDate) - new Date(r.date)) / 864e5 : null,
      aspects: aspectsOf(r.text), terms: termsOf(r.text),
    });
  }
}
const INSTS = raw.institutions.map((i) => ({ id: i.id, name: i.name }));
const BANK_IDS = INSTS.filter((i) => i.id !== 'post').map((i) => i.id);
const byInst = Object.fromEntries(INSTS.map((i) => [i.id, docs.filter((d) => d.inst === i.id)]));
const bankDocs = docs.filter((d) => d.inst !== 'post');

function stat(ds, total) {
  const n = ds.length;
  if (!n) return { n: 0, share: 0, negRate: null, posRate: null, net: null, avgStar: null };
  const neg = ds.filter((d) => d.lab === 'neg').length;
  const pos = ds.filter((d) => d.lab === 'pos').length;
  return {
    n, share: r1((n / total) * 100), negRate: r1((neg / n) * 100), posRate: r1((pos / n) * 100),
    net: r1(((pos - neg) / n) * 100), avgStar: r2(ds.reduce((s, d) => s + d.stars, 0) / n),
  };
}

// 정규분포 CDF (Abramowitz–Stegun)
function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
function ztest(x1, n1, x2, n2) {
  if (!n1 || !n2) return { z: null, p: null };
  const p = (x1 + x2) / (n1 + n2);
  const se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));
  if (!se) return { z: null, p: null };
  const z = (x1 / n1 - x2 / n2) / se;
  return { z: r2(z), p: Math.round(2 * (1 - phi(Math.abs(z))) * 10000) / 10000 };
}

// ── 1. ABSA: 기관 × 업무영역 ──
const absa = {};
for (const inst of INSTS) {
  const ds = byInst[inst.id];
  absa[inst.id] = { overall: stat(ds, ds.length) };
  for (const a of ASPECTS) absa[inst.id][a.id] = stat(ds.filter((d) => d.aspects.includes(a.id)), ds.length);
}
const industry = { overall: stat(bankDocs, bankDocs.length) };
for (const a of ASPECTS) {
  const ds = bankDocs.filter((d) => d.aspects.includes(a.id));
  const s = stat(ds, bankDocs.length);
  const ranked = BANK_IDS.map((id) => ({ id, ...absa[id][a.id] })).filter((x) => x.n >= 30).sort((x, y) => y.avgStar - x.avgStar);
  const post = absa.post[a.id];
  const negTest = ztest(post.n ? Math.round((post.negRate / 100) * post.n) : 0, post.n, ds.filter((d) => d.lab === 'neg').length, ds.length);
  const shareTest = ztest(post.n, byInst.post.length, ds.length, bankDocs.length);
  industry[a.id] = { ...s, best: ranked[0] ? { id: ranked[0].id, avgStar: ranked[0].avgStar } : null, negTest, shareTest };
}

// ── 2. 핵심동인 회귀: 별점 ~ 업무영역 언급(더미) + 기관 고정효과 ──
function ols(rows, y) {
  const k = rows[0].length;
  const XtX = Array.from({ length: k }, () => new Float64Array(k));
  const Xty = new Float64Array(k);
  rows.forEach((x, i) => {
    for (let a = 0; a < k; a++) {
      if (!x[a]) continue;
      Xty[a] += x[a] * y[i];
      for (let b = 0; b < k; b++) XtX[a][b] += x[a] * x[b];
    }
  });
  for (let a = 0; a < k; a++) XtX[a][a] += 1e-6;
  // 역행렬 (Gauss-Jordan)
  const M = XtX.map((row, i) => [...row, ...Array.from({ length: k }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < k; c++) {
    let piv = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    const v = M[c][c];
    for (let j = 0; j < 2 * k; j++) M[c][j] /= v;
    for (let r = 0; r < k; r++) if (r !== c) {
      const f = M[r][c];
      if (f) for (let j = 0; j < 2 * k; j++) M[r][j] -= f * M[c][j];
    }
  }
  const inv = M.map((row) => row.slice(k));
  const beta = inv.map((row) => row.reduce((s, v, j) => s + v * Xty[j], 0));
  const yhat = rows.map((x) => x.reduce((s, v, j) => s + v * beta[j], 0));
  const mean = y.reduce((s, v) => s + v, 0) / y.length;
  const rss = y.reduce((s, v, i) => s + (v - yhat[i]) ** 2, 0);
  const tss = y.reduce((s, v) => s + (v - mean) ** 2, 0);
  const sigma2 = rss / (y.length - k);
  const se = inv.map((row, i) => Math.sqrt(sigma2 * row[i]));
  return { beta, se, r2: 1 - rss / tss, n: y.length };
}
const instDummies = BANK_IDS; // 기준 = 우체국
const X = docs.map((d) => [1, ...ASPECTS.map((a) => (d.aspects.includes(a.id) ? 1 : 0)), ...instDummies.map((id) => (d.inst === id ? 1 : 0))]);
const reg = ols(X, docs.map((d) => d.stars));
const drivers = ASPECTS.map((a, k) => {
  const b = reg.beta[k + 1];
  const se = reg.se[k + 1];
  const t = b / se;
  return { id: a.id, coef: r2(b), se: r2(se), t: r2(t), p: Math.round(2 * (1 - phi(Math.abs(t))) * 10000) / 10000 };
});

// ── 3. IPA (우체국): 관심도 = 언급 비중, 만족도 = 해당 영역 평균 별점 ──
const ipaPts = ASPECTS.map((a) => ({ id: a.id, label: a.label, share: absa.post[a.id].share, star: absa.post[a.id].avgStar, n: absa.post[a.id].n,
  coef: drivers.find((d) => d.id === a.id).coef })).filter((p) => p.n >= 5);
const ipaX = ipaPts.reduce((s, p) => s + p.share, 0) / ipaPts.length;
const ipaY = ipaPts.reduce((s, p) => s + p.star, 0) / ipaPts.length;
ipaPts.forEach((p) => {
  p.quad = p.share >= ipaX ? (p.star < ipaY ? 'fix' : 'keep') : (p.star < ipaY ? 'watch' : 'over');
});

// ── 4. 우선순위 · What-if ──
// 별점 격차 요인분해: 빈도 효과(문제 영역을 업계보다 자주 겪음) + 성과 효과(같은 영역에서 업계보다 낮은 별점)
const priorities = ipaPts.map((p) => {
  const ind = industry[p.id];
  const gap = r2(ind.avgStar - p.star); // +면 우체국이 업계보다 낮음
  const coef = drivers.find((d) => d.id === p.id).coef;
  const mix = -coef * ((p.share - ind.share) / 100); // 별점 손실(점)
  const perf = (p.share / 100) * (ind.avgStar - p.star);
  return { ...p, indStar: ind.avgStar, indShare: ind.share, gap, mix: r2(mix), perf: r2(perf), loss: r2(mix + perf),
    negRate: absa.post[p.id].negRate, indNeg: ind.negRate,
    sig: ind.negTest.p != null && ind.negTest.p < 0.05, p: ind.negTest.p, shareP: ind.shareTest.p,
    owner: ASPECTS.find((a) => a.id === p.id).owner };
}).sort((a, b) => b.loss - a.loss);
const postStar = absa.post.overall.avgStar;
const indStar = industry.overall.avgStar;
const top3 = priorities.filter((p) => p.loss > 0).slice(0, 3);
// What-if: 상위 3개 영역의 빈도·성과를 업계 수준으로 맞추면 평균 별점이 얼마나 오르는지(선형 근사)
const whatIf = { ids: top3.map((p) => p.id), before: postStar, after: r2(Math.min(5, postStar + top3.reduce((s, p) => s + p.loss, 0))), industry: indStar,
  explained: r2(priorities.filter((p) => p.loss > 0).reduce((s, p) => s + p.loss, 0)) };

// ── 5. 시계열: 월별 업무영역 언급 · 이상탐지 ──
const monthly = {};
for (const inst of INSTS) {
  monthly[inst.id] = months.map((m, mi) => {
    const ds = byInst[inst.id].filter((d) => d.mi === mi);
    const s = stat(ds, ds.length || 1);
    const asp = Object.fromEntries(ASPECTS.map((a) => {
      const x = ds.filter((d) => d.aspects.includes(a.id));
      return [a.id, { n: x.length, neg: x.filter((d) => d.lab === 'neg').length }];
    }));
    const termCnt = {};
    for (const d of ds) for (const t of d.terms) termCnt[t] = (termCnt[t] || 0) + 1;
    const termNeg = {};
    for (const d of ds) if (d.lab === 'neg') for (const t of d.terms) termNeg[t] = (termNeg[t] || 0) + 1;
    const terms = Object.entries(termCnt).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([t, n]) => ({ t, n, neg: termNeg[t] || 0 }));
    return { m, n: s.n, net: s.net, negRate: s.negRate, avgStar: s.avgStar, asp, terms };
  });
}
// 이상탐지: 업계 + 우체국, 마지막 완성 월의 영역별 부정 언급 비율이 직전 6개월 대비 z ≥ 2 이거나 2배 이상
function alertsFor(id) {
  const arr = monthly[id];
  const out = [];
  for (const a of ASPECTS) {
    const rate = (k) => (arr[k].n ? (arr[k].asp[a.id].neg / arr[k].n) * 100 : null);
    const cur = rate(lastFull);
    const hist = [];
    for (let k = Math.max(0, lastFull - 6); k < lastFull; k++) if (rate(k) != null) hist.push(rate(k));
    if (cur == null || hist.length < 3) continue;
    const mean = hist.reduce((s, v) => s + v, 0) / hist.length;
    const sd = Math.sqrt(hist.reduce((s, v) => s + (v - mean) ** 2, 0) / hist.length) || 1;
    const z = (cur - mean) / sd;
    if ((z >= 2 || (mean > 0 && cur >= mean * 2)) && arr[lastFull].asp[a.id].neg >= 3) {
      out.push({ id: a.id, label: a.label, cur: r1(cur), mean: r1(mean), z: r2(z), cnt: arr[lastFull].asp[a.id].neg });
    }
  }
  return out.sort((a, b) => b.z - a.z);
}
const alerts = Object.fromEntries(INSTS.map((i) => [i.id, alertsFor(i.id)]));

// ── 6. 버전 영향 (우체국 주력앱) ──
const vmap = {};
for (const d of byInst.post.filter((x) => x.kind === 'bank' && x.version)) (vmap[d.version] ||= []).push(d);
const versions = Object.entries(vmap).filter(([, ds]) => ds.length >= 8).map(([v, ds]) => {
  const s = stat(ds, ds.length);
  const dates = ds.map((d) => d.date).sort();
  const topAsp = ASPECTS.map((a) => ({ label: a.label, n: ds.filter((d) => d.lab === 'neg' && d.aspects.includes(a.id)).length })).sort((a, b) => b.n - a.n)[0];
  return { v, n: s.n, avgStar: s.avgStar, negRate: s.negRate, from: dates[0].slice(0, 10), to: dates.at(-1).slice(0, 10), topIssue: topAsp.n ? topAsp.label : null };
}).sort((a, b) => a.from.localeCompare(b.from));

// ── 7. 응대(개발사 답변) 분석 ──
const response = INSTS.map((i) => {
  const ds = byInst[i.id];
  const neg = ds.filter((d) => d.lab === 'neg');
  const days = ds.filter((d) => d.replied && d.replyDays >= 0).map((d) => d.replyDays).sort((a, b) => a - b);
  return { id: i.id, name: i.name, n: ds.length, rate: r1((ds.filter((d) => d.replied).length / (ds.length || 1)) * 100),
    negRate: r1((neg.filter((d) => d.replied).length / (neg.length || 1)) * 100), medianDays: days.length ? r1(days[Math.floor(days.length / 2)]) : null };
});

// ── 8. 우체국 부정 리뷰 업무영역 동시출현 (lift) ──
const pneg = byInst.post.filter((d) => d.lab === 'neg');
const cnt1 = {};
const cnt2 = {};
for (const d of pneg) {
  for (const a of d.aspects) cnt1[a] = (cnt1[a] || 0) + 1;
  for (let i = 0; i < d.aspects.length; i++) for (let j = i + 1; j < d.aspects.length; j++) {
    const k = [d.aspects[i], d.aspects[j]].sort().join('|');
    cnt2[k] = (cnt2[k] || 0) + 1;
  }
}
const lab = Object.fromEntries(ASPECTS.map((a) => [a.id, a.label]));
const cooc = Object.entries(cnt2).filter(([, n]) => n >= 4).map(([k, n]) => {
  const [a, b] = k.split('|');
  return { a: lab[a], b: lab[b], n, lift: r2((n * pneg.length) / (cnt1[a] * cnt1[b])) };
}).sort((x, y) => y.n - x.n).slice(0, 10);

// ── 9. 업무 용어 비교 (우체국 vs 업계) ──
function termStats(ds) {
  const m = {};
  for (const d of ds) for (const t of d.terms) {
    m[t] ||= { n: 0, neg: 0 };
    m[t].n++;
    if (d.lab === 'neg') m[t].neg++;
  }
  return m;
}
const tPost = termStats(byInst.post);
const tInd = termStats(bankDocs);
const terms = Object.entries(tPost).filter(([, v]) => v.n >= 3).map(([t, v]) => ({
  t, n: v.n, share: r1((v.n / byInst.post.length) * 100), negRate: r1((v.neg / v.n) * 100),
  indShare: r1(((tInd[t]?.n || 0) / bankDocs.length) * 100), indNeg: tInd[t]?.n ? r1((tInd[t].neg / tInd[t].n) * 100) : null,
})).map((x) => ({ ...x, liftShare: x.indShare ? r2(x.share / x.indShare) : null })).sort((a, b) => b.n - a.n);

// ── 10. 대표 리뷰 (근거) ──
const clip = (s) => (s.length > 150 ? `${s.slice(0, 147)}…` : s).replace(/\s+/g, ' ');
const quotes = Object.fromEntries(ASPECTS.map((a) => {
  const ds = byInst.post.filter((d) => d.aspects.includes(a.id) && d.text.length >= 25);
  const pick = (l, k) => ds.filter((d) => d.lab === l).sort((x, y) => y.thumbs - x.thumbs || y.date.localeCompare(x.date)).slice(0, k)
    .map((d) => ({ text: clip(d.text), stars: d.stars, date: d.date.slice(0, 10), thumbs: d.thumbs }));
  return [a.id, { neg: pick('neg', 2), pos: pick('pos', 1) }];
}));

// ── 11. SWOT (데이터 기반 자동 도출) ──
const sig = (id) => industry[id].negTest.p != null && industry[id].negTest.p < 0.05;
const swot = {
  S: ASPECTS.filter((a) => absa.post[a.id].n >= 8 && absa.post[a.id].avgStar > industry[a.id].avgStar)
    .map((a) => ({ id: a.id, label: a.label, text: `평균 별점 ${absa.post[a.id].avgStar} (업계 ${industry[a.id].avgStar})`, sig: sig(a.id) })),
  W: priorities.filter((p) => p.gap > 0.2 && p.n >= 8).slice(0, 5)
    .map((p) => ({ id: p.id, label: p.label, text: `부정률 ${p.negRate}% (업계 ${p.indNeg}%)`, sig: p.sig })),
  O: ASPECTS.filter((a) => industry[a.id].n >= 200 && industry[a.id].net < -20)
    .sort((a, b) => industry[a.id].net - industry[b.id].net).slice(0, 4)
    .map((a) => ({ id: a.id, label: a.label, text: `업계 공통 불만(업계 순감성 ${industry[a.id].net}) — 먼저 해결하면 차별화` })),
  T: [
    ...ASPECTS.filter((a) => {
      const arr = monthly.post;
      const recent = arr.slice(lastFull - 2, lastFull + 1).reduce((s, x) => s + x.asp[a.id].neg, 0);
      const before = arr.slice(lastFull - 5, lastFull - 2).reduce((s, x) => s + x.asp[a.id].neg, 0);
      return recent >= 5 && recent > before * 1.3;
    }).map((a) => ({ id: a.id, label: a.label, text: '최근 3개월 부정 언급이 직전 3개월보다 30% 이상 증가' })),
    ...ASPECTS.filter((a) => industry[a.id].best && industry[a.id].best.avgStar - (absa.post[a.id].avgStar ?? 5) > 1.5 && absa.post[a.id].n >= 8)
      .slice(0, 2).map((a) => ({ id: a.id, label: a.label, text: `${INSTS.find((i) => i.id === industry[a.id].best.id).name} 대비 별점 ${r2(industry[a.id].best.avgStar - absa.post[a.id].avgStar)}점 열위` })),
  ].slice(0, 4),
};

// ── 12. 스토어 평점 ──
const ratings = raw.institutions.map((i) => ({
  id: i.id, name: i.name,
  play: i.apps.find((a) => a.kind === 'bank')?.score ? r2(i.apps.find((a) => a.kind === 'bank').score) : null,
  playN: i.apps.find((a) => a.kind === 'bank')?.ratings ?? null,
  ios: i.ios?.[0]?.score ? r2(i.ios[0].score) : null, iosN: i.ios?.[0]?.ratings ?? null,
}));

const out = {
  collectedAt: raw.collectedAt, months, lastFull, insts: INSTS,
  aspects: ASPECTS.map(({ id, label, owner }) => ({ id, label, owner })),
  absa, industry, drivers, reg: { r2: r2(reg.r2), n: reg.n }, ipa: { pts: ipaPts, x: r1(ipaX), y: r2(ipaY) },
  priorities, whatIf, monthly, alerts, versions, response, cooc, terms, quotes, swot, ratings,
  totals: { docs: docs.length, post: byInst.post.length, industry: bankDocs.length },
};
await fs.writeFile('data/insight.json', JSON.stringify(out));

console.log('문서', docs.length, '회귀 R²', r2(reg.r2));
console.log('우선순위', priorities.slice(0, 8).map((p) => `${p.label}(손실${p.loss}=빈도${p.mix}+성과${p.perf}, 비중${p.share}vs${p.indShare})`).join(' | '));
console.log('What-if', whatIf);
console.log('동인', drivers.sort((a, b) => a.coef - b.coef).map((d) => `${d.id}:${d.coef}`).join(' '));
console.log('SWOT', JSON.stringify(Object.fromEntries(Object.entries(swot).map(([k, v]) => [k, v.map((x) => x.label)]))));
console.log('경보', JSON.stringify(alerts.post), '응대', response.map((r) => `${r.name}:${r.rate}%/${r.medianDays}d`).join(' '));
console.log('버전', versions.map((v) => `${v.v}:${v.avgStar}(${v.n})`).join(' '));
console.log('용어', terms.slice(0, 12).map((t) => `${t.t}${t.n}/x${t.liftShare}`).join(' '));
