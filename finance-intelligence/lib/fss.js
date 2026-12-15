// 금융감독원 금융상품통합비교공시 Open API (finlife.fss.or.kr)
// 서버에서만 실행. 키는 Vercel 환경변수 FSS_API_KEY.
import 'server-only';

const BASE = 'https://finlife.fss.or.kr/finlifeapi';
const BANKS = [
  { id: 'kb', name: 'KB국민', match: /국민은행/ },
  { id: 'shinhan', name: '신한', match: /신한은행/ },
  { id: 'hana', name: '하나', match: /하나은행/ },
  { id: 'woori', name: '우리', match: /우리은행/ },
  { id: 'nh', name: 'NH농협', match: /농협은행/ },
];
const bankOf = (nm) => BANKS.find((b) => b.match.test(nm || ''));

async function fetchAll(api, group) {
  const key = process.env.FSS_API_KEY;
  if (!key) throw new Error('FSS_API_KEY 환경변수가 없습니다');
  const base = [];
  const opts = [];
  for (let page = 1; page <= 10; page++) {
    const url = `${BASE}/${api}.json?auth=${key}&topFinGrpNo=${group}&pageNo=${page}`;
    const res = await fetch(url, { next: { revalidate: 21600 }, signal: AbortSignal.timeout(9000) });
    if (!res.ok) throw new Error(`${api} HTTP ${res.status}`);
    const j = await res.json();
    const r = j.result || {};
    if (r.err_cd && r.err_cd !== '000') throw new Error(`${api} ${r.err_cd} ${r.err_msg}`);
    base.push(...(r.baseList || []));
    opts.push(...(r.optionList || []));
    if (!r.max_page_no || page >= Number(r.max_page_no)) break;
  }
  return { base, opts };
}

const num = (v) => (v == null || v === '' ? null : Number(v));
const yyyymm = (s) => (s ? `${String(s).slice(0, 4)}-${String(s).slice(4, 6)}` : null);

function rateTable(data) {
  // 은행별: 상품 수, 12개월 기본금리 최고·평균, 우대 포함 최고금리
  const rows = BANKS.map((b) => {
    const prods = data.base.filter((p) => bankOf(p.kor_co_nm)?.id === b.id);
    const codes = new Set(prods.map((p) => p.fin_prdt_cd));
    const o12 = data.opts.filter((o) => codes.has(o.fin_prdt_cd) && String(o.save_trm) === '12');
    const base = o12.map((o) => num(o.intr_rate)).filter((v) => v != null);
    const max = o12.map((o) => num(o.intr_rate2)).filter((v) => v != null);
    const best = o12.slice().sort((a, b2) => (num(b2.intr_rate2) ?? 0) - (num(a.intr_rate2) ?? 0))[0];
    return {
      id: b.id, name: b.name, products: prods.length,
      baseMax: base.length ? Math.max(...base) : null,
      baseAvg: base.length ? Math.round((base.reduce((s, v) => s + v, 0) / base.length) * 100) / 100 : null,
      prefMax: max.length ? Math.max(...max) : null,
      bestName: best ? prods.find((p) => p.fin_prdt_cd === best.fin_prdt_cd)?.fin_prdt_nm : null,
    };
  });
  const allBanks12 = data.opts.filter((o) => String(o.save_trm) === '12').map((o) => num(o.intr_rate2)).filter((v) => v != null);
  return { rows, marketAvgPref: allBanks12.length ? Math.round((allBanks12.reduce((s, v) => s + v, 0) / allBanks12.length) * 100) / 100 : null, marketN: allBanks12.length };
}

// 상품별 대표 금리: 예적금 = 12개월 최고 우대금리, 대출 = 최저금리
function productList(data, label, rateOf, lowerBetter) {
  return data.base.filter((p) => bankOf(p.kor_co_nm)).map((p) => {
    const os = data.opts.filter((o) => o.fin_prdt_cd === p.fin_prdt_cd && o.fin_co_no === p.fin_co_no);
    const rates = os.map(rateOf).filter((v) => v != null && !Number.isNaN(v));
    const rate = rates.length ? (lowerBetter ? Math.min(...rates) : Math.max(...rates)) : null;
    return { label, bank: bankOf(p.kor_co_nm).name, name: p.fin_prdt_nm, rate, lowerBetter: !!lowerBetter, month: yyyymm(p.dcls_strt_day) };
  });
}

export async function loadFss() {
  const started = Date.now();
  try {
    const [dep, sav, mort, credit] = await Promise.all([
      fetchAll('depositProductsSearch', '020000'),
      fetchAll('savingProductsSearch', '020000'),
      fetchAll('mortgageLoanProductsSearch', '020000').catch(() => ({ base: [], opts: [] })),
      fetchAll('creditLoanProductsSearch', '020000').catch(() => ({ base: [], opts: [] })),
    ]);
    const mortRows = BANKS.map((b) => {
      const prods = mort.base.filter((p) => bankOf(p.kor_co_nm)?.id === b.id);
      const codes = new Set(prods.map((p) => p.fin_prdt_cd));
      const mins = mort.opts.filter((o) => codes.has(o.fin_prdt_cd)).map((o) => num(o.lend_rate_min)).filter((v) => v != null);
      const avgs = mort.opts.filter((o) => codes.has(o.fin_prdt_cd)).map((o) => num(o.lend_rate_avg)).filter((v) => v != null);
      return { id: b.id, name: b.name, products: prods.length, minRate: mins.length ? Math.min(...mins) : null,
        avgRate: avgs.length ? Math.round((avgs.reduce((s, v) => s + v, 0) / avgs.length) * 100) / 100 : null };
    });
    const products = [
      ...productList(dep, '정기예금', (o) => (String(o.save_trm) === '12' ? num(o.intr_rate2) : null)),
      ...productList(sav, '적금', (o) => (String(o.save_trm) === '12' ? num(o.intr_rate2) : null)),
      ...productList(mort, '주택담보대출', (o) => num(o.lend_rate_min), true),
      ...productList(credit, '신용대출', (o) => (o.crdt_lend_rate_type === 'A' ? num(o.crdt_grad_avg) : null), true),
    ];
    return {
      ok: true, fetchedAt: new Date().toISOString(), ms: Date.now() - started,
      deposit: rateTable(dep), saving: rateTable(sav), mortgage: mortRows,
      products, counts: { deposit: dep.base.length, saving: sav.base.length, mortgage: mort.base.length, credit: credit.base.length },
      dclsMonth: dep.base[0]?.dcls_month ?? null,
    };
  } catch (e) {
    console.error('[fss] 실패', e?.message, e?.cause?.code || '');
    return { ok: false, error: `${e?.message || e}${e?.cause?.code ? ` (${e.cause.code})` : ''}` };
  }
}

/** 원천 데이터: 은행권(020000) 4개 상품 API의 baseList · optionList 그대로 (CSV 내보내기용) */
export const FSS_APIS = [
  { api: 'depositProductsSearch', type: '정기예금' },
  { api: 'savingProductsSearch', type: '적금' },
  { api: 'mortgageLoanProductsSearch', type: '주택담보대출' },
  { api: 'creditLoanProductsSearch', type: '신용대출' },
];
export async function loadFssRaw() {
  const sets = await Promise.all(FSS_APIS.map(async (a) => ({ ...a, ...(await fetchAll(a.api, '020000')) })));
  return { fetchedAt: new Date().toISOString(), sets };
}
