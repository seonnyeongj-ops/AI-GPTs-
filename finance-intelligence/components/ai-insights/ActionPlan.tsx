import type { Brief } from '@/lib/gemini';

export default function ActionPlan({ actions }: { actions: Brief['actions'] }) {
  return (
    <div className="fi-tablewrap">
      <table className="fi-table">
        <thead><tr><th>#</th><th>실행 과제</th><th>담당</th><th>기간</th><th>성과지표(KPI)</th></tr></thead>
        <tbody>
          {actions.map((a, k) => (
            <tr key={k}><td className="num">{k + 1}</td><th scope="row" className="wrap">{a.title}</th><td>{a.owner}</td><td><span className="fi-badge info">{a.horizon}</span></td><td className="kpi">{a.kpi}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
