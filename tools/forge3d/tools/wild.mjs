// Açık Dünya eşyaları: wild.mjs [diyar,...]  →  $OUT/lands/<diyar>/*.png ve props.json
// Sayfa 5300 kapısında olmalı (node serve.mjs). Çerçeveye sığmayan olursa TASTI yazar.
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const OUT = `${process.env.OUT ?? '/tmp/g3'}/lands`;
const PPM = 128; // piksel/metre
/** ad: [dönüş, çerçeve yarıçapı (m), yaprak mürekkebi] */
const SETS = {
  garden: {
    sakura1: [0.3, 2.7, 1.5],
    sakura2: [0.3, 2.4, 1.5],
    green1: [0.2, 2.5, 1.5],
    bush1: [0, 1.4, 1.5],
    bush2: [0, 1.2, 1.5],
    bamboo: [0, 2.5, 1.3],
    rock1: [0.3, 1.4],
    rock2: [0.8, 1.2],
    torii: [0.12, 2.7],
  },
  keep: {
    pillar1: [0.3, 2.4],
    pillar2: [0.3, 1.8],
    ruin1: [0.12, 2.2],
    ruin2: [-0.12, 1.9],
    graves: [0.1, 1.3],
    statue1: [0.25, 1.8],
    dead1: [0, 2.3],
    night1: [0.2, 2.5, 1.5],
    banner1: [0.35, 2.1],
  },
  sky: {
    column1: [0.3, 2.5],
    column2: [0.3, 1.8],
    arch1: [0.12, 2.9],
    crystal1: [0.2, 1.6],
    crystal2: [0.6, 1.3],
    statue2: [0.2, 1.9],
    white1: [0.2, 2.6, 1.5],
  },
  ash: {
    spire1: [0.2, 2.1],
    rock3: [0.3, 1.4],
    dead2: [0.2, 2.3],
    ribs1: [0.35, 2.3],
    skull1: [0.1, 2],
    cage1: [0.1, 2.1],
    red1: [0.2, 2.5, 1.5],
    banner2: [0.35, 2.1],
  },
  common: {
    camp1: [0, 1.1],
    gate1: [0, 2.5],
    chest1: [0.35, 1.1],
    chest1_x: [0.35, 1.2],
    spring1: [0.2, 1.5],
    altar1: [0.2, 2.1],
    altar1_x: [0.2, 2.1],
    tent1: [0.35, 2.1],
  },
  paths: Object.fromEntries(
    ['g', 'k', 's', 'a'].flatMap((k) => [
      [`path_${k}1`, [0, 1.4]],
      [`path_${k}2`, [0.8, 1.4]],
    ]),
  ),
};

const b = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const p = await b.newPage();
p.setDefaultTimeout(300_000);
p.on('pageerror', (e) => console.log('HATA', e.message));
await p.goto('http://localhost:5300/props.html');
await p.waitForFunction(() => window.ready);
for (const set of (process.argv[2] ?? Object.keys(SETS).join()).split(',')) {
  fs.mkdirSync(`${OUT}/${set}`, { recursive: true });
  const list = [];
  for (const [n, [yaw, R, ink = 0]] of Object.entries(SETS[set])) {
    const r = await p.evaluate((a) => window.prop(...a), [n, yaw, PPM, 3, 1, R, 0.56, ink]);
    fs.writeFileSync(`${OUT}/${set}/${n}.png`, Buffer.from(r.u.split(',')[1], 'base64'));
    if (Math.max(r.w, r.h) >= Math.ceil(R * 2 * PPM) - 1) console.log('TASTI', n, r.w, r.h);
    list.push({ n, w: r.w, h: r.h, ax: r.ax, ay: r.ay });
  }
  fs.writeFileSync(`${OUT}/${set}/props.json`, JSON.stringify(list));
  console.log(set, list.length);
}
await b.close();
