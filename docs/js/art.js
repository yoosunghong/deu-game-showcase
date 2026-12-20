// 그림: 게임 표지, 첫 화면 오락기, 아바타. 모두 픽셀 그림입니다.
import { SKINS, DEFAULT_LOOK } from './items.js?v=f5f1c05f55';

const https = url => { try { const u = new URL(String(url).trim()); return u.protocol === 'https:' ? u : null; } catch { return null; } };
// 유튜브 주소(일반, 단축, 쇼츠, 라이브, 임베드)에서 영상 ID만 꺼냅니다.
export function youtubeId(url) {
  const u = https(url);
  if (!u) return null;
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const path = u.pathname.split('/').filter(Boolean);
  let id = null;
  if (host === 'youtu.be') id = path[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = ['shorts', 'embed', 'live'].includes(path[0]) ? path[1] : u.searchParams.get('v');
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}
// 게임 링크 중 첫 유튜브 영상
export const videoOf = g => (g.links || []).map(l => youtubeId(l.url)).find(Boolean) || '';
export const isPicture = v => typeof v === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v);

// 표지: 대표 이미지, 없으면 유튜브 썸네일, 그것도 없으면 제목으로 만든 좌우 대칭 픽셀 캐릭터
const PAIRS = [['#1670c0', '#fff'], ['#d9f1ff', '#0d2b45'], ['#0d2b45', '#7cc4f5'], ['#7cc4f5', '#0d2b45'], ['#ffffff', '#1670c0'], ['#3fa9f5', '#e8f5ff']];
export function cover(g, loading = 'lazy') {
  if (isPicture(g.cover)) return `<div class="cover"><img src="${g.cover}" alt="" loading="${loading}"></div>`;
  const yt = videoOf(g);
  if (yt) return `<div class="cover"><img src="https://i.ytimg.com/vi/${yt}/hqdefault.jpg" alt="" loading="${loading}"></div>`;
  let h = 2166136261;
  for (const c of g.title) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  const [bg, fg] = PAIRS[h % PAIRS.length];
  const next = () => (h = Math.imul(h ^ (h >>> 13), 1597334677) + 12345 >>> 0) / 2 ** 32;
  let d = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    const core = x > 1 && y > 0 && y < 7;
    if (core || next() < .5) d += `M${x} ${y}h1v1h-1zM${7 - x} ${y}h1v1h-1z`;
  }
  return `<div class="cover" style="--c:${bg}"><svg viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="${fg}" d="${d}"/><path fill="${bg}" d="M2 3h1v1h-1zM5 3h1v1h-1zM3 5h2v1h-2z"/></svg></div>`;
}

// 첫 화면 그림: 오락기 세 대. 빛은 왼쪽 위에서 옵니다.
const cabinet = (x, y, s, c, dark, screen) => `<g transform="translate(${x} ${y}) scale(${s})">
<path d="M150 400h150l-60-44H150z" fill="#1d6fb8" opacity=".25"/>
<path d="M150 22l38 16v84l-18 48 34 34v196h-54z" fill="${dark}"/>
<path d="M0 34Q0 10 24 10H150V400H0z" fill="${c}"/>
<path d="M0 34Q0 10 24 10H150v8H26Q8 18 8 36V400H0z" fill="#fff" opacity=".35"/>
<rect x="14" y="26" width="124" height="34" rx="4" fill="#fff6c9"/><path d="M28 38h96v10H28z" fill="${dark}"/>
<path d="M12 72h128v112H12z" fill="#0d2b45"/><rect x="22" y="82" width="108" height="92" rx="8" fill="${screen[0]}"/>${screen[1]}
<path d="M30 90h36l-26 60h-10z" fill="#fff" opacity=".12"/>
<path d="M0 196h150l16 36H-14z" fill="#24496b"/><path d="M-14 232h180v14H-14z" fill="#0d2b45"/>
<path d="M30 218v-24" stroke="#bbb" stroke-width="5"/><circle cx="30" cy="188" r="10" fill="#e04b3f"/><circle cx="27" cy="185" r="3" fill="#fff"/>
<ellipse cx="84" cy="214" rx="9" ry="6" fill="#f7c948"/><ellipse cx="108" cy="208" rx="9" ry="6" fill="#4db2f7"/><ellipse cx="130" cy="216" rx="9" ry="6" fill="#f08fb0"/>
<rect x="44" y="276" width="62" height="78" rx="4" fill="${dark}"/><path d="M58 292h8v18h-8zM84 292h8v18h-8z" fill="#f7c948"/><path d="M54 326h42v16H54z" fill="#0d2b45"/></g>`;
const px = (x, y, s, fill, rows) => `<path fill="${fill}" d="${rows.flatMap((r, j) => [...r].map((c, i) => c === '#' ? `M${x + i * s} ${y + j * s}h${s}v${s}h-${s}z` : '')).join('')}"/>`;
const bug = ['..#..#..', '.######.', '##.##.##', '########', '.#.##.#.', '#......#'];
const cloud = (x, y, o = 1) => `<path fill="#fff" opacity="${o}" d="M${x + 24} ${y}h36v12h18v12h12v12H${x}V${y + 24}h12V${y + 12}h12z"/>`;
const runner = ['.###.', '.#.##', '.###.', '####.', '.###.', '#...#'];
export const arcade = `<svg viewBox="0 0 640 400" role="img" aria-label="나란히 놓인 오락기 세 대"><path d="M-3000 340h6640v60H-3000z" fill="#7cc4f5"/>${cloud(40, 40)}${cloud(500, 14)}${cloud(380, 120, .7)}
${cabinet(14, 78, .82, '#ffffff', '#9fcbea', ['#3fa9f5', px(40, 124, 5, '#fff', runner) + '<path d="M22 154h44v20H22zM86 138h44v36H86z" fill="#3fa35a"/><circle cx="106" cy="104" r="8" fill="#f7c948"/>'])}
${cabinet(212, 2, 1, '#1670c0', '#0f4f8a', ['#0d2b45', px(30, 92, 4, '#f7c948', bug) + px(84, 92, 4, '#7cc4f5', bug) + px(58, 126, 4, '#f08fb0', bug) + '<path d="M70 162h12v-5h-4v-4h-4v4h-4z" fill="#fff"/>'])}
${cabinet(446, 78, .82, '#7cc4f5', '#3f93cf', ['#fff6c9', '<path d="M34 138h28v28H34zM62 152h42v14H62z" fill="#e04b3f"/><path d="M90 124h28v28H90z" fill="#1670c0"/><path d="M62 94h14v42H62z" fill="#3fa35a"/>'])}</svg>`;

// 아바타: 16×16 칸. 글자마다 기본 색이 있고 '.'은 비워 둡니다. S는 피부색입니다.
// 아이템마다 TINT에서 글자의 색을 바꿔 칠합니다. 사이트는 흑백이지만 아바타는 컬러입니다.
const INK = { K: '#1b1b1f', D: '#4d4d4d', M: '#8c8c8c', L: '#cfcfcf', W: '#fff', H: '#3b2a22' };
const C = { red: '#e04b3f', orange: '#f39233', yellow: '#f7c948', gold: '#e8b730', green: '#3fa35a', teal: '#2a9d8f', mint: '#8fd6cf', blue: '#3b6fd4', sky: '#bcd9ff', navy: '#243b74', pink: '#f08fb0', purple: '#8a5cc7', brown: '#8a5a3b', silver: '#c3ccd6' };
const TINT = {
  body: { D: '#c9604d' },
  hat_cap: { D: C.red }, hat_beanie: { M: C.teal, L: C.mint }, hat_cat: { L: C.pink }, hat_headset: { D: C.blue },
  hat_wizard: { D: C.purple, W: C.yellow }, hat_crown: { L: C.gold, W: C.red },
  face_blush: { M: C.pink }, face_mask: { W: C.sky }, face_vr: { D: C.navy, M: C.teal },
  top_tee: { M: C.red }, top_hoodie: { D: C.green, M: C.teal }, top_jacket: { D: C.navy, W: C.yellow, L: '#fff' },
  top_suit: { D: C.navy, M: C.red }, top_armor: { M: C.silver, L: '#fff' }, top_cape: { D: C.red, L: C.gold },
  hand_mug: { W: C.orange }, hand_pad: { D: C.purple, M: C.red }, hand_tablet: { L: C.sky }, hand_sword: { L: C.silver, D: C.brown },
  hand_trophy: { L: C.gold, W: C.yellow, D: C.brown },
};
const at = (y, ...rows) => ({ y, rows });

export const BODY = at(2,
  '.....KKKKKK.....',
  '....KSSSSSSK....',
  '...KSSSSSSSSK...',
  '...KSSSSSSSSK...',
  '...KSSKSSKSSK...',
  '...KSSKSSKSSK...',
  '...KSSSSSSSSK...',
  '....KSSDDSSK....',
  '.....KKKKKK.....',
  '....KWWWWWWK....',
  '...KWWWWWWWWK...',
  '...KSWWWWWWSK...',
  '....KWWWWWWK....',
  '....KKK..KKK....');

const crown = ['.....HHHHHH.....', '....HHHHHHHH....', '...HHHHHHHHHH...'];
export const HAIR = [
  at(2, ...crown, '...H........H...'),
  at(2, ...crown, '...HHHH..HHHH...', '...H........H...'),
  at(2, ...crown, ...Array(6).fill('..HH........HH..'), '..H..........H..'),
  at(0, '......H..H......', '....H.HHHH.H....', '....HHHHHHHH....', '...HHHHHHHHHH...', '...HHHHHHHHHH...', '...H........H...'),
  null,
];

export const ART = {
  hat_cap: at(1, '.....KKKKKK.....', '....KDDDDDDK....', '...KDDDWWDDDK...', '...KKKKKKKKKKKK.'),
  hat_beanie: at(0, '.......KK.......', '.....KKMMKK.....', '....KMMMMMMK....', '...KMMMMMMMMK...', '...KLLLLLLLLK...', '...KKKKKKKKKK...'),
  hat_cat: at(0, '...K........K...', '...KK......KK...', '...KLK....KLK...', '...KKKK..KKKK...'),
  hat_headset: at(1, '.....KKKKKK.....', '....KDDDDDDK....', '...KD......DK...', '..KD........DK..', '.KKK........KKK.', '.KDK........KDK.', '.KDK........KDK.', '.KKKKK......KKK.'),
  hat_wizard: at(0, '.......KK.......', '......KDDK......', '.....KDWDDK.....', '....KDDDDDDK....', '..KKKKKKKKKKKK..'),
  hat_crown: at(0, '...K...KK...K...', '...KK.KLLK.KK...', '...KLKLLLLKLK...', '...KLLLWLLLLK...', '...KKKKKKKKKK...'),

  face_blush: at(8, '....MM....MM....'),
  face_glasses: at(5, '....KKKKKKKK....', '...KK..KK..KK...', '....K..KK..K....', '....KKKKKKKK....'),
  face_mask: at(8, '...KWWWWWWWWK...', '....KWWWWWWK....'),
  face_shades: at(6, '...KKKKKKKKKK...', '....KWK..KWK....'),
  face_vr: at(5, '..KKKKKKKKKKKK..', '..KDDDDDDDDDDK..', '..KDMMDDDDMMDK..', '..KKKKKKKKKKKK..'),

  top_tee: at(11, '....KWWWWWWK....', '...KWMMWWMMWK...', '...K.MMMMMM.K...', '....KWWMMWWK....'),
  top_hoodie: at(10, '....KD....DK....', '....KDDDDDDK....', '...KDDWDDWDDK...', '...K.DDDDDD.K...', '....KDMMMMDK....'),
  top_jacket: at(11, '....KLDDDDLK....', '...KLLDWDDLLK...', '...K.LDDDDL.K...', '....KDDDDDDK....'),
  top_suit: at(11, '....KDWWWWDK....', '...KDDWMMWDDK...', '...K.DDMMDD.K...', '....KDDMMDDK....'),
  top_armor: at(11, '....KMMMMMMK....', '..KMMLLMMLLMMK..', '..KK.MMKKMM.KK..', '....KMMMMMMK....'),
  top_cape: at(11, '..KDDKWLLWKDDK..', '..KDK......KDK..', '..KDK......KDK..', '..KDDK....KDDK..', '..KKKK....KKKK..'),

  hand_mug: at(10, '............M.M.', '...........KKKK.', '...........KWWKK', '...........KWWKK', '...........KKKK.'),
  hand_pad: at(13, '..KKKKKKKKKKKK..', '..KDWDDDDDDMDK..', '..KKKKK..KKKKK..'),
  hand_tablet: at(10, '...........KKKKK', '...........KLLLK', '...........KLWLK', '...........KLLLK', '...........KKKKK'),
  hand_sword: at(4, '..............K.', '.............KWK', '.............KWK', '.............KLK', '.............KLK', '.............KLK', '............KKKK', '.............KDK', '.............KDK', '.............KKK'),
  hand_trophy: at(8, '...........KKKKK', '...........KLWLK', '...........KLLLK', '............KLK.', '.............K..', '............KKK.', '...........KDDDK'),
};

const STARS = new Set([[1, 2], [6, 1], [10, 3], [13, 1], [14, 7], [3, 9], [1, 6], [12, 12], [2, 13], [8, 0]].map(([x, y]) => y * 16 + x));
const CODE = { 1: [1, 7], 4: [3, 11], 7: [3, 8], 10: [1, 12], 13: [3, 9] };
export const BACKGROUNDS = {
  '': () => '#e6ecf2',
  bg_dots: (x, y) => x % 4 === 1 && y % 4 === 1 ? '#f39233' : '#fde9b5',
  bg_stripes: (x, y) => (x + y) % 4 < 2 ? '#bcd9ff' : '#e6f1ff',
  bg_grid: (x, y) => x % 4 === 0 || y % 4 === 0 ? '#a8dcb6' : '#effaf1',
  bg_stars: (x, y) => STARS.has(y * 16 + x) ? '#fff3a6' : '#1d2550',
  bg_code: (x, y) => CODE[y] && x >= CODE[y][0] && x < CODE[y][1] ? '#3ddc84' : '#0f1f17',
  bg_spot: (x, y) => { const d = Math.hypot(x - 7.5, y - 6.5); return d < 4.5 ? '#fff7d6' : d < 6.5 ? '#ffe08a' : d < 8.5 ? '#f2a65a' : '#7a3d5c'; },
};

const drawn = new Map();
// label은 이미 이스케이프된 글이어야 합니다.
export function avatar(look, label = '') {
  const l = { ...DEFAULT_LOOK, ...look };
  const key = [l.skin, l.hair, l.hat, l.face, l.top, l.hand, l.bg].join('|');
  if (!drawn.has(key)) {
    const bg = BACKGROUNDS[l.bg] || BACKGROUNDS[''], skin = (SKINS[l.skin] || SKINS[0]).color;
    const cell = Array.from({ length: 256 }, (_, i) => bg(i % 16, i >> 4));
    const paint = (layer, tint = {}) => layer?.rows.forEach((row, j) => [...row].forEach((c, x) => { if (c !== '.') cell[(layer.y + j) * 16 + x] = c === 'S' ? skin : tint[c] || INK[c]; }));
    paint(BODY, TINT.body);
    for (const id of [l.top, HAIR[l.hair] && 'hair', l.face, l.hat, l.hand]) if (id) paint(id === 'hair' ? HAIR[l.hair] : ART[id], TINT[id]);
    // 같은 색이 가로로 이어지는 칸을 한 조각으로 묶습니다.
    const paths = {};
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16;) {
      const c = cell[y * 16 + x];
      let n = 1;
      while (x + n < 16 && cell[y * 16 + x + n] === c) n++;
      (paths[c] ||= []).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
    drawn.set(key, Object.entries(paths).map(([c, d]) => `<path fill="${c}" d="${d.join('')}"/>`).join(''));
  }
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="ava" viewBox="0 0 16 16" shape-rendering="crispEdges" ${a11y}>${drawn.get(key)}</svg>`;
}
