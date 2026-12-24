// strip.mjs cikti.png "imp:hit:1,claw:hit:1,..." kareler px  → her hareketin butun kareleri yan yana
import { createRequire } from 'module'; import fs from 'fs';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
const [out,list,ns,px,R]=process.argv.slice(2); const n=ns.split(',').map(Number);
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(900000); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{const t=m.text(); if(/TASTI/.test(t))console.log(t)});
await p.goto('http://localhost:5300/mobs.html'); await p.waitForFunction(()=>window.ready); const have=new Set();
for(const it of list.split(',')){ const [id,a,v]=it.split(':'); if(!have.has(id)){ await p.evaluate(i=>window.make(i),id); have.add(id);} await p.evaluate(x=>window.bake(...x),[id,a,+v,n,+px,1,1,+(R||1.9)]); }
const u=await p.evaluate((list)=>{ const L=list.split(','); const rows=L.map(it=>{const [id,a,v]=it.split(':'); return window.shots.filter(s=>s.k===id&&s.a===a&&s.v===+v);}); const cw=Math.max(...rows.flat().map(s=>Math.max(s.ax,s.w-s.ax)))*2+6; const hs=rows.map(r=>Math.max(...r.map(s=>s.ay))+Math.max(...r.map(s=>s.h-s.ay))+8);
 const c=document.createElement('canvas'); c.width=cw*Math.max(...rows.map(r=>r.length)); c.height=hs.reduce((a,b)=>a+b); const g=c.getContext('2d'); g.fillStyle='#4a5578'; g.fillRect(0,0,c.width,c.height); let y=0; rows.forEach((r,i)=>{ const top=Math.max(...r.map(s=>s.ay)); r.forEach((s,j)=>g.drawImage(s.c,j*cw+cw/2-s.ax,y+4+top-s.ay)); g.fillStyle='#fff'; g.fillText(L[i],4,y+12); y+=hs[i]; }); return c.toDataURL(); },list);
fs.writeFileSync(out,Buffer.from(u.split(',')[1],'base64')); await b.close();
