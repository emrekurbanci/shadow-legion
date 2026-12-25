// kullanim: ally.mjs px ss cizgi kalite → yedi boss'un golge hâli: kosu, kurulma ve kendi saldirisi (OUT klasorune)
import { createRequire } from 'module'; import fs from 'fs';
const OUT=process.env.OUT||'/tmp/g3';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
const [px,ss,line,q,only]=process.argv.slice(2);
// boss, saldirinin hareketi, sigdigi yaricap (m)
const LIST=[['chainbreaker','hit',2.5],['golem','hit',2.45],['brood','cast',2.65],['terror','dash',2.1],['witch','cast',2.25],['cerberus','cast',2.05],['king','hit',3.05]];
fs.mkdirSync(OUT,{recursive:true});
for(const [id,atk,R] of LIST){ if(only&&!only.split(',').includes(id)) continue;
  const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
  const p=await b.newPage(); p.setDefaultTimeout(1800000); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{const t=m.text(); if(/TASTI/.test(t)||((m.type()==='error'||/shader/i.test(t))&&!/404|GPU stall/.test(t)))console.log('CON',t.slice(0,300))});
  await p.goto('http://localhost:5300/mobs.html'); await p.waitForFunction(()=>window.ready); const t0=Date.now(); let c=0;
  await p.evaluate(i=>{ window.shade(1); return window.make(i); },id);
  const n=[8,4,5]; const most={run:8,wind:4}; const plan=(await p.evaluate(([i,n])=>window.plan(i,n),[id,n])).map(x=>x[0]);
  for(const a of ['run','wind',plan.includes(atk)?atk:'hit']) for(let k=0;k<3;k++) c+=await p.evaluate(x=>window.bake(...x),[id,a,k,n,+px,+ss,+line,R,most[a]??5]);
  const r=await p.evaluate(([s,q])=>window.pack(s,q),[2048,+q]); let kb=0;
  r.pages.forEach((u,i)=>{ const f=`${OUT}/${id}${i}.webp`; fs.writeFileSync(f,Buffer.from(u.split(',')[1],'base64')); kb+=fs.statSync(f).size/1024; });
  fs.writeFileSync(`${OUT}/${id}.json`,JSON.stringify({px:+px,n:r.pages.length,k:r.frames}));
  const sz=await p.evaluate(async u=>{const o=[]; for(const s of u){const i=new Image(); i.src=s; await i.decode(); o.push(i.width+'x'+i.height);} return o;},r.pages);
  console.log(id,plan.join(),'kare',c,'sayfa',sz.join(' '),kb.toFixed(0)+' KB',((Date.now()-t0)/1000).toFixed(0)+'s'); await b.close(); }
