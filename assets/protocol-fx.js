/* Hand-built COMPILE motifs. Each scene lives in a 520-unit square, centred at
   the origin. No textures, requests, user data or calls to the game RNG. */
(()=>{
  'use strict';
  const S=window.TableShot;if(!S)return;
  const {tau,clamp,mix,span,smooth,out,rng,circle,line,poly,gradient,glow,star}=S;
  const {sin,cos,PI,abs,min,max,pow,sqrt}=Math;
  const ink={
    SPIRIT:['#5074ff','#b7a3ff','#edffff','#261869'],LIFE:['#21bf87','#bbfa77','#ffefc3','#034835'],
    WATER:['#086ae2','#31e8f8','#e2fffa','#08205b'],PLAGUE:['#51b620','#cdfc48','#f9ffb2','#2d3609'],
    METAL:['#568aa4','#d6eeff','#fff8df','#263044'],LIGHT:['#ffb532','#fff193','#fffdf4','#a65116'],
    SPEED:['#e65713','#ffcc3c','#fffbb3','#762312'],DARKNESS:['#623ed0','#aa83ff','#ebc8ff','#170f48'],
    PSYCHIC:['#b824d2','#ff89df','#fff2c9','#561461'],CHAOS:['#ed1455','#33f8eb','#fffbe8','#570763'],
    CLARITY:['#04acc6','#61fff0','#e8ffff','#103a6d'],CORRUPTION:['#c50658','#fa4086','#ffc79d','#420c26'],
    COURAGE:['#ff510b','#ffc14b','#ffffce','#93300b'],FEAR:['#9842f9','#e556ff','#fff3de','#220b39'],
    LUCK:['#ee8f22','#ffd264','#fff9de','#563706'],MIRROR:['#4876fe','#c4c5ff','#fbffff','#301e70'],
    PEACE:['#1ec9a9','#afffe0','#fff7d0','#145764'],SMOKE:['#586aa4','#c5c9d7','#e3ffff','#1b2140'],
    TIME:['#19727f','#fac781','#fffbce','#072442'],WAR:['#b41f16','#ff8151','#ffd880','#5a0c18']
  };
  const motif={};
  const at=(x,y,r,a)=>[x+cos(a)*r,y+sin(a)*r];
  function oval(g,x,y,w,h,col,stroke=0,theta=0){
    g.beginPath();g.ellipse(x,y,abs(w),abs(h),theta,0,tau);
    if(stroke){g.lineWidth=stroke;g.strokeStyle=col;g.stroke();}else{g.fillStyle=col;g.fill();}
  }
  function path(g,pts,col,l=0){
    g.beginPath();g.moveTo(pts[0],pts[1]);
    for(let j=2;j+5<pts.length;j+=6)g.bezierCurveTo(...pts.slice(j,j+6));
    if(l){g.lineWidth=l;g.strokeStyle=col;g.stroke();}else{g.fillStyle=col;g.fill();}
  }
  function around(g,n,rot,fn){
    g.save();g.rotate(rot);
    for(let i=0;i<n;i++){fn(i);g.rotate(tau/n);}
    g.restore();
  }
  function facet(g,x,y,w,h,r,c){
    g.save();g.translate(x,y);g.rotate(r);
    poly(g,[-w,0,0,-h,w,0,0,h],c[0]);poly(g,[-w,0,0,-h,0,h],c[1]);poly(g,[-w,0,0,-h,0,0],c[2]);poly(g,[0,0,w,0,0,h],c[3]+'a2');g.restore();
  }
  function ribbon(g,xy,n,w,b,a,alpha=1){
    const L=[],R=[];let [x,y]=xy(0);
    for(let i=1;i<=n;i++){
      const f=i/n,[u,v]=xy(f),r=atan(v-y,u-x),k=w*pow(sin(f*PI),.7);
      L.push(u+k*sin(r),v-k*cos(r));R.unshift(u-k*sin(r),v+k*cos(r));x=u;y=v;
    }
    g.save();g.globalAlpha*=alpha;
    poly(g,[...L,...R],b);line(g,L,a,1.15);g.restore();
  }
  const atan=Math.atan2;
  function bursts(g,t,c,r,n,seed,dir=1){
    const s=rng(seed);
    for(let i=0;i<n;i++){
      const a=tau*s(),p=(t+s())%1,u=dir<0?1-p:p,d=(r*.42+u*r*.96)*(.55+.6*s());
      const [x,y]=at(0,0,d,a);
      line(g,[x,y,...at(0,0,d+(3+s()*26)*sin(p*PI),a)],(i%3?c[1]:c[2])+'bd',s()*2+.25);
    }
  }
  motif.SPIRIT=(g,t,c,pulse,low,v)=>{
    g.save();g.rotate(-.14+v*.08);
    for(let j=0;j<3;j++){
      const theta=t*4.1+j*tau/3,r=155+18*sin(j+t*7);
      const orbit=f=>{const a=theta-2.71*(1-f),d=r*(.33+.7*f);return [d*cos(a),d*sin(a)*.92-5];};
      for(let i=0;i<3;i++)ribbon(g,f=>{
        const [x,y]=orbit(f);return [x+sin(t*13+f*11)*i*6,y+cos(f*7+t*8)*i*7];
      },40,22-i*7,i?c[1]+'48':c[0]+'65',i?c[1]:c[2]);
      const [x,y]=orbit(.955);glow(g,x,y,82,c[0],.83);star(g,x,y,35,c[1]);
    }
    glow(g,0,0,125,c[0],1);
    for(let i=0;i<4;i++){
      const x=37*sin(i*21+t*8),h=142-26*i,w=67-i*13;
      path(g,[0,58,-w*1.7,49,-w,-57,x,-h,-w*.22,-57,1.9*w,21,0,58],gradient(g,0,56,x,-h,[c[2],c[i%3],c[1]+'19']));
    }
    facet(g,0,-3,20,42,t*1.4,c);glow(g,0,2,83+38*pulse,c[2],.78);g.restore();
  };
  motif.LIFE=(g,t,c,pulse,low,v)=>{
    const s=rng(271+v),growth=.38+.62*out(t*2);
    const root=(x,y,a,len,n)=>{
      const ux=cos(a)*len*growth,uy=sin(a)*len*growth,X=x+ux,Y=y+uy;
      const width=n*n*1.47;
      path(g,[x,y,x-.27*len,y+uy*.5,X-uy*.22,Y+ux*.22,X,Y],n>=4?c[3]:c[0],width);
      path(g,[x-2,y,x-.27*len-2,y+uy*.5,X-uy*.22,Y+ux*.22,X,Y],c[1],max(1,width*.19));
      if(n>1){
        root(X,Y,a-.34-s()*.54,len*(.55+s()*.2),n-1);
        root(X,Y,a+.39+s()*.5,len*(.67+s()*.14),n-1);
      }else{
        const k=.23+.77*smooth(t,0,.4);
        for(let j=0;j<5;j++){
          const r=a+j*1.257,dx=X+25*cos(r),dy=Y+24*sin(r);
          oval(g,dx,dy,(15+s()*16)*k,(6+s()*7)*k,[c[0],c[1],'#54dd8d','#ecff9b','#fff5bc'][Math.floor(s()*5)],0,r+.23*sin(t*8+j));
          line(g,[X,Y,dx,dy],c[2]+'8c',1);
        }
        if(!low)glow(g,X,Y,35,c[1],.38+.31*sin(t*8+X));
      }
    };
    g.save();g.translate(0,27);g.lineCap='round';
    for(const side of [-1,1])for(let i=0;i<4;i++){
      path(g,[0,72,side*5,123,side*(80+15*i),74,side*(109+i*31),112+i*12],i%2?c[1]:c[0],5-i);
    }
    root(0,94,-1.43+.05*sin(t*6),104,5);
    g.restore();
    for(let i=0;i<44;i++){
      const x=s()*409-204,y=-218+((s()+t*.49)%1)*353;
      oval(g,x+19*sin(t*11+i),y,1+s()*5,2,i%2?c[1]:c[2],0,i+t*7);
    }
    glow(g,0,128,243,c[0],.79,.16);star(g,-6,23,29+pulse*35,c[1]);
  };
  motif.WATER=(g,t,c,pulse,low,v)=>{
    g.save();g.rotate(-.085);g.translate(0,12);
    const s=rng(722+v);
    const curve=(u,k=0)=>{
      const a=1.57+u*(5.41+.48*sin(t*4))+k*.3,r=205-159*u**2+9*sin(u*6+t*7)-k*74;
      return [r*cos(a)+u*56,r*sin(a)*.95+10];
    };
    const body=[-220,178];
    for(let i=0;i<=116;i++)body.push(...curve(i/116));
    for(let i=116;i>=0;i--){const u=i/116;body.push(...curve(u,.94*(1-u**6)));}
    poly(g,body,gradient(g,-84,140,56,-170,[c[3],c[0],c[1],c[2]]));
    for(let i=0;i<(low?14:29);i++){
      const k=s()*.94,a=s()*.23,z=(s()+t*.78)%1;
      const pts=[];
      for(let j=0;j<42;j++){let u=a+.73*j/41;pts.push(...curve(u,k*(1-u**4)+.032*sin(j*.32+t*10)));}
      line(g,pts,i%3?c[1]+'64':c[2]+'bf',.4+z*2.66);
    }
    for(let i=0;i<(low?70:170);i++){
      const f=s(),a=.37+f*.63,[x,y]=curve(a),q=(s()+t*.92)%1;
      const ox=x+q*(s()-.35)*130,oy=y-q*106*s()+q*q*69;
      oval(g,ox,oy,1+s()*4.5,2+s()*6,c[2]+'d8',0,a*tau);
      if(i%4===0)circle(g,x,y,3+8*s(),c[2]);
    }
    for(let j=0;j<5;j++)oval(g,0,129,112+j*29,20+j*8,c[1]+'88',1.3);
    glow(g,50,-27,114,c[1],.42+.34*pulse);g.restore();
  };
  motif.PLAGUE=(g,t,c,pulse,low,v)=>{
    const seed=rng(308+v);
    function spore(x,y,r,phase){
      g.save();g.translate(x,y);g.rotate(phase+t*1.5);
      around(g,14,0,i=>{
        const h=(1.1+.31*abs(sin(i*14+phase+t*3)))*r;
        poly(g,[-r*.067,-.74*r,0,-h,r*.067,-.74*r],c[0]);circle(g,0,-h,r*.041,c[1]);
      });
      const bulb=g.createRadialGradient(-.36*r,-.5*r,0,0,0,r);
      [c[2],'#9dd836',c[3],'#0b200e',c[0]].forEach((col,i)=>bulb.addColorStop(i/4,col));circle(g,0,0,r,bulb);
      for(let i=0;i<18;i++){
        const a=seed()*tau,[x,y]=at(0,0,r*seed()*.82,a);
        oval(g,x,y,r*.096,r*.06,c[1]+'9c',1.4,a);
      }
      g.restore();
    }
    for(let i=0;i<6;i++){
      const a=i*tau/6+t*.79,d=155+29*cos(t*5+i);
      spore(...at(0,0,d,a),18+20*seed(),a);
    }
    const sep=sin(PI*smooth(t,.18,.86));
    for(const sign of [-1,1])spore(sign*sep*69,sign*sep*23,95-28*sep,sign*.4);
    glow(g,0,3,188,c[1],pulse*.27);
  };
  function cog(g,x,y,r,angle,c,teeth){
    g.save();g.translate(x,y);g.rotate(angle);
    const m=gradient(g,-r,-r,r,r,[c[3],c[1],c[0],c[2],c[3]]);
    const pts=[];
    for(let i=0;i<teeth;i++)for(let j=0;j<4;j++)pts.push(...at(0,0,r*([.83,1,1,.83][j]),tau*(i+[0,.09,.5,.6][j])/teeth));
    poly(g,pts,m);line(g,pts,c[2]+'c2',1);
    circle(g,0,0,r*.72,'#050a1a');oval(g,0,0,r*.66,r*.66,c[1],3);
    around(g,6,0,()=>poly(g,[-r*.09,0,-r*.07,-r*.7,r*.071,-r*.7,r*.09,0],m));
    circle(g,0,0,r*.37,m);circle(g,0,0,r*.24,c[3]);facet(g,0,0,r*.135,r*.19,-angle,c);
    g.restore();
  }
  motif.METAL=(g,t,c,pulse,low,v)=>{
    const r=t*2.41+.08*pulse;
    cog(g,-117,71,106,-r*1.4,c,13);cog(g,101,-93,105,-r*1.4,c,13);
    cog(g,-15,-12,137,r,c,18);
    bursts(g,t,[c[0],'#ffab46','#fff2b6'],202,low?23:73,v+65);
    glow(g,-15,-12,164,c[2],.76*pulse,.075);star(g,70,19,49,c[2]);
  };
  motif.LIGHT=(g,t,c,pulse,low,v)=>{
    const a=-.22+sin(t*4)*.12;
    g.save();g.rotate(a);
    const cols=['#f63753','#fe8636','#ffe582','#5ee5bd','#55cffe','#6356ff','#ea77ff'];
    for(let i=0;i<7;i++){
      const y=(i-3)*33;
      poly(g,[8,0,305,y-11,305,y+12],gradient(g,20,0,291,y,[c[2],cols[i],cols[i]+'00']));
    }
    poly(g,[0,-180,153,94,-153,94],gradient(g,80,-127,-71,170,['#fffbee','#feda5999','#b4821911',c[2]]));
    for(const dir of [-1,1]){
      line(g,[0,-180,153*dir,94,0,42,0,-180],c[2],3);
      poly(g,[0,-180,dir*85,62,dir*153,94],dir===1?'#f4ef7944':'#fffde199');
    }
    line(g,[-305,0,30,0],c[2],6);glow(g,-102,0,233,c[2],.98,.12);g.restore();
    for(let i=0;i<12;i++){
      const a=i*.523+t*.34;
      star(g,...at(0,0,180+31*sin(t*8+i),a),9+i*1.3,c[2]);
    }
    star(g,0,0,100+78*pulse,c[2]);
  };
  motif.SPEED=(g,t,c,pulse,low,v)=>{
    const s=rng(893+v);
    g.save();g.rotate(-.35);
    for(let i=0;i<(low?54:115);i++){
      const x=((s()+t*2.6)%1)*696-348,y=s()*330-165;
      const len=45+s()*181;
      line(g,[x-len,y,x,y],gradient(g,x-len,y,x,y,[c[0]+'00',c[1],c[2]]),.5+s()**4*4.8);
    }
    g.translate(80*(smooth(t,.05,.86)-.53),0);
    for(let i=0;i<3;i++){
      const x=139-i*115;
      poly(g,[x-144,-124,x-36,-115,x+43,0,x-87,123,x-156,123,x-44,0],gradient(g,x-135,-124,x,85,[c[1],c[0],c[2],c[1]]));
      poly(g,[x-144,-124,x-36,-115,x+43,0,x+2,0],c[2]+'91');
      line(g,[x-36,-115,x+43,0,x-87,123],c[2],3);
    }
    glow(g,114,0,212,c[1],.77,.16);star(g,171,0,48+41*pulse,c[2]);g.restore();
  };
  motif.DARKNESS=(g,t,c,pulse,low,v)=>{
    const a=smooth(t,.16,.85),r=126;
    glow(g,0,0,260,c[0],.95);
    for(let i=0;i<15;i++){
      const ang=i*tau/15-t*.64;
      ribbon(g,f=>at(0,0,100+137*f+26*sin(i*5+t*7),ang+.78*f+.26*sin(f*5+t*7)),20,12,'#100624bb',c[0]+'d7');
    }
    circle(g,0,0,r,c[2]);glow(g,0,0,r*1.24,c[1],.76);
    circle(g,58-103*a,10-20*a,r*.996,'#02030c');
    oval(g,0,0,r,r,c[1],2);
    star(g,...at(0,0,r,a*PI+.86),45+47*pulse,c[1]);
    for(let j=0;j<6;j++){
      const h=205-19*(j%3),a=j*1.047-t*.73;
      g.save();g.translate(...at(0,0,h,a));g.rotate(a+sin(t*5+j));
      path(g,[0,-68,48,6,17,35,0,64,12,8,-37,-48,0,-68],'#120f26');
      path(g,[0,-68,48,6,17,35,0,64],c[1],1.2);g.restore();
    }
  };
  function eye(g,x,y,r,open,c,t,fear){
    g.save();g.translate(x,y);g.scale(1,max(.018,open));
    const lid=[-r,0,-.36*r,-r*.72,r*.33,-r*.69,r,0,r*.32,r*.63,-r*.36,r*.61,-r,0];
    path(g,lid,gradient(g,-r,0,r,0,[c[3],c[1],c[2],c[1],c[3]]));
    g.save();g.clip();g.translate(sin(t*5)*r*.096,-.029*r);
    circle(g,0,0,r*.53,c[3]);circle(g,0,0,r*.465,c[0]);
    around(g,fear?18:60,0,i=>{
      line(g,[0,r*.23,0,(.34+.12*sin(i*7))*r],i%2?c[1]:c[2],fear?1:2);
    });
    oval(g,0,0,r*(fear?.086:.25),r*(fear?.46:.25),'#050414');
    oval(g,-r*.182,-r*.233,r*.081,r*.078,'#ffffff');g.restore();
    path(g,lid,c[2],1.65);g.restore();
  }
  motif.PSYCHIC=(g,t,c,pulse)=>{
    for(let i=0;i<5;i++){
      const r=95+((t+i/5)%1)*125;
      oval(g,0,0,r,r,c[1]+'71',1+i*.37);
    }
    around(g,24,t*.37,i=>{
      const h=i%3===0?238:189;
      poly(g,[-4,-141,0,-h,4,-141],i%2?c[1]:c[0]);
      circle(g,0,-h,3,c[2]);
    });
    glow(g,0,0,209,c[0],1);
    eye(g,0,0,163,.06+.94*out(span(t,0,.38))-.6*max(0,cos(t*12.7))**19,c,t,false);
    star(g,0,-153,27+30*pulse,c[2]);
  };
  motif.FEAR=(g,t,c,pulse,low,v)=>{
    const s=rng(898+v);
    for(let side of [-1,1]){
      g.save();g.scale(1,side);
      for(let i=0;i<12;i++){
        const x=-181+i*31,h=138+s()*63;
        const y=237-abs(x)*.53;
        const k=h-39+36*sin(t*9+i);
        path(g,[x-13,y,x-22,143,x-16,k-13,x+sin(i)*25,k-72,x+6,k,x+22,142,x+17,y],gradient(g,x,y,x,k-75,['#050410',c[3],c[1]]));
      }
      g.restore();
    }
    for(let i=0;i<10;i++){
      const a=i*tau/10+t*.06;
      const [x,y]=at(0,0,150,a);
      g.save();g.translate(x,y*.67);g.rotate(.37*sin(i));
      eye(g,0,0,26+s()*18,.19+.61*abs(sin(i*16+t*6)),c,i+t,true);g.restore();
    }
    glow(g,0,0,126,c[0],.4+pulse*.36);
    eye(g,0,0,104,.09+.96*smooth(t,.21,.44)-.73*smooth(t,.68,.89),c,t,true);
  };
  function cube(g,x,y,r,a,b,c,dice){
    const surfaces=[];
    function project(v){
      const [x,y,z]=v,u=x*cos(a)+z*sin(a),w=z*cos(a)-x*sin(a);
      return [u,y*cos(b)-w*sin(b),y*sin(b)+w*cos(b)];
    }
    for(let k=0;k<3;k++)for(const dir of [-1,1]){
      function coord(u,v){
        let pt=[0,0,0];pt[k]=dir;pt[(k+1)%3]=u;pt[(k+2)%3]=v;
        const [j,l,d]=project(pt),s=r/(1.07-d*.096);
        return [x+j*s,y+l*s];
      }
      const normal=[0,0,0];normal[k]=dir;
      const [nx,ny,nz]=project(normal);
      if(nz<=.085)continue;
      surfaces.push({k,z:nz,coord,dir});
    }
    for(let {k,z,coord,dir} of surfaces){
      const pts=[...coord(-1,-1),...coord(-1,1),...coord(1,1),...coord(1,-1),...coord(-1,-1)];
      const m=dice?gradient(g,x-r,y-r,x+r,y+r,[[c[1],c[2],c[0]][k],k===1?c[1]:c[3]]):[c[0],c[1],c[3]][k];
      poly(g,pts,m);line(g,pts,c[2],1.85);
      if(dice){
        const n=dir===1?[3,2,1][k]:[4,5,6][k],dots=[];
        if(n%2)dots.push([0,0]);
        if(n>1)dots.push([-.5,-.5],[.5,.5]);
        if(n>=4)dots.push([-.5,.5],[.5,-.5]);
        if(n===6)dots.push([-.5,0],[.5,0]);
        for(const [a,b] of dots){
          const p=[];for(let i=0;i<14;i++)p.push(...coord(a+.149*cos(i*tau/14),b+.149*sin(i*tau/14)));
          poly(g,p,k===1?'#562707':c[2]);
        }
      }
    }
  }
  motif.CHAOS=(g,t,c,pulse,low,v)=>{
    const s=rng(745+v);
    for(let i=0;i<32;i++){
      const y=s()*374-187,x=-225+s()*215,len=s()*316;
      g.fillStyle=[c[1],c[0],c[2]][i%3]+(sin(t*48+i)>.45?'9c':'3d');
      g.fillRect(x+sin(t*24+i*5)*33,y,len,1+s()**4*13);
    }
    for(let i=0;i<(low?10:21);i++){
      const angle=i*2.399+sin(t*4.5),r=70+s()*141;
      cube(g,...at(0,0,r,angle),8+s()*17,t*5+i,i-t*2,c,false);
    }
    g.save();g.rotate(t*1.63);
    const scale=1-.26*pulse;g.scale(scale,scale);
    for(const side of [-1,1]){
      g.save();g.beginPath();g.rect(-185,side<0?-170:0,370,170);g.clip();
      cube(g,side*37*sin(t*13),0,80,t*3.8,.62*sin(t*4),side===1?c:[c[1],c[0],c[2],c[3]],false);
      g.restore();
    }
    g.restore();
  };
  motif.CLARITY=(g,t,c,pulse,low,v)=>{
    const r=t*1.43;
    g.save();g.scale(.77,.98);
    const band=(i,d,h)=>[sin(r+i*tau/8)*d,h+cos(r+i*tau/8)*d*.24,cos(r+i*tau/8)];
    const point=(i,d,h)=>band(i,d,h).slice(0,2);
    glow(g,0,0,243,c[0],.88);
    for(const j of [-1,1]){
      for(let i=0;i<8;i++){
        const f=cos(r+(i+.5)*tau/8);if(f*j<0)continue;
        const x=point(i,164,-23),y=point(i+1,164,-23),z=point(i+.5,97,-103);
        for(const [pts,k] of [[[...x,...y,...z],0],[[...x,...z,...point(i-.5,97,-103)],1],[[...x,...y,0,174],2]]){
          const color=gradient(g,...x,0,k===2?178:-123,[c[(i+k)%3],c[k===2?3:1]+'94',c[2]]);
          poly(g,pts,color);line(g,[...pts,...x],c[2]+'c7',1.6);
        }
      }
    }
    g.restore();
    for(let i=0;i<6;i++){const a=i*tau/6+t*.72;facet(g,...at(0,0,196,a),12,29,.31-a,c);}
    const y=144-300*span(t,.15,.82);glow(g,0,y,214,c[1],.99,.11);star(g,-48,y,38+pulse*43,c[2]);
  };
  motif.CORRUPTION=(g,t,c,pulse,low,v)=>{
    const s=rng(848+v);
    glow(g,0,0,213,c[0],.8);
    for(let i=0;i<12;i++){
      const a=i*tau/12+.26*sin(i),r=149+s()*95;
      const tip=f=>at(0,0,r*pow(f,.72),a+.71*sin(f*3.7+t*4)+.16*sin(f*11-i+t*6));
      ribbon(g,tip,35,19*(1-i%3*.18),i%2===0?'#240524':'#8a0b3e',i%2?c[2]:c[1]);
      if(i%2===0)glow(g,...tip(.889),32,c[1],.76);
    }
    for(let i=0;i<48;i++){
      const f=(t*.72+s())%1,a=s()*tau;
      const [x,y]=at(0,0,183*f,a),r=2+s()**4*23;
      circle(g,x,y,r,'#100316');oval(g,x,y,r,r,c[1]+'b4',1.22);
    }
    facet(g,0,0,48,88,.4,c);
    for(let i=0;i<7;i++){
      const a=i*tau/7;
      line(g,[0,0,...at(0,0,36,a),...at(0,0,60,a+.22),...at(0,0,110,a-.12)],'#100316',5);
    }
    glow(g,0,0,138,c[0],pulse*.81);
  };
  motif.COURAGE=(g,t,c,pulse,low,v)=>{
    bursts(g,t,c,184,low?22:68,903+v);
    for(const sign of [-1,1]){
      g.save();g.scale(sign,1);g.translate(25,-11);
      g.rotate(.74*(1-out(span(t,0,.57)))+.075*sin(t*11));
      for(let i=0;i<10;i++){
        const x=204-i*10,y=-134+i*26;
        const tip=[0,20,35,-40,x-45,y+58,x,y,x-25,y+85,49,48,0,20];
        path(g,tip,gradient(g,0,0,x,y,[c[3],c[0],c[1],c[2]]));path(g,tip,c[2]+'cc',1.2);
        line(g,[16,12,x*.68,y*.75],c[1],1.2);
      }
      g.restore();
    }
    const m=gradient(g,-86,-131,86,123,[c[2],c[0],c[1],c[3],c[2]]);
    for(let j=0;j<3;j++){
      const s=1-j*.127;g.save();g.scale(s,s);
      poly(g,[0,-133,-106,-74,-87,44,0,146,87,44,106,-74],j===0?m:j===1?c[3]:'#601d0d');g.restore();
    }
    facet(g,0,-2,42,90,0,c);glow(g,0,0,116,c[1],pulse*.8+.16);
    star(g,0,-2,55+25*pulse,c[2]);
  };
  motif.LUCK=(g,t,c,pulse,low,v)=>{
    const z=out(span(t,.07,.83)),s=rng(772+v);
    for(let i=0;i<32;i++){
      const u=(s()+t*.55)%1,x=s()*455-220,y=u*441-210,L=7+s()*10;
      oval(g,x,y,L*abs(sin(i+11*t))+.7,L,c[1],0,i*.75);
      oval(g,x,y,L*abs(sin(i+11*t))+.7,L,c[2],1.45,i*.75);
    }
    for(const a of [-1,1]){
      const u=span(t,a<0?0:.053,.93);
      const bounce=abs(sin(PI*u*2.25))*(1-u)*141;
      const y=56+47*a-bounce;
      glow(g,97*a,148,91,c[0],.74,.15);
      cube(g,a*(87+61*(1-z)),y,69+11*a,a*(.72+z*PI*2.14),2*PI*z+.77+v*.027,c,true);
    }
    star(g,2,-18,23+pulse*71,c[1]);
  };
  motif.MIRROR=(g,t,c,pulse,low,v)=>{
    for(const side of [-1,1]){
      g.save();g.scale(side,1);g.translate(91+21*sin(t*5),0);g.rotate(.25*cos(t*5));
      const metal=gradient(g,-90,-141,91,142,[c[2],c[0],c[1],c[3],c[2]]);
      oval(g,0,0,88,161,metal);oval(g,0,0,80,153,c[3]);oval(g,0,0,75,148,c[2],2);
      oval(g,0,0,71,144,gradient(g,-81,-134,66,132,[c[1],c[0],c[3],c[0]]));g.save();g.clip();
      g.translate(19*(1-pulse),0);facet(g,0,0,48,83,-.3+sin(t*3)*.6,c);
      const x=-158+t*354;
      for(const k of [0,35])poly(g,[x+k-126,170,x+k+63,-170,x+k+87,-170,x+k-103,170],'#feffff91');g.restore();
      for(const j of [-1,1])facet(g,0,j*162,19,34,0,c);
      g.restore();
    }
    glow(g,0,0,182,c[1],.74,.07);star(g,0,0,48,c[2]);
  };
  motif.PEACE=(g,t,c,pulse,low,v)=>{
    const open=.07+.93*smooth(t,0,.61);
    for(let i=0;i<6;i++){
      const u=(t*.85+i/6)%1;oval(g,0,82,48+197*u,7+32*u,c[1]+'7f',2.2-u*2);
    }
    glow(g,0,23,194,c[0],.62);
    for(let j=0;j<3;j++)for(let i=-3;i<=3;i++){
      g.save();g.translate(0,66);g.rotate(i*open*(.47-j*.076)+.034*sin(t*8+i));
      const x=14*sin(i*3),L=215-39*j+17*sin(i*20+j);
      const p=[0,0,-78,-L*.24,-40+x,-L*.67,x,-L,15+x,-L*.71,94,-L*.32,0,0];
      path(g,p,gradient(g,0,0,x,-L,[c[3],j%2?c[0]:c[1],c[2]]));
      path(g,p,'#edffffdb',1.6);path(g,[0,0,-14,-L*.31,11,-L*.59,x,-L],c[2]+'92',1.25);
      g.restore();
    }
    for(let i=0;i<29;i++){let x=sin(37*i+1.6*t)*201,y=60-(i*.423+t*.63)%1*272;circle(g,x,y,2+sin(i*36)*1.6,c[2]);}
    glow(g,0,58,88+pulse*53,c[2],.97);star(g,0,58,44,c[1]);
  };
  motif.SMOKE=(g,t,c,pulse,low,v)=>{
    const s=rng(778+v);
    for(let i=0;i<(low?16:35);i++){
      const f=(s()+t*.72)%1,h=f*410,theta=f*7+i*.41,x=82*sin(f*8+t*4)+62*sin(i*5),y=208-h;
      const r=58+s()*64;
      glow(g,x,y,r,c[i%3],sin(f*PI)*.28);
      ribbon(g,k=>{
        const d=k*r,a=theta+k*5.6+t*3;
        return [x+cos(a)*d,y+sin(a)*d-k*27];
      },25,19,c[1]+'34',c[2]+'60',.74*sin(f*PI));
    }
    for(let i=0;i<13;i++){
      const a=i*.34+sin(t*5)*.42;
      ribbon(g,u=>[sin(u*6+2.9*t+a)*(.2+u)*120,176-u*341+sin(u*8+i)*10],32,3,c[1]+'2f',c[2]+'79',.62);
    }
    glow(g,0,172,124,c[2],.76,.21);
  };
  motif.TIME=(g,t,c,pulse,low,v)=>{
    const q=rng(530+v);
    for(let j=0;j<3;j++)oval(g,0,0,176+j*11,176+j*11,[c[0],c[1],c[2]][j],1.65);
    around(g,60,-.13+t*.46,i=>line(g,[0,196,0,i%5?186:168],i%5?c[1]:c[2],i%5?1.7:4));
    for(let i=0;i<2;i++){
      const a=-PI*.5+tau*t*(i===0?1.2:.14);
      line(g,[0,0,...at(0,0,i?101:175,a)],c[1]+'dd',i?4:2.8);
    }
    g.save();g.rotate((1-out(t*2.6))*PI);
    for(const side of [-1,1]){
      g.save();g.scale(1,side);
      const p=[0,0,-19,-42,-88,-34,-87,-119,0,-127,0,-127,87,-119,88,-34,19,-42,0,0];
      path(g,p,gradient(g,-86,-123,86,0,[c[0],'#031c30','#258193']));g.save();g.clip();
      const h=side>0?(1-t)*84:t*75;
      if(side===1)poly(g,[-95,-h,95,-h,95,0,-95,0],gradient(g,0,-h,0,0,[c[2],c[1],'#eb7a17']));
      else poly(g,[-88,-128,0,h-120,88,-128],gradient(g,0,h-120,0,-133,[c[2],c[1],'#eb7a17']));
      for(let i=0;i<50;i++)circle(g,q()*137-68,-119+q()*73,1,c[2]+'ac');
      g.restore();path(g,p,c[2],2.4);
      poly(g,[-112,-122,-104,-141,104,-141,112,-122],gradient(g,-104,0,112,0,[c[3],c[1],c[2],c[3],c[1]]));
      for(let i=0;i<33;i++){
        const y=(q()+t*2.25)%1;
        circle(g,(q()-.5)*(3+12*y),y*111,.75+q()*1.6,c[2]);
      }
      g.restore();
    }
    glow(g,0,0,63,c[2],.88);g.restore();
  };
  motif.WAR=(g,t,c,pulse,low,v)=>{
    bursts(g,t,c,221,low?30:83,v+433);
    for(const i of [-1,1,0]){
      g.save();g.translate(i*130-21,0);g.rotate(i*.29);
      const y=abs(i)*85-185;
      const point=(j,l)=>[j*12-54,y+sin(j*.61-t*14+i)*11+l*(174+37*(1-abs(j-6)/6))];
      line(g,[-55,y,-55,169],c[2],4);
      line(g,[-68,y-9,94,y-9],c[1],6);
      for(let j=0;j<12;j++){
        const m=gradient(g,0,y,0,y+196,[sin(j*.61-t*14+i)>0?c[1]:c[0],c[0],c[3]]);
        poly(g,[...point(j,0),...point(j+1,0),...point(j+1,1),...point(j,1)],m);
        line(g,[...point(j,.922),...point(j+1,.922)],c[2],3);
      }
      for(let j=0;j<2;j++)line(g,[...point(2,.27+j*.16),...point(6,.42+j*.16),...point(10,.27+j*.16)],c[2],6);
      facet(g,14,y-11,11,23,0,c);g.restore();
    }
    for(let j=0;j<3;j++)glow(g,j*131-114,126,153,c[0],.71,.49);
  };
  window.ProtocolFX=Object.freeze({ink,motif});
})();
