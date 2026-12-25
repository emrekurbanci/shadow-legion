# cut.py <L|P> <cikti.mp4> : kareleri kapakla ve gecislerle birlestirir (60 fps, sessiz)
import sys,glob,subprocess
import numpy as np, cv2
F,out=sys.argv[1],sys.argv[2]; D=f'/tmp/vid/F_{F}'; W,H=(1920,1080) if F=='L' else (1080,1620)
cover=cv2.cvtColor(cv2.imread({'L':'/tmp/cv/cover-landscape-1920x1080.png','P':'/tmp/cv/cover-portrait-1080x1620.png'}[F]),cv2.COLOR_BGR2RGB)
def shot(i,a=0,b=None): return sorted(glob.glob(f'{D}/{i}/*.jpg'))[a:b]
BOX=(14,4,146,132) if F=='L' else (84,0,198,114)
def tidy(im):
    # Ulti karelerinde kosede kalan seviye rozeti: yanindaki zeminle ortulur
    x0,y0,x1,y1=BOX; w=x1-x0; src=im[y0:y1,x1:x1+w][:,::-1].astype(np.float32); m=np.zeros((y1-y0,w),np.float32); m[(0 if y0<6 else 8):-8,8:-8]=1; m=cv2.GaussianBlur(m,(0,0),4)[...,None]
    im[y0:y1,x0:x1]=(im[y0:y1,x0:x1]*(1-m)+src*m).astype(np.uint8); return im
def rd(p):
    im=cv2.cvtColor(cv2.imread(p),cv2.COLOR_BGR2RGB); return tidy(im) if '/ult/' in p else im
enc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','60','-i','-','-c:v','libx264','-profile:v','high','-preset','slow','-crf','19','-maxrate','20M','-bufsize','40M','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-movflags','+faststart','-an',out],stdin=subprocess.PIPE)
N=0
def put(im):
    global N; enc.stdin.write(im.tobytes()); N+=1
def zoom(im,k):
    if abs(k-1)<1e-4: return im
    M=np.float32([[k,0,W/2*(1-k)],[0,k,H/2*(1-k)]]); return cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
# Kesik: sol alttan sag uste. n = kesige dik birim vektor
ang=np.deg2rad(-24 if F=='L' else -38); d=np.array([np.cos(ang),np.sin(ang)]); n=np.array([-d[1],d[0]])
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); side=((xx-W/2)*n[0]+(yy-H/2)*n[1])
def line(im,a,b,w,gain):
    # a..b: kesik boyunca -1..1 arasi cizilen parca; w: kalinlik
    if gain<=0 or b<=a: return im
    L=np.hypot(W,H)/2; p=np.array([W/2,H/2]); q0,q1=p+d*L*a,p+d*L*b; s=4; g=np.zeros((H//s,W//s),np.uint8)
    m=(q0+q1)/2; pts=np.array([q0,m+n*w/2,q1,m-n*w/2])/s; cv2.fillConvexPoly(g,np.int32(pts*16),255,cv2.LINE_AA,4)
    g1=cv2.GaussianBlur(g,(0,0),max(1,w/s*.5)); g2=cv2.GaussianBlur(g,(0,0),w/s*2.4)
    up=lambda q: cv2.resize(q,(W,H),interpolation=cv2.INTER_LINEAR)
    core=cv2.convertScaleAbs(up(g1),alpha=gain*1.5); halo=cv2.convertScaleAbs(up(g2),alpha=gain*1.6)
    add=np.dstack([cv2.convertScaleAbs(halo,alpha=.16),cv2.convertScaleAbs(halo,alpha=.72),halo]); return cv2.add(cv2.add(im,add),cv2.merge([core]*3))
def split(top,under,k):
    # top iki yarisi kesik boyunca ve disa kayar: k 0..1
    if k<=0: return top.copy()
    off=(n*.62*np.hypot(W,H)*k*k+d*W*.10*k); o=under.copy()
    for sg in (1,-1):
        M=np.float32([[1,0,off[0]*sg],[0,1,off[1]*sg]]); im=cv2.warpAffine(top,M,(W,H)); ms=cv2.warpAffine(((side*sg>0)*255).astype(np.uint8),M,(W,H)); np.copyto(o,im,where=(ms>127)[...,None])
    return o
def flash(im,a): return cv2.addWeighted(im,1-a,np.full_like(im,255),a,0) if a>0 else im
# --- acilis: kapak durur, hafif yaklasir, kilic yarar
seq=dict(vale=shot('vale',4,202),cards=shot('cards',10,134),horde=shot('horde',4,152),sky=shot('sky',12,127),boss=shot('boss',4,146),ult=shot('ult',2,152),king=shot('king',4,66),kill=shot('kill',4,94))
hold=44
for i in range(hold): put(zoom(cover,1+.03*(i/hold)**1.5))
top=zoom(cover,1.03); T=22; vale=seq['vale']
for i in range(7): put(line(top,-1.05,-1.05+2.1*((i+1)/7)**.8,34 if F=='L' else 40,1.0))
for i in range(T):
    k=(i+1)/T; im=split(top,rd(vale[i]),k**1.6); put(line(im,-1.05,1.05,(34 if F=='L' else 40)*(1-k),1.2*(1-k)**1.5))
for p in vale[T:]: put(rd(p))
for name in ('cards','horde','sky','boss','ult','king','kill'):
    fs=seq[name]
    for i,p in enumerate(fs):
        im=rd(p)
        if name=='kill' and i>=len(fs)-16: break
        if i<4 and name not in('cards',): im=flash(im,[.55,.32,.16,.06][i])
        put(im)
# --- kapanis: yarilar geri birlesir
fs=seq['kill'][-16:]
for i,p in enumerate(fs):
    k=1-(i+1)/16; im=split(cover,rd(p),k**1.3); put(line(im,-1.05,1.05,(34 if F=='L' else 40)*(1-k),1.0*(1-k)))
for i in range(40): put(line(cover,-1.05,1.05,(34 if F=='L' else 40)*max(0,1-i/9),max(0,1-i/9)) if i<9 else cover)
enc.stdin.close(); enc.wait(); print(out,N,'kare',round(N/60,2),'sn')
