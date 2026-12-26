'use strict';
const $ = id => document.getElementById(id);
const colors=['炎','葉','雫'], nights=[1,1,-1,1,-1,-1,1], names=['コハク','ミント','ルリ','スミレ','ユズ'];
const key='playroom.star-kettle.1';
const zero=()=>[0,0,0], total=a=>a.reduce((x,y)=>x+y,0);
const rand=n=>Math.floor(Math.random()*n);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const types=['双子星','流れ星','星の橋','三日月','北極星','六花'];
function spell(target,kind){
  const a=target,b=(a+1+rand(2))%3,c=3-a-b;
  const [cost,out]=[
    [[b],[a,a]],[[b],[a,c]],[[b,c],[a,a,a]],
    [[b,b],[a,a,c]],[[b,c],[a,a,b,c]],[[b],[a,b]]
  ][kind];
  return {name:colors[a]+'の'+types[kind],cost,out};
}
function offer(){
  const kinds=shuffle([0,1,2,3,4,5]);
  return shuffle([0,1,2].map((c,i)=>spell(c,kinds[i])));
}
const blank=()=>({pick:-1,steps:[],guard:-1});
function startNight(g){
  g.star=rand(3);
  g.people.forEach(p=>p.offer=offer());
  g.active=0;g.moves=[];g.edit=blank();g.mode=g.humans>1?'pass':'act';
}
function create(n,h,level){
  const g={humans:h,level,night:0,log:[],people:Array.from({length:n},(_,i)=>({
    name:i<h?(h===1?'あなた':'プレイヤー'+(i+1)):'CPU '+names[i-h],shelf:[2,2,2],score:0,book:[]}))};
  startNight(g);return g;
}
function neighbor(g,i,way=1){
  return (i+nights[g.night]*way+g.people.length)%g.people.length;
}
function apply(state,card,potFirst){
  const shelf=state.shelf.slice(),pot=state.pot.slice();
  const [first,last]=potFirst?[pot,shelf]:[shelf,pot];
  for(const c of card.cost){
    if(first[c])first[c]--;
    else if(last[c])last[c]--;
    else return null;
  }
  card.out.forEach(c=>pot[c]++);
  return {shelf,pot};
}
function preview(g,i,move){
  const p=g.people[i],cards=p.book.slice();
  if(move.pick>=0)cards.push(p.offer[move.pick]);
  let s={shelf:p.shelf.slice(),pot:zero()};s.pot[g.star]++;
  const used=new Set();
  for(const [idx,first] of move.steps){
    if(used.has(idx)||!cards[idx])throw Error('Invalid spell');
    s=apply(s,cards[idx],first);
    if(!s)throw Error('Missing stars');
    used.add(idx);
  }
  return {...s,cards,used};
}
const rainbow=pot=>pot.every(v=>v>0)?2:0;
function receive(shelf,pot,guard){
  const lost=zero(),saved=Number(pot[guard]>0);
  const after=shelf.map((v,c)=>{
    const count=v+pot[c]-(c===guard?saved:0);
    lost[c]=Math.max(0,count-4);
    return count-lost[c];
  });
  return {after,lost,saved};
}
// Enumerate legal chains, including the decision to stop. No private opponent moves are read.
function plan(g,i,pick=-1,level=g.level){
  const p=g.people[i],target=g.people[neighbor(g,i)],source=g.people[neighbor(g,i,-1)];
  const risk=colors.map((_,c)=> (g.star===c?1:0)+source.book.reduce((n,x)=>n+x.out.filter(v=>v===c).length*.65,0));
  let best=-Infinity,answer;
  function visit(move,s){
    const guardScore=s.shelf.map((v,c)=>v*.35+risk[c]+Math.random()*(level===0?5:.38));
    const guard=guardScore.indexOf(Math.max(...guardScore));
    let value=rainbow(s.pot)*.96+total(s.pot)*.12;
    s.pot.forEach((n,c)=>{
      const room=4-target.shelf[c];
      value+=Math.max(0,n-room-.7)*1.8+n*(4-room)*.055;
      if(level===2){
        const canSpend=target.book.some(x=>x.cost.includes(c));
        value-=(canSpend && n>room) ? 0.38 : 0;
        value-=Math.max(0,s.shelf[c]+risk[c]-(guard===c?1:0)-3.5)*.9;
        value+=Math.min(1,s.shelf[c])*.15;
      }
    });
    value+=Math.random()*[5.5,1.2,.15][level];
    if(value>best){best=value;answer={...move,guard}}
    s.cards.forEach((card,idx)=>{
      if(s.used.has(idx))return;
      const a=apply(s,card,false),b=apply(s,card,true);
      if(!a)return;
      for(const first of [false,true]){
        if(first&&a.shelf.every((x,c)=>x===b.shelf[c]))continue;
        const next={...move,steps:[...move.steps,[idx,first]]};
        visit(next,{...(first?b:a),cards:s.cards,used:new Set([...s.used,idx])});
      }
    });
  }
  for(const k of pick<0?[0,1,2]:[pick]){
    const move={...blank(),pick:k};visit(move,preview(g,i,move));
  }
  return answer;
}
function resolve(g){
  for(let i=g.humans;i<g.people.length;i++)g.moves[i]=plan(g,i);
  const states=g.moves.map((m,i)=>preview(g,i,m));
  const round=states.map((s,i)=>{
    const to=neighbor(g,i),guard=g.moves[to].guard;
    const {after,lost,saved}=receive(states[to].shelf,s.pot,guard);
    const combo=rainbow(s.pot),points=total(lost)*2+combo;
    return {to,after,guard,lost,saved,points,combo,pot:s.pot,spell:s.cards.at(-1).name,
      chain:g.moves[i].steps.map(([j])=>s.cards[j].name)};
  });
  round.forEach((r,i)=>{
    g.people[r.to].shelf=r.after;
    g.people[i].score+=r.points;
    g.people[i].book=states[i].cards.slice(-2);
  });
  g.log.push(round);g.mode=g.night===nights.length-1?'end':'result';
}
function commit(g){
  if(g.mode!=='act'||g.edit.pick<0||g.edit.guard<0)return;
  g.moves[g.active]=g.edit;
  if(g.active+1===g.humans)resolve(g);
  else{g.active++;g.mode='pass';g.edit=blank()}
}
function advance(g){if(g.mode==='result'){g.night++;startNight(g)}}
// UI
const home=$('home'),board=$('table');
let game=null,n=4,h=1,level=1,potFirst=false,thinking=false;
const difficulty=['やさしい','ふつう','手ごわい'];
try{game=JSON.parse(localStorage.getItem(key));if(game){n=game.people.length;h=game.humans;level=game.level}}catch{game=null}
function save(){
  try{localStorage.setItem(key,JSON.stringify(game))}catch{board.insertAdjacentHTML('beforeend','<p>この端末では保存できません。</p>')}
}
function help(practice){
  $('rules').hidden=practice;$('practice').hidden=!practice;
  $('help').showModal();$('help').scrollTop=0;
}
$('guide').onclick=()=>help(!board.hidden);
$('read').onclick=()=>help(false);
$('learn').onclick=()=>help(true);
const button=(action,label,cls='',disabled=false,selected=null)=>'<button data-act="'+action+'" class="'+cls+'"'+(disabled?' disabled':'')+(selected===null?'':' aria-pressed="'+selected+'"')+'>'+label+'</button>';
function setup(){
  board.hidden=true;home.hidden=false;board.innerHTML='';
  const row=(text,id,choices,val)=>'<div class="setting"><b>'+text+'</b><div class="buttons">'+choices.map(([v,label])=>button(id+v,label,'',false,v===val)).join('')+'</div></div>';
  $('options').innerHTML=row('全席','n',[2,3,4,5].map(x=>[x,x]),n)+row('人間','h',Array.from({length:n},(_,i)=>[i+1,i+1]),h)+(h<n?row('CPU','l',difficulty.map((t,i)=>[i,t]),level):'');
  $('roster').textContent='人間 '+h+'人 ＋ CPU '+(n-h)+'人';
  const resumable=game&&game.mode!=='end';
  $('resume').innerHTML=resumable?button('resume','第'+(game.night+1)+'夜から再開　・　'+game.people.length+'人卓','gold'):'';
  $('start').textContent=resumable?'新しい対戦を始める':'対戦を始める';
}
home.addEventListener('click',e=>{
  const a=e.target.closest('[data-act]')?.dataset.act;
  if(!a)return;
  if(a==='resume'){render(true);return}
  if(a[0]==='n'){n=+a[1];h=Math.min(h,n)}
  if(a[0]==='h')h=+a[1];
  if(a[0]==='l')level=+a[1];
  setup();
});
function begin(){game=create(n,h,level);potFirst=false;render(true)}
$('start').onclick=()=>{
  if(game&&game.mode!=='end'&&!confirm('保存中の対戦を終了し、新しい対戦を始めますか？'))return;
  begin()
};
const glyphs=['<path d="M13 1Q16 8 19 10C25 20 14 25 7 21Q0 16 8 7L9 12Q14 8 13 1Z"/>','<path d="M3 19Q-1 5 22 2Q23 22 6 21L16 10Z"/>','<path d="M12 1Q3 12 4 16A8 8 0 0 0 20 16Q21 12 12 1Z"/>'];
const icon=c=>'<svg class="c'+c+'" role="img" aria-label="'+colors[c]+'" viewBox="0 0 24 24">'+glyphs[c]+'</svg>';
const icons=arr=>arr.map(icon).join('');
const stock=(arr,cap=false)=>'<span class="stock">'+arr.map((v,c)=>'<span>'+icon(c)+v+(cap?'<em>/4</em>':'')+'</span>').join('')+'</span>';
function recipe(card,note){
  return '<span class="tag">'+note+'</span><strong>'+card.name+'</strong><span class="formula">'+icons(card.cost)+'<i>→</i>'+icons(card.out)+'</span>';
}
function play(g){
  const i=g.active,p=g.people[i],m=g.edit,s=preview(g,i,m),to=neighbor(g,i),from=neighbor(g,i,-1),target=g.people[to],chosen=m.pick>=0;
  let out='<div class="row"><h2>'+p.name+' <small>'+p.score+'点</small></h2>'+button('tip','✦ おすすめ','link')+'</div>';
  out+='<section class="mat"><div class="line"><b>送り先　'+target.name+'</b>'+stock(target.shelf,true)+'</div>';
  out+='<div class="line"><b>自分の棚</b>'+stock(s.shelf,true)+'</div><div class="line kettle"><b>今夜の鍋　'+(rainbow(s.pot)?'3色 +2点':'')+'</b>'+stock(s.pot)+'</div></section>';
  out+='<details><summary>全員の棚と得点　／　受取元は'+g.people[from].name+'</summary>'+g.people.map((q,j)=>'<div class="line"><b>'+q.name+'　'+q.score+'点</b>'+stock(q.shelf)+'</div><div class="muted">'+(q.book.map(b=>b.name).join('・')||'前夜の術なし')+'</div>').join('')+'</details>';
  if(!chosen){
    out+='<h3>1　今夜覚える術を1つ選ぶ</h3><p>左の星を使って、右の星を鍋に作ります。相手の棚で4個に近い色を狙うと得点のチャンス。</p><div class="cards">'+p.offer.map((card,k)=>button('pick'+k,recipe(card,apply(s,card,false)?'すぐ使える':'素材不足'),'card')).join('')+'</div>';
    if(p.book.length)out+='<h3>今夜も使える術</h3><div class="cards">'+p.book.map((card,j)=>'<div class="card">'+recipe(card,j===0&&p.book.length===2?'今夜まで':'継続')+'</div>').join('')+'</div>';
    return out;
  }
  out+='<div class="row"><h3>2　術をタップして調合</h3>'+button('repick','選び直す','link')+'</div><div class="cards">';
  out+=s.cards.map((card,j)=>{
    const used=s.used.has(j),possible=apply(s,card,potFirst);
    const note=used?(m.steps.findIndex(step=>step[0]===j)+1)+'手目　済':possible?(j===p.book.length?'新しい術':'使える'):'素材不足';
    return button('use'+j,recipe(card,note),'card'+(used?' used':''),used||!possible);
  }).join('')+'</div>';
  out+='<div class="row"><div class="buttons">'+button('shelf','棚から優先','',false,!potFirst)+button('pot','鍋から優先','',false,potFirst)+'</div>'+button('undo','↶ 戻す','link',!m.steps.length)+'</div>';
  out+='<h3>3　届いたら1個消す色を選ぶ</h3><div class="buttons">'+colors.map((v,c)=>button('guard'+c,icon(c)+v,'',false,m.guard===c)).join('')+'</div>';
  const label=m.guard<0?'守る色を選んでください':target.name+'へ '+total(s.pot)+'個 渡す　'+(nights[g.night]>0?'→':'←');
  return out+'<div class="dock">'+button('commit',label,'gold',m.guard<0)+'</div>';
}
function report(g,round){
  return round.map((r,i)=>'<div class="transfer"><div class="row"><b>'+g.people[i].name+' → '+g.people[r.to].name+'</b><strong>+'+r.points+'点</strong></div><div class="line">'+stock(r.pot)+'<span>守り '+icon(r.guard)+(r.saved?'成功':'空振り')+'</span></div><div class="muted">'+(r.combo?'3色 +2点　':'')+'あふれ '+(total(r.lost)?r.lost.map((v,c)=>v?colors[c]+v:'').join(' '):'なし')+'　／　'+(r.chain.join(' → ')||'術なし')+'</div></div>').join('');
}
function result(g){
  const ranked=[...g.people].sort((a,b)=>b.score-a.score),end=g.mode==='end';
  const title=end?ranked.filter(p=>p.score===ranked[0].score).map(p=>p.name).join('・')+'の優勝！':'鍋が届きました';
  const ranking=ranked.map(p=>'<div class="line"><b>'+p.name+'</b>'+stock(p.shelf)+'<strong>'+p.score+'点</strong></div>').join('');
  return '<h2>'+title+'</h2><div class="mat">'+ranking+'</div><h3>第'+(g.night+1)+'夜の受け渡し</h3>'+report(g,g.log.at(-1))+g.log.slice(0,-1).map((r,j)=>'<details><summary>第'+(j+1)+'夜の記録</summary>'+report(g,r)+'</details>').join('')+'<div class="dock">'+button(end?'again':'next',end?'同じ設定でもう一度':'次の夜へ','gold')+'</div>';
}
function render(top=false){
  home.hidden=true;board.hidden=false;
  const g=game;
  let html='<div class="row"><small>星屑のまわし鍋　/　第'+(g.night+1)+'夜</small>'+button('exit','中断・設定','link')+'</div>';
  html+='<div class="wind" aria-label="風向き">'+nights.map((v,j)=>'<span class="'+(g.night===j?'now':'')+'">'+(v===1?'→':'←')+'</span>').join('')+'</div>';
  if(g.mode==='pass')html+='<section class="pass"><img src="cover.svg" alt=""><h2>'+g.people[g.active].name+'の番です</h2><p>端末を渡してから手札を開いてください。</p>'+button('show','手札を開く','gold')+'</section>';
  else html+=g.mode==='act'?play(g):result(g);
  board.innerHTML=html;save();if(top)window.scrollTo(0,0)
}
board.onclick=e=>{
  const a=e.target.closest('[data-act]')?.dataset.act;
  if(!a||thinking)return;
  const g=game,m=g.edit;
  if(a==='exit'){setup();$('options').scrollIntoView({block:'center'});return}
  if(a==='again'){begin();return}
  if(a==='next'){advance(g);potFirst=false;render(true);return}
  if(a==='show'){g.mode='act';render(true);return}
  if(g.mode!=='act')return;
  if(a==='commit'){
    thinking=true;commit(g);potFirst=false;render(true);
    setTimeout(()=>{thinking=false},350);return
  }
  if(a==='tip')g.edit=plan(g,g.active,m.pick,2);
  if(a==='repick'){g.edit=blank();potFirst=false}
  if(a.startsWith('pick'))m.pick=+a[4];
  if(a.startsWith('use'))m.steps.push([+a[3],potFirst]);
  if(a==='undo')m.steps.pop();
  if(a==='pot'||a==='shelf')potFirst=a==='pot';
  if(a.startsWith('guard'))m.guard=+a[5];
  render();
};
setup();
