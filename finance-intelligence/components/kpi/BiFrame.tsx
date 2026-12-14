// 분석 대시보드 공통 프레임: 페이지 헤더(제목 · 설명 · 필터) → 탭 → KPI 카드 → 패널 그리드
import type { ReactNode } from 'react';

export type BiKpi = { label: string; value: ReactNode; unit?: string; sub?: ReactNode; tone?: 'up' | 'down' | 'flat' };

export function PageHead({ eyebrow, title, subtitle, actions, meta }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; meta?: ReactNode }) {
  return (
    <header className="ph">
      <div className="ph-t">
        {eyebrow && <span className="ph-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
        {meta && <div className="ph-meta">{meta}</div>}
      </div>
      {actions && <div className="ph-actions no-print">{actions}</div>}
    </header>
  );
}

export function Tabs({ tabs, active, onTab }: { tabs: { id: string; label: string }[]; active?: string; onTab?: (id: string) => void }) {
  return (
    <div className="tabs-u no-print" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={active === t.id} onClick={() => onTab?.(t.id)}>{t.label}</button>
      ))}
    </div>
  );
}

export function KpiStrip({ kpis }: { kpis: BiKpi[] }) {
  return (
    <div className="ks">
      {kpis.map((k) => (
        <div key={k.label} className="ks-i">
          <span className="ks-l">{k.label}</span>
          <b className="ks-v">{k.value}{k.unit && <small>{k.unit}</small>}</b>
          {k.sub && <em className={`ks-s ${k.tone ?? ''}`}>{k.sub}</em>}
        </div>
      ))}
    </div>
  );
}

export function BiFrame({ title, eyebrow, subtitle, tabs, active, onTab, filters, kpis, meta, children }: {
  title: string; eyebrow?: string; subtitle?: ReactNode; tabs?: { id: string; label: string }[]; active?: string; onTab?: (id: string) => void;
  filters?: ReactNode; kpis?: BiKpi[]; meta?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="bi">
      <PageHead eyebrow={eyebrow} title={title} subtitle={subtitle} actions={filters} meta={meta} />
      {tabs && <Tabs tabs={tabs} active={active} onTab={onTab} />}
      {kpis && <KpiStrip kpis={kpis} />}
      <div className="bi-body">{children}</div>
    </div>
  );
}

export function BiSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="fsel">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function Panel({ title, note, span = 1, children, right, className = '' }: { title: string; note?: string; span?: 1 | 2 | 3; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`bi-panel span-${span} ${className}`}>
      <header><div className="bi-ph"><h3>{title}</h3>{note && <small>{note}</small>}</div>{right && <div className="bi-panel-right">{right}</div>}</header>
      <div className="bi-panel-body">{children}</div>
    </section>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dash?: boolean }[] }) {
  return (
    <div className="bi-legend">
      {items.map((i) => <span key={i.label}><i style={{ background: i.dash ? 'transparent' : i.color, borderColor: i.color }} className={i.dash ? 'dash' : ''} />{i.label}</span>)}
    </div>
  );
}
