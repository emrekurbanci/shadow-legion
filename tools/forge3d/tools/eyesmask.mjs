import { createRequire } from 'module'; import fs from 'fs'; const require=createRequire('/home/claude/shadow-legion/'); const { chromium } = require('playwright-core');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(100000); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>{const t=m.text(); if((m.type()==='error'||/shader/i.test(t))&&!/404|GPU stall/.test(t))console.log('CON',t.slice(0,500))});
await p.goto('http://localhost:5300/bands.html'); await p.waitForFunction(()=>window.ready);
for(const k of [0,1]){ const u=await p.evaluate(k=>window.eyes(k,false,true),k); fs.writeFileSync(`/tmp/cv/mask${k}.png`,Buffer.from(u.split(',')[1],'base64')); }
await b.close();
