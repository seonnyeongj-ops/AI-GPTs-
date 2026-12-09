// 감성분석 + 집계: data/raw/reviews.json → data/summary.json
// 실행: npm run analyze
import fs from 'node:fs/promises';
import { CATEGORIES, MONTHS } from './config.mjs';
import { termsOf } from './aspects.mjs';

const raw = JSON.parse(await fs.readFile('data/raw/reviews.json', 'utf8'));

// ── 한국어 감성 사전 (어간 부분일치) ─────────────────────────────
const POS = ['좋', '편리', '편하', '편해', '간편', '빠르', '빨라', '빠름', '만족', '최고', '감사', '친절', '유용', '깔끔',
  '쉽', '쉬워', '추천', '굿', '훌륭', '짱', '잘되', '잘 되', '잘돼', '안정', '이득', '저렴', '괜찮', '혜택', '든든', '알차', '유익', '감동'];
const NEG = ['불편', '오류', '에러', '안되', '안 되', '안돼', '안 돼', '느리', '느려', '짜증', '최악', '별로', '문제', '실패', '먹통',
  '튕', '버그', '답답', '복잡', '불만', '끊기', '끊겨', '강제종료', '불가', '화나', '쓰레기', '엉망', '귀찮', '못하', '못 하',
  '지연', '비싸', '손해', '불친절', '차단', '렉', '멈춤', '멈춰', '안 열', '안열', '실망', '후회', '불안', '형편없', '개판', '사기', '안됨', '안 됨'];
const NEGATED = /(좋|편하|편리|괜찮|빠르|쉽|만족)[가-힣]{0,2}지\s?(않|못|안)|(안|못)\s?(좋|편하|괜찮|빠르)/g;

function lexicon(text) {
  const t = text.replace(NEGATED, ' 불편 ');
  let p = 0, n = 0;
  for (const w of POS) if (t.includes(w)) p++;
  for (const w of NEG) if (t.includes(w)) n++;
  const score = p + n === 0 ? 0 : (p - n) / (p + n);
  return { label: score > 0.15 ? 'pos' : score < -0.15 ? 'neg' : 'neu', score };
}
const fromStars = (s) => (s >= 4 ? 'pos' : s <= 2 ? 'neg' : 'neu');

// ── 주제 분류 ─────────────────────────────────────────────
const TOPIC_RE = {
  prod: /예금|적금|금리|대출|이자|청약|특판|파킹|펀드|정기|통장/,
  card: /카드|결제|페이|포인트|캐시백/,
  event: /이벤트|경품|당첨|추첨|쿠폰|프로모션|응모/,
  ins: /보험|보장|실손|보험금|보험료|연금/,
};
function topics(text, base) {
  const s = new Set(base);
  for (const [k, re] of Object.entries(TOPIC_RE)) if (re.test(text)) s.add(k);
  return [...s];
}

// ── 키워드 추출 ───────────────────────────────────────────
const JOSA = /(으로|에서|에게|까지|부터|이라|이고|이나|하고|해서|해요|했어요|합니다|하네요|입니다|이에요|예요|네요|는데|은데|인데|어요|아요|지만|으면|는|은|이|가|을|를|에|도|만|로|의|와|과|요|고|서|게|니|다)$/;
const STOP = new Set(['우체국', '은행', '어플', '진짜', '너무', '그냥', '정말', '계속', '하는', '있는', '이거', '다시', '그리고', '그래서',
  '항상', '자꾸', '그런데', '근데', '이번', '하나', '신한', '우리', '국민', '농협', '하면', '해도', '같아', '같은', '있습니다', '없습니다',
  '좀', '왜', '또', '더', '안', '잘', '못', '것', '수', '때', '분', '이용', '사용', '앱이', '앱을', '생각', '정도', '이제', '많이', '제발',
  '이렇게', '어떻게', '무슨', '모든', '저는', '제가', '내가', '나는', '뱅킹', '하네', '있어', '없어', '해주세요', '바랍니다', '부탁드립니다',
  '앱', '있습', '있음', '다른', '도대체', '자주', '설정', '어제', '이유', '다음', '보면', '하면서', '아니', '아주', '완전', '매우', '언제', '처음', '지금', '오늘', '들어가', '들어가면', '하고', '하니', '하는데', '되는', '되고']);
function tokens(text) {
  const out = new Set();
  for (let w of text.split(/[^가-힣A-Za-z0-9]+/)) {
    if (w.length < 2) continue;
    for (let i = 0; i < 2; i++) w = w.replace(JOSA, '');
    if (w.length < 2 || STOP.has(w) || /^\d+$/.test(w)) continue;
    out.add(w);
  }
  return out;
}

// ── 문서 만들기 ───────────────────────────────────────────
const monthKey = (iso) => iso.slice(0, 7);
const end = new Date(raw.collectedAt);
const monthsList = [];
for (let i = MONTHS - 1; i >= 0; i--) {
  const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
  monthsList.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
}

let agree = 0, agreeN = 0;
const docsByInst = {};
for (const inst of raw.institutions) {
  const docs = [];
  for (const app of inst.apps) {
    for (const r of app.reviews) {
      const lex = lexicon(r.text);
      const label = fromStars(r.score);
      if (label !== 'neu') { agreeN++; if (lex.label === label) agree++; }
      const base = app.kind === 'bank' ? ['app'] : ['card'];
      docs.push({ src: `Google Play · ${app.title}`, kind: 'store', date: r.date, text: r.text, stars: r.score,
        label, cats: topics(r.text, base), thumbs: r.thumbs });
    }
  }
  for (const w of inst.web || []) {
    if (!w.date) continue;
    const lex = lexicon(w.text);
    const srcName = { blog: '네이버 블로그', cafearticle: '네이버 카페', news: '뉴스' }[w.source] || w.source;
    docs.push({ src: srcName, kind: 'web', date: w.date, text: w.text, label: lex.label, cats: topics(w.text, [w.topic]), link: w.link });
  }
  docsByInst[inst.id] = docs.filter((d) => monthsList.includes(monthKey(d.date)));
}

const empty = () => ({ pos: 0, neu: 0, neg: 0, n: 0 });
const add = (b, label) => { b[label]++; b.n++; };
const pct = (b) => (b.n ? { pos: Math.round((b.pos / b.n) * 1000) / 10, neu: Math.round((b.neu / b.n) * 1000) / 10,
  neg: Math.round((b.neg / b.n) * 1000) / 10, net: Math.round(((b.pos - b.neg) / b.n) * 1000) / 10, n: b.n }
  : { pos: 0, neu: 0, neg: 0, net: null, n: 0 });

const catIds = ['all', ...CATEGORIES.map((c) => c.id)];
const institutions = raw.institutions.map((inst) => {
  const docs = docsByInst[inst.id];
  const agg = Object.fromEntries(catIds.map((c) => [c, empty()]));
  const monthly = Object.fromEntries(catIds.map((c) => [c, Object.fromEntries(monthsList.map((m) => [m, empty()]))]));
  const sources = {};
  for (const d of docs) {
    sources[d.src] = (sources[d.src] || 0) + 1;
    const m = monthKey(d.date);
    for (const c of ['all', ...d.cats]) { add(agg[c], d.label); add(monthly[c][m], d.label); }
  }
  return {
    id: inst.id, name: inst.name,
    cats: Object.fromEntries(catIds.map((c) => [c, pct(agg[c])])),
    monthly: Object.fromEntries(catIds.map((c) => [c, monthsList.map((m) => ({ m, ...pct(monthly[c][m]) }))])),
    sources,
    ratings: {
      play: inst.apps.map((a) => ({ title: a.title, score: a.score ? Math.round(a.score * 100) / 100 : null, ratings: a.ratings, kind: a.kind })),
      ios: (inst.ios || []).map((a) => ({ title: a.title, score: a.score ? Math.round(a.score * 100) / 100 : null, ratings: a.ratings })),
    },
  };
});

// 우체국 키워드(분야별) — 부정/긍정 리뷰에서 상대적으로 많이 나오는 단어
function keywords(docs) {
  const cnt = { pos: new Map(), neg: new Map() };
  let nPos = 0, nNeg = 0;
  for (const d of docs) {
    if (d.label === 'neu') continue;
    d.label === 'pos' ? nPos++ : nNeg++;
    for (const t of termsOf(d.text)) cnt[d.label].set(t, (cnt[d.label].get(t) || 0) + 1);
  }
  const pick = (a, b, na, nb) => [...cnt[a].entries()]
    .filter(([w, c]) => c >= 2 && c / Math.max(na, 1) > 1.2 * ((cnt[b].get(w) || 0) / Math.max(nb, 1)))
    .sort((x, y) => y[1] - x[1]).slice(0, 8).map(([w, n]) => ({ w, n }));
  return { pos: pick('pos', 'neg', nPos, nNeg), neg: pick('neg', 'pos', nNeg, nPos) };
}
const postDocs = docsByInst.post;
const postKeywords = Object.fromEntries(catIds.map((c) => [c, keywords(c === 'all' ? postDocs : postDocs.filter((d) => d.cats.includes(c)))]));

// 우체국 리뷰 샘플 (분야별 최근 + 공감 많은 순)
const clip = (s) => (s.length > 160 ? `${s.slice(0, 157)}…` : s).replace(/\s+/g, ' ');
const samples = Object.fromEntries(catIds.map((c) => {
  const pool = (c === 'all' ? postDocs : postDocs.filter((d) => d.cats.includes(c))).filter((d) => d.text.length >= 15);
  const byLabel = (l) => pool.filter((d) => d.label === l).sort((a, b) => (b.thumbs || 0) - (a.thumbs || 0) || b.date.localeCompare(a.date)).slice(0, 4);
  const list = [...byLabel('neg'), ...byLabel('pos'), ...byLabel('neu').slice(0, 2)]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((d) => ({ date: d.date.slice(0, 10), src: d.src, cats: d.cats, text: clip(d.text), label: d.label, stars: d.stars ?? null, link: d.link ?? null }));
  return [c, list];
}));

const summary = {
  generatedAt: new Date().toISOString(),
  collectedAt: raw.collectedAt,
  months: monthsList,
  categories: [{ id: 'all', label: '전체' }, ...CATEGORIES],
  institutions,
  postKeywords,
  samples,
  method: {
    lexiconAgreement: agreeN ? Math.round((agree / agreeN) * 1000) / 10 : null,
    lexiconAgreementN: agreeN,
    hasWeb: raw.institutions.some((i) => (i.web || []).length > 0),
    totalDocs: Object.values(docsByInst).reduce((s, d) => s + d.length, 0),
  },
};
await fs.writeFile('data/summary.json', JSON.stringify(summary, null, 1));
console.log(`문서 ${summary.method.totalDocs}건, 사전-별점 일치율 ${summary.method.lexiconAgreement}% (n=${agreeN})`);
for (const i of institutions) {
  console.log(i.name.padEnd(5), catIds.map((c) => `${c}:${i.cats[c].net ?? '-'}(${i.cats[c].n})`).join('  '));
}
console.log('우체국 부정 키워드(전체):', postKeywords.all.neg.map((k) => `${k.w}${k.n}`).join(', '));
console.log('우체국 긍정 키워드(전체):', postKeywords.all.pos.map((k) => `${k.w}${k.n}`).join(', '));
