import type { ReactNode } from 'react';

export default function KpiCard({ label, value, unit, delta, tone = 'neutral', foot, children, accent }: {
  label: string; value: ReactNode; unit?: string; delta?: string; tone?: 'good' | 'bad' | 'neutral'; foot?: ReactNode; children?: ReactNode; accent?: string;
}) {
  return (
    <div className="fi-kpi" style={accent ? { borderTopColor: accent } : undefined}>
      <span className="fi-kpi-label">{label}</span>
      <div className="fi-kpi-row">
        <b className="fi-kpi-value">{value}{unit && <small>{unit}</small>}</b>
        {children}
      </div>
      {delta && <span className={`fi-kpi-delta ${tone}`}>{delta}</span>}
      {foot && <span className="fi-kpi-foot">{foot}</span>}
    </div>
  );
}
