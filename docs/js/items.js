// 레벨, 활동 보상, 아바타 꾸미기 아이템.
// 보상과 가격, 레벨 조건은 firestore.rules에도 들어갑니다. 바꾼 뒤에는 `node tools/sync-rules.mjs`를 실행하세요.

export const REWARD = {
  game: { xp: 100, coins: 50 },     // 게임 등록
  feedback: { xp: 20, coins: 10 },  // 다른 사람 게임에 남긴 피드백 (게임마다 한 번)
  welcome: 50,                      // 가입 축하 코인
  feedbackMin: 10,                  // 보상을 받는 피드백의 최소 글자 수
  gameCooldownHours: 24,            // 게임 등록 보상 간격
};

// 레벨 L이 되는 데 필요한 누적 경험치: 2레벨 60, 3레벨 180, 4레벨 360, 5레벨 600 ...
export const xpFor = level => 30 * level * (level - 1);
export const levelOf = xp => Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 30)) / 2));

export const SKINS = [
  { name: '밝게', color: '#ffe3cc' },
  { name: '보통', color: '#f3c69c' },
  { name: '진하게', color: '#d29a6c' },
  { name: '더 진하게', color: '#8d5a3b' },
];
export const HAIRS = ['짧은 머리', '앞머리', '긴 머리', '삐죽 머리', '민머리'];

export const SLOTS = [
  { id: 'hat', name: '모자' },
  { id: 'face', name: '얼굴' },
  { id: 'top', name: '옷' },
  { id: 'hand', name: '손' },
  { id: 'bg', name: '배경' },
];

export const DEFAULT_LOOK = { skin: 0, hair: 0, hat: '', face: '', top: '', hand: '', bg: '' };

export const ITEMS = [
  { id: 'hat_cap', slot: 'hat', name: '야구 모자', price: 30, level: 1 },
  { id: 'hat_beanie', slot: 'hat', name: '비니', price: 40, level: 1 },
  { id: 'hat_cat', slot: 'hat', name: '고양이 귀', price: 60, level: 2 },
  { id: 'hat_headset', slot: 'hat', name: '게이밍 헤드셋', price: 80, level: 3 },
  { id: 'hat_wizard', slot: 'hat', name: '마법사 모자', price: 150, level: 5 },
  { id: 'hat_crown', slot: 'hat', name: '왕관', price: 300, level: 8 },

  { id: 'face_blush', slot: 'face', name: '볼터치', price: 20, level: 1 },
  { id: 'face_glasses', slot: 'face', name: '뿔테 안경', price: 30, level: 1 },
  { id: 'face_mask', slot: 'face', name: '마스크', price: 40, level: 1 },
  { id: 'face_shades', slot: 'face', name: '선글라스', price: 60, level: 2 },
  { id: 'face_vr', slot: 'face', name: 'VR 고글', price: 120, level: 4 },

  { id: 'top_tee', slot: 'top', name: '하트 티셔츠', price: 40, level: 1 },
  { id: 'top_hoodie', slot: 'top', name: '후드티', price: 50, level: 1 },
  { id: 'top_jacket', slot: 'top', name: '과잠', price: 100, level: 3 },
  { id: 'top_suit', slot: 'top', name: '정장', price: 150, level: 5 },
  { id: 'top_armor', slot: 'top', name: '갑옷', price: 200, level: 6 },
  { id: 'top_cape', slot: 'top', name: '망토', price: 250, level: 7 },

  { id: 'hand_mug', slot: 'hand', name: '커피', price: 30, level: 1 },
  { id: 'hand_pad', slot: 'hand', name: '게임패드', price: 40, level: 1 },
  { id: 'hand_tablet', slot: 'hand', name: '드로잉 태블릿', price: 60, level: 2 },
  { id: 'hand_sword', slot: 'hand', name: '픽셀 검', price: 90, level: 3 },
  { id: 'hand_trophy', slot: 'hand', name: '트로피', price: 400, level: 10 },

  { id: 'bg_dots', slot: 'bg', name: '도트', price: 30, level: 1 },
  { id: 'bg_stripes', slot: 'bg', name: '사선', price: 30, level: 1 },
  { id: 'bg_grid', slot: 'bg', name: '모눈', price: 40, level: 2 },
  { id: 'bg_stars', slot: 'bg', name: '별밤', price: 80, level: 3 },
  { id: 'bg_code', slot: 'bg', name: '코드 화면', price: 100, level: 4 },
  { id: 'bg_spot', slot: 'bg', name: '스포트라이트', price: 200, level: 6 },
];
export const itemById = id => ITEMS.find(i => i.id === id);
