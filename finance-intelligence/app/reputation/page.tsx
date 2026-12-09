import type { Metadata } from 'next';
import { ins, dart } from '@/lib/analytics';
import { loadFss } from '@/lib/fss';
import MonthlyReport from '@/components/reports/MonthlyReport';

export const preferredRegion = 'icn1';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '우체국 평판 분석' };

// insight.json → 월간 리포트 화면 데이터
function toReport() {
  const allTopics = ins.aspects.map(({ id, label }: any) => ({ id, label }));
  const negTotal = (id: string) => ins.insts.reduce((s: number, i: any) => s + ins.monthly[i.id].reduce((t: number, x: any) => t + x.asp[id].neg, 0), 0);
  const topics = [...allTopics].sort((a: any, b: any) => negTotal(b.id) - negTotal(a.id)).slice(0, 9);
  const insts = ins.insts.map((i: any) => ({
    id: i.id, name: i.name,
    monthly: ins.monthly[i.id].map((x: any) => ({
      m: x.m, n: x.n, net: x.net, neg: Math.round(((x.negRate ?? 0) * x.n) / 100),
      kw: x.terms.map((t: any) => ({ w: t.t, n: t.n })),
      kwNeg: x.terms.filter((t: any) => t.neg / t.n >= 0.5).map((t: any) => ({ w: t.t, n: t.neg })),
      topics: Object.fromEntries(allTopics.map((t: any) => [t.id, x.asp[t.id].neg])),
    })),
  }));
  return { collectedAt: ins.collectedAt, months: ins.months, topics, allTopics, insts };
}

export default async function Page() {
  const fss = await loadFss();
  const disc = { months: dart.months, groups: dart.groups.map((g: any) => ({ id: g.id, name: g.name, monthly: g.monthly, recent: g.recent, events: g.events })) };
  return <div className="fi-page fi-embed"><MonthlyReport data={toReport()} fss={fss} dart={disc} /></div>;
}
