# Arena resmine esyalari koyar; alev ve mesale atlasini dizer.
import json, random, math, os, sys
from PIL import Image, ImageFilter, ImageChops
import numpy as np
A=os.path.dirname(os.path.abspath(__file__))+'/../../../arena/src/assets/'; K=1.5
P=json.load(open('/tmp/g3/props.json')); I=[Image.open(f'/tmp/g3/p_{i}.png').convert('RGBA') for i in range(len(P))]
st=Image.open('/tmp/g3/arena.ppm').convert('RGB'); soft=st.resize((st.width//10,st.height//10),Image.BOX).filter(ImageFilter.GaussianBlur(3)).resize(st.size,Image.BICUBIC)
torch=[(-250,-210),(250,-210),(-250,210),(250,210),(-520,-470),(520,-470),(-520,0),(520,0),(-520,470),(520,470),(0,-500),(0,500)]
gates=[(-400,-640),(0,-640),(400,-640),(-640,-240),(-640,240),(640,-240),(640,240),(-320,640),(320,640)]
R=random.Random(12); names=[p['n'] for p in P]; put=[]
def ok(x,y,m):
    return math.hypot(x,y/.8)>372 and all(math.hypot(x-a,y-b)>62 for a,b in torch) and all(math.hypot(x-a,y-b)>95 for a,b in gates) and all(math.hypot(x-a,y-b)>m for a,b,_ in put)
kinds=[i for i,n in enumerate(names) if not n.startswith('brazier')]
t=0
while len(put)<24 and t<4000:
    t+=1; x=R.uniform(-585,585); y=R.uniform(-560,585)
    if R.random()<.55: # duvar dipleri daha kalabalik
        if R.random()<.5: x=R.choice([-1,1])*R.uniform(540,598)
        else: y=R.choice([-588,592])+R.uniform(-8,8)
    if ok(x,y,120): put.append((x,y,kinds[len(put)%len(kinds)]))
put.sort(key=lambda q:q[1])
for x,y,i in put:
    p=P[i]; im=I[i]; flip=R.random()<.5
    if flip: im=im.transpose(Image.FLIP_LEFT_RIGHT)
    ax=p['w']-p['ax'] if flip else p['ax']; px=int((x+760)*K-ax); py=int((y+870)*K-p['ay'])
    a=im.split()[3]; pad=14
    sh=Image.new('L',(im.width+pad*2,im.height+pad*2),0); sh.paste(a.resize((im.width,max(1,int(im.height*.62)))),(pad+5,pad+int(im.height*.38)+3)); sh=sh.filter(ImageFilter.GaussianBlur(4)).point(lambda v:int(v*.62))
    st.paste((6,6,20),(px-pad,py-pad),sh)
    lc=np.asarray(soft.crop((px,py,px+im.width,py+im.height)),dtype=np.float32)/255; c=np.asarray(im.convert('RGB'),dtype=np.float32)/255
    l=np.clip(lc*2.1+.06,0,1.25); o=np.clip(c*(l*.78+.10),0,1); st.paste(Image.fromarray((o*255+.5).astype('uint8')),(px,py),a)
st.save(A+'arena.webp',quality=80,method=6); print('arena',os.path.getsize(A+'arena.webp')//1024,'KB',len(put)); st.save('/tmp/g3/arena.png')
# props atlasi: mesale 2, alev 12, top 8
F=Image.frombytes('RGBA',(1344,272),open('/tmp/g3/fire.rgba','rb').read())
w=1344; h=272+max(I[0].height,I[1].height)+2; o=Image.new('RGBA',(w,h),(0,0,0,0)); o.paste(F,(0,0)); o.paste(I[0],(0,274)); o.paste(I[1],(I[0].width+4,274))
o.save(A+'props.webp',quality=88,method=6); print('props',os.path.getsize(A+'props.webp')//1024,'KB',o.size,[(p['w'],p['h'],p['ax'],p['ay']) for p in P[:2]], I[0].width+4)
