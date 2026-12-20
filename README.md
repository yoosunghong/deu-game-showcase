# 동의대학교 게임공학과 게임 쇼케이스

학과 학생들이 만든 게임을 유튜브 영상과 빌드 링크로 소개하고, 피드백을 주고받는 사이트입니다. 활동하면 경험치와 코인이 쌓이고, 코인으로 아바타를 꾸밉니다.

게임마다 넣을 수 있는 것 (모두 선택 항목):

| 항목 | 최대 | 저장 위치 | 누가 보나 |
|---|---|---|---|
| 링크 (빌드, 웹 플레이, 출시 페이지, 영상, SNS, 기타, 직접 입력) | 5개 | `games/{id}`의 `links` | 누구나 |
| 이미지 | 10장, 한 장에 약 500KB | `games/{id}/images/{imageId}` | 누구나 |
| 대표 이미지 썸네일 (480x270) | 1장, 약 78KB | `games/{id}`의 `cover` | 누구나 (목록 표지) |
| 팀원 역할, 닉네임 | 8명 | `games/{id}`의 `members` | 누구나 |
| 팀원 연락처 (전화번호나 이메일) | 8명 | `games/{id}/private/contacts` | 이메일 인증 회원만 |
| 출시 여부 (개발 중, 출시) | 1개 | `games/{id}`의 `status` | 누구나 |
| 출시 플랫폼 (스토어) | 출시면 1~8개 | `games/{id}`의 `stores` | 누구나 |
| 좋아요 | 회원마다 1번 | `games/{id}/likes/{uid}`, 수는 `likeCount` | 누구나 |
| 피드백 수 | | `games/{id}`의 `commentCount` | 누구나 |
| 제작자 답글 | 피드백마다 1개 | 피드백의 `reply` | 누구나 |

서버 코드가 없어서 좋아요 수와 피드백 수는 화면이 직접 고칩니다. 대신 보안 규칙이 같은 쓰기에서 좋아요나 피드백을 만들거나 지울 때만 1씩 바뀌도록 막아서 숫자를 부풀릴 수 없습니다.

이미지는 무료 요금제에서 쓸 수 있도록 Cloud Storage 대신 Firestore에 저장합니다. 브라우저에서 긴 변 1600px 이하 WebP로 줄여 올립니다. Firestore 무료 저장 공간은 1GB라서, 게임마다 이미지를 꽉 채워도 약 200개까지 넉넉합니다.

- 화면: GitHub Pages (`docs/` 폴더, 빌드 과정 없음)
- 계정, 게임, 피드백, 프로필: Firebase Authentication, Cloud Firestore
- 가입과 활동은 학교 이메일 또는 사전 등록된 이메일로 가입하고 이메일 인증을 마친 회원만 할 수 있습니다.

## 1. Firebase 연결

1. https://console.firebase.google.com 에서 프로젝트를 만듭니다.
2. **Authentication**을 시작하고 로그인 방법에서 **이메일/비밀번호**를 켭니다.
3. **Authentication > 설정 > 승인된 도메인**에 `yoosung.dev`를 추가합니다.
4. **Firestore Database**를 프로덕션 모드로 만듭니다. 위치는 서울(`asia-northeast3`)을 권합니다.
5. 보안 규칙을 게시합니다: `firebase deploy --only firestore:rules --project deu-game-showcase` (또는 Firestore의 **규칙** 탭에 `firestore.rules`를 붙여 넣고 게시)
6. **프로젝트 설정 > 내 앱**에서 웹 앱을 추가하고, `firebaseConfig` 값을 `docs/js/config.js`의 `FIREBASE`에 넣습니다.

`firebaseConfig`는 공개되어도 되는 값입니다. 데이터는 `firestore.rules`가 보호하므로 5번을 빠뜨리면 안 됩니다.

## 2. GitHub Pages 배포

저장소의 **Settings > Pages**에서 브랜치 `main`, 폴더 `/docs`를 선택합니다. 주소는 https://yoosung.dev/deu-game-showcase/ 입니다.

`docs/` 파일을 고친 뒤에는 커밋 전에 `node tools/stamp.mjs`를 실행합니다. CSS와 JS 주소에 새 버전(`?v=...`)이 붙어서, Cloudflare나 브라우저가 보관한 예전 파일이 새 화면과 섞이지 않습니다.

## 레벨, 코인, 상점

| 활동 | 경험치 | 코인 | 조건 |
|---|---|---|---|
| 가입(이메일 인증) | | 50 | 처음 한 번 |
| 게임 등록 | 100 | 50 | 24시간에 한 번 |
| 피드백 | 20 | 10 | 다른 사람 게임에 10자 이상, 게임마다 한 번 |

레벨 L이 되려면 누적 경험치 `30 × L × (L − 1)`이 필요합니다(2레벨 60, 3레벨 180, 5레벨 600, 10레벨 2700).
상점 아이템은 `docs/js/items.js`에, 그림은 `docs/js/art.js`에 있습니다.

보상과 구매는 서버 함수 없이 보안 규칙이 검사합니다. 경험치와 코인은 같은 쓰기에서 새로 만든 보상 기록(`users/{uid}/rewards`)만큼만 늘릴 수 있고, 보상 기록은 활동마다 한 번만 만들어집니다. 그래서 **보상, 가격, 레벨 조건을 바꾸면 반드시 규칙도 함께 바꿔야 합니다.**

```
node tools/sync-rules.mjs                     # items.js 값을 firestore.rules에 옮겨 적기
firebase deploy --only firestore:rules --project deu-game-showcase
```

## 운영

- **사이트 이름, 소개, 장르:** `docs/js/config.js`에서 바꿉니다. 브라우저 탭의 초기 제목은 `docs/index.html`에 있습니다.
- **관리자:** 가입한 뒤 Authentication의 사용자 목록에서 UID를 복사하고, Firestore에 `admins` 컬렉션을 만들어 문서 ID를 그 UID로 둡니다. 관리자는 모든 게임, 피드백, 프로필을 삭제할 수 있습니다.
- **학교 이메일 주소:** `firestore.rules`의 `member()`와 `docs/js/config.js`의 `SCHOOL_DOMAINS`를 함께 바꾸고 규칙을 다시 게시합니다.
- **기타 이메일:** `docs/js/config.js`의 `EXTRA_EMAILS`와 `firestore.rules`의 `member()`에 소문자 전체 주소를 동일하게 추가하고 규칙과 사이트를 배포합니다. 주소 목록은 공개됩니다. 이메일 인증은 필수입니다.
- Firebase Authentication 자체는 다른 주소의 가입을 막지 못합니다. 그런 계정은 만들어져도 아무것도 쓸 수 없고, Authentication 사용자 목록에서 지우면 됩니다.

## 권한

| 하는 일 | 필요한 조건 |
|---|---|
| 게임, 피드백, 프로필, 상점 보기 | 없음 |
| 게임 등록, 피드백, 아이템 구매, 꾸미기 | 학교 이메일 또는 사전 등록된 이메일로 가입하고 이메일 인증 |
| 게임 수정 | 등록자, 관리자 |
| 게임 삭제 | 등록자, 관리자 |
| 피드백 삭제 | 작성자, 그 게임의 등록자, 관리자 |
| 좋아요 | 회원 (내 게임은 안 됨) |
| 제작자 답글 | 그 게임의 등록자 |
| 신고 | 회원 (게임이나 피드백마다 한 번) |
| 신고 보기와 처리, 게임 숨기기, 첫 화면 추천 | 관리자 (화면 위 관리 메뉴) |
| 숨긴 게임 보기 | 등록자, 관리자 |
| 닉네임 바꾸기 | 본인 (내 아바타 > 계정). 프로필과 내 게임의 등록자 이름이 함께 바뀝니다 |
| 프로필 삭제 | 본인(탈퇴), 관리자 |

## 개발

```
python -m http.server 5178 --directory docs
node test/items.test.mjs
firebase emulators:exec --project demo-showcase "node test/rules.test.mjs"
```

에뮬레이터를 켠 상태에서 `http://localhost:5178/?emulator`로 열면 실제 Firebase 대신 에뮬레이터에 연결됩니다.
