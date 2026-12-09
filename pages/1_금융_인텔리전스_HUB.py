import os
from datetime import datetime, timezone

import pandas as pd
import streamlit as st

st.set_page_config(
    page_title="금융 인텔리전스 HUB",
    page_icon="📡",
    layout="wide",
)

# --- Secrets: configure in Streamlit secrets or deployment environment ---
def get_secret(name: str):
    try:
        value = st.secrets.get(name)
        if value:
            return value
    except Exception:
        pass
    return os.getenv(name)

GEMINI_API_KEY = get_secret("GEMINI_API_KEY")
SUPABASE_URL = get_secret("SUPABASE_URL")
SUPABASE_KEY = get_secret("SUPABASE_SERVICE_ROLE_KEY") or get_secret("SUPABASE_ANON_KEY")

TABLES = [
    ("raw_reputation", "우체국 평판 원문", "Raw"),
    ("raw_app_reviews", "은행 앱 리뷰 원문", "Raw"),
    ("raw_fss", "금감원 API 원문", "Raw"),
    ("processed_data", "정제 데이터", "Clean"),
    ("sentiment_results", "감성 분석 결과", "Analysis"),
    ("topic_results", "토픽 분석 결과", "Analysis"),
    ("trend_metrics", "시계열 지표", "Analysis"),
    ("ai_insights", "AI 인사이트", "Analysis"),
    ("pipeline_logs", "파이프라인 로그", "Monitoring"),
]

@st.cache_resource(show_spinner=False)
def get_supabase():
    if not SUPABASE_URL or not SUPABASE_KEY:
        return None
    from supabase import create_client
    return create_client(SUPABASE_URL, SUPABASE_KEY)

def get_table_count(client, table_name):
    try:
        result = client.table(table_name).select("*", count="exact").limit(1).execute()
        return result.count if result.count is not None else 0, None
    except Exception as exc:
        return None, str(exc)

@st.cache_resource(show_spinner=False)
def get_gemini_client(api_key):
    from google import genai
    return genai.Client(api_key=api_key)

# --- Theme ---
st.markdown("""
<style>
  .block-container {padding-top: 1.6rem; max-width: 1500px;}
  [data-testid="stMetric"] {background: #111f33; border: 1px solid #263b55;
    padding: 15px 18px; border-radius: 12px;}
  div[data-testid="stMetricLabel"] {color: #9fb4ca;}
  div[data-testid="stMetricValue"] {color: #f3f7fb;}
  .hub-subtitle {color: #91a8bf; font-size: 0.92rem; margin-top: -0.6rem;}
  .status-ok {color: #21b78a; font-weight: 700;}
  .status-warn {color: #e7a83e; font-weight: 700;}
</style>
""", unsafe_allow_html=True)

with st.sidebar:
    st.title("📡 FIN INTELLIGENCE")
    st.caption("금융 데이터 수집 · 분석 · 인사이트")
    page_choice = st.radio(
        "WORKSPACE",
        ["통합 HUB", "우체국 평판 분석", "은행 앱 리뷰 비교", "금감원 데이터 분석", "데이터 모니터링"],
        label_visibility="collapsed",
    )
    st.divider()
    st.caption("DATA PIPELINE")
    st.write("GitHub Actions → Supabase → Gemini → HUB")
    st.caption(f"화면 기준 시각: {datetime.now().strftime('%Y-%m-%d %H:%M')}")

st.title("금융 인텔리전스 센터")
st.markdown('<p class="hub-subtitle">금융 데이터 파이프라인과 AI 분석 결과를 한 곳에서 관리합니다.</p>', unsafe_allow_html=True)

client = get_supabase()
gemini_ready = bool(GEMINI_API_KEY)
supabase_ready = client is not None

# Connection status
c1, c2, c3 = st.columns(3)
c1.metric("Gemini API", "연결 설정 완료" if gemini_ready else "키 설정 필요")
c2.metric("Supabase", "연결 설정 완료" if supabase_ready else "키 설정 필요")
c3.metric("분석 모듈", "5개", help="통합 HUB 및 4개 분석/모니터링 영역")

st.divider()

if page_choice == "통합 HUB":
    st.subheader("운영 현황")
    counts = []
    errors = []
    if client:
        for table, label, layer in TABLES:
            count, error = get_table_count(client, table)
            counts.append({"데이터 영역": layer, "테이블": table, "설명": label,
                           "레코드 수": count if count is not None else "확인 필요",
                           "상태": "정상" if error is None else "테이블/권한 확인"})
            if error:
                errors.append((table, error))
    else:
        counts = [{"데이터 영역": layer, "테이블": table, "설명": label,
                   "레코드 수": "연결 후 표시", "상태": "설정 필요"}
                  for table, label, layer in TABLES]

    numeric_counts = [r["레코드 수"] for r in counts if isinstance(r["레코드 수"], int)]
    total = sum(numeric_counts) if numeric_counts else None
    raw_total = sum(r["레코드 수"] for r in counts if r["데이터 영역"] == "Raw" and isinstance(r["레코드 수"], int))
    analysis_total = sum(r["레코드 수"] for r in counts if r["데이터 영역"] == "Analysis" and isinstance(r["레코드 수"], int))
    m1, m2, m3 = st.columns(3)
    m1.metric("전체 레코드", f"{total:,}" if total is not None else "—")
    m2.metric("Raw 데이터", f"{raw_total:,}" if supabase_ready else "—")
    m3.metric("Analysis 데이터", f"{analysis_total:,}" if supabase_ready else "—")

    left, right = st.columns([1.35, 1])
    with left:
        st.markdown("#### Supabase 적재 현황")
        st.dataframe(pd.DataFrame(counts), use_container_width=True, hide_index=True)
    with right:
        st.markdown("#### 파이프라인 구성")
        pipeline = pd.DataFrame([
            {"단계": "수집", "도구": "GitHub Actions", "상태": "외부 워크플로우 연동 필요"},
            {"단계": "저장", "도구": "Supabase", "상태": "연결 완료" if supabase_ready else "키 설정 필요"},
            {"단계": "분석", "도구": "Gemini API", "상태": "연결 완료" if gemini_ready else "키 설정 필요"},
            {"단계": "서비스", "도구": "Streamlit", "상태": "현재 화면"},
        ])
        st.dataframe(pipeline, use_container_width=True, hide_index=True)
    if errors:
        with st.expander("테이블 조회 오류 상세"):
            for table, error in errors:
                st.warning(f"{table}: {error}")

    st.divider()
    st.subheader("Gemini AI 금융 브리핑")
    st.caption("수집 데이터 또는 집계 결과를 입력하면 Gemini가 핵심 이슈와 시사점을 구조화해 요약합니다.")
    source_text = st.text_area(
        "분석할 데이터 / 지표 / VOC 요약",
        height=160,
        placeholder="예: 최근 7일간 우체국 앱 리뷰 1,240건 중 로그인 오류 관련 부정 리뷰가 전주 대비 18% 증가...",
    )
    if st.button("AI 브리핑 생성", type="primary", disabled=not (gemini_ready and source_text.strip())):
        try:
            with st.spinner("Gemini가 데이터를 분석하고 있습니다..."):
                gclient = get_gemini_client(GEMINI_API_KEY)
                response = gclient.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=(
                        "당신은 금융기관 데이터 분석가입니다. 제공된 데이터만 근거로 분석하세요. "
                        "확인되지 않은 원인이나 수치를 만들어내지 마세요. "
                        "다음 형식으로 한국어 보고서를 작성하세요: "
                        "1) 핵심 요약 2) 주요 변화 3) 고객/시장 영향 4) 추가 확인 사항 5) 실행 제안.\n\n"
                        + source_text
                    ),
                )
            st.markdown(response.text or "분석 결과가 비어 있습니다.")
        except Exception as exc:
            st.error(f"Gemini 요청에 실패했습니다. API 키, 모델 접근 권한 및 할당량을 확인하세요. ({exc})")

elif page_choice == "우체국 평판 분석":
    st.subheader("우체국 평판 분석")
    st.info("평판 원문·감성 점수·토픽 결과 테이블을 연결하면 키워드 추이, 감성 분포, 주요 이슈를 시각화할 수 있습니다.")
    st.caption("연결 대상: raw_reputation · processed_data · sentiment_results · topic_results · trend_metrics")

elif page_choice == "은행 앱 리뷰 비교":
    st.subheader("은행 앱 리뷰 비교")
    st.info("우체국 및 5대 시중은행의 리뷰 데이터가 적재되면 기관별 평점, 감성, 불편 요인과 개선 우선순위를 비교합니다.")
    st.caption("연결 대상: raw_app_reviews · processed_data · sentiment_results · topic_results")

elif page_choice == "금감원 데이터 분석":
    st.subheader("금감원 금융 데이터 분석")
    st.info("금감원 Open API 응답을 Supabase에 적재한 뒤 지표 추이, 업권 비교, 이상 변화를 분석합니다.")
    st.caption("연결 대상: raw_fss · processed_data · trend_metrics · ai_insights")

else:
    st.subheader("데이터 수집 모니터링")
    st.caption("테이블별 적재 건수는 위 Supabase 현황과 동일한 연결 정보를 사용합니다.")
    if client:
        monitor_rows = []
        for table, label, layer in TABLES:
            count, error = get_table_count(client, table)
            monitor_rows.append({
                "데이터 영역": layer,
                "테이블": table,
                "설명": label,
                "레코드 수": count if count is not None else "확인 필요",
                "상태": "정상" if error is None else "테이블/권한 확인",
            })
        st.dataframe(pd.DataFrame(monitor_rows), use_container_width=True, hide_index=True)
    else:
        st.warning("SUPABASE_URL 및 SUPABASE_SERVICE_ROLE_KEY(또는 읽기 권한이 있는 SUPABASE_ANON_KEY)를 설정하면 테이블별 건수를 확인할 수 있습니다.")

st.divider()
st.caption("주의: 실제 적재 건수와 파이프라인 실행 상태는 Supabase 스키마 및 GitHub Actions 워크플로우 연결 후 표시됩니다. 현재 미연결 항목은 임의의 실데이터로 표시하지 않습니다.")
