# gcc -O3 -march=native -shared -fPIC dsp.c -o dsp.so -lm
import numpy as np, ctypes, math, os
from scipy.signal import butter,sosfilt,fftconvolve
SR=44100;L=ctypes.CDLL(os.path.join(os.path.dirname(os.path.abspath(__file__)),'dsp.so'));D=np.ctypeslib.ndpointer(np.float64,flags='C');c_d=ctypes.c_double;c_i=ctypes.c_int
L.svf.argtypes=[D,D,c_d,c_i,D,c_i,c_d];L.pluck.argtypes=[c_d,c_d,c_d,c_d,ctypes.c_uint,D,c_i,c_d];L.bubbles.argtypes=[D,D,D,D,c_i,D,c_i,c_d];L.voices.argtypes=[D,D,D,D,c_i,D,c_i,c_d]
R=np.random.default_rng(7)
def seed(n):
    global R;R=np.random.default_rng(n)
def T(s):return np.arange(int(s*SR))/SR
def noise(s):return R.standard_normal(int(s*SR))
def filt(x,kind,f,o=2):return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x)
def lp(x,f,o=2):return filt(x,'low',f,o)
def hp(x,f,o=2):return filt(x,'high',f,o)
def bp(x,a,b,o=2):return filt(x,'band',[a,b],o)
def sweep(x,f,q=1.2,mode=1):
    x=np.ascontiguousarray(x,np.float64);f=np.ascontiguousarray(np.broadcast_to(f,x.shape),np.float64).copy();y=np.zeros_like(x);L.svf(x,f,q,mode,y,len(x),SR);return y
def line(s,*p):
    """a curve through (time, value) pairs"""
    t=T(s);return np.interp(t,[a for a,_ in p],[b for _,b in p])
def env(s,a,d,c=3.0):
    """attack a seconds, then fall away with time constant d"""
    t=T(s);return np.minimum(1,t/max(a,1e-4))*np.exp(-np.maximum(t-a,0)/d)
def put(y,x,t,g=1.0):
    i=int(t*SR);n=min(len(x),len(y)-i)
    if n>0:y[i:i+n]+=x[:n]*g
    return y
def zero(s):return np.zeros(int(s*SR))
def modes(s,fs,t60,amp,ph=True):
    t=T(s);y=np.zeros_like(t)
    for f,d,a in zip(fs,t60,amp):y+=a*np.sin(2*np.pi*f*t+(R.uniform(0,6.28) if ph else 0))*np.exp(-6.9*t/d)
    n=min(len(t),60);y[:n]*=np.linspace(0,1,n);return y
def pluck(f,s,t60=1.6,bright=.5,pos=.22):
    y=np.zeros(int(s*SR));L.pluck(f,t60,bright,pos,int(R.integers(1,1<<30)),y,len(y),SR);return y
def bubbles(s,times,lo,hi,amp=1.0,rise=2.0,p=1.0):
    times=np.asarray(times,np.float64);m=len(times);u=R.random(m)**p;f=lo*(hi/lo)**u;a=amp*(lo/f)**.55*R.uniform(.35,1,m);y=np.zeros(int(s*SR));L.bubbles(times.copy(),f,a,R.uniform(.4,1,m)*rise,m,y,len(y),SR);return y
def choir(s,notes,per=6,vow=((640,.09),(1090,.10),(2650,.12),(3300,.12)),g=(1,.62,.22,.12)):
    f=np.repeat(np.asarray(notes,np.float64),per);m=len(f);y=np.zeros(int(s*SR));L.voices(f,1+R.normal(0,.0045,m),R.uniform(4.4,5.8,m),R.uniform(.002,.006,m),m,y,len(y),SR);y+=lp(noise(s),5000)*.5;o=np.zeros_like(y)
    for (c,w),k in zip(vow,g):o+=bp(y,c*(1-w),c*(1+w),2)*k
    return o/np.sqrt(m)
def room(s=2.0,dark=2600,pre=.012,sd=3):
    """a stone room: two different tails for left and right"""
    r=np.random.default_rng(sd);n=int(s*1.15*SR);t=np.arange(n)/SR;o=[]
    for _ in range(2):
        x=r.standard_normal(n);a=sosfilt(butter(1,dark,'low',fs=SR,output='sos'),x)*np.exp(-6.9*t/s);b=sosfilt(butter(2,dark,'high',fs=SR,output='sos'),x)*np.exp(-6.9*t/(s*.42))*.5;y=(a+b)*np.minimum(1,t/.02)
        for k in range(9):
            i=int((.007+r.random()*.05)*SR);y[i]+=r.choice([-1,1])*4.5*(1-k*.08)
        o.append(np.concatenate([np.zeros(int(pre*SR)),y]))
    h=np.stack(o,-1);return h/np.sqrt((h**2).sum(0)).max()
ROOM=room();HALL=room(3.4,2200,.02,5);SMALL=room(.7,4200,.004,9)
def pan(x,p=0.0):
    a=(p+1)*np.pi/4;return np.stack([x*np.cos(a),x*np.sin(a)],-1)*1.2
def wet(x,h=None,mix=.25,tail=None):
    h=ROOM if h is None else h
    if x.ndim==1:x=pan(x)
    m=x.mean(1);w=np.stack([fftconvolve(m,h[:,k]) for k in (0,1)],-1);n=len(w);y=np.zeros((n,2));y[:len(x)]=x*(1-mix*.5);y+=w*mix*1.6
    if tail:
        n=int(tail*SR);y=y[:n] if len(y)>n else np.pad(y,((0,n-len(y)),(0,0)));k=min(int(.35*SR),n//3);y[-k:]*=(np.cos(np.linspace(0,np.pi,k))*.5+.5)[:,None]
    return y
def loud(x):
    """a rough loudness: K-like weighting, loudest 200 ms"""
    m=x if x.ndim==1 else x.mean(1);m=hp(m,260,2);m=m+hp(m,1800,1)*.6;w=int(.12*SR);p=np.convolve(m**2,np.ones(w)/w,'same');return 10*np.log10(p.max()+1e-12)
def level(x,db):
    y=x*10**((db-loud(x))/20)
    for _ in range(3): # peaks are bent, not cut
        p=np.abs(y).max()
        if p>.9:y=np.tanh(y*1.05)/np.tanh(1.05*min(p,2.2))*.9;y=y*min(1.25,10**((db-loud(y))/20))
    return np.clip(y,-.95,.95)
