// Each match is a deterministic stream. No timers, browser or shared global game.
// yield {type:'ask'} accepts option indexes only. Other events are visual cues.
import {DB} from './cards.js';
export const keys=Object.keys(DB), cols=[0,1,2], sides=[0,1];
export const code=c=>c.k+c.v, text=c=>DB[c.k][c.v], name=c=>c.k+' '+c.v;
export const pair=[[0,1],[0,2],[1,2]], perm=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
export function stream(seed){
 let s=seed>>>0;
 return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
}
export function shuffle(a,r){
 for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[j],a[i]]=[a[i],a[j]]}return a;
}
const is=(c,s)=>!!c&&!c.d&&code(c)===s;
const swap=(arr,a,b)=>{[arr[a],arr[b]]=[arr[b],arr[a]]};
const anytime=()=>true;
export class Match{
 constructor(setup){
  this.config=setup;
  this.rand=stream(setup.seed);
  this.turn=0;this.player=setup.first||0;this.control=null;this.winner=null;
  this.seq=0;this.chain=0;this.bonus=false;
  this.players=setup.decks.map((ks,p)=>{
   let deck=ks.flatMap(k=>Object.keys(DB[k]).map(v=>({k,v:+v,id:k+v,owner:p,d:false})));
   shuffle(deck,this.rand);
   return {lanes:[[],[],[]],pr:ks.map(k=>({k,done:false})),hand:deck.splice(-5),deck,bin:[],blocked:false,charge:0};
  });
  this.log=[];this.reason='';this.pending=new Set();
 }
 lane(p,l){return this.players[p].lanes[l]}
 top(p,l){return this.lane(p,l).at(-1)}
 field(p){return (p==null?this.players:[this.players[p]]).flatMap(s=>s.lanes.flat())}
 loc(c){
  if(!c)return null;
  for(const p of sides)for(const l of cols){
   const st=this.lane(p,l),i=st.indexOf(c);
   if(i>=0)return {p,l,i,top:i===st.length-1};
  }
  return null;
 }
 active(c){return c&&!c.d&&!!this.loc(c)}
 visible(c){return c&&!c.d&&this.loc(c)?.top}
 has(p,s,top=false){return this.field(p).some(c=>is(c,s)&&(!top||this.visible(c)))}
 val(c){if(!c.d)return c.v;const a=this.loc(c);return a&&this.lane(a.p,a.l).some(i=>is(i,'DARKNESS2'))?4:2}
 total(p,l,add=null,cost=0){
  const own=this.lane(p,l).concat(add?[add]:[]),opp=this.lane(1-p,l);
  const down=own.some(c=>is(c,'DARKNESS2'))?4:2;
  return own.reduce((v,c)=>v+(c.d?down:c.v)+(is(c,'CLARITY0')?this.players[p].hand.length-cost:is(c,'MIRROR0')?opp.length:is(c,'SMOKE2')?own.concat(opp).filter(i=>i.d).length:0),0)-2*opp.filter(i=>is(i,'METAL0')).length;
 }
 ready(p,l){return this.total(p,l)>=10&&this.total(p,l)>this.total(1-p,l)}
 score(p){return this.players[p].pr.filter(t=>t.done).length}
 legal(p,c,{lines=cols,dark=false}={}){
  let a=[];
  const wild=this.has(p,'SPIRIT1')||['CHAOS3','CORRUPTION0'].includes(code(c));
  for(const l of lines){
   if(!dark&&code(c)==='CORRUPTION0'&&!this.has(1-p,'PSYCHIC1',true)&&!is(this.top(p,l),'PLAGUE0'))a.push({c,l,p:1-p,d:false});
   if(is(this.top(1-p,l),'PLAGUE0'))continue;
   if(!dark&&!this.has(1-p,'PSYCHIC1',true)&&(wild||this.players.some(u=>u.pr[l].k===c.k))){
    a.push({c,l,p,d:false});
   }
   if(!this.lane(1-p,l).some(i=>is(i,'METAL2')))a.push({c,l,p,d:true});
  }
  return a;
 }
 *cue(kind,p,info={}){
  yield {type:'fx',kind,p,...info};
 }
 *ask(p,kind,title,opts,extra={}){
  if(!opts.length)return null;
  const q={type:'ask',id:++this.seq,p,kind,title,opts,source:this.source,...extra};
  let a;
  do{a=yield q}while(!valid(q,a));
  return kind==='discard'?a.map(i=>opts[i]):opts[a];
 }
 *pick(p,title,labels,opt={}){
  return (yield* this.ask(p,'menu',title,labels.map((label,index)=>({label,index})),opt))?.index;
 }
 *line(p,title,lanes=cols,info={}){
  if(lanes.length===1)return lanes[0];
  return (yield* this.ask(p,'line',title,lanes.map(l=>({l})),info))?.l;
 }
 *target(p,verb,filter=anytime,optional=false,covered=false,title=''){
  const list=this.field().filter(c=>{
   const spot=this.loc(c);
   return (covered||spot.top)&&filter(c,spot)&&!(verb==='反転'&&spot.top&&is(c,'ICE4'));
  });
  if(!list.length)return null;
  const opts=list.map(c=>({c,...this.loc(c)}));
  if(optional)opts.push({skip:true,label:'見送る'});
  const a=yield* this.ask(p,'target',title||verb+'するカードを選択',opts,{verb});
  return a?.c;
 }
 *reveal(p,title,cards){
  if(cards.length)yield* this.ask(p,'reveal',title,[{label:'確認'}],{cards:[...cards]});
 }
 *reorder(p,q,mode='pair'){
  const u=this.players[q],opts=(mode==='perm'?perm:pair).map(row=>({row,target:q}));
  const a=yield* this.ask(p,'order',(p===q?'自分':'相手')+'の属性を'+(mode==='perm'?'並べ替える':'2つ交換'),opts);
  if(!a)return;
  if(mode==='perm')u.pr=a.row.map(i=>u.pr[i]);
  else swap(u.pr,...a.row);
  yield* this.cue('swap',q,{row:a.row});
 }
 *release(p){
  if(this.control!==p)return;
  this.control=null;
  const i=yield* this.pick(p,'CONTROL を解放',['変更しない','自分の属性を交換','相手の属性を交換'],{hint:'領域のカードを残したまま、属性の位置を交換できます。'});
  if(i)yield* this.reorder(p,i===1?p:1-p);
 }
 *trigger(c,ch,fn){
  const pos=this.loc(c),token=c.id+ch;
  if(!pos||c.d||this.pending.has(token)||this.chain>=50)return;
  this.pending.add(token);this.chain++;
  const prev=this.source;
  this.source={k:c.k,v:c.v,ch};
  try{
   yield* this.cue('trigger',pos.p,{c,l:pos.l,ch});
   yield* fn.call(this,pos.p,pos.l);
  }finally{this.source=prev;this.pending.delete(token)}
 }
 *react(p,key,ch,fn,filter=anytime){
  for(const c of this.field(p))if(is(c,key)&&this.active(c)&&(ch!=='b'||this.visible(c))&&filter(c,this.loc(c)))yield* this.trigger(c,ch,function*(p,l){yield* fn.call(this,c,l)});
 }
 *mix(p,includeBin=true){
  const a=this.players[p];
  if(includeBin)a.deck.push(...a.bin.splice(0));
  shuffle(a.deck,this.rand);
  yield* this.cue('mix',p);
  yield* this.react(p,'TIME2','t',function*(c){
   yield* this.draw(p,1);
   if(this.active(c))yield* this.move(p,c,null,true);
  });
 }
 *supply(p){
  let a=this.players[p];
  if(!a.deck.length&&a.bin.length)yield* this.mix(p);
  return a.deck.length>0;
 }
 *onDraw(p){
  yield* this.react(p,'SPIRIT3','t',function*(c){yield* this.move(p,c,null,true)});
  yield* this.react(1-p,'MIRROR4','b',function*(){yield* this.draw(1-p,1)});
  yield* this.react(1-p,'WAR0','b',function*(){yield* this.remove(yield* this.target(1-p,'削除',anytime,true))});
 }
 *draw(p,n){
  const a=this.players[p],list=[];
  for(let i=0;i<n;i++){
   if(a.hand.length&&this.has(p,'ICE6'))break;
   if(!(yield* this.supply(p)))break;
   if(a.hand.length&&this.has(p,'ICE6'))break;
   const c=a.deck.pop();list.push(c);a.hand.push(c);
  }
  if(list.length){yield* this.cue('draw',p,{n:list.length});yield* this.onDraw(p)}
  else if(n>0)yield* this.cue('block',p,{label:this.has(p,'ICE6')?'ICE 6 ・ ドロー制限':'山札なし'});
  return list;
 }
 *steal(p){
  if(!(yield* this.supply(1-p)))return;
  const c=this.players[1-p].deck.pop();c.owner=p;this.players[p].hand.push(c);
  yield* this.cue('steal',p);
  yield* this.onDraw(p);
 }
 *mill(p){
  if(!(yield* this.supply(p)))return;
  const a=this.players[p],c=a.deck.pop();a.bin.push(c);
  yield* this.cue('mill',p,{c});return c;
 }
 bin(c){c.d=false;this.players[c.owner].bin.push(c)}
 *drop(p,min=1,max=min,title='手札を捨てる',random=false){
  const u=this.players[p],h=u.hand;
  if(!h.length||max===0)return 0;
  min=Math.min(min,h.length);max=Math.min(max,h.length);
  let arr=random?[h[Math.floor(this.rand()*h.length)]]:min===h.length?[...h]:(yield* this.ask(p,'discard',title,h.map(c=>({c})),{min,max})).map(a=>a.c);
  if(!arr.length)return 0;
  u.hand=h.filter(c=>!arr.includes(c));arr.forEach(c=>this.bin(c));
  yield* this.cue('drop',p,{n:arr.length});
  yield* this.react(1-p,'PLAGUE1','t',function*(){yield* this.draw(1-p,1)});
  yield* this.react(p,'CORRUPTION2','t',function*(){yield* this.drop(1-p)});
  if(this.player!==p)yield* this.react(p,'PEACE4','b',function*(){yield* this.draw(p,1)});
  yield* this.react(1-p,'WAR3','b',function*(){yield* this.extra(1-p,{dark:true,optional:true})});
  return arr.length;
 }
 *refresh(p){
  const n=5-this.players[p].hand.length;if(n<=0)return;
  yield* this.release(p);yield* this.cue('refresh',p);yield* this.draw(p,n);
  yield* this.react(p,'WAR0','t',function*(c){if(!(yield* this.pick(p,'WAR 0 を反転しますか',['反転','見送る'])))yield* this.flip(c)});
  yield* this.react(1-p,'WAR1','b',function*(){yield* this.drop(1-p,0,50,'引き直すカードを選択');yield* this.refresh(1-p)});
 }
 *cover(p,l){
  const checked=new Set();
  while(true){
   const c=this.top(p,l);if(!c||c.d||checked.has(c))return;
   checked.add(c);
   if(is(c,'METAL6')){yield* this.remove(c,'erase',true);continue}
   if(is(c,'CLARITY1'))yield* this.trigger(c,'b',function*(){yield* this.draw(p,3)});
   if(is(c,'LIFE3'))yield* this.trigger(c,'t',function*(){
    const z=yield* this.line(p,'裏向きで置く領域',cols.filter(x=>x!==l));
    if(this.visible(c))yield* this.blind(p,z);
   });
   if(is(c,'FIRE0'))yield* this.trigger(c,'t',function*(){
    yield* this.draw(p,1);
    if(this.active(c))yield* this.flip(yield* this.target(p,'反転',i=>i!==c));
   });
  }
 }
 *blind(p,l,under=null,silent=false){
  if(!(yield* this.supply(p)))return;
  const c=this.players[p].deck.pop();c.d=true;
  if(!under)yield* this.cover(p,l);
  const st=this.lane(p,l);
  if(under&&st.includes(under))st.splice(st.indexOf(under),0,c);else st.push(c);
  yield* this.cue('play',p,{c,l,d:true});
  if(silent)yield* this.flip(c,true);
  yield* this.afterPlay(p,l);
  return c;
 }
 *afterPlay(p,l){
  yield* this.react(1-p,'ICE1','b',function*(){yield* this.drop(p)},(c,x)=>x.l===l);
 }
 *remove(c,kind='erase',noWake=false){
  const x=this.loc(c);if(!x)return;
  const {p,l,i,top}=x,st=this.lane(p,l),d=c.d;
  if(kind==='recall'&&this.has(1-c.owner,'CORRUPTION1',true))kind='deck';
  st.splice(i,1);c.d=false;
  if(kind==='erase')this.bin(c);
  else this.players[c.owner][kind==='deck'?'deck':'hand'].push(c);
  yield* this.cue(kind,p,{c,l,d});
  if(!noWake&&top)yield* this.middle(st.at(-1));
 }
 *batch(cards,kind='erase'){
  let touched=[];
  for(const c of cards){const a=this.loc(c);if(!a)continue;if(a.top)touched.push(a);yield* this.remove(c,kind,true)}
  const wake=touched.map(({p,l})=>this.top(p,l));
  for(const c of wake)yield* this.middle(c);
 }
 *flip(c,silent=false){
  const a=this.loc(c);if(!a)return;
  if(a.top&&is(c,'ICE4')){yield* this.cue('block',a.p,{label:'ICE 4 ・ 反転を防いだ',l:a.l});return}
  if(is(c,'METAL6')){yield* this.remove(c);return}
  c.d=!c.d;
  yield* this.cue('flip',a.p,{l:a.l,c,d:c.d});
  if(!silent)yield* this.middle(c);
  return true;
 }
 *move(p,c,to=null,optional=false){
  const a=this.loc(c);if(!a||to===a.l)return;
  if(to==null){
   const opts=cols.filter(l=>l!==a.l).map(l=>({l}));
   if(optional)opts.push({skip:true,label:'動かさない'});
   to=(yield* this.ask(p,'line','移動先を選択',opts,{move:c})).l;
   if(to==null)return;
  }
  this.lane(a.p,a.l).splice(a.i,1);
  if(a.top)yield* this.middle(this.top(a.p,a.l));
  yield* this.cover(a.p,to);
  this.lane(a.p,to).push(c);
  yield* this.cue('move',a.p,{c,d:c.d,l:to,from:a.l});
  if(!a.top)yield* this.middle(c);
  return true;
 }
 *play(p,a,from='hand'){
  const list=this.players[p][from],{l,d,c}=a;
  if(!list.includes(c))return;
  list.splice(list.indexOf(c),1);
  yield* this.cover(a.p,l);
  if(!d&&code(c)==='CORRUPTION0')c.owner=a.p;
  c.d=d;this.lane(a.p,l).push(c);
  yield* this.cue('play',a.p,{c,l,d,actor:p});
  yield* this.middle(c,null,true);
  yield* this.afterPlay(p,l);
 }
 *extra(p,{lines=cols,optional=false,dark=false,from='hand',filter=anytime}={}){
  const opts=this.players[p][from].filter(filter).flatMap(c=>this.legal(p,c,{lines,dark}));
  if(!opts.length)return;
  if(optional)opts.push({skip:true,label:'見送る'});
  const a=yield* this.ask(p,'extra',(from==='bin'?'捨て札':'手札')+'から'+(dark?'裏向きで':'')+'追加プレイ',opts,{from});
  if(!a.skip)yield* this.play(p,a,from);
 }

 *middle(c,copy=null,placed=false){
  if(!this.visible(c))return;
  const {p,l}=this.loc(c),q=1-p,b=this.players[p],r=this.players[q],s=copy||c;
  if(!text(s).m||p!==this.player&&this.has(q,'FEAR0'))return;
  const active=()=>this.active(c),elsewhere=cols.filter(x=>x!==l);
  const mine=(_,a)=>a.p===p,enemy=(_,a)=>a.p===q,other=i=>i!==c,down=i=>i.d;
  const pick=(...a)=>this.target(p,...a);
  yield* this.trigger(c,'m',function*(){
   if(copy){
    this.source={k:s.k,v:s.v,ch:'m'};
    yield* this.cue('trigger',p,{c:s,l,ch:'m'});
   }
   if(s.v===5){yield* this.drop(p);return}
   let t,v,a,z;
   switch(code(s)){
    case 'SPIRIT0':yield* this.refresh(p);if(active())yield* this.draw(p,1);break;
    case 'SPIRIT1': case 'SPEED1':yield* this.draw(p,2);break;
    case 'SPIRIT2':yield* this.flip(yield* pick('反転',anytime,true));break;
    case 'SPIRIT4':yield* this.reorder(p,p);break;
    case 'LIFE0':case 'SMOKE0':case 'WATER1':
     for(const x of cols.filter(y=>s.k==='LIFE'?b.lanes[y].length:s.k==='SMOKE'?b.lanes[y].concat(r.lanes[y]).some(down):y!==l)){
      if(active())yield* this.blind(p,x);
     }break;
    case 'LIFE1':
     for(let i=1;i<=2&&active();i++)yield* this.flip(yield* pick('反転',anytime,false,false,'反転するカード '+i+' / 2'));break;
    case 'LIFE2':yield* this.draw(p,1);if(active())yield* this.flip(yield* pick('反転',down,true));break;
    case 'LIFE4':if(placed&&b.lanes[l].length>1)yield* this.draw(p,1);break;
    case 'WATER0':yield* this.flip(yield* pick('反転',other));if(active())yield* this.flip(c);break;
    case 'WATER2':yield* this.draw(p,2);if(active())yield* this.reorder(p,p);break;
    case 'WATER3':case 'DEATH2':
     z=yield* this.line(p,s.k==='WATER'?'値2を全て戻す領域':'一斉削除する領域');
     v=s.k==='WATER'?2:1+(yield* this.pick(p,'削除する値',['値 1','値 2']));
     yield* this.batch(b.lanes[z].concat(r.lanes[z]).filter(i=>this.val(i)===v),s.k==='WATER'?'recall':'erase');break;
    case 'WATER4':case 'FEAR2':case 'CORRUPTION1':
     yield* this.remove(yield* pick('回収',s.k==='WATER'?mine:s.k==='FEAR'?enemy:anytime),'recall');break;
    case 'DEATH0':
     for(const x of elsewhere)if(active())yield* this.remove(yield* pick('削除',(_,u)=>u.l===x,false,false,'領域 '+(x+1)+' から1枚削除'));break;
    case 'DEATH3':case 'DEATH4':yield* this.remove(yield* pick('削除',s.v===3?down:i=>this.val(i)<=1));break;
    case 'PLAGUE0':case 'PLAGUE1':case 'WAR4':yield* this.drop(q);break;
    case 'PLAGUE2':case 'FIRE4':
     v=yield* this.drop(p,1,50);if(active()){if(s.k==='FIRE')yield* this.draw(p,v+1);else yield* this.drop(q,v+1)}break;
    case 'PLAGUE3':
     for(const i of this.field().filter(j=>j!==c&&this.visible(j)))if(active()&&this.active(i))yield* this.flip(i);break;
    case 'GRAVITY0':
     v=Math.floor((r.lanes[l].length+b.lanes[l].length)/2);
     for(let i=0;i<v&&active();i++)yield* this.blind(p,l,c);break;
    case 'GRAVITY1':case 'GRAVITY2':case 'GRAVITY4':
     if(s.v===1)yield* this.draw(p,2);
     if(!active())break;
     t=yield* pick(s.v===2?'反転':'移動',s.v===4?(i,u)=>u.l!==l&&down(i):anytime);
     if(!t)break;
     if(s.v===2)yield* this.flip(t);
     if(active()&&this.loc(t))yield* this.move(p,t,s.v===1&&this.loc(t).l===l?null:l);break;
    case 'GRAVITY6':yield* this.blind(q,l);break;
    case 'METAL0':case 'WAR2':yield* this.flip(yield* pick('反転'));break;
    case 'METAL1':yield* this.draw(p,2);if(active()){r.blocked=true;yield* this.cue('block',q,{label:'次のコンパイルを封印',l})}break;
    case 'METAL3':
     yield* this.draw(p,1);if(!active())break;
     z=yield* this.line(p,'8枚以上の領域を削除',elsewhere.filter(x=>b.lanes[x].length+r.lanes[x].length>=8));
     if(z!=null)yield* this.batch(b.lanes[z].concat(r.lanes[z]));break;
    case 'LIGHT0':
     t=yield* pick('反転');if(!t)break;v=t.d?t.v:2;
     if((yield* this.flip(t))&&active())yield* this.draw(p,v);break;
    case 'LIGHT2':
     yield* this.draw(p,2);if(!active())break;
     t=yield* pick('公開',down);if(!t)break;
     yield* this.reveal(p,'裏向きのカードを公開',[t]);
     a=yield* this.pick(p,name(t),['移動','反転','見送る']);
     if(a===0)yield* this.move(p,t);if(a===1)yield* this.flip(t);break;
    case 'LIGHT3':
     z=yield* this.line(p,'裏向きの札をまとめて移動',elsewhere);
     for(const i of b.lanes[l].concat(r.lanes[l]).filter(down))if(active()&&this.loc(i)?.l===l)yield* this.move(p,i,z);break;
    case 'LIGHT4':case 'CLARITY1':yield* this.reveal(p,'相手の手札',r.hand);break;
    case 'FIRE0':yield* this.flip(yield* pick('反転',other));if(active())yield* this.draw(p,2);break;
    case 'FIRE1':case 'FIRE2':
     if((yield* this.drop(p))&&active())yield* this.remove(yield* pick(s.v===1?'削除':'回収'),s.v===1?'erase':'recall');break;
    case 'SPEED0':yield* this.extra(p);break;
    case 'SPEED3':case 'ICE2':yield* this.move(p,yield* pick('移動',other));break;
    case 'SPEED4':yield* this.move(p,yield* pick('移動',(i,u)=>u.p===q&&i.d));break;
    case 'DARKNESS0':yield* this.draw(p,3);if(active())yield* this.move(p,yield* pick('移動',(_,u)=>u.p===q&&!u.top,false,true));break;
    case 'DARKNESS1':case 'SMOKE1':
     t=yield* pick('反転',s.k==='SMOKE'?mine:enemy);if(t){yield* this.flip(t);if(active())yield* this.move(p,t,null,true)}break;
    case 'DARKNESS2':yield* this.flip(yield* pick('反転',(_,u)=>u.l===l&&!u.top,true,true));break;
    case 'DARKNESS3':case 'SMOKE3':
     yield* this.extra(p,{dark:true,lines:s.k==='SMOKE'?cols.filter(x=>r.lanes[x].concat(b.lanes[x]).some(down)):elsewhere});break;
    case 'DARKNESS4':case 'SMOKE4':yield* this.move(p,yield* pick('移動',(i,u)=>i.d&&(s.k==='DARKNESS'||!u.top),false,s.k==='SMOKE'));break;
    case 'PSYCHIC1':break; // continuous restriction checked by legal()
    case 'PSYCHIC0':yield* this.draw(p,2);if(active())yield* this.drop(q,2);if(active())yield* this.reveal(p,'相手の手札',r.hand);break;
    case 'PSYCHIC2':yield* this.drop(q,2);if(active())yield* this.reorder(p,q);break;
    case 'PSYCHIC3':yield* this.drop(q);if(active())yield* this.move(p,yield* pick('移動',enemy));break;
    case 'CHAOS0':
     for(const x of cols)if(active())yield* this.flip(yield* pick('反転',(_,u)=>u.l===x&&!u.top,false,true));break;
    case 'CHAOS1':yield* this.reorder(p,p,'perm');if(active())yield* this.reorder(p,q,'perm');break;
    case 'CHAOS2':yield* this.move(p,yield* pick('移動',(_,u)=>u.p===p&&!u.top,false,true));break;
    case 'CLARITY2':case 'CLARITY3':
     v=s.v===2?1:5;
     if(yield* this.supply(p)){
      yield* this.reveal(p,'山札を公開',b.deck);
      a=yield* this.ask(p,'select','値'+v+'を引く',b.deck.filter(i=>i.v===v).map(c=>({c})));
      if(a&&!(b.hand.length&&this.has(p,'ICE6'))){
       b.deck.splice(b.deck.indexOf(a.c),1);b.hand.push(a.c);yield* this.cue('draw',p,{n:1});yield* this.onDraw(p);
      }
     }
     yield* this.mix(p,false);
     if(active()&&v===1)yield* this.extra(p,{filter:i=>i.v===1});break;
    case 'CLARITY4':case 'TIME2':
     if(b.bin.length&&!(yield* this.pick(p,'捨て札を山札に戻しますか',['戻す','見送る'])))yield* this.mix(p);break;
    case 'CORRUPTION2':yield* this.draw(p,1);if(active())yield* this.drop(p);break;
    case 'CORRUPTION3':yield* this.flip(yield* pick('反転',(i,u)=>!i.d&&!u.top,true,true));break;
    case 'COURAGE0':case 'COURAGE2':case 'WAR3':yield* this.draw(p,1);break;
    case 'COURAGE1':yield* this.remove(yield* pick('削除',(_,u)=>u.p===q&&this.total(q,u.l)>this.total(p,u.l)));break;
    case 'FEAR0':if(yield* this.pick(p,'カードをどう操作しますか',['移動','反転']))yield* this.flip(yield* pick('反転'));else yield* this.move(p,yield* pick('移動'));break;
    case 'FEAR1':
     yield* this.draw(p,2);if(!active())break;v=r.hand.length;
     if(v)yield* this.drop(q,v);if(active())yield* this.draw(q,v-1);break;
    case 'FEAR3':yield* this.move(p,yield* pick('移動',(_,u)=>u.p===q&&u.l===l,false,true));break;
    case 'FEAR4':yield* this.drop(q,1,1,'ランダム',true);break;
    case 'ICE1':yield* this.move(p,c,null,true);break;
    case 'LUCK0':{
     v=yield* this.pick(p,'引くカードの値を予想',Array.from({length:7},(_,i)=>String(i)));
     const drawn=yield* this.draw(p,3);
     if(active())yield* this.extra(p,{optional:true,filter:i=>drawn.includes(i)&&i.v===v});break;
    }
    case 'LUCK1':
     z=yield* this.line(p,'裏向きで置いて反転',this.legal(p,c,{dark:true}).map(a=>a.l));
     if(z!=null)yield* this.blind(p,z,null,true);break;
    case 'LUCK2':t=yield* this.mill(p);if(t&&active())yield* this.draw(p,t.v);break;
    case 'LUCK3':{
     const options=[...new Set(r.pr.map(i=>i.k).concat(keys))];
     a=yield* this.pick(p,'相手の山札の一番上を予想',options);
     t=yield* this.mill(q);
     if(t?.k===options[a]&&active())yield* this.remove(yield* pick('削除'));break;
    }
    case 'LUCK4':t=yield* this.mill(p);if(t&&active())yield* this.remove(yield* pick('削除',i=>i.v===t.v,false,true,'値'+t.v+'を削除'));break;
    case 'MIRROR2':
     a=yield* this.ask(p,'order','自分のカードの束を交換',pair.map(row=>({row,target:p,stacks:true})));
     swap(b.lanes,...a.row);yield* this.cue('swap',p,{row:a.row});break;
    case 'MIRROR3':
     t=yield* pick('反転',mine);if(t){z=this.loc(t).l;yield* this.flip(t);if(active())yield* this.flip(yield* pick('反転',(_,u)=>u.p===q&&u.l===z))}break;
    case 'PEACE1':v=r.hand.length;yield* this.drop(p,b.hand.length);if(active())yield* this.drop(q,Math.min(v,r.hand.length));break;
    case 'PEACE2':yield* this.draw(p,1);if(active())yield* this.extra(p,{dark:true});break;
    case 'PEACE3':yield* this.drop(p,0,1);if(active())yield* this.flip(yield* pick('反転',i=>this.val(i)>b.hand.length));break;
    case 'PEACE6':if(b.hand.length>=2)yield* this.flip(c);break;
    case 'TIME0':yield* this.extra(p,{from:'bin'});if(active()&&b.bin.length)yield* this.mix(p);break;
    case 'TIME1':yield* this.flip(yield* pick('反転',(_,u)=>!u.top,false,true));if(active()){v=b.deck.length;b.bin.push(...b.deck.splice(0));yield* this.cue('mill',p,{n:v})}break;
    case 'TIME3':
     a=yield* this.ask(p,'select','捨て札から裏向きに置く',b.bin.map(c=>({c})));
     if(a){
      const lines=this.legal(p,a.c,{dark:true,lines:elsewhere}).map(o=>o.l);
      if(lines.length){z=yield* this.line(p,'裏向きで置く領域',lines);yield* this.play(p,{p,c:a.c,l:z,d:true},'bin')}
     }break;
    case 'TIME4':yield* this.draw(p,2);if(active())yield* this.drop(p,2);break;
    default:throw new Error('Unsupported '+code(s));
   }
  });
 }

 *start(p){
  const q=1-p,b=this.players[p];
  yield* this.react(p,'SPIRIT1','b',function*(c){
   if(!b.hand.length||(yield* this.pick(p,'精霊の代償',['1枚捨てる','このカードを反転'])))yield* this.flip(c);else yield* this.drop(p);
  });
  yield* this.react(p,'DEATH1','t',function*(c){
   if(!(yield* this.pick(p,'1枚引き、他の1枚とこの札を削除',['発動','見送る']))&&(yield* this.draw(p,1)).length&&this.active(c)){
    yield* this.remove(yield* this.target(p,'削除',i=>i!==c));
    if(this.active(c))yield* this.remove(c);
   }
  });
  yield* this.react(p,'PSYCHIC1','b',function*(c){yield* this.flip(c)});
  yield* this.react(p,'CHAOS0','b',function*(){yield* this.steal(p);yield* this.steal(q)});
  yield* this.react(p,'CLARITY1','t',function*(){
   if(yield* this.supply(p)){yield* this.reveal(p,'山札の一番上',[b.deck.at(-1)]);if(yield* this.pick(p,name(b.deck.at(-1)),['そのまま','捨てる']))yield* this.mill(p)}
  });
  yield* this.react(p,'CORRUPTION0','t',function*(c,l){yield* this.flip(yield* this.target(p,'反転',i=>i!==c&&b.lanes[l].includes(i),false,true))});
  yield* this.react(p,'COURAGE0','t',function*(){yield* this.draw(p,1)},()=>!b.hand.length);
 }
 *end(p){
  const q=1-p,b=this.players[p],losing=(_,a)=>this.total(q,a.l)>this.total(p,a.l);
  yield* this.react(p,'LIFE0','t',function*(c){yield* this.remove(c)},(_,a)=>!a.top);
  yield* this.react(p,'PLAGUE4','b',function*(c){
   yield* this.remove(yield* this.target(q,'削除',(i,u)=>i.d&&u.p===q));
   if(this.active(c)&&!(yield* this.pick(p,'PLAGUE 4 を反転しますか',['反転','見送る'])))yield* this.flip(c);
  });
  yield* this.react(p,'LIGHT1','b',function*(){yield* this.draw(p,1)});
  yield* this.react(p,'FIRE3','b',function*(c){
   if((yield* this.drop(p,0,1,'1枚捨てて反転する'))&&this.active(c))yield* this.flip(yield* this.target(p,'反転'));
  },()=>b.hand.length);
  yield* this.react(p,'SPEED3','b',function*(c){
   const t=yield* this.target(p,'移動',(_,a)=>a.p===p,true);
   if(t&&(yield* this.move(p,t))&&this.active(c))yield* this.flip(c);
  });
  yield* this.react(p,'PSYCHIC4','b',function*(c){
   const t=yield* this.target(p,'回収',(_,a)=>a.p===q,true);
   if(t){yield* this.remove(t,'recall');if(this.active(c))yield* this.flip(c)}
  });
  yield* this.react(p,'CHAOS4','b',function*(){const n=b.hand.length;if(n){yield* this.drop(p,n);yield* this.draw(p,n)}});
  yield* this.react(p,'CORRUPTION6','t',function*(c){if(!(yield* this.drop(p,0,1,'1枚捨てるか、この札を削除')))yield* this.remove(c)});
  yield* this.react(p,'COURAGE0','b',function*(){if(yield* this.drop(p,0,1,'1枚捨てて相手に1枚捨てさせる'))yield* this.drop(q)},()=>b.hand.length);
  yield* this.react(p,'COURAGE2','b',function*(){yield* this.draw(p,1)},losing);
  yield* this.react(p,'COURAGE3','b',function*(c,l){
   const vals=cols.map(i=>this.total(q,i)),opts=cols.filter(i=>i!==l&&vals[i]===Math.max(...vals)).map(l=>({l}));
   if(opts.length){opts.push({skip:true,label:'移動しない'});const a=yield* this.ask(p,'line','相手の最大値へ移動',opts,{move:c});if(!a.skip)yield* this.move(p,c,a.l)}
  });
  yield* this.react(p,'COURAGE6','t',function*(c){yield* this.flip(c)},losing);
  yield* this.react(p,'ICE3','t',function*(c){yield* this.move(p,c,null,true)},(_,a)=>!a.top);
  yield* this.react(p,'MIRROR1','b',function*(c){
   const t=yield* this.target(p,'複製',(i,u)=>u.p===q&&!i.d&&!!text(i).m,true,true);
   if(t)yield* this.middle(c,t);
  });
  yield* this.react(p,'PEACE1','b',function*(){yield* this.draw(p,1)},()=>!b.hand.length);
 }
 *compile(p,l){
  const t=this.players[p].pr[l],repeat=t.done;
  yield* this.cue('compile',p,{l,k:t.k,repeat});
  for(const q of sides)for(const c of [...this.lane(q,l)])if(is(c,'SPEED2')&&this.loc(c)?.l===l)yield* this.move(q,c);
  for(const q of sides)this.lane(q,l).splice(0).forEach(c=>this.bin(c));
  t.done=true;
  if(this.score(p)===3){this.winner=p;return}
  if(repeat)yield* this.steal(p);
  yield* this.react(1-p,'WAR2','b',function*(){yield* this.drop(p,this.players[p].hand.length)},(_,a)=>a.l!==l);
 }
 *action(p){
  const b=this.players[p];
  for(let loop=0;loop<2;loop++){
   const opts=b.hand.flatMap(c=>this.legal(p,c));
   if(b.hand.length<5&&(b.deck.length||b.bin.length)&&!(b.hand.length&&this.has(p,'ICE6')))opts.push({refresh:true});
   if(!opts.length)opts.push({pass:true});
   if(this.config.pulse&&b.charge===3){
    if((b.deck.length||b.bin.length)&&!(b.hand.length&&this.has(p,'ICE6')))opts.push({pulse:'draw'});
    if(b.lanes.some(a=>a.at(-1)?.d))opts.push({pulse:'shift'});
   }
   const a=yield* this.ask(p,'play','手札から1枚選択',opts);
   if(a.pulse){
    b.charge=0;yield* this.cue('pulse',p,{skill:a.pulse});
    if(a.pulse==='draw')yield* this.draw(p,1);
    else yield* this.move(p,yield* this.target(p,'移動',(c,x)=>c.d&&x.p===p));
    continue;
   }
   if(a.refresh)yield* this.refresh(p);
   else if(a.c){
    if(this.config.pulse)b.charge=Math.min(3,b.charge+1);
    yield* this.play(p,a);
   }else yield* this.cue('pass',p);
   break;
  }
 }
 *run(){
  while(this.winner===null){
   const p=this.player,b=this.players[p],blocked=b.blocked;b.blocked=false;
   if(this.turn>=180){this.winner=-1;break}
   this.turn++;this.chain=0;
   yield* this.cue('turn',p);
   yield* this.start(p);
   if(this.config.control&&cols.filter(l=>this.total(p,l)>this.total(1-p,l)).length>=2&&this.control!==p){
    this.control=p;yield* this.cue('control',p);
   }
   if(!blocked&&cols.some(l=>this.ready(p,l))){
    yield* this.release(p);
    const l=yield* this.line(p,'コンパイルする領域',cols.filter(i=>this.ready(p,i)),{compile:true});
    yield* this.compile(p,l);
    if(this.winner!==null)break;
   }else{
    if(blocked)yield* this.cue('block',p,{label:'コンパイル封印中'});
    yield* this.action(p);
   }
   if(!this.has(p,'SPIRIT0',true)&&b.hand.length>5){
    const n=b.hand.length-5;
    yield* this.drop(p,n,n,'手札を5枚に調整');
    yield* this.react(p,'SPEED1','t',function*(){yield* this.draw(p,1)});
   }
   yield* this.end(p);
   this.player=1-p;
  }
  yield* this.cue('end',this.winner);
  return this.winner;
 }
}
export function valid(q,a){
 const ok=i=>Number.isInteger(i)&&i>=0&&i<q.opts.length;
 return q.kind==='discard'?Array.isArray(a)&&a.length>=q.min&&a.length<=q.max&&new Set(a).size===a.length&&a.every(ok):ok(a);
}
