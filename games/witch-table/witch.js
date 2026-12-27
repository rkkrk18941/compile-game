'use strict';
/* ワーリング・ウィッチクラフト — the page: title screen, the phases of a round, and what is written around the table.
   engine.js has the rules, ai.js the CPU players, scene.js the 3D table, cast.js the characters (their pictures and movies are named
   in chara/chara.js). Where 3D cannot run, the same page draws a flat table. */
const VER='20261227c';
const {types,cap,arc,powers,zero,sum,diff,add,copy,shuffle,rotate,blank,canTurn,options,plans,use,create,setup,fresh,force,redraw,selectCard,reveal,power,collect,score,settle,pass,target,spell,all}=WW,AI=WWAI,CAST=WWCAST;
AI.useModels(Object.fromEntries(Object.entries(WWMODELS).map(([n,m])=>[n,m.map(w=>Float64Array.from(w,x=>x/100))])));
const $=id=>document.getElementById(id),saveKey='playroom.ww.table.3',cfgKey='playroom.ww.cfg',pdf='https://www.alderac.com/wp-content/uploads/2025/04/WhirlingWitchcraft_BaseGame_Rulebook_Optimized.pdf';
const LEVEL_NOTE=['','思いつきで選びます。初めての人向けです。','その場でいちばん良さそうな手を選びます。','レシピのつなげ方を全部調べて選びます。','両隣の動きまで読んで選びます。','この先を何百通りも試してから選びます。'];
let g=null,cfg={n:4,h:1,advanced:false,level:2,names:[],who:[0,1,2,3,4]},undo=[],focusBefore,variations=[],warned=false,audio=null,sound=false;
try{const c=JSON.parse(localStorage.getItem(cfgKey));if(c&&c.n>1&&c.n<6&&c.h>0&&c.h<=c.n)cfg={...cfg,...c,level:Math.min(5,Math.max(1,c.level||2))}}catch{}
const clean=s=>String(s||'').replace(/[<>&"'`\\]/g,'').trim().slice(0,8);
cfg.names=(Array.isArray(cfg.names)?cfg.names:[]).map(clean);if(!Array.isArray(cfg.who)||cfg.who.length!==5||new Set(cfg.who).size!==5||cfg.who.some(k=>!(k>=0&&k<CAST.count)))cfg.who=[0,1,2,3,4];

/* ------------------------------------------------------------------ small pieces of HTML */
const btn=(a,t,cls='',disabled=false)=>`<button type="button" class="${cls}" data-a="${a}" ${disabled?'disabled':''}>${t}</button>`;
const sym=(i,s='')=>`<i class="ico ${s} ${i>=5?'sig':''}" style="background-position:${i>=5?(i-5)*50:i*25}% center" title="${i>=5?arc[i-5]:types[i]}" role="img" aria-label="${i>=5?arc[i-5]:types[i]}"></i>`;
const pieces=(v,empty='なし')=>v.map((n,i)=>n?`<span class="piece">${sym(i)}${n}</span>`:'').join('')||`<span class="muted">${empty}</span>`;
const translated=(s,none)=>Array.from(s,c=>c==='*'?'<b class="wild">？</b>':`<span class="unit">${options(c).map(i=>sym(i)).join('<em>／</em>')}</span>`).join('')||'<small>'+none+'</small>';
const mark=c=>c.marks.map((m,i)=>m&&sum(c.marks)>3?'<em>'+m+'</em>'+sym(i+5):sym(i+5).repeat(m)).join('');
function recipe(c,action,sub='',disabled=false){
 const src=c.id<0?'固有':String(c.id).padStart(2,'0');
 const body=blank(c)?'<small>レシピなし</small>':`<span>${translated(c.a,'無料')}</span><span class="arrow" aria-label="から作る"></span><span>${translated(c.b,'なし')}</span>`;
 const inside=`<span class="cardtop"><b>${src}</b><span>${mark(c)}</span></span><span class="scroll">${body}</span><span class="cardfoot">${sub}</span>`;
 return action?btn(action,inside,'card'+(c.used?' done':''),disabled):'<div class="card">'+inside+'</div>'
}
/* a recipe on one line */
const short=c=>`<span class="lc"><b>${String(c.id).padStart(2,'0')}</b>${blank(c)?'アルカナだけ':translated(c.a,'無料')+'<u>→</u>'+translated(c.b,'なし')}<span>${mark(c)}</span></span>`;
const readSave=()=>{try{const o=JSON.parse(localStorage.getItem(saveKey));return o&&o.ps&&o.n===o.ps.length?o:null}catch{return null}};
function storeGame(){try{localStorage.setItem(saveKey,JSON.stringify(g))}catch{if(!warned){warned=true;notice('この端末では自動保存できません')}}}
function main(html,reset=false){$('main').innerHTML=html;$('brand').textContent=g?'第 '+g.round+' ラウンド':'✦　PLAYROOM　✦';if(reset)window.scrollTo(0,0)}
function modal(html,wide=false){
 if($('shroud').hidden)focusBefore=document.activeElement;
 $('shroud').hidden=false;document.body.classList.add('locked');
 const d=$('dialog');d.className=wide?'wide':'';d.innerHTML=btn('close','×','close')+html;d.scrollTop=0;d.querySelector('button').focus({preventScroll:true})
}
function closeDialog(){$('shroud').hidden=true;document.body.classList.remove('locked');if(focusBefore&&focusBefore.isConnected)focusBefore.focus({preventScroll:true})}
let toastTimer;
function notice(t){$('toast').textContent=t;$('toast').className='on';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').className='',1800)}
const choices=(a,off=()=>false)=>'<div class="choices">'+all.map(i=>btn(a+':'+i,sym(i)+'<small>'+types[i]+'</small>','',off(i))).join('')+'</div>';
function portrait(k){
 const j=({11:1,8:2,7:3,10:4,12:5,6:6,4:7,9:8})[k];
 if(k===0)return '<img class="portrait" src="apprentice.webp" alt="">';
 if(!j)return sym(({1:1,2:0,3:4,5:3})[k],'portrait');
 const size=j<=4?33:j===5?83:j===6?104:125;
 return '<i class="portrait" style="background-image:url(portraits.webp);background-size:'+1056/size*100+'% auto;background-position:'+((j-.5)*132-size/2)/(1056-size)*100+'% center"></i>'
}
const talent=p=>powers[p.k][0]+(p.spent?'（使用済）':'');
const arcLine=p=>`<span class="counts">${p.count.map((v,i)=>`<span>${sym(5+i)}${v}${p.pending[i]&&g.phase==='arc'?' ✦':''}</span>`).join('')}</span>`;

/* ------------------------------------------------------------------ title screen */
function home(){
 run++;g=null;busy=false;stage(false);
 const x=readSave(),seg=(a,vs,v)=>vs.map(([k,t])=>btn(a+':'+k,t,v===k?'sel':'')).join(''),upto=(a,b)=>Array.from({length:b-a+1},(_,i)=>[a+i,a+i]),cpus=cfg.n-cfg.h;
 keep();
 main(`<div class="landing"><div class="jacket"><img width="666" height="636" src="jacket.webp" alt="WHIRLING WITCHCRAFT"><div class="embers"></div></div>
 <section class="setup paper"><small>WHIRLING WITCHCRAFT　／　非公式版</small>
 <h1>ワーリング・<wbr>ウィッチクラフト</h1>
 <p>右隣の作業台から素材をあふれさせて、<br>魔法陣に5個集めよう。</p>
 ${x?btn('resume','続きから　·　第'+x.round+'ラウンド','primary full'):''}
 <div class="field"><b>全員の席数</b><div class="seg">${seg('n',upto(2,5),cfg.n)}</div></div>
 <div class="field"><b>人間の人数</b><div class="seg">${seg('h',upto(1,cfg.n),cfg.h)}</div></div>
 <div class="people">${Array.from({length:cfg.h},(_,i)=>`<div class="person c${cfg.who[i]%5}">${btn('cast:'+i,CAST.tag(cfg.who[i])+'<small>変える</small>')}<input data-name="${i}" maxlength="8" autocomplete="off" enterkeyhint="done" aria-label="${i+1}人目の名前" placeholder="${cfg.h>1?(i+1)+'人目の名前':'あなたの名前'}" value="${cfg.names[i]||''}"></div>`).join('')}</div>
 <div class="field"><b>魔女カード</b><div class="seg">${seg('adv',[[0,'見習い'],[1,'上級']],+cfg.advanced)}</div></div>
 ${cpus?`<div class="field levels"><b>CPUの強さ</b><div class="seg">${seg('level',AI.LEVELS.slice(1).map((t,i)=>[i+1,t]),cfg.level)}</div></div>`:''}
 <div class="prompt">${cpus?'<b>CPU '+AI.LEVELS[cfg.level]+'</b>　'+LEVEL_NOTE[cfg.level]+'<br>':''}${cfg.advanced?'魔女は12種から各自2枚引き、1枚を選びます。':'全員が見習い。1度だけ手札を交換できます。'}</div>
 ${btn('start',(x?'新しく始める':'対戦開始')+'　›　'+cfg.h+'人'+(cpus?' ＋ CPU '+cpus+'人':''),x?'full':'primary full')}
 <div class="fine">${cfg.h>1?'同じ端末で交代します。':''}レシピは原作の60枚です。 ${btn('guide','詳細','text')}</div>
 </section></div><footer><nav><a href="${pdf}" target="_blank" rel="noopener">公式説明書 PDF ↗</a><a href="https://tabletopia.com/games/whirling-witchcraft" target="_blank" rel="noopener">Tabletopia ↗</a><a href="chara/">魔女の肖像画 ›</a><a href="stardust.html">星屑のまわし鍋 ›</a></nav>Game by Erik Andersson Sundén　·　Illustration by Weberson Santiago<br>© 2021 Alderac Entertainment Group</footer>`);
 wantTable()
}

function keep(){try{localStorage.setItem(cfgKey,JSON.stringify(cfg))}catch{}}
document.addEventListener('input',e=>{const i=e.target.dataset&&e.target.dataset.name;if(i!==undefined){cfg.names[+i]=clean(e.target.value);keep()}});
/* names and characters go to the seats; two people with the same name get a number */
function seatNames(){
 const used=new Set();let c=0;
 g.ps.forEach((p,i)=>{p.who=cfg.who[i];let t=p.cpu?CAST.name(p.who)||'CPU '+(++c):cfg.names[i]||(g.h>1?'プレイヤー'+(i+1):'あなた');const t0=t;for(let k=2;used.has(t);k++)t=t0.slice(0,7)+k;used.add(t);p.name=t})
}
function castMenu(i){modal('<h2>'+(cfg.names[i]||(cfg.h>1?(i+1)+'人目':'あなた'))+'のキャラ</h2><p>台と鍋の色も、キャラに合わせて変わります。</p><div class="castlist">'+Array.from({length:CAST.count},(_,k)=>btn('pickcast:'+i+':'+k,CAST.tag(k,k===cfg.who[i]?'happy':'normal')+(CAST.name(k)?'<small>'+CAST.name(k)+'</small>':''),'c'+k%5+(k===cfg.who[i]?' sel':''))).join('')+'</div>')}

/* ------------------------------------------------------------------ the 3D table, loaded while the title screen is up */
let table=null,flat=false,loading=null;
function wantTable(){
 if(table||flat||loading)return loading;
 return loading=import('./scene.js?v='+VER).then(m=>m.createTable($('stage'),{onTap:tapped,onScore:scored,face:CAST.canvas,still:window.WW_STILL})).then(t=>{table=t;loading=null},e=>{console.warn('3D table not available',e);flat=true;loading=null})
}
CAST.listen(()=>{if(table)table.faces()});
function stage(on){document.body.classList.toggle('t3',!!(on&&table));$('stage').hidden=!(on&&table);if(!table)return;if(on)table.start();else{table.stop();table.reset()}}

/* ------------------------------------------------------------------ the CPU. The strongest one thinks in a worker while the person is still choosing. */
let worker=null,jobNo=0,think={};const jobs=new Map();
function ask(what,i,o={}){
 const lv=g.level||2,m=AI.mask(g,i),here=ms=>AI.decide(what,m,i,lv,ms?{...o,ms}:o);
 if(lv<5||what!=='pick')return here();
 if(worker===null){try{worker=new Worker('cpu-worker.js?v='+VER);worker.onmessage=e=>{const j=jobs.get(e.data.id);if(j){jobs.delete(e.data.id);j(e.data.act)}};worker.onerror=()=>{worker=false;for(const j of jobs.values())j(null);jobs.clear()}}catch{worker=false}}
 if(!worker)return here(220);
 return new Promise(done=>{const id=++jobNo;jobs.set(id,done);worker.postMessage({id,what,m,i,level:lv,o});setTimeout(()=>{if(jobs.delete(id))done(null)},9000)}).then(a=>a||here(220))
}

/* ------------------------------------------------------------------ the phases of a round */
const now=()=>g.ps[g.i],right=()=>target(g,g.i),left=()=>g.ps[(g.i+g.n-1)%g.n];
const labels={dare:'公開前の追加効果',witch:'魔女を選ぶ',force:'作業台に3個追加',pick:'レシピを1枚選ぶ',arc:'アルカナを使う',brew:'素材を調合する',gift:'魔法陣へ移す',result:'鍋の受け渡し'};
let run=0,busy=false,hint=null,sel=null,look=null,shown=0;
const calm=()=>!!window.WW_STILL||matchMedia('(prefers-reduced-motion: reduce)').matches,wait=ms=>new Promise(r=>setTimeout(r,calm()?0:ms));
function begin(){closeDialog();g=create(cfg.n,cfg.h,cfg.advanced);g.level=cfg.level;seatNames();shown=0;return enter()}
async function enter(){ // from the title screen into a game
 g.ps.forEach((p,i)=>{if(p.who===undefined)p.who=i});CAST.all(g.ps.map(p=>p.who));
 if(loading){const r=++run;main('<div class="pass paper"><h2>卓を用意しています…</h2></div>',true);await loading;if(r!==run||!g)return}
 stage(true);hint={instant:true};undo=[];sel=look=null;busy=false;
 if(g.phase){if(g.h>1&&g.phase!=='result')g.mask=true;if(g.phase==='pick')prepare();return render(true)}
 if(g.advanced)return phase('witch');
 fresh(g);return phase('force')
}
function phase(name){
 g.phase=name;g.queue=g.ps.map((_,i)=>i);sel=look=null;
 if(name==='arc'||name==='brew')g.queue.sort((i,j)=>g.ps[i].picked.id-g.ps[j].picked.id||i-j);
 if(name==='pick')prepare();
 return advance()
}
function prepare(){think={};if(g.level===5)g.ps.forEach((p,i)=>{if(p.cpu&&!p.picked)think[i]=ask('pick',i)})}
async function advance(){
 undo=[];const r=++run,gone=()=>r!==run||!g;
 while(g.queue.length){
  g.i=g.queue.shift();const p=now(),s=g.phase,i=g.i;
  if(s==='force'&&p.k!==6||s==='dare'&&!p.random||s==='arc'&&!p.extra&&!p.brewer&&!sum(p.pending))continue;
  if(s==='dare')p.extra=true;
  if(!p.cpu){busy=false;g.mask=g.h>1&&g.seen!==i;render(true);return}
  if(s==='witch')setup(p,ask('witch',i));
  if(s==='force')force(g,i,ask('force',i));
  if(s==='dare'){power(p,0,ask('dare',i));p.extra=false}
  if(s==='arc')AI.doArcana(p,ask('arc',i));
  if(s==='brew'){AI.doBrew(p,ask('brew',i));collect(p);if(p.k===7&&p.pot.every(Boolean))power(p,4,ask('gift',i))}
  if(s==='pick'){
   let a=think[i]||ask('pick',i);
   if(a.then){busy=true;const t=setTimeout(()=>{if(!gone())thinking()},180);a=await a;clearTimeout(t);if(gone())return}
   if(a.redraw){redraw(g,p);a=await ask('pick',i,{noRedraw:true});if(gone())return}
   if(a.random){p.random=true;const j=Math.floor(Math.random()*p.hand.length),f=a.order&&a.order.find(x=>x>>1===p.hand[j].id);selectCard(p,j,!!(f&1))}
   else selectCard(p,Math.max(0,p.hand.findIndex(c=>c.id===a.id)),a.flip)
  }
 }
 if(g.phase==='witch'){fresh(g);return phase('force')}
 if(g.phase==='force')return phase('pick');
 if(g.phase==='pick')return phase('dare');
 if(g.phase==='dare'){
  g.ps.forEach(reveal);
  if(table){busy=true;opened();await table.sync(snapshot(),{kind:'reveal'});if(gone())return;await wait(450);if(gone())return;busy=false}
  return phase('arc')
 }
 if(g.phase==='arc')return phase('brew');
 return finishRound(gone)
}
async function finishRound(gone){
 if(table){busy=true;say('鍋を右隣へ','<p>できた素材を鍋に入れて、いっせいに渡します。</p>');await table.sync(snapshot(),{kind:'collect'});if(gone())return;await wait(260);if(gone())return}
 settle(g);g.mask=false;storeGame();g.ps.forEach(p=>{if(sum(p.circle)>2)fetchMovie(p.who)});
 if(!table){render(true);showFlight();if(g.win.length){await wait(1700);if(!gone())victory()}return}
 chime([262,330,392,523]);await table.pour(snapshot(),g.ship.map(x=>({points:sum(x.overflow)})));if(gone())return;
 busy=false;render(true);if(g.win.length){chime([392,494,587,784,988,1175]);table.cheer(g.ps.map((p,i)=>g.win.includes(p.name)?i:-1).filter(i=>i>=0));await wait(1500);if(!gone())victory()}
}

/* ------------------------------------------------------------------ the winner's movie. chara/chara.js names the file; until there is one, a stand-in scene plays. */
const film=new Map();let closing=null;
function fetchMovie(k){const u=CAST.movie(k);if(!u||film.has(k))return;const v=document.createElement('video');v.playsInline=true;v.preload='auto';v.src=u;film.set(k,v)}
async function victory(asked){ // several winners with movies of their own are shown one after the other
 if(window.WW_STILL===true&&!asked||!g||!g.win||!g.win.length||closing)return;
 const list=g.ps.filter(p=>g.win.includes(p.name)),own=list.filter(p=>CAST.movie(p.who)),rest=list.filter(p=>!CAST.movie(p.who));
 for(const p of own)await reel([p],true);if(rest.length)await reel(rest,false)
}
function reel(ps,real){return new Promise(done=>{
 const s=$('show'),quick=matchMedia('(prefers-reduced-motion: reduce)').matches;let v=null,timer=0,over=false;
 const end=()=>{if(over)return;over=true;clearTimeout(timer);if(v){v.onended=v.onerror=null;v.pause();v.remove()}s.hidden=true;s.innerHTML='';closing=null;done()};
 const standIn=()=>{ // confetti, rays and the winner jumping for joy
  if(over)return;if(v){v.onended=v.onerror=null;v.remove();v=null}s.classList.remove('real');const say=s.querySelector('[data-a="loud"]');if(say)say.remove();
  s.querySelector('.screen').innerHTML='<div class="rays"></div>'+(quick?'':Array.from({length:46},(_,i)=>`<i class="bit" style="left:${(i*37)%100}%;animation-delay:${-(i*.37%3.4).toFixed(2)}s;animation-duration:${(2.6+i%5*.4).toFixed(1)}s;background:${['#ffd34d','#ff7aa8','#7fe3dc','#b6ef8e','#b9b1ff'][i%5]}"></i>`).join(''))+`<div class="heroes n${Math.min(3,ps.length)}">${ps.map(p=>CAST.tag(p.who,'happy','hero')).join('')}</div>`;
  chime([523,659,784,1047,784,1047]);timer=setTimeout(end,quick?3000:6500);setTimeout(()=>{if(!over)s.onclick=end},900)
 };
 s.onclick=null;s.className='c'+tone(ps[0])+(real?' real':'');s.hidden=false;closing=end;
 s.innerHTML=`<div class="screen"></div><div class="credit"><small>WINNER</small><b>${ps.map(p=>p.name).join('・')}<span>の勝利！</span></b></div><div class="knobs">${real&&!sound?btn('loud','音を出す'):''}${btn('skip','とばす　›')}</div>`;
 if(!real)return standIn();
 fetchMovie(ps[0].who);v=film.get(ps[0].who);v.onended=end;v.onerror=standIn;try{v.currentTime=0}catch{}v.muted=!sound;s.querySelector('.screen').append(v);
 if(v.error)return standIn();const go=v.play();if(go)go.catch(()=>{if(over||!v)return;v.muted=true;const again=v.play();if(again)again.catch(standIn)})
})}

/* ------------------------------------------------------------------ faces: worried when the bench is about to burst, sleepy when there is hardly anything on it */
const tone=p=>(p.who||0)%5;
function mood(i){
 const p=g.ps[i],s=g.phase;if(g.win&&g.win.length)return g.win.includes(p.name)?'happy':sum(p.s)>21?'panic':'normal';
 if(s==='result'&&g.ship&&sum(g.ship[i].overflow))return 'happy';
 if(p.s.some((n,t)=>n>=cap[t]-(t<2?0:1))||['pick','dare','arc','brew','gift'].includes(s)&&sum(AI.outlook(g,i).over))return 'panic';
 return sum(p.s)<12?'sleepy':'normal'
}
const face=(p,cls='',m)=>CAST.tag(p.who||0,m||mood(g.ps.indexOf(p)),cls);
const GIVER='<em class="role in">くれる人</em>',TAKER='<em class="role out">あげる人</em>';

/* ------------------------------------------------------------------ what the 3D table shows */
function viewer(){if(!g.ps[g.i].cpu&&g.phase!=='result')shown=g.i;return shown}
const keyOf=(c,i)=>c.id<0?'w'+i:'c'+c.u;
function snapshot(){
 const v=viewer(),s=g.phase,res=s==='result',open=['pick','dare','arc','brew','gift'].includes(s),o=open?AI.outlook(g,v):null,me=g.ps[v],R=(v+1)%g.n,L=(v+g.n-1)%g.n,send=add(me.pot,me.out);
 return {n:g.n,me:v,counts:me.count,hot:s==='arc'&&g.i===v?me.pending:null,labels:res?null:[nick(g.ps[L])+' がくれる',nick(g.ps[R])+' にあげる'],seats:g.ps.map((p,i)=>({
  name:p.name,short:nick(p),who:p.who,mood:mood(i),bench:p.s,pot:res?zero():p.pot,out:p.out,circle:p.circle,use:o&&i===R?o.use:null,
  inc:o&&i===v?o.send:o&&i===R&&s!=='pick'&&sum(send)?send:null,
  cards:p.cards.map(c=>({key:keyOf(c,i),c,used:!!c.used,ready:s==='brew'&&i===v&&g.i===v&&!p.done&&plans(p,c).length>0}))}))}
}

/* ------------------------------------------------------------------ the frame around the 3D table */
function hud(chips,panel,cls=''){
 main(`<div class="hud ${cls}${table.boxed?' over':''}">${chips}<section class="panel paper">${panel}</section></div>`);if(cls!=='quiet')fit()
}
/* tell the table which part of the screen is free. With four or five players on an upright phone the two boxes about the
   neighbours lie on the table, right above them, and the row across is seen over them. */
function fit(){
 const b=document.querySelector('.chips');if(b){const q=(b.offsetWidth-6)/2;b.className='chips'+(q<188?' slim':'')+(q<172?' thin':'')+(q<158?' tiny':'')}
 const half=innerWidth*.5,box=q=>{const e=document.querySelector(q);return e&&e.getBoundingClientRect()},c=box('.chips'),h=box('.panel'),over=table.boxed,above=c&&!over&&c.left<half,side=h.left>=half-30,top=above?c.bottom:box('header').bottom;
 $('stage').style.setProperty('--dim',Math.round(above?c.bottom+34:over||innerHeight<521?62:92)+'px');
 table.insets({t:Math.round(top)+4,b:side?10:Math.round(innerHeight-h.top)+6,l:6,r:side?Math.round(innerWidth-h.left)+6:6,box:c&&over?Math.round(c.height):0})
}
function stick(){ // on a very low screen the results leave no room for the boxes; the list below says the same
 const c=document.querySelector('.over .chips'),a=c&&table.boxAt();if(!a)return;const h=c.offsetHeight;c.style.top=Math.round(a.y-h/2-c.parentNode.getBoundingClientRect().top)+'px';c.style.visibility=g.phase==='result'&&a.h<h-9?'hidden':''
}
addEventListener('resize',()=>{if(!table||!document.body.classList.contains('t3')||!document.querySelector('.panel'))return;const over=table.boxed;fit();table.resize();if(over!==table.boxed&&g&&!busy)render();else stick()});
const head=(t,s='')=>`<div class="sectionhead"><h2>${t}</h2><small>${s}</small></div>`;
const say=(t,html='',s='')=>hud('',head(t,s)+html,'quiet');
const thinking=()=>say('CPUが考えています…','<p>ほかの魔女がレシピを選んでいます。</p>');
function opened(){table.show('home');say('いっせいに公開','<p class="order">'+g.ps.slice().sort((a,b)=>a.picked.id-b.picked.id).map(p=>`<span><b>${String(p.picked.id).padStart(2,'0')}</b>${p.name}</span>`).join('')+'</p>','番号の小さい順に進みます')}
/* the two neighbours in words: what comes in, and what the other side can take */
const tight=(n,t)=>n<=(t<2?1:2),nick=p=>p.name.replace('プレイヤー','P');
const early=()=>['force','pick','dare'].includes(g.phase);          // before the new recipes are open
function chips(o){
 const L=g.ps[o.left],R=g.ps[o.right],bad=sum(o.over),no=all.filter(t=>!o.use[t]),more=early();
 return `<div class="chips"><button type="button" class="chip c${tone(L)}" data-a="look:${o.left}"><span class="who">${GIVER}${face(L)}<b>${nick(L)}</b><i>✧${sum(L.circle)}</i></span>
 <span class="line2 ${more&&o.send.every(Boolean)?'dense':''}"><u class="${o.sendSure?'sure':''}">${o.sendSure?'確定':'予想'}</u>${pieces(o.send,more?'':'なし')}${more?'<span class="piece more">＋？</span>':''}</span><span class="line3 ${bad?'warn':''}">${bad?'<b>相手に'+bad+'点</b>'+pieces(o.over)+'あふれる':'今の台ならあふれません'}</span></button>
 <button type="button" class="chip c${tone(R)}" data-a="look:${o.right}"><span class="who">${TAKER}${face(R)}<b>${nick(R)}</b><i>✧${sum(R.circle)}</i></span>
 <span class="line2"><u>空き</u>${o.room.map((n,t)=>`<span class="piece ${tight(n,t)?'tight':''}">${sym(t)}${n}</span>`).join('')}</span><span class="line3"><small>使わない</small>${no.length?no.map(t=>sym(t)).join(''):'なし'}</span></button></div>`
}
/* the same two boxes after the cauldrons have moved on: what came, what went, and what it was worth */
function outcome(){
 const v=viewer(),l=(v+g.n-1)%g.n,r=(v+1)%g.n,one=(i,seat,verb,to)=>{const x=g.ship[i],n=sum(x.overflow),p=g.ps[seat];return `<button type="button" class="chip c${tone(p)}" data-a="look:${seat}"><span class="who">${to?TAKER:GIVER}${face(p)}<b>${nick(p)}</b><i>✧${sum(p.circle)}</i></span>
 <span class="line2"><u>${verb}</u>${pieces(x.sent,'空の鍋')}</span><span class="line3 ${n?(to?'gain':'warn'):''}">${n?'<b>'+(to?'あなたに':'相手に')+n+'点</b>'+pieces(x.overflow)+'あふれた':'あふれませんでした'}</span></button>`};
 return `<div class="chips">${one(l,l,'届いた')}${one(v,r,'送った',true)}</div>`
}
const fires=(p,c)=>c.marks.map((m,i)=>Math.floor((p.count[i]+m)/2)>Math.floor(p.count[i]/2)?i:-1).filter(i=>i>=0);
function render3(){
 storeGame();const s=g.phase,p=now();
 if(s==='witch'&&!g.mask){stage(false);main(witchScreen(p),true);return}
 stage(true);
 if(g.mask){table.setHand(null,{instant:true});main(maskScreen(p,s));return}
 g.seen=g.h>1?g.i:undefined;const v=viewer();table.sync(snapshot(),hint||{});hint=null;
 if(s==='result'){
  table.setHand(null);if(look===null){hud(table.boxed?outcome():'',resultBody(),'end');table.show('home');stick()}else{hud('',look==='all'?allBody():seatBody(look,null),'looking');table.show(look==='all'?'all':'seat',{seat:look})}return
 }
 const o=AI.outlook(g,v);let html='',view=['home',{hand:s==='pick'}];
 if(s==='pick'&&p.random&&!sel)sel={j:0,flip:false};
 table.setHand(s==='pick'?p.hand.map(c=>({key:keyOf(c,v),c})):null,{keep:p.picked?keyOf(p.picked,v):null,sel:sel&&look===null?sel.j:-1});
 if(look==='all'){html=allBody();view=['all',{}]}
 else if(look!==null){html=seatBody(look,o);view=['seat',{seat:look}]}
 else if(s==='force')html=head('素材を3個取る','制御不能のちから')+'<p>同じ種類を3個。入りきらない分は左隣の得点です。</p>'+choices('force');
 else if(s==='pick'&&sel){
  const c=p.hand[sel.j],d=sel.flip?rotate(c):c,f=fires(p,d);
  html=head(blank(d)?'アルカナだけのカード':plans(p,d).length?'すぐ使えます':'今は素材が足りません',f.length?'発動 '+f.map(i=>sym(i+5)).join(''):'')+`<p>${blank(d)?'調合はできません。3種のアルカナを2個ずつ得ます。':plans(p,d).length?'場に残り、毎ラウンド1回使えます。':'出しておくと場に残り、次の回から使えます。'}</p><div class="actions">${p.random?'':btn('unpick','もどす')}${canTurn(p,c)?btn('turn','⟲ 上下を入れ替える'):''}${btn('pick:'+sel.j+':'+(sel.flip?1:0),'これを出す　›','primary')}</div>`
 }
 else if(s==='pick')html=`<div class="ask"><div><h2>レシピを1枚選ぶ</h2><p>残り${p.hand.length-1}枚は${left().name}に渡ります。</p></div>${!p.k&&!p.spent?btn('askredraw','手札を全交換','small'):p.k===12?btn('risk','ランダムに出す','small'):''}</div>${g.round===1?'<p class="tip">どの台も、タップすると近づいて見られます。</p>':''}`;
 else if(s==='arc'||s==='dare')html=head(labels[s],s==='dare'?'命知らず':'この回だけ')+arcanaBody(p)+`<div class="actions">${btn('undo','戻す','',!undo.length)}${btn('endArc',s==='dare'?'公開へ　›':'調合へ　›','primary')}</div>`;
 else if(s==='brew'){
  const ready=p.cards.some(c=>plans(p,c).length),out=add(p.pot,p.out),pts=sum(out.map((n,i)=>Math.max(0,n+right().s[i]-cap[i])));
  html=`<div class="cargo"><span><small>送る素材</small>${pieces(out,ready?'光るカードをタップ':'使えるレシピがありません')}</span><strong>${pts?'＋'+pts+'点'+(right().done?'':'？'):''}</strong></div>
  ${pts&&!right().done?`<p class="tip">${right().name}はこのあと調合するので、台の数は変わります。</p>`:''}${sum(p.book)?'<div class="cargo"><span><small>魔術書で使い放題</small>'+p.book.map((n,i)=>n?sym(i):'').join('')+'</span></div>':''}
  ${p.k===9&&!p.scholar?btn('scholar','マンドレイク2個で魔術書を使う','full',!plans(p,spell).length):''}
  <div class="actions">${btn('undo','戻す','',!undo.length)}${btn('auto','おまかせ','',!ready)}${btn('finish',nick(right())+'に渡す　›','primary')}</div>`
 }
 else if(s==='gift')html=head('魔法陣へ移す','よろず魔女')+'<p>鍋に全種類がそろいました。1個を得点にできます。</p>'+choices('gift')+'<div class="actions">'+btn('gift:-1','使わずに渡す')+'</div>';
 hud(look===null?chips(o):'',html,look===null?'':'looking');table.show(...view);stick();
 if(sel&&s==='pick'&&look===null)table.choose(sel.j,sel.flip?rotate(p.hand[sel.j]):p.hand[sel.j])
}
function arcanaBody(p){
 let h='';if(p.extra)h+='<div class="arcrow"><b>追加効果</b><div class="actions">'+arc.map((v,i)=>btn('extra:'+i,sym(i+5)+v)).join('')+'</div></div>';
 [['秘薬','鍋へ1個入れる'],['カラス','台からあと'+(p.pending[1]*2-(p.raven||0))+'個まで捨てる'],['魔術書','1種類を使い放題に'],['醸造家','台から鍋へあと'+p.brewer+'個まで']].forEach(([n,t],j)=>{
  if(j===3?!p.brewer:!p.pending[j])return;const off=i=>(j===1||j===3)&&!p.s[i]||j===2&&p.book[i];
  h+=`<div class="arcrow">${sym(j===3?5:j+5)}<b>${n}<small>${t}</small></b><div class="mini5">${all.map(i=>btn('arc:'+j+':'+i,sym(i),'',off(i))).join('')}</div></div>`});
 return h||'<p>効果をすべて使いました。</p>'
}
/* a closer look at one seat */
function seatBody(i,o){
 const p=g.ps[i],v=viewer(),L=o&&i===o.left,R=o&&i===o.right,known=p.hand.filter(c=>c.seen>>v&1),rest=p.hand.length-known.length,dark=['force','pick','dare'].includes(g.phase),spill=L?sum(o.over):0;
 let h=head(`<span class="namely">${face(p)}${p.name}${L?GIVER:''}${R?TAKER:''}</span>`,btn('look:-1','もどる','small'));
 if(L)h+=`<h3>${o.sendSure?'届く素材':'届きそうな素材'}</h3><div class="cargo"><span>${pieces(o.send)}</span><strong class="${spill?'warn':''}">${spill?'あふれる'+pieces(o.over):'あふれません'}</strong></div>${o.sendSure?'':'<p class="tip">場のレシピから出した予想です。'+(dark?'「＋？」は、この回に出すカードの分です。':'')+'</p>'}`;
 if(R)h+=`<h3>送るときの目安</h3><table class="need"><tr><th></th>${all.map(t=>'<td>'+sym(t)+'</td>').join('')}</tr><tr><th>空き</th>${o.room.map((n,t)=>`<td class="${tight(n,t)?'tight':''}">${n}</td>`).join('')}</tr><tr><th>使える数</th>${o.use.map(n=>`<td class="${n?'':'no'}">${n||'×'}</td>`).join('')}</tr></table><p class="tip">空きより多く送った分が得点です。×は使わない素材で、台に残りやすい種類です。</p>`;
 if(known.length&&dark)h+=`<h3>手札にあるカード<small>あなたが渡した分だけ${rest>0?'（ほか'+rest+'枚は不明）':''}</small></h3><div class="known">${known.map(short).join('')}</div>`;
 h+=`<div class="who2">${portrait(p.k)}<div><b>${talent(p)}</b> ${arcLine(p)}<br><small>${powers[p.k][2]}</small></div></div>`;
 return h
}
const allBody=()=>head('全員の場',btn('menu','中断','small')+btn('look:-1','もどる','small'))+'<p class="tip">鍋は、上から順に下の人へ渡します。いちばん下の人は、いちばん上の人へ。</p>'+g.ps.map((p,i)=>`<button type="button" class="seatrow c${tone(p)}" data-a="look:${i===viewer()?-1:i}">${face(p)}<b>${p.name}</b><span>${talent(p)}</span>${arcLine(p)}<i>✧${sum(p.circle)}</i></button>`).join('');
function resultBody(){
 const w=g.win,win=w.length>0;
 return head(win?w.join('・')+(w.length>1?' の同時勝利！':' の勝利！'):'第 '+g.round+' ラウンドの結果',win?btn('movie','▶ ムービー','small'):'✧5で勝ち')+`<div class="lines">${g.ship.map((x,i)=>{const p=g.ps[i];return `<div class="res c${tone(p)}"><b>${nick(p)}<small>→ ${nick(target(g,i))}</small></b><span>${pieces(x.sent,'空の鍋')}</span><strong>${sum(p.bonus)?'＋'+sum(p.bonus):''}</strong><i>✧${sum(p.circle)}</i></div>`}).join('')}</div>${win?'<p class="tip">得点 → 種類の多さ → 作業台の少なさの順で比べます。</p>':''}
 <div class="actions">${btn('menu','タイトル')}${btn(win?'again':'next',win?'もう一戦　›':'手札を左へ　›','primary')}</div>`
}
function scored(i,n){const q=table.where({type:'circle',seat:i}),e=document.createElement('div');e.className='plus';e.textContent='＋'+n;e.style.left=q.x+'px';e.style.top=q.y+'px';$('stage').append(e);setTimeout(()=>e.remove(),1500);chime([784,1175])}
function tapped(t){
 if(!g||!$('shroud').hidden||g.mask)return;
 if(busy){table.skip();return}
 const v=viewer(),s=g.phase,p=now();
 if(s==='pick'&&t.type==='hand'){if(sel&&sel.j===t.j)return canTurn(p,p.hand[t.j])?dispatch('turn'):undefined;sel={j:t.j,flip:false};look=null;chime([440]);return render()}
 if(sel){if(!p.random)dispatch('unpick');return}
 if(t.type==='coin')return dispatch('power');
 if(t.type==='none'){if(look!==null){look=null;render()}return}
 if(t.seat!==v){look=look===t.seat?null:t.seat;return render()}
 if(look!==null){look=null;return render()}
 if(s==='brew'&&t.type==='card'){const c=p.cards[t.j];if(c.used)return notice('この回はもう使いました');if(blank(c))return notice('アルカナだけのカードです');if(!plans(p,c).length)return notice('素材が足りません');return dispatch('use:'+t.j)}
 if(s==='arc'&&t.type==='row'&&p.s[t.t]){if(p.pending[1])return dispatch('arc:1:'+t.t);if(p.brewer)return dispatch('arc:3:'+t.t)}
}

/* ------------------------------------------------------------------ screens both tables share */
const oneOf=(p,cls,t)=>`<div class="${cls} c${tone(p)}">${face(p)}<b>${p.name}</b>${t}</div>`;
function maskScreen(p,s){const L=left(),R=right();return `<div class="pass paper"><small>次のプレイヤー</small><h2>${p.name}さんに交代</h2><div class="trio">${L===R?oneOf(L,'side',GIVER+TAKER)+'<u>⇄</u>'+oneOf(p,'mid',''):oneOf(L,'side',GIVER)+'<u>→</u>'+oneOf(p,'mid','')+'<u>→</u>'+oneOf(R,'side',TAKER)}</div><p>${labels[s]}番です。<br>本人だけが画面を見てください。</p>${btn('unmask','手番を始める','primary full')}</div>`}
const witchScreen=p=>`<section class="select paper"><small>${p.name}　／　上級</small><h2>今夜の魔女を選ぶ</h2><div class="pair">${p.choice.map(k=>btn('witch:'+k,`${portrait(k)}<h3>${powers[k][0]}</h3><div>${pieces(Array.from(powers[k][1],Number))}</div><p>${powers[k][2]}</p><b>この魔女にする ›</b>`)).join('')}</div></section>`;
function render(reset=false){if(table)render3();else render2(reset)}

/* ------------------------------------------------------------------ the flat table, for devices without 3D */
function board(p,compact=false){
 return `<div class="board ${compact?'mini':''}"><div class="score"><b>${face(p)}${p.name}</b><span class="circle">✧ ${sum(p.circle)} / 5</span></div>
 ${all.map(i=>`<div class="row">${sym(i)}<span class="cubes col${i}">${Array.from({length:cap[i]},(_,j)=>'<i class="'+(j<p.s[i]?'lit':'')+'"></i>').join('')}</span><b>${p.s[i]}<small>/${cap[i]}</small></b></div>`).join('')}</div>`
}
function details(){
 const open=['arc','brew','gift','result'].includes(g.phase);
 modal('<h2>みんなの作業台</h2><p>上から順に右隣へ渡し、最後は先頭へ戻ります。</p>'+g.ps.map(p=>`<section class="detail">${board(p)}<b>${talent(p)}</b> ${arcLine(p)}<p>${powers[p.k][2]}</p>魔法陣 ${pieces(p.circle)}
 ${open?'<p>公開番号 '+p.picked.id+'　'+(g.phase==='result'?'送った鍋 '+pieces(p.pot):'鍋と生成物 '+pieces(add(p.pot,p.out)))+'</p>':''}
 <div class="grid">${p.cards.map(c=>recipe(c,'',c.used?'使用済':'')).join('')}</div></section>`).join(''),true)
}
function outlookBox(){
 const o=AI.outlook(g,g.i),L=g.ps[o.left],R=g.ps[o.right],no=all.filter(t=>!o.use[t]);
 return `<div class="tray"><div><span>${GIVER}${L.name}　${o.sendSure?'届く':'届きそう'}</span>${pieces(o.send,early()?'':'なし')}${early()?'＋？':''}</div>${sum(o.over)?'<div><span>あふれる</span>'+pieces(o.over)+'</div>':''}<div><span>${TAKER}${R.name}　空き</span>${o.room.map((n,t)=>`<span class="piece">${sym(t)}${n}</span>`).join('')}</div><div><span>${R.name}が使わない</span>${no.length?no.map(t=>sym(t)).join(''):'なし'}</div></div>`
}
function render2(reset=false){
 storeGame();
 if(g.phase==='result'){results();return}
 const p=now(),q=right(),s=g.phase;
 if(g.mask){main(maskScreen(p,s),true);return}
 g.seen=g.h>1?g.i:undefined;
 if(s==='witch'){main(witchScreen(p),true);return}
 let html='',bottom='';
 if(s==='force')html='<p>同じ種類を3個取ります。あふれた分は左隣の得点です。</p>'+choices('force');
 if(s==='pick'&&p.random)html='<p>命知らずで引いたカードです。向きを決めてください。</p><div class="faces">'+[p.hand[0],rotate(p.hand[0])].map((c,i)=>recipe(c,'pick:0:'+i,i?'反転で決定':'通常で決定')).join('')+'</div>';
 else if(s==='pick'){
  html=`<div class="grid">${p.hand.map((c,j)=>recipe(c,'choose:'+j,blank(c)?'アルカナだけ':canTurn(p,c)?'反転可':'この向きで出す')).join('')}</div>
  <p class="tip">公開後は向きが固定されます。斜線はどちらか1個。</p>`;
  if(!p.k&&!p.spent)bottom=btn('askredraw','手札を全交換 ・ 1回限り');
  if(p.k===12)bottom=btn('risk','ランダムに出す ＋ 追加アルカナ');
  if(p.cards.length)html+='<details><summary>場に残っているレシピ　'+p.cards.length+'枚</summary><div class="grid">'+p.cards.map(c=>recipe(c,'','場')).join('')+'</div></details>'
 }
 if(s==='arc'||s==='dare'){html=arcanaBody(p);bottom=btn('undo','戻す','',!undo.length)+btn('endArc',s==='dare'?'公開へ　›':'調合へ　›','primary')}
 if(s==='brew'){
  const ready=p.cards.map(c=>plans(p,c).length);
  html=`<div class="grid">${p.cards.map((c,j)=>recipe(c,'use:'+j,c.used?'使用済':ready[j]?'調合する':blank(c)?'アルカナだけ':'素材不足',!ready[j])).join('')}</div>
  <p class="tip">${ready.some(Boolean)?'使う順番は自由。生成物は次の調合にも使えます。':'使えるレシピがありません。'} 残った生成物はすべて鍋に入ります。</p>`;
  if(p.k===9&&!p.scholar)html+=btn('scholar','マンドレイク2個で魔術書を使う','full',!plans(p,spell).length);
  bottom=btn('undo','戻す','',!undo.length)+btn('auto','おまかせ','',!ready.some(Boolean))+btn('finish',nick(q)+'に渡す　›','primary')
 }
 if(s==='gift'){html='<p>よろず魔女の能力で鍋の1個を得点にできます。</p>'+choices('gift');bottom=btn('gift:-1','使わずに渡す')}
 const output=s==='pick'||s==='force'?'':`<div class="tray"><div><span>生成物</span>${pieces(p.out,'まだありません')}</div><div id="pot"><img src="brewpot.webp" alt="鍋">${pieces(p.pot,'空')}</div>${sum(p.book)?'<div>魔術書 ∞ '+pieces(p.book)+'</div>':''}</div>`;
 main(`<div class="bar">${btn('menu','中断')}<span>${p.name}　·　${g.n}人戦</span>${btn('all','全員の場 ›')}</div>
 <div class="table"><aside><div class="boards">${board(p)}${board(q,true)}</div>
 <div class="stat paper">${btn('power',portrait(p.k)+talent(p)+' ›','text')}${arcLine(p)}</div>
 <div class="direction">${GIVER}${left().name}　→　${p.name}　→　${TAKER}${q.name}</div>${s==='force'?'':'<div class="paper outlook">'+outlookBox()+'</div>'}</aside>
 <section class="work paper"><div class="sectionhead"><h2>${labels[s]}</h2><small>${s==='pick'?'研究':s==='force'?'準備':s==='dare'?'命知らず':'公開 '+p.picked.id+'番'}</small></div>
 ${output}${html}${bottom?'<div class="actions">'+bottom+'</div>':''}</section></div>`,reset)
}
function results(){
 const winners=g.win,win=winners.length>0;
 main(`<section class="results paper"><div class="resulthead"><img src="${win?'guest':'scholar'}.webp" alt=""><div><small>${win?'魔法陣が完成しました':'第 '+g.round+' ラウンド'}</small><h2>${win?winners.join('・')+(winners.length>1?' の同時勝利！':' の勝利！'):'鍋を右隣へ'}</h2><p>${win?'得点 → 種類数 → 作業台の少なさで判定。':'あふれた分は送り主の魔法陣へ。'}</p></div></div>
 ${g.ship.map((x,i)=>{const p=g.ps[i];return `<div class="line" style="--delay:${i*.11}s"><div class="score"><b>${p.name} → ${target(g,i).name}</b><span class="circle">${sum(p.circle)} / 5</span></div>
 <div class="sent"><img src="brewpot.webp" alt="鍋">${pieces(x.sent,'空の鍋')}<strong>＋${sum(p.bonus)}点</strong></div>
 ${sum(x.overflow)?'<div>あふれた素材　'+pieces(x.overflow)+'</div>':''}${sum(x.other)?'<div>能力による得点　'+pieces(x.other)+'</div>':''}
 ${win?'<p>魔法陣 '+pieces(p.circle)+'　'+score(p)[1]+'種類 ／ 作業台 '+sum(p.s)+'個</p>':''}</div>`}).join('')}
 <div class="actions">${btn('menu','ホーム')}${win?btn('movie','▶ ムービー'):btn('all','全員の場')}${btn(win?'again':'next',win?'もう一戦':'手札を左へ　›','primary')}</div></section>`,true)
}

/* ------------------------------------------------------------------ actions */
function checkpoint(){undo.push(copy(now()))}
function confirmBox(title,prompt,act,t='決定'){modal('<h2>'+title+'</h2><p>'+prompt+'</p><div class="actions">'+btn('close','キャンセル')+btn(act,t,'primary')+'</div>')}
function pickFace(j){
 const p=now(),c=p.hand[j],can=canTurn(p,c);
 modal('<h2>'+(can?'向きを決めて伏せる':'このレシピを伏せる')+'</h2><p>'+(blank(c)?'調合はできません。秘薬・カラス・魔術書を2個ずつ数えます。':'上が必要な素材、下が生成物です。今は使えなくても場に残ります。')+'</p><div class="faces">'+[c,...(can?[rotate(c)]:[])].map((card,i)=>recipe(card,'pick:'+j+':'+i,(i?'反転':'通常')+'で決定')).join('')+'</div>')
}
function planMenu(j){
 const p=now(),c=j===-1?spell:p.cards[j];
 variations=plans(p,c);if(!variations.length)return;
 if(variations.length===1){perform(j,0);return}
 const groups=new Map();
 variations.forEach((v,i)=>{const k=v.gain.join();if(!groups.has(k))groups.set(k,i)});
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
 closeDialog();checkpoint();const c=p.cards[j];use(p,c,v);hint={seat:g.i,kind:'brew',card:p.cards.includes(c)?j:undefined};render();if(!table)burst('pot',1);chime([392,587,784])
}
const samePlan=(x,v)=>x.s.join()===v.s.join()&&x.out.join()===v.out.join()&&x.gain.join()===v.gain.join();
async function autoBrew(){ // the page brews the best chain it finds, one recipe at a time
 const p=now(),r=run;checkpoint();const o=AI.decide('brew',AI.mask(g,g.i),g.i,4);
 if(!table){AI.doBrew(p,o);render();burst('pot',1);chime([392,494,587,784]);return}
 const cards=p.cards.slice();busy=true;if(o.scholar)AI.doBrew(p,{...o,steps:[]});
 for(const v of o.steps){const c=cards[v.j];if(!plans(p,c).some(x=>samePlan(x,v)))break;use(p,c,{s:v.s,out:v.out,stock:v.stock,gain:v.gain});hint={seat:g.i,card:p.cards.includes(c)?p.cards.indexOf(c):undefined,kind:'brew'};render3();chime([392,587]);await wait(640);if(r!==run||!g)return}
 busy=false;render()
}
function complete(){
 const p=now();collect(p);hint={kind:'collect'};
 if(p.k===7&&p.pot.every(Boolean)){g.phase='gift';return render(true)}
 if(table)table.sync(snapshot(),{kind:'collect'});return advance()
}
function endArc(p){p.pending=[0,0,0];p.raven=0;p.extra=false;p.brewer=0;return advance()}
function played(p){if(table)table.setHand(null,{keep:keyOf(p.picked,g.i)});return advance()}
function dispatch(key){
 const [a,x,y]=key.split(':'),j=Number(x),t=Number(y),p=g&&g.ps[g.i];
 if(a==='close')return closeDialog();
 if(a==='guide')return modal($('guide').innerHTML,true);
 if(a==='audio'){
  try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();audio.resume();sound=!sound;$('audio').textContent='音 '+(sound?'ON':'OFF');chime([523,784])}catch{notice('音声を使えない環境です')}return
 }
 if(a==='n'){cfg.n=j;cfg.h=Math.min(cfg.h,j);return home()}
 if(a==='h'){cfg.h=j;return home()}
 if(a==='adv'){cfg.advanced=!!j;return home()}
 if(a==='level'){cfg.level=j;return home()}
 if(a==='cast')return castMenu(j);
 if(a==='pickcast'){const k=cfg.who.indexOf(t);if(k>=0)cfg.who[k]=cfg.who[j];cfg.who[j]=t;closeDialog();return home()}
 if(a==='skip')return closing&&closing();
 if(a==='loud'){const v=document.querySelector('#show video');if(v)v.muted=false;const b=document.querySelector('[data-a="loud"]');if(b)b.remove();return}
 if(a==='movie')return victory(true);
 if(a==='start'&&readSave()&&!readSave().win?.length)return confirmBox('新しく始めますか','保存中の対戦を上書きします。','begin','新しく始める');
 if(a==='begin'||a==='start')return begin();
 if(a==='resume'){g=readSave();if(!g)return home();shown=Math.max(0,g.ps.findIndex(q=>!q.cpu));return enter()}
 if(a==='menu'){storeGame();window.scrollTo(0,0);return home()}
 if(!g||busy)return;
 if(a==='again'){cfg={...cfg,n:g.n,h:g.h,advanced:g.advanced,level:g.level||cfg.level};return begin()}
 if(a==='unmask'){g.mask=false;return render(true)}
 if(a==='all'){if(!table)return details();if(g.mask||g.phase==='witch')return;sel=null;look=look==='all'?null:'all';return render()}
 if(a==='look'){look=j<0||look===j?null:j;if(!p.random)sel=null;return render()}
 if(a==='power')return modal('<h2>'+talent(p)+'</h2>'+portrait(p.k)+'<p>'+powers[p.k][2]+'</p><h3>アルカナの累計</h3>'+arcLine(p)+'<p>左から秘薬・カラス・魔術書。偶数に届くか、またぐと使えます。</p>');
 if(a==='witch'){setup(p,j);return advance()}
 if(a==='force'){force(g,g.i,j);return advance()}
 if(a==='choose')return pickFace(j);
 if(a==='unpick'){sel=null;return render()}
 if(a==='turn'){sel.flip=!sel.flip;chime([440,587]);return render()}
 if(a==='askredraw')return confirmBox('手札をすべて交換','この対戦で1度だけ使えます。','redraw','4枚引き直す');
 if(a==='redraw'){closeDialog();sel=null;redraw(g,p);return render()}
 if(a==='risk')return confirmBox('ランダムに1枚伏せる','1枚を無作為に選びます。公開前に好きなアルカナを追加で1回使えます。','random','伏せる');
 if(a==='random'){closeDialog();p.random=true;p.hand=shuffle(p.hand);sel=null;if(canTurn(p,p.hand[0]))return render();selectCard(p,0);return played(p)}
 if(a==='pick'){closeDialog();sel=null;selectCard(p,j,!!t);chime([294,440,587]);return played(p)}
 if(a==='extra'){checkpoint();p.extra=false;p.pending[j]++;return render()}
 if(a==='arc'){
  checkpoint();hint={seat:g.i,kind:j===1?'raven':j===0?'potion':'arc'};power(p,j,t);
  if(j===1){p.raven=(p.raven||0)+1;if(p.raven===2){p.pending[1]--;p.raven=0}}
  else if(j!==3)p.pending[j]--;
  render();chime([523,659,988]);if(!table)burst('main',1);return
 }
 if(a==='endArc'&&(sum(p.pending)||p.extra||p.brewer))return confirmBox('効果を残して進みますか','残った効果は持ち越せません。','skipArc','進む');
 if(a==='skipArc'||a==='endArc'){closeDialog();return endArc(p)}
 if(a==='use')return planMenu(j);
 if(a==='gain')return costMenu(j,t);
 if(a==='pay')return perform(j,t);
 if(a==='scholar')return planMenu(-1);
 if(a==='study'){checkpoint();const v=variations[j];p.s=v.s;p.out=v.out;p.scholar=true;p.book[t]=1;closeDialog();return render()}
 if(a==='auto')return autoBrew();
 if(a==='undo'&&undo.length){g.ps[g.i]=undo.pop();return render()}
 if(a==='finish'){const v=add(p.out,p.pot);return confirmBox(right().name+' に渡す','鍋の中身　'+pieces(v,'空の鍋')+'<br>確定後はこの回の調合を変更できません。','send','確定')}
 if(a==='send'){closeDialog();return complete()}
 if(a==='gift'){if(j>=0)power(p,4,j);return advance()}
 if(a==='next'){pass(g);chime([330,440]);return phase('force')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]');
 if(e.target===$('shroud'))return closeDialog();
 if(!b||b.disabled||(!$('shroud').hidden&&!$('dialog').contains(b)))return;
 dispatch(b.dataset.a)
});
document.addEventListener('keydown',e=>{
 if($('shroud').hidden)return;
 if(e.key==='Escape')closeDialog();
 if(e.key==='Tab'){
  const a=Array.from($('dialog').querySelectorAll('button:not(:disabled),a')),k=a.indexOf(document.activeElement)+(e.shiftKey?-1:1);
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
home();
