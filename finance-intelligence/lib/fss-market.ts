// 은행권 전체(금감원 finlife, 권역 020000) 대비 5대 은행 금리 위치 — 금감원 데이터 분석 화면용
import 'server-only';
import { loadFssRaw } from './fss';

const FIVE: [RegExp, string, string][] = [
  [/국민은행/, 'KB국민', 'kb'], [/신한은행/, '신한', 'shinhan'], [/하나은행/, '하나', 'hana'], [/우리은행/, '우리', 'woori'], [/농협은행/, 'NH농협', 'nh'],
];
const fiveOf = (nm: string) => FIVE.find(([re]) => re.test(nm));
const short = (nm: string) => { const f = fiveOf(nm); return f ? f[1] : nm.replace(/주식회사|\(주\)/g, '').replace(/한국스탠다드차타드은행/, 'SC제일은행').trim(); };
const num = (v: any) => (v == null || v === '' ? null : Number(v));
const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 100) / 100 : null);
const TERMS = [1, 3, 6, 12, 24, 36];

export type BankRate = { name: string; id: string | null; rate: number; base: number | null; spread: number | null; product: string | null };

function savings(set: any) {
  const prod = new Map(set.base.map((b: any) => [`${b.fin_co_no}|${b.fin_prdt_cd}`, b]));
  const byBank = new Map<string, any[]>();
  for (const o of set.opts) {
    if (String(o.save_trm) !== '12') continue;
    const b: any = prod.get(`${o.fin_co_no}|${o.fin_prdt_cd}`); if (!b) continue;
    const arr = byBank.get(b.kor_co_nm) ?? []; arr.push({ o, b }); byBank.set(b.kor_co_nm, arr);
  }
  const banks: BankRate[] = [...byBank].map(([nm, xs]) => {
    const best = xs.filter((x) => num(x.o.intr_rate2) != null).sort((a, b) => num(b.o.intr_rate2)! - num(a.o.intr_rate2)!)[0];
    const spreads = xs.filter((x) => num(x.o.intr_rate2) != null && num(x.o.intr_rate) != null).map((x) => num(x.o.intr_rate2)! - num(x.o.intr_rate)!);
    return { name: short(nm), id: fiveOf(nm)?.[2] ?? null, rate: num(best?.o.intr_rate2) ?? 0, base: Math.max(...xs.map((x) => num(x.o.intr_rate) ?? 0)), spread: avg(spreads), product: best?.b.fin_prdt_nm ?? null };
  }).sort((a, b) => b.rate - a.rate);
  const terms = TERMS.map((t) => {
    const os = set.opts.filter((o: any) => String(o.save_trm) === String(t) && num(o.intr_rate2) != null);
    const isFive = (o: any) => { const b: any = prod.get(`${o.fin_co_no}|${o.fin_prdt_cd}`); return b && fiveOf(b.kor_co_nm); };
    return { t, all: avg(os.map((o: any) => num(o.intr_rate2)!)), five: avg(os.filter(isFive).map((o: any) => num(o.intr_rate2)!)), n: os.length };
  }).filter((x) => x.n > 0);
  return { banks, terms };
}

function loans(set: any, pick: (o: any) => number | null) {
  const prod = new Map(set.base.map((b: any) => [`${b.fin_co_no}|${b.fin_prdt_cd}`, b]));
  const byBank = new Map<string, { rate: number; product: string }[]>();
  for (const o of set.opts) {
    const v = pick(o); if (v == null || Number.isNaN(v) || v <= 0) continue;
    const b: any = prod.get(`${o.fin_co_no}|${o.fin_prdt_cd}`); if (!b) continue;
    const arr = byBank.get(b.kor_co_nm) ?? []; arr.push({ rate: v, product: b.fin_prdt_nm }); byBank.set(b.kor_co_nm, arr);
  }
  const banks: BankRate[] = [...byBank].map(([nm, xs]) => {
    const best = xs.sort((a, b) => a.rate - b.rate)[0];
    return { name: short(nm), id: fiveOf(nm)?.[2] ?? null, rate: best.rate, base: null, spread: null, product: best.product };
  }).sort((a, b) => a.rate - b.rate);
  return { banks, terms: [] as any[] };
}

export async function loadFssMarket() {
  try {
    const raw = await loadFssRaw();
    const set = (t: string) => raw.sets.find((s: any) => s.type === t);
    return {
      ok: true as const, fetchedAt: raw.fetchedAt,
      '정기예금': savings(set('정기예금')),
      '적금': savings(set('적금')),
      // 주담대: 아파트 · 분할상환 최저금리 / 신용대출: 대출금리(A) 평균금리
      '주택담보대출': loans(set('주택담보대출'), (o) => (/아파트$/.test(o.mrtg_type_nm ?? '') && /분할/.test(o.rpay_type_nm ?? '') ? num(o.lend_rate_min) : null)),
      '신용대출': loans(set('신용대출'), (o) => (o.crdt_lend_rate_type === 'A' ? num(o.crdt_grad_avg) : null)),
    };
  } catch (e: any) {
    return { ok: false as const, error: e?.message ?? String(e) };
  }
}
