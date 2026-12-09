'use client';

import { useState, type ReactNode } from 'react';
import Sidebar, { type SystemStatus } from './Sidebar';
import Header from './Header';

export default function Shell({ children, status, dataAsOf, freshness }: { children: ReactNode; status: SystemStatus; dataAsOf: string; freshness: { label: string; ok: boolean } }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fi-app">
      <Sidebar open={open} onClose={() => setOpen(false)} status={status} dataAsOf={dataAsOf} />
      {open && <div className="fi-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div className="fi-main">
        <Header onMenu={() => setOpen(true)} freshness={freshness} />
        <div className="fi-content">{children}</div>
      </div>
    </div>
  );
}
