// kullanim: cut.mjs "<sorgu>" "id:t,id:t"  -> ${OUT}/n<i>.png
import { createRequire } from 'module'; import fs from 'fs';
const OUT=process.env.OUT||'/tmp/g3';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
const [q,list]=process.argv.slice(2);
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(400000); p.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').split('\n').slice(1,4).join('|'))); p.on('console',m=>{const t=m.text(); if((m.type()==='error'||/shader/i.test(t))&&!/404/.test(t))console.log('CON',t.slice(0,1200))});
await p.goto('http://localhost:5300/film.html?'+q); await p.waitForFunction(()=>window.ready,null,{timeout:300000}); console.log(JSON.stringify(await p.evaluate(()=>window.info())));
let i=0; const t0=Date.now(); for(const s of list.split(',')){ const [id,t]=s.split(':'); await p.evaluate(([i,t])=>window.at(i,t),[id,+t]); const u=await p.evaluate(()=>window.frame(60)); fs.writeFileSync(`${OUT}/n${i++}.png`,Buffer.from(u.split(',')[1],'base64')); }
fs.writeFileSync(`${OUT}/n.txt`,String(i)); console.log(((Date.now()-t0)/1000).toFixed(0)+'s'); await b.close();
