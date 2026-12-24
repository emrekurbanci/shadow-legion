// title.mjs <genislik px> <cikti.png>: SHADOWFALL / ARENA, saydam
import { createRequire } from 'module'; import fs from 'fs'; const require=createRequire('/home/claude/shadow-legion/'); const { chromium } = require('playwright-core');
const [W,out]=[+process.argv[2],process.argv[3]]; const f=n=>'data:font/woff2;base64,'+fs.readFileSync('/tmp/cv/web/'+n).toString('base64');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}); const p=await b.newPage(); p.on('pageerror',e=>console.log('ERR',e.message));
await p.setContent(`<style>@font-face{font-family:C9;src:url(${f('cinzel-latin-900-normal.woff2')})}@font-face{font-family:C8;src:url(${f('cinzel-latin-800-normal.woff2')})}</style><canvas></canvas>`);
const u=await p.evaluate(async W=>{
 await document.fonts.load('100px C9'); await document.fonts.load('100px C8');
 const c=document.querySelector('canvas'); const S=W/1000; c.width=W; c.height=Math.round(330*S);
 const mk=()=>{ const q=document.createElement('canvas'); q.width=c.width; q.height=c.height; const x=q.getContext('2d'); x.scale(S,S); return [q,x]; };
 // Harfleri tek tek dizer: ilk ve son harf buyuk
 const word=(x,t,y,size,big,gap,fn)=>{ let w=0; const a=[...t].map((h,i)=>{ const s=(i===0||i===t.length-1)&&big?size*big:size; x.font=s+'px C9'; const m=x.measureText(h).width; const r={h,s,w:m}; w+=m+gap; return r; }); w-=gap; let X=500-w/2; for(const r of a){ x.font=r.s+'px C9'; fn(r.h,X,y+(r.s-size)*.12,r); X+=r.w+gap; } return w; };
 // 1) ana kelime: govde
 const Y=182, SZ=150, BIG=1.26, GAP=-6;
 const [A,ax]=mk(); let w=word(ax,'SHADOWFALL',Y,SZ,BIG,GAP,()=>{}); const k=Math.min(1,900/w); const size=SZ*k;
 const each=(x,fn)=>word(x,'SHADOWFALL',Y,size,BIG,GAP*k,fn);
 const [O,ox]=mk(); ox.lineJoin='round'; ox.miterLimit=3;
 ox.save(); ox.shadowColor='rgba(40,190,255,.95)'; ox.shadowBlur=34*S; ox.strokeStyle='#061027'; ox.lineWidth=30; for(let i=0;i<2;i++) each(ox,(h,X,y)=>ox.strokeText(h,X,y)); ox.restore();
 ox.strokeStyle='#050a1c'; ox.lineWidth=30; each(ox,(h,X,y)=>ox.strokeText(h,X,y)); each(ox,(h,X,y)=>{ ox.strokeText(h,X+3,y+9); });
 ox.strokeStyle='#2aa8f2'; ox.lineWidth=12; each(ox,(h,X,y)=>ox.strokeText(h,X,y)); ox.strokeStyle='#071230'; ox.lineWidth=6.5; each(ox,(h,X,y)=>ox.strokeText(h,X,y));
 const [F,fx]=mk(); const g=fx.createLinearGradient(0,Y-size*.92,0,Y+size*.1); g.addColorStop(0,'#ffffff'); g.addColorStop(.42,'#e6f7ff'); g.addColorStop(.6,'#a9defc'); g.addColorStop(.8,'#5fb4f4'); g.addColorStop(1,'#3f7fe6'); fx.fillStyle=g; each(fx,(h,X,y)=>fx.fillText(h,X,y));
 // Ic pah: ust kenar beyaz, alt kenar koyu
 const [B,bx]=mk(); bx.drawImage(F,0,0,1000,c.height/S); bx.globalCompositeOperation='source-in'; bx.fillStyle='#1c4fb4'; bx.fillRect(0,0,1000,400); const [M,mx]=mk(); mx.drawImage(F,0,0,1000,c.height/S); mx.globalCompositeOperation='destination-out'; mx.drawImage(F,-1.6,-3.4,1000,c.height/S); fx.save(); fx.globalAlpha=.75; fx.globalCompositeOperation='source-atop'; const [M2,m2]=mk(); m2.drawImage(M,0,0,1000,c.height/S); m2.globalCompositeOperation='source-in'; m2.fillStyle='#1d56bd'; m2.fillRect(0,0,1000,400); fx.drawImage(M2,0,0,1000,c.height/S); const [N,nx]=mk(); nx.drawImage(F,0,0,1000,c.height/S); nx.globalCompositeOperation='destination-out'; nx.drawImage(F,1.6,3.2,1000,c.height/S); const [N2,n2]=mk(); n2.drawImage(N,0,0,1000,c.height/S); n2.globalCompositeOperation='source-in'; n2.fillStyle='#fff'; n2.fillRect(0,0,1000,400); fx.globalAlpha=.9; fx.drawImage(N2,0,0,1000,c.height/S); fx.restore();
 ox.drawImage(F,0,0,1000,c.height/S);
 // 2) kesik: yazi egik bir cizgiyle ikiye ayrilir, ust parca kayar
 const x=c.getContext('2d'); x.scale(S,S); const x0=-20,y0=Y-size*.12,x1=1020,y1=Y-size*.62; const dx=5.5,dy=-2.6;
 const half=(up)=>{ x.save(); x.beginPath(); if(up){ x.moveTo(-50,-50); x.lineTo(1050,-50); x.lineTo(x1+30,y1-2.4); x.lineTo(x0-30,y0-2.4);} else { x.moveTo(-50,500); x.lineTo(1050,500); x.lineTo(x1+30,y1+2.4); x.lineTo(x0-30,y0+2.4);} x.closePath(); x.clip(); x.drawImage(O,up?dx:-dx*.4,up?dy:-dy*.4,1000,c.height/S); x.restore(); };
 half(true); half(false);
 // Kesigin isigi yalniz harflerin ustunde
 const [L,lx]=mk(); lx.save(); lx.shadowColor='#36d6ff'; lx.shadowBlur=12*S; lx.strokeStyle='#dffbff'; lx.lineWidth=3.2; lx.beginPath(); lx.moveTo(x0,y0); lx.lineTo(x1,y1); lx.stroke(); lx.stroke(); lx.restore(); const lg=lx.createLinearGradient(0,0,1000,0); lg.addColorStop(0,'rgba(0,0,0,0)'); lg.addColorStop(.12,'#000'); lg.addColorStop(.9,'#000'); lg.addColorStop(1,'rgba(0,0,0,0)'); lx.globalCompositeOperation='destination-in'; lx.fillStyle=lg; lx.fillRect(0,0,1000,400); x.drawImage(L,0,0,1000,c.height/S);
 // 3) ARENA
 const y2=278, s2=74, gap=34; const e2=(q,fn)=>word(q,'ARENA',y2,s2,0,gap,fn); const w2=e2(x,()=>{});
 x.lineJoin='round'; x.save(); x.shadowColor='rgba(255,120,30,.8)'; x.shadowBlur=22*S; x.strokeStyle='#1a0708'; x.lineWidth=20; e2(x,(h,X,y)=>x.strokeText(h,X,y)); x.restore(); x.strokeStyle='#160507'; x.lineWidth=20; e2(x,(h,X,y)=>x.strokeText(h,X,y+4)); const g2=x.createLinearGradient(0,y2-54,0,y2+4); g2.addColorStop(0,'#fffbe2'); g2.addColorStop(.45,'#ffd970'); g2.addColorStop(.75,'#f0a030'); g2.addColorStop(1,'#b85c14'); x.fillStyle=g2; e2(x,(h,X,y)=>x.fillText(h,X,y));
 // Iki yanda kilic gibi incelen cizgi
 for(const s of [-1,1]){ const a=500+s*(w2/2+34), q=500+s*(w2/2+250), y=y2-26; for(const [lw,col] of [[7,'#160507'],[0,'#ffc65a']]){ x.beginPath(); x.moveTo(a-s*0,y-5-lw); x.lineTo(q+s*lw*2,y); x.lineTo(a,y+5+lw); x.lineTo(a-s*(10+lw),y); x.closePath(); x.fillStyle=col; x.fill(); } }
 return c.toDataURL('image/png'); },W);
fs.writeFileSync(out,Buffer.from(u.split(',')[1],'base64')); await b.close();
