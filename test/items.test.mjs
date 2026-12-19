// 아이템 목록, 그림, 보안 규칙이 서로 맞는지 확인합니다. 실행: node test/items.test.mjs
import { readFileSync } from 'node:fs';
import { ITEMS, SLOTS, HAIRS, levelOf, xpFor } from '../docs/js/items.js';
import { ART, BODY, HAIR, BACKGROUNDS, avatar } from '../docs/js/art.js';
import { RULES, synced } from '../tools/sync-rules.mjs';
import { stamped } from '../tools/stamp.mjs';
import { CATEGORIES, REASONS } from '../docs/js/config.js';

let bad = 0;
const check = (label, ok) => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', label); };

const rules = readFileSync(RULES, 'utf8').replace(/\r\n/g, '\n');
check('firestore.rules의 가격과 보상이 items.js와 같다', rules === synced(rules));
check('CSS와 JS 주소의 버전이 최신이다 (node tools/stamp.mjs)', Object.values(stamped().files).every(([a, b]) => a.replace(/\r\n/g, '\n') === b));
const listIn = name => JSON.parse(rules.match(new RegExp(`${name}[^\\[]*(\\[[^\\]]*\\])`))[1].replace(/'/g, '"'));
check('분류가 config.js와 firestore.rules에서 같다', JSON.stringify(listIn('function categories\\(\\)')) === JSON.stringify(['', ...CATEGORIES]));
check('신고 사유가 config.js와 firestore.rules에서 같다', JSON.stringify(listIn('r\\(\\)\\.reason in')) === JSON.stringify(Object.keys(REASONS)));
const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
check('신고 창의 사유가 config.js와 같다', Object.entries(REASONS).every(([k, v]) => html.includes(`<option value="${k}">${v}</option>`)));
check('아이템 ID가 겹치지 않는다', new Set(ITEMS.map(i => i.id)).size === ITEMS.length);
check('모든 아이템이 정해진 자리에 들어간다', ITEMS.every(i => SLOTS.some(s => s.id === i.slot)));
check('모든 아이템에 그림이 있다', ITEMS.every(i => i.slot === 'bg' ? BACKGROUNDS[i.id] : ART[i.id]));
check('머리 모양 수가 맞다', HAIR.length === HAIRS.length);
const layers = [BODY, ...HAIR.filter(Boolean), ...Object.values(ART)];
check('그림 줄은 모두 16칸이고 16줄 안에 들어간다', layers.every(l => l.rows.every(r => r.length === 16) && l.y + l.rows.length <= 16));
check('그림에는 정해진 색 글자만 쓴다', layers.every(l => l.rows.every(r => /^[.KDMLWHS]+$/.test(r))));
for (const xp of [0, 59, 60, 179, 180, 600, 2699, 2700]) check(`경험치 ${xp}의 레벨 계산`, xpFor(levelOf(xp)) <= xp && xp < xpFor(levelOf(xp) + 1));
check('아바타 그림을 만든다', /<svg class="ava"/.test(avatar({ hat: 'hat_crown', top: 'top_cape', bg: 'bg_spot' })));
console.log(bad ? `${bad}개 실패` : '모두 통과');
process.exitCode = bad ? 1 : 0;
