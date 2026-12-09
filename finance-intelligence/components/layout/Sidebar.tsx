'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import { NAV } from './nav';

export type SystemStatus = { label: string; state: 'ok' | 'warn' | 'off'; note: string }[];

export default function Sidebar({ open, onClose, status, dataAsOf }: { open: boolean; onClose: () => void; status: SystemStatus; dataAsOf: string }) {
  const path = usePathname();
  const ok = status.filter((s) => s.state === 'ok').length;
  return (
    <aside className={`fi-side${open ? ' open' : ''}`} aria-label="주 메뉴">
      <div className="sd-ws">
        <span className="sd-logo" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 17l5-6 4 4 7-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <div className="sd-ws-t">
          <b>Fin Intelligence</b>
          <small>우체국금융 · Production</small>
        </div>
        <button className="fi-iconbtn fi-only-m" onClick={onClose} aria-label="메뉴 닫기"><Icon name="close" /></button>
      </div>

      <nav className="sd-nav">
        {NAV.map((g) => (
          <div key={g.group} className="sd-group">
            <span className="sd-label">{g.group}</span>
            {g.items.map((it) => {
              const active = it.href === '/' ? path === '/' : path.startsWith(it.href);
              return (
                <Link key={it.href} href={it.href} onClick={onClose} aria-current={active ? 'page' : undefined} className="sd-link">
                  <Icon name={it.icon} size={17} />
                  <span>{it.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sd-status">
        <div className="sd-status-h">
          <span>시스템 상태</span>
          <em className={ok === status.length ? 'ok' : 'warn'}>{ok}/{status.length} 정상</em>
        </div>
        <ul>
          {status.map((s) => (
            <li key={s.label} title={s.note}><i className={`dot ${s.state}`} aria-hidden="true" /><span>{s.label}</span><em>{s.note}</em></li>
          ))}
        </ul>
        <p>데이터 기준 {dataAsOf}</p>
      </div>
    </aside>
  );
}
