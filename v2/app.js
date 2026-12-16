import {DB} from './cards.js';
import {Match,keys,cols,stream,shuffle,name,text,valid} from './engine.js';
import {decide} from './rival.js';
import {logo,title,role,art,color,card,ability,brief,icon,button,tool} from './art.js';
import {sound,music,unlock,feedback,preview,configFX,resetFX} from './effects.js';
import {plan} from './actions.js';

const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),app=$('#app'),layer=$('#layer');
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('c2:'+key))??fallback}catch{return fallback}};
function save(key,data){try{localStorage.setItem('c2:'+key,JSON.stringify(data))}catch{notify('この端末では保存できません')}}
const pref={audio:true,bgm:true,speed:1,motion:!matchMedia('(prefers-reduced-motion:reduce)').matches,level:1,...read('options',{})};
const stats=read('stats',{wins:0,losses:0,run:0,best:0,clear:[],days:0});
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const jst=()=>new Date(Date.now()+9*36e5).toISOString().slice(0,10);
let day=jst(),today=+day.replaceAll('-','');
const stage=read('route',{});if(stage.day!==day)Object.assign(stage,{day,n:0});
let page='',g,q=null,game=null,viewer=0,epoch=0,choice=null,mode='',picked=[],config={},archive=0,toastTimer,modal='',focus=null;
const pause=n=>new Promise(done=>setTimeout(done,n));
const rival=['MICA','VEGA','ORION'];
const levels=['気軽に','標準','本気'];
const quickDecks=[['FIRE','WATER','LIFE'],['ICE','SPEED','METAL'],['GRAVITY','LIGHT','DARKNESS'],['COURAGE','PEACE','WAR'],['LUCK','TIME','DEATH'],['MIRROR','SMOKE','SPIRIT'],['PSYCHIC','CHAOS','CORRUPTION'],['CLARITY','PLAGUE','FEAR']];
const slots=['quick','custom','local','daily'];
const slot=k=>'save-'+k;
const loadSlot=k=>{const v=read(slot(k));return v?.config?.version===2&&(k!=='daily'||v.config.day===jst())?v:null};
function notify(t){clearTimeout(toastTimer);$('#snack').textContent=t;toastTimer=setTimeout(()=>$('#snack').textContent='',2300)}
function screen(n){page=n;document.body.dataset.page=n;document.documentElement.classList.toggle('calm',!pref.motion);app.scrollTop=0;resetFX();close();music(n==='match')}
function show(title,content,type='',wide=false,locked=false){
 if(!modal)focus=document.activeElement;
 modal=type||'info';layer.innerHTML=`<section role="dialog" aria-modal="true" class="sheet ${wide?'wide':''}"><div class="row"><i class="slashes"></i><h2>${title}</h2>${locked?'':tool('close','閉じる','close')}</div><div class="inside">${content}</div></section>`;
 app.inert=true;layer.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
}
function close(){
 layer.innerHTML='';modal='';app.inert=false;
 if(focus?.isConnected)focus.focus({preventScroll:true});focus=null;
}
const audioBtn=()=>tool('audio',pref.audio?'消音':'音を出す',pref.audio?'on':'off');
function tools(){return '<div class="tools">'+audioBtn()+tool('settings','設定','settings')+'</div>'}
function top(t){return `<header class="top"><div class="row">${tool('home','タイトルへ','back')}<h1>${t}</h1></div>${tools()}</header>`}
const primary=(a,l,ic='next')=>button(a,l,ic,'button primary');
function nav(a,l,i,hot=false){return `<button class="navbtn ${hot?'menu-main':''}" data-a="${a}">${icon(i,24)}${l}${icon(hot?'next':'chev',hot?26:17)}</button>`}
const savesList=()=>slots.map(loadSlot).filter(Boolean).sort((a,b)=>b.at-a.at);
function home(){
 ++epoch;friend?.stop();friend=null;game=null;g=null;q=null;screen('home');
 const saves=savesList();
 app.innerHTML=`<section class="home">
  <header class="top"><a class="backlink" href="../games/">${icon('cube',25)} PLAYROOM</a>${tools()}</header>
  <div class="home-body"><h1>${logo}</h1><div class="word"><i class="slashes"></i>コンパイル</div>
   <nav class="navlist">
    ${saves.length?nav('resume','つづきから <small>TURN '+saves[0].turn+'</small>','quick',true):nav('quick','クイック対戦 <small>CPU</small>','quick',true)}
    ${nav('custom','カスタム対戦','stack')}
    ${nav('daily','デイリー航路'+(stage.n===0?'<i></i>':''),'route')}
    ${nav('versus','ふたりで対戦','two')}
    ${saves.length?nav('quick','クイック対戦','quick'):nav('guide','遊び方','help')}
   </nav></div>
  <button class="library-link" data-a="library"><span class="fan">${card({k:'WATER',v:3})}${card({k:'FIRE',v:5})}${card({k:'LIFE',v:4})}</span><span class="row">カード図鑑 ${icon('open',17)}</span></button>
  <div class="row status"><button class="row" data-a="stats">${icon('medal',19)} 戦績 <span><b>${stats.wins}</b>勝</span></button><a href="../">旧版で遊ぶ ${icon('open',13)}</a></div>
 </section>`;
}
function resume(){
 const saves=savesList();
 if(saves.length===1)return begin(saves[0]);
 show('対戦を再開',saves.map(v=>button('resume-'+v.config.mode,v.config.label+' ・ TURN '+v.turn,'quick')).join(''),'resume');
}
function option(act,val,labels){return '<div class="flex">'+labels.map((s,i)=>button(act+'-'+i,s,'','pill'+(i===+val?' sel':''))).join('')+'</div>'}
function setting(t,a,val,opts){return '<div class="setting"><b>'+t+'</b>'+option(a,val,opts)+'</div>'}
function prefs(){
 show('プレイ設定',
 setting('サウンド','setaudio',pref.audio,['オフ','オン'])+
 setting('BGM','setbgm',pref.bgm,['オフ','オン'])+
 setting('演出','setmotion',pref.motion,['控えめ','フル'])+
 setting('テンポ','setspeed',pref.speed,['ゆっくり','標準','高速'])+
 setting('クイック対戦','setlevel',pref.level,levels)+
 '<p>設定はこの端末に保存されます。CPUの変更は次のクイック対戦から反映されます。</p>'+button('guide','遊び方','help')+primary('close','完了','check'),'settings');
}
function guide(){
 show('遊び方',`<div class="row">${card({k:'FIRE',v:4})}<div><h3>3属性を先に完成させる</h3><p>手番の開始時、合計が<b>10以上</b>で相手を上回る列を1つコンパイル。両側の札が消え、自分の属性に印が付きます。3つ揃えれば勝利です。</p></div></div>
 <div class="subhead">手札から1枚、列へ</div><p>札をタップしてから列を選びます。指で直接ドラッグもできます。光った列の数字は、能力が発動する前の合計です。<b>表向き</b>は上下どちらかに同じ属性がある列に置けます。<b>裏向き</b>なら基本どこにでも置けて、能力なしの2点。手札が4枚以下なら、配置の代わりに「補充」で5枚に戻せます。</p>
 <div class="subhead">重ね方で連鎖する</div>
 <p><b>上段</b>は上に札を重ねても有効。<b>中段</b>は表向きで一番上に現れるたびに発動。<b>下段</b>は表で一番上の間のみ有効です。別の札を動かして、隠れた中段を再発動させてみましょう。手番の終わりには手札を5枚まで整理します。</p>
 <div class="subhead">V2　パルス</div><p>通常の配置3回で充電完了。次の行動前に<b>追加で1枚引く</b>か、<b>一番上の自分の裏札1枚を移動</b>できます。使った後も通常通り行動できます。カスタム対戦ではオフにできます。</p>
 <div class="subhead">逆転を狙う</div><p>コンパイル済みの属性を再度完成させると、相手の山札から1枚奪えます。CONTROLありなら、手番開始時に2列でリードすると権利を取得。補充かコンパイルの直前に自分か相手の属性2つを交換できます。180手を超えた対戦は引き分けです。</p>${page==='home'?primary('quick','クイック対戦で試す','quick'):primary('close','戻る','back')}`,'guide');
}
function history(){
 show('戦績',`<h2>${stats.wins} 勝　${stats.losses} 敗</h2><p>CPU対戦の最高連勝　${stats.best} 連勝<br>デイリー航路の完走　${stats.days} 回</p>
 <div class="subhead">勝利した属性　${stats.clear.length} / 24</div><div class="zone">${keys.map(k=>tile(k,false,!stats.clear.includes(k))).join('')}</div><p>その属性を含むデッキでCPUに勝つと、ここに記録されます。</p>`,'record',true)
}
function tile(k,pos=false,dim=false,jump='book'){
 return `<button data-a="${jump}-${k}" class="tile ${pos?'sel':''}" style="${art(k)};${dim?'filter:grayscale(1);opacity:.42':''}"><i class="print"></i>${pos?'<em>0'+pos+'</em>':''}<span><b>${k}</b>${title(k)} ・ ${role(k)}</span></button>`;
}
const tag=ch=>({t:'上段',m:'中段',b:'下段'})[ch];
function entry(c,view=true){
 const links=Object.keys(text(c)).map(ch=>button('demo-'+c.k+'-'+c.v+'-'+ch,tag(ch)+'演出','quick','link')).join('');
 return `<div class="entry" style="${art(c.k)}">${card(c)}<div><h3>${name(c)}　${title(c.k)}</h3>${ability(c)}${view?'<div class="flex">'+links+'</div>':''}</div></div>`;
}
function book(k){show(title(k)+'　'+k,Object.keys(DB[k]).map(v=>entry({k,v:+v})).join(''),'book',true)}
function library(){
 screen('library');
 app.innerHTML=`<div class="page">${top('カード図鑑')}<div class="wrap">
 <div class="lead"><div><h2>24属性、144枚。</h2><p>属性を選ぶと、各カードの効果と演出を確認できます。</p></div>${option('arc',archive,['すべて','第1セット','第2セット'])}</div>
 <div class="zone">${keys.filter((k,i)=>archive===0||Math.floor(i/12)===archive-1).map(k=>tile(k)).join('')}</div></div></div>`
}

function setup(local){
 screen('build');mode=local?'local':'custom';
 config={level:pref.level,pulse:1,control:0,deckset:0,method:0};picked=[[],[]];build();
}
const draftOrder=[0,1,1,0,0,1];
function build(){
 const count=picked.flat().length,local=mode==='local',duo=local||config.method===1;
 const who=duo?(draftOrder[count]??0):0,limit=duo?6:3;
 const pool=keys.filter((_,i)=>!config.deckset||config.deckset-1===Math.floor(i/12));
 const old=$('.wrap')?.scrollTop||0;
 app.innerHTML=`<div class="page">${top(local?'ふたりで対戦':'カスタム対戦')}<div class="wrap">
 <div class="lead"><div><h2>${local?'1台で交代プレイ':'デッキを組む'}</h2><p>${duo?'先手 → 後手 → 後手 → 先手 → 先手 → 後手の順で選択。':'3属性を選択。相手は残りの属性から編成されます。'}選んだ順に左から配置されます。</p></div>
 ${loadSlot(mode)?button('resume-'+mode,'つづきから','quick'):''}</div>
 <div class="panel">
 ${local?'':setting('CPU','cfglevel',config.level,levels)}
 ${local?'':setting('選び方','cfgmethod',config.method,['自由編成','ドラフト'])}
 ${setting('カード','cfgdeckset',config.deckset,['混合','第1セット','第2セット'])}
 <div class="setting"><div class="row"><b>パルス</b>${option('cfgpulse',config.pulse,['なし','あり'])}</div><div class="row"><b>CONTROL</b>${option('cfgcontrol',config.control,['なし','あり'])}</div></div>
 </div>
 <div class="row bet"><div class="flex">${button('random','おまかせ','random')}${button('clear','選び直す')}</div>${tool('guide','ルール','help')}</div>
 <div class="subhead">${local?'PLAYER 1':'あなた'}　${picked[0].join(' / ')||'未選択'}</div>
 ${duo?'<div class="subhead rival">'+(local?'PLAYER 2':'CPU')+'　'+(picked[1].join(' / ')||'未選択')+'</div>':''}
 <div class="zone">${pool.map(k=>tile(k,picked[0].indexOf(k)+1||picked[1].indexOf(k)+1,false,'choose')).join('')}</div>
 </div><div class="footbar"><b>${count===limit?'編成完了':local?'P'+(who+1)+' が選択':count+' / '+limit+' 属性'}</b>${button('clear','リセット','','pill')}<button class="button primary" data-a="launch" ${count!==limit?'disabled':''}>対戦開始 ${icon('quick')}</button></div></div>`;
 for(const k of picked[1]){const item=$('[data-a="choose-'+k+'"]');item.classList.add('foe');item.querySelector('em').textContent=(local?'P2':'CPU')+'・'+(picked[1].indexOf(k)+1)}
 if(duo)for(const k of picked[0])$('[data-a="choose-'+k+'"] em').textContent=(local?'P1':'自分')+'・'+(picked[0].indexOf(k)+1);
 $('.wrap').scrollTop=old;
}
function poolLeft(){return keys.filter((k,i)=>(!config.deckset||config.deckset-1===Math.floor(i/12))&&!picked.flat().includes(k))}
function select(k){
 const n=picked.flat().length;
 if(!config.method&&mode!=='local'){
  if(picked[0].includes(k))picked[0].splice(picked[0].indexOf(k),1);
  else if(n<3)picked[0].push(k);else book(k);
 }else if(n<6&&!picked.flat().includes(k)){
  picked[draftOrder[n]].push(k);
  if(mode!=='local')while(draftOrder[picked.flat().length]===1)picked[1].push(shuffle(poolLeft(),Math.random)[0]);
 }else book(k);
 build();
}
const routeCards=()=>shuffle([...keys],stream(today));
function route(){
 screen('daily');
 if(day!==jst()){day=jst();today=+day.replaceAll('-','');Object.assign(stage,{day,n:0})}
 const a=routeCards();
 app.innerHTML=`<div class="page">${top('デイリー航路')}<div class="wrap"><div class="lead"><div><h2>今日の3連戦</h2><p>${day}　毎日0時に更新（日本時間）<br>3つの海域を同じデッキで勝ち抜こう。負けてもその海域から再挑戦できます。</p></div></div><div class="subhead">本日のデッキ</div>
 <div class="daily3">${a.slice(0,3).map(k=>tile(k)).join('')}</div><div class="subhead">進行状況　${stage.n} / 3</div>
 ${cols.map(i=>`<div class="mission ${i===stage.n?'current':''}"><strong>0${i+1}</strong><div class="grow"><h3>${rival[i]}　${i<stage.n?'✓':''}</h3><span class="note">${['凪の水域','残響の入り江','深層の門'][i]}　/　${levels[i]}</span></div><div class="row">${a.slice(3+i*3,6+i*3).map(k=>card({k,v:5})).join('')}</div></div>`).join('')}
 </div><div class="footbar">${stage.n===3?primary('home','全海域クリア','check'):primary(loadSlot('daily')?'resume-daily':'sail',loadSlot('daily')?'つづきから':'海域 0'+(stage.n+1)+' に挑む','route')}</div></div>`;
}
function launch(m,restart=false){
 if(loadSlot(m)&&!restart){
  show('中断中の対戦があります','<p>このモードで新しく始めると、前の対戦の進行状況が上書きされます。</p>'+primary('resume-'+m,'つづきから','quick')+button('replace-'+m,'新しく始める'),'replace');return;
 }
 const n=seed();
 let setup={seed:n,mode:m,version:2,level:pref.level,control:false,pulse:true,first:0,label:'クイック対戦'};
 if(m==='quick'){
  const a=shuffle([...quickDecks],stream(n+812));
  setup.decks=stats.wins+stats.losses===0?[quickDecks[0],quickDecks[1]]:a.slice(0,2);
  if(!read('firstDealt',false)&&stats.wins+stats.losses===0){setup.seed=35115;save('firstDealt',true)}
 }else if(m==='daily'){
  if(stage.n===3||day!==jst())return route();
  let a=routeCards();Object.assign(setup,{label:'デイリー航路 '+(stage.n+1),seed:today*10+stage.n,level:stage.n,day,decks:[a.slice(0,3),a.slice(3+stage.n*3,6+stage.n*3)]});
 }else{
  const enemy=picked[1].length?picked[1]:shuffle(poolLeft(),Math.random).slice(0,3);
  Object.assign(setup,{label:m==='local'?'ふたりで対戦':'カスタム対戦',level:config.level,control:!!config.control,pulse:!!config.pulse,decks:[[...picked[0]],[...enemy]]});
 }
 begin({config:setup,answers:[]});
}
const multi=()=>mode==='local'||mode==='online';
const player=p=>multi()?'PLAYER '+(p+1):p===0?'あなた':rival[g.config.level];
const pad=n=>String(n).padStart(2,'0');
const who=p=>p===viewer?'自分':'相手';
const phrase=(c,ch)=>plan(c.k,c.v,ch).map(o=>o.label).join(' → ');
function describe(e){
 const label=e.c&&!e.d?name(e.c):'裏向き',col=e.l+1;
 switch(e.kind){
 case 'turn':return '手番開始';
 case 'play':return label+'を'+col+'列目に配置';
 case 'trigger':return label+'　'+phrase(e.c,e.ch);
 case 'move':return label+'　'+(e.from+1)+' → '+col+' 列目';
 case 'flip':return e.d?'カードを裏向きに反転':label+' を表向きに反転';
 case 'compile':return e.k+(e.repeat?' を再コンパイル':' をコンパイル');
 case 'drop':return '手札を'+e.n+'枚捨てた';
 case 'draw':return e.n+'枚ドロー';
 case 'mill':return e.c?label+'を山札から捨てた':'山札を全て捨てた';
 case 'erase':return label+'を削除';
 case 'recall':return label+'を手札に戻した';
 case 'deck':return label+'を山札に戻した';
 case 'swap':return '位置を入れ替えた';
 case 'steal':return '相手の山札から1枚獲得';
 case 'control':return 'CONTROL を獲得';
 case 'block':return e.label;
 case 'refresh':return '手札を補充';
 case 'mix':return '山札をシャッフル';
 case 'pulse':return e.skill==='draw'?'追加ドロー':'裏札を移動';
 case 'pass':return '行動できる札がないためパス';
 default:return '';
 }
}
function record(e){
 if(e.kind!=='turn'&&e.kind!=='end'){
  g.log.unshift({p:e.p,t:g.turn,msg:describe(e),tone:e.c&&!e.d?color(e.c.k):null});
  if(g.log.length>160)g.log.pop();
 }
}
function begin(savegame){
 if(!savegame)return home();
 const id=++epoch;screen('match');
 game=savegame;g=new Match(game.config);mode=game.config.mode;viewer=mode==='local'?-1:mode==='online'?friend.seat:0;
 choice=null;q=null;const it=g.run();game.it=it;
 let step=it.next(),n=0;
 while(!step.done&&n<game.answers.length){
  if(step.value.type==='fx'){record(step.value);step=it.next()}
  else{
   const x=game.answers[n++];if(!valid(step.value,x)){home();notify('この対戦は現在のバージョンでは再開できません');return}
   step=it.next(x);
  }
 }
 run(id,step);
}
function autosave(){
 if(!g||g.winner!=null||mode==='online')return;
 save(slot(mode),{config:g.config,answers:game.answers,turn:g.turn,at:Date.now()});
}
function frames(){
 const r={};
 for(const el of all('[data-piece]'))r[el.dataset.piece]=el.getBoundingClientRect();
 r.totals=all('.cell .band strong').map(n=>Number(n.textContent));return r;
}
async function run(id,step,old={}){
 while(!step.done&&epoch===id){
  const e=step.value;
  if(e.type==='ask'){
   if(mode==='local'||e.p===viewer){
    q=e;autosave();
    if(viewer!==e.p){app.innerHTML='';passTo(e.p)}
    else board();
    return;
   }
   q=null;board();
   const x=mode==='online'?await friend.take(e.id):decide(g,e,g.config.level,stream(g.config.seed+e.id*263));
   if(id!==epoch)return;
   if(!valid(e,x)){friend?.stop('lost');return}
   if(mode!=='online')await pause([390,175,60][pref.speed]);
   while(id===epoch&&(modal||document.hidden))await pause(100);
   if(id!==epoch)return;
   old=frames();game.answers.push(x);step=game.it.next(x);continue;
  }
  record(e);
  if(e.kind==='end'){if(viewer===-1)viewer=g.player;board();await feedback(e,old,viewer,'',null);if(epoch===id)finish();return}
  if(viewer!==-1){
   board(e);await feedback({...e,chain:g.chain},old,viewer,describe(e),g.source);
   while(id===epoch&&(modal||document.hidden))await pause(80);
  }
  if(id!==epoch)return;
  old=frames();step=game.it.next();
 }
}
function passTo(p){
 show('端末を交代',`<p>画面を隠しています。<b>PLAYER ${p+1}</b> に端末を渡してください。</p>${primary('accept-'+p,'PLAYER '+(p+1)+' として確認','check')}`,'pass',false,true);
}
function commit(i){
 if(!q||!game||!valid(q,i))return;
 if(mode==='online'&&!friend.send(q.id,i))return;
 const old=frames();close();q=null;choice=null;game.answers.push(i);autosave();
 const step=game.it.next(i);run(epoch,step,old);
}

function logList(n){
 return g.log.slice(0,n).map(e=>`<div class="logline"><small>${pad(e.t)}</small><i class="${e.p===viewer?'own':'rival'}">${who(e.p)}</i><span style="color:${e.tone||'#c6d9d8'}">${e.msg}</span></div>`).join('')||'<p class="note">配置すると、ここに効果が記録されます。</p>';
}
function statsBar(p){
 const a=g.players[p],me=p===viewer;
 const control=g.control===p?'<strong class="hasctrl">CTRL</strong>':'';
 const pips=a.pr.map(t=>`<i class="${t.done?'on':''}" title="${t.k}"></i>`).join('');
 return `<div id="player${p}" class="pilot ${me?'own':'rival'} ${g.player===p?'active':''}">
 <span class="badge">${icon(me?'cube':'pulse',18)}</span><strong>${player(p)}</strong>
 <span class="pips" aria-label="${g.score(p)}属性完成">${pips}</span>${control}
 ${g.config.pulse?`<span class="battery ${a.charge===3?'full':''}" title="パルス">${icon('pulse',14)}${cols.map(i=>'<i class="'+(a.charge>i?'on':'')+'"></i>').join('')}</span>`:''}
 <div class="counts"><span>手札 <b>${a.hand.length}</b></span><span>山札 <b>${a.deck.length}</b></span><button data-a="bin-${p}">捨 <b>${a.bin.length}</b></button></div></div>`;
}
const canPlay=()=>q&&['play','extra'].includes(q.kind);
const listHand=()=>q?.kind==='extra'?[...new Set(q.opts.map(i=>i.c).filter(Boolean))]:g.players[viewer].hand;
function selected(){return canPlay()&&listHand().find(c=>c.id===choice?.id)}
function optionsFor(p,l){
 if(!q)return [];
 if(canPlay()&&choice)return q.opts.filter(a=>a.c?.id===choice.id&&a.p===p&&a.l===l&&a.d===choice.d);
 if(q.kind==='target')return q.opts.filter(a=>a.p===p&&a.l===l);
 if(q.kind==='line'&&p===(q.move?g.loc(q.move)?.p:viewer))return q.opts.filter(a=>a.l===l);
 return [];
}
function cell(p,l){
 const me=viewer===p,u=g.players[p],t=u.pr[l],total=g.total(p,l),lead=total>g.total(1-p,l),st=g.lane(p,l),c=st.at(-1);
 const ready=g.ready(p,l),opts=optionsFor(p,l),place=canPlay()&&choice&&opts.length;
 const previewTotal=place?g.total(p,l,{...opts[0].c,d:opts[0].d},Number(q.from!=='bin'&&me)):0;
 const sub=st.slice(0,-1),idx=sub.length;
 const values=sub.slice(-5).map(x=>`<b style="--t:${x.d?'#96adb5':color(x.k)}">${g.val(x)}</b>`).join('');
 const msg=place?(opts[0].d?'裏':'表')+' → '+previewTotal:opts.length?(q.verb||'選択'):'';
 const band=`<div class="band" style="${art(t.k)}">
 <i class="print"></i><span>${t.done?icon('check',14):''}${t.k}</span><strong>${total}</strong>
 <div class="gauge" style="--fill:${Math.max(0,Math.min(100,total*10))}%"></div></div>`;
 const body=`<div class="stack ${c?'occupied':''}">
 ${c?`<span class="stack-card" data-piece="${c.id}">${card(c,c.d,true)}${c.d&&g.val(c)!==2?'<i class="altval">4</i>':''}</span>`:'<span class="vacant"></span>'}
 ${idx?`<span class="under">${values}${idx>5?'<small>+'+(idx-5)+'</small>':''}</span>`:''}
 ${msg?'<b class="aim">'+msg+'</b>':ready?'<b class="ready">READY</b>':''}</div>`;
 return `<button id="cell${p}-${l}" data-cell="${p}-${l}" data-a="cell-${p}-${l}" class="cell ${me?'own':'rival'} ${opts.length?'valid':''} ${ready?'hot':''} ${lead?'leading':''} ${t.done?'done':''}" aria-label="${who(p)} ${l+1}列目 ${t.k} ${total}点 ${msg}">${me?body+band:band+body}</button>`;
}
function hand(){
 const list=listHand(),isPlay=canPlay(),isDrop=q?.kind==='discard';
 return `<div class="hand ${list.length>6?'many':''}" style="--n:${Math.max(5,list.length)}">
 ${list.map((c,i)=>{
 const enabled=isPlay&&q.opts.some(a=>a.c===c),sel=choice?.id===c.id||isDrop&&choice?.includes(i);
 const angle=Math.max(-3,Math.min(3,i-(list.length-1)/2));
 const act=enabled?'choosecard-'+c.id:isDrop?'dropcard-'+i:'look-'+c.k+'-'+c.v;
 return `<button class="held ${sel?'sel':''} ${!enabled&&!isDrop?'view':''}" data-piece="${c.id}" style="--r:${angle};--dy:${Math.abs(angle)}" data-a="${act}" aria-label="${name(c)}">${card(c)}${isDrop&&sel?'<i>✓</i>':''}</button>`;
 }).join('')||'<span class="note">手札がありません</span>'}</div>`;
}
function sourceTag(){
 const c=q?.source;return c?`<b style="color:${color(c.k)}">${name(c)}　</b>`:'';
}
function playableBar(){
 const a=selected(),u=g.players[viewer];
 if(a){
  const opts=q.opts.filter(b=>b.c===a),both=opts.some(x=>x.d)&&opts.some(x=>!x.d);
  return `<div class="selected" style="${art(a.k)}"><div class="row"><button data-a="look-${a.k}-${a.v}" class="selname">${name(a)} ${icon('open',14)}</button>
  <span class="grow"></span>${both?option('face',choice.d,['表向き','裏向き']):'<small>'+(choice.d?'裏向き':'表向き')+'</small>'}${tool('cancel','選択を解除','close')}</div>
  <div class="explain">${choice.d?'能力を伏せて配置。置く列を選んでください。':brief(a)}</div></div>`;
 }
 const refill=q.opts.findIndex(a=>a.refresh),pass=q.opts.findIndex(a=>a.pass),skip=q.opts.findIndex(a=>a.skip),ready=q.opts.some(a=>a.pulse);
 const tip=q.kind==='extra'?sourceTag()+q.title:ready?'パルス使用可能':g.turn===1?'手札を1枚選んで配置':u.hand.length?'あなたの手番':'手札を補充しよう';
 const danger=cols.find(l=>g.ready(1-viewer,l)&&!g.players[1-viewer].pr[l].done);
 const hint=danger!==undefined?'次に相手が '+(danger+1)+' 列目を完成できます':g.turn<=3?'10点以上で相手を上回ろう':g.log[0]?g.log[0].msg:'';
 return `<div class="actionrow">
 <div class="tip">${tip}<small>${q.kind==='extra'?'追加の1枚を選択':hint}</small></div>
 ${skip>=0?button('opt-'+skip,'見送る'):''}${pass>=0?primary('opt-'+pass,'パス'):''}
 ${g.config.pulse&&q.kind==='play'?button('pulse',ready?'パルス':u.charge+'/3','pulse','button power '+(ready?'lit':'')):''}
 ${q.kind==='play'&&pass<0?`<button class="button supply" data-a="refill" ${refill<0?'disabled':''}>${icon('refresh',17)}補充</button>`:''}</div>`;
}
function choices(){
 if(!q)return '';
 const opts=q.opts,p=viewer;
 if(q.kind==='target')return opts.map((a,i)=>{
  if(a.skip)return button('opt-'+i,a.label);
  const hidden=a.p!==p&&a.c.d;
  return `<button class="option ${a.p===viewer?'own':'rival'}" data-a="opt-${i}">${card(a.c,hidden,true)}<span>${who(a.p)} ・ ${a.l+1}列<br>${a.c.d?'裏 ':''}${a.top?'一番上':(a.i+1)+'枚目'}</span></button>`;
 }).join('');
 if(q.kind==='order')return opts.map((a,i)=>{
  const b=g.players[a.target],t=a.row,order=t.length===2?cols.map(x=>t.includes(x)?t[1-t.indexOf(x)]:x):t;
  const head=t.length===2?(t[0]+1)+'列 ⇄ '+(t[1]+1)+'列':'配置 '+(i+1);
  return `<button class="option combo" data-a="opt-${i}">${head}<span>${order.map(x=>`<b style="color:${color(b.pr[x].k)}">${a.stacks?g.total(a.target,x):b.pr[x].k}</b>`).join(' ')}</span></button>`;
 }).join('');
 if(q.kind==='reveal'||q.kind==='select'){
  return (q.cards||opts.map(o=>o.c)).map((c,i)=>`<button class="option" data-a="${q.kind==='select'?'opt-'+i:'look-'+c.k+'-'+c.v}">${card(c,false,true)}</button>`).join('');
 }
 return opts.map((a,i)=>button('opt-'+i,a.label||'第 '+(a.l+1)+' 列','','button'+(!a.skip&&i===0&&q.kind==='menu'?' primary':''))).join('');
}
function controls(e){
 if(g.winner!==null)return '<div class="actionrow">対戦終了</div>';
 if(!q){
  const t=g.log[0];
  return `<div class="actionrow"><div class="tip">${e?.kind==='turn'?player(g.player)+'の手番':!e&&mode==='online'?'相手の選択を待っています':t?player(t.p)+'　'+t.msg:'対戦開始'}<small>${g.source?text(g.source)[g.source.ch]||'':g.player!==viewer?'相手が考えています':'効果を処理中'}</small></div></div>${hand()}`;
 }
 if(canPlay())return playableBar()+hand();
 if(q.kind==='discard'){
  const n=choice?.length||0;
  return `<div class="actionrow"><div class="tip">${sourceTag()}${q.title}<small>${q.min===q.max?q.min:q.min+'〜'+q.max}枚を選択</small></div>
  <button data-a="dropconfirm" class="button primary" ${n<q.min?'disabled':''}>${n?n+'枚捨てる':q.min?'選択中':'見送る'}</button></div>${hand()}`;
 }
 return `<div class="actionrow"><div class="tip">${sourceTag()}${q.title}<small>${q.hint||(q.source?text(q.source)[q.source.ch]:'')}</small></div>${q.kind==='reveal'?primary('opt-0','確認','check'):''}</div>
 <div class="choices ${q.kind}">${choices()}</div>`;
}
function side(){
 const c=selected()||q?.source;
 let details=c?`<div class="summary" style="${art(c.k)}"><div class="row">${card(c)}<div><b>${name(c)}</b><div class="note">${title(c.k)}</div></div></div>${ability(c)}</div>`:
 '<p class="note">10点以上、かつ相手を上回って次の自分の手番を迎えると、1列をコンパイル。3属性すべてを先に完成させよう。</p>';
 return `<aside class="intel"><div class="subhead">${c?'カード詳細':'勝利条件'}</div>${details}<div class="subhead">直近の手</div>${logList(6)}</aside>`;
}
function board(e=null){
 if(!g||viewer<0)return;
 const scroll=$('.hand')?.scrollLeft||0;
 app.innerHTML=`<section class="arena">
 <header class="arena-top">${tool('pause','メニュー','pause')}<div class="matchlogo">${logo}</div>
 <div class="turncount"><small>TURN</small> ${pad(g.turn)}</div>
 <span class="mode-label">${g.config.label}${multi()?'':'　/　'+levels[g.config.level]}</span>
 <span class="grow"></span>${tool('log','対戦履歴','log')}${tool('guide','遊び方','help')}${audioBtn()}</header>
 <div class="arena-body"><div class="desk">
 ${statsBar(1-viewer)}
 <div class="field">${cols.map(l=>`<div class="lane">${cell(1-viewer,l)}<div class="gutter"><span>0${l+1}</span></div>${cell(viewer,l)}</div>`).join('')}</div>
 ${statsBar(viewer)}
 <div class="dock">${controls(e)}</div></div>${side()}</div>
 </section>`;
 const strip=$('.hand');if(strip)strip.scrollLeft=scroll;
}

function inspectLane(p,l){
 const a=g.players[p],st=[...a.lanes[l]].reverse();
 const content=`<p>${a.pr[l].k} ${a.pr[l].done?'・完成済み':''}　合計 <b>${g.total(p,l)}</b> 点　/　${st.length} 枚</p>`+
 st.map((c,i)=>c.d&&p!==viewer?`<div class="entry">${card(c,true)}<b>裏向き　${g.val(c)}点</b></div>`:
 `<div class="subhead">${i?'下から '+(st.length-i)+' 枚目':'一番上'} ${c.d?'　裏向き・'+g.val(c)+'点':''}</div>${entry(c,false)}`).join('')+
 (!st.length?'<p>この位置に札はありません。</p>':'');
 show(who(p)+'の '+(l+1)+' 列目',content,'lane');
}
function mainSelect(id,force=false){
 if(!canPlay())return;
 const options=q.opts.filter(o=>o.c?.id===id);
 if(!options.length)return;
 choice=choice?.id===id&&!force?null:{id,d:!options.some(o=>!o.d)};
 board();
}
function battleClick(a,b,v){
 if(!g)return;
 const p=+b,l=+v;
 switch(a){
  case 'accept':viewer=p;close();board();return;
  case 'pause':return pauseMenu();
  case 'restart':return begin({config:{...g.config,seed:mode==='daily'?g.config.seed:seed(),first:mode==='local'?1-g.config.first:0},answers:[]});
  case 'log':show('対戦履歴',logList(160));return;
  case 'bin':show(player(p)+'の捨て札',[...g.players[p].bin].reverse().map(c=>entry(c,false)).join('')||'<p>まだ捨て札がありません。</p>');return;
  case 'look':show(name({k:b,v:l}),entry({k:b,v:l},false));return;
  case 'cell':{
   const opts=optionsFor(p,l);
   if(opts.length===1)return commit(q.opts.indexOf(opts[0]));
   if(opts.length>1)return show('対象を選択',opts.map(o=>button('opt-'+q.opts.indexOf(o),(o.i+1)+' 枚目　'+(o.c.d&&p!==viewer?'裏向き':name(o.c))+(o.top?' ・ 一番上':''))).join(''));
   if(choice&&canPlay())return notify('光っている位置を選んでください');
   return inspectLane(p,l);
  }
  case 'choosecard':return mainSelect(b);
  case 'dropcard':
   if(q?.kind!=='discard')return;
   if(!choice)choice=[];
   if(choice.includes(p))choice=choice.filter(i=>i!==p);
   else if(choice.length<q.max)choice.push(p);else if(q.max===1)choice=[p];else notify(q.max+'枚まで選べます');
   return board();
  case 'dropconfirm':return commit(choice||[]);
  case 'opt':return commit(p);
  case 'pulse':{
   const opts=q?.opts.filter(a=>a.pulse)||[];
   show('パルス　'+g.players[viewer].charge+' / 3',`<p>手札を通常プレイすると1つ充電。3つ使い切って、行動前に追加効果を発動できます。発動後も通常の行動ができます。</p>`+
    (opts.map(o=>primary('opt-'+q.opts.indexOf(o),o.pulse==='shift'?'一番上の裏札を1枚移動':'追加で1枚ドロー','pulse')).join('')||'<p>充電が完了し、対象があるときに発動できます。</p>'));
   return;
  }
  case 'refill':if(q)return commit(q.opts.findIndex(a=>a.refresh));return;
  case 'cancel':choice=null;return board();
  case 'face':if(choice&&canPlay()){choice.d=!!p;board()}return;
  case 'result':return result();
  case 'review':close();board();$('.dock').innerHTML=primary('result','リザルトへ')+button('log','対戦履歴','log');return;
 }
}
function pauseMenu(){
 if(g.winner!=null)return result();
 show('対戦メニュー',`<p>${g.config.label}　/　TURN ${g.turn}<br>パルス ${g.config.pulse?'あり':'なし'}　・　CONTROL ${g.config.control?'あり':'なし'}</p>${primary('close','対戦に戻る','quick')}${button('settings','設定','settings')}${button('guide','遊び方','help')}${mode==='online'?button('leave','対戦を終了','back'):button('home','中断してタイトルへ','back')+'<p>対戦はモード別に、この端末に保存します。</p>'}`,'pause');
}
function finish(){
 if(mode!=='online')save(slot(mode),null);
 const won=g.winner===0;
 if(!multi()&&g.winner>=0){
  if(won){
   stats.wins++;stats.run++;stats.best=Math.max(stats.best,stats.run);
   stats.clear=[...new Set([...stats.clear,...g.config.decks[0]])];
   if(mode==='daily'){stage.n++;if(stage.n===3)stats.days++;save('route',stage)}
  }else{stats.run=0;stats.losses++}
  save('stats',stats);
 }
 result();
}
function result(){
 const draw=g.winner<0,won=g.winner===viewer,r=mode==='daily',local=mode==='local';
 const label=draw?'DRAW':local?player(g.winner)+' WIN':won?'VICTORY':'DEFEAT';
 const k=g.players[draw?viewer:g.winner].pr.find(t=>t.done)?.k||'WATER';
 const cards=g.players[local&&!draw?g.winner:viewer].pr;
 show('対戦結果',`<div class="result ${won||local?'win':''}" style="${art(k)}"><small>TURN ${g.turn}　 /　 ${g.score(viewer)} — ${g.score(1-viewer)}</small><h2>${label}</h2><p>${draw?'手数上限で引き分け':player(g.winner)+'が3属性をコンパイル'}</p>
 <div class="row">${cards.map(i=>`<div class="tile ${i.done?'':'faded'}" style="${art(i.k)}"><i class="print"></i><span><b>${i.k}</b></span></div>`).join('')}</div></div>
 ${mode==='online'?'':r?primary('daily',stage.n===3?'完走した航路を見る':won?'次の海域へ':'再挑戦する','route'):primary('restart','同じデッキで再戦','refresh')}
 ${mode==='quick'?button('quick','別の組み合わせで対戦','random'):''}
 ${button('review','最後の盤面を見る','stack')}${button('home','タイトルへ','back')}`,'finish',false,true);
}
function click(act){
 const [a,b,v,f]=act.split('-');
 if(a==='close'){close();return}
 if(a==='audio'){pref.audio=!pref.audio;configFX(pref);save('options',pref);if(pref.audio)unlock();for(const el of all('[data-a="audio"]'))el.outerHTML=audioBtn();return}
 if(a.startsWith('set')&&a!=='settings'){const key=a.slice(3);pref[key]=['level','speed'].includes(key)?+b:!!+b;document.documentElement.classList.toggle('calm',!pref.motion);save('options',pref);configFX(pref);if(pref.audio)unlock();for(const el of all('[data-a="audio"]'))el.outerHTML=audioBtn();prefs();return}
 if(a.startsWith('cfg')){const key=a.slice(3);config[key]=+b;if(key==='deckset'||key==='method')picked=[[],[]];build();return}
 switch(a){
  case 'home':case 'exitnet':return home();
  case 'resume':return b?begin(loadSlot(b)):resume();
  case 'replace':return launch(b,true);
  case 'quick':return launch('quick');
  case 'versus':return versus();
  case 'network':return netMenu();
  case 'host':case 'join':return connect(a==='host');
  case 'copy':return navigator.clipboard?.writeText(friend.code).then(()=>notify('コピーしました'),()=>notify('合言葉を長押しで選択してください'));
  case 'leave':return show('オンライン対戦を終了しますか',button('home','接続を切って終了')+primary('close','対戦に戻る'));
  case 'custom':case 'local':return setup(a==='local');
  case 'launch':return launch(mode);
  case 'sail':return launch('daily');
  case 'daily':return route();
  case 'arc':archive=+b;return library();
  case 'library':return library();
  case 'stats':return history();
  case 'settings':return prefs();
  case 'guide':return guide();
  case 'book':return book(b);
  case 'demo':return preview({k:b,v:+v},f);
  case 'choose':return select(b);
  case 'clear':picked=[[],[]];return build();
  case 'random':{
   picked=[[],[]];const a=shuffle(poolLeft(),Math.random);
   picked=[a.slice(0,3),mode==='local'||config.method?a.slice(3,6):[]];return build();
  }
  default:return battleClick(a,b,v,f);
 }
}
const locked=()=>['pass','connecting','lost','finish'].includes(modal);
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-a]');
 if(!el){if(e.target===layer&&!locked())close();return}
 unlock();sound('tap');click(el.dataset.a);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if($('.cinema'))return $('.cinema').click();
  if(modal){if(!locked())close();return}
  if(page!=='match')return home();
  if(choice){choice=null;return board()}
  pauseMenu();
 }
});
let drag=null,ignoreTap=0;
document.addEventListener('pointerdown',e=>{
 const el=e.target.closest('[data-a^="choosecard-"]');
 if(!el||!canPlay()||!e.isPrimary||e.button!==0)return;
 drag={el,id:el.dataset.a.split('-')[1],x:e.clientX,y:e.clientY,ptr:e.pointerId,content:el.innerHTML,width:el.offsetWidth};
});
document.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.ptr)return;
 const {x,y,id}=drag;
 if(!drag.ghost){
  if(Math.hypot(e.clientX-x,e.clientY-y)<10)return;
  if(e.pointerType==='touch'&&Math.abs(e.clientX-x)>Math.abs(e.clientY-y)&&drag.el.closest('.many')){drag=null;return}
  const ghost=document.createElement('div');ghost.innerHTML=drag.content;ghost.className='drag';ghost.style.width=drag.width+'px';document.body.appendChild(ghost);drag.ghost=ghost;
  if(choice?.id!==id)mainSelect(id,true);
 }
 drag.ghost.style.transform=`translate(${e.clientX-drag.width*.5}px,${e.clientY-drag.width}px) scale(1.15) rotate(5deg)`;
 const spot=document.elementFromPoint(e.clientX,e.clientY);
 $('.over')?.classList.remove('over');
 drag.target=spot?.closest('.cell.valid')||spot?.closest('.lane')?.querySelector('.valid');
 drag.target?.classList.add('over');
});
function dropDrag(e){
 if(!drag||drag.ptr!==e.pointerId)return;
 const d=drag;drag=null;if(!d.ghost)return;
 d.ghost.remove();d.target?.classList.remove('over');ignoreTap=performance.now()+280;
 if(e.type==='pointerup'&&d.target&&d.target.isConnected)click(d.target.dataset.a);
}
document.addEventListener('pointerup',dropDrag);
document.addEventListener('pointercancel',dropDrag);
document.addEventListener('click',e=>{if(performance.now()<ignoreTap)e.stopImmediatePropagation()},true);

import {Link,newCode,parseCode} from './link.js';
let friend=null;
function versus(){
 show('ふたりで対戦','<p>1台を交代で遊ぶか、2台の端末を合言葉で接続します。</p>'+primary('local','1台で交代プレイ','two')+button('network','オンライン対戦','route'),'versus');
}
function netMenu(){
 show('オンライン対戦',`<p>友達と1対1の通信対戦。お互いの属性はランダムに決まり、パルスありで戦います。</p>${primary('host','部屋を作る','route')}
 <div class="subhead">合言葉で参加</div><div class="row"><input id="secret" aria-label="合言葉" maxlength="16" placeholder="合言葉 10文字" autocomplete="off" autocapitalize="characters">${button('join','参加','quick')}</div>
 <p class="net-note">接続にはPeerJSを利用します。両端末で同じ対戦データを処理する友達向けのモードです。合言葉は対戦相手だけに教えてください。通信中の再読み込み・中断はできません。</p>`,'network')
}
function connect(creator){
 const pin=creator?newCode():parseCode($('#secret').value);
 if(!pin){notify('合言葉の10文字を確認してください');return}
 show('オンライン対戦','<p>接続しています……</p>'+button('exitnet','キャンセル'),'connecting',false,true);
 const link=new Link(creator,pin,s=>{
  if(link!==friend)return;
  const a=shuffle([...keys],stream(s+4));
  begin({config:{seed:s,mode:'online',label:'オンライン',version:2,level:1,pulse:true,control:false,first:s%2,decks:[a.slice(0,3),a.slice(3,6)]},answers:[]});
 },reason=>{
  if(friend!==link)return;
  if(g?.winner!=null)return;
  ++epoch;q=null;
  const title=reason==='lost'?'接続が切れました':'接続できませんでした';
  show(title,'<p>両方の端末でゲームを開き、合言葉と通信状態を確認してください。ネットワークによっては直接接続できない場合があります。</p>'+primary('home','タイトルへ','back'),'lost',false,true);
 });
 friend=link;link.connect(()=>{
  if(friend!==link)return;
  show('友達の参加を待っています',`<p>相手にこの合言葉を伝えてください。</p><div class="roomword">${pin.slice(0,5)} ${pin.slice(5)}</div>${primary('copy','合言葉をコピー','stack')}${button('exitnet','キャンセル')}`,'connecting',false,true);
 });
}

configFX(pref);home();
