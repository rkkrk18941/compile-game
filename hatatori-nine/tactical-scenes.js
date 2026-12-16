/* Tactics are shown from the public event stream. The diagrams for Scout are
   anonymous backs. No hand contents or AI decisions are requested here. */
(()=>{
  'use strict';
  const S=window.TableShot,E=window.HTN_ENG;if(!S||!E)return;
  const {tau,clamp,mix,span,smooth,out,rng,circle,line,poly,gradient,glow,star,sheet,run}=S;
  const {sin,cos,PI,max,min,abs}=Math;
  const gold='#f9d38d',cream='#fff2ca',red='#fa7851',blue='#6fdcca';
  const names=['統率','号令','疾走','防陣','霧','泥沼','偵察','再配置','脱走','寝返り'];
  const en=['COMMAND','RALLY','CAVALRY','GUARD','FOG','MUD','SCOUT','REDEPLOY','DESERTER','TRAITOR'];
  const captions=['全6色・1〜10','全6色・1〜10','全6色・8','全6色・1〜3','役を消して合計勝負','4枚で役を完成','3枚引いて2枚戻す','別の旗へ、または捨て札へ','相手の1枚を捨て札へ','相手の兵を自軍へ'];
  const accents=['#ffc653','#f78458','#ffa134','#6fbafa','#b1d7df','#ffa562','#96e6ce','#72c2ff','#eb5a4e','#d795ff'];
  function oval(g,x,y,r,h,c,w=0){
    g.beginPath();g.ellipse(x,y,r,h,0,0,tau);
    if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke();}else{g.fillStyle=c;g.fill();}
  }
  const jp='"Noto Sans CJK JP","Hiragino Sans","Yu Gothic",sans-serif',serif='Georgia,"Noto Serif CJK JP","Yu Mincho",serif';
  function text(g,str,x,y,size,col,width,face=jp){
    g.font='bold '+size+'px '+face;g.fillStyle=col;g.textBaseline='middle';g.textAlign='center';
    g.shadowBlur=5;g.shadowColor='#050409';g.fillText(str,x,y,width);g.shadowBlur=0;
  }
  function standard(g,x,y,num,col,angle=0){
    g.save();g.translate(x,y);g.rotate(angle);
    const grad=gradient(g,-33,-43,43,31,['#412416',col,'#363238']);
    line(g,[-50,-49,50,-49],gold,4);
    const pts=[-41,-46,41,-46,41,30,0,57,-41,30,-41,-46];
    poly(g,pts,grad);line(g,pts,cream,1.8);
    text(g,String(num),0,-1,32,'#ffffec',70,serif);g.restore();
  }
  function token(g,x,y,r,angle,col,opacity=1){
    if(opacity<.01||r<.05)return;
    g.save();g.translate(x,y);g.rotate(angle);g.scale(r,r);g.globalAlpha*=opacity;
    g.fillStyle=gradient(g,-34,-43,29,43,['#121c23','#35333d','#0c0c13']);g.fillRect(-35,-49,70,98);
    g.strokeStyle=col;g.lineWidth=2.5;g.strokeRect(-35,-49,70,98);g.strokeRect(-30,-44,60,88);
    line(g,[0,-29,21,0,0,29,-21,0,0,-29],col,2.1);poly(g,[0,-14,9,0,0,14,-9,0],col);
    g.restore();
  }
  function portrait(d,{paintCard,light=false,showSkip=false}={}){
    const {c}=d,index=c-60,accent=accents[index];
    const face=sheet(280,392),front=face.getContext('2d');paintCard(front,c,0,0,280,392);
    const title=E.TAC_NAME[c],desc=captions[index],from=d.from==null?3:d.from+1,to=d.to==null?7:d.to+1;
    const flag=d.flag==null?5:d.flag+1;
    const draw=(g,x,y,r,a=0,alpha=1)=>{
      g.save();g.translate(x,y);g.rotate(a);g.scale(r,r);g.globalAlpha*=alpha;
      g.shadowColor='#05060f';g.shadowBlur=16;g.drawImage(face,-100,-140,200,280);g.restore();
    };
    function hero(g,t,colors){
      const u=smooth(t,.22,.82),beat=sin(PI*u),rnd=rng(609+index);
      const arrival=out(span(t,0,.31));
      g.save();g.scale(.68+.32*arrival,.68+.32*arrival);
      if(c===60||c===61){
        const dir=c===60?1:-1;
        for(let i=0;i<6;i++){
          const a=dir*(tau*i/6+.19+t*1.01),r=160+20*sin(i+5*t);
          g.save();g.rotate(a);
          glow(g,0,-r,83,colors[i],.52);
          poly(g,[-19,-145,0,-220,19,-145,0,-118],colors[i]);
          line(g,[-19,-145,0,-220,19,-145],cream,1.7);g.restore();
        }
        const y=-124-46*arrival;
        draw(g,0,15,.89,.049*dir*cos(t*7));
        const crown=[-79,y-36,-32,y-9,0,y-63,34,y-9,79,y-36,58,y+20,-58,y+20,-79,y-36];
        poly(g,crown,gradient(g,0,y-55,0,y+20,[cream,accent,'#793720']));line(g,crown,gold,2.55);
        star(g,0,y-56,21+36*beat,cream);
        if(c===61)for(const s of [-1,1])for(let i=0;i<8;i++){
          const x=s*(101+8*i),y=95-i*23;
          poly(g,[s*66,111,x,y-42,x+21*s,y-74,s*99,119],i%2?gold:'#bd7744');
        }
      }else if(c===62){
        const x=mix(-194,23,arrival)+.5*beat*42;
        g.save();g.rotate(-.24);
        for(let j=0;j<62;j++){
          const a=((rnd()+t*2)%1)*575-299,y=rnd()*290-145;
          line(g,[a-113,y,a,y],gradient(g,a-113,y,a,y,['#ff651100',accent,cream]),rnd()*2.77+.42);
        }
        g.restore();draw(g,x,0,.93,-.14);
        for(let j=0;j<3;j++){
          g.save();g.translate(108+30*j-106*(1-arrival),0);g.globalAlpha*=.4+j*.25;
          poly(g,[-43,-79,-16,-72,36,0,-16,72,-43,79,6,0],gold);g.restore();
        }
        text(g,'8',-118,58,132,cream,96,serif);
      }else if(c===63){
        for(let j=3;j>=0;j--){
          const s=1+j*.139+.11*beat;g.save();g.scale(s,s);g.globalAlpha*=1-j*.177;
          const p=[0,-161,-129,-111,-116,48,-68,122,0,168,68,122,116,48,129,-111,0,-161];
          poly(g,p,gradient(g,-120,0,109,0,['#152736','#285287','#173354']));line(g,p,j?accent:cream,j?2:5);g.restore();
        }
        draw(g,0,-14,.756,0);
        for(let i=0;i<3;i++){
          const x=87*(i-1);circle(g,x,137,28,'#172538');oval(g,x,137,28,28,gold,2.6);
          text(g,String(i+1),x,137,30,cream,50,serif);
        }
      }else if(c===64){
        for(let j=0;j<3;j++)token(g,(j-1)*118,38,1.16,(j-1)*.18,gold,1-.85*u);
        standard(g,0,-120,flag,blue);
        for(let j=0;j<(light?23:49);j++){
          const x=((rnd()+t*.38)%1)*757-377,y=131-rnd()*301;
          glow(g,x,y,78+119*rnd(),j%3?accent:'#7199a9',(.14+u*.4)*sin(PI*span(t,.02,1)),.38);
        }
        draw(g,0,-1,.62+.29*u,.115*(1-u),.32+.68*u);
        text(g,'Σ',129,92,106,cream,112,serif);
      }else if(c===65){
        for(let j=0;j<8;j++){
          const a=((t+j/8)%1);
          oval(g,0,76,a*227,61*a,gradient(g,-150,0,188,0,['#7d4028',accent,'#704427']),7-6*a);
        }
        draw(g,-34,-73,.74,-.13);
        for(let j=0;j<4;j++){
          const y=j===3?mix(-195,96,out(span(t,.31,.76))):98;
          token(g,(j-1.5)*91,y,.97,0,j===3?accent:gold);
          if(j===3)star(g,141,69,56*beat,accent);
        }
        for(let j=0;j<31;j++){
          const k=span(t,.39,.96);
          circle(g,127+k*(rnd()*203-103),95-(47+rnd()*127)*sin(k*PI),rnd()*sin(k*PI)*7,accent);
        }
      }else if(c===66){
        draw(g,0,-95,.58,-.1);
        for(let j=0;j<3;j++){
          const q=out(span(t,.085*j,.31+.056*j)),b=j===1?0:smooth(t,.55,.89);
          token(g,mix(0,(j-1)*117,q)*(1-b),mix(-85,64,q)-b*161,
            .49+.65*q-.67*b,(j-1)*.21*q*(1-b),j===1?cream:blue);
        }
        const swap=t>.55;
        text(g,swap?'2枚戻す':'3枚引く',0,170,29,cream,282);
      }else{
        const changing=c===69,discard=c===68||d.to===-1;
        const start=-157,end=157;
        const y0=changing?-54:0,y1=changing?61:0;
        draw(g,0,-153,.34,-.066,.96);
        standard(g,start,y0,from,changing||c===68?red:blue,-.12);
        if(!discard)standard(g,end,y1,to,blue,.12);
        else{
          for(let j=0;j<3;j++)token(g,end-3*j,30+6*j,.8,j*.08,red);
          text(g,'捨て札',end,102,20,cream,111);
        }
        const point=q=>[mix(start,end,q),mix(y0,y1,q)-40*sin(q*PI)];
        const road=[];
        for(let i=0;i<=30;i++)road.push(...point(i/30));
        g.setLineDash([7,9]);line(g,road,gold,1.8);g.setLineDash([]);
        const [x,y]=point(u),color=changing&&u<.5?red:discard?red:blue;
        glow(g,x,y,98,color,.91);token(g,x,y,.85+.36*beat,(u-.5)*.64,color);
        if(changing){
          line(g,[-208,8,212,8],cream+'62',1.4);
          text(g,'相手',-157,51,21,red,93);text(g,'自軍',157,148,21,blue,93);
        }
        if(discard){
          for(let i=0;i<29;i++){
            const k=span(t,.62,.97),a=rnd()*tau,r=k*(42+rnd()*83);
            circle(g,x+r*cos(a),y+r*sin(a),sin(k*PI)*5,red);
          }
        }
        star(g,x,y,16+43*beat,accent);
      }
      g.restore();
    }
    const colors=['#fc5243','#ffa54b','#ffda62','#44d68d','#419fff','#bd8aff'];
    return (g,w,h,t)=>{
      const tall=w<h*1.08,s=min(w/(tall?505:1060),h/(tall?933:590));
      const x=w*(tall?.5:.286),y=h*(tall?.335:.501),rand=rng(c+623);
      g.fillStyle=gradient(g,0,0,w,h,['#151720','#0b131f','#10101b']);g.fillRect(0,0,w,h);
      glow(g,x,y,460*s,accent,.25);
      g.save();g.translate(x,y);g.scale(s,s);
      for(let j=0;j<2;j++){
        g.setLineDash(j?[4,14]:[125,14,10,15]);g.lineDashOffset=(j?-1:1)*t*73;oval(g,0,0,213+j*21,213+j*21,accent+'69',j?2.5:1.2);
      }
      g.setLineDash([]);
      for(let i=0;i<(light?47:112);i++){
        const x=rand()*572-286,y=((rand()-t*.24+1)%1)*514-257;
        circle(g,x,y,rand()*1.91,i%2?accent+'ae':cream+'83');
      }
      hero(g,t,colors);g.restore();
      const tx=tall?.5*w:w*.74,ty=tall?.744*h:h*.465;
      const width=w*(tall?.9:.45),k=min(tall?w/445:w/1096,h/(tall?858:550));
      const gap=(tall?78:95)*k;
      const a=out(span(t,0,.24));
      g.save();g.globalAlpha=a;g.translate(0,(1-a)*31);
      text(g,'T A C T I C S    /    '+en[index],tx,ty-gap,max(11,15*k),accent,width,serif);
      text(g,title,tx,ty,65*k,cream,width,serif);
      line(g,[tx-53*k,ty+54*k,tx+53*k,ty+54*k],accent,2);
      text(g,desc,tx,ty+93*k,max(14,23*k),'#f2e6d8',width);
      const details=d.flag!=null?'旗 '+(d.flag+1):d.from!=null?'旗 '+from+'   ›   '+(d.to===-1?'捨て札':'旗 '+to):names[index];
      text(g,(d.mine?'自軍':'相手')+'    ·    '+details,tx,ty+139*k,max(11,16*k),accent,width);
      g.restore();
      if(showSkip)text(g,'タップでスキップ',w*.5,h*.96,max(10,12*k),'#bfc1cb',w*.8);
      g.fillStyle=accent;g.fillRect(0,h-2,w*(1-t),2);
    };
  }
  // Cards entering a lane and contested flags use short accents on the table.
  function accent({host,scene,e,mine,colors,speed,low}){
    const claim=e.k==='claim'||e.k==='claimfail',denied=e.k==='claimfail';
    const anchor=()=>{
      if(scene.flat){
        const el=host.querySelector(claim?'[data-flag="'+e.f+'"]':'[data-card="'+e.c+'"]');
        if(el){const r=el.getBoundingClientRect(),b=host.getBoundingClientRect();return [r.left-b.left+r.width/2,r.top-b.top+r.height/2];}
      }else return scene.screenOf?.(claim?{flag:e.f}:{card:e.c});
    };
    const count=claim?10:e.c%10+1,col=claim?(denied?red:mine?gold:red):colors[Math.floor(e.c/10)];
    let origin;
    return run({host,ms:(claim?811:481)/max(.5,speed),light:low,className:'tactical-hit',paint(g,w,h,t){
      const point=origin||(origin=anchor());if(!point)return;
      const [x,y]=point,k=min(72,w/11.3,h*.15),s=sin(PI*t);
      g.save();g.translate(x,y);g.scale(k/72,k/72);g.globalAlpha=s;
      if(denied){
        for(let j of [-1,1])line(g,[-39*j,-39,39*j,39],col,5);
      }else{
        glow(g,0,0,58,col,.77);
        for(let j=0;j<count;j++){
          const a=j*tau/count+(claim?.32*t:t*.44)-PI*.5,d=22+34*out(t);
          const dx=cos(a),dy=sin(a);
          line(g,[dx*d,dy*d,dx*(d+21*s),dy*(d+21*s)],col,3.8);
          circle(g,dx*d,dy*d,2.6,cream);
        }
        oval(g,0,0,25+38*out(t),25+38*out(t),col,2);
        if(claim)star(g,0,0,87*s,cream);
      }
      g.restore();
    }});
  }
  function event(e,next,me){
    if(!['env','card','guile'].includes(e.k)||!E.isTactic(e.c))return null;
    const data={c:e.c,mine:e.p===me,flag:e.f};
    if(e.k==='guile'&&next?.k==='move'&&next.p===e.p){
      data.from=next.from;data.to=next.to;
    }
    return data;
  }
  const sounds=['crown','rally','run','guard','mist','bog','scout','deploy','desert','turncoat'];
  window.TacticalScenes=Object.freeze({portrait,accent,event,sounds,names,captions});
})();
