'use client';

import { usePathname } from 'next/navigation';
import Icon from './Icon';
import { ALL_NAV } from './nav';

export default function Header({ onMenu, freshness }: { onMenu: () => void; freshness: { label: string; ok: boolean } }) {
  const path = usePathname();
  const cur = ALL_NAV.find((n) => (n.href === '/' ? path === '/' : path.startsWith(n.href))) ?? ALL_NAV[0];
  return (
    <header className="fi-header no-print">
      <button className="fi-iconbtn fi-only-m" onClick={onMenu} aria-label="메뉴 열기"><Icon name="menu" /></button>
      <div className="fi-htitle">
        <span className="fi-crumb">금융 인텔리전스 센터{cur.href !== '/' ? ' / ' + cur.label : ''}</span>
        <h1>{cur.label}</h1>
      </div>
      <div className="fi-hactions">
        <span className={`fi-chip ${freshness.ok ? 'ok' : 'warn'}`} title="마지막 데이터 수집 이후 경과 시간">
          <i className={`dot ${freshness.ok ? 'ok' : 'warn'}`} aria-hidden="true" />수집 {freshness.label}
        </span>
        <button className="fi-btn" onClick={() => window.print()}><Icon name="print" size={16} />인쇄 · PDF</button>
      </div>
    </header>
  );
}
