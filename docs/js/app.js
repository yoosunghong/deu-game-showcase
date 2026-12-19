import { SITE, SCHOOL_DOMAIN, GENRES, PLATFORMS, FIREBASE } from './config.js';
import { cover, arcade } from './art.js';

const $ = (s, el = document) => el.querySelector(s);
const main = $('#main');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const date = ms => new Date(ms).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
const https = url => { try { const u = new URL(url); return u.protocol === 'https:' ? u : null; } catch { return null; } };

// 유튜브 주소(일반, 단축, 쇼츠, 라이브, 임베드)에서 영상 ID만 꺼냅니다.
export function youtubeId(url) {
  const u = https(url.trim());
  if (!u) return null;
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const path = u.pathname.split('/').filter(Boolean);
  let id = null;
  if (host === 'youtu.be') id = path[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = ['shorts', 'embed', 'live'].includes(path[0]) ? path[1] : u.searchParams.get('v');
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}

$('#logo').textContent = $('#foot').textContent = document.title = SITE.name;

let api, user = null, turn = 0;
const show = (title, html) => { document.title = title ? `${title} | ${SITE.name}` : SITE.name; main.innerHTML = html; };
const go = path => { if (location.hash === '#' + path) route(); else location.hash = path; };
const here = () => encodeURIComponent(location.hash.slice(1) || '/');
const isSchool = email => { const host = email.toLowerCase().split('@').pop(); return host === SCHOOL_DOMAIN || host.endsWith('.' + SCHOOL_DOMAIN); };
const canEdit = g => user && (user.uid === g.ownerId || user.admin);

function ask(text) {
  const d = $('#ask');
  $('p', d).textContent = text;
  d.showModal();
  return new Promise(done => {
    d.onclick = e => { const b = e.target.closest('button'); if (b) d.close(b.value); };
    d.onclose = () => { done(d.returnValue === 'yes'); d.returnValue = ''; };
  });
}
// 제출 중에는 버튼을 잠그고, 실패하면 폼 안에 이유를 보여 줍니다.
function onSubmit(form, fn) {
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('button:not([type=button])', form), err = $('.err', form);
    btn.disabled = true; err.textContent = '';
    try { await fn(Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, k === 'password' ? v : v.trim()]))); }
    catch (x) { err.textContent = x.message; }
    btn.disabled = false;
  });
}
const onClick = (sel, fn) => $(sel)?.addEventListener('click', async e => {
  const b = e.currentTarget; b.disabled = true;
  try { await fn(b); } catch (x) { const n = $('#msg'); if (n) n.textContent = x.message; }
  b.disabled = false;
});

function drawNav() {
  $('#nav').innerHTML = user
    ? `<a class="btn main" href="#/new">게임 등록</a><a class="btn" href="#/me">${esc(user.name)}</a>`
    : `<a class="btn" href="#/login">로그인</a><a class="btn main" href="#/join">회원가입</a>`;
}

const card = g => `<li><a class="game" href="#/game/${esc(g.id)}">${cover(g)}<h3>${esc(g.title)}</h3><p>${esc(g.summary)}</p><p class="meta">${esc([g.team, g.genre, g.year].join(', '))}</p></a></li>`;

async function home(t) {
  const games = await api.listGames();
  if (t !== turn) return;
  const years = [...new Set(games.map(g => g.year))].sort((a, b) => b - a);
  const opts = list => list.map(v => `<option>${esc(v)}</option>`).join('');
  show('', `<section class="band hero"><div class="in"><div class="say"><h1>${esc(SITE.name)}</h1><p>${esc(SITE.intro)}</p><a class="btn main" href="#/new">내 게임 등록하기</a></div>${arcade}</div></section>
  <section class="band"><div class="in"><div class="tools"><h2>게임 둘러보기</h2>
  <input id="q" type="search" placeholder="게임이나 팀 이름" aria-label="게임이나 팀 이름으로 찾기">
  <select id="genre" aria-label="장르"><option value="">모든 장르</option>${opts(GENRES)}</select>
  <select id="year" aria-label="연도"><option value="">모든 연도</option>${opts(years)}</select></div><div id="list" aria-live="polite"></div></div></section>`);
  const draw = () => {
    const q = $('#q').value.trim().toLowerCase(), genre = $('#genre').value, year = $('#year').value;
    const hit = games.filter(g => (!q || `${g.title} ${g.team}`.toLowerCase().includes(q)) && (!genre || g.genre === genre) && (!year || g.year === +year));
    $('#list').innerHTML = hit.length ? `<ul class="grid">${hit.map(card).join('')}</ul>`
      : games.length ? '<div class="empty">조건에 맞는 게임이 없습니다. 검색어나 장르를 바꿔 보세요.</div>'
      : '<div class="empty">아직 등록된 게임이 없습니다.<a class="btn main" href="#/new">첫 게임 등록하기</a></div>';
  };
  for (const s of ['#q', '#genre', '#year']) $(s).addEventListener('input', draw);
  draw();
}

async function detail(t, id) {
  const g = await api.getGame(id);
  if (t !== turn) return;
  if (!g) return missing();
  const build = https(g.buildUrl);
  const verb = g.platform === '웹 브라우저' ? '플레이하기' : '빌드 다운로드';
  show(g.title, `<section class="band"><div class="in detail"><div>
  ${/^[\w-]{11}$/.test(g.youtubeId) ? `<iframe class="video" src="https://www.youtube-nocookie.com/embed/${g.youtubeId}" title="${esc(g.title)} 영상" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>` : cover(g)}
  </div><div class="side"><h1>${esc(g.title)}</h1><p>${esc(g.summary)}</p>
  <dl><dt>팀</dt><dd>${esc(g.team)}</dd><dt>장르</dt><dd>${esc(g.genre)}</dd><dt>연도</dt><dd>${esc(g.year)}</dd><dt>플랫폼</dt><dd>${esc(g.platform)}</dd><dt>등록</dt><dd>${esc(g.ownerName)}</dd></dl>
  ${build ? `<a class="btn go" href="${esc(build.href)}" target="_blank" rel="noopener noreferrer">${verb}</a><p class="note">외부 사이트(${esc(build.hostname)})로 이동합니다.</p>` : '<p class="note">아직 공개된 빌드가 없습니다.</p>'}
  ${canEdit(g) ? `<div class="row">${user.uid === g.ownerId ? `<a class="btn" href="#/edit/${esc(g.id)}">수정</a>` : ''}<button class="btn bad" id="del">삭제</button></div>` : ''}<p class="err" id="msg" role="alert"></p></div>
  ${g.description ? `<div><h2>게임 소개</h2><p class="pre" style="margin-top:14px">${esc(g.description)}</p></div>` : ''}</div></section>
  <section class="band talk"><div class="in"><h2>피드백 <span id="count"></span></h2>
  ${user ? `<form id="cf"><label>${esc(user.name)} 이름으로 남기기<textarea id="ct" name="text" required maxlength="1000" placeholder="좋았던 점과 아쉬웠던 점을 구체적으로 적어 주세요."></textarea></label><p class="err" role="alert"></p><div><button class="btn main">피드백 남기기</button></div></form>` : `<p><a class="btn main" href="#/login?next=${here()}">로그인하고 피드백 남기기</a></p>`}
  <ul id="cl"></ul></div></section>`);

  onClick('#del', async () => { if (await ask(`'${g.title}'과 달린 피드백을 모두 삭제할까요? 되돌릴 수 없습니다.`)) { await api.deleteGame(id); go('/'); } });
  const load = async () => {
    const list = await api.listComments(id);
    if (t !== turn) return;
    $('#count').textContent = list.length;
    $('#cl').innerHTML = list.map(c => `<li><header><b>${esc(c.authorName)}</b>${c.authorId === g.ownerId ? '<span class="meta">제작자</span>' : ''}<span class="meta">${date(c.createdAt)}</span>${user && (user.uid === c.authorId || canEdit(g)) ? `<button class="text" data-c="${esc(c.id)}">삭제</button>` : ''}</header><p class="pre">${esc(c.text)}</p></li>`).join('') || '<li>아직 피드백이 없습니다. 첫 의견을 남겨 주세요.</li>';
  };
  $('#cl').addEventListener('click', async e => {
    const cid = e.target.dataset.c;
    if (!cid || !await ask('이 피드백을 삭제할까요?')) return;
    try { await api.deleteComment(id, cid); await load(); } catch (x) { $('#msg').textContent = x.message; }
  });
  if (user) onSubmit($('#cf'), async d => {
    if (!d.text) throw new Error('내용을 입력해 주세요.');
    await api.addComment(id, d.text); $('#ct').value = ''; await load();
  });
  await load();
}

async function edit(t, id) {
  if (!user) return go(`/login?next=${here()}`);
  if (!isSchool(user.email)) return schoolOnly();
  if (!user.verified) return verify();
  const g = id ? await api.getGame(id) : { year: new Date().getFullYear(), genre: '', platform: '' };
  if (t !== turn) return;
  if (!g || (id && g.ownerId !== user.uid)) return missing();
  const pick = (list, v) => `<option value="">선택</option>${list.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}`;
  show(id ? '게임 수정' : '게임 등록', `<section class="band"><div class="sheet"><h1>${id ? '게임 수정' : '게임 등록'}</h1><form id="gf">
  <label>게임 이름<input id="g-title" name="title" required maxlength="60" value="${esc(g.title)}"></label>
  <label>팀 이름<input id="g-team" name="team" required maxlength="60" value="${esc(g.team)}"></label>
  <label>한 줄 소개<input id="g-summary" name="summary" required maxlength="120" value="${esc(g.summary)}"></label>
  <div class="two"><label>장르<select id="g-genre" name="genre" required>${pick(GENRES, g.genre)}</select></label>
  <label>플랫폼<select id="g-platform" name="platform" required>${pick(PLATFORMS, g.platform)}</select></label>
  <label>제작 연도<input id="g-year" name="year" type="number" required min="2000" max="2100" value="${esc(g.year)}"></label></div>
  <label>유튜브 링크<small>선택 항목입니다. 영상 썸네일이 게임 표지로 쓰입니다.</small><input id="g-yt" name="youtube" type="url" maxlength="300" placeholder="https://youtu.be/..." value="${g.youtubeId ? `https://youtu.be/${esc(g.youtubeId)}` : ''}"></label>
  <label>빌드 링크<small>선택 항목입니다. 구글 드라이브, itch.io, GitHub Releases 등의 공유 주소를 넣어 주세요.</small><input id="g-build" name="buildUrl" type="url" maxlength="500" placeholder="https://..." value="${esc(g.buildUrl)}"></label>
  <label>게임 소개<small>조작법과 실행 방법을 적어 두면 좋습니다.</small><textarea id="g-desc" name="description" maxlength="5000" style="min-height:200px">${esc(g.description)}</textarea></label>
  <p class="err" role="alert"></p><div class="row"><button class="btn main">${id ? '저장' : '등록하기'}</button><a class="btn" href="#${id ? `/game/${esc(id)}` : '/'}">취소</a></div></form></div></section>`);
  onSubmit($('#gf'), async ({ youtube, ...d }) => {
    if (!d.title || !d.team || !d.summary) throw new Error('게임 이름, 팀 이름, 한 줄 소개를 입력해 주세요.');
    const yt = youtube ? youtubeId(youtube) : '';
    if (yt === null) throw new Error('유튜브 영상 주소를 확인해 주세요. https://로 시작하는 영상 주소여야 합니다.');
    if (d.buildUrl && !https(d.buildUrl)) throw new Error('빌드 링크는 https://로 시작해야 합니다.');
    go(`/game/${await api.saveGame(id, { ...d, year: +d.year, youtubeId: yt })}`);
  });
}

function schoolOnly() {
  show('학교 이메일 필요', `<section class="band"><div class="sheet small"><h1>학교 이메일이 필요합니다</h1><p>게임은 학교 이메일(${esc(SCHOOL_DOMAIN)})로 가입한 계정만 등록할 수 있습니다. 지금 계정은 ${esc(user.email)}입니다.</p><p>피드백은 지금 계정으로도 남길 수 있습니다.</p>
  <div class="row"><button class="btn main" id="swap">로그아웃하고 새로 가입</button><a class="btn" href="#/">게임 둘러보기</a></div><p class="err" id="msg" role="alert"></p></div></section>`);
  onClick('#swap', async () => { await api.logout(); go('/join?next=%2Fnew'); });
}

function verify() {
  show('이메일 인증', `<section class="band"><div class="sheet small"><h1>이메일 인증</h1><p>게임을 등록하려면 이메일 인증이 필요합니다. ${esc(user.email)}로 보낸 메일의 링크를 누른 뒤 아래 버튼을 눌러 주세요. 메일이 없으면 스팸함도 확인해 주세요.</p>
  <div class="row"><button class="btn main" id="ok">인증했어요</button><button class="btn" id="again">메일 다시 보내기</button></div><p id="msg" role="status"></p></div></section>`);
  onClick('#ok', async () => { await api.refresh(); if (!user.verified) $('#msg').textContent = '아직 인증되지 않았습니다. 메일의 링크를 눌렀는지 확인해 주세요.'; });
  onClick('#again', async () => { await api.sendVerify(); $('#msg').textContent = '인증 메일을 다시 보냈습니다.'; });
}

const demoNote = () => api.demo ? '<p class="note">체험 모드는 비밀번호를 저장하거나 확인하지 않습니다. 아무 값이나 넣어 보세요.</p>' : '';
const passInput = (id, mode) => `<label>비밀번호${mode === 'new' ? '<small>8자 이상</small>' : ''}<input id="${id}" name="password" type="password" required ${mode === 'new' ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}></label>`;
// 로그인 뒤 돌아갈 주소. 사이트 안의 경로만 허용합니다.
const next = p => { const n = p.get('next') || '/'; return n.startsWith('/') ? n : '/'; };

function login(t, _, p) {
  if (user) return go(next(p));
  show('로그인', `<section class="band"><div class="sheet small"><h1>로그인</h1>${demoNote()}<form id="lf"><label>이메일<input id="l-email" name="email" type="email" required autocomplete="email"></label>${passInput('l-pw')}<p class="err" role="alert"></p><button class="btn main">로그인</button></form>
  <p>계정이 없다면 <a href="#/join?next=${encodeURIComponent(next(p))}">회원가입</a>, 비밀번호를 잊었다면 <a href="#/reset">비밀번호 재설정</a></p></div></section>`);
  onSubmit($('#lf'), d => api.login(d.email, d.password));
}
function join(t, _, p) {
  if (user) return go(next(p));
  show('회원가입', `<section class="band"><div class="sheet small"><h1>회원가입</h1>${demoNote()}<form id="jf"><label>닉네임<small>댓글과 게임에 공개되며 나중에 바꿀 수 없습니다.</small><input id="j-name" name="name" required maxlength="20" autocomplete="nickname"></label>
  <label>이메일<small>공개되지 않습니다. 게임을 등록하려면 학교 이메일(${esc(SCHOOL_DOMAIN)})로 가입해 주세요. 피드백만 남긴다면 다른 이메일도 됩니다.</small><input id="j-email" name="email" type="email" required autocomplete="email"></label>${passInput('j-pw', 'new')}<p class="err" role="alert"></p><button class="btn main">가입하기</button></form>
  <p class="note">가입하면 닉네임과 이메일이 저장됩니다. <a href="#/privacy">개인정보 안내</a></p></div></section>`);
  onSubmit($('#jf'), d => { if (!d.name) throw new Error('닉네임을 입력해 주세요.'); return api.signup(d.name, d.email, d.password); });
}
function reset() {
  show('비밀번호 재설정', `<section class="band"><div class="sheet small"><h1>비밀번호 재설정</h1><form id="rf"><label>가입한 이메일<input id="r-email" name="email" type="email" required autocomplete="email"></label><p class="err" role="alert"></p><button class="btn main">재설정 메일 받기</button></form><p id="msg" role="status"></p></div></section>`);
  onSubmit($('#rf'), async d => { await api.resetPassword(d.email); $('#msg').textContent = '가입된 이메일이라면 재설정 메일이 도착합니다. 스팸함도 확인해 주세요.'; });
}

async function account(t) {
  if (!user) return go(`/login?next=${here()}`);
  const mine = (await api.listGames()).filter(g => g.ownerId === user.uid);
  if (t !== turn) return;
  show('내 계정', `<section class="band"><div class="in" style="display:grid;gap:28px"><div class="row"><h1 style="margin-right:auto">${esc(user.name)}</h1><button class="btn" id="out">로그아웃</button></div>
  <p>${esc(user.email)}${user.admin ? ', 관리자' : ''}${user.verified || !isSchool(user.email) ? '' : ', <a href="#/new">이메일 인증이 필요합니다</a>'}</p><p class="err" id="msg" role="alert"></p>
  <h2>내가 등록한 게임</h2>${mine.length ? `<ul class="grid">${mine.map(card).join('')}</ul>` : '<div class="empty">아직 등록한 게임이 없습니다.<a class="btn main" href="#/new">게임 등록하기</a></div>'}
  <details><summary>회원 탈퇴</summary><form id="df" style="max-width:420px;margin-top:16px"><p>계정은 바로 삭제되며 되돌릴 수 없습니다. 등록한 게임과 피드백은 남으니, 지우고 싶다면 탈퇴 전에 먼저 삭제해 주세요.</p>${passInput('d-pw')}<p class="err" role="alert"></p><button class="btn bad">탈퇴하기</button></form></details></div></section>`);
  onClick('#out', async () => { await api.logout(); go('/'); });
  onSubmit($('#df'), async d => { await api.deleteAccount(d.password); go('/'); });
}

const privacy = () => show('개인정보 안내', `<section class="band"><div class="sheet"><h1>개인정보 안내</h1><p>가입할 때 이메일, 비밀번호, 닉네임을 받습니다. 이메일은 로그인, 본인 인증, 비밀번호 재설정에만 쓰고 다른 이용자에게 보이지 않습니다. 닉네임은 등록한 게임과 피드백에 함께 공개됩니다.</p><p>정보는 Google의 Firebase에 저장되며 비밀번호 원문은 운영자도 볼 수 없습니다.</p><p>내 계정 화면에서 언제든 탈퇴할 수 있고, 탈퇴하면 계정 정보가 삭제됩니다. 등록한 게임과 피드백은 탈퇴 전에 직접 삭제할 수 있습니다.</p></div></section>`);
const missing = () => show('찾을 수 없음', '<section class="band"><div class="sheet"><h1>찾을 수 없습니다</h1><p>삭제되었거나 주소가 잘못되었습니다.</p><div><a class="btn main" href="#/">게임 목록으로</a></div></div></section>');

const pages = { '': home, game: detail, new: edit, edit, login, join, reset, me: account, privacy };
async function route() {
  const t = ++turn;
  const [path, query] = (location.hash.slice(1) || '/').split('?');
  const [, name, id] = path.split('/');
  drawNav();
  try { await (Object.hasOwn(pages, name) ? pages[name] : missing)(t, id, new URLSearchParams(query)); }
  catch (e) { if (t === turn) show('오류', `<section class="band"><div class="sheet"><h1>불러오지 못했습니다</h1><p>${esc(e.message)}</p><div><button class="btn main" id="retry">다시 시도</button></div></div></section>`); $('#retry')?.addEventListener('click', route); }
}
addEventListener('hashchange', () => { scrollTo(0, 0); main.focus({ preventScroll: true }); route(); });

const useFirebase = FIREBASE || (location.hostname === 'localhost' && new URLSearchParams(location.search).has('emulator'));
try {
  api = await import(useFirebase ? './firebase.js' : './demo.js');
  $('#demo').hidden = !api.demo;
  api.onUser(u => { user = u; route(); });
} catch (e) { console.error(e); show('오류', '<p class="band">서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.</p>'); }
