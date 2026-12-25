// Shadowfall Arena'nın CrazyGames paketi: dist-arena/ ve dist-arena.zip (index.html kökte, bütün yollar göreli).
import { execSync } from 'node:child_process';
import { readFileSync, renameSync, rmSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'dist-arena';
rmSync(OUT, { recursive: true, force: true });
rmSync(`${OUT}.zip`, { force: true });
execSync(`npx vite build --base ./ --outDir ${OUT}`, {
  stdio: 'inherit',
  env: { ...process.env, GAME: 'arena', PORTAL: '1' },
});
// Vite sayfayı alt klasöre koyar; portal onu kökte ister
renameSync(`${OUT}/arena/index.html`, `${OUT}/index.html`);
rmSync(`${OUT}/arena`, { recursive: true });
const html = readFileSync(`${OUT}/index.html`, 'utf8').replaceAll('../assets/', './assets/');
if (/(?:src|href)="\//.test(html)) throw new Error('Mutlak yol kaldı');
writeFileSync(`${OUT}/index.html`, html);

const files = (d) =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : join(d, f)));
const all = files(OUT);
const mb = all.reduce((s, f) => s + statSync(f).size, 0) / 1e6;
execSync(`cd ${OUT} && zip -qr ../${OUT}.zip .`);
console.log(`${OUT}.zip: ${all.length} dosya, ${mb.toFixed(1)} MB (sınır: 1500 dosya, 250 MB)`);
