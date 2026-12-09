import type { Brief } from '@/lib/gemini';
import Icon from '../layout/Icon';
import { kst } from '@/lib/analytics';

export default function AiBriefing({ brief, compact = false }: { brief: Brief; compact?: boolean }) {
  const src = brief.source === 'gemini'
    ? <span className="fi-aisrc gemini"><Icon name="spark" size={14} />Google Gemini · {brief.model}</span>
    : <span className="fi-aisrc rules" title={brief.error ? `Gemini 호출 실패: ${brief.error}` : 'GEMINI_API_KEY를 설정하면 Gemini가 생성합니다'}><Icon name="spark" size={14} />규칙 기반 자동 요약{brief.error ? ' (Gemini 오류로 대체)' : ' · Gemini 연결 시 AI 생성'}</span>;
  return (
    <section className={`fi-ai${compact ? ' compact' : ''}`} aria-label="AI 경영 브리핑">
      <div className="fi-ai-head">
        <span className="fi-ai-tag">AI 경영 브리핑</span>
        {src}
        <span className="fi-ai-time">생성 {kst(brief.generatedAt)}</span>
      </div>
      <h2>{brief.headline}</h2>
      <p className="fi-ai-sum">{brief.summary}</p>
      {!compact && (
        <div className="fi-ai-grid">
          <div>
            <h3>핵심 발견</h3>
            <ol className="fi-ai-list">
              {brief.findings.map((f, k) => <li key={k}><b>{f.title}</b><p>{f.detail}</p><em>근거 · {f.evidence}</em></li>)}
            </ol>
          </div>
          <div>
            <h3>리스크</h3>
            <ul className="fi-ai-risk">
              {brief.risks.map((r, k) => <li key={k}><span className={`fi-badge ${r.level === '높음' ? 'bad' : r.level === '중간' ? 'mid' : 'good'}`}>{r.level}</span><div><b>{r.title}</b><p>{r.detail}</p></div></li>)}
            </ul>
            <h3>전망</h3>
            <p className="fi-ai-out">{brief.outlook}</p>
          </div>
        </div>
      )}
      {compact && (
        <ul className="fi-ai-bullets">
          {brief.findings.slice(0, 3).map((f, k) => <li key={k}><b>{f.title}</b> — {f.evidence}</li>)}
        </ul>
      )}
    </section>
  );
}
