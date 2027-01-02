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
  24:['やったわ！','ええっ！？','そんなぁ……','もうっ！','ありがとう','ごめんね','すごーい！','おやすみ……'],
  6:['当然よ','はぁ？','不覚だわ','黙りなさい','感謝するわ','悪かったわ','やるわね','休むわよ'],
  9:['大当たり！','まさか…','しょんぼり','何か？','どうも','失礼しました','興味深い','ひと休み'],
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
   if(m.stampWho!==undefined&&!CAST.order.includes(m.stampWho))return null;
   stamps++
  }else if(m.kind==='toss'){
   if(![1,10].includes(m.value)||!safe(m.to)||!G.ps[m.to]||m.to===i||!safe(m.budget)||m.budget>MAX)return null;
   budget=budget??m.budget;
   if(eggs+m.value>Math.min(MAX,budget,m.budget))return null;
   eggs+=m.value
  }else return null;
  G.party.used[i]={eggs,stamps,budget,seq:m.seq,until:now+(m.value===10?1950:1150)};
  return {k:'reactionEvent',id:m.id,from:i,who:m.kind==='stamp'?(m.stampWho??G.ps[i].who):G.ps[i].who,to:m.kind==='toss'?m.to:null,kind:m.kind,value:m.value,seq:m.seq}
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
 // An apprentice can redraw once. Observe the public flag before a newer
 // snapshot can replace it in the render queue. Never consult a hand.
 function trackRedraws(owner,G){
  if(G.phase==='lobby'){owner.redrawState={used:[],fresh:true};return}
  const id=G.party?.id;
  if(!id)return;
  const last=owner.redrawState;
  const used=G.ps.map(p=>p.redrawn??(p.k===0&&!!p.spent));
  owner.redrawState={id,used,fresh:!!G.win?.length};
  if(!last||last.id!==id&&!last.fresh)return;
  const prior=last.id===id?last.used:[];
  used.forEach((yes,i)=>{if(yes&&!prior[i])redrawn(G,i)})
 }
 function redrawn(G,i){
  if(document.hidden||!G.ps[i])return;
  let stack=document.getElementById('exchanges');
  if(!stack){
   stack=document.createElement('div');stack.id='exchanges';
   stack.setAttribute('role','status');stack.setAttribute('aria-live','polite');
   document.body.append(stack)
  }
  const card=document.createElement('div');
  card.className='hand-exchange';
  const backs='<i></i>'.repeat(4);
  card.innerHTML='<span class="exchange-fan" aria-hidden="true"><span>'+backs+'</span><span>'+backs+'</span></span>'+
   '<span><b>'+esc(G.ps[i].name)+'</b> が手札を交換</span>';
  stack.append(card);
  if(stack.childElementCount===1)cue('card');
  setTimeout(()=>{card.remove();if(!stack.childElementCount)stack.remove()},2450)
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
  return '<div class="party-sticker" style="--dye:'+hue+'">'+(CAST.sticker?.(who,n)||CAST.tag(who,m))+'<i>'+icon+'</i><b>'+(reactions[who]?.[n]||label)+'</b></div>'
 }
 // Browsing stamp sets is local. Only an explicit send spends a use.
 // A room update can replace all the player objects. Track the draw bag by
 // seat and match, keeping duplicate characters independent.
 const touches=new Map();
 let stampWho=null;
 function reactToTap(i){
  const p=g.ps[i];
  if(!p||!casting())return;
  const who=p.who,pose=portraitPose(who),base=mood(i);
  const key=[g.party.id,p.id??i,who,pose].join(':');
  let bag=touches.get(i);
  if(!bag||bag.key!==key){
   bag={key,seen:new Set(),last:null,seq:0};touches.set(i,bag)
  }
  const moods=CAST.tapMoods(who,pose);
  const available=moods.filter(m=>m!==base&&m!==bag.last&&!bag.seen.has(m));
  if(!available.length){
   bag.seen.clear();
   available.push(...moods.filter(m=>m!==base&&m!==bag.last))
  }
  // Start with a newly unlocked expression when one is available.
  const bonus=available.filter(m=>who===23?['wink','shy','excited','pout'].includes(m):!CAST.MOODS.includes(m));
  const pool=!bag.last&&bonus.length?bonus:available;
  const next=pool[Math.floor(Math.random()*pool.length)];
  if(!next)return;
  bag.seen.add(next);bag.last=next;
  const seq=++bag.seq;
  cue('tok');
  const show=m=>{
   if(!m||touches.get(i)!==bag||seq!==bag.seq||!g?.ps[i]||g.mask||!casting()||
    [g.party?.id,g.ps[i].id??i,g.ps[i].who,portraitPose(who)].join(':')!==key)return;
   table?.tapDoll(i,m);
   tapImages(i,who,m)
  };
  // Don't start the on-screen timer until the image is actually ready.
  if(CAST.ready(who,next))show(next);
  else CAST.load(who,next).then(r=>show(r?next:CAST.MOODS.find(m=>m!==base&&CAST.ready(who,m))))
 }
 function tapImages(i,who,next){
  if(!next)return;
  // The flat board and the small face on each neighbour's card are DOM images.
  // Temporarily replace only this seat's image, even for a shared character.
  const nodes=document.querySelectorAll('[data-board-seat="'+i+'"] .flat-piece img.face,.chip[data-a="look:'+i+'"] img.face,[data-face-seat="'+i+'"] img.face');
  for(const face of nodes){
   const original=face.beforeTap||face;
   const pose=face.hasAttribute('data-long')?1:face.hasAttribute('data-near')?2:0;
   const temp=document.createElement('template');
   temp.innerHTML=CAST.preview(who,next,pose);
   const alt=temp.content.firstElementChild;
   alt.beforeTap=original;
   face.replaceWith(alt);
   if(!calm())alt.animate([{transform:'scale(1)'},{transform:'translateY(-5px) rotate(-7deg) scale(1.15)'},{transform:'scale(1)'}],{duration:360});
   setTimeout(()=>{if(alt.isConnected)alt.replaceWith(original)},1050)
  }
 }
 function atSeat(i){
  if(!g?.ps[i]||!state())return false;
  reactToTap(i);return true
 }
 function open(seat){
  const s=state();if(!s)return;
  const options=g.ps.map((p,i)=>({p,i})).filter(({i})=>i!==s.i);
  if(!options.length)return;
  if(options.some(x=>x.i===seat))lastTarget=seat;
  if(!options.some(x=>x.i===lastTarget))lastTarget=options[0].i;
  const target=options.map(({p,i})=>'<option value="'+i+'" '+(i===lastTarget?'selected':'')+'>'+esc(p.name)+'</option>').join('');
  const tapped=seat??s.i;
  stampWho=g.ps[tapped].who;
  const sets=CAST.order.map(k=>'<option value="'+k+'" '+(k===stampWho?'selected':'')+'>'+esc(CAST.name(k))+'</option>').join('');
  const stamps=()=>designs.map((_,j)=>btn('stamp:'+j,sticker(stampWho,j),'',!s.stamps)).join('');
  const actions=()=>{
   const zoom=casting()&&scalable(stampWho)?btn('figuremenu:'+stampWho+':'+tapped,'立ち絵','small'):'';
   const use=stampWho!==s.p.who?btn('swapcast:'+s.i+':'+stampWho,'自分も使う','small primary'):'';
   return zoom+use
  };
  const eggs='<div class="party-throw"><select id="eggSeat" aria-label="投げる相手">'+target+'</select>'+
   btn('toss:1','🥚 1個投げる','',!s.remaining)+btn('toss:10','⚡ 10連射','',s.remaining<MAX)+'</div>';
  modal('<div class="party-menu"><div class="party-row"><select id="stampSet" aria-label="スタンプのキャラ">'+sets+'</select><b>スタンプ</b><strong>あと'+s.stamps+'回</strong></div>'+
   (seat===s.i?'':eggs)+'<div id="stampGrid" class="party-grid">'+stamps()+'</div>'+
   '<div class="party-use"><small>'+esc(s.p.name)+' の名前で送信</small><div id="stampActions">'+actions()+'</div></div>'+
   (seat===s.i?eggs:'')+'<div class="party-foot">卵 残り'+s.remaining+'個／今の試合<label><input type="checkbox" id="partyMute" '+(muted?'checked':'')+'> 演出を隠す</label></div></div>');
  $('stampSet').onchange=e=>{
   const k=Number(e.target.value);
   if(!CAST.order.includes(k))return;
   stampWho=k;$('stampGrid').innerHTML=stamps();$('stampActions').innerHTML=actions()
  };
  $('eggSeat').onchange=e=>{lastTarget=Number(e.target.value)};
  $('partyMute').onchange=e=>{muted=e.target.checked;if(muted)document.querySelectorAll('.party-fx').forEach(f=>f.remove())}
 }
 // A tap opens the tray. A deliberate drag from the egg to another player
 // throws one directly; a missed drop never consumes an egg.
 function drag(button){
  let start,ghost,ignore=false;
  const clear=()=>{ghost?.remove();start=ghost=null};
  function target(e){
   const hit=table?.hitAt(e.clientX,e.clientY);
   if(hit?.type==='figure'||hit?.type==='name')return hit.seat;
   const node=document.elementFromPoint(e.clientX,e.clientY);
   const seat=node?.closest('.chip[data-a^="look:"]')?.dataset.a.split(':')[1]??
    node?.closest('.flat-piece')?.closest('[data-board-seat]')?.dataset.boardSeat;
   return seat==null?-1:Number(seat)
  }
  button.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return;
   ignore=false;clear();
   const s=state();if(!s?.remaining||!$('shroud').hidden)return;
   start={key:active,id:e.pointerId,x:e.clientX,y:e.clientY,i:s.i};
   button.setPointerCapture(e.pointerId)
  });
  button.addEventListener('pointermove',e=>{
   if(start?.id!==e.pointerId)return;
   if(!ghost&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<12)return;
   if(!ghost){
    ignore=true;ghost=document.createElement('span');ghost.className='party-fx flying-egg drag-egg';document.body.append(ghost)
   }
   const i=target(e);
   ghost.classList.toggle('aimed',i>=0&&i!==start.i);
   ghost.style.transform='translate('+e.clientX+'px,'+e.clientY+'px) translate(-50%,-85%) rotate(22deg)'
  });
  button.addEventListener('pointerup',e=>{
   if(start?.id!==e.pointerId)return;
   const i=ghost&&start.key===active?target(e):-1;
   const ok=i>=0&&i!==start.i&&g?.ps[i]&&$('shroud').hidden;
   clear();if(ok)send('toss',1,i)
  });
  button.addEventListener('lostpointercapture',clear);
  button.addEventListener('pointercancel',clear);
  button.addEventListener('click',e=>{if(ignore&&e.detail){e.stopPropagation();e.preventDefault()}ignore=false})
 }
 function send(kind,value,drop){
  const s=state();if(!s||active!==s.id+':'+s.i)return;
  if(drop===undefined&&($('shroud').hidden||!$('dialog').querySelector('.party-menu')))return;
  if(drop!==undefined&&(kind!=='toss'||value!==1||drop===s.i||!g.ps[drop]))return;
  if(pending)return notice('送信を確認しています');
  if((!N||s.u===latest?.counts)&&Date.now()<(s.u.until||0))return notice('少し待ってね！');
  if(kind==='toss'?s.remaining<value:!s.stamps)return;
  const m={k:'reaction',id:s.id,seq:(s.u.seq||0)+1,to:drop??lastTarget,kind,value,budget:Math.min(MAX,s.stock+(s.u.eggs||0))};
  if(kind==='stamp')m.stampWho=stampWho;
  if(N?.role==='guest'&&(!N.link||N.down))return notice('接続が戻るまでお待ちください');
  if(drop===undefined)closeDialog();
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
 // Project each seat on this viewer's own board, including spectators and flat mode.
 function anchor(i){
  let pt=N?.watching?null:table?.dollPoint(i);
  if(!pt){
   const panel=N?.watching?document.querySelectorAll('.watch-seat')[i]:document.querySelector('[data-board-seat="'+i+'"]');
   const node=panel?.querySelector('.face')||panel?.querySelector('h3 span,.score b')||document.querySelector('[data-a="look:'+i+'"] .face')||document.querySelector('[data-a="look:'+i+'"]');
   if(!node){
    // In compact mode only two boards are shown. Use the appropriate
    // edge of the table for an absent neighbour.
    if(!flat||N?.watching)return null;
    return {x:(i+1)%g.ps.length===viewer()?18:innerWidth-18,y:innerHeight*.4,h:38}
   }
   const b=node.getBoundingClientRect();
   pt={x:b.left+b.width/2,y:b.top+b.height/2,h:b.height}
  }
  return {x:Math.max(12,Math.min(innerWidth-12,pt.x)),y:Math.max(12,Math.min(innerHeight-12,pt.y)),h:pt.h}
 }
 function play(G,m){
  const f=document.createElement('div'),source=G.ps[m.from],who=CAST.order.includes(m.who)?m.who:source.who;
  const reduced=calm(),toss=m.kind==='toss',burst=m.value===10;
  f.className='party-fx '+(toss?'party-flight':'party-say');
  f.setAttribute('role','status');
  if(!toss){
   const current=[...document.querySelectorAll('.party-say')];if(current.length>=2)current[0].remove();
   f.style.setProperty('--lane',current.length?1:0);
   f.innerHTML=sticker(who,m.value)+'<strong>'+esc(source.name)+'</strong>';
   document.body.append(f);setTimeout(()=>f.remove(),2050);return
  }
  f.setAttribute('aria-label',source.name+'から'+G.ps[m.to].name+'に生卵'+m.value+'個');
  document.body.append(f);
  const count=reduced?1:m.value,duration=reduced?0:burst?390:480,linger=burst?510:930;
  const shots=Array.from({length:count},(_,j)=>({delay:j*98,j}));
  function item(tag,cls){
   const e=document.createElement(tag);e.className=cls;f.append(e);return e
  }
  function impact(j){
   const y=item('i','egg-splat');pop();
   if(!reduced)for(let a=0;a<6;a++){
    const d=document.createElement('u'),angle=a*Math.PI/3+j;
    y.append(d);d.animate([{transform:'translate(0,0)'},{transform:'translate('+Math.cos(angle)*39+'px,'+Math.sin(angle)*42+'px)',opacity:0}],{duration:310,easing:'ease-out',fill:'forwards'})
   }
   return y
  }
  function place(el,x,y,deg,scale){
   el.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) rotate('+deg+'deg) scale('+scale+')'
  }
  let start;
  function tick(now){
   if(!f.isConnected)return;
   start??=now;
   const a=anchor(m.from),b=anchor(m.to);
   if(!a||!b)return f.remove();
   const size=Math.min(1.85,Math.max(.54,b.h/72));
   const arc=Math.min(115,Math.min(a.y,b.y)*.68,32+Math.hypot(a.x-b.x,a.y-b.y)*.22);
   for(const s of shots){
    const j=s.j,t=now-start-s.delay;
    if(t<0||s.done)continue;
    const x=b.x+(burst?Math.sin(j*2)*11*size:0),y=b.y+(burst?Math.cos(j*4)*8*size:0);
    if(t<duration){
     s.egg??=item('span','flying-egg');
     const u=t/duration,lift=4*u*(1-u);
     place(s.egg,a.x+(x-a.x)*u+(Math.abs(x-a.x)<55?(x<innerWidth/2?32:-32):0)*lift,a.y+(y-a.y)*u-arc*lift,-30+u*380,.75+.52*lift);
    }else{
     s.egg?.remove();s.egg=null;
     s.hit??=impact(j);
     const age=(t-duration)/linger;
     place(s.hit,x,y+(reduced?0:age*5),j*51-14,size);
     s.hit.style.opacity=Math.min(1,(1-age)*4);
     if(age>=1){s.hit.remove();s.done=true}
    }
   }
   if(shots.every(s=>s.done))f.remove();else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
 }
 return {open,send,reconcile,receive,host,refresh,trackRedraws,redrawn,reward,drag,atSeat,enabled:()=>!!state()}
})();
