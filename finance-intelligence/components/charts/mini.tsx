// 소형 차트: 스파크라인 · 게이지 · 비교 막대 · 도넛 (SVG, 의존성 없음)

export function Sparkline({ values, color = '#2563eb', bench: refVals, width = 120, height = 34, refColor = '#94a3b8', label, labels, unit = '' }: { values: (number | null)[]; color?: string; bench?: (number | null)[]; width?: number; height?: number; refColor?: string; label?: string; labels?: string[]; unit?: string }) {
  const all = [...values, ...(refVals ?? [])].filter((v): v is number => v != null);
  if (!all.length) return null;
  const lo = Math.min(...all); const hi = Math.max(...all); const span = hi - lo || 1;
  const X = (i: number, n: number) => 2 + (i * (width - 4)) / Math.max(1, n - 1);
  const Y = (v: number) => height - 3 - ((v - lo) / span) * (height - 6);
  const path = (vs: (number | null)[]) => vs.map((v, i) => (v == null ? '' : `${i && vs[i - 1] != null ? 'L' : 'M'}${X(i, vs.length).toFixed(1)},${Y(v).toFixed(1)}`)).join('');
  const lastI = values.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).at(-1) ?? 0;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label ?? '추이'} className="fi-spark">
      {refVals && <path d={path(refVals)} fill="none" stroke={refColor} strokeWidth="1.5" strokeDasharray="3 3" />}
      <path d={path(values)} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {values[lastI] != null && <circle cx={X(lastI, values.length)} cy={Y(values[lastI] as number)} r="2.8" fill={color} />}
      {values.map((v, i) => v != null && (
        <g key={i} className="ch-x" data-tip={`${labels?.[i] ?? `${i + 1}`}\n${v.toLocaleString('ko-KR')}${unit}${refVals?.[i] != null ? `\n비교 ${refVals[i]!.toLocaleString('ko-KR')}${unit}` : ''}`}>
          <rect x={X(i, values.length) - (width - 4) / Math.max(1, values.length - 1) / 2} y={0} width={(width - 4) / Math.max(1, values.length - 1)} height={height} fill="transparent" />
          <circle className="ch-dot" cx={X(i, values.length)} cy={Y(v)} r="3.2" fill={color} stroke="#fff" strokeWidth="1.2" />
        </g>
      ))}
    </svg>
  );
}

export function Gauge({ value, max = 5, label, color = '#e8590c', bench, benchLabel }: { value: number; max?: number; label: string; color?: string; bench?: number; benchLabel?: string }) {
  const R = 54; const C = Math.PI * R;
  const pct = Math.max(0, Math.min(1, value / max));
  const bp = bench != null ? Math.max(0, Math.min(1, bench / max)) : null;
  const ang = (p: number) => Math.PI * (1 - p);
  return (
    <svg viewBox="0 0 140 84" width="100%" style={{ maxWidth: 220 }} role="img" aria-label={`${label} ${value} / ${max}${bench != null ? `, ${benchLabel} ${bench}` : ''}`}>
      <path d="M16 74 A54 54 0 0 1 124 74" fill="none" stroke="#e5e7eb" strokeWidth="12" strokeLinecap="round" />
      <path d="M16 74 A54 54 0 0 1 124 74" fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${C * pct} ${C}`} />
      {bp != null && (
        <line x1={70 + 42 * Math.cos(ang(bp))} y1={74 - 42 * Math.sin(ang(bp))} x2={70 + 66 * Math.cos(ang(bp))} y2={74 - 66 * Math.sin(ang(bp))} stroke="#0f172a" strokeWidth="2.5" />
      )}
      <text x="70" y="66" textAnchor="middle" fontSize="24" fontWeight="800" fill="#0f172a">{value}</text>
      <text x="70" y="82" textAnchor="middle" fontSize="9.5" fill="#64748b">{label}</text>
    </svg>
  );
}

export function RankBars({ rows, unit = '', max, digits = 2, highlight = 'post' }: { rows: { id: string; name: string; v: number | null; color?: string }[]; unit?: string; max?: number; digits?: number; highlight?: string }) {
  const m = max ?? Math.max(...rows.map((r) => r.v ?? 0)) * 1.08;
  return (
    <div className="fi-rank">
      {rows.map((r) => (
        <div key={r.id} className={r.id === highlight ? 'me' : ''} data-tip={`${r.name}\n${r.v == null ? '–' : `${r.v.toFixed(digits)}${unit}`}`}>
          <span className="nm">{r.name}</span>
          <span className="track"><span style={{ width: `${((r.v ?? 0) / m) * 100}%`, background: r.color ?? (r.id === highlight ? '#e8590c' : '#94a3b8') }} /></span>
          <span className="v">{r.v == null ? '–' : r.v.toFixed(digits)}{r.v == null ? '' : unit}</span>
        </div>
      ))}
    </div>
  );
}

export function Donut({ parts, size = 120, center, sub }: { parts: { label: string; value: number; color: string }[]; size?: number; center?: string; sub?: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const R = 44; const C = 2 * Math.PI * R; let acc = 0;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={parts.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(', ')}>
      <g transform="rotate(-90 60 60)">
        {parts.map((p) => {
          const len = (p.value / total) * C;
          const el = <circle key={p.label} className="ch-arc" data-tip={`${p.label}\n${p.value.toLocaleString('ko-KR')} · ${Math.round((p.value / total) * 1000) / 10}%`} cx="60" cy="60" r={R} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={-acc} />;
          acc += len; return el;
        })}
      </g>
      {center && <text x="60" y={sub ? 60 : 66} textAnchor="middle" fontSize="20" fontWeight="800" fill="#0f172a">{center}</text>}
      {sub && <text x="60" y="78" textAnchor="middle" fontSize="10" fill="#64748b">{sub}</text>}
    </svg>
  );
}

export function StackBar({ parts, height = 10 }: { parts: { label: string; value: number; color: string }[]; height?: number }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div className="fi-stackbar" style={{ height }} role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}>
      {parts.map((p) => <span key={p.label} data-tip={`${p.label}\n${p.value.toLocaleString('ko-KR')} · ${Math.round((p.value / total) * 1000) / 10}%`} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />)}
    </div>
  );
}
