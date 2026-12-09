// Скачивает шрифты (кириллица + латиница) ОДИН РАЗ при сборке и кладёт в src/fonts.
// В готовом APK шрифты вшиты — приложение никогда не обращается к Google.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';

const OUT = new URL('../src/fonts/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const CSS_FILE = new URL('fonts.css', OUT);
const API = 'https://fonts.googleapis.com/css2?family=Exo+2:wght@400;600;800&family=Unbounded:wght@600;900&display=swap';

try {
  const css = await (await fetch(API, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36' } })).text();
  const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)];
  let out = '';
  let n = 0;
  for (const [, subset, block] of blocks) {
    if (subset !== 'cyrillic' && subset !== 'latin') continue;
    const m = block.match(/url\((https:[^)]+\.woff2)\)/);
    if (!m) continue;
    const fam = block.match(/font-family:\s*'([^']+)'/)[1].replace(/\s+/g, '');
    const wt = block.match(/font-weight:\s*(\d+)/)[1];
    const name = `${fam}-${wt}-${subset}.woff2`;
    writeFileSync(new URL(name, OUT), Buffer.from(await (await fetch(m[1])).arrayBuffer()));
    out += block.replace(m[1], `./${name}`) + '\n';
    n++;
  }
  if (!n) throw new Error('шрифты не найдены в ответе');
  writeFileSync(CSS_FILE, out);
  console.log(`Шрифты скачаны и вшиты: ${n} файлов`);
} catch (e) {
  console.warn('! Не удалось скачать шрифты (' + e.message + '). Будут системные шрифты.');
  if (!existsSync(CSS_FILE)) writeFileSync(CSS_FILE, '/* fonts not available */\n');
}
