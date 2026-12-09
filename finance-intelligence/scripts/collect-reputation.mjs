// 우체국 인터넷 평판 원문 수집 — 카카오(다음) 검색 API(블로그·카페·웹문서·동영상) + 정책브리핑 보도자료 RSS
// 결과는 data/reputation-store.json 에 누적(URL 기준 중복 제거)
// 필요 환경변수: KAKAO_REST_API_KEY (developers.kakao.com › 내 애플리케이션 › 앱 키 › REST API 키)
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { CHANNELS, PRESS_FEEDS, QUERIES, RELEVANT, MONTHS } from './reputation-config.mjs';

const STORE = new URL('../data/reputation-store.json', import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const since = new Date(); since.setMonth(since.getMonth() - MONTHS); since.setDate(1);
const sinceStr = since.toISOString().slice(0, 10);

const KEY = process.env.KAKAO_REST_API_KEY;
if (!KEY) {
  console.log('[reputation] KAKAO_REST_API_KEY 없음 → 수집 건너뜀');
  process.exit(0);
}

const strip = (s = '') => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/\s+/g, ' ').trim();
const idOf = (url) => crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);
const kstDate = (iso) => new Date(new Date(iso).getTime() + 9 * 36e5).toISOString().slice(0, 10);
const hostOf = (url = '') => { try { return new URL(url).hostname.replace(/^(www|m)\./, ''); } catch { return '기타'; } };

async function search(api, query, page, size) {
  const url = `https://dapi.kakao.com/v2/search/${api}?query=${encodeURIComponent(query)}&sort=recency&page=${page}&size=${size}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `KakaoAK ${KEY}` } });
    if (res.status === 429) { await sleep(1500 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${api} ${res.status} ${(await res.text()).slice(0, 160)}`);
    return res.json();
  }
  throw new Error(`${api} 429 반복`);
}

let store = { docs: {}, runs: 0 };
try { store = JSON.parse(await fs.readFile(STORE, 'utf8')); } catch { /* 첫 실행 */ }
const before = Object.keys(store.docs).length;
const stat = {};

function keep(ch, { title, desc, url, dt, src, q }) {
  if (!RELEVANT.test(`${title} ${desc}`)) return false;
  if (!dt || dt < sinceStr) return false;
  const id = idOf(url);
  const prev = store.docs[id];
  store.docs[id] = { c: ch, t: title.slice(0, 160), d: desc.slice(0, 240), l: url, dt, fs: prev?.fs ?? today, src, q: [...new Set([...(prev?.q ?? []), q].filter(Boolean))] };
  return true;
}

// 1) 카카오 검색
for (const ch of CHANNELS.filter((c) => c.api)) {
  stat[ch.id] = { calls: 0, kept: 0, errors: 0 };
  for (const q of QUERIES) {
    for (let page = 1; page <= ch.maxPage; page++) {
      let j;
      try { j = await search(ch.api, q, page, ch.size); stat[ch.id].calls++; } catch (e) {
        stat[ch.id].errors++;
        console.warn(`[reputation] ${ch.label} "${q}" 실패: ${e.message}`);
        if (/ 401 | 403 /.test(` ${e.message} `)) { console.error('[reputation] 인증 실패 — KAKAO_REST_API_KEY(REST API 키)를 확인하세요.'); process.exit(1); }
        break;
      }
      let old = false;
      for (const it of j.documents ?? []) {
        const dt = it.datetime ? kstDate(it.datetime) : null;
        if (dt && dt < sinceStr) { old = true; continue; }
        const src = ch.id === 'blog' ? strip(it.blogname) : ch.id === 'cafe' ? strip(it.cafename) : ch.id === 'vclip' ? strip(it.author || hostOf(it.url)) : hostOf(it.url);
        if (keep(ch.id, { title: strip(it.title), desc: strip(it.contents ?? ''), url: it.url, dt, src: src || '기타', q })) stat[ch.id].kept++;
      }
      if (old || j.meta?.is_end) break;
      await sleep(80);
    }
  }
  console.log(`[reputation] ${ch.label}: 호출 ${stat[ch.id].calls} · 관련 문서 ${stat[ch.id].kept} · 오류 ${stat[ch.id].errors}`);
}

// 2) 정책브리핑 보도자료 RSS (우정사업본부·우체국 관련만)
stat.press = { calls: 0, kept: 0, errors: 0 };
for (const feed of PRESS_FEEDS) {
  try {
    const res = await fetch(feed, { headers: { 'User-Agent': 'fin-intelligence-collector' } });
    if (!res.ok) throw new Error(String(res.status));
    stat.press.calls++;
    const xml = await res.text();
    for (const item of xml.split(/<item[\s>]/).slice(1)) {
      const tag = (t) => strip((item.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) ?? [])[1]?.replace(/<!\[CDATA\[|\]\]>/g, '') ?? '');
      const pub = tag('pubDate') || tag('dc:date');
      const d = pub ? new Date(pub) : null;
      if (keep('press', { title: tag('title'), desc: tag('description'), url: tag('link'), dt: d && !Number.isNaN(+d) ? kstDate(d.toISOString()) : null, src: '정책브리핑', q: null })) stat.press.kept++;
    }
  } catch (e) {
    stat.press.errors++;
    console.warn(`[reputation] 보도자료 RSS 건너뜀 (${feed}): ${e.message}`);
  }
}
console.log(`[reputation] 보도자료: 관련 문서 ${stat.press.kept}`);

// 보관 기간(13개월) 밖 문서 정리
const keepFrom = new Date(since); keepFrom.setMonth(keepFrom.getMonth() - 1);
const keepStr = keepFrom.toISOString().slice(0, 10);
for (const [id, d] of Object.entries(store.docs)) if ((d.dt ?? d.fs ?? today) < keepStr) delete store.docs[id];

store.runs = (store.runs ?? 0) + 1;
store.collectedAt = new Date().toISOString();
store.since = sinceStr;
store.source = 'kakao';
store.stat = stat;
delete store.trend;
await fs.writeFile(STORE, JSON.stringify(store));
console.log(`[reputation] 저장: ${Object.keys(store.docs).length}건 (신규 ${Object.keys(store.docs).length - before})`);
