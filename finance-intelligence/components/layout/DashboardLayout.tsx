// 대시보드 공통 레이아웃 (서버 컴포넌트): 연결 상태를 계산해 사이드바·헤더에 전달합니다.
import type { ReactNode } from 'react';
import Shell from './Shell';
import { ins, dart, freshness, kst } from '@/lib/analytics';
import { supabaseConfigured } from '@/lib/supabase';
import { geminiConfigured } from '@/lib/gemini';
import { loadReputation } from '@/lib/reputation';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const latest = [ins.collectedAt, dart.collectedAt].sort().at(-1);
  const fr = freshness(latest);
  const rep = loadReputation();
  const frRep = rep ? freshness(rep.collectedAt) : null;
  const status = [
    { label: '평판 수집', state: frRep ? (frRep.ok ? 'ok' : 'warn') : 'off', note: frRep ? frRep.label : '키 등록 대기' },
    { label: '리뷰 수집', state: fr.ok ? 'ok' : 'warn', note: fr.label },
    { label: '금감원 API', state: process.env.FSS_API_KEY && process.env.DART_API_KEY ? 'ok' : 'warn', note: process.env.FSS_API_KEY && process.env.DART_API_KEY ? '연결' : '키 필요' },
    { label: 'Supabase', state: supabaseConfigured() ? 'ok' : 'off', note: supabaseConfigured() ? '연결' : '미연결' },
    { label: 'Gemini', state: geminiConfigured() ? 'ok' : 'off', note: geminiConfigured() ? '연결' : '미연결' },
  ] as const;
  return (
    <Shell status={status as any} dataAsOf={kst(latest, false)} freshness={{ label: fr.label, ok: fr.ok }}>
      {children}
    </Shell>
  );
}
