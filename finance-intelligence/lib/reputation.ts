import 'server-only';
import fs from 'node:fs';
import path from 'node:path';

/** data/reputation.json (카카오 검색 API · 정책브리핑 RSS 수집·분석 결과). 아직 수집 전이면 null */
export function loadReputation(): any | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'reputation.json'), 'utf8'));
  } catch {
    return null;
  }
}
