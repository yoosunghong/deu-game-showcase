// CSS와 JS 주소 끝에 내용으로 만든 버전(?v=...)을 붙입니다.
// yoosung.dev 앞의 Cloudflare가 CSS와 JS를 몇 시간씩 보관하므로, 배포할 때마다 주소가 바뀌어야
// 새 HTML이 예전 JS와 섞이지 않습니다. 배포 전에 실행: node tools/stamp.mjs   (확인만: --check)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DOCS = fileURLToPath(new URL('../docs/', import.meta.url));
const files = ['index.html', 'css/style.css', ...readdirSync(DOCS + 'js').filter(f => f.endsWith('.js')).map(f => 'js/' + f)];
const LOCAL = /((?:from |import\()\s*'\.\/[\w-]+\.js|href="css\/style\.css|src="js\/app\.js)(\?v=\w+)?/g;
const plain = text => text.replace(/\r\n/g, '\n').replace(LOCAL, '$1');

export function stamped() {
  const texts = Object.fromEntries(files.map(f => [f, readFileSync(DOCS + f, 'utf8')]));
  const hash = createHash('sha256');
  for (const f of files) hash.update(f + '\0' + plain(texts[f]));
  const v = hash.digest('hex').slice(0, 10);
  return { v, files: Object.fromEntries(files.map(f => [f, [texts[f], texts[f].replace(/\r\n/g, '\n').replace(LOCAL, `$1?v=${v}`)]])) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { v, files: out } = stamped();
  const changed = Object.entries(out).filter(([, [a, b]]) => a.replace(/\r\n/g, '\n') !== b);
  if (process.argv.includes('--check')) {
    console.log(changed.length ? `버전이 맞지 않는 파일: ${changed.map(([f]) => f).join(', ')}. node tools/stamp.mjs를 실행하세요.` : `버전 ${v}로 맞습니다.`);
    process.exitCode = changed.length ? 1 : 0;
  } else {
    for (const [f, [, b]] of changed) writeFileSync(DOCS + f, b);
    console.log(`버전 ${v}: ${changed.length}개 파일을 고쳤습니다.`);
  }
}
