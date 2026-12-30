'use strict';
// Table reactions are separate from turn actions, recipes, scores and undo.
const WWReact=(()=>{
 const MAX=10,STAMPS=6,WIN=5,START=5;
 const designs=[
  ['happy','やった！','✨','#ffcd52'],['panic','びっくり','⁉','#ffa470'],
  ['sleepy','しょんぼり','💧','#8fcbff'],['normal','むすっ','💢','#ff919d'],
  ['happy','ありがとう','♥','#ff98c8'],['panic','ごめん！','💦','#94dfda'],
  ['normal','すごい！','👏','#c9acff'],['sleepy','おつかれ','💤','#addbb0']
 ];
 const reactions={
  20:['ヤッター！','ワッ!!','わァ……','ヤダッ','エヘヘ','アワワ','ワァ！','すやぁ'],
  21:['やったね！','えッ!?','泣いちゃった','むむっ','ありがとッ','ごめんね','すごいッ','おつかれ！'],
  23:['やりました！','ええッ！','ぐすん…','むぅ〜','感謝です！','すみません','さすがです','お疲れ様！']
 };
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const safe=n=>Number.isSafeInteger(n)&&n>=0;
 const validId=id=>typeof id==='string'&&/^[a-z0-9]+-[a-z0-9]+$/.test(id)&&id.length<=42;
 const initial=()=>({eggs:0,stamps:0,seq:0,until:0});
 let latest=null,pending=null,active='',lastTarget=-1,muted=false;
 const cache=new Map(),seen=new Map();
 // The local player number survives seating changes. The first player and this
 // device's online participant share a pouch. Never use a character as an ID.
 const key=slot=>'playroom.ww.eggs.1.'+alias+'.'+slot;
 function wallet(slot){
  const k=key(slot);
  try{
   const saved=JSON.parse(localStorage.getItem(k));
   if(safe(saved?.stock)&&saved.matches&&typeof saved.matches==='object')cache.set(k,saved)
  }catch{}
  if(!cache.has(k))cache.set(k,{stock:START,matches:{}});
  return cache.get(k)
 }
 function account(slot,id,eggs,won){
  if(!validId(id)||!safe(eggs)||eggs>MAX)return;
  const w=wallet(slot),old=w.matches[id]||{eggs:0,won:false};
  const spent=Math.max(0,eggs-old.eggs),bonus=won&&!old.won?WIN:0;
  if(!spent&&!bonus)return;
  w.stock=Math.max(0,w.stock-spent)+bonus;
  w.matches[id]={eggs:Math.max(old.eggs,eggs),won:!!(won||old.won)};
  cache.set(key(slot),w);
  try{localStorage.setItem(key(slot),JSON.stringify(w))}catch{}
 }
 // Host snapshots repair a lost acknowledgement; a repeat result pays once.
 function reconcile(G,me){
  if(!G?.party?.used)return;
  G.ps.forEach((p,i)=>{
   if(p.cpu||me!==undefined&&i!==me)return;
   account(me===undefined?p.id??i:0,G.party.id,G.party.used[i]?.eggs||0,G.phase==='result'&&G.win?.includes(p.name))
  })
 }
 function reward(){
  if(!g?.party||!g.win?.length)return '';
  const winners=g.ps.filter((p,i)=>!p.cpu&&(!N||i===N.me)&&g.win.includes(p.name));
  return winners.map(p=>'<div class="egg-bonus">🥚 '+esc(p.name)+'　勝利ボーナス ＋'+WIN+'個　所持 '+wallet(N?0:p.id??g.ps.indexOf(p)).stock+'個</div>').join('')
 }
 // Commit only accepted actions. A duplicate request can never cause a second throw.
 function accept(G,i,m,now){
  if(!G?.party||!validId(G.party.id)||G.party.id!==m.id||!G.phase||G.phase==='result'||G.win?.length||!G.ps[i]||G.ps[i].cpu)return null;
  const u=G.party.used[i]||initial();
  if(m.seq!==(u.seq||0)+1||now<(u.until||0))return null;
  let eggs=u.eggs||0,stamps=u.stamps||0,budget=u.budget;
  if(m.kind==='stamp'){
   if(!safe(m.value)||!designs[m.value]||stamps>=STAMPS)return null;
   stamps++
  }else if(m.kind==='toss'){
   if(![1,10].includes(m.value)||!safe(m.to)||!G.ps[m.to]||m.to===i||!safe(m.budget)||m.budget>MAX)return null;
   budget=budget??m.budget;
   if(eggs+m.value>Math.min(MAX,budget,m.budget))return null;
   eggs+=m.value
  }else return null;
  G.party.used[i]={eggs,stamps,budget,seq:m.seq,until:now+(m.value===10?1950:1150)};
  return {k:'reactionEvent',id:m.id,from:i,who:G.ps[i].who,to:m.kind==='toss'?m.to:null,kind:m.kind,value:m.value,seq:m.seq}
 }
 function host(cid,m){
  if(N?.role!=='host'||N.state!=='game'||!N.room||!cid)return;
  const r=N.room,i=r.seats.findIndex(s=>s.cid===cid),G=r.G;
  if(i<0||r.absent(i)||!G?.party||m.id!==G.party.id)return;
  const event=accept(G,i,m,Date.now());
  const ack={k:'reactionSync',id:m.id,ok:!!event,used:G.party.used[i]||initial()};
  if(event)saveRoom();
  if(cid===N.people[0].cid)receive(ack);else N.hub.send(cid,ack);
  if(!event)return;
  receive(event);
  for(const s of r.seats)if(s.cid&&!s.away&&s.cid!==N.people[0].cid)N.hub.send(s.cid,event);
  for(const id of N.watchers.keys())N.hub.send(id,event)
 }
 function receive(m){
  const G=N?.watching?N.publicView:g;
  if(!G?.party||m.id!==G.party.id||!validId(m.id))return;
  if(m.k==='reactionSync'){
   if(!N||N.watching||!m.used||!safe(m.used.seq))return;
   const i=N.me,u=m.used;
   if(u.seq<(G.party.used[i]?.seq||0)||latest?.id===m.id&&latest.i===i&&latest.counts.seq>u.seq)return;
   const burst=pending?.value===10;
   if(pending?.id===m.id&&pending.seq<=u.seq+Number(!m.ok)){
    if(!m.ok&&pending.seq>u.seq)notice('送れませんでした。少し待ってください');
    pending=null
   }
   G.party.used[i]={...u,until:Date.now()+(m.ok?(burst?1840:1100):0)};
   latest={id:m.id,i,counts:G.party.used[i]};
   account(0,m.id,u.eggs,false);refresh();return
  }
  if(G.phase==='result'||G.mask||!safe(m.from)||!G.ps[m.from]||!safe(m.seq)||!safe(m.value))return;
  if(m.kind==='stamp'?!designs[m.value]:m.kind!=='toss'||![1,10].includes(m.value)||m.from===m.to||!safe(m.to)||!G.ps[m.to])return;
  const k=m.id+':'+m.from;if((seen.get(k)||0)>=m.seq)return;
  seen.set(k,m.seq);if(seen.size>60)seen.delete(seen.keys().next().value);
  if(!muted&&!document.hidden&&!closing)play(G,m)
 }
 function state(){
  if(!g?.party?.used||!g.phase||g.phase==='result'||g.mask||g.win?.length||N&&(N.watching||!N.shown||N.state!=='game'))return null;
  const i=N?N.me:g.i,p=g.ps[i];if(!p||p.cpu)return null;
  const slot=N?0:p.id??i,stock=wallet(slot).stock;
  // A pre-animation view may arrive after its reaction acknowledgement.
  const counts=g.party.used[i]||{};
  const u=N&&latest?.id===g.party.id&&latest.i===i&&latest.counts.seq>=(counts.seq||0)?latest.counts:counts;
  const remaining=Math.min(stock,MAX-(u.eggs||0));
  return {i,p,u,slot,stock,remaining,stamps:STAMPS-(u.stamps||0),id:g.party.id}
 }
 function refresh(){
  const b=$('react');if(!b)return;
  const s=state(),k=s?s.id+':'+s.i:'';
  if(k!==active){
   if(!$('shroud').hidden&&$('dialog').querySelector('.party-menu'))closeDialog();
   active=k;lastTarget=-1;pending=null;
   document.querySelectorAll('.party-fx').forEach(e=>e.remove())
  }
  b.hidden=!s;if(!s)return;
  b.classList.toggle('loaded',s.remaining===MAX);
  b.innerHTML='🥚'+s.stock+' <em>スタンプ</em><i>💬</i>';
  b.setAttribute('aria-label','生卵 '+s.stock+'個・スタンプ 残り'+s.stamps+'回')
 }
 function sticker(who,n){
  const [m,label,icon,hue]=designs[n];
  return '<div class="party-sticker" style="--dye:'+hue+'">'+CAST.tag(who,m)+'<i>'+icon+'</i><b>'+(reactions[who]?.[n]||label)+'</b></div>'
 }
 function open(){
  const s=state();if(!s)return;
  const options=g.ps.map((p,i)=>({p,i})).filter(({i})=>i!==s.i);
  if(!options.some(x=>x.i===lastTarget))lastTarget=options[0].i;
  const target=options.map(({p,i})=>'<button type="button" data-egg-seat="'+i+'" aria-pressed="'+(i===lastTarget)+'">'+CAST.tag(p.who,'normal')+'<b>'+esc(p.name)+'</b></button>').join('');
  const stamps=designs.map((_,j)=>btn('stamp:'+j,sticker(s.p.who,j),'',!s.stamps)).join('');
  modal('<div class="party-menu"><h2>生卵とスタンプ</h2><div class="party-row"><b>🥚 投げる相手</b><strong>所持 '+s.stock+'個</strong></div>'+
   '<div class="party-target">'+target+'</div><div class="party-throw">'+btn('toss:1','🥚 1個投げる','',!s.remaining)+btn('toss:10','⚡ 10連射','',s.remaining<MAX)+'</div>'+
   '<small>今使えるのは'+s.remaining+'個。1戦10個まで、1勝で＋5個！</small>'+
   '<div class="party-row"><b>'+esc(CAST.name(s.p.who))+' のスタンプ</b><strong>あと'+s.stamps+'回</strong></div>'+
   '<div class="party-grid">'+stamps+'</div><small>タップで全員に送信 ・ 1戦6回まで</small>'+
   '<label><input type="checkbox" id="partyMute" '+(muted?'checked':'')+'> この端末で卵・スタンプの演出を隠す</label></div>');
  const d=$('dialog');
  d.querySelectorAll('[data-egg-seat]').forEach(b=>b.onclick=()=>{
   lastTarget=Number(b.dataset.eggSeat);
   d.querySelectorAll('[data-egg-seat]').forEach(t=>t.setAttribute('aria-pressed',String(b===t)))
  });
  $('partyMute').onchange=e=>{muted=e.target.checked;if(muted)document.querySelectorAll('.party-fx').forEach(f=>f.remove())}
 }
 function send(kind,value){
  const s=state();if(!s||active!==s.id+':'+s.i||$('shroud').hidden||!$('dialog').querySelector('.party-menu'))return;
  if(pending)return notice('送信を確認しています');
  if((!N||s.u===latest?.counts)&&Date.now()<(s.u.until||0))return notice('少し待ってね！');
  if(kind==='toss'?s.remaining<value:!s.stamps)return;
  const m={k:'reaction',id:s.id,seq:(s.u.seq||0)+1,to:lastTarget,kind,value,budget:Math.min(MAX,s.stock+(s.u.eggs||0))};
  if(N?.role==='guest'&&(!N.link||N.down))return notice('接続が戻るまでお待ちください');
  closeDialog();
  if(!N){
   const ev=accept(g,s.i,m,Date.now());if(!ev)return;
   reconcile(g);storeGame();refresh();receive(ev);return
  }
  if(N.role==='host')return host(N.people[0].cid,m);
  pending=m;const room=N;N.link.send(m);
  setTimeout(()=>{if(N===room&&pending===m){pending=null;notice('送信を確認できませんでした。部屋主の更新状況をご確認ください')}},6500)
 }
 // A small non-interactive stage keeps the table and the player's hand usable.
 function pop(){
  if(!sound||!audio||audio.state!=='running')return;
  const a=audio,t=a.currentTime,osc=a.createOscillator(),gain=a.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(490+Math.random()*180,t);
  osc.frequency.exponentialRampToValueAtTime(95,t+.096);
  gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.13,t+.007);
  gain.gain.exponentialRampToValueAtTime(.001,t+.099);
  osc.connect(gain).connect(a.destination);osc.start(t);osc.stop(t+.1)
 }
 function play(G,m){
  const f=document.createElement('div'),source=G.ps[m.from],who=CAST.order.includes(m.who)?m.who:source.who;
  const reduced=calm(),toss=m.kind==='toss',burst=m.value===10;
  f.className='party-fx '+(toss?'party-flight':'party-say');
  f.setAttribute('role','status');
  const current=[...document.querySelectorAll('.party-fx')];if(current.length>=2)current[0].remove();
  f.style.setProperty('--lane',current.length?1:0);
  if(!toss){
   f.innerHTML=sticker(who,m.value)+'<strong>'+esc(source.name)+'</strong>';
   document.body.append(f);setTimeout(()=>f.remove(),2050);return
  }
  const target=G.ps[m.to],self=N?!N.watching&&m.to===N.me:m.to===G.i;
  f.innerHTML='<div class="egg-face">'+CAST.tag(who,'happy')+'<b>'+esc(source.name)+'</b></div>'+
    '<strong>'+(burst?'ズダダダダッ！':'生卵！')+' ×'+m.value+'</strong><div class="egg-face recipient">'+CAST.tag(target.who,'panic')+'<b>'+esc(target.name)+(self?'（あなた）':'')+'</b></div>';
  document.body.append(f);
  const to=f.querySelector('.recipient'),width=f.clientWidth-76;
  function shot(i){
   if(!f.isConnected)return;
   const egg=document.createElement('span');egg.className='flying-egg';f.append(egg);
   const dy=burst?Math.sin(i*4.2)*18:0,dx=width+(burst?Math.sin(i*1.4)*19:0);
   egg.animate([{transform:'translate(0,0) rotate(-25deg)'},{transform:'translate('+dx*.48+'px,'+(-62+dy)+'px) rotate(147deg)'},{transform:'translate('+dx+'px,'+dy+'px) rotate(318deg)'}],{duration:330,easing:'linear'}).onfinish=()=>{egg.remove();impact(i)}
  }
  function impact(i){
   if(!f.isConnected)return;
   const y=document.createElement('i');y.className='egg-splat';
   y.style.left=(burst?19+Math.sin(i*2)*17:19)+'px';y.style.top=(burst?18+Math.cos(i*4)*14:17)+'px';
   y.style.rotate=(i*51-14)+'deg';to.append(y);pop();
   if(reduced)return;
   to.animate([{transform:'translateX(5px) rotate(7deg)'},{transform:'translateX(0) rotate(0)'}],{duration:110});
   for(let j=0;j<6;j++){
    const d=document.createElement('u'),angle=j*Math.PI/3+i;
    y.append(d);d.animate([{transform:'translate(0,0)'},{transform:'translate('+Math.cos(angle)*43+'px,'+Math.sin(angle)*44+'px)',opacity:0}],{duration:310,easing:'ease-out',fill:'forwards'})
   }
   setTimeout(()=>y.remove(),burst?510:960)
  }
  if(reduced)impact(0);else for(let i=0;i<m.value;i++)setTimeout(()=>shot(i),i*98);
  setTimeout(()=>f.remove(),burst?2180:1580)
 }
 return {open,send,reconcile,receive,host,refresh,reward}
})();
