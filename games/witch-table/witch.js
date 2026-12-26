'use strict';
// B heart, W mandrake, R mushroom, U spider, G toad. One lower-case letter = one hybrid space.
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
 ['魔術書学者','12333','各回1度、作業台や生成物のマンドレイク2個を使って追加の魔術書を発動できます。'],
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
function plans(p,c){
 if(c.used||blank(c))return [];
 let states=[{s:p.s.slice(),out:p.out.slice(),stock:zero()}];
 for(const ch of c.a){
  const map=new Map();
  for(const v of states)for(const i of options(ch))for(const src of ['s','out','stock']){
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
function create(n,h,advanced){
 const pool=shuffle(Array.from({length:12},(_,i)=>i+1));
 const ps=Array.from({length:n},(_,i)=>({name:i<h?(h===1?'あなた':'プレイヤー'+(i+1)):'CPU '+(i-h+1),cpu:i>=h,choice:advanced?pool.splice(0,2):[0],k:0,s:zero(),circle:zero(),hand:[],cards:[],count:[0,0,0],spent:false}));
 const game={n,h,advanced,ps,round:1,draw:shuffle(copy(deck)),discard:[],refill:0};
 if(!advanced)ps.forEach(p=>setup(p,0));
 return game
}
function setup(p,k){p.k=k;p.s=Array.from(powers[k][1],Number);if(k===3)p.count[2]++;if(powers[k][3])p.cards.push(parse(powers[k][3],-k))}
function deal(g,p){
 while(p.hand.length<(p.k===11?5:4)){
  if(!g.draw.length){g.draw=shuffle(g.discard.length?g.discard.splice(0):copy(deck));if(g.draw.length===60)g.refill++}
  p.hand.push(g.draw.pop())
 }
}
function fresh(g){
 for(const p of g.ps){
  deal(g,p);p.out=zero();p.pot=zero();p.book=zero();p.pending=[0,0,0];p.cards.forEach(c=>c.used=false);
  p.picked=null;p.random=false;p.extra=false;p.bonus=zero();p.scholar=false;p.brewer=0;p.forced=-1;p.raven=0;
 }
}
function insert(p,sender,v){
 const over=v.map((n,i)=>Math.max(0,n+p.s[i]-cap[i]));
 p.s=diff(add(p.s,v),over);sender.circle=add(sender.circle,over);sender.bonus=add(sender.bonus,over);return over
}
function force(g,i,t){let v=zero();v[t]=3;g.ps[i].forced=t;insert(g.ps[i],g.ps[(i+g.n-1)%g.n],v)}
function redraw(g,p){g.discard.push(...p.hand.splice(0));deal(g,p);p.spent=true}
function selectCard(p,j,flip=false){const c=p.hand.splice(j,1)[0];p.picked=flip&&canTurn(p,c)?rotate(c):c}
function reveal(p){
 const c=p.picked;p.cards.push(c);
 p.pending=c.marks.map((m,i)=>Math.floor((p.count[i]+m)/2)-Math.floor(p.count[i]/2));
 p.count=add(p.count,c.marks);p.brewer=p.k===10?c.marks[0]:0;p.extra=false;
}
function power(p,i,t){
 if(i===0)p.pot[t]++;
 if(i===1)p.s[t]--;
 if(i===2)p.book[t]=1;
 if(i===3){p.s[t]--;p.pot[t]++;p.brewer--}
 if(i===4){p.pot[t]--;p.circle[t]++;p.bonus[t]++}
}
function collect(p){p.pot=add(p.pot,p.out);p.out=zero()}
const score=p=>[sum(p.circle),p.circle.filter(Boolean).length,-sum(p.s)];
function compare(p,q){const a=score(p),b=score(q);return b[0]-a[0]||b[1]-a[1]||b[2]-a[2]}
function settle(g){
 const ps=g.ps;
 g.ship=ps.map((p,i)=>{const r=ps[(i+1)%g.n];const overflow=insert(r,p,p.pot);return {sent:p.pot,overflow,other:diff(p.bonus,overflow)}});
 const top=ps.slice().sort(compare)[0];
 g.win=sum(top.circle)>=5?ps.filter(p=>!compare(p,top)).map(p=>p.name):[];
 g.phase='result'
}
function pass(g){
 const hands=g.ps.map(p=>p.hand);
 g.ps.forEach((p,i)=>{p.hand=hands[(i+1)%g.n];if(p.k===4)p.cards[0]=rotate(p.cards[0])});
 g.round++;fresh(g)
}
// CPU uses only its own cards and visible workbenches. Score the next recipe against the receiving shelf.
function value(v,q){
 return v.reduce((z,n,i)=>z+n*(.68+2.1/cap[i]+q.s[i]/cap[i])+4.1*Math.max(0,n+q.s[i]-cap[i]),0)
}
function best(xs,fn){let max=-Infinity,out;for(const x of xs){const a=fn(x);if(a>max){out=x;max=a}}return out}
const all=[0,1,2,3,4],one=i=>all.map(t=>+(t===i)),target=(g,i)=>g.ps[(i+1)%g.n];
function available(p,c,limit=120){
 let z=plans(p,c);if(z.length>limit)z=shuffle(z).slice(0,limit);return z
}
function rate(p,q,v){
 const room=diff(p.s,v.s).reduce((a,n,i)=>a+n*(p.s[i]/cap[i]-.51),0);
 return value(add(add(v.out,v.gain),p.pot),q)-value(add(p.out,p.pot),q)+room
}
function strategy(p,q,hand=p.hand){
 const xs=hand.flatMap((c,j)=>(canTurn(p,c)?[c,rotate(c)]:[c]).map(card=>({card,j})));
 return best(xs,({card:c})=>{
  let marks=c.marks.reduce((a,n,i)=>a+(n>0?(n+p.count[i]%2>=2?[4,1.4,1.7][i]:.65):0),0);
  return marks+Math.max(-.6,...available(p,c).map(v=>rate(p,q,v)))+.11*c.b.length+Math.random()*.3
 })
}
function cpuPick(g,p,q){
 if(p.k===0&&!p.spent&&p.hand.every(c=>!blank(c)&&!plans(p,c).length&&!(c.rev&&plans(p,rotate(c)).length)))redraw(g,p);
 p.random=p.k===12&&Math.random()<.76;
 const a=strategy(p,q,p.random?[choose(p.hand)]:p.hand);
 selectCard(p,p.random?p.hand.findIndex(c=>c.id===a.card.id):a.j,a.card.flip)
}
function cpuArc(p,q){
 const attack=()=>best(all,i=>value(add(p.pot,one(i)),q));
 if(p.extra)p.pending[0]++;
 for(let j=0;j<p.pending[0];j++)power(p,0,attack());
 while(p.brewer&&sum(p.s))power(p,3,best(all.filter(i=>p.s[i]),i=>value(add(p.pot,one(i)),q)));
 for(let j=0;j<p.pending[1]*2;j++){
  const i=best(all,t=>p.s[t]/cap[t]);if(p.s[i]/cap[i]>.56)power(p,1,i)
 }
 for(let j=0;j<p.pending[2];j++)power(p,2,best(all,i=>p.book[i]?-1:p.cards.reduce((a,c)=>a+Array.from(c.a).filter(ch=>options(ch).includes(i)).length,0)/(1+p.s[i])));
 p.pending=[0,0,0];p.extra=false;p.brewer=0
}
function suggestion(p,q){
 const a=p.cards.flatMap(c=>available(p,c).map(v=>({c,v,rank:rate(p,q,v)+Math.random()*.05})));
 return best(a,x=>x.rank)
}
function automate(p,q){
 if(p.k===9&&!p.scholar){
  const v=plans(p,spell)[0],missing=all.find(t=>t!==1&&!p.book[t]&&!p.s[t]&&p.cards.some(c=>c.a.includes(letters[t])));
  if(v&&missing!=null){p.scholar=true;p.s=v.s;p.out=v.out;p.book[missing]=1}
 }
 for(let j=0;j<64;j++){
  const a=suggestion(p,q);if(!a||a.rank<0)break;use(p,a.c,a.v)
 }
}
const spell=parse('WW:',-9);
// UI
const $=id=>document.getElementById(id), saveKey='playroom.ww.table.2', pdf='https://www.alderac.com/wp-content/uploads/2025/04/WhirlingWitchcraft_BaseGame_Rulebook_Optimized.pdf';
let g=null,cfg={n:4,h:1,advanced:false},undo=[],focusBefore,variations=[],delta=0,audio=null,sound=false;
const btn=(a,t,cls='',disabled=false)=>`<button type="button" class="${cls}" data-a="${a}" ${disabled?'disabled':''}>${t}</button>`;
const sym=(i,s='')=>`<i class="ico ${s} ${i>=5?'sig':''}" style="background-position:${i>=5?(i-5)*50:i*25}% center" title="${i>=5?arc[i-5]:types[i]}" role="img" aria-label="${i>=5?arc[i-5]:types[i]}"></i>`;
const pieces=(v,empty='なし')=>v.map((n,i)=>n?`<span class="piece">${sym(i)}${n}</span>`:'').join('')||`<span class="muted">${empty}</span>`;
const translated=(s,none)=>Array.from(s,c=>c==='*'?'<b class="wild">？</b>':`<span class="unit">${options(c).map(i=>sym(i)).join('<em>／</em>')}</span>`).join('')||'<small>'+none+'</small>';
const mark=c=>c.marks.map((m,i)=>m&&sum(c.marks)>3?'<em>'+m+'</em>'+sym(i+5):sym(i+5).repeat(m)).join('');
function recipe(c,action,sub='',disabled=false){
 let src=c.id<0?'固有':String(c.id).padStart(2,'0');
 let body=blank(c)?'<small>レシピなし</small>':`<span>${translated(c.a,'無料')}</span><span class="arrow" aria-label="から作る"></span><span>${translated(c.b,'なし')}</span>`;
 let inside=`<span class="cardtop"><b>${src}</b><span>${mark(c)}</span></span><span class="scroll">${body}</span><span class="cardfoot">${sub}</span>`;
 return action?btn(action,inside,'card'+(c.used?' done':''),disabled):'<div class="card">'+inside+'</div>'
}
const readSave=()=>{try{let o=JSON.parse(localStorage.getItem(saveKey));return o&&o.ps&&o.n===o.ps.length?o:null}catch{return null}};
function storeGame(){try{localStorage.setItem(saveKey,JSON.stringify(g))}catch{if(!delta++){notice('この端末では自動保存できません')}}}
function main(html,reset=false){
 $('main').innerHTML=html;$('brand').textContent=g?'第 '+g.round+' ラウンド':'✦　PLAYROOM　✦';
 if(reset)window.scrollTo(0,0);
}
function modal(html,wide=false){
 if($('shroud').hidden)focusBefore=document.activeElement;
 $('shroud').hidden=false;document.body.classList.add('locked');
 const d=$('dialog');d.className=wide?'wide':'';d.innerHTML=btn('close','×','close')+html;d.scrollTop=0;d.querySelector('button').focus({preventScroll:true})
}
function closeDialog(){$('shroud').hidden=true;document.body.classList.remove('locked');if(focusBefore&&focusBefore.isConnected)focusBefore.focus({preventScroll:true})}
let toastTimer;
function notice(t){$('toast').textContent=t;$('toast').className='on';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',1800)}
function home(){
 g=null;
 const x=readSave(),seg=(a,n,min,v)=>Array.from({length:n-min+1},(_,i)=>btn(a+':'+(i+min),i+min,v===i+min?'sel':'')).join('');
 main(`<div class="landing"><div class="jacket"><img width="666" height="636" src="jacket.webp" alt="WHIRLING WITCHCRAFT"><div class="embers"></div></div>
 <section class="setup paper"><small>WHIRLING WITCHCRAFT　／　非公式版</small>
 <h1>ワーリング・<wbr>ウィッチクラフト</h1>
 <p>右隣の作業台から素材をあふれさせて、<br>魔法陣に5個集めよう。</p>
 ${x?btn('resume','続きから　·　第'+x.round+'ラウンド','primary full'):''}
 <div class="field"><b>全員の席数</b><div class="seg">${seg('n',5,2,cfg.n)}</div></div>
 <div class="field"><b>人間の人数</b><div class="seg">${seg('h',cfg.n,1,cfg.h)}</div></div>
 <div class="field"><b>魔女カード</b><div class="seg">${btn('basic','見習い',cfg.advanced?'':'sel')}${btn('adv','上級',cfg.advanced?'sel':'')}</div></div>
 <div class="prompt">${cfg.advanced?'12種の魔女から各自2枚引き、1枚を選択。':'全員が見習い。1度だけ手札を交換できます。'}</div>
 ${btn('start',(x?'新しく始める':'対戦開始')+'　›　'+cfg.h+'人 ＋ CPU '+(cfg.n-cfg.h)+'人',x?'full':'primary full')}
 <div class="fine">${cfg.h>1?'同じ端末で交代します。':''}レシピは原作の60枚です。 ${btn('guide','詳細','text')}</div>
 </section></div><footer><nav><a href="${pdf}" target="_blank" rel="noopener">公式説明書 PDF ↗</a><a href="https://tabletopia.com/games/whirling-witchcraft" target="_blank" rel="noopener">Tabletopia ↗</a><a href="stardust.html">星屑のまわし鍋 ›</a></nav>Game by Erik Andersson Sundén　·　Illustration by Weberson Santiago<br>© 2021 Alderac Entertainment Group</footer>`)
}
const now=()=>g.ps[g.i],right=()=>target(g,g.i),left=()=>g.ps[(g.i+g.n-1)%g.n];
const labels={dare:'公開前の追加効果',witch:'魔女を選ぶ',force:'作業台に3個追加',pick:'レシピを1枚選ぶ',arc:'アルカナを使う',brew:'素材を調合する',gift:'魔法陣へ移す',result:'鍋の受け渡し'};
function phase(name){
 g.phase=name;g.queue=g.ps.map((_,i)=>i);
 if(['arc','brew'].includes(name))g.queue.sort((i,j)=>g.ps[i].picked.id-g.ps[j].picked.id||i-j);
 advance()
}
function advance(){
 undo=[];
 while(g.queue.length){
  g.i=g.queue.shift();const p=now(),q=right();
  if(g.phase==='force'&&p.k!==6)continue;
  if(g.phase==='dare'&&!p.random)continue;
  if(g.phase==='arc'&&!p.extra&&!p.brewer&&!sum(p.pending))continue;
  if(g.phase==='dare')p.extra=true;
  if(!p.cpu){g.mask=g.h>1;render(true);return}
  if(g.phase==='witch')setup(p,choose(p.choice));
  if(g.phase==='force')force(g,g.i,best(all,t=>p.s[t]+3<=cap[t]?cap[t]-p.s[t]+Math.random():-99));
  if(g.phase==='pick')cpuPick(g,p,q);
  if(g.phase==='dare'){power(p,0,best(all,t=>value(one(t),q)));p.extra=false}
  if(g.phase==='arc')cpuArc(p,q);
  if(g.phase==='brew'){automate(p,q);collect(p);if(p.k===7&&p.pot.every(Boolean))power(p,4,best(all,t=>cap[t]-q.s[t]))}
 }
 if(g.phase==='witch'){fresh(g);phase('force')}
 else if(g.phase==='force')phase('pick');
 else if(g.phase==='pick')phase('dare');
 else if(g.phase==='dare'){g.ps.forEach(reveal);phase('arc')}
 else if(g.phase==='arc')phase('brew');
 else {settle(g);g.mask=false;render(true);showFlight()}
}
function begin(){closeDialog();g=create(cfg.n,cfg.h,cfg.advanced);if(g.advanced)phase('witch');else {fresh(g);phase('force')}}
function board(p,compact=false){
 return `<div class="board ${compact?'mini':''}"><div class="score"><b>${p.name}</b><span class="circle">✧ ${sum(p.circle)} / 5</span></div>
 ${all.map(i=>`<div class="row">${sym(i)}<span class="cubes col${i}">${Array.from({length:cap[i]},(_,j)=>'<i class="'+(j<p.s[i]?'lit':'')+'"></i>').join('')}</span><b>${p.s[i]}<small>/${cap[i]}</small></b></div>`).join('')}</div>`
}
function portrait(k){
 const j=({11:1,8:2,7:3,10:4,12:5,6:6,4:7,9:8})[k];
 if(k===0)return '<img class="portrait" src="apprentice.webp" alt="">';
 if(!j)return sym(({1:1,2:0,3:4,5:3})[k],'portrait');
 const size=j<=4?33:j===5?83:j===6?104:125;
 return '<i class="portrait" style="background-image:url(portraits.webp);background-size:'+1056/size*100+'% auto;background-position:'+((j-.5)*132-size/2)/(1056-size)*100+'% center"></i>'
}
const talent=p=>powers[p.k][0]+(p.spent?'（使用済）':'');
const arcLine=p=>`<div class="counts">${p.count.map((v,i)=>`<span>${sym(5+i)}${v}${p.pending[i]&&g.phase==='arc'?' ✦':''}</span>`).join('')}</div>`;
function details(){
 const open=['arc','brew','gift','result'].includes(g.phase);
 modal('<h2>みんなの作業台</h2><p>上から順に右隣へ渡し、最後は先頭へ戻ります。</p>'+g.ps.map((p,i)=>`<section class="detail">${board(p)}<b>${talent(p)}</b> ${arcLine(p)}<p>${powers[p.k][2]}</p>魔法陣 ${pieces(p.circle)}
 ${open?'<p>公開番号 '+p.picked.id+'　'+(g.phase==='result'?'送った鍋 '+pieces(p.pot):'鍋と生成物 '+pieces(add(p.pot,p.out)))+'</p>':''}
 <div class="grid">${p.cards.map(c=>recipe(c,'',c.used?'使用済':'')).join('')}</div></section>`).join(''),true)
}
function insight(p,q,s){
 const v=add(p.pot,p.out),r=best(all,i=>q.s[i]/cap[i]+v[i]/cap[i]);
 const msg=s==='pick'?'右隣の'+types[r]+'はあと'+(cap[r]-q.s[r])+'個で満杯。余った分はあなたの得点です。':s==='brew'?'今のまま相手の作業台が変わらなければ、あふれる素材は'+sum(v.map((n,i)=>Math.max(0,n+q.s[i]-cap[i])))+'個。':'アルカナはこの回だけ。秘薬で鍋に入れた素材は調合には使えません。';
 return '<div class="hint"><img alt="" src="'+(s==='brew'?'guest':'scholar')+'.webp"><div><b>'+(s==='pick'?'右隣の空き枠':s==='brew'?'鍋を送る前に':'魔女の手引き')+'</b><p>'+msg+'</p></div></div>'
}
function render(reset=false){
 storeGame();
 if(g.phase==='result'){results();return}
 const p=now(),q=right(),s=g.phase;
 if(g.mask){main(`<div class="pass paper"><img src="guest.webp" alt=""><small>次のプレイヤー</small><h2>${p.name}さんに交代</h2><p>${labels[s]}番です。<br>本人だけが画面を見てください。</p>${btn('unmask','手番を始める','primary full')}</div>`,true);return}
 if(s==='witch'){
  main(`<section class="select paper"><small>${p.name}　／　上級</small><h2>今夜の魔女を選ぶ</h2><div class="pair">${p.choice.map(k=>btn('witch:'+k,`${portrait(k)}<h3>${powers[k][0]}</h3><div>${pieces(Array.from(powers[k][1],Number))}</div><p>${powers[k][2]}</p><b>この魔女にする ›</b>`)).join('')}</div></section>`,true);return
 }
 let html='',bottom='',action='';
 if(s==='force')html='<p>同じ種類を3個取ります。あふれた分は左隣の得点です。</p>'+choices('force');
 if(s==='pick'&&p.random){html='<p>命知らずで引いたカードです。向きを決めてください。</p><div class="faces">'+[p.hand[0],rotate(p.hand[0])].map((card,i)=>recipe(card,'pick:0:'+i,i?'反転で決定':'通常で決定')).join('')+'</div>'}
 else if(s==='pick'){
  html=`<div class="grid">${p.hand.map((c,j)=>recipe(c,'choose:'+j,blank(c)?'アルカナだけ':canTurn(p,c)?'反転可':'この向きで出す')).join('')}</div>
  <p class="tip">公開後は向きが固定されます。斜線はどちらか1個。</p>`;
  if(!p.k&&!p.spent)bottom=btn('askredraw','手札を全交換 ・ 1回限り');
  if(p.k===12)bottom=btn('risk','ランダムに出す ＋ 追加アルカナ');
  if(p.cards.length)html+='<details><summary>場に残っているレシピ　'+p.cards.length+'枚</summary><div class="grid">'+p.cards.map(c=>recipe(c,'','場')).join('')+'</div></details>'
 }
 if(s==='arc'||s==='dare'){
  html='<p>この回だけ使えます。使わずに進むこともできます。</p>';
  if(p.extra)html+='<h3>命知らずの追加効果</h3>'+arc.map((v,i)=>btn('extra:'+i,sym(i+5)+v)).join('');
  for(let j=0;j<4;j++){
   if(j===3?!p.brewer:!p.pending[j])continue;
   html+='<h3>'+sym(j===3?5:j+5)+['秘薬　鍋へ1個','カラス　作業台からあと'+(p.pending[1]*2-(p.raven||0))+'個まで除く','魔術書　1種類を何度でも使用','醸造家　作業台から鍋へあと'+p.brewer+'個まで'][j]+'</h3>'+choices('arc:'+j,i=>(j===1||j===3)&&!p.s[i]||j===2&&p.book[i])
  }
  if(!p.extra&&!p.brewer&&!sum(p.pending))html+='<h3>効果を適用しました</h3>';
  bottom=btn('undo','戻す','',!undo.length)+btn('endArc',s==='dare'?'公開へ　›':'調合へ　›','primary')
 }
 if(s==='brew'){
  const ready=p.cards.map(c=>plans(p,c).length);
  html=`<div class="grid">${p.cards.map((c,j)=>recipe(c,'use:'+j,c.used?'使用済':ready[j]?'調合する':blank(c)?'アルカナだけ':'素材不足',!ready[j])).join('')}</div>
  <p class="tip">${ready.some(Boolean)?'使う順番は自由。生成物は次の調合にも使えます。':'使えるレシピがありません。'} 残った生成物はすべて鍋に入ります。</p>`;
  if(p.k===9&&!p.scholar)html+=btn('scholar','マンドレイク2個で魔術書を使う','full',!plans(p,spell).length);
  bottom=btn('undo','戻す','',!undo.length)+btn('auto','自動調合','',!ready.some(Boolean))+btn('finish','鍋を渡す　›','primary')
 }
 if(s==='gift'){html='<p>よろず魔女の能力で鍋の1個を得点にできます。</p>'+choices('gift');bottom=btn('gift:-1','使わずに渡す')}
 const output=s==='pick'||s==='force'?'':`<div class="tray"><div><span>生成物</span>${pieces(p.out,'まだありません')}</div><div id="pot"><img src="brewpot.webp" alt="鍋">${pieces(p.pot,'空')}</div>${sum(p.book)?'<div>魔術書 ∞ '+pieces(p.book)+'</div>':''}</div>`;
 main(`<div class="bar">${btn('menu','中断')}<span>${p.name}　·　${g.n}人戦</span>${btn('all','全員の場 ›')}</div>
 <div class="table"><aside><div class="boards">${board(p)}${board(q,true)}</div>
 <div class="stat paper">${btn('power',portrait(p.k)+talent(p)+' ›','text')}${arcLine(p)}</div>
 <div class="direction">左の ${left().name} から受け取り、右の ${q.name} へ</div></aside>
 <section class="work paper"><div class="sectionhead"><h2>${labels[s]}</h2><small>${s==='pick'?'研究':s==='force'?'準備':s==='dare'?'命知らず':'公開 '+p.picked.id+'番'}</small></div>
 ${output}${html}${bottom?'<div class="actions">'+bottom+'</div>':''}${['pick','brew','arc'].includes(s)?insight(p,q,s):''}</section></div>`,reset)
}
function choices(a,disabled=()=>false){return '<div class="choices">'+all.map(i=>btn(a+':'+i,sym(i)+'<small>'+types[i]+'</small>','',disabled(i))).join('')+'</div>'}
function results(){
 let winners=g.win,win=winners.length>0;
 main(`<section class="results paper"><div class="resulthead"><img src="${win?'guest':'scholar'}.webp" alt=""><div><small>${win?'魔法陣が完成しました':'第 '+g.round+' ラウンド'}</small><h2>${win?winners.join('・')+(winners.length>1?' の同時勝利！':' の勝利！'):'鍋を右隣へ'}</h2><p>${win?'得点 → 種類数 → 作業台の少なさで判定。':'あふれた分は送り主の魔法陣へ。'}</p></div></div>
 ${g.ship.map((x,i)=>{const p=g.ps[i];return `<div class="line" style="--delay:${i*.11}s"><div class="score"><b>${p.name} → ${target(g,i).name}</b><span class="circle">${sum(p.circle)} / 5</span></div>
 <div class="sent"><img src="brewpot.webp" alt="鍋">${pieces(x.sent,'空の鍋')}<strong>＋${sum(p.bonus)}点</strong></div>
 ${sum(x.overflow)?'<div>あふれた素材　'+pieces(x.overflow)+'</div>':''}${sum(x.other)?'<div>能力による得点　'+pieces(x.other)+'</div>':''}
 ${win?'<p>魔法陣 '+pieces(p.circle)+'　'+score(p)[1]+'種類 ／ 作業台 '+sum(p.s)+'個</p>':''}</div>`}).join('')}
 <div class="actions">${btn('menu','ホーム')}${btn('all','全員の場')}${btn(win?'again':'next',win?'もう一戦':'手札を左へ　›','primary')}</div></section>`,true)
}
function checkpoint(){undo.push(copy(now()))}
function confirmBox(head,prompt,act,t='決定'){modal('<h2>'+head+'</h2><p>'+prompt+'</p><div class="actions">'+btn('close','キャンセル')+btn(act,t,'primary')+'</div>')}
function pickFace(j){
 const p=now(),c=p.hand[j],can=canTurn(p,c);
 modal('<h2>'+(can?'向きを決めて伏せる':'このレシピを伏せる')+'</h2><p>'+(blank(c)?'調合はできません。秘薬・カラス・魔術書を2個ずつ数えます。':'上が必要な素材、下が生成物です。今は使えなくても場に残ります。')+'</p><div class="faces">'+[c,...(can?[rotate(c)]:[])].map((card,i)=>recipe(card,'pick:'+j+':'+i,(i?'反転':'通常')+'で決定')).join('')+'</div>')
}
function planMenu(j){
 const p=now(),c=j===-1?spell:p.cards[j];
 variations=plans(p,c);if(!variations.length)return;
 if(variations.length===1){perform(j,0);return}
 let groups=new Map();
 variations.forEach((v,i)=>{let k=v.gain.join();if(!groups.has(k))groups.set(k,i)});
 if(groups.size>1)modal('<h2>何を作りますか</h2><div class="plans">'+[...groups.values()].map(i=>btn('gain:'+j+':'+i,pieces(variations[i].gain))).join('')+'</div>');
 else costMenu(j,0)
}
function costMenu(j,index){
 const p=now(),gain=variations[index].gain;
 const vs=variations.map((v,i)=>({...v,i})).filter(v=>v.gain.join()===gain.join());
 if(vs.length===1){perform(j,vs[0].i);return}
 modal('<h2>何を使いますか</h2><p>作るもの　'+(j===-1?'魔術書':pieces(gain))+'</p><div class="plans">'+vs.map(v=>btn('pay:'+j+':'+v.i,[diff(p.s,v.s),diff(p.out,v.out),v.stock].map((a,i)=>sum(a)?'<span>'+['作業台','生成物','魔術書'][i]+' '+pieces(a)+'</span>':'').join(''))).join('')+'</div>')
}
function perform(j,k){
 const p=now(),v=variations[k];
 if(j===-1){modal('<h2>魔術書学者</h2><p>この回、何度でも使える素材を選びます。</p>'+choices('study:'+k,i=>p.book[i]));return}
 closeDialog();checkpoint();use(p,p.cards[j],v);render();burst('pot',1);chime([392,587,784])
}
function complete(){
 const p=now();collect(p);
 if(p.k===7&&p.pot.every(Boolean)){g.phase='gift';render(true)}else advance()
}
function endArc(p){p.pending=[0,0,0];p.raven=0;p.extra=false;p.brewer=0;advance()}
function dispatch(key){
 const [a,x,y]=key.split(':'),j=Number(x),t=Number(y),p=g&&now();
 if(a==='close')return closeDialog();
 if(a==='guide')return modal($('guide').innerHTML,true);
 if(a==='audio'){
  try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();audio.resume();sound=!sound;$('audio').textContent='音 '+(sound?'ON':'OFF');chime([523,784])}catch{notice('音声を使えない環境です')}return
 }
 if(a==='n'){cfg.n=j;cfg.h=Math.min(cfg.h,j);return home()}
 if(a==='h'){cfg.h=j;return home()}
 if(a==='basic'||a==='adv'){cfg.advanced=a==='adv';return home()}
 if(a==='start'&&readSave()&&!readSave().win?.length)return confirmBox('新しく始めますか','保存中の対戦を上書きします。','begin','新しく始める');
 if(a==='begin'||a==='start')return begin();
 if(a==='resume'){g=readSave();if(!g)return home();undo=[];if(g.h>1&&g.phase!=='result')g.mask=true;return render(true)}
 if(a==='menu'){storeGame();window.scrollTo(0,0);return home()}
 if(a==='again'){cfg={n:g.n,h:g.h,advanced:g.advanced};return begin()}
 if(a==='unmask'){g.mask=false;return render(true)}
 if(a==='all')return details();
 if(a==='power')return modal('<h2>'+talent(p)+'</h2>'+portrait(p.k)+'<p>'+powers[p.k][2]+'</p><h3>アルカナの累計</h3>'+arcLine(p)+'<p>左から秘薬・カラス・魔術書。偶数に届くか、またぐと使えます。</p>');
 if(a==='witch'){setup(p,j);return advance()}
 if(a==='force'){force(g,g.i,j);return advance()}
 if(a==='choose')return pickFace(j);
 if(a==='askredraw')return confirmBox('手札をすべて交換','この対戦で1度だけ使えます。','redraw','4枚引き直す');
 if(a==='redraw'){closeDialog();redraw(g,p);return render()}
 if(a==='risk')return confirmBox('ランダムに1枚伏せる','1枚を無作為に選びます。公開前に好きなアルカナを追加で1回使えます。','random','伏せる');
 if(a==='random'){closeDialog();p.random=true;p.hand=shuffle(p.hand);if(p.hand[0].rev)return render();selectCard(p,0);return advance()}
 if(a==='pick'){closeDialog();selectCard(p,j,t);chime([294,440,587]);return advance()}
 if(a==='extra'){checkpoint();p.extra=false;p.pending[j]++;return render()}
 if(a==='arc'){
  checkpoint();power(p,j,t);
  if(j===1){p.raven=(p.raven||0)+1;if(p.raven===2){p.pending[1]--;p.raven=0}}
  else if(j!==3)p.pending[j]--;
  render();chime([523,659,988]);return burst('pot',1)
 }
 if(a==='endArc'&&(sum(p.pending)||p.extra||p.brewer))return confirmBox('効果を残して進みますか','残った効果は持ち越せません。','skipArc','進む');
 if(a==='skipArc'||a==='endArc'){closeDialog();return endArc(p)}
 if(a==='use')return planMenu(j);
 if(a==='gain')return costMenu(j,t);
 if(a==='pay')return perform(j,t);
 if(a==='scholar')return planMenu(-1);
 if(a==='study'){checkpoint();const v=variations[j];p.s=v.s;p.out=v.out;p.scholar=true;p.book[t]=1;closeDialog();return render()}
 if(a==='auto'){checkpoint();automate(p,right());render();burst('pot',1);chime([392,494,587,784]);return}
 if(a==='undo'&&undo.length){g.ps[g.i]=undo.pop();return render()}
 if(a==='finish'){
  const v=add(p.out,p.pot);return confirmBox(right().name+' に渡す','鍋の中身　'+pieces(v,'空の鍋')+'<br>確定後はこの回の調合を変更できません。','send','確定')
 }
 if(a==='send'){closeDialog();return complete()}
 if(a==='gift'){if(j>=0)power(p,4,j);return advance()}
 if(a==='next'){pass(g);phase('force');chime([330,440]);return}
}
document.addEventListener('click',e=>{
 let b=e.target.closest('button[data-a]');
 if(e.target===$('shroud'))return closeDialog();
 if(!b||b.disabled||(!$('shroud').hidden&&!$('dialog').contains(b)))return;
 dispatch(b.dataset.a)
});
document.addEventListener('keydown',e=>{
 if($('shroud').hidden)return;
 if(e.key==='Escape')closeDialog();
 if(e.key==='Tab'){
  const a=Array.from($('dialog').querySelectorAll('button:not(:disabled),a'));let k=a.indexOf(document.activeElement)+(e.shiftKey?-1:1);
  e.preventDefault();a[(k+a.length)%a.length].focus()
 }
});
function chime(notes){
 if(!sound||!audio)return;
 notes.forEach((hz,j)=>{
  const time=audio.currentTime+.09*j;
  [1,2.01,3.98].forEach((f,k)=>{
   const o=audio.createOscillator(),v=audio.createGain();o.frequency.value=f*hz;v.gain.setValueAtTime(.001,time);v.gain.exponentialRampToValueAtTime(.075/(k+1),time+.013);v.gain.exponentialRampToValueAtTime(.0001,time+.55);o.connect(v);v.connect(audio.destination);o.start(time);o.stop(time+.57)
  })
 })
}
let frame;
function burst(id,strength){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const cv=$('sparks'),ctx=cv.getContext('2d'),r=$(id).getBoundingClientRect(),w=innerWidth,h=innerHeight,ratio=Math.min(2,devicePixelRatio||1);
 const x=r.left+r.width*.5,y=Math.max(90,Math.min(h*.66,r.top+Math.min(145,r.height*.45)));
 cv.width=w*ratio;cv.height=h*ratio;ctx.scale(ratio,ratio);
 const motes=Array.from({length:strength*46},(_,j)=>{
  const a=Math.random()*6.283,s=40+Math.random()*105*strength;
  return [s*Math.sin(a),s*Math.cos(a)-115,Math.random()*3+1,['#fff2ad','#fced62','#fa7855','#92fce1'][j%4]]
 });
 cancelAnimationFrame(frame);const start=performance.now();
 function paint(t){
  const dt=(t-start)/1000;ctx.clearRect(0,0,w,h);if(dt>1.25)return;
  ctx.globalAlpha=Math.min(1,(1.25-dt)*1.3);
  ctx.strokeStyle='#ffe587';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x,y,Math.max(0,dt)*108,0,Math.PI*2);ctx.stroke();
  for(const [vx,vy,size,col] of motes){
   ctx.save();ctx.fillStyle=col;ctx.translate(x+vx*dt,y+vy*dt+128*dt*dt);ctx.rotate(4*dt);ctx.beginPath();for(let k=0;k<8;k++){const rad=k%2?size*.38:size*1.75;ctx.lineTo(rad*Math.cos(k*Math.PI/4),rad*Math.sin(k*Math.PI/4))}ctx.fill();ctx.restore()
  }
  frame=requestAnimationFrame(paint)
 }
 frame=requestAnimationFrame(paint)
}
function showFlight(){animatePots();chime(g.win.length?[392,494,587,784,988,1175]:[262,330,392,523]);burst('main',g.win.length?3:1)}
home();
// Use the actual ingredients and overflow from each pass, including tied finishes.
function animatePots(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const colors=['#19112b','#fff9e2','#fa3e3a','#3388ec','#86c735'];
 document.querySelectorAll('.line').forEach((row,i)=>{
  const sent=row.querySelector('.sent'), score=row.querySelector('.circle');
  if(!sent.animate)return;
  const x=g.ship[i],time=230+i*125;
  const w=sent.clientWidth-66;
  const pot=sent.querySelector('img');
  pot.style.animation='none';
  pot.animate([{transform:'translate(0,0)'},{transform:'translate('+w*.48+'px,-18px) rotate(9deg)',offset:.38},{transform:'translate('+w+'px,-1px) rotate(32deg)',offset:.68},{transform:'translate(0,0)'}],{duration:1010,delay:time,easing:'ease-in-out'});
  let k=0;
  x.sent.forEach((v,t)=>{
   for(let j=0;j<v;j++){
    const overflow=j<x.overflow[t],dot=document.createElement('i');
    dot.className='flying';dot.style.background=colors[t];sent.appendChild(dot);
    const d=time+40*(k++%9),end=overflow?-43:10;
    const fx=dot.animate([{transform:'translate(0,0)',opacity:0},{opacity:1,offset:.16},{transform:'translate('+w*.52+'px,-27px) rotate(160deg)',offset:.44,opacity:1},{transform:'translate('+w+'px,0) rotate(270deg)',offset:.76,opacity:1},{transform:'translate('+(w+(overflow?16:-12))+'px,'+end+'px) rotate(420deg)',opacity:0}],{duration:940,delay:d,easing:'ease-in-out'});
    fx.onfinish=()=>dot.remove()
   }
  });
  if(sum(g.ps[i].bonus)>0)score.animate([{transform:'scale(1)'},{transform:'scale(1.23)',color:'#fff',background:'#b32c48',boxShadow:'0 0 19px #fcb02b'},{transform:'scale(1)'}],{delay:time+840,duration:590})
 })
}
