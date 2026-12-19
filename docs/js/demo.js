// 체험 모드: Firebase 없이 이 브라우저의 localStorage에만 저장합니다. 비밀번호는 저장하지도 확인하지도 않습니다.
const KEY = 'showcase-demo-v1';
const day = 864e5;
const seed = () => ({
  me: null,
  users: [],
  games: [
    { id: 's1', title: '달토끼 배달부', team: '팀 떡방아', year: 2026, genre: '플랫포머', platform: 'Windows', summary: '달 표면을 뛰어다니며 식기 전에 떡을 배달하는 2D 플랫포머', description: '중력이 약한 달에서 점프 타이밍을 맞춰 떡을 배달합니다.\n\n조작: 방향키 이동, 스페이스 점프, 길게 누르면 높이 점프', youtubeId: '', buildUrl: 'https://example.com/', ownerId: 'sample', ownerName: '예시학생', createdAt: Date.now() - 2 * day },
    { id: 's2', title: '마지막 등대', team: '팀 안개', year: 2026, genre: '공포', platform: 'Windows', summary: '불이 꺼지면 무언가 올라온다. 등대를 지키는 1인칭 공포 게임', description: '제한된 기름으로 새벽까지 등대 불을 유지하세요.', youtubeId: '', buildUrl: 'https://example.com/', ownerId: 'sample', ownerName: '예시학생', createdAt: Date.now() - 9 * day },
    { id: 's3', title: '서랍 정리왕', team: '1인 개발', year: 2025, genre: '퍼즐', platform: '웹 브라우저', summary: '엉망인 서랍을 빈틈없이 채우는 정리 퍼즐', description: '물건을 돌리고 끼워 맞춰 서랍을 닫으면 성공입니다.', youtubeId: '', buildUrl: '', ownerId: 'sample', ownerName: '예시학생', createdAt: Date.now() - 200 * day },
  ],
  comments: { s1: [{ id: 'c1', text: '점프 감각이 좋아요. 세 번째 구역은 착지 지점이 잘 안 보여서 그림자가 있으면 좋겠습니다.', authorId: 'sample2', authorName: '예시관람객', createdAt: Date.now() - day }] },
});
let db;
try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const id = () => crypto.randomUUID();
const copy = v => structuredClone(v);
let notify = () => {};
const me = () => db.users.find(u => u.uid === db.me) || null;
const need = () => { const u = me(); if (!u) throw new Error('로그인이 필요합니다.'); return u; };
const emit = () => { save(); notify(me() && { ...me(), verified: true, admin: false }); };

export const demo = true;
export function onUser(cb) { notify = cb; emit(); }
export async function signup(name, email) {
  if (db.users.some(u => u.email === email)) throw new Error('이미 가입된 이메일입니다.');
  const u = { uid: id(), name, email };
  db.users.push(u); db.me = u.uid; emit();
}
export async function login(email) {
  const u = db.users.find(u => u.email === email);
  if (!u) throw new Error('이메일 또는 비밀번호가 맞지 않습니다.');
  db.me = u.uid; emit();
}
export async function logout() { db.me = null; emit(); }
export async function resetPassword() { throw new Error('체험 모드에서는 메일을 보내지 않습니다.'); }
export async function sendVerify() {}
export async function refresh() { emit(); }
export async function deleteAccount() { const u = need(); db.users = db.users.filter(x => x !== u); db.me = null; emit(); }

export async function listGames() { return copy(db.games).sort((a, b) => b.createdAt - a.createdAt); }
export async function getGame(gid) { return copy(db.games.find(g => g.id === gid) || null); }
export async function saveGame(gid, data) {
  const u = need();
  if (gid) Object.assign(db.games.find(g => g.id === gid && g.ownerId === u.uid), data);
  else db.games.push({ ...data, id: gid = id(), ownerId: u.uid, ownerName: u.name, createdAt: Date.now() });
  save(); return gid;
}
export async function deleteGame(gid) { db.games = db.games.filter(g => g.id !== gid); delete db.comments[gid]; save(); }
export async function listComments(gid) { return copy(db.comments[gid] || []).sort((a, b) => b.createdAt - a.createdAt); }
export async function addComment(gid, text) {
  const u = need();
  (db.comments[gid] ||= []).push({ id: id(), text, authorId: u.uid, authorName: u.name, createdAt: Date.now() }); save();
}
export async function deleteComment(gid, cid) { db.comments[gid] = db.comments[gid].filter(c => c.id !== cid); save(); }
