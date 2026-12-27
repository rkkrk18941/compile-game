# all sounds of the witches' table, made from scratch: wood, parchment, bubbles, iron, strings, voices, one stone room around them.
# Writes spells.wav, places.wav and table.json (the numbers in ../../se.js). Then: ffmpeg -i spells.wav -c:a libmp3lame -b:a 104k spells.mp3
from synth import *
import synth,sys,json,subprocess
P=lambda *f:np.array(f,np.float64)
def tick(f=900,s=.16,body=.35,hard=.5):
    y=modes(s,P(1,2.33,3.71,5.1)*f*R.uniform(.97,1.03),P(.085,.05,.032,.02),P(1,.5*hard+.2,.42*hard,.2*hard));y+=modes(s,P(238,411)*R.uniform(.95,1.05),P(.12,.07),P(body,body*.5));n=int(.004*SR);c=noise(.004)*np.linspace(1,0,n);return put(y,lp(c,6000),0,.5*hard)
def paper(s,lo=900,hi=7000,rough=.8,grain=60,e=None):
    n=noise(s);m=1+rough*np.clip(bp(noise(s),40,190)*3.2,-1.2,2.5);y=bp(n*np.clip(m,0,None),lo,hi,1);k=zero(s)
    for _ in range(int(grain*s*4)):put(k,noise(.0022)*np.exp(-np.arange(int(.0022*SR))/22),R.random()*s*.95,R.uniform(.4,2.2)*R.random())
    y=y+hp(k,1800,1)*.9;return y*(line(s,(0,0),(.18*s,1),(.55*s,.75),(s,0)) if e is None else e)
def thud(s=.3,f=(118,186,290,418),g=1.0):return modes(s,P(*f)*R.uniform(.97,1.03),P(.24,.17,.1,.06),P(1,.6,.35,.2)*g)+lp(noise(s),420)*env(s,.002,.022)*.8*g
def boom(s=1.6,f0=128,f1=62,d=.36):
    t=T(s);f=f1+(f0-f1)*np.exp(-t/.07);ph=2*np.pi*np.cumsum(f)/SR;y=np.sin(ph)*env(s,.004,d);return y*.8+(.42*np.sin(2*ph+.3)+.36*np.sin(3*ph+.8)+.22*np.sin(5*ph))*env(s,.004,d*.55)+bp(noise(s),130,620)*env(s,.003,.075)*1.5
def liquid(s,n,lo=230,hi=1500,e=None,p=1.6,rise=2.2):
    """n bubbles spread the way the curve says"""
    if e is None:t=R.random(n)*s*.86
    else:
        x=np.linspace(0,s,400);w=np.interp(x,[a for a,_ in e],[b for _,b in e]);c=np.cumsum(w);t=np.interp(R.random(n)*c[-1],c,x)
    return bubbles(s,np.sort(t),lo,hi,rise=rise,p=p)
def stream(s,e,lo=350,hi=2600):
    m=1+.5*np.clip(bp(noise(s),6,28)*6,-1.4,1.6);return bp(noise(s)*m,lo,hi,1)*line(s,*e)
def caw(s=.24,f=300):
    t=T(s);ff=f*(1+.16*np.sin(np.pi*np.minimum(1,t/s))-.12*t/s);ph=np.cumsum(ff)/SR;x=2*(ph%1)-1;x=x+noise(s)*.35;x*=1-.62*(np.sin(2*np.pi*np.cumsum(np.full(len(t),74.)+noise(s)*0)/SR)>.1);y=bp(x,820,1180)*1.0+bp(x,1450,1950)*.9+bp(x,2600,3300)*.35;return y*line(s,(0,0),(.022,1),(.6*s,.85),(s,0))
def wind(s,lo,hi,e,q=2.6,rate=.5):
    t=T(s);f=lo+(hi-lo)*(.5+.5*np.sin(2*np.pi*rate*t+R.uniform(0,6))*.7+.15*np.sin(2*np.pi*rate*2.7*t+R.uniform(0,6)));x=noise(s);return (sweep(x,f,q)+.55*sweep(x,f*1.52,q*1.3))*line(s,*e)
def owl(f=372):
    def h(d,g,bend):
        t=T(d);ff=f*(1+bend*np.sin(np.pi*t/d)-.03*t/d);ph=2*np.pi*np.cumsum(ff)/SR;return (np.sin(ph)+.16*np.sin(2*ph)+.05*np.sin(3*ph)+lp(hp(noise(d),250),900)*.10)*line(d,(0,0),(.22*d,1),(.7*d,.8),(d,0))*g
    y=zero(1.75);put(y,h(.30,.8,.05),.0);put(y,h(.13,.55,.03),.46);put(y,h(.13,.6,.03),.64);put(y,h(.55,1,.06),.86);return y
def church(f=186,s=3.2):return modes(s,P(.5,1,1.19,1.5,2,2.51,3.01,4.1)*f,P(3.6,3.0,2.2,1.7,1.5,.9,.7,.4),P(.55,.8,.75,.35,.8,.3,.25,.12))+bp(noise(s),600,3000)*env(s,.001,.012)*.5
def fireplace(s):
    y=lp(noise(s),260)*(.5+.3*np.clip(lp(noise(s),3)*60,-1,1))*.5
    for _ in range(int(17*s)):
        d=R.uniform(.003,.018);k=bp(np.concatenate([noise(d),np.zeros(400)]),R.uniform(700,1800),R.uniform(3200,7500),1);put(y,k*np.exp(-np.arange(len(k))/(d*SR*.3)),R.random()*s*.96,R.pareto(2.2)*.55+.15)
    return y
harp=lambda f,s=1.6,b=.5:pluck(f,s,t60=1.9*(220/f)**.35,bright=b,pos=.2+R.uniform(-.03,.05))*line(s,(0,1),(s*.7,.8),(s,0))
N=lambda m:440*2**((m-69)/12)

def tok(v):return pan(tick(P(820,980,700)[v],hard=.45),(-.1,.1,0)[v])
def card(v):s=.24;return pan(put(paper(s,1100,7500,grain=80)*.9,thud(.12,(170,260,390,520),.22),.12),(-.12,.12)[v])
def flip(v):
    s=.42;y=zero(s);w=.27;put(y,sweep(noise(w),line(w,(0,500),(.12,2300),(w,800)),1.0)*line(w,(0,0),(.12,1),(w,.1))*(1+.45*np.sin(2*np.pi*31*T(w))),0,.8);put(y,paper(.16,1500,8000,grain=70),.05,.5);put(y,bp(noise(.06),450,4200)*env(.06,.001,.011),.235,1.5);put(y,thud(.16,(140,220,330,470)),.235,.4);return pan(y,(.1,-.1)[v])
def lay():
    s=1.2;y=zero(s);put(y,paper(.13,1200,7000,grain=60),0,.45);put(y,bp(noise(.08),350,3800)*env(.08,.001,.014),.10,1.6);put(y,thud(.35),.10,1.1);t=T(1.0);h=sum(np.sin(2*np.pi*f*t+k)*a for k,(f,a) in enumerate([(110,1),(110.8,.8),(165,.6),(165.7,.45),(220,.4),(330.4,.22)]))*line(1.0,(0,0),(.09,1),(.35,.55),(1,0));put(y,h,.12,.30);return wet(y,ROOM,.22,1.5)
def reveal():
    s=2.2;y=zero(s)
    for k,t in enumerate((0,.075,.15,.21)):put(y,flip(k%2).mean(1),t*.9,.34-.04*k)
    put(y,boom(1.7),.24,.95);sw=choir(1.9,[N(50),N(57),N(62),N(65)],5)*line(1.9,(0,0),(.32,1),(.8,.55),(1.9,0));put(y,sw,.16,.55);sh=hp(sweep(noise(1.1),line(1.1,(0,1400),(.35,6200),(1.1,3000)),.9),1200)*line(1.1,(0,0),(.3,1),(1.1,0));put(y,sh,.05,.13);return wet(y,HALL,.30,2.9)
def brew(v):
    s=1.15;y=zero(s);y+=liquid(s,46,240,1250,[(0,1),(.25,1),(.7,.35),(1.15,0)])*.95;y+=liquid(s,7,125,255,[(0,1),(.5,1),(.9,0)],1.0,1.4)*1.25;y+=hp(noise(s),3200,1)*line(s,(0,0),(.05,.10),(.35,.05),(s,0));put(y,modes(.7,P(176,402,655,1010,1480),P(.5,.36,.24,.15,.09),P(.55,.4,.25,.14,.07)),.0,.42)
    for k,f in enumerate(((50,57),(53,57),(45,52))[v]):put(y,harp(N(f),1.1,.35),.05+.03*k,.55)
    return wet(y,ROOM,.24,1.7)
def swap(v):s=.42;y=liquid(s,9,300,1000,[(0,1),(.18,.6),(.3,0)])*1.0;put(y,tick(840 if v else 960,hard=.4),0,.7);return wet(y,SMALL,.22,.6)
def back():
    s=.62;x=liquid(s,26,260,1100,[(0,1),(.3,.7),(.6,.1)])+stream(s,((0,1),(.4,.3),(s,0)),500,3000)*.5;y=np.concatenate([x[::-1]*line(s,(0,.05),(.5,1),(s,.9)),np.zeros(int(.25*SR))]);put(y,thud(.2,(130,205,300,420)),.60,.55);return wet(y,ROOM,.2,1.2)
def potion():
    s=1.35;y=zero(s);t=T(.09);put(y,np.sin(2*np.pi*np.cumsum(430+2600*t)/SR)*np.exp(-t/.013),.0,1.2);put(y,bp(noise(.03),500,5000)*env(.03,.0005,.006),0,1.1);put(y,modes(.35,P(1220,2740,4360),P(.16,.1,.06),P(.4,.2,.1)),.004,.35)
    for k in range(8):put(y,liquid(.16,5,(300+k*32),(620+k*60),None,1,2.6),.20+k*.095+R.uniform(-.01,.01),.8*(1-k*.05))
    y+=stream(s,((0,0),(.18,0),(.26,1),(.9,.6),(1.1,0),(s,0)),700,3600)*.22;return wet(y,ROOM,.2,1.7)
def raven():
    s=1.5;L_=zero(s);R_=zero(s)
    for k in range(7):
        d=.105;w=sweep(noise(d),line(d,(0,260),(.04,760),(d,240)),.8)*line(d,(0,0),(.035,1),(d,0))*1.2+bp(noise(d),1800,6500,1)*line(d,(0,0),(.03,1),(.07,.25),(d,0))*.30;a=(1-k*.115);p=k/6;put(L_,w,.02+k*.118,a*np.cos(p*1.5));put(R_,w,.02+k*.118,a*np.sin(.25+p*1.3))
    y=wet(np.stack([L_,R_],-1),ROOM,.18,1.9);c=zero(1.9);put(c,caw(.23,318),.62);put(c,caw(.29,300),.98);y+=wet(pan(c,.45),HALL,.55,1.9)*.30;return y
def book():
    s=1.5;y=zero(s);put(y,thud(.3,(120,190,300,450)),0,.7);t=.06
    for k in range(11):put(y,paper(.075-.003*k,1000,6800,grain=130),t,.85-.045*k);t+=.085-.0045*k
    put(y,thud(.2,(150,230,340,500)),t+.03,.5);put(y,choir(1.4,[N(45),N(52),N(57)],5,((330,.12),(840,.12),(2400,.1),(3100,.1)),(1,.35,.06,.03))*line(1.4,(0,0),(.4,1),(1.4,0)),.12,.42);return wet(y,ROOM,.28,2.0)
def cubes(n,s,rate=.055):
    y=zero(s);t=0
    for k in range(n):
        f=R.uniform(680,1250);t0=t;g=1
        for b in range(3):put(y,tick(f*(1+.02*b),hard=.75,body=.55),t0,g*.8);t0+=.085*.62**b*R.uniform(.8,1.2);g*=.42
        t+=rate*R.uniform(.7,1.4)
    return y
def drop():return wet(cubes(3,.75,.075),SMALL,.25,.9)
def hands():
    s=.85;l=zero(s);r=zero(s)
    for k in range(4):x=paper(.2,1000,7200,grain=80);p=k/3;put(l,x,.02+k*.11,.35+.65*p);put(r,x,.02+k*.11,1-.65*p);put(l,thud(.12,(170,260,390,520),.2),.15+k*.11);put(r,thud(.12,(170,260,390,520),.2),.15+k*.11)
    return wet(np.stack([l,r],-1),SMALL,.18,1.0)
FLY,TILT=.90,.24
def pour():
    s=3.1;y=zero(s);y+=np.concatenate([sweep(noise(FLY+.25),line(FLY+.25,(0,160),(FLY*.6,760),(FLY+.25,240)),1.1)*line(FLY+.25,(0,0),(FLY*.55,1),(FLY+.25,0)),np.zeros(len(y)-int((FLY+.25)*SR))])[:len(y)]*1.0
    put(y,modes(1.2,P(148,352,571,893,1310,1870),P(1.0,.7,.5,.34,.2,.12),P(.6,.5,.35,.22,.13,.07)),FLY-.02,.7);t0=FLY+TILT*.55
    put(y,stream(1.35,((0,0),(.10,1),(.45,.75),(.9,.2),(1.35,0)),260,2300),t0,1.25);put(y,liquid(1.45,120,190,1300,[(0,.2),(.12,1),(.6,.8),(1.3,.1)]),t0,1.35);put(y,liquid(1.2,12,95,220,[(0,1),(.7,1),(1.1,0)],1,1.3),t0+.05,1.2);put(y,cubes(13,1.25,.052),t0+.16,.55);put(y,boom(.9,110,64,.18),t0+.1,.35);return wet(y,ROOM,.26,3.4)
def score():
    s=1.9;y=zero(s)
    for k,m in enumerate((50,53,56,59,62,65,68,71,74)):put(y,harp(N(m),1.5,.55),k*.043,.42+.05*k)
    put(y,modes(1.9,P(131,197,328,529,747,976),P(1.7,1.4,1.0,.65,.42,.3),P(.7,.6,.5,.34,.22,.14))*line(1.9,(0,0),(.03,1),(1.9,.9)),.0,.55);sh=hp(sweep(noise(.9),line(.9,(0,2500),(.4,7200),(.9,4500)),1.2),2200)*line(.9,(0,0),(.25,1),(.9,0));put(y,sh,.05,.10);return wet(y,HALL,.32,2.4)
def win():
    s=3.6;y=zero(s);put(y,boom(1.8,140,65,.42),0,1.0);put(y,boom(1.8,150,73,.48),.86,1.0)
    for ch,t,d,g in (((38,45,50,53,57,62),0,1.15,.95),((34,46,50,53,58,62),.42,.85,.8),((38,45,50,54,57,62,66,69),.86,2.7,1.25)):put(y,choir(d,[N(m) for m in ch],4)*line(d,(0,0),(.10,1),(d*.55,.8),(d,0)),t,g)
    for k,m in enumerate((50,54,57,62,66,69,74,78,81,86)):put(y,harp(N(m),1.7,.6),.86+k*.052,.40)
    put(y,modes(2.6,P(110,166,276,444,628,820,1140),P(2.4,2.0,1.4,.9,.6,.4,.25),P(.8,.6,.5,.36,.24,.16,.1)),.86,.6);return wet(y,HALL,.32,4.0)
def knock():
    s=1.0;y=zero(s)
    for k,t in enumerate((0,.21,.42)):put(y,modes(.35,P(108,187,305,512,880)*(1+.01*k),P(.26,.19,.12,.07,.04),P(1,.75,.5,.3,.2))+bp(noise(.35),300,2600)*env(.35,.0006,.007)*1.3,t,(.85,.8,1)[k])
    return wet(y,ROOM,.25,1.5)
def hello():
    y=zero(1.6)
    for k,m in enumerate((45,52,57,60)):put(y,harp(N(m),1.4,.45),k*.07,.6)
    y+=np.pad(liquid(.8,16,240,900,[(0,.2),(.2,1),(.7,0)]),(0,len(y)-int(.8*SR)))*.5;return wet(y,HALL,.3,2.0)
S=3.2;FADE=((0,0),(.35,1),(2.2,.9),(S,0))
def arrive_atelier():
    y=fireplace(S)*line(S,*FADE)*1.1;put(y,liquid(2.6,34,150,620,None,1,1.5)*.55,.3);put(y,tick(620,.2,.8),.55,.35)
    for k,m in enumerate((45,52,57,60,64)):put(y,harp(N(m),1.9,.4),.75+k*.13,.38)
    return wet(y,ROOM,.25,S)
def arrive_forest():
    y=wind(S,240,620,FADE,1.6,.35)*.30;t=T(S);cr=np.sin(2*np.pi*4350*t)*np.clip(np.sin(2*np.pi*27*t),0,1)**2*(np.sin(2*np.pi*1.45*t+.6)>.15);y=pan(y)+pan(lp(cr,8000)*line(S,*FADE)*.045,.7)+pan(np.sin(2*np.pi*4710*t)*np.clip(np.sin(2*np.pi*31*t),0,1)**2*(np.sin(2*np.pi*1.1*t+2)>.3)*line(S,*FADE)*.03,-.8);o=zero(S);put(o,owl(),.55);return wet(y,SMALL,.1,S)+wet(pan(o,-.35),HALL,.5,S)*.8
def arrive_tower():
    y=zero(S);put(y,choir(3.0,[N(57),N(64),N(69),N(71)],6,((420,.1),(900,.1),(2600,.1),(3400,.1)),(1,.5,.10,.06))*line(3.0,(0,0),(1.0,1),(3.0,0)),.1,.8)
    for k,m in enumerate((81,76,73,71,69,64,61,57)):put(y,harp(N(m),1.6,.28),.35+k*.09,.26)
    put(y,hp(sweep(noise(1.5),line(1.5,(0,7500),(1.5,1500)),2.2),1200)*line(1.5,(0,0),(.12,1),(1.5,0)),.3,.12);return wet(y,HALL,.42,S)
def arrive_grave():
    y=wind(S,200,520,FADE,2.4,.4)*.5;b=zero(S);put(b,church(174,2.9),.25);c=zero(S);put(c,caw(.25,285),1.55);put(c,caw(.21,300),1.92);return wet(y,ROOM,.15,S)+wet(pan(lp(b,2600),-.3),HALL,.55,S)*.62+wet(pan(c,.6),HALL,.6,S)*.26
def arrive_lava():
    y=lp(noise(S),95,3)*line(S,*FADE)*2.6+bp(noise(S),110,300,1)*line(S,*FADE)*(.6+.35*np.clip(lp(noise(S),2.5)*60,-1,1))*1.5;y+=boom(S,96,55,.7)*.55;put(y,liquid(2.8,30,70,260,None,1,1.2),.2,1.1);y+=fireplace(S)*line(S,*FADE)*.35;return wet(y,HALL,.25,S)
def arrive_ice():
    y=wind(S,420,1150,FADE,3.4,.45)*.55;g=zero(S)
    for k in range(9):put(g,modes(1.3,P(1,2.76,5.4)*N((69,72,76,79,81)[int(R.integers(5))]),P(1.2,.5,.2),P(1,.22,.06))*line(1.3,(0,0),(.012,1),(1.3,1)),.45+k*.19+R.uniform(-.05,.05),R.uniform(.05,.13))
    return wet(y,ROOM,.2,S)+wet(pan(g,.2),HALL,.55,S)
def arrive_sea():
    y=lp(noise(S),240,2)*line(S,*FADE)*.8;put(y,liquid(2.9,60,170,780,[(0,.3),(.5,1),(1.4,.4),(2.9,.1)],1,1.6),.1,.9);t=T(2.2);f=line(2.2,(0,118),(.7,205),(1.4,168),(2.2,136));ph=2*np.pi*np.cumsum(f*(1+.006*np.sin(2*np.pi*5.2*t)))/SR;w=(np.sin(ph)+.35*np.sin(2*ph)+.15*np.sin(3*ph))*line(2.2,(0,0),(.4,1),(1.5,.8),(2.2,0));put(y,w,.75,.34);return wet(lp(y,2600),HALL,.4,S)
def bamboo(s=.5):return modes(s,P(398,1010,1720,2620)*R.uniform(.98,1.02),P(.13,.07,.045,.03),P(1,.55,.3,.18))+bp(noise(s),350,2400)*env(s,.0006,.010)*.9
def bell(f,s,g=(1,.6,.35,.2,.1),d=(1.8,1.2,.8,.5,.3)):return modes(s,P(1,2.0,2.76,4.07,5.4)*f,P(*d),P(*g))*line(s,(0,0),(.004,1),(s*.9,1),(s,0))
def arrive_sakura():
    y=wind(S,230,560,FADE,1.7,.35)*.26;t=T(S);cr=np.sin(2*np.pi*3950*t)*np.clip(np.sin(2*np.pi*19*t),0,1)**2*np.clip(np.sin(2*np.pi*.62*t+.4),0,1);y=pan(y)+pan(cr*line(S,*FADE)*.030,.75);k=zero(S)
    for q,(tt,m,g) in enumerate(((.42,50,.8),(.42,62,.7),(.74,69,.62),(.92,70,.60),(1.10,74,.66),(1.44,70,.5),(1.60,69,.55),(1.78,67,.5),(1.96,63,.55),(2.14,62,.7))):put(k,pluck(N(m)*(1+.004*(q%2)),min(1.7,S-tt),t60=1.5*(220/N(m))**.25,bright=.72,pos=.11),tt,g)
    b=zero(S);put(b,bamboo(),2.52);return wet(y,SMALL,.1,S)+wet(pan(k,-.15),ROOM,.30,S)*.62+wet(pan(b,.55),HALL,.55,S)*.85
def arrive_candy():
    y=zero(S)
    for q,(m,b) in enumerate(((72,0),(76,1),(79,2),(84,3),(83,4),(79,5),(81,6),(84,7),(88,9),(91,9.0),(84,9))):put(y,modes(1.5,P(1,3.98,9.1)*N(m)*R.uniform(.999,1.001),P(1.25,.42,.12),P(1,.20,.05))*line(1.5,(0,0),(.003,1),(1.3,1),(1.5,0)),.34+b*.165,.5)
    pop=zero(S)
    for k in range(9):put(pop,liquid(.12,2,600+k*60,1500,None,1,3.4),.18+k*.27+R.uniform(-.05,.05),1.1)
    g=zero(S)
    for _ in range(130):put(g,hp(noise(.0035),3800,1)*np.exp(-np.arange(int(.0035*SR))/30),.10+R.random()**1.4*1.5,R.uniform(.05,.28))
    c=zero(S)
    for k in range(3):x=paper(.05,700,5200,grain=260)*1.2;put(x,thud(.05,(260,410,600,820),.25),0);put(c,x,1.98+k*.055,.35)
    return wet(pan(y,.05),HALL,.30,S)+wet(pan(pop,-.35),SMALL,.25,S)*.8+wet(pan(g,.4),SMALL,.2,S)*.7+wet(pan(c,.3),SMALL,.2,S)*.5
def arrive_cloud():
    y=wind(S,360,1000,FADE,1.3,.28)*.30;c=zero(S);put(c,choir(3.05,[N(60),N(67),N(72),N(76),N(79)],6,((560,.11),(980,.11),(2600,.1),(3300,.1)),(1,.45,.10,.05))*line(3.05,(0,0),(1.15,1),(2.0,.8),(3.05,0)),.05,.75);h=zero(S)
    for k,m in enumerate((60,64,67,69,72,76,79,81,84,88)):put(h,harp(N(m),1.5,.34),.62+k*.078,.30)
    put(h,bell(N(91),1.2),1.62,.10);put(h,bell(N(96),1.0),1.86,.07);return wet(pan(y),SMALL,.1,S)+wet(c+h,HALL,.44,S)
def arrive_desert():
    y=wind(S,150,430,FADE,2.0,.42)*.55+hp(bp(noise(S),2600,7800,1)*(.5+.5*np.clip(lp(noise(S),1.6)*90,-1,1)),2200)*line(S,*FADE)*.085;d=zero(S)
    for t,k,g in ((.40,0,1),(.78,1,.5),(.97,1,.62),(1.18,0,.9),(1.58,1,.6),(1.96,0,1),(2.15,1,.45),(2.34,1,.55)):put(d,boom(.55,118,76,.11)*.9 if k==0 else modes(.18,P(420,690,1130,1730),P(.09,.07,.05,.03),P(.6,.6,.4,.25))+bp(noise(.18),900,4200)*env(.18,.0008,.014)*.7,t,g)
    o=zero(S)
    for t,m,g in ((.58,50,.7),(.58,57,.5),(1.0,62,.75),(1.18,63,.6),(1.38,66,.75),(1.62,67,.6),(1.80,66,.7),(1.96,63,.6),(2.14,62,.85)):put(o,pluck(N(m),1.0,t60=.62,bright=.62,pos=.17),t,g)
    z=zero(S);put(z,modes(1.0,P(2870,4380,6120,7350),P(.9,.7,.5,.35),P(.5,.4,.3,.2)),1.96,.10);return wet(pan(y),ROOM,.15,S)+wet(pan(d,-.2),ROOM,.25,S)*.8+wet(pan(o,.15),ROOM,.30,S)*.62+wet(pan(z,.6),HALL,.5,S)*.5
def arrive_clock():
    y=zero(S)
    for k in range(9):put(y,tick(1180 if k%2 else 900,.16,.5,.7),.16+k*.33,.75 if k<7 else .5)
    r=zero(S)
    for k in range(int(2.7*15)):put(r,tick(2350+R.uniform(-200,200),.04,.1,.8),.12+k/15+R.uniform(-.004,.004),.10+.05*np.sin(k*.4))
    g=lp(noise(S),180,3)*line(S,*FADE)*.5;b=zero(S);put(b,church(262,2.0),1.02,.30)
    def cu(f,d,g):t=T(d);ff=f*(1+.012*np.sin(np.pi*t/d));ph=2*np.pi*np.cumsum(ff)/SR;return (np.sin(ph)+.10*np.sin(2*ph)+.16*np.sin(3*ph)*np.exp(-t/.03)+bp(noise(d),f*.8,f*2.4)*.07)*line(d,(0,0),(.02,1),(d*.6,.8),(d,0))*g
    c=zero(S)
    for k in range(2):put(c,cu(N(79),.17,.9),1.42+k*.72);put(c,cu(N(75),.26,1.0),1.42+k*.72+.215)
    return wet(pan(y,-.1),SMALL,.22,S)+wet(pan(r,.35),SMALL,.2,S)+pan(g)*.7+wet(pan(b,-.3),HALL,.5,S)*.6+wet(pan(c,.2),ROOM,.30,S)*.42
LIST=[ # name, variants, loudness
 ('tok',tok,3,-31),('card',card,2,-31),('flip',flip,2,-28),('lay',lay,1,-22),('reveal',reveal,1,-19),('brew',brew,3,-22),('swap',swap,2,-26),('back',back,1,-25),('potion',potion,1,-22),('raven',raven,1,-22),('book',book,1,-22),('drop',drop,1,-24),('hands',hands,1,-28),('pour',pour,1,-19),('score',score,1,-19),('win',win,1,-16),('knock',knock,1,-20),('hello',hello,1,-22)]
AREAS=[('arrive-'+k,globals()['arrive_'+k],1,-22) for k in ('atelier','forest','tower','grave','lava','ice','sea','sakura','candy','cloud','desert','clock')]
def sprite(items,name,gap=.09):
    out=[np.zeros((int(.05*SR),2))];pos=.05;table={}
    for n,f,v,db in items:
        for k in range(v):
            synth.seed(hash_(n)+k*31);x=level(f(k) if v>1 else f(),db);e=np.abs(x).max(1);i=np.nonzero(e>2e-4)[0][-1]+1;x=x[:i];k2=min(300,len(x));x[-k2:]*=np.linspace(1,0,k2)[:,None];table.setdefault(n,[]).append([round(pos,3),round(len(x)/SR,3)]);out+=[x,np.zeros((int(gap*SR),2))];pos+=len(x)/SR+gap-((len(x)/SR+gap)-(len(x)+int(gap*SR))/SR)
    y=np.concatenate(out);print(name,round(len(y)/SR,1),'s peak',round(np.abs(y).max(),3));raw=(np.clip(y,-1,1)*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','s16le','-ar',str(SR),'-ac','2','-i','-',name+'.wav'],input=raw,check=True);return table
def hash_(n):return sum((i+1)*ord(c) for i,c in enumerate(n))
if __name__=='__main__':
    t={'spells':sprite(LIST,'spells'),'places':sprite(AREAS,'places')};json.dump(t,open('table.json','w'));print(json.dumps(t))
