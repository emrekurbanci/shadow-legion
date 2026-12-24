# Aydinlik arenalara esya koyar, on katmani ve onizlemeyi yazar. dress2.py garden|sky|dawn
import json, random, math, os, sys
from PIL import Image, ImageFilter
import numpy as np
A=os.path.dirname(os.path.abspath(__file__))+'/../../../arena/src/assets/arenas/'; os.makedirs(A,exist_ok=True); K=1.5; who=sys.argv[1]
torch=[(-250,-210),(250,-210),(-250,210),(250,210),(-520,-470),(520,-470),(-520,0),(520,0),(-520,470),(520,470),(0,-500),(0,500)]
gates=[(-400,-640),(0,-640),(400,-640),(-640,-240),(-640,240),(640,-240),(640,240),(-320,640),(320,640)]
D={'garden':('garden',74,(20,60,50)),'sky':('temple',78,(50,80,150)),'dawn':('dawn',78,(40,30,60))}[who]
if who=='dawn': P=json.load(open('/tmp/g3/props.json')); I=[Image.open(f'/tmp/g3/p_{i}.png').convert('RGBA') for i in range(len(P))]; pick=[i for i,p in enumerate(P) if not p['n'].startswith('brazier')]; N=20
else: P=json.load(open('/tmp/g3/lamps/props.json')); I=[Image.open(f'/tmp/g3/lamps/p_{i}.png').convert('RGBA') for i in range(len(P))]; pick=[4,5,6,4,7,5,8,4] if who=='garden' else [6,9,7,8]; N=13 if who=='garden' else 8
st=Image.open(f'/tmp/g3/{D[0]}.ppm').convert('RGB'); soft=st.resize((st.width//10,st.height//10),Image.BOX).filter(ImageFilter.GaussianBlur(3)).resize(st.size,Image.BICUBIC)
R=random.Random({'garden':5,'sky':8,'dawn':12}[who]); put=[]
def path(x,y):
    ax=abs(x); Y=y/.8; best=1e9
    for a,b,c,d in ((0,-340,0,-860),(250,-260,385,-470),(385,-470,400,-860),(340,-110,470,-235),(470,-235,760,-300),(340,110,470,235),(470,235,760,300),(190,300,300,480),(300,480,320,860)):
        dx,dy=c-a,d-b; t=max(0,min(1,((ax-a)*dx+(Y-b)*dy)/(dx*dx+dy*dy))); best=min(best,math.hypot(ax-a-dx*t,Y-b-dy*t))
    return best
def ok(x,y,m): return math.hypot(x,y/.8)>392 and all(math.hypot(x-a,y-b)>66 for a,b in torch) and all(math.hypot(x-a,y-b)>98 for a,b in gates) and all(math.hypot(x-a,y-b)>m for a,b,_ in put) and (who!='garden' or path(x,y)>74)
t=0
while len(put)<N and t<9000:
    t+=1; x=R.uniform(-585,585); y=R.uniform(-560,585)
    if R.random()<.6:
        if R.random()<.5: x=R.choice([-1,1])*R.uniform(540,600)
        else: y=R.choice([-590,585])+R.uniform(-8,8)
    if ok(x,y,150): put.append((x,y,pick[len(put)%len(pick)]))
put.sort(key=lambda q:q[1])
for x,y,i in put:
    p=P[i]; im=I[i]; flip=R.random()<.5
    if flip: im=im.transpose(Image.FLIP_LEFT_RIGHT)
    ax=p['w']-p['ax'] if flip else p['ax']; px=int((x+760)*K-ax); py=int((y+870)*K-p['ay']); a=im.split()[3]; pad=14
    # golge: gunesten saga, biraz asagi
    sh=Image.new('L',(im.width+60,im.height+30),0); sk=a.resize((im.width,max(1,int(im.height*.45)))); sk=sk.transform((im.width+50,sk.height),Image.AFFINE,(1,1.0,-sk.height,0,1,0)); sh.paste(sk,(4,int(p['ay']-sk.height*.9)+6)); sh=sh.filter(ImageFilter.GaussianBlur(2.2)).point(lambda v:int(v*.42)); st.paste(D[2],(px,py),sh)
    lc=np.asarray(soft.crop((px,py,px+im.width,py+im.height)),dtype=np.float32)/255; c=np.asarray(im.convert('RGB'),dtype=np.float32)/255; l=np.clip(.62+lc*.5,0,1.15); o=np.clip(c*l,0,1); st.paste(Image.fromarray((o*255+.5).astype('uint8')),(px,py),a)
NAME={'sky':'sky_temple'}.get(who,who)
st.save(A+NAME+'.webp',quality=D[1],method=6); print(who,os.path.getsize(A+NAME+'.webp')//1024,'KB',len(put)); st.save(f'/tmp/g3/{D[0]}_final.png')
f=Image.open(f'/tmp/g3/{D[0]}_front.ppm').convert('RGB'); m=Image.open('/tmp/g3/bot_alpha.pgm' if who=='dawn' else f'/tmp/g3/{D[0]}_front.ppm.a.pgm').convert('L'); f.putalpha(m); f.save(A+NAME+'_front.webp',quality=82,method=6); print('on',os.path.getsize(A+NAME+'_front.webp')//1024,'KB',f.size)
w=st.crop((int((-420+760)*K),int((-790+870)*K),int((420+760)*K),int((-390+870)*K))).resize((504,240),Image.LANCZOS); w.save(A+who+'_mini.webp',quality=80,method=6)
