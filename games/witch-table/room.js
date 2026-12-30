/* ワーリング・ウィッチクラフト — a game between several devices. The browser of the person who opened the room runs it: this file keeps
   the real game, asks every seat for its decision (all at the same time), checks what comes back, and hands each seat only what
   that seat may know. No screen and no network in here; online.js has both, and the tests use this file on its own. */
(function(root,factory){
 const W=typeof require==='function'&&!root.WW?require('./engine.js'):root.WW,api=factory(W);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WWROOM=api
})(typeof globalThis!=='undefined'?globalThis:this,function(W){
 'use strict';
 const {zero,sum,diff,add,copy}=W,DARK=['witch','force','pick','dare'],same=(a,b)=>a.join()===b.join(),keyOf=(c,i)=>c.id<0?'w'+i:'c'+c.u;

 /* ---- one arcana effect: 0 potion, 1 raven, 2 spellbook, 3 the potion brewer. false = not allowed now */
 function arcana(p,j,t){
  if(!(t>=0&&t<5))return false;
  if(j===0&&p.pending[0]>0){W.power(p,0,t);p.pending[0]--;return true}
  if(j===1&&p.pending[1]>0&&p.s[t]>0){W.power(p,1,t);p.raven=(p.raven||0)+1;if(p.raven===2){p.pending[1]--;p.raven=0}return true}
  if(j===2&&p.pending[2]>0&&!p.book[t]){W.power(p,2,t);p.pending[2]--;return true}
  if(j===3&&p.brewer>0&&p.s[t]>0){W.power(p,3,t);return true}
  return false
 }
 /* ---- the steps of a turn as the other device noted them, done again on the real player. Stops at the first one that is not legal. */
 function replay(p,log,seat){
  for(const e of Array.isArray(log)?log.slice(0,60):[]){
   if(!e)return;
   if(e.a==='extra'){if(!p.extra||!(e.j>=0&&e.j<3))return;p.extra=false;p.pending[e.j]++;continue}
   if(e.a==='arc'){if(!arcana(p,e.j,e.t))return;continue}
   if(![e.s,e.o].every(v=>Array.isArray(v)&&v.length===5))return;
   const fit=v=>same(diff(p.s,v.s),e.s)&&same(diff(p.out,v.out),e.o);
   if(e.a==='book'){if(p.k!==9||p.scholar||!(e.t>=0&&e.t<5))return;const v=W.plans(p,W.spell).find(fit);if(!v)return;p.s=v.s;p.out=v.out;p.scholar=true;p.book[e.t]=1;continue}
   if(e.a==='use'){const c=p.cards.find(c=>keyOf(c,seat)===e.c),v=c&&!c.used&&W.plans(p,c).find(v=>fit(v)&&same(v.gain,e.g||[]));if(!v)return;W.use(p,c,v);continue}
   return
  }
 }

 const all=G=>G.ps.map((_,i)=>i),isArc=e=>e&&(e.a==='arc'||e.a==='extra'),isUse=e=>e&&(e.a==='use'||e.a==='book');
 const spent=p=>{p.pending=[0,0,0];p.raven=0;p.extra=false;p.brewer=0}; // arcana that nobody used are gone

 /* ---- the room. opt = {seats:[{name,who,cpu,cid}], advanced, bench (see plans() in engine.js), level, ask(what,seat,options,game), changed(room), host, field(), ahead()}
    There are only two questions in a round, and everybody answers them at the same time:
      pick   which recipe (with it: the three ingredients of the uncontrolled one before, the extra effect of the daredevil after)
      brew   the whole turn, arcana first
    Nobody waits for the arcana of somebody else, and nobody has to say that the next round may begin. */
 function party(){return {id:Date.now().toString(36)+"-"+Math.random().toString(36).slice(2),used:{}}}
 function Room(opt){
  this.opt=opt;this.goal=W.seriesGoal(opt.saved?.goal??opt.goal);this.no=0;this.step=0;this.todo=[];this.before={};this.games=0; // before: each player as they were before their decision, for back()
  if(opt.saved){const o=opt.saved;Object.assign(this,{G:o.G,no:o.no,step:o.step,todo:o.todo,before:o.before||{},seats:o.seats,advanced:o.advanced,bench:o.bench===undefined||!!o.bench,level:o.level,games:o.games})}
  else{this.seats=opt.seats.map((s,i)=>({id:i,name:s.name,who:s.who,cpu:!!s.cpu,cid:s.cid||null,away:false}));this.advanced=!!opt.advanced;this.bench=!!opt.bench;this.level=opt.level||2;this.G=null}
 }
 const R=Room.prototype;
 R.save=function(){return copy({goal:this.goal,G:this.G,no:this.no,step:this.step,todo:this.todo,before:this.before,seats:this.seats,advanced:this.advanced,bench:this.bench,level:this.level,games:this.games})};
 R.start=function(){ // every game has its own seating
  const n=this.seats.length,o=W.seating(n,!!this.G);this.seats=o.map(i=>this.seats[i]);
  const G=this.G=W.create(n,n,this.advanced,this.goal,this.G,o,this.bench);G.party=party();G.level=this.level;G.field=this.opt.field?this.opt.field():null;G.next=this.opt.ahead?this.opt.ahead():null;this.games++;
  G.ps.forEach((p,i)=>{const s=this.seats[i];p.id=s.id;p.name=s.name;p.who=s.who;p.cpu=s.cpu});
  if(this.advanced)return this.enter('witch');W.fresh(G);return this.enter('pick')
 };
 R.absent=function(i){return this.seats[i].cpu||this.seats[i].away};
 R.tell=function(){this.no++;this.opt.changed&&this.opt.changed(this)};
 R.enter=function(name){
  const G=this.G;G.phase=name;this.step++;this.todo=name==='result'?[]:all(G);this.before={};
  if(name==='pick')G.ps.forEach((p,i)=>{if(this.absent(i))this.force(i)}); // before anybody chooses
  const step=this.step;for(const i of this.todo.slice())if(this.step===step&&this.absent(i))this.stand(i,true);
  if(this.step===step)this.tell()
 };
 R.leave=function(){ // everybody has decided
  const G=this.G,s=G.phase;
  if(s==='witch'){W.fresh(G);return this.enter('pick')}
  if(s==='pick'){G.ps.forEach(W.reveal);return this.enter('brew')}
  if(s==='brew'){W.settle(G);if(G.win.length)return this.enter('result');W.pass(G);return this.enter('pick')}
 };
 /* a game that was loaded again: a CPU may have been thinking when it was saved, and earlier versions had more questions than these */
 R.renew=function(){
  const G=this.G;if(!G)return;G.party??=party();const s=G.phase,go=name=>{G.phase=name;this.step++;this.todo=all(G);this.before={}};
  this.seats.forEach((x,i)=>{if(x.id===undefined)x.id=i;if(G.ps[i].id===undefined)G.ps[i].id=x.id});
  if(s==='force')go('pick');else if(s==='dare'){G.ps.forEach(p=>{p.extra=false;W.reveal(p)});go('brew')}else if(s==='arc')go('brew');else if(s==='result'&&!G.win.length){W.pass(G);go('pick')}
  const step=this.step;for(const i of this.todo.slice())if(this.step===step&&this.absent(i))this.stand(i,true)
 };
 R.ok=function(i,quiet){this.todo=this.todo.filter(x=>x!==i);if(!this.todo.length)return this.leave();if(!quiet)this.tell()};
 R.force=function(i){const p=this.G.ps[i];if(p.k===6&&p.forced<0)W.force(this.G,i,this.opt.ask('force',i,{},this.G))};
 /* a CPU, or a CPU standing in for somebody whose connection is gone */
 R.stand=function(i,quiet){
  const G=this.G,p=G.ps[i],s=G.phase,ask=(w,o)=>this.opt.ask(w,i,o||{},G),step=this.step;if(!this.seats[i].cpu&&s!=='pick')this.before[i]=copy(p);
  if(s==='witch')W.setup(p,ask('witch'));
  else if(s==='brew'){
   if(p.brewer||sum(p.pending)){this.opt.doArcana(p,ask('arc'));spent(p)}
   this.opt.doBrew(p,ask('brew'));W.collect(p);if(p.k===7&&p.pot.every(Boolean))W.power(p,4,ask('gift'))
  }
  else if(s==='pick'){
   this.force(i);
   let later=false;const still=()=>this.step===step&&this.todo.includes(i)&&this.absent(i),put=a=>{
    if(!still())return;
    if(a.redraw){W.redraw(G,p);const b=ask('pick',{noRedraw:true});if(b.then){later=true;b.then(put);return}return put(b)}
    if(a.random){p.random=true;const j=Math.floor(Math.random()*p.hand.length),f=a.order&&a.order.find(x=>x>>1===p.hand[j].id);W.selectCard(p,j,!!(f&1));W.power(p,0,ask('dare'))}
    else W.selectCard(p,Math.max(0,p.hand.findIndex(c=>c.id===a.id)),a.flip);
    this.ok(i,later?false:quiet)
   };
   const a=ask('pick');if(a.then){later=true;a.then(put);return}return put(a)
  }
  return this.ok(i,quiet)
 };
 /* a decision from a person. step says which question it answers: a late or repeated answer changes nothing */
 R.act=function(i,step,a){
  if(step!==this.step||!a||typeof a!=='object')return false;if(a.back)return this.back(i);if(!this.todo.includes(i))return false;
  const G=this.G,p=G.ps[i],s=G.phase,log=Array.isArray(a.log)?a.log:[];if(s!=='pick')this.before[i]=copy(p);
  if(s==='witch'){W.setup(p,p.choice.includes(a.k)?a.k:p.choice[0])}
  else if(s==='pick'){
   if(p.k===6&&p.forced<0){if(!(a.t>=0&&a.t<5))return false;W.force(G,i,a.t);this.tell();return true} // the others see it at once
   if(a.redraw){if(p.k||p.spent)return false;W.redraw(G,p);this.tell();return true}
   const j=p.hand.findIndex(c=>c.u===a.u);if(j<0)return false;if(a.random&&p.k===12)p.random=true;W.selectCard(p,j,!!a.flip);
   if(p.random){p.extra=true;replay(p,log.filter(isArc),i);spent(p)}
  }
  else if(s==='brew'){replay(p,log.filter(isArc),i);spent(p);replay(p,log.filter(isUse),i);W.collect(p);if(p.k===7&&p.pot.every(Boolean)&&a.gift>=0&&a.gift<5)W.power(p,4,a.gift)}
  else return false;
  this.ok(i);return true
 };
 /* Whoever has decided may still think again, as long as somebody else is deciding: the recipe goes back from the table into the hand, a
    turn begins anew. A recipe drawn at random stays where it is, or one could go on drawing until it fits. */
 R.back=function(i){
  const G=this.G,p=G&&G.ps[i],x=this.before[i];if(!G||!this.todo.length||this.todo.includes(i)||this.absent(i))return false;
  if(G.phase==='pick'){if(p.random||!W.takeBack(p))return false} // not the whole player: a neighbour's three ingredients may have scored meanwhile
  else if(['witch','brew'].includes(G.phase)&&x){G.ps[i]={...copy(x),name:p.name,who:p.who,cpu:p.cpu};delete this.before[i]}else return false;
  this.todo=this.todo.concat(i).sort((a,b)=>a-b);this.tell();return true
 };
 R.away=function(i,v){ // the connection to a seat is gone, or back
  if(this.seats[i].away===!!v)return;this.seats[i].away=!!v;
  if(v&&this.G&&this.todo.includes(i))return this.stand(i);
  this.tell()
 };
 /* somebody takes over the seat of a CPU, or a seat whose owner is gone */
 R.seat=function(i,s){const x=this.seats[i],p=this.G&&this.G.ps[i];Object.assign(x,{name:s.name,cid:s.cid,cpu:false,away:false});delete this.before[i];if(p){p.name=s.name;p.cpu=false}this.tell()};

 /* ---- what seat i may see: its own hand, and of the others only cards it has held itself; what lies face down stays hidden, and so does
    which of the known cards that is: the others' hands come in an order of their own */
 R.view=function(i){
  const G=this.G,dark=DARK.includes(G.phase),knows=c=>c.seen>>i&1?card(c):0,mix=l=>l.map(knows).sort((a,b)=>(b?b[1]:0)-(a?a[1]:0));
  return {no:this.no,step:this.step,games:this.games,todo:this.todo.slice(),me:i,boss:Math.max(0,this.seats.findIndex(s=>s.cid&&s.cid===this.opt.host)),on:this.seats.map(s=>s.cpu?2:s.away?1:0),
   g:{n:G.n,party:G.party&&{id:G.party.id,used:{[i]:copy(G.party.used[i]||{})}},series:G.series&&copy(G.series),advanced:G.advanced,round:G.round,level:G.level,field:G.field,next:G.next,phase:G.phase,ranking:G.ranking&&copy(G.ranking),win:G.win||[],ship:G.phase==='result'?G.ship:null,last:G.phase==='pick'&&G.last||null,gone:G.discard.filter(c=>c.seen>>i&1).map(card),
    ps:G.ps.map((p,j)=>{const {hand,cards,picked,log,choice,...rest}=p,mine=i===j;return {...rest,cards:cards.map(card),hand:mine?hand.map(card):mix(dark&&picked?hand.concat(picked):hand),picked:picked&&(mine||!dark)?card(picked):null,choice:mine?choice:[]}})}}
 };
 // Build a public view directly. Never serialize a hand, deck, card identity,
 // private choice, seat ID, unrevealed recipe or the other players' seen bits.
 R.spectate=function(){
  const G=this.G,draft=G.phase==='witch';
  const shipment=G.phase==='result'?G.ship:G.last?.ship;
  return {round:G.round,phase:G.phase,party:G.party&&{id:G.party.id},games:this.games,no:this.no,win:(G.win||[]).slice(),
   series:G.series&&{number:G.series.number,goal:G.series.goal,wins:G.series.wins.slice()},
   ps:G.ps.map((p,i)=>({
    name:p.name,who:p.who,cpu:this.seats[i].cpu,away:this.seats[i].away,ready:!this.todo.includes(i),
    redrawn:p.k===0&&!!p.spent,score:sum(p.circle),forceGain:p.forceGain||0,pourGain:shipment?sum(shipment[i].overflow):0,stock:draft?null:p.s.slice(),pot:draft?null:p.pot.slice(),
    cards:draft?[]:p.cards.map(c=>[c.id,0,(c.flip?1:0)|(c.used?2:0),0])
   }))}
 };
 /* cards travel as numbers: id, own number, turned / used, who has seen it */
 const card=c=>[c.id,c.u||0,(c.flip?1:0)|(c.used?2:0),c.seen||0];
 function uncard(x){
  if(!x)return {id:0,a:'',b:'',marks:[0,0,0],seen:0};
  let c=x[0]>0?copy(W.deck[x[0]-1]):W.parse(W.powers[-x[0]][3],x[0]);if(x[2]&1)c=W.rotate(c);c.used=!!(x[2]&2);if(x[0]>0)c.u=x[1];c.seen=x[3];return c
 }
 function open(v){ // a view as it came over the line -> a game object that the page can show
  const g=copy(v.g);g.h=1;g.i=v.me;g.draw=[];g.discard=g.gone.map(uncard);g.refill=0;
  g.ps.forEach(p=>{p.cards=p.cards.map(uncard);p.hand=p.hand.map(uncard);p.picked=p.picked?uncard(p.picked):null});return g
 }
 return {Room,party,arcana,replay,keyOf,open,card,uncard,DARK}
});
