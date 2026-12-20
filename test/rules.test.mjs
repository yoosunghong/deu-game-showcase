// 보안 규칙 테스트. 실행: firebase emulators:exec --project demo-showcase "node test/rules.test.mjs"
const P = 'demo-showcase', AUTH = 'http://127.0.0.1:9099', FS = 'http://127.0.0.1:8080/v1';
const DOCS = `projects/${P}/databases/(default)/documents`;
const run = Date.now();
const call = async (method, url, body, token) => {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const post = (url, body, token) => call('POST', url, body, token);
const id = path => `${AUTH}/identitytoolkit.googleapis.com/v1/${path}?key=demo`;
async function person(name, verified, domain = 'office.deu.ac.kr', address) {
  const email = address || `${name}-${run}@${domain}`, password = 'test-pass-1234';
  const uid = (await post(id('accounts:signUp'), { email, password })).body.localId;
  await post(id(`projects/${P}/accounts:update`), { localId: uid, displayName: name, emailVerified: verified }, 'owner');
  return { uid, name, email, token: (await post(id('accounts:signInWithPassword'), { email, password, returnSecureToken: true })).body.idToken };
}

function val(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === 'number') return { integerValue: String(v) };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  if (typeof v === 'object') return { mapValue: { fields: fields(v) } };
  return { stringValue: v };
}
function fields(o) { return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)])); }
const at = f => ({ fieldPath: f, setToServerValue: 'REQUEST_TIME' });
const inc = (f, n) => ({ fieldPath: f, increment: { integerValue: String(n) } });
const union = (f, ...v) => ({ fieldPath: f, appendMissingElements: { values: v.map(val) } });
const tx = list => list.length ? { updateTransforms: list } : {};
const W = {
  create: (path, data, t = /^games\/[^/]+$/.test(path) ? [at('createdAt'), at('updatedAt')] : [at('createdAt')]) => ({ update: { name: `${DOCS}/${path}`, fields: fields(data) }, currentDocument: { exists: false }, ...tx(t) }),
  patch: (path, data, t = []) => ({ update: { name: `${DOCS}/${path}`, fields: fields(data) }, updateMask: { fieldPaths: Object.keys(data) }, currentDocument: { exists: true }, ...tx(t) }),
  del: path => ({ delete: `${DOCS}/${path}` }),
};
let lastError = '';
const commit = async (writes, token) => { const r = await post(`${FS}/${DOCS}:commit`, { writes }, token); lastError = r.body?.error?.message || ''; return r.status; };
const create = (path, data, token, t) => commit([W.create(path, data, t)], token);
const patch = (path, data, token, t) => commit([W.patch(path, data, t)], token);
const del = (path, token) => commit([W.del(path)], token);
const read = async (path, token) => (await call('GET', `${FS}/${DOCS}/${path}`, null, token)).status;
const doc = async (path, token = 'owner') => (await call('GET', `${FS}/${DOCS}/${path}`, null, token)).body.fields;
const query = async (where, token) => (await post(`${FS}/${DOCS}:runQuery`, { structuredQuery: { from: [{ collectionId: 'games' }], ...(where && { where: { fieldFilter: { field: { fieldPath: where[0] }, op: 'EQUAL', value: val(where[1]) } } }) } }, token)).status;
// 내용 수정은 수정 시각을 함께 남깁니다.
const edit = (path, data, token) => patch(path, data, token, [at('updatedAt')]);
// 피드백은 게임의 피드백 수와 함께 쓰고 지웁니다.
const addC = (g, cid, data, token, t) => commit([W.create(`${g}/comments/${cid}`, data, t), W.patch(g, { lastComment: cid }, [inc('commentCount', 1)])], token);
const delC = (g, cid, token) => commit([W.del(`${g}/comments/${cid}`), W.patch(g, { lastComment: cid }, [inc('commentCount', -1)])], token);
// 좋아요도 게임의 좋아요 수와 함께 누르고 취소합니다.
const like = (g, u, n = 1, token = u.token) => commit([W.create(`${g}/likes/${u.uid}`, {}, [at('at')]), W.patch(g, {}, [inc('likeCount', n)])], token);
const unlike = (g, u, token = u.token) => commit([W.del(`${g}/likes/${u.uid}`), W.patch(g, {}, [inc('likeCount', -1)])], token);
const profile = async (u, token = u.token) => (await call('GET', `${FS}/${DOCS}/users/${u.uid}`, null, token)).body.fields;
const num = (f, k) => +f[k].integerValue;

let bad = 0;
const check = (label, status, want) => { const ok = want ? status === 200 : status === 403; if (!ok) bad++; console.log(ok ? 'PASS' : `FAIL(${status})`, label, ok || !want ? '' : lastError.replace(/\s+/g, ' ').slice(0, 200)); };
const same = (label, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'PASS' : `FAIL(${JSON.stringify(got)})`, label); };

const LOOK = { skin: 0, hair: 0, hat: '', face: '', top: '', hand: '', bg: '' };
const fresh = (u, o = {}) => ({ name: u.name, xp: 0, coins: 50, owned: [], look: LOOK, last: '', gameAt: null, ...o });
const game = (u, o = {}) => ({ title: 'T', team: 'A', summary: 'S', description: '', genre: 'RPG', platform: 'Windows', year: 2026, links: [{ kind: 'build', url: 'https://example.com/x' }, { kind: 'video', url: 'https://youtu.be/aaaaaaaaaaa' }], status: 'dev', likeCount: 0, commentCount: 0, hidden: false, featured: false, ownerId: u.uid, ownerName: u.name, ...o });
const com = (u, o = {}) => ({ text: '좋은 게임이에요. 조작감이 좋아요.', authorId: u.uid, authorName: u.name, ...o });
const gid = s => `${s}${run}`;

// 게임을 등록하면서 보상을 받는 한 번의 쓰기
const postGame = (u, g, o = {}) => commit([
  W.create(`games/${g}`, game(u)),
  W.create(`users/${u.uid}/rewards/g_${g}`, { kind: 'game', game: g, comment: '', xp: 100, coins: 50, ...o.reward }, [at('at')]),
  W.patch(`users/${u.uid}`, { last: `g_${g}` }, [inc('xp', o.xp ?? 100), inc('coins', o.coins ?? 50), at('gameAt')]),
], u.token);
// 피드백을 남기면서 보상을 받는 한 번의 쓰기
const postFeedback = (u, g, cid, o = {}) => commit([
  ...(o.noComment ? [] : [W.create(`games/${g}/comments/${cid}`, com(u, o.comment)), W.patch(`games/${g}`, { lastComment: cid }, [inc('commentCount', 1)])]),
  W.create(`users/${u.uid}/rewards/${o.rid ?? `c_${g}`}`, { kind: 'feedback', game: g, comment: cid, xp: 20, coins: 10, ...o.reward }, [at('at')]),
  W.patch(`users/${u.uid}`, { last: o.rid ?? `c_${g}` }, [inc('xp', o.xp ?? 20), inc('coins', o.coins ?? 10)]),
], u.token);
const buy = (u, ids, cost) => patch(`users/${u.uid}`, {}, u.token, [inc('coins', -cost), union('owned', ...ids)]);
const wear = (u, look) => patch(`users/${u.uid}`, { look: { ...LOOK, ...look } }, u.token);

const a = await person('maker', true), b = await person('visitor', false), c = await person('other', true), e = await person('third', true), boss = await person('boss', true);
await commit([{ update: { name: `${DOCS}/admins/${boss.uid}`, fields: {} } }], 'owner');
const out = await person('outside', true, 'example.com');
const extra = await person('extra', true, 'naver.com', 'hanpro93@naver.com');
const gmail = await person('gstudent', true, 'g.deu.ac.kr'), gUnverified = await person('gpending', false, 'G.DEU.AC.KR');


console.log('— 가입 주소와 인증');
check('@g.deu.ac.kr 학교 메일도 인증 후 프로필을 만들 수 있다', await create(`users/${gmail.uid}`, fresh(gmail), gmail.token), true);
check('@g.deu.ac.kr 학교 메일도 인증 전에는 활동할 수 없다', await create(`users/${gUnverified.uid}`, fresh(gUnverified), gUnverified.token), false);
check('등록된 기타 이메일은 인증 후 프로필을 만들 수 있다', await create(`users/${extra.uid}`, fresh(extra), extra.token), true);
await post(id(`projects/${P}/accounts:update`), { localId: extra.uid, emailVerified: false }, 'owner');
const extraUnverifiedToken = (await post(id('accounts:signInWithPassword'), { email: extra.email, password: 'test-pass-1234', returnSecureToken: true })).body.idToken;
check('등록된 기타 이메일도 인증 전에는 활동할 수 없다', await create(`games/${gid('extra-unverified')}`, game(extra), extraUnverifiedToken), false);
for (const u of [a, c, boss]) await create(`users/${u.uid}`, fresh(u), u.token);
check('인증된 학교 메일 회원은 게임을 등록한다', await create(`games/${gid('g')}`, game(a), a.token), true);
check('비로그인은 게임을 등록하지 못한다', await create(`games/${gid('x1')}`, game(a)), false);
check('이메일 미인증 회원은 게임을 등록하지 못한다', await create(`games/${gid('x2')}`, game(b), b.token), false);
check('외부 이메일은 인증해도 게임을 등록하지 못한다', await create(`games/${gid('o1')}`, game(out), out.token), false);
for (const d of ['deu.ac.kr', 'mail.deu.ac.kr', 'x.office.deu.ac.kr', 'office.deu.ac.kr.example.com', 'officexdeu.ac.kr', 'evil-office.deu.ac.kr', 'x.g.deu.ac.kr', 'evil-g.deu.ac.kr', 'gxdeu.ac.kr', 'g.deu.ac.kr.example.com', 'go.deu.ac.kr']) {
  const f = await person('fake', true, d);
  check(`${d} 주소는 게임을 등록하지 못한다`, await create(`games/${gid('f' + d.length + d[0])}`, game(f), f.token), false);
}
check('이메일 미인증 회원은 피드백을 남기지 못한다', await addC(`games/${gid('g')}`, 'b1', com(b), b.token), false);
check('외부 이메일은 피드백을 남기지 못한다', await addC(`games/${gid('g')}`, 'o1', com(out), out.token), false);

console.log('— 게임과 피드백');
const g = `games/${gid('g')}`;
check('남의 이름으로 게임을 등록하지 못한다', await create(`games/${gid('x3')}`, game(a), c.token), false);
check('javascript: 링크를 막는다', await create(`games/${gid('x4')}`, game(a, { links: [{ kind: 'build', url: 'javascript:alert(1)' }] }), a.token), false);
check('따옴표가 든 링크를 막는다', await create(`games/${gid('x5')}`, game(a, { links: [{ kind: 'sns', url: 'https://x.com/"><script>' }] }), a.token), false);
check('정해지지 않은 링크 종류를 막는다', await create(`games/${gid('x8')}`, game(a, { links: [{ kind: 'ad', url: 'https://example.com' }] }), a.token), false);
check('링크는 5개까지만 넣는다', await create(`games/${gid('x9')}`, game(a, { links: Array(6).fill({ kind: 'etc', url: 'https://example.com' }) }), a.token), false);
check('링크 5개는 넣는다', await create(`games/${gid('l5')}`, game(a, { links: Array(5).fill({ kind: 'etc', url: 'https://example.com' }) }), a.token), true);
check('정해지지 않은 항목을 막는다', await create(`games/${gid('x6')}`, game(a, { promo: 'yes' }), a.token), false);
check('너무 긴 제목을 막는다', await create(`games/${gid('x7')}`, game(a, { title: 'x'.repeat(61) }), a.token), false);
check('링크 없이도 등록한다', await create(`games/${gid('y')}`, game(a, { links: [] }), a.token), true);
check('등록자는 수정한다', await edit(g, { title: 'New' }, a.token), true);
check('다른 회원은 수정하지 못한다', await edit(g, { title: 'Hack' }, c.token), false);
check('등록자도 소유자를 바꾸지 못한다', await edit(g, { ownerId: c.uid }, a.token), false);
check('회원은 피드백을 남긴다', await addC(g, '1', com(c), c.token), true);
check('비로그인은 피드백을 남기지 못한다', await addC(g, '2', com(c)), false);
check('남의 이름으로 피드백을 남기지 못한다', await addC(g, '3', com(c, { authorName: 'maker' }), c.token), false);
check('1000자가 넘는 피드백을 막는다', await addC(g, '4', com(c, { text: 'x'.repeat(1001) }), c.token), false);
check('없는 게임에 피드백을 남기지 못한다', await addC(`games/${gid('none')}`, '5', com(c), c.token), false);
check('작성 시각을 조작하지 못한다', await addC(g, '6', com(c, { createdAt: 1 }), c.token, []), false);
check('다른 회원은 피드백을 지우지 못한다', await delC(g, '1', e.token), false);
check('작성자는 자기 피드백을 지운다', await delC(g, '1', c.token), true);
await addC(g, '7', com(c), c.token); await addC(g, '8', com(c), c.token);
check('게임 등록자는 자기 게임의 피드백을 지운다', await delC(g, '7', a.token), true);
check('관리자는 피드백을 지운다', await delC(g, '8', boss.token), true);
check('다른 회원은 게임을 지우지 못한다', await del(g, c.token), false);
check('스스로 관리자가 되지 못한다', await commit([{ update: { name: `${DOCS}/admins/${c.uid}`, fields: {} } }], c.token), false);

console.log('— 이미지');
const IMG = 'data:image/webp;base64,' + 'A'.repeat(4000), ids = Array.from({ length: 10 }, (_, i) => `img${run}${i}`);
const P1 = gid('pic');
check('이미지 10장과 대표 이미지로 게임을 등록한다', await create(`games/${P1}`, game(a, { images: ids, coverId: ids[3], cover: IMG }), a.token), true);
check('이미지는 10장까지만 적는다', await create(`games/${gid('p11')}`, game(a, { images: [...ids, 'imgextra000'] }), a.token), false);
check('목록에 없는 대표 이미지를 막는다', await create(`games/${gid('pc')}`, game(a, { images: ids.slice(0, 2), coverId: 'nothere000' }), a.token), false);
check('너무 큰 썸네일을 막는다', await create(`games/${gid('pb')}`, game(a, { cover: 'data:image/webp;base64,' + 'A'.repeat(90000) }), a.token), false);
check('이미지가 아닌 썸네일을 막는다', await create(`games/${gid('ps')}`, game(a, { cover: 'data:text/html;base64,PHNjcmlwdD4=' }), a.token), false);
check('등록자는 이미지 원본을 올린다', await create(`games/${P1}/images/${ids[0]}`, { data: IMG }, a.token, []), true);
check('목록에 없는 이미지는 올리지 못한다', await create(`games/${P1}/images/imgnothere1`, { data: IMG }, a.token, []), false);
check('다른 회원은 이미지를 올리지 못한다', await create(`games/${P1}/images/${ids[1]}`, { data: IMG }, c.token, []), false);
check('너무 큰 이미지를 막는다', await create(`games/${P1}/images/${ids[2]}`, { data: 'data:image/jpeg;base64,' + 'A'.repeat(700001) }, a.token, []), false);
check('약 500KB 이미지는 올린다', await create(`games/${P1}/images/${ids[2]}`, { data: 'data:image/jpeg;base64,' + 'A'.repeat(690000) }, a.token, []), true);
check('이미지는 누구나 본다', await read(`games/${P1}/images/${ids[0]}`), true);
check('다른 회원은 이미지를 지우지 못한다', await del(`games/${P1}/images/${ids[0]}`, c.token), false);
check('등록자는 이미지를 지운다', await del(`games/${P1}/images/${ids[0]}`, a.token), true);
check('관리자는 이미지를 지운다', await del(`games/${P1}/images/${ids[2]}`, boss.token), true);

console.log('— 팀원과 연락처');
const T = gid('team'), crewOf = n => Array.from({ length: n }, (_, i) => ({ role: '프로그래밍', name: `팀원${i}` }));
const contacts = (path, list, token) => create(`${path}/private/contacts`, { list }, token, []);
check('팀원을 적어 게임을 등록한다', await create(`games/${T}`, game(a, { members: crewOf(3) }), a.token), true);
check('팀원은 8명까지만 적는다', await create(`games/${gid('t9')}`, game(a, { members: crewOf(9) }), a.token), false);
check('팀원 닉네임은 비울 수 없다', await create(`games/${gid('t0')}`, game(a, { members: [{ role: '아트', name: '' }] }), a.token), false);
check('팀원 항목에 다른 값을 넣지 못한다', await create(`games/${gid('tx')}`, game(a, { members: [{ role: '아트', name: 'x', phone: '010' }] }), a.token), false);
check('등록자는 팀원 연락처를 저장한다', await contacts(`games/${T}`, ['010-1234-5678', 'm@office.deu.ac.kr', ''], a.token), true);
check('잘못된 연락처를 막는다', await patch(`games/${T}/private/contacts`, { list: ['<script>', '', ''] }, a.token), false);
check('연락처 수가 팀원 수와 다르면 막는다', await patch(`games/${T}/private/contacts`, { list: ['010-1234-5678'] }, a.token), false);
check('다른 회원은 연락처를 고치지 못한다', await patch(`games/${T}/private/contacts`, { list: ['010-0000-0000', '', ''] }, c.token), false);
check('인증 회원은 연락처를 본다', await read(`games/${T}/private/contacts`, c.token), true);
check('비로그인은 연락처를 보지 못한다', await read(`games/${T}/private/contacts`), false);
check('미인증 회원은 연락처를 보지 못한다', await read(`games/${T}/private/contacts`, b.token), false);
check('외부 이메일은 연락처를 보지 못한다', await read(`games/${T}/private/contacts`, out.token), false);
check('등록자는 팀원을 고친다', await commit([W.patch(`games/${T}`, { members: crewOf(2) }, [at('updatedAt')]), W.patch(`games/${T}/private/contacts`, { list: ['', '010 1111 2222'] })], a.token), true);
check('다른 회원은 연락처를 지우지 못한다', await del(`games/${T}/private/contacts`, c.token), false);
check('관리자는 게임과 연락처를 지운다', await commit([W.del(`games/${T}/private/contacts`), W.del(`games/${T}`)], boss.token), true);

console.log('— 수정 시각, 분류, 관리자 수정');
check('수정 시각 없이 고치지 못한다', await patch(g, { title: 'NoTime' }, a.token), false);
check('관리자는 남의 게임을 고친다', await edit(g, { title: '관리자 수정' }, boss.token), true);
check('분류는 더 이상 받지 않는다', await create(`games/${gid('cat')}`, game(a, { category: '게임잼' }), a.token), false);
check('출시한 게임은 출시 플랫폼과 함께 등록한다', await create(`games/${gid('rel')}`, game(a, { status: 'released', stores: ['Steam', 'Google Play'] }), a.token), true);
check('출시했는데 출시 플랫폼이 없으면 막는다', await create(`games/${gid('r0')}`, game(a, { status: 'released', stores: [] }), a.token), false);
check('개발 중인 게임에는 출시 플랫폼을 적지 않는다', await create(`games/${gid('r1')}`, game(a, { status: 'dev', stores: ['Steam'] }), a.token), false);
check('정해지지 않은 출시 상태는 막는다', await create(`games/${gid('r2')}`, game(a, { status: 'beta' }), a.token), false);
check('출시 플랫폼은 8개까지', await create(`games/${gid('r3')}`, game(a, { status: 'released', stores: Array(9).fill('Steam') }), a.token), false);
check('너무 긴 출시 플랫폼 이름은 막는다', await create(`games/${gid('r4')}`, game(a, { status: 'released', stores: ['x'.repeat(31)] }), a.token), false);
check('출시 페이지와 직접 입력 링크를 넣는다', await create(`games/${gid('lk2')}`, game(a, { links: [{ kind: 'release', url: 'https://store.steampowered.com/app/1' }, { kind: 'custom', label: '개발 블로그', url: 'https://blog.example.com' }] }), a.token), true);
check('직접 입력 링크는 이름이 있어야 한다', await create(`games/${gid('lk3')}`, game(a, { links: [{ kind: 'custom', url: 'https://blog.example.com' }] }), a.token), false);
check('직접 입력 링크 이름은 20자까지', await create(`games/${gid('lk4')}`, game(a, { links: [{ kind: 'custom', label: 'x'.repeat(21), url: 'https://blog.example.com' }] }), a.token), false);
check('다른 종류 링크에는 이름을 붙이지 못한다', await create(`games/${gid('lk5')}`, game(a, { links: [{ kind: 'build', label: '가짜', url: 'https://example.com' }] }), a.token), false);
check('출시로 바꾸면서 출시 플랫폼을 적는다', await edit(g, { status: 'released', stores: ['itch.io'] }, a.token), true);
check('좋아요 수를 미리 채워 등록하지 못한다', await create(`games/${gid('lk')}`, game(a, { likeCount: 50 }), a.token), false);
check('숨긴 상태로 등록하지 못한다', await create(`games/${gid('hd')}`, game(a, { hidden: true }), a.token), false);
check('수정하면서 좋아요 수를 바꾸지 못한다', await edit(g, { title: 'x', likeCount: 99 }, a.token), false);

console.log('— 가장 큰 게임');
{
  const big = game(e, { description: 'x'.repeat(5000), status: 'released', stores: Array.from({ length: 8 }, (_, i) => `스토어${i}`.padEnd(30, 'x')),
    links: Array.from({ length: 5 }, (_, i) => ({ kind: 'custom', label: '가'.repeat(20), url: `https://example.com/${'p'.repeat(400)}${i}` })),
    members: Array.from({ length: 8 }, (_, i) => ({ role: '레'.repeat(20), name: `닉${i}`.padEnd(20, 'n') })),
    images: Array.from({ length: 10 }, (_, i) => `bigimage${i}`.padEnd(30, 'z')), coverId: 'bigimage9'.padEnd(30, 'z'), cover: 'data:image/webp;base64,' + 'A'.repeat(70000) });
  const BG = gid('big');
  await create(`users/${e.uid}`, fresh(e), e.token);
  check('팀원 8명, 링크 5개, 이미지 10장, 출시 플랫폼 8개 게임을 보상과 함께 등록한다', await commit([
    W.create(`games/${BG}`, big),
    W.create(`users/${e.uid}/rewards/g_${BG}`, { kind: 'game', game: BG, comment: '', xp: 100, coins: 50 }, [at('at')]),
    W.patch(`users/${e.uid}`, { last: `g_${BG}` }, [inc('xp', 100), inc('coins', 50), at('gameAt')]),
  ], e.token), true);
  check('관리자는 가장 큰 게임을 고친다', await edit(`games/${BG}`, { title: '관리자 수정' }, boss.token), true);
  check('가장 큰 게임에도 피드백을 남긴다', await addC(`games/${BG}`, 'bg1', com(c), c.token), true);
  await del(`games/${BG}`, e.token);
}

console.log('— 좋아요');
const H = `games/${gid('h')}`, Hid = gid('h');
await create(H, game(a), a.token);
check('회원은 좋아요를 누른다', await like(H, c), true);
same('좋아요 수 1', num(await doc(H), 'likeCount'), 1);
check('좋아요를 두 번 누르지 못한다', await like(H, c), false);
check('좋아요 수를 2씩 올리지 못한다', await like(H, e, 2), false);
check('좋아요 기록 없이 수만 올리지 못한다', await patch(H, {}, e.token, [inc('likeCount', 1)]), false);
check('수를 올리지 않고 좋아요 기록만 만들지 못한다', await create(`${H}/likes/${e.uid}`, {}, e.token, [at('at')]), false);
check('남의 이름으로 좋아요를 누르지 못한다', await like(H, e, 1, c.token), false);
check('자기 게임에는 좋아요를 누르지 못한다', await like(H, a), false);
check('미인증 회원은 좋아요를 누르지 못한다', await like(H, b), false);
check('좋아요를 취소한다', await unlike(H, c), true);
same('좋아요 수 0', num(await doc(H), 'likeCount'), 0);
await like(H, e);
check('남의 좋아요를 취소하지 못한다', await unlike(H, e, c.token), false);

console.log('— 피드백 수와 제작자 답글');
check('피드백을 남기면 수가 1 오른다', await addC(H, 'q1', com(c), c.token), true);
same('피드백 수 1', num(await doc(H), 'commentCount'), 1);
check('피드백 없이 수만 올리지 못한다', await patch(H, { lastComment: 'none1' }, c.token, [inc('commentCount', 1)]), false);
check('이미 있는 피드백으로 수를 또 올리지 못한다', await patch(H, { lastComment: 'q1' }, c.token, [inc('commentCount', 1)]), false);
check('수를 올리지 않고 피드백만 남기지 못한다', await create(`${H}/comments/q2`, com(c), c.token), false);
check('제작자는 답글을 단다', await patch(`${H}/comments/q1`, { reply: '고마워요! 다음 버전에 고칠게요.' }, a.token, [at('replyAt')]), true);
check('제작자가 아니면 답글을 달지 못한다', await patch(`${H}/comments/q1`, { reply: '가짜 답글' }, c.token, [at('replyAt')]), false);
check('답글을 달면서 피드백을 고치지 못한다', await patch(`${H}/comments/q1`, { reply: 'x', text: '조작' }, a.token, [at('replyAt')]), false);
check('1000자가 넘는 답글을 막는다', await patch(`${H}/comments/q1`, { reply: 'x'.repeat(1001) }, a.token, [at('replyAt')]), false);
check('제작자는 답글을 지운다', await patch(`${H}/comments/q1`, { reply: '' }, a.token, [at('replyAt')]), true);

console.log('— 신고');
const rep = (u, kind, cid = '', o = {}) => create(`reports/${o.rid ?? `${u.uid}_${Hid}_${kind === 'game' ? 'game' : cid}`}`,
  { kind, gameId: Hid, commentId: cid, reason: 'spam', detail: '광고 링크가 있어요', reporterId: u.uid, reporterName: u.name, ...o.data }, u.token);
check('회원은 게임을 신고한다', await rep(c, 'game'), true);
check('같은 게임 신고를 덮어쓰지 못한다', await commit([{ update: { name: `${DOCS}/reports/${c.uid}_${Hid}_game`, fields: fields({ kind: 'game', gameId: Hid, commentId: '', reason: 'etc', detail: '', reporterId: c.uid, reporterName: c.name }) }, updateTransforms: [at('createdAt')] }], c.token), false);
check('회원은 피드백을 신고한다', await rep(e, 'comment', 'q1'), true);
check('없는 피드백은 신고하지 못한다', await rep(e, 'comment', 'nothere'), false);
check('정해지지 않은 사유는 막는다', await rep(e, 'game', '', { data: { reason: 'hate-you' } }), false);
check('남의 이름으로 신고하지 못한다', await rep(e, 'game', '', { data: { reporterId: c.uid } }), false);
check('문서 이름을 바꿔 여러 번 신고하지 못한다', await rep(c, 'game', '', { rid: `${c.uid}_${Hid}_game2` }), false);
check('미인증 회원은 신고하지 못한다', await rep(b, 'game'), false);
check('회원은 신고를 보지 못한다', await read(`reports/${c.uid}_${Hid}_game`, c.token), false);
check('관리자는 신고를 본다', await read(`reports/${c.uid}_${Hid}_game`, boss.token), true);
check('관리자는 신고를 처리(삭제)한다', await del(`reports/${c.uid}_${Hid}_game`, boss.token), true);

console.log('— 숨기기와 추천');
check('등록자는 자기 게임을 추천하지 못한다', await patch(H, { featured: true }, a.token), false);
check('관리자는 게임을 추천한다', await patch(H, { featured: true }, boss.token), true);
check('관리자는 게임을 숨긴다', await patch(H, { hidden: true }, boss.token), true);
check('등록자는 숨김을 풀지 못한다', await patch(H, { hidden: false }, a.token), false);
check('숨긴 게임은 비로그인이 보지 못한다', await read(H), false);
check('숨긴 게임은 다른 회원이 보지 못한다', await read(H, c.token), false);
check('숨긴 게임은 등록자가 본다', await read(H, a.token), true);
check('숨긴 게임은 관리자가 본다', await read(H, boss.token), true);
check('목록은 숨기지 않은 게임만 읽는다', await query(['hidden', false]), true);
check('거르지 않은 목록은 비로그인이 읽지 못한다', await query(null), false);
check('관리자는 모든 게임 목록을 읽는다', await query(null, boss.token), true);
check('등록자는 자기 게임 목록을 읽는다', await query(['ownerId', a.uid], a.token), true);
check('관리자는 숨김을 푼다', await patch(H, { hidden: false }, boss.token), true);

console.log('— 게임을 지운 뒤 정리');
check('관리자는 게임을 지운다', await del(H, boss.token), true);
check('남은 피드백은 지울 수 있다', await del(`${H}/comments/q1`, e.token), true);
check('남은 좋아요는 지울 수 있다', await del(`${H}/likes/${e.uid}`, c.token), true);

console.log('— 프로필');
const d = await person('newbie', true);
check('미인증 회원은 프로필을 만들지 못한다', await create(`users/${b.uid}`, fresh(b), b.token), false);
check('외부 이메일은 프로필을 만들지 못한다', await create(`users/${out.uid}`, fresh(out), out.token), false);
check('코인을 늘려서 프로필을 만들지 못한다', await create(`users/${d.uid}`, fresh(d, { coins: 9999 }), d.token), false);
check('경험치를 늘려서 프로필을 만들지 못한다', await create(`users/${d.uid}`, fresh(d, { xp: 5000 }), d.token), false);
check('사지 않은 아이템으로 프로필을 만들지 못한다', await create(`users/${d.uid}`, fresh(d, { owned: ['hat_crown'], look: { ...LOOK, hat: 'hat_crown' } }), d.token), false);
check('남의 프로필을 만들지 못한다', await create(`users/${b.uid}`, fresh(d), d.token), false);
check('다른 닉네임으로 프로필을 만들지 못한다', await create(`users/${d.uid}`, fresh(d, { name: 'boss' }), d.token), false);
check('기본값으로 프로필을 만든다', await create(`users/${d.uid}`, fresh(d), d.token), true);
check('프로필은 누구나 본다', await read(`users/${d.uid}`), true);
check('코인을 직접 늘리지 못한다', await patch(`users/${d.uid}`, {}, d.token, [inc('coins', 1000)]), false);
check('경험치를 직접 늘리지 못한다', await patch(`users/${d.uid}`, { xp: 9999 }, d.token), false);
check('남의 프로필을 고치지 못한다', await patch(`users/${d.uid}`, { look: LOOK }, a.token), false);

console.log('— 활동 보상');
const G1 = gid('r1'), G2 = gid('r2'), G3 = gid('r3');
check('게임을 등록하면 보상을 받는다', await postGame(a, G1), true);
let pa = await profile(a);
same('게임 보상 뒤 경험치 100, 코인 100', [num(pa, 'xp'), num(pa, 'coins')], [100, 100]);
check('24시간 안에는 게임 보상을 다시 받지 못한다', await postGame(a, G2), false);
check('보상 없이 게임 등록은 된다', await create(`games/${G2}`, game(a), a.token), true);
check('게임 보상을 부풀리지 못한다', await postGame(c, G3, { reward: { xp: 1000 }, xp: 1000 }), false);
check('보상 기록보다 많이 올리지 못한다', await postGame(c, G3, { xp: 500 }), false);
check('남의 게임으로 게임 보상을 받지 못한다', await commit([
  W.create(`users/${c.uid}/rewards/g_${G2}`, { kind: 'game', game: G2, comment: '', xp: 100, coins: 50 }, [at('at')]),
  W.patch(`users/${c.uid}`, { last: `g_${G2}` }, [inc('xp', 100), inc('coins', 50), at('gameAt')]),
], c.token), false);
check('보상 기록 없이 경험치만 올리지 못한다', await patch(`users/${c.uid}`, { last: 'c_fake' }, c.token, [inc('xp', 20), inc('coins', 10)]), false);
check('프로필을 안 고치고 보상 기록만 만들지 못한다', await create(`users/${c.uid}/rewards/c_${G1}`, { kind: 'feedback', game: G1, comment: 'z', xp: 20, coins: 10 }, c.token, [at('at')]), false);
check('짧은 피드백은 보상을 받지 못한다', await postFeedback(c, G1, 'short', { comment: { text: '좋아요' } }), false);
check('자기 게임 피드백은 보상을 받지 못한다', await postFeedback(a, G1, 'self'), false);
check('남의 피드백으로 보상을 받지 못한다', await addC(`games/${G1}`, 'byA', com(a), a.token) && await postFeedback(c, G1, 'byA', { noComment: true }), false);
check('피드백 보상을 부풀리지 못한다', await postFeedback(c, G1, 'big', { reward: { coins: 500 }, coins: 500 }), false);
check('피드백 보상의 이름을 바꿔 여러 번 받지 못한다', await postFeedback(c, G1, 'alias', { rid: `c_${G1}_2` }), false);
check('다른 사람 게임에 피드백을 남기면 보상을 받는다', await postFeedback(c, G1, 'good'), true);
let pc = await profile(c);
same('피드백 보상 뒤 경험치 20, 코인 60', [num(pc, 'xp'), num(pc, 'coins')], [20, 60]);
check('같은 게임에서 피드백 보상을 두 번 받지 못한다', await postFeedback(c, G1, 'again'), false);
check('보상 없이 피드백은 또 남긴다', await addC(`games/${G1}`, 'again', com(c), c.token), true);
check('다른 게임에서는 피드백 보상을 또 받는다', await postFeedback(c, G2, 'g2'), true);
check('보상 기록은 본인만 본다', await read(`users/${c.uid}/rewards/c_${G1}`, a.token), false);
check('본인은 보상 기록을 본다', await read(`users/${c.uid}/rewards/c_${G1}`, c.token), true);
check('보상 기록은 고치지 못한다', await patch(`users/${c.uid}/rewards/c_${G1}`, { xp: 999 }, c.token), false);
check('보상 기록은 지우지 못한다', await del(`users/${c.uid}/rewards/c_${G1}`, c.token), false);

console.log('— 상점과 꾸미기');
// c: 경험치 40(1레벨), 코인 70 / a: 경험치 100(2레벨), 코인 100
check('살 수 있는 아이템을 산다', await buy(c, ['hat_cap'], 30), true);
pc = await profile(c);
same('구매 뒤 코인 40', num(pc, 'coins'), 40);
check('값을 덜 내고 사지 못한다', await buy(c, ['face_glasses'], 1), false);
check('코인이 모자라면 사지 못한다', await buy(c, ['hat_beanie', 'face_blush'], 60), false);
check('한 번에 두 개를 사지 못한다', await buy(c, ['face_blush', 'bg_dots'], 50), false);
check('이미 가진 아이템을 또 사지 못한다', await buy(c, ['hat_cap'], 30), false);
check('없는 아이템을 사지 못한다', await buy(c, ['hat_gold'], 1), false);
check('레벨이 모자라면 사지 못한다', await buy(a, ['hat_headset'], 80), false);
check('레벨이 되면 높은 아이템도 산다', await buy(a, ['face_shades'], 60), true);
check('코인을 0 아래로 쓰지 못한다', await buy(c, ['hat_beanie'], 40) === 200 && await buy(c, ['face_blush'], 20), false);
check('가진 아이템을 입는다', await wear(c, { hat: 'hat_cap', skin: 2, hair: 3 }), true);
check('사지 않은 아이템은 입지 못한다', await wear(c, { face: 'face_glasses' }), false);
check('아이템을 다른 자리에 입지 못한다', await wear(c, { face: 'hat_cap' }), false);
check('없는 피부색을 고르지 못한다', await wear(c, { skin: 9 }), false);
check('꾸미기에 다른 항목을 넣지 못한다', await patch(`users/${c.uid}`, { look: { ...LOOK, crown: 'yes' } }, c.token), false);
check('꾸미면서 코인을 바꾸지 못한다', await patch(`users/${c.uid}`, { look: LOOK }, c.token, [inc('coins', 100)]), false);

console.log('— 닉네임 바꾸기');
const nick = async (u, name) => { await post(id(`projects/${P}/accounts:update`), { localId: u.uid, displayName: name }, 'owner'); u.name = name; u.token = (await post(id('accounts:signInWithPassword'), { email: u.email, password: 'test-pass-1234', returnSecureToken: true })).body.idToken; };
const RG = `games/${gid('rn')}`;
await create(RG, game(a), a.token);
check('닉네임을 바꾸기 전에는 프로필 이름을 바꾸지 못한다', await patch(`users/${a.uid}`, { name: 'newmaker' }, a.token), false);
await nick(a, 'newmaker');
check('새 닉네임으로 프로필 이름을 바꾼다', await patch(`users/${a.uid}`, { name: 'newmaker' }, a.token), true);
check('토큰과 다른 이름으로는 바꾸지 못한다', await patch(`users/${a.uid}`, { name: 'boss' }, a.token), false);
check('이름을 바꾸면서 코인을 늘리지 못한다', await patch(`users/${a.uid}`, { name: 'newmaker' }, a.token, [inc('coins', 100)]), false);
check('내 게임의 등록자 이름을 새 닉네임으로 바꾼다', await patch(RG, { ownerName: 'newmaker' }, a.token), true);
check('남의 게임 등록자 이름은 바꾸지 못한다', await patch(RG, { ownerName: 'other' }, c.token), false);
check('등록자 이름을 다른 이름으로 바꾸지 못한다', await patch(RG, { ownerName: 'boss' }, a.token), false);
await del(RG, a.token);

console.log('— 정리');
check('관리자는 게임을 지운다', await del(g, boss.token), true);
check('등록자는 자기 게임을 지운다', await del(`games/${gid('y')}`, a.token), true);
check('다른 회원은 프로필을 지우지 못한다', await del(`users/${d.uid}`, c.token), false);
check('관리자는 프로필을 지운다', await del(`users/${d.uid}`, boss.token), true);
check('본인은 프로필을 지운다', await del(`users/${c.uid}`, c.token), true);
console.log(bad ? `${bad}개 실패` : '모두 통과');
process.exitCode = bad ? 1 : 0;
