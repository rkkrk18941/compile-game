# the grounds of the places: python3 ground.py wood forest lava ice grave tower stars sea
import sys,os,numpy as np,cv2,math
from noise import *
import noise,sprites as sp
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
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
def forest():
    seed(21);n=N;r=noise.rng;big=unit(fbm(n,1.5,2.4));mid=fbm(n,5,1.9);fine=fbm(n,30,.7);t=.5*big+.12*mid+.09*fine+.22
    img=ramp(np.clip(t,0,1),[(0,'#0d1a1c'),(.3,'#16302a'),(.55,'#254a33'),(.8,'#3c6a3a'),(1,'#5d8a45')]);H=big*.5+mid*.10+fine*.05
    soil=smooth(.15,.75,mid-.4*fine)*smooth(.62,.35,big);img=mix(img,ramp(np.clip(.5+.2*fine,0,1),[(0,'#15100f'),(1,'#46352a')]),soil*.75)
    S=[sp.leaf(),sp.leaf(w=.26),sp.oak(),sp.clover(3),sp.clover(4),sp.fern(),sp.pebble(r),sp.pebble(r),sp.flower(5),sp.flower(6,'#ffd0f0'),sp.twig(r),sp.twig(r),sp.tuft(r),sp.tuft(r,22)]
    def put(k,cnt,s0,s1,cols,sh=(2,3,2.2,.5),hv=.55,al=1):
        for _ in range(cnt):stamp(img,S[k if isinstance(k,int) else k[int(r.integers(len(k)))]],*(r.random(2)*n),r.uniform(0,360),r.uniform(s0,s1),hexc(cols[int(r.integers(len(cols)))])*r.uniform(.75,1.1),al,sh,H,hv)
    put([12,13],760,.30,.62,['#1d3f2c','#28543a','#336443','#1a3a38','#3f7043'],(1,2,2,.35),.35,.92)
    put([3,4],330,.13,.24,['#3f7d4c','#4f9455','#357055','#6aa65c'])
    put(5,64,.42,.75,['#2f6a45','#3b7d4a','#286052'])
    put([0,1,2],300,.13,.26,['#4a6b36','#6f7d3a','#7a5a34','#8a6a3c','#3f6a40','#5c4632'])
    put([6,7],70,.09,.25,['#6d7a80','#59656e','#808a84'],(2,3,2.5,.6),.8)
    put([10,11],26,.5,.95,['#4a3428','#5a4030','#3a2a26'],(2,3,2,.55),.7)
    put([8,9],44,.10,.16,['#e8f0ff','#cfd8ff','#ffd7ee'],(1,2,2,.4))
    img*=(.80+.34*unit(fbm(n,1.5,2.2)))[...,None];save(OUT+'forest.webp',img,76);save(OUT+'forest-n.webp',normal(blur(H,1),3.2),78,size=512)
def lava():
    seed(31);n=N;r=noise.rng;pts=scatter(n,400,122);w1=fbm(n,2,3.0,hi=30)*17+fbm(n,14,2.4,hi=90)*3;w2=fbm(n,2,3.0,hi=30)*17+fbm(n,14,2.4,hi=90)*3;a,b,i,_=cells(n,pts,w1,w2);e=(b-a)*.5
    gap=1.3+3.3*unit(fbm(n,3,2.6,hi=30))**2+.55*fbm(n,20,2.0,hi=120);tone=r.uniform(0,1,len(pts))[i];lift=r.uniform(.3,1,len(pts))[i];big=unit(fbm(n,2,2.4));g=fbm(n,8,1.7);f=fbm(n,50,.7);pit=smooth(1.5,2.6,fbm(n,26,1.0))
    t=np.clip(.30+.20*tone+.12*g+.055*f+.14*big-.18*pit,0,1);img=ramp(t,[(0,'#0c080c'),(.35,'#20161d'),(.65,'#382932'),(1,'#665250')])
    top=smooth(gap,gap+13,e);H=top*(.55+.45*lift)+g*.05-pit*.12+f*.02
    img*=(.42+.58*top)[...,None];heat=np.exp(-np.maximum(e-gap,0)/8.);img+=heat[...,None]*np.array([.62,.15,.03])*.55;img+=(np.exp(-np.maximum(e-gap,0)/2.6))[...,None]*np.array([.9,.38,.07])*.55
    al=smooth(gap-1.6,gap+.6,e);small=np.abs(fbm(n,5,2.0));vein=(1-smooth(.012,.05,small))*smooth(.62,.8,unit(fbm(n,2,2.2)))*(e>gap+3);img=mix(img,np.ones_like(img)*np.array([1,.45,.1]),vein*.75)
    save(OUT+'lava.webp',img,78,al);save(OUT+'lava-n.webp',normal(blur(H,1),4.2),80,size=512)
    # what glows underneath
    m=512;seed(32);p=scatter(m,60,58);d1=fbm(m,2,2.2)*16;d2=fbm(m,2,2.2)*16;a,b,_,_=cells(m,p,d1,d2);c=unit(.55*unit(b-a)+.45*unit(fbm(m,3,2.0)));save(OUT+'lava-flow.webp',ramp(1-c,[(0,'#c22d05'),(.35,'#f0560c'),(.62,'#ff9a1f'),(.85,'#ffd65a'),(1,'#fff6c0')]),80)
def ice():
    seed(41);n=N;r=noise.rng;big=unit(fbm(n,1.5,3.2,hi=30));mid=fbm(n,4,2.6,hi=80);t=np.clip(.12+.5*big+.06*mid,0,1);img=ramp(t,[(0,'#071d3a'),(.3,'#0e3459'),(.6,'#1a567f'),(.85,'#3582a6'),(1,'#6fb4cb')])
    x,y=grid(n);H=np.zeros((n,n),np.float32)
    for cnt,mind,amp,wid,op,sd in ((13,250,44,2.4,.95,1),(44,132,26,1.35,.62,2),(150,70,14,.8,.34,3)):
        p=scatter(n,cnt,mind);d1=fbm(n,2,2.9,hi=26)*amp+fbm(n,12,2.4,hi=110)*2.6;d2=fbm(n,2,2.9,hi=26)*amp+fbm(n,12,2.4,hi=110)*2.6;a,b,i,_=cells(n,p,d1,d2);e=(b-a)*.5;keep=smooth(.2,.6,unit(fbm(n,2,3.0,hi=12)));w=wid*(.55+.9*unit(fbm(n,4,2.4,hi=60)));line=np.exp(-(e/w)**2);veil=np.exp(-e/(w*10))*.26;img=mix(img,np.ones_like(img)*hexc('#e9fbff'),np.clip(line*op*keep+veil*op*keep,0,1));H-=line*.5*keep
        shade=r.uniform(-.05,.05,len(p))[i];img+=shade[...,None]*.8
    for k in range(34): # bubbles caught in the ice, one above the other
        X,Y=r.random(2)*n
        for q in range(int(r.integers(3,9))):
            X+=r.normal(0,17);Y+=r.normal(0,17);R=r.uniform(2.5,11);dx=(x-X+n/2)%n-n/2;dy=(y-Y+n/2)%n-n/2;d=np.sqrt(dx*dx+dy*dy);m=d<R*1.6
            a=(1-smooth(R*.86,R,d));rim=np.exp(-((d-R*.88)/(R*.13+.6))**2);v=np.clip(a*.20+rim*.55,0,1)*r.uniform(.45,.9);img=np.where(m[...,None],mix(img,np.ones_like(img)*hexc('#f3feff'),v),img)
    s=unit(fbm(n,2,3.6,hi=14))*.93+.07*unit(fbm(n,9,2.4,hi=70));snow=smooth(.66,.86,s)*.92;f=fbm(n,60,.5);white=ramp(np.clip(.72+.05*f+.5*(s-.72),0,1),[(0,'#7fa9cc'),(.55,'#c5def0'),(1,'#f7fcff')]);img=mix(img,white,snow*.93);H+=snow*(.35+.8*(s-.6))+f*.012*snow
    spark=(f>3.05)&(snow>.5);img[spark]=1;save(OUT+'ice.webp',img,80);save(OUT+'ice-n.webp',normal(blur(H,1.4),4.0),80,size=512)
def grave():
    seed(51);n=N;r=noise.rng;big=unit(fbm(n,1.5,2.4));mid=fbm(n,6,1.8);fine=fbm(n,36,.7);t=np.clip(.22+.42*big+.10*mid+.07*fine,0,1);img=ramp(t,[(0,'#120c1c'),(.35,'#271b33'),(.65,'#3c2c44'),(1,'#5f4a56')]);H=big*.4+mid*.12+fine*.05
    S=[sp.tuft(r,15,.95,.6),sp.tuft(r,20,.9,.45),sp.tuft(r,12,.95,.8),sp.maple(),sp.oak(),sp.leaf(),sp.pebble(r),sp.pebble(r),sp.twig(r),sp.twig(r)]
    def put(k,cnt,s0,s1,cols,sh=(2,3,2.2,.5),hv=.55,al=1,where=None):
        c=0
        while c<cnt:
            p=r.random(2)*n
            if where is not None and where[int(p[1])%n,int(p[0])%n]<r.random():continue
            stamp(img,S[k[int(r.integers(len(k)))]],*p,r.uniform(0,360),r.uniform(s0,s1),hexc(cols[int(r.integers(len(cols)))])*r.uniform(.75,1.12),al,sh,H,hv);c+=1
    gr=smooth(.35,.65,unit(fbm(n,2,2.2)))
    put([0,1,2],900,.28,.62,['#34305a','#2c3a58','#443a68','#2a4452','#52406c'],(1,3,2.4,.42),.4,.95,gr*.92+.08)
    put([6,7],120,.10,.34,['#5c5468','#6e6678','#4a4458'],(2,3,3,.6),.85)
    put([8,9],30,.5,1.0,['#33242e','#43303a'],(2,3,2,.55),.7)
    put([3,4,5],270,.15,.30,['#c9571d','#a83a1c','#d98a2b','#8a2c2c','#7a4522','#b8691f'],(2,4,2.6,.62),.65)
    img*=(.78+.36*unit(fbm(n,1.5,2.2)))[...,None];save(OUT+'grave.webp',img,76);save(OUT+'grave-n.webp',normal(blur(H,1),3.0),78,size=512)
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
def sea():
    seed(71);n=N;r=noise.rng;x,y=grid(n);big=unit(fbm(n,1.5,3.0,hi=40));w=fbm(n,2,3.0,hi=24)*26;w2=fbm(n,3,2.6,hi=60)*6;v=(y*8/n+x*2/n)*1.0+(w+w2)/ (n/8);s=v-np.floor(v);rip=np.where(s<.68,s/.68,(1-s)/.32);rip=rip*rip*(3-2*rip);am=.35+.65*unit(fbm(n,2,2.8,hi=16));fine=fbm(n,120,.4);mid=fbm(n,8,2.0)
    t=np.clip(.26+.30*rip*am+.26*big+.03*fine+.04*mid,0,1);img=ramp(t,[(0,'#0a2c3f'),(.35,'#1f5d66'),(.65,'#4f8f83'),(.85,'#8fb896'),(1,'#d4ddb0')]);H=rip*am+fine*.02
    S=[sp.pebble(r),sp.pebble(r),sp.pebble(r),shell(),starfish(),sp.twig(r),shell2()]
    def put(k,cnt,s0,s1,cols,sh=(2,3,2.4,.5),hv=.8,al=1):
        for _ in range(cnt):stamp(img,S[k[int(r.integers(len(k)))]],*(r.random(2)*n),r.uniform(0,360),r.uniform(s0,s1),hexc(cols[int(r.integers(len(cols)))])*r.uniform(.8,1.1),al,sh,H,hv)
    put([0,1,2],210,.05,.16,['#5c8f92','#80a8a0','#c2c6a4','#48707c','#9a8f9a']);put([3,6],34,.16,.30,['#f6d9c4','#f2b7ae','#e9e3cf','#d9b6e0']);put([4],11,.32,.48,['#e8764f','#d9566b','#e8a04a']);put([5],14,.3,.55,['#2c5a5c','#24484e'])
    save(OUT+'sea.webp',img,78);save(OUT+'sea-n.webp',normal(blur(H,1.2),2.6),78,size=512)
    m=512;seed(72);q=np.zeros((m,m),np.float32)
    for k in range(2):
        p=scatter(m,70,52);d1=fbm(m,2,2.8,hi=20)*15;d2=fbm(m,2,2.8,hi=20)*15;a,b,_,_=cells(m,p,d1,d2);q+=np.exp(-(b-a)/5.5)**1.25
    q=blur(np.clip(q,0,1.4),1.1);q/=q.max();save(OUT+'sea-light.webp',np.repeat((q**1.15)[...,None],3,-1),70)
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
        sp.col(c,'#fff6e8',.85)
        for k in range(5):c.arc(0,-.15-k*.14,.035-.004*k,0,7);c.fill()
        c.restore()
    return sp.done(f)
if __name__=='__main__':
    for k in sys.argv[1:]:
        import time;t=time.time();globals()[k]();print(k,round(time.time()-t,1),'s')
