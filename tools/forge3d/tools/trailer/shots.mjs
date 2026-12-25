const CARDS={edge:3,crit:3,swift:2,reach:3,twin:1,whirl:3,wave:3,bolt:2,orbit:0,dash:2,vigor:3,boots:3,magnet:2};
const hunt=(at,o={},c=CARDS)=>({hunt:{lv:12+at*4,xp:0,cards:c,wait:0,sl:[7,5,9,5,7,7],ess:[0,0,0,0,0,0],top:Math.max(at,1),at,seals:[false,false,false],kills:900,eaten:200,t:3000,...o}});
export const shots=[
 {id:'vale',q:'mode=hunt&seed=5',len:3.6,hud:'off',save:hunt(1),fn:(L)=>({
   pre(){ zoom(L?1.62:1.5); const s=w.land.seals[1]; w.p.x=s.x-900; w.p.y=s.y+40; clear(); const x=w.p.x,y=w.p.y; this.x=x; this.y=y; for(let i=0;i<10;i++){ w.p.x=x; w.p.y=y; step(33); } clear(); prune(x-200,y-70,x+1500,y+120);
     pack(x+330,y-6,15,['imp','imp','claw','bat'],80); pack(x+640,y+30,15,['imp','claw','horned','bat'],95); pack(x+960,y-10,16,['imp','claw','horned','bat'],110); pack(x+1240,y+10,18,['brute','imp','claw','horned'],130); pack(x+520,y-190,6,['bat'],60); pack(x+760,y+210,6,['bat','imp'],60); },
   tick(t){ const p=w.p; calm(); w.pending=0; p.hp=p.maxHp; r.joy.x=1; r.joy.y=Math.max(-.5,Math.min(.5,(this.y+Math.sin(t*2.1)*30-p.y)/60)); if(t>.85&&!this.a){this.a=1;w.chain.cd=0;r.chain();} if(t>1.75&&!this.b){this.b=1;r.dash();} if(t>2.35&&!this.c){this.c=1;w.chain.cd=0;r.chain();} if(t>3)r.joy.x=.5; } })},
 {id:'cards',q:'mode=war&arena=sky&seed=9&power=0.6',len:2.3,hud:'on',fn:(L)=>({
   pre(){ zoom(L?1.35:1.1); calm(); w.t=60; give({bolt:5,crit:3,edge:3,wave:2,reach:2,orbit:2,whirl:2}); for(let i=0;i<8;i++) step(33); clear(); ringOf(64,['imp','claw','horned','bat'],200,560,.5); for(let i=0;i<16;i++){ calm(); step(33); } this.z=G.scene.getScene('Hud').cameras.main.zoom; window.WANT=1; w.p.lv=17; w.p.need=1e12; w.pending=1; for(let i=0;i<30&&r.state!=='cards';i++) step(33); barsOff(); },
   tick(t){ calm(); w.p.hp=w.p.maxHp; const c=G.scene.getScene('Hud').cameras.main; if(L) c.setZoom(this.z*(r.state==='cards'?1.42:1.25)); if(t>.95&&!this.a){ this.a=1; r.pick(0); window.WANT=0; w.p.boltCd=.12; } if(this.a){ w.p.boltCd=Math.min(w.p.boltCd,.34); } } })},
 {id:'horde',q:'mode=war&arena=keep&seed=9&power=1',len:2.6,hud:'off',fn:(L)=>({
   pre(){ zoom(L?1.3:1.12); calm(); w.t=60; give('all'); for(let i=0;i<6;i++) step(33); clear(); ringOf(150,['imp','claw','horned','bat','brute','imp'],190,720,.6); for(let i=0;i<9;i++){ calm(); step(33);} },
   tick(t){ calm(); w.pending=0; w.p.hp=w.p.maxHp; const a=-.4+t*1.7; r.joy.x=Math.cos(a); r.joy.y=Math.sin(a)*.8; if(((t*30)|0)%12===0&&t*30%1<.1) ringOf(14,['imp','claw','horned','bat'],430,700,.6); if(t>1.4&&!this.a){this.a=1;r.dash();} } })},
 {id:'ult',q:'mode=war&arena=keep&seed=4&power=1',len:2.6,hud:'on',fn:(L)=>({
   pre(){ zoom(L?1.3:1.05); calm(); w.t=60; give({edge:5,reach:3,crit:3,wave:2}); for(let i=0;i<6;i++) step(33); clear(); ringOf(130,['imp','claw','horned','bat','brute'],150,620,.6); for(let i=0;i<8;i++){ calm(); step(33);} w.ult=1; barsOff(); },
   tick(t){ calm(); w.pending=0; w.p.hp=w.p.maxHp; r.joy.x=0; r.joy.y=0; if(t>0.06&&!this.a){this.a=1;w.ult=1;r.ult();} } })},
 {id:'boss',q:'mode=hunt&seed=5',len:2.4,hud:'off',save:hunt(4,{seals:[true,true,true]}),fn:(L)=>({
   pre(){ zoom(L?1.75:1.5); const l=w.land.lair; w.p.x=l.x-120; w.p.y=l.y+140; clear(); for(let i=0;i<200&&!w.boss;i++){ w.p.hp=w.p.maxHp; step(33);} for(let i=0;i<64;i++){ w.p.hp=w.p.maxHp; step(33);} const b=w.boss; b.x=l.x+(L?380:330); b.y=l.y+(L?260:230); b.act=0; b.cd=.25; w.zones.count=0; w.shots.count=0; w.p.x=b.x-(L?210:130); w.p.y=b.y+(L?50:170); for(let i=0;i<6;i++){ w.p.hp=w.p.maxHp; step(33);} },
   tick(t){ calm(); w.pending=0; w.p.hp=w.p.maxHp; const b=w.boss; if(!b) return; b.hp=Math.max(b.hp,b.maxHp*(.62-t*.1)); if(!b.act) b.cd=Math.min(b.cd,.35); const gx=b.x-(L?128:80)-w.p.x, gy=b.y+(L?34:112)+Math.sin(t*3.2)*70-w.p.y, m=Math.hypot(gx,gy)||1; r.joy.x=m>14?gx/m:0; r.joy.y=m>14?gy/m:0; if(t>.95&&!this.a){ this.a=1; r.joy.x=.2; r.joy.y=1; r.dash(); } if(t>1.7&&!this.b){ this.b=1; w.chain.cd=0; const X=b.x-w.p.x,Y=b.y-w.p.y,M=Math.hypot(X,Y)||1; r.joy.x=X/M; r.joy.y=Y/M; r.chain(); } } })},
 {id:'sky',q:'mode=hunt&seed=5',len:1.5,hud:'off',save:hunt(3,{},{...CARDS,twin:3,swift:4,orbit:4}),fn:(L)=>({
   pre(){ zoom(L?1.5:1.2); const s=w.land.seals[0]; w.p.x=s.x-420; w.p.y=s.y+120; for(let i=0;i<10;i++) step(33); clear(); const x=this.x=w.p.x,y=this.y=w.p.y; prune(x-150,y-70,x+900,y+110); pack(x+240,y,16,['guard','imp','wisp','bat'],100); pack(x+560,y-20,20,['wraith','claw','bat','guard'],130); for(let i=0;i<5;i++) step(33); },
   tick(t){ calm(); w.pending=0; w.p.hp=w.p.maxHp; r.joy.x=1; r.joy.y=0; if(t>.35&&!this.a){this.a=1;w.chain.cd=0;r.chain();} } })},
 {id:'ash',q:'mode=hunt&seed=5',len:1.5,hud:'off',save:hunt(4,{},{...CARDS,wave:5,bolt:5}),fn:(L)=>({
   pre(){ zoom(L?1.5:1.2); const s=w.land.seals[1]; w.p.x=s.x-380; w.p.y=s.y+140; for(let i=0;i<10;i++) step(33); clear(); const x=this.x=w.p.x,y=this.y=w.p.y; prune(x-150,y-70,x+900,y+110); pack(x+230,y,16,['hound','imp','horned','split'],100); pack(x+540,y-20,20,['hound','brute','horned','bat'],130); for(let i=0;i<5;i++) step(33); w.p.boltCd=.3; },
   tick(t){ calm(); w.pending=0; w.p.hp=w.p.maxHp; r.joy.x=1; r.joy.y=0; if(t>.5&&!this.a){this.a=1;r.dash();} } })},
 {id:'king',q:'mode=war&arena=keep&boss=king&seed=4&power=1',len:1.25,hud:'on',fn:(L)=>({
   pre(){ zoom(L?1.3:1.05); w.t=60; give({edge:5,reach:3,crit:3,wave:2}); calm(); for(let i=0;i<6;i++) step(33); clear(); w.nextBoss=w.t; for(let i=0;i<60&&r.intro.t<0;i++) step(16.7); barsOff(); },
   tick(t){ w.p.hp=w.p.maxHp; } })},
 {id:'kill',q:'mode=war&arena=keep&boss=king&seed=4&power=1',len:1.6,hud:'off',fn:(L)=>({
   pre(){ zoom(L?1.55:1.25); w.t=60; give({edge:5,reach:4,crit:3}); calm(); for(let i=0;i<6;i++) step(33); clear(); w.nextBoss=w.t; for(let i=0;i<200&&!w.boss;i++) step(33); for(let i=0;i<70;i++){ w.p.hp=w.p.maxHp; if(w.boss){w.boss.hp=w.boss.maxHp; } step(33);} const b=w.boss; w.p.x=b.x-92; w.p.y=b.y+16; b.act=0; b.cd=3; clearFoes(); step(33); console.log('OUT kral',!!b,b.x|0,b.y|0); },
   tick(t){ calm(); w.p.hp=w.p.maxHp; const b=w.boss; r.joy.x=0; r.joy.y=0; if(b){ if(t>.3&&!this.a){ this.a=1; b.hp=1; } else if(!this.a) b.hp=b.maxHp*.2; } } })},
];
export const helpers=()=>{
 window.calm=()=>{ w.nextBoss=w.nextElite=w.nextRush=w.nextGold=Infinity; w.spawnAcc=-1e6; w.jackpots.length=0; if(!window.WANT){ w.p.need=1e12; w.pending=0; if(r.state==='slow') r.state='play'; } };
 window.zoom=k=>{ const cam=r.cameras.main; r.zoom*=k; cam.setZoom(r.zoom); w.viewHW=G.scale.gameSize.width/r.zoom/2; w.viewHH=G.scale.gameSize.height/r.zoom/2; };
 window.clear=()=>{ for(let i=w.enemies.count-1;i>=0;i--){ const e=w.enemies.items[i]; e.active=false; } w.enemies.clear&&w.enemies.clear(); w.enemies.count=0; w.gems.count=0; w.shots.count=0; w.zones.count=0; if(w.land) for(const c of w.land.near) for(const k of (c.packs||[])) k.n=0; };
 window.clearFoes=()=>{ for(let i=w.enemies.count-1;i>=0;i--){ const e=w.enemies.items[i]; if(e!==w.boss){ e.x=9999; e.hp=0; } } w.shots.count=0; w.zones.count=0; };
 window.keepBoss=()=>{};
 window.prune=(x0,y0,x1,y1)=>{ for(const c of w.land.near) for(const k of ['props','things','trees']) if(Array.isArray(c[k])) c[k]=c[k].filter(o=>!(o.x>x0&&o.x<x1&&o.y>y0&&o.y<y1+170)); w.land.turn++; };
 window.put=(id,x,y,o={})=>{ const e=EN.spawnAt(w,CFG.E[id],x,y,!!o.elite,o.mul||1); if(e) e.awake=true; return e; };
 window.pack=(x,y,n,ids,R,mul)=>{ for(let i=0;i<n;i++){ const a=i*2.4,d=R*Math.sqrt((i+.5)/n); put(ids[i%ids.length],x+Math.cos(a)*d*1.2,y+Math.sin(a)*d*.8,{mul}); } };
 window.ringOf=(n,ids,a,b,mul)=>{ for(let i=0;i<n;i++){ const t=i*2.39996+w.t,d=a+(b-a)*Math.sqrt((i+.5)/n); let x=w.p.x+Math.cos(t)*d,y=w.p.y+Math.sin(t)*d*.78; if(!w.land){ x=Math.max(-CFG.ARENA.hw+20,Math.min(CFG.ARENA.hw-20,x)); y=Math.max(-CFG.ARENA.hh+20,Math.min(CFG.ARENA.hh-20,y)); } put(ids[i%ids.length],x,y,{mul}); } };
 window.give=o=>{ CFG.CARDS.forEach((c,i)=>{ w.picks[i]=o==='all'?c.max:Math.min(c.max,o[c.id]||0); }); w.derive(); w.p.maxHp=w.st.maxHp; w.p.hp=w.p.maxHp; w.p.dashN=w.st.dashMax; };
 window.barsOff=()=>{ const H=G.scene.getScene('Hud'); for(const k of ['lv$','time$','kills$','gold$','combo$','comboL','bossName','soon$','bars']) if(H[k]){ H[k].setAlpha(0); H[k].setVisible(false); H[k].setVisible=()=>H[k]; } for(const o of H.oaths) o.setAlpha(0); for(const o of H.children.list) if(o!==H.banner&&(o.type==='Graphics'||o.type==='Text'||o.type==='Image')&&o.y<230&&o.y>=0&&!H.overlay.includes(o)&&o!==H.red&&o!==H.blue&&o!==H.vig&&o!==H.joyBase&&o!==H.joyKnob&&(o.type!=='Graphics'||o!==H.bars)&&!(o.parentContainer)) if(o.depth===0&&!H.cut.owns?.(o)) o.__hid=1; const L=H.children.list; const g=L[L.indexOf(H.bars)+1]; if(g&&g.type==='Graphics') g.setAlpha(0); for(const o of L) if(o.type==='Text'&&/KILLS/i.test(o.text||'')) o.setAlpha(0); for(const o of L) if(o.type==='Image'&&o.frame&&o.frame.name==='gem_3') o.setAlpha(0); };
};
