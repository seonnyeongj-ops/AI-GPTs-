import type { Metadata } from 'next';
import { ins } from '@/lib/analytics';
import raw from '@/data/app-reviews-raw.json';
// @ts-ignore — 분석 스크립트와 같은 업무영역 사전
import { ASPECTS } from '@/scripts/aspects.mjs';
import AppReviewBI from '@/components/reports/AppReviewBI';

export const metadata: Metadata = { title: '은행 앱 리뷰 분석' };

/** 대표 리뷰: 우체국 부정 리뷰(1~2점) 중 해당 영역만 집중적으로 언급한 글 → 도움돼요 → 최신 순, 영역 간 중복 없이 2건씩 */
function pickQuotes(order: string[]) {
  const R: any = raw; const k = Object.fromEntries((R.cols as string[]).map((c, i) => [c, i]));
  const pool = R.rows.filter((r: any[]) => r[k.inst_id] === 'post' && r[k.score] <= 2 && r[k.text]?.length >= 50)
    .map((r: any[]) => ({ text: r[k.text] as string, stars: r[k.score], date: String(r[k.review_date]).slice(0, 10), thumbs: r[k.thumbs_up] ?? 0, asp: ASPECTS.filter((a: any) => a.re.test(r[k.text])).map((a: any) => a.id) }));
  // 점수: 도움돼요 많고, 구체적(길이)이며, 다른 영역 언급이 적을수록 높음
  const score = (q: any) => Math.log2(1 + q.thumbs) * 2 + Math.min(q.text.length, 240) / 80 - (q.asp.length - 1) * 1.5;
  const used = new Set<string>(); const out: Record<string, { neg: any[] }> = {};
  for (const id of order) {
    const pick = pool.filter((q: any) => q.asp.includes(id) && !used.has(q.text))
      .sort((a: any, b: any) => score(b) - score(a) || b.date.localeCompare(a.date)).slice(0, 2);
    pick.forEach((q: any) => used.add(q.text));
    out[id] = { neg: pick.map(({ asp, ...q }: any) => ({ ...q, text: q.text.length > 220 ? `${q.text.slice(0, 220)}…` : q.text })) };
  }
  return out;
}

export default function Page() {
  const { quotes, swot, ...d } = ins as any;
  const order = [...(d.priorities ?? [])].sort((a: any, b: any) => b.loss - a.loss).map((p: any) => p.id);
  return <div className="fi-page"><AppReviewBI d={{ ...d, quotes: pickQuotes(order) }} /></div>;
}
