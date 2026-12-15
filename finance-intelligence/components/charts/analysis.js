// 빅데이터 보고서 전용 차트 (서버 컴포넌트, SVG)
const POST = '#e8590c';
const IND = '#64748b';

// 덤벨 차트: 업무영역별 우체국 vs 업계 평균 별점
export function Dumbbell({ rows, name = '우체국' }) {
  const W = 720, rowH = 30, top = 30, left = 150, right = 120;
  const H = top + rows.length * rowH + 30;
  const X = (v) => left + ((v - 1) / 4) * (W - left - right);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`업무영역별 ${name}과 업계 평균 별점 비교`} style={{ display: 'block' }}>
      {[1, 2, 3, 4, 5].map((v) => (
        <g key={v}>
          <line x1={X(v)} x2={X(v)} y1={top - 8} y2={H - 26} stroke="#eceef1" />
          <text x={X(v)} y={H - 10} fontSize="11" textAnchor="middle" fill="#6b7280">{v}점</text>
        </g>
      ))}
      <text x={W - right + 12} y={16} fontSize="11" fill="#6b7280">{name}−업계</text>
      {rows.map((r, i) => {
        const y = top + i * rowH + rowH / 2;
        const worse = r.post < r.ind;
        return (
          <g key={r.id}>
            {i % 2 === 0 && <rect x="0" y={y - rowH / 2} width={W} height={rowH} fill="#f8fafc" />}
            <text x={left - 12} y={y + 4} fontSize="12.5" textAnchor="end" fill="#111827">{r.label}</text>
            <line x1={X(r.post)} x2={X(r.ind)} y1={y} y2={y} stroke={worse ? '#fdba74' : '#93c5fd'} strokeWidth="4" strokeLinecap="round" />
            <circle cx={X(r.ind)} cy={y} r="6" fill="#fff" stroke={IND} strokeWidth="2.5"><title>{`업계 ${r.ind}점`}</title></circle>
            <circle cx={X(r.post)} cy={y} r="6.5" fill={worse ? POST : '#1d4ed8'}><title>{`${name} ${r.post}점 (n=${r.n})`}</title></circle>
            <text x={W - right + 12} y={y + 4} fontSize="12" fontWeight="700" fill={worse ? '#c2410c' : '#1d4ed8'}>
              {r.post - r.ind > 0 ? '+' : ''}{(r.post - r.ind).toFixed(2)}{r.sig ? ' *' : ''}
            </text>
            <text x={W - 8} y={y + 4} fontSize="10.5" textAnchor="end" fill="#6b7280">n={r.n}</text>
          </g>
        );
      })}
    </svg>
  );
}

// 회귀계수 막대 + 95% 신뢰구간
export function DriverBars({ rows }) {
  const W = 720, rowH = 26, top = 24, left = 150, right = 70;
  const H = top + rows.length * rowH + 34;
  const lo = Math.min(-1.8, ...rows.map((r) => r.coef - 1.96 * r.se));
  const hi = Math.max(0.8, ...rows.map((r) => r.coef + 1.96 * r.se));
  const X = (v) => left + ((v - lo) / (hi - lo)) * (W - left - right);
  const ticks = [];
  for (let v = Math.ceil(lo * 2) / 2; v <= hi; v += 0.5) ticks.push(Math.round(v * 10) / 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="업무영역 언급이 별점에 미치는 영향(회귀계수)" style={{ display: 'block' }}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={X(v)} x2={X(v)} y1={top - 6} y2={H - 28} stroke={v === 0 ? '#94a3b8' : '#eceef1'} />
          <text x={X(v)} y={H - 12} fontSize="11" textAnchor="middle" fill="#6b7280">{v > 0 ? `+${v}` : v}</text>
        </g>
      ))}
      {rows.map((r, i) => {
        const y = top + i * rowH + rowH / 2;
        const neg = r.coef < 0;
        return (
          <g key={r.id}>
            <text x={left - 12} y={y + 4} fontSize="12.5" textAnchor="end" fill="#111827">{r.label}</text>
            <rect x={Math.min(X(0), X(r.coef))} y={y - 8} width={Math.abs(X(r.coef) - X(0))} height="16" rx="3" fill={neg ? (r.p < 0.05 ? '#ea580c' : '#fdba74') : (r.p < 0.05 ? '#2563eb' : '#93c5fd')} />
            <line x1={X(r.coef - 1.96 * r.se)} x2={X(r.coef + 1.96 * r.se)} y1={y} y2={y} stroke="#111827" strokeWidth="1.2" />
            <text x={W - right + 10} y={y + 4} fontSize="12" fontWeight="700" fill={neg ? '#c2410c' : '#1d4ed8'}>{r.coef > 0 ? '+' : ''}{r.coef.toFixed(2)}</text>
          </g>
        );
      })}
    </svg>
  );
}

// IPA 매트릭스
export function IPA({ ipa }) {
  const W = 720, H = 440, L = 60, R = 20, T = 20, B = 50;
  const xs = ipa.pts.map((p) => p.share);
  const ys = ipa.pts.map((p) => p.star);
  const x0 = 0, x1 = Math.ceil(Math.max(...xs) / 5) * 5 + 2;
  const y0 = Math.floor(Math.min(...ys) * 2) / 2 - 0.45, y1 = Math.ceil(Math.max(...ys) * 2) / 2 + 0.2;
  const X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R);
  const Y = (v) => T + ((y1 - v) / (y1 - y0)) * (H - T - B);
  const Q = [
    { k: 'fix', t: '집중 개선', d: '자주 언급 · 만족 낮음', x: X(x1) - 8, y: Y(y0) - 10, a: 'end', c: '#c2410c' },
    { k: 'keep', t: '강점 유지', d: '자주 언급 · 만족 높음', x: X(x1) - 8, y: Y(y1) + 16, a: 'end', c: '#1d4ed8' },
    { k: 'watch', t: '점진 개선', d: '언급 적음 · 만족 낮음', x: X(x0) + 8, y: Y(y0) - 10, a: 'start', c: '#9a3412' },
    { k: 'over', t: '현상 유지', d: '언급 적음 · 만족 높음', x: X(x0) + 8, y: Y(y1) + 16, a: 'start', c: '#475569' },
  ];
  const color = { fix: '#ea580c', keep: '#2563eb', watch: '#fdba74', over: '#94a3b8' };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="우체국 업무영역 IPA 매트릭스" style={{ display: 'block' }}>
      <rect x={X(ipa.x)} y={Y(ipa.y)} width={X(x1) - X(ipa.x)} height={Y(y0) - Y(ipa.y)} fill="#fff7ed" />
      <line x1={X(ipa.x)} x2={X(ipa.x)} y1={T} y2={H - B} stroke="#94a3b8" strokeDasharray="4 4" />
      <line x1={L} x2={W - R} y1={Y(ipa.y)} y2={Y(ipa.y)} stroke="#94a3b8" strokeDasharray="4 4" />
      {Q.map((q) => (
        <g key={q.k}>
          <text x={q.x} y={q.y} fontSize="13" fontWeight="800" textAnchor={q.a} fill={q.c}>{q.t}</text>
          <text x={q.x} y={q.y + (q.y > H / 2 ? -16 : 15)} fontSize="10.5" textAnchor={q.a} fill="#6b7280">{q.d}</text>
        </g>
      ))}
      {[0, 5, 10, 15, 20, 25, 30].filter((v) => v <= x1).map((v) => (
        <text key={v} x={X(v)} y={H - B + 18} fontSize="11" textAnchor="middle" fill="#6b7280">{v}%</text>
      ))}
      {[1.5, 2, 2.5, 3, 3.5, 4].filter((v) => v >= y0 && v <= y1).map((v) => (
        <text key={v} x={L - 8} y={Y(v) + 4} fontSize="11" textAnchor="end" fill="#6b7280">{v.toFixed(1)}</text>
      ))}
      <text x={(L + W - R) / 2} y={H - 8} fontSize="12" textAnchor="middle" fill="#374151">고객 관심도 (우체국 리뷰 중 언급 비중) →</text>
      <text x="14" y={(T + H - B) / 2} fontSize="12" textAnchor="middle" fill="#374151" transform={`rotate(-90 14 ${(T + H - B) / 2})`}>만족도 (해당 영역 평균 별점) →</text>
      {ipa.pts.map((p) => (
        <g key={p.id}>
          <circle cx={X(p.share)} cy={Y(p.star)} r={6 + Math.min(10, Math.abs(p.coef) * 6)} fill={color[p.quad]} fillOpacity="0.85" stroke="#fff" strokeWidth="1.5">
            <title>{`${p.label}: 비중 ${p.share}%, 별점 ${p.star}, n=${p.n}`}</title>
          </circle>
          <text x={X(p.share) + 10 + Math.min(10, Math.abs(p.coef) * 6)} y={Y(p.star) + 4} fontSize="11.5" fill="#111827">{p.label}</text>
        </g>
      ))}
    </svg>
  );
}

// 워터폴: 업계 평균 별점 → 영역별 손실 → 우체국 별점
export function Waterfall({ start, end, steps }) {
  const W = 720, H = 300, L = 46, T = 20, B = 70;
  const items = [{ label: '5대 은행 평균', v: start, kind: 'total' }, ...steps.map((s) => ({ ...s, kind: 'step' }))];
  const resid = Math.round((end - start + steps.reduce((s, x) => s + x.loss, 0)) * 100) / 100;
  items.push({ label: '기타·교차효과', loss: -resid, kind: 'step' }, { label: '우체국', v: end, kind: 'total' });
  const lo = Math.floor(Math.min(end, start) * 2) / 2 - 0.5;
  const hi = Math.ceil(Math.max(end, start) * 2) / 2 + 0.2;
  const Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  const bw = (W - L - 10) / items.length;
  let cur = start;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="평균 별점 격차 요인분해 워터폴" style={{ display: 'block' }}>
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <g key={v}><line x1={L} x2={W - 10} y1={Y(v)} y2={Y(v)} stroke="#eceef1" /><text x={L - 6} y={Y(v) + 4} fontSize="11" textAnchor="end" fill="#6b7280">{v.toFixed(1)}</text></g>
      ))}
      {items.map((it, i) => {
        const x = L + i * bw + 8;
        let y, h, fill, txt;
        if (it.kind === 'total') {
          y = Y(it.v); h = Y(lo) - Y(it.v); fill = it.label === '우체국' ? POST : IND; txt = it.v.toFixed(2);
        } else {
          const next = cur - it.loss;
          y = Y(Math.max(cur, next)); h = Math.max(2, Math.abs(Y(cur) - Y(next))); fill = it.loss > 0 ? '#fb923c' : '#93c5fd';
          txt = `${it.loss > 0 ? '−' : '+'}${Math.abs(it.loss).toFixed(2)}`;
          cur = next;
        }
        return (
          <g key={it.label}>
            <rect x={x} y={y} width={bw - 16} height={h} fill={fill} rx="3" />
            <text x={x + (bw - 16) / 2} y={y - 6} fontSize="11.5" fontWeight="700" textAnchor="middle" fill="#111827">{txt}</text>
            <foreignObject x={x - 6} y={H - B + 6} width={bw - 4} height={B - 6}>
              <div style={{ fontSize: 11, lineHeight: 1.3, textAlign: 'center', color: '#374151', wordBreak: 'keep-all' }}>{it.label}</div>
            </foreignObject>
          </g>
        );
      })}
    </svg>
  );
}

// 세로 막대 (버전·응대 등)
export function Bars({ items, max, unit = '', highlight, height = 240, valueFmt = (v) => v }) {
  const W = 720, H = height, L = 40, T = 24, B = 54;
  const hi = max ?? Math.max(...items.map((i) => i.v)) * 1.15;
  const bw = (W - L - 10) / items.length;
  const Y = (v) => T + ((hi - v) / hi) * (H - T - B);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="막대 차트" style={{ display: 'block' }}>
      <line x1={L} x2={W - 10} y1={Y(0)} y2={Y(0)} stroke="#94a3b8" />
      {items.map((it, i) => {
        const x = L + i * bw + bw * 0.18;
        const w = bw * 0.64;
        const on = highlight?.(it);
        return (
          <g key={it.k}>
            <rect x={x} y={Y(it.v)} width={w} height={Y(0) - Y(it.v)} rx="3" fill={it.color || (on ? POST : '#94a3b8')}><title>{`${it.k}: ${valueFmt(it.v)}${unit}`}</title></rect>
            <text x={x + w / 2} y={Y(it.v) - 6} fontSize="11.5" fontWeight="700" textAnchor="middle" fill="#111827">{valueFmt(it.v)}{unit}</text>
            <text x={x + w / 2} y={H - B + 16} fontSize="11" textAnchor="middle" fill="#374151">{it.k}</text>
            {it.sub && <text x={x + w / 2} y={H - B + 31} fontSize="10" textAnchor="middle" fill="#6b7280">{it.sub}</text>}
          </g>
        );
      })}
    </svg>
  );
}
