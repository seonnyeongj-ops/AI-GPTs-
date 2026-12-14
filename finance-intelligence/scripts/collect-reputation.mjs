// 우체국 인터넷 평판 원문 수집 — 구글 뉴스 RSS(검색, 정책브리핑 site:korea.kr 포함) + 언론사 공식 RSS
// 결과는 data/reputation-store.json 에 누적 (기사 제목 기준 중복 제거). API 키 불필요.
// 첫 실행(또는 --backfill): 최근 12개월을 반월 단위로 검색해 채움 / 이후: 최근 3일만 검색
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { GNEWS, MEDIA_FEEDS, PRESS_QUERIES, PRESS_EXCLUDE, QUERIES, RELEVANT, MONTHS } from './reputation-config.mjs';

const STORE = new URL('../data/reputation-store.json', import.meta.url);
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; fin-intelligence-rss/1.0)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const since = new Date(); since.setMonth(since.getMonth() - MONTHS); since.setDate(1);
const sinceStr = since.toISOString().slice(0, 10);

const strip = (s = '') => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/\s+/g, ' ').trim();
const norm = (t) => t.replace(/\[[^\]]*\]|\([^)]*\)/g, '').replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase();
const idOf = (title) => crypto.createHash('sha1').update(norm(title)).digest('hex').slice(0, 16);
const kstDate = (d) => new Date(d.getTime() + 9 * 36e5).toISOString().slice(0, 10);
const ymd = (d) => d.toISOString().slice(0, 10);

function items(xml) {
  return xml.split(/<item[\s>]/).slice(1).map((item) => {
    const tag = (t) => strip((item.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) ?? [])[1] ?? '');
    const pub = tag('pubDate') || tag('dc:date');
    const d = pub ? new Date(pub) : null;
    return { title: tag('title'), desc: tag('description'), link: tag('link'), source: tag('source'), dt: d && !Number.isNaN(+d) ? kstDate(d) : null };
  });
}

async function get(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: UA });
    if (res.status === 429 || res.status === 503) { await sleep(4000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(String(res.status));
    return res.text();
  }
  throw new Error('429 반복');
}

let store = { docs: {}, runs: 0 };
try { store = JSON.parse(await fs.readFile(STORE, 'utf8')); } catch { /* 첫 실행 */ }
if (store.source !== 'rss') store = { docs: {}, runs: 0 };   // 이전 소스(카카오 등) 데이터는 폐기
const before = Object.keys(store.docs).length;
const backfill = process.argv.includes('--backfill') || before === 0;
const stat = { news: { calls: 0, kept: 0, errors: 0 }, media: { calls: 0, kept: 0, errors: 0 }, press: { calls: 0, kept: 0, errors: 0 } };

function keep(ch, { title, desc, link, dt, src, q }) {
  if (!title || !RELEVANT.test(`${title} ${desc}`)) return false;
  if (!dt || dt < sinceStr || dt > today) return false;
  const id = idOf(title);
  const prev = store.docs[id];
  // 같은 기사가 여러 경로로 들어오면 언론사 직링크(media) > 보도자료 > 구글 뉴스 순으로 링크를 유지
  const rank = { media: 3, press: 2, news: 1 };
  const win = !prev || rank[ch] > rank[prev.c];
  store.docs[id] = {
    c: win ? ch : prev.c, t: (win ? title : prev.t).slice(0, 160), d: (win && desc ? desc : prev?.d ?? '').slice(0, 240),
    l: win ? link : prev.l, dt: prev?.dt && prev.dt < dt ? prev.dt : dt, fs: prev?.fs ?? today, src: win ? src : prev.src,
    q: [...new Set([...(prev?.q ?? []), q].filter(Boolean))],
  };
  return !prev;
}

// 1) 구글 뉴스 RSS 검색 (뉴스 기사 + 정책브리핑 site:korea.kr)
const windowsFor = (full) => {
  if (!full) return ['when:3d'];
  const w = [];
  for (let d = new Date(since); d < new Date(); d.setMonth(d.getMonth() + 1)) {
    const y = d.getFullYear(), m = d.getMonth();
    const a = new Date(Date.UTC(y, m, 1)), mid = new Date(Date.UTC(y, m, 16)), z = new Date(Date.UTC(y, m + 1, 1));
    w.push(`after:${ymd(new Date(+a - 864e5))} before:${ymd(mid)}`, `after:${ymd(new Date(+mid - 864e5))} before:${ymd(z)}`);
  }
  return w;
};
const pressBackfill = backfill || !Object.values(store.docs).some((d) => d.c === 'press');
const jobs = [
  ...QUERIES.map((q) => ({ ch: 'news', q, windows: windowsFor(backfill) })),
  ...PRESS_QUERIES.map((q) => ({ ch: 'press', q, windows: windowsFor(pressBackfill) })),
];
console.log(`[reputation] 구글 뉴스 검색: 뉴스 ${QUERIES.length}개 · 보도자료 ${PRESS_QUERIES.length}개 검색어${backfill ? ' (백필)' : pressBackfill ? ' (보도자료 백필)' : ''}`);
for (const { ch, q, windows } of jobs) {
  for (const w of windows) {
    const url = `${GNEWS}?q=${encodeURIComponent(`${q} ${w}`)}&hl=ko&gl=KR&ceid=KR:ko`;
    try {
      const xml = await get(url); stat[ch].calls++;
      for (const it of items(xml)) {
        const src = it.source || '기타';
        const title = it.title.endsWith(` - ${src}`) ? it.title.slice(0, -(src.length + 3)) : it.title;
        if (ch === 'press' && PRESS_EXCLUDE.test(title)) continue;
        if (keep(ch, { title, desc: '', link: it.link, dt: it.dt, src: ch === 'press' ? '정책브리핑' : src, q: ch === 'press' ? null : q })) stat[ch].kept++;
      }
    } catch (e) { stat[ch].errors++; console.warn(`[reputation] 검색 "${q} ${w}" 실패: ${e.message}`); }
    await sleep(windows.length > 1 ? 700 : 400);
  }
}
console.log(`[reputation] 뉴스 기사: 호출 ${stat.news.calls} · 신규 ${stat.news.kept} · 오류 ${stat.news.errors}`);
console.log(`[reputation] 보도자료: 호출 ${stat.press.calls} · 신규 ${stat.press.kept} · 오류 ${stat.press.errors}`);

// 2) 언론사 공식 RSS (실패해도 계속)
for (const [name, feed] of MEDIA_FEEDS) {
  try {
    const xml = await get(feed); stat.media.calls++;
    for (const it of items(xml)) if (keep('media', { title: it.title, desc: it.desc, link: it.link, dt: it.dt, src: name, q: null })) stat.media.kept++;
  } catch (e) { stat.media.errors++; console.warn(`[reputation] RSS 건너뜀 (${name} ${feed}): ${e.message}`); }
}
console.log(`[reputation] 언론사 RSS: 신규 ${stat.media.kept} · 오류 ${stat.media.errors}`);

// 보관 기간(13개월) 밖 문서 정리
const keepFrom = new Date(since); keepFrom.setMonth(keepFrom.getMonth() - 1);
const keepStr = keepFrom.toISOString().slice(0, 10);
for (const [id, d] of Object.entries(store.docs)) if ((d.dt ?? d.fs ?? today) < keepStr) delete store.docs[id];

if (stat.news.calls === 0 && stat.media.calls === 0 && stat.press.calls === 0) {
  console.error('[reputation] 모든 소스 접속 실패 — 저장하지 않음'); process.exit(1);
}
store.runs = (store.runs ?? 0) + 1;
store.collectedAt = new Date().toISOString();
store.since = sinceStr;
store.source = 'rss';
store.stat = stat;
await fs.writeFile(STORE, JSON.stringify(store));
console.log(`[reputation] 저장: ${Object.keys(store.docs).length}건 (신규 ${Object.keys(store.docs).length - before})`);
