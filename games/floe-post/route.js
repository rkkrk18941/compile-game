'use strict';
// Four routes, five stamp values each. No card has the same suit and value.
const seats=[0,1,2,3], deck=Array.from({length:20},(_,i)=>i);
const suit=c=>Math.floor(c/5), num=c=>c%5+1;
function random(s){
 let t=s.seed=(s.seed+0x6D2B79F5)>>>0;
 t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
 return ((t^(t>>>14))>>>0)/4294967296
}
function create(humans,level,length,seed,day=''){
 const s={humans,level,length,seed,day,game:0,totals:[0,0,0,0],results:[],first:0};
 s.first=Math.floor(4*random(s));deal(s);return s
}
function deal(s){
 const pool=deck.slice();
 for(let n=19;n>0;n--){const i=Math.floor(random(s)*(n+1));[pool[n],pool[i]]=[pool[i],pool[n]]}
 s.game++;s.lost=pool.pop();s.port=pool.splice(0,3).sort((a,b)=>a-b);
 s.hands=seats.map(()=>pool.splice(0,4).sort((a,b)=>a-b));
 s.guess=seats.map(()=>[]);s.forecast=seats.map(()=>-1);
 s.notes=seats.map(()=>deck.map(()=>0));s.hints=seats.map(()=>false);
 s.log=[];begin(s)
}
function begin(s){
 s.lead=(s.first+s.game-1+s.log.length)%4;
 s.turn=s.lead;s.phase='play';s.pile=seats.map(()=>-1)
}
function legal(hand,lead){
 const follow=lead<0?[]:hand.filter(c=>suit(c)===suit(lead));
 return follow.length?follow:hand.slice()
}
function ranking(cards){
 return cards.map(c=>1+cards.filter(k=>num(k)>num(c)).length)
}
// Card faces in the unresolved trick are private, even to the last CPU to act.
function perspective(s,p){
 const log=s.log.map(h=>({
  lead:h.lead,ranks:h.ranks.slice(),types:h.types,peek:h.look[p],
  cards:h.cards.map((c,i)=>i===p||i===h.lead||i===h.look[p]?c:-1)
 }));
 const leadCard=s.phase==='play'?s.pile[s.lead]:-1;
 return {p,log,lead:s.lead,phase:s.phase,leadCard,port:s.port.slice(),
  hand:s.hands[p].slice(),forecast:s.forecast[p],level:s.level}
}
function unseen(v){
 const seen=new Set([...v.port,...v.hand,...v.log.flatMap(h=>h.cards)]);
 if(v.leadCard>=0)seen.add(v.leadCard);
 return deck.filter(x=>!seen.has(x))
}
function resolve(s){
 const h={lead:s.lead,cards:s.pile.slice(),ranks:ranking(s.pile),types:new Set(s.pile.map(suit)).size,look:seats.map(()=>-1)};
 s.log.push(h);s.phase='inspect';s.turn=s.lead
}
function act(s,value){
 const p=s.turn;
 if(s.phase==='play'){
  if(!legal(s.hands[p],s.pile[s.lead]).includes(value))throw Error('Illegal card');
  s.hands[p].splice(s.hands[p].indexOf(value),1);
  s.pile[p]=value;s.turn=(p+1)%4;
  if(s.turn===s.lead)resolve(s);
  return
 }
 if(s.phase==='inspect'){
  const h=s.log.at(-1);
  if(!seats.includes(value)||value===p||value===h.lead||h.look[p]!==-1)throw Error('Invalid inspection');
  h.look[p]=value;
 }else if(s.phase==='forecast'){
  if(!seats.includes(value))throw Error('Invalid forecast');
  s.forecast[p]=value
 }else if(s.phase==='answer'){
  const free=unseen(perspective(s,p));
  if(!Array.isArray(value)||value.length<1||value.length>2||new Set(value).size!==value.length||!value.every(x=>free.includes(x)))throw Error('Invalid answer');
  s.guess[p]=value.slice();
 }else throw Error('Deal closed');
 s.turn=(p+1)%4;
 if(s.turn!==s.lead)return;
 if(s.phase==='inspect'&&s.log.length===2)s.phase='forecast';
 else if(s.phase==='inspect'&&s.log.length===4)s.phase='answer';
 else if(s.phase==='answer'){
  const points=seats.map(i=>score(s,i).total);
  s.totals=s.totals.map((t,i)=>t+points[i]);s.results.push({lost:s.lost,points});
  s.phase='result'
 }else begin(s);
}
function score(s,p){
 const bonus=s.forecast[p]===suit(s.lost)?2:0;
 const hit=s.guess[p].includes(s.lost)?(s.guess[p].length===1?4:2):0;
 return {bonus,hit,total:bonus+hit}
}
// Reconstruct only unknown played cards. The order and the number of
// distinct suits are public. Discarding off suit rules out holding that
// suit at any later trick. On the last trick this is an exact search.
function deductions(v,collect=false){
 const free=unseen(v),rows=v.log.map(h=>h.cards.slice()),slots=[];
 v.log.forEach((h,t)=>seats.forEach(p=>{if(h.cards[p]===-1)slots.push([t,p])}));
 const counts=deck.map(()=>0),worlds=[],choices=v.log.map(()=>seats.map(()=>new Set()));
 let total=0;
 function fits(t,p,c){
  const h=v.log[t],r=h.ranks;
  for(let j=0;j<4;j++){
   const other=rows[t][j];
   if(other>=0&&Math.sign(num(c)-num(other))!==Math.sign(r[j]-r[p]))return false
  }
  for(let b=0;b<t;b++){
   const lead=suit(rows[b][v.log[b].lead]);
   if(suit(rows[b][p])!==lead&&suit(c)===lead)return false
  }
  const led=suit(rows[t][h.lead]);
  if(suit(c)!==led){
   for(let a=t+1;a<rows.length;a++)if(rows[a][p]>=0&&suit(rows[a][p])===led)return false
  }
  const types=new Set([suit(c)]);
  let left=-1;
  for(const x of rows[t])if(x<0)left++;else types.add(suit(x));
  return types.size<=h.types&&types.size+left>=h.types
 }
 function assign(k,mask){
  if(k===slots.length){
   total++;
   for(const [t,p] of slots)choices[t][p].add(rows[t][p]);
   for(const c of free)if(!(mask&(1<<c))){
    counts[c]++;
    if(collect)worlds.push({last:rows.at(-1).slice(),lost:c})
   }
   return
  }
  const [t,p]=slots[k];
  for(const c of free)if(!(mask&(1<<c))&&fits(t,p,c)){
   rows[t][p]=c;assign(k+1,mask|(1<<c));rows[t][p]=-1
  }
 }
 assign(0,0);
 return {counts,possible:free.filter(c=>counts[c]),total,worlds,choices}
}
function choose(xs,weight,rnd){
 let best=-Infinity,answer;
 for(const x of xs){const a=weight(x)+rnd()*.00001;if(a>best){best=a;answer=x}}
 return answer
}
function bot(v,rnd){
 const easy=v.level==='easy',hard=v.level==='hard',pool=unseen(v);
 const pick=xs=>xs[Math.floor(rnd()*xs.length)];
 if(v.phase==='play'){
  const cards=legal(v.hand,v.leadCard);
  if(easy||cards.length===1)return pick(cards);
  // Prefer leading suits still in circulation and playing values away
  // from the lead to make the public ranking more informative.
  return choose(cards,c=>{
   const remaining=pool.filter(k=>suit(k)===suit(c)).length;
   const middle=2-Math.abs(3-num(c));
   if(v.leadCard<0)return remaining*.6+middle*.45+rnd()*(hard?.36:1.7);
   const dup=v.hand.filter(k=>suit(k)===suit(c)).length;
   return (suit(c)===suit(v.leadCard)?Math.abs(num(c)-num(v.leadCard))*.35:dup*.5)+middle*.25+rnd()*(hard?.45:1.8)
  },rnd)
 }
 if(v.phase==='inspect'){
  const h=v.log.at(-1),hidden=seats.filter(i=>h.cards[i]<0);
  if(easy)return pick(hidden);
  if(hard&&v.log.length===4){
   const {worlds}=deductions(v,true);
   // Choose the face with the greatest expected chance of a correct call.
   return choose(hidden,i=>{
    const groups=new Map();
    for(const w of worlds){
     const c=w.last[i];
     if(!groups.has(c))groups.set(c,deck.map(()=>0));
     groups.get(c)[w.lost]++
    }
    return [...groups.values()].reduce((sum,a)=>sum+Math.max(...a),0)
   },rnd)
  }
  return choose(hidden,i=>{
   const tied=h.ranks.some((r,j)=>j!==i&&h.cards[j]>=0&&r===h.ranks[i]);
   return tied?0:1+rnd()*.4
  },rnd)
 }
 if(v.phase==='forecast'){
  if(easy)return pick(seats);
  const weights=hard?deductions(v).counts:deck.map(x=>+pool.includes(x));
  return choose(seats,k=>pool.reduce((n,c)=>n+(suit(c)===k?weights[c]:0),0),rnd)
 }
 if(v.phase==='answer'){
  if(easy){
   const pool2=pool.filter(c=>suit(c)===v.forecast);
   const first=pick(pool2.length?pool2:pool);
   return [first,pick(pool.filter(x=>x!==first))]
  }
  const d=deductions(v),xs=d.possible;
  const one=choose(xs,c=>hard?d.counts[c]:1,rnd);
  if(xs.length===1)return [one];
  const two=choose(xs.filter(x=>x!==one),c=>hard?d.counts[c]:1,rnd);
  return (hard?d.counts[one]===d.counts[two]:rnd()<.65)?[one,two]:[one]
 }
 throw Error('CPU outside its turn')
}
function autoplay(s){
 while(s.phase!=='result'&&s.turn>=s.humans){
  const move=bot(perspective(s,s.turn),()=>random(s));
  act(s,move)
 }
}
