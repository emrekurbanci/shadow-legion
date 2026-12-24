// shot.mjs <sorgu> <cfg.json> <cikti on eki> [ek js] : cfg bir nesne ya da nesne dizisi
import { createRequire } from 'module'; import fs from 'fs'; const require=createRequire('/home/claude/shadow-legion/'); const { chromium } = require('playwright-core');
const [q,file,out,ev]=process.argv.slice(2); const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(400000); p.on('pageerror',e=>console.log('ERR',e.message,(e.stack||'').split('\n').slice(0,4).join('|'))); p.on('console',m=>{const t=m.text(); if((m.type()==='error'||/shader/i.test(t))&&!/404|GPU stall/.test(t))console.log('CON',t.slice(0,1200))});
const t0=Date.now(); await p.goto('http://localhost:5300/cover.html?'+q); await p.waitForFunction(()=>window.ready,null,{timeout:120000}); console.log('hazir',Date.now()-t0);
let c=JSON.parse(fs.readFileSync(file,'utf8')); if(!Array.isArray(c)) c=[c]; let base={};
for(let i=0;i<c.length;i++){ base={...base,...c[i]}; const t=Date.now(); const u=await p.evaluate(c=>window.shot(c),base); fs.writeFileSync(`${out}${i}.${base.png?'png':'jpg'}`,Buffer.from(u.split(',')[1],'base64')); console.log(i,Date.now()-t,'ms'); if(ev) console.log(JSON.stringify(await p.evaluate(ev))); }
await b.close();
