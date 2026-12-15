// BI 대시보드용 SVG 차트 (클라이언트·서버 공용, 의존성 없음)
export const NAVY = '#444ce7';
export const NAVY_SCALE = ['#444ce7', '#6172f3', '#8098f9', '#a4bcfd', '#c7d7fe', '#e0eaff', '#eef4ff'];
const fmtN = (v, d = 0) => (v == null ? '–' : Number(v).toLocaleString('ko-KR', { maximumFractionDigits: d, minimumFractionDigits: d }));

/** 도넛 + 외부 라벨 (이미지 1의 점유비 차트) */
export function DonutChart({ parts, center = undefined, sub = undefined, size = 240, digits = 0 }) {
  const total = parts.reduce((s, p) => s + (p.value || 0), 0) || 1;
  const cx = size / 2; const cy = size / 2; const R = size * 0.27; const W = size * 0.11;
  let acc = -Math.PI / 2;
  const arcs = parts.map((p, i) => {
    const a = ((p.value || 0) / total) * Math.PI * 2;
    const a0 = acc; const a1 = acc + a; acc = a1;
    const large = a > Math.PI ? 1 : 0;
    const pt = (ang, r) => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
    const [x0, y0] = pt(a0, R); const [x1, y1] = pt(a1 - 0.0001, R);
    const mid = (a0 + a1) / 2; const [lx, ly] = pt(mid, R + W * 0.9); const [tx, ty] = pt(mid, R + W * 1.55);
    return { ...p, d: `M${x0},${y0} A${R},${R} 0 ${large} 1 ${x1},${y1}`, color: p.color ?? NAVY_SCALE[i % NAVY_SCALE.length], mid, lx, ly, tx, ty, pct: ((p.value || 0) / total) * 100 };
  });
  return (
    <svg viewBox={`-110 -6 ${size + 220} ${size + 12}`} width="100%" style={{ maxWidth: 520, display: 'block', margin: '0 auto' }} role="img" aria-label={parts.map((p) => `${p.label} ${fmtN(p.value, digits)}`).join(', ')}>
      {arcs.map((a) => <path key={a.label} className="ch-arc" d={a.d} fill="none" stroke={a.color} strokeWidth={W} data-tip={`${a.label}\n${fmtN(a.value, digits)} · ${a.pct.toFixed(1)}%`} />)}
      {arcs.filter((a) => a.pct >= 4).map((a) => {
        const right = Math.cos(a.mid) >= 0;
        return (
          <g key={a.label + 'l'}>
            <polyline points={`${a.lx},${a.ly} ${a.tx},${a.ty} ${a.tx + (right ? 8 : -8)},${a.ty}`} fill="none" stroke="#94a3b8" strokeWidth="0.8" />
            <text x={a.tx + (right ? 11 : -11)} y={a.ty - 2} textAnchor={right ? 'start' : 'end'} fontSize="13" fontWeight="700" fill="#1e293b">{a.label}</text>
            <text x={a.tx + (right ? 11 : -11)} y={a.ty + 13} textAnchor={right ? 'start' : 'end'} fontSize="11.5" fill="#64748b">{fmtN(a.value, digits)} ({a.pct.toFixed(1)}%)</text>
          </g>
        );
      })}
      {center != null && <text x={cx} y={cy + (sub ? 2 : 7)} textAnchor="middle" fontSize="28" fontWeight="800" fill="#0f172a">{center}</text>}
      {sub && <text x={cx} y={cy + 22} textAnchor="middle" fontSize="12" fill="#64748b">{sub}</text>}
    </svg>
  );
}

/** 가로 막대 순위 (이미지 1의 하위 카테고리 실적) */
export function HBars({ rows, max = undefined, unit = '', digits = 0, color = NAVY, highlight = undefined, bench = undefined, benchLabel = undefined, labelWidth = '30%' }) {
  const m = max ?? (Math.max(...rows.map((r) => r.value ?? 0), bench ?? 0) * 1.12 || 1);
  return (
    <div className="bi-hbars" role="list">
      {rows.map((r, i) => {
        const w = Math.max(0, ((r.value ?? 0) / m) * 100);
        const c = r.color ?? (highlight != null && r.id === highlight ? '#ef6820' : i === 0 ? color : `color-mix(in srgb, ${color} ${Math.max(35, 100 - i * 7)}%, white)`);
        return (
          <div key={r.id ?? r.label} className={`bi-hbar${highlight != null && r.id === highlight ? ' me' : ''}`} role="listitem" data-tip={`${r.label}\n${fmtN(r.value, digits)}${unit}${bench != null ? `\n${benchLabel ?? '기준'} ${fmtN(bench, digits)}${unit}` : ''}`} style={{ gridTemplateColumns: `minmax(64px, ${labelWidth}) minmax(0, 1fr)` }}>
            <span className="lb">{r.label}</span>
            <span className="tr">
              <span className="fill" style={{ width: `${w}%`, background: c }} />
              {bench != null && <span className="bench" style={{ left: `${(bench / m) * 100}%` }} title={benchLabel} />}
              <span className="vl" style={{ left: `calc(${w}% + 4px)` }}>{fmtN(r.value, digits)}{unit}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** 묶은 세로 막대 + 선택 점 (이미지 3의 카테고리 실적 전년비교) */
export function ColumnChart({ labels, series, height = 240, unit = '', digits = 1, max = undefined, dots = undefined, width = 640, min = 0 }) {
  const W = width; const H = height; const L = 36; const B = 40; const T = 18;
  const vals = series.flatMap((s) => s.values).concat(dots?.values ?? []).filter((v) => v != null);
  const hi = max ?? (Math.max(...vals, 0) * 1.15 || 1);
  const gw = (W - L - 8) / labels.length; const bw = Math.min(22, (gw * 0.7) / series.length);
  const Y = (v) => T + (1 - (v - min) / (hi - min)) * (H - T - B);
  const raw = (hi - min) / 4; const pw = 10 ** Math.floor(Math.log10(raw || 1)); const nn = raw / pw;
  const step = (nn <= 1 ? 1 : nn <= 2 ? 2 : nn <= 2.5 ? 2.5 : nn <= 5 ? 5 : 10) * pw;
  const ticks = []; for (let t = Math.ceil(min / step) * step; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 1000) / 1000);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={series.map((s) => s.name).join(' vs ')} style={{ display: 'block' }}>
      {ticks.map((t) => <g key={t}><line x1={L} x2={W - 4} y1={Y(t)} y2={Y(t)} stroke="#eef2f7" /><text x={L - 6} y={Y(t) + 3} fontSize="11" textAnchor="end" fill="#94a3b8">{fmtN(t, step < 1 ? (step < 0.1 ? 2 : 1) : 0)}</text></g>)}
      {labels.map((lb, i) => {
        const gx = L + i * gw + (gw - bw * series.length) / 2;
        return (
          <g key={lb} className="ch-col" data-tip={[lb, ...series.filter((s) => s.values[i] != null).map((s) => `${s.name} ${fmtN(s.values[i], digits)}${unit}`), ...(dots?.values[i] != null ? [`${dots.name ?? '표시값'} ${fmtN(dots.values[i], digits)}`] : [])].join('\n')}>
            <rect className="ch-hit" x={L + i * gw} y={T} width={gw} height={H - B - T} fill="transparent" />
            {series.map((s, k) => s.values[i] != null && (
              <g key={s.name}>
                <rect className="ch-bar" x={gx + k * bw} y={Y(s.values[i])} width={bw - 2} height={Math.max(0, H - B - Y(Math.max(min, s.values[i])))} fill={s.colors?.[i] ?? s.color} rx="1.5" />
                {k === 0 && <text x={gx + k * bw + bw / 2 - 1} y={Y(s.values[i]) - 4} fontSize="11" textAnchor="middle" fill="#334155" fontWeight="700">{fmtN(s.values[i], digits)}</text>}
              </g>
            ))}
            {dots?.values[i] != null && <circle cx={L + i * gw + gw / 2} cy={Y(dots.values[i])} r="4" fill={dots.color} stroke="#fff" strokeWidth="1.5" />}
            <text x={L + i * gw + gw / 2} y={H - B + 15} fontSize="11.5" textAnchor="middle" fill="#475569">{lb.length > 6 ? lb.slice(0, 6) : lb}</text>
            {lb.length > 6 && <text x={L + i * gw + gw / 2} y={H - B + 29} fontSize="11.5" textAnchor="middle" fill="#475569">{lb.slice(6, 12)}</text>}
          </g>
        );
      })}
      <line x1={L} x2={W - 4} y1={H - B} y2={H - B} stroke="#cbd5e1" />
    </svg>
  );
}

/** 브리지(워터폴): 시작 → 증감 → 끝 (이미지 3의 녹색·적색 막대) */
export function Bridge({ start, end, steps, startLabel, endLabel, digits = 2, height = 240, width = 640 }) {
  const W = width; const H = height; const B = 44; const T = 20; const L = 8;
  const items = [{ label: startLabel, v: start, kind: 'total' }, ...steps.map((s) => ({ ...s, kind: 'step' })), { label: endLabel, v: end, kind: 'total' }];
  let run = start; const bars = items.map((it) => {
    if (it.kind === 'total') return { ...it, a: 0, b: it.v };
    const a = run; run += it.v; return { ...it, a, b: run };
  });
  const all = bars.flatMap((b) => [b.a, b.b]);
  const mn = Math.min(...all.filter((v) => v > 0)); const mx = Math.max(...all);
  const lo = Math.max(0, mn - (mx - mn) * 0.6); const hi = mx + (mx - lo) * 0.08;
  const Y = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const gw = (W - L * 2) / bars.length; const bw = gw * 0.62;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="요인별 증감 브리지" style={{ display: 'block' }}>
      {bars.map((b, i) => {
        const x = L + i * gw + (gw - bw) / 2;
        const top = b.kind === 'total' ? Y(b.b) : Y(Math.max(b.a, b.b));
        const bot = b.kind === 'total' ? Y(lo) : Y(Math.min(b.a, b.b));
        const color = b.kind === 'total' ? NAVY : b.v < 0 ? '#e5484d' : '#30a46c';
        return (
          <g key={b.label + i} className="ch-col" data-tip={`${b.label}\n${b.kind === 'total' ? `별점 ${fmtN(b.b, digits)}` : `${b.v > 0 ? '+' : ''}${fmtN(b.v, digits)} (${fmtN(b.a, digits)} → ${fmtN(b.b, digits)})`}`}>
            <rect className="ch-bar" x={x} y={top} width={bw} height={Math.max(1.5, bot - top)} fill={color} rx="2" />
            {i < bars.length - 1 && <line x1={x + bw} x2={x + gw} y1={Y(b.b)} y2={Y(b.b)} stroke="#94a3b8" strokeDasharray="2 2" />}
            <text x={x + bw / 2} y={top - 5} fontSize="11.5" fontWeight="700" textAnchor="middle" fill={b.kind === 'total' ? '#0f172a' : color}>{b.kind === 'step' && b.v > 0 ? '+' : ''}{fmtN(b.kind === 'total' ? b.b : b.v, digits)}</text>
            <text x={x + bw / 2} y={H - B + 15} fontSize="11" textAnchor="middle" fill="#475569">{b.label.split('·')[0].slice(0, 5)}</text>
            {(b.label.split('·')[1] || b.label.length > 5) && <text x={x + bw / 2} y={H - B + 29} fontSize="11" textAnchor="middle" fill="#475569">{(b.label.split('·')[1] ?? b.label.slice(5)).slice(0, 5)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

/** 트리맵 (슬라이스-다이스, 이미지 2) */
export function Treemap({ items, height = 220 }) {
  const W = 640; const H = height; const total = items.reduce((s, x) => s + x.value, 0) || 1;
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const rects = []; let x = 0; let y = 0; let w = W; let h = H; let rest = total; let vertical = true;
  sorted.forEach((it, i) => {
    const frac = it.value / rest;
    if (i === sorted.length - 1) { rects.push({ ...it, x, y, w, h }); return; }
    if (vertical) { const ww = w * frac; rects.push({ ...it, x, y, w: ww, h }); x += ww; w -= ww; } else { const hh = h * frac; rects.push({ ...it, x, y, w, h: hh }); y += hh; h -= hh; }
    rest -= it.value; vertical = !vertical;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={items.map((i) => `${i.label} ${i.value}`).join(', ')} style={{ display: 'block' }}>
      {rects.map((r, i) => (
        <g key={r.label} className="ch-tile" data-tip={`${r.label}\n${fmtN(r.value)}건 · ${((r.value / total) * 100).toFixed(1)}%`}>
          <rect x={r.x + 1} y={r.y + 1} width={Math.max(0, r.w - 2)} height={Math.max(0, r.h - 2)} fill={r.color ?? NAVY_SCALE[Math.min(i, NAVY_SCALE.length - 1)]} />
          {r.w > 60 && r.h > 30 && <text x={r.x + 8} y={r.y + 18} fontSize="11" fontWeight="700" fill={i < 4 ? '#fff' : '#0f172a'}>{r.label}</text>}
          {r.w > 60 && r.h > 44 && <text x={r.x + 8} y={r.y + 33} fontSize="10.5" fill={i < 4 ? '#dbe7f5' : '#334155'}>{fmtN(r.value)}건 · {((r.value / total) * 100).toFixed(1)}%</text>}
        </g>
      ))}
    </svg>
  );
}

/** 인라인 데이터 막대 셀 */
export function BarCell({ value, max = undefined, digits = 1, unit = '', color = '#a4bcfd' }) {
  return (
    <span className="bi-barcell" data-tip={`${fmtN(value, digits)}${unit}`}>
      <span style={{ width: `${Math.max(0, Math.min(100, ((value ?? 0) / (max || 1)) * 100))}%`, background: color }} />
      <em>{fmtN(value, digits)}{unit}</em>
    </span>
  );
}

/** 증감 아이콘 (▲ 녹색 / ▼ 적색 / – 회색). invert=true면 감소가 좋음 */
export function Trend({ v, digits = 1, unit = '', invert = false }) {
  if (v == null || Number.isNaN(v)) return <span className="bi-trend flat">–</span>;
  const good = invert ? v < 0 : v > 0;
  const cls = Math.abs(v) < 1e-9 ? 'flat' : good ? 'up' : 'down';
  return <span className={`bi-trend ${cls}`}>{v > 0 ? '▲' : v < 0 ? '▼' : '–'} {fmtN(Math.abs(v), digits)}{unit}</span>;
}

/** 발산형 가로 막대 (음수 = 적색, 양수 = 청색) — HTML이라 좁은 패널에서도 글자가 작아지지 않음 */
export function Diverging({ rows, digits = 2 }) {
  const m = Math.max(...rows.map((r) => Math.abs(r.value))) || 1;
  return (
    <div className="bi-div" role="list">
      {rows.map((r) => (
        <div key={r.label} className={`bi-div-row${r.weak ? ' weak' : ''}`} role="listitem" data-tip={`${r.label}\n${r.value > 0 ? '+' : ''}${fmtN(r.value, digits)}${r.weak ? ' (유의하지 않음)' : ''}`}>
          <span className="lb">{r.label}</span>
          <span className="neg">{r.value < 0 && <span style={{ width: `${(Math.abs(r.value) / m) * 100}%` }} />}</span>
          <span className="pos">{r.value > 0 && <span style={{ width: `${(r.value / m) * 100}%` }} />}</span>
          <span className={`vl ${r.value < 0 ? 'down' : 'up'}`}>{r.value > 0 ? '+' : ''}{fmtN(r.value, digits)}</span>
        </div>
      ))}
    </div>
  );
}

/** 누적 세로 막대 (월별 소스별 적재량 등) */
export function StackedColumns({ labels, series, height = 240, width = 520, every = 1 }) {
  const W = width; const H = height; const L = 40; const B = 28; const T = 14;
  const totals = labels.map((_, i) => series.reduce((s, x) => s + (x.values[i] ?? 0), 0));
  const raw = Math.max(...totals, 1) / 4; const pw = 10 ** Math.floor(Math.log10(raw)); const nn = raw / pw;
  const step = (nn <= 1 ? 1 : nn <= 2 ? 2 : nn <= 2.5 ? 2.5 : nn <= 5 ? 5 : 10) * pw; const hi = step * 4;
  const Y = (v) => T + (1 - v / hi) * (H - T - B);
  const gw = (W - L - 6) / labels.length; const bw = Math.min(26, gw * 0.62);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={series.map((s) => s.name).join(', ')} style={{ display: 'block' }}>
      {[0, 1, 2, 3, 4].map((k) => <g key={k}><line x1={L} x2={W - 4} y1={Y(k * step)} y2={Y(k * step)} stroke={k ? '#f2f4f7' : '#d0d5dd'} /><text x={L - 6} y={Y(k * step) + 3.5} fontSize="10.5" textAnchor="end" fill="#98a2b3">{fmtN(k * step)}</text></g>)}
      {labels.map((lb, i) => {
        let acc = 0; const x = L + i * gw + (gw - bw) / 2;
        return (
          <g key={lb} className="ch-col" data-tip={[lb, ...series.map((s) => `${s.name} ${fmtN(s.values[i] ?? 0)}`), `합계 ${fmtN(totals[i])}`].join('\n')}>
            <rect className="ch-hit" x={L + i * gw} y={T} width={gw} height={H - B - T} fill="transparent" />
            {series.map((s, k) => {
              const v = s.values[i] ?? 0; if (!v) return null;
              const y = Y(acc + v); const h = Y(acc) - y; acc += v;
              return <rect key={s.name} className="ch-bar" x={x} y={y} width={bw} height={Math.max(0, h - (k < series.length - 1 ? 1 : 0))} fill={s.color} rx={k === series.length - 1 || series.slice(k + 1).every((z) => !(z.values[i] ?? 0)) ? 3 : 0} />;
            })}
            {i % every === 0 && <text x={x + bw / 2} y={H - B + 16} fontSize="10.5" textAnchor="middle" fill="#667085">{lb}</text>}
          </g>
        );
      })}
    </svg>
  );
}
