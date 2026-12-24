// kullanim: bake.mjs <cikti adi> "imp,bat" "run,wind,hit kare" px ss cizgi kalite sayfa R
import { createRequire } from 'module'; import fs from 'fs';
const OUT=process.env.OUT||'/tmp/g3';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
const [out,ids,ns,px,ss,line,q,S,R]=process.argv.slice(2); const n=ns.split(',').map(Number);
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(900000); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{const t=m.text(); if(/TASTI/.test(t)||((m.type()==='error'||/shader/i.test(t))&&!/404/.test(t)))console.log('CON',t.slice(0,900))});
await p.goto('http://localhost:5300/mobs.html'); await p.waitForFunction(()=>window.ready);
const t0=Date.now(); let c=0;
for(const id of ids.split(',')){ await p.evaluate(i=>window.make(i),id); const plan=await p.evaluate(([i,n])=>window.plan(i,n),[id,n]);
  for(const [a] of plan) for(let v=0;v<3;v++) c+=await p.evaluate(x=>window.bake(...x),[id,a,v,n,+px,+ss,+line,+(R||1.9)]);
  console.log(id,plan.map(x=>x.join(':')).join(' '),((Date.now()-t0)/1000).toFixed(0)+'s'); }
const r=await p.evaluate(([s,q])=>window.pack(s,q),[+S,+q]);
fs.mkdirSync(`${OUT}`,{recursive:true});
r.pages.forEach((u,i)=>{ const f=`${OUT}/${out}${i}.webp`; fs.writeFileSync(f,Buffer.from(u.split(',')[1],'base64')); console.log(f,(fs.statSync(f).size/1024).toFixed(0)+' KB'); });
fs.writeFileSync(`${OUT}/${out}.json`,JSON.stringify({px:+px,n:r.pages.length,k:r.frames})); console.log('kare',c,'doluluk',r.fill.toFixed(2),'json',(fs.statSync(`${OUT}/${out}.json`).size/1024).toFixed(0)+' KB'); await b.close();
