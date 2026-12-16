/* Legion. An original, articulated 3-D cast for the formation and victory shots.
   Camera, joints and cloth are in world space. The renderer only needs Canvas2D. */
(()=>{
  'use strict';
  const S=window.TableShot;if(!S)return;
  const {tau,clamp,mix,span,smooth,out,rng,circle,poly,line,gradient,glow,star,sheet,run}=S;
  const {sin,cos,PI,abs,sqrt,min,max}=Math;
  const names=['寄せ集め','散兵','大隊','密集','楔形'];
  const labels=['HOST','SKIRMISH LINE','BATTALION','PHALANX','WEDGE'];
  const palette={
    bronze:'#bd7938',trim:'#f5c778',steel:'#62778c',ebony:'#121728',ink:'#070a13',shade:'#202b42',belt:'#522f27',silver:'#c3d8e0'
  };
  const {bronze,trim,steel,ebony,ink,shade,belt,silver}=palette;
  const colorMemo=new Map();
  function tone(c,f){
    const k=Math.round(f*18),key=c+k;
    if(colorMemo.has(key))return colorMemo.get(key);
    const v=parseInt(c.slice(1),16);
    const channel=(n,t)=>Math.round(min(255,(v>>n&255)*k/18+t*max(0,k-20)+max(0,10-k)*.7));
    const rgb='rgb('+channel(16,7)+','+channel(8,5)+','+channel(0,3)+')';
    colorMemo.set(key,rgb);return rgb;
  }
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const lerp=(a,b,k)=>add(a,mul(sub(b,a),k));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1));
  function knight(g,cam,actor,clock,light){
    const {x,z,index,cloth,leader,phase}=actor;
    const gait=clock*tau*4.35+phase;
    const drive=sin(gait),bounce=.082*drive*drive,twist=.24*drive;
    const root=.895+bounce;
    const faces=[],segment=light?6:8;
    const project=([a,b,c])=>cam(a+x,b,c+z);
    const push=(verts,col,lum,offset=0)=>{
      let depth=0;const pts=[];
      for(const v of verts){
        const p=project(v);depth+=p[2];pts.push(p[0],p[1]);
      }
      faces.push([depth/verts.length+offset,pts,tone(col,lum)]);
    };
    const angle=cam.yaw,look=[-sin(angle),0,cos(angle)];
    const upper=([u,v,w])=>[u*cos(twist)+w*sin(twist)+drive*.047,root+v,w*cos(twist)-u*sin(twist)+v*.244];
    const socket=(sign)=>upper([sign*.302,.53,0]);
    // A tapered elliptical tube, with an independent orientation for every joint.
    function tube(a,b,ra,rb,col,width=1,n=segment){
      const y=unit(sub(b,a)),ex=unit(cross(y,[0,0,1])),ez=cross(ex,y);
      const ring=(pt,r,i)=>add(pt,add(mul(ex,sin(tau*i/n)*r),mul(ez,cos(tau*i/n)*r*width)));
      let v=ring(a,ra,0),w=ring(b,rb,0);const cap=[w];
      for(let i=1;i<=n;i++){
        const vn=ring(a,ra,i),wn=ring(b,rb,i);
        const normal=unit(cross(sub(vn,v),sub(w,v)));
        const facing=normal[0]*look[0]+normal[1]*.05+normal[2]*look[2];
        if(facing>-.19){
          const lit=-.68*normal[0]+.48*normal[1]+.33*normal[2];
          const lum=.54+.63*lit+1.0*max(0,lit-.45)**.5+(facing<.25?.34:0);
          push([v,vn,wn,w],col,max(.31,lum));
        }
        v=vn;w=wn;cap.push(w);
      }
      if(y[2]>.15||b[1]<.84)push(cap,col,1.1,.003);
    }
    const plate=(ya,yb,r1,r2,col,d=.66)=>tube(upper([0,ya,0]),upper([0,yb,0]),r1,r2,col,d);
    // Wind travels from the shoulder clasps to the free trailing edge.
    function cape(u,v){
      const wave=sin(v*6-clock*28+u*3+index);
      return upper([u*(.265+.23*v)-v*v*(.26+.13*sin(clock*12))+.082*v*wave,
        .53-v*.91+v*v*(.16*wave+.12),-.085-v*1.06-.064*cos(u*8+v*3-clock*14)]);
    }
    for(let i=-3;i<3;i++)for(let j=0;j<4;j++){
      const u=i/3,v=j/4;
      push([cape(u,v),cape(u+1/3,v),cape(u+1/3,v+.25),cape(u,v+.25)],cloth,.50+.28*cos(u*8+v*4-clock*15));
      if(j===3)push([cape(u,.965),cape(u+1/3,.965),cape(u+1/3,1),cape(u,1)],trim,.7);
    }
    for(const side of [-1,1]){
      // The planted foot moves backwards relative to the pelvis. Solve the knee hinge.
      const step=side*drive,swing=side*cos(gait);
      const hip=[side*.126,root,0],ankle=[side*(.15+.05*max(0,swing)),.11+.34*max(0,swing)**2,.391*step-.07-.18*max(0,swing)];
      const leg=sub(ankle,hip),mid=lerp(hip,ankle,.49);
      const knee=add(mid,mul(unit([side*.066,leg[2],-leg[1]]),sqrt(max(.003,.48**2-(leg[1]**2+leg[2]**2)*.25))));
      tube(knee,hip,.092,.147,ebony);
      tube(ankle,knee,.074,.102,belt);
      tube(lerp(ankle,knee,.16),lerp(ankle,knee,.86),.079,.116,steel);
      tube(lerp(ankle,knee,.78),lerp(ankle,knee,.84),.118,.116,trim);
      tube(add(knee,[0,-.072,.012]),add(knee,[0,.06,.012]),.084,.117,bronze,1.15,6);
      tube(add(ankle,[0,-.093,.046]),add(ankle,[0,.047,.012]),.099,.084,ebony,1.68);
      const shoulder=socket(side),elbow=add(shoulder,[side*(.098-.03*step),-.265+.054*step**2,-step*.242-.016]);
      const hand=add(elbow,[-side*(.105-.083*step),.035-.19*step,.29-.06*step**2]);
      tube(elbow,shoulder,.08,.114,shade);
      tube(elbow,hand,.093,.069,steel);
      tube(lerp(elbow,hand,.73),lerp(elbow,hand,.88),.083,.08,trim);
      tube(add(hand,[0,-.087,0]),add(hand,[0,.082,0]),.082,.075,belt);
      tube(add(hand,[0,.009,.006]),add(hand,[0,.066,.006]),.091,.072,bronze);
      for(let j=0;j<2;j++){
        const a=lerp(shoulder,elbow,j*.21+.07);
        tube(add(a,[0,-.046,0]),add(a,[0,.112-.036*j,0]),.167-.017*j,.085,leader?bronze:steel);
        tube(add(a,[0,-.067,0]),add(a,[0,-.046,0]),.164-.015*j,.168-.016*j,trim);
      }
    }
    plate(-.16,.06,.287,.206,cloth);
    for(let i=-3;i<=3;i++){
      const flap=(j,v)=>upper([sin(j*.415)*(.215+.105*v),.02-v*(.26+.045*cos(i*3)),cos(j*.415)*(.156+.124*v)+.073*v+.073*max(0,drive*j*.5)*v]);
      push([flap(i-.46,0),flap(i+.46,0),flap(i+.45,.86),flap(i,1),flap(i-.45,.86)],i%2?belt:shade,1-i*.13,-.014);
      push([flap(i-.41,.75),flap(i+.41,.75),flap(i,.9)],trim,.95-i*.08,-.046);
    }
    plate(.04,.39,.189,.272,shade);
    for(let i=0;i<3;i++){
      plate(.088+.081*i,.162+.081*i,.227+i*.016,.225+i*.016,leader?bronze:steel);
    }
    plate(.004,.092,.23,.223,belt,.74);
    plate(.023,.072,.235,.231,trim,.76);
    plate(.316,.535,.262,.327,leader?bronze:steel);
    plate(.535,.626,.324,.209,leader?bronze:steel);
    plate(.592,.656,.258,.189,cloth,.86);
    const badge=(w,y,d)=>upper([w,y,d]);
    for(let s of [-1,1]){
      push([badge(s*.205,.54,.18),badge(0,.44,.235),badge(0,.398,.234),badge(s*.166,.46,.201)],trim,s===1?.94:1.36,-.025);
    }
    push([badge(0,.565,.229),badge(.063,.49,.229),badge(0,.405,.244),badge(-.063,.49,.229)],shade,1,-.05);
    push([badge(0,.535,.239),badge(.028,.49,.237),badge(0,.448,.25),badge(-.028,.49,.237)],trim,1.65,-.053);
    const head=upper([0,.642,.028]),helm=(a,b,c)=>add(head,[a-.055*drive,b,c]);
    const shell=(a,b,r,s,col)=>tube(helm(0,a,0),helm(0,b,0),r,s,col,1,10);
    shell(0,.249,.122,.161,ink);
    shell(.172,.259,.18,.16,leader?bronze:steel);
    shell(.259,.305,.16,.109,leader?bronze:steel);
    shell(.305,.333,.109,.035,trim);
    shell(.161,.188,.188,.182,trim);
    for(const s of [-1,1]){
      const h=(a,b,c)=>helm(a*s,b,c);
      const tint=s>0?.78:1.26;
      push([h(.045,.096,.162),h(.137,.134,.126),h(.16,.162,.023),h(.134,.001,.061),h(.053,-.022,.151)],leader?bronze:steel,tint,-.026);
      push([h(.051,-.015,.15),h(.133,.002,.078),h(.124,.015,.108)],trim,tint,-.046);
      push([h(.019,.124,.175),h(.123,.146,.141),h(.064,.118,.173)],'#ffcc68',1.6,-.035);
      push([h(0,.148,.198),h(0,.036,.189),h(.029,.051,.176),h(.033,.155,.182),h(.148,.155,.125),h(.129,.194,.139),h(.027,.207,.182)],trim,tint,-.046);
    }
    // Swept horsehair crest on the helmet.
    const fan=(i,d,s)=>{
      const a=-1.04+i*.239;
      const r=.19+d*(leader?.16:.107);
      return helm(s*(.031+d*.013)+d*.022*sin(i*.44-clock*22),.193+cos(a)*r,sin(-a)*r-.039*d);
    };
    for(let i=0;i<11;i++){
      for(const s of [-1,1])push([fan(i,0,s),fan(i+1,0,s),fan(i+1,1,s),fan(i,1,s)],cloth,.79+.24*cos(i*.71)+.23*(i%2));
      push([fan(i,1,-1),fan(i+1,1,-1),fan(i+1,1,1),fan(i,1,1)],cloth,1.37+.18*(i%2));
    }
    faces.sort((a,b)=>b[0]-a[0]);
    for(const [,pts,col] of faces)poly(g,pts,col);
  }
  function formation(d,clock){
    const n=d.cards.length,k=d.fog?-1:d.rank,assemble=out(span(clock,0,.41)),result=[];
    for(let i=0;i<n;i++){
      const side=i===0?0:i%2?-1:1;
      let x=side,z=-abs(side)*.95;
      if(k===3){x=.916*(i-(n-1)/2);z=0;}
      else if(k===2){x=side*.97;z=-.24*i;}
      else if(k===1){x=side*1.49;z=-.41*(i-1);}
      else if(k<=0){x=side*(i===1?1.34:1.12);z=-1.62*(i===2?1:.18*i);}
      // Mud permits a fourth card. Keep both staggered ranks visible from the
      // front, even as the camera crosses the formation's centre on a phone.
      if(n===4&&k!==3){
        const layout=k===4?[[.42,0],[-.54,-.86],[1.58,-.74],[-2.07,-1.88]]:
          k===2?[[.46,0],[-.49,-.22],[1.56,-.38],[-1.62,-.54]]:
          k===1?[[.49,-.27],[-.53,.12],[1.84,-.54],[-1.92,-.72]]:
          [[.46,0],[-.57,-.57],[1.88,-1.22],[-1.78,-.91]];
        [x,z]=layout[i];
      }
      x+=Math.sign(x)*(1-assemble)*1.95;
      z-=i*(1-assemble)*.87;
      const phase=.3+(k===3?.08*i:k===4?.21*i:i*1.93);
      result.push({x,z,phase,index:i,cloth:d.colors[i]||'#c64032',leader:i===0});
    }
    return result;
  }
  function standard(g,x,bottom,h,col,t,dir){
    g.save();g.translate(x,bottom);g.scale(h*dir,h);
    line(g,[0,0,0,-1],'#301f24',.017);
    line(g,[-.005,0,-.005,-1],trim,.004);
    poly(g,[0,-1.05,.024,-1.015,0,-.98,-.024,-1.015],trim);
    const f=(i,j)=>[i*.049,-.964+.021*i+.023*sin(i*1.09-t*26)*i/7+j*(.36-.12*(i===7?1:0))];
    for(let i=0;i<7;i++){
      poly(g,[...f(i,0),...f(i+1,0),...f(i+1,1),...f(i,1)],tone(col,.72+.37*sin(i*1.09-t*26)));
      for(const j of [.045,.91])line(g,[...f(i,j),...f(i+1,j)],trim,.012);
    }
    line(g,[...f(3,.21),...f(4.67,.48),...f(3,.72),...f(1.33,.48),...f(3,.21)],trim,.016);
    g.restore();
  }
  function terrain(g,w,h,t,clock,d,actors,cam,light){
    const r=rng(61453),horizon=cam.horizon,side=d.mine?-1:1;
    const sunX=w*(.5+side*(.265-.155*t)),sunY=h*.33;
    const fog=d.fog;
    const sky=fog?['#121e31','#718899','#eeedde']:d.mine?['#071329','#375572','#ffc370']:['#190f27','#713144','#ffa04f'];
    g.fillStyle=gradient(g,0,0,0,horizon,sky);g.fillRect(0,0,w,h);
    glow(g,sunX,sunY,h*.52,fog?'#d5ffff':'#ffb553',.94);
    circle(g,sunX,sunY,h*.079,'#ffefd3');
    for(let i=0;i<25;i++){
      const a=(r()*1.35-.21+.15*clock)*w,b=r()*h*.448;
      const u=h*(.07+r()*.3);
      poly(g,[a,b,a+u,b-1.3,a+u*.76,b-u*.035,a+u*.41,b-u*.015,a+u*.25,b-u*.027],'#ffffff19');
    }
    for(let j=0;j<3;j++){
      const pts=[-w,h],ampl=h*(.18-.046*j);
      for(let i=-6;i<54;i++){
        const x=(i/46-.084*clock*(j+1)/3)*w;
        const y=horizon+h*.008*j-ampl*(.26*r()+.36+.37*cos(.41*i+j*2.2))+.043*h;
        pts.push(x,y);
      }
      poly(g,[...pts,w*1.1,h],['#382b4959','#3426387e','#151726a1'][j]);
    }
    const ground=gradient(g,0,horizon,0,h,fog?['#8d9ea8','#42556a','#101321']:['#c08c62','#634845','#241c27','#0d0d18']);
    g.fillStyle=ground;g.fillRect(0,horizon,w,h-horizon);
    for(let i=0;i<(light?72:146);i++){
      const x=r()*28-14,z=-16+((r()+clock*.59)%1)*18;
      const a=cam(x,0,z),b=cam(x+.049,0,z+.25+r()*.55);
      if(a[2]>.25&&b[2]>.25)line(g,[...a.slice(0,2),...b.slice(0,2)],i%4?'#36232c60':'#fff0ad61',max(.68,2.5/a[2]));
    }
    for(let i=-12;i<13;i++){
      const x=i*1.22,z=-7.8-(i%3);
      const [u,v,dep]=cam(x,0,z),k=cam.focal/dep;
      if(u<-k||u>w+k)continue;
      g.save();g.globalAlpha=.58;
      const c=d.mine?'#253349':'#351a2d';
      if(abs(i)%4===2)standard(g,u,v,3.5*k,d.colors[abs(i)%actors.length],clock,i<0?-1:1);
      const b=v-k*(1.64+.08*abs(sin(i+clock*18)));
      g.translate(u,b);g.scale(k,k);
      circle(g,0,0,.162,c);
      poly(g,[-.127,-.044,-.20,-.19,.02,-.28,.064,-.085,.162,.085,.079,.15,.24,.17,.43,.48,.34,.56,.27,.38,.18,.59,.27,.86,.12,.91,.18,1.59,.008,1.64,-.03,.97,-.24,1.62,-.37,1.62,-.27,.88,-.33,.79,-.22,.53,-.28,.36,-.38,.63,-.47,.54,-.33,.21,-.1,.15],c);
      line(g,[-.16,-.03,.14,-.024],'#ffd49069',.018);
      g.restore();
    }
    for(const s of [-1,1]){
      const [x,y,dep]=cam(2.45*s,0,-2.16);
      standard(g,x,y,cam.focal/dep*3.47,d.colors[0],clock,s);
    }
    glow(g,w*.47,horizon,w*.87,fog?'#e3f2ff':'#ffcd96',.7,h/w*.18);
    for(const a of actors){
      const [x,y,dep]=cam(a.x,0,a.z);
      glow(g,x,y,cam.focal/dep*1.06,'#160f1c',.94,.175);
    }
  }
  function debris(g,w,h,cam,d,actors,t,clock,light){
    const r=rng(31416);
    for(const a of actors){
      const [x,y,dep]=cam(a.x,0,a.z),scale=cam.focal/dep;
      for(let j=0;j<(light?4:9);j++){
        const u=(r()+clock*4)%1,x0=x+(r()-.5)*(u*1.25+.34)*scale;
        glow(g,x0,y-u*.24*scale,scale*(.12+.45*u),d.fog?'#e4f7fc':'#fadda1',.32*sin(PI*u),.51);
      }
    }
    if(d.fog)for(let i=0;i<10;i++)glow(g,w*((r()+.52*clock)%1),h*(.38+r()*.46),.54*w,'#e2fafe',.53,.31);
    for(let i=0;i<(light?48:148);i++){
      const u=(r()+clock*(.28+.9*r()))%1,x=w*.5+(r()-.5)*w*(.96+u*1.2),y=h*(.82-.57*u+(r()-.5)*.49);
      const sz=.6+u*u*4*r(),c=i%4?'#ffe7a8':'#fff4dc';
      g.globalAlpha=sin(PI*u)*.86;
      line(g,[x,y,x+sz*(x/w-.34)*2,y-sz],c,sz*.55);
    }
    g.globalAlpha=1;
    if(t>.78)glow(g,w/2,.56*h,w*.75,'#ffc56a',sin(PI*span(t,.78,.98))*.45,.2);
  }
  function lettering(g,w,h,t,d,faces,showSkip){
    const k=min(h/640,w/590),cx=w*.5,final=!!d.final,won=d.mine;
    const head=d.fog?'霧中の布陣':names[d.rank],accent=won?'#ffe1a1':'#ffb28c';
    const owner=won?d.mineName||'あなた':d.oppName||'相手';
    const en=final?(d.tournament||won?'VICTORY':'DEFEAT'):d.fog?'FOG':labels[d.rank];
    const jp=final?(d.tournament?d.winnerName+' の勝利':won?'勝 利':'敗 北'):head;
    const top=gradient(g,0,0,0,h*.29,['#080815f7','#0709119b','#080a1500']);
    const bottom=gradient(g,0,h*.64,0,h,['#07071600','#0e0c17c5','#070814']);
    g.fillStyle=top;g.fillRect(0,0,w,h*.29);g.fillStyle=bottom;g.fillRect(0,h*.64,w,h*.36);
    const vign=g.createRadialGradient(cx,h*.48,h*.19,cx,h*.48,max(w*.65,h*.77));
    vign.addColorStop(0,'#07071000');vign.addColorStop(1,'#070715b1');
    g.fillStyle=vign;g.fillRect(0,0,w,h);
    g.textAlign='center';g.textBaseline='middle';
    const serif='Georgia,"Yu Mincho","Noto Serif CJK JP","Noto Sans CJK JP",serif';
    const sans='"Noto Sans CJK JP","Hiragino Sans",sans-serif';
    function text(label,x,y,font,c,maxw=w*.86){
      g.font=font;g.fillStyle=c;g.shadowColor='#060618';g.shadowBlur=8;g.fillText(label,x,y,maxw);g.shadowBlur=0;
    }
    g.save();
    const intro=out(span(t,.014,.24));
    g.globalAlpha=intro;g.translate(0,h*(intro-1)*.064);
    text(en.split('').join('  '),cx,h*.049,'bold '+max(11,k*15)+'px '+serif,accent,w*.64);
    text(jp,cx,h*.116,'900 '+k*(final?69:54)+'px '+serif,'#fff6de',w*.72);
    const gap=k*max(87,min(230,29*jp.length+26));
    for(const dir of [-1,1]){
      const u=cx+dir*gap,y=h*.116;
      line(g,[u,y,u+dir*min(154*k,w*.15)*intro,y],accent,1);
      poly(g,[u-k*4,y,u,y-k*4,u+k*4,y,u,y+k*4],accent);
    }
    g.restore();
    const u=out(span(t,.13,.46));
    g.save();g.globalAlpha=u;g.translate(0,h*(1-u)*.11);
    if(!final){
      const cardH=k*103,cardW=cardH*5/7,y=h*.839;
      for(let i=0;i<faces.length;i++){
        const z=out(span(t,.062*i+.06,.062*i+.29)),j=i-(faces.length-1)*.5;
        g.save();g.translate(cx+cardW*1.09*j*z,y+abs(j)*k*5+(1-z)*cardH);g.rotate(j*.096);
        glow(g,0,0,cardH*.85,d.colors[i],.32);
        if(faces[i])g.drawImage(faces[i],-cardW/2,-cardH/2,cardW,cardH);
        else{
          g.fillStyle=d.colors[i];g.fillRect(-cardW/2,-cardH/2,cardW,cardH);
          g.strokeStyle=trim;g.strokeRect(-cardW*.44,-cardH*.46,cardW*.88,cardH*.92);
          text((d.cards[i]%10)+1,0,0,'bold '+k*46+'px '+serif,'white');
        }
        g.restore();
      }
      const f=d.flag!=null?'旗 '+(d.flag+1)+'   /   ':'';
      text(owner+'    ·    '+f+'合計 '+d.sum,cx,h*.963,'bold '+max(13,19*k)+'px '+sans,accent,w*.83);
    }else{
      const hit=d.flags,axis=h*.849,step=44*k;
      if(hit.length>1){
        let chain=-1;
        for(let i=0;i<=6;i++)if([i,i+1,i+2].every(f=>hit.includes(f))){chain=i;break;}
        const a=chain<0?min(...hit):chain,b=chain<0?max(...hit):chain+2;
        const x=cx+(a-4)*step,xx=x+(b-a)*step*smooth(t,.3,.67);
        line(g,[x,axis,xx,axis],accent,2.5*k);
        star(g,xx,axis,k*24,accent);
        for(let i=0;i<9;i++){
          const px=cx+(i-4)*step,sel=hit.includes(i),show=sel&&t>.21+i*.043;
          if(show)glow(g,px,axis,k*47,accent,.58);
          const rad=k*(show?19:14);
          const pts=[px,axis-rad,px+rad*.88,axis,px,axis+rad,px-rad*.88,axis,px,axis-rad];
          poly(g,pts,show?accent:'#191a2d');line(g,pts,show?'#fff8d9':'#756956',1.3);
          text(String(i+1),px,axis,'bold '+k*16+'px '+sans,show?ink:'#bcafaf');
        }
        text(chain>=0?'連続する3本の旗を確保':hit.length+'本の旗を確保',cx,h*.937,'bold '+max(13,20*k)+'px '+sans,accent);
      }else text(d.winnerName||owner,cx,h*.866,'bold '+max(14,k*24)+'px '+sans,accent);
    }
    g.restore();
    if(showSkip){
      g.textAlign='right';
      text('タップでスキップ',w-15,w<h?h*.202:h*.052,'500 '+max(10,k*12)+'px '+sans,'#fcecd6');
      g.fillStyle=accent;g.fillRect(0,h-2,w*t,2);
    }
  }
  function scene(d,{light=false,paintCard,showSkip=false}={}){
    const faces=d.final?[]:d.cards.map(c=>{
      if(!paintCard)return null;
      const cv=sheet(160,224);
      paintCard(cv.getContext('2d'),c,0,0,160,224);return cv;
    });
    return (g,w,h,t)=>{
      // Strong approach, held beat on the assembled rank, then a short dolly into the charge.
      const clock=t<.45?t*1.13:t<.69?.5085+(t-.45)*.28:.5757+(t-.69)*1.47;
      const side=d.mine?1:-1,actors=formation(d,clock);
      const yaw=side*(.55-.59*smooth(t,.015,.51)-.16*smooth(t,.66,1));
      const dolly=out(span(t,0,.61)),impact=sin(PI*span(t,.47,.62));
      const near=d.rank===3||d.rank===1?3.98:3.62;
      const dist=mix(8.7,near,dolly)-smooth(t,.71,1)*(d.final?.19:.45);
      const eye=1.28-.39*dolly+.067*smooth(t,.67,1);
      const horizon=h*(.468+.024*dolly+.003*impact*sin(t*122));
      const focal=min(h*.88,w*(d.cards.length===4?.89-.061*smooth(t,.7,1):1.015));
      const cam=(x,y,z)=>{
        const dep=max(.18,dist-z*cos(yaw)+x*sin(yaw)),k=focal/dep;
        return [w*.5+(x*cos(yaw)+z*sin(yaw))*k,horizon+(eye-y)*k,dep];
      };
      Object.assign(cam,{focal,horizon,yaw});
      g.save();g.globalAlpha=smooth(t,0,.076)*(1-smooth(t,.951,1));
      const alpha=g.globalAlpha;
      if(impact>0)g.translate(impact*1.5*sin(t*152),impact*1.5*cos(t*101));
      terrain(g,w,h,t,clock,d,actors,cam,light);
      actors.sort((a,b)=>cam(b.x,0,b.z)[2]-cam(a.x,0,a.z)[2]);
      for(const a of actors){
        const [x,,dep]=cam(a.x,0,a.z);
        if(x<-.91*focal/dep||x>w+.91*focal/dep)continue;
        knight(g,cam,a,clock,light);
      }
      debris(g,w,h,cam,d,actors,t,clock,light);
      lettering(g,w,h,t,d,faces,showSkip);
      if(alpha<1){g.globalAlpha=1-alpha;g.fillStyle='#0b0e18';g.fillRect(0,0,w,h);}
      g.restore();
    };
  }
  function create(base,{sound,paintCard,low}){
    let current=null;
    const available=()=>!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    function play(d){
      current?.stop();base.clear();
      const light=low(),final=d.final;
      const tactics=d.tactic&&window.TacticalScenes;
      const ms=tactics?(d.preview?3080:(d.c===66?2140:1650)/max(.5,d.speed||1)):
        d.preview?4200:(final?3210:2390)/max(.5,d.speed||1);
      const markers=tactics?[[0,'swish'],[.28,tactics.sounds[d.c-60]],...(d.c===66?[[.66,'returnTwo']]:[])]:[[0,'advance'],[.123,'stride'],[.21,'stride'],[.31,'stride'],[.42,'stride'],[.492,final?(d.mine||d.tournament?'triumph':'lostBattle'):'charge'],[.744,'stride'],[.83,'stride'],[.893,'stride']];
      const paint=(tactics?tactics.portrait:scene)(d,{paintCard,light,showSkip:true});
      const host=document.createElement('div');host.className='legion-screen';
      document.body.appendChild(host);
      const focus=document.activeElement;
      try{
        const job=run({host,ms,paint,markers,onCue:sound,light,
          onEnd:()=>{host.remove();current=null;if(focus?.isConnected)focus.focus({preventScroll:true});d.onEnd?.();},
          className:'legion-stage',interactive:true,label:tactics?window.HTN_ENG.TAC_NAME[d.c]:final?'決着':names[d.rank]+'の突撃'});
        if(job.cv.isConnected){current=job;job.cv.focus({preventScroll:true});}
        return job.promise;
      }catch(e){host.remove();throw e;}
    }
    return {
      get busy(){return !!current||base.busy;},
      clear(){current?.stop();base.clear();},skip(){if(current)current.stop();else base.skip();},
      resize:()=>base.resize(),available,
      formation(d){
        if(d.effectStyle!=='charge')return base.formation(d);
        if(!available()){d.onEnd?.();return Promise.resolve();}
        if(d.mode==='full')try{return play(d);}catch(e){console.warn('Formation unavailable',e);}
        return base.formation({...d,effectStyle:'classic'});
      },
      tactic(d){
        if(available()&&window.TacticalScenes)try{return play({...d,tactic:true});}catch(e){console.warn('Tactic unavailable',e);}
        return Promise.resolve();
      },
      finale(d){
        if(available())try{return play({...d,rank:4,final:true,cards:[7,8,9],colors:Array(3).fill(d.mine?'#bc302c':'#334f95')});}catch(e){console.warn('Finale unavailable',e);}
        return Promise.resolve();
      }
    };
  }
  window.Legion=Object.freeze({create,scene,formation,names});
})();
