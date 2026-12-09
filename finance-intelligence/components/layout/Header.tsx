'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Icon from './Icon';
import { ALL_NAV, groupOf } from './nav';

/** 상단 바: 경로 · 빠른 이동(⌘K) · 환경 · 신선도 · 새로고침 · 인쇄 */
export default function Header({ onMenu, freshness }: { onMenu: () => void; freshness: { label: string; ok: boolean } }) {
  const path = usePathname();
  const router = useRouter();
  const cur = ALL_NAV.find((n) => (n.href === '/' ? path === '/' : path.startsWith(n.href))) ?? ALL_NAV[0];
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const list = useMemo(() => ALL_NAV.filter((n) => `${n.label} ${n.desc}`.toLowerCase().includes(q.trim().toLowerCase())), [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((v) => !v); }
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (open) { setQ(''); setSel(0); setTimeout(() => input.current?.focus(), 0); } }, [open]);

  const go = (href: string) => { setOpen(false); router.push(href); };
  const refresh = () => { setBusy(true); router.refresh(); setTimeout(() => setBusy(false), 900); };

  return (
    <header className="tb no-print">
      <button className="fi-iconbtn fi-only-m" onClick={onMenu} aria-label="메뉴 열기"><Icon name="menu" /></button>
      <nav className="tb-crumb" aria-label="현재 위치">
        <span>Fin Intelligence</span>
        <Icon name="chevronR" size={14} />
        {cur.href !== '/' && <><span>{groupOf(cur.href)}</span><Icon name="chevronR" size={14} /></>}
        <b>{cur.label}</b>
      </nav>

      <button className="tb-search" onClick={() => setOpen(true)} aria-label="빠른 이동 열기">
        <Icon name="search" size={15} /><span>검색 · 화면 이동</span><kbd>⌘K</kbd>
      </button>

      <div className="tb-right">
        <span className="tb-env"><i className="dot ok" aria-hidden="true" />Production · 서울</span>
        <span className={`tb-pill ${freshness.ok ? 'ok' : 'warn'}`} title="마지막 데이터 수집 이후 경과 시간">
          <Icon name="clock" size={14} />{freshness.label}
        </span>
        <button className={`tb-icon${busy ? ' spin' : ''}`} onClick={refresh} aria-label="데이터 새로고침" title="새로고침"><Icon name="refresh" size={16} /></button>
        <button className="tb-icon" onClick={() => window.print()} aria-label="인쇄 · PDF 저장" title="인쇄 · PDF"><Icon name="print" size={16} /></button>
      </div>

      {open && (
        <div className="cmd-scrim" onClick={() => setOpen(false)}>
          <div className="cmd" role="dialog" aria-modal="true" aria-label="빠른 이동" onClick={(e) => e.stopPropagation()}>
            <div className="cmd-in">
              <Icon name="search" size={16} />
              <input ref={input} value={q} placeholder="화면 이름으로 검색…" aria-label="검색어"
                onChange={(e) => { setQ(e.target.value); setSel(0); }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(list.length - 1, s + 1)); }
                  if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
                  if (e.key === 'Enter' && list[sel]) go(list[sel].href);
                }} />
              <kbd>ESC</kbd>
            </div>
            <ul role="listbox">
              {list.map((n, i) => (
                <li key={n.href} role="option" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onClick={() => go(n.href)}>
                  <span className="ic"><Icon name={n.icon} size={16} /></span>
                  <div><b>{n.label}</b><small>{n.desc}</small></div>
                  <em>{groupOf(n.href)}</em>
                </li>
              ))}
              {!list.length && <li className="empty">일치하는 화면이 없습니다</li>}
            </ul>
          </div>
        </div>
      )}
    </header>
  );
}
