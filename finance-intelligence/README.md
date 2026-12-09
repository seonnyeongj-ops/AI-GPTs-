# 금융 인텔리전스 HUB (finance-intelligence)

우체국 평판 · 은행 앱 리뷰 · 금감원 데이터 · AI 보고서 · 데이터 수집 모니터링을 하나의 대시보드로 제공하는 Next.js 앱입니다.

| 경로 | 화면 | 주요 내용 |
|---|---|---|
| `/` | Main Hub | AI 브리핑 요약, 핵심 KPI, 모듈 카드, 기관 종합 랭킹, 이슈 피드 |
| `/reputation` | 우체국 평판 분석 | 카카오(다음) 블로그·카페·웹문서·동영상 + 정책브리핑 보도자료의 우체국 언급 문서 기반 월간 평판 리포트(언급량, 채널, 순평판, 분야별 평판, 키워드, 출처, 주요 이슈, 리스크 경보, 검색 관심도) |
| `/app-reviews` | 은행 앱 리뷰 분석 | 감성 비교, ABSA, 핵심동인 회귀, IPA, 격차 요인분해, 이상탐지, 버전 코호트, 응대, 연관규칙 |
| `/financial-data` | 금감원 데이터 분석 | 상품 금리 순위(실시간), 전자공시 리스크 지수, 이벤트 스터디, 스코어카드 |
| `/reports` | AI 보고서 | Gemini 경영 브리핑, 실행 과제, SWOT, 로드맵, 고객의 목소리 (인쇄·PDF) |
| `/data-monitor` | 데이터 수집 모니터링 | 소스 상태, 신선도 SLA, 월별 수집량, 워크플로, Supabase 실행 로그 |

## 구조

```
finance-intelligence/
├── app/                       # 라우트 (page.tsx) · 전역 스타일
├── components/
│   ├── layout/                # Sidebar · Header · DashboardLayout · SectionNav
│   ├── charts/                # SVG 차트 (의존성 없음)
│   ├── kpi/                   # KpiCard · PageHero
│   ├── ai-insights/           # AiBriefing · ActionPlan
│   ├── tables/                # InstitutionTable
│   └── reports/               # 분석 절 컴포넌트 · 월간 리포트 · 공시 분석
├── lib/
│   ├── analytics.ts           # 분석 데이터 접근·가공
│   ├── gemini.ts              # Google Gemini 경영 브리핑 (미설정 시 규칙 기반)
│   ├── supabase.ts            # Supabase REST (서버 전용)
│   └── fss.js                 # 금감원 금융상품 공시 API
├── scripts/                   # 수집·분석·적재 스크립트 (GitHub Actions에서 실행)
├── supabase/schema.sql        # Supabase 테이블
└── data/                      # 분석 결과 JSON (워크플로가 갱신)
```

GitHub Actions는 저장소 루트의 `.github/workflows/`에 있어야 실행되므로 `app-reviews.yml`, `reputation.yml`, `fss-data.yml`을 루트에 두고 `working-directory: finance-intelligence`로 실행합니다.

## 배포 (GitHub → Vercel)

1. Vercel에서 **Add New Project → 이 GitHub 저장소 Import**, Root Directory를 `finance-intelligence`로 지정합니다.
2. Vercel 환경변수
   - `FSS_API_KEY` 금융상품통합비교공시 인증키 (필수)
   - `DART_API_KEY` OpenDART 인증키
   - `GEMINI_API_KEY` Google AI Studio 키 (선택, 없으면 규칙 기반 브리핑)
   - `GEMINI_MODEL` (선택, 기본 `gemini-2.5-flash`)
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (선택, 모니터링 로그)
3. Vercel 프로젝트 → Analytics, Speed Insights를 켜면 방문·성능 지표가 수집됩니다.
4. 함수 리전은 `icn1`(서울)입니다. 금감원 API는 해외 IP를 차단합니다.

## 자동 갱신 (GitHub Actions → Supabase)

GitHub 저장소 Settings → Secrets and variables → Actions에 등록합니다.

- `DART_API_KEY` (필수)
- `KAKAO_REST_API_KEY` — reputation.yml (developers.kakao.com › 내 애플리케이션 › 앱 키 › REST API 키, 무료)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (선택)

워크플로가 `data/*.json`을 커밋하면 Vercel이 자동으로 재배포합니다. Supabase를 쓰려면 `supabase/schema.sql`을 SQL Editor에서 한 번 실행하세요.

## 로컬 실행

```bash
npm install
npm run dev
```

데이터 갱신: `npm run collect && npm run collect:dart && npm run analyze`

## 분석 방법 요약

- 감성: 별점 기준(4–5 긍정 · 3 중립 · 1–2 부정)
- 업무영역: 18개 업무 사전 기반 분류(감정어 제외)
- 통계: 두 비율 z-검정, OLS 핵심동인(기관 고정효과), IPA, 격차 요인분해, z-score 이상탐지, 연관규칙 Lift
- 공시: 제목 기반 11개 유형 분류, 리스크 지수(제재·소송×5 + 풍문 해명×3 + 정정비율÷10), 플라시보 검정 이벤트 스터디

스토어 리뷰는 불만이 있을 때 더 많이 작성되는 경향이 있으므로 절대값보다 기관 간 상대 비교로 해석해야 합니다.
