// kullanim: look.mjs id "run:0.1:0.5,wind:0:0.5" ppm  -> ${OUT}/o.png (yakin bakis, egim .12) 
import { createRequire } from 'module'; import fs from 'fs';
const OUT=process.env.OUT||'/tmp/g3';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
const [id,list,ppm,pitch]=process.argv.slice(2);
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(400000); p.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').split('\n').slice(1,4).join('|')));
await p.goto('http://localhost:5300/mobs.html'); await p.waitForFunction(()=>window.ready); await p.evaluate(i=>window.make(i),id);
let i=0; for(const s of list.split(',')){ const [w,t,y]=s.split(':'); const u=await p.evaluate(a=>window.snap(...a),[id,w,+t,+y,[2.2,2.15,0.15],+ppm,2,+(pitch??0.12),'#3a3246']); fs.writeFileSync(`${OUT}/n${i++}.png`,Buffer.from(u.split(',')[1],'base64')); }
fs.writeFileSync(`${OUT}/n.txt`,String(i)); await b.close();
