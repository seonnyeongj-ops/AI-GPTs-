export type NavItem = { href: string; label: string; desc: string; icon: string };
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'OVERVIEW', items: [{ href: '/', label: 'Main Hub', desc: '금융 인텔리전스 통합 현황', icon: 'hub' }] },
  { group: 'ANALYTICS', items: [
    { href: '/reputation', label: '우체국 평판 분석', desc: '월간 인터넷 평판 리포트 · 이슈 경보', icon: 'pulse' },
    { href: '/app-reviews', label: '은행 앱 리뷰 분석', desc: '우체국 vs 5대 은행 고객 리뷰 빅데이터', icon: 'chat' },
    { href: '/financial-data', label: '금감원 데이터 분석', desc: '금융상품 공시 금리 · 전자공시(DART)', icon: 'bank' },
  ] },
  { group: 'INSIGHT', items: [{ href: '/reports', label: 'AI 보고서', desc: 'Gemini 경영 브리핑 · 실행 로드맵', icon: 'spark' }] },
  { group: 'OPERATIONS', items: [{ href: '/data-monitor', label: '데이터 수집 모니터링', desc: '수집 파이프라인 · 데이터 품질', icon: 'monitor' }] },
];
export const ALL_NAV = NAV.flatMap((g) => g.items);
