# Son birlestirme: ince renk ayari, alt karartma, baslik, kenar vinyeti
import sys
from PIL import Image, ImageFilter
import numpy as np
def comp(src,out,k,m,size=None,d=.55):
    im=Image.open(src).convert('RGB'); t=Image.open('title_big.png'); W,H=im.size
    w=int(W*k); h=int(t.height*w/t.width); t=t.resize((w,h),Image.LANCZOS); y=int(H*(1-m))-int(h*.93)
    a=np.asarray(im).astype(np.float32)/255
    # hafif doygunluk ve karsitlik
    l=(a*[.3,.59,.11]).sum(2,keepdims=True); a=l+(a-l)*1.1; a=np.clip(a,0,1); a=a*a*(3-2*a)*.28+a*.72
    yy=np.arange(H)[:,None,None]; g=np.clip((yy-(y-h*.25))/(h*.9),0,1); g=g*g*(3-2*g)*d; a=a*(1-g*1.45*(1-np.array([.2,.36,.8]))).clip(0,1); a=a*(1-g*.42)+np.array([10,8,34])/255*g*.42
    im=Image.fromarray((a.clip(0,1)*255+.5).astype(np.uint8)).convert('RGBA'); im.alpha_composite(t,((W-w)//2,y)); im=im.convert('RGB')
    if size: im=im.resize(size,Image.LANCZOS)
    im.save(out); print(out,im.size)
comp('F_L0.png','cover-landscape-1920x1080.png',.74,.02)
comp('F_P0.png','cover-portrait-1080x1620.png',.98,.03)
comp('F_P0.png','cover-portrait-800x1200.png',.98,.03,(800,1200))
comp('F_Q0.png','cover-square-800x800.png',.96,.02,(800,800))
