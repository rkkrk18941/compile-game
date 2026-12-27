# small things that lie on the ground, drawn once with cairo and then stamped many times. All return square premultiplied float RGBA
import cairocffi as cairo, numpy as np, math
from noise import hexc
S=128
def canvas(s=S):
    f=cairo.ImageSurface(cairo.FORMAT_ARGB32,s,s);c=cairo.Context(f);c.translate(s/2,s/2);c.scale(s/2,s/2);return f,c
def done(f):
    s=f.get_width();a=np.frombuffer(bytes(f.get_data()),np.uint8).reshape(s,s,4).astype(np.float32)/255;return a[...,[2,1,0,3]].copy()
def col(c,h,a=1.0):
    r=hexc(h);c.set_source_rgba(float(r[0]),float(r[1]),float(r[2]),a)
def lin(x0,y0,x1,y1,*st):
    g=cairo.LinearGradient(x0,y0,x1,y1)
    for p,h in st:
        r=hexc(h);g.add_color_stop_rgba(p,float(r[0]),float(r[1]),float(r[2]),1)
    return g
def leaf(light='#ffffff',dark='#b9b9b9',w=.36,veins=True): # an oval leaf along y; grey, to be tinted
    f,c=canvas();c.move_to(0,-.9);c.curve_to(w*1.35,-.45,w*1.25,.35,0,.8);c.curve_to(-w*1.25,.35,-w*1.35,-.45,0,-.9);c.set_source(lin(-w,0,w,0,(0,dark),(.49,light),(.51,dark),(1,light)));c.fill_preserve();col(c,'#6d6d6d',.7);c.set_line_width(.025);c.stroke()
    col(c,'#e9e9e9',.75);c.set_line_width(.035);c.move_to(0,-.8);c.line_to(0,.95);c.stroke()
    if veins:
        c.set_line_width(.016);col(c,'#7f7f7f',.6)
        for i in range(-3,4):
            y=i*.2-.05;d=w*.86*(1-abs(i)/5.2);c.move_to(0,y+.1);c.line_to(d,y-.1);c.move_to(0,y+.1);c.line_to(-d,y-.1);c.stroke()
    return done(f)
def maple():
    f,c=canvas();pts=[(0,-.95),(.13,-.6),(.3,-.7),(.27,-.35),(.62,-.55),(.6,-.38),(.92,-.28),(.7,-.05),(.78,.1),(.36,.2),(.42,.42),(.08,.36),(.03,.9),(-.03,.9),(-.08,.36),(-.42,.42),(-.36,.2),(-.78,.1),(-.7,-.05),(-.92,-.28),(-.6,-.38),(-.62,-.55),(-.27,-.35),(-.3,-.7),(-.13,-.6)]
    c.move_to(*pts[0]);[c.line_to(*p) for p in pts[1:]];c.close_path();c.set_source(lin(-.7,-.6,.7,.5,(0,'#ffffff'),(1,'#a8a8a8')));c.fill_preserve();c.set_line_join(cairo.LINE_JOIN_ROUND);col(c,'#5e5e5e',.7);c.set_line_width(.03);c.stroke()
    col(c,'#747474',.75);c.set_line_width(.028)
    for x,y in [(0,-.8),(.52,-.42),(.7,-.18),(-.52,-.42),(-.7,-.18),(.3,.3),(-.3,.3)]:c.move_to(0,.32);c.line_to(x,y);c.stroke()
    return done(f)
def oak():
    f,c=canvas();c.move_to(0,-.92)
    for k,s in ((1,1),(-1,-1)):
        ys=[-.75,-.45,-.15,.18,.5];
        if k==1:
            for y in ys:c.curve_to(.38+.1*math.cos(y*3),y-.12,.5,y+.12,.17,y+.17)
            c.line_to(0,.72)
        else:
            for y in ys[::-1]:c.curve_to(-.5,y+.12,-.38-.1*math.cos(y*3),y-.12,-.13,y-.13)
    c.close_path();c.set_source(lin(-.5,0,.5,0,(0,'#c2c2c2'),(.5,'#ffffff'),(1,'#9f9f9f')));c.fill_preserve();col(c,'#5e5e5e',.7);c.set_line_width(.03);c.stroke();col(c,'#ededed',.8);c.move_to(0,-.8);c.line_to(0,.96);c.set_line_width(.035);c.stroke();return done(f)
def clover(n=3):
    f,c=canvas()
    for i in range(n):
        c.save();c.rotate(i*2*math.pi/n);c.move_to(0,-.05);c.curve_to(.55,-.25,.6,-.85,.2,-.86);c.curve_to(.08,-.86,0,-.76,0,-.7);c.curve_to(0,-.76,-.08,-.86,-.2,-.86);c.curve_to(-.6,-.85,-.55,-.25,0,-.05);c.set_source(lin(0,-.9,0,0,(0,'#ffffff'),(1,'#8f8f8f')));c.fill_preserve();col(c,'#5a5a5a',.55);c.set_line_width(.025);c.stroke()
        col(c,'#f4f4f4',.5);c.set_line_width(.05);c.move_to(-.27,-.52);c.curve_to(-.1,-.42,.1,-.42,.27,-.52);c.stroke();c.restore()
    return done(f)
def fern():
    f,c=canvas()
    for i in range(15):
        y=.85-i*.115;l=.62*math.sin(min(1,(15-i)/9)*math.pi/2)*(1 if i>1 else .75)
        for k in (1,-1):
            c.save();c.translate(0,y);c.rotate(k*.35);c.move_to(0,0);c.curve_to(k*l*.4,-.11,k*l*.8,-.09,k*l,-.02);c.curve_to(k*l*.8,.045,k*l*.4,.055,0,0);c.set_source(lin(0,0,k*l,0,(0,'#9c9c9c'),(1,'#ffffff')));c.fill();c.restore()
    col(c,'#d9d9d9');c.set_line_width(.04);c.move_to(0,.98);c.line_to(0,-.85);c.stroke();return done(f)
def tuft(rng,n=16,h=.92,curl=.5):
    f,c=canvas()
    for i in range(n):
        a=rng.uniform(-math.pi,math.pi);l=h*rng.uniform(.5,1);b=rng.uniform(-curl,curl);c.save();c.rotate(a);v=rng.uniform(.55,1);c.move_to(-.035,0);c.curve_to(-.03+b*.2,-l*.5,b*l*.6,-l*.8,b*l,-l);c.curve_to(b*l*.6+.04,-l*.75,.05+b*.2,-l*.4,.045,0);c.close_path();c.set_source_rgba(v,v,v,1);c.fill();c.restore()
    return done(f)
def pebble(rng):
    f,c=canvas();n=9;r=[rng.uniform(.62,.88) for _ in range(n)];p=[(math.cos(i*2*math.pi/n)*r[i],math.sin(i*2*math.pi/n)*r[i]*.82) for i in range(n)]
    c.move_to((p[0][0]+p[-1][0])/2,(p[0][1]+p[-1][1])/2)
    for i in range(n):
        q=p[(i+1)%n];m=((p[i][0]+q[0])/2,(p[i][1]+q[1])/2);c.curve_to(p[i][0]*.98,p[i][1]*.98,p[i][0]*.98,p[i][1]*.98,*m)
    g=cairo.RadialGradient(-.25,-.3,.05,0,0,1);g.add_color_stop_rgba(0,1,1,1,1);g.add_color_stop_rgba(.6,.68,.68,.68,1);g.add_color_stop_rgba(1,.3,.3,.3,1);c.set_source(g);c.fill();return done(f)
def flower(n=5,mid='#ffe07a'):
    f,c=canvas()
    for i in range(n):
        c.save();c.rotate(i*2*math.pi/n);c.move_to(0,0);c.curve_to(.42,-.25,.4,-.85,0,-.88);c.curve_to(-.4,-.85,-.42,-.25,0,0);c.set_source(lin(0,-.9,0,0,(0,'#ffffff'),(1,'#b0b0b0')));c.fill_preserve();col(c,'#808080',.5);c.set_line_width(.025);c.stroke();c.restore()
    col(c,mid);c.arc(0,0,.2,0,7);c.fill();return done(f)
def twig(rng):
    f,c=canvas();c.set_line_cap(cairo.LINE_CAP_ROUND)
    def b(x,y,a,l,w,d):
        x2,y2=x+math.sin(a)*l,y-math.cos(a)*l;c.set_line_width(w);v=rng.uniform(.55,.95);c.set_source_rgba(v,v,v,1);c.move_to(x,y);c.curve_to(x+(x2-x)*.4+rng.uniform(-.05,.05),y+(y2-y)*.4,x2,y2,x2,y2);c.stroke()
        if d:
            for k in range(2):b(x+(x2-x)*(.4+.3*k),y+(y2-y)*(.4+.3*k),a+rng.choice([-1,1])*rng.uniform(.4,.9),l*.45,w*.6,d-1)
    b(0,.9,rng.uniform(-.15,.15),1.75,.085,2);return done(f)
def star5():
    f,c=canvas()
    for i in range(10):
        r=.9 if i%2==0 else .4;a=i*math.pi/5-math.pi/2;(c.line_to if i else c.move_to)(math.cos(a)*r,math.sin(a)*r)
    c.close_path();c.set_source_rgba(1,1,1,1);c.fill();return done(f)

def petal(): # one petal of a cherry blossom, with its notch
    f,c=canvas();c.move_to(0,.86);c.curve_to(-.34,.6,-.72,-.05,-.52,-.56);c.curve_to(-.44,-.8,-.2,-.86,-.1,-.8);c.line_to(0,-.6);c.line_to(.1,-.8);c.curve_to(.2,-.86,.44,-.8,.52,-.56);c.curve_to(.72,-.05,.34,.6,0,.86)
    c.set_source(lin(0,-.8,0,.9,(0,'#ffffff'),(.6,'#f2dfe6'),(1,'#c98aa4')));c.fill_preserve();col(c,'#9a5a78',.45);c.set_line_width(.03);c.stroke()
    col(c,'#d79ab4',.6);c.set_line_width(.018)
    for i in (-1,0,1):c.move_to(0,.7);c.curve_to(i*.12,.2,i*.3,-.2,i*.3,-.5);c.stroke()
    return done(f)
def blossom():
    f,c=canvas()
    for i in range(5):
        c.save();c.rotate(i*2*math.pi/5);c.move_to(0,-.06);c.curve_to(-.36,-.2,-.46,-.66,-.24,-.86);c.line_to(0,-.72);c.line_to(.24,-.86);c.curve_to(.46,-.66,.36,-.2,0,-.06);c.set_source(lin(0,-.9,0,0,(0,'#ffffff'),(.55,'#ffeef4'),(1,'#d06a94')));c.fill_preserve();col(c,'#a05a7c',.5);c.set_line_width(.022);c.stroke();c.restore()
    for i in range(12):
        a=i*math.pi/6+.2;l=.26+.07*(i%3);col(c,'#b8486e',.8);c.set_line_width(.018);c.move_to(0,0);c.line_to(math.cos(a)*l,math.sin(a)*l);c.stroke();col(c,'#ffd76a');c.arc(math.cos(a)*l,math.sin(a)*l,.032,0,7);c.fill()
    return done(f)
def capsule(): # a sugar strand, seen from above; white, to be tinted
    f,c=canvas();c.set_line_cap(cairo.LINE_CAP_ROUND);col(c,'#8d8d8d');c.set_line_width(.52);c.move_to(0,-.6);c.line_to(0,.6);c.stroke();col(c,'#ffffff');c.set_line_width(.38);c.move_to(-.03,-.6);c.line_to(-.03,.58);c.stroke();return done(f)
def ball_(hi='#ffffff'):
    f,c=canvas();g=cairo.RadialGradient(-.28,-.32,.04,0,0,.92);
    for p,v in ((0,1),(.35,.86),(.8,.55),(1,.32)):g.add_color_stop_rgba(p,v,v,v,1)
    c.arc(0,0,.88,0,7);c.set_source(g);c.fill();col(c,hi,.9);c.save();c.translate(-.3,-.36);c.scale(.2,.13);c.arc(0,0,1,0,7);c.restore();c.fill();return done(f)
def heart():
    f,c=canvas();c.move_to(0,.8);c.curve_to(-.95,.15,-.95,-.72,-.42,-.72);c.curve_to(-.16,-.72,0,-.5,0,-.36);c.curve_to(0,-.5,.16,-.72,.42,-.72);c.curve_to(.95,-.72,.95,.15,0,.8);c.set_source(lin(-.6,-.7,.6,.8,(0,'#ffffff'),(1,'#9a9a9a')));c.fill_preserve();col(c,'#6d6d6d',.5);c.set_line_width(.04);c.stroke();return done(f)
def cookie(rng,s=256): # a biscuit with chocolate drops, in its own colours
    f,c=canvas(s);n=26;c.new_path()
    for i in range(n):a=i*2*math.pi/n;r=.87+.012*math.sin(a*7+1)+rng.uniform(-.012,.012);(c.line_to if i else c.move_to)(math.cos(a)*r,math.sin(a)*r)
    c.close_path();g=cairo.RadialGradient(-.2,-.25,.1,0,0,.95)
    for p,h in ((0,'#e2ae6c'),(.7,'#c4854a'),(1,'#8a5228')):
        r=hexc(h);g.add_color_stop_rgba(p,float(r[0]),float(r[1]),float(r[2]),1)
    c.set_source(g);c.fill_preserve();col(c,'#5e3418',.8);c.set_line_width(.03);c.stroke()
    for i in range(70):
        a,r=rng.uniform(0,7),.8*math.sqrt(rng.random());col(c,'#7a4a24' if i%2 else '#f0c88c',.35);c.arc(math.cos(a)*r,math.sin(a)*r,rng.uniform(.012,.035),0,7);c.fill()
    for i in range(8):
        a=i*2.4;r=.2+.58*((i*.37)%1);x,y=math.cos(a)*r,math.sin(a)*r;q=rng.uniform(.09,.14);col(c,'#2a120a');c.arc(x+.015,y+.025,q,0,7);c.fill();col(c,'#5a2e1c');c.arc(x,y,q*.86,0,7);c.fill();col(c,'#b98a6a',.6);c.arc(x-q*.3,y-q*.35,q*.22,0,7);c.fill()
    return done(f)
def sweet(s=192): # a wrapped sweet: a striped ball between two paper fans
    f,c=canvas(s)
    for k in (-1,1):
        c.move_to(k*.36,0);c.line_to(k*.93,-.42);c.curve_to(k*.8,-.2,k*.8,.2,k*.93,.42);c.close_path();c.set_source(lin(k*.36,0,k*.93,0,(0,'#8f8f8f'),(1,'#ffffff')));c.fill()
        col(c,'#7a7a7a',.6);c.set_line_width(.02)
        for i in (-2,-1,0,1,2):c.move_to(k*.4,0);c.line_to(k*.86,i*.15);c.stroke()
    c.arc(0,0,.46,0,7);c.save();c.clip_preserve();col(c,'#ffffff');c.fill()
    for i in range(6):c.save();c.rotate(i*math.pi/3);c.move_to(0,0);c.curve_to(.2,-.1,.4,-.12,.62,.05);c.line_to(.62,.34);c.curve_to(.4,.1,.2,.05,0,0);col(c,'#8a8a8a');c.fill();c.restore()
    c.restore();g=cairo.RadialGradient(-.16,-.18,.03,0,0,.48);g.add_color_stop_rgba(0,1,1,1,.75);g.add_color_stop_rgba(.4,1,1,1,0);g.add_color_stop_rgba(1,0,0,0,.42);c.arc(0,0,.46,0,7);c.set_source(g);c.fill();return done(f)
def coin():
    f,c=canvas();c.arc(0,0,.86,0,7);c.set_source(lin(-.6,-.7,.6,.7,(0,'#ffffff'),(.5,'#c9c9c9'),(1,'#7d7d7d')));c.fill();col(c,'#6a6a6a',.8);c.set_line_width(.05);c.arc(0,0,.68,0,7);c.stroke()
    c.save();c.scale(.5,.5)
    for i in range(16):a=i*math.pi/8;r=.95 if i%2 else .4;(c.line_to if i else c.move_to)(math.cos(a)*r,math.sin(a)*r)
    c.close_path();col(c,'#777777',.8);c.fill();c.restore();return done(f)
