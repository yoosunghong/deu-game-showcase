// docs/js/items.js의 보상, 가격, 레벨 조건을 firestore.rules 안에 옮겨 적습니다.
// 실행: node tools/sync-rules.mjs   (확인만 하려면 --check)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { REWARD, ITEMS, SKINS, HAIRS, xpFor } from '../docs/js/items.js';

export const RULES = fileURLToPath(new URL('../firestore.rules', import.meta.url));
const BEGIN = '    // <items>', END = '    // </items>';

export function generated() {
  const r = REWARD, I = '    ';
  return [
    BEGIN,
    `${I}// 자동 생성: node tools/sync-rules.mjs가 docs/js/items.js에서 만듭니다. 직접 고치지 마세요.`,
    `${I}function reward() { return {'game': {'xp': ${r.game.xp}, 'coins': ${r.game.coins}}, 'feedback': {'xp': ${r.feedback.xp}, 'coins': ${r.feedback.coins}}}; }`,
    `${I}function welcomeCoins() { return ${r.welcome}; }`,
    `${I}function feedbackMin() { return ${r.feedbackMin}; }`,
    `${I}function gameCooldown() { return duration.value(${r.gameCooldownHours}, 'h'); }`,
    `${I}function skinCount() { return ${SKINS.length}; }`,
    `${I}function hairCount() { return ${HAIRS.length}; }`,
    `${I}// p: 가격, x: 필요한 누적 경험치(레벨), s: 착용 위치`,
    `${I}function items() {`,
    `${I}  return {`,
    ITEMS.map(i => `${I}    '${i.id}': {'p': ${i.price}, 'x': ${xpFor(i.level)}, 's': '${i.slot}'}`).join(',\n'),
    `${I}  };`,
    `${I}}`,
    END,
  ].join('\n');
}

export function synced(text) {
  const a = text.indexOf(BEGIN), b = text.indexOf(END);
  if (a < 0 || b < a) throw new Error('firestore.rules에서 // <items> 표시를 찾지 못했습니다.');
  return text.slice(0, a) + generated() + text.slice(b + END.length);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const now = readFileSync(RULES, 'utf8').replace(/\r\n/g, '\n'), next = synced(now);
  if (process.argv.includes('--check')) {
    console.log(now === next ? 'firestore.rules가 items.js와 같습니다.' : 'firestore.rules가 items.js와 다릅니다. node tools/sync-rules.mjs를 실행하세요.');
    process.exitCode = now === next ? 0 : 1;
  } else {
    writeFileSync(RULES, next);
    console.log(now === next ? '바뀐 것이 없습니다.' : 'firestore.rules를 고쳤습니다.');
  }
}
