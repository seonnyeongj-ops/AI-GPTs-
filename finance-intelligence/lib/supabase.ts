// Supabase REST(PostgREST) 경량 클라이언트 — 서버 전용. SDK 의존성 없이 fetch로 호출합니다.
// 필요한 환경변수: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (브라우저 코드에 노출 금지)
import 'server-only';

const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

export const supabaseConfigured = () => Boolean(URL_ && KEY);

async function rest(path: string, init: RequestInit = {}) {
  if (!URL_ || !KEY) throw new Error('Supabase 미설정');
  const res = await fetch(`${URL_.replace(/\/$/, '')}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(8000),
  } as any);
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 120)}`);
  return res;
}

export type PipelineLog = {
  id?: number; workflow: string; step: string; status: 'success' | 'failure' | 'running';
  rows: number | null; message: string | null; run_url: string | null; started_at: string; finished_at: string | null;
};

/** 최근 파이프라인 실행 로그 (supabase/schema.sql의 pipeline_logs) */
export async function recentPipelineLogs(limit = 20): Promise<{ ok: boolean; rows: PipelineLog[]; error?: string }> {
  if (!supabaseConfigured()) return { ok: false, rows: [], error: '미설정' };
  try {
    const res = await rest(`pipeline_logs?select=*&order=started_at.desc&limit=${limit}`);
    return { ok: true, rows: await res.json() };
  } catch (e: any) {
    return { ok: false, rows: [], error: e?.message };
  }
}

/** 테이블별 레코드 수 (Prefer: count=exact, HEAD) */
export async function tableCounts(tables: string[]) {
  if (!supabaseConfigured()) return null;
  return Promise.all(tables.map(async (t) => {
    try {
      const res = await rest(`${t}?select=*`, { method: 'HEAD', headers: { Prefer: 'count=exact', Range: '0-0' } });
      const range = res.headers.get('content-range') || '';
      return { table: t, count: Number(range.split('/')[1]) || 0, ok: true };
    } catch (e: any) {
      return { table: t, count: null, ok: false, error: e?.message };
    }
  }));
}
