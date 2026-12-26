// All visuals are transient. A reload always restores the already resolved turn.
const FX=(()=>{
  const get=id=>document.getElementById(id),canvas=get('magic'),ctx=canvas.getContext('2d');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const palette=['#ff895d','#afff94','#65ddff','#ffd682','#8cffe4'];
  const TAU=Math.PI*2,rand=(a,b)=>a+Math.random()*(b-a);
  let w,h,dpr,mode,lip,particles=[],events=[],last=0,raf=0,film=0,timer=0,sound=false,audio,level;
  const center=node=>{const r=node.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}};
  function ring(x,y,r,a,color,squash=1){
    ctx.globalAlpha=a;ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y,r,r*squash,0,0,TAU);ctx.stroke();
  }
  function star(x,y,r,alpha,col,rot=0){
    ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle=col;ctx.translate(x,y);ctx.rotate(rot);ctx.beginPath();
    for(let j=0;j<8;j++){
      const m=j%2 ? .2 : 1;ctx.lineTo(Math.cos(j*TAU/8)*m*r,Math.sin(j*TAU/8)*m*r)
    }
    ctx.fill();ctx.restore()
  }
  function burst(p,c,count=30,force=1){
    for(let j=0;j<count;j++){
      const t=rand(0,TAU),v=rand(32,190)*force;
      particles.push({x:p.x,y:p.y,vx:Math.cos(t)*v,vy:Math.sin(t)*v-58*force,r:rand(1.4,6),duration:rand(.32,1.04),life:0,color:palette[j%4===0?3:c]})
    }
    if(particles.length>390)particles.splice(0,particles.length-390)
  }
  function schedule(delay,duration,draw){
    events.push({t:performance.now()+delay,duration,draw})
  }
  function flare(p,c,wait,amount=26){
    let popped=false;
    schedule(wait,590,t=>{
      if(!popped){burst(p,c,amount);popped=true}
      const r=(1-(1-t)**3)*62;
      ring(p.x,p.y,r,(1-t)*.7,palette[c],.57);
      const light=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r+1);
      light.addColorStop(0,palette[c]);light.addColorStop(1,'transparent');
      ctx.globalAlpha=(1-t)**2;ctx.fillStyle=light;ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
    })
  }
  function gem(p,c,size){
    ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle=palette[c];ctx.shadowColor=palette[c];ctx.shadowBlur=12;
    ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(size*.68,0);ctx.lineTo(0,size);ctx.lineTo(-size*.68,0);ctx.closePath();ctx.fill();
    ctx.fillStyle='#ffffdf';ctx.beginPath();ctx.moveTo(0,-size*.93);ctx.lineTo(0,size*.25);ctx.lineTo(-size*.52,-1);ctx.fill();ctx.restore()
  }
  function arc(a,b,c,delay,duration,bend=0){
    const xy=t=>({x:a.x+(b.x-a.x)*t+bend*4*t*(1-t),y:a.y+(b.y-a.y)*t-4*t*(1-t)*Math.min(128,Math.abs(a.x-b.x)*.36+42)});
    schedule(delay,duration,t=>{
      for(let k=9;k>0;k--){
        const p=xy(Math.max(0,t-k*.018));
        ctx.globalAlpha=(10-k)/14;ctx.fillStyle=palette[c];ctx.beginPath();ctx.arc(p.x,p.y,6-k*.58,0,TAU);ctx.fill()
      }
      ctx.globalAlpha=1;gem(xy(t),c,7+Math.sin(t*Math.PI)*5);
    })
  }
  function render(now){
    raf=0;
    if(document.hidden||motion.matches){ctx.clearRect(0,0,w,h);return}
    if(now-last<(events.length||particles.length?14:32)){raf=requestAnimationFrame(render);return}
    const dt=Math.min(.05,(now-last)/1000);last=now;
    ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='lighter';
    if(!film&&mode){
      const sec=now*.001;
      for(let i=0;i<42;i++){
        const t=(i*.317+sec*(.027+i%7*.004))%1;
        const x=w*((i*.618)%1)+Math.sin(sec*.55+i)*16,y=h*(1-t);
        star(x,y,(i%5===0?3:1.2),Math.sin(t*Math.PI)*(.37+.19*Math.sin(sec*2+i)),palette[i%2+3])
      }
      if(lip&&lip.y>0){
        const spread=Math.min(w*.111,98);
        for(let i=0;i<18;i++){
          const t=(sec*(.42+i%5*.1)+i*.327)%1,x=lip.x+spread*Math.sin(17*i+sec*.28)*(1-.23*t);
          ring(x,lip.y- t*(36+spread*.54)-2,1+(i%4)*.7,Math.sin(t*Math.PI)*.67,palette[4])
        }
        for(let i=0;i<3;i++){
          const t=(sec*.57+i/3)%1;ring(lip.x,lip.y,spread*t,.65*(1-t),palette[4],.138)
        }
      }
    }
    events=events.filter(e=>{
      const t=(now-e.t)/e.duration;
      if(t>=0&&t<1){ctx.globalAlpha=1;e.draw(t)}
      return t<1
    });
    particles=particles.filter(p=>{
      p.life+=dt;const t=p.life/p.duration;if(t>1)return false;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=260*dt;p.vx*=Math.pow(.37,dt);
      star(p.x,p.y,p.r*(1-t*t),1-t*t,p.color,t*3);return true
    });
    ctx.globalAlpha=1;
    if(mode||particles.length||events.length||film)raf=requestAnimationFrame(render);
  }
  function refresh(){
    const node=get('rim');
    mode=!get('home').hidden||!!node;lip=node&&center(node);
    if(!raf&&!motion.matches)raf=requestAnimationFrame(render);
  }
  function resize(){
    w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,1.7);
    canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);refresh()
  }
  // Soft glass chimes with an inharmonic partial and a short, filtered tail.
  function tone(freq,start=0,duration=.32,volume=.06,slide=1){
    if(!sound||!audio)return;
    const t=audio.currentTime+start;
    for(const k of [1,2.013]){
      const osc=audio.createOscillator(),gain=audio.createGain();
      osc.frequency.setValueAtTime(freq*k,t);osc.frequency.exponentialRampToValueAtTime(freq*k*slide,t+duration*.45);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume/(k**3),t+.013);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain).connect(level);osc.start(t);osc.stop(t+duration+.02)
    }
  }
  const chord=(notes,delay=0)=>notes.forEach((n,i)=>tone(n,delay+i*.085,.7,.083));
  // A short-lived geometry for each of the six schools, drawn above the liquid.
  function sigil(origin,card,wait){
    const kind=types.indexOf(card.name.slice(2)),tint=palette[card.out[0]];
    const size=Math.min(w*.155,89);
    schedule(wait,970,t=>{
      const fade=Math.min(1,t*6,(1-t)*3);
      const r=size*(.45+.6*(1-(1-t)**3)),phase=t*TAU;
      ctx.save();ctx.translate(origin.x,origin.y-r*.42*t);
      ctx.globalAlpha=.58*fade;ctx.strokeStyle=tint;ctx.shadowBlur=6;ctx.shadowColor=tint;ctx.lineWidth=1.4;
      function trace(path){
        ctx.beginPath();
        for(let i=0;i<=40;i++){const [x,y]=path(i/40);ctx.lineTo(x,y)}
        ctx.stroke()
      }
      function spark(x,y,sz){star(x,y,sz,fade,'#ffedaa',phase*.23)}
      if(kind===0){
        for(let j=0;j<2;j++){
          const a=phase+j*Math.PI;
          trace(u=>[Math.cos(a-u*1.9)*r,Math.sin(a-u*1.9)*r*.52]);
          spark(Math.cos(a)*r,Math.sin(a)*r*.52,r*.23)
        }
      }else if(kind===1){
        for(let i=-1;i<=1;i++){
          const x=r*(1-2*t)+i*r*.34,y=r*(1.4*t-1)+i*r*.13;
          trace(u=>[x+u*r*.58,y-u*r*.51]);spark(x,y,r*.13);
        }
      }else if(kind===2){
        for(let j=0;j<2;j++)trace(u=>[r*(u*2-1),r*(.13-(.85-j*.15)*Math.sin(Math.PI*u))]);
        for(let i=0;i<7;i++)spark(r*(i/3-1),r*(.13-.85*Math.sin(Math.PI*i/6)),i===3?11:4);
      }else if(kind===3){
        ctx.rotate(-.6+t*.4);
        for(let j=0;j<2;j++)trace(u=>[Math.sin(u*Math.PI)*r*(j?-.26:-.72),Math.cos(u*Math.PI)*r*.82]);
        spark(r*.18,-r*.18,r*.29)
      }else{
        const branches=kind===4?8:6;
        ctx.rotate(t*1.6);
        for(let i=0;i<branches;i++){
          ctx.rotate(TAU/branches);
          const len=kind===4&&i%2?r*.7:r;
          ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len,0);
          if(kind===5)for(let j of [-1,1]){ctx.moveTo(len*.52,0);ctx.lineTo(len*.75,len*.21*j)}
          ctx.stroke();spark(len,0,5)
        }
        if(kind===4)ring(0,0,r*.74,fade*.7,tint);
      }
      ctx.restore();
    });
  }
  function brew(g,old,hint){
    const s=preview(g,g.active,g.edit),moves=hint?g.edit.steps:g.edit.steps.slice(-1);
    if(!moves.length||!lip)return;
    const card=s.cards[moves[moves.length-1][0]],color=card.out[0];
    tone(173,0,.46,.1,2.3);chord(rainbow(s.pot)?[523,659,784,1047]:[440,660,880],.32);
    if(motion.matches)return;
    const point={...lip},prior=hint?preview(g,g.active,{pick:g.edit.pick,steps:[]}):old;
    const rack=prior.shelf.slice(),pot=prior.pot.slice();
    moves.forEach(([idx,first],n)=>{
      const action=s.cards[idx];
      action.cost.forEach((c,j)=>{
        const fromPot=first?pot[c]>0:!rack[c];
        (fromPot?pot:rack)[c]--;
        arc(center(get((fromPot?'mix':'rack')+c)),point,c,n*100+j*46,355,(j?1:-1)*34);
      });
      action.out.forEach((c,j)=>{
        pot[c]++;arc(point,center(get('mix'+c)),c,390+n*100+j*30,375,(j%2?1:-1)*(24+j*14));
      });
    });
    sigil(point,card,285);
    flare(point,color,348,34);
    if(rainbow(s.pot))flare(point,3,545,30);
    document.querySelector('.scene').classList.add('boil');
  }
  function choose(){
    tone(554);tone(831,.065);const el=document.querySelector('.cards .card:last-child');if(el)el.classList.add('drawn')
  }
  function protect(c){
    tone([440,554,659][c],0,.36,.065,1.5);
    if(!motion.matches)burst(center(document.querySelector('[data-act=guard'+c+']')),c,18,.52);
  }
  function finish(){
    if(!film)return;
    clearTimeout(timer);film=0;get('flight').hidden=true;get('film').innerHTML='';
    get('table').removeAttribute('inert');document.body.classList.remove('showing');
    particles=[];events=[];refresh();
    document.querySelectorAll('.ranking').forEach((el,i)=>{el.style.animation='enter .32s '+(i*65)+'ms backwards'});
    if(document.querySelector('.final')){
      chord([392,493.88,587,784,987,1175]);
      if(!motion.matches){
        for(let i=0;i<6;i++)flare({x:w*rand(.16,.84),y:rand(100,h*.44)},i%4,120*i,36)
      }
    }
  }
  function flight(g){
    let rows=g.log[g.night],rev=nights[g.night]<0;
    if(motion.matches){chord([523,784]);return}
    film=1;events=[];particles=[];
    get('film').innerHTML='<div class="eyebrow">第'+(g.night+1)+'夜</div><h2>鍋を'+(rev?'左':'右')+'へ</h2>'+rows.map((r,i)=>
      '<div class="route '+(rev?'left':'')+'" style="--lag:'+i*105+'ms"><div class="sender">'+pos(g,i)+short(g,i)+'</div><div class="trail"><div class="delivered">'+stock(r.pot)+'</div><i class="boat"></i><div class="payout"><span>'+(r.saved?'防御・':'')+(r.combo?'3色・':'')+'あふれ'+total(r.lost)+'</span> <b>+'+r.points+'点</b></div></div><div class="recipient">'+pos(g,r.to)+short(g,r.to)+'</div></div>').join('');
    const bars=document.querySelectorAll('.ranking');
    bars.forEach(el=>el.style.animation='none');
    get('flight').hidden=false;get('table').setAttribute('inert','');document.body.classList.add('showing');get('skip').focus({preventScroll:true});
    refresh();tone(196,0,.72,.10,3);
    document.querySelectorAll('.route').forEach((el,i)=>{
      const r=rows[i],a=center(el.querySelector('.sender .face')),b=center(el.querySelector('.recipient .face')),wait=800+i*105;
      const sign=rev?-1:1;
      flare(b,4,wait,12);
      if(r.saved)schedule(wait,470,t=>ring(b.x,b.y,24+t*25,1-t,palette[r.guard]));
      r.lost.forEach((count,c)=>{
        for(let j=0;j<count;j++)arc(b,{x:b.x-sign*(40+j*14),y:b.y+30},c,wait+30*j,465)
      });
      if(r.points){
        flare(a,3,wait+295,18+r.points);
        schedule(wait+45,450,t=>{
          for(let j=0;j<3;j++)star(b.x+(a.x-b.x)*t,b.y-16*Math.sin(Math.PI*t+j*.8),7,1,'#ffd578',t*3)
        })
      }
    });
    chord([523,659,784,1047],.85);timer=setTimeout(finish,2050+rows.length*105);
  }
  function init(){
    get('skip').onclick=finish;
    document.addEventListener('keydown',e=>{if(film&&e.key==='Escape')finish()});
    get('sound').onclick=()=>{
      try{
        if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();level=audio.createGain();level.connect(audio.destination)}
        audio.resume();sound=!sound;level.gain.value=sound?1:0;get('sound').textContent=sound?'音 ON':'音 OFF';get('sound').setAttribute('aria-pressed',String(sound));chord([523,784]);
      }catch{get('sound').textContent='音 非対応'}
    };
    addEventListener('resize',resize);addEventListener('scroll',refresh,{passive:true});
    document.addEventListener('visibilitychange',refresh);motion.addListener(()=>{resize();if(motion.matches)finish()});
    resize()
  }
  return {init,refresh,choose,brew,protect,flight}
})();
