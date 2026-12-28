# the grounds of the places: python3 ground.py wood forest lava ice grave tower stars sea sakura candy cloud desert clock
# They stay quiet: straight joints, wide plain faces, few things. No ripples, no melted shapes, no nets of veins, no swarms of dots or holes, nothing that looks like vermin
import sys,os,numpy as np,cv2,math
from noise import *
import noise,sprites as sp
OUT=os.environ.get('OUT')or os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
N=1024
def wood():
    seed(11);n=N;x,y=grid(n);rows=8;h=n/rows
    big=fbm(n,2,3.0,hi=20);grain=fbm(n,24,1.7,ax=40,hi=420);fine=fbm(n,150,.9,ax=70,hi=900);wob=fbm(n,1.5,3.4,ax=6,hi=40)
    r=noise.rng;img=np.zeros((n,n,3),np.float32);H=np.zeros((n,n),np.float32)
    row=np.floor(y/h).astype(int)%rows;v=(y%h)/h
    # knots bend the grain around them
    v2=y.copy()+wob*17
    for k in range(9):
        kx,ky=r.random()*n,(int(r.random()*rows)+.25+.5*r.random())*h;dx=(x-kx+n/2)%n-n/2;dy=(y-ky+n/2)%n-n/2;s=r.uniform(9,17);d2=(dx/2.6)**2+dy**2;v2+=np.sign(dy)*s*np.exp(-d2/(2*(s*1.5)**2))*1.1
    q=v2*.047+row*.37;q=q-np.floor(q);ring=np.where(q<.8,q/.8,1-(q-.8)/.2);t=.45+.16*(ring-.5)+.075*grain+.035*fine+.07*big
    tone=r.uniform(-.13,.13,(rows,2));cut=(np.arange(rows)*397%n);side=((x-cut[row])%n<n*.5).astype(int);t+=tone[row,side]
    img=ramp(np.clip(t,0,1),[(0,'#1e1019'),(.3,'#432633'),(.55,'#6b4043'),(.78,'#8f5e4d'),(1,'#b98563')])
    # joints
    e=np.minimum(v,1-v)*h;j=np.minimum((x-cut[row])%n,(cut[row]-x)%n);j2=np.minimum((x-cut[row]-n*.5)%n,(cut[row]+n*.5-x)%n);j=np.minimum(j,j2);e=np.minimum(e,j)
    img*=(.35+.65*smooth(0,9,e))[...,None];img*=(1-.9*(1-smooth(.8,2.6,e)))[...,None];hi=smooth(3,5,e)*(1-smooth(5,9,e))*(v<.5);img+=hi[...,None]*.045
    H=smooth(0,7,e)*.9+ring*.10+grain*.035
    # nails
    for q in range(rows):
        for c0 in (cut[q],cut[q]+n//2):
            for s in (-14,14):
                for f in (.25,.75):
                    X,Y=int(c0+s)%n,int((q+f)*h);yy,xx=np.ogrid[-5:6,-5:6];d=np.sqrt(xx*xx+yy*yy);w=np.ix_((np.arange(-5,6)+Y)%n,(np.arange(-5,6)+X)%n);a=1-smooth(2.6,4,d);img[w]=img[w]*(1-a[...,None]*.85)+a[...,None]*np.array([.13,.11,.14])*(1.4-.12*(yy+xx))[...,None].clip(.4,2)
    # drops of wax and potion, scratches
    for k in range(26):
        X,Y=r.random(2)*n;R=r.uniform(4,17);dx=(x-X+n/2)%n-n/2;dy=(y-Y+n/2)%n-n/2;d=np.sqrt(dx*dx+dy*dy);a=(1-smooth(R*.8,R,d))*.34;c=hexc(['#7a4bb0','#2f8f86','#a8324f','#d9b06a'][k%4]);img=mix(img,img*.55+c*.45,a)
    save(OUT+'atelier.webp',img,80);save(OUT+'atelier-n.webp',normal(blur(H,.8),2.4),80,size=512)
def nap(n): # short grass, combed one way, a little ruffled
    a=fbm(n,26,1.5,hi=220,ax=1.0,ay=.34);w=fbm(n,3,3.0,hi=14)*9;return warp(a,w,np.roll(w,n//3,0)*.5)
def forest(): # moss, and here and there a leaf
    seed(21);n=N;r=noise.rng;big=unit(fbm(n,1.5,2.8,hi=8));mid=fbm(n,5,2.2,hi=60);fine=nap(n);t=.40*big+.045*mid+.048*fine+.27
    img=ramp(np.clip(t,0,1),[(0,'#0d1a1c'),(.3,'#16302a'),(.55,'#254a33'),(.8,'#37603a'),(1,'#527d42')]);H=big*.5+mid*.08+fine*.05
    S=[sp.leaf(),sp.leaf(w=.26),sp.leaf(w=.44),sp.clover(3),sp.fern(),sp.pebble(r),sp.flower(5)]
    def put(k,cnt,s0,s1,cols,sh=(2,3,2.2,.42),hv=.5,al=1,gap=0):
        for x,y in (scatter(n,cnt,gap) if gap else r.random((cnt,2))*n):stamp(img,S[k[int(r.integers(len(k)))]],x,y,r.uniform(0,360),r.uniform(s0,s1),hexc(cols[int(r.integers(len(cols)))])*r.uniform(.85,1.08),al,sh,H,hv)
    put([4],20,.55,.80,['#2f6a45','#37754a','#2a6250'],gap=170);put([3],26,.26,.36,['#458552','#4f9455','#3d7a55'],gap=150);put([0,2],20,.28,.38,['#5d7a3c','#7d7a3e','#4a7a48','#3f7050'],gap=170);put([5],7,.26,.38,['#6d7a80','#59656e'],(3,4,3,.5),.8,1,260);put([6],8,.17,.22,['#e8f0ff','#dfe6ff'],(1,2,2,.4),.5,1,250)
    img*=(.86+.22*unit(fbm(n,1.5,2.8,hi=6)))[...,None];save(OUT+'forest.webp',img,78);save(OUT+'forest-n.webp',normal(blur(H,1.2),2.4),92,size=512)
def lava(): # wide plates of basalt with six straight sides, and the glow between them
    seed(31);n=N;r=noise.rng;cols,rows=4,4;pts=[]
    for j in range(rows):
        for i in range(cols):pts.append(((i+.5*(j%2)+.25)*n/cols+r.uniform(-13,13),(j+.5)*n/rows+r.uniform(-13,13)))
    a,b,i,i2=cells(n,pts);P=np.asarray(pts);x,y=grid(n);A,B=P[i],P[i2];dv=(B-A+n/2)%n-n/2;ox=(x-A[...,0]+n/2)%n-n/2;oy=(y-A[...,1]+n/2)%n-n/2;L=np.hypot(dv[...,0],dv[...,1]);e=(L/2-(ox*dv[...,0]+oy*dv[...,1])/L).astype(np.float32) # true distance to the joint
    big=unit(fbm(n,1.5,3.2,hi=6));soft=fbm(n,4,2.8,hi=26);fine=fbm(n,90,.7);tone=r.uniform(-1,1,len(pts))[i];hot=unit(fbm(n,1,3.6,hi=4))
    gap=3.4;t=np.clip(.44+.07*tone+.09*(big-.5)+.02*soft+.014*fine-.05*(ox*.5+oy*.6)/(n/cols),0,1);img=ramp(t,[(0,'#120c12'),(.35,'#251b23'),(.65,'#3d2f38'),(1,'#66545a')]);top=smooth(gap,gap+9,e);H=top*.9+soft*.02
    img+=(np.clip((np.roll(top,1,1)-np.roll(top,-1,1)+np.roll(top,1,0)-np.roll(top,-1,0))*-1.4,-1,1)*.05)[...,None]
    q=.30+.70*hot;heat=np.exp(-np.maximum(e-gap,0)/15.)*q;img+=heat[...,None]*np.array([.52,.13,.03])*.62;img+=(np.exp(-np.maximum(e-gap,0)/3.4)*q)[...,None]*np.array([.85,.34,.07])*.42
    al=smooth(gap-1.5,gap+.7,e);save(OUT+'lava.webp',np.clip(img,0,1),90,al);save(OUT+'lava-n.webp',normal(blur(H,1.2),3.0),92,size=512)
    m=512;seed(32);c=unit(blur(fbm(m,2,3.2,hi=8),3));save(OUT+'lava-flow.webp',ramp(1-c,[(0,'#d23a08'),(.40,'#f56a14'),(.75,'#ffa32a'),(1,'#ffd25a')]),84)
def flake(c,R,w,seed_,arms=6):
    """a crystal of frost: six arms, all alike, with side branches that get shorter outwards"""
    R0=np.random.default_rng(seed_);br=[(t,l) for t,l in ((.22,.20),(.38,.30),(.54,.25),(.70,.17),(.84,.09))]
    for i in range(arms):
        c.save();c.rotate(i*2*math.pi/arms);c.set_line_width(w);c.move_to(0,0);c.line_to(0,-R);c.stroke()
        for t,l in br:
            for s in (-1,1):
                c.set_line_width(w*.8);c.move_to(0,-R*t);c.line_to(s*R*l*math.sin(math.pi/3),-R*t-R*l*math.cos(math.pi/3));c.stroke()
        c.restore()
    for q in (.115,.165):
        c.set_line_width(w*.8);c.new_path()
        for i in range(6):a=i*math.pi/3+math.pi/6;(c.line_to if i else c.move_to)(math.sin(a)*R*q,-math.cos(a)*R*q)
        c.close_path();c.stroke()
def ice(): # clear ice over deep water; great crystals of frost lie in it
    import cairocffi as cairo
    seed(41);n=N;r=noise.rng;big=unit(fbm(n,1,4.0,hi=4),1,99);soft=fbm(n,3,3.2,hi=14);t=np.clip(.26+.34*big+.016*soft,0,1);img=ramp(t,[(0,'#0c2a4e'),(.3,'#154673'),(.6,'#236793'),(.85,'#3f8bb4'),(1,'#73b6d2')])
    f=cairo.ImageSurface(cairo.FORMAT_A8,n,n);c=cairo.Context(f);c.set_line_cap(cairo.LINE_CAP_ROUND);c.set_line_join(cairo.LINE_JOIN_ROUND);c.set_source_rgba(1,1,1,1)
    for ox in (-n,0,n):
        for oy in (-n,0,n):
            c.save();c.translate(n*.5+ox,n*.5+oy);flake(c,n*.36,5,1);c.restore();c.save();c.translate(ox,oy);c.rotate(math.pi/6);flake(c,n*.24,4,2);c.restore()
    f.flush();G=np.frombuffer(bytes(f.get_data()),np.uint8).reshape(n,f.get_stride())[:,:n].astype(np.float32)/255;fade=.55+.45*unit(fbm(n,1.5,3.4,hi=5));g=np.clip(G*.42+blur(G,7)*.50,0,1)*fade;img=mix(img,np.ones_like(img)*hexc('#e4f5ff'),g);H=G*.35
    save(OUT+'ice.webp',np.clip(img,0,1),94);save(OUT+'ice-n.webp',normal(blur(H,1.6),1.6),92,size=512)
def grave(): # dark grass, a few big leaves
    seed(51);n=N;r=noise.rng;big=unit(fbm(n,1.5,2.8,hi=8));mid=fbm(n,6,2.2,hi=60);fine=nap(n);t=np.clip(.27+.32*big+.045*mid+.050*fine,0,1);img=ramp(t,[(0,'#150f20'),(.35,'#271b33'),(.65,'#3a2a44'),(1,'#5a4656')]);H=big*.4+mid*.10+fine*.05
    S=[sp.maple(),sp.maple(),sp.leaf(w=.42),sp.pebble(r)]
    def put(k,cnt,s0,s1,cols,sh=(2,3,2.2,.42),hv=.5,al=1,gap=0):
        for x,y in (scatter(n,cnt,gap) if gap else r.random((cnt,2))*n):stamp(img,S[k[int(r.integers(len(k)))]],x,y,r.uniform(0,360),r.uniform(s0,s1),hexc(cols[int(r.integers(len(cols)))])*r.uniform(.85,1.1),al,sh,H,hv)
    put([3],7,.28,.44,['#5c5468','#6e6678'],(3,4,3,.55),.85,1,260);put([0,1,2],34,.30,.46,['#c9571d','#a83a1c','#d98a2b','#8a2c2c','#b8691f'],(2,4,2.8,.55),.6,1,132)
    img*=(.84+.26*unit(fbm(n,1.5,2.8,hi=6)))[...,None];save(OUT+'grave.webp',img,78);save(OUT+'grave-n.webp',normal(blur(H,1.2),2.4),92,size=512)
def tower():
    import cairocffi as cairo
    seed(61);n=2048;r0=noise.rng;x,y=grid(n);X=(x-n/2+.5)/(n/2);Y=(y-n/2+.5)/(n/2);r=np.sqrt(X*X+Y*Y);th=np.arctan2(Y,X)%(2*np.pi)
    big=unit(fbm(n,2,2.6));mid=fbm(n,9,2.0);fine=fbm(n,60,1.0);f2=fbm(n,200,.4)
    rings=[(0,.20,1),(.20,.36,12),(.375,.475,18),(.475,.575,24),(.60,.70,30),(.70,.80,36),(.825,.965,30),(.965,1.0,60)];px=2/n
    t=np.zeros((n,n),np.float32);edge=np.ones((n,n),np.float32)*9
    for q,(a,b,k) in enumerate(rings):
        m=(r>=a)&(r<b);u=th/(2*np.pi)*k+(q%2)*.5;i=np.floor(u).astype(int)%k;tone=r0.uniform(0,1,k)[i];fr=(u-np.floor(u));d=np.minimum(fr,1-fr)*2*np.pi/k*r if k>1 else np.ones_like(r);d=np.minimum(d,np.minimum(r-a,b-r));t=np.where(m,tone,t);edge=np.where(m,d/px,edge)
    gold=np.zeros((n,n),np.float32)
    for a,b in ((.36,.375),(.575,.60),(.80,.825)):
        m=np.minimum(r-a,b-r)/px;gold=np.maximum(gold,smooth(-1,1,m));edge=np.where((r>=a)&(r<b),9,edge)
    v=np.clip(.22+.22*t+.24*big+.07*mid+.05*fine,0,1);img=ramp(v,[(0,'#12123a'),(.35,'#26285c'),(.65,'#3f4381'),(1,'#7277b4')])
    bev=smooth(0,7,edge);img*=(.30+.70*bev)[...,None];img+=((smooth(3,6,edge)*(1-smooth(6,11,edge)))*np.clip(-(X*.6+Y*.8)*0+.5,0,1)*.07)[...,None]
    H=bev*.8+fine*.03+mid*.05
    # inlays of brass: a star in the middle, signs around the rim, constellations across the floor
    f=cairo.ImageSurface(cairo.FORMAT_A8,n,n);c=cairo.Context(f);c.translate(n/2,n/2);c.scale(n/2,n/2);c.set_source_rgba(1,1,1,1);c.set_line_join(cairo.LINE_JOIN_ROUND);c.set_line_cap(cairo.LINE_CAP_ROUND)
    def star(k,R,q,w,rot=0):
        for i in range(2*k):
            a=rot+i*math.pi/k;R1=R if i%2==0 else q;(c.line_to if i else c.move_to)(math.cos(a)*R1,math.sin(a)*R1)
        c.close_path();c.set_line_width(w);c.stroke()
    star(8,.345,.12,.0065,math.pi/8);star(4,.35,.10,.008);star(4,.25,.07,.006,math.pi/4);c.arc(0,0,.055,0,7);c.fill();c.arc(0,0,.195,0,7);c.set_line_width(.005);c.stroke()
    for i in range(30): # moon phases and signs in the outer ring
        a=(i+.5)*2*math.pi/30;c.save();c.rotate(a);c.translate(.895,0);c.rotate(math.pi/2);c.set_line_width(.006);k=i%5
        if k==0:c.arc(0,0,.034,0,7);c.stroke();c.arc(0,0,.034,-math.pi/2,math.pi/2);c.curve_to(.0,.02,.0,-.02,0,-.034);c.fill()
        elif k==1:
            for j in range(8):
                b=j*math.pi/4;c.move_to(math.cos(b)*.022,math.sin(b)*.022);c.line_to(math.cos(b)*.04,math.sin(b)*.04);c.stroke()
            c.arc(0,0,.014,0,7);c.fill()
        elif k==2:c.arc(0,0,.034,.6,2*math.pi-.6);c.curve_to(-.008,-.012,-.008,.012,.028,.019);c.fill()
        elif k==3:c.move_to(-.03,.03);c.line_to(0,-.036);c.line_to(.03,.03);c.close_path();c.stroke();c.move_to(-.019,.004);c.line_to(.019,.004);c.stroke()
        else:star(5,.038,.016,.005,-math.pi/2)
        c.restore()
    R=r0
    for k in range(9): # constellations
        a0=k*2*math.pi/9+R.uniform(-.1,.1);r1=R.uniform(.44,.74);p=[(math.cos(a0)*r1,math.sin(a0)*r1)]
        for j in range(5):
            b=a0+R.uniform(-1.5,1.5)+math.pi/2;l=R.uniform(.06,.12);p.append((p[-1][0]+math.cos(b)*l,p[-1][1]+math.sin(b)*l))
        c.set_line_width(.0028);c.move_to(*p[0]);[c.line_to(*q) for q in p[1:]];c.stroke()
        for q in p:c.save();c.translate(*q);star(4,R.uniform(.014,.024),.005,.003);c.arc(0,0,.006,0,7);c.fill();c.restore()
    for k in range(260):
        a,q=R.uniform(0,7),math.sqrt(R.uniform(.05,.92));c.arc(math.cos(a)*q,math.sin(a)*q,R.uniform(.0011,.003),0,7);c.fill()
    f.flush();st=f.get_stride();G=np.frombuffer(bytes(f.get_data()),np.uint8).reshape(n,st)[:,:n].astype(np.float32)/255;gold=np.maximum(gold,G)
    gb=.5+.28*mid+.12*fine+.3*np.sin(th*3+r*9);gc=ramp(np.clip(gb,0,1),[(0,'#7a5524'),(.5,'#c89a4a'),(1,'#ffe6a0')]);img=mix(img,gc,gold*.88);H+=gold*.12
    al=1-smooth(.994,.9985,r+.004*fbm(n,30,1.6));save(OUT+'tower.webp',img,72,al);save(OUT+'tower-n.webp',normal(cv2.GaussianBlur(H,(0,0),1.2),3.2),78,size=1024)
def stars(): # the sky of the tower, all around: 2 : 1
    seed(62);h=768;w=1536;n=w;a=fbm(n,2,2.6);b=fbm(n,2,2.8);c=fbm(n,3,2.2);d=np.abs(fbm(n,2,2.4)+.25*c);y,x=np.mgrid[0:h,0:w]
    band=np.exp(-((y-h*.5-90*np.sin(x/w*2*np.pi))/150.)**2);t=np.clip(.16+.13*a[:h]+.38*band*unit(b)[:h],0,1);img=ramp(t,[(0,'#05051a'),(.3,'#100d38'),(.55,'#2c1c66'),(.8,'#6b358f'),(1,'#d07ab8')]);cy=np.clip(unit(c)[:h]*band*.8-.15,0,1);img=mix(img,np.ones_like(img)*hexc('#3a8fc4'),cy*.45);img*=(1-.45*np.exp(-(d[:h]/.16)**2)*band)[...,None]
    r=noise.rng
    for k in range(2600):
        X,Y=r.random()*w,r.random()*h;s=r.pareto(2.4)*.45+.35;s=min(s,3.6);q=int(4+s*4);ys=np.arange(-q,q+1);yy,xx=np.meshgrid(ys,ys,indexing='ij');g=np.exp(-(xx**2+yy**2)/(2*(s*.62)**2));g=g+.35*np.exp(-np.abs(xx)/(.35*s)-np.abs(yy)/(s*1.6))*(s>1.7)+.35*np.exp(-np.abs(yy)/(.35*s)-np.abs(xx)/(s*1.6))*(s>1.7);col=hexc(['#ffffff','#cfe0ff','#ffe9c4','#ffd0f0'][int(r.integers(4))]);Yi=(int(Y)+ys);ok=(Yi>=0)&(Yi<h);W=np.ix_(Yi[ok],(int(X)+ys)%w);img[W]=np.clip(img[W]+(g[ok]*min(1,.35+s*.4))[...,None]*col,0,1)
    save(OUT+'stars.webp',img,80)
def sea(): # smooth sand under clear water
    seed(71);n=N;r=noise.rng;big=unit(fbm(n,1.5,3.4,hi=6));soft=fbm(n,3,3.2,hi=16);fine=fbm(n,120,.5);t=np.clip(.34+.30*big+.03*soft+.014*fine,0,1);img=ramp(t,[(0,'#0f3a4c'),(.35,'#266a72'),(.65,'#4f9488'),(.85,'#86b898'),(1,'#c4d8ac')]);H=big*.3+soft*.05+fine*.01
    S=[sp.pebble(r),sp.pebble(r),shell(),starfish(),shell2()]
    def put(k,cnt,s0,s1,cols,gap,sh=(3,4,3,.45),hv=.8):
        for x,y in scatter(n,cnt,gap):stamp(img,S[k[int(r.integers(len(k)))]],x,y,r.uniform(0,360),r.uniform(s0,s1),hexc(cols[int(r.integers(len(cols)))])*r.uniform(.85,1.05),1,sh,H,hv)
    put([0,1],14,.12,.22,['#5c8f92','#80a8a0','#a8b89c','#48707c'],180);put([2,4],9,.28,.38,['#f6d9c4','#f2b7ae','#e9e3cf','#d9b6e0'],260);put([3],2,.42,.52,['#e8885f','#e8a04a'],480)
    save(OUT+'sea.webp',img,94);save(OUT+'sea-n.webp',normal(blur(H,1.4),1.8),92,size=512)
def lay(n,rects,r=10):
    """slabs that cover the picture, across the edges too. rects in pixels: x, y, width, height. Gives the distance to the edge of the slab (its corners rounded by r), which slab it is, and the place inside it, -1 to 1"""
    e=np.zeros((n,n),np.float32);k=np.zeros((n,n),int);u=np.zeros((n,n),np.float32);v=np.zeros((n,n),np.float32)
    for i,(x,y,w,h) in enumerate(rects):
        gx=np.arange(w,dtype=np.float32)+.5;gy=np.arange(h,dtype=np.float32)+.5;ex=np.minimum(gx,w-gx)[None,:].repeat(h,0);ey=np.minimum(gy,h-gy)[:,None].repeat(w,1);d=np.where((ex<r)&(ey<r),r-np.hypot(np.maximum(r-ex,0),np.maximum(r-ey,0)),np.minimum(ex,ey))
        W=np.ix_((np.arange(h)+y)%n,(np.arange(w)+x)%n);e[W]=d;k[W]=i;u[W]=(gx/w*2-1)[None,:];v[W]=(gy/h*2-1)[:,None]
    return e,k,u,v
def courses(m,sizes,seed_,tries=4000):
    """a pavement of m x m units: slabs of several sizes, with as few points as possible where four corners meet, and no joint that runs on for long"""
    R=np.random.default_rng(seed_);best=None
    for _ in range(tries):
        g=-np.ones((m,m),int);out=[];ok=True
        while ok:
            f=np.argwhere(g<0)
            if not len(f):break
            y,x=f[0];o=R.permutation(len(sizes));ok=False
            for q in o:
                w,h=sizes[q];Y,X=(np.arange(h)+y)%m,(np.arange(w)+x)%m
                if (g[np.ix_(Y,X)]<0).all():g[np.ix_(Y,X)]=len(out);out.append((int(x),int(y),w,h));ok=True;break
        if (g<0).any():continue
        a,b,c,d=g,np.roll(g,-1,1),np.roll(g,-1,0),np.roll(np.roll(g,-1,0),-1,1);cross=((a!=b)&(c!=d)&(a!=c)&(b!=d)).sum()
        H=(g!=np.roll(g,-1,0));V=(g!=np.roll(g,-1,1)).T;run=0
        for L in (H,V):
            for row in L:
                t=np.concatenate([row,row]);z=c0=0
                for s in t:
                    c0=c0+1 if s else 0;z=max(z,c0)
                run=max(run,min(z,m))
        small=sum(w*h<2 for _,_,w,h in out);s=cross*3+max(0,run-5)*2+small*2+len(out)*.12
        if best is None or s<best[0]:best=(s,out)
    return best
def edge_light(e,w=5):
    """a thin light on the upper and left edges of the slabs, a shade on the others"""
    H=smooth(0,w,e);return np.clip(((np.roll(H,1,1)-np.roll(H,-1,1))+(np.roll(H,1,0)-np.roll(H,-1,0)))*-1.0,-1,1)
def sakura(): # a pavement of dark dressed stone at night, and the few petals that have come this far
    seed(81);n=N;r=noise.rng;m=8;_,R=courses(m,[(3,2),(3,2),(2,2),(2,3),(2,1),(1,2),(2,2)],7);q=n//m;rects=[(x*q,y*q,w*q,h*q) for x,y,w,h in R]
    e,k,u,v=lay(n,rects,9);big=unit(fbm(n,1.5,3.2,hi=6));soft=fbm(n,4,3.0,hi=24);fine=fbm(n,90,.8)
    tone=r.uniform(-1,1,len(rects))[k];t=np.clip(.44+.085*tone+.10*(big-.5)+.018*soft+.012*fine-.035*(u*.5+v*.6),0,1)
    img=ramp(t,[(0,'#1d1b38'),(.30,'#37355a'),(.55,'#565380'),(.80,'#7d7aa6'),(1,'#a9a6c8')])
    img+=edge_light(e-3,4)[...,None]*.055;joint=1-smooth(2.0,4.2,e);img=mix(img,np.ones_like(img)*hexc('#191732'),joint*.92);H=smooth(1,9,e)*.9+soft*.02
    pt=sp.petal();C=['#ffb7cf','#ff9dbf','#ffd3e0','#f9a3c0','#ffc6d8'];pts=[]
    for g in range(15): # small companies of two to five
        X,Y=r.random(2)*n
        for _ in range(int(r.integers(2,6))):pts.append((X+r.normal(0,46),Y+r.normal(0,40)))
    for X,Y in pts:stamp(img,pt,X,Y,r.uniform(0,360),r.uniform(.15,.21),hexc(C[int(r.integers(5))])*r.uniform(.88,1.02),1,(2,4,2.6,.5),H,.3)
    save(OUT+'sakura.webp',img,93);save(OUT+'sakura-n.webp',normal(blur(H,1.2),2.4),92,size=512)
def candy(): # one big bar of chocolate, two kinds in turn, a star or a heart pressed into every piece
    seed(91);n=N;r=noise.rng;k=6;P=[(round(i*n/k),round(j*n/k),round((i+1)*n/k)-round(i*n/k),round((j+1)*n/k)-round(j*n/k)) for j in range(k) for i in range(k)];e,q,u,v=lay(n,P,20);cx,cy=q%k,q//k;big=unit(fbm(n,1.5,3.2,hi=5));soft=fbm(n,3,3.0,hi=14)
    kind=(cx+cy)%2;tone=r.uniform(-.035,.035,k*k)[q];t=np.clip(.46+tone+.07*(big-.5)+.012*soft-.05*(u*.5+v*.6),0,1)
    milk=ramp(t,[(0,'#2a130d'),(.35,'#4a2619'),(.6,'#6d3d29'),(1,'#a06a48')]);pink=ramp(t,[(0,'#55243a'),(.35,'#8c4560'),(.6,'#b9667f'),(1,'#eba9b6')]);img=np.where((kind==1)[...,None],milk,pink)
    slab=smooth(3,16,e);inner=smooth(27,36,e);H=slab*.9+inner*.45;hx=np.clip(((np.roll(H,2,1)-np.roll(H,-2,1))+(np.roll(H,2,0)-np.roll(H,-2,0)))*.8,-1,1);img=img*(1-.42*np.clip(hx,0,1)[...,None])+np.clip(-hx,0,1)[...,None]*np.array([.20,.13,.11]);img*=(.34+.66*smooth(1.5,9,e))[...,None]
    st,hr=sp.star5(),sp.heart();w=n/k
    for j in range(k):
        for i in range(k):
            m=(i+j)%2;f=st if m else hr;stamp(img,f,(i+.5)*w-1.5,(j+.5)*w-2,0,.34,hexc('#3b1d12' if m else '#7a3a52'),.55);stamp(img,f,(i+.5)*w+1.5,(j+.5)*w+2,0,.34,hexc('#9a6444' if m else '#e09aac'),.50);stamp(img,f,(i+.5)*w,(j+.5)*w,0,.33,hexc('#62361f' if m else '#ae5d78'),.80)
    save(OUT+'candy.webp',np.clip(img,0,1)*.96,92);save(OUT+'candy-n.webp',normal(blur(H,1.6),2.4),92,size=512)
def blur3(a,s):
    return np.stack([blur(a[...,i],s) for i in range(3)],-1)
def cloud(): # a floor of glass in a golden lattice, high up; and the evening sky under it
    import cairocffi as cairo
    seed(101);n=N;r=noise.rng;x,y=grid(n);k=3;p=n/k;a=(x+y)%p;b=(x-y)%p;da=np.minimum(a,p-a)/math.sqrt(2);db=np.minimum(b,p-b)/math.sqrt(2);d=np.minimum(da,db)
    line=1-smooth(2.6,4.2,d);soft=fbm(n,2,3.2,hi=8)
    ia=np.floor((x+y)/p).astype(int);ib=np.floor((x-y)/p).astype(int);tone=r.uniform(0,1,(64,64))[ia%k,ib%k]
    # the light that lies across every pane: one broad band, very faint
    s=((a/p)+(1-b/p))*.5;band=np.exp(-((s-.36)/.10)**2)*.9+np.exp(-((s-.60)/.035)**2)*.5
    sheen=np.clip(.085+.035*tone+.075*band*smooth(4,22,d)+.012*soft,0,1);gold=ramp(np.clip(.55+.16*soft,0,1),[(0,'#8a5f2c'),(.5,'#d9ac5c'),(1,'#ffeab0')])
    glass=np.ones((n,n,3),np.float32)*hexc('#f3ecff');img=mix(glass,gold,line);al=np.clip(sheen*(1-line)+line,0,1)
    # a small star where the lines cross
    f=cairo.ImageSurface(cairo.FORMAT_A8,n,n);c=cairo.Context(f)
    for i in range(-1,2*k+1):
        for j in range(-1,2*k+1):
            if (i+j)%2:continue
            X,Y=i*p/2,j*p/2
            for q in range(8):R=25 if q%2==0 else 7.5;w=q*math.pi/4;(c.line_to if q else c.move_to)(X+math.cos(w)*R,Y+math.sin(w)*R)
            c.close_path();c.fill()
    f.flush();G=np.frombuffer(bytes(f.get_data()),np.uint8).reshape(n,f.get_stride())[:,:n].astype(np.float32)/255;img=mix(img,ramp(np.clip(.72+.1*soft,0,1),[(0,'#a87838'),(.6,'#f0c878'),(1,'#fff2c8')]),G);al=np.maximum(al,G);sh=blur(np.maximum(line,G),6)*.32;al2=np.clip(al+(1-al)*sh,0,1);img=np.where((al2>1e-3)[...,None],(img*al[...,None]+hexc('#2a2358')*((al2-al)[...,None]))/np.maximum(al2,1e-3)[...,None],img)
    H=np.maximum(line,G);save(OUT+'cloud.webp',img,86,al2);save(OUT+'cloud-n.webp',normal(blur(H,1.6),1.2),92,size=512)
    m=768;seed(105);h=unit(fbm(m,1,4.2,hi=3),1,99);g=unit(fbm(m,1,4.2,hi=3),1,99);img=ramp(np.clip(.10+.80*h,0,1),[(0,'#3b3f8e'),(.30,'#5d58ac'),(.55,'#8f6fc0'),(.78,'#cf8fc0'),(1,'#f3b9b4')])
    w=unit(blur(fbm(m,1.6,3.8,hi=6,ax=1.7,ay=.62),7),2,99);veil=smooth(.52,1.0,w);img=mix(img,np.ones_like(img)*hexc('#ffe6e4'),veil*.34);save(OUT+'cloud-land.webp',blur3(img,5),95)
def desert(): # a floor of sandstone, small stones of lapis at the corners, sand that has come in over it
    seed(111);n=N;r=noise.rng;x,y=grid(n);k=4;w=n/k;fx=(x%w)-w/2;fy=(y%w)-w/2;cx=np.floor(x/w).astype(int)%k;cy=np.floor(y/w).astype(int)%k;ex=w/2-np.abs(fx);ey=w/2-np.abs(fy);c=33.;dg=(ex+ey-c)/math.sqrt(2) # cut corners
    e=np.minimum(np.minimum(ex,ey),dg);dia=np.where(dg<0,-dg,0);big=unit(fbm(n,1.5,3.2,hi=5));soft=fbm(n,4,3.0,hi=20);fine=fbm(n,110,.6)
    tone=r.uniform(-1,1,(k,k))[cy,cx];t=np.clip(.47+.05*tone+.08*(big-.5)+.018*soft+.014*fine-.03*(fx/w+fy/w),0,1);img=ramp(t,[(0,'#4a2c24'),(.30,'#7d5238'),(.55,'#ab7a4c'),(.80,'#d3a56c'),(1,'#f3d6a0')])
    H=smooth(0,8,e)*.8+soft*.02;img+=(np.clip((np.roll(H,1,1)-np.roll(H,-1,1)+np.roll(H,1,0)-np.roll(H,-1,0))*-1.2,-1,1)*.06)[...,None]
    # an engraved frame, and a small square turned on its corner in every second slab
    fr=np.exp(-((e-22)/1.7)**2);img*=(1-.30*fr)[...,None];img+=(np.exp(-((e-25)/1.3)**2)*.05)[...,None]
    # lapis
    inl=smooth(3.0,4.6,dia)*(dg<0);lt=np.clip(.5+.05*soft+.12*(big-.5),0,1);lap=ramp(lt,[(0,'#10244a'),(.5,'#23507f'),(1,'#5b93bd')]);img=mix(img,lap,inl)
    joint=np.where(dg<0,1-smooth(1.6,3.2,dia),1-smooth(1.6,3.4,e));img=mix(img,np.ones_like(img)*hexc('#4b2d25'),joint*.85)
    # sand: soft, without waves or an outline
    f=unit(fbm(n,1,4.2,hi=3),1,99);sand=smooth(.30,1.0,f)*.62;img=mix(img,ramp(np.clip(.56+.10*(big-.5)+.012*fine,0,1),[(0,'#8a5c3a'),(.6,'#c2935e'),(1,'#f2d39a')]),sand);H=H*(1-sand*.8)
    save(OUT+'desert.webp',np.clip(img,0,1)*.94,92);save(OUT+'desert-n.webp',normal(blur(H,1.3),2.2),92,size=512)
def clock(): # a dark floor of boards; the great dial that lies on it is a picture of its own
    seed(121);n=N;r=noise.rng;x,y=grid(n);rows=6;h=n/rows;row=np.floor(y/h).astype(int)%rows;v=(y%h)/h;big=unit(fbm(n,1.5,3.2,hi=5));soft=fbm(n,4,3.0,hi=20);grain=fbm(n,24,1.7,ax=40,hi=420)
    cut=(np.arange(rows)*389%n);j=np.minimum((x-cut[row])%n,(cut[row]-x)%n);j2=np.minimum((x-cut[row]-n*.5)%n,(cut[row]+n*.5-x)%n);e=np.minimum(np.minimum(v,1-v)*h,np.minimum(j,j2));side=((x-cut[row])%n<n*.5).astype(int)
    tone=r.uniform(-1,1,(rows,2));t=np.clip(.40+.05*tone[row,side]+.07*(big-.5)+.045*grain+.012*soft,0,1);img=ramp(t,[(0,'#1d0e10'),(.35,'#3d1f1b'),(.6,'#5d3226'),(1,'#96603f')]);img*=(.45+.55*smooth(1.2,5,e))[...,None];H=smooth(0,6,e)*.7+grain*.02
    save(OUT+'clock.webp',img,88);save(OUT+'clock-n.webp',normal(blur(H,1),2.0),92,size=512);dial()
def dial(): # the face of a great clock let into the floor: green enamel, brass, twelve figures; the boards run away from it like rays
    import cairocffi as cairo
    seed(122);n=1536;x,y=grid(n);X=(x-n/2+.5)/(n/2);Y=(y-n/2+.5)/(n/2);r=np.hypot(X,Y);th=np.arctan2(Y,X)%(2*np.pi);R0=noise.rng;big=unit(fbm(n,1.5,3.2,hi=5));soft=fbm(n,5,3.0,hi=30);px=2/n;q=1/.655 # everything below was drawn for a floor of .655
    k=24;u=(th/(2*np.pi)*k+.5);i=np.floor(u).astype(int)%k;fr=u-np.floor(u);dj=np.minimum(fr,1-fr)*2*np.pi/k*r/px;ax=i*2*np.pi/k;al=X*np.cos(ax)+Y*np.sin(ax);ac=-X*np.sin(ax)+Y*np.cos(ax)
    gr=cv2.remap(fbm(1024,24,1.7,ax=40,hi=420),((al*460+i*131)%1024).astype(np.float32),((ac*460+i*77)%1024).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP);tone=R0.uniform(-1,1,k)[i]
    img=ramp(np.clip(.45+.06*tone+.09*(big-.5)+.045*gr+.012*soft,0,1),[(0,'#1d0e10'),(.35,'#3d1f1b'),(.6,'#5d3226'),(1,'#96603f')])*(.55+.45*smooth(1.2,4.5,dj))[...,None]
    et=np.clip(.46+.08*(big-.5)+.02*soft,0,1);green=ramp(et,[(0,'#0c1f1f'),(.5,'#1d4440'),(1,'#4a8a7a')]);en=smooth(.300*q-px,.300*q+px,r)*(1-smooth(.452*q-px,.452*q+px,r));img=mix(img,green,en);img=mix(img,green,1-smooth(.118*q-px,.118*q+px,r))
    f=cairo.ImageSurface(cairo.FORMAT_A8,n,n);c=cairo.Context(f);c.translate(n/2,n/2);c.scale(n/2*q,n/2*q);c.set_source_rgba(1,1,1,1);c.set_line_join(cairo.LINE_JOIN_ROUND);c.set_line_cap(cairo.LINE_CAP_ROUND)
    for a,w in ((.118,.010),(.290,.006),(.303,.012),(.449,.012),(.462,.006),(.642,.016)):c.new_path();c.arc(0,0,a,0,7);c.set_line_width(w);c.stroke()
    for i in range(60):
        c.save();c.rotate(i*math.pi/30);c.set_line_width(.0075 if i%5==0 else .003);c.set_line_cap(cairo.LINE_CAP_BUTT);c.move_to(0,-.312);c.line_to(0,-.334 if i%5 else -.340);c.stroke();c.restore()
    c.select_font_face('DejaVu Serif',cairo.FONT_SLANT_NORMAL,cairo.FONT_WEIGHT_BOLD);c.set_font_size(.068)
    for i,s in enumerate(('XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI')):
        c.save();c.rotate(i*math.pi/6);xb,yb,tw,h,_,_=c.text_extents(s);c.move_to(-tw/2-xb,-.372);c.show_text(s);c.restore()
    for i in range(12):
        c.save();c.rotate(i*math.pi/6);L=.272 if i%3==0 else .218;w=.017 if i%3==0 else .011;c.move_to(0,-L);c.line_to(w,-.150);c.line_to(0,-.130);c.line_to(-w,-.150);c.close_path();c.fill()
        c.translate(0,-.550);c.move_to(0,-.030);c.line_to(.014,0);c.line_to(0,.030);c.line_to(-.014,0);c.close_path();c.fill();c.restore()
    for i in range(16):
        a=i*math.pi/8-math.pi/2;w=.088 if i%4==0 else .058 if i%2==0 else .026;(c.line_to if i else c.move_to)(math.cos(a)*w,math.sin(a)*w)
    c.close_path();c.fill();f.flush();G=np.frombuffer(bytes(f.get_data()),np.uint8).reshape(n,f.get_stride())[:,:n].astype(np.float32)/255;gc=ramp(np.clip(.56+.05*soft+.14*np.sin(th*2+r*3.3)+.10*(big-.5),0,1),[(0,'#6a4a20'),(.5,'#c0924a'),(1,'#ffe3a0')])
    img*=(1-.40*np.clip(np.roll(np.roll(G,3,0),2,1)-G,0,1))[...,None];b=cv2.GaussianBlur(G,(0,0),1.0);li=np.clip((np.roll(b,-1,0)-np.roll(b,1,0)+np.roll(b,-1,1)-np.roll(b,1,1))*.5,-1,1);img=mix(img,gc*(1+.45*li)[...,None],G*.95)
    save(OUT+'clock-dial.webp',np.clip(img,0,1),80,1-smooth(.650*q-3*px,.650*q,r))
def shell():
    f,c=sp.canvas();import cairocffi as cairo
    c.move_to(0,.8);c.curve_to(-.5,.5,-.95,-.1,-.8,-.45);c.curve_to(-.5,-.95,.5,-.95,.8,-.45);c.curve_to(.95,-.1,.5,.5,0,.8);c.set_source(sp.lin(0,.8,0,-.9,(0,'#9a9a9a'),(1,'#ffffff')));c.fill_preserve();sp.col(c,'#6a6a6a',.6);c.set_line_width(.03);c.stroke()
    for i in range(-4,5):a=i*.26;c.move_to(0,.75);c.line_to(math.sin(a)*1.0,.75-math.cos(a)*1.52);sp.col(c,'#8a8a8a',.55);c.set_line_width(.035);c.stroke()
    return sp.done(f)
def shell2():
    f,c=sp.canvas()
    for i in range(7):
        y=.72-i*.23;w=.42*(1-i/7.6);c.save();c.translate(0,y);c.scale(w,.17);c.arc(0,0,1,0,7);c.restore();c.set_source(sp.lin(-w,0,w,0,(0,'#9c9c9c'),(.35,'#ffffff'),(1,'#858585')));c.fill_preserve();sp.col(c,'#6a6a6a',.5);c.set_line_width(.02);c.stroke()
    return sp.done(f)
def starfish():
    f,c=sp.canvas()
    for i in range(5):
        c.save();c.rotate(i*2*math.pi/5);c.move_to(-.24,.05);c.curve_to(-.2,-.4,-.13,-.75,0,-.92);c.curve_to(.13,-.75,.2,-.4,.24,.05);c.close_path();c.set_source(sp.lin(-.2,0,.2,0,(0,'#b0b0b0'),(.5,'#ffffff'),(1,'#a0a0a0')));c.fill()
        sp.col(c,'#fff6e8',.45);c.set_line_width(.045);c.move_to(0,-.12);c.line_to(0,-.66);c.stroke()
        c.restore()
    return sp.done(f)
if __name__=='__main__':
    for k in sys.argv[1:]:
        import time;t=time.time();globals()[k]();print(k,round(time.time()-t,1),'s')
