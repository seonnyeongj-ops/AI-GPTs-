// 비교 대상 기관과 수집 소스 설정
export const INSTITUTIONS = [
  { id: 'post', name: '우체국', query: '우체국',
    android: [
      { appId: 'com.epost.psf.sdsi', title: '우체국뱅킹', kind: 'bank' },
      { appId: 'com.epost.psf.ss', title: '우체국페이', kind: 'card' },
    ],
    ios: [554920991, 560038270, 1288387246] },
  { id: 'kb', name: 'KB국민', query: 'KB국민은행',
    android: [
      { appId: 'com.kbstar.kbbank', title: 'KB스타뱅킹', kind: 'bank' },
      { appId: 'com.kbcard.cxh.appcard', title: 'KB Pay', kind: 'card' },
    ],
    ios: [373742138, 695436326] },
  { id: 'shinhan', name: '신한', query: '신한은행',
    android: [
      { appId: 'com.shinhan.sbanking', title: '신한 슈퍼SOL', kind: 'bank' },
      { appId: 'com.shcard.smartpay', title: '신한 SOL페이', kind: 'card' },
    ],
    ios: [357484932, 572462317] },
  { id: 'hana', name: '하나', query: '하나은행',
    android: [
      { appId: 'com.hanabank.oqf', title: '하나원큐', kind: 'bank' },
      { appId: 'com.hanaskcard.paycla', title: '하나Pay', kind: 'card' },
    ],
    ios: [6743190232, 847268987] },
  { id: 'woori', name: '우리', query: '우리은행',
    android: [
      { appId: 'com.wooribank.smart.npib', title: '우리WON뱅킹', kind: 'bank' },
      { appId: 'com.wooricard.smartapp', title: '우리WON카드', kind: 'card' },
    ],
    ios: [1470181651, 1499598869] },
  { id: 'nh', name: 'NH농협', query: 'NH농협은행',
    android: [
      { appId: 'nh.smart.banking', title: 'NH스마트뱅킹', kind: 'bank' },
      { appId: 'com.nonghyup.nhallonebank', title: 'NH올원뱅크', kind: 'bank' },
      { appId: 'nh.smart.nhallonepay', title: 'NH pay', kind: 'card' },
    ],
    ios: [1444712671, 1641628055, 1177889176] },
];

export const CATEGORIES = [
  { id: 'app', label: '앱 리뷰' },
  { id: 'prod', label: '예적금·대출' },
  { id: 'card', label: '카드·페이' },
  { id: 'event', label: '이벤트' },
  { id: 'ins', label: '보험' },
];

// 네이버 검색 API 주제별 검색어 (기관 검색어 뒤에 붙음)
export const NAVER_TOPICS = {
  prod: ['예금', '적금 금리', '대출'],
  card: ['체크카드', '신용카드'],
  event: ['이벤트'],
  ins: ['보험'],
  app: ['앱'],
};

export const MONTHS = 12; // 분석 기간 (개월)
export const MAX_REVIEWS_PER_APP = 8000;
