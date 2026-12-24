// kullanim: parts.mjs film w h klasor parca1,parca2,...   (her parca ayri sayfada; eksik karelerden devam eder)
import { createRequire } from 'module'; import fs from 'fs';
const OUT=process.env.OUT||'/tmp/g3';
const require=createRequire(import.meta.url); const { chromium } = require('playwright-core');
const [film,w,h,dir,list]=process.argv.slice(2); const fps=30;
for(const part of list.split(',')){
  const d=`${dir}/${part}`; fs.mkdirSync(d,{recursive:true}); if(fs.existsSync(`${d}/bitti`)) continue;
  try{ fs.writeFileSync(`${d}/kilit`,String(process.pid),{flag:'wx'}); }catch{ const q=Number(fs.readFileSync(`${d}/kilit`,'utf8')); let alive=true; try{ process.kill(q,0); }catch{ alive=false; } if(alive) continue; fs.writeFileSync(`${d}/kilit`,String(process.pid)); }
  const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});
  const p=await b.newPage(); p.setDefaultTimeout(600000); p.on('pageerror',e=>console.log('ERR',e.message));
  await p.goto(`http://localhost:5300/film.html?film=${film}&w=${w}&h=${h}&ss=1.5&only=${part}`); await p.waitForFunction(()=>window.ready,null,{timeout:300000});
  const n=Math.round(await p.evaluate(()=>window.LEN)*fps); let i=0; const f=k=>`${d}/${String(k).padStart(4,'0')}.jpg`; while(fs.existsSync(f(i))) i++;
  if(i>0&&i<n){ i=Math.max(0,i-1); await p.evaluate(t=>window.seek(t),i/fps); }
  const t0=Date.now(), i0=i; for(;i<n;i++){ const u=await p.evaluate(x=>window.frame(x,.96),fps); fs.writeFileSync(f(i),Buffer.from(u.split(',')[1],'base64')); if(i%15===0) fs.writeFileSync(`${dir}_${part}.txt`,`${part} ${i}/${n} ${((Date.now()-t0)/1000/(i-i0+1)).toFixed(2)} sn/kare`); }
  fs.writeFileSync(`${d}/bitti`,String(n)); await b.close();
}
fs.writeFileSync(dir+'.txt',`bitti ${list}`);
