/* Element portraits and on-table hits. All geometry is generated at runtime.
   Scene coordinates use a 400-unit diameter, independent of the table layout. */
(()=>{
  'use strict';
  const S=window.TableShot;if(!S)return;
  const {tau,clamp,mix,span,smooth,out,rng,circle,line,poly,gradient,glow,star,sheet,run}=S;
  const {sin,cos,PI,abs,pow,min,max}=Math;
  const ink={
    FIRE:['#ff3b12','#ffa321','#ffed8c','#701007'],
    ICE:['#28a3ff','#74eeff','#e6ffff','#0d2261'],
    GRAVITY:['#734fff','#f99bff','#fff6fa','#2d1152'],
    DEATH:['#eb1848','#fb5075','#ffddcd','#420e23'],
    FINAL:['#fa9632','#ffe09a','#fffbe8','#533a14']
  };
  const variant=(p,v)=>Object.keys(ink).indexOf(p)*271+v*43+4161;
  const enabled=()=>Number(SET.fx)>0&&SET.cinemaQuality!=='classic'&&!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const blend=(g,a,fn,mode)=>{if(a<=0)return;g.save();g.globalAlpha*=clamp(a);if(mode)g.globalCompositeOperation=mode;fn();g.restore();};
  function oval(g,x,y,rx,ry,col,w,start=0,end=tau,tilt=0){
    if(rx<=0||ry<=0)return;
    g.beginPath();g.ellipse(x,y,rx,ry,tilt,start,end);g.strokeStyle=col;g.lineWidth=w;g.stroke();
  }
  function haze(g,x,y,r,col){
    glow(g,x,y,r,col,.22);
    glow(g,x,y,r*.61,col,.25);
  }
  function baseCard(g,c,v,back=false){
    const [a,b,h,d]=c;
    const rim=gradient(g,-76,-108,76,108,[h,a,h,d,b]);
    const rect=(x,y,w,ht,col)=>{g.fillStyle=col;g.fillRect(x,y,w,ht);};
    rect(-77,-108,154,216,rim);
    rect(-74,-105,148,210,gradient(g,-86,-106,88,90,[d,'#050811','#101729',d]));
    g.strokeStyle=b+'8c';g.lineWidth=1;g.strokeRect(-67,-98,134,196);
    g.save();g.beginPath();g.rect(-66,-97,132,194);g.clip();
    for(let i=-6;i<=6;i++){
      g.rotate(.026);oval(g,0,0,50+i*6,76+i*6,a+'48',.8);
    }
    g.restore();
    const dia=(rx,ry,color,w)=>line(g,[0,-ry,rx,0,0,ry,-rx,0,0,-ry],color,w);
    dia(62,86,b+'95',1.2);dia(48,68,b+'35',4);dia(44,64,h,1);
    for(const s of [-1,1]){
      poly(g,[-10,86*s,0,94*s,10,86*s,0,88*s],h);
      for(let j=0;j<8;j++)rect(s*70-1,j*9-31,2,j%3?2:4,b);
    }
    if(!back){
      g.font='bold 62px Georgia,serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=h;g.fillText(String(v),0,3);
    }else{dia(18,26,h,1.6);dia(6,10,b,4);}
    rect(-70,-101,16,2,h);rect(54,99,16,2,h);
  }
  // A looping two-dimensional, multi-scale noise tile is shared by flame and erosion.
  let field;
  function noiseAtlas(){
    if(field)return field;
    const s=rng(95),size=256;
    field=new Float32Array(size*size);
    for(let f=4,amp=.53;f<=128;f*=2,amp*=.5){
      const grid=Float32Array.from({length:f*f},()=>s()*2-1);
      for(let j=0;j<256;j++){
        const v=j*f/256,q=Math.floor(v),fy=smooth(v-q,0,1);
        const y0=f*q,y1=f*((q+1)%f);
        for(let i=0;i<256;i++){
          const u=i*f/256,x=u|0,x1=(x+1)%f,fx=smooth(u-x,0,1);
          field[j*size+i]+=amp*mix(mix(grid[y0+x],grid[y0+x1],fx),mix(grid[y1+x],grid[y1+x1],fx),fy);
        }
      }
    }
    return field;
  }
  function noise(x,y){return field[((y&255)<<8)+(x&255)];}
  function erosion(x,y,t,v){
    return 165-t*340+.18*x+noise(x*.8+50*v,y*.64-40*t)*65+noise(x*2.2,y*1.5)*19;
  }
  function burningEdge(g,t,c,v,ash){
    const pts=[];
    for(let x=-78;x<=78;x+=3){
      const y=erosion(x,0,t,v);
      pts.push(x,y);
    }
    g.save();g.rotate(-.14+.12*t);g.translate(0,-24*t);
    g.beginPath();g.moveTo(-80,-150);g.lineTo(80,-150);
    for(let j=pts.length-2;j>=0;j-=2)g.lineTo(pts[j],pts[j+1]);
    g.closePath();g.clip();baseCard(g,c,v,v==='');
    g.beginPath();g.rect(-77,-108,154,216);g.clip();
    for(const [w,color] of [[38,'#03010bc0'],[18,c[0]+'6b'],[7,c[1]],[2,c[2]]])line(g,pts,color,w);
    g.restore();
    if(ash&&t<.95)glow(g,0,155-335*t,146,c[0],.46*sin(t*PI),.12);
  }
  function furnace(light){
    noiseAtlas();
    const w=light?126:208,h=light?158:260,tex=sheet(w,h),ctx=tex.getContext('2d'),im=ctx.createImageData(w,h),data=im.data;
    const draw=(g,t,v,flame)=>{
      const a=t*286,sy=t*37+v*124;
      for(let j=0,k=0;j<h;j++){
        const y=j/h*480-294,up=clamp((155-y)/440);
        for(let i=0;i<w;i++,k+=4){
          const x=i/w*400-200;
          const u=x+.21*y+noise(x*.48,y*.35+a)*66+sin(.035*y+sy*.14)*14;
          const n=noise(u*.84+sy,y*.38+a*1.7)+noise(1.85*u+57,y*.92+a*2)*.38;
          const core=1-abs(u)/(135*(1.1-up*.64))-up*1.19;
          const heat=(core+.86*n+.03)*flame;
          const f=clamp(heat*4)*clamp((180-y)/65)*clamp((y+290)/55)*clamp(1.7-abs(x)/115);
          data[k]=255;data[k+1]=Math.max(0,heat*385-25);data[k+2]=Math.max(0,heat*462-246);data[k+3]=f*255;
        }
      }
      ctx.putImageData(im,0,0);
      draw.raw=tex;
      g.drawImage(tex,-200,-294,400,480);
    };
    return draw;
  }
 
  function fire(g,t,c,v,tex,light){
    const burn=smooth(t,.12,.81),intensity=.62+.43*sin(PI*t);
    const s=rng(variant('FIRE',v));
    haze(g,0,8,324,c[0]);
    for(let i=0;i<3;i++){
      const a=2*t+i*2.09;
      oval(g,0,18,180+i*10,118+i*8,c[0]+'86',2.1,a,a+2.9,-.75);
    }
    blend(g,intensity,()=>tex(g,t,v,1.08));
    g.save();g.rotate(-.07+v*.03);
    burningEdge(g,burn,c,v,false);g.restore();
    blend(g,.14+.62*sin(PI*burn),()=>{g.scale(.8,.87);g.translate(-10,42);g.scale(-1,1);g.drawImage(tex.raw,-200,-294,400,480);},'lighter');
    for(let j=0;j<(light?84:184);j++){
      const k=(s()+t*(.6+s()*.5))%1,r=60+s()*158;
      const x=(s()-.5)*2*r+sin(12*k+10*s())*28+50*k;
      const y=170-k*440,dir=sin(k*9+j),len=s()*16+1;
      if(j%5===0)glow(g,x,y,len*1.7,c[0],.58*sin(k*PI));
      line(g,[x,y,x+dir*len*.5,y-len],j%3?c[1]:c[2],s()*2+.4);
    }
    glow(g,0,98,190,c[0],.48,.18);
    if(t>.57)star(g,30,52,42*sin(span(t,.57,1)*PI),c[1]);
  }
  // Ice grows outward from the contact point. Shared facet vertices meet until release.
  function crystal(g,x,y,d,w,r,c,lit){
    if(d<1)return;
    g.save();g.translate(x,y);g.rotate(r);
    const q=d*.78;
    poly(g,[-w*.65,0,-w,-q,0,-d,w,-q,w*.6,0],gradient(g,0,0,0,-d,[c[3]+'55',c[0]+'cc',c[2]]));
    poly(g,[-w*.65,0,-w,-q,0,-d,w*.1,-q*.86],c[3]+'9e');
    poly(g,[w*.1,-q*.86,0,-d,w,-q,w*.6,0],lit?c[1]+'d0':'#2e86eb86');
    poly(g,[-w,-q,w*.12,-q*.85,0,-d],c[2]+'bd');
    line(g,[-w*.6,0,-w,-q,0,-d,w,-q,w*.6,0],c[1]+'bd',1.4);
    line(g,[-w,-q,w*.12,-q*.85,w,-q],c[2],.9);
    if(lit)line(g,[0,-d,w,-q,w*.65,-d*.2],'#edffff',2.1);
    g.restore();
  }
  function ice(g,t,c,v,face,light){
    const s=rng(variant('ICE',v)), freeze=smooth(t,.05,.48), k=out(span(t,.50,1)),release=k*.48+.52*span(t,.5,1)**2;
    haze(g,0,-12,300,c[0]);
    for(let i=0;i<22;i++){
      const a=(i*2.399+v*.33),d=(88+s()*149)*out(span(t,.02+s()*.24,.52));
      const radius=30+release*33;
      crystal(g,sin(a)*radius,-cos(a)*radius,d,8+s()*24,a,c,i%3===1);
    }
    g.save();g.rotate(.12-.28*freeze);
    const cols=4, rows=5;
    const pt=(i,j)=>[i*38.5-77+(i&&i<cols?sin(i*131+j*313)*13:0),j*43.2-108+(j&&j<rows?cos(i*71+j*213)*12:0)];
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const a=pt(i,j),b=pt(i+1,j),d=pt(i,j+1),e=pt(i+1,j+1);
      for(const pts of [[...a,...b,...d],[...b,...d,...e]]){
        const x=(pts[0]+pts[2]+pts[4])/3,y=(pts[1]+pts[3]+pts[5])/3;
        const rad=(abs(x)+abs(y))*.012+.5,angle=Math.atan2(y,x)+s()-.5;
        const disp=release*(90+175*s());
        const tint=s();
        if(light&&release>.05&&i%2&&j%2)continue;
        g.save();g.translate(x+cos(angle)*disp,y+sin(angle)*disp+release*release*87);
        g.rotate((s()-.5)*release*7);g.scale(cos(release*4*rad),1+release*(s()-.5));g.translate(-x,-y);
        g.globalAlpha*=1-smooth(release,.5,1);
        g.beginPath();g.moveTo(pts[0],pts[1]);g.lineTo(pts[2],pts[3]);g.lineTo(pts[4],pts[5]);g.closePath();
        g.clip();g.drawImage(face,-77,-108,154,216);
        blend(g,freeze*(.28+tint*.65),()=>poly(g,pts,tint<.3?c[0]:tint<.72?c[1]:c[2]));
        blend(g,freeze,()=>line(g,[...pts,pts[0],pts[1]],c[2],1.9));
        g.restore();
      }
    }
    g.restore();
    const flash=sin(PI*span(t,.44,.67));
    glow(g,0,0,192,'#defdff',flash*.9);
    for(let n=0;n<(light?50:105);n++){
      const a=s()*tau,r=40+s()*212+release*85,k=(t*.5+s())%1;
      const x=cos(a)*r,y=sin(a)*r+(k-.5)*46;
      if(n%12===0)star(g,x,y,5+10*s(),c[1]);else circle(g,x,y,s()*2,c[2]+'cf');
    }
  }
  function grav(g,t,c,v,face,light){
    const s=rng(variant('GRAVITY',v));
    const r=66+24*out(span(t,0,.35))+14*sin(PI*span(t,.55,.82));
    const k=span(t,.04,.9);
    g.save();g.rotate(-.29+.035*v+.16*sin(t*4));
    haze(g,0,0,r*3.2,c[0]);glow(g,0,0,r*3.9,c[1],.55,.14);
    for(let j=0;j<(light?75:182);j++){
      const a=s()*tau-t*(1.1+s()),d=r*(1.05+2.9*s());
      const y=d*.72*sin(a),x=d*cos(a),curve=.5+pow(r/d,2);
      const f=1+pow(r/d,2)*.18;
      line(g,[x*f,y*curve,cos(a-.02)*d*f,d*.72*sin(a-.02)*curve],c[1]+'a4',s()*.95+.25);
    }
    function disk(front){
      for(let j=0;j<(light?48:126);j++){
        const u=s(),size=r*(1.03+u*2.4),a=tau*s()+t*8/(.28+u);
        const pts=[],n=24;
        for(let i=0;i<=n;i++){
          const angle=PI*(i/n+Number(!front)),x=size*cos(angle),b=abs(x)/r;
          let y=sin(angle)*(.21*size+s()*3);
          if(!front)y-=r*(1.05-u*.14)*Math.exp(-.71*b*b);
          pts.push(x,y+sin(angle*4+a)*1.5);
        }
        const strength=(.09+.38*(1-u))*(.6+.4*sin(a));
        blend(g,strength,()=>line(g,pts,u<.19?c[2]:u<.6?c[1]:c[0],.8+2*s()),'lighter');
      }
    }
    disk(false);
    for(let j=0;j<3;j++){
      const u=clamp(k*1.65-j*.24);
      if(u>=1)continue;
      const a=j*tau/3+v*.46+u*2.5,dist=r+122-142*u;
      g.save();g.translate(cos(a)*dist,sin(a)*dist*.81);
      g.rotate(a+PI*.5);g.scale(.54*(1-u*.8),.54*(1-u*.2));
      // Tidal stretching towards the horizon.
      for(let y=0;y<216;y+=6){
        const z=y/216,n=u*u*z*z;
        g.drawImage(face,0,y,154,6,-77+76*n,-108+y+85*n,154*(1-.7*n),7+6*n);
      }
      g.restore();
    }
    glow(g,0,0,r*1.34,c[1],.93);
    circle(g,0,0,r,'#010107');
    oval(g,0,0,r,r,'#fff6f3',1.7);
    oval(g,0,0,r*.96,r*.96,c[0]+'bb',2.5);
    disk(true);
    glow(g,0,r*.18,r*3.65,c[1],.42,.033);
    star(g,-r*.97,r*.07,40+25*sin(k*PI),c[2]);g.restore();
  }
  function death(g,t,c,v){
    noiseAtlas();
    const s=rng(variant('DEATH',v)),k=smooth(t,.16,.84);
    const radius=118+18*sin(t*3);
    glow(g,0,-15,277,c[0],.38);
    for(let i=0;i<5;i++){
      const a=t*(i%2?-1:1)+i*1.32;
      oval(g,0,-15,radius+i*10,radius+i*10,i===0?c[1]:c[0]+'89',i===0?2:.8,a,a+PI*1.42);
    }
    for(let i=0;i<86;i++){
      const a=i*tau/86+t*.42,dist=radius+6,outer=dist+(i%7?6:25);
      line(g,[dist*cos(a),dist*sin(a)-15,outer*cos(a),outer*sin(a)-15],c[1]+'88',.9);
    }
    circle(g,0,-15,radius-2,'#08040c');
    glow(g,0,2,158,c[0],.27);
    burningEdge(g,k,c,v,true);
    for(let j=0;j<280;j++){
      const x=s()*144-72,y=s()*199-102;
      const u=span(k,.39-y*.003+s()*.08,1);
      if(!u){s();s();continue;}
      const d=80+s()*220,ox=x+u*d*.65+sin(u*5+j)*u*43,oy=y-d*u*.71+sin(u*8+j)*u*36;
      g.save();g.translate(ox,oy);g.rotate(u*9+j);g.globalAlpha*=1-.88*u*u;
      const w=s()**3*7+.6;
      poly(g,[-w,0,w,-w*.7,w*.4,w*1.4,-w*.7,w],j%8===0?c[1]:j%3?'#928495':'#2e2035');g.restore();
    }
    g.save();g.translate(0,-14);g.rotate(-1.05);
    const a=sin(PI*span(t,.21,.64));glow(g,0,0,400,c[0],a,.038);
    line(g,[-340*a,0,340*a,0],c[2],3*a+.01);g.restore();
    if(k>.59){
      const o=out(span(k,.59,1));
      blend(g,o,()=>{
        for(const sign of [-1,1])poly(g,[sign*5,29,sign*69,-37,sign*15,-5],c[1]);
        line(g,[0,-73,0,72],c[1],1.5);star(g,0,24,26,c[2]);
      });
    }
  }
  function final(g,t,c){
    const k=smooth(t,.08,.58),burst=out(span(t,.57,.98));
    haze(g,0,0,352,c[1]);
    for(let i=0;i<96;i++){
      const a=tau*i/96+t*.24,d=(i%4?140:166)+16*burst;
      line(g,[cos(a)*126,sin(a)*126,cos(a)*d,sin(a)*d],c[2]+'9d',i%4?1:3);
    }
    for(let i=0;i<3;i++){
      const a=t*PI*.55+i*PI/3;
      oval(g,0,0,208,62,c[1],1.4,0,tau,a);
      star(g,208*cos(a),208*sin(a),21,c[1]);
      const r=230*(1-k)+63;
      g.save();g.rotate(i*tau/3+(1-k)*1.8);g.translate(0,-r);
      poly(g,[0,-73,62,22,0,62,-62,22],gradient(g,-60,-52,28,41,['#fffdeb',c[0],'#643312',c[1],c[2]]));
      poly(g,[0,-66,0,49,-54,21],gradient(g,0,-48,0,42,[c[3],c[0],c[1]]));
      line(g,[0,-63,0,53,54,21,0,-63],c[2],2);g.restore();
    }
    glow(g,0,0,210,c[2],.9*sin(burst*PI));star(g,0,0,20+burst*86,c[2]);
    if(burst>0)oval(g,0,0,burst*311,burst*311,c[2]+'83',1.2);
  }
  // The protocol defines the material. The command determines the movement and count.
  function action(g,t,p,value,face,c,draw){
    const a=smooth(t,.18,.69),b=out(span(t,.45,.94));
    const echo=(x,y,angle,z,opacity=1)=>{
      if(z<=0||opacity<=0)return;
      blend(g,opacity,()=>{
        g.translate(x,y);g.rotate(angle);g.scale(z,z);
        glow(g,0,0,166,c[0],.69);
        g.drawImage(face,-77,-108);
      });
    };
    const mode=p+value;
    g.save();
    switch(mode){
      case 'FIRE0':g.scale(.88+.12*cos(a*PI),1);g.rotate(-.38*sin(PI*a));break;
      case 'FIRE2':g.translate(-98*b,60*b);g.rotate(-b*.69);break;
      case 'FIRE3':g.scale(1,max(.06,abs(cos(a*PI))));break;
      case 'FIRE4':for(let i=-1;i<=1;i++)echo(i*101*a,-136+136*a,i*.28,.53,1-b);break;
      case 'FIRE5':g.translate(0,154*a-42);g.rotate(a*.69);break;
      case 'ICE1':g.translate(mix(-108,65,a),-42*sin(PI*a));g.rotate(a*.4-.25);break;
      case 'ICE3':echo(0,-172*b,-.28*b,.89,1-b);g.translate(95*b,52*b);break;
      case 'ICE4':case 'ICE6':
        for(let i=0;i<(value===4?1:3);i++){
          g.save();g.rotate(t*2+i*PI/3);oval(g,0,0,184,76,c[2],2.8);g.restore();
        }
        t=min(.47,t);break;
      case 'ICE5':g.translate(-60*a,129*a);g.rotate(a*.715);break;
      case 'GRAVITY0':g.rotate(-t*1.06);g.scale(.87,.87);break;
      case 'GRAVITY1':g.rotate(-.52*sin(a*PI));break;
      case 'GRAVITY2':g.scale(1,.24+.76*abs(cos(a*PI)));break;
      case 'GRAVITY5':g.rotate(.77+1.81*a);break;
      case 'GRAVITY6':g.rotate(-1.29);g.scale(-1,1);break;
      case 'DEATH0':for(const sign of [-1,1])echo(sign*(193-108*a),0,sign*.24,.53,1-a);break;
      case 'DEATH1':echo(94-94*a,103-103*a,.22-.45*a,.94,1-b);g.translate(-56+56*a,-33+33*a);break;
      case 'DEATH2':for(let i=-2;i<=2;i++)if(i)echo(i*79,19*i*i,.098*i,.43,1-b);break;
      case 'DEATH4':g.rotate(-.62*sin(a*PI));g.scale(1-b*.39,1-b*.39);break;
      case 'DEATH5':g.translate(0,141*a);g.rotate(-a*.85);break;
    }
    draw(t);g.restore();
    if(mode==='FIRE4'||mode==='GRAVITY1'||mode==='FIRE0'){
      const count=mode==='FIRE4'?4:2;
      for(let j=0;j<count;j++){
        const k=(j-(count-1)/2);
        echo(k*94*b,-145*b+abs(k)*22,b*k*.39,.47*b,1-smooth(t,.84,.985));
      }
    }
  }
  function art(p,v,light=false,back=false,command=v){
    const c=ink[p],tex=p==='FIRE'?furnace(light):null,face=sheet(154,216);
    const ctx=face.getContext('2d');ctx.translate(77,108);baseCard(ctx,c,v,back);
    return (g,t,cam=true)=>{
      const crush=sin(PI*span(t,.46,.62));
      const z=cam?(.61+.39*out(span(t,0,.35))+.07*crush+.06*t):1;
      g.save();g.scale(z,z);
      action(g,t,p,command,face,c,t=>{
      if(p==='FIRE')fire(g,t,c,v,tex,light);
      else if(p==='ICE')ice(g,t,c,v,face,light);
      else if(p==='DEATH')death(g,t,c,v);
      else if(p==='GRAVITY')grav(g,t,c,v,face,light);
      else final(g,t,c);
      });
      g.restore();
    };
  }
  function portrait(p,v,light,cam){
    const draw=art(p,v,light);
    const c=ink[p];
    return (g,w,h,t)=>{
      const tall=w<=730&&w<h*1.15;
      const x=w*(tall?.5:.28),y=h*(tall?.298:.485);
      const sc=tall?Math.min(w/470,h/900):Math.min(w/960,h/610);
      const s=rng(variant(p,v)),time=t<.45?t:t<.64?.45+(t-.45)*.45:.5355+(t-.64)*1.29;
      g.fillStyle=gradient(g,0,0,w,h,['#050612','#050814','#020308']);g.fillRect(0,0,w,h);
      haze(g,x,y,sc*640,c[0]);
      for(let i=0;i<(light?90:228);i++){
        const angle=tau*s(),r=(90+s()*650+t*(p==='GRAVITY'?-96:80))*sc;
        const px=x+r*cos(angle),py=y+r*sin(angle);
        const k=sin(i+t*7)*.25+.46;
        blend(g,k,()=>circle(g,px,py,sc*(.45+s()**4*2.3),i%2?c[1]:c[2]));
      }
      g.save();g.translate(x,y);g.scale(sc,sc);
      const flash=sin(PI*span(time,.46,.65));
      for(let i=0;i<3;i++){
        g.setLineDash(i===1?[3,17]:[36,65,12,23]);g.lineDashOffset=i%2?time*138:-time*123;
        oval(g,0,0,218+24*i,218+24*i,c[1]+'4a',i===1?3:1);
      }
      g.setLineDash([]);
      draw(g,time,cam);
      if(flash>.01)glow(g,0,6,430,c[2],flash*.18,.09);
      g.restore();
      const shade=tall?gradient(g,0,h*.41,0,h*.60,['#03050a00','#030611bd','#030611']):gradient(g,w*.36,0,w*.65,0,['#03050a00','#030611ad','#030611']);
      g.fillStyle=shade;g.fillRect(0,0,w,h);
    };
  }
  function cutin(cut,p,v,seconds,sound){
    if(!Object.hasOwn(ink,p)||!enabled())return;
    const light=SET.cinemaQuality==='light',cam=SET.shake!==false;
    const paint=portrait(p,v,light,cam);
    cut.style.setProperty('--ac',ink[p][1]);cut.classList.add('element-cut');
    cut.dataset.element=p;
    const id=String(v).padStart(2,'0');
    cut.querySelector('.cin-cuttag')?.setAttribute('data-code',p==='FINAL'?'03 / 03':p+'  ·  '+id);
    const ms=seconds*1000, length=Math.min(ms*.99,p==='FINAL'?3300:2580);
    return run({host:cut,ms,light,className:'element-art',
      onCue:kind=>sound(kind,p),markers:[[0,'opening'],[.48*length/ms,'impact']],
      paint(g,w,h,t){
        const phase=t*ms/length;
        // Once the action resolves keep a slow moving hold while reading.
        paint(g,w,h,phase<=.89?phase:.89+.065*sin((phase-.89)*1.6));
      }});
  }
  function path(g,a,b,p,t,c,light){
    const theta=Math.atan2(b.y-a.y,b.x-a.x),dist=Math.hypot(b.x-a.x,b.y-a.y);
    const u=smooth(t,.04,.49),s=rng(2237);
    g.save();g.translate(a.x,a.y);g.rotate(theta);
    const curve=Math.min(dist*.15,90)*(p==='DEATH'?0:1);
    const center=x=>sin(x*PI)*curve+sin(tau*x*2-10*t)*sin(PI*x)*7;
    if(p==='ICE'){
      for(let i=0;i<24;i++){
        const f=i/24,d=out(span(u-f,0,.16));
        crystal(g,dist*f,center(f),d*(12+s()*30),5,.9+(i%2)*1.5,c,i%2);
      }
    }else if(p==='FIRE'){
      for(let i=0;i<(light?22:44);i++){
        const f=u*s(),x=dist*f,y=center(f)+(s()-.5)*35;
        glow(g,x,y,s()*18+10,c[0],.8);
        line(g,[x-7,y,x+9,y+s()*3],c[2],1.4);
      }
    }
    const pts=[];
    for(let j=0;j<=40;j++){const f=u*j/40;pts.push(f*dist,center(f));}
    for(const [width,color] of [[18,c[0]+'3c'],[6,c[0]+'bf'],[1.5,c[2]]])line(g,pts,color,width);
    star(g,u*dist,center(u),22+sin(PI*u)*30,c[1]);g.restore();
  }
  let table=null;
  async function impact(src,targets,kind,origin,dest,sound){
    let host,anim;
    const hidden=[];
    if(!src||src.faceDown||!Object.hasOwn(ink,src.protocol)||!enabled())return false;
    try{
      const p=src.protocol,c=ink[p],light=SET.cinemaQuality==='light',cam=SET.shake!==false;
      const rect=e=>{const r=e?.getBoundingClientRect?.();return r?.width&&r.height?r:null;};
      const center=r=>({x:r.left+r.width/2,y:r.top+r.height/2});
      const visible=targets.map(card=>({el:elOf(card),card})).map(o=>({...o,r:rect(o.el)})).filter(o=>o.r);
      if(!visible.length)return false;
      const source=origin||rect(elOf(src))||visible[0].r,from=center(source);
      const items=visible.slice(0,light?3:6).map(({el,card,r},i)=>{
        const to=center(r),end=dest?center(dest):to;
        const radius=Math.max(42,Math.min(118,Math.max(r.width*.78,r.height*.58)));
        // The back has no numeric identity, even in a reflected or orbiting fragment.
        const draw=art(p,card.faceDown?'':Number(card.value),light||i>0,card.faceDown,src.value);
        return {el,draw,to,end,radius,r};
      });
      const ms=Math.round((kind==='move'?1020:kind==='erase'?1080:760)*
        (SET.commandPace==='quick'?.66:1)*Math.max(.65,Math.min(1.15,Number(SET.fx))));
      table?.stop();
      host=document.createElement('div');
      host.className='element-hit';host.setAttribute('aria-hidden','true');
      document.body.appendChild(host);
      const shade=p==='DEATH'?.79:.49;
      anim=run({host,light,ms,markers:[[0,'launch'],[.52,'contact']],onCue:k=>sound(k,p),
        paint(g,w,h,t){
          const approach=span(t,0,.47),burst=span(t,.34,1),envelope=smooth(t,0,.19)*(1-smooth(t,.79,1));
          const power=sin(PI*span(t,.48,.7));
          g.fillStyle='rgba(2,5,12,'+(envelope*shade)+')';g.fillRect(0,0,w,h);
          if(cam){g.translate(sin(t*83)*power*3,cos(t*107)*power*2);}
          for(const {el,draw,to,end,radius,r} of items){
            const at=kind==='move'&&p==='GRAVITY'?end:to;
            const start=kind==='move'&&p==='GRAVITY'?to:from;
            blend(g,1-smooth(t,.45,.71),()=>path(g,start,at,p,t,c,light));
            if(t<.4)glow(g,from.x,from.y,80,c[0],sin(PI*approach)*.88);
            if(t>.31&&kind==='erase'&&!hidden.some(([item])=>item===el)){
              hidden.push([el,el.style.visibility]);el.style.visibility='hidden';
            }
            if(t>.18){
              g.save();g.translate(at.x,at.y);
              const sc=radius/150*(.35+.65*out(span(t,.18,.46)));
              g.scale(sc,sc);
              blend(g,smooth(t,.18,.36)*(1-smooth(t,.85,1)),()=>draw(g,span(t,.16,1),cam));
              g.restore();
            }
            if(kind==='move'&&t>.48){
              const u=smooth(t,.48,.95),a=Math.atan2(end.y-to.y,end.x-to.x);
              const x=mix(to.x,end.x,u)+sin(a)*sin(PI*u)*35;
              const y=mix(to.y,end.y,u)-cos(a)*sin(PI*u)*35;
              blend(g,sin(PI*u),()=>{
                glow(g,x,y,radius,c[1],.86);g.translate(x,y);g.rotate((p==='ICE'?.32:PI*1.8)*u);
                const sc=Math.min(.6,r.width/154)*(1-u*.75);g.scale(sc,sc);
                baseCard(g,c,0,true);
              });
            }
            if(burst>0)glow(g,at.x,at.y,radius*2,c[2],power*.7,.08);
          }
        }});
      table=anim;await anim.promise;return true;
    }catch(err){console.warn('Element scene unavailable',err);return false;}
    finally{
      for(const [el,state] of hidden)el.style.visibility=state;
      if(table===anim)table=null;
      host?.remove();
    }
  }
  window.ElementScenes=Object.freeze({cutin,impact,portrait,enabled,handles:p=>Object.hasOwn(ink,p)&&enabled(),stop:()=>table?.stop()});
})();
