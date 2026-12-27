'use strict';
/* ワーリング・ウィッチクラフト — the page: title screen, the phases of a round, and what is written around the table.
   engine.js has the rules, ai.js the CPU players, scene.js the 3D table, cast.js the characters (their pictures and movies are named
   in chara/chara.js). Where 3D cannot run, the same page draws a flat table. */
const VER=(document.currentScript.src.match(/[?&]v=([\w.-]+)/)||[0,'0'])[1]; // index.html says which version this is
const {types,cap,arc,powers,zero,sum,diff,add,copy,shuffle,rotate,blank,canTurn,options,plans,use,create,setup,fresh,force,redraw,selectCard,reveal,power,collect,score,settle,pass,target,spell,all}=WW,AI=WWAI,CAST=WWCAST;
AI.useModels(Object.fromEntries(Object.entries(WWMODELS).map(([n,m])=>[n,m.map(w=>Float64Array.from(w,x=>x/100))])));
const $=id=>document.getElementById(id),saveKey='playroom.ww.table.3',cfgKey='playroom.ww.cfg',pdf='https://www.alderac.com/wp-content/uploads/2025/04/WhirlingWitchcraft_BaseGame_Rulebook_Optimized.pdf';
const LEVEL_NOTE=['','思いつきで選びます。初めての人向けです。','その場でいちばん良さそうな手を選びます。','レシピのつなげ方を全部調べて選びます。','両隣の動きまで読んで選びます。','この先を何百通りも試してから選びます。'];
let g=null,cfg={goal:1,n:4,h:1,advanced:false,level:2,names:[],who:[0,1,2,3,4]},undo=[],focusBefore,variations=[],warned=false,audio=null,sound=false;
try{const c=JSON.parse(localStorage.getItem(cfgKey));if(c&&c.n>1&&c.n<6&&c.h>0&&c.h<=c.n)cfg={...cfg,...c,level:Math.min(5,Math.max(1,c.level||2))}}catch{}
/* the characters stay out of the way unless the title screen has been told to show them */
cfg.goal=WW.seriesGoal(cfg.goal);
const casting=()=>!!cfg.cast;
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
function storeGame(){if(N)return;try{localStorage.setItem(saveKey,JSON.stringify(g))}catch{if(!warned){warned=true;notice('この端末では自動保存できません')}}}
function main(html,reset=false){$('main').innerHTML=html;$('brand').textContent=g?(g.series?'第'+g.series.number+'戦 · '+g.series.goal+'勝先取　R'+g.round:'第 '+g.round+' ラウンド'):'✦　PLAYROOM　✦';if(reset)window.scrollTo(0,0)}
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
function goalField(key,value){
 return `<div class="field goal"><b>何勝先取？</b><div class="seg">${[1,2,3,4,5].map(n=>btn(key+':'+n,n+'勝',value===n?'sel':'')).join('')}</div></div>`
}
const againText=()=>!g.series?'もう一戦　›':WW.finished(g)?'再戦する　›':'第'+(g.series.number+1)+'戦へ　›';
const winningSeats=()=>g.ps.filter((p,i)=>WW.finished(g)&&g.series?g.series.wins[i]>=g.series.goal:g.win.includes(p.name));
function headingWin(){
 const champs=winningSeats().map(p=>p.name);
 return champs.join('・')+' の'+(champs.length>1?'同時':'')+(g.series&&WW.finished(g)?'総合優勝！':'勝利！')
}
function standings(){
 const s=g.series;if(!s)return '';
 return `<div class="standings"><b>第${s.number}戦　${s.goal}勝先取</b>${g.ps.map((p,i)=>`<span class="${s.wins[i]>=s.goal?'gold':s.wins[i]===s.goal-1?'near':''}">${p.name} <b>${s.wins[i]}勝</b>${s.wins[i]===s.goal-1&&!WW.finished(g)?' 王手':''}</span>`).join('')}</div>`
}
function home(){
 run++;g=null;busy=false;bulk=null;stage(false);
 const x=readSave(),seg=(a,vs,v)=>vs.map(([k,t])=>btn(a+':'+k,t,v===k?'sel':'')).join(''),upto=(a,b)=>Array.from({length:b-a+1},(_,i)=>[a+i,a+i]),cpus=cfg.n-cfg.h;
 keep();
 main(`<div class="landing"><div class="jacket"><img width="666" height="636" src="jacket.webp" alt="WHIRLING WITCHCRAFT"><div class="embers"></div></div>
 <section class="setup paper"><small>WHIRLING WITCHCRAFT　／　非公式版</small>
 <h1>ワーリング・<wbr>ウィッチクラフト</h1>
 <p>右隣の作業台から素材をあふれさせて、<br>魔法陣に5個集めよう。</p>
 <div class="seg modes">${seg('mode',[[0,'CPU・1台で'],[1,'友達とオンライン']],cfg.mode?1:0)}</div>
 ${cfg.mode?friendsBody():`${x?btn('resume','続きから　·　'+(x.series?'第'+x.series.number+'戦　'+x.series.goal+'勝先取':'第'+x.round+'ラウンド'),'primary full'):''}
 <div class="field"><b>全員の席数</b><div class="seg">${seg('n',upto(2,5),cfg.n)}</div></div>
 <div class="field"><b>1台で遊ぶ人数</b><div class="seg">${seg('h',upto(1,cfg.n),cfg.h)}</div></div>
 <div class="people">${Array.from({length:cfg.h},(_,i)=>`<div class="person c${cfg.who[i]%5}">${casting()?btn('cast:'+i,CAST.tag(cfg.who[i])+'<small>変える</small>'):''}<input data-name="${i}" maxlength="8" autocomplete="off" enterkeyhint="done" aria-label="${i+1}人目の名前" placeholder="${cfg.h>1?(i+1)+'人目の名前':'あなたの名前'}" value="${cfg.names[i]||''}"></div>`).join('')}</div>
 <div class="field"><b>キャラ</b><div class="seg">${seg('showcast',[[0,'なし'],[1,'あり']],+casting())}</div></div>
 ${goalField('goal',cfg.goal)}
 <div class="field"><b>魔女カード</b><div class="seg">${seg('adv',[[0,'見習い'],[1,'上級']],+cfg.advanced)}</div></div>
 ${cpus?`<div class="field levels"><b>CPUの強さ</b><div class="seg">${seg('level',AI.LEVELS.slice(1).map((t,i)=>[i+1,t]),cfg.level)}</div></div>`:''}
 <div class="prompt">${cpus?'<b>CPU '+AI.LEVELS[cfg.level]+'</b>　'+LEVEL_NOTE[cfg.level]+'<br>':''}${cfg.advanced?'魔女は12種から各自2枚引き、1枚を選びます。':'全員が見習い。1度だけ手札を交換できます。'}</div>
 ${btn('start',(x?'新しく始める':'対戦開始')+'　›　'+cfg.h+'人'+(cpus?' ＋ CPU '+cpus+'人':''),x?'full':'primary full')}
 <div class="fine">${cfg.h>1?'同じ端末で交代します。':''}レシピは原作の60枚です。 ${btn('guide','詳細','text')}</div>`}
 </section></div><footer><nav><a href="${pdf}" target="_blank" rel="noopener">公式説明書 PDF ↗</a><a href="https://tabletopia.com/games/whirling-witchcraft" target="_blank" rel="noopener">Tabletopia ↗</a><a href="chara/?v=20261227trio">魔女の肖像画・ボイス・勝利ムービー ›</a><a href="stardust.html">星屑のまわし鍋 ›</a></nav>Game by Erik Andersson Sundén　·　Illustration by Weberson Santiago<br>© 2021 Alderac Entertainment Group</footer>`);
 wantTable()
}

function keep(){try{localStorage.setItem(cfgKey,JSON.stringify(cfg))}catch{}}
document.addEventListener('input',e=>{const i=e.target.dataset&&e.target.dataset.name;if(i!==undefined){cfg.names[+i]=clean(e.target.value);keep()}});
/* names and characters go to the seats; two people with the same name get a number */
function seatNames(){
 const used=new Set();let c=0;
 g.ps.forEach((p,i)=>{p.who=cfg.who[i];let t=p.cpu?casting()&&CAST.name(p.who)||'CPU '+(++c):cfg.names[i]||(g.h>1?'プレイヤー'+(i+1):'あなた');const t0=t;for(let k=2;used.has(t);k++)t=t0.slice(0,7)+k;used.add(t);p.name=t})
}
function castMenu(i){modal('<h2>'+(cfg.names[i]||(cfg.h>1?(i+1)+'人目':'あなた'))+'のキャラ</h2><p>台と鍋の色も、キャラに合わせて変わります。</p><div class="castlist">'+Array.from({length:CAST.count},(_,k)=>btn('pickcast:'+i+':'+k,CAST.tag(k,k===cfg.who[i]?'happy':'normal')+(CAST.name(k)?'<small>'+CAST.name(k)+'</small>':''),'c'+k%5+(k===cfg.who[i]?' sel':''))).join('')+'</div>')}

/* ------------------------------------------------------------------ the 3D table, loaded while the title screen is up */
let table=null,flat=false,loading=null;
function wantTable(){
 if(table||flat||loading)return loading;
 return loading=import('./scene.js?v='+VER).then(m=>m.createTable($('stage'),{onTap:tapped,onScore:scored,face:CAST.canvas,cast:casting(),onView:v=>{$('level').hidden=!v},still:window.WW_STILL})).then(t=>{table=t;loading=null},e=>{console.warn('3D table not available',e);flat=true;loading=null})
}
CAST.listen(()=>{if(table)table.faces()});
function stage(on){if(on&&table&&!document.body.classList.contains('t3'))window.scrollTo(0,0);document.body.classList.toggle('t3',!!(on&&table));$('stage').hidden=!(on&&table);if(!table)return;if(on)table.start();else{table.stop();table.reset()}}

/* ------------------------------------------------------------------ the CPU. The strongest one thinks in a worker while the person is still choosing. */
let worker=null,jobNo=0,think={};const jobs=new Map();
function ask(what,i,o={},G=g){
 const lv=G.level||2,m=AI.mask(G,i),here=ms=>AI.decide(what,m,i,lv,ms?{...o,ms}:o);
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
function begin(){closeDialog();g=create(cfg.n,cfg.h,cfg.advanced,cfg.goal);g.level=cfg.level;seatNames();shown=0;return enter()}
async function enter(){ // from the title screen into a game
 g.ps.forEach((p,i)=>{if(p.who===undefined)p.who=i});if(casting())CAST.all(g.ps.map(p=>p.who));if(table)table.cast(casting());
 if(loading){const r=++run;main('<div class="pass paper"><h2>卓を用意しています…</h2></div>',true);await loading;if(r!==run||!g)return}
 stage(true);hint={instant:true};undo=[];sel=look=null;busy=false;bulk=null;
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
 if(N)return decided();
 undo=[];const r=++run,gone=()=>r!==run||!g;
 while(g.queue.length){
  g.i=g.queue.shift();const p=now(),s=g.phase,i=g.i;
  if(s==='force'&&p.k!==6||s==='dare'&&!p.random||s==='arc'&&!p.extra&&!p.brewer&&!sum(p.pending))continue;
  if(s==='dare')p.extra=true;
  if(!p.cpu){p.log=[];busy=false;g.mask=g.h>1&&g.seen!==i;render(true);return}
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
 settle(g);g.mask=false;storeGame();g.ps.forEach(p=>{if(g.win.includes(p.name))fetchMovie(p.who)});
 if(!table){render(true);showFlight();if(g.win.length){await wait(1700);if(!gone())victory()}return}
 chime([262,330,392,523]);await table.pour(snapshot(),g.ship.map(x=>({points:sum(x.overflow)})));if(gone())return;
 busy=false;render(true);if(g.win.length){chime([392,494,587,784,988,1175]);table.cheer(g.ps.map((p,i)=>g.win.includes(p.name)?i:-1).filter(i=>i>=0));await wait(1500);if(!gone())victory()}
}

/* ------------------------------------------------------------------ the winner's movie. chara/chara.js names the file; until there is one, a stand-in scene plays. */
const film=new Map();let closing=null;
function fetchMovie(k){
 if(film.has(k)||!CAST.movie(k))return;
 const v=document.createElement('video');v.playsInline=true;v.preload='auto';
 v.src=CAST.movie(k,CAST.drawTake((k+1)+'-win'));film.set(k,v)
}
const filmed=()=>casting()||g.ps.some(p=>g.win.includes(p.name)&&CAST.movie(p.who));
async function victory(asked){ // several winners with movies of their own are shown one after the other
 if(window.WW_STILL===true&&!asked||!g||!g.win||!g.win.length||closing)return;
 const match=g,list=winningSeats(),own=list.filter(p=>CAST.movie(p.who)),rest=list.filter(p=>!CAST.movie(p.who));
 WWMusic.hold(true);
 try{for(const p of own){if(g!==match)return;await reel([p],true)}if(g===match&&rest.length&&casting())await reel(rest,false)}
 finally{WWMusic.hold(false)}
}
function reel(ps,real){return new Promise(done=>{
 const s=$('show'),quick=matchMedia('(prefers-reduced-motion: reduce)').matches;let v=null,timer=0,over=false;
 const end=()=>{if(over)return;over=true;clearTimeout(timer);if(v){v.onended=v.onerror=v.ontimeupdate=v.onplaying=v.onwaiting=null;v.pause();v.remove()}s.hidden=true;s.innerHTML='';s.style.removeProperty('--still');closing=null;done()};
 const standIn=()=>{ // confetti, rays and the winner jumping for joy
  if(over)return;clearTimeout(timer);if(v){v.onended=v.onerror=v.ontimeupdate=v.onplaying=v.onwaiting=null;v.pause();v.remove();v=null}s.style.removeProperty('--still');s.classList.remove('real','reveal','waiting');const say=s.querySelector('[data-a="loud"]');if(say)say.remove();
  s.querySelector('.screen').innerHTML='<div class="rays"></div>'+(quick?'':Array.from({length:46},(_,i)=>`<i class="bit" style="left:${(i*37)%100}%;animation-delay:${-(i*.37%3.4).toFixed(2)}s;animation-duration:${(2.6+i%5*.4).toFixed(1)}s;background:${['#ffd34d','#ff7aa8','#7fe3dc','#b6ef8e','#b9b1ff'][i%5]}"></i>`).join(''))+`<div class="heroes n${Math.min(3,ps.length)}">${ps.map(p=>CAST.tag(p.who,'happy','hero')).join('')}</div>`;
  chime([523,659,784,1047,784,1047]);timer=setTimeout(end,quick?3000:6500);setTimeout(()=>{if(!over)s.onclick=end},900)
 };
 s.onclick=null;s.className='c'+tone(ps[0])+(real?' real':'');s.hidden=false;closing=end;
 s.innerHTML=`<div class="screen"></div><div class="credit"><small>WINNER</small><b>${ps.map(p=>p.name).join('・')}<span>${g.series&&WW.finished(g)?'の総合優勝！':'の勝利！'}</span></b></div><div class="knobs">${real?btn('loud',sound?'消音':'音を出す'):''}${btn('skip','とばす　›')}</div>`;
 if(!real)return standIn();
 const k=ps[0].who,meta=window.WWCHARA?.[k]||{};
 fetchMovie(k);v=film.get(k);film.delete(k);
 if(meta.cover){
  const still=new URL('chara/'+meta.cover,location.href).href;
  s.style.setProperty('--still','url("'+still+'")');v.poster=still
 }
 const guard=()=>{clearTimeout(timer);timer=setTimeout(standIn,11000)};
 guard();
 v.onplaying=()=>{clearTimeout(timer);s.classList.remove('waiting')};
 v.onwaiting=()=>{s.classList.add('waiting');guard()};
 v.ontimeupdate=()=>{if(v&&v.currentTime>=4.18)s.classList.add('reveal')};
 v.onended=end;v.onerror=standIn;
 const credit=s.querySelector('.credit');
 credit.querySelector('small').textContent=g.series&&WW.finished(g)?'CHAMPION':'VICTORY';
 const sub=document.createElement('em');sub.textContent=[CAST.name(k),meta.spell].filter(Boolean).join('　✦　');credit.append(sub);
 try{v.currentTime=0}catch{}v.muted=!sound;s.querySelector('.screen').append(v);
 if(v.error)return standIn();
 v.play().catch(()=>{if(over||!v)return;v.muted=true;s.querySelector('[data-a="loud"]').textContent='音を出す';v.play().catch(standIn)})
})}

/* ------------------------------------------------------------------ faces: worried when the bench is about to burst, sleepy when there is hardly anything on it */
const tone=p=>(p.who||0)%5;
function mood(i){
 const p=g.ps[i],s=g.phase;if(g.win&&g.win.length)return g.win.includes(p.name)?'happy':sum(p.s)>21?'panic':'normal';
 if(s==='result'&&g.ship&&sum(g.ship[i].overflow))return 'happy';
 if(p.s.some((n,t)=>n>=cap[t]-(t<2?0:1))||['pick','dare','arc','brew','gift'].includes(s)&&sum(AI.outlook(g,i).over))return 'panic';
 return sum(p.s)<12?'sleepy':'normal'
}
const face=(p,cls='',m)=>!casting()?'':CAST.tag(p.who||0,m||mood(g.ps.indexOf(p)),cls);
const GIVER='<em class="role in">くれる人</em>',TAKER='<em class="role out">あげる人</em>';

/* ------------------------------------------------------------------ what the 3D table shows */
function viewer(){if(N)return N.me;if(!g.ps[g.i].cpu&&g.phase!=='result')shown=g.i;return shown}
const keyOf=(c,i)=>c.id<0?'w'+i:'c'+c.u;
/* What lies on which recipe during a turn, worked out from its log: a recipe puts all it makes on its own spaces, and takes what it
   needs of the products from where they have been lying longest. null = the log does not tell (the cauldron has them by now). */
function laid(p,i){
 const on=[];
 for(const e of p.log||[]){
  if(e.o)all.forEach(t=>{for(let k=e.o[t];k>0;k--){const j=on.findIndex(q=>q.t===t);if(j>=0)on.splice(j,1)}});
  if(e.a!=='use')continue;const c=p.cards.find(c=>keyOf(c,i)===e.c),r=c&&WW.lay(c.b,e.g);
  if(r)r.forEach((t,k)=>on.push({card:e.c,k,t}));else all.forEach(t=>{for(let k=e.g[t];k>0;k--)on.push({card:null,k:-1,t})}) // a recipe that is gone after one use
 }
 return all.every(t=>on.filter(q=>q.t===t).length===p.out[t])?on:null
}
function snapshot(){
 const v=viewer(),s=g.phase,res=s==='result',open=['pick','dare','arc','brew','gift'].includes(s),o=open?AI.outlook(g,v):null,me=g.ps[v],R=(v+1)%g.n,L=(v+g.n-1)%g.n,send=add(me.pot,me.out);
 return {n:g.n,me:v,counts:me.count,hot:s==='arc'&&g.i===v?me.pending:null,labels:res?null:[nick(g.ps[L])+' がくれる',nick(g.ps[R])+' にあげる'],seats:g.ps.map((p,i)=>({
  name:p.name,short:nick(p),ok:!!N&&!res&&!N.todo.includes(i),who:p.who,mood:mood(i),bench:p.s,pot:res?zero():p.pot,out:p.out,laid:laid(p,i),circle:p.circle,use:o&&i===R?o.use:null,
  inc:o&&i===v?o.send:o&&i===R&&s!=='pick'&&sum(send)?send:null,
  cards:p.cards.map(c=>({key:keyOf(c,i),c,used:!!c.used,ready:s==='brew'&&i===v&&g.i===v&&!p.done&&plans(p,c).length>0}))}))}
}

/* ------------------------------------------------------------------ the frame around the 3D table */
function hud(chips,panel,cls=''){
 main(`<div class="hud ${cls}">${chips}<section class="panel paper">${panel}</section></div>`);if(cls!=='quiet')fit()
}
/* tell the table which part of the screen is free. After a round the panel is long: on a low screen the two boxes make way, the
   lines in the panel say the same. */
function fit(){
 const e=document.querySelector('.chips'),box=q=>{const e=document.querySelector(q);return e&&e.getBoundingClientRect()},h=box('.panel'),half=innerWidth*.5;let c=box('.chips');
 if(e){
  const q=(e.offsetWidth-6)/2;e.className='chips'+(q<188?' slim':'')+(q<172?' thin':'')+(q<158?' tiny':'');
  if(Array.from(e.querySelectorAll('.who b')).some(b=>b.scrollWidth>b.clientWidth+1))e.className+=' bare'; // the name matters more than the little face
  c=box('.chips');if(g.phase==='result'&&h.left<half-30&&h.top-c.bottom<innerWidth*.68){e.remove();c=null}
 }
 const above=c&&c.left<half,side=h.left>=half-30,top=above?c.bottom:box('header').bottom;
 document.body.style.setProperty('--under',Math.round(top)+8+'px');document.body.style.setProperty('--floor',(side?20:Math.round(innerHeight-h.top)+8)+'px');$('level').style.right=side?Math.round(innerWidth-h.left)+10+'px':'';
 $('stage').style.setProperty('--dim',Math.round(above?c.bottom+34:innerHeight<521?62:92)+'px');
 table.insets({t:Math.round(top)+4,b:side?10:Math.round(innerHeight-h.top)+6,l:6,r:side?Math.round(innerWidth-h.left)+6:6})
}
addEventListener('resize',()=>{if(!table||!document.body.classList.contains('t3')||!document.querySelector('.panel'))return;if(g&&!busy&&g.phase==='result'&&!g.mask)render();else fit();table.resize()});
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
 <span class="line2 ${x.sent.filter(Boolean).length>3?'many':''}"><u>${verb}</u>${pieces(x.sent,'空の鍋')}</span><span class="line3 ${n?(to?'gain':'warn'):''}">${n?'<b>'+(to?'あなたに':'相手に')+n+'点</b>'+pieces(x.overflow)+'あふれた':'あふれませんでした'}</span></button>`};
 return `<div class="chips">${one(l,l,'届いた')}${one(v,r,'送った',true)}</div>`
}
const fires=(p,c)=>c.marks.map((m,i)=>Math.floor((p.count[i]+m)/2)>Math.floor(p.count[i]/2)?i:-1).filter(i=>i>=0);
function render3(){
 storeGame();const s=g.phase,p=now();
 if(s==='witch'&&!g.mask){stage(false);main(N&&!mine()?'<div class="pass paper">'+waitBody()+'</div>':witchScreen(p),true);return}
 stage(true);
 if(g.mask){table.setHand(null,{instant:true});main(maskScreen(p,s));return}
 g.seen=g.h>1?g.i:undefined;const v=viewer();table.sync(snapshot(),hint||{});hint=null;
 if(s==='result'){
  table.setHand(null);if(look===null){hud(outcome(),resultBody(),'end');table.show('home')}else{hud('',look==='all'?allBody():seatBody(look,null),'looking');table.show(look==='all'?'all':'seat',{seat:look})}return
 }
 const o=AI.outlook(g,v);let html='',view=['home',{hand:s==='pick'}];
 if(s==='pick'&&p.random&&!sel)sel={j:0,flip:false};
 table.setHand(s==='pick'?p.hand.map(c=>({key:keyOf(c,v),c})):null,{keep:p.picked?keyOf(p.picked,v):null,sel:sel&&look===null?sel.j:-1});
 if(look==='all'){html=allBody();view=['all',{}]}
 else if(look!==null){html=seatBody(look,o);view=['seat',{seat:look}]}
 else if(N&&!mine())html=waitBody();
 else if(s==='force')html=head('素材を3個取る','制御不能のちから')+'<p>同じ種類を3個。入りきらない分は左隣の得点です。</p>'+choices('force');
 else if(s==='pick'&&sel){
  const c=p.hand[sel.j],d=sel.flip?rotate(c):c,f=fires(p,d);
  html=head(blank(d)?'アルカナだけのカード':plans(p,d).length?'すぐ使えます':'今は素材が足りません',f.length?'発動 '+f.map(i=>sym(i+5)).join(''):'')+`<p>${blank(d)?'調合はできません。3種のアルカナを2個ずつ得ます。':plans(p,d).length?'場に残り、毎ラウンド1回使えます。':'出しておくと場に残り、次の回から使えます。'}</p><div class="actions">${p.random?'':btn('unpick','もどす')}${canTurn(p,c)?btn('turn','⟲ 上下を入れ替える'):''}${btn('pick:'+sel.j+':'+(sel.flip?1:0),'これを出す　›','primary')}</div>`
 }
 else if(s==='pick')html=`<div class="ask"><div><h2>レシピを1枚選ぶ</h2><p>残り${p.hand.length-1}枚は${left().name}に渡ります。</p></div>${!p.k&&!p.spent?btn('askredraw','手札を全交換','small'):p.k===12?btn('risk','ランダムに出す','small'):''}</div>${g.round===1?'<p class="tip">どの台も、タップすると近づいて見られます。</p>':''}`;
 else if(s==='arc'||s==='dare')html=head(labels[s],s==='dare'?'命知らず':'この回だけ')+arcanaBody(p)+`<div class="actions">${btn('undo','戻す','',!undo.length)}${btn('endArc',s==='dare'?'公開へ　›':'調合へ　›','primary')}</div>`;
 else if(s==='brew'){
  const ready=p.cards.some(c=>c.id!==-2&&plans(p,c).length),any=ready||p.cards.some(c=>plans(p,c).length),out=add(p.pot,p.out),pts=sum(out.map((n,i)=>Math.max(0,n+right().s[i]-cap[i]))),again=chained(p);
  html=`<div class="cargo"><span><small>送る素材</small>${pieces(out,any?'光るカードをタップ':'使えるレシピがありません')}</span><strong>${pts?'＋'+pts+'点'+(right().done?'':'？'):''}</strong></div>
  ${pts&&!right().done?`<p class="tip">${right().name}はこのあと調合するので、台の数は変わります。</p>`:''}${again?again:p.cards.length>1&&(any||sum(p.out))?'<p class="tip again">作った素材は、ほかのレシピの材料にも使えます。</p>':''}${sum(p.book)?'<div class="cargo"><span><small>魔術書で使い放題</small>'+p.book.map((n,i)=>n?sym(i):'').join('')+'</span></div>':''}
  ${p.k===9&&!p.scholar?btn('scholar','マンドレイク2個で魔術書を使う','full',!plans(p,spell).length):''}
  <div class="actions">${btn('undo','戻す','',!undo.length)}${btn('bulk','一括配置','',!ready)}${btn('finish',nick(right())+'に渡す　›','primary')}</div>`
 }
 else if(s==='gift')html=head('魔法陣へ移す','よろず魔女')+'<p>鍋に全種類がそろいました。1個を得点にできます。</p>'+choices('gift')+'<div class="actions">'+btn('gift:-1','使わずに渡す')+'</div>';
 hud(look===null?chips(o):'',html,look===null?'':'looking');table.show(...view);
 if(sel&&s==='pick'&&look===null)table.choose(sel.j,sel.flip?rotate(p.hand[sel.j]):p.hand[sel.j])
}
/* a recipe may be brewed from what the others have just made. Said in words, or it looks as if it had come from nothing */
function chained(p){
 const from=(p.log||[]).filter(e=>e.o&&sum(e.o));if(!from.length)return '';
 const no=from.map(e=>p.cards.find(c=>c.id>0&&keyOf(c,g.i)===e.c)).filter(Boolean).map(c=>String(c.id).padStart(2,'0'));
 return `<p class="tip again">${no.length===from.length&&no.length<5?no.join('・')+'番':'ほかのレシピ'}の材料に使った分　${pieces(from.reduce((a,e)=>add(a,e.o),zero()))}</p>`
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
const allBody=()=>head('全員の場',btn('menu',N?'部屋を出る':'中断','small')+btn('look:-1','もどる','small'))+standings()+'<p class="tip">鍋は、上から順に下の人へ渡します。いちばん下の人は、いちばん上の人へ。</p>'+g.ps.map((p,i)=>`<button type="button" class="seatrow c${tone(p)}" data-a="look:${i===viewer()?-1:i}">${face(p)}<b>${p.name}</b><span>${talent(p)}</span>${arcLine(p)}<i>✧${sum(p.circle)}</i></button>`).join('');
function resultBody(){
 const w=g.win,win=w.length>0;
 return head(win?headingWin():'第 '+g.round+' ラウンドの結果',win?(filmed()?btn('movie','▶ ムービー','small'):''):'✧5で勝ち')+standings()+`<div class="lines">${g.ship.map((x,i)=>{const p=g.ps[i];return `<div class="res c${tone(p)}"><b>${nick(p)}<small>→ ${nick(target(g,i))}</small></b><span>${pieces(x.sent,'空の鍋')}</span><strong>${sum(p.bonus)?'＋'+sum(p.bonus):''}</strong><i>✧${sum(p.circle)}</i></div>`}).join('')}</div>${win?'<p class="tip">得点 → 種類の多さ → 作業台の少なさの順で比べます。</p>':''}
 <div class="actions">${N?endButtons(win):btn('menu','タイトル')+btn(win?'again':'next',win?againText():'手札を左へ　›','primary')}</div>`
}
function scored(i,n){const q=table.where({type:'circle',seat:i}),e=document.createElement('div');e.className='plus';e.textContent='＋'+n;e.style.left=q.x+'px';e.style.top=q.y+'px';$('stage').append(e);setTimeout(()=>e.remove(),1500);chime([784,1175])}
function tapped(t){
 if(!g||!$('shroud').hidden||g.mask)return;
 if(busy){table.skip();return}
 const v=viewer(),s=g.phase,p=now();
 if(s==='pick'&&t.type==='hand'){if(N&&!mine())return;if(sel&&sel.j===t.j)return canTurn(p,p.hand[t.j])?dispatch('turn'):undefined;sel={j:t.j,flip:false};look=null;chime([440]);return render()}
 if(sel){if(!p.random)dispatch('unpick');return}
 if(t.type==='hand')return;
 if(t.type==='coin')return dispatch('power');
 if(t.type==='none'){if(look!==null){look=null;render()}return}
 if(t.seat!==v){look=look===t.seat?null:t.seat;return render()}
 if(look!==null){look=null;return render()}
 if(s==='brew'&&t.type==='card'){const c=p.cards[t.j];if(c.used)return dispatch('back:'+t.j);if(blank(c))return notice('アルカナだけのカードです');if(!plans(p,c).length)return notice('素材が足りません');return dispatch('use:'+t.j)}
 if(s==='arc'&&t.type==='row'&&p.s[t.t]){if(p.pending[1])return dispatch('arc:1:'+t.t);if(p.brewer)return dispatch('arc:3:'+t.t)}
}

/* ------------------------------------------------------------------ screens both tables share */
const oneOf=(p,cls,t)=>`<div class="${cls} c${tone(p)}">${face(p)}<b>${p.name}</b>${t}</div>`;
function maskScreen(p,s){const L=left(),R=right();return `<div class="pass paper"><small>次のプレイヤー</small><h2>${p.name}さんに交代</h2><div class="trio">${L===R?oneOf(L,'side',GIVER+TAKER)+'<u>⇄</u>'+oneOf(p,'mid',''):oneOf(L,'side',GIVER)+'<u>→</u>'+oneOf(p,'mid','')+'<u>→</u>'+oneOf(R,'side',TAKER)}</div><p>${labels[s]}番です。<br>本人だけが画面を見てください。</p>${btn('unmask','手番を始める','primary full')}</div>`}
// Use the same starting stock, arcana and capacity as the actual first turn.
function openingCard(k){
 const witch={cards:[],count:[0,0,0]};setup(witch,k);
 const rows=witch.s.map((n,i)=>`<div class="stockrow${n===cap[i]?' filled':''}">
  ${sym(i)}<span>${types[i]}</span><b>${n}<small> / ${cap[i]}</small></b>
  <span aria-hidden="true" class="cubes col${i}">${stockSlots(i,n)}</span>
 </div>`).join('');
 const bonus=witch.count.map((n,i)=>n?`<span>${sym(i+5)}${arc[i]} ${n}</span>`:'').join('');
 return `<article class="candidate">
  <div class="idwitch">${portrait(k)}<h3>${powers[k][0]}</h3></div>
  <div class="initial"><div class="stocktitle">初期配置 <b>計${sum(witch.s)}個</b></div>${rows}</div>
  <div class="firsthand"><span>手札 ${k===11?5:4}枚</span>${bonus}${witch.cards.length?'<span>固有レシピ</span>':''}</div>
  <p>${powers[k][2]}</p>${btn('witch:'+k,'この魔女にする　›','primary').replace('data-a=',`aria-label="${powers[k][0]}を選ぶ" data-a=`)}
 </article>`
}
const stockSlots=(i,n)=>Array.from({length:cap[i]},(_,j)=>'<i class="'+(j<n?'lit':'')+'"></i>').join('');
const witchScreen=p=>`<section class="select paper draft"><small>${p.name}　／　上級</small><h2>今夜の魔女を選ぶ</h2>
 <p>色のついたマスが最初の素材です。数字は個数と上限を表します。</p>
 <div class="duo">${p.choice.map(openingCard).join('')}</div></section>`;
let resultSpoken=false;
function render(reset=false){
 if(table)render3();else render2(reset);
 if(g?.phase!=='result'){resultSpoken=false;return}
 if(resultSpoken||g.win.length||!casting())return;
 resultSpoken=true;
 const i=viewer(),p=g.ps[i];
 if(sum(p.bonus))WWMusic.speak(p.who,'point');
 else if(mood(i)==='panic')WWMusic.speak(p.who,'panic')
}

/* ------------------------------------------------------------------ the flat table, for devices without 3D */
function board(p,compact=false){
 return `<div class="board ${compact?'mini':''}"><div class="score"><b>${face(p)}${p.name}</b><span class="circle">✧ ${sum(p.circle)} / 5</span></div>
 ${all.map(i=>`<div class="row">${sym(i)}<span class="cubes col${i}">${stockSlots(i,p.s[i])}</span><b>${p.s[i]}<small>/${cap[i]}</small></b></div>`).join('')}</div>`
}
function details(){
 const open=['arc','brew','gift','result'].includes(g.phase);
 modal('<h2>みんなの作業台</h2>'+standings()+'<p>上から順に右隣へ渡し、最後は先頭へ戻ります。</p>'+g.ps.map(p=>`<section class="detail">${board(p)}<b>${talent(p)}</b> ${arcLine(p)}<p>${powers[p.k][2]}</p>魔法陣 ${pieces(p.circle)}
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
 if(s==='witch'){main(N&&!mine()?'<div class="pass paper">'+waitBody()+'</div>':witchScreen(p),true);return}
 let html='',bottom='';const off=N&&!mine();
 if(off)html=waitBody();else if(s==='force')html='<p>同じ種類を3個取ります。あふれた分は左隣の得点です。</p>'+choices('force');
 if(off);else if(s==='pick'&&p.random)html='<p>命知らずで引いたカードです。向きを決めてください。</p><div class="faces">'+[p.hand[0],rotate(p.hand[0])].map((c,i)=>recipe(c,'pick:0:'+i,i?'反転で決定':'通常で決定')).join('')+'</div>';
 else if(s==='pick'){
  html=`<div class="grid">${p.hand.map((c,j)=>recipe(c,'choose:'+j,blank(c)?'アルカナだけ':canTurn(p,c)?'反転可':'この向きで出す')).join('')}</div>
  <p class="tip">公開後は向きが固定されます。斜線はどちらか1個。</p>`;
  if(!p.k&&!p.spent)bottom=btn('askredraw','手札を全交換 ・ 1回限り');
  if(p.k===12)bottom=btn('risk','ランダムに出す ＋ 追加アルカナ');
  if(p.cards.length)html+='<details><summary>場に残っているレシピ　'+p.cards.length+'枚</summary><div class="grid">'+p.cards.map(c=>recipe(c,'','場')).join('')+'</div></details>'
 }
 if(!off&&(s==='arc'||s==='dare')){html=arcanaBody(p);bottom=btn('undo','戻す','',!undo.length)+btn('endArc',s==='dare'?'公開へ　›':'調合へ　›','primary')}
 if(!off&&s==='brew'){
  const ready=p.cards.map(c=>plans(p,c).length);
  html=`<div class="grid">${p.cards.map((c,j)=>c.used&&(p.log||[]).some(e=>e.c===keyOf(c,g.i))?recipe(c,'back:'+j,'使用済　取り消す'):recipe(c,'use:'+j,c.used?'使用済':ready[j]?'調合する':blank(c)?'アルカナだけ':'素材不足',!ready[j])).join('')}</div>
  <p class="tip">${ready.some(Boolean)?'使う順番は自由。生成物は次の調合にも使えます。':'使えるレシピがありません。'} 残った生成物はすべて鍋に入ります。</p>`;
  if(p.k===9&&!p.scholar)html+=btn('scholar','マンドレイク2個で魔術書を使う','full',!plans(p,spell).length);
  bottom=btn('undo','戻す','',!undo.length)+btn('bulk','一括配置','',!ready.some(Boolean))+btn('finish',nick(q)+'に渡す　›','primary')
 }
 if(!off&&s==='gift'){html='<p>よろず魔女の能力で鍋の1個を得点にできます。</p>'+choices('gift');bottom=btn('gift:-1','使わずに渡す')}
 const output=s==='pick'||s==='force'?'':`<div class="tray"><div><span>生成物</span>${pieces(p.out,'まだありません')}</div><div id="pot"><img src="brewpot.webp" alt="鍋">${pieces(p.pot,'空')}</div>${sum(p.book)?'<div>魔術書 ∞ '+pieces(p.book)+'</div>':''}</div>`;
 main(`<div class="bar">${btn('menu',N?'部屋を出る':'中断')}<span>${p.name}　·　${g.n}人戦</span>${btn('all','全員の場 ›')}</div>
 <div class="table"><aside><div class="boards">${board(p)}${board(q,true)}</div>
 <div class="stat paper">${btn('power',portrait(p.k)+talent(p)+' ›','text')}${arcLine(p)}</div>
 <div class="direction">${GIVER}${left().name}　→　${p.name}　→　${TAKER}${q.name}</div>${s==='force'?'':'<div class="paper outlook">'+outlookBox()+'</div>'}</aside>
 <section class="work paper"><div class="sectionhead"><h2>${labels[s]}</h2><small>${s==='pick'?'研究':s==='force'?'準備':s==='dare'?'命知らず':'公開 '+p.picked.id+'番'}</small></div>
 ${output}${html}${bottom?'<div class="actions">'+bottom+'</div>':''}</section></div>`,reset)
}
function results(){
 const winners=g.win,win=winners.length>0;
 main(`<section class="results paper"><div class="resulthead"><img src="${win?'guest':'scholar'}.webp" alt=""><div><small>${win?'魔法陣が完成しました':'第 '+g.round+' ラウンド'}</small><h2>${win?headingWin():'鍋を右隣へ'}</h2><p>${win?'得点 → 種類数 → 作業台の少なさで判定。':'あふれた分は送り主の魔法陣へ。'}</p></div></div>
 ${standings()}${g.ship.map((x,i)=>{const p=g.ps[i];return `<div class="line" style="--delay:${i*.11}s"><div class="score"><b>${p.name} → ${target(g,i).name}</b><span class="circle">${sum(p.circle)} / 5</span></div>
 <div class="sent"><img src="brewpot.webp" alt="鍋">${pieces(x.sent,'空の鍋')}<strong>＋${sum(p.bonus)}点</strong></div>
 ${sum(x.overflow)?'<div>あふれた素材　'+pieces(x.overflow)+'</div>':''}${sum(x.other)?'<div>能力による得点　'+pieces(x.other)+'</div>':''}
 ${win?'<p>魔法陣 '+pieces(p.circle)+'　'+score(p)[1]+'種類 ／ 作業台 '+sum(p.s)+'個</p>':''}</div>`}).join('')}
 <div class="actions">${N?endButtons(win):btn('menu','ホーム')+(win&&filmed()?btn('movie','▶ ムービー'):btn('all','全員の場'))+btn(win?'again':'next',win?againText():'手札を左へ　›','primary')}</div></section>`,true)
}

/* ------------------------------------------------------------------ actions */
function checkpoint(){undo.push(copy(now()))}
function confirmBox(title,prompt,act,t='決定'){modal('<h2>'+title+'</h2><p>'+prompt+'</p><div class="actions">'+btn('close','キャンセル')+btn(act,t,'primary')+'</div>')}
function pickFace(j){
 const p=now(),c=p.hand[j],can=canTurn(p,c);
 modal('<h2>'+(can?'向きを決めて伏せる':'このレシピを伏せる')+'</h2><p>'+(blank(c)?'調合はできません。秘薬・カラス・魔術書を2個ずつ数えます。':'上が必要な素材、下が生成物です。今は使えなくても場に残ります。')+'</p><div class="faces">'+[c,...(can?[rotate(c)]:[])].map((card,i)=>recipe(card,'pick:'+j+':'+i,(i?'反転':'通常')+'で決定')).join('')+'</div>')
}
/* Every step of a turn goes into p.log: what a recipe took and gave. So a single recipe can be taken back later. */
const note=(p,e)=>{(p.log||(p.log=[])).push(e)};
const cost=(p,v)=>({s:diff(p.s,v.s),o:diff(p.out,v.out),b:v.stock,g:v.gain});
let bulk=null;                                   // while 一括配置 is at work: how many recipes it used, and which ones to leave alone
/* for 一括配置, one way for every result and every choice of ingredients: from the spellbook first, then from the workbench */
function ways(p,c){
 const m=new Map();for(const v of plans(p,c)){const e=cost(p,v),k=v.gain.join()+'/'+add(add(e.s,e.o),e.b).join(),w=sum(e.b)*50+sum(e.s),o=m.get(k);if(!o||w>o.w)m.set(k,{v,w})}
 return Array.from(m.values(),o=>o.v)
}
const pickBox=(j,title,list)=>modal('<h2>'+title+'</h2>'+(bulk&&j>=0?'<p>'+short(now().cards[j])+'</p>':'')+'<div class="plans">'+list+'</div>'+(bulk?'<div class="actions">'+btn('close','このカードは使わない')+'</div>':''));
function planMenu(j){
 const p=now(),c=j===-1?spell:p.cards[j];
 variations=bulk?ways(p,c):plans(p,c);if(!variations.length)return;
 if(variations.length===1){perform(j,0);return}
 const groups=new Map();
 variations.forEach((v,i)=>{const k=v.gain.join();if(!groups.has(k))groups.set(k,i)});
 if(groups.size>1)pickBox(j,'何を作りますか',[...groups.values()].map(i=>btn('gain:'+j+':'+i,pieces(variations[i].gain))).join(''));
 else costMenu(j,0)
}
function costMenu(j,index){
 const p=now(),gain=variations[index].gain;
 const vs=variations.map((v,i)=>({...v,i})).filter(v=>v.gain.join()===gain.join());
 if(vs.length===1){perform(j,vs[0].i);return}
 pickBox(j,'何を使いますか','<p>作るもの　'+(j===-1?'魔術書':pieces(gain))+'</p>'+vs.map(v=>btn('pay:'+j+':'+v.i,[diff(p.s,v.s),diff(p.out,v.out),v.stock].map((a,i)=>sum(a)?'<span>'+['作業台','生成物','魔術書'][i]+' '+pieces(a)+'</span>':'').join(''))).join(''))
}
function perform(j,k){
 const p=now(),v=variations[k];
 if(j===-1){modal('<h2>魔術書学者</h2><p>この回、何度でも使える素材を選びます。</p>'+choices('study:'+k,i=>p.book[i]));return}
 closeDialog();if(!bulk)checkpoint();const c=p.cards[j];note(p,{a:'use',c:keyOf(c,g.i),...cost(p,v)});use(p,c,v);
 hint={seat:g.i,kind:'brew',card:p.cards.includes(c)?j:undefined};render();if(!table)burst('pot',1);chime([392,587,784]);WWMusic.speak(p.who,'brew');
 if(bulk){bulk.n++;return bulkOn(true)}
}
/* 一括配置: every recipe that can be used, from left to right, over and over until nothing is left to do. It does not weigh anything
   up: where a recipe leaves a choice the person decides, and a second tap takes a recipe back. */
async function bulkOn(pause){
 const r=run,b=bulk;busy=true;if(pause&&table){await wait(780);if(r!==run||!g||b!==bulk)return}
 const p=now(),j=p.cards.findIndex(c=>c.id!==-2&&!b.skip.includes(keyOf(c,g.i))&&plans(p,c).length);busy=false;
 if(j>=0){b.at=keyOf(p.cards[j],g.i);return planMenu(j)}
 bulk=null;if(!b.n)undo.pop();else notice(b.n+'枚使いました。もう一度タップすると取り消せます。');render()
}
function dismiss(){closeDialog();if(bulk){bulk.skip.push(bulk.at);return bulkOn(false)}}
/* take back one recipe: all of them are undone and used again in the same order without it. A recipe that lived on what it made
   has to go as well. */
function takeBack(j){
 const p=now(),k=keyOf(p.cards[j],g.i),log=p.log||[];if(!log.some(e=>e.c===k))return notice('この回はもう使いました');
 const uses=log.filter(e=>e.g);let s=uses.reduce((a,e)=>add(a,e.s),p.s),o=uses.reduce((a,e)=>diff(add(a,e.o),e.g),p.out);const keep=[],gone=[];
 for(const e of log){
  if(!e.g){keep.push(e);continue}if(e.c===k)continue;const left=diff(o,e.o);
  if(left.some(n=>n<0)){if(e.a!=='use'||!p.cards.some(c=>keyOf(c,g.i)===e.c))return notice('ここで作った素材をもう使っています。「戻す」で戻してください。');gone.push(e.c);continue}
  s=diff(s,e.s);o=add(left,e.g);keep.push(e)
 }
 checkpoint();p.s=s;p.out=o;p.log=keep;p.cards.forEach(c=>{const x=keyOf(c,g.i);if(x===k||gone.includes(x))c.used=false});
 render();chime([587,392]);if(gone.length)notice('つながっていた'+gone.length+'枚も取り消しました')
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
 if(a==='close')return dismiss();
 if(a==='level'&&!x)return table&&table.level();
 if(a==='goal'){cfg.goal=WW.seriesGoal(j);return home()}
 if(a==='music')return WWMusic.open();
 if(a==='showcast'){cfg.cast=!!j;if(!j)WWMusic.quiet();return home()}
 if(a==='pickcast')WWMusic.speak(t,'select');
 if(onlineDo(a,x,j,t))return;
 if(a==='guide')return modal($('guide').innerHTML,true);
 if(a==='audio'){
  return WWMusic.toggle()
 }
 if(a==='n'){cfg.n=j;cfg.h=Math.min(cfg.h,j);return home()}
 if(a==='h'){cfg.h=j;return home()}
 if(a==='adv'){cfg.advanced=!!j;return home()}
 if(a==='mode'){cfg.mode=j;return home()}
 if(a==='level'){cfg.level=j;return home()}
 if(a==='cast')return castMenu(j);
 if(a==='pickcast'){const k=cfg.who.indexOf(t);if(k>=0)cfg.who[k]=cfg.who[j];cfg.who[j]=t;closeDialog();return home()}
 if(a==='skip')return closing&&closing();
 if(a==='loud'){const v=document.querySelector('#show video');if(v){v.muted=!v.muted;document.querySelector('[data-a="loud"]').textContent=v.muted?'音を出す':'消音'}return}
 if(a==='movie')return victory(true);
 if(a==='start'&&readSave()&&!WW.finished(readSave()))return confirmBox('新しく始めますか','保存中の対戦を上書きします。','begin','新しく始める');
 if(a==='begin'||a==='start')return begin();
 if(a==='resume'){g=readSave();if(!g)return home();shown=Math.max(0,g.ps.findIndex(q=>!q.cpu));return enter()}
 if(a==='menu'){WWMusic.quiet();storeGame();window.scrollTo(0,0);return home()}
 if(!g||busy)return;
 if(a==='again'&&g.win?.length){
  const prev=g;g=create(prev.n,prev.h,prev.advanced,prev.series?.goal,prev);g.level=prev.level||cfg.level;
  g.ps.forEach((q,i)=>{q.name=prev.ps[i].name;q.who=prev.ps[i].who});
  run++;if(table)table.reset();shown=0;return enter()
 }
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
 if(a==='extra'){checkpoint();note(p,{a:'extra',j});p.extra=false;p.pending[j]++;return render()}
 if(a==='arc'){
  checkpoint();note(p,{a:'arc',j,t});hint={seat:g.i,kind:j===1?'raven':j===0?'potion':'arc'};power(p,j,t);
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
 if(a==='study'){checkpoint();const v=variations[j];note(p,{a:'book',t,...cost(p,{...v,gain:zero()})});p.s=v.s;p.out=v.out;p.scholar=true;p.book[t]=1;closeDialog();return render()}
 if(a==='bulk'){checkpoint();bulk={n:0,skip:[]};return bulkOn(false)}
 if(a==='back')return takeBack(j);
 if(a==='undo'&&undo.length){g.ps[g.i]=undo.pop();return render()}
 if(a==='finish'){const v=add(p.out,p.pot);return confirmBox(right().name+' に渡す','鍋の中身　'+pieces(v,'空の鍋')+'<br>確定後はこの回の調合を変更できません。','send','確定')}
 if(a==='send'){closeDialog();return complete()}
 if(a==='gift'){p.gift=j;if(j>=0)power(p,4,j);return advance()}
 if(a==='next'){pass(g);chime([330,440]);return phase('force')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]');
 if(e.target===$('shroud'))return dismiss();
 if(!b||b.disabled||(!$('shroud').hidden&&!$('dialog').contains(b)))return;
 dispatch(b.dataset.a)
});
document.addEventListener('keydown',e=>{
 if($('shroud').hidden)return;
 if(e.key==='Escape')dismiss();
 if(e.key==='Tab'){
  const a=Array.from($('dialog').querySelectorAll('button:not(:disabled),a,input,select')),k=a.indexOf(document.activeElement)+(e.shiftKey?-1:1);
  e.preventDefault();a[(k+a.length)%a.length].focus()
 }
});
function chime(notes){
 if(!sound||!audio)return;
 WWMusic.impact(notes);
 notes.forEach((hz,j)=>{
  const time=audio.currentTime+.09*j;
  [1,2.01,3.98].forEach((f,k)=>{
   const o=audio.createOscillator(),v=audio.createGain();o.frequency.value=f*hz;v.gain.setValueAtTime(.001,time);v.gain.exponentialRampToValueAtTime(.047/(k+1),time+.013);v.gain.exponentialRampToValueAtTime(.0001,time+.55);o.connect(v);v.connect(audio.destination);o.start(time);o.stop(time+.57)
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

/* ------------------------------------------------------------------ keeping up to date. A tab that stayed open, or a page out of the
   browser's store, would go on showing an old version: the page looks for a newer one and moves over by itself. A game goes on
   where it was. */
let asked=0;
async function renew(){
 if(document.hidden||N||Date.now()-asked<45000)return;asked=Date.now();
 try{
  const t=await (await fetch(location.pathname+'?now='+asked,{cache:'no-store'})).text(),v=(t.match(/witch\.js\?v=([\w.-]+)/)||[])[1];
  if(!v||v===VER||sessionStorage.getItem('ww.tried')===v)return;
  if(busy||bulk||!$('shroud').hidden||!$('show').hidden||/INPUT/.test(document.activeElement&&document.activeElement.tagName)){asked=0;setTimeout(renew,9000);return}
  sessionStorage.setItem('ww.tried',v);if(g){storeGame();sessionStorage.setItem('ww.back','1')}
  await fetch(location.href,{cache:'reload'});location.reload()
 }catch{}
}
document.addEventListener('visibilitychange',renew);addEventListener('pageshow',renew);
WWMusic.init();
if(!onlineStart())home();
try{if(sessionStorage.getItem('ww.back')){sessionStorage.removeItem('ww.back');if(readSave())dispatch('resume')}}catch{}
renew();
