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

 /* ---- the room. opt = {seats:[{name,who,cpu,cid}], advanced, level, ask(what,seat,options,game), changed(room)} */
 function Room(opt){
  this.opt=opt;this.goal=W.seriesGoal(opt.saved?.goal??opt.goal);this.no=0;this.step=0;this.todo=[];this.games=0;
  if(opt.saved){const o=opt.saved;Object.assign(this,{G:o.G,no:o.no,step:o.step,todo:o.todo,seats:o.seats,advanced:o.advanced,level:o.level,games:o.games})}
  else{this.seats=opt.seats.map(s=>({name:s.name,who:s.who,cpu:!!s.cpu,cid:s.cid||null,away:false}));this.advanced=!!opt.advanced;this.level=opt.level||2;this.G=null}
 }
 const R=Room.prototype;
 R.save=function(){return copy({goal:this.goal,G:this.G,no:this.no,step:this.step,todo:this.todo,seats:this.seats,advanced:this.advanced,level:this.level,games:this.games})};
 R.start=function(){
  const n=this.seats.length,G=this.G=W.create(n,n,this.advanced,this.goal,this.G);G.level=this.level;this.games++;
  G.ps.forEach((p,i)=>{const s=this.seats[i];p.name=s.name;p.who=s.who;p.cpu=s.cpu});
  if(this.advanced)return this.enter('witch');W.fresh(G);return this.enter('force')
 };
 R.absent=function(i){return this.seats[i].cpu||this.seats[i].away};
 R.tell=function(){this.no++;this.opt.changed&&this.opt.changed(this)};
 R.enter=function(name){
  const G=this.G;G.phase=name;this.step++;
  this.todo=G.ps.map((p,i)=>i).filter(i=>{const p=G.ps[i];return name==='force'?p.k===6:name==='dare'?p.random:name==='arc'?p.extra||p.brewer||sum(p.pending):name==='result'?!this.absent(i)&&!G.win.length:true});
  if(name==='dare')this.todo.forEach(i=>{G.ps[i].extra=true});
  if(!this.todo.length&&name!=='result')return this.leave();
  const step=this.step;for(const i of this.todo.slice())if(this.step===step&&this.absent(i))this.stand(i,true);
  if(this.step===step)this.tell()
 };
 R.leave=function(){ // everybody has decided
  const G=this.G,s=G.phase;
  if(s==='witch'){W.fresh(G);return this.enter('force')}
  if(s==='force')return this.enter('pick');
  if(s==='pick')return this.enter('dare');
  if(s==='dare'){G.ps.forEach(W.reveal);return this.enter('arc')}
  if(s==='arc')return this.enter('brew');
  if(s==='brew'){W.settle(G);return this.enter('result')}
  if(s==='result'){if(G.win.length)return;W.pass(G);return this.enter('force')}
 };
 R.ok=function(i,quiet){this.todo=this.todo.filter(x=>x!==i);if(!this.todo.length)return this.leave();if(!quiet)this.tell()};
 /* a CPU, or a CPU standing in for somebody whose connection is gone */
 R.stand=function(i,quiet){
  const G=this.G,p=G.ps[i],s=G.phase,ask=(w,o)=>this.opt.ask(w,i,o||{},G),step=this.step;
  if(s==='witch')W.setup(p,ask('witch'));
  else if(s==='force')W.force(G,i,ask('force'));
  else if(s==='dare'){W.power(p,0,ask('dare'));p.extra=false}
  else if(s==='arc'){this.opt.doArcana(p,ask('arc'));p.pending=[0,0,0];p.raven=0;p.extra=false;p.brewer=0}
  else if(s==='brew'){this.opt.doBrew(p,ask('brew'));W.collect(p);if(p.k===7&&p.pot.every(Boolean))W.power(p,4,ask('gift'))}
  else if(s==='pick'){
   let later=false;const still=()=>this.step===step&&this.todo.includes(i),put=a=>{
    if(!still())return;
    if(a.redraw){W.redraw(G,p);const b=ask('pick',{noRedraw:true});if(b.then){later=true;b.then(put);return}return put(b)}
    if(a.random){p.random=true;const j=Math.floor(Math.random()*p.hand.length),f=a.order&&a.order.find(x=>x>>1===p.hand[j].id);W.selectCard(p,j,!!(f&1))}
    else W.selectCard(p,Math.max(0,p.hand.findIndex(c=>c.id===a.id)),a.flip);
    this.ok(i,later?false:quiet)
   };
   const a=ask('pick');if(a.then){later=true;a.then(put);return}return put(a)
  }
  return this.ok(i,quiet)
 };
 /* a decision from a person. step says which question it answers: a late or repeated answer changes nothing */
 R.act=function(i,step,a){
  if(step!==this.step||!this.todo.includes(i)||!a||typeof a!=='object')return false;
  const G=this.G,p=G.ps[i],s=G.phase;
  if(s==='witch'){W.setup(p,p.choice.includes(a.k)?a.k:p.choice[0])}
  else if(s==='force')W.force(G,i,a.t>=0&&a.t<5?a.t:0);
  else if(s==='pick'){
   if(a.redraw){if(p.k||p.spent)return false;W.redraw(G,p);this.tell();return true}
   const j=p.hand.findIndex(c=>c.u===a.u);if(j<0)return false;if(a.random&&p.k===12)p.random=true;W.selectCard(p,j,!!a.flip)
  }
  else if(s==='dare'||s==='arc'){replay(p,(a.log||[]).filter(e=>e&&(e.a==='arc'||e.a==='extra')),i);p.pending=[0,0,0];p.raven=0;p.extra=false;p.brewer=0}
  else if(s==='brew'){replay(p,(a.log||[]).filter(e=>e&&(e.a==='use'||e.a==='book')),i);W.collect(p);if(p.k===7&&p.pot.every(Boolean)&&a.gift>=0&&a.gift<5)W.power(p,4,a.gift)}
  else if(s!=='result')return false;
  this.ok(i);return true
 };
 R.away=function(i,v){ // the connection to a seat is gone, or back
  if(this.seats[i].away===!!v)return;this.seats[i].away=!!v;
  if(!this.G||this.G.win&&this.G.win.length)return this.tell();
  if(v&&this.todo.includes(i)){if(this.G.phase==='result')return this.ok(i);return this.stand(i)}
  this.tell()
 };
 /* somebody takes over the seat of a CPU, or a seat whose owner is gone */
 R.seat=function(i,s){const x=this.seats[i],p=this.G&&this.G.ps[i];Object.assign(x,{name:s.name,cid:s.cid,cpu:false,away:false});if(p){p.name=s.name;p.cpu=false}this.tell()};

 /* ---- what seat i may see: its own hand, and of the others only cards it has held itself; what lies face down stays hidden */
 R.view=function(i){
  const G=this.G,dark=DARK.includes(G.phase),knows=c=>c.seen>>i&1?card(c):0;
  return {no:this.no,step:this.step,games:this.games,todo:this.todo.slice(),me:i,on:this.seats.map(s=>s.cpu?2:s.away?1:0),
   g:{n:G.n,series:G.series&&copy(G.series),advanced:G.advanced,round:G.round,level:G.level,phase:G.phase,win:G.win||[],ship:G.phase==='result'?G.ship:null,gone:G.discard.filter(c=>c.seen>>i&1).map(card),
    ps:G.ps.map((p,j)=>{const {hand,cards,picked,log,choice,...rest}=p,mine=i===j;return {...rest,cards:cards.map(card),hand:hand.map(c=>mine?card(c):knows(c)).concat(!mine&&dark&&picked?[knows(picked)]:[]),picked:picked&&(mine||!dark)?card(picked):null,choice:mine?choice:[]}})}}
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
 return {Room,arcana,replay,keyOf,open,card,uncard,DARK}
});
