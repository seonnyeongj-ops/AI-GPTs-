/** @type {import("next").NextConfig} */
export default {
  // 런타임에 fs로 읽는 평판 분석 결과를 서버리스 번들에 포함
  outputFileTracingIncludes: { '/*': ['./data/reputation.json'], '/reputation': ['./data/reputation.json'] },
};
