// kullanim: props.mjs "ad:yaw:ppm,..." -> ${OUT}/p_<i>.png + props.json
import { createRequire } from 'module'; import fs from 'fs';
const OUT=process.env.OUT||'/tmp/g3';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{const t=m.text(); if((m.type()==='error'||/shader/i.test(t))&&!/404/.test(t))console.log('CON',t.slice(0,900))});
await p.goto('http://localhost:5300/props.html'); await p.waitForFunction(()=>window.ready);
const out=[]; let i=0; for(const s of process.argv[2].split(',')){ const [n,y,ppm]=s.split(':'); const r=await p.evaluate(a=>window.prop(...a),[n,+y,+ppm,3,+(process.argv[3]||1)]); fs.writeFileSync(`${OUT}/p_${i}.png`,Buffer.from(r.u.split(',')[1],'base64')); out.push({n,y:+y,w:r.w,h:r.h,ax:r.ax,ay:r.ay}); i++; }
fs.writeFileSync(`${OUT}/props.json`,JSON.stringify(out)); await b.close();
