'use strict';
/* ワーリング・ウィッチクラフト — playing with friends, everybody on their own phone. The room and the lobby, and the page's side of a
   game that runs in the browser of the person who opened the room (room.js has the game, net.js the line). Everybody decides at the
   same time; this page shows what the room sends with the same movements as a game on one device. */
let N=null;                                      // the room this device is in
const PROTO=3,alias=new URLSearchParams(location.search).get('as')||'',roomKey='playroom.ww.room'+alias,cidKey='playroom.ww.cid'+alias,ownKey='playroom.ww.owner'+alias;
const myCid=()=>{let c='';try{c=localStorage.getItem(cidKey)||''}catch{}if(!/^[A-Z0-9]{20}$/.test(c)){c=WWNET.token(20);try{localStorage.setItem(cidKey,c)}catch{}}return c};
const mine=()=>!!N&&!N.watching&&!N.half&&N.todo.includes(N.me); // is the room waiting for this person?
const nap=ms=>new Promise(r=>setTimeout(r,ms));
const lately=()=>{try{const o=JSON.parse(localStorage.getItem(roomKey));return o&&Date.now()-o.t<3*36e5?o:null}catch{return null}};
const remember=o=>{try{if(o)localStorage.setItem(roomKey,JSON.stringify({...o,t:Date.now()}));else localStorage.removeItem(roomKey);return true}catch{return false}};
const address=code=>location.origin+location.pathname+(code?'?room='+code:'');
const sameTab=v=>{try{if(v===undefined)return sessionStorage.getItem('ww.online');if(v)sessionStorage.setItem('ww.online',v);else sessionStorage.removeItem('ww.online')}catch{}return null};

/* ------------------------------------------------------------------ the way in: a name, then a new room or a friend's */
function friendDisplay(){
 return `<div class="field"><b>キャラ表示</b><div class="seg">${['なし','あり'].map((label,i)=>btn('friendcast:'+i,label,+casting()===i?'sel':'')).join('')}</div></div>`
}
function friendsBody(){ // the second page of the title screen
 const inv=N===null&&invited(),old=lately(),prefer=new URLSearchParams(location.search).has('watch');
 return `<div class="people"><div class="person c${cfg.who[0]%5}">${btn('cast:0',CAST.tag(cfg.who[0])+'<small>変える</small>')}<input data-name="0" id="myname" maxlength="8" autocomplete="off" enterkeyhint="done" aria-label="あなたの名前" placeholder="あなたの名前" value="${cfg.names[0]||''}"></div></div>
 ${friendDisplay()}
 ${inv?`<p class="lead">部屋 <b class="code">${inv}</b> に招待されています。</p>${btn('joinroom:'+inv,old?.code===inv&&!old.watching?'対戦に戻る':'対戦に参加',prefer?'full':'primary full')+btn('watchroom:'+inv,old?.code===inv&&old.watching?'観戦に戻る':'観戦する',prefer?'primary full':'full')}<div class="or">または</div>${btn('hostroom','自分で部屋をつくる','full')}`
 :`${old?btn('backroom','部屋 '+old.code+(old.watching?' の観戦に戻る　›':' に戻る　›'),'primary full'):''}${btn('hostroom','部屋をつくる　›',old?'full':'primary full')}<div class="or">友達の部屋に入る</div>
 <div class="joinrow"><input id="roomcode" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" aria-label="部屋コード" placeholder="部屋コード4文字">${btn('joinroom','参加')+btn('watchroom','観戦')}</div>`}
 ${poseField()}
 <p class="prompt" id="netsay">対戦は2〜5人。満席でも3人まで途中から観戦できます。</p>`
}
const invited=()=>WWNET.cleanCode(new URLSearchParams(location.search).get('room')).padEnd(4,' ').trim().length===4?WWNET.cleanCode(new URLSearchParams(location.search).get('room')):'';
const netSay=(t,bad)=>{const e=$('netsay');if(e){e.textContent=t;e.className='prompt'+(bad?' bad':'')}};
const netError=e=>({notfound:'その部屋が見つかりません。コードを確かめて、部屋をつくった人にゲームの画面を開いてもらってください。',full:'対戦は満員です。「観戦」から入れます。',watchfull:'観戦席は満員です（3人まで）。',taken:'部屋コードが重なりました。もう一度押してください。',started:'対戦中で空席がありません。「観戦」から入れます。',version:'アプリの版が違います。全員がページを読み直してから、もう一度入ってください。',closed:'部屋が閉じられました。',kicked:'部屋から外れました。'})[e&&e.code]||'つながりませんでした。電波のよい場所で、もう一度押してください。'+(e&&e.detail?'（'+e.detail+'）':'');
function named(){const v=clean(($('myname')||{}).value||cfg.names[0]);if(!v){netSay('先に、あなたの名前を入れてください。',true);if($('myname'))$('myname').focus();return ''}cfg.names[0]=v;keep();return v}
const pressed=(on,t)=>{document.querySelectorAll('.setup button').forEach(b=>{b.disabled=on});if(t)netSay(t)};

/* ------------------------------------------------------------------ the person who opens the room */
const unique=(t,used)=>{let x=t;for(let k=2;used.includes(x);k++)x=t.slice(0,7)+k;return x};
const freeWho=(want,used)=>CAST.order.includes(want)?want:CAST.order.find(k=>!used.includes(k))??0;
async function openRoom(){
 const name=named();if(!name)return;pressed(true,'部屋をつくっています…');let hub,code;
 for(let k=0;;k++){code=WWNET.makeCode();try{hub=await WWNET.host(code);break}catch(e){if(e&&e.code==='taken'&&k<4)continue;console.warn('room',e);pressed(false);return netSay(netError(e),true)}}
 begun({role:'host',code,hub,people:[{cid:myCid(),name,who:cfg.who[0],on:true}],n:Math.max(2,cfg.n),advanced:cfg.advanced,chain:!!cfg.chain,goal:cfg.goal,level:cfg.level});lobby()
}
function begun(o){ // common to both roles
 $('roommenu').hidden=false;
 N={watchers:new Map(),me:0,todo:[],on:[],queue:[],no:-1,step:-1,games:-1,state:'lobby',heard:Date.now(),asked:0,tries:0,...o};if(N.hub){N.hub.on('msg',heard);N.hub.on('leave',left_);N.hub.on('lost',lost_);N.hub.on('missed',missed);N.hub.on('dead',dead)}
 clearInterval(begun.t);begun.t=setInterval(watch,2000);sameTab(N.code);if(!alias)history.replaceState(null,'',address(N.role==='guest'?N.code:''));N.owner=N.role+N.code+':'+WWNET.token(8);try{localStorage.setItem(ownKey,N.owner)}catch{}awake()
}
function lobbyInfo(){return {k:'lobby',people:N.people.map(p=>({name:p.name,who:p.who,on:p.on})),n:N.n,advanced:N.advanced,chain:N.chain,goal:N.goal,level:N.level,field:'auto'}} // everybody chooses the place for their own screen; pages from before that still read the last entry
function spread(){ // everybody in the lobby sees the same list
 if(!N||N.role!=='host')return;if(N.state==='lobby'){N.people.forEach((p,i)=>{if(i)N.hub.send(p.cid,{...lobbyInfo(),you:i})});lobby();sendPublic()}saveRoom()
}
function saveRoom(){if(N&&N.role==='host')return remember({role:'host',code:N.code,people:N.people,n:N.n,advanced:N.advanced,chain:N.chain,goal:N.goal,level:N.level,state:N.state,room:N.room?N.room.save():null})}
// Only the owner of a live seat can change it. An appearance update never completes a turn.
function roomCharacter(cid,who,games){
 const room=N.room,game=room?.G;
 if(N.state!=='game'||!game||games!==room.games||game.phase==='result'||game.win?.length)return '試合が終了しました';
 const i=room.seats.findIndex(s=>s.cid===cid),person=N.people.find(p=>p.cid===cid);
 if(!cid||i<0||!person||room.absent(i)||!CAST.order.includes(who))return 'キャラを変更できませんでした';
 person.who=room.seats[i].who=game.ps[i].who=who;
 room.tell();
 return ''
}
function requestCharacter(who){
 if(N.role==='host'){
  const error=roomCharacter(N.people[0].cid,who,N.games);
  return error?notice(error):appliedCast(who)
 }
 if(!N.link||N.down)return notice('再接続してから選んでください');
 if(N.pendingCast)return notice('変更を確認しています');
 const n=N,request={k:'character',who,games:N.games};n.pendingCast=request;
 n.link.send(request);
 setTimeout(()=>{
  if(N!==n||n.pendingCast!==request)return;
  n.pendingCast=null;
  if(n.games===request.games&&n.state==='game')notice('変更を確認できません。部屋主も最新版で開いてください')
 },6500)
}
// Dedicated spectator connections receive only the public board, including after a rematch.
const watchingId=cid=>typeof cid==='string'&&cid.startsWith('watch:');
function sendPublic(cid){
 if(!N?.hub||(!cid&&!N.watchers.size))return;
 const m=N.state==='game'?{k:'public',view:N.room.spectate()}:
  {k:'public',view:{phase:'lobby',ps:N.people.map(p=>({name:p.name,who:p.who}))}};
 if(cid)N.hub.send(cid,m);else N.watchers.forEach((_,id)=>N.hub.send(id,m))
}
function spectatorMessage(cid,m){
 if(m.k==='bye')return left_(cid,true);
 if(m.k!=='hello')return;
 const name=clean(m.name)||'ゲスト';
 if(!N.watchers.has(cid))notice(name+'さんが観戦を始めました');
 N.watchers.set(cid,name);updateWatchers();sendPublic(cid)
}
function watchScreen(v){
 if(!N?.watching||!v)return;
 const first=!N.publicView,prev=N.publicView;
 if(prev?.games===v.games&&v.no<prev.no)return;
 WWReact.trackRedraws(N,v);
 N.state='watch';N.publicView=v;N.me=-1;N.todo=[];
 const lobby=v.phase==='lobby',result=v.phase==='result',s=v.series;
 const status=lobby?'対戦開始を待っています':result?v.win.join('・')+' の勝利！':
  ({witch:'魔女を選択中',pick:'レシピを選択中',brew:'調合中'}[v.phase]||'対戦中');
 const open=new Set([...document.querySelectorAll('.watch-grid details[open]')].map(e=>e.dataset.seat));
 const cards=v.ps.map((p,i)=>{
  const won=v.win?.includes(p.name),info=p.cpu?'CPU':p.away?'離席・CPU代行':lobby?'待合室':result?'終了':p.ready?'決定済み':'考え中';
  const recipes=p.cards?.map(c=>WWROOM.uncard(c))||[];
  return '<article class="paper watch-seat'+(won?' won':'')+'"><h3>'+
   (casting()?CAST.tag(p.who,won?'happy':'normal'):'')+'<span>'+clean(p.name)+'</span><strong>'+(lobby?'':p.score+' 点')+'</strong></h3>'+
   '<small>'+info+(s?'　'+s.wins[i]+'勝':'')+(lobby?'':'　→ '+clean(v.ps[(i+1)%v.ps.length].name)+'へ')+'</small>'+
   (p.stock?'<p><b>作業台</b>'+pieces(p.stock)+'</p><p><b>鍋</b>'+pieces(p.pot)+'</p>':'')+
   (recipes.length?'<details data-seat="'+i+'" '+(open.has(String(i))?'open':'')+'><summary>公開レシピ　'+recipes.length+'枚</summary>'+
    recipes.reverse().map(c=>'<p>'+short(c)+(c.used?' 使用済':'')+'</p>').join('')+'</details>':'')+'</article>'
 }).join('');
 main('<section class="watch-top"><div><small>観戦中　／　部屋 '+N.code+(lobby?'':'　'+(s?'第'+s.number+'戦　':'')+'第'+v.round+'ラウンド')+'</small><h2 aria-live="polite">'+status+'</h2></div>'+btn('leaveroom','観戦を終了')+'</section><div class="watch-grid">'+cards+'</div><p class="watch-note">自動更新中　・　手札と伏せたカードは表示されません。</p>',first);
 $('brand').textContent='観戦中';
 if(!prev||prev.games!==v.games||lobby){WWCutins.clear();return}
 if(v.no===prev.no)return;
 const poured=v.round===prev.round+1||result&&prev.phase!=='result'&&prev.round===v.round;
 const gains=WWCutins.forcedSince(v.ps,v.round===prev.round?prev.ps:null);
 WWCutins.show(v.ps,gains.map((n,i)=>n+(poured?v.ps[i].pourGain||0:0)))
}
function updateWatchers(){
 const e=$('roomwatchers');
 if(e&&N?.role==='host')e.textContent='観戦中　'+(Array.from(N.watchers.values()).join('、')||'なし')
}
function roomMenu(){
 if(!N)return;
 const host=N.role==='host',watch=N.watching;
 const people=host?'<p id="roomwatchers"></p>':'';
 modal('<h2>部屋 <span class="code">'+N.code+'</span></h2>'+people+
  (host?btn('invite','招待リンクを送る','primary full')+btn('watchinvite','観戦リンクを送る','full')+
  btn('pauseask','部屋を一時中断して出る','full'):'')+
  btn('leaveroom',host?'部屋を閉じる':watch?'観戦を終了':'部屋を出る','full')+btn('close','もどる','full'));updateWatchers()
}
function pauseRoom(){
 if(N?.role!=='host')return;
 if(!saveRoom())return notice('保存できませんでした。部屋は開いたままです');
 const n=N;
 for(const id of [...n.people.slice(1).map(p=>p.cid),...n.watchers.keys()])n.hub.send(id,{k:'paused'});
 n.hub.quiet();forgetRoom(true);cfg.mode=1;home();netSay('部屋を中断しました。「戻る」で再開できます。')
}
function heard(cid,m){ // something from a guest
 if(!N||N.role!=='host')return;const back=(why,end)=>{N.hub.send(cid,{k:'no',why});if(end){const hub=N.hub;setTimeout(()=>hub.drop(cid),900)}};
 if(watchingId(cid))return spectatorMessage(cid,m);
 if(cid===N.people[0].cid)return;
 if(m.k==='reaction')return WWReact.host(cid,m);
 if(m.k==='character'){
  const error=roomCharacter(cid,m.who,m.games);
  return N.hub.send(cid,{k:'characterResult',who:m.who,games:m.games,error})
 }
 if(m.k==='bye')return left_(cid,true);
 if(m.k==='hello'&&m.v!==PROTO)return back('version',true);
 if(m.k==='book'||m.k==='hello'&&m.book)books(cid,m);if(m.k==='book')return;
 const i=N.people.findIndex(p=>p.cid===cid);
 if(N.state==='lobby'){
  if(m.k==='hello'){
   const name=clean(m.name)||'ゲスト';
   if(i<0){if(N.people.length>4){const k=N.people.findIndex((p,j)=>j&&!p.on);if(k<0)return back('full',true);N.people.splice(k,1)}const p={cid,name:unique(name,N.people.map(p=>p.name)),who:freeWho(m.who,N.people.map(p=>p.who)),on:true};N.people.push(p);N.n=Math.max(N.n,N.people.length);notice(p.name+'さんが入りました');cue('knock')}
   else{const p=N.people[i],nm=unique(name,N.people.filter(q=>q!==p).map(q=>q.name));if(p.on&&p.name===nm)return N.hub.send(cid,{...lobbyInfo(),you:i});if(!p.on)notice(nm+'さんが戻りました');p.on=true;p.name=nm}
   return spread()
  }
  if(m.k==='me'&&i>0){
   if(CAST.order.includes(m.who))N.people[i].who=m.who;
   return spread()
  }
  return
 }
 let s=N.room.seats.findIndex(x=>x.cid===cid);
 if(s<0){ // An absent person's seat stays reserved for that device. Only a CPU seat is open.
  if(m.k!=='hello')return;const name=clean(m.name)||'ゲスト';s=N.room.seats.findIndex(x=>x.cpu);if(s<0||N.room.G.phase==='result')return back('started',true);
  const nm=unique(name,N.room.seats.filter((_,j)=>j!==s).map(x=>x.name));N.people=N.people.filter(p=>p.cid!==N.room.seats[s].cid);N.people.push({cid,name:nm,who:N.room.seats[s].who,on:true});notice(nm+'さんが入りました');N.room.seat(s,{name:nm,cid})
 }else if(N.room.seats[s].away){if(m.k!=='hello')return;notice(N.room.seats[s].name+'さんが戻りました');N.room.away(s,false)}
 const p=N.people.find(p=>p.cid===cid);if(p)p.on=true;
 if(m.k==='act'&&N.room.act(s,m.step,m.a))return;
 if(m.k==='act'||m.have!==N.room.no)N.hub.send(cid,{k:'view',v:N.room.view(s),again:m.k==='act'&&m.step===N.room.step&&N.room.todo.includes(s)})
}
/* The ranking: a guest's hello says in short what that phone knows of the games of us two. If my records say something else, it gets mine,
   and answers with what I lack (see ranking.js) */
function books(cid,m){
 const l=N.state==='game'?N.room.seats:N.people,name=c=>(l.find(x=>x.cid===c)||{}).name,a=name(N.people[0].cid),b=name(cid);if(!a||!b)return;
 if(m.k==='book')return WWRank.merge(m.list,a,b);
 const seen=N.books||(N.books={}),x=seen[cid]||(seen[cid]={n:0});if(WWRank.digest(a,b)===m.book){delete seen[cid];return}
 if(x.last!==m.book){x.last=m.book;return} // perhaps a game has just ended and this hello left before: wait for the next one
 if(x.n++<3)N.hub.send(cid,{k:'book',list:WWRank.all(a,b)})
}
function left_(cid,forGood){
 if(watchingId(cid)){N?.watchers.delete(cid);updateWatchers();return}
 if(!N||N.role!=='host')return;const p=N.people.find(p=>p.cid===cid);if(!p||p.cid===N.people[0].cid)return;p.on=false;
 if(N.state==='lobby'){if(forGood){N.people=N.people.filter(q=>q!==p);notice(p.name+'さんが出ました')}return spread()}
 const s=N.room.seats.findIndex(x=>x.cid===cid);if(s<0||N.room.seats[s].away)return;notice(p.name+(forGood?'さんが退出しました。':'さんの接続が切れました。')+'CPUが代わります');N.room.away(s,true)
}
/* this phone slept too long and the line had to be opened again: that person will be back in a moment */
function lost_(cid){if(!N)return;if(watchingId(cid))return left_(cid);if(N.state==='lobby'){const p=N.people.find(p=>p.cid===cid);if(p){p.on=false;spread()}}else N.wait=Date.now()+45000}
/* the letters of this room can no longer be used: go on under new ones */
function dead(){if(!N||N.role!=='host')return;saveRoom();N.hub.quiet();$('roommenu').hidden=true;N=null;clearInterval(begun.t);const o=lately();cfg.mode=1;home();if(o)reopen(o)}
/* a message did not get through: send what counts now */
function missed(cid){
 if(watchingId(cid))return sendPublic(cid);
 if(!N)return;if(N.state==='lobby'){const i=N.people.findIndex(p=>p.cid===cid);if(i>0)N.hub.send(cid,{...lobbyInfo(),you:i});return}
 const s=N.room.seats.findIndex(x=>x.cid===cid);if(s>=0)N.hub.send(cid,{k:'view',v:N.room.view(s)})
}
function startRoom(){ // from the lobby into a game
 if(!N||N.role!=='host')return;N.people=N.people.filter((p,i)=>!i||p.on);const seats=N.people.map(p=>({name:p.name,who:p.who,cid:p.cid}));
 for(let k=1;seats.length<N.n;k++)seats.push({name:unique('CPU '+k,seats.map(s=>s.name)),who:freeWho(-1,seats.map(s=>s.who)),cpu:true});
 N.state='game';N.room=newRoom({seats,advanced:N.advanced,bench:!N.chain,goal:N.goal,level:N.level});N.room.start()
}
const newRoom=o=>new WWROOM.Room({...o,host:myCid(),field:()=>takePlace(),ahead:()=>nextPlace(),ask,doArcana:AI.doArcana,doBrew:AI.doBrew,changed:roomChanged});
function roomChanged(room){ // the game went on: everybody gets their own view of it
 if(!N||N.role!=='host'||N.room!==room)return;const me=N.people[0].cid;room.seats.forEach((s,i)=>{if(!s.cid)return;if(s.cid===me)receive(room.view(i));else if(!s.away)N.hub.send(s.cid,{k:'view',v:room.view(i)})});sendPublic();saveRoom()
}
async function reopen(o){ // the page of the person who opened the room was loaded again
 pressed(true,'部屋 '+o.code+' を開き直しています…');const t=run;let hub,code=o.code;
 for(let k=0;;k++){
  try{hub=await WWNET.host(code,code===o.code);break}
  catch(e){
   console.warn('room',e);if(t!==run||N)return;const taken=e&&e.code==='taken';pressed(false);
   if(k>7){sameTab('');return netSay(netError(e),true)}
   if(taken&&k)code=WWNET.makeCode();else netSay('つながりにくいようです。もう一度つないでいます…'); // the old letters are gone: the same game goes on under new ones
   await nap(taken?700:1200*(k+1));if(t!==run||N)return
  }
 }
 if(t!==run||N)return hub.quiet();
 begun({role:'host',code,hub,people:o.people,n:o.n,advanced:o.advanced,chain:!!o.chain,goal:WW.seriesGoal(o.goal),level:o.level,state:o.state});N.people.forEach((p,i)=>{if(i)p.on=false});
 if(o.state==='game'&&o.room){N.room=newRoom({saved:o.room});N.room.renew();N.wait=Date.now()+45000;receive(N.room.view(N.room.seats.findIndex(s=>s.cid===N.people[0].cid)))}else lobby();saveRoom();
 if(code!==o.code){while(N&&N.state==='game'&&!N.shown)await nap(100);if(N&&N.code===code)modal('<h2>部屋コードが <span class="code">'+code+'</span> に変わりました</h2><p>前のコードは時間切れで使えなくなっていました。新しいリンクを送ると、友達は同じ席に戻れます。</p><div class="actions">'+btn('invite','招待リンクを送る　›','primary')+'</div>')}
}

/* ------------------------------------------------------------------ the others */
async function enterRoom(code,watching=false){
 code=WWNET.cleanCode(code||($('roomcode')||{}).value);const name=watching?clean($('myname')?.value||cfg.names[0])||'ゲスト':named();if(!name)return;
 if(code.length!==4){netSay('部屋コードは4文字です。',true);if($('roomcode'))$('roomcode').focus();return}
 pressed(true,'部屋 '+code+' に入っています…');const t=run,no=enterRoom.no=(enterRoom.no||0)+1,stale=()=>t!==run||N||no!==enterRoom.no;let l;
 for(let k=0,bad=0;;k++){
  try{l=await WWNET.join(code,watching);break}
  catch(e){ // whoever opened the room may be in another app right now: keep trying for a while. The buttons work meanwhile.
   const why=e&&e.code;if(why!=='notfound')console.warn('join',e);if(stale())return;pressed(false);
   if(why==='notfound'&&k<60)netSay('部屋 '+code+' を探しています。コードが合っていれば、部屋をつくった人がゲームの画面を開いたときに自動で入ります。');
   else if((!why||why==='net')&&bad++<5)netSay('つながりにくいようです。もう一度つないでいます…');
   else return netSay(netError(e),true);
   await nap(why==='notfound'?3500:1200*bad);if(stale())return}
 }
 if(stale()){l.close();return}
 begun({role:'guest',code,people:[],watching,watchName:name});remember({role:'guest',code,watching});bindLink(l);hello();main('<div class="pass paper"><h2>部屋 '+code+'</h2><p>つながりました。返事を待っています…</p>'+btn('leaveroom','やめる')+'</div>',true)
}
function bindLink(l){N.link=l;N.down=false;l.on('msg',m=>{if(N&&N.link===l)news(m)});l.on('close',()=>{if(N&&N.link===l)N.down=true})}
function hello(){if(!N||!N.link)return;const q=pair();N.asked=Date.now();N.link.send({k:'hello',cid:myCid(),name:N.watching?N.watchName:cfg.names[0],who:cfg.who[0],v:PROTO,have:N.no,...(q&&{book:WWRank.digest(...q)})})}
/* the names of whoever runs the room and of myself, once I know them */
function pair(){if(N.watching)return null;const l=N.state==='lobby'?N.people:N.shown&&g?g.ps:[],b=N.state==='lobby'?0:N.boss||0;return N.me!==b&&l[b]&&l[N.me]?[l[b].name,l[N.me].name]:null}
function news(m){ // something from the person who opened the room
 N.heard=Date.now();N.tries=0;if(m.k==='who')return hello(); // the room was opened again and asks who is there
 if(m.k==='paused'){const l=N.link;forgetRoom(true);if(l)WWNET.quiet(l);cfg.mode=1;home();return netSay('部屋主が一時中断しました。再開後に「戻る」を押してください。')}
 if(m.k==='reactionEvent'||m.k==='reactionSync')return WWReact.receive(m);
 if(N.watching&&m.k!=='no')return m.k==='public'?watchScreen(m.view):undefined;
 if(m.k==='characterResult'){
  const req=N.pendingCast;
  if(!req||req.games!==m.games||req.who!==m.who)return;
  N.pendingCast=null;
  if(N.state==='game'&&N.games===m.games&&!g?.win?.length){
   if(m.error)notice(m.error);else appliedCast(m.who)
  }
  return
 }
 if(m.k==='lobby'){
  N.pendingCast=null;
  if(m.people[m.you]?.who!==(N.requestedWho??cfg.who[0])&&(!N.people.length||N.requestedWho!=null))
   notice('キャラが反映されない場合は、部屋主も最新版を開いてください');
  N.requestedWho=null;
  N.state='lobby';N.me=m.you;Object.assign(N,{people:m.people,n:m.n,advanced:m.advanced,chain:m.chain,goal:WW.seriesGoal(m.goal),level:m.level,no:-1,step:-1,queue:[],shown:false,sent:null,half:null});remember({role:'guest',code:N.code});return lobby()}
 if(m.k==='view'){if(N.state!=='game'){N.state='game';remember({role:'guest',code:N.code})}if(m.again){N.sent=N.half=null;N.no=-1}return receive(m.v)}
 if(m.k==='book'){const q=pair(),lack=q?WWRank.merge(m.list,...q):[];if(lack.length)N.link.send({k:'book',list:lack});return}
 if(m.k==='no'){const why=m.why,l=N.link,code=N.code;if(why==='version'&&newer(code))return;forgetRoom();if(l)l.close();cfg.mode=1;home();if($('roomcode'))$('roomcode').value=code;return netSay(netError({code:why}),true)}
}
/* the room speaks a newer language than this page: load the page again, once, and go on into the room */
function newer(code){try{if(sessionStorage.getItem('ww.old')===code)return false;sessionStorage.setItem('ww.old',code)}catch{return false}if(N.link)WWNET.quiet(N.link);sameTab(code);fetch(location.pathname,{cache:'reload'}).catch(()=>{}).finally(()=>location.replace(address(code)));return true}
async function rejoin(){
 if(!N||N.joining)return;N.joining=true;const n=N;if(n.link){WWNET.quiet(n.link);n.link=null}
 try{const l=await WWNET.join(n.code,n.watching);if(N!==n){l.close();return}n.why='';bindLink(l);hello()}catch(e){n.why=e&&e.code;n.tries++;n.next=Date.now()+Math.min(9000,1500*n.tries)}finally{n.joining=false}
}
const lastWord=()=>{const l=N.link;if(l&&l.lastSeen>l.bound)N.heard=Math.max(N.heard,l.lastSeen);return N.heard}; // when the other side was last heard
const boss=()=>{const t=g&&N.shown?g.ps[N.boss||0].name:N.people[0]&&N.people[0].name;return t?t+'さん':'部屋をつくった人'};
/* every two seconds: is everybody still there, and did my decision arrive? */
function watch(){
 if(!N)return clearInterval(begun.t);const t=Date.now();
 if(N.role==='guest'){
  const l=N.link,silent=t-lastWord();
  online_(silent>70000&&N.why==='notfound'?'部屋 '+N.code+' は使えなくなりました。新しいリンクから入ってください。':silent>70000||!N.me&&silent>8000?boss()+'の画面が開くのを待っています…':silent>24000||N.down?'つなぎ直しています…':'');
  if(N.joining||t<(N.next||0))return;if(!l||N.down||silent>24000&&t-l.bound>12000)return rejoin();
  if(N.sent&&t-N.sent.t>5000)deliver();else if(N.half&&t-N.half.t>5000){if(N.half.a.back&&N.half.n>1){N.half=null;notice('戻せませんでした');render()}else askHalf(N.half.a,N.half.n+1)}else if(t-N.asked>15000)hello()
 }else{
  if(N.wait&&t>N.wait){N.wait=0;if(N.room)N.room.seats.forEach((s,i)=>{if(s.cid&&s.cid!==N.people[0].cid&&!N.hub.has(s.cid))N.room.away(i,true)})}
  if(N.state==='game'&&g&&!mine()&&N.todo.length&&!N.slow&&t-(N.since||t)>40000){N.slow=true;if(!busy&&look===null)render()}
 }
}
function online_(t){let e=$('linesay');if(!t){if(e)e.remove();return}if(!e){e=document.createElement('div');e.id='linesay';document.body.append(e)}e.textContent=t}
document.addEventListener('visibilitychange',()=>{if(document.hidden||!N)return;awake();if(N.role==='guest'){N.next=0;hello();const h=lastWord();setTimeout(()=>{if(N&&N.role==='guest'&&lastWord()===h)rejoin()},4500)}});
/* the same room opened in a second tab: the older one steps back */
addEventListener('storage',e=>{if(e.key!==ownKey||!N||!e.newValue||e.newValue===N.owner||e.newValue.split(':')[0]!==N.owner.split(':')[0])return;if(N.hub)N.hub.quiet();if(N.link)WWNET.quiet(N.link);N=null;clearInterval(begun.t);online_('');sameTab('');$('roommenu').hidden=true;home();netSay('この部屋は、別の画面で開き直されました。')});
let lamp=null;async function awake(){try{if(N&&navigator.wakeLock&&!document.hidden)lamp=await navigator.wakeLock.request('screen')}catch{}}

/* ------------------------------------------------------------------ the lobby */
function lobby(){
 if(N?.watching)return watchScreen(N.publicView);
 if(N?.role==='guest'&&!N.people.length)return;
 if(!N)return;N.redrawState={used:[],fresh:true};run++;g=null;busy=false;bulk=null;N.shown=false;stage(false);wantTable();const host=N.role==='host',here=N.people.length,cpus=Math.max(0,N.n-here);
 const seg=(a,vs,v)=>vs.map(([k,t,off])=>btn(a+':'+k,t,v===k?'sel':'',off)).join('');
 const page=`<div class="landing inroom"><div class="jacket"><img width="666" height="636" src="jacket.webp" alt="WHIRLING WITCHCRAFT"></div><section class="setup paper room"><small>友達と対戦</small><h1>部屋コード <span class="code">${N.code}</span></h1>
 ${host?btn('invite','招待リンクを送る　›','primary full')+btn('watchinvite','観戦リンクを送る','full')+'<p class="prompt">友達がリンクを開いて名前を入れると、ここに並びます。対戦が終わるまで、この画面を開いたままにしてください。</p>':'<p class="prompt">'+N.people[0].name+'さんが始めるのを待っています。</p>'}
 <div class="seats">${N.people.map((p,i)=>`<div class="seatrow c${p.who%5}">${casting()?btn('lobbyface:'+i,CAST.tag(p.who),'lobby-face').replace('data-a','aria-label="'+CAST.name(p.who)+'を選ぶ" data-a'):''}<b>${p.name}</b><span>${i===N.me?'あなた':!p.on?'接続待ち':i?'参加中':'部屋をつくった人'}</span>${i===N.me?btn('cast:0','キャラ変更','small'):host&&i?btn('kick:'+i,'×','small','').replace('data-a','aria-label="'+p.name+'さんを外す" data-a'):''}</div>`).join('')}${Array.from({length:cpus},(_,k)=>`<div class="seatrow empty"><b>空席</b><span>${host?'友達を待つか、CPUが入ります':'友達かCPU'}</span></div>`).join('')}</div>
 ${N.n>2?'<p class="prompt">席順はくじで決まり、一戦ごとに変わります。</p>':''}
 ${friendDisplay()}
 ${placeField(cfg.field)}
 ${host?goalField('roomgoal',N.goal):'<p class="prompt">対戦形式　'+(N.goal>1?N.goal+'勝先取':'1戦完結')+'</p>'}
 ${host?chainField('roomchain',N.chain)+'<p class="prompt note">'+chainNote(N.chain)+'</p>':'<p class="prompt">できた素材　'+(N.chain?'材料にも使う':'渡すだけ')+'。'+chainNote(N.chain)+'</p>'}
 ${host?`<div class="field"><b>全員の席数</b><div class="seg">${seg('roomn',[2,3,4,5].map(k=>[k,k,k<here]),N.n)}</div></div>
 <div class="field"><b>魔女カード</b><div class="seg">${seg('roomadv',[[0,'見習い'],[1,'上級']],+N.advanced)}</div></div>
 ${cpus?`<div class="field levels"><b>CPUの強さ</b><div class="seg">${seg('roomlevel',AI.LEVELS.slice(1).map((t,i)=>[i+1,t]),N.level)}</div></div>`:''}
 ${btn('startroom','対戦開始　›　'+here+'人'+(cpus?' ＋ CPU '+cpus+'人':''),'primary full')}`:''}
 ${btn('leaveroom',host?'部屋を閉じる':'部屋を出る','text')}</section></div>`;
 if(page!==lobby.page||!document.querySelector('.inroom')){lobby.page=page;main(page)}
}
async function invite(watch=false){
 const url=address(N.code)+'&v='+VER+(watch?'&watch=1':''),text=(watch?'ワーリング・ウィッチクラフトを観戦しよう！':'ワーリング・ウィッチクラフトで遊ぼう！')+' 部屋コード '+N.code;
 if(navigator.share)try{return await navigator.share({title:'ワーリング・ウィッチクラフト',text,url})}catch(e){if(e&&e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(text+'\n'+url);notice('招待リンクをコピーしました')}catch{modal('<h2>招待リンク</h2><p>長押しでコピーして、友達に送ってください。</p><p class="copy">'+url+'</p>')}
}
function forgetRoom(preserve=false){WWCutins.clear();const n=N;N=null;if(closing)closing();$('roommenu').hidden=true;closeDialog();if(!preserve)remember(null);sameTab('');online_('');clearInterval(begun.t);if(!alias)history.replaceState(null,'',address(''));try{lamp&&lamp.release()}catch{}lamp=null;return n}
function leaveRoom(){
 const n=forgetRoom(N?.role==='guest');if(!n)return home();
 if(n.role==='host'){n.watchers.forEach((_,cid)=>n.hub.send(cid,{k:'no',why:'closed'}));n.people.forEach((p,i)=>{if(i)n.hub.send(p.cid,{k:'no',why:'closed'})});setTimeout(()=>n.hub.close(),700)}else if(n.link)WWNET.part(n.link);
 cfg.mode=1;home()
}

/* ------------------------------------------------------------------ the game as this page sees it */
function receive(v){
 if(!N||v.games===N.games&&v.no<=N.no)return;
 WWReact.trackRedraws(N,v.g);WWReact.reconcile(v.g,v.me);N.no=v.no;const q=N.queue,l=q[q.length-1];if(l&&l.step===v.step&&l.games===v.games)q[q.length-1]=v;else q.push(v);follow()
}
async function follow(){
 if(!N||N.running)return;const n=N;n.running=true;
 try{while(N===n&&n.queue.length){const v=n.queue.shift();await showView(v)}}catch(e){console.error(e)}finally{n.running=false}
}
/* The room only knows the questions pick and brew. In which part of the question this person is, is this page's business. */
function within(G,me){
 const p=G.ps[me];if(G.phase==='pick'&&p.k===6&&p.forced<0)G.phase='force';if(G.phase==='brew'&&arcane(p))G.phase='arc';return G
}
/* the end of the round before, as the first view of the next one tells it, and as the last view of a game shows it */
function ended(v){
 const M=WWROOM.open(v),l=M.last;if(M.phase==='result')return M;
 M.round=l.round;M.ship=l.ship;M.phase='result';M.win=[];M.last=null;
 M.ps.forEach((p,i)=>{p.s=l.s[i];p.circle=l.circle[i];p.bonus=l.bonus[i];p.out=zero();p.pot=zero();p.picked=null;p.done=true;p.cards.forEach((c,j)=>{c.used=!!l.used[i][j]})});return M
}
/* the table right before the cauldrons were poured out */
function before(M){
 M=copy(M);const n=M.n;M.phase='brew';M.win=[];M.ps.forEach((p,i)=>{const x=M.ship[(i+n-1)%n];p.s=diff(p.s,diff(x.sent,x.overflow));p.pot=M.ship[i].sent.slice();p.out=zero();p.circle=diff(p.circle,M.ship[i].overflow);p.done=true});M.ship=null;return M
}
async function showView(v){
 const owner=N,G=WWROOM.open(v),me=v.me,old=N.shown?g:null,was=old&&old.phase,same=!!old&&N.step===v.step&&N.games===v.games;
 const who=G.ps[me].who,changed=same&&G.ps.some((p,i)=>p.who!==old.ps[i].who||p.name!==old.ps[i].name||p.cpu!==old.ps[i].cpu||v.on[i]!==N.on[i]);
 if(changed&&casting())CAST.all(G.ps.map(p=>p.who));
 WWRank.record(G,casting());
 if(N.sent&&(N.sent.step!==v.step||N.sent.games!==v.games||!v.todo.includes(me)))N.sent=null;
 if(N.half){const h=N.half.a,next=N.half.step!==v.step||N.half.games!==v.games;if(next&&h.back)notice('全員がそろったので、戻せませんでした');if(next||(h.back?v.todo.includes(me):h.redraw?G.ps[me].spent:G.ps[me].forced>=0))N.half=null}
 const todo=N.sent?v.todo.filter(i=>i!==me):v.todo;if(N.sent&&same){G.ps[me]={...old.ps[me],who}} // the room has not heard the own decision yet
 if(!same){bulk=pickup=null;if(old&&mine()&&!$('shroud').hidden&&!$('dialog').classList.contains('wide'))closeDialog()}
 while(busy){await nap(90);if(N!==owner)return}
 const r=run,gone=()=>r!==run||!N,set=()=>{N.step=v.step;N.games=v.games;N.me=me;N.boss=v.boss;N.todo=todo;N.on=v.on;
  if(changed&&!$('shroud').hidden&&$('dialog').querySelector('.match-cast'))castMenu(me,true);
  if(!same){N.since=Date.now();N.slow=false}};
 if(todo.includes(me)&&!N.half){
  within(G,me);const k=N.kept; // a finished turn that was taken back goes on where it was
  if(k&&k.step===v.step&&k.games===v.games&&same&&!mine()&&['arc','brew'].includes(G.phase)){G.ps[me]={...k.p,name:G.ps[me].name,who,cpu:false};G.phase='brew';undo=k.undo;N.kept=null}
 }
 if(old&&N.games===v.games&&G.round===old.round)WWCutins.force(G.ps,old.ps);
 if(same&&mine()&&todo.includes(me)){ // others went on while this person is still deciding: their part is new, the own part stays
  if(['dare','arc','brew','gift'].includes(was)||g.ps[me].random){G.ps[me]=g.ps[me];G.ps[me].who=who;G.phase=was}else if(G.ps[me].hand.map(c=>c.u).join()!==g.ps[me].hand.map(c=>c.u).join())sel=null;
  g=G;set();if(changed||$('shroud').hidden)render();else if(table)table.sync(snapshot());return
 }
 if(!same){sel=null;undo=[];pickup=raised=null;if(table)table.peek(null);if(todo.includes(me)||!old)look=null}
 if(!old||N.games!==v.games||G.round<old.round||G.round>old.round+1){
  if(closing)closing(); // a new game, or back after a while
  N.shown=false;if(loading){main('<div class="pass paper"><h2>卓を用意しています…</h2></div>',true);await loading;if(N!==owner)return}
  await goTo(placeFor(G.field,v.games));if(N!==owner)return;if(table)table.cast(casting());if(casting())CAST.all(G.ps.map(p=>p.who));run++;if(table&&old)table.reset();g=G;set();N.shown=true;closeDialog();stage(true);hint={instant:true};busy=false;return render(true)
 }
 /* the round is over: the cauldrons go round first */
 const over=was!=='result'&&(G.phase==='result'||G.last&&G.last.round===old.round&&G.round>old.round);
 if(over){
  const M=ended(v);N.todo=[];look=null;
  if(table&&!document.hidden){g=before(M);busy=true;pouring();await table.sync(snapshot(),{kind:'collect'});if(gone())return;await wait(200);if(gone())return}
  g=M;if(M.win.length)set();if(await ending(gone)||!N)return
 }
 const opening=!over&&WWROOM.DARK.includes(was)&&!WWROOM.DARK.includes(G.phase)&&G.round===old.round;
 if(table&&opening&&!document.hidden){ // first the new recipes, then what the quick ones have already done with them
  const M=WWROOM.open(v);M.phase='arc';M.win=[];M.ps.forEach((p,i)=>{const o=old.ps[i];p.s=o.s.slice();p.circle=o.circle.slice();p.out=zero();p.pot=zero();p.done=false;p.cards.forEach(c=>{c.used=false})});
  g=M;set();busy=true;table.setHand(null,{keep:M.ps[me].picked?keyOf(M.ps[me].picked,me):null});opened();cue('reveal');await table.sync(snapshot(),{kind:'reveal'});if(gone())return;await wait(450);if(gone())return;busy=false
 }
 if(over){cue('hands');WWCutins.force(G.ps)}
 if(!table&&!same)look=null;g=G;set();render(!same)
}
/* the decision of the person at this device is complete */
function decided(){
 const p=now(),s=g.phase,log=(p.log||[]).map(({m,...e})=>e);if(!mine())return;
 const a=s==='witch'?{k:p.k}:s==='pick'||s==='dare'?{u:p.picked.u,flip:!!p.picked.flip,random:!!p.random,log:p.random?log:[]}:{log,gift:p.gift===undefined?-1:p.gift};
 N.sent={step:N.step,games:N.games,a,t:Date.now()};N.todo=N.todo.filter(i=>i!==N.me);N.since=Date.now();N.slow=false;undo=[];sel=pickup=raised=null;g.phase=s==='dare'?'pick':s==='arc'||s==='gift'?'brew':s;p.gift=undefined;
 render(true);deliver()
}
function deliver(){
 const x=N&&N.sent;if(!x)return;x.t=Date.now();if(N.role==='host')setTimeout(()=>{if(N&&N.room){N.room.act(N.me,x.step,x.a);if(N&&N.sent===x)N.sent=null}},0);else if(N.link)N.link.send({k:'act',step:x.step,a:x.a})
}
/* a decision in two halves: the deck, and what the workbench can hold, are the room's business. The rest of the question comes after its answer */
function askHalf(a,n=0){
 N.half={step:N.step,games:N.games,a,n,t:Date.now()};render();if(N.role==='host')setTimeout(()=>N&&N.half&&N.room&&N.room.act(N.me,N.half.step,a),0);else N.link&&N.link.send({k:'act',step:N.half.step,a})
}
/* think again, see canBack() in witch.js: the room gives the decision back if somebody else is still deciding */
function askBack(){
 N.sent=null;sel=look=raised=null;cue('card');if(N.role!=='host')return askHalf({back:true});
 if(!N.room.act(N.me,N.step,{back:true}))render()
}
/* what the panel says while others are still deciding */
function waitBody(){
 if(N.half)return N.half.a.back?head('戻しています','部屋 '+N.code)+'<p>すぐに選び直せます。</p>':N.half.a.redraw?head('手札を引き直しています','部屋 '+N.code)+'<p>新しい4枚が届くのを待っています。</p>':head('素材を取っています','部屋 '+N.code)+'<p>すぐにレシピを選べます。</p>';
 const s=g.phase,names=N.todo.filter(i=>i!==N.me),c=s==='pick'&&g.ps[N.me].picked;
 const t={witch:'魔女を決めました',pick:'レシピを伏せました',brew:nick(right())+'に渡す準備ができました'}[s]||'結果を待っています';
 const slow=N.role==='host'&&N.slow&&names.length>0,back=canBack()?btn('back',s==='pick'?'手札に戻す':s==='witch'?'選び直す':'調合をやり直す'):'';
 return head(t,'部屋 '+N.code)+(c?table?laidRow(c):'<div class="faces">'+recipe(c,'','伏せたカード')+'</div>':'')+`<div class="wait"><p>待っています：${names.map(i=>'<b>'+g.ps[i].name+'</b>'+(N.on[i]===1?'（切断中）':'')).join('、')||'部屋の返事'}</p>${slow?'':back}</div>${c&&g.ps[N.me].random?'<p class="tip">ランダムに出したカードは、手札に戻せません。</p>':''}${slow?'<div class="actions">'+back+btn('standin','待たずにCPUに任せる')+'</div>':''}`
}
function standIn(){N.slow=false;N.since=Date.now();const step=N.room.step;N.todo.filter(i=>i!==N.me).forEach(i=>{if(N.room.step===step)N.room.away(i,true)})}

/* ------------------------------------------------------------------ buttons. true = dealt with here */
const DECIDE=['witch','force','choose','unpick','turn','askredraw','redraw','risk','random','pick','extra','arc','endArc','skipArc','use','kind','src','make','star','fill','mix','drop','shut','scholar','bulk','undo','finish','send','gift'];
function onlineDo(a,x,j,t){
 if(a==='hostroom'){if(lately()?.role==='host')confirmBox('別の部屋を作りますか','中断した部屋は再開できなくなります。','newhost','作成');else openRoom();return true}
 if(a==='newhost'){closeDialog();openRoom();return true}
 if(a==='joinroom'||a==='watchroom'){
  const old=lately(),code=WWNET.cleanCode(x||$('roomcode')?.value);
  if(old?.role==='host'&&old.code===code)reopen(old);
  else if(old?.role==='host'&&code.length===4)confirmBox('別の部屋に入りますか','中断した部屋は再開できなくなります。',(a==='watchroom'?'newwatch:':'newjoin:')+code,'入る');
  else enterRoom(x,a==='watchroom');return true
 }
 if(a==='newwatch'||a==='newjoin'){closeDialog();enterRoom(x,a==='newwatch');return true}
 if(a==='backroom'){const o=lately();if(!o){home();return true}if(o.role==='host')reopen(o);else enterRoom(o.code,o.watching);return true}
 if(!N)return false;
 if(a==='roommenu'){roomMenu();return true}
 if(a==='pauseask'&&N.role==='host'){confirmBox('部屋を一時中断しますか','全員の対戦が止まります。3時間以内に同じ端末で「戻る」を押して再開してください。','pausenow','中断して出る');return true}
 if(a==='pausenow'&&N.role==='host'){closeDialog();pauseRoom();return true}
 if(a==='leaveroom'){confirmBox(N.role==='host'?'部屋を閉じますか':N.watching?'観戦を終了しますか':'部屋を出ますか',N.role==='host'?'全員が退出し、この部屋を再開できなくなります。':N.watching?'対戦はそのまま続きます。':N.state==='game'?'CPUが代わります。同じ端末で「戻る」を押すと自分の席に戻れます。':'また同じリンクから入れます。','leavenow',N.role==='host'?'閉じる':'出る');return true}
 if(a==='leavenow'){closeDialog();leaveRoom();return true}
 if(a==='menu'){return onlineDo('roommenu')}
 if(N.watching)return !['audio','guide'].includes(a);
 if(a==='lobbyface'){
  if(N.state!=='lobby'||!N.people[j])return true;
  const who=N.people[j].who;
  if(j===N.me)castMenu(0);
  else confirmBox(CAST.name(who)+'を使いますか？','相手のキャラはそのままです。','pickcast:0:'+who,'このキャラを使う');
  return true
 }
 if(a==='pickcast'){
  if(N.state!=='lobby'||!CAST.order.includes(t))return true;
  if(N.role==='guest'&&(!N.link||N.down)){notice('再接続してから選んでください');return true}
  cfg.onlineCast=true;rememberCast(0,t);closeDialog();
  if(N.role==='guest'){N.requestedWho=t;N.link.send({k:'me',who:t})}
  else{N.people[0].who=t;spread()}
  return true
 }
 if(N.role==='host'){
  if(a==='invite'||a==='watchinvite'){closeDialog();invite(a==='watchinvite');return true}
  if(a==='roomn'){N.n=Math.max(j,N.people.length);spread();return true}
  if(a==='roomgoal'){N.goal=WW.seriesGoal(j);spread();return true}
  if(a==='roomadv'){N.advanced=!!j;spread();return true}
  if(a==='roomchain'){N.chain=cfg.chain=!!j;keep();spread();return true}
  if(a==='roomlevel'){N.level=j;spread();return true}
  if(a==='kick'){const p=N.people[j];if(p){N.hub.send(p.cid,{k:'no',why:'kicked'});N.people.splice(j,1);setTimeout(()=>N&&N.hub.drop(p.cid),900);spread()}return true}
  if(a==='startroom'){startRoom();return true}
  if(a==='again'){if(N.room?.G?.win?.length&&!busy)N.room.start();return true}
  if(a==='tolobby'){if(g?.series&&!WW.finished(g)){confirmBox('部屋に戻りますか','ここまでの勝数をリセットします。','resetroom','部屋に戻る');return true}a='resetroom'}
  if(a==='resetroom'){closeDialog();N.state='lobby';N.room=null;N.games=-1;N.no=-1;N.queue=[];N.people.forEach((p,i)=>{p.on=!i||N.hub.has(p.cid)});spread();return true}
  if(a==='standin'){standIn();return true}
 }
 if(a==='redraw'&&mine()&&!busy){closeDialog();sel=null;askHalf({redraw:true});return true}
 if(a==='force'&&mine()&&!busy){cue('drop');askHalf({t:j});return true}
 if(DECIDE.includes(a)&&!mine())return true;
 return false
}
/* the last line of a finished game */
const endButtons=()=>N.role==='host'?btn('tolobby','部屋に戻る')+btn('again',againText(),'primary'):btn('leaveroom','部屋を出る')+'<p class="tip">'+boss()+'が次の対戦を始めるのを待っています。</p>';
/* after loading: back into the room this tab was in, or straight to an invitation */
function onlineStart(){
 const o=lately(),t=sameTab(),inv=invited();
 if(o&&t&&o.code===t&&(!inv||inv===t)){cfg.mode=1;home();if(o.role==='host')reopen(o);else enterRoom(o.code,o.watching);return true}
 if(inv){cfg.mode=1;home();if(o&&o.code===inv&&o.role==='host')reopen(o);return true}
 return false
}
