/* ワーリング・ウィッチクラフト — the CPU players, and the outlook the page shows about the neighbours.
   Everything here is decided from a view: what a person in that seat could know. That is every workbench, circle,
   recipe on the table and arcana count, the own hand, and the cards that seat has held before passing them on.
   It never looks at a hidden hand.

     1 弱い    often picks a recipe at random, brews without a plan and forgets some
     2 普通    picks the recipe that looks best right now and brews one step at a time
     3 強い    works out the best way to chain all recipes, for every card it could play
     4 超強い  also reckons with what both neighbours will do this round and what the left one gets from its hand
     5 最強    also plays the rest of the game out many times on imagined hands and takes what wins most

   Amounts of the five ingredients are packed into one number, 6 bits each (5 for the amount, 1 as a guard bit). */
(function(root,factory){
 const W=root&&root.WW?root.WW:(typeof require==='function'?require('./engine.js'):null),api=factory(W);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WWAI=api
})(typeof globalThis!=='undefined'?globalThis:this,function(W){
'use strict';
const LEVELS=['','弱い','普通','強い','超強い','最強'];
const CAP=W.cap,GUARD=0x20820820,SH=[0,6,12,18,24],FIELD=[31,31<<6,31<<12,31<<18,31<<24];
const pack=v=>v[0]|v[1]<<6|v[2]<<12|v[3]<<18|v[4]<<24,at=(x,i)=>x>>>SH[i]&31,open=x=>[at(x,0),at(x,1),at(x,2),at(x,3),at(x,4)];

/* ---------------------------------------------------------------- recipe faces
   face number = card number * 2 + (turned ? 1 : 0); a witch's own recipe k is 122 + k * 2 (+1 when turned). */
const FACES=[];
function face(card){
 // '*' outputs stay open ("wild") and are settled at the end, when it is clear what hurts most
 const wild=card.b.split('*').length-1,b=card.b.replace(/\*/g,'');
 return {ins:Int32Array.from(W.expand(card.a),pack),outs:Int32Array.from(W.expand(b),pack),wild,marks:card.marks,blank:W.blank(card),
  size:card.a.length,make:card.b.length,rev:card.rev}
}
for(const c of W.deck){FACES[c.id*2]=face(c);FACES[c.id*2+1]=face(W.rotate(c))}
W.powers.forEach((p,k)=>{if(p[3]){const c=W.parse(p[3],-k);FACES[122+k*2]=face(c);FACES[123+k*2]=face(W.rotate(c))}});
const faceOf=c=>(c.id<0?122-c.id*2:c.id*2)+(c.flip?1:0);

/* ---------------------------------------------------------------- what a position is worth
   After a round, a position is judged by tables learned from games the CPUs played against each other: how many of each
   ingredient lie on the own bench and on the right neighbour's, whether the recipes in play can use them, how far both
   circles are, the arcana icons and the recipes in play. One set of tables per number of players and round.
     a own bench [kind*10+amount]   an per ingredient the own recipes can use   c own circle 0-4, 5 = reached five
     b right bench                  bn per ingredient the right recipes can use l left neighbour's circle
     o odd icon counts              k recipes in play, by face number */
const TYPES5=[0,1,2,3,4];
function plainModel(){
 const a=new Float64Array(50),b=new Float64Array(50);
 for(const i of TYPES5)for(let s=0;s<=CAP[i];s++){a[i*10+s]=(i<2?.14:.08)*Math.min(s,i<1?1:i<2?2:4)-.45*(s/CAP[i])**2;b[i*10+s]=.4*(s/CAP[i])**2}
 return {a,b,an:[.02,.02,.02,.02,.02],bn:[0,0,0,0,0],c:[0,.9,1.9,3,4.2,9],l:[0,-.6,-1.3,-2,-2.8,-7],o:[.16,.05,.09],k:new Float64Array(140)}
}
const PLAIN=plainModel();

/* ---------------------------------------------------------------- finding the best chain of recipes */
const MAX=6144,qT=new Int32Array(MAX),qP=new Int32Array(MAX),qU=new Int32Array(MAX),qLow=new Int32Array(MAX),qPrev=new Int16Array(MAX),qMove=new Int32Array(MAX);
const HB=14,HN=1<<HB,hKey=new Int32Array(HN),hKey2=new Int32Array(HN),hGen=new Int32Array(HN);let gen=0;
const F=new Float64Array(5*10*32),fS=new Int32Array(5),fV=new Int32Array(5);let moves=null;
const over=(i,v,q)=>{const x=v+q[i]-CAP[i];return x>0?x:0};

/* c, one decision: s own bench, faces recipes in play (used = bit mask of spent ones), out made so far, pot, book bit mask of
   endless kinds, q the bench it is poured on, inc what the left neighbour is expected to pour, won / wonL circles,
   free moves potion, raven, brewer, trades (witch 7), needs own and right recipe needs, m the tables above,
   bench: ingredients only from the own bench, nothing that another recipe has made */
const needMemo=new Map();
function needOf(face){let n=needMemo.get(face);if(!n){const f=FACES[face];n=[0,0,0,0,0];for(const x of f.ins)for(const i of TYPES5)n[i]+=at(x,i)/f.ins.length;needMemo.set(face,n)}return n}
function needs(faces,dead){const n=[0,0,0,0,0];for(let j=0;j<faces.length;j++)if(!(dead&&!j)){const x=needOf(faces[j]);n[0]+=x[0];n[1]+=x[1];n[2]+=x[2];n[3]+=x[3];n[4]+=x[4]}return n}
let slope=0;const own=new Float64Array(10);
function table(c){
 const m=c.m,inc=c.inc,mine=needs(c.faces,c.dead),his=c.needQ;
 slope=(m.c[Math.min(5,c.won+2)]-m.c[c.won])/2;
 const back=c.wonL<5?(m.l[Math.min(5,c.wonL+2)]-m.l[c.wonL])/2:0;
 for(let i=0;i<5;i++){
  const cap=CAP[i],q=c.q[i],t=i*10,more=inc?inc[i]:0;
  for(let s=0;s<=cap;s++){
   const y=s+more,g=y<cap?y:cap,w=g|0,r=g-w;
   own[s]=m.a[t+w]+(r?(m.a[t+w+1]-m.a[t+w])*r:0)+m.an[i]*(g<mine[i]?g:mine[i])+(y>cap?(y-cap)*back:0)
  }
  for(let v=0;v<32;v++){
   const x=q+v,f=x<cap?x:cap,b=m.b[t+f]+m.bn[i]*(f<his[i]?f:his[i])+(x>cap?(x-cap)*slope:0);
   for(let s=0;s<=cap;s++)F[(t+s)*32+v]=own[s]+b
  }
 }
}
function finish(c,T,P,low,wild){
 // split the total of each kind into "left on the bench" and "goes into the cauldron", then use the free moves
 let sum=0;
 for(let i=0;i<5;i++){
  const t=at(T,i),free=c.book>>i&1,s0=c.s[i];let lo=s0,hi=s0;
  if(!free){const used=s0+c.out[i]+at(P,i)-t;hi=s0-at(low,i);lo=c.bench?hi:s0-Math.min(s0,used)}
  let best=-1e9,bs=hi;const base=i*10,pot=c.pot[i]+t;
  for(let s=hi;s>=lo;s--){const v=pot-s,x=F[(base+s)*32+(v>31?31:v)];if(x>best){best=x;bs=s}}
  fS[i]=bs;fV[i]=pot-bs;sum+=best
 }
 for(let n=wild+c.potion;n>0;n--){
  let best=-1e9,bi=0;for(let i=0;i<5;i++){const b=(i*10+fS[i])*32,v=Math.min(30,fV[i]),x=F[b+v+1]-F[b+v];if(x>best){best=x;bi=i}}
  fV[bi]++;sum+=best;if(moves)moves.any.push(bi)
 }
 for(let n=c.brewer;n>0;n--){
  let best=0,bi=-1;for(let i=0;i<5;i++)if(fS[i]>0){const v=Math.min(30,fV[i]),x=F[(i*10+fS[i]-1)*32+v+1]-F[(i*10+fS[i])*32+v];if(x>best){best=x;bi=i}}
  if(bi<0)break;fS[bi]--;fV[bi]++;sum+=best;if(moves)moves.brewer.push(bi)
 }
 for(let n=c.raven;n>0;n--){
  let best=0,bi=-1;for(let i=0;i<5;i++)if(fS[i]>0){const v=Math.min(31,fV[i]),x=F[(i*10+fS[i]-1)*32+v]-F[(i*10+fS[i])*32+v];if(x>best){best=x;bi=i}}
  if(bi<0)break;fS[bi]--;sum+=best;if(moves)moves.raven.push(bi)
 }
 let pts=0,lost=0;for(let i=0;i<5;i++)pts+=over(i,fV[i],c.q);
 sum-=pts*slope;if(c.trades&&fV[0]&&fV[1]&&fV[2]&&fV[3]&&fV[4])pts++;
 sum+=c.m.c[c.won+pts>5?5:c.won+pts];if(c.won+pts>5)sum+=.25*(c.won+pts-5);
 if(c.inc&&c.wonL<5){for(let i=0;i<5;i++)lost+=over(i,fS[i],c.inc);if(c.wonL+lost>=5)sum+=c.m.l[5]-c.m.l[c.wonL]-lost*(c.m.l[Math.min(5,c.wonL+2)]-c.m.l[c.wonL])/2}
 return sum
}
/* Breadth first over "which recipes, with which either/or choices": the order inside a set only matters for how much must
   come from the bench, which `low` keeps track of. Returns the best state and leaves the queue for replay(). */
function search(c,limit){
 gen++;
 const n=c.faces.length,s0=pack(c.s),out0=pack(c.out);
 qT[0]=s0+out0;qP[0]=0;qU[0]=c.used;qLow[0]=0;qPrev[0]=-1;qMove[0]=0;
 let tail=1,bestAt=0,best=-1e9;const lim=Math.min(limit||MAX,MAX);
 let clear=-1;for(let i=0;i<5;i++)if(c.book>>i&1)clear&=~FIELD[i];
 for(let h=0;h<tail;h++){
  const T=qT[h],U=qU[h],P=qP[h],L=qLow[h],B=c.bench?T-out0-P:T; // B: what the ingredients may be taken from
  let wild=0;for(let j=0;j<n;j++)if((U&~c.used)>>j&1)wild+=FACES[c.faces[j]].wild;
  const v=finish(c,T,P,L,wild);if(v>best){best=v;bestAt=h}
  if(tail>=lim)continue;
  for(let j=0;j<n;j++){
   if(U>>j&1)continue;const f=FACES[c.faces[j]];if(f.blank)continue;
   for(let a=0;a<f.ins.length;a++){
    const need=f.ins[a]&clear;if((((B|GUARD)-need)&GUARD)!==GUARD)continue;
    const left=T-need,rest=B-need;let low=0;
    for(let i=0;i<5;i++){const m=Math.max(at(L,i),clear&FIELD[i]?c.s[i]-at(rest,i):0);low|=m<<SH[i]}
    for(let b=0;b<f.outs.length;b++){
     const o=f.outs[b],nT=left+o,nU=U|1<<j;if(nT&GUARD)continue;
     let k=(Math.imul(nT,0x9E3779B1)^Math.imul(nU+77,0x85EBCA6B)^Math.imul(low,0xC2B2AE35))>>>(32-HB),dup=false;const k2=nU*31+low|0;
     while(hGen[k]===gen){if(hKey[k]===nT&&hKey2[k]===k2){dup=true;break}k=k+1&HN-1}
     if(dup)continue;hGen[k]=gen;hKey[k]=nT;hKey2[k]=k2;
     if(tail>=lim){a=99;break}
     qT[tail]=nT;qP[tail]=P+o;qU[tail]=nU;qLow[tail]=low;qPrev[tail]=h;qMove[tail]=j|a<<5|b<<11;tail++
    }
   }
  }
 }
 c.at=bestAt;c.value=best;c.size=tail;return best
}
function wildOf(c,h){let w=0;for(let j=0;j<c.faces.length;j++)if((qU[h]&~c.used)>>j&1)w+=FACES[c.faces[j]].wild;return w}
/* the free moves (potion, brewer, raven) that go with the best state */
function freeMoves(c){
 moves={any:[],brewer:[],raven:[]};finish(c,qT[c.at],qP[c.at],qLow[c.at],wildOf(c,c.at));const m=moves;moves=null;
 m.potion=m.any.slice(0,c.potion);return m
}
/* Turns the best state into steps the rules engine takes: {j card index, s, out, stock, gain}. Free moves are done by then. */
function steps(c){
 const h=c.at;moves={any:[],brewer:[],raven:[]};finish(c,qT[h],qP[h],qLow[h],wildOf(c,h));const wilds=moves.any;moves=null;
 const quota=c.s.map((n,i)=>n-fS[i]),s=c.s.slice(),path=[],list=[];let out=c.out.slice();
 for(let k=h;qPrev[k]>=0;k=qPrev[k])path.push(qMove[k]);
 for(const m of path.reverse()){
  const j=m&31,f=FACES[c.faces[j]],need=open(f.ins[m>>5&63]),gain=open(f.outs[m>>11]),stock=[0,0,0,0,0];
  for(let i=0;i<5;i++){
   if(c.book>>i&1){stock[i]=need[i];continue}
   const a=Math.min(need[i],quota[i]);quota[i]-=a;s[i]-=a;out[i]-=need[i]-a
  }
  for(let w=0;w<f.wild;w++)gain[wilds.pop()]++;
  list.push({j,s:s.slice(),out:out.slice(),stock,gain});out=W.add(out,gain)
 }
 return list
}

/* ---------------------------------------------------------------- a light copy of the table, for playing ahead
   player: k witch, s bench, won / kinds (bit mask) of the circle, odd icon bits, cards face numbers on the table,
   dead own recipe already spent, hand card numbers */
const deckIds=Array.from({length:60},(_,i)=>i+1);
let rnd=Math.random;
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=rnd()*(i+1)|0,t=a[i];a[i]=a[j];a[j]=t}return a}
function newSim(n,witches,bench){
 const S={n,bench:!!bench,round:1,deck:shuffle(deckIds.slice()),ps:[]};
 for(let i=0;i<n;i++){const k=witches?witches[i]:0;S.ps.push({k,s:Array.from(W.powers[k][1],Number),won:0,kinds:0,odd:k===3?4:0,cards:W.powers[k][3]?[122+k*2]:[],dead:false,hand:[]})}
 return S
}
const cloneSim=S=>({n:S.n,bench:S.bench,round:S.round,deck:S.deck.slice(),ps:S.ps.map(p=>({k:p.k,s:p.s.slice(),won:p.won,kinds:p.kinds,odd:p.odd,cards:p.cards.slice(),dead:p.dead,hand:p.hand.slice()}))});
const C0=[0,0,0,0,0];
/* see: what each seat will probably hold back (s) and send (v) this round, or null when this CPU does not think about it */
function context(S,i,st,see){
 const a=(i+1)%S.n,b=(i+S.n-1)%S.n,p=S.ps[i],q=S.ps[a],l=S.ps[b];
 return {s:p.s,faces:p.cards,used:p.dead?1:0,dead:p.dead,out:C0,pot:C0,book:0,q:see&&st.look?see[a].s:q.s,needQ:needs(q.cards,q.dead),inc:see&&st.look?see[b].v:null,won:p.won,wonL:l.won,potion:0,raven:0,brewer:0,trades:p.k===7,bench:S.bench,m:st.m(S.n,S.round,S.bench)}
}
/* which ingredient would help most when it is free this round: the one the recipes ask for beyond what is there */
function bookKind(c){
 let best=-1,bi=2;
 for(let i=0;i<5;i++){let need=0;for(let j=0;j<c.faces.length;j++)if(!(c.used>>j&1)){const f=FACES[c.faces[j]];for(let a=0;a<f.ins.length;a++)need+=at(f.ins[a],i)/f.ins.length}
  const x=Math.min(need,Math.max(0,need-c.s[i]+1.5))*(i<2?1.5:1)+need*.1;if(x>best){best=x;bi=i}}
 return bi
}
/* value of playing face f now: the best round it allows, and what it leaves for later */
function tryFace(c,p,f,limit,deepBook){
 const m=FACES[f].marks;let after=0;
 const hit=a=>{const was=p.odd>>a&1,t=was+m[a];after|=(t&1)<<a;return t>>1};
 c.potion=hit(0);c.raven=hit(1)*2;const book=hit(2);c.brewer=p.k===10?m[0]:0;
 c.faces=p.cards.concat(f);c.book=0;table(c);let v;
 if(book){
  if(deepBook){v=-1e9;for(let i=0;i<5;i++){c.book=1<<i;const x=search(c,limit);if(x>v)v=x}}
  else {c.book=1<<bookKind(c);v=search(c,limit)}
 }else v=search(c,limit);
 for(let a=0;a<3;a++)if(after>>a&1)v+=c.m.o[a];
 return v+c.m.k[f]
}
const FLIP=Array.from({length:61},(_,i)=>i&&W.deck[i-1].rev);
/* every seat has a style: {m(players, round) its tables, limit states per search, deep try every spellbook choice, noise, wild chance of a random move} */
function pickFace(S,i,st,see){
 const p=S.ps[i];
 if(st.wild&&rnd()<st.wild){const id=p.hand[rnd()*p.hand.length|0];return id*2+((FLIP[id]||p.k===8)&&!FACES[id*2].blank&&rnd()<.5?1:0)}
 const c=context(S,i,st,see);let best=-1e9,bf=0;
 for(const id of p.hand)for(let t=0;t<2;t++){
  if(t&&!(FLIP[id]||p.k===8))break;const f=id*2+t;if(t&&FACES[f].blank)break;
  let v=tryFace(c,p,f,st.limit,st.deep);if(st.noise)v+=(rnd()+rnd()-1)*st.noise;
  if(v>best){best=v;bf=f}
 }
 return bf
}
/* a quick guess of what seat i does with the recipes in play (plus face f, once it is on the table) */
function guess(S,i,f,st){
 const p=S.ps[i],c=context(S,i,st,null);
 if(f){const m=FACES[f].marks,hit=a=>(p.odd>>a&1)+m[a]>>1;c.potion=hit(0);c.raven=hit(1)*2;c.brewer=p.k===10?m[0]:0;c.faces=p.cards.concat(f);if(hit(2))c.book=1<<bookKind(c)}
 table(c);search(c,st.limit);const h=c.at;finish(c,qT[h],qP[h],qLow[h],wildOf(c,h));return {s:Array.from(fS),v:Array.from(fV)}
}
/* the arcana and the brew of one seat, straight to the end result: bench left and cauldron filled */
const pots=[0,1,2,3,4].map(()=>[0,0,0,0,0]);
function resolve(S,i,f,st,see){
 const p=S.ps[i],q=S.ps[(i+1)%S.n],c=context(S,i,st,see),m=FACES[f].marks;let odd=0;
 const hit=a=>{const t=(p.odd>>a&1)+m[a];odd|=(t&1)<<a;return t>>1};
 c.potion=hit(0);c.raven=hit(1)*2;const book=hit(2);c.brewer=p.k===10?m[0]:0;c.faces=p.cards.concat(f);table(c);
 if(book)c.book=1<<bookKind(c);
 search(c,st.limit);if(st.wild&&rnd()<st.wild)c.at=rnd()*c.size|0;const h=c.at,used=qU[h];finish(c,qT[h],qP[h],qLow[h],wildOf(c,h));
 for(let j=0;j<5;j++){p.s[j]=fS[j];pots[i][j]=fV[j]}
 if(c.trades&&fV[0]&&fV[1]&&fV[2]&&fV[3]&&fV[4]){let b=0,bx=-9;for(let j=0;j<5;j++){const x=CAP[j]-q.s[j]-fV[j];if(x>bx){bx=x;b=j}}pots[i][b]--;p.won++;p.kinds|=1<<b}
 p.cards=c.faces;p.odd=odd;if(p.k===2&&used&1&&!p.dead)p.dead=true
}
function spill(S,i,v){ // pour v on seat i; what does not fit goes to the seat before it
 const p=S.ps[i],o=S.ps[(i+S.n-1)%S.n];
 for(let j=0;j<5;j++){const x=p.s[j]+v[j]-CAP[j];if(x>0){p.s[j]=CAP[j];o.won+=x;o.kinds|=1<<j}else p.s[j]+=v[j]}
}
const bits=x=>{let n=0;for(;x;x&=x-1)n++;return n},left=p=>p.s[0]+p.s[1]+p.s[2]+p.s[3]+p.s[4];
/* one whole round; first = {i, f}: that seat plays face f. Returns null, or the share of the win for each seat. */
function simRound(S,styles,first){
 const n=S.n,ps=S.ps,f=[];
 for(const p of ps){const h=p.k===11?5:4;while(p.hand.length<h)p.hand.push(S.deck.length?S.deck.pop():1+(rnd()*60|0))}
 for(let i=0;i<n;i++)if(ps[i].k===6&&!(first&&first.taken)){let b=2,bx=-9;for(let j=2;j<5;j++){const x=CAP[j]-ps[i].s[j]+rnd();if(x>bx){bx=x;b=j}}const v=[0,0,0,0,0];v[b]=3;spill(S,i,v)}
 const look=styles.some(x=>x.look);let see=look?ps.map((_,i)=>guess(S,i,0,styles[i])):null;
 for(let i=0;i<n;i++){f[i]=first&&first.i===i?first.f:pickFace(S,i,styles[i],see);const h=ps[i].hand,x=h.indexOf(f[i]>>1);if(x>=0)h.splice(x,1)}
 const order=f.map((_,i)=>i).sort((a,b)=>(f[a]>>1)-(f[b]>>1)||a-b);
 if(look)see=ps.map((_,i)=>guess(S,i,f[i],styles[i]));
 for(const i of order){resolve(S,i,f[i],styles[i],see);if(look)see[i]={s:ps[i].s,v:pots[i]}}
 for(let i=0;i<n;i++)spill(S,(i+1)%n,pots[i]);
 let top=0;for(const p of ps)top=Math.max(top,p.won);
 if(top>=5){
  const rank=p=>p.won*1e4+bits(p.kinds)*100-left(p);let b=-1e9,k=0;
  for(const p of ps){const r=rank(p);if(r>b){b=r;k=1}else if(r===b)k++}
  return ps.map(p=>rank(p)===b?1/k:0)
 }
 const h0=ps[0].hand;for(let i=0;i<n;i++){ps[i].hand=i===n-1?h0:ps[i+1].hand;if(ps[i].k===4)ps[i].cards[0]^=1}
 S.round++;return null
}
function simGame(S,styles,first){let r=null;for(let k=0;k<16&&!r;k++){r=simRound(S,styles,first);first=null}return r||S.ps.map(()=>1/S.n)}

/* ---------------------------------------------------------------- the learned judgement
   One logistic model per number of players and round (1, 2, 3, 4+): the chance to win, from every seat's bench, circle, icons and
   recipes. A seat's block: bench 50, usable 5, circle 5, icons 3, recipes 140, witch 13. Blocks: self, right, left, the others. */
const BLOCK=216,roleOf=(n,d)=>d===0?0:d===1?1:d===n-1?2:3,phase=r=>r<4?r-1:3;
const MODELS=[null,null],TABLES=[{},{}]; // [the printed rules, only from the bench]
function useModels(raw,bench=false){ // raw[n] = four weight lists
 MODELS[+bench]=raw;
 for(const n in raw)TABLES[+bench][n]=raw[n].map(w=>{
  const me=1,ri=1+BLOCK,le=+n===2?ri:1+2*BLOCK,cut=(o,k)=>Array.from({length:k},(_,i)=>w[o+i]),c=cut(me+55,5),l=cut(le+55,5);
  for(let i=1;i<5;i++){c[i]=Math.max(c[i],c[i-1]);l[i]=Math.min(l[i],l[i-1])}
  return {a:Float64Array.from(cut(me,50)),an:cut(me+50,5),b:Float64Array.from(cut(ri,50)),bn:cut(ri+50,5),c:[...c,c[4]+6],l:[...l,l[4]-4],o:cut(me+60,3),k:Float64Array.from(cut(me+63,140)),w:cut(me+203,13)}
 })
}
const tableSet=(n,bench)=>TABLES[+!!bench][n]||TABLES[0][n],modelSet=(n,bench)=>MODELS[+!!bench]&&MODELS[+!!bench][n]||MODELS[0]&&MODELS[0][n];
const tablesFor=(n,r,bench)=>{const t=tableSet(n,bench);return t?t[phase(r)]:PLAIN};
/* the file models.js: whole numbers, hundredths. A place left empty there is a nought. */
function loadModels(file){const f=o=>Object.fromEntries(Object.entries(o).map(([n,m])=>[n,m.map(w=>Float64Array.from({length:w.length},(_,i)=>(w[i]||0)/100))])),{bench,...plain}=file;useModels(f(plain));if(bench)useModels(f(bench),true)}
/* the chance that seat i wins from a table where nobody has five yet; round = the round just finished */
function chance(S,i,round){
 const w=modelSet(S.n,S.bench)[phase(round)];let z=w[0];
 for(let d=0;d<S.n;d++){
  const p=S.ps[(i+d)%S.n],role=roleOf(S.n,d),o=1+BLOCK*role,need=needs(p.cards,p.dead);let x=0;
  for(let t=0;t<5;t++){const s=p.s[t];x+=w[o+t*10+s]+w[o+50+t]*(s<need[t]?s:need[t])}
  x+=w[o+55+(p.won>4?4:p.won)];for(let a=0;a<3;a++)if(p.odd>>a&1)x+=w[o+60+a];
  for(let j=0;j<p.cards.length;j++)if(p.cards[j]<122)x+=w[o+63+p.cards[j]];
  x+=w[o+203+p.k];z+=role===3?x/(S.n-3):x
 }
 return 1/(1+Math.exp(-z))
}
/* imagine the hidden hands, play this round out (and `deep` more), judge the result; the same imagined hands for every choice */
function lookahead(S0,i,faces,st,o){
 const sum=new Float64Array(faces.length),cnt=new Float64Array(faces.length),t0=now();let live=faces.map((_,k)=>k),runs=0;
 const styles=Array(S0.n).fill(st);
 while(runs<o.runs&&(runs<12||now()-t0<o.ms)){
  const B=o.deal(S0);
  for(const k of live){const S=cloneSim(B);let r=simRound(S,styles,{i,f:faces[k],taken:true});for(let d=0;d<o.deep&&!r;d++)r=simRound(S,styles);
   sum[k]+=r?r[i]:chance(S,i,S.round-1);cnt[k]++}
  runs++;
  if(live.length>2&&(runs===o.runs>>2||runs===o.runs>>1)){live.sort((a,b)=>sum[b]/cnt[b]-sum[a]/cnt[a]);live=live.slice(0,Math.ceil(live.length/2))}
 }
 return {avg:Array.from(sum,(x,k)=>x/cnt[k]),cnt,runs,live}
}
const now=()=>typeof performance!=='undefined'?performance.now():Date.now();

/* ---------------------------------------------------------------- from the real table to the terms used here */
const HIDDEN=['witch','force','pick','dare'];
/* what seat i may know of game g. Hidden cards become {id:0}; cards that seat has held itself stay readable. */
function mask(g,i){
 const m=W.copy({...g,draw:[],discard:[],ship:null}),dark=HIDDEN.includes(g.phase),blind=c=>c.seen>>i&1?{id:c.id}:{id:0};
 m.gone=g.discard.filter(c=>c.seen>>i&1).map(c=>c.id);
 m.ps.forEach((p,j)=>{if(j===i)return;const o=g.ps[j];p.hand=o.hand.map(blind);if(dark&&o.picked){p.hand.push(blind(o.picked));p.picked=null}});
 return m
}
const bitsOf=(a,f)=>a.reduce((b,x,i)=>f(x)?b|1<<i:b,0);
const toSim=m=>({n:m.n,bench:!!m.ps[0].bench,round:m.round,deck:[],ps:m.ps.map(p=>({k:p.k===2&&p.spent?0:p.k,s:p.s.slice(),won:W.sum(p.circle),kinds:bitsOf(p.circle,x=>x),odd:bitsOf(p.count,x=>x&1),cards:p.cards.map(faceOf),dead:false,hand:p.hand.map(c=>c.id)}))});
function dealer(m){
 const seen=new Set(m.gone);for(const p of m.ps){for(const c of p.cards)seen.add(c.id);for(const c of p.hand)seen.add(c.id);if(p.picked)seen.add(p.picked.id)}
 const pool=deckIds.filter(x=>!seen.has(x));
 return S=>{const B=cloneSim(S),d=shuffle(pool.slice());for(const p of B.ps)for(let j=0;j<p.hand.length;j++)if(!p.hand[j])p.hand[j]=d.pop()||1+(rnd()*60|0);B.deck=d;return B}
}
/* the decision in front of seat i once the recipes are open; see = what the others will keep and send */
function liveContext(m,i,st,see){
 const n=m.n,a=(i+1)%n,b=(i+n-1)%n,p=m.ps[i],q=m.ps[a],l=m.ps[b];
 return {s:p.s,faces:p.cards.map(faceOf),used:bitsOf(p.cards,c=>c.used),dead:false,out:p.out,pot:p.pot,book:bitsOf(p.book,x=>x),q:see?see[a].s:q.s,needQ:needs(q.cards.map(faceOf),false),
  inc:see?see[b].v:null,won:W.sum(p.circle),wonL:W.sum(l.circle),potion:p.pending[0],raven:p.pending[1]*2-(p.raven||0),brewer:p.brewer||0,trades:p.k===7,bench:!!p.bench,m:st.m(n,m.round,!!p.bench)}
}
/* what seat j will most likely keep on its bench and have in its cauldron when it is done */
function expect(m,j,st){
 const p=m.ps[j];if(p.done)return {s:p.s,v:W.add(p.pot,p.out),sure:true};
 const c=liveContext(m,j,st,null);if(p.pending[2])c.book|=1<<bookKind(c);table(c);search(c,st.limit);const h=c.at;finish(c,qT[h],qP[h],qLow[h],wildOf(c,h));
 return {s:Array.from(fS),v:Array.from(fV),sure:false}
}
const seeAll=(m,i,st)=>m.ps.map((_,j)=>j===i?null:expect(m,j,st));
/* The same for the person at the screen, who has seen this opponent play: it asks how that seat would decide, still only from what
   lies on the table. People and the weakest CPU are taken to brew whatever looks good. */
function foresee(g,m,j){
 const p=m.ps[j];if(p.done)return {v:W.add(p.pot,p.out),sure:true};
 const x={...W.copy(p),cards:p.cards.map(c=>({...c}))},t={...m,ps:m.ps.map((y,k)=>k===j?x:y)},lv=g.ps[j].cpu?Math.max(2,g.level||2):2;
 if(W.sum(x.pending)||x.brewer)doArcana(x,decide('arc',t,j,lv));doBrew(x,decide('brew',t,j,lv));return {v:W.add(x.pot,x.out),sure:false}
}
/* for the person at the screen: what comes from the left, and what the right neighbour can use */
function outlook(g,i){
 const m=mask(g,i),n=m.n,a=(i+1)%n,b=(i+n-1)%n,L=foresee(g,m,b),p=m.ps[i],q=m.ps[a],use=[0,0,0,0,0],fix=[0,0,0,0,0];
 for(const c of q.cards){const f=FACES[faceOf(c)];for(let t=0;t<5;t++){let hi=0,lo=99;for(const x of f.ins){hi=Math.max(hi,at(x,t));lo=Math.min(lo,at(x,t))}use[t]+=hi;fix[t]+=lo}}
 return {left:b,right:a,send:L.v,sendSure:L.sure,over:L.v.map((x,t)=>Math.max(0,x+p.s[t]-CAP[t])),room:q.s.map((x,t)=>CAP[t]-x),use,fix}
}

/* ---------------------------------------------------------------- the two simple players: one step at a time, on the bench as it is now */
const all=W.all,one=i=>all.map(t=>+(t===i)),pickOne=a=>a[rnd()*a.length|0];
function best(xs,f){let m=-Infinity,o;for(const x of xs){const a=f(x);if(a>m){m=a;o=x}}return o}
const worthTo=(v,q)=>v.reduce((z,n,i)=>z+n*(.68+2.1/CAP[i]+q.s[i]/CAP[i])+4.1*Math.max(0,n+q.s[i]-CAP[i]),0);
function rate(p,q,v){const room=W.diff(p.s,v.s).reduce((a,n,i)=>a+n*(p.s[i]/CAP[i]-.51),0);return worthTo(W.add(W.add(v.out,v.gain),p.pot),q)-worthTo(W.add(p.out,p.pot),q)+room}
const some=(p,c,k=120)=>{let z=W.plans(p,c);return z.length>k?shuffle(z).slice(0,k):z};
function simplePick(p,q,hand){
 return best(hand.flatMap((c,j)=>(W.canTurn(p,c)?[c,W.rotate(c)]:[c]).map(card=>({card,j}))),({card:c})=>c.marks.reduce((a,n,i)=>a+(n>0?(n+p.count[i]%2>=2?[4,1.4,1.7][i]:.65):0),0)+Math.max(-.6,...some(p,c).map(v=>rate(p,q,v)))+.11*c.b.length+rnd()*.3)
}
function simpleArcana(p,q,wild){
 const o={potion:[],brewer:[],raven:[],book:[]},s=p.s.slice(),pot=p.pot.slice(),hurt=()=>wild?pickOne(all):best(all,i=>worthTo(W.add(pot,one(i)),q));
 for(let j=0;j<p.pending[0];j++){const t=hurt();o.potion.push(t);pot[t]++}
 for(let j=p.brewer||0;j>0&&W.sum(s);j--){const t=wild?pickOne(all.filter(i=>s[i])):best(all.filter(i=>s[i]),i=>worthTo(W.add(pot,one(i)),q));o.brewer.push(t);s[t]--;pot[t]++}
 for(let j=0;j<p.pending[1]*2-(p.raven||0);j++){const t=best(all,i=>s[i]/CAP[i]);if(s[t]/CAP[t]>.56){o.raven.push(t);s[t]--}}
 for(let j=0;j<p.pending[2];j++)o.book.push(wild?pickOne(all):best(all,i=>p.book[i]||o.book.includes(i)?-1:p.cards.reduce((a,c)=>a+Array.from(c.a).filter(ch=>W.options(ch).includes(i)).length,0)/(1+s[i])));
 return o
}
function simpleBrew(p0,q,wild){ // works on a copy, returns steps
 const p=W.copy(p0),list=[],o={scholar:null,steps:list};
 if(p.k===9&&!p.scholar&&!wild){const v=W.plans(p,W.spell)[0],t=all.find(i=>i!==1&&!p.book[i]&&!p.s[i]&&p.cards.some(c=>c.a.includes(W.letters[i])));if(v&&t!=null){o.scholar={v,t};p.s=v.s;p.out=v.out;p.book[t]=1}}
 const cards=p.cards.slice();
 for(let k=0;k<64;k++){
  let a;if(wild){const c=pickOne(cards.filter(c=>!c.used&&W.plans(p,c).length));if(!c||rnd()<.08)break;a={c,v:pickOne(W.plans(p,c))}}
  else{a=best(cards.flatMap(c=>c.used?[]:some(p,c).map(v=>({c,v,x:rate(p,q,v)+rnd()*.05}))),x=>x.x);if(!a||a.x<0)break}
  list.push({j:cards.indexOf(a.c),...a.v});W.use(p,a.c,a.v)
 }
 return o
}

/* ---------------------------------------------------------------- the thinking players */
const STYLE=[null,null,null,
 {m:tablesFor,limit:260,deep:false,noise:.55,wild:0,look:false},
 {m:tablesFor,limit:900,deep:true,noise:.4,crowdNoise:.12,wild:0,look:true},   // crowdNoise: with three or more players
 {m:tablesFor,limit:1600,deep:true,noise:0,wild:0,look:true}];
const FAST={m:tablesFor,limit:110,deep:false,noise:.12,wild:0,look:true};
function scoreHand(m,i,st){ // every way to play a card, best first
 const S=toSim(m),see=st.look?seeAll(m,i,st).map((x,j)=>x||{s:S.ps[j].s,v:C0}):null,p=S.ps[i],c=context(S,i,st,see),list=[],noise=m.n>2&&st.crowdNoise!==undefined?st.crowdNoise:st.noise;
 for(const id of p.hand)for(let t=0;t<2;t++){if(t&&!(FLIP[id]||p.k===8))break;const f=id*2+t;if(t&&FACES[f].blank)break;list.push({f,v:tryFace(c,p,f,st.limit,st.deep)+(noise?(rnd()+rnd()-1)*noise:0)})}
 return {S,list:list.sort((a,b)=>b.v-a.v)}
}
function thinkPick(m,i,level,o={}){
 const st=STYLE[level],p=m.ps[i];let {S,list}=scoreHand(m,i,st);
 if(p.k===0&&!p.spent&&!o.noRedraw){ // the apprentice may swap the whole hand once
  const deal=dealer(m),t=W.copy(m);let sum=0;const N=level>3?14:6;for(let k=0;k<N;k++){const d=deal({...S,ps:S.ps.map(x=>({...x,hand:x.hand.slice()}))}).deck;t.ps[i].hand=d.slice(0,4).map(id=>({id}));sum+=scoreHand(t,i,{...st,deep:false,limit:160,noise:0,crowdNoise:0}).list[0].v}
  if(sum/N>list[0].v+(m.round>2?.05:.22))return {redraw:true}
 }
 if(level===5&&list.length>1&&modelSet(m.n,S.bench)){
  const few=list.slice(0,o.width||6),r=lookahead(S,i,few.map(x=>x.f),FAST,{runs:o.runs||200,ms:o.ms||900,deep:o.deep===undefined?1:o.deep,deal:dealer(m)});
  let b=0,bx=-9;few.forEach((x,k)=>{if(!r.live.includes(k))return;const v=r.avg[k]+(x.v-few[0].v)*(o.prior===undefined?.02:o.prior);if(v>bx){bx=v;b=k}});list=[few[b],...list.filter(x=>x!==few[b])];o.report&&o.report(r)
 }
 if(p.k===12){ // a random card brings one more arcana: worth it when the hand has no clear favourite
  const by={};for(const x of list)by[x.f>>1]=Math.max(by[x.f>>1]??-1e9,x.v);const v=Object.values(by),avg=v.reduce((a,b)=>a+b,0)/v.length,top=Math.max(...v),c=context(S,i,st,null);
  if(avg+.12+.5*(c.m.c[Math.min(5,c.won+1)]-c.m.c[c.won])>top)return {random:true,order:list.map(x=>x.f)}
 }
 return {id:list[0].f>>1,flip:!!(list[0].f&1)}
}
function thinkArcana(m,i,level){
 const st=STYLE[level],see=st.look?seeAll(m,i,st):null,c=liveContext(m,i,st,see),o={potion:[],brewer:[],raven:[],book:[]};table(c);
 for(let k=0;k<m.ps[i].pending[2];k++){let b=0,bx=-1e9;const was=c.book;for(const t of all){if(was>>t&1)continue;c.book=was|1<<t;const v=search(c,st.limit);if(v>bx){bx=v;b=t}}c.book=was|1<<b;o.book.push(b)}
 search(c,st.limit);const f=freeMoves(c);o.potion=f.potion;o.brewer=f.brewer;o.raven=f.raven;return o
}
function thinkBrew(m,i,level){
 const st=STYLE[level],see=st.look?seeAll(m,i,st):null,p=m.ps[i],c=liveContext(m,i,st,see),o={scholar:null,steps:[]};c.potion=c.raven=c.brewer=0;table(c);let v=search(c,st.limit);
 if(p.k===9&&!p.scholar){
  const pay=W.plans(p,W.spell).filter((x,k,a)=>k===0||k===a.length-1);let b=null;
  for(const x of pay)for(const t of all){if(c.book>>t&1)continue;const d={...c,s:x.s,out:x.out,book:c.book|1<<t},y=search(d,st.limit);if(y>v+.03){v=y;b={v:x,t}}}
  if(b){o.scholar=b;c.s=b.v.s;c.out=b.v.out;c.book|=1<<b.t}
 }
 search(c,st.limit);o.steps=steps(c);return o
}

/* ---------------------------------------------------------------- one entry point. m = mask(g, i); level 1-5 */
function decide(what,m,i,level,o){
 const p=m.ps[i],q=m.ps[(i+1)%m.n];
 if(what==='witch'){const t=tableSet(m.n,p.bench);if(level<3||!t)return pickOne(p.choice);const w=t[0].w;return best(p.choice,k=>w[k]+rnd()*(level<4?.3:.05))}
 if(what==='force'){
  if(level<3)return best(all,t=>(p.s[t]+3<=CAP[t]?CAP[t]-p.s[t]:-99)+rnd());
  const l=m.ps[(i+m.n-1)%m.n];return best(all,t=>{const x=W.copy(m),r=x.ps[i],over=Math.max(0,r.s[t]+3-CAP[t]);r.s[t]=Math.min(CAP[t],r.s[t]+3);x.ps[(i+m.n-1)%m.n].circle[t]+=over;return scoreHand(x,i,{...STYLE[level],deep:false,limit:200,noise:0,crowdNoise:0}).list[0].v-over*(1.1+.5*W.sum(l.circle))})
 }
 if(what==='pick'){
  if(level===1){if(rnd()<.65){const a=simplePick(p,q,p.hand);return {id:a.card.id,flip:a.card.flip}}const c=pickOne(p.hand);return {id:c.id,flip:W.canTurn(p,c)&&rnd()<.5}}
  if(level===2){
   if(p.k===0&&!p.spent&&p.hand.every(c=>!W.blank(c)&&!W.plans(p,c).length&&!(c.rev&&W.plans(p,W.rotate(c)).length)))return {redraw:true};
   if(p.k===12&&rnd()<.76)return {random:true};
   const a=simplePick(p,q,p.hand);return {id:a.card.id,flip:a.card.flip}
  }
  return thinkPick(m,i,level,o)
 }
 if(what==='dare')return level<3?(level===1?pickOne(all):best(all,t=>worthTo(one(t),q))):best(all,t=>{const c=context(toSim(m),i,STYLE[level],null);c.faces=c.faces.slice();table(c);return F[(t*10+c.s[t])*32+1]-F[(t*10+c.s[t])*32]});
 if(what==='arc')return level<3?simpleArcana(p,q,level===1):thinkArcana(m,i,level);
 if(what==='brew')return level<3?simpleBrew(p,q,level===1):thinkBrew(m,i,level);
 if(what==='gift')return best(all,t=>CAP[t]-q.s[t]-p.pot[t]+(p.circle[t]?0:.4))
}
/* carry a decision out on the real player object */
function doArcana(p,o){for(const t of o.potion)W.power(p,0,t);for(const t of o.brewer)if(p.s[t])W.power(p,3,t);for(const t of o.raven)if(p.s[t])W.power(p,1,t);for(const t of o.book)W.power(p,2,t);p.pending=[0,0,0];p.extra=false;p.brewer=0;p.raven=0}
function doBrew(p,o){
 if(o.scholar){p.scholar=true;p.s=o.scholar.v.s;p.out=o.scholar.v.out;p.book[o.scholar.t]=1}
 const cards=p.cards.slice(),done=[];
 for(const v of o.steps){const c=cards[v.j];if(!c||!W.plans(p,c).some(x=>x.s.join()===v.s.join()&&x.out.join()===v.out.join()&&x.gain.join()===v.gain.join()))break;W.use(p,c,{s:v.s,out:v.out,stock:v.stock,gain:v.gain});done.push(v.j)}
 return done
}
return {LEVELS,mask,decide,outlook,doArcana,doBrew,STYLE,FAST,thinkPick,toSim,dealer,FACES,faceOf,PLAIN,CAP,needs,BLOCK,roleOf,phase,useModels,loadModels,tablesFor,chance,lookahead,pack,open,at,table,search,finish,steps,freeMoves,newSim,cloneSim,context,tryFace,guess,bookKind,FLIP,simRound,simGame,pickFace,resolve,setRandom:f=>{rnd=f}}
});
