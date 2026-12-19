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
async function person(name, verified, domain = 'office.deu.ac.kr') {
  const email = `${name}-${run}@${domain}`, password = 'test-pass-1234';
  const uid = (await post(id('accounts:signUp'), { email, password })).body.localId;
  await post(id(`projects/${P}/accounts:update`), { localId: uid, displayName: name, emailVerified: verified }, 'owner');
  return { uid, name, token: (await post(id('accounts:signInWithPassword'), { email, password, returnSecureToken: true })).body.idToken };
}

function val(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === 'number') return { integerValue: String(v) };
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
  create: (path, data, t = [at('createdAt')]) => ({ update: { name: `${DOCS}/${path}`, fields: fields(data) }, currentDocument: { exists: false }, ...tx(t) }),
  patch: (path, data, t = []) => ({ update: { name: `${DOCS}/${path}`, fields: fields(data) }, updateMask: { fieldPaths: Object.keys(data) }, currentDocument: { exists: true }, ...tx(t) }),
  del: path => ({ delete: `${DOCS}/${path}` }),
};
const commit = async (writes, token) => (await post(`${FS}/${DOCS}:commit`, { writes }, token)).status;
const create = (path, data, token, t) => commit([W.create(path, data, t)], token);
const patch = (path, data, token, t) => commit([W.patch(path, data, t)], token);
const del = (path, token) => commit([W.del(path)], token);
const read = async (path, token) => (await call('GET', `${FS}/${DOCS}/${path}`, null, token)).status;
const profile = async (u, token = u.token) => (await call('GET', `${FS}/${DOCS}/users/${u.uid}`, null, token)).body.fields;
const num = (f, k) => +f[k].integerValue;

let bad = 0;
const check = (label, status, want) => { const ok = want ? status === 200 : status === 403; if (!ok) bad++; console.log(ok ? 'PASS' : `FAIL(${status})`, label); };
const same = (label, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'PASS' : `FAIL(${JSON.stringify(got)})`, label); };

const LOOK = { skin: 0, hair: 0, hat: '', face: '', top: '', hand: '', bg: '' };
const fresh = (u, o = {}) => ({ name: u.name, xp: 0, coins: 50, owned: [], look: LOOK, last: '', gameAt: null, ...o });
const game = (u, o = {}) => ({ title: 'T', team: 'A', summary: 'S', description: '', genre: 'RPG', platform: 'Windows', year: 2026, links: [{ kind: 'build', url: 'https://example.com/x' }, { kind: 'video', url: 'https://youtu.be/aaaaaaaaaaa' }], ownerId: u.uid, ownerName: u.name, ...o });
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
  ...(o.noComment ? [] : [W.create(`games/${g}/comments/${cid}`, com(u, o.comment))]),
  W.create(`users/${u.uid}/rewards/${o.rid ?? `c_${g}`}`, { kind: 'feedback', game: g, comment: cid, xp: 20, coins: 10, ...o.reward }, [at('at')]),
  W.patch(`users/${u.uid}`, { last: o.rid ?? `c_${g}` }, [inc('xp', o.xp ?? 20), inc('coins', o.coins ?? 10)]),
], u.token);
const buy = (u, ids, cost) => patch(`users/${u.uid}`, {}, u.token, [inc('coins', -cost), union('owned', ...ids)]);
const wear = (u, look) => patch(`users/${u.uid}`, { look: { ...LOOK, ...look } }, u.token);

const a = await person('maker', true), b = await person('visitor', false), c = await person('other', true), e = await person('third', true), boss = await person('boss', true);
await commit([{ update: { name: `${DOCS}/admins/${boss.uid}`, fields: {} } }], 'owner');
const out = await person('outside', true, 'example.com');

console.log('— 가입 주소와 인증');
for (const u of [a, c, boss]) await create(`users/${u.uid}`, fresh(u), u.token);
check('인증된 학교 메일 회원은 게임을 등록한다', await create(`games/${gid('g')}`, game(a), a.token), true);
check('비로그인은 게임을 등록하지 못한다', await create(`games/${gid('x1')}`, game(a)), false);
check('이메일 미인증 회원은 게임을 등록하지 못한다', await create(`games/${gid('x2')}`, game(b), b.token), false);
check('외부 이메일은 인증해도 게임을 등록하지 못한다', await create(`games/${gid('o1')}`, game(out), out.token), false);
for (const d of ['deu.ac.kr', 'mail.deu.ac.kr', 'x.office.deu.ac.kr', 'office.deu.ac.kr.example.com', 'officexdeu.ac.kr', 'evil-office.deu.ac.kr']) {
  const f = await person('fake', true, d);
  check(`${d} 주소는 게임을 등록하지 못한다`, await create(`games/${gid('f' + d.length + d[0])}`, game(f), f.token), false);
}
check('이메일 미인증 회원은 피드백을 남기지 못한다', await create(`games/${gid('g')}/comments/b1`, com(b), b.token), false);
check('외부 이메일은 피드백을 남기지 못한다', await create(`games/${gid('g')}/comments/o1`, com(out), out.token), false);

console.log('— 게임과 피드백');
const g = `games/${gid('g')}`;
check('남의 이름으로 게임을 등록하지 못한다', await create(`games/${gid('x3')}`, game(a), c.token), false);
check('javascript: 링크를 막는다', await create(`games/${gid('x4')}`, game(a, { links: [{ kind: 'build', url: 'javascript:alert(1)' }] }), a.token), false);
check('따옴표가 든 링크를 막는다', await create(`games/${gid('x5')}`, game(a, { links: [{ kind: 'sns', url: 'https://x.com/"><script>' }] }), a.token), false);
check('정해지지 않은 링크 종류를 막는다', await create(`games/${gid('x8')}`, game(a, { links: [{ kind: 'ad', url: 'https://example.com' }] }), a.token), false);
check('링크는 5개까지만 넣는다', await create(`games/${gid('x9')}`, game(a, { links: Array(6).fill({ kind: 'etc', url: 'https://example.com' }) }), a.token), false);
check('링크 5개는 넣는다', await create(`games/${gid('l5')}`, game(a, { links: Array(5).fill({ kind: 'etc', url: 'https://example.com' }) }), a.token), true);
check('정해지지 않은 항목을 막는다', await create(`games/${gid('x6')}`, game(a, { featured: 'yes' }), a.token), false);
check('너무 긴 제목을 막는다', await create(`games/${gid('x7')}`, game(a, { title: 'x'.repeat(61) }), a.token), false);
check('링크 없이도 등록한다', await create(`games/${gid('y')}`, game(a, { links: [] }), a.token), true);
check('등록자는 수정한다', await patch(g, { title: 'New' }, a.token), true);
check('다른 회원은 수정하지 못한다', await patch(g, { title: 'Hack' }, c.token), false);
check('등록자도 소유자를 바꾸지 못한다', await patch(g, { ownerId: c.uid }, a.token), false);
check('회원은 피드백을 남긴다', await create(`${g}/comments/1`, com(c), c.token), true);
check('비로그인은 피드백을 남기지 못한다', await create(`${g}/comments/2`, com(c)), false);
check('남의 이름으로 피드백을 남기지 못한다', await create(`${g}/comments/3`, com(c, { authorName: 'maker' }), c.token), false);
check('1000자가 넘는 피드백을 막는다', await create(`${g}/comments/4`, com(c, { text: 'x'.repeat(1001) }), c.token), false);
check('없는 게임에 피드백을 남기지 못한다', await create(`games/${gid('none')}/comments/5`, com(c), c.token), false);
check('작성 시각을 조작하지 못한다', await create(`${g}/comments/6`, com(c, { createdAt: 1 }), c.token, []), false);
check('다른 회원은 피드백을 지우지 못한다', await del(`${g}/comments/1`, e.token), false);
check('작성자는 자기 피드백을 지운다', await del(`${g}/comments/1`, c.token), true);
await create(`${g}/comments/7`, com(c), c.token); await create(`${g}/comments/8`, com(c), c.token);
check('게임 등록자는 자기 게임의 피드백을 지운다', await del(`${g}/comments/7`, a.token), true);
check('관리자는 피드백을 지운다', await del(`${g}/comments/8`, boss.token), true);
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
check('등록자는 팀원을 고친다', await commit([W.patch(`games/${T}`, { members: crewOf(2) }), W.patch(`games/${T}/private/contacts`, { list: ['', '010 1111 2222'] })], a.token), true);
check('다른 회원은 연락처를 지우지 못한다', await del(`games/${T}/private/contacts`, c.token), false);
check('관리자는 게임과 연락처를 지운다', await commit([W.del(`games/${T}/private/contacts`), W.del(`games/${T}`)], boss.token), true);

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
check('남의 피드백으로 보상을 받지 못한다', await create(`games/${G1}/comments/byA`, com(a), a.token) && await postFeedback(c, G1, 'byA', { noComment: true }), false);
check('피드백 보상을 부풀리지 못한다', await postFeedback(c, G1, 'big', { reward: { coins: 500 }, coins: 500 }), false);
check('피드백 보상의 이름을 바꿔 여러 번 받지 못한다', await postFeedback(c, G1, 'alias', { rid: `c_${G1}_2` }), false);
check('다른 사람 게임에 피드백을 남기면 보상을 받는다', await postFeedback(c, G1, 'good'), true);
let pc = await profile(c);
same('피드백 보상 뒤 경험치 20, 코인 60', [num(pc, 'xp'), num(pc, 'coins')], [20, 60]);
check('같은 게임에서 피드백 보상을 두 번 받지 못한다', await postFeedback(c, G1, 'again'), false);
check('보상 없이 피드백은 또 남긴다', await create(`games/${G1}/comments/again`, com(c), c.token), true);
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

console.log('— 정리');
check('관리자는 게임을 지운다', await del(g, boss.token), true);
check('등록자는 자기 게임을 지운다', await del(`games/${gid('y')}`, a.token), true);
check('다른 회원은 프로필을 지우지 못한다', await del(`users/${d.uid}`, c.token), false);
check('관리자는 프로필을 지운다', await del(`users/${d.uid}`, boss.token), true);
check('본인은 프로필을 지운다', await del(`users/${c.uid}`, c.token), true);
console.log(bad ? `${bad}개 실패` : '모두 통과');
process.exitCode = bad ? 1 : 0;
