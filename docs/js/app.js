import { SITE, SCHOOL_DOMAIN, SCHOOL_LABEL, isSchool, GENRES, PLATFORMS, STATUS, STORES, REASONS } from './config.js?v=8cb50e1612';
import { SLOTS, ITEMS, SKINS, HAIRS, REWARD, DEFAULT_LOOK, levelOf, xpFor, itemById } from './items.js?v=8cb50e1612';
import { cover, arcade, avatar, youtubeId, videoOf, isPicture } from './art.js?v=8cb50e1612';

const $ = (s, el = document) => el.querySelector(s);
const main = $('#main');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const date = ms => new Date(ms).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
const https = url => { try { const u = new URL(url); return u.protocol === 'https:' ? u : null; } catch { return null; } };
// 받침이 있으면 '을', 없으면 '를'
// 받침이 없거나 ㄹ이면 '로', 그 밖의 받침이면 '으로'
const ro = word => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c < 11172 ? (c % 28 && c % 28 !== 8 ? '으로' : '로') : '(으)로'; };
const eul = word => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c < 11172 ? (c % 28 ? '을' : '를') : '을(를)'; };

$('#logo').textContent = $('#foot').textContent = SITE.name;
document.title = SITE.tab;

let api, user = null, turn = 0;
let stopBanner = null;
const show = (title, html) => { document.title = title ? `${title} | ${SITE.tab}` : SITE.tab; main.innerHTML = html; };
const sheet = (title, body, small = true) => show(title, `<section class="band"><div class="sheet${small ? ' small' : ''}"><h1>${esc(title)}</h1>${body}</div></section>`);
const go = path => { if (location.hash === '#' + path) route(); else location.hash = path; };
const here = () => encodeURIComponent(location.hash.slice(1) || '/');
const canEdit = g => user && (user.uid === g.ownerId || user.admin);
const isMember = () => !!(user?.member && user.profile);

// 레벨, 코인, 사람 표시
const lv = p => levelOf(p?.xp || 0);
const badge = p => `<span class="lv num">Lv.${lv(p)}</span>`;
const coins = n => `<span class="coins num"><i class="coin" aria-hidden="true"></i>${Number(n).toLocaleString('ko-KR')}<span class="sr"> 코인</span></span>`;
const who = (name, p) => `<span class="who">${avatar(p?.look)}<b>${esc(p?.name || name)}</b>${p ? badge(p) : ''}</span>`;

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}
const praise = r => { if (r) { toast(`+${r.xp} XP, +${r.coins} 코인을 받았습니다.${r.levelUp ? ` 레벨 업! 이제 Lv.${r.levelUp}입니다.` : ''}`); drawNav(); } };

function ask(text, yes = '삭제') {
  const d = $('#ask');
  $('p', d).textContent = text;
  $('#ask-yes').textContent = yes;
  d.showModal();
  return new Promise(resolve => {
    // 닫힘(close) 이벤트를 기다리지 않고 버튼을 누르면 바로 답합니다. Esc로 닫으면 취소입니다.
    let settled = false;
    const done = yes => { if (settled) return; settled = true; if (d.open) d.close(); resolve(yes); };
    d.onclick = e => { const b = e.target.closest('button'); if (b) done(b.value === 'yes'); };
    d.oncancel = d.onclose = () => done(false);
  });
}
// 신고 사유를 고르는 창. 고르면 { reason, detail }, 취소하면 null
function askReport(what) {
  const d = $('#report'), f = $('form', d);
  $('h2', d).textContent = `${what} 신고`;
  f.reset(); $('.err', f).textContent = '';
  d.showModal();
  return new Promise(resolve => {
    // 닫힘(close) 이벤트를 기다리지 않고 바로 결과를 돌려줍니다. Esc로 닫으면 취소입니다.
    let settled = false;
    const done = v => { if (settled) return; settled = true; if (d.open) d.close(); resolve(v); };
    f.onsubmit = e => { e.preventDefault(); done({ reason: f.reason.value, detail: f.detail.value.trim() }); };
    $('[value=no]', d).onclick = () => done(null);
    d.oncancel = d.onclose = () => done(null);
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
  const p = user?.profile;
  $('#nav').innerHTML = user
    ? `${user.admin ? '<a class="btn" href="#/admin">관리</a>' : ''}<a class="btn" href="#/new">게임 등록</a><a class="btn" href="#/shop">상점</a><a class="me" href="#/me" aria-label="내 아바타와 계정">${p ? avatar(p.look) : ''}<span class="me-text"><b>${esc(user.name)}</b>${p ? `<span>${badge(p)} ${coins(p.coins)}</span>` : '<span class="note">인증 필요</span>'}</span></a>`
    : `<a class="btn" href="#/shop">상점</a><a class="btn" href="#/login">로그인</a><a class="btn main" href="#/join">회원가입</a>`;
}

// 회원만 쓰는 화면 앞에서 부릅니다. 막혔으면 안내 화면을 띄우고 true를 돌려줍니다.
function blocked() {
  if (!user) { go(`/login?next=${here()}`); return true; }
  if (!isSchool(user.email)) { schoolOnly(); return true; }
  if (!user.verified) { verify(); return true; }
  if (!user.profile) { sheet('프로필을 불러오지 못했습니다', '<p>새로고침하거나 잠시 후 다시 시도해 주세요.</p>'); return true; }
  return false;
}

// 팀원: 역할, 닉네임, 연락처(전화번호나 이메일, 선택)
const MAX_CREW = 8;
const ROLES = ['기획', '프로그래밍', '아트', '사운드', 'QA', '레벨 디자인'];
const isEmail = c => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c);
const isPhone = c => /^[0-9+() -]{7,20}$/.test(c);
const contactLink = c => isEmail(c) ? `<a href="mailto:${esc(c)}">${esc(c)}</a>` : isPhone(c) ? `<a href="tel:${esc(c.replace(/[^0-9+]/g, ''))}">${esc(c)}</a>` : '';
const crewRow = (m = {}, c = '') => `<li class="crew-row"><input data-f="role" aria-label="역할" placeholder="역할" maxlength="20" list="roles" value="${esc(m.role)}"><input data-f="name" aria-label="닉네임" placeholder="닉네임" maxlength="20" value="${esc(m.name)}"><input data-f="contact" aria-label="연락처" placeholder="전화번호 또는 이메일 (선택)" maxlength="100" value="${esc(c)}"><button type="button" class="text" data-x>빼기</button></li>`;

// 링크: 기본 2칸, 최대 5개
const MAX_LINKS = 5;
const KINDS = { build: '빌드 다운로드', play: '웹에서 플레이', release: '출시 페이지', video: '영상', sns: 'SNS', etc: '기타', custom: '직접 입력' };
const linkRow = (l = {}) => `<li class="link-row${l.kind === 'custom' ? ' custom' : ''}"><select data-f="kind" aria-label="링크 종류">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${k === l.kind ? ' selected' : ''}>${v}</option>`).join('')}</select><input data-f="label" aria-label="링크 이름" placeholder="링크 이름" maxlength="20" value="${esc(l.label)}"><input data-f="url" type="url" aria-label="주소" placeholder="https://..." maxlength="500" value="${esc(l.url)}"><button type="button" class="text" data-x>빼기</button></li>`;
const linkLabel = (l, host) => l.kind === 'custom' ? l.label : l.kind === 'sns' ? `SNS (${host})` : l.kind === 'etc' ? host : KINDS[l.kind];
const statusTag = g => `<span class="tag ${g.status === 'released' ? 'on' : 'soft'}">${STATUS[g.status] || STATUS.dev}</span>`;

// 이미지: 최대 10장. 원본은 긴 변 1600px 이하 약 500KB, 목록 썸네일은 480x270으로 줄여 저장합니다.
const MAX_PICS = 10;
const toImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('이미지를 읽지 못했습니다. JPG, PNG, WebP 파일인지 확인해 주세요.')); i.src = src; });
const encode = (canvas, max) => {
  for (const type of ['image/webp', 'image/jpeg']) for (const q of [.86, .78, .7, .6, .5]) {
    const url = canvas.toDataURL(type, q);
    if (url.startsWith(`data:${type}`) && url.length <= max) return url;
  }
  return null;
};
async function shrink(img, long, max) {
  for (let side = long; side >= 400; side = Math.round(side * .8)) {
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const url = encode(c, max);
    if (url) return url;
  }
  throw new Error('이미지가 너무 큽니다. 다른 이미지를 골라 주세요.');
}
async function thumb(src) {
  const img = await toImage(src), c = document.createElement('canvas');
  c.width = 480; c.height = 270;
  const k = Math.max(480 / img.naturalWidth, 270 / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 480, 270);
  x.drawImage(img, (480 - w) / 2, (270 - h) / 2, w, h);
  const url = encode(c, 78000);
  if (!url) throw new Error('대표 이미지 썸네일을 만들지 못했습니다.');
  return url;
}
const readFile = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(f); });

const counts = g => `<p class="counts"><span title="좋아요"><i aria-hidden="true">♥</i> <span class="num">${g.likeCount}</span><span class="sr"> 좋아요</span></span><span title="피드백"><i aria-hidden="true">💬</i> <span class="num">${g.commentCount}</span><span class="sr"> 피드백</span></span></p>`;
const cardBody = g => `<a class="game" href="#/game/${esc(g.id)}">${cover(g)}<h3>${esc(g.title)}</h3><p>${esc(g.summary)}</p><p class="meta">${statusTag(g)} ${esc([g.team, g.genre, g.year].join(', '))}</p>${counts(g)}</a>`;
const card = g => `<li>${cardBody(g)}</li>`;
// 내 게임: 바로 고칠 수 있게 수정 버튼을 붙입니다.
const myCard = g => `<li>${cardBody(g)}<div class="row card-tools"><a class="btn" href="#/edit/${esc(g.id)}">수정</a>${g.hidden ? '<span class="tag bad">관리자가 숨김</span>' : ''}</div></li>`;
const SORTS = { new: ['최신 등록순', g => g.createdAt], updated: ['최근 업데이트순', g => g.updatedAt], likes: ['좋아요 많은 순', g => g.likeCount], comments: ['피드백 많은 순', g => g.commentCount] };

const perks = () => `<ul class="perks">
  <li><h3>게임 등록</h3><p class="row"><span class="num">+${REWARD.game.xp} XP</span>${coins(REWARD.game.coins)}</p><p class="note">${REWARD.gameCooldownHours}시간에 한 번 받습니다.</p></li>
  <li><h3>피드백</h3><p class="row"><span class="num">+${REWARD.feedback.xp} XP</span>${coins(REWARD.feedback.coins)}</p><p class="note">다른 사람 게임에 ${REWARD.feedbackMin}자 이상 남기면, 게임마다 한 번 받습니다.</p></li>
  <li><h3>아바타 꾸미기</h3><p>모은 코인으로 상점에서 모자, 옷, 소품을 삽니다. 높은 레벨에서만 파는 아이템도 있습니다.</p><p><a href="#/shop">상점 보기</a></p></li></ul>`;

const carouselSlide = g => `<a class="banner-slide" href="#/game/${esc(g.id)}">
  <div class="banner-art">${cover(g, 'eager')}</div>
  <div class="banner-copy">
    <p class="banner-meta">${statusTag(g)} <span>${esc([g.genre, g.platform].filter(Boolean).join(' · '))}</span></p>
    <h2>${esc(g.title)}</h2>
    <p class="banner-team">${esc([g.team, g.year].filter(Boolean).join(' · '))}</p>
    <p class="banner-summary">${esc(g.summary)}</p>
    <span class="banner-link">게임 자세히 보기 <span aria-hidden="true">→</span></span>
  </div></a>`;

function gameBanner(games) {
  return `<section class="band showcase" aria-label="게임 쇼케이스"><div class="in">
    <h1 class="sr">${esc(SITE.name)}</h1>
    <div class="banner" id="game-banner">
      <div class="banner-stage">${carouselSlide(games[0])}</div>
      ${games.length > 1 ? `<div class="banner-controls">
        <div class="banner-position num"><span class="sr">현재 게임 </span><span data-position>1</span> <span aria-hidden="true">/</span><span class="sr">전체 </span> ${games.length}</div>
        <div class="banner-progress" aria-hidden="true"><i></i></div>
        <button type="button" data-prev aria-label="이전 게임">‹</button>
        <button type="button" data-next aria-label="다음 게임">›</button>
        <button type="button" data-play aria-label="자동 전환 일시정지">Ⅱ</button>
      </div><p class="sr" role="status" data-announcement></p>` : ''}
    </div>
    <div class="banner-intro"><p>${esc(SITE.intro)}</p><a class="btn main" href="#/new">내 게임 등록하기</a></div>
  </div></section>`;
}

function startBanner(games) {
  if (games.length < 2) return;
  const banner = $('#game-banner'), stage = $('.banner-stage', banner);
  const progress = $('.banner-progress i', banner), play = $('[data-play]', banner);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController(), options = { signal: events.signal };
  let index = 0, timer, paused = motion.matches, hovered = false, focused = false;
  const interval = 6000;
  const schedule = () => {
    clearTimeout(timer);
    progress.style.animation = 'none';
    if (paused || hovered || focused || document.hidden) return;
    // 슬라이드가 바뀌거나 다시 재생할 때 진행 표시를 처음부터 시작합니다.
    void progress.offsetWidth;
    progress.style.animation = `banner-progress ${interval}ms linear forwards`;
    timer = setTimeout(() => move(1), interval);
  };
  const move = (step, announce = false) => {
    index = (index + step + games.length) % games.length;
    stage.innerHTML = carouselSlide(games[index]);
    $('[data-position]', banner).textContent = index + 1;
    if (announce) $('[data-announcement]', banner).textContent = `${games[index].title}, ${index + 1}/${games.length}`;
    schedule();
  };
  const drawPlay = () => {
    play.textContent = paused ? '▶' : 'Ⅱ';
    play.setAttribute('aria-label', paused ? '자동 전환 재생' : '자동 전환 일시정지');
  };
  $('[data-prev]', banner).addEventListener('click', () => move(-1, true), options);
  $('[data-next]', banner).addEventListener('click', () => move(1, true), options);
  play.addEventListener('click', () => { paused = !paused; drawPlay(); schedule(); }, options);
  stage.addEventListener('mouseenter', () => { hovered = true; schedule(); }, options);
  stage.addEventListener('mouseleave', () => { hovered = false; schedule(); }, options);
  stage.addEventListener('focusin', () => { focused = true; schedule(); }, options);
  stage.addEventListener('focusout', () => { focused = false; schedule(); }, options);
  const onMotion = e => { if (e.matches) { paused = true; drawPlay(); schedule(); } };
  motion.addEventListener('change', onMotion, options);
  document.addEventListener('visibilitychange', schedule, options);
  stopBanner = () => {
    clearTimeout(timer);
    events.abort();
  };
  drawPlay();
  schedule();
}

async function home(t) {
  const games = await api.listGames();
  if (t !== turn) return;
  const years = [...new Set(games.map(g => g.year))].sort((a, b) => b - a);
  const opts = list => list.map(v => `<option>${esc(v)}</option>`).join('');
  const picks = games.filter(g => g.featured);
  show('', `${games.length ? gameBanner(games) : `<section class="band hero"><div class="in"><div class="say"><h1>${esc(SITE.name)}</h1><p>${esc(SITE.intro)}</p><a class="btn main" href="#/new">내 게임 등록하기</a></div>${arcade}</div></section>`}
  ${picks.length ? `<section class="band picks-band"><div class="in stack"><h2>추천 게임</h2><ul class="grid">${picks.map(card).join('')}</ul></div></section>` : ''}
  <section class="band"><div class="in"><div class="tools"><h2>게임 둘러보기</h2>
  <input id="q" type="search" placeholder="게임이나 팀 이름" aria-label="게임이나 팀 이름으로 찾기">
  <select id="status" aria-label="출시 여부"><option value="">개발 중과 출시 모두</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
  <select id="genre" aria-label="장르"><option value="">모든 장르</option>${opts(GENRES)}</select>
  <select id="year" aria-label="연도"><option value="">모든 연도</option>${opts(years)}</select>
  <select id="sort" aria-label="정렬">${Object.entries(SORTS).map(([k, [name]]) => `<option value="${k}">${name}</option>`).join('')}</select></div><div id="list" aria-live="polite"></div></div></section>
  <section class="band soft"><div class="in"><h2>활동하고 레벨 올리기</h2>${perks()}</div></section>`);
  const draw = () => {
    const q = $('#q').value.trim().toLowerCase(), genre = $('#genre').value, year = $('#year').value, status = $('#status').value;
    const by = SORTS[$('#sort').value][1];
    const hit = games.filter(g => (!q || `${g.title} ${g.team}`.toLowerCase().includes(q)) && (!genre || g.genre === genre) && (!year || g.year === +year) && (!status || g.status === status))
      .sort((a, b) => by(b) - by(a) || b.createdAt - a.createdAt);
    $('#list').innerHTML = hit.length ? `<ul class="grid">${hit.map(card).join('')}</ul>`
      : games.length ? '<div class="empty">조건에 맞는 게임이 없습니다. 검색어나 장르를 바꿔 보세요.</div>'
      : '<div class="empty">아직 등록된 게임이 없습니다.<a class="btn main" href="#/new">첫 게임 등록하기</a></div>';
  };
  for (const s of ['#q', '#status', '#genre', '#year', '#sort']) $(s).addEventListener('input', draw);
  draw();
  startBanner(games);
}

async function detail(t, id) {
  const g = await api.getGame(id);
  if (t !== turn) return;
  if (!g) return missing();
  const links = (g.links || []).map(l => ({ ...l, u: https(l.url) })).filter(l => l.u);
  const yt = videoOf(g), pics = g.images || [];
  const mine = user?.uid === g.ownerId;
  const likeBtn = mine ? `<span class="btn like" aria-disabled="true"><i aria-hidden="true">♥</i> 좋아요 <span class="num" id="lc">${g.likeCount}</span></span>`
    : isMember() ? `<button class="btn like" id="like" aria-pressed="false"><i aria-hidden="true">♡</i> 좋아요 <span class="num" id="lc">${g.likeCount}</span></button>`
    : `<a class="btn like" href="${user ? `#/verify?next=${here()}` : `#/login?next=${here()}`}" title="${user ? '이메일 인증 뒤 누를 수 있습니다' : '로그인하고 누르기'}"><i aria-hidden="true">♡</i> 좋아요 <span class="num" id="lc">${g.likeCount}</span></a>`;
  const adminBox = user?.admin ? `<div class="row admin-tools"><span class="tag">관리자</span><button class="btn" id="hide">${g.hidden ? '숨김 풀기' : '숨기기'}</button><button class="btn" id="feature">${g.featured ? '추천 해제' : '첫 화면 추천'}</button></div>` : '';
  const talk = !user ? `<p><a class="btn main" href="#/login?next=${here()}">로그인하고 피드백 남기기</a></p>`
    : !isMember() ? `<p>피드백은 이메일 인증을 마친 회원만 남길 수 있습니다. <a href="#/verify?next=${here()}">인증하러 가기</a></p>`
    : `<form id="cf"><label>${esc(user.name)} 이름으로 남기기<textarea id="ct" name="text" required maxlength="1000" placeholder="좋았던 점과 아쉬웠던 점을 구체적으로 적어 주세요."></textarea></label>
      <p class="note" id="hint">${mine ? '내 게임에 남긴 피드백에는 보상이 없습니다.' : `${REWARD.feedbackMin}자 이상 남기면 +${REWARD.feedback.xp} XP, +${REWARD.feedback.coins} 코인을 받습니다. 게임마다 한 번입니다.`}</p>
      <p class="err" role="alert"></p><div><button class="btn main">피드백 남기기</button></div></form>`;
  show(g.title, `${g.hidden ? '<p class="band notice">관리자가 숨긴 게임입니다. 등록자와 관리자에게만 보입니다.</p>' : ''}<section class="band"><div class="in detail"><div>
  ${yt ? `<iframe class="video" src="https://www.youtube-nocookie.com/embed/${yt}" title="${esc(g.title)} 영상" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>` : pics.length ? '' : cover(g)}
  ${pics.length ? `<div class="gallery" id="gallery" aria-busy="true"><div class="shot">${cover(g)}</div>${pics.length > 1 ? `<ul class="shots" aria-label="게임 이미지 ${pics.length}장"></ul>` : ''}</div>` : ''}
  </div><div class="side"><h1>${esc(g.title)}</h1><p>${esc(g.summary)}</p>
  <dl><dt>상태</dt><dd>${statusTag(g)}${g.status === 'released' && g.stores.length ? ` ${esc(g.stores.join(', '))}` : ''}</dd><dt>팀</dt><dd>${esc(g.team)}</dd><dt>장르</dt><dd>${esc(g.genre)}</dd><dt>연도</dt><dd>${esc(g.year)}</dd><dt>플랫폼</dt><dd>${esc(g.platform)}</dd><dt>등록</dt><dd id="owner">${who(g.ownerName)}</dd></dl>
  ${g.members?.length ? `<div class="stack crew-box"><h3>팀원</h3><ul class="crew-list">${g.members.map((m, i) => `<li><span class="role">${esc(m.role || '팀원')}</span><b>${esc(m.name)}</b><span class="ct" data-i="${i}"></span></li>`).join('')}</ul>${isMember() ? '' : '<p class="note">연락처는 이메일 인증 회원에게만 보입니다.</p>'}</div>` : ''}
  ${links.length ? `<div class="stack links">${links.map((l, i) => `<a class="btn${i ? '' : ' go'}" href="${esc(l.u.href)}" target="_blank" rel="noopener noreferrer">${esc(linkLabel(l, l.u.hostname))}</a>`).join('')}<p class="note">링크는 모두 외부 사이트로 이동합니다.</p></div>` : '<p class="note">아직 공개된 링크가 없습니다.</p>'}
  <div class="row">${likeBtn}${isMember() && !mine ? '<button class="text" id="rep-game">신고</button>' : ''}</div>
  ${canEdit(g) ? `<div class="row"><a class="btn" href="#/edit/${esc(g.id)}">수정</a><button class="btn bad" id="del">삭제</button></div>` : ''}${adminBox}<p class="err" id="msg" role="alert"></p>
  <p class="note">${g.updatedAt - g.createdAt > 60e3 ? `${date(g.updatedAt)} 업데이트` : `${date(g.createdAt)} 등록`}</p></div>
  ${g.description ? `<div><h2>게임 소개</h2><p class="pre" style="margin-top:14px">${esc(g.description)}</p></div>` : ''}</div></section>
  <section class="band talk"><div class="in"><h2>피드백 <span id="count" class="num"></span></h2>${talk}<ul id="cl"></ul></div></section>`);

  if (isMember() && !mine) api.hasLiked(id).then(on => { const b = $('#like'); if (b && t === turn) { b.setAttribute('aria-pressed', on); $('i', b).textContent = on ? '♥' : '♡'; } });
  onClick('#like', async b => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    await api.setLike(id, on);
    g.likeCount += on ? 1 : -1;
    b.setAttribute('aria-pressed', on); $('i', b).textContent = on ? '♥' : '♡'; $('#lc').textContent = g.likeCount;
  });
  onClick('#rep-game', async () => {
    const r = await askReport('게임');
    if (r) { await api.report(id, '', r.reason, r.detail); toast('신고했습니다. 관리자가 확인합니다.'); }
  });
  onClick('#hide', async () => {
    if (!g.hidden && !await ask(`'${g.title}'${eul(g.title)} 숨길까요? 등록자와 관리자에게만 보입니다.`, '숨기기')) return;
    await api.moderate(id, { hidden: !g.hidden }); toast(g.hidden ? '숨김을 풀었습니다.' : '게임을 숨겼습니다.'); route();
  });
  onClick('#feature', async () => { await api.moderate(id, { featured: !g.featured }); toast(g.featured ? '추천을 해제했습니다.' : '첫 화면 추천 게임에 올렸습니다.'); route(); });
  onClick('#del', async () => { if (await ask(`'${g.title}'과 달린 피드백을 모두 삭제할까요? 되돌릴 수 없습니다.`)) { await api.deleteGame(id); go('/'); } });
  if (pics.length) api.listImages(id, pics).then(list => {
    const box = $('#gallery');
    if (t !== turn || !box) return;
    box.removeAttribute('aria-busy');
    if (!list.length) return;
    const start = Math.max(0, list.findIndex(p => p.id === g.coverId));
    const view = i => { box.querySelector('.shot').innerHTML = `<img src="${list[i].src}" alt="${esc(g.title)} 이미지 ${i + 1}/${list.length}">`; box.querySelectorAll('.shots button').forEach((b, j) => b.setAttribute('aria-current', j === i)); };
    const strip = box.querySelector('.shots');
    if (strip) {
      strip.innerHTML = list.map((p, i) => `<li><button type="button" data-i="${i}" aria-label="이미지 ${i + 1} 보기"><img src="${p.src}" alt=""></button></li>`).join('');
      strip.addEventListener('click', e => { const b = e.target.closest('button'); if (b) view(+b.dataset.i); });
    }
    view(start);
  });
  if (g.members?.length && isMember()) api.getContacts(id).then(list => {
    if (t !== turn) return;
    list.forEach((c, i) => { const el = $(`.ct[data-i="${i}"]`); if (el && c) el.innerHTML = contactLink(c); });
  });
  const load = async () => {
    const list = await api.listComments(id);
    const people = await api.getProfiles([g.ownerId, ...list.map(c => c.authorId)]).catch(() => ({}));
    if (t !== turn) return;
    $('#owner').innerHTML = who(g.ownerName, people[g.ownerId]);
    const maker = people[g.ownerId];
    $('#cl').innerHTML = list.map(c => `<li data-id="${esc(c.id)}"><header>${who(c.authorName, people[c.authorId])}${c.authorId === g.ownerId ? '<span class="tag">제작자</span>' : ''}<span class="meta">${date(c.createdAt)}</span>
      <span class="c-tools">${mine && !c.reply ? '<button class="text" data-act="reply">답글</button>' : ''}${isMember() && user.uid !== c.authorId ? '<button class="text" data-act="report">신고</button>' : ''}${user && (user.uid === c.authorId || canEdit(g)) ? '<button class="text" data-act="del">삭제</button>' : ''}</span></header>
      <p class="pre">${esc(c.text)}</p>
      ${c.reply ? `<div class="reply"><header>${who(g.ownerName, maker)}<span class="tag">제작자 답글</span>${c.replyAt ? `<span class="meta">${date(c.replyAt.toMillis?.() ?? c.replyAt)}</span>` : ''}${mine ? '<span class="c-tools"><button class="text" data-act="reply">수정</button><button class="text" data-act="unreply">답글 삭제</button></span>' : ''}</header><p class="pre">${esc(c.reply)}</p></div>` : ''}</li>`).join('') || '<li>아직 피드백이 없습니다. 첫 의견을 남겨 주세요.</li>';
    $('#count').textContent = g.commentCount = list.length;
  };
  $('#cl').addEventListener('click', async e => {
    const b = e.target.closest('button[data-act]'), li = b?.closest('li[data-id]');
    if (!li) return;
    const cid = li.dataset.id, act = b.dataset.act;
    try {
      if (act === 'del') { if (await ask('이 피드백을 삭제할까요?')) { await api.deleteComment(id, cid); await load(); } }
      if (act === 'unreply') { if (await ask('답글을 삭제할까요?')) { await api.setReply(id, cid, ''); await load(); } }
      if (act === 'report') { const r = await askReport('피드백'); if (r) { await api.report(id, cid, r.reason, r.detail); toast('신고했습니다. 관리자가 확인합니다.'); } }
      if (act === 'reply') {
        if ($('form', li)) return $('textarea', li).focus();
        const old = $('.reply .pre', li)?.textContent || '';
        li.insertAdjacentHTML('beforeend', `<form class="reply-form"><label>제작자 답글<textarea name="reply" required maxlength="1000">${esc(old)}</textarea></label><p class="err" role="alert"></p><div class="row"><button class="btn main">답글 저장</button><button type="button" class="btn" data-act="cancel">취소</button></div></form>`);
        const f = $('form', li);
        $('textarea', f).focus();
        $('[data-act=cancel]', f).addEventListener('click', ev => { ev.stopPropagation(); f.remove(); });
        onSubmit(f, async d => { if (!d.reply) throw new Error('답글 내용을 입력해 주세요.'); await api.setReply(id, cid, d.reply); toast('답글을 남겼습니다.'); await load(); });
      }
    } catch (x) { $('#msg').textContent = x.message; }
  });
  if (isMember()) {
    if (!mine) api.feedbackRewarded(id).then(done => { if (done && t === turn) $('#hint').textContent = '이 게임의 피드백 보상은 이미 받았습니다. 의견은 얼마든지 더 남길 수 있습니다.'; });
    onSubmit($('#cf'), async d => {
      if (!d.text) throw new Error('내용을 입력해 주세요.');
      const r = await api.addComment(g, d.text);
      $('#ct').value = '';
      if (r) $('#hint').textContent = '이 게임의 피드백 보상을 받았습니다.';
      praise(r); await load();
    });
  }
  await load();
}

async function edit(t, id) {
  if (blocked()) return;
  const g = id ? await api.getGame(id) : { year: new Date().getFullYear(), genre: '', platform: '' };
  const [contacts, oldPics] = id ? await Promise.all([api.getContacts(id), api.listImages(id, g.images || [])]) : [[], []];
  if (t !== turn) return;
  if (!g || (id && !canEdit(g))) return missing();
  const ready = api.gameRewardReadyAt(), wait = Math.ceil((ready - Date.now()) / 3600e3);
  const note = id ? '' : `<p class="note">${wait > 0 ? `다음 게임 등록 보상은 약 ${wait}시간 뒤에 받을 수 있습니다. 지금 등록해도 됩니다.` : `등록하면 +${REWARD.game.xp} XP, +${REWARD.game.coins} 코인을 받습니다.`}</p>`;
  const pick = (list, v) => `<option value="">선택</option>${list.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}`;
  show(id ? '게임 수정' : '게임 등록', `<section class="band"><div class="sheet"><h1>${id ? '게임 수정' : '게임 등록'}</h1>${note}${id && g.ownerId !== user.uid ? `<p class="notice">관리자로서 ${esc(g.ownerName)}님의 게임을 고치고 있습니다.</p>` : ''}<form id="gf">
  <label>게임 이름<input id="g-title" name="title" required maxlength="60" value="${esc(g.title)}"></label>
  <label>팀 이름<input id="g-team" name="team" required maxlength="60" value="${esc(g.team)}"></label>
  <label>한 줄 소개<input id="g-summary" name="summary" required maxlength="120" value="${esc(g.summary)}"></label>
  <div class="two"><label>장르<select id="g-genre" name="genre" required>${pick(GENRES, g.genre)}</select></label>
  <label>플랫폼<select id="g-platform" name="platform" required>${pick(PLATFORMS, g.platform)}</select></label>
  <label>제작 연도<input id="g-year" name="year" type="number" required min="2000" max="2100" value="${esc(g.year)}"></label></div>
  <fieldset class="f release"><legend>출시 여부</legend>
  <div class="row">${Object.entries(STATUS).map(([k, v]) => `<label class="choice"><input type="radio" name="status" value="${k}"${(g.status || 'dev') === k ? ' checked' : ''}> ${v}</label>`).join('')}</div>
  <div id="stores" class="stack stores"${g.status === 'released' ? '' : ' hidden'}><span>출시 플랫폼<small class="hint">출시한 곳을 모두 고르세요. 목록에 없으면 아래에 직접 적습니다. 최대 8개.</small></span>
  <div class="row">${STORES.map(x => `<label class="choice"><input type="checkbox" name="store" value="${esc(x)}"${(g.stores || []).includes(x) ? ' checked' : ''}> ${esc(x)}</label>`).join('')}</div>
  <label>직접 입력<small>쉼표로 나눠 적습니다. 예: Tapping, 원스토어</small><input id="g-store-etc" maxlength="200" value="${esc((g.stores || []).filter(x => !STORES.includes(x)).join(', '))}"></label></div></fieldset>
  <div class="f" role="group" aria-labelledby="crew-h"><span id="crew-h">팀원</span><small class="hint">선택 항목입니다. 최대 ${MAX_CREW}명. 역할과 닉네임은 누구나 보고, 연락처는 이메일 인증 회원에게만 보입니다. 팀원에게 동의를 받고 적어 주세요.</small>
  <ul class="crew-rows" id="crew">${(g.members || []).map((m, i) => crewRow(m, contacts[i] || '')).join('')}</ul>
  <datalist id="roles">${ROLES.map(r => `<option value="${esc(r)}">`).join('')}</datalist><div><button type="button" class="btn" id="add-crew">팀원 추가</button></div></div>
  <div class="f" role="group" aria-labelledby="link-h"><span id="link-h">링크</span><small class="hint">선택 항목입니다. 최대 ${MAX_LINKS}개. 빌드는 구글 드라이브, itch.io, GitHub Releases 같은 공유 주소를, 영상은 유튜브 주소를 넣어 주세요. 첫 유튜브 영상이 게임 화면에 나옵니다.</small>
  <ul class="link-rows" id="links">${[...(g.links || []), ...[{ kind: 'build' }, { kind: 'video' }].slice((g.links || []).length)].map(linkRow).join('')}</ul>
  <div><button type="button" class="btn" id="add-link">링크 추가</button></div></div>
  <div class="f" role="group" aria-labelledby="pic-h"><span id="pic-h">게임 이미지</span><small class="hint">선택 항목입니다. 최대 ${MAX_PICS}장. 대표로 고른 이미지가 목록 썸네일이 됩니다. 대표 이미지가 없으면 유튜브 썸네일을 씁니다.</small>
  <ul class="pics" id="pics"></ul>
  <div class="row"><label class="btn" id="add-pic">이미지 추가<input type="file" id="pic-file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden></label><span class="note" id="pic-msg" role="status"></span></div></div>
  <label>게임 소개<small>조작법과 실행 방법을 적어 두면 좋습니다.</small><textarea id="g-desc" name="description" maxlength="5000" style="min-height:200px">${esc(g.description)}</textarea></label>
  <p class="err" role="alert"></p><div class="row"><button class="btn main">${id ? '저장' : '등록하기'}</button><a class="btn" href="#${id ? `/game/${esc(id)}` : '/'}">취소</a></div></form></div></section>`);
  const storeBox = $('#stores');
  $('#gf').addEventListener('change', e => {
    if (e.target.name === 'status') storeBox.hidden = e.target.value !== 'released';
    if (e.target.dataset.f === 'kind') { const li = e.target.closest('li'); li.classList.toggle('custom', e.target.value === 'custom'); if (e.target.value === 'custom') $('[data-f=label]', li).focus(); }
  });
  const linkList = $('#links'), addLink = $('#add-link');
  const linkLimit = () => { addLink.disabled = linkList.children.length >= MAX_LINKS; addLink.textContent = addLink.disabled ? `링크는 ${MAX_LINKS}개까지입니다` : '링크 추가'; };
  addLink.addEventListener('click', () => { linkList.insertAdjacentHTML('beforeend', linkRow({ kind: 'etc' })); linkLimit(); linkList.lastElementChild.querySelector('input').focus(); });
  linkList.addEventListener('click', e => { if (e.target.dataset.x !== undefined) { e.target.closest('li').remove(); linkLimit(); addLink.focus(); } });
  linkLimit();

  // 이미지 목록: { id, src, fresh }. fresh는 이번에 새로 고른 이미지입니다.
  let pics = oldPics.map(p => ({ ...p, fresh: false })), coverId = pics.some(p => p.id === g.coverId) ? g.coverId : '';
  const picList = $('#pics'), picFile = $('#pic-file'), picMsg = $('#pic-msg'), addPic = $('#add-pic');
  const drawPics = () => {
    if (!pics.some(p => p.id === coverId)) coverId = pics[0]?.id || '';
    picList.innerHTML = pics.map((p, i) => `<li class="pic${p.id === coverId ? ' on' : ''}"><img src="${p.src}" alt="이미지 ${i + 1}"><label class="pick-cover"><input type="radio" name="cover" value="${p.id}"${p.id === coverId ? ' checked' : ''}> 대표</label><div class="pic-tools"><button type="button" class="text" data-move="-1" data-id="${p.id}"${i ? '' : ' disabled'} aria-label="이미지 ${i + 1} 앞으로">앞으로</button><button type="button" class="text" data-del="${p.id}" aria-label="이미지 ${i + 1} 빼기">빼기</button></div></li>`).join('');
    const full = pics.length >= MAX_PICS;
    addPic.classList.toggle('off', full); picFile.disabled = full;
    addPic.firstChild.textContent = full ? `이미지는 ${MAX_PICS}장까지입니다` : `이미지 추가 (${pics.length}/${MAX_PICS})`;
  };
  picList.addEventListener('change', e => { if (e.target.name === 'cover') { coverId = e.target.value; drawPics(); } });
  picList.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.del) pics = pics.filter(p => p.id !== b.dataset.del);
    if (b.dataset.move) { const i = pics.findIndex(p => p.id === b.dataset.id); [pics[i - 1], pics[i]] = [pics[i], pics[i - 1]]; }
    drawPics();
  });
  picFile.addEventListener('change', async () => {
    const files = [...picFile.files]; picFile.value = '';
    const room = MAX_PICS - pics.length, skip = files.length - room;
    picMsg.textContent = '이미지를 줄이는 중입니다.';
    const errs = [];
    for (const f of files.slice(0, room)) {
      try {
        if (!f.type.startsWith('image/')) throw new Error(`${f.name}: 이미지 파일이 아닙니다.`);
        if (f.size > 30e6) throw new Error(`${f.name}: 30MB보다 큰 파일은 올릴 수 없습니다.`);
        pics.push({ id: api.newImageId(), src: await shrink(await toImage(await readFile(f)), 1600, 690000), fresh: true });
        drawPics();
      } catch (x) { errs.push(x.message.startsWith(f.name) ? x.message : `${f.name}: ${x.message}`); }
    }
    picMsg.textContent = [...errs, skip > 0 ? `${skip}장은 ${MAX_PICS}장을 넘어서 빼었습니다.` : ''].filter(Boolean).join(' ');
  });
  drawPics();

  const crew = $('#crew'), add = $('#add-crew');
  const limit = () => { add.disabled = crew.children.length >= MAX_CREW; add.textContent = add.disabled ? `팀원은 ${MAX_CREW}명까지입니다` : '팀원 추가'; };
  add.addEventListener('click', () => { crew.insertAdjacentHTML('beforeend', crewRow()); limit(); crew.lastElementChild.querySelector('input').focus(); });
  crew.addEventListener('click', e => { if (e.target.dataset.x !== undefined) { e.target.closest('li').remove(); limit(); add.focus(); } });
  limit();
  onSubmit($('#gf'), async d => {
    if (!d.title || !d.team || !d.summary) throw new Error('게임 이름, 팀 이름, 한 줄 소개를 입력해 주세요.');
    const rows = [...crew.children].map(li => Object.fromEntries([...li.querySelectorAll('input')].map(i => [i.dataset.f, i.value.trim()]))).filter(r => r.role || r.name || r.contact);
    if (rows.some(r => !r.name)) throw new Error('팀원 닉네임을 적어 주세요. 필요 없는 줄은 빼기를 누르세요.');
    const wrong = rows.find(r => r.contact && !isEmail(r.contact) && !isPhone(r.contact));
    if (wrong) throw new Error(`${wrong.name}의 연락처를 확인해 주세요. 전화번호(010-1234-5678)나 이메일만 적을 수 있습니다.`);
    const links = [...linkList.children].map(li => {
      const kind = $('[data-f=kind]', li).value, url = $('[data-f=url]', li).value.trim(), label = $('[data-f=label]', li).value.trim();
      return kind === 'custom' ? { kind, label, url } : { kind, url };
    }).filter(l => l.url);
    const unnamed = links.find(l => l.kind === 'custom' && !l.label);
    if (unnamed) throw new Error(`직접 입력한 링크의 이름을 적어 주세요: ${unnamed.url}`);
    const status = d.status === 'released' ? 'released' : 'dev';
    const stores = status === 'dev' ? [] : [...new Set([...[...$('#gf').querySelectorAll('[name=store]:checked')].map(i => i.value), ...$('#g-store-etc').value.split(',').map(x => x.trim()).filter(Boolean)])];
    if (status === 'released' && !stores.length) throw new Error('출시 플랫폼을 하나 이상 고르거나 적어 주세요.');
    if (stores.length > 8) throw new Error('출시 플랫폼은 8개까지 적을 수 있습니다.');
    const longStore = stores.find(x => x.length > 30);
    if (longStore) throw new Error(`출시 플랫폼 이름은 30자까지입니다: ${longStore}`);
    const bad = links.find(l => !https(l.url) || /["<> ]/.test(l.url));
    if (bad) throw new Error(`링크 주소를 확인해 주세요. https://로 시작해야 합니다: ${bad.url}`);
    const badVideo = links.find(l => l.kind === 'video' && /youtu/.test(l.url) && !youtubeId(l.url));
    if (badVideo) throw new Error('유튜브 영상 주소를 확인해 주세요. 영상 하나의 주소여야 합니다.');
    const pick = pics.find(p => p.id === coverId);
    const old = new Set(oldPics.map(p => p.id));
    const coverThumb = !pick ? '' : pick.id === g.coverId && isPicture(g.cover) ? g.cover : await thumb(pick.src);
    delete d.store;
    const data = { ...d, status, stores, year: +d.year, links, members: rows.map(({ role, name }) => ({ role, name })), images: pics.map(p => p.id), coverId: pick?.id || '', cover: coverThumb };
    const btn = $('#gf button.main'), label = btn.textContent;
    const saved = await api.saveGame(id, data, rows.map(r => r.contact),
      { add: pics.filter(p => p.fresh).map(p => ({ id: p.id, data: p.src })), remove: [...old].filter(i => !pics.some(p => p.id === i)) },
      (n, all) => { btn.textContent = all && n < all ? `이미지 올리는 중 ${n + 1}/${all}` : label; });
    praise(saved.reward);
    go(`/game/${saved.id}`);
  });
}

function schoolOnly() {
  sheet('가입이 허용된 이메일이 필요합니다', `<p>학교 이메일(${esc(SCHOOL_LABEL)}) 또는 사전에 등록된 이메일로 가입한 계정만 쓸 수 있습니다. 지금 계정은 ${esc(user.email)}입니다.</p>
  <div class="row"><button class="btn main" id="swap">로그아웃하고 학교 메일로 가입</button><a class="btn" href="#/">게임 둘러보기</a></div><p class="err" id="msg" role="alert"></p>`);
  onClick('#swap', async () => { await api.logout(); go('/join'); });
}

function verify(t, _, p) {
  if (!user) return go(`/login?next=${here()}`);
  if (!isSchool(user.email)) return schoolOnly();
  if (user.verified) return go(p?.get('next') ? next(p) : '/me');
  sheet('이메일 인증', `<p>${esc(user.email)}로 인증 메일을 보냈습니다. 메일의 링크를 누른 뒤 아래 버튼을 눌러 주세요. 메일이 오기까지 몇 분 걸릴 수 있습니다.</p>
  <div class="tip" role="note"><b>메일이 보이지 않나요?</b><ul><li>스팸 메일함(Outlook에서는 <b>정크 메일</b> 폴더)을 확인해 주세요.</li><li>Outlook 받은편지함의 <b>기타</b> 탭도 확인해 주세요.</li><li>보낸 사람은 noreply@deu-game-showcase.firebaseapp.com입니다. 메일함에서 deu-game-showcase로 검색해 보세요.</li><li>정크 메일 폴더에 있었다면 '정크 메일 아님'을 눌러 주세요. 다음 메일부터 받은편지함으로 옵니다.</li></ul></div>
  <p>인증을 마치면 게임 등록, 피드백, 상점을 모두 쓸 수 있고 가입 축하 코인 ${REWARD.welcome}개를 받습니다.</p>
  <div class="row"><button class="btn main" id="ok">인증했어요</button><button class="btn" id="again">메일 다시 보내기</button></div><p id="msg" role="status"></p>
  <details class="stack"><summary>이메일을 잘못 입력했나요?</summary>
  <p>인증 전인 이 가입을 취소하고 처음부터 다시 가입할 수 있습니다. 잘못 적은 이메일은 바로 풀려서 다른 사람이 쓸 수 있게 됩니다.</p>
  <form id="xf">${passInput('x-pw')}<p class="err" role="alert"></p><div class="row"><button class="btn main">가입 취소하고 다시 입력</button><button type="button" class="btn" id="out">로그아웃</button></div></form></details>`);
  onClick('#ok', async () => { await api.refresh(); if (!user.verified) $('#msg').textContent = '아직 인증되지 않았습니다. 메일의 링크를 눌렀는지 확인해 주세요.'; });
  onClick('#again', async () => { await api.sendVerify(); $('#msg').textContent = '인증 메일을 다시 보냈습니다. 몇 분 뒤에도 없으면 정크 메일 폴더를 확인해 주세요.'; });
  onClick('#out', async () => { await api.logout(); go('/'); });
  onSubmit($('#xf'), async d => {
    const name = user.name, to = p?.get('next') ? next(p) : '/';
    await api.cancelSignup(d.password);
    retry = name;
    go(`/join?next=${encodeURIComponent(to)}`);
  });
}
// 가입을 취소하고 다시 가입할 때 닉네임을 다시 채워 둡니다.
let retry = '';

const passInput = (id, mode) => `<label>비밀번호${mode === 'new' ? '<small>8자 이상</small>' : ''}<input id="${id}" name="password" type="password" required ${mode === 'new' ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}></label>`;
// 로그인 뒤 돌아갈 주소. 사이트 안의 경로만 허용합니다.
const next = p => { const n = p.get('next') || '/'; return n.startsWith('/') ? n : '/'; };
// 로그인이나 가입을 마치면, 인증 전이면 인증 화면으로, 아니면 원래 가던 곳으로 갑니다.
const arrive = p => go(user.verified || !isSchool(user.email) ? next(p) : `/verify?next=${encodeURIComponent(next(p))}`);

function login(t, _, p) {
  if (user) return arrive(p);
  sheet('로그인', `<form id="lf"><label>이메일<input id="l-email" name="email" type="email" required autocomplete="email" placeholder="학번@${esc(SCHOOL_DOMAIN)}"></label>${passInput('l-pw')}<p class="err" role="alert"></p><button class="btn main">로그인</button></form>
  <p>계정이 없다면 <a href="#/join?next=${encodeURIComponent(next(p))}">회원가입</a>, 비밀번호를 잊었다면 <a href="#/reset">비밀번호 재설정</a></p>`);
  onSubmit($('#lf'), d => api.login(d.email, d.password));
}
function join(t, _, p) {
  if (user) return arrive(p);
  sheet('회원가입', `<form id="jf"><label>닉네임<small>게임과 피드백에 공개됩니다. 나중에 내 아바타 화면에서 바꿀 수 있습니다.</small><input id="j-name" name="name" required maxlength="20" autocomplete="nickname" value="${esc(retry)}"></label>
  <label>이메일<small>학교 이메일(${esc(SCHOOL_LABEL)}) 또는 사전에 등록된 이메일로 가입할 수 있습니다. 가입하면 인증 메일이 갑니다. 이메일은 공개되지 않습니다.</small><input id="j-email" name="email" type="email" required autocomplete="email" placeholder="학번@${esc(SCHOOL_DOMAIN)}"></label>${passInput('j-pw', 'new')}<p class="err" role="alert"></p><button class="btn main">가입하기</button></form>
  <p class="note">가입하면 닉네임과 이메일이 저장됩니다. <a href="#/privacy">개인정보 안내</a></p>`);
  onSubmit($('#jf'), d => {
    if (!d.name) throw new Error('닉네임을 입력해 주세요.');
    if (!isSchool(d.email)) throw new Error(`학교 이메일(${SCHOOL_LABEL}) 또는 사전에 등록된 이메일로 가입할 수 있습니다.`);
    return api.signup(d.name, d.email, d.password);
  });
}
function reset() {
  sheet('비밀번호 재설정', `<form id="rf"><label>가입한 이메일<input id="r-email" name="email" type="email" required autocomplete="email"></label><p class="err" role="alert"></p><button class="btn main">재설정 메일 받기</button></form><p id="msg" role="status"></p>`);
  onSubmit($('#rf'), async d => { await api.resetPassword(d.email); $('#msg').textContent = '가입된 이메일이라면 재설정 메일이 도착합니다. 보이지 않으면 스팸 메일함(Outlook에서는 정크 메일 폴더)을 확인해 주세요.'; });
}

const levelBox = p => {
  const L = lv(p), from = xpFor(L), to = xpFor(L + 1), pct = Math.round(((p.xp - from) / (to - from)) * 100);
  return `<div class="level"><p class="row">${badge(p)}${coins(p.coins)}</p>
  <div class="bar" role="progressbar" aria-label="다음 레벨까지" aria-valuemin="0" aria-valuemax="${to - from}" aria-valuenow="${p.xp - from}"><i style="width:${pct}%"></i></div>
  <p class="note num">${p.xp - from} / ${to - from} XP, Lv.${L + 1}까지 ${to - p.xp} XP</p></div>`;
};

// 내 아바타와 계정
async function me(t) {
  if (blocked()) return;
  const mine = await api.listMyGames(user.uid);
  if (t !== turn) return;
  const p = user.profile;
  let look = { ...DEFAULT_LOOK, ...p.look };
  show('내 아바타', `<section class="band"><div class="in stack">
  <div class="profile"><div class="big" id="big"></div><div class="stack"><h1>${esc(user.name)}</h1>${levelBox(p)}
    <p class="note">${esc(user.email)}${user.admin ? ', 관리자' : ''}</p></div></div>
  <div class="stack"><div class="row"><h2 class="grow">꾸미기</h2><a class="btn" href="#/shop">상점</a><button class="btn main" id="save" disabled>저장</button></div>
    <p id="msg" class="err" role="alert"></p><div id="dress" class="stack"></div></div>
  <div class="stack"><h2>내가 등록한 게임</h2>${mine.length ? `<ul class="grid">${mine.map(myCard).join('')}</ul>` : '<div class="empty">아직 등록한 게임이 없습니다.<a class="btn main" href="#/new">게임 등록하기</a></div>'}</div>
  <div class="stack"><h2>계정</h2>
  <form id="nf" class="row nick"><label class="grow">닉네임<small>게임과 피드백에 보이는 이름입니다. 20자까지.</small><input name="name" required maxlength="20" autocomplete="nickname" value="${esc(user.name)}"></label><button class="btn">닉네임 바꾸기</button><p class="err" role="alert"></p></form>
  <div><button class="btn" id="out">로그아웃</button></div>
  <details><summary>회원 탈퇴</summary><form id="df" style="max-width:420px;margin-top:16px"><p>계정과 레벨, 코인, 아바타가 바로 삭제되며 되돌릴 수 없습니다. 등록한 게임과 피드백은 남으니, 지우고 싶다면 탈퇴 전에 먼저 삭제해 주세요.</p>${passInput('d-pw')}<p class="err" role="alert"></p><button class="btn bad">탈퇴하기</button></form></details></div>
  </div></section>`);

  const opt = (k, v, name) => `<button type="button" class="pick${look[k] === v ? ' on' : ''}" data-k="${k}" data-v="${esc(v)}" aria-pressed="${look[k] === v}">${avatar({ ...look, [k]: v })}<span>${esc(name)}</span></button>`;
  const row = (title, body) => `<div class="f"><span>${title}</span><div class="picks">${body}</div></div>`;
  const draw = () => {
    $('#big').innerHTML = avatar(look, '내 아바타 미리보기');
    $('#dress').innerHTML = row('피부', SKINS.map((s, i) => opt('skin', i, s.name)).join(''))
      + row('머리', HAIRS.map((h, i) => opt('hair', i, h)).join(''))
      + SLOTS.map(s => {
        const owned = ITEMS.filter(i => i.slot === s.id && p.owned.includes(i.id));
        return row(s.name, opt(s.id, '', '없음') + owned.map(i => opt(s.id, i.id, i.name)).join('') + (owned.length ? '' : '<p class="note">상점에서 살 수 있습니다.</p>'));
      }).join('');
    $('#save').disabled = JSON.stringify(look) === JSON.stringify(p.look);
  };
  $('#dress').addEventListener('click', e => {
    const b = e.target.closest('.pick');
    if (!b) return;
    const k = b.dataset.k;
    look = { ...look, [k]: k === 'skin' || k === 'hair' ? +b.dataset.v : b.dataset.v };
    draw();
    $(`.pick[data-k="${k}"][data-v="${CSS.escape(b.dataset.v)}"]`)?.focus();
  });
  onClick('#save', async () => { await api.saveLook(look); toast('아바타를 저장했습니다.'); drawNav(); draw(); });
  onClick('#out', async () => { await api.logout(); go('/'); });
  onSubmit($('#nf'), async d => {
    if (!d.name) throw new Error('닉네임을 입력해 주세요.');
    if (d.name === user.name) throw new Error('지금 닉네임과 같습니다.');
    await api.rename(d.name);
    toast(`닉네임을 ${d.name}${ro(d.name)} 바꿨습니다.`);
  });
  onSubmit($('#df'), async d => { await api.deleteAccount(d.password); go('/'); });
  draw();
}

function shop(t) {
  const p = isMember() ? user.profile : null;
  const base = { ...DEFAULT_LOOK, ...p?.look };
  const action = i => {
    if (!user) return `<a class="btn" href="#/login?next=%2Fshop">로그인하고 사기</a>`;
    if (!p) return `<a class="btn" href="#/verify?next=%2Fshop">인증하고 사기</a>`;
    if (p.owned.includes(i.id)) return base[i.slot] === i.id ? `<button class="btn" data-wear="${i.id}">벗기</button>` : `<button class="btn" data-wear="${i.id}">입기</button>`;
    if (lv(p) < i.level) return `<button class="btn" disabled>Lv.${i.level}부터</button>`;
    if (p.coins < i.price) return `<button class="btn" disabled>코인 부족</button>`;
    return `<button class="btn main" data-buy="${i.id}">사기</button>`;
  };
  const tile = i => `<li class="item${p?.owned.includes(i.id) ? ' owned' : ''}">${avatar({ ...base, [i.slot]: i.id }, `${esc(i.name)}${eul(i.name)} 입은 모습`)}
    <h3>${esc(i.name)}</h3><p class="row">${coins(i.price)}<span class="lv num${lv(p) < i.level ? ' locked' : ''}">Lv.${i.level}</span>${p?.owned.includes(i.id) ? '<span class="tag">보유</span>' : ''}</p>${action(i)}</li>`;
  show('상점', `<section class="band"><div class="in stack">
  <div class="profile"><div class="big">${avatar(base, '내 아바타')}</div><div class="stack"><h1>상점</h1>
    ${p ? levelBox(p) : '<p>가입하고 이메일을 인증하면 코인을 받아 아이템을 살 수 있습니다.</p>'}
    <p class="note">아이템 그림은 내 아바타가 입었을 때의 모습입니다. 산 아이템은 <a href="#/me">내 아바타</a>에서도 바꿔 입을 수 있습니다.</p></div></div>
  <p class="err" id="msg" role="alert"></p>
  ${SLOTS.map(s => `<div class="stack"><h2>${s.name}</h2><ul class="items">${ITEMS.filter(i => i.slot === s.id).map(tile).join('')}</ul></div>`).join('')}
  <div class="stack"><h2>코인 얻는 법</h2>${perks()}</div></div></section>`);
  main.querySelectorAll('[data-buy],[data-wear]').forEach(b => b.addEventListener('click', async () => {
    const i = itemById(b.dataset.buy || b.dataset.wear);
    b.disabled = true;
    try {
      if (b.dataset.buy) {
        if (!await ask(`${i.name}${eul(i.name)} ${i.price}코인에 살까요?`, '사기')) { b.disabled = false; return; }
        await api.buyItem(i.id);
        await api.saveLook({ ...base, [i.slot]: i.id });
        toast(`${i.name}${eul(i.name)} 사서 입었습니다.`);
      } else {
        await api.saveLook({ ...base, [i.slot]: base[i.slot] === i.id ? '' : i.id });
      }
      drawNav(); shop(t);
    } catch (x) { $('#msg').textContent = x.message; b.disabled = false; }
  }));
}

// 관리자: 신고 처리, 숨긴 게임, 추천 게임
async function admin(t) {
  if (blocked()) return;
  if (!user.admin) return missing();
  const [reports, hidden, all] = await Promise.all([api.listReports(), api.listHiddenGames(), api.listGames()]);
  if (t !== turn) return;
  const picks = all.filter(g => g.featured);
  const games = Object.fromEntries([...all, ...hidden].map(g => [g.id, g]));
  const rows = reports.map(r => {
    const g = games[r.gameId];
    return `<li data-id="${esc(r.id)}"><header><span class="tag${r.kind === 'game' ? '' : ' soft'}">${r.kind === 'game' ? '게임' : '피드백'}</span><b>${esc(REASONS[r.reason] || r.reason)}</b><span class="meta">${esc(r.reporterName)}, ${date(r.createdAt)}</span></header>
      <p>${g ? `<a href="#/game/${esc(r.gameId)}">${esc(g.title)}</a>${g.hidden ? ' <span class="tag bad">숨김</span>' : ''}` : '<span class="note">지워진 게임</span>'}${r.kind === 'comment' ? ' 의 피드백' : ''}</p>
      ${r.detail ? `<p class="pre">${esc(r.detail)}</p>` : ''}
      <div class="row">${r.kind === 'game' && g && !g.hidden ? '<button class="btn" data-act="hide">게임 숨기기</button>' : ''}${r.kind === 'comment' && g ? '<button class="btn bad" data-act="delc">피드백 삭제</button>' : ''}<button class="btn main" data-act="done">처리 완료</button></div></li>`;
  }).join('');
  const list = (arr, empty, btn) => arr.length ? `<ul class="admin-list">${arr.map(g => `<li data-g="${esc(g.id)}"><a href="#/game/${esc(g.id)}">${esc(g.title)}</a><span class="meta">${esc(g.team)}</span>${btn}</li>`).join('')}</ul>` : `<p class="note">${empty}</p>`;
  show('관리', `<section class="band"><div class="in stack"><h1>관리</h1><p class="err" id="msg" role="alert"></p>
  <div class="stack"><h2>신고 <span class="num">${reports.length}</span></h2>${reports.length ? `<ul class="reports" id="reports">${rows}</ul>` : '<p class="note">새 신고가 없습니다.</p>'}</div>
  <div class="stack"><h2>숨긴 게임</h2>${list(hidden, '숨긴 게임이 없습니다.', '<button class="btn" data-act="unhide">숨김 풀기</button>')}</div>
  <div class="stack"><h2>첫 화면 추천 게임</h2>${list(picks, '추천 게임이 없습니다. 게임 화면에서 첫 화면 추천을 누르세요.', '<button class="btn" data-act="unfeature">추천 해제</button>')}</div>
  </div></section>`);
  main.addEventListener('click', async e => {
    const b = e.target.closest('button[data-act]');
    if (!b || t !== turn) return;
    const li = b.closest('li'), r = reports.find(x => x.id === li.dataset.id), act = b.dataset.act;
    b.disabled = true;
    try {
      if (act === 'hide') { await api.moderate(r.gameId, { hidden: true }); await api.resolveReport(r.id); toast('게임을 숨기고 신고를 처리했습니다.'); }
      if (act === 'delc') { if (!await ask('신고된 피드백을 삭제할까요?')) { b.disabled = false; return; } await api.deleteComment(r.gameId, r.commentId).catch(() => {}); await api.resolveReport(r.id); toast('피드백을 삭제하고 신고를 처리했습니다.'); }
      if (act === 'done') { await api.resolveReport(r.id); toast('신고를 처리했습니다.'); }
      if (act === 'unhide') { await api.moderate(li.dataset.g, { hidden: false }); toast('숨김을 풀었습니다.'); }
      if (act === 'unfeature') { await api.moderate(li.dataset.g, { featured: false }); toast('추천을 해제했습니다.'); }
      route();
    } catch (x) { $('#msg').textContent = x.message; b.disabled = false; }
  });
}

const privacy = () => sheet('개인정보 안내', `<p>가입할 때 이메일, 비밀번호, 닉네임을 받습니다. 이메일은 로그인, 본인 인증, 비밀번호 재설정에만 쓰고 다른 이용자에게 보이지 않습니다.</p>
  <p>닉네임, 레벨, 코인, 아바타는 프로필로 공개되고, 등록한 게임과 피드백에 함께 보입니다.</p><p>게임을 등록할 때 팀원의 역할, 닉네임, 연락처를 적을 수 있습니다. 역할과 닉네임은 공개되고, 연락처는 이메일 인증을 마친 회원에게만 보입니다. 등록하는 사람이 팀원의 동의를 받고 적어야 하며, 게임을 수정하거나 삭제하면 함께 바뀌거나 지워집니다.</p>
  <p>정보는 Google의 Firebase에 저장되며 비밀번호 원문은 운영자도 볼 수 없습니다.</p>
  <p>내 아바타 화면에서 언제든 탈퇴할 수 있고, 탈퇴하면 계정과 프로필이 삭제됩니다. 등록한 게임과 피드백은 탈퇴 전에 직접 삭제할 수 있습니다.</p>`, false);
const missing = () => sheet('찾을 수 없습니다', '<p>삭제되었거나 주소가 잘못되었습니다.</p><div><a class="btn main" href="#/">게임 목록으로</a></div>', false);

const pages = { '': home, game: detail, new: edit, edit, login, join, reset, verify, me, shop, admin, privacy };
async function route() {
  stopBanner?.();
  stopBanner = null;
  const t = ++turn;
  const [path, query] = (location.hash.slice(1) || '/').split('?');
  const [, name, id] = path.split('/');
  drawNav();
  try { await (Object.hasOwn(pages, name) ? pages[name] : missing)(t, id, new URLSearchParams(query)); }
  catch (e) { if (t === turn) sheet('불러오지 못했습니다', `<p>${esc(e.message)}</p><div><button class="btn main" id="retry">다시 시도</button></div>`, false); $('#retry')?.addEventListener('click', route); }
}
addEventListener('hashchange', () => { scrollTo(0, 0); main.focus({ preventScroll: true }); route(); });

try {
  api = await import('./firebase.js?v=8cb50e1612');
  api.onUser(u => { user = u; route(); });
} catch (e) { console.error(e); show('오류', '<p class="band">서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.</p>'); }
