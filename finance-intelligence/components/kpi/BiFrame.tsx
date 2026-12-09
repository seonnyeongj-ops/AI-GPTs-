// Power BI 스타일 대시보드 프레임: 남색 상단 밴드(제목 · 탭 · 필터 · KPI 타일) + 패널 그리드
import type { ReactNode } from 'react';

export type BiKpi = { label: string; value: ReactNode; unit?: string; sub?: ReactNode; tone?: 'up' | 'down' | 'flat' };

export function BiFrame({ title, subtitle, tabs, active, onTab, filters, kpis, children }: {
  title: string; subtitle?: string; tabs?: { id: string; label: string }[]; active?: string; onTab?: (id: string) => void;
  filters?: ReactNode; kpis?: BiKpi[]; children: ReactNode;
}) {
  return (
    <div className="bi">
      <div className="bi-band">
        <div className="bi-band-top">
          <div className="bi-title">
            <span className="bi-mark" aria-hidden="true">FI</span>
            <div><h2>{title}</h2>{subtitle && <small>{subtitle}</small>}</div>
          </div>
          {tabs && (
            <div className="bi-tabs no-print" role="tablist">
              {tabs.map((t) => (
                <button key={t.id} role="tab" aria-selected={active === t.id} onClick={() => onTab?.(t.id)}>{t.label}</button>
              ))}
            </div>
          )}
        </div>
        <div className="bi-band-row">
          {kpis && (
            <div className="bi-kpis">
              {kpis.map((k) => (
                <div key={k.label} className="bi-kpi">
                  <span>{k.label}</span>
                  <b>{k.value}{k.unit && <small>{k.unit}</small>}</b>
                  {k.sub && <em className={k.tone ?? ''}>{k.sub}</em>}
                </div>
              ))}
            </div>
          )}
          {filters && <div className="bi-filters no-print">{filters}</div>}
        </div>
      </div>
      <div className="bi-body">{children}</div>
    </div>
  );
}

export function BiSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="bi-select">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function Panel({ title, note, span = 1, children, right }: { title: string; note?: string; span?: 1 | 2 | 3; children: ReactNode; right?: ReactNode }) {
  return (
    <section className={`bi-panel span-${span}`}>
      <header><h3>{title}</h3>{note && <small>{note}</small>}{right && <div className="bi-panel-right">{right}</div>}</header>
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
