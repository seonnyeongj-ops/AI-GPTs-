# 금융 인텔리전스 HUB 설정 가이드

기존 Streamlit 포털은 유지하고 `pages/` 아래에 금융 인텔리전스 HUB를 추가했습니다.

## 1. 설치
```bash
pip install -r requirements.txt
```

## 2. 환경변수
다음 값을 로컬 환경 또는 배포 서비스의 비밀 설정에 등록합니다.

- `GEMINI_API_KEY`: Google AI Studio의 Gemini API 키
- `SUPABASE_URL`: Supabase 프로젝트 URL
- `SUPABASE_SERVICE_ROLE_KEY`: 서버 전용 서비스 키 (공개 저장소나 브라우저 코드에 절대 커밋하지 마세요)

Streamlit Secrets 예시:
```toml
GEMINI_API_KEY = "your-gemini-api-key"
SUPABASE_URL = "https://your-project.supabase.co"
SUPABASE_SERVICE_ROLE_KEY = "your-server-only-key"
```

## 3. 실행
```bash
streamlit run 웹사이트_제작_코드.py
```
사이드바의 페이지 메뉴에서 금융 인텔리전스 HUB를 선택합니다.

## 4. Supabase 테이블
현재 화면은 다음 테이블의 레코드 수를 조회하도록 구성되어 있습니다.

- raw_reputation
- raw_app_reviews
- raw_fss
- processed_data
- sentiment_results
- topic_results
- trend_metrics
- ai_insights
- pipeline_logs

테이블이 없거나 접근 권한이 없으면 해당 테이블은 '확인 필요'로 표시됩니다. 실제 차트와 적재 시각을 구현하려면 현재 프로젝트의 실제 테이블/컬럼 스키마를 매핑해야 합니다.

## 5. 보안 주의
기존 `웹사이트_제작_코드.py`에는 접속 비밀번호가 코드 상수로 저장되어 있습니다. 공개 저장소이므로 해당 값은 더 이상 유효한 비밀번호로 사용하지 말고, 환경변수 기반으로 교체한 뒤 필요하면 기존 값을 회전하세요. API 키와 Supabase 서비스 키는 Git에 올리지 마세요.

## 6. 다음 구현 단계
1. Supabase 실제 스키마와 데이터 샘플 확인
2. 우체국 평판 감성/토픽/키워드 추이 차트 연결
3. 우체국 및 5대 시중은행 앱 리뷰 비교 연결
4. 금감원 API 지표 시계열 연결
5. GitHub Actions 수집 실행 이력과 적재 모니터링 연결
6. Gemini 분석 결과 저장 및 보고서 이력 구성

현재는 실제 데이터가 연결되지 않은 항목에 임의의 숫자를 표시하지 않습니다.
