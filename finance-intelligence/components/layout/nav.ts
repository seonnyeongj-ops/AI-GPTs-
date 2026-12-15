export type NavItem = { href: string; label: string; desc: string; icon: string };
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: '플랫폼', items: [{ href: '/', label: 'Main Hub', desc: '데이터 플랫폼 운영 현황', icon: 'db' }] },
  { group: '분석', items: [
    { href: '/reputation', label: '우체국 평판 분석', desc: '뉴스·보도자료 언급 · 평판 경보', icon: 'news' },
    { href: '/app-reviews', label: '은행 앱 리뷰 분석', desc: '우체국 vs 5대 은행 고객 리뷰', icon: 'chat' },
    { href: '/financial-data', label: '금감원 데이터 분석', desc: '금융상품 금리 공시 · 전자공시', icon: 'bank' },
  ] },
  { group: '인사이트', items: [{ href: '/reports', label: 'AI 경영 보고서', desc: '경영 브리핑 · 실행 로드맵', icon: 'spark' }] },
  { group: '운영', items: [
    { href: '/data-monitor', label: '수집 모니터링', desc: '수집 파이프라인 · 데이터 품질', icon: 'monitor' },
    { href: '/data-export', label: '데이터 다운로드', desc: '과제별 CSV · 사내 DB 적재용', icon: 'download' },
  ] },
];
export const ALL_NAV = NAV.flatMap((g) => g.items);
export const groupOf = (href: string) => NAV.find((g) => g.items.some((i) => i.href === href))?.group ?? '';
