-- 금융 인텔리전스 HUB · Supabase 스키마
-- Supabase 대시보드 → SQL Editor에서 한 번 실행하세요.
-- 쓰기는 GitHub Actions(service_role 키)만 수행하고, 웹은 서버에서만 읽습니다(RLS 활성화, 공개 정책 없음).

create table if not exists pipeline_logs (
  id bigserial primary key,
  workflow text not null,              -- app-reviews | reputation | fss-data
  step text not null,
  status text not null check (status in ('success','failure','running')),
  rows integer,
  message text,
  run_url text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists pipeline_logs_started_idx on pipeline_logs (started_at desc);

-- 기관 × 월 지표 (리뷰 수 · 평균 별점 · 부정률 · 순감성)
create table if not exists trend_metrics (
  inst text not null, month text not null,
  reviews integer, avg_star numeric, neg_rate numeric, net numeric,
  updated_at timestamptz not null default now(),
  primary key (inst, month)
);

-- 기관 × 업무영역 감성 (ABSA)
create table if not exists topic_results (
  inst text not null, aspect text not null, label text,
  mentions integer, share numeric, neg_rate numeric, avg_star numeric,
  updated_at timestamptz not null default now(),
  primary key (inst, aspect)
);

-- 기관 전체 감성 요약
create table if not exists sentiment_results (
  inst text primary key, name text,
  reviews integer, avg_star numeric, neg_rate numeric, pos_rate numeric, net numeric,
  reply_rate numeric, reply_days numeric,
  updated_at timestamptz not null default now()
);

-- 공시 그룹 요약
create table if not exists raw_fss (
  group_id text primary key, name text, filings integer, risk_index numeric,
  roa numeric, roe numeric, events jsonb,
  updated_at timestamptz not null default now()
);

-- AI 인사이트 / 월간 스냅샷
create table if not exists ai_insights (
  id text primary key,                 -- 예: reputation-2026-10
  kind text not null, period text, payload jsonb not null,
  created_at timestamptz not null default now()
);

-- 원문 보관이 필요할 때 사용 (현재 파이프라인은 개인정보 최소화를 위해 원문을 적재하지 않음)
create table if not exists raw_app_reviews (id text primary key, inst text, app text, date date, score int, text text, version text, created_at timestamptz default now());
create table if not exists raw_reputation (id text primary key, inst text, source text, date date, title text, url text, created_at timestamptz default now());
create table if not exists processed_data (id bigserial primary key, kind text, payload jsonb, created_at timestamptz default now());

alter table pipeline_logs enable row level security;
alter table trend_metrics enable row level security;
alter table topic_results enable row level security;
alter table sentiment_results enable row level security;
alter table raw_fss enable row level security;
alter table ai_insights enable row level security;
alter table raw_app_reviews enable row level security;
alter table raw_reputation enable row level security;
alter table processed_data enable row level security;
