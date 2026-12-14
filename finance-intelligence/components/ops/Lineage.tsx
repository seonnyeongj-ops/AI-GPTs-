// 데이터 리니지: 소스 → 파이프라인 → Supabase 테이블 → 대시보드 (서버 렌더 SVG)
type State = 'ok' | 'warn' | 'bad' | 'off';
export type LNode = { id: string; col: number; label: string; sub?: string; state: State };
export type LEdge = [string, string];

const COLS = ['데이터 소스', '수집 파이프라인', 'Supabase 테이블', '분석 화면'];
const STROKE: Record<State, string> = { ok: '#12b76a', warn: '#f79009', bad: '#f04438', off: '#98a2b3' };

export default function Lineage({ nodes, edges }: { nodes: LNode[]; edges: LEdge[] }) {
  const W = 1180; const NW = 210; const NH = 46; const GAP = 12; const TOP = 34;
  const colX = (c: number) => 10 + c * ((W - 20 - NW) / (COLS.length - 1));
  const byCol = COLS.map((_, c) => nodes.filter((n) => n.col === c));
  const maxN = Math.max(...byCol.map((l) => l.length));
  const H = TOP + maxN * (NH + GAP) + 6;
  const pos: Record<string, { x: number; y: number }> = {};
  byCol.forEach((list, c) => {
    const total = list.length * NH + (list.length - 1) * GAP;
    const y0 = TOP + ((maxN * (NH + GAP) - GAP) - total) / 2;
    list.forEach((n, i) => { pos[n.id] = { x: colX(c), y: y0 + i * (NH + GAP) }; });
  });
  const st = Object.fromEntries(nodes.map((n) => [n.id, n.state]));
  return (
    <div className="lin-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="데이터 리니지: 소스에서 분석 화면까지의 흐름" style={{ minWidth: 860, display: 'block' }}>
        {COLS.map((c, i) => <text key={c} x={colX(i)} y={14} fontSize="11.5" fontWeight="600" fill="#667085">{c.toUpperCase()}</text>)}
        {edges.map(([a, b]) => {
          const p = pos[a]; const q = pos[b]; if (!p || !q) return null;
          const x1 = p.x + NW; const y1 = p.y + NH / 2; const x2 = q.x; const y2 = q.y + NH / 2; const mx = (x1 + x2) / 2;
          const broken = st[a] === 'bad' || st[b] === 'bad';
          return <path key={a + b} d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none" stroke={broken ? '#fda29b' : '#c7d7fe'} strokeWidth="1.6" strokeDasharray={broken ? '5 4' : undefined} />;
        })}
        {nodes.map((n) => {
          const p = pos[n.id];
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`}>
              <rect width={NW} height={NH} rx="8" fill="#fff" stroke={n.state === 'bad' ? '#fda29b' : '#e4e7ec'} />
              <rect width="3" height={NH - 16} x="0" y="8" rx="1.5" fill={STROKE[n.state]} />
              <text x="14" y={n.sub ? 20 : 28} fontSize="12.5" fontWeight="600" fill="#101828">{n.label}</text>
              {n.sub && <text x="14" y="36" fontSize="11" fill="#667085">{n.sub}</text>}
              <circle cx={NW - 14} cy={NH / 2} r="4" fill={STROKE[n.state]} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
