'use strict';
const $=id=>document.getElementById(id);
const app=$('app'),pop=$('pop');
const names=['ハル','ソラ','ユキ','ナギ'], stamps=['太陽','月','雪','魚'];
const colors=['#186b82','#ac492f','#6b528d','#35724f','#62707c'];
const caps=['#d45136','#2687ab','#d99a26','#64936a'];
const levels={easy:'のんびり',normal:'ふつう',hard:'名探偵'};
const svg=(body,c='',box='0 0 48 48')=>`<svg class="${c}" aria-hidden="true" viewBox="${box}" fill="currentColor">${body}</svg>`;
function portrait(i){
 const hats=[
 '<path fill="#263856" d="M8 13Q3 6 13 5Q26 -1 36 6Q43 9 38 15L24 18Z"/><path fill="#3c6080" d="M9 14Q22 10 39 14Q24 24 9 14"/><rect x="20" y="6" width="9" height="6" rx="1" fill="#ffd274"/>',
 '<path d="M9 17C9 0 40 0 39 17" fill="#3897b6"/><circle cx="24" cy="5" r="5" fill="#fff"/><rect x="7" y="12" width="34" height="6" rx="3" fill="#78cfe1"/>',
 '<path d="M15 11L11 3L22 8L26 1L30 8L39 4L35 13" fill="#fbb641"/><path d="M11 27h26" stroke-width="2" stroke="#ac7327"/><g fill="#fff9" stroke="#ac7327" stroke-width="2"><circle cx="16" cy="26" r="6"/><circle cx="32" cy="26" r="6"/></g>',
 '<path d="M7 26Q5 -5 32 8Q44 12 42 27" stroke="#508369" stroke-width="4" fill="none"/><g fill="#73a486"><rect x="2" y="19" rx="4" width="8" height="15"/><rect x="38" y="19" rx="4" width="8" height="15"/></g>'
 ];
 return svg(`<circle cx="24" cy="24" r="23" fill="${['#f9ceba','#bde6f2','#ffebba','#c2e8d4'][i]}"/><path d="M5 31Q5 7 24 7T43 31Q42 46 24 46T5 31" fill="#162f49"/><path d="M9 30C9 14 21 15 24 21C29 13 39 17 39 30Q39 42 24 42T9 30" fill="#fffaf1"/>${hats[i]}<g fill="#13293d"><circle cx="16" cy="26" r="2.2"/><circle cx="32" cy="26" r="2.2"/></g><path d="M19 31Q24 26 29 31L24 35Z" fill="#ef9529"/><path d="M12 39Q24 43 36 39" stroke="${caps[i]}" stroke-width="5" stroke-linecap="round" fill="none"/>`,'portrait')
}
const icons=[
 '<circle cx="24" cy="24" r="11"/><path d="M24 3v6m0 30v6M3 24h6m30 0h6M9 9l5 5m20 20 5 5M9 39l5-5m20-20 5-5" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
 '<path d="M28 4A20 20 0 1 0 44 30A17 17 0 0 1 28 4M35 7l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>',
 [0,60,120].map(a=>`<path transform="rotate(${a} 24 24)" fill="none" d="M24 3v42M18 8l6 6 6-6M18 40l6-6 6 6" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>`).join(''),
 '<path d="M3 24Q18 2 34 21L45 13V35L34 27Q18 46 3 24"/><circle cx="14" cy="22" r="2.5" fill="white"/>'
];
const stamp=i=>svg(`<g color="${['#cc512b','#8158a0','#2583b2','#1a7a67'][i]}">${icons[i]}</g>`,'stamp');
const mail=svg('<rect x="2" y="8" width="44" height="32" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M3 10L24 27L45 10" fill="none" stroke="currentColor" stroke-width="3"/>','mail');
const title=i=>names[i>>2]+'宛・'+stamps[i%4];
const label=l=>l<4?names[l]+'宛':stamps[l-4]+'の切手';
const ticket=i=>`<div class="ticket"><span>${portrait(i>>2)} ${names[i>>2]}宛</span> × <span>${stamp(i%4)} ${stamps[i%4]}の切手</span></div>`;
const btn=(act,t,cls='')=>`<button data-act="${act}" class="btn ${cls}">${t}</button>`;
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('floe1.'+k))??d}catch{return d}};
function save(k,x){try{localStorage.setItem('floe1.'+k,JSON.stringify(x));return true}catch{return false}}
const today=()=>new Date(Date.now()+9*36e5).toISOString().slice(0,10);
let s=read('game',null),audio,sound=read('sound',false),stats=read('stats',{games:0,wins:0,found:0});
let live=false,highlight=false,visible=false,storageOk=true;
function soundLabel(){
 $('sound').innerHTML=svg(`<path d="M5 17H14L25 7V41L14 31H5Z"/><path d="${sound?'M31 16q7 8 0 16M37 10q12 14 0 28':'M31 17l13 14M31 31l13-14'}" stroke="currentColor" stroke-width="3" fill="none"/>`);
 $('sound').setAttribute('aria-pressed',sound);
}
function tone(win=false){
 if(!sound)return;
 try{
  audio??=new AudioContext();
  if(audio.state==='suspended')audio.resume();
  (win?[523,659,784,1047]:[720,920]).forEach((freq,i)=>{
   const a=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*(win?.11:.045);
   a.frequency.value=freq;a.connect(g).connect(audio.destination);g.gain.setValueAtTime(.045,t);g.gain.exponentialRampToValueAtTime(.0001,t+(win?.65:.17));a.start(t);a.stop(t+.68);
  });
 }catch{}
}
function player(p){
 if(p===4)return '公開';
 if(s.humans===1)return ['自分','ミナ','ロイ'][p];
 return p<s.humans?'局員'+(p+1):'CPU';
}
const tag=p=>`<span class="tag" style="--tag:${colors[p]}">${player(p)}</span>`;
function modal(heading,body){
 pop.innerHTML=`<div class="stripe"></div><div class="inner"><div class="dialogTitle"><h2 id="heading">${heading}</h2><button class="close" data-act="close" aria-label="閉じる">×</button></div>${body}</div>`;
 if(!pop.open)pop.showModal();
 pop.scrollTop=0;
}
function home(){
 live=visible=false;
 $('back').textContent='‹　PLAYROOM';
 const ongoing=s&&s.phase!=='end';
 app.innerHTML=`<section class="home">
 <div class="art"><img src="aurora.webp" alt="オーロラの下、赤いマフラーで手紙を運ぶペンギンの郵便屋さん"></div>
 <div class="welcome"><div class="eyebrow">✦　FLOE POST OFFICE　✦</div>
 <h1>流氷郵便局</h1><div class="subtitle">消えた一通</div>
 <p class="intro">朝の配達に、手紙が1通足りない。<br>誰に宛てた、どの切手の手紙だろう？</p>
 ${ongoing?btn('resume',`続きから　<small>第${s.round}巡・${s.humans}人</small>`,'primary')+'<div style="height:12px"></div>':''}
 ${btn('single',mail+(ongoing?'新しくひとりで遊ぶ':'ひとりで遊ぶ')+'　›',ongoing?'pale':'primary')}
 <div class="pair">${btn('multi','みんなで遊ぶ<small>2〜4人・端末交代</small>','pale')}${btn('daily','今日の配達<small>'+today().slice(5).replace('-',' / ')+'　'+(stats.day===today()?'挑戦済み':'1日1問')+'</small>','pale')}</div>
 <div class="stats"><span>ひとりで<strong>${stats.games}</strong> 局</span><span>発見<strong>${stats.found}</strong> 通</span><span>勝利<strong>${stats.wins}</strong> 回</span></div>
 </div></section><p class="homefoot">ペンギンの推理カードゲーム　／　1〜4人<br>参考作品　<a href="https://14games.base.shop/items/124496081" target="_blank" rel="noopener">シュプールノート（14games）↗</a></p>`;
 window.scrollTo(0,0)
}
function setup(kind){
 const warning=s&&s.phase!=='end'?'<p style="color:var(--red)">新しく始めると、途中のゲームは終了します。</p>':'';
 const option=(act,t,sub)=>`<button class="option" data-act="${act}"><span>${t}<small>${sub}</small></span>›</button>`;
 if(kind==='single')modal('CPUの強さ',`<p>2人の局員と、先に手紙を探す勝負です。</p>${warning}`+
 option('start:1:easy','のんびり','初めての方に。CPUは4巡目まで回答を待ちます。')+
 option('start:1:normal','ふつう','CPUは1通に絞れたら回答します。')+
 option('start:1:hard','名探偵','手がかりの多い質問を選び、時には勝負に出ます。')+
 btn('help','先に遊び方を見る','pale'));
 else if(kind==='multi')modal('遊ぶ人数',`<p>1台の端末を順番に回します。手札は本人だけで確認してください。</p>${warning}`+
 option('start:2:normal','2人 ＋ CPU 1人','1人5通ずつ。CPUの強さは「ふつう」。')+
 option('start:3:normal','3人','1人5通ずつ。全員がプレイヤーです。')+
 option('start:4:normal','4人','1人3通ずつ。最初に3通を全員に公開します。'));
 else modal('今日の配達',`<p>${today().replaceAll('-',' / ')} の特別便。全員が同じ配札で、2人のCPU（ふつう）と競います。日本時間の午前0時に更新。</p>${stats.day===today()?'<p>今日は挑戦済みです。再挑戦は戦績に含みません。</p>':''}${warning}${btn('start:1:daily','今日の配達を始める','primary')}`)
}
function help(){
 modal('遊び方',`<p>宛先は4羽、切手は4種類。組み合わせは1通ずつで、全部で16通。そのうち<strong>誰の手元にもない1通</strong>を当てます。</p>
 ${ticket(1)}<small>例　ハル宛で、月の切手を貼った手紙</small>
 <h3>1　縦と横から質問を選ぶ</h3><p>表の左のペンギンか、上の切手をタップ。相手を選ぶと、その種類の手紙を何通持っているか全員に伝わります。各巡に質問は1回。手札は移動しません。</p>
 <h3>2　質問した人だけの手がかり</h3><p>相手が持っていれば、その中から1通をあなただけが見られます。まだ見ていないものを優先し、無作為に選びます。手元の手紙と見た手紙は表に記録されます。</p>
 <div class="inset"><b>推理のコツ</b><br>例として、3人の月の切手が1通・2通・1通なら合計4通。月の列を全部消せます。合計3通なら、消えた手紙は月の列にあります。4人のときは公開分も足しましょう。</div>
 <h3>3　マスにメモを残す</h3><p>白い封筒をタップして、候補外に ×、本命に ○ を付けられます。数字の「–」は未確認。質問と答えは下の記録から読み返せます。</p>
 <h3>4　答えるか、次の巡を待つか</h3><p>全員の質問が終わると回答の時間です。白い封筒を選んで回答を封じます。回答は1人1回で変更できません。待てるのは第4巡まで。第5巡には全員が答えます。</p>
 <p>正解なら第1巡で5点、以降1巡ごとに1点減ります。不正解は0点。全員の回答後、最高点の人が勝ちます。同点なら同時優勝、全員0点なら勝者なしです。</p>
 <p>回答後は質問を休み、ほかの局員からの質問には自動で答えます。質問の先頭は毎巡交代します。</p>
 ${btn('close','わかった')}`)
}
function start(h,mode){
 const daily=mode==='daily'?today():'';
 const seed=daily?Math.imul(+daily.replaceAll('-',''),2654435761)>>>0:Math.floor(Math.random()*4294967296);
 s=deal(h,daily?'normal':mode,seed,daily);route()
}
function route(){
 live=true;highlight=visible=false;
 $('back').textContent='‹　流氷郵便局';
 runBots(s);
 if(s.phase==='end'){finish();return}
 storageOk=save('game',s);
 if(s.humans===1)board();
 else curtain();
 window.scrollTo(0,0)
}
function curtain(){
 visible=highlight=false;
 app.innerHTML=`<section class="curtain"><img src="aurora.webp" alt=""><div class="stripe"></div><div class="inner">${portrait(s.turn)}<h2>${player(s.turn)}に渡してください</h2><p>第${s.round}巡　／　${s.phase==='ask'?'質問':'回答'}の時間</p><small>ほかの人には画面を見せないでください。</small>${btn('ready',player(s.turn)+'の手札を見る','primary')}</div></section>`
}
function logItem(h,p){
 return `<div class="entry"><small>${h.round}巡</small>${tag(h.from)} → ${tag(h.to)}　${label(h.line)}　<b>${h.num}通</b>${h.from===p?`<div class="secret">あなただけ　${h.peek<0?'該当なし':title(h.peek)}</div>`:''}</div>`
}
function board(){
 visible=true;
 const p=s.turn,v=view(s,p),asking=s.phase==='ask',a=highlight?infer(v):null;
 function axis(l){
  const available=asking&&v.counts.some(cs=>cs[l]===-1);
  const nums=v.counts.map(cs=>cs[l]).concat(s.public?[count[s.public&lines[l]]]:[]);
  const pic=l<4?portrait(l)+names[l]:stamp(l-4)+stamps[l-4];
  return `<button class="axis ${available?'askable':''}" data-act="line:${l}" aria-label="${label(l)}の枚数を確認"><span>${pic}</span><span class="nums">${nums.map((x,j)=>`<i style="--tag:${colors[j===s.n?4:j]}">${x<0?'–':x}</i>`).join('')}</span></button>`
 }
 let grid=`<div class="corner"><span>切手 →</span><span>宛先 ↓</span></div>`+[4,5,6,7].map(axis).join('');
 for(const i of ids){
  if(i%4===0)grid+=axis(i>>2);
  const owner=s.public&bit(i)?4:v.known.findIndex(m=>m&bit(i));
  const mark=s.notes[p][i],hot=a&&a.freq[i];
  const desc=owner>=0?player(owner):mark===1?'候補外':mark===2?'本命':'未確認';
  grid+=`<button aria-label="${title(i)} ${desc}" class="cell ${owner>=0?'fixed':'mark'+mark} ${hot?'hot':''}" data-act="cell:${i}">${owner>=0?mail+tag(owner):mark===1?'×':mark===2?'○':mail}</button>`
 }
 const locked=s.sealed.map((x,j)=>x?player(j):'').filter(Boolean);
 const log=s.history.slice().reverse().map(h=>logItem(h,p)).join('');
 app.innerHTML=`<div class="stage"><div class="status">${portrait(p)}<div><small>${s.daily?'今日の配達　'+s.daily:s.humans===1?'CPU対戦　'+levels[s.mode]:'端末交代　'+s.humans+'人'}</small><br><b class="who">${s.humans===1?'流氷郵便局':player(p)+'の手番'}</b></div><strong>第 ${s.round} / 5 巡</strong></div>
 <section class="paper"><div class="call"><div><h2>${asking?'どの手紙を調べる？':'消えた手紙はどれ？'}</h2>
 <p>${asking?'水色の宛先か切手を押して相手を選択':'封筒を選んで回答。今なら正解で'+(6-s.round)+'点'}</p></div><button class="link" data-act="hint">${highlight?'ヒントを隠す':'ヒント'}</button></div>
 <div class="matrix">${grid}</div>
 <div class="key">${v.known.map((_,j)=>tag(j)).join('')}${s.public?tag(4):''}　数字は所持数　– 未確認</div>
 <p class="boardnote">${a?'金枠の'+a.possible.length+'通が、記録と矛盾しない候補です。':asking?'封筒を押すとメモできます。 × 候補外　○ 本命':s.round===5?'最後の巡です。必ず1通選んでください。':'回答は1回だけ。迷ったら次の巡で調べられます。'}</p>
 ${!asking&&s.round<5?`<div class="controls">${btn('wait','回答を待って次の巡へ　›','pale')}</div>`:''}
 ${!storageOk?'<p class="small">端末に保存できません。ページを閉じると進行が失われます。</p>':''}</section>
 <section class="log"><div class="row"><h3>聞き込み記録</h3><button class="link" data-act="hand">手札を見る</button></div>
 ${locked.length?`<small>回答済み　${locked.join('・')}</small>`:''}
 <div class="list">${log||'<p class="small">まだ質問はありません。まずは、手元に少ない種類をほかの局員に聞いてみましょう。</p>'}</div>
 </section></div>`;
}
function showLine(l){
 const v=view(s,s.turn),asking=s.phase==='ask';
 let sum=0,unknown=0;
 const body=v.counts.map((cs,j)=>{
  const n=cs[l],can=asking&&n<0;
  if(n>=0)sum+=n;else unknown++;
  const seen=count[v.known[j]&lines[l]];
  if(n<0)sum+=seen;
  return `<${can?'button data-act="ask:'+j+':'+l+'"':'div'} class="option ${can?'selected':''}">${tag(j)}<span>${n>=0?n+'通':seen?'少なくとも'+seen+'通':'未確認'}</span>${can?'<b>聞く ›</b>':''}</${can?'button':'div'}>`
 }).join('');
 const pub=count[v.public&lines[l]];
 sum+=pub;
 const copy=unknown&&sum!==4?`少なくとも${sum}通あります。残りは最大${4-sum}通です。`:sum===4?'4通すべて揃っています。この種類は候補外です。':'合計3通。この種類の手紙が1通足りません。';
 modal(label(l),`<p>${asking&&unknown?'誰に所持数を聞きますか？　質問はこの巡に1回です。':'この種類は全部で4通です。'}</p>${body}${s.public?`<div class="option">${tag(4)} ${pub}通</div>`:''}<div class="inset">${copy}</div>${asking&&unknown?'<p>通数は全員に伝わります。相手が持っていれば、あなたはその中から1通を見られます。</p>':''}`)
}
function showCell(i){
 const v=view(s,s.turn);
 const owner=s.public&bit(i)?4:v.known.findIndex(m=>m&bit(i));
 if(owner>=0){
  modal('確認した手紙',ticket(i)+`<p>${tag(owner)}　${owner===4?'最初から全員に公開されています。':owner===s.turn?'あなたの手札です。':'質問で見せてもらった手紙です。'}</p>`+btn('close','表に戻る','pale'));return
 }
 const m=s.notes[s.turn][i];
 modal('推理メモ',ticket(i)+`<div class="pair">${[1,2,0].map((k,j)=>btn('note:'+i+':'+k,['× 候補外','○ 本命','消す'][j],m===k?'':'pale')).join('')}</div>`+
 (s.phase==='seal'?btn('confirm:'+i,'この手紙を回答に選ぶ','primary'):
 `<h3>この行・列を調べる</h3><div class="pair">${btn('line:'+(i>>2),label(i>>2))}${btn('line:'+(4+i%4),label(4+i%4))}</div>`))
}
function review(p){
 const end=s.sealed[p].round;
 const steps=[];
 for(let r=1;r<=end;r++){
  const v=view({...s,history:s.history.filter(h=>h.round<=r)},p);
  const a=infer(v);
  steps.push(`<div class="entry">第${r}巡　<b>候補 ${a.possible.length}通</b><br>${a.possible.map(title).join('、')}</div>`);
 }
 return '<details><summary>自分の回答までに絞れた候補</summary>'+steps.join('')+'</details>';
}
function finish(){
 const score=s.sealed.map((_,i)=>points(s,i)),best=Math.max(...score);
 const winners=score.map((x,i)=>x===best&&x?player(i):'').filter(Boolean);
 const won=best&&score[0]===best;
 if(s.humans===1&&!s.recorded&&(!s.daily||stats.day!==s.daily)){
  stats.games++;if(won)stats.wins++;if(score[0])stats.found++;
  if(s.daily)stats.day=s.daily;
  save('stats',stats);
 }
 s.recorded=true;save('game',s);
 const verdict=!best?'全員、不正解':s.humans===1&&won?(winners.length===1?'あなたの勝ち！':'同点で優勝！'):winners.join('・')+'の勝ち！';
 const scores=s.sealed.map((a,i)=>`<div class="score">${tag(i)}<span>${title(a.letter)}<br><small>第${a.round}巡に回答${s.assisted[i]?'・ヒント使用':''}</small></span><b>${score[i]}点</b></div>`).join('');
 const proof=`<p>${names[s.lost>>2]}宛は3通、${stamps[s.lost%4]}の切手も3通。ほかの宛先と切手は4通ずつです。</p>`;
 const hands=s.hands.concat(s.public?[s.public]:[]).map((h,i)=>`<div class="entry">${tag(i===s.n?4:i)}　${values(h).map(title).join('、')}</div>`).join('');
 app.innerHTML=`<section class="result"><img src="aurora.webp" alt=""><div class="stripe"></div><div class="inner"><div class="eyebrow">FLOE POST　/　${s.daily||'RESULT'}</div><h2>${verdict}</h2><small>消えた1通はこの手紙でした</small>${ticket(s.lost)}${scores}
 ${s.humans===1?review(0):''}<details><summary>配札を見て答え合わせ</summary>${proof}${hands}</details>
 ${btn('again',s.daily?'同じ配札に再挑戦':'もう一度遊ぶ','primary')}${btn('home','タイトルに戻る','pale')}</div></section>`;
 tone(!!won);window.scrollTo(0,0);
}
function respond(action){
 const [act,a,b]=action.split(':'),i=Number(a),j=Number(b);
 if(act!=='sound')pop.close();
 if(act==='close')return;
 if(act==='sound'){sound=!sound;save('sound',sound);soundLabel();tone();return}
 if(act==='help'){help();return}
 if(act==='home'){home();return}
 if(['single','multi','daily'].includes(act)){setup(act);return}
 if(act==='start'){tone();start(i,b);return}
 if(act==='resume'){route();return}
 if(!live||!s)return;
 if(act==='again'){start(s.humans,s.daily?'daily':s.mode);return}
 if(act==='ready'){board();window.scrollTo(0,0);return}
 if(!visible||s.phase==='end')return;
 switch(act){
  case 'line':showLine(i);break;
  case 'cell':showCell(i);break;
  case 'note':s.notes[s.turn][i]=j;storageOk=save('game',s);board();break;
  case 'hand':modal('手元の手紙',values(s.hands[s.turn]).map(ticket).join('')+btn('close','閉じる','pale'));break;
  case 'hint':
   if(highlight){highlight=false;board();break}
   modal('候補を絞り込む',`<p>自分の手札、公開された通数、自分だけが見た手紙から、論理的に残る候補をすべて金枠で示します。</p><p>メモの○と×は計算に含みません。結果にはヒント使用と表示されます。</p>${btn('reveal','候補を見る')}`);break;
  case 'reveal':highlight=s.assisted[s.turn]=true;storageOk=save('game',s);board();break;
  case 'ask':{
    const p=s.turn;
    ask(s,{to:i,line:j});
    const h=s.history.at(-1);
    route();tone();
    const solo=s.humans===1,extra=s.history.filter(x=>x.round===h.round&&x.from!==p);
    modal(`${label(j)}は${h.num}通`,`<p>${tag(i)} が持っている通数を全員に伝えました。</p>${h.peek<0?'<div class="inset">0通なので、見せてもらえる手紙はありません。</div>':'<small>あなただけが見た手紙</small>'+ticket(h.peek)}
    ${solo&&extra.length?'<h3>ほかの局員の質問</h3>'+extra.map(x=>logItem(x,p)).join(''):''}
    ${btn('close',solo?'推理表で確認する':'手紙を隠して交代する')}`);break
  }
  case 'confirm':modal('回答を封じますか？',ticket(i)+`<p>正解なら${6-s.round}点です。回答は変更できません。全員が答えるまで正解は秘密です。</p>`+btn('lock:'+i,'この1通で確定する','primary')+btn('close','もう少し考える','pale'));break;
  case 'lock':seal(s,i);route();break;
  case 'wait':seal(s,-1);route();break;
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-act]');
 if(button&&!button.disabled)respond(button.dataset.act)
});
$('back').addEventListener('click',e=>{
 if(live){e.preventDefault();home()}
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&live&&s.humans>1&&s.phase!=='end'){
  pop.close();curtain()
 }
});
soundLabel();home();
