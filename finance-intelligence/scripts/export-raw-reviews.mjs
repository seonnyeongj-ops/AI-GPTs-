// 앱 리뷰 원천 데이터 → data/app-reviews-raw.json (저장소에 커밋, CSV 내보내기용)
// 입력: data/raw/reviews.json (collect.mjs). 작성자 이름·프로필 등 개인 식별 정보는 수집 단계에서 이미 제외됨
import fs from 'node:fs/promises';

const IN = new URL('../data/raw/reviews.json', import.meta.url);
const OUT = new URL('../data/app-reviews-raw.json', import.meta.url);
const raw = JSON.parse(await fs.readFile(IN, 'utf8'));

const apps = [];
const cols = ['inst_id', 'app_id', 'review_id', 'review_date', 'score', 'text', 'thumbs_up', 'app_version', 'reply_date', 'reply_length'];
const rows = [];
for (const inst of raw.institutions) {
  for (const a of inst.apps) {
    apps.push({ inst_id: inst.id, inst: inst.name, platform: 'android', app_id: a.appId, title: a.title, kind: a.kind ?? null, rating: a.score ?? null, ratings: a.ratings ?? null });
    for (const r of a.reviews) rows.push([inst.id, a.appId, r.id, r.date, r.score, r.text, r.thumbs ?? 0, r.version ?? null, r.replyDate ?? null, r.replyLen ?? 0]);
  }
  for (const a of inst.ios) {
    apps.push({ inst_id: inst.id, inst: inst.name, platform: 'ios', app_id: String(a.id), title: a.title, kind: null, rating: a.score ?? null, ratings: a.ratings ?? null });
  }
}
rows.sort((x, y) => String(y[3]).localeCompare(String(x[3])));
await fs.writeFile(OUT, JSON.stringify({ collectedAt: raw.collectedAt, since: raw.since, apps, cols, rows }));
console.log(`[raw] 앱 ${apps.length}개 · 리뷰 ${rows.length}건 → data/app-reviews-raw.json`);
