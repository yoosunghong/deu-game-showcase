// 실제 서비스: Firebase 로그인(Auth)과 데이터베이스(Firestore)를 사용합니다.
import { FIREBASE } from './config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import * as A from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import * as F from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

// 개발용: localhost에서 ?emulator를 붙이면 로컬 에뮬레이터에 연결합니다.
const emulator = location.hostname === 'localhost' && new URLSearchParams(location.search).has('emulator');
const app = initializeApp(emulator ? { apiKey: 'demo', projectId: 'demo-showcase' } : FIREBASE);
const auth = A.getAuth(app), db = F.getFirestore(app);
if (emulator) {
  A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
auth.languageCode = 'ko';

const MESSAGES = {
  'auth/email-already-in-use': '이미 가입된 이메일입니다.',
  'auth/invalid-email': '이메일 형식을 확인해 주세요.',
  'auth/weak-password': '비밀번호를 더 길게 정해 주세요.',
  'auth/invalid-credential': '이메일 또는 비밀번호가 맞지 않습니다.',
  'auth/wrong-password': '비밀번호가 맞지 않습니다.',
  'auth/user-not-found': '이메일 또는 비밀번호가 맞지 않습니다.',
  'auth/too-many-requests': '시도가 너무 많았습니다. 잠시 후 다시 해 주세요.',
  'auth/network-request-failed': '인터넷 연결을 확인해 주세요.',
  'permission-denied': '권한이 없습니다. 로그인과 이메일 인증 상태를 확인해 주세요.',
  'unavailable': '서버에 연결하지 못했습니다. 잠시 후 다시 해 주세요.',
};
const wrap = fn => async (...args) => {
  try { return await fn(...args); } catch (e) { console.error(e); throw new Error(MESSAGES[e.code] || '문제가 생겼습니다. 잠시 후 다시 해 주세요.'); }
};

let notify = () => {}, joining = false;
async function emit() {
  const u = auth.currentUser;
  if (!u) return notify(null);
  const admin = await F.getDoc(F.doc(db, 'admins', u.uid)).then(d => d.exists(), () => false);
  if (auth.currentUser === u) notify({ uid: u.uid, name: u.displayName || '이름 없음', email: u.email, verified: u.emailVerified, admin });
}
const author = () => ({ uid: auth.currentUser.uid, name: auth.currentUser.displayName });
const read = d => ({ ...d.data(), id: d.id, createdAt: d.data().createdAt?.toMillis() ?? Date.now() });
const games = F.collection(db, 'games');
const comments = gid => F.collection(db, 'games', gid, 'comments');

export const demo = false;
export function onUser(cb) { notify = cb; A.onAuthStateChanged(auth, () => { if (!joining) emit(); }); }
export const signup = wrap(async (name, email, password) => {
  joining = true;
  try {
    const { user } = await A.createUserWithEmailAndPassword(auth, email, password);
    await A.updateProfile(user, { displayName: name });
    await user.getIdToken(true); // 닉네임이 들어간 새 토큰을 받아야 보안 규칙을 통과합니다.
    await A.sendEmailVerification(user).catch(console.error); // 실패해도 나중에 다시 보낼 수 있습니다.
  } finally { joining = false; if (auth.currentUser) await emit(); } // 실패했을 때는 화면을 다시 그리지 않아야 오류 메시지가 남습니다.
});
export const login = wrap((email, password) => A.signInWithEmailAndPassword(auth, email, password));
export const logout = wrap(() => A.signOut(auth));
export const resetPassword = wrap(email => A.sendPasswordResetEmail(auth, email));
export const sendVerify = wrap(() => A.sendEmailVerification(auth.currentUser));
export const refresh = wrap(async () => { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); await emit(); });
export const deleteAccount = wrap(async password => {
  const u = auth.currentUser;
  await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password));
  await A.deleteUser(u);
});

export const listGames = wrap(async () => (await F.getDocs(F.query(games, F.orderBy('createdAt', 'desc')))).docs.map(read));
export const getGame = wrap(async gid => { const d = await F.getDoc(F.doc(games, gid)); return d.exists() ? read(d) : null; });
export const saveGame = wrap(async (gid, data) => {
  if (gid) { await F.updateDoc(F.doc(games, gid), data); return gid; }
  const u = author();
  return (await F.addDoc(games, { ...data, ownerId: u.uid, ownerName: u.name, createdAt: F.serverTimestamp() })).id;
});
export const deleteGame = wrap(async gid => {
  const { docs } = await F.getDocs(comments(gid)); // 하위 댓글은 자동으로 지워지지 않아서 먼저 지웁니다.
  for (let i = 0; i < docs.length; i += 400) {
    const batch = F.writeBatch(db);
    docs.slice(i, i + 400).forEach(d => batch.delete(d.ref));
    await batch.commit();
  }
  await F.deleteDoc(F.doc(games, gid));
});
export const listComments = wrap(async gid => (await F.getDocs(F.query(comments(gid), F.orderBy('createdAt', 'desc')))).docs.map(read));
export const addComment = wrap(async (gid, text) => {
  const u = author();
  await F.addDoc(comments(gid), { text, authorId: u.uid, authorName: u.name, createdAt: F.serverTimestamp() });
});
export const deleteComment = wrap((gid, cid) => F.deleteDoc(F.doc(comments(gid), cid)));
