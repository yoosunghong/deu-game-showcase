// 사이트 이름과 Firebase 연결 정보는 이 파일에서만 바꾸면 됩니다.
export const SITE = {
  name: '동의대학교 게임공학과',
  tab: '게임공학과 GameShowcase', // 브라우저 탭에 보이는 이름
  intro: '게임공학과 학생들이 만든 게임입니다. 영상을 보고, 직접 플레이하고, 만든 사람에게 피드백을 남겨 주세요.',
};

// 학교 이메일과 사전에 등록된 기타 이메일로 가입하고 활동할 수 있습니다.
// 화면 안내용입니다. 실제로 막는 곳은 firestore.rules의 member()이니 함께 바꾸세요.
export const SCHOOL_DOMAINS = ['office.deu.ac.kr', 'g.deu.ac.kr'];
export const SCHOOL_DOMAIN = SCHOOL_DOMAINS[0]; // 입력 칸 예시에 쓰는 대표 주소
export const SCHOOL_LABEL = SCHOOL_DOMAINS.map(d => '@' + d).join(', ');
export const EXTRA_EMAILS = ['hanpro93@naver.com'];
export const isSchool = email => {
  const value = String(email || '').toLowerCase();
  return /^[^@]+@[^@]+$/.test(value) && (SCHOOL_DOMAINS.includes(value.split('@')[1]) || EXTRA_EMAILS.includes(value));
};

export const GENRES = ['액션', '플랫포머', '퍼즐', 'RPG', '전략', '시뮬레이션', '캐주얼', '공포', '기타'];
export const PLATFORMS = ['Windows', 'macOS', '웹 브라우저', 'Android', 'iOS', 'VR'];
// 출시 여부. 출시면 출시 플랫폼(스토어)을 고르거나 직접 적습니다(최대 8개, 30자까지).
export const STATUS = { dev: '개발 중', released: '출시' };
export const STORES = ['Steam', 'Google Play', 'App Store', 'itch.io', 'Epic Games Store', 'Nintendo eShop', 'PlayStation Store', 'Microsoft Store', '웹사이트'];
// 신고 사유
export const REASONS = { inappropriate: '부적절한 내용', spam: '광고나 도배', copyright: '저작권 침해', privacy: '개인정보 노출', etc: '기타' };

// Firebase 콘솔 > 프로젝트 설정 > 내 앱에 나오는 firebaseConfig 값입니다.
// 이 값은 원래 공개되는 값이라 GitHub에 올려도 됩니다. 실제 보호는 firestore.rules가 합니다.
export const FIREBASE = {
  apiKey: 'AIzaSyA4593NcvxZ5mTiqfapw0jhwtLJoJ9tRa4',
  authDomain: 'deu-game-showcase.firebaseapp.com',
  projectId: 'deu-game-showcase',
  storageBucket: 'deu-game-showcase.firebasestorage.app',
  messagingSenderId: '510861794511',
  appId: '1:510861794511:web:53092a4e1d942b19f02bba',
};
