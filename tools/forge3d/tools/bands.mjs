import { createRequire } from 'module'; import fs from 'fs';
const OUT=process.env.OUT||'/tmp/g3';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(300000); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{const t=m.text(); if((m.type()==='error'||/shader/i.test(t))&&!/404/.test(t))console.log('CON',t.slice(0,900))});
await p.goto('http://localhost:5300/bands.html'); await p.waitForFunction(()=>window.ready);
const want=(process.argv[2]||'e0,e1,chainbreaker,terror,king').split(','); for(const w of want){ const u=await p.evaluate(w=>w==='e0'?window.eyes(0):w==='e1'?window.eyes(1):window.boss(w),w); fs.writeFileSync(`${OUT}/band_${w}.png`,Buffer.from(u.split(',')[1],'base64')); }
await b.close();
