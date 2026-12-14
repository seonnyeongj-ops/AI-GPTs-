// Google AI(Gemini) 경영 브리핑 생성. GEMINI_API_KEY가 없거나 호출이 실패하면
// 같은 형식의 규칙 기반 요약으로 대체합니다(숫자는 모두 분석 결과에서 가져옴).
import 'server-only';
import { unstable_cache } from 'next/cache';
import { factSheet, reviewContext, dart, ins } from './analytics';

export type Brief = {
  source: 'gemini' | 'rules';
  model?: string;
  generatedAt: string;
  error?: string;
  headline: string;
  summary: string;
  findings: { title: string; detail: string; evidence: string }[];
  risks: { title: string; detail: string; level: '높음' | '중간' | '낮음' }[];
  actions: { title: string; owner: string; horizon: string; kpi: string }[];
  outlook: string;
};

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    headline: { type: 'STRING' },
    summary: { type: 'STRING' },
    findings: { type: 'ARRAY', items: { type: 'OBJECT', properties: { title: { type: 'STRING' }, detail: { type: 'STRING' }, evidence: { type: 'STRING' } }, required: ['title', 'detail', 'evidence'] } },
    risks: { type: 'ARRAY', items: { type: 'OBJECT', properties: { title: { type: 'STRING' }, detail: { type: 'STRING' }, level: { type: 'STRING', enum: ['높음', '중간', '낮음'] } }, required: ['title', 'detail', 'level'] } },
    actions: { type: 'ARRAY', items: { type: 'OBJECT', properties: { title: { type: 'STRING' }, owner: { type: 'STRING' }, horizon: { type: 'STRING' }, kpi: { type: 'STRING' } }, required: ['title', 'owner', 'horizon', 'kpi'] } },
    outlook: { type: 'STRING' },
  },
  required: ['headline', 'summary', 'findings', 'risks', 'actions', 'outlook'],
};

const PROMPT = `당신은 우정사업본부 금융 부문의 평판·고객경험 분석가입니다.
아래 JSON은 앱 리뷰 감성분석, 업무영역별 별점 격차 요인분해, 이슈 경보, 금감원 전자공시 분석 결과입니다.
이 데이터만 근거로 경영진 보고용 브리핑을 한국어 보고서체(~함, ~임 대신 '~입니다' 존댓말)로 작성하세요.
규칙:
- 숫자는 JSON에 있는 값만 사용하고, 새로 추정하거나 만들지 마세요.
- findings 3~4개: 각 evidence에 근거 수치를 적으세요.
- risks 2~3개, actions 3~4개(owner는 담당 조직, horizon은 '단기(1~3개월)' 등, kpi는 측정 가능한 목표).
- headline은 40자 이내 한 문장, summary는 3문장 이내.
- 감정어(좋아요, 안돼요 등)가 아닌 업무 용어로 서술하세요.`;

async function callGemini(): Promise<Brief> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY 미설정');
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: `${PROMPT}\n\n데이터:\n${JSON.stringify(factSheet())}` }] }],
      generationConfig: { temperature: 0.3, responseMimeType: 'application/json', responseSchema: SCHEMA },
    }),
    signal: AbortSignal.timeout(45000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 160)}`);
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join('') ?? '';
  const out = JSON.parse(text);
  return { source: 'gemini', model: MODEL, generatedAt: new Date().toISOString(), ...out };
}

/** 규칙 기반 브리핑 (Gemini 미연결 시) */
export function ruleBrief(error?: string): Brief {
  const c = reviewContext();
  const riskTop = [...dart.groups].sort((a: any, b: any) => b.riskIndex - a.riskIndex)[0];
  const ratio = r1(c.ekyc.share / c.ekyc.indShare);
  return {
    source: 'rules', generatedAt: new Date().toISOString(), error,
    headline: `우체국 앱 평판 격차의 핵심은 ‘${c.top[0].label}’과 응대 속도입니다`,
    summary: `우체국 앱 평균 별점은 ${c.post.overall.avgStar}점으로 5대 은행(${c.ind.overall.avgStar}점)보다 ${Math.abs(c.gapStar)}점 낮습니다. 격차 중 ${c.explainedTop}점이 ${c.top.map((p: any) => p.label).join('·')} 3개 영역에서 발생합니다. 상위 3개 영역을 업계 수준으로 개선하면 별점은 ${ins.whatIf.after}점까지 회복될 것으로 추정됩니다.`,
    findings: [
      { title: `${c.top[0].label}이 최대 손실 요인`, detail: `고객이 이 문제를 업계보다 ${ratio}배 자주 언급합니다.`, evidence: `언급 비중 ${c.ekyc.share}% vs 업계 ${c.ekyc.indShare}%, 부정률 ${c.ekyc.negRate}%` },
      ...(c.alert ? [{ title: `${c.lfLabel} ${c.alert.label} 이슈 경보`, detail: '부정 언급이 직전 6개월 평균을 크게 웃돌았습니다.', evidence: `${c.alert.cur}% (평소 ${c.alert.mean}%, z=${c.alert.z})` }] : []),
      { title: '리뷰 응대가 느림', detail: '답변율은 높지만 답변까지 걸리는 시간이 은행보다 깁니다.', evidence: `답변율 ${c.postResp.rate}%, 소요 중앙값 ${c.postResp.medianDays}일 (은행 평균 ${c.bankDays}일)` },
      ...(c.strengths.length ? [{ title: '상대적 강점 영역 존재', detail: `${c.strengths.map((s: any) => s.label).join(', ')}은 업계보다 별점이 높습니다.`, evidence: c.strengths.map((s: any) => s.text).join(' / ') }] : []),
    ].slice(0, 4),
    risks: [
      { title: '앱 업데이트 품질', detail: `12개월 평균보다 별점이 낮은 버전이 ${ins.versions.filter((v: any) => v.avgStar < c.post.overall.avgStar).length}개 있습니다.`, level: '높음' },
      { title: '공시 리스크(경쟁 그룹)', detail: `${riskTop.name} 그룹의 공시 리스크 지수가 ${riskTop.riskIndex}로 가장 높아 업계 신뢰 이슈로 번질 수 있습니다.`, level: '중간' },
    ],
    actions: c.roadmap.flatMap((r) => r.items.filter((x: any) => x.what).map((x: any) => ({ title: x.what, owner: c.A[x.aspect]?.owner ?? '고객경험', horizon: r.when, kpi: x.kpi }))).slice(0, 4),
    outlook: '공시 이벤트와 고객 리뷰 반응의 연관성은 통계적으로 확인되지 않아, 고객 평판은 앱 품질과 응대 개선으로 직접 관리해야 합니다.',
  };
}
const r1 = (v: number) => Math.round(v * 10) / 10;

const cachedGemini = unstable_cache(callGemini, ['gemini-brief', String(ins.collectedAt), String(dart.collectedAt), MODEL], { revalidate: 60 * 60 * 24 });

export async function getBrief(): Promise<Brief> {
  if (!process.env.GEMINI_API_KEY) return ruleBrief();
  try {
    return await cachedGemini();
  } catch (e: any) {
    console.error('[gemini]', e?.message);
    return ruleBrief(e?.message);
  }
}

export const geminiConfigured = () => Boolean(process.env.GEMINI_API_KEY);
