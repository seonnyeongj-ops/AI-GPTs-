// 가벼운 SVG 차트 모음 (외부 라이브러리 없음)
export const INST_COLORS = {
  post: '#ef6820', kb: '#f59f00', shinhan: '#3b5bdb', hana: '#0ca678', woori: '#1098ad', nh: '#7048e8',
};

const niceMax = (v) => {
  if (v <= 0) return 10;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

export function LineChart({ labels, series, height = 230, min = undefined, max = undefined, zeroLine = false, unit = '', ariaLabel = undefined, width = 620 }) {
  const W = width;
  const H = height;
  const vals = series.flatMap((s) => s.values).filter((v) => v != null);
  const lo = min ?? Math.min(0, ...vals);
  const hi = max ?? niceMax(Math.max(...vals, 1));
  const X = (i) => 46 + i * ((W - 64) / Math.max(labels.length - 1, 1));
  const Y = (v) => 14 + ((hi - v) / (hi - lo || 1)) * (H - 44);
  const ticks = Array.from({ length: 5 }, (_, k) => lo + ((hi - lo) * k) / 4);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={ariaLabel} style={{ display: 'block' }}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1="40" x2={W - 10} y1={Y(v)} y2={Y(v)} stroke={zeroLine && Math.abs(v) < 1e-9 ? '#adb5bd' : '#eceef1'} />
          <text x="34" y={Y(v) + 4} fontSize="10.5" textAnchor="end" fill="#6b7280">{Math.round(v)}{unit}</text>
        </g>
      ))}
      {labels.map((l, i) => (
        <text key={l + i} x={X(i)} y={H - 10} fontSize="10.5" textAnchor="middle" fill="#6b7280">{l}</text>
      ))}
      {series.map((s) => {
        let d = '';
        let pen = false;
        s.values.forEach((v, i) => {
          if (v == null) { pen = false; return; }
          d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)} `;
          pen = true;
        });
        return (
          <g key={s.name}>
            <path d={d} fill="none" stroke={s.color} strokeWidth={s.bold ? 3 : 2} strokeDasharray={s.dash ? '5 4' : undefined} strokeLinejoin="round" />
            {s.values.map((v, i) => v != null && (
              <circle key={i} className="ch-pt" data-i={i} cx={X(i)} cy={Y(v)} r={s.bold ? 3.2 : 2.4} fill="#fff" stroke={s.color} strokeWidth="1.8" />
            ))}
            {s.labelLast && (() => {
              const li = s.values.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
              return li != null ? <text x={X(li) + 5} y={Y(s.values[li]) - 7} fontSize="11" fontWeight="700" fill={s.color} textAnchor="end">{s.values[li]}{unit}</text> : null;
            })()}
          </g>
        );
      })}
      {labels.map((l, i) => {
        const half = ((W - 64) / Math.max(labels.length - 1, 1)) / 2;
        const lines = series.filter((s) => s.values[i] != null).map((s) => `${s.name} ${s.values[i]}${unit}`);
        if (!lines.length) return null;
        return (
          <g key={`hx${i}`} className="ch-x" data-tip={[l, ...lines].join('\n')}>
            <rect x={X(i) - half} y={10} width={half * 2} height={H - 36} fill="transparent" />
            <line className="ch-cross" x1={X(i)} x2={X(i)} y1={14} y2={H - 30} />
            {series.map((s) => s.values[i] != null && <circle key={s.name} className="ch-dot" cx={X(i)} cy={Y(s.values[i])} r="5" fill={s.color} stroke="#fff" strokeWidth="2" />)}
          </g>
        );
      })}
    </svg>
  );
}

export function BarPair({ labels, a, b, aName, bName, aColor = '#f59f00', bColor = '#ced4da', height = 230 }) {
  const W = 620;
  const H = height;
  const hi = niceMax(Math.max(...a, ...b, 1));
  const step = (W - 56) / labels.length;
  const bw = Math.min(16, step / 3);
  const Y = (v) => 18 + ((hi - v) / hi) * (H - 50);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${aName}와 ${bName} 월별 건수`} style={{ display: 'block' }}>
      <line x1="40" x2={W - 10} y1={Y(0)} y2={Y(0)} stroke="#adb5bd" />
      {labels.map((l, i) => {
        const cx = 48 + step * i + step / 2;
        return (
          <g key={l}>
            <rect x={cx - bw - 1} y={Y(a[i])} width={bw} height={Y(0) - Y(a[i])} fill={aColor} rx="2"><title>{`${aName} ${l}: ${a[i]}건`}</title></rect>
            <rect x={cx + 1} y={Y(b[i])} width={bw} height={Y(0) - Y(b[i])} fill={bColor} rx="2"><title>{`${bName} ${l}: ${b[i]}건`}</title></rect>
            <text x={cx + bw / 2 + 1} y={Y(b[i]) - 5} fontSize="10" textAnchor="middle" fill="#374151">{b[i].toLocaleString('ko-KR')}</text>
            <text x={cx - bw / 2 - 1} y={Y(a[i]) - 5} fontSize="10" textAnchor="middle" fill="#9a3412" fontWeight="700">{a[i]}</text>
            <text x={cx} y={H - 10} fontSize="10.5" textAnchor="middle" fill="#6b7280">{l}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function WordCloud({ words, colorOf }) {
  if (!words.length) return <p className="note">이 달은 키워드를 추출할 만큼 리뷰가 많지 않습니다.</p>;
  const max = words[0].n;
  const min = words.at(-1).n;
  // 큰 단어를 가운데로: 크기순 정렬 후 좌우 교차 배치
  const sorted = [...words].sort((a, b) => b.n - a.n);
  const arranged = [];
  sorted.forEach((w, i) => (i % 2 ? arranged.push(w) : arranged.unshift(w)));
  return (
    <div className="cloud" aria-label="이달의 이슈 키워드">
      {arranged.map((w) => {
        const t = max === min ? 0.6 : (w.n - min) / (max - min);
        return (
          <span key={w.w} data-tip={`${w.w}\n${w.n}건`} style={{ fontSize: `${12 + t * 30}px`, fontWeight: t > 0.45 ? 800 : t > 0.2 ? 700 : 500, color: colorOf(w, t) }}>
            {w.w}
          </span>
        );
      })}
    </div>
  );
}

export function MiniBar({ value, max, color = '#74c0fc' }) {
  return (
    <span className="minibar"><span style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} /></span>
  );
}
