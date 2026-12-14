// 리뷰 수집: Google Play 리뷰 + App Store 평점 + (키가 있으면) 네이버 블로그·카페·뉴스
// 실행: npm run collect
import fs from 'node:fs/promises';
import path from 'node:path';
import gplay from 'google-play-scraper';
import { INSTITUTIONS, NAVER_TOPICS, MONTHS, MAX_REVIEWS_PER_APP } from './config.mjs';

const RAW = path.resolve('data/raw');
await fs.mkdir(RAW, { recursive: true });
const since = new Date();
since.setMonth(since.getMonth() - (MONTHS - 1));
since.setDate(1);
since.setHours(0, 0, 0, 0);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function playReviews(app) {
  const out = [];
  let token;
  for (let page = 0; page < 80 && out.length < MAX_REVIEWS_PER_APP; page++) {
    const res = await gplay.reviews({
      appId: app.appId, lang: 'ko', country: 'kr',
      sort: gplay.sort.NEWEST, num: 150, paginate: true, nextPaginationToken: token,
    });
    let older = false;
    for (const r of res.data) {
      const d = new Date(r.date);
      if (d < since) { older = true; continue; }
      if (!r.text) continue;
      out.push({ id: r.id, date: d.toISOString(), score: r.score, text: r.text, thumbs: r.thumbsUp || 0, version: r.version || null, replyDate: r.replyDate ? new Date(r.replyDate).toISOString() : null, replyLen: r.replyText ? r.replyText.length : 0 });
    }
    token = res.nextPaginationToken;
    if (!token || older) break;
    await sleep(400);
  }
  return out;
}

async function playMeta(appId) {
  const a = await gplay.app({ appId, lang: 'ko', country: 'kr' });
  return { score: a.score, ratings: a.ratings, title: a.title };
}

async function iosMeta(ids) {
  const url = `https://itunes.apple.com/lookup?id=${ids.join(',')}&country=kr`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`iTunes lookup ${res.status}`);
  const j = await res.json();
  return j.results.map((r) => ({
    id: r.trackId, title: r.trackName, score: r.averageUserRating, ratings: r.userRatingCount,
  }));
}

const stripTags = (s) => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");

async function naverSearch(kind, query) {
  const id = process.env.NAVER_CLIENT_ID;
  const headers = { 'X-Naver-Client-Id': id };
  if (process.env.NAVER_CLIENT_SECRET) headers['X-Naver-Client-Secret'] = process.env.NAVER_CLIENT_SECRET;
  const out = [];
  for (const start of [1, 101]) {
    const url = `https://openapi.naver.com/v1/search/${kind}.json?query=${encodeURIComponent(query)}&display=100&start=${start}&sort=date`;
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Naver ${kind} ${res.status}: ${(await res.text()).slice(0, 120)}`);
    const j = await res.json();
    for (const it of j.items) {
      const date = it.pubDate ? new Date(it.pubDate)
        : it.postdate ? new Date(`${it.postdate.slice(0, 4)}-${it.postdate.slice(4, 6)}-${it.postdate.slice(6, 8)}`)
        : null;
      if (date && date < since) continue;
      out.push({
        id: it.link, date: date ? date.toISOString() : null,
        text: `${stripTags(it.title)} ${stripTags(it.description)}`, link: it.originallink || it.link,
      });
    }
    if (j.items.length < 100) break;
    await sleep(150);
  }
  return out;
}

const result = { collectedAt: new Date().toISOString(), since: since.toISOString(), institutions: [] };

for (const inst of INSTITUTIONS) {
  const entry = { id: inst.id, name: inst.name, apps: [], ios: [], web: [] };
  for (const app of inst.android) {
    try {
      const meta = await playMeta(app.appId);
      const reviews = await playReviews(app);
      entry.apps.push({ ...app, ...meta, title: app.title, reviews });
      console.log(`[play] ${inst.name} ${app.title}: ${reviews.length}건 (평점 ${meta.score?.toFixed(2)})`);
    } catch (e) {
      console.warn(`[play] ${inst.name} ${app.title} 실패: ${e.message}`);
    }
  }
  try {
    entry.ios = await iosMeta(inst.ios);
    console.log(`[ios] ${inst.name}: ${entry.ios.map((x) => `${x.title} ${x.score?.toFixed(2)}`).join(', ')}`);
  } catch (e) {
    console.warn(`[ios] ${inst.name} 실패: ${e.message}`);
  }
  if (process.env.NAVER_CLIENT_ID) {
    for (const [topic, words] of Object.entries(NAVER_TOPICS)) {
      for (const w of words) {
        for (const kind of ['blog', 'cafearticle', 'news']) {
          try {
            const items = await naverSearch(kind, `${inst.query} ${w}`);
            for (const it of items) entry.web.push({ ...it, source: kind, topic });
          } catch (e) {
            console.warn(`[naver] ${inst.name} ${w} ${kind} 실패: ${e.message}`);
          }
        }
      }
    }
    const seen = new Set();
    entry.web = entry.web.filter((x) => (seen.has(x.id) ? false : seen.add(x.id)));
    console.log(`[naver] ${inst.name}: ${entry.web.length}건`);
  }
  result.institutions.push(entry);
}

await fs.writeFile(path.join(RAW, 'reviews.json'), JSON.stringify(result));
console.log('저장: data/raw/reviews.json');
