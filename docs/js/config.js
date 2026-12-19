// 사이트 이름과 Firebase 연결 정보는 이 파일에서만 바꾸면 됩니다.
export const SITE = {
  name: '동의대학교 게임공학과',
  intro: '게임공학과 학생들이 만든 게임입니다. 영상을 보고, 직접 플레이하고, 만든 사람에게 피드백을 남겨 주세요.',
};

// 이 도메인과 하위 도메인의 이메일로만 게임을 등록할 수 있습니다. 댓글은 어떤 이메일이든 됩니다.
// 화면 안내용입니다. 실제로 막는 곳은 firestore.rules의 schoolEmail()이니 함께 바꾸세요.
export const SCHOOL_DOMAIN = 'deu.ac.kr';

export const GENRES = ['액션', '플랫포머', '퍼즐', 'RPG', '전략', '시뮬레이션', '캐주얼', '공포', '기타'];
export const PLATFORMS = ['Windows', 'macOS', '웹 브라우저', 'Android', 'iOS', 'VR'];

// null이면 체험 모드(이 브라우저에만 저장)로 동작합니다.
// Firebase 콘솔 > 프로젝트 설정 > 내 앱에 나오는 firebaseConfig 값을 넣으면 실제 서비스로 바뀝니다.
// 이 값은 원래 공개되는 값이라 GitHub에 올려도 됩니다. 실제 보호는 firestore.rules가 합니다.
export const FIREBASE = {
  apiKey: 'AIzaSyA4593NcvxZ5mTiqfapw0jhwtLJoJ9tRa4',
  authDomain: 'deu-game-showcase.firebaseapp.com',
  projectId: 'deu-game-showcase',
  storageBucket: 'deu-game-showcase.firebasestorage.app',
  messagingSenderId: '510861794511',
  appId: '1:510861794511:web:53092a4e1d942b19f02bba',
};
