// 금융감독원 전자공시(OpenDART) 수집: 5대 금융지주 + 은행 공시 목록, 지주사 주요 재무
// 실행: DART_API_KEY=... node scripts/collect-dart.mjs → data/dart.json
import fs from 'node:fs/promises';
import { MONTHS } from './config.mjs';

const KEY = process.env.DART_API_KEY;
if (!KEY) { console.error('DART_API_KEY 환경변수가 필요합니다'); process.exit(1); }
const API = 'https://opendart.fss.or.kr/api';

export const GROUPS = [
  { id: 'kb', name: 'KB국민', holding: { code: '00688996', name: 'KB금융지주' }, bank: { code: '00386937', name: '국민은행' } },
  { id: 'shinhan', name: '신한', holding: { code: '00382199', name: '신한지주' }, bank: { code: '00149293', name: '신한은행' } },
  { id: 'hana', name: '하나', holding: { code: '00547583', name: '하나금융지주' }, bank: { code: '00158909', name: '하나은행' } },
  { id: 'woori', name: '우리', holding: { code: '01350869', name: '우리금융지주' }, bank: { code: '00254045', name: '우리은행' } },
  { id: 'nh', name: 'NH농협', holding: { code: '00908021', name: '농협금융지주' }, bank: { code: '00908757', name: '농협은행' } },
];

// 공시 유형 분류 (보고서명 기준, 위에서부터 우선)
export const CATS = [
  { id: 'risk', label: '제재·소송·사고', re: /소송|제재|과징금|벌금|영업정지|횡령|배임|금융사고|손해배상|과태료|부실|검찰|기소/ },
  { id: 'rumor', label: '풍문·보도 해명', re: /풍문|보도에\s*대한\s*해명|보도에대한해명|조회공시/ },
  { id: 'governance', label: '지배구조·경영진', re: /대표이사|대표집행임원|임원\s*선임|사외이사|독립이사|지배구조|이사회|주주총회|정관|최대주주\s*변경|임원의\s*변동|감사위원|의결권대리행사/ },
  { id: 'shareholder', label: '주주환원·밸류업', re: /자기주식|배당|소각|유상증자|무상증자|신종자본|조건부자본|자본증권|감자|주식\s*매수선택권|신탁계약|기업가치제고|주주명부/ },
  { id: 'esg', label: 'ESG·지속가능', re: /지속가능|ESG|사회책임|기후/i },
  { id: 'results', label: '실적·IR', re: /실적|기업설명회|IR|사업보고서|분기보고서|반기보고서|감사보고서|연결재무|재무제표|공정공시|손익구조/ },
  { id: 'mna', label: '출자·M&A·자회사', re: /타법인|출자|합병|인수|자회사|분할|영업양수|영업양도|지분\s*취득|주식교환|해외/ },
  { id: 'mgmt', label: '주요 경영사항', re: /주요경영사항|기타경영사항|자산재평가/ },
  { id: 'ownership', label: '지분 변동 보고', re: /소유상황|소유주식변동|대량보유|특정증권/ },
  { id: 'issuance', label: '증권 발행', re: /투자설명서|일괄신고|증권신고|증권발행실적|발행사실|채권|사채|파생결합|발행조건|조건확정/ },
  { id: 'fairtrade', label: '대규모기업집단', re: /대규모기업집단|기업집단|공정거래/ },
];
const catOf = (nm) => (CATS.find((c) => c.re.test(nm)) || { id: 'other' }).id;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

async function getJson(path, params) {
  const qs = new URLSearchParams({ crtfc_key: KEY, ...params });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${API}/${path}?${qs}`, { signal: AbortSignal.timeout(30000) });
      return await res.json();
    } catch (e) {
      if (attempt === 2) throw e;
      await sleep(1500);
    }
  }
}

async function listAll(corp, bgn, end) {
  const out = [];
  for (let page = 1; page <= 30; page++) {
    const j = await getJson('list.json', { corp_code: corp, bgn_de: bgn, end_de: end, page_no: page, page_count: 100 });
    if (j.status === '013') break; // 데이터 없음
    if (j.status !== '000') throw new Error(`list ${corp} ${j.status} ${j.message}`);
    out.push(...j.list);
    if (page >= j.total_page) break;
    await sleep(200);
  }
  return out;
}

const ACC = { assets: /^자산총계$/, equity: /^자본총계$/, netIncome: /^당기순이익|^분기순이익|^반기순이익|지배기업.*소유주지분.*순이익/ };
async function financials(corp, year, reprt) {
  const j = await getJson('fnlttSinglAcnt.json', { corp_code: corp, bsns_year: String(year), reprt_code: reprt });
  if (j.status !== '000') return null;
  const rows = j.list.filter((r) => r.fs_div === 'CFS');
  const pick = (re) => {
    const r = rows.find((x) => re.test(x.account_nm.replace(/\s/g, '')));
    if (!r) return null;
    const v = r.thstrm_add_amount && r.thstrm_add_amount !== '-' && reprt !== '11011' && !/총계/.test(r.account_nm) ? r.thstrm_add_amount : r.thstrm_amount;
    return Number(String(v).replace(/,/g, ''));
  };
  return { year, reprt, assets: pick(ACC.assets), equity: pick(ACC.equity), netIncome: pick(ACC.netIncome) };
}

const now = new Date();
const start = new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1), 1);
const months = [];
for (let i = 0; i < MONTHS; i++) {
  const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
  months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
}

const result = { collectedAt: now.toISOString(), months, cats: CATS.map(({ id, label }) => ({ id, label })).concat([{ id: 'other', label: '기타' }]), groups: [] };
for (const g of GROUPS) {
  const entry = { id: g.id, name: g.name, holding: g.holding.name, bank: g.bank.name, filings: [], fin: [] };
  for (const [kind, c] of [['holding', g.holding], ['bank', g.bank]]) {
    const list = await listAll(c.code, ymd(start), ymd(now));
    for (const f of list) {
      const nm = f.report_nm.replace(/\s+/g, ' ').trim();
      entry.filings.push({
        no: f.rcept_no, date: `${f.rcept_dt.slice(0, 4)}-${f.rcept_dt.slice(4, 6)}-${f.rcept_dt.slice(6, 8)}`, kind, corp: c.name,
        title: nm, cat: catOf(nm), correction: /^\[(기재|첨부)?정정|^\[.*정정\]/.test(nm), filer: f.flr_nm, rm: f.rm || '',
      });
    }
    console.log(`[dart] ${c.name}: ${list.length}건`);
  }
  // 지주사 재무: 직전 사업연도 연간 + 올해 3분기 누적
  for (const [y, r] of [[now.getFullYear() - 1, '11011'], [now.getFullYear(), '11014']]) {
    const f = await financials(g.holding.code, y, r);
    if (f) entry.fin.push(f);
    await sleep(200);
  }
  entry.filings.sort((a, b) => b.date.localeCompare(a.date));
  result.groups.push(entry);
}

await fs.writeFile('data/dart.json', JSON.stringify(result));
console.log('저장: data/dart.json');
for (const g of result.groups) {
  const by = {};
  for (const f of g.filings) by[f.cat] = (by[f.cat] || 0) + 1;
  console.log(g.name, g.filings.length, JSON.stringify(by), 'fin', JSON.stringify(g.fin));
}
const other = result.groups.flatMap((g) => g.filings.filter((f) => f.cat === 'other').map((f) => f.title));
console.log('기타 예시:', [...new Set(other)].slice(0, 25).join(' | '));
for (const c of ['risk', 'rumor', 'governance']) console.log(c, result.groups.flatMap((g) => g.filings.filter((f) => f.cat === c).map((f) => `${g.name}:${f.date}:${f.title}`)).slice(0, 12).join(' | '));
