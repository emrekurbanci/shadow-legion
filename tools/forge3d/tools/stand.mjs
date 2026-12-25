// WebGL2'siz aygit icin duran sovalyenin hazir resimleri: her silah icin bir tane, hepsi ayni cerceve
import { createRequire } from 'module'; import fs from 'fs'; const require=createRequire('/home/claude/shadow-legion/'); const { chromium } = require('playwright-core');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
const p=await (await b.newContext({viewport:{width:412,height:915}})).newPage(); p.setDefaultTimeout(180000); p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:5199/shadow-legion/arena/?debug=1&menu=1&lang=tr'); await p.waitForFunction(()=>window.__GAME&&window.__GAME.scene.isActive('Menu'),null,{timeout:60000});
for (const id of ['ula','moon','fang','storm','petal','reap','maul']) {
  const r=await p.evaluate(async(id)=>{
    window.__GAME.loop.sleep();
    const [M,A,H,N]=await Promise.all(['hero3d/Model.ts','hero3d/act.ts','hero3d/arms.ts','ui/Hero3D.ts'].map(f=>import('/shadow-legion/arena/src/'+f)));
    const U=k=>performance.getEntriesByType('resource').map(e=>e.name).find(n=>n.includes(k)); const f=await M.loadHero('/shadow-legion/arena/src/assets/hero.bin','/shadow-legion/arena/src/assets/hero.webp'); const m=new M.HeroModel(f,593/300,300,0.07,{w:2.6,up:2.3,down:0.32}); const arm=id==='ula'?null:id; const hold=H.holdOf(arm);
    m.arm=arm; m.slide=hold==='scythe'?-0.36:hold==='hammer'?-0.28:0; m.long=hold==='sword'?0.87:1;
    m.light.set(-0.42,0.62,0.66).normalize(); m.rim1.set(0.8,0.35,-0.5).normalize(); m.rim2.set(-0.8,0.3,-0.5).normalize(); [m.rim1C[0],m.rim1C[1],m.rim1C[2]]=[0.5,0.45,0.6]; [m.rim2C[0],m.rim2C[1],m.rim2C[2]]=[0.25,0.45,0.7];
    let t=0; for(let i=0;i<200;i++){ t+=1/60; m.wind.set(8.5+3*Math.sin(t*0.8)+2*Math.sin(t*2.3),1.4+Math.sin(t*1.3),-1.2); m.glow=0.45+0.3*Math.sin(t*1.7); m.step(1/60,A.VIGIL(t,hold),0.2,0,0); }
    m.draw(593/300); const c=m.canvas; const o=document.createElement('canvas'); o.width=c.width; o.height=c.height; o.getContext('2d').drawImage(c,0,0); const u=o.toDataURL('image/png'); const R=[c.width,c.height,m.ox,m.oy]; m.destroy(); return {R,u};
  },id);
  fs.writeFileSync('/tmp/sf/st/'+id+'.png',Buffer.from(r.u.split(',')[1],'base64')); console.log(id,JSON.stringify(r.R));
}
await b.close();
