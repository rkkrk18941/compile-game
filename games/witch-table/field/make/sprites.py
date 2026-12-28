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
def heart():
    f,c=canvas();c.move_to(0,.8);c.curve_to(-.95,.15,-.95,-.72,-.42,-.72);c.curve_to(-.16,-.72,0,-.5,0,-.36);c.curve_to(0,-.5,.16,-.72,.42,-.72);c.curve_to(.95,-.72,.95,.15,0,.8);c.set_source(lin(-.6,-.7,.6,.8,(0,'#ffffff'),(1,'#9a9a9a')));c.fill_preserve();col(c,'#6d6d6d',.5);c.set_line_width(.04);c.stroke();return done(f)
