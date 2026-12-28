/* ワーリング・ウィッチクラフト — the rules. No screen, no CPU: the page, the CPU worker and the tests all share this file.
   B heart, W mandrake, R mushroom, U spider, G toad. One lower-case letter = one either/or space. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WW=api
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const types=['影の心臓','マンドレイク','キノコ','クモ','ヒキガエル'],letters='BWRUG',cap=[3,4,9,9,9],arc=['秘薬','カラス','魔術書'];
 const zero=()=>cap.map(()=>0),sum=x=>x.reduce((a,b)=>a+b,0),diff=(a,b)=>a.map((n,i)=>n-b[i]),add=(a,b)=>a.map((n,i)=>n+b[i]);
 const choose=a=>a[Math.floor(Math.random()*a.length)],copy=o=>JSON.parse(JSON.stringify(o));
 function shuffle(a){for(let i=a.length-1;i;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 const powers=[
  ['見習い','01444','一度だけ、レシピを出す前に手札を全部捨て、4枚引き直せます。'],
  ['フェイに祝福されし者','10550','毎回、材料なしでマンドレイクとヒキガエルを作れます。','-:WG'],
  ['秘めしちから','00444','全種類を1個ずつ使い、好きな3個を作れます。使用後はこの能力を失います。','BWRUG:***'],
  ['カエル語使い','01219','ヒキガエル3個を好きな1個に変換。魔術書1個を持って開始します。','GGG:*'],
  ['ペテン師','11535','キノコ2個をヒキガエル2個に変換。手札を渡すたび、この調合の向きが反転します。','RR:GG'],
  ['クモの繰り手','00252','マンドレイク3個をクモ5個に変換できます。','WWW:UUUUU'],
  ['制御不能のちから','00222','毎回、研究前に同じ種類を3個取ります。あふれると左隣の得点に。心臓1個をマンドレイクとキノコに変換できます。','B:WR'],
  ['よろず魔女','11555','調合後に鍋に全種類があれば、好きな1個を自分の魔法陣に移せます。'],
  ['風おこし','00555','レシピを出すとき、どのカードも反転できます。'],
  ['魔術書学者','12333','各回1度、マンドレイク2個を使って、魔術書をもう1回使えます。'],
  ['秘薬醸造家','02444','公開したカードの秘薬の記号1つにつき、作業台の好きな1個を鍋に移せます。'],
  ['千里眼','12444','最初の手札と毎回の補充上限が5枚になります。'],
  ['命知らず','01444','手札からランダムに1枚出すことを選べば、追加で好きなアルカナを1回使えます。']
 ];
 // The 60 printed recipes, three per line in card-number order (the number also decides who acts first).
 // Read from photos of the real cards. input:output:arcana. P, C, S = potion, raven, spellbook.
 // '-' = blank side. A final ! allows rotating before reveal.
 const list=[
  'BB:WUUGG:','-:-:PPCCSS','BWURG:BB:',        // 01 Secret Summoning, Lost Arcana (arcana only), Shadow Curse
  'RR:RUGG:!','GG:GRUU:!','UU:UGRR:!',         // 04 Rite of Nature / Creatures / Growth
  '-:URG:CC','RRgg:B:SS','W:URG:PP!',          // 07 Void Storm (no input), Book of Midnight, Vortex Potion
  'G:W:CPS','R:W:CPS','U:W:CPS',               // 10 Lore
  'G:WR:CP','R:WU:PS','U:WG:CS',               // 13 Brew
  't:UU:C!','r:GG:P!','g:RR:S!',               // 16 Fear / Love / Sleep Charm
  'WG:Wr:CS','WU:Wt:CP','WR:Wg:PS',            // 19 Elixir of the Moon / Sun / Stars
  'WW:RRR:','WW:UUU:','WW:GGG:',               // 22 Flood / Swarm / Tornado
  'WUU:BGR:C','WRR:BGU:P','WGG:BRU:S',         // 25 Rune of Chaos / Shadow / Horror
  'UGR:RGR:C!','UGR:GUG:P!','UGR:URU:S!',      // 28 Potion of Speed / ... / Stamina
  'r:tR:C','t:gG:P','g:rU:S',                  // 31 Flask of Disguise / Dreams / Insight
  'UU:RG:CP!','RR:UG:PS!','GG:RU:CS!',         // 34 Elixir of Wrath / Sorrow / Despair
  'RU:W:CP!','GR:W:PS!','GU:W:CS!',            // 37 Phasing / Invisibility / Levitation Spell
  'WU:B:C!','WR:B:P!','WG:B:S!',               // 40 Potion of Toothache / Backache / Headache
  'WURG:BGG:C!','WURG:BUU:P!','WURG:BRR:S!',   // 43 Ritual of the Wind / Flame / Earth
  'RRR:WUG:C','GGG:WRU:P','UUU:WGR:S',         // 46 Offering of Mushrooms / Frogs / Spiders
  'U:UGR:CP','G:UGR:PS','R:UGR:CS',            // 49 Spell of Binding / Finding / Grinding
  'W:WUU:C','W:WGG:P','W:WRR:S',               // 52 Crawling / Leaping / Poisonous Sorcery
  'B:BRU:C','B:BGU:P','B:BGR:S',               // 55 Storm / Lava / River Incantation
  'UU:WGG:C','GG:WRR:P','RR:WUU:S'             // 58 Summoning of Slime / Spores / Spiders
 ];
 function parse(s,id){let [a,b,c='']=s.split(':');return {id,a:a.replace('-',''),b:b.replace('-',''),marks:Array.from('PCS',x=>c.split(x).length-1),rev:c.includes('!'),flip:false}}
 const deck=list.map((s,i)=>parse(s,i+1));
 function rotate(c){return {...c,a:c.b,b:c.a,flip:!c.flip}}
 const blank=c=>!c.a&&!c.b,canTurn=(p,c)=>!blank(c)&&(c.rev||p.k===8);
 const options=x=>({r:'RU',g:'UG',t:'RG','*':letters}[x]||x).split('').map(v=>letters.indexOf(v));
 function expand(str){
  let variants=[zero()];
  for(const ch of str){
   let map=new Map();
   for(const v of variants)for(const i of options(ch)){let next=v.slice();next[i]++;map.set(next.join(),next)}
   variants=Array.from(map.values());
  }
  return variants
 }
 /* which ingredient lies on which space of a recipe, one type per letter of str; null if v does not fill it */
 function lay(str,v){
  const r=[],w=v.slice(),go=i=>{if(i===str.length)return true;for(const t of options(str[i]))if(w[t]>0){w[t]--;r[i]=t;if(go(i+1))return true;w[t]++}return false};
  return go(0)?r:null
 }
 /* Every legal way to make recipe c. The printed rules take the ingredients from the workbench or from what recipes used before have made.
    p.bench = the simpler way to play that this page starts with: only from the workbench (and an open spellbook). */
 function plans(p,c){
  if(c.used||blank(c))return [];
  const places=p.bench?['s','stock']:['s','out','stock'];
  let states=[{s:p.s.slice(),out:p.out.slice(),stock:zero()}];
  for(const ch of c.a){
   const map=new Map();
   for(const v of states)for(const i of options(ch))for(const src of places){
    if(src==='stock'?c.id===-9||!p.book[i]:v[src][i]===0)continue;
    const z={...v,[src]:v[src].slice()};z[src][i]+=src==='stock'?1:-1;
    map.set(z.s.join()+':'+z.out.join(),z)
   }
   states=Array.from(map.values());
   if(!states.length)return []
  }
  const outs=expand(c.b);
  return states.flatMap(v=>outs.map(gain=>({...v,gain})))
 }
 function use(p,c,v){
  p.s=v.s;p.out=add(v.out,v.gain);
  c.used=true;
  if(c.id===-2){p.spent=true;p.cards=p.cards.filter(t=>t!==c)}
 }
 function seriesGoal(n){return Number.isInteger(n)&&n>=1&&n<=5?n:1}
 function finished(g){return !!g?.win?.length&&(!g.series||g.series.wins.some(n=>n>=g.series.goal))}
 /* who sits where: seat i goes to the person who sat (or was listed) at order[i]. After a game the circle is always another one, so that
    nobody sends to the same neighbours twice in a row; two people face each other anyway. */
 function seating(n,again){
  const o=Array.from({length:n},(_,i)=>i);if(n<3)return o;
  do shuffle(o);while(again&&o.every((x,i)=>o[(i+1)%n]===(x+1)%n));
  return o
 }
 function create(n,h,advanced,goal=1,prior=null,order=null,bench=false){
  const pool=shuffle(Array.from({length:12},(_,i)=>i+1));
  const ps=Array.from({length:n},(_,i)=>({name:i<h?(h===1?'あなた':'プレイヤー'+(i+1)):'CPU '+(i-h+1),cpu:i>=h,choice:advanced?pool.splice(0,2):[0],k:0,s:zero(),circle:zero(),hand:[],cards:[],count:[0,0,0],spent:false}));
  const game={n,h,advanced,ps,round:1,draw:shuffle(copy(deck)),discard:[],refill:0};
  if(seriesGoal(goal)>1){
   const carry=prior?.win?.length&&!finished(prior)&&prior.n===n&&prior.series.goal===goal;
   const from=l=>Array.from({length:n},(_,i)=>carry?l[order?order[i]:i]:0);
   game.series={goal,number:carry?prior.series.number+1:1,wins:from(prior?.series?.wins)};
   if(!carry||prior.series.points)game.series.points=from(prior?.series?.points) // what the ranking gave in this match; a match from before that goes on without
  }
  ps.forEach(p=>{p.bench=!!bench});
  if(!advanced)ps.forEach(p=>setup(p,0));
  return game
 }
 function setup(p,k){p.k=k;p.s=Array.from(powers[k][1],Number);if(k===3)p.count[2]++;if(powers[k][3])p.cards.push(parse(powers[k][3],-k))}
 function deal(g,p){
  while(p.hand.length<(p.k===11?5:4)){
   if(!g.draw.length){g.draw=shuffle(g.discard.length?g.discard.splice(0):copy(deck));if(g.draw.length===60)g.refill++}
   const c=g.draw.pop();c.seen=0;c.u=g.uid=(g.uid||0)+1;p.hand.push(c)
  }
 }
 function fresh(g){
  g.ps.forEach((p,i)=>{
   deal(g,p);p.hand.forEach(c=>c.seen|=1<<i);p.out=zero();p.pot=zero();p.book=zero();p.pending=[0,0,0];p.cards.forEach(c=>c.used=false);
   p.picked=null;p.random=false;p.extra=false;p.bonus=zero();p.selfPoint=false;p.scholar=false;p.brewer=0;p.forced=-1;p.raven=0;p.done=false;
  })
 }
 function insert(p,sender,v){
  const over=v.map((n,i)=>Math.max(0,n+p.s[i]-cap[i]));
  p.s=diff(add(p.s,v),over);sender.circle=add(sender.circle,over);sender.bonus=add(sender.bonus,over);return over
 }
 function force(g,i,t){let v=zero();v[t]=3;g.ps[i].forced=t;insert(g.ps[i],g.ps[(i+g.n-1)%g.n],v)}
 function redraw(g,p){g.discard.push(...p.hand.splice(0));deal(g,p);p.hand.forEach(c=>c.seen|=1<<g.ps.indexOf(p));p.spent=true}
 function selectCard(p,j,flip=false){const c=p.hand.splice(j,1)[0];c.at=j;p.picked=flip&&canTurn(p,c)?rotate(c):c}
 /* the recipe that lies face down goes back into the hand, to its old place and the way up it had there */
 function takeBack(p){
  if(!p.picked)return false;const {at,...c}=p.picked.flip?rotate(p.picked):p.picked;
  p.picked=null;p.hand.splice(Math.min(at??9,p.hand.length),0,c);return true
 }
 function reveal(p){
  const c=p.picked;delete c.at;p.cards.push(c);
  p.pending=c.marks.map((m,i)=>Math.floor((p.count[i]+m)/2)-Math.floor(p.count[i]/2));
  p.count=add(p.count,c.marks);p.brewer=p.k===10?c.marks[0]:0;p.extra=false;
 }
 function power(p,i,t){
  if(i===0)p.pot[t]++;
  if(i===1)p.s[t]--;
  if(i===2)p.book[t]=1;
  if(i===3){p.s[t]--;p.pot[t]++;p.brewer--}
  if(i===4){p.pot[t]--;p.circle[t]++;p.bonus[t]++;p.selfPoint=true}
 }
 function collect(p){p.pot=add(p.pot,p.out);p.out=zero();p.done=true}
 const score=p=>[sum(p.circle),p.circle.filter(Boolean).length,-sum(p.s)];
 function compare(p,q){const a=score(p),b=score(q);return b[0]-a[0]||b[1]-a[1]||b[2]-a[2]}
 function settle(g){
  if(g.phase==='result'&&g.win?.length)return;
  const ps=g.ps;
  g.ship=ps.map((p,i)=>{const r=ps[(i+1)%g.n];const overflow=insert(r,p,p.pot);return {sent:p.pot,overflow,other:diff(p.bonus,overflow)}});
  const top=ps.slice().sort(compare)[0];
  g.win=sum(top.circle)>=5?ps.filter(p=>!compare(p,top)).map(p=>p.name):[];
  if(g.series&&g.win.length)ps.forEach((p,i)=>{if(!compare(p,top))g.series.wins[i]++});
  if(g.win.length){
   // Forced overflow happens first, then an optional self-point, then the final pour.
   const rows=ps.map(p=>({name:p.name,who:p.who,cpu:!!p.cpu,delta:compare(p,top)===0?1:0}));
   ps.forEach((p,i)=>{
    if(rows[i].delta!==1)return;
    const receiver=rows[(i+1)%g.n],beforePour=sum(p.circle)-sum(g.ship[i].overflow);
    if(p.selfPoint&&beforePour===5)return;
    if(receiver.delta===0)receiver.delta=-1
   });
   if(g.series?.points)rows.forEach((r,i)=>{g.series.points[i]+=r.delta});
   g.ranking={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,11),rows} // the later game has the later id
  }
  g.phase='result'
 }
 function pass(g){
  g.last={round:g.round,ship:g.ship,...['s','circle','bonus'].reduce((o,k)=>({...o,[k]:g.ps.map(p=>p[k].slice())}),{}),used:g.ps.map(p=>p.cards.map(c=>+!!c.used))}; // how the round ended, for whoever sees it only afterwards
  const hands=g.ps.map(p=>p.hand);
  g.ps.forEach((p,i)=>{p.hand=hands[(i+1)%g.n];if(p.k===4)p.cards[0]=rotate(p.cards[0])});
  g.round++;fresh(g)
 }
 const spell=parse('WW:',-9),all=[0,1,2,3,4],target=(g,i)=>g.ps[(i+1)%g.n];
 return {types,letters,cap,arc,powers,list,deck,spell,all,zero,sum,diff,add,choose,copy,shuffle,parse,rotate,blank,canTurn,options,expand,lay,plans,use,
  seriesGoal,finished,seating,create,setup,deal,fresh,insert,force,redraw,selectCard,takeBack,reveal,power,collect,score,compare,settle,pass,target}
});
