// 우체국 인터넷 평판 원문 수집 — 네이버 검색 API (뉴스·블로그·카페·지식iN) + 데이터랩 검색어 트렌드
// 결과는 data/reputation-store.json 에 누적(링크 기준 중복 제거). 날짜가 없는 카페·지식iN 글은 최초 수집일로 기록
// 필요 환경변수: NAVER_CLIENT_ID, NAVER_CLIENT_SECRET
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { CHANNELS, QUERIES, RELEVANT, MONTHS, MAX_START } from './reputation-config.mjs';

const STORE = new URL('../data/reputation-store.json', import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const since = new Date(); since.setMonth(since.getMonth() - MONTHS); since.setDate(1);
const sinceStr = since.toISOString().slice(0, 10);

if (!process.env.NAVER_CLIENT_ID) {
  console.log('[reputation] NAVER_CLIENT_ID 없음 → 수집 건너뜀');
  process.exit(0);
}
const headers = { 'X-Naver-Client-Id': process.env.NAVER_CLIENT_ID };
if (process.env.NAVER_CLIENT_SECRET) headers['X-Naver-Client-Secret'] = process.env.NAVER_CLIENT_SECRET;

const strip = (s = '') => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const idOf = (link) => crypto.createHash('sha1').update(link).digest('hex').slice(0, 16);

// 언론사 도메인 → 매체명 (없으면 도메인)
const PRESS = {
  'yna.co.kr': '연합뉴스', 'newsis.com': '뉴시스', 'news1.kr': '뉴스1', 'chosun.com': '조선일보', 'joongang.co.kr': '중앙일보', 'donga.com': '동아일보',
  'hani.co.kr': '한겨레', 'khan.co.kr': '경향신문', 'hankyung.com': '한국경제', 'mk.co.kr': '매일경제', 'sedaily.com': '서울경제', 'edaily.co.kr': '이데일리',
  'mt.co.kr': '머니투데이', 'fnnews.com': '파이낸셜뉴스', 'asiae.co.kr': '아시아경제', 'heraldcorp.com': '헤럴드경제', 'etnews.com': '전자신문', 'zdnet.co.kr': '지디넷코리아',
  'kbs.co.kr': 'KBS', 'imbc.com': 'MBC', 'sbs.co.kr': 'SBS', 'ytn.co.kr': 'YTN', 'jtbc.co.kr': 'JTBC', 'mbn.co.kr': 'MBN', 'newspim.com': '뉴스핌',
  'ajunews.com': '아주경제', 'nocutnews.co.kr': '노컷뉴스', 'kmib.co.kr': '국민일보', 'segye.com': '세계일보', 'seoul.co.kr': '서울신문', 'hankookilbo.com': '한국일보',
  'munhwa.com': '문화일보', 'inews24.com': '아이뉴스24', 'dt.co.kr': '디지털타임스', 'bizwatch.co.kr': '비즈니스워치', 'thebell.co.kr': '더벨', 'ddaily.co.kr': '디지털데일리',
  'businesspost.co.kr': '비즈니스포스트', 'ebn.co.kr': 'EBN', 'newdaily.co.kr': '뉴데일리', 'dailian.co.kr': '데일리안', 'mediapen.com': '미디어펜', 'korea.kr': '정책브리핑',
};
const pressOf = (url = '') => {
  try {
    const h = new URL(url).hostname.replace(/^(www|m|news|biz|view|n)\./, '');
    const k = Object.keys(PRESS).find((d) => h === d || h.endsWith(`.${d}`));
    return k ? PRESS[k] : h;
  } catch { return '기타'; }
};

async function search(api, query, start) {
  const url = `https://openapi.naver.com/v1/search/${api}.json?query=${encodeURIComponent(query)}&display=100&start=${start}&sort=date`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers });
    if (res.status === 429) { await sleep(1500 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${api} ${res.status} ${(await res.text()).slice(0, 160)}`);
    return res.json();
  }
  throw new Error(`${api} 429 반복`);
}

let store = { docs: {}, runs: 0 };
try { store = JSON.parse(await fs.readFile(STORE, 'utf8')); } catch { /* 첫 실행 */ }
const firstRun = !store.runs;
const before = Object.keys(store.docs).length;
const stat = {};

for (const ch of CHANNELS) {
  stat[ch.id] = { calls: 0, kept: 0, errors: 0 };
  for (const q of QUERIES) {
    for (let start = 1; start <= MAX_START; start += 100) {
      let j;
      try { j = await search(ch.api, q, start); stat[ch.id].calls++; } catch (e) {
        stat[ch.id].errors++;
        console.warn(`[reputation] ${ch.label} "${q}" 실패: ${e.message}`);
        if (/024|401|403/.test(e.message)) { console.error('[reputation] 인증 실패 — 네이버 개발자센터 앱의 "검색" API 사용 설정을 확인하세요.'); process.exit(1); }
        break;
      }
      let old = false;
      for (const it of j.items ?? []) {
        const title = strip(it.title); const desc = strip(it.description);
        if (!RELEVANT.test(`${title} ${desc}`)) continue;
        const dt = it.pubDate ? new Date(it.pubDate).toISOString().slice(0, 10)
          : it.postdate ? `${it.postdate.slice(0, 4)}-${it.postdate.slice(4, 6)}-${it.postdate.slice(6, 8)}` : null;
        if (dt && dt < sinceStr) { old = true; continue; }
        const link = it.originallink || it.link;
        const id = idOf(it.link);
        const prev = store.docs[id];
        store.docs[id] = {
          c: ch.id, t: title.slice(0, 160), d: desc.slice(0, 240), l: link,
          dt: dt ?? prev?.dt ?? null,
          // 날짜 없는 카페·지식iN: 최초 수집일 (첫 실행분은 게시 시점을 알 수 없어 월별 추이에서 제외)
          fs: prev?.fs ?? (firstRun ? null : today),
          src: ch.id === 'news' ? pressOf(it.originallink || it.link) : ch.id === 'blog' ? strip(it.bloggername) : ch.id === 'cafe' ? strip(it.cafename) : '지식iN',
          q: [...new Set([...(prev?.q ?? []), q])],
        };
        stat[ch.id].kept++;
      }
      if (old || (j.items ?? []).length < 100 || start + 100 > (j.total ?? 0)) break;
      await sleep(120);
    }
  }
  console.log(`[reputation] ${ch.label}: 호출 ${stat[ch.id].calls} · 관련 문서 ${stat[ch.id].kept} · 오류 ${stat[ch.id].errors}`);
}

// 데이터랩 검색어 트렌드 (월간, 우체국 vs 5대 은행) — 앱에 데이터랩 권한이 없으면 건너뜀
try {
  const end = new Date(); const startD = new Date(since);
  const body = {
    startDate: startD.toISOString().slice(0, 10), endDate: end.toISOString().slice(0, 10), timeUnit: 'month',
    keywordGroups: [
      { groupName: '우체국', keywords: ['우체국', '우체국금융', '우체국예금', '우체국보험'] },
      { groupName: 'KB국민', keywords: ['국민은행', 'KB국민은행'] },
      { groupName: '신한', keywords: ['신한은행'] },
      { groupName: '하나', keywords: ['하나은행'] },
      { groupName: '우리', keywords: ['우리은행'] },
    ],
  };
  const res = await fetch('https://openapi.naver.com/v1/datalab/search', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 120)}`);
  const j = await res.json();
  store.trend = { fetchedAt: new Date().toISOString(), unit: 'month', groups: j.results.map((r) => ({ name: r.title, data: r.data.map((d) => ({ m: d.period.slice(0, 7), v: d.ratio })) })) };
  console.log('[reputation] 데이터랩 검색어 트렌드 수집');
} catch (e) {
  console.warn(`[reputation] 데이터랩 건너뜀: ${e.message}`);
}

// 보관 기간(13개월) 밖 문서 정리
const keepFrom = new Date(since); keepFrom.setMonth(keepFrom.getMonth() - 1);
const keepStr = keepFrom.toISOString().slice(0, 10);
for (const [id, d] of Object.entries(store.docs)) if ((d.dt ?? d.fs ?? today) < keepStr) delete store.docs[id];

store.runs = (store.runs ?? 0) + 1;
store.collectedAt = new Date().toISOString();
store.since = sinceStr;
store.stat = stat;
await fs.writeFile(STORE, JSON.stringify(store));
console.log(`[reputation] 저장: ${Object.keys(store.docs).length}건 (신규 ${Object.keys(store.docs).length - before})`);
