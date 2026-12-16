import {keys,name,text} from './engine.js';
import {color,art,card,title} from './art.js';
import {plan} from './actions.js';
const $=s=>document.querySelector(s);
let pref,ac,master,rhythm=0,inGame=false,beat=0;
export function configFX(p){
 pref=p;
 if(master)master.gain.setTargetAtTime(pref.audio && !document.hidden ? .48 : 0,ac.currentTime,.045);
 if(!pref.motion)clear();
}
export function unlock(){
 if(!pref.audio)return;
 try{
  if(!ac){
   ac=new AudioContext();master=ac.createGain();master.gain.value=.48;master.connect(ac.destination);
   rhythm=setInterval(pulse,265);
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
 }catch{}
}
export function music(active){inGame=active}
function tone(hz,d=.22,v=.1,t=0,shape='sine',end=hz,fade=.008){
 if(!master||!pref.audio||document.hidden)return;
 const osc=ac.createOscillator(),a=ac.createGain(),start=ac.currentTime+t;
 osc.type=shape;osc.frequency.setValueAtTime(hz,start);osc.frequency.exponentialRampToValueAtTime(end,start+d);
 a.gain.setValueAtTime(.0001,start);a.gain.exponentialRampToValueAtTime(v,start+fade);a.gain.exponentialRampToValueAtTime(.0001,start+d);
 osc.connect(a);a.connect(master);osc.start(start);osc.stop(start+d+.02);
}
function pulse(){
 if(!pref.bgm||!pref.audio||document.hidden||ac?.state!=='running')return;
 const t=beat++%128,i=t%16;
 const base=[146.83,116.54,174.61,130.81,146.83,116.54,130.81,110][Math.floor(t/16)];
 if(i===0||i===8){
  for(const r of [.5,1,1.5,2])tone(base*r,3.8,.049,0,'sine',base*r*1.001,.5);
 }
 if([0,3,6,10,13,14].includes(i)){
  const pitch=base*[2,3,4,4.5,3,1.5][[0,3,6,10,13,14].indexOf(i)];
  tone(pitch,1.5,.04);tone(pitch,1.8,.012,.39);
 }
 if(inGame&&i%4===0)tone(111,.34,.12,0,'sine',41);
 if(inGame&&(i===2||i===7||i===11))tone(base,.15,.04,0,'triangle',base*.96);
}
document.addEventListener('visibilitychange',()=>{if(pref)configFX(pref)});
export function sound(k,c){
 if(!pref.audio)return;
 const f=[330,392,440,493.88,587.33,659.25,783.99,880][Math.max(0,keys.indexOf(c?.k))%8];
 if(k==='compile'||k==='win'||k==='pulse'){
  tone(180,.8,.47,0,'sine',37);
  for(const [i,n] of [1,1.5,2,2.4,3,4].entries()){tone(n*146.83,1.5,.16,i*.065);tone(n*147,1.8,.07,i*.065+.035)}return;
 }
 if(k==='trigger'){
  tone(f*.5,.43,.21,0,'triangle',f);tone(f,.47,.18,.06);tone(f*[1.5,1.2,2,1.333,1.125][c.v%5],.7,.12,.13);return;
 }
 if(k==='draw'||k==='refresh'){tone(380,.12,.095,0,'triangle',660);tone(575,.19,.08,.06,'sine',910);return}
 if(k==='play'||k==='erase'||k==='drop'||k==='lose'){tone(k==='erase'?340:185,.27,.39,0,'sine',38);tone(119,.16,.21,.04,'triangle',56);return}
 if(k==='move'||k==='swap'||k==='flip'||k==='recall'){tone(210,.2,.1,0,'triangle',630);tone(610,.16,.06,.08,'sine',230);return}
 if(k==='turn'){tone(293.66,.33,.11);tone(440,.42,.085,.09);return}
 tone(710,.09,.1,0,'sine',502);tone(1400,.055,.045);
}
const fg=$('#fx'),bg=$('#embers'),ctx=fg.getContext('2d'),sky=bg.getContext('2d');
let w,h,stamp=0,last=0,burstList=[];
function size(){
 w=innerWidth;h=innerHeight;
 for(const [c,g] of [[fg,ctx],[bg,sky]]){
  const r=Math.min(devicePixelRatio,1.6);c.width=Math.round(w*r);c.height=Math.round(h*r);g.setTransform(r,0,0,r,0,0);
 }
}
size();window.addEventListener('resize',size);
const dust=Array.from({length:66},()=>[Math.random(),Math.random(),Math.random()*2+.4,Math.random()*6]);
const tau=2*Math.PI;
function ambient(ms){
 if(!pref?.motion)return;
 if(ms-last<38)return;
 last=ms;
 const t=ms/1000,home=document.body.dataset.page==='home';
 sky.clearRect(0,0,w,h);
 for(const [x,y,r,a] of dust){
  const u=(x*w+t*(7+r*5))%w,v=h-(y*h+t*(5+r*7))%h;
  sky.globalAlpha=(home?.36:.13)*(1+Math.sin(t*1.8+a));
  sky.fillStyle=a<4?'#ff9a41':'#b8fbf6';sky.fillRect(u+13*Math.sin(t+a),v,r*1.5,r*.76);
 }
 if(home){
  const tall=w<=h,sw=tall?Math.max(.64*h,.57*w)*1.777:Math.max(w,h*1.777),sh=sw/1.777,x=sw*.722+(w-sw)*(tall?.79:.55),y=sh*.41+(tall?0:(h-sh)*.48);
  const radius=sh*(.09+.017*Math.sin(t*1.6)),z=sky.createRadialGradient(x,y,1,x,y,radius);
  z.addColorStop(0,'#fff3c4');z.addColorStop(.23,'#ff832a94');z.addColorStop(1,'#ff641300');sky.globalAlpha=.7+.25*Math.sin(t*1.38);sky.globalCompositeOperation='lighter';
  sky.fillStyle=z;sky.fillRect(x-radius,y-radius,radius*2,radius*2);
  for(let i=0;i<45;i++){
   sky.fillStyle='#ffad58';sky.globalAlpha=.34*Math.max(0,Math.sin(t*2+i*11));
   sky.fillRect(x+sh*(.015+.072*Math.sin(i*32+t*.24)),y+sh*(.303+.0054*i),sh*.018*(1+Math.cos(i*6+t)),1.4);
  }
  sky.globalCompositeOperation='source-over';
 }
}
function clear(){burstList=[];ctx.clearRect(0,0,w,h);sky.clearRect(0,0,w,h)}
export function resetFX(){stamp++;clear();$('#film').replaceChildren();document.querySelector('.cinema')?.remove()}
const skin={
 SPIRIT:'wave',LIFE:'leaf',WATER:'wave',DEATH:'slice',PLAGUE:'spore',GRAVITY:'vortex',METAL:'gear',LIGHT:'beam',FIRE:'flame',SPEED:'slash',DARKNESS:'vortex',PSYCHIC:'eye',CHAOS:'slash',CLARITY:'ice',CORRUPTION:'spore',COURAGE:'beam',FEAR:'eye',ICE:'ice',LUCK:'star',MIRROR:'gear',PEACE:'leaf',SMOKE:'wave',TIME:'gear',WAR:'slice'
};
function burst(x,y,k,kind,scale=1){
 if(!pref.motion)return;
 const radius=Math.min(175,w*.2,h*.21)*scale;
 burstList.push({x,y,k,kind,radius,t0:performance.now(),ms:(kind==='compile'?1050:650)*[1.22,1,.64][pref.speed]});
 if(burstList.length>10)burstList.shift();
}
function drawBurst(b,u){
 const {x,y,k,kind,radius:R}=b,r=R*(1-(1-u)**3),shape=skin[k],c=color(k);
 const alpha=Math.sin(Math.PI*Math.pow(u,.61));
 ctx.save();ctx.translate(x,y);ctx.globalCompositeOperation='lighter';
 let glaze=ctx.createRadialGradient(0,0,0,0,0,R);
 glaze.addColorStop(0,c);glaze.addColorStop(.2,c+'88');glaze.addColorStop(1,c+'00');
 ctx.fillStyle=glaze;ctx.globalAlpha=(1-u)**3*.68;ctx.fillRect(-R,-R,2*R,2*R);
 ctx.strokeStyle=c;ctx.fillStyle=c;ctx.globalAlpha=alpha*.72;ctx.lineWidth=1.6;
 for(let j=0;j<3;j++){
  ctx.beginPath();let a=u*2+j*tau/3;
  ctx.ellipse(0,0,r*(.68+j*.12),r*(shape==='eye'||shape==='wave'?.32:.68+j*.12),shape==='wave'?.26*j:0,a,a+1.8);ctx.stroke();
 }
 if(kind==='erase'||shape==='slice'||shape==='slash'){
  for(let i=-1;i<2;i++){ctx.save();ctx.rotate(-.6+i*.11);ctx.fillStyle=i?c:'#fff';ctx.fillRect(-r*.92+i*23,i*10,r*1.85,3.5*(1-u));ctx.restore()}
 }
 for(let i=0;i<38;i++){
  let a=i*2.39996,rho=(.5+Math.sin(i*92)*.35)*r;
  if(shape==='vortex'||kind==='recall'){rho=(R-r*.93)*(.78+.37*Math.sin(i*31));a+=u*4.5}
  if(shape==='gear')a+=u*.78;
  let dx=Math.cos(a)*rho,dy=Math.sin(a)*rho;
  if(shape==='flame'||shape==='spore'||shape==='leaf')dy-=r*.55*u;
  if(shape==='wave')dy=dy*.5+Math.sin(a*4+u*5)*r*.26;
  ctx.save();ctx.translate(dx,dy);ctx.rotate(kind==='drop'?1.6:a);
  ctx.globalAlpha=alpha*(i%2?.82:.56);ctx.fillStyle=i%4===0?'#fffce9':c;
  const f=R/100;
  if(shape==='spore'||shape==='wave'){ctx.beginPath();ctx.arc(0,0,f*(1+i%4),0,tau);i%3?ctx.fill():ctx.stroke()}
  else if(shape==='ice'||shape==='flame'||shape==='leaf'||kind==='erase'){
   const len=f*(7+i%3*7);ctx.beginPath();ctx.moveTo(0,-2*f);ctx.lineTo(len,0);ctx.lineTo(-3*f,4*f);ctx.closePath();ctx.fill();
  }else if(shape==='star'){ctx.fillRect(-6*f,-f,12*f,2*f);ctx.fillRect(-f,-6*f,2*f,12*f)}
  else ctx.fillRect(0,0,f*(shape==='beam'||kind==='compile'?32:4+(i%5)*1.6),f*(1+i%2)*1.21);
  ctx.restore();
 }
 ctx.restore();
}
let dirty=false;
function tick(ms){
 requestAnimationFrame(tick);
 ambient(ms);
 if(!burstList.length&&!dirty)return;
 ctx.clearRect(0,0,w,h);burstList=burstList.filter(b=>ms-b.t0<b.ms);dirty=!!burstList.length;
 for(const b of burstList)drawBurst(b,Math.max(0,(ms-b.t0)/b.ms));
}
requestAnimationFrame(tick);
const mid=r=>[r.left+r.width/2,r.top+r.height/2];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export async function feedback(e,old,viewer,label,source){
 const ms=[1.55,1,.5][pref.speed],k=e.kind,c=e.c,proto=e.k||source?.k||(!e.d&&c?.k)||'CLARITY',stamp0=stamp;
 const loc=e.l??1;
 const stage=$('#film'),pos=$('#cell'+e.p+'-'+loc),r=pos?.getBoundingClientRect(),[x,y]=r?mid(r):[w*.5,h*.45];
 const big=k==='compile'||k==='pulse'||k==='end';
 const actor=$('#player'+e.p)?.getBoundingClientRect();
 sound(k==='end'?(e.p===viewer?'win':'lose'):k,e.d?null:c);
 if(k==='turn'){if(e.p!==viewer)await wait(320*ms);return}
 if(!pref.motion){await wait((big?320:75)*ms);return}
 const dur=({compile:1240,pulse:800,play:360,trigger:535,flip:400,move:420,swap:430,erase:345,draw:255,end:480,block:520,control:510})[k]||290;
 const time=dur*ms;
 if(k==='end'){burst(w/2,h*.44,proto,'compile',3);await wait(time);return}
 const elem=(css,html)=>{const el=document.createElement('div');el.className=css;el.innerHTML=html;stage.append(el);return el};
 if(old?.totals?.length===6){
  document.querySelectorAll('.cell .band strong').forEach((el,i)=>{
   const n=Number(el.textContent),delta=n-old.totals[i];
   if(!delta)return;
   const r=el.getBoundingClientRect(),top=i%2===0;
   const chip=elem('delta',(delta>0?'+':'')+delta);
   chip.style.color=delta>0?'#a3ffee':'#ff945d';chip.style.left=(r.right-35)+'px';chip.style.top=(r.top+(top?33:-31))+'px';
   chip.animate([{opacity:0,transform:'scale(.6)'},{opacity:1,transform:'scale(1.16)',offset:.27},{opacity:1,offset:.63},{opacity:0,transform:'translateY('+(top?21:-21)+'px)'}],{duration:670*ms,fill:'both'}).finished.then(()=>chip.remove());
   el.animate([{transform:'scale(1.6)',filter:'brightness(1.6)'},{transform:'none'}],{duration:395*ms});
   if(n>=10&&old.totals[i]<10){burst(r.left,r.top+9,proto,'star',.9);tone(740,.37,.13,.16);tone(1110,.43,.09,.25)}
  });
 }
 if(big){
  const piece=elem('cine',`<div class="cine-core" style="${art(proto)}"><div class="cine-pic"><i class="print"></i></div><div><small>${e.p===viewer?'YOUR':'RIVAL'} / ${k==='pulse'?'OVERDRIVE':title(e.k)}</small><b>${k==='pulse'?'PULSE':e.k}</b><strong>${k==='pulse'?label:e.repeat?'RECOMPILED':'COMPILED'}</strong></div></div>`);
  piece.style.setProperty('--dur',time+'ms');
  burst(x,y,proto,k,2.5);
  setTimeout(()=>{if(stamp===stamp0)burst(w*.42,h*.46,proto,k,2.4)},time*.38);
  setTimeout(()=>piece.remove(),time);
 }else if(k==='trigger'||k==='block'||k==='control'){
  if(k==='trigger'&&e.chain>=2){
   const pop=elem('chain','CHAIN × '+e.chain);
   tone(294*Math.pow(2,Math.min(e.chain,8)/6),.37,.14);
   setTimeout(()=>pop.remove(),840);
  }
  const line=elem('cast',`<b>${c?name(c):''}</b> ${c?plan(c.k,c.v,e.ch).map(s=>s.label).join(' → '):label}`);
  line.style.setProperty('--tone',color(proto));
  line.animate([{opacity:0,transform:'translateX(-22%)'},{opacity:1,transform:'none',offset:.15},{opacity:1,offset:.78},{opacity:0,transform:'translateX(7%)'}],{duration:time*1.28,fill:'both'}).finished.then(()=>line.remove());
  burst(x,y,proto,k,1.33);
  if(c)pos?.animate([{boxShadow:'inset 0 0 65px '+color(proto)+'7a'},{boxShadow:'inset 0 0 0 transparent'}],{duration:time});
 }else if(['play','flip','move','erase','recall','deck'].includes(k)&&c&&r){
  const target=$('#cell'+e.p+'-'+loc+' .plate'),live=target?.getBoundingClientRect(),o=old?.[c.id]||old?.['from'+e.from],out=['erase','recall','deck'].includes(k);
  const first=e.p===viewer?[w*.47,h*.92]:[w*.5,0];
  const [ax,ay]=o?mid(o):k==='flip'?[x,y]:first,[zx,zy]=out?(k==='erase'?[ax,ay]:[w*.75,first[1]]):live?mid(live):[x,y];
  const size=(out?o?.width:live?.width)||72;
  const el=elem('fly',card(c,e.d,true));
  Object.assign(el.style,{width:size+'px',left:zx-size/2+'px',top:zy-size*.7+'px'});
  if(target&&!out)target.style.visibility='hidden';
  const dx=ax-zx,dy=ay-zy;
  const track=k==='flip'?[{transform:'perspective(420px) rotateY(90deg) scale(1.25)'},{transform:'none'}]:out?[{transform:`translate(${dx}px,${dy}px)`},{filter:'brightness(2)',transform:'scale(.35) rotate(24deg)',opacity:0}]:[
   {transform:`translate(${dx}px,${dy}px) rotate(-11deg) scale(.85)`},
   {transform:`translate(${dx*.5}px,${dy*.5-32}px) rotate(5deg) scale(1.37)`,offset:.45},
   {transform:'scale(1.03)',offset:.88},{transform:'scale(1)'}];
  el.animate(track,{duration:time*.88,easing:'cubic-bezier(.19,.63,.34,1)',fill:'both'}).finished.then(()=>{el.remove();if(target)target.style.visibility=''});
  setTimeout(()=>{if(stamp0===stamp)burst(out?ax:zx,out?ay:zy,proto,k,1.15)},time*(out?.1:.56));
 }else if(k==='swap'){
  for(const l of e.row)$('#cell'+e.p+'-'+l)?.animate([{transform:'translateX(19px)',filter:'brightness(2)'},{transform:'none',filter:'none'}],time);
 }else if(actor){
  let into=['draw','steal','refresh'].includes(k);
  for(let i=0;i<Math.min(e.n||1,5);i++){
   const u=elem('paper','');u.style.top=mid(actor)[1]-18+'px';u.style.left='65%';
   const frames=[{opacity:0,transform:'translateX(80px)'},{opacity:1,offset:.4},{opacity:0,transform:`translate(${-w*.24+i*16}px,${e.p===viewer?30:-30}px) rotate(-16deg)`}];
   u.animate(frames,{duration:time,delay:25*i,direction:into?'normal':'reverse',fill:'both'}).finished.then(()=>u.remove());
  }
 }
 await wait(time);
}
export function preview(c,ch){
 const steps=plan(c.k,c.v,ch),layer=document.createElement('button');
 layer.className='cinema';layer.style.cssText=art(c.k);layer.innerHTML=`<div class="showpiece">${card(c)}<div><small>${title(c.k)}　/　${{t:'上段',m:'中段',b:'下段'}[ch]}</small><h2>${name(c)}</h2><div class="fxwords">${steps.map(t=>'<span>'+t.label+'</span>').join('')}</div><p>${text(c)[ch]}</p></div></div><small>タップで戻る</small>`;
 document.body.appendChild(layer);layer.onclick=()=>{layer.remove();clear()};layer.focus();
 function show(i){
  if(!layer.isConnected)return;
  const step=steps[i],el=layer.querySelector('.plate'),[x,y]=mid(el.getBoundingClientRect());
  const look={flip:'perspective(400px) rotateY(88deg)',erase:'scale(.15) rotate(16deg)',move:'translateX(37%)',swap:'rotate(-16deg)',draw:'translateY(-13%)',recall:'translateY(20%) scale(.76)',drop:'translateY(16%) rotate(18deg)'}[step.kind]||'scale(1.12)';
  const words=layer.querySelectorAll('.fxwords span');words.forEach((n,j)=>n.classList.toggle('lit',i===j));
  sound(i===0?'trigger':step.kind,c);
  if(pref.motion){
   burst(x,y,c.k,step.kind,2.75);
   el.animate([{transform:'none'},{transform:look,filter:'brightness(1.5)'},{transform:'none'}],{duration:690,easing:'ease-in-out'});
  }
  if(i+1<steps.length)setTimeout(()=>show(i+1),740);
 }
 show(0);
}
