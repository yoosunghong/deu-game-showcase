# 동의대학교 게임공학과 게임 쇼케이스

학과 학생들이 만든 게임을 유튜브 영상과 빌드 링크로 소개하고, 가입한 사람이 피드백을 남기는 사이트입니다.

- 화면: GitHub Pages (`docs/` 폴더, 빌드 과정 없음)
- 계정, 게임 목록, 댓글: Firebase Authentication, Cloud Firestore

`docs/js/config.js`의 `FIREBASE`가 `null`이면 체험 모드로 동작하며, 데이터가 그 브라우저에만 저장됩니다.

## 1. Firebase 연결

1. https://console.firebase.google.com 에서 프로젝트를 만듭니다.
2. **Authentication**을 시작하고 로그인 방법에서 **이메일/비밀번호**를 켭니다.
3. **Authentication > 설정 > 승인된 도메인**에 `yoosung.dev`를 추가합니다.
4. **Firestore Database**를 프로덕션 모드로 만듭니다. 위치는 서울(`asia-northeast3`)을 권합니다.
5. Firestore의 **규칙** 탭에 `firestore.rules` 내용을 전부 붙여 넣고 게시합니다.
6. **프로젝트 설정 > 내 앱**에서 웹 앱을 추가하고, `firebaseConfig` 값을 `docs/js/config.js`의 `FIREBASE`에 넣습니다.

`firebaseConfig`는 공개되어도 되는 값입니다. 데이터는 `firestore.rules`가 보호하므로 5번을 빠뜨리면 안 됩니다.

## 2. GitHub Pages 배포

저장소의 **Settings > Pages**에서 브랜치 `main`, 폴더 `/docs`를 선택합니다. 주소는 https://yoosung.dev/deu-game-showcase/ 입니다.

## 운영

- **사이트 이름, 소개, 장르:** `docs/js/config.js`에서 바꿉니다. 브라우저 탭의 초기 제목은 `docs/index.html`에 있습니다.
- **관리자:** 가입한 뒤 Authentication의 사용자 목록에서 UID를 복사하고, Firestore에 `admins` 컬렉션을 만들어 문서 ID를 그 UID로 둡니다. 관리자는 모든 게임과 댓글을 삭제할 수 있습니다.
- **게임 등록용 학교 이메일:** `firestore.rules`의 `schoolEmail()`과 `docs/js/config.js`의 `SCHOOL_DOMAIN`을 함께 바꾸고, 규칙을 다시 게시합니다.

## 권한

| 하는 일 | 필요한 조건 |
|---|---|
| 게임과 댓글 보기 | 없음 |
| 댓글 쓰기 | 로그인 |
| 게임 등록, 수정 | 학교 이메일로 가입하고 이메일 인증 (수정은 등록자만) |
| 게임 삭제 | 등록자, 관리자 |
| 댓글 삭제 | 작성자, 그 게임의 등록자, 관리자 |

## 개발

```
python -m http.server 5178 --directory docs
firebase emulators:exec --project demo-showcase "node test/rules.test.mjs"
```

에뮬레이터를 켠 상태에서 `http://localhost:5178/?emulator`로 열면 실제 Firebase 대신 에뮬레이터에 연결됩니다.
