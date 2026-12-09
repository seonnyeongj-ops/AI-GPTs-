'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import { NAV } from './nav';

export type SystemStatus = { label: string; state: 'ok' | 'warn' | 'off'; note: string }[];

export default function Sidebar({ open, onClose, status, dataAsOf }: { open: boolean; onClose: () => void; status: SystemStatus; dataAsOf: string }) {
  const path = usePathname();
  return (
    <aside className={`fi-side${open ? ' open' : ''}`} aria-label="주 메뉴">
      <div className="fi-brand">
        <span className="fi-logo" aria-hidden="true"><Icon name="pulse" size={18} /></span>
        <div>
          <b>FIN INTELLIGENCE</b>
          <small>금융 데이터 수집 · 분석 · 인사이트</small>
        </div>
        <button className="fi-iconbtn fi-only-m" onClick={onClose} aria-label="메뉴 닫기"><Icon name="close" /></button>
      </div>
      <nav className="fi-nav">
        {NAV.map((g) => (
          <div key={g.group} className="fi-navgroup">
            <span className="fi-navlabel">{g.group}</span>
            {g.items.map((it) => {
              const active = it.href === '/' ? path === '/' : path.startsWith(it.href);
              return (
                <Link key={it.href} href={it.href} onClick={onClose} aria-current={active ? 'page' : undefined} className="fi-navlink">
                  <Icon name={it.icon} />
                  <span>{it.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="fi-sidefoot">
        <span className="fi-navlabel">DATA PIPELINE</span>
        <p className="fi-flow">GitHub Actions → Supabase → Gemini → Vercel</p>
        <ul className="fi-status">
          {status.map((s) => (
            <li key={s.label} title={s.note}><i className={`dot ${s.state}`} aria-hidden="true" />{s.label}<em>{s.note}</em></li>
          ))}
        </ul>
        <p className="fi-asof">데이터 기준 {dataAsOf}</p>
      </div>
    </aside>
  );
}
