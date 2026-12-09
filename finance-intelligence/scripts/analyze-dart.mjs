// 공시 분석: data/dart.json + data/raw/reviews.json + data/insight.json → data/dart-insight.json
// 기법: 공시 유형 분류 · 공시 리스크 지수 · 재무비율(ROA/ROE) · 이벤트 스터디(공시 전후 30일 고객 리뷰 반응) · 멀티 스테이크홀더 스코어카드
import fs from 'node:fs/promises';

const dart = JSON.parse(await fs.readFile('data/dart.json', 'utf8'));
const raw = JSON.parse(await fs.readFile('data/raw/reviews.json', 'utf8'));
const ins = JSON.parse(await fs.readFile('data/insight.json', 'utf8'));
const r1 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);
const r2 = (v) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);
const url = (no) => `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${no}`;

// 주요 이벤트 판별 (보고서명 기준)
const MAJOR = [
  { type: 'risk', label: '제재·소송·사고', w: 5, test: (f) => f.cat === 'risk' },
  { type: 'rumor', label: '풍문·보도 해명', w: 3, test: (f) => f.cat === 'rumor' && !/조회공시요구\(풍문또는보도\)$/.test(f.title) },
  { type: 'gov', label: '지배구조 변화', w: 0, test: (f) => /대표이사|임시주주총회|주주총회소집결의|정기주주총회결과|최대주주\s*변경|기업지배구조보고서/.test(f.title) && !/의결권/.test(f.title) },
  { type: 'return', label: '주주환원·밸류업', w: 0, test: (f) => /자기주식(취득|소각)\s*결정|자기주식취득결정|주식소각결정|현금ㆍ?현물배당결정|기업가치제고계획/.test(f.title.replace(/\s/g, '')) },
  { type: 'esg', label: 'ESG 공시', w: 0, test: (f) => f.cat === 'esg' },
];

const months = ins.months;
const reviewsBy = Object.fromEntries(raw.institutions.map((i) => [i.id, i.apps.flatMap((a) => a.reviews)]));

function window(id, date, before) {
  const t = new Date(date).getTime();
  const lo = before ? t - 30 * 864e5 : t + 864e5;
  const hi = before ? t - 864e5 : t + 31 * 864e5;
  const ds = (reviewsBy[id] || []).filter((r) => { const x = new Date(r.date).getTime(); return x >= lo && x <= hi; });
  const n = ds.length;
  const neg = ds.filter((r) => r.score <= 2).length;
  return { n, negRate: n ? (neg / n) * 100 : null, avgStar: n ? ds.reduce((s, r) => s + r.score, 0) / n : null };
}

const groups = dart.groups.map((g) => {
  const fl = g.filings.filter((f) => months.includes(f.date.slice(0, 7)));
  const byCat = {};
  for (const f of fl) byCat[f.cat] = (byCat[f.cat] || 0) + 1;
  const monthly = months.map((m) => {
    const ms = fl.filter((f) => f.date.startsWith(m));
    const c = {};
    for (const f of ms) c[f.cat] = (c[f.cat] || 0) + 1;
    return { m, n: ms.length, cats: c, events: ms.flatMap((f) => MAJOR.filter((x) => x.test(f)).map((x) => x.type)) };
  });
  const events = fl.flatMap((f) => MAJOR.filter((x) => x.test(f)).map((x) => ({ type: x.type, label: x.label, date: f.date, title: f.title, corp: f.corp, url: url(f.no) })));
  // 이벤트 스터디: 리스크·해명·지배구조 이벤트 전후 30일 리뷰 부정률
  // 플라시보 검정: 같은 기관의 평상시(7일 간격 모든 시점) 전후 30일 변화 분포와 비교해 z 산출
  const placebo = [];
  const t0 = new Date(`${months[0]}-01`).getTime() + 31 * 864e5;
  const t1 = new Date(dart.collectedAt).getTime() - 31 * 864e5;
  for (let t = t0; t <= t1; t += 7 * 864e5) {
    const d = new Date(t).toISOString();
    const b = window(g.id, d, true); const a = window(g.id, d, false);
    if (b.n >= 20 && a.n >= 20) placebo.push(a.negRate - b.negRate);
  }
  const pm = placebo.reduce((s, v) => s + v, 0) / (placebo.length || 1);
  const psd = Math.sqrt(placebo.reduce((s, v) => s + (v - pm) ** 2, 0) / (placebo.length || 1)) || 1;
  const seen = new Set();
  const study = events.filter((e) => ['risk', 'rumor', 'gov'].includes(e.type))
    .filter((e) => { const k = e.date + e.type; if (seen.has(k)) return false; seen.add(k); return true; })
    .map((e) => {
      const b = window(g.id, e.date, true);
      const a = window(g.id, e.date, false);
      const delta = b.negRate != null && a.negRate != null ? a.negRate - b.negRate : null;
      return { ...e, before: r1(b.negRate), after: r1(a.negRate), nB: b.n, nA: a.n, delta: r1(delta), z: delta != null ? r2((delta - pm) / psd) : null };
    }).filter((s) => s.nB >= 20 && s.nA >= 20);
  const placeboStat = { n: placebo.length, mean: r1(pm), sd: r1(psd) };
  const corrections = fl.filter((f) => f.correction).length;
  const riskIndex = MAJOR.reduce((s, x) => s + x.w * events.filter((e) => e.type === x.type).length, 0) + Math.round((corrections / Math.max(fl.length, 1)) * 100) / 10;
  const finY = g.fin.find((f) => f.reprt === '11011');
  const finQ = g.fin.find((f) => f.reprt === '11014');
  const roa = finQ?.netIncome && finQ?.assets ? (finQ.netIncome * (4 / 3)) / finQ.assets * 100 : finY ? (finY.netIncome / finY.assets) * 100 : null;
  const roe = finQ?.netIncome && finQ?.equity ? (finQ.netIncome * (4 / 3)) / finQ.equity * 100 : finY ? (finY.netIncome / finY.equity) * 100 : null;
  return {
    id: g.id, name: g.name, holding: g.holding, bank: g.bank, total: fl.length, byCat, monthly, corrections,
    correctionRate: r1((corrections / Math.max(fl.length, 1)) * 100),
    events: events.sort((a, b) => b.date.localeCompare(a.date)),
    eventCounts: Object.fromEntries(MAJOR.map((x) => [x.type, events.filter((e) => e.type === x.type).length])),
    riskIndex: r1(riskIndex), study, placebo: placeboStat,
    fin: {
      assets: finQ?.assets ?? finY?.assets, equity: finQ?.equity ?? finY?.equity,
      netIncomeY: finY?.netIncome ?? null, netIncomeQ: finQ?.netIncome ?? null, roa: r2(roa), roe: r2(roe),
      assetGrowth: finQ?.assets && finY?.assets ? r1(((finQ.assets - finY.assets) / finY.assets) * 100) : null,
      basis: finQ ? `${finQ.year}년 3분기 누적(연환산)` : `${finY?.year}년 연간`,
    },
    recent: fl.filter((f) => !['issuance', 'ownership'].includes(f.cat)).slice(0, 40).map((f) => ({ date: f.date, title: f.title, cat: f.cat, corp: f.corp, url: url(f.no) })),
  };
});

// 멀티 스테이크홀더 스코어카드: 고객(리뷰) · 투자자(재무·주주환원) · 감독/평판(공시 리스크)
const scorecard = ins.insts.map((i) => {
  const g = groups.find((x) => x.id === i.id);
  const c = ins.absa[i.id].overall;
  return {
    id: i.id, name: i.name, customerStar: c.avgStar, customerNeg: c.negRate,
    roa: g?.fin.roa ?? null, roe: g?.fin.roe ?? null, returnEvents: g?.eventCounts.return ?? null,
    riskIndex: g?.riskIndex ?? null, riskEvents: g ? g.eventCounts.risk + g.eventCounts.rumor : null, disclosures: g?.total ?? null,
  };
});
// 순위(1=가장 좋음) — 공시 대상 아닌 기관은 해당 지표 제외
const rank = (key, higherBetter) => {
  const vals = scorecard.filter((s) => s[key] != null).sort((a, b) => (higherBetter ? b[key] - a[key] : a[key] - b[key]));
  vals.forEach((s, k) => { s[`${key}Rank`] = k + 1; });
};
rank('customerStar', true); rank('roa', true); rank('returnEvents', true); rank('riskIndex', false);

const out = {
  collectedAt: dart.collectedAt, months, cats: dart.cats, groups, scorecard,
  majorTypes: MAJOR.map(({ type, label, w }) => ({ type, label, w })),
  totals: { filings: groups.reduce((s, g) => s + g.total, 0) },
};
await fs.writeFile('data/dart-insight.json', JSON.stringify(out));
console.log('공시', out.totals.filings);
for (const g of groups) console.log(g.name, 'risk지수', g.riskIndex, JSON.stringify(g.eventCounts), 'ROA', g.fin.roa, 'ROE', g.fin.roe, '정정', g.correctionRate, '플라시보', JSON.stringify(g.placebo), '스터디', g.study.map((s) => `${s.date}:${s.type}:${s.delta}(z${s.z})`).join(' '));
