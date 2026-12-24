// kullanim: near.mjs [golem,brood,witch,cerberus,twin] → yeni boss'larin yakin plan bantlari
import { createRequire } from 'module'; import fs from 'fs';
const OUT=process.env.OUT||'/tmp/g3';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
// Isiklar: [x, y, z, r, g, b] uclusu yerine [yon, renk, yon, renk, ...] sirasi; COLD soguk mavi golge
const WARM=[[-0.35,0.75,0.5],[0.95,0.86,0.9],[0.66,0.52,0.72],[0.9,0.3,-0.5],[1.5,0.45,0.14],[-0.9,0.2,-0.45],[1.1,0.16,0.3]];
const COLD=[[-0.35,0.75,0.5],[0.9,0.94,1.0],[0.5,0.56,0.8],[0.9,0.3,-0.5],[0.3,1.1,1.4],[-0.9,0.2,-0.45],[0.5,0.4,1.2]];
const PLAN={
  golem:{at:[-0.15,1.7,0.2],off:[0.35,-0.25,4],fov:7.2,roll:-0.05,yaw:-0.2,anim:'run',u:0.1,light:COLD},
  brood:{at:[0,1.78,0.1],off:[-0.3,-0.3,4],fov:8.6,roll:0.06,yaw:0.18,anim:'wind',u:0.6,light:WARM},
  witch:{at:[0,1.8,0.1],off:[0.3,-0.35,4],fov:8.4,roll:-0.06,yaw:-0.12,anim:'run',u:0.1,light:WARM},
  cerberus:{at:[0,1.06,0.4],off:[0.2,-0.3,4],fov:11.5,roll:0.04,yaw:0.06,anim:'run',u:0.4,light:WARM},
};
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await b.newPage(); p.setDefaultTimeout(300000); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:5300/bands.html'); await p.waitForFunction(()=>window.ready);
for(const id of (process.argv[2]||'golem,brood,witch,cerberus,twin').split(',')){
  const q=PLAN[id];
  // Ayna Sovalye, kahramanin koyu paletli goz bandidir
  const u=q?await p.evaluate(a=>window.near(...a),[id,q.at,q.off,q.fov,q.roll,q.yaw,q.anim,q.u,q.light]):await p.evaluate(()=>window.eyes(1,true));
  fs.writeFileSync(`${OUT}/near_${id}.png`,Buffer.from(u.split(',')[1],'base64')); console.log(id);
}
await b.close();
