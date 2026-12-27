# seamless noise and stamping: everything here wraps around at the edges, so the pictures can be laid side by side
import numpy as np, cv2, math
from scipy.spatial import cKDTree
rng=np.random.default_rng(1)
def seed(n):
    global rng;rng=np.random.default_rng(n)
def fbm(n,lo,beta=2.0,hi=1e9,ax=1.0,ay=1.0):
    """noise with power 1/f^beta, frequencies from lo to hi (waves per picture). ax, ay stretch it"""
    f=np.fft.rfft2(rng.standard_normal((n,n)).astype(np.float32));ky=np.fft.fftfreq(n)[:,None]*n;kx=np.fft.rfftfreq(n)[None,:]*n
    k=np.sqrt((kx*ax)**2+(ky*ay)**2);k[0,0]=1;w=(k**(-beta/2))*(k>=lo)*(k<=hi);r=np.fft.irfft2(f*w,s=(n,n));r-=r.mean();r/=r.std()+1e-9;return r.astype(np.float32)
def unit(a,lo=2,hi=98):
    p,q=np.percentile(a,[lo,hi]);return np.clip((a-p)/(q-p),0,1).astype(np.float32)
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def grid(n):
    y,x=np.mgrid[0:n,0:n].astype(np.float32);return x,y
def warp(img,dx,dy):
    n=img.shape[0];x,y=grid(n);return cv2.remap(img,x+dx.astype(np.float32),y+dy.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
def blur(a,s):
    p=int(s*3)+1;b=cv2.copyMakeBorder(a,p,p,p,p,cv2.BORDER_WRAP);b=cv2.GaussianBlur(b,(0,0),s);return b[p:-p,p:-p]
def cells(n,pts,dx=0,dy=0):
    """distance to the nearest and second nearest point, and which one is nearest. pts in pixels"""
    x,y=grid(n);q=np.stack([(x+dx)%n,(y+dy)%n],-1).reshape(-1,2);t=cKDTree(np.asarray(pts)%n,boxsize=n);d,i=t.query(q,k=2,workers=2)
    return d[:,0].reshape(n,n).astype(np.float32),d[:,1].reshape(n,n).astype(np.float32),i[:,0].reshape(n,n),i[:,1].reshape(n,n)
def scatter(n,count,mind,tries=30):
    """points that keep their distance, across the edges too"""
    pts=[];c=mind/math.sqrt(2);g={};m=int(n//c)
    c=n/m
    for _ in range(count*tries):
        p=rng.random(2)*n;gx,gy=int(p[0]//c)%m,int(p[1]//c)%m;ok=True
        for a in range(-2,3):
            for b in range(-2,3):
                q=g.get(((gx+a)%m,(gy+b)%m))
                if q is not None:
                    d=np.abs(q-p);d=np.minimum(d,n-d)
                    if d@d<mind*mind:ok=False;break
            if not ok:break
        if ok:
            g[(gx,gy)]=p;pts.append(p)
            if len(pts)>=count:break
    return np.array(pts)
def mix(a,b,t):
    if np.ndim(t)==2:t=t[...,None]
    return a*(1-t)+b*t
def hexc(s):
    s=s.lstrip('#');return np.array([int(s[i:i+2],16) for i in (0,2,4)],np.float32)/255
def ramp(t,stops):
    """stops = [(position, '#rrggbb'), ...]"""
    r=np.zeros(t.shape+(3,),np.float32);p=[s[0] for s in stops];c=[hexc(s[1]) for s in stops]
    for k in range(3):r[...,k]=np.interp(t,p,[x[k] for x in c])
    return r
def stamp(img,spr,x,y,ang,sc,tint=None,alpha=1.0,shadow=None,h=None,hv=0):
    """put a sprite (premultiplied float RGBA, square) on the picture, turned and scaled, across the edges"""
    n=img.shape[0];s=spr.shape[0];r=int(math.ceil(s*sc*.75))+2
    M=cv2.getRotationMatrix2D((s/2,s/2),ang,sc);M[0,2]+=r-s/2;M[1,2]+=r-s/2
    q=cv2.warpAffine(spr,M,(2*r,2*r),flags=cv2.INTER_AREA if sc<.6 else cv2.INTER_LINEAR)
    ix,iy=int(round(x)),int(round(y));xs=(np.arange(-r,r)+ix)%n;ys=(np.arange(-r,r)+iy)%n
    if shadow:
        ox,oy,sg,k=shadow;a=cv2.GaussianBlur(q[...,3],(0,0),sg)*k;X=(xs+ox)%n;Y=(ys+oy)%n;w=np.ix_(Y,X);img[w]=img[w]*(1-a[...,None])
    c=q[...,:3]
    if tint is not None:c=c*tint
    a=q[...,3]*alpha;w=np.ix_(ys,xs);img[w]=img[w]*(1-a[...,None])+c*alpha
    if h is not None:h[w]=np.maximum(h[w],a*hv+h[w]*(1-a))
def normal(h,k):
    """a normal map from a height picture"""
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;z=np.ones_like(h);l=np.sqrt(gx*gx+gy*gy+1);return np.stack([-gx/l,gy/l,z/l],-1)*.5+.5
def save(path,rgb,q=82,a=None,size=None):
    im=np.clip(rgb,0,1)
    if a is not None:im=np.concatenate([im,np.clip(a,0,1)[...,None]],-1)
    im=(im*255+.5).astype(np.uint8)
    if size and size!=im.shape[0]:im=cv2.resize(im,(size,size),interpolation=cv2.INTER_AREA)
    im=cv2.cvtColor(im,cv2.COLOR_RGBA2BGRA if a is not None else cv2.COLOR_RGB2BGR);cv2.imwrite(path,im,[cv2.IMWRITE_WEBP_QUALITY,q])
