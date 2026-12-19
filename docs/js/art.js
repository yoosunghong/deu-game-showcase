// 영상이 없는 게임의 표지: 제목으로 만든 좌우 대칭 픽셀 캐릭터
const COLORS = [['#0d7c78', '#ffcb1f'], ['#d92b2b', '#ffe3a3'], ['#2a1230', '#ff8a5c'], ['#f28cb0', '#2a1230'], ['#2f6fd0', '#ffffff'], ['#ffcb1f', '#d92b2b']];
export function cover(g) {
  if (/^[\w-]{11}$/.test(g.youtubeId)) return `<div class="cover"><img src="https://i.ytimg.com/vi/${g.youtubeId}/hqdefault.jpg" alt="" loading="lazy"></div>`;
  let h = 2166136261;
  for (const c of g.title) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  const [bg, fg] = COLORS[h % COLORS.length];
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
<path d="M150 400h150l-60-44H150z" fill="#d99f00"/>
<path d="M150 22l38 16v84l-18 48 34 34v196h-54z" fill="${dark}"/>
<path d="M0 34Q0 10 24 10H150V400H0z" fill="${c}"/>
<path d="M0 34Q0 10 24 10H150v8H26Q8 18 8 36V400H0z" fill="#fff" opacity=".35"/>
<rect x="14" y="26" width="124" height="34" rx="4" fill="#fff6d8"/><path d="M28 38h96v10H28z" fill="${dark}"/>
<path d="M12 72h128v112H12z" fill="#1a0a1f"/><rect x="22" y="82" width="108" height="92" rx="8" fill="${screen[0]}"/>${screen[1]}
<path d="M30 90h36l-26 60h-10z" fill="#fff" opacity=".16"/>
<path d="M0 196h150l16 36H-14z" fill="#3d1c46"/><path d="M-14 232h180v14H-14z" fill="#1a0a1f"/>
<path d="M30 218v-24" stroke="#ddd" stroke-width="5"/><circle cx="30" cy="188" r="10" fill="#d92b2b"/><circle cx="27" cy="185" r="3" fill="#fff" opacity=".7"/>
<ellipse cx="84" cy="214" rx="9" ry="6" fill="#ffcb1f"/><ellipse cx="108" cy="208" rx="9" ry="6" fill="#4cc3bd"/><ellipse cx="130" cy="216" rx="9" ry="6" fill="#f28cb0"/>
<rect x="44" y="276" width="62" height="78" rx="4" fill="${dark}"/><path d="M58 292h8v18h-8zM84 292h8v18h-8z" fill="#ffcb1f"/><path d="M54 326h42v16H54z" fill="#1a0a1f"/></g>`;
const px = (x, y, s, fill, rows) => `<path fill="${fill}" d="${rows.flatMap((r, j) => [...r].map((c, i) => c === '#' ? `M${x + i * s} ${y + j * s}h${s}v${s}h-${s}z` : '')).join('')}"/>`;
const bug = ['..#..#..', '.######.', '##.##.##', '########', '.#.##.#.', '#......#'];
const runner = ['.###.', '.#.##', '.###.', '####.', '.###.', '#...#'];
export const arcade = `<svg viewBox="0 0 640 400" role="img" aria-label="나란히 놓인 오락기 세 대"><path d="M-3000 340h6640v60H-3000z" fill="#f2b400"/>
${cabinet(14, 78, .82, '#f28cb0', '#b5517a', ['#2f6fd0', px(40, 124, 5, '#fff', runner) + '<path d="M22 154h44v20H22zM86 138h44v36H86z" fill="#4cc3bd"/><circle cx="106" cy="104" r="8" fill="#ffcb1f"/>'])}
${cabinet(212, 2, 1, '#d92b2b', '#8f1620', ['#2a1230', px(30, 92, 4, '#ffcb1f', bug) + px(84, 92, 4, '#4cc3bd', bug) + px(58, 126, 4, '#f28cb0', bug) + '<path d="M70 162h12v-5h-4v-4h-4v4h-4z" fill="#fff"/>'])}
${cabinet(446, 78, .82, '#0d7c78', '#07524f', ['#ffcb1f', '<path d="M34 138h28v28H34zM62 152h42v14H62z" fill="#d92b2b"/><path d="M90 124h28v28H90z" fill="#2f6fd0"/><path d="M62 94h14v42H62z" fill="#2a1230"/>'])}</svg>`;
