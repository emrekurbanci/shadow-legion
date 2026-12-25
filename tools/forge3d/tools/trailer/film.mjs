// film.mjs <L|P> <shots.mjs> <idler virgullu|all> <klasor> [fps=30] [her N karede bir | still]
import { createRequire } from 'module'; import fs from 'fs'; const require=createRequire('/home/claude/shadow-legion/'); const { chromium } = require('playwright-core');
const [fmt,file,ids,dir,fps0,ev0]=process.argv.slice(2); const fps=+(fps0||30), every=+(ev0||1); const { shots, helpers } = await import(file);
const L=fmt==='L'; const [W,H]=L?[1920,1080]:[1080,1620];
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
for(const s of shots){ if(ids!=='all'&&!ids.split(',').includes(s.id)) continue; const t0=Date.now();
 const c=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:1,locale:'en-US'}); const p=await c.newPage(); p.setDefaultTimeout(300000);
 p.on('pageerror',e=>console.log('ERR',s.id,e.message,(e.stack||'').split('\n').slice(0,5).join(' | '))); p.on('console',m=>{const t=m.text(); if(m.type()==='error'&&!/GPU stall|favicon|404/.test(t)) console.log('CON',t.slice(0,300)); if(/^OUT/.test(t)) console.log(t.slice(0,400)); });
 const sv={gear:{armed:true},film:true,runs:9,best:{t:300},champ:1,shake:true,seen:[],...(s.save||{})}; await p.addInitScript(v=>localStorage.setItem('sfa_save',v),JSON.stringify(sv));
 await p.goto('http://localhost:'+(process.env.PORT||5199)+'/shadow-legion/arena/?debug=1&menu=1&lang=en&k='+(L?1.125:1.6875)+'&'+s.q); await p.waitForFunction(()=>window.__GAME&&window.__GAME.scene.isActive('Menu'),null,{timeout:90000});
 await p.evaluate(async([L,hud])=>{ const G=window.__GAME; window.G=G; window.LAND=L; window.sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const { Bot } = await import('/shadow-legion/arena/src/sim/Bot.ts'); window.Bot=Bot; window.CFG=await import('/shadow-legion/arena/src/config.ts'); window.EN=await import('/shadow-legion/arena/src/sim/enemies.ts');
  window.start=async()=>{ window.__SFA=undefined; for(const s of G.scene.getScenes(true)) if(s.scene.key!=='Run'){ s.scene.start('Run',{}); break; } for(let i=0;i<400&&!window.__SFA;i++) await sleep(50); await sleep(700); G.loop.sleep(); window.T=performance.now(); const S=window.__SFA; window.w=S.world; window.r=S.run; window.H=G.scene.getScene('Hud'); r.joy.update=()=>{}; w.noHint=1; hudSet(hud); };
  window.hudSet=(m)=>{ const H=G.scene.getScene('Hud'); for(const o of [H.dashBtn,H.ultBtn,H.wild&&H.wild.btn,H.dbg]) if(o){ o.setVisible(false); o.setVisible=()=>o; o.setAlpha(0); o.setAlpha=()=>o; } window.HM=m; const pb=H.children.list.find(o=>o.type==='Container'&&o.width===56); if(pb) pb.setAlpha(0); };
  // Bir oyun karesi: d ms
  window.step=(d,f)=>{ window.T+=d; if(f) f(w,r); G.step(window.T,d); const H=G.scene.getScene('Hud'); if(window.HM==='off') H.cameras.main.setVisible(false); else H.cameras.main.setVisible(true); };
  window.ai=(o={})=>{ const b=window.__bot||(window.__bot=new Bot()); b.think(w,1/30); r.joy.x=b.ix; r.joy.y=b.iy; if(b.dash&&o.dash!==false) r.dash(); if(b.chain&&o.chain!==false) r.chain(); if(b.ult&&o.ult) r.ult(); };
 },[L,s.hud||'on']);
 if(helpers) await p.evaluate(`(${helpers.toString()})()`);
 await p.evaluate(`(async()=>{ await start(); window.SH=(${s.fn.toString()})(LAND); if(SH.pre) await SH.pre(); })()`);
 fs.mkdirSync(`${dir}/${s.id}`,{recursive:true}); for(const f of fs.readdirSync(`${dir}/${s.id}`)) fs.unlinkSync(`${dir}/${s.id}/${f}`);
 const n=Math.round(s.len*fps);
 for(let i=0;i<n;i++){ const want=i%every===0; const u=await p.evaluate(([i,fps,want])=>{ const sub=fps>=60?1:2; let q=''; for(let k=0;k<sub;k++){ step(1000/fps/sub,()=>SH.tick&&SH.tick((i+k/sub)/fps,1/fps/sub)); if(want&&k===sub-1) q=G.canvas.toDataURL('image/jpeg',.94); } return q; },[i,fps,want]); if(want) fs.writeFileSync(`${dir}/${s.id}/${String(i).padStart(4,'0')}.jpg`,Buffer.from(u.split(',')[1],'base64')); }
 console.log(s.id,n,'kare',Date.now()-t0,'ms'); if(s.out) console.log(JSON.stringify(await p.evaluate(s.out))); await c.close(); }
await b.close();
