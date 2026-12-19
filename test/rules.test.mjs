// 보안 규칙 테스트. 실행: firebase emulators:exec --project demo-showcase "node test/rules.test.mjs"
const P = 'demo-showcase', AUTH = 'http://127.0.0.1:9099', FS = 'http://127.0.0.1:8080/v1';
const DOCS = `projects/${P}/databases/(default)/documents`;
const run = Date.now();
const post = async (url, body, token) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const id = path => `${AUTH}/identitytoolkit.googleapis.com/v1/${path}?key=demo`;
async function member(name, verified, domain = 'office.deu.ac.kr') {
  const email = `${name}-${run}@${domain}`, password = 'test-pass-1234';
  const uid = (await post(id('accounts:signUp'), { email, password })).body.localId;
  await post(id(`projects/${P}/accounts:update`), { localId: uid, displayName: name, emailVerified: verified }, 'owner');
  return { uid, name, token: (await post(id('accounts:signInWithPassword'), { email, password, returnSecureToken: true })).body.idToken };
}
const val = v => typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v };
const fields = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
const commit = async (writes, token) => (await post(`${FS}/${DOCS}:commit`, { writes }, token)).status;
const stamp = { updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }] };
const create = (path, data, token, time = stamp) => commit([{ update: { name: `${DOCS}/${path}`, fields: fields(data) }, currentDocument: { exists: false }, ...time }], token);
const patch = (path, data, token) => commit([{ update: { name: `${DOCS}/${path}`, fields: fields(data) }, updateMask: { fieldPaths: Object.keys(data) }, currentDocument: { exists: true } }], token);
const del = (path, token) => commit([{ delete: `${DOCS}/${path}` }], token);

let bad = 0;
const check = (label, status, want) => { const ok = want ? status === 200 : status === 403; if (!ok) bad++; console.log(ok ? 'PASS' : `FAIL(${status})`, label); };

const a = await member('maker', true), b = await member('visitor', false), c = await member('other', true), boss = await member('boss', true);
await commit([{ update: { name: `${DOCS}/admins/${boss.uid}`, fields: {} } }], 'owner');
const out = await member('outside', true, 'example.com');
const game = (u, o = {}) => ({ title: 'T', team: 'A', summary: 'S', description: '', genre: 'RPG', platform: 'Windows', year: 2026, youtubeId: 'aaaaaaaaaaa', buildUrl: 'https://example.com/x', ownerId: u.uid, ownerName: u.name, ...o });
const com = (u, o = {}) => ({ text: 'hi', authorId: u.uid, authorName: u.name, ...o });
const g = `games/g${run}`, n = s => `games/${s}${run}`;

check('인증된 회원은 게임을 등록한다', await create(g, game(a), a.token), true);
check('비로그인은 게임을 등록하지 못한다', await create(n('x1'), game(a)), false);
check('이메일 미인증 회원은 게임을 등록하지 못한다', await create(n('x2'), game(b), b.token), false);
check('외부 이메일은 인증해도 게임을 등록하지 못한다', await create(n('o1'), game(out), out.token), false);
for (const d of ['evildeu.ac.kr', 'deu.ac.kr.example.com', 'deuxac.kr']) { const f = await member('fake', true, d); check(`비슷한 주소 ${d}를 막는다`, await create(n('f' + d.length), game(f), f.token), false); }
const root = await member('root', true, 'deu.ac.kr'); check('deu.ac.kr 주소는 등록한다', await create(n('r'), game(root), root.token), true);
check('남의 이름으로 게임을 등록하지 못한다', await create(n('x3'), game(a), c.token), false);
check('javascript: 빌드 링크를 막는다', await create(n('x4'), game(a, { buildUrl: 'javascript:alert(1)' }), a.token), false);
check('잘못된 유튜브 ID를 막는다', await create(n('x5'), game(a, { youtubeId: '"><script>' }), a.token), false);
check('정해지지 않은 항목을 막는다', await create(n('x6'), game(a, { featured: 'yes' }), a.token), false);
check('너무 긴 제목을 막는다', await create(n('x7'), game(a, { title: 'x'.repeat(61) }), a.token), false);
check('영상과 빌드 링크 없이도 등록한다', await create(n('y'), game(a, { youtubeId: '', buildUrl: '' }), a.token), true);
check('등록자는 수정한다', await patch(g, { title: 'New' }, a.token), true);
check('다른 회원은 수정하지 못한다', await patch(g, { title: 'Hack' }, c.token), false);
check('등록자도 소유자를 바꾸지 못한다', await patch(g, { ownerId: c.uid }, a.token), false);
check('미인증 회원도 댓글을 쓴다', await create(`${g}/comments/1`, com(b), b.token), true);
check('외부 이메일도 댓글을 쓴다', await create(`${g}/comments/o`, com(out), out.token), true);
check('비로그인은 댓글을 쓰지 못한다', await create(`${g}/comments/2`, com(b)), false);
check('남의 이름으로 댓글을 쓰지 못한다', await create(`${g}/comments/3`, com(b, { authorName: 'maker' }), b.token), false);
check('1000자가 넘는 댓글을 막는다', await create(`${g}/comments/4`, com(b, { text: 'x'.repeat(1001) }), b.token), false);
check('없는 게임에 댓글을 쓰지 못한다', await create(`${n('none')}/comments/5`, com(b), b.token), false);
check('댓글 작성 시각을 조작하지 못한다', await create(`${g}/comments/6`, com(b, { createdAt: 1 }), b.token, {}), false);
check('다른 회원은 댓글을 지우지 못한다', await del(`${g}/comments/1`, c.token), false);
check('작성자는 자기 댓글을 지운다', await del(`${g}/comments/1`, b.token), true);
await create(`${g}/comments/7`, com(b), b.token); await create(`${g}/comments/8`, com(b), b.token);
check('게임 등록자는 자기 게임의 댓글을 지운다', await del(`${g}/comments/7`, a.token), true);
check('관리자는 댓글을 지운다', await del(`${g}/comments/8`, boss.token), true);
check('다른 회원은 게임을 지우지 못한다', await del(g, c.token), false);
check('스스로 관리자가 되지 못한다', await commit([{ update: { name: `${DOCS}/admins/${c.uid}`, fields: {} } }], c.token), false);
check('관리자는 게임을 지운다', await del(g, boss.token), true);
check('등록자는 자기 게임을 지운다', await del(n('y'), a.token), true);
console.log(bad ? `${bad}개 실패` : '모두 통과');
process.exitCode = bad ? 1 : 0;
