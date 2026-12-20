// Firebase 로그인(Auth)과 데이터베이스(Firestore)를 사용합니다.
import { FIREBASE, isSchool } from './config.js?v=8cb50e1612';
import { REWARD, DEFAULT_LOOK, itemById, levelOf } from './items.js?v=8cb50e1612';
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
  'auth/email-already-in-use': '이미 가입된 이메일입니다. 로그인해 주세요.',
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
  try { return await fn(...args); } catch (e) { console.error(e); throw new Error(e.friendly || MESSAGES[e.code] || '문제가 생겼습니다. 잠시 후 다시 해 주세요.'); }
};

const games = F.collection(db, 'games');
const comments = gid => F.collection(db, 'games', gid, 'comments');
const userRef = uid => F.doc(db, 'users', uid);
const rewardRef = rid => F.doc(db, 'users', auth.currentUser.uid, 'rewards', rid);
const millis = t => t?.toMillis?.() ?? null;
const read = d => ({ ...d.data(), id: d.id, createdAt: millis(d.data().createdAt) ?? Date.now() });
// 예전 형식(youtubeId, buildUrl 한 개씩)으로 저장된 게임도 링크 목록으로 읽습니다.
const readGame = d => {
  const g = read(d);
  if (!g.links) g.links = [g.buildUrl && { kind: 'build', url: g.buildUrl }, g.youtubeId && { kind: 'video', url: `https://youtu.be/${g.youtubeId}` }].filter(Boolean);
  delete g.buildUrl; delete g.youtubeId;
  g.likeCount ||= 0; g.commentCount ||= 0; g.hidden = !!g.hidden; g.featured = !!g.featured; g.status ||= 'dev'; g.stores ||= []; delete g.category;
  g.updatedAt = millis(g.updatedAt) ?? g.createdAt;
  return g;
};
const toProfile = d => ({ name: d.name, xp: d.xp, coins: d.coins, owned: [...d.owned], look: { ...DEFAULT_LOOK, ...d.look }, gameAt: millis(d.gameAt) });

let notify = () => {}, joining = false, profile = null;

// 처음 로그인한 회원에게는 프로필(레벨 1, 가입 축하 코인)을 만들어 줍니다.
async function loadProfile(u) {
  const ref = userRef(u.uid), d = await F.getDoc(ref);
  if (d.exists()) return toProfile(d.data());
  await F.setDoc(ref, { name: u.displayName, xp: 0, coins: REWARD.welcome, owned: [], look: { ...DEFAULT_LOOK }, last: '', gameAt: null, createdAt: F.serverTimestamp() });
  return { xp: 0, coins: REWARD.welcome, owned: [], look: { ...DEFAULT_LOOK }, gameAt: null };
}
async function emit() {
  const u = auth.currentUser;
  if (!u) { profile = null; return notify(null); }
  // 다른 탭에서 인증 링크를 눌렀을 수 있으니, 미인증 상태면 한 번 새로 확인합니다.
  // 보안 규칙은 토큰에 적힌 인증 여부를 보므로, 토큰이 예전 상태면 새로 받습니다.
  if (!u.emailVerified) await u.reload().catch(() => {});
  // 계정이 지워졌거나 로그인이 만료되면 토큰을 받지 못합니다. 이때는 로그아웃해서 '불러오는 중'에 멈추지 않게 합니다.
  const token = await u.getIdTokenResult().catch(e => { console.warn(e); return null; });
  if (!token) return A.signOut(auth);
  if (u.emailVerified && !token.claims.email_verified) await u.getIdToken(true).catch(console.error);
  const member = u.emailVerified && isSchool(u.email);
  const [admin, prof] = await Promise.all([
    F.getDoc(F.doc(db, 'admins', u.uid)).then(d => d.exists(), () => false),
    member ? loadProfile(u).catch(e => { console.error(e); return null; }) : null,
  ]);
  if (auth.currentUser !== u) return;
  profile = prof;
  notify({ uid: u.uid, name: u.displayName || '이름 없음', email: u.email, verified: u.emailVerified, member, admin, profile });
}

// 보상을 받을 수 있으면 보상과 함께 저장하고, 규칙에 막히면 보상 없이 다시 저장합니다.
function grant(batch, kind, rid, game, comment = '') {
  const r = REWARD[kind];
  batch.set(rewardRef(rid), { kind, game, comment, xp: r.xp, coins: r.coins, at: F.serverTimestamp() });
  batch.update(userRef(auth.currentUser.uid), { xp: F.increment(r.xp), coins: F.increment(r.coins), last: rid, ...(kind === 'game' && { gameAt: F.serverTimestamp() }) });
}
async function save(write, kind, eligible) {
  if (eligible) {
    try {
      await write(true);
      const r = REWARD[kind], before = levelOf(profile.xp);
      profile.xp += r.xp; profile.coins += r.coins;
      if (kind === 'game') profile.gameAt = Date.now();
      const after = levelOf(profile.xp);
      return { ...r, levelUp: after > before ? after : 0 };
    } catch (e) { if (e.code !== 'permission-denied') throw e; console.warn('보상 없이 다시 저장합니다.', e); }
  }
  await write(false);
  return null;
}
export const gameRewardReadyAt = () => profile?.gameAt ? profile.gameAt + REWARD.gameCooldownHours * 3600e3 : 0;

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
// 닉네임 바꾸기: 로그인 정보, 프로필, 내가 등록한 게임의 등록자 이름을 함께 바꿉니다.
// 피드백에 적힌 이름은 화면이 프로필의 새 닉네임으로 보여 줍니다.
export const rename = wrap(async name => {
  const u = auth.currentUser;
  await A.updateProfile(u, { displayName: name });
  await u.getIdToken(true); // 새 닉네임이 들어간 토큰이어야 보안 규칙을 통과합니다.
  if (profile) await F.updateDoc(userRef(u.uid), { name });
  const mine = await F.getDocs(F.query(games, F.where('ownerId', '==', u.uid)));
  for (const d of mine.docs) await F.updateDoc(d.ref, { ownerName: name }).catch(console.warn);
  await emit();
});
export const login = wrap((email, password) => A.signInWithEmailAndPassword(auth, email, password));
export const logout = wrap(() => A.signOut(auth));
export const resetPassword = wrap(email => A.sendPasswordResetEmail(auth, email));
export const sendVerify = wrap(() => A.sendEmailVerification(auth.currentUser));
export const refresh = wrap(async () => { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); await emit(); });
export const deleteAccount = wrap(async password => {
  const u = auth.currentUser;
  await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password));
  await F.deleteDoc(userRef(u.uid)).catch(console.error);
  await A.deleteUser(u);
});
// 이메일을 잘못 적어 인증할 수 없을 때: 인증 전 계정만 지웁니다. 프로필은 인증 뒤에 만들어지므로 지울 것이 없습니다.
export const cancelSignup = wrap(async password => {
  const u = auth.currentUser;
  if (u.emailVerified) throw Object.assign(new Error(), { friendly: '이미 인증된 계정입니다. 내 아바타 화면에서 탈퇴할 수 있습니다.' });
  await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password));
  await A.deleteUser(u);
});

const byNew = list => list.sort((a, b) => b.createdAt - a.createdAt);
// 숨긴 게임은 빼고 읽습니다. 정렬은 화면에서 합니다.
export const listGames = wrap(async () => byNew((await F.getDocs(F.query(games, F.where('hidden', '==', false)))).docs.map(readGame)));
export const listMyGames = wrap(async uid => byNew((await F.getDocs(F.query(games, F.where('ownerId', '==', uid)))).docs.map(readGame)));
export const listHiddenGames = wrap(async () => byNew((await F.getDocs(F.query(games, F.where('hidden', '==', true)))).docs.map(readGame)));
export const getGame = wrap(async gid => { const d = await F.getDoc(F.doc(games, gid)); return d.exists() ? readGame(d) : null; });
// 팀원 연락처는 학교 메일 인증 회원만 볼 수 있도록 games/{id}/private/contacts에 따로 둡니다.
const contactsRef = gid => F.doc(db, 'games', gid, 'private', 'contacts');
// 팀원 순서대로 연락처 목록. 볼 수 없거나 없으면 빈 목록입니다.
export const getContacts = async gid => F.getDoc(contactsRef(gid)).then(d => d.exists() ? d.data().list : [], () => []);
// 게임 이미지 원본은 games/{id}/images/{imageId}에 한 장씩 둡니다. 게임 문서의 images 순서대로 돌려줍니다.
const imagesOf = gid => F.collection(db, 'games', gid, 'images');
export const listImages = wrap(async (gid, ids = []) => {
  if (!ids.length) return [];
  const { docs } = await F.getDocs(imagesOf(gid));
  const byId = Object.fromEntries(docs.map(d => [d.id, d.data().data]));
  return ids.filter(i => byId[i]).map(id => ({ id, src: byId[id] }));
});
export const newImageId = () => F.doc(imagesOf('x')).id;
// 새 게임이면 { id, reward }를 돌려줍니다. reward는 받은 보상(없으면 null)입니다.
// contacts는 data.members와 같은 순서, 같은 개수의 연락처 목록입니다.
// pics: { add: [{ id, data }], remove: [id] }. 게임 문서를 먼저 저장한 뒤 한 장씩 올려서, 중간에 끊겨도 게임은 남습니다.
export const saveGame = wrap(async (gid, data, contacts = [], pics = { add: [], remove: [] }, progress = () => {}) => {
  const ref = gid ? F.doc(games, gid) : F.doc(games);
  const putContacts = b => {
    if (contacts.some(Boolean)) b.set(contactsRef(ref.id), { list: contacts });
    else if (gid) b.delete(contactsRef(ref.id));
  };
  let reward = null;
  if (gid) {
    const b = F.writeBatch(db);
    b.update(ref, { ...data, updatedAt: F.serverTimestamp(), youtubeId: F.deleteField(), buildUrl: F.deleteField(), category: F.deleteField() }); putContacts(b);
    await b.commit();
  } else {
    const u = auth.currentUser;
    const game = { ...data, likeCount: 0, commentCount: 0, hidden: false, featured: false,
      ownerId: u.uid, ownerName: u.displayName, createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() };
    reward = await save(withReward => {
      const b = F.writeBatch(db);
      b.set(ref, game); putContacts(b);
      if (withReward) grant(b, 'game', `g_${ref.id}`, ref.id);
      return b.commit();
    }, 'game', profile && Date.now() >= gameRewardReadyAt());
  }
  let done = 0;
  for (const p of pics.add) { progress(done, pics.add.length); await F.setDoc(F.doc(imagesOf(ref.id), p.id), { data: p.data }); done++; }
  progress(done, pics.add.length);
  for (const id of pics.remove) await F.deleteDoc(F.doc(imagesOf(ref.id), id)).catch(() => {});
  return { id: ref.id, reward };
});
// 게임을 먼저 지우고 하위 문서를 정리합니다. 게임이 없으면 하위 문서는 보이지 않고, 규칙도 정리를 허락합니다.
export const deleteGame = wrap(async gid => {
  const sub = name => F.getDocs(F.collection(db, 'games', gid, name)).then(r => r.docs.map(d => d.ref), () => []);
  const [c, i, l] = await Promise.all([sub('comments'), sub('images'), sub('likes')]);
  await F.deleteDoc(F.doc(games, gid));
  const refs = [contactsRef(gid), ...i, ...l, ...c];
  for (let n = 0; n < refs.length; n += 20) {
    const batch = F.writeBatch(db);
    refs.slice(n, n + 20).forEach(r => batch.delete(r));
    await batch.commit().catch(console.warn);
  }
});
export const listComments = wrap(async gid => (await F.getDocs(F.query(comments(gid), F.orderBy('createdAt', 'desc')))).docs.map(read));
// 받은 보상을 돌려줍니다(없으면 null).
export const addComment = wrap(async (game, text) => {
  const u = auth.currentUser, ref = F.doc(comments(game.id)), rid = `c_${game.id}`;
  const comment = { text, authorId: u.uid, authorName: u.displayName, createdAt: F.serverTimestamp() };
  const eligible = profile && game.ownerId !== u.uid && text.length >= REWARD.feedbackMin
    && !(await F.getDoc(rewardRef(rid)).then(d => d.exists(), () => true));
  return save(withReward => {
    const b = F.writeBatch(db);
    b.set(ref, comment);
    b.update(F.doc(games, game.id), { commentCount: F.increment(1), lastComment: ref.id });
    if (withReward) grant(b, 'feedback', rid, game.id, ref.id);
    return b.commit();
  }, 'feedback', eligible);
});
export const deleteComment = wrap(async (gid, cid) => {
  const b = F.writeBatch(db);
  b.delete(F.doc(comments(gid), cid));
  b.update(F.doc(games, gid), { commentCount: F.increment(-1), lastComment: cid });
  await b.commit();
});
// 제작자 답글. 빈 글이면 답글을 지웁니다.
export const setReply = wrap((gid, cid, reply) => F.updateDoc(F.doc(comments(gid), cid), { reply, replyAt: F.serverTimestamp() }));

// 좋아요: games/{id}/likes/{uid}와 게임의 likeCount를 함께 바꿉니다.
const likeRef = gid => F.doc(db, 'games', gid, 'likes', auth.currentUser.uid);
export const hasLiked = async gid => !!auth.currentUser && F.getDoc(likeRef(gid)).then(d => d.exists(), () => false);
export const setLike = wrap(async (gid, on) => {
  const b = F.writeBatch(db);
  if (on) b.set(likeRef(gid), { at: F.serverTimestamp() }); else b.delete(likeRef(gid));
  b.update(F.doc(games, gid), { likeCount: F.increment(on ? 1 : -1) });
  await b.commit();
});

// 신고: 회원마다 게임이나 피드백 하나에 한 번. 관리자만 봅니다.
export const report = async (gameId, commentId, reason, detail) => {
  const u = auth.currentUser, kind = commentId ? 'comment' : 'game';
  try {
    await F.setDoc(F.doc(db, 'reports', `${u.uid}_${gameId}_${commentId || 'game'}`),
      { kind, gameId, commentId: commentId || '', reason, detail, reporterId: u.uid, reporterName: u.displayName, createdAt: F.serverTimestamp() });
  } catch (e) {
    console.error(e);
    throw new Error(e.code === 'permission-denied' ? '이미 신고했습니다. 관리자가 확인할 때까지 기다려 주세요.' : MESSAGES[e.code] || '신고하지 못했습니다. 잠시 후 다시 해 주세요.');
  }
};
export const listReports = wrap(async () => (await F.getDocs(F.query(F.collection(db, 'reports'), F.orderBy('createdAt', 'desc')))).docs.map(read));
export const resolveReport = wrap(id => F.deleteDoc(F.doc(db, 'reports', id)));
// 관리자: 숨기기와 첫 화면 추천
export const moderate = wrap((gid, change) => F.updateDoc(F.doc(games, gid), change));
// 이 게임에서 피드백 보상을 이미 받았는지
export const feedbackRewarded = async gid => !profile || F.getDoc(rewardRef(`c_${gid}`)).then(d => d.exists(), () => false);

// 여러 회원의 공개 프로필(레벨, 아바타)을 한 번에 가져옵니다.
export const getProfiles = wrap(async uids => {
  const list = [...new Set(uids)];
  const docs = await Promise.all(list.map(uid => F.getDoc(userRef(uid)).catch(() => null)));
  return Object.fromEntries(docs.filter(d => d?.exists()).map(d => [d.id, toProfile(d.data())]));
});
export const buyItem = wrap(async id => {
  const item = itemById(id);
  if (!item || !profile) throw new Error('살 수 없는 아이템입니다.');
  if (profile.owned.includes(id)) throw new Error('이미 가진 아이템입니다.');
  if (profile.coins < item.price) throw new Error('코인이 모자랍니다.');
  if (levelOf(profile.xp) < item.level) throw new Error(`Lv.${item.level}부터 살 수 있습니다.`);
  await F.updateDoc(userRef(auth.currentUser.uid), { coins: F.increment(-item.price), owned: F.arrayUnion(id) });
  profile.coins -= item.price; profile.owned.push(id);
});
export const saveLook = wrap(async look => {
  const next = { ...DEFAULT_LOOK, ...look };
  await F.updateDoc(userRef(auth.currentUser.uid), { look: next });
  profile.look = next;
});
