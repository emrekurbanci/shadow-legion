// loom.mjs: menude şövalyenin arkasında duran büyük gölge resimleri (onden, saydam)
import { createRequire } from 'module'; import fs from 'fs';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core'); const OUT=process.env.OUT;
const L=[['chainbreaker','run',.1,.38,270],['golem','wind',0,.3,225],['brood','wind',0,.3,205],['terror','wind',.6,.3,215],['witch','wind',0,.35,245],['cerberus','cast',.5,.55,300],['king','run',.1,.38,255]];
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(400000); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:5300/mobs.html'); await p.waitForFunction(()=>window.ready); await p.evaluate(()=>window.shade(1));
for(const [id,w,t,y,ppm] of L){ await p.evaluate(i=>window.make(i),id); const u=await p.evaluate(a=>window.snap(...a),[id,w,t,y,[4.2,3.4,.5],ppm,2,.1,'']); fs.writeFileSync(`${OUT}/${id}.png`,Buffer.from(u.split(',')[1],'base64')); }
await b.close();
