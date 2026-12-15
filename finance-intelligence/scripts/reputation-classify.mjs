// 우체국 평판 문서 분류 (감성 · 분야) — 분석 스크립트와 CSV 내보내기가 같은 규칙을 쓰도록 공유
import { TOPICS, POS, NEG } from './reputation-config.mjs';

const count = (re, s) => (s.match(new RegExp(re.source, 'g')) || []).length;
// 예방·홍보 기사('보이스피싱 피해 예방 캠페인' 등)는 범죄 단어가 있어도 부정이 아님 → 사기 관련 부정어를 빼고 긍정 1점
const PREVENT = /예방|근절|차단|막는다|막아|막았|캠페인|홍보|협약|교육|안내|주의\s?당부|지킴이|수호/;
const FRAUD_NEG = /사기|보이스\s?피싱|스미싱|피싱|피해/g;

/** 감성: 긍정·부정 사전 매칭 수 차이 (제목 가중 2배) → 'pos' | 'neu' | 'neg' */
export function sentiment(d) {
  const prev = PREVENT.test(d.t);
  const clean = (x) => (prev ? x.replace(FRAUD_NEG, '') : x);
  const s = count(POS, d.t) * 2 + count(POS, d.d) + (prev ? 1 : 0) - (count(NEG, clean(d.t)) * 2 + count(NEG, clean(d.d)));
  return s > 0 ? 'pos' : s < 0 ? 'neg' : 'neu';
}

/** 분야: 제목·요약에 걸리는 TOPICS id 목록 */
export function topicsOf(d) {
  const text = `${d.t} ${d.d}`;
  return TOPICS.filter((t) => t.re.test(text)).map((t) => t.id);
}
