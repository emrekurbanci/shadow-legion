// kullanim: bake2.mjs <ad> px ss cizgi kalite sayfa R [run,wind,hit kare] → turun kendi bakis acilarini ve hareketlerini ceker
import { createRequire } from 'module'; import fs from 'fs';
const OUT=process.env.OUT||'/tmp/g3';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
const [id,px,ss,line,q,S,R,ns]=process.argv.slice(2); const n=(ns||'14,6,8').split(',').map(Number);
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(1800000); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{const t=m.text(); if(/TASTI/.test(t)||((m.type()==='error'||/shader/i.test(t))&&!/404|GPU stall/.test(t)))console.log('CON',t.slice(0,300))});
await p.goto('http://localhost:5300/mobs.html'); await p.waitForFunction(()=>window.ready); const t0=Date.now(); let c=0;
await p.evaluate(i=>window.make(i),id); const plan=await p.evaluate(([i,n])=>window.plan(i,n),[id,n]); const v=await p.evaluate(i=>window.viewsOf(i),id);
for(const [a] of plan) for(let k=0;k<v;k++) c+=await p.evaluate(x=>window.bake(...x),[id,a,k,n,+px,+ss,+line,+R]);
const r=await p.evaluate(([s,q])=>window.pack(s,q),[+S,+q]); fs.mkdirSync(OUT,{recursive:true}); let kb=0;
for(let i=0;fs.existsSync(`${OUT}/${id}${i}.webp`);i++) fs.unlinkSync(`${OUT}/${id}${i}.webp`);
r.pages.forEach((u,i)=>{ const f=`${OUT}/${id}${i}.webp`; fs.writeFileSync(f,Buffer.from(u.split(',')[1],'base64')); kb+=fs.statSync(f).size/1024; });
fs.writeFileSync(`${OUT}/${id}.json`,JSON.stringify({px:+px,n:r.pages.length,k:r.frames}));
const sz=await p.evaluate(async u=>{const o=[]; for(const s of u){const i=new Image(); i.src=s; await i.decode(); o.push(i.width+'x'+i.height);} return o;},r.pages);
console.log(id,'kare',c,plan.map(x=>x.join(':')).join(' '),'sayfa',sz.join(' '),kb.toFixed(0)+' KB',((Date.now()-t0)/1000).toFixed(0)+'s'); await b.close();
