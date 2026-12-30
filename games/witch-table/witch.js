'use strict';
/* ワーリング・ウィッチクラフト — the page: title screen, the phases of a round, and what is written around the table.
   engine.js has the rules, ai.js the CPU players, scene.js the 3D table, cast.js the characters (their pictures and movies are named
   in chara/chara.js). Where 3D cannot run, the same page draws a flat table. */
const VER=(document.currentScript.src.match(/[?&]v=([\w.-]+)/)||[0,'0'])[1]; // index.html says which version this is
const {types,cap,arc,powers,zero,sum,diff,add,copy,shuffle,rotate,blank,canTurn,options,plans,use,create,setup,fresh,force,redraw,selectCard,reveal,power,collect,score,settle,pass,target,spell,all}=WW,AI=WWAI,CAST=WWCAST,MIX=WWMIX;
AI.loadModels(WWMODELS);
const $=id=>document.getElementById(id),saveKey='playroom.ww.table.3',cfgKey='playroom.ww.cfg',pdf='https://www.alderac.com/wp-content/uploads/2025/04/WhirlingWitchcraft_BaseGame_Rulebook_Optimized.pdf';
const LEVEL_NOTE=['','思いつきで選びます。初めての人向けです。','その場でいちばん良さそうな手を選びます。','レシピの使い方を全部調べて選びます。','両隣の動きまで読んで選びます。','この先を何百通りも試してから選びます。'];
let g=null,cfg={goal:1,n:4,h:1,advanced:false,level:2,names:[],who:[0,1,2,3,4]},undo=[],focusBefore,warned=false,audio=null,sound=false;
try{const c=JSON.parse(localStorage.getItem(cfgKey));if(c&&c.n>1&&c.n<6&&c.h>0&&c.h<=c.n)cfg={...cfg,...c,level:Math.min(5,Math.max(1,c.level||2))}}catch{}
/* the characters stay out of the way unless the title screen has been told to show them */
cfg.goal=WW.seriesGoal(cfg.goal);
const withFriends=()=>!!N||!!cfg.mode;
const casting=()=>withFriends()?(cfg.onlineCast??cfg.cast??true):!!cfg.cast;
const clean=s=>String(s||'').replace(/[<>&"'`\\]/g,'').trim().slice(0,8);
cfg.names=(Array.isArray(cfg.names)?cfg.names:[]).map(clean);if(!Array.isArray(cfg.who)||cfg.who.length!==5)cfg.who=[0,1,2,3,4];
// Keep valid seats when loading an older selection.
const spare=CAST.order.filter(k=>!cfg.who.includes(k));
cfg.who=cfg.who.map(k=>CAST.order.includes(k)?k:spare.shift());

/* ------------------------------------------------------------------ small pieces of HTML */
const btn=(a,t,cls='',disabled=false)=>`<button type="button" class="${cls}" data-a="${a}" ${disabled?'disabled':''}>${t}</button>`;
const sym=(i,s='')=>`<i data-symbol="${i}" class="ico ${s} ${i>=5?'sig':''}" style="background-position:${i>=5?(i-5)*50:i*25}% center" title="${i>=5?arc[i-5]:types[i]}" role="img" aria-label="${i>=5?arc[i-5]:types[i]}"></i>`;
let symbolTimer;
function showSymbol(indexes,x,y){
 const tip=$('symbolTip');
 if(!tip||!indexes.length)return;
 const label=i=>i>=5?arc[i-5]:types[i];
 if(!indexes.every(i=>Number.isInteger(i)&&i>=0&&i<8))return;
 tip.innerHTML=indexes.length===5?'？　好きな素材を1種類':indexes.map(i=>sym(i)+'<span>'+label(i)+'</span>').join('<small>または</small>');
 tip.hidden=false;
 const w=tip.offsetWidth,h=tip.offsetHeight;
 tip.style.left=Math.max(8,Math.min(innerWidth-w-8,x-w/2))+'px';
 tip.style.top=Math.max(8,Math.min(innerHeight-h-8,y>h+30?y-h-24:y+26))+'px';
 clearTimeout(symbolTimer);symbolTimer=setTimeout(()=>{tip.hidden=true},2000)
}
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
function main(html,reset=false){WWReact.refresh();$('main').innerHTML=html;$('brand').innerHTML=g?g.series?'第'+g.series.number+'戦　R'+g.round+'<i>'+g.series.goal+'勝先取</i>':'第 '+g.round+' ラウンド':'✦ PLAYROOM ✦';if(reset)window.scrollTo(0,0);
 const t=document.querySelector('.hud .tally');if(t&&getComputedStyle(t).position==='absolute'){t.style.left=Math.round($('brand').getBoundingClientRect().right)+12+'px';t.style.right=Math.round(innerWidth-$($('react').hidden?'everyone':'react').getBoundingClientRect().left)+12+'px'} // on a flat screen the wins stand in the line of the header
 const w=document.querySelector('.tally');if(w&&[...w.querySelectorAll('b')].some(b=>b.scrollWidth>b.clientWidth))w.classList.add('tight')} // a long name needs the room of the stars: ★2 instead of ★★☆
function modal(html,wide=false,ownClose=false){
 if($('shroud').hidden)focusBefore=document.activeElement;
 $('shroud').hidden=false;document.body.classList.add('locked');
 const d=$('dialog');d.className=wide?'wide':'';d.innerHTML=(ownClose?'':btn('close','×','close'))+html;d.scrollTop=0;d.querySelector('button').focus({preventScroll:true})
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
/* what every person has won so far, on the screen all the time while a match over several games goes on. Always in the same order,
   whoever sits where in this game. */
function tally(){
 const s=g&&g.series;if(!s)return '';const v=N?N.me:shown,stars=g.n<3||g.n<4&&s.goal<6||g.n<5&&s.goal<4,id=i=>g.ps[i].id??i;
 return '<div class="tally" role="status" aria-label="勝利数">'+g.ps.map((_,i)=>i).sort((a,b)=>id(a)-id(b)).map(i=>{const p=g.ps[i],w=s.wins[i];return `<span class="c${tone(p)}${i===v?' me':''}${w>=s.goal?' gold':w===s.goal-1?' near':''}"><b>${nick(p)}</b><i title="${w}勝" data-n="★${w}">${stars?'★'.repeat(Math.min(w,s.goal))+'<s>'+'★'.repeat(Math.max(0,s.goal-w))+'</s>':'★'+w}</i></span>`}).join('')+'</div>'
}
/* The places, see fields.js. cfg.field is what this person wants: a place, or 'auto' = another one for every game, where each comes up once
   before one comes back. Everybody chooses for their own screen; with friends, all who leave it at 'auto' see the same one. */
const PLACES=[['sakura','夜桜の庭'],['candy','お菓子の家'],['cloud','雲の上'],['desert','砂漠の遺跡'],['clock','からくり時計塔'],['atelier','魔女の工房'],['forest','月夜の森'],['tower','星見の塔'],['grave','かぼちゃの墓場'],['lava','溶岩の洞窟'],['ice','氷の湖'],['sea','海の底']],NEWER=5,placeKey='playroom.ww.places.2',hereKey='playroom.ww.here';
const isPlace=id=>PLACES.some(p=>p[0]===id),placeName=id=>(PLACES.find(p=>p[0]===id)||['','一戦ごとに変わる'])[1];
const stored=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch{}return null};
function placeBag(){const ids=PLACES.map(p=>p[0]);let b=stored(placeKey);b=Array.isArray(b)?b.filter(isPlace):shuffle(ids.slice(0,NEWER)).concat(shuffle(ids.slice(NEWER)));if(b.length<2)b=b.concat(shuffle(ids.filter(x=>x!==b[0])));stored(placeKey,b);return b}
const nextPlace=want=>isPlace(want)?want:placeBag()[0];
function takePlace(want){if(isPlace(want))return want;const b=placeBag(),id=b.shift();stored(placeKey,b);return id}
let here='';                                     // the place that is up on this screen
/* where a game is shown on this screen: the place this person always wants, the one picked during this very game, or the game's own.
   no = which game of the room it is */
function placeFor(id,no){const h=N&&stored(hereKey);return isPlace(cfg.field)?cfg.field:h&&h.game===N.code+':'+no&&isPlace(h.id)?h.id:id}
function movePlace(id){ // during a game
 if(isPlace(cfg.field)){cfg.field=id;keep()}stored(placeKey,placeBag().filter(x=>x!==id));if(N)stored(hereKey,{game:N.code+':'+N.games,id});else g.field=id;
 if(id!==here){goTo(id);cue('arrive-'+id)}
}
const poseKey='playroom.ww.full',guest=k=>!!window.WWCHARA[k]?.stand;
const poseLabels=['上半身','全身','上半身・大'],savedPose=stored(poseKey);
let figurePose=savedPose==='close'?2:Number(savedPose===true);
const sizeKey='playroom.ww.portraitSize',sizes=[100,125,145,170,200,225],savedSize=stored(sizeKey);
let portraitSize=sizes.includes(savedSize)?savedSize:125;
const portraitScale=()=>portraitSize/100;
const myCharacter=()=>g&&!g.mask?g.ps[viewer()]?.who:N?.people?.[N.me]?.who??cfg.who[0];
const scalable=k=>guest(k)||(withFriends()&&CAST.order.includes(k));
const portraitPose=k=>guest(k)?figurePose:0;
function poseField(sample=false,who=null){
 if(!casting())return '';
 const k=who??(scalable(myCharacter())?myCharacter():(g?g.ps.map(p=>p.who):cfg.who).find(guest)??CAST.order.find(guest));
 if(k==null)return '';
 const choices=guest(k)?poseLabels.map((label,j)=>{
  const icon=sample?CAST.preview(k,'normal',j):'';
  return `<button type="button" data-a="figure:${j}" aria-pressed="${j===figurePose}" class="${j===figurePose?'sel':''}">${icon}${label}</button>`
 }).join(''):'';
 const resize=sizes.map(n=>`<button type="button" data-a="figuresize:${n}" aria-pressed="${n===portraitSize}" class="${n===portraitSize?'sel':''}">${n}%</button>`).join('');
 return `${choices?`<div class="field guest-poses"><b>${who==null&&!withFriends()?'ゲストの駒':'構図'}</b><div class="seg">${choices}</div></div>`:''}
 <div class="field guest-size"><b>大きさ</b><div class="seg figure-sizes">${resize}</div></div>
 ${sample&&who==null?`
 <p class="pose-hint">${choices?'「上半身・大」は顔と肩を大きく映します。':''}キャラをタップすると表情が変わります。スタンプは長押しか上の「💬」から。拡大は「立ち絵」から。奥の駒は盤面に合わせて縮小します。</p>`:''}`
}
function figureMenu(who,idx){
 if(!scalable(who)||!casting())return;
 const seat=g?(g.ps[idx]?.who===who?idx:g.ps[viewer()]?.who===who?viewer():g.ps.findIndex(p=>p.who===who)):-1;
 const own=g?seat===viewer():who===myCharacter();
 const before=portraitSize,expression=seat<0?'normal':mood(seat);
 // A tap on our piece enlarges it immediately. The display settings never auto-zoom.
 if(own&&before<225)dispatch('figuresize:'+(before<200?200:225));
 const undoSize=own&&before!==portraitSize?btn('figuresize:'+before,before+'%に戻す','zoom-back'):'';
 modal(`<div class="figure-picker">
  <div class="figure-zoom" data-who="${who}" data-mood="${expression}" style="--ratio:${portraitSize/225}">${CAST.preview(who,expression,portraitPose(who))}</div>
  <div class="pose-title">${own&&canChangeCast()?btn('matchcast',CAST.name(who)+'の立ち絵 ▸ キャラ変更','zoom-back'):'<strong>'+CAST.name(who)+'の立ち絵</strong>'}${undoSize}${btn('close','完了','primary')}</div>
  ${poseField(true,who)}${own?'':'<small>奥の駒は盤面に合わせて縮小されます。</small>'}</div>`,false,true);
}
const placeField=value=>`${poseField()}<div class="field"><b>背景</b>${btn('places',placeName(value)+'　›','where')}</div>`;
/* whether what a recipe has made may go into the next recipe, as the printed rules have it. The page starts without that: see plans() in engine.js */
const chainField=(key,value)=>`<div class="field"><b>できた素材</b><div class="seg">${[[0,'渡すだけ'],[1,'材料にも使う']].map(([k,t])=>btn(key+':'+k,t,+!!value===k?'sel':'')).join('')}</div></div>`;
const chainNote=value=>value?'次のカードの材料にも使えます。原作のルールです。':'次のカードの材料には使えません（原作では使えます）。';
function placeMenu(){
 const fixed=isPlace(cfg.field),value=g?here:cfg.field,view=id=>'field/'+id+'-view.webp?v=2';
 const who=myCharacter();
 const enlarge=casting()&&scalable(who)&&!g?.mask?btn('figuremenu:'+who,CAST.name(who)+'を拡大','full'):'';
 const change=canChangeCast()?btn('matchcast','キャラ変更　'+CAST.name(who)+'　›','full primary'):'';
 modal('<h2>表示設定</h2>'+change+(withFriends()?friendDisplay():'')+enlarge+WWCutins.controls()+poseField(true)+'<h3>背景</h3>'+(N||g?'<p class="prompt">自分の画面だけ変わります。</p>':'')
 +(g?`<div class="field stay"><b>次の対戦では</b><div class="seg">${btn('placestay:0','また変わる',fixed?'':'sel')}${btn('placestay:1','このまま',fixed?'sel':'')}</div></div>`:'')
 +'<div class="placelist">'+(g?'':btn('place:auto','<span class="any">'+PLACES.slice(0,4).map(([id])=>'<i style="background-image:url('+view(id)+')"></i>').join('')+'</span><b>一戦ごとに変わる</b>',fixed?'':'sel'))
 +PLACES.map(([id,t])=>btn('place:'+id,'<img src="'+view(id)+'" alt="" width="320" height="200" loading="lazy"><b>'+t+'</b>',id===value?'sel':'')).join('')+'</div>',true)
}
/* put the table there. The pictures may take a moment on a slow line: then it starts without them */
function goTo(id){
 here=nextPlace(id);
 document.body.style.setProperty('--place','url('+new URL('field/'+nextPlace(id)+'-view.webp?v=2',location.href)+')');
 return table&&id?Promise.race([table.field(id),new Promise(r=>setTimeout(r,2500))]).catch(()=>{}):null
}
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
 WWCutins.clear();
 run++;g=null;busy=false;bulk=pickup=null;stage(false);document.body.classList.remove('playing');if(table)goTo(nextPlace(cfg.field));
 const x=readSave(),seg=(a,vs,v)=>vs.map(([k,t])=>btn(a+':'+k,t,v===k?'sel':'')).join(''),upto=(a,b)=>Array.from({length:b-a+1},(_,i)=>[a+i,a+i]),cpus=cfg.n-cfg.h;
 keep();
 main(`<div class="landing"><div class="jacket"><img width="666" height="636" src="jacket.webp" alt="WHIRLING WITCHCRAFT"><div class="embers"></div></div>
 <section class="setup paper"><small>WHIRLING WITCHCRAFT　／　非公式版</small>
 <h1>ワーリング・<wbr>ウィッチクラフト</h1>
 <p>右隣の作業台から素材をあふれさせて、<br>魔法陣に5個集めよう。</p>
 ${btn('rank','✦　通算ランキング　›','full ww-open')}
 <div class="seg modes">${seg('mode',[[0,'CPU・1台で'],[1,'友達とオンライン']],cfg.mode?1:0)}</div>
 ${cfg.mode?friendsBody():`${x?btn('resume','続きから　·　'+(x.series?'第'+x.series.number+'戦　'+x.series.goal+'勝先取':'第'+x.round+'ラウンド'),'primary full'):''}
 <div class="field"><b>全員の席数</b><div class="seg">${seg('n',upto(2,5),cfg.n)}</div></div>
 <div class="field"><b>1台で遊ぶ人数</b><div class="seg">${seg('h',upto(1,cfg.n),cfg.h)}</div></div>
 <div class="people">${Array.from({length:cfg.h},(_,i)=>`<div class="person c${cfg.who[i]%5}">${casting()?btn('cast:'+i,CAST.tag(cfg.who[i])+'<small>変える</small>'):''}<input data-name="${i}" maxlength="8" autocomplete="off" enterkeyhint="done" aria-label="${i+1}人目の名前" placeholder="${cfg.h>1?(i+1)+'人目の名前':'あなたの名前'}" value="${cfg.names[i]||''}"></div>`).join('')}</div>
 <div class="field"><b>キャラ</b><div class="seg">${seg('showcast',[[0,'なし'],[1,'あり']],+casting())}</div></div>
 ${placeField(cfg.field)}
 ${goalField('goal',cfg.goal)}
 ${chainField('chain',cfg.chain)}
 <div class="field"><b>魔女カード</b><div class="seg">${seg('adv',[[0,'見習い'],[1,'上級']],+cfg.advanced)}</div></div>
 ${cpus?`<div class="field levels"><b>CPUの強さ</b><div class="seg">${seg('level',AI.LEVELS.slice(1).map((t,i)=>[i+1,t]),cfg.level)}</div></div>`:''}
 <div class="prompt">${cpus?'<b>CPU '+AI.LEVELS[cfg.level]+'</b>　'+LEVEL_NOTE[cfg.level]+'<br>':''}<b>できた素材</b>　${chainNote(cfg.chain)}<br>${cfg.advanced?'魔女は12種から各自2枚引き、1枚を選びます。':'全員が見習い。1度だけ手札を交換できます。'}</div>
 ${btn('start',(x?'新しく始める':'対戦開始')+'　›　'+cfg.h+'人'+(cpus?' ＋ CPU '+cpus+'人':''),x?'full':'primary full')}
 <div class="fine">${cfg.h>1?'同じ端末で交代します。':''}レシピは原作の60枚です。 ${btn('guide','詳細','text')}</div>`}
 </section></div><footer><nav><a href="${pdf}" target="_blank" rel="noopener">公式説明書 PDF ↗</a><a href="https://tabletopia.com/games/whirling-witchcraft" target="_blank" rel="noopener">Tabletopia ↗</a><a href="chara/?v=20261230chiwin1">魔女の肖像画・ボイス・勝利ムービー ›</a><a href="stardust.html">星屑のまわし鍋 ›</a></nav>Game by Erik Andersson Sundén　·　Illustration by Weberson Santiago<br>© 2021 Alderac Entertainment Group</footer>`);
 wantTable()
}

function redrawSetup(){
 const code=$('roomcode')?.value;
 home();if(code&&$('roomcode'))$('roomcode').value=code
}
function keep(){try{localStorage.setItem(cfgKey,JSON.stringify(cfg))}catch{}}
document.addEventListener('input',e=>{const i=e.target.dataset&&e.target.dataset.name;if(i!==undefined){cfg.names[+i]=clean(e.target.value);keep()}});
/* people take their seats: seat i goes to person order[i]. Persons 0 to h-1 are at this device, the others are CPUs; two people with the
   same name get a number */
function seatNames(order){
 const used=new Set();let c=0;
 // Humans may share a portrait. Give automatic seats unused art when available.
 const taken=new Set(cfg.who.slice(0,g.h));
 const people=order.map((_,id)=>{const cpu=id>=g.h,who=cpu&&taken.has(cfg.who[id])?CAST.order.find(k=>!taken.has(k))??cfg.who[id]:cfg.who[id];taken.add(who);let t=cpu?casting()&&CAST.name(who)||'CPU '+(++c):cfg.names[id]||(g.h>1?'プレイヤー'+(id+1):'あなた');const t0=t;for(let k=2;used.has(t);k++)t=t0.slice(0,7)+k;used.add(t);return {id,cpu,who,name:t}});
 g.ps.forEach((p,i)=>Object.assign(p,people[order[i]]));shown=g.ps.findIndex(p=>!p.cpu)
}
function rememberCast(i,t){
 if(!Number.isInteger(i)||i<0||i>=5||!CAST.order.includes(t))return;
 cfg.who[i]=t;keep()
}
function canChangeCast(){
 if(!g||g.mask||g.phase==='result'||g.win?.length||N&&N.state!=='game')return false;
 const p=g.ps[viewer()];return !!p&&!p.cpu
}
function appliedCast(k){
 const hidden=!casting();
 if(N)cfg.onlineCast=true;else cfg.cast=true;
 rememberCast(N?0:g.ps[viewer()].id??viewer(),k);
 CAST.all(hidden?g.ps.map(p=>p.who):[k]);
 if(hidden&&table)table.cast(true);
 if(!busy)render();
 WWMusic.speak(k,'select');notice(CAST.name(k)+'に変更しました')
}
function swapCast(i,k){
 if(!canChangeCast()||viewer()!==i||!CAST.order.includes(k))return closeDialog();
 if(busy)return notice('演出が終わってから選んでください');
 closeDialog();
 if(g.ps[i].who===k&&casting())return;
 if(N)return requestCharacter(k);
 g.ps[i].who=k;appliedCast(k)
}
function castMenu(i,live=false){
 const inRoom=N?.state==='lobby',current=live?g.ps[i].who:inRoom?myCharacter():cfg.who[i];
 const items=CAST.order.map(k=>{
  const shared=live?g.ps.some((p,j)=>j!==i&&p.who===k):inRoom&&N.people.some((p,j)=>j!==N.me&&p.who===k);
  return btn((live?'swapcast:':'pickcast:')+i+':'+k,CAST.tag(k,k===current?'happy':'normal')+'<small>'+CAST.name(k)+'</small>'+(shared?'<small>同じキャラもOK</small>':''),'c'+k%5+(k===current?' sel':''))
 }).join('');
 if(live)return modal('<h2 class="match-cast">キャラ変更</h2><p>手札や得点、能力はそのままです。'+(N?'変更は友達の画面にも反映されます。':'')+'</p><div class="castlist">'+items+'</div>');
 modal('<h2>'+(cfg.names[i]||(cfg.h>1?(i+1)+'人目':'あなた'))+'のキャラ</h2><p>台と鍋の色も、キャラに合わせて変わります。</p><div class="castlist">'+items+'</div>')}

/* ------------------------------------------------------------------ the 3D table, loaded while the title screen is up */
let table=null,flat=false,loading=null;
function wantTable(){
 if(table||flat||loading)return loading;
 return loading=import('./scene.js?v='+VER).then(m=>m.createTable($('stage'),{onTap:tapped,onScore:scored,face:(k,m)=>CAST.canvas(k,m,portraitPose(k)),closeUp:()=>!guest(myCharacter())||figurePose===2,portraitScale,guest:scalable,cast:casting(),onView:v=>{$('level').hidden=!v},still:window.WW_STILL})).then(t=>{table=t;loading=null;goTo(g?placeFor(g.field):nextPlace(cfg.field))},e=>{console.warn('3D table not available',e);flat=true;loading=null})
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

/* ------------------------------------------------------------------ the phases of a round. The rules know two questions, pick and brew. For
   the person who answers they come in parts: force (three ingredients) before pick, dare (the extra effect) after it, arc before brew,
   gift after it. One person goes through all parts of a question in one go, so nobody waits for the arcana of somebody else. */
const now=()=>g.ps[g.i],right=()=>target(g,g.i),left=()=>g.ps[(g.i+g.n-1)%g.n],arcane=p=>!!(p.extra||p.brewer||sum(p.pending));
const labels={dare:'公開前の追加効果',witch:'魔女を選ぶ',force:'作業台に3個追加',pick:'レシピを1枚選ぶ',arc:'アルカナを使う',brew:'素材を調合する',gift:'魔法陣へ移す',result:'鍋の受け渡し'};
let run=0,busy=false,hint=null,sel=null,look=null,shown=0,pickup=null,armed=0;
let raised=null;                                 // the recipe on the table that is held up for a closer look: 'laid' = the one lying face down, a number = one in play
const calm=()=>!!window.WW_STILL||matchMedia('(prefers-reduced-motion: reduce)').matches,wait=ms=>new Promise(r=>setTimeout(r,calm()?0:ms));
/* time to read something. A tap goes on at once */
let hasten=null;const read=ms=>new Promise(r=>{const go=()=>{clearTimeout(t);if(hasten===go)hasten=null;r()},t=setTimeout(go,window.WW_STILL?0:ms);hasten=go});
function begin(){closeDialog();g=create(cfg.n,cfg.h,cfg.advanced,cfg.goal,null,null,!cfg.chain);g.level=cfg.level;g.field=takePlace(cfg.field);seatNames(WW.seating(cfg.n));return enter()}
async function enter(){ // from the title screen into a game
 if(g.party)WWReact.reconcile(g);else g.party=WWROOM.party();
 const openSeats=CAST.order.filter(k=>!g.ps.some(p=>p.who===k));g.ps.forEach(p=>{if(!CAST.order.includes(p.who))p.who=openSeats.shift()??0});if(casting())CAST.all(g.ps.map(p=>p.who));if(table)table.cast(casting());
 if(loading){const r=++run;main('<div class="pass paper"><h2>卓を用意しています…</h2></div>',true);await loading;if(r!==run||!g)return}
 {const r=++run,t=setTimeout(()=>{if(r===run)main('<div class="pass paper"><h2>卓を用意しています…</h2></div>',true)},400);await goTo(placeFor(g.field||(g.field=takePlace(cfg.field))));clearTimeout(t);if(r!==run||!g)return}
 stage(true);hint={instant:true};undo=[];sel=look=pickup=raised=null;busy=false;bulk=null;
 if(g.phase){
  if(g.phase==='result'&&!g.win.length)return nextRound(); // the page was closed while the cauldrons were on their way
  if(['arc','brew','gift'].includes(g.phase))g.queue=byNumber().filter(i=>i!==g.i&&!g.ps[i].done);
  if(g.h>1&&g.phase!=='result')g.mask=true;if(g.phase==='pick')prepare();return render(true)
 }
 if(g.advanced)return phase('witch');
 fresh(g);return phase('force')
}
const byNumber=()=>g.ps.map((_,i)=>i).sort((i,j)=>g.ps[i].picked.id-g.ps[j].picked.id||i-j);
function phase(name){
 g.phase=name;g.queue=name==='brew'?byNumber():g.ps.map((_,i)=>i).sort((i,j)=>g.ps[i].cpu-g.ps[j].cpu||i-j);sel=look=pickup=raised=null; // nobody waits for a CPU to choose
 if(name==='pick'){
  prepare();
  WWCutins.force(g.ps);
 }
 return advance()
}
function prepare(){think={};if(g.level===5)g.ps.forEach((p,i)=>{if(p.cpu&&!p.picked)think[i]=ask('pick',i)})}
async function advance(){
 if(N)return decided();
 undo=[];pickup=null;const r=++run,gone=()=>r!==run||!g;
 if(g.phase==='dare')g.phase='pick';if(g.phase==='arc'||g.phase==='gift')g.phase='brew';
 while(g.queue.length){
  g.i=g.queue.shift();const p=now(),s=g.phase,i=g.i;
  if(s==='force'&&p.k!==6||s==='pick'&&p.picked||s==='brew'&&p.done)continue;
  if(!p.cpu){p.log=[];busy=false;if(s==='brew'&&arcane(p))g.phase='arc';g.mask=g.h>1&&g.seen!==i;render(true);return}
  if(s==='witch')setup(p,ask('witch',i));
  if(s==='force')force(g,i,ask('force',i));
  if(s==='brew'){if(arcane(p))AI.doArcana(p,ask('arc',i));AI.doBrew(p,ask('brew',i));collect(p);if(p.k===7&&p.pot.every(Boolean))power(p,4,ask('gift',i))}
  if(s==='pick'){
   let a=think[i]||ask('pick',i);
   if(a.then){busy=true;const t=setTimeout(()=>{if(!gone())thinking()},180);a=await a;clearTimeout(t);if(gone())return}
   if(a.redraw){redraw(g,p);WWReact.redrawn(g,i);a=await (think[i]=ask('pick',i,{noRedraw:true}));if(gone())return}
   if(a.random){p.random=true;const j=Math.floor(Math.random()*p.hand.length),f=a.order&&a.order.find(x=>x>>1===p.hand[j].id);selectCard(p,j,!!(f&1));power(p,0,ask('dare',i))}
   else selectCard(p,Math.max(0,p.hand.findIndex(c=>c.id===a.id)),a.flip)
  }
 }
 if(g.phase==='witch'){fresh(g);return phase('force')}
 if(g.phase==='force')return phase('pick');
 if(g.phase==='pick'){
  g.ps.forEach(reveal);
  if(table){busy=true;opened();cue('reveal');await table.sync(snapshot(),{kind:'reveal'});if(gone())return;await wait(450);if(gone())return;busy=false}
  return phase('brew')
 }
 return finishRound(gone)
}
async function finishRound(gone){
 if(table){busy=true;pouring();await table.sync(snapshot(),{kind:'collect'});if(gone())return;await wait(200);if(gone())return}
 settle(g);WWReact.reconcile(g);WWRank.record(g,casting());g.mask=false;storeGame();
 if(await ending(gone))return;
 return nextRound()
}
/* the cauldrons go round, and everybody sees what came of it. After that the hands go on by themselves. -> true if the game is won, or if
   this page has moved on to something else */
async function ending(gone){
 const win=g.win.length>0;if(win)g.ps.forEach(p=>{if(g.win.includes(p.name))fetchMovie(p.who)});
 if(table&&!document.hidden){cue('pour');await table.pour(snapshot(),g.ship.map(x=>({points:sum(x.overflow)})));if(gone())return true}
 busy=!win;render(true);if(!table)showFlight();
 const cutTime=(!N||N.queue.length<2)&&WWCutins.show(g.ps,g.ship.map(x=>sum(x.overflow)))||0;
 if(win){
  if(table){cue('win');table.cheer(g.ps.map((p,i)=>g.win.includes(p.name)?i:-1).filter(i=>i>=0))}
  await wait(Math.max(cutTime,table?1500:1700));if(!gone()){WWCutins.clear();if(!$('shroud').hidden&&$('dialog').querySelector('.party-menu,.figure-picker,.match-cast,[data-a=matchcast]'))closeDialog();if($('shroud').hidden)victory()}return true
 }
 const scored=g.ps.some(p=>sum(p.bonus));await read(document.hidden||N&&N.queue.length>1?0:Math.max(cutTime,table?scored?1900:1100:scored?4200:2600));if(gone())return true;WWCutins.clear();busy=false
}
const pouring=()=>say('鍋を右隣へ','<p>できた素材を鍋に入れて、いっせいに渡します。</p>');
function nextRound(){pass(g);cue('hands');return phase('force')}

/* ------------------------------------------------------------------ the winner's movie. chara/chara.js names the file; until there is one, a stand-in scene plays. */
const film=new Map();let closing=null;
function fetchMovie(k){
 if(film.has(k)||!CAST.movie(k))return;
 const v=document.createElement('video');v.playsInline=true;v.preload='auto';
 v.src=CAST.nextMovie(k);film.set(k,v)
}
const filmed=()=>casting()||g.ps.some(p=>g.win.includes(p.name)&&CAST.movie(p.who));
async function victory(asked){ // several winners with movies of their own are shown one after the other
 if(window.WW_STILL===true&&!asked||!g||!g.win||!g.win.length||closing)return;
 WWCutins.clear();
 const match=g,list=winningSeats(),own=list.filter(p=>CAST.movie(p.who)),rest=list.filter(p=>!CAST.movie(p.who));
 WWMusic.hold(true);
 try{for(const p of own){if(g!==match)return;await reel([p],true)}if(g===match&&rest.length&&casting())await reel(rest,false)}
 finally{WWMusic.hold(false)}
}
function reel(ps,real){return new Promise(done=>{
 const s=$('show'),quick=matchMedia('(prefers-reduced-motion: reduce)').matches;let v=null,timer=0,over=false;
 const end=()=>{if(over)return;over=true;clearTimeout(timer);if(v){v.onended=v.onerror=v.ontimeupdate=v.onplaying=v.onwaiting=null;v.pause();v.remove()}s.hidden=true;s.innerHTML='';s.style.removeProperty('--still');closing=null;done()};
 const standIn=()=>{ // confetti, rays and the winner jumping for joy
  if(over)return;clearTimeout(timer);if(v){v.onended=v.onerror=v.ontimeupdate=v.onplaying=v.onwaiting=null;v.pause();v.remove();v=null}s.style.removeProperty('--still');s.classList.remove('real','reveal','waiting','wide');const say=s.querySelector('[data-a="loud"]');if(say)say.remove();
  s.querySelector('.screen').innerHTML='<div class="rays"></div>'+(quick?'':Array.from({length:46},(_,i)=>`<i class="bit" style="left:${(i*37)%100}%;animation-delay:${-(i*.37%3.4).toFixed(2)}s;animation-duration:${(2.6+i%5*.4).toFixed(1)}s;background:${['#ffd34d','#ff7aa8','#7fe3dc','#b6ef8e','#b9b1ff'][i%5]}"></i>`).join(''))+`<div class="heroes n${Math.min(3,ps.length)}">${ps.map(p=>CAST.tag(p.who,'happy','hero')).join('')}</div>`;
  const panel=ps.length===1&&window.WWCHARA[ps[0].who]?.panel;
  if(panel){
   const pic=new Image();pic.className='trio-panel';pic.alt='泣くちいかわを見守るハチワレとシーサー';
   pic.onload=()=>{if(!over)s.querySelector('.heroes')?.replaceWith(pic)};
   pic.src='chara/'+panel
  }
  cue('win');timer=setTimeout(end,quick?3000:6500);setTimeout(()=>{if(!over)s.onclick=end},900)
 };
 s.onclick=null;s.className='c'+tone(ps[0])+(real?' real':'');s.hidden=false;closing=end;
 s.innerHTML=`<div class="screen"></div><div class="credit"><small>WINNER</small><b>${ps.map(p=>p.name).join('・')}<span>${g?.series&&WW.finished(g)?'の総合優勝！':'の勝利！'}</span></b></div><div class="knobs">${real?btn('loud',sound?'消音':'音を出す'):''}${btn('skip','とばす　›')}</div>`;
 if(!real)return standIn();
 const k=ps[0].who,meta=window.WWCHARA?.[k]||{};
 s.classList.toggle('wide',!!meta.wide);
 fetchMovie(k);v=film.get(k);film.delete(k);
 const variant=meta.movies?.findIndex((_,i)=>CAST.movie(k,i+1)===v.src);
 const cover=meta.covers?.[variant]||meta.cover;
 if(cover){
  const still=new URL('chara/'+cover,location.href).href;
  s.style.setProperty('--still','url("'+still+'")');v.poster=still
 }
 const guard=()=>{clearTimeout(timer);timer=setTimeout(standIn,11000)};
 guard();
 v.onplaying=()=>{clearTimeout(timer);s.classList.remove('waiting')};
 v.onwaiting=()=>{s.classList.add('waiting');guard()};
 v.ontimeupdate=()=>{if(v&&v.currentTime>=(meta.revealAt??(meta.wide?5.8:4.18)))s.classList.add('reveal')};
 v.onended=end;v.onerror=standIn;
 const credit=s.querySelector('.credit');
 credit.querySelector('small').textContent=g?.series&&WW.finished(g)?'CHAMPION':'VICTORY';
 const sub=document.createElement('em');sub.textContent=[CAST.name(k),meta.spells?.[variant]||meta.spell].filter(Boolean).join('　✦　');credit.append(sub);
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
   needs of the products from where they have been lying longest. null = the log does not tell (the cauldron has them by now).
   With until: as it was right before that entry. */
function laid(p,i,until){
 const on=[];
 for(const e of p.log||[]){
  if(e===until)return on;
  if(e.o)for(const q of taken(on,e.o))on.splice(on.indexOf(q),1);
  if(e.a!=='use')continue;const c=p.cards.find(c=>keyOf(c,i)===e.c),r=c&&(e.m?e.m.out:WW.lay(c.b,e.g));
  if(r)r.forEach((t,k)=>on.push({card:e.c,k,t}));else all.forEach(t=>{for(let k=e.g[t];k>0;k--)on.push({card:null,k:-1,t})}) // a recipe that is gone after one use
 }
 return all.every(t=>on.filter(q=>q.t===t).length===p.out[t])?on:null
}
const taken=(on,o)=>all.flatMap(t=>on.filter(q=>q.t===t).slice(0,o[t]));
function snapshot(){
 const v=viewer(),s=g.phase,res=s==='result',open=['pick','dare','arc','brew','gift'].includes(s),o=open?AI.outlook(g,v):null,me=g.ps[v],R=(v+1)%g.n,L=(v+g.n-1)%g.n,send=add(me.pot,me.out),mix=s==='brew'&&g.i===v&&!me.done,at=pickup&&mix&&pickup.j>=0?pickup.j:-1;
 return {n:g.n,me:v,plan:mix&&pickup&&!pickup.e?planned(me,v):null,counts:me.count,hot:s==='arc'&&g.i===v?me.pending:null,labels:res?null:[nick(g.ps[L])+' がくれる',nick(g.ps[R])+' にあげる'],seats:g.ps.map((p,i)=>({
  name:p.name,short:nick(p),ok:!!N&&!res&&!N.todo.includes(i),who:p.who,mood:mood(i),bench:p.s,pot:res?zero():p.pot,out:p.out,laid:laid(p,i),circle:p.circle,use:o&&i===R?o.use:null,
  inc:o&&i===v?o.send:o&&i===R&&s!=='pick'&&sum(send)?send:null,
  cards:p.cards.map((c,j)=>({key:keyOf(c,i),c:i===v?settled(p,c,i):c,used:!!c.used,ready:mix&&i===v&&plans(p,c).length>0,idle:mix&&i===v,open:i===v&&j===at}))}))}
}

/* the recipe that is being decided on: which cubes it would use up, and what it would make */
function planned(p,i){
 const {j,ch}=pickup,n=MIX.counts(ch),on=laid(p,i)||[];return {card:j,bench:n.s,lay:taken(on,n.o),kinds:ch.in,makes:j<0?[]:ch.out}
}
/* a used recipe shows the kinds that were chosen for it instead of the either/or spaces */
function settled(p,c,i){
 const e=c.used&&(p.log||[]).find(e=>e.a==='use'&&e.c===keyOf(c,i));if(!e)return c;const m=MIX.choiceOf(c,e),w=l=>l.map(t=>WW.letters[t]).join(''),a=w(m.in),b=w(m.out);return a===c.a&&b===c.b?c:{...c,a,b,set:true}
}

/* ------------------------------------------------------------------ the frame around the 3D table */
function hud(chips,panel,cls=''){
 main(`<div class="hud ${cls}">${tally()}${chips}<section class="panel paper">${panel}</section></div>`);if(cls!=='quiet')fit()
}
/* tell the table which part of the screen is free. After a round the panel is long: on a low screen the two boxes make way, the
   lines in the panel say the same. */
function fit(){
 const e=document.querySelector('.chips'),box=q=>{const e=document.querySelector(q);return e&&e.getBoundingClientRect()},h=box('.panel'),half=innerWidth*.5;let c=box('.chips');
 if(e){
  const q=(e.offsetWidth-6)/2;e.className='chips'+(q<188?' slim':'')+(q<172?' thin':'')+(q<158?' tiny':'');
  if(Array.from(e.querySelectorAll('.who b')).some(b=>b.scrollWidth>b.clientWidth+1))e.className+=' bare'; // the name matters more than the little face
  c=box('.chips');if(g.phase==='result'&&(h.left<half-30?h.top-c.bottom<innerWidth*.68:c.left>=half&&h.top<c.bottom)){e.remove();c=null}
 }
 const above=c&&c.left<half,side=h.left>=half-30,w=box('.tally'),top=above?c.bottom:Math.max(box('header').bottom,w&&w.left<half-150?w.bottom:0);
 document.body.style.setProperty('--under',Math.round(top)+8+'px');document.body.style.setProperty('--floor',(side?20:Math.round(innerHeight-h.top)+8)+'px');$('level').style.right=side?Math.round(innerWidth-h.left)+10+'px':'';
 $('stage').style.setProperty('--dim',Math.round(above?c.bottom+34:innerHeight<521?62:92)+'px');
 table.insets({t:Math.round(top)+4,b:side?10:Math.round(innerHeight-h.top)+6,l:6,r:side?Math.round(innerWidth-h.left)+6:6})
}
addEventListener('resize',()=>{if(!table||!document.body.classList.contains('t3')||!document.querySelector('.panel'))return;if(g&&!busy&&g.phase==='result'&&!g.mask)render();else fit();table.resize()});
const head=(t,s='')=>`<div class="sectionhead"><h2>${t}</h2><small>${s}</small></div>`;
const say=(t,html='',s='')=>hud('',head(t,s)+html,'quiet');
const thinking=()=>{const i=lastLaid();say('CPUが考えています…',(g.h<2&&i>=0?laidRow(g.ps[i].picked):'')+'<div class="wait"><p>ほかの魔女がレシピを選んでいます。</p>'+(i>=0?btn('back','手札に戻す'):'')+'</div>')};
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
 return `<div class="chips">${one(l,l,'届いた')}${one(v,r,'渡した',true)}</div>`
}
const fires=(p,c)=>c.marks.map((m,i)=>Math.floor((p.count[i]+m)/2)>Math.floor(p.count[i]/2)?i:-1).filter(i=>i>=0);
function render3(){
 storeGame();const s=g.phase,p=now();if(raised==='laid'&&(!['pick','dare'].includes(s)||!p.picked)||raised>=0&&!p.cards[raised]||g.mask||look!==null||s==='result')raised=null;if(raised===null)table.peek(null);
 if(s==='witch'&&!g.mask){stage(false);main(N&&!mine()?'<div class="pass paper">'+waitBody()+'</div>':witchScreen(p),true);return}
 stage(true);
 if(g.mask){table.setHand(null,{instant:true});main('<div class="hud quiet">'+tally()+'</div>'+maskScreen(p,s));return}
 g.seen=g.h>1?g.i:undefined;const v=viewer();table.sync(snapshot(),hint||{});hint=null;
 if(s==='result'){
  table.setHand(null);if(look===null){hud(outcome(),g.win.length?resultBody():roundBody(),'end');table.show('home')}else{hud('',look==='all'?allBody():seatBody(look,null),'looking');table.show(look==='all'?'all':'seat',{seat:look})}return
 }
 const o=AI.outlook(g,v);let html='',view=['home',{hand:s==='pick'}];
 if(s==='pick'&&p.random&&!p.picked&&!sel)sel={j:0,flip:false};
 table.setHand(s==='pick'?p.hand.map(c=>({key:keyOf(c,v),c})):null,{keep:p.picked?keyOf(p.picked,v):null,sel:sel&&look===null?sel.j:-1});if(['pick','dare'].includes(s)&&p.picked)table.lay(keyOf(p.picked,v),p.picked);
 if(look==='all'){html=allBody();view=['all',{}]}
 else if(look!==null){html=seatBody(look,o);view=['seat',{seat:look}]}
 else if(raised!==null)html=raisedBody(p);
 else if(N&&!mine())html=waitBody();
 else if(s==='force')html=head('素材を3個取る','制御不能のちから')+'<p>同じ種類を3個。入りきらない分は左隣の得点です。</p>'+choices('force');
 else if(s==='pick'&&sel){
  const c=p.hand[sel.j],d=sel.flip?rotate(c):c,f=fires(p,d);
  html=head(blank(d)?'アルカナだけのカード':plans(p,d).length?'すぐ使えます':'今は素材が足りません',f.length?'発動 '+f.map(i=>sym(i+5)).join(''):'')+`<p>${blank(d)?'調合はできません。3種のアルカナを2個ずつ得ます。':plans(p,d).length?'場に残り、毎ラウンド1回使えます。':'出しておくと場に残り、次の回から使えます。'}</p><div class="actions">${p.random?'':btn('unpick','もどす')}${canTurn(p,c)?btn('turn','⟲ 上下を入れ替える'):''}${btn('pick:'+sel.j+':'+(sel.flip?1:0),'これを出す　›','primary')}</div>`
 }
 else if(s==='pick')html=`<div class="ask"><div><h2>レシピを1枚選ぶ</h2><p>残り${p.hand.length-1}枚は${left().name}に渡ります。</p></div>${!p.k&&!p.spent?btn('askredraw','手札を全交換','small'):p.k===12?btn('risk','ランダムに出す','small'):''}</div>${g.round===1?'<p class="tip">どの台も、タップすると近づいて見られます。'+(g.n>2?'席順は一戦ごとに変わります。':'')+'</p>':lastRound()}`;
 else if(s==='arc'||s==='dare')html=head(labels[s],s==='dare'?'命知らず':'この回だけ')+arcanaBody(p)+`<div class="actions">${btn('undo','戻す','',!undo.length)}${btn('endArc',s==='dare'?'公開へ　›':'調合へ　›','primary')}</div>`;
 else if(s==='brew'&&pickup)html=pickerBody(p);
 else if(s==='brew'){
  const ready=p.cards.some(c=>c.id!==-2&&plans(p,c).length),any=ready||p.cards.some(c=>plans(p,c).length),out=add(p.pot,p.out),pts=sum(out.map((n,i)=>Math.max(0,n+right().s[i]-cap[i])));
  html=`<div class="cargo"><span><small>渡す素材</small>${pieces(out,any?'光るカードをタップ':'使えるレシピがありません')}</span><strong>${pts?'＋'+pts+'点'+(right().done?'':'？'):''}</strong></div>
  ${pts&&!right().done?`<p class="tip">${right().name}はこのあと調合するので、台の数は変わります。</p>`:''}${madeRow(p)||(p.cards.length>1&&any?'<p class="tip">'+(p.bench?'材料は作業台から使います。できた素材は渡すだけ。':'カードの上にできた素材は、次の材料にも使えます。')+'</p>':'')}${sum(p.book)?'<div class="cargo"><span><small>魔術書で使い放題</small>'+p.book.map((n,i)=>n?sym(i):'').join('')+'</span></div>':''}
  ${p.k===9&&!p.scholar?btn('scholar','マンドレイク2個で魔術書を使う','full',!plans(p,spell).length):''}
  <div class="actions">${btn('undo','戻す','',!undo.length)}${btn('bulk','一括配置','',!ready)}${sendButton()}</div>`
 }
 else if(s==='gift')html=head('魔法陣へ移す','よろず魔女')+'<p>鍋に全種類がそろいました。1個を得点にできます。</p>'+choices('gift')+'<div class="actions">'+btn('gift:-1','使わずに渡す')+'</div>';
 hud(look===null?chips(o):'',html,look===null?'':'looking');table.show(...view);
 if(sel&&s==='pick'&&look===null)table.choose(sel.j,sel.flip?rotate(p.hand[sel.j]):p.hand[sel.j]);
 if(raised!==null)table.peek(raised==='laid'?{key:keyOf(p.picked,v)}:{seat:v,j:raised})
}
/* ---- a decision that has been made. While somebody else is still deciding it can be looked at and taken back: the recipe goes from the
   table into the hand again, a finished turn is opened again. A recipe drawn at random stays, or one could draw until it fits. */
const laidRow=c=>table&&N?btn('raise:laid','<small>伏せたカード</small>'+short(c)+'<u>見る ›</u>','laid'):'<div class="laid"><small>伏せたカード</small>'+short(c)+'</div>';
function canBack(){ // with friends
 if(!N||N.half||mine()||!N.todo.some(i=>i!==N.me))return false;const p=g.ps[N.me],s=g.phase;return s==='pick'?!!p.picked&&!p.random:s==='witch'||s==='brew'&&!!p.done
}
/* on one device: who has just put a recipe down, if there is still somebody to choose. -1 = nobody */
function lastLaid(){let k=-1;if(!N&&g&&g.phase==='pick')g.ps.forEach((p,i)=>{if(!p.cpu&&p.picked&&(g.ps[g.i].cpu||i<g.i))k=i});return k<0||g.ps[k].random?-1:k}
function comeBack(){
 if(N)return canBack()&&!busy?askBack():undefined;const i=lastLaid();if(i<0)return;
 run++;busy=false;WW.takeBack(g.ps[i]);const free=g.ps.map((_,k)=>k).filter(k=>k!==i&&!g.ps[k].picked);g.queue=free.sort((a,b)=>g.ps[a].cpu-g.ps[b].cpu||a-b);g.i=i;g.seen=undefined;g.mask=g.h>1;sel=look=raised=null;cue('card');return render(true)
}
/* the panel for a recipe that is held up */
function raisedBody(p){
 const laid=raised==='laid',c=laid?p.picked:p.cards[raised],f=laid?fires(p,c):[],free=g.phase==='pick'&&!c.used;
 return head('<b class="no">'+noOf(c)+'</b>'+(laid?'伏せたカード':'場のカード'),f.length?'公開で発動 '+f.map(i=>sym(i+5)).join(''):'')+`<p>${blank(c)?'調合はできません。3種のアルカナを2個ずつ得ます。':laid||free?plans(p,c).length?'今の作業台の素材で使えます。':'今は素材が足りません。':c.used?'このラウンドは、もう使いました。':'このラウンドは使いませんでした。'}</p><div class="actions">${btn('lower','とじる')}${laid&&canBack()?btn('back','手札に戻す','primary'):''}</div>`
}
/* the last decision of a turn: pressed twice, on the same spot, so that the table stays in view */
const sendButton=()=>btn('finish',armed?'もう一度押して確定':nick(right())+'に渡す　›','primary'+(armed?' armed':''));
const noOf=c=>c.id>0?String(c.id).padStart(2,'0')+'番':'固有';
/* the recipes of this turn with what went into them. Each can still be changed */
function madeRow(p){
 const list=MIX.uses(p).map(e=>[e,p.cards.findIndex(c=>keyOf(c,g.i)===e.c)]).filter(([e,j])=>j>=0);if(!list.length)return '';
 return '<div class="made"><small>使った素材<br>タップで変更</small><div>'+list.map(([e,j])=>btn('use:'+j,'<b>'+noOf(p.cards[j]).replace('番','')+'</b>'+(MIX.choiceOf(p.cards[j],e).in.map(t=>sym(t)).join('')||'無料'))).join('')+'</div></div>'
}
/* who scored in the round before, for whoever has looked away */
function lastRound(){const l=g.last,x=l?g.ps.map((p,i)=>[p,sum(l.bonus[i])]).filter(q=>q[1]):[];return x.length?'<p class="tip">前の回　'+x.map(([p,n])=>'<b>'+nick(p)+'</b> ＋'+n).join('　')+'</p>':''}
function roundBody(){
 const x=g.ps.filter(p=>sum(p.bonus));
 return head('第 '+g.round+' ラウンドの結果','✧5で勝ち')+(x.length?'<div class="gains">'+x.map(p=>`<span class="c${tone(p)}"><b>${nick(p)}</b><strong>＋${sum(p.bonus)}</strong><i>✧${sum(p.circle)}</i></span>`).join('')+'</div>':'<p>あふれた素材はありませんでした。</p>')
}

/* ------------------------------------------------------------------ what a recipe is made from. The table stays in view: what is going to be used is
   lifted there; the panel says where each ingredient comes from and lets it be changed. The same panel opens for a recipe that has been
   used already, then every change is carried out at once.
   pickup = {j: which recipe (-1 the scholar's spellbook), ch: the choice, see mix.js, star: the ? space that is filled next,
             e: its entry in the log if it has been used, base: the turn as it was when the panel opened, first: its entry there} */
const have=(p,j)=>MIX.have(p,j<0?zero():p.book),recipeOf=(p,j)=>j<0?{...spell,b:'*'}:p.cards[j];
const swapped=(v,i,x)=>v.map((o,k)=>k===i?x:o),letters2=(c,k)=>Array.from(c[k]).some(l=>options(l).length>1);
const stays=p=>e=>e.a==='use'&&!p.cards.some(c=>keyOf(c,g.i)===e.c); // the recipe is gone after one use: only 戻す brings it back
/* the turn with another choice for the open recipe, or (null) without it */
function redone(p,ch){
 const {base,first}=pickup,must=ch&&MIX.entry(first.c,ch),r=MIX.arrange(MIX.start(p),ch?base.map(e=>e===first?must:e):base.filter(e=>e!==first),must,stays(p));return r&&{...r,must}
}
function tapRecipe(j){
 const p=now(),c=recipeOf(p,j);if(!c)return;if(bulk){if(!bulk.n)undo.pop();bulk=null}
 if(pickup&&pickup.j===j){pickup=null;return render()}
 if(blank(c))return notice('アルカナだけのカードです');
 if(c.used){const e=MIX.uses(p).find(e=>e.c===keyOf(c,g.i));if(!e)return notice('この回はもう使いました');look=null;pickup={j,e,first:e,base:MIX.uses(p),ch:MIX.choiceOf(c,e),star:0};cue('tok');return render()}
 return propose(j)||notice(p.bench&&plans({...p,bench:false},c).length?'作業台の素材が足りません':'素材が足りません')
}
/* use it straight away if there is nothing to decide, otherwise ask */
function propose(j){
 const p=now(),c=recipeOf(p,j),ch=MIX.first(have(p,j),c);if(!ch)return false;
 if(j<0)ch.out=[p.book.findIndex(x=>!x)];else if(!MIX.asks(have(p,j),c)){brew(j,ch);return true}
 pickup={j,ch,star:0};look=null;cue('tok');render();return true
}
function pickerBody(p){
 const {j,ch,e,star}=pickup,c=recipeOf(p,j),used=!!e,pool=used?MIX.pool(p,e):have(p,j),on=(used?laid(p,g.i,e):laid(p,g.i))||[],name=c.id===-9?'魔術書':noOf(c);
 const can=x=>!used||!!redone(p,x),calmly=x=>{if(!used)return true;const r=redone(p,x);return !!r&&!r.gone.length};
 const from=Array(ch.in.length).fill('');all.forEach(t=>{const l=on.filter(q=>q.t===t);ch.in.forEach((k,i)=>{if(k!==t||ch.from[i]!=='o')return;const q=l.shift(),x=q&&p.cards.find(c=>keyOf(c,g.i)===q.card);from[i]=x?'<b>'+noOf(x).replace('番','')+'</b>の上':'カードの上'})});
 let more='';const one=p.bench&&!(j>=0&&sum(p.book));
 const ins=ch.in.map((t,i)=>{
  const ks=options(c.a[i]),pl=MIX.places(pool,ch,i).filter(f=>f===ch.from[i]||calmly({...ch,from:swapped(ch.from,i,f)})),label={s:'作業台',b:'魔術書',o:from[i]}[ch.from[i]];if(pl.length>1)more+=pl.filter(f=>f!==ch.from[i]).join('');
  return '<span class="slot"><span class="kinds">'+(ks.length<2?'<span>'+sym(t)+'</span>':ks.map(k=>{const x=k===t?ch:MIX.flip(pool,c,ch,i,k);return btn('kind:'+i+':'+k,sym(k),k===t?'sel':'',!x||k!==t&&!can(x))}).join(''))+'</span>'+(pl.length>1?btn('src:'+i,'<span>'+label+'</span><u>⇄</u>','src'+(ks.length<2?' tall':'')):one?'':'<em>'+label+'</em>')+'</span>'}).join('');
 const stars=Array.from(c.b,l=>l==='*'),outs=ch.out.map((t,i)=>{const ks=options(c.b[i]);return '<span class="slot out"><span class="kinds">'+(stars[i]?btn('star:'+i,sym(t),'star'+(i===star?' sel':'')):ks.length<2?'<span>'+sym(t)+'</span>':ks.map(k=>btn('make:'+i+':'+k,sym(k),k===t?'sel':'',k!==t&&!can({...ch,out:swapped(ch.out,i,k)}))).join(''))+'</span></span>'}).join('');
 const what=used?'使った素材':[letters2(c,'a')&&'使う素材',letters2(c,'b')&&(j<0?'使い放題にする素材':'作る素材')].filter(Boolean).join('と')||'使う素材',made=ch.in.filter((t,i)=>from[i]);
 return `<div class="sectionhead"><h2><b class="no">${name}</b>${what}${used?'':'を選ぶ'}</h2></div>
 <div class="mix${ch.in.length+ch.out.length>6?' many':''}">${ins||'<span class="muted">無料</span>'}<u class="to">→</u>${outs}</div>
 ${stars.some(Boolean)?'<div class="choices">'+all.map(t=>btn('fill:'+t,sym(t),t===ch.out[star]?'sel':'',j<0&&!!p.book[t])).join('')+'</div>':''}
 <p class="tip steady">${made.length?'カードの上'+(made.length>2?'から'+made.length+'個使うので、渡す数も':'の'+made.map(t=>sym(t)).join('')+'を使うので、渡す数が')+made.length+'個減ります。':more?more.includes('o')?'「⇄」で、カードの上の素材に変えられます。':'「⇄」で、取る場所を変えられます。':used?letters2(c,'a')||letters2(c,'b')?'選び直すと、すぐ入れ替わります。':ch.from.includes('b')?'魔術書の素材は、使っても減りません。':ch.in.length?'作業台の素材を使いました。':'材料なしで作れます。':table?'光っている素材を使います。':'印のついた素材を使います。'}</p>
 <div class="actions">${used?btn('drop','取り消す')+btn('shut','これでよい','primary'):btn('drop',bulk?'使わない':'やめる')+btn('mix',j<0?'これに決める　›':'これで調合する　›','primary')}</div>`
}
/* one switch was turned */
function switchTo(ch){
 if(!ch)return;const p=now();pickup.ch=ch;if(!pickup.e){cue('tok');return render()}
 const r=redone(p,ch);if(!r)return notice('その素材は、ほかのレシピが使っています');carry(p,r)
}
function carry(p,r){ // another turn than before lies on the table
 if(!pickup.touched){checkpoint();pickup.touched=true}
 const n=MIX.uses(p).length;MIX.apply(p,MIX.start(p),r.log,c=>keyOf(c,g.i));if(r.must)pickup.e=r.must;else pickup=null;
 hint=r.must&&!r.gone.length?{seat:g.i,kind:'brew',card:pickup.j}:{seat:g.i,kind:'back'};cue(r.must?'swap':'back');render();
 if(MIX.uses(p).length<n-(r.must?0:1))notice('材料がなくなった'+r.gone.map(e=>{const c=p.cards.find(c=>keyOf(c,g.i)===e.c);return c?noOf(c):'魔術書'}).join('・')+'も取り消しました')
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
 if(R)h+=`<h3>渡すときの目安</h3><table class="need"><tr><th></th>${all.map(t=>'<td>'+sym(t)+'</td>').join('')}</tr><tr><th>空き</th>${o.room.map((n,t)=>`<td class="${tight(n,t)?'tight':''}">${n}</td>`).join('')}</tr><tr><th>使える数</th>${o.use.map(n=>`<td class="${n?'':'no'}">${n||'×'}</td>`).join('')}</tr></table><p class="tip">空きより多く渡した分が得点です。×は使わない素材で、台に残りやすい種類です。</p>`;
 if(known.length&&dark)h+=`<h3>手札にあるカード<small>あなたが渡した分だけ${rest>0?'（ほか'+rest+'枚は不明）':''}</small></h3><div class="known">${known.map(short).join('')}</div>`;
 h+=`<div class="who2">${portrait(p.k)}<div><b>${talent(p)}</b> ${arcLine(p)}<br><small>${powers[p.k][2]}</small></div></div>`;
 return h
}
const allBody=()=>head('全員の場',btn('menu',N?'部屋を出る':'中断','small')+btn('look:-1','もどる','small'))+'<p class="tip">鍋は、上から順に下の人へ渡します。いちばん下の人は、いちばん上の人へ。</p>'+g.ps.map((p,i)=>`<button type="button" class="seatrow c${tone(p)}" data-a="look:${i===viewer()?-1:i}" data-face-seat="${i}">${face(p)}<b>${p.name}</b><span>${talent(p)}</span>${arcLine(p)}<i>✧${sum(p.circle)}</i></button>`).join('');
function resultBody(){
 return head(headingWin(),filmed()?btn('movie','▶ ムービー','small'):'')+WWReact.reward()+WWRank.summary(g)+`<div class="lines">${g.ship.map((x,i)=>{const p=g.ps[i];return `<div class="res c${tone(p)}"><b>${nick(p)}<small>→ ${nick(target(g,i))}</small></b><span>${pieces(x.sent,'空の鍋')}</span><strong>${sum(p.bonus)?'＋'+sum(p.bonus):''}</strong><i>✧${sum(p.circle)}</i></div>`}).join('')}</div><p class="tip">得点 → 種類の多さ → 作業台の少なさの順で比べます。</p>
 <div class="actions">${N?endButtons():btn('menu','タイトル')+btn('again',againText(),'primary')}</div>`
}
function scored(i,n){const q=table.where({type:'circle',seat:i}),e=document.createElement('div');e.className='plus';e.textContent='＋'+n;e.style.left=q.x+'px';e.style.top=q.y+'px';$('stage').append(e);setTimeout(()=>e.remove(),1500);cue('score')}
function tapped(t){
 if(!g||!$('shroud').hidden||g.mask)return;
 if(t.type==='row'||t.symbol){
  showSymbol(t.type==='row'?[t.t]:options(t.symbol),t.x,t.y);
  // The icon column is safe for inspection, even while choosing ingredients.
  if(t.icon||(look===t.seat&&t.seat!==viewer())||raised!==null||(t.type==='hand'&&t.chosen===t.j))return
 }
 if((t.type==='figure'||t.type==='name')&&WWReact.atSeat(t.seat))return;
 if(t.type==='figure'&&scalable(g.ps[t.seat]?.who))return figureMenu(g.ps[t.seat].who,t.seat);
 if(raised!==null)return dispatch('lower');
 if(busy){table.skip();if(hasten)hasten();return}
 const v=viewer(),s=g.phase,p=now();
 if(s==='pick'&&t.type==='hand'){if(N&&!mine())return;if(sel&&sel.j===t.j)return canTurn(p,p.hand[t.j])?dispatch('turn'):undefined;sel={j:t.j,flip:false};look=null;cue('card');return render()}
 if(sel){if(!p.random)dispatch('unpick');return}
 if(t.type==='hand')return;
 if(t.type==='laid')return dispatch('raise:laid');
 if(t.type==='coin')return dispatch('power');
 if(armed)disarm();
 if(t.type==='none'){if(look!==null){look=null;render()}return}
 if(t.seat!==v){look=look===t.seat?null:t.seat;return render()}
 if(look!==null){look=null;return render()}
 if(t.type==='card'&&s!=='result'&&(s!=='brew'||N&&!mine()))return dispatch('raise:'+t.j);
 if(s==='brew'&&t.type==='card')return dispatch('use:'+t.j);
 if(s==='brew'&&t.type==='row'&&pickup)return kindFromRow(t.t);
 if(s==='arc'&&t.type==='row'&&p.s[t.t]){if(p.pending[1])return dispatch('arc:1:'+t.t);if(p.brewer)return dispatch('arc:3:'+t.t)}
}

/* while a recipe is being decided on, a kind can also be picked on the workbench itself */
function kindFromRow(t){
 const p=now(),{j,ch}=pickup,c=recipeOf(p,j),i=ch.in.findIndex((k,i)=>k!==t&&options(c.a[i]).includes(t));if(i>=0)return dispatch('kind:'+i+':'+t)
}
let calmDown=0;
function disarm(){clearTimeout(calmDown);if(!armed)return;armed=0;const b=document.querySelector('[data-a="finish"]');if(b)b.outerHTML=sendButton()}

/* ------------------------------------------------------------------ screens both tables share */
const oneOf=(p,cls,t)=>`<div class="${cls} c${tone(p)}">${face(p)}<b>${p.name}</b>${t}</div>`;
function maskScreen(p,s){const L=left(),R=right();return `<div class="pass paper"><small>次のプレイヤー</small><h2>${p.name}さんに交代</h2><div class="trio">${L===R?oneOf(L,'side',GIVER+TAKER)+'<u>⇄</u>'+oneOf(p,'mid',''):oneOf(L,'side',GIVER)+'<u>→</u>'+oneOf(p,'mid','')+'<u>→</u>'+oneOf(R,'side',TAKER)}</div><p>${labels[s]}番です。<br>本人だけが画面を見てください。</p>${btn('unmask','手番を始める','primary full')}${lastLaid()>=0?btn('back',g.ps[lastLaid()].name+'さんに戻って選び直す','text'):''}</div>`}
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
const stockSlots=(i,n,mark=0)=>Array.from({length:cap[i]},(_,j)=>'<i class="'+(j<n?'lit':'')+(j<n&&j>=n-mark?' take':'')+'"></i>').join('');
const witchScreen=p=>`<section class="select paper draft"><small>${p.name}　／　上級</small><h2>今夜の魔女を選ぶ</h2>
 <p>色のついたマスが最初の素材です。数字は個数と上限を表します。</p>
 <div class="duo">${p.choice.map(openingCard).join('')}</div></section>`;
let resultSpoken=false;
/* a new game: in over the ground of the place, with its name and the new seating. A tap goes straight to the table */
async function arrive(){
 const r=run,e=document.createElement('div'),i=viewer();if(N)N.arrived=N.games;else g.arrived=true;WWMusic.speak(g.ps[i].who,'start');if(!table||calm()||document.hidden)return;
 e.id='arrive';e.innerHTML='<small>'+(g.series?'第'+g.series.number+'戦':'')+'</small><b>'+placeName(here)+'</b><p>'+Array.from({length:g.n},(_,k)=>g.ps[(i+g.n-1+k)%g.n]).map(p=>'<span class="c'+tone(p)+(p===g.ps[i]?' me':'')+'">'+nick(p)+'</span>').join('<u>→</u>')+'</p>';
 document.body.append(e);document.body.classList.add('arriving');busy=true;cue('arrive-'+here);table.intro();await read(2300);
 document.body.classList.remove('arriving');e.classList.add('gone');setTimeout(()=>e.remove(),600);if(r!==run||!g)return;busy=false;render();setTimeout(()=>{if(table&&g&&!isPlace(cfg.field))table.ahead(g.next||nextPlace())},4000)
}
function render(reset=false){
 WWRank.record(g,casting());
 if(table)render3();else render2(reset);
 if(g&&g.round===1&&!g.mask&&!busy&&['force','pick'].includes(g.phase)&&(N?N.arrived!==N.games:!g.arrived))arrive();
 if(g?.phase!=='result'){resultSpoken=false;return}
 if(resultSpoken||g.win.length||!casting())return;
 resultSpoken=true;
 const i=viewer(),p=g.ps[i];
 if(sum(p.bonus))WWMusic.speak(p.who,'point');
 else if(mood(i)==='panic')WWMusic.speak(p.who,'panic')
}

/* ------------------------------------------------------------------ the flat table, for devices without 3D */
function flatPiece(k,m){
 return CAST.preview(k,m,portraitPose(k))
}
function board(p,compact=false,mark=null){
 const seat=g.ps.indexOf(p),react=flat&&WWReact.enabled()&&seat>=0;
 const icon=casting()&&flat&&(react||scalable(p.who))?`<button type="button" class="flat-piece" style="--portrait:${48*portraitScale()}px" data-a="${react?'reactseat:'+seat:'figuremenu:'+p.who}" aria-label="${CAST.name(p.who)}の${react?'表情を見る。長押しでスタンプ':'構図と大きさ'}" data-id="${p.who}" data-m="${mood(g.ps.indexOf(p))}">${flatPiece(p.who,mood(g.ps.indexOf(p)))}</button>`:face(p);
 return `<div data-board-seat="${seat}" class="board ${compact?'mini':''}"><div class="score"><b>${icon}${p.name}</b><span class="circle">✧ ${sum(p.circle)} / 5</span></div>
 ${all.map(i=>`<div class="row">${sym(i)}<span class="cubes col${i}">${stockSlots(i,p.s[i],mark?mark[i]:0)}</span><b>${p.s[i]}<small>/${cap[i]}</small></b></div>`).join('')}</div>`
}
function details(){
 const open=['arc','brew','gift','result'].includes(g.phase);
 modal('<h2>みんなの作業台</h2>'+standings()+'<p>上から順に右隣へ渡し、最後は先頭へ戻ります。</p>'+g.ps.map(p=>`<section class="detail">${board(p)}<b>${talent(p)}</b> ${arcLine(p)}<p>${powers[p.k][2]}</p>魔法陣 ${pieces(p.circle)}
 ${open?'<p>公開番号 '+p.picked.id+'　'+(g.phase==='result'?'渡した鍋 '+pieces(p.pot):'渡す予定の素材 '+pieces(add(p.pot,p.out)))+'</p>':''}
 <div class="grid">${p.cards.map(c=>recipe(c,'',c.used?'使用済':'')).join('')}</div></section>`).join(''),true)
}
function outlookBox(){
 const o=AI.outlook(g,g.i),L=g.ps[o.left],R=g.ps[o.right],no=all.filter(t=>!o.use[t]);
 return `<div class="tray"><div><span>${GIVER}${L.name}　${o.sendSure?'届く':'届きそう'}</span>${pieces(o.send,early()?'':'なし')}${early()?'＋？':''}</div>${sum(o.over)?'<div><span>あふれる</span>'+pieces(o.over)+'</div>':''}<div><span>${TAKER}${R.name}　空き</span>${o.room.map((n,t)=>`<span class="piece">${sym(t)}${n}</span>`).join('')}</div><div><span>${R.name}が使わない</span>${no.length?no.map(t=>sym(t)).join(''):'なし'}</div></div>`
}
function render2(reset=false){
 storeGame();document.body.classList.add('playing');
 if(g.phase==='result'){results();return}
 const p=now(),q=right(),s=g.phase;
 if(g.mask){main(tally()+maskScreen(p,s),true);return}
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
  html=`<div class="grid">${p.cards.map((c,j)=>c.used&&(p.log||[]).some(e=>e.c===keyOf(c,g.i))?recipe(settled(p,c,g.i),'use:'+j,'使用済　変える'):recipe(c,'use:'+j,c.used?'使用済':ready[j]?'調合する':blank(c)?'アルカナだけ':'素材不足',!ready[j])).join('')}</div>
  <p class="tip">${ready.some(Boolean)?p.bench?'使う順番は自由。材料は作業台から使います。カードの上にできた素材は、すべて鍋に入ります。':'使う順番は自由。カードの上にできた素材は、次の材料にも使えます。残りはすべて鍋に入ります。':'使えるレシピがありません。カードの上の素材はすべて鍋に入ります。'}</p>`;
  if(p.k===9&&!p.scholar)html+=btn('scholar','マンドレイク2個で魔術書を使う','full',!plans(p,spell).length);
  bottom=btn('undo','戻す','',!undo.length)+btn('bulk','一括配置','',!ready.some(Boolean))+sendButton()
 }
 if(!off&&s==='gift'){html='<p>よろず魔女の能力で鍋の1個を得点にできます。</p>'+choices('gift');bottom=btn('gift:-1','使わずに渡す')}
 const output=s==='pick'||s==='force'?'':`<div class="tray"><div><span>カードの上</span>${pieces(p.out,'まだありません')}</div><div id="pot"><img src="brewpot.webp" alt="鍋">${pieces(p.pot,'空')}</div>${sum(p.book)?'<div>魔術書 ∞ '+pieces(p.book)+'</div>':''}</div>`;
 main(`<div class="bar">${btn('menu',N?'部屋を出る':'中断')}<span>${p.name}　·　${g.n}人戦</span>${btn('all','全員の場 ›')}</div>${tally()}
 <div class="table"><aside><div class="boards">${board(p)}${board(q,true)}</div>
 <div class="stat paper">${btn('power',portrait(p.k)+talent(p)+' ›','text')}${arcLine(p)}</div>
 <div class="direction">${GIVER}${left().name}　→　${p.name}　→　${TAKER}${q.name}</div>${s==='force'?'':'<div class="paper outlook">'+outlookBox()+'</div>'}</aside>
 <section class="work paper">${off?html+output:`<div class="sectionhead"><h2>${labels[s]}</h2><small>${s==='pick'?'研究':s==='force'?'準備':s==='dare'?'命知らず':'公開 '+p.picked.id+'番'}</small></div>
 ${output}${html}`}${bottom?'<div class="actions">'+bottom+'</div>':''}</section></div>${!off&&s==='brew'&&pickup?'<div class="sheet paper">'+board(p,false,pickup.e?null:MIX.counts(pickup.ch).s)+'<section class="panel">'+pickerBody(p)+'</section></div>':''}`,reset)
}
function results(){
 const winners=g.win,win=winners.length>0;
 main(`<section class="results paper"><div class="resulthead"><img src="${win?'guest':'scholar'}.webp" alt=""><div><small>${win?'魔法陣が完成しました':'第 '+g.round+' ラウンド'}</small><h2>${win?headingWin():'鍋を右隣へ'}</h2><p>${win?'得点 → 種類数 → 作業台の少なさで判定。':'あふれた分は、渡した人の魔法陣へ。'}</p></div></div>
 ${win?WWReact.reward()+WWRank.summary(g):standings()}${g.ship.map((x,i)=>{const p=g.ps[i];return `<div class="line" style="--delay:${i*.11}s"><div class="score"><b>${p.name} → ${target(g,i).name}</b><span class="circle">${sum(p.circle)} / 5</span></div>
 <div class="sent"><img src="brewpot.webp" alt="鍋">${pieces(x.sent,'空の鍋')}<strong>＋${sum(p.bonus)}点</strong></div>
 ${sum(x.overflow)?'<div>あふれた素材　'+pieces(x.overflow)+'</div>':''}${sum(x.other)?'<div>能力による得点　'+pieces(x.other)+'</div>':''}
 ${win?'<p>魔法陣 '+pieces(p.circle)+'　'+score(p)[1]+'種類 ／ 作業台 '+sum(p.s)+'個</p>':''}</div>`}).join('')}
 ${win?'<div class="actions">'+(N?endButtons():btn('menu','ホーム')+(filmed()?btn('movie','▶ ムービー'):btn('all','全員の場'))+btn('again',againText(),'primary'))+'</div>':'<p class="tip">このまま次のラウンドへ進みます。タップするとすぐ進みます。</p>'}</section>`,true)
}

/* ------------------------------------------------------------------ actions */
function checkpoint(){undo.push({p:copy(now()),s:g.phase})}
function confirmBox(title,prompt,act,t='決定'){modal('<h2>'+title+'</h2><p>'+prompt+'</p><div class="actions">'+btn('close','キャンセル')+btn(act,t,'primary')+'</div>')}
function pickFace(j){
 const p=now(),c=p.hand[j],can=canTurn(p,c);
 modal('<h2>'+(can?'向きを決めて伏せる':'このレシピを伏せる')+'</h2><p>'+(blank(c)?'調合はできません。秘薬・カラス・魔術書を2個ずつ数えます。':'上が使う素材、下ができる素材です。今は使えなくても場に残ります。')+'</p><div class="faces">'+[c,...(can?[rotate(c)]:[])].map((card,i)=>recipe(card,'pick:'+j+':'+i,(i?'反転':'通常')+'で決定')).join('')+'</div>')
}
/* Every step of a turn goes into p.log: what a recipe took and gave. So a single recipe can be taken back later. */
const note=(p,e)=>{(p.log||(p.log=[])).push(e)};
let bulk=null;                                   // while 一括配置 is at work: how many recipes it used, and which ones to leave alone
function brew(j,ch){
 const p=now(),c=p.cards[j];pickup=null;if(!bulk)checkpoint();note(p,MIX.entry(keyOf(c,g.i),ch));use(p,c,MIX.plan(p,ch));
 hint={seat:g.i,kind:'brew',card:p.cards.includes(c)?j:undefined};render();if(!table)burst('pot',1);cue('brew');WWMusic.speak(p.who,'brew');
 if(bulk){bulk.n++;return bulkOn(true)}
}
function study(ch){ // the scholar pays two mandrakes for one more open spellbook
 const p=now(),n=MIX.counts(ch),t=ch.out[0];pickup=null;checkpoint();note(p,{a:'book',t,s:n.s,o:n.o,b:zero(),g:zero()});p.s=diff(p.s,n.s);p.out=diff(p.out,n.o);p.scholar=true;p.book[t]=1;hint={seat:g.i,kind:'arc'};cue('book');render()
}
/* 一括配置: every recipe that can be used, from left to right, over and over until nothing is left to do. It does not weigh anything
   up: where a recipe leaves a choice of kinds the person decides, and every used recipe can be changed or taken back. */
async function bulkOn(pause){
 const r=run,b=bulk;busy=true;if(pause&&table){await wait(480);if(r!==run||!g)return;if(b!==bulk){busy=false;return}}
 const p=now(),j=p.cards.findIndex(c=>c.id!==-2&&!b.skip.includes(keyOf(c,g.i))&&plans(p,c).length);busy=false;
 if(j>=0){b.at=keyOf(p.cards[j],g.i);propose(j);return}
 bulk=null;if(!b.n)undo.pop();else notice(b.n+'枚使いました');render()
}
const dismiss=closeDialog;
function complete(){
 const p=now();pickup=null;if(N)N.kept={step:N.step,games:N.games,p:copy(p),undo:undo.slice()};collect(p);hint={kind:'collect'};
 if(p.k===7&&p.pot.every(Boolean)){g.phase='gift';return render(true)}
 if(table)table.sync(snapshot(),{kind:'collect'});return advance()
}
function endArc(p){ // straight on to the brewing; 戻す leads back as long as nothing has been sent
 checkpoint();p.pending=[0,0,0];p.raven=0;p.extra=false;p.brewer=0;if(g.phase==='dare')return advance();g.phase='brew';sel=look=null;return render(true)
}
function played(p){
 if(table&&!N){const k=keyOf(p.picked,g.i);if(g.h>1)table.setHand(null,{instant:true});else{table.setHand(null,{keep:k});table.lay(k,p.picked)}}if(!p.random||g.phase==='dare')return advance();
 g.phase='dare';p.extra=true;p.log=[];undo=[];return render(true) // the daredevil's extra effect comes before the recipes are opened
}
function dispatch(key){
 const [a,x,y]=key.split(':'),j=Number(x),t=Number(y),p=g&&g.ps[g.i];
 if(a==='react')return WWReact.open();
 if(a==='reactseat')return WWReact.atSeat(j);
 if(a==='toss'||a==='stamp')return WWReact.send(a,j);
 if(a==='close')return dismiss();
 if(a==='level'&&!x)return table&&table.level();
 if(a==='goal'){cfg.goal=WW.seriesGoal(j);return home()}
 if(a==='rank')return WWRank.open(x);
 if(a==='music')return WWMusic.open();
 if(a==='cuts'){cfg.cuts=!!j;keep();WWCutins.clear();return placeMenu()}
 if(a==='usecut'&&!g&&!N&&CAST.order.includes(j)){
  if(cfg.mode)cfg.onlineCast=true;else cfg.cast=true;
  cfg.cuts=true;rememberCast(0,j);closeDialog();redrawSetup();notice(CAST.name(j)+'を選びました');return
 }
 if(a==='trycut')return WWCutins.demo(j,t,Number(key.split(':')[3]));
 if(a==='panelwin'&&!N&&!g&&!closing&&window.WWCHARA[j]?.panel){
  closeDialog();WWMusic.hold(true);
  return reel([{who:j,name:CAST.name(j)}],!!CAST.movie(j)).finally(()=>{
   WWMusic.hold(false);
   if(!g&&!N)WWCutins.demo(j,t,Number(key.split(':')[3]))
  })
 }
 if(a==='friendcast'){
  if(!j)WWCutins.clear();
  const dialog=!$('shroud').hidden;
  cfg.onlineCast=!!j;keep();
  if(!j)WWMusic.quiet();
  if(g){
   if(casting())CAST.all(g.ps.map(p=>p.who));
   if(table)table.cast(casting());
   if(!busy)render()
  }else if(N)lobby();else redrawSetup();
  if(dialog)placeMenu();
  return
 }
 if(a==='showcast'){cfg.cast=!!j;if(!j)WWMusic.quiet();return home()}
 if(a==='matchcast')return canChangeCast()?castMenu(viewer(),true):closeDialog();
 if(a==='swapcast')return swapCast(j,t);
 if(a==='pickcast')WWMusic.speak(t,'select');
 if(a==='figuremenu')return figureMenu(j,t);
 if(a==='figure'||a==='figuresize'){
  const wasClose=figurePose===2;
  if(a==='figuresize'){
   if(!sizes.includes(j))return;
   portraitSize=j;stored(sizeKey,j)
  }else{
   if(!poseLabels[j])return;
   figurePose=j;stored(poseKey,j===2?'close':j===1)
  }
  document.querySelectorAll(`.seg button[data-a^="${a}:"]`).forEach(b=>{
   const on=b.dataset.a===key;b.classList.toggle('sel',on);b.setAttribute('aria-pressed',String(on))
  });
  document.querySelectorAll('.flat-piece').forEach(el=>{el.style.setProperty('--portrait',48*portraitScale()+'px');el.innerHTML=flatPiece(+el.dataset.id,el.dataset.m)});
  const zoom=document.querySelector('.figure-zoom');
  if(zoom&&!$('shroud').hidden){
   zoom.style.setProperty('--ratio',portraitSize/225);
   if(a==='figure')zoom.innerHTML=CAST.preview(+zoom.dataset.who,zoom.dataset.mood,figurePose)
  }
  if(table)table.faces(a==='figuresize'||wasClose!==(figurePose===2));
  return
 }
 if(a==='places')return placeMenu();
 if(a==='place'&&g){closeDialog();return movePlace(x)}
 if(a==='placestay'&&g){cfg.field=j?here:'auto';keep();const y=$('dialog').scrollTop;placeMenu();$('dialog').scrollTop=y;return}
 if(a==='place'){cfg.field=x;keep();closeDialog();if(N)lobby();else home();return goTo(nextPlace(x))}
 if(a==='back')return comeBack();
 if(onlineDo(a,x,j,t))return;
 if(a==='guide')return modal($('guide').innerHTML,true);
 if(a==='audio'){
  return WWMusic.toggle()
 }
 if(a==='n'){cfg.n=j;cfg.h=Math.min(cfg.h,j);return home()}
 if(a==='h'){cfg.h=j;return home()}
 if(a==='adv'){cfg.advanced=!!j;return home()}
 if(a==='chain'){cfg.chain=!!j;return home()}
 if(a==='mode'){cfg.mode=j;return home()}
 if(a==='level'){cfg.level=j;return home()}
 if(a==='cast')return castMenu(j);
 if(a==='pickcast'){if(cfg.mode)cfg.onlineCast=true;rememberCast(j,t);closeDialog();return redrawSetup()}
 if(a==='skip')return closing&&closing();
 if(a==='loud'){const v=document.querySelector('#show video');if(v){v.muted=!v.muted;document.querySelector('[data-a="loud"]').textContent=v.muted?'音を出す':'消音'}return}
 if(a==='movie')return victory(true);
 if(a==='start'&&readSave()&&!WW.finished(readSave()))return confirmBox('新しく始めますか','保存中の対戦を上書きします。','begin','新しく始める');
 if(a==='begin'||a==='start')return begin();
 if(a==='resume'){g=readSave();if(!g)return home();shown=Math.max(0,g.ps.findIndex(q=>!q.cpu));return enter()}
 if(a==='menu'){WWMusic.quiet();storeGame();window.scrollTo(0,0);return home()}
 if(!g||busy)return;
 if(a==='again'&&g.win?.length){
  WWCutins.clear();
  const prev=g,o=WW.seating(prev.n,true);g=create(prev.n,prev.h,prev.advanced,prev.series?.goal,prev,o,prev.ps[0].bench??!cfg.chain);g.level=prev.level||cfg.level;g.field=takePlace(cfg.field);
  g.ps.forEach((q,i)=>{const b=prev.ps[o[i]];Object.assign(q,{id:b.id??o[i],name:b.name,who:b.who,cpu:b.cpu})});
  run++;if(table)table.reset();shown=g.ps.findIndex(q=>!q.cpu);return enter()
 }
 if(a==='unmask'){g.mask=false;return render(true)}
 if(a==='all'){if(!table)return details();if(g.mask||g.phase==='witch')return;sel=null;look=look==='all'?null:'all';return render()}
 if(a==='look'){look=j<0||look===j?null:j;if(!p.random)sel=null;return render()}
 if(a==='raise'){if(!table||g.mask)return;raised=x==='laid'?x:j;look=null;cue('card');return render()}
 if(a==='lower'){raised=null;return render()}
 if(a==='power')return modal('<h2>'+talent(p)+'</h2>'+portrait(p.k)+'<p>'+powers[p.k][2]+'</p><h3>アルカナの累計</h3>'+arcLine(p)+'<p>左から秘薬・カラス・魔術書。偶数に届くか、またぐと使えます。</p>');
 if(armed&&a!=='finish'&&a!=='send')disarm();
 if(a==='witch'){setup(p,j);return advance()}
 if(a==='force'){force(g,g.i,j);cue('drop');return advance()}
 if(a==='choose')return pickFace(j);
 if(a==='unpick'){sel=null;return render()}
 if(a==='turn'){sel.flip=!sel.flip;cue('flip');return render()}
 if(a==='askredraw')return confirmBox('手札をすべて交換','この対戦で1度だけ使えます。','redraw','4枚引き直す');
 if(a==='redraw'){if(g.phase!=='pick'||p.k||p.spent)return;closeDialog();sel=null;redraw(g,p);WWReact.redrawn(g,g.i);return render()}
 if(a==='risk')return confirmBox('ランダムに1枚伏せる','1枚を無作為に選びます。公開前に好きなアルカナを追加で1回使えます。','random','伏せる');
 if(a==='random'){closeDialog();p.random=true;p.hand=shuffle(p.hand);sel=null;if(canTurn(p,p.hand[0]))return render();selectCard(p,0);return played(p)}
 if(a==='pick'){closeDialog();sel=null;selectCard(p,j,!!t);cue('lay');return played(p)}
 if(a==='extra'){checkpoint();note(p,{a:'extra',j});p.extra=false;p.pending[j]++;return render()}
 if(a==='arc'){
  checkpoint();note(p,{a:'arc',j,t});hint={seat:g.i,kind:j===1?'raven':j===0?'potion':'arc'};power(p,j,t);
  if(j===1){p.raven=(p.raven||0)+1;if(p.raven===2){p.pending[1]--;p.raven=0}}
  else if(j!==3)p.pending[j]--;
  cue(['potion','raven','book','potion'][j]);render();if(!table)burst('main',1);return
 }
 if(a==='endArc'&&(sum(p.pending)||p.extra||p.brewer))return confirmBox('効果を残して進みますか','残った効果は持ち越せません。','skipArc','進む');
 if(a==='skipArc'||a==='endArc'){closeDialog();return endArc(p)}
 if(a==='use')return tapRecipe(j);
 if(a==='scholar')return tapRecipe(-1);
 if(pickup){
  const {ch,star}=pickup,c=recipeOf(p,pickup.j),hold=pickup.e?MIX.pool(p,pickup.e):have(p,pickup.j);
  if(a==='kind')return switchTo(MIX.flip(hold,c,ch,j,t));
  if(a==='src'){const l=['s','o','b'].filter(f=>MIX.places(hold,ch,j).includes(f)),n=l.indexOf(ch.from[j]);for(let k=1;k<l.length;k++){const x={...ch,from:swapped(ch.from,j,l[(n+k)%l.length])},r=pickup.e&&redone(p,x);if(!pickup.e||r&&!r.gone.length)return switchTo(x)}return}
  if(a==='make')return switchTo({...ch,out:swapped(ch.out,j,t)});
  if(a==='star'){pickup.star=j;return render()}
  if(a==='fill'){const n=ch.out.length;for(let k=1;k<=n;k++)if(c.b[(star+k)%n]==='*'){pickup.star=(star+k)%n;break}return switchTo({...ch,out:swapped(ch.out,star,j)})}
  if(a==='shut'){pickup=null;return render()}
  if(a==='mix')return pickup.j<0?study(ch):brew(pickup.j,ch);
  if(a==='drop'){
   if(pickup.e){const r=redone(p,null);return r?carry(p,r):notice('ほかのレシピがここから使っています。「戻す」で戻してください')}
   pickup=null;if(!bulk)return render();bulk.skip.push(bulk.at);render();return bulkOn(false)
  }
 }
 if(a==='bulk'){checkpoint();bulk={n:0,skip:[]};return bulkOn(false)}
 if(a==='undo'&&undo.length){const u=undo.pop();u.p.who=g.ps[g.i].who;g.ps[g.i]=u.p;g.phase=u.s;pickup=null;cue('back');return render()}
 if(a==='finish'){ // the first press only arms the button
  if(armed){if(Date.now()-armed<350&&!window.WW_STILL)return;disarm();return complete()} // a hasty double tap does not count as the second press
  armed=Date.now();const b=document.querySelector('[data-a="finish"]');if(b)b.outerHTML=sendButton();cue('tok');if(p.cards.some(c=>c.id!==-2&&plans(p,c).length))notice('まだ使えるカードがあります');calmDown=setTimeout(disarm,4000);return
 }
 if(a==='send'){disarm();closeDialog();return complete()}
 if(a==='gift'){p.gift=j;if(j>=0)power(p,4,j);return advance()}
}
// Touch browsers can retarget the click after pointerup has opened the picker.
// Keep touching the same character to open its tray. One-finger movement,
// a second pointer or a changing seat cancels the hold without sending anything.
function bindCharacterHold(){
 let held=null;
 function cancel(){
  if(!held)return;
  clearTimeout(held.timer);held.hint.remove();held=null
 }
 function figure(node,x,y){
  if(node.closest('#stage canvas')){
   const hit=table?.hitAt(x,y);
   if(hit?.type==='figure'||hit?.type==='name')return hit.seat
  }
  const b=node.closest('button[data-a]');
  if(b&&(b.matches('.flat-piece[data-a^="reactseat:"]')||
   b.matches('.chip[data-a^="look:"],[data-face-seat]')&&node.closest('.face')))
   return Number(b.dataset.faceSeat??b.dataset.a.split(':')[1]);
  return -1
 }
 document.addEventListener('pointerdown',e=>{
  cancel();
  if(!e.isPrimary||e.button!==0||!$('shroud').hidden||!WWReact.enabled())return;
  const {clientX:x,clientY:y}=e,i=figure(e.target,x,y),p=g.ps[i];
  if(!p)return;
  const hint=document.createElement('div');
  hint.className='hold-hint';hint.textContent='💬';hint.setAttribute('aria-hidden','true');
  hint.style.left=x+'px';hint.style.top=y+'px';document.body.append(hint);
  const match=g.party.id,who=p.who;
  held={id:e.pointerId,x,y,hint,timer:setTimeout(()=>{
   cancel();
   if(document.hidden||!$('shroud').hidden||!WWReact.enabled()||g.party.id!==match||g.ps[i]?.who!==who)return;
   const node=document.elementFromPoint(x,y);
   if(node&&figure(node,x,y)===i)WWReact.open(i)
  },500)}
 },true);
 document.addEventListener('pointermove',e=>{
  if(held&&e.pointerId===held.id&&Math.hypot(e.clientX-held.x,e.clientY-held.y)>9)cancel()
 },true);
 for(const type of ['pointerup','pointercancel','visibilitychange','scroll'])document.addEventListener(type,cancel,true);
 window.addEventListener('blur',cancel);
 document.addEventListener('contextmenu',e=>{
  if(held||e.target.closest('#stage canvas,.flat-piece,.chip .face,[data-face-seat] .face'))e.preventDefault()
 },true)
}
bindCharacterHold();
WWReact.drag($('react'));
let downOnShade=false;
document.addEventListener('pointerdown',e=>{downOnShade=e.target===$('shroud')},true);
document.addEventListener('click',e=>{
 if(e.target===$('shroud')&&!downOnShade&&$('dialog').querySelector('.figure-picker,.party-menu'))return;
 const b=e.target.closest('button[data-a]');
 if(b?.matches('.chip[data-a^="look:"],[data-face-seat]')&&e.target.closest('.face')&&$('shroud').hidden&&WWReact.atSeat(Number(b.dataset.faceSeat??b.dataset.a.split(':')[1])))return;
 const mark=e.target.closest('[data-symbol]')||e.target.closest('.board .row,.stockrow,.piece')?.querySelector('[data-symbol]');
 if(mark){
  const box=mark.getBoundingClientRect();
  showSymbol([+mark.dataset.symbol],box.left+box.width/2,box.top+box.height/2);
  if(!b||b.dataset.a.startsWith('look:'))return
 }
 if(hasten&&!(b&&/^(react|toss|stamp|audio|music|guide|place|cuts|trycut|figure|matchcast|swapcast)/.test(b.dataset.a)))hasten();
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
const cue=name=>WWSE.play(name);                  // the sounds are in se.js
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
function showFlight(){animatePots();cue(g.win.length?'win':'pour');burst('main',g.win.length?3:1)}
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
if(!onlineStart()){
 home();
 const sample=new URLSearchParams(location.search).get('cutin');
 if(sample!==null&&CAST.order.includes(Number(sample)))WWCutins.demo(Number(sample),1)
}
try{if(sessionStorage.getItem('ww.back')){sessionStorage.removeItem('ww.back');if(readSave())dispatch('resume')}}catch{}
renew();
