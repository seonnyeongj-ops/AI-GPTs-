import { Sparkline } from '../charts/mini';
import { INST_COLORS, bankAvgSeries } from '@/lib/analytics';

const cell = (v: any, d = 1, u = '') => (v == null ? <span className="fi-na">–</span> : `${typeof v === 'number' ? v.toFixed(d) : v}${u}`);

export default function InstitutionTable({ rows }: { rows: any[] }) {
  const avg = bankAvgSeries('avgStar');
  return (
    <div className="fi-tablewrap">
      <table className="fi-table">
        <thead>
          <tr>
            <th>순위</th><th>기관</th><th className="num">리뷰 평균 별점</th><th>12개월 추이</th><th className="num">부정률</th>
            <th className="num">답변 소요</th><th className="num">스토어 평점<br /><small>Play / iOS</small></th><th className="num">ROE</th><th className="num">공시 리스크</th><th className="num">이슈 경보</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, k) => (
            <tr key={r.id} className={r.id === 'post' ? 'me' : ''}>
              <td className="num">{k + 1}</td>
              <th scope="row"><i className="sw" style={{ background: INST_COLORS[r.id] }} />{r.name}</th>
              <td className="num"><b>{r.avgStar.toFixed(2)}</b></td>
              <td><Sparkline values={r.starTrend} bench={avg} color={INST_COLORS[r.id]} label={`${r.name} 월별 평균 별점`} /></td>
              <td className="num">{cell(r.negRate, 1, '%')}</td>
              <td className="num">{cell(r.replyDays, 1, '일')}</td>
              <td className="num">{cell(r.play, 2)} / {cell(r.ios, 2)}</td>
              <td className="num">{cell(r.roe, 1, '%')}</td>
              <td className="num">{r.riskIndex == null ? <span className="fi-na">공시 대상 아님</span> : <span className={`fi-badge ${r.riskIndex >= 10 ? 'bad' : r.riskIndex >= 5 ? 'mid' : 'good'}`}>{r.riskIndex}</span>}</td>
              <td className="num">{r.alerts ? <span className="fi-badge bad">{r.alerts}건</span> : <span className="fi-na">없음</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="fi-note">추이 = 월별 평균 별점(점선: 5대 은행 가중평균). 공시 리스크 = 제재·소송×5 + 풍문 해명×3 + 정정비율÷10. 우체국은 전자공시 대상이 아닙니다.</p>
    </div>
  );
}
