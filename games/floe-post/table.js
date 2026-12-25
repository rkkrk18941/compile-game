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
const btn=(act,t,cls='')=>`<button data-act="${act}" class="btn ${cls}">${t}</button>`;
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('floe2.'+k))??d}catch{return d}};
function save(k,x){try{localStorage.setItem('floe2.'+k,JSON.stringify(x));return true}catch{return false}}
const today=()=>new Date(Date.now()+9*36e5).toISOString().slice(0,10);
let s=read('game',null),audio,sound=read('sound',false),stats=read('stats',{games:0,wins:0,found:0});
let live=false,visible=false,storageOk=true,selected=[],highlight=false,config;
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
function modal(heading,body){
 pop.innerHTML=`<div class="stripe"></div><div class="inner"><div class="dialogTitle"><h2 id="heading">${heading}</h2><button class="close" data-act="close" aria-label="閉じる">×</button></div>${body}</div>`;
 if(!pop.open)pop.showModal();
 pop.scrollTop=0;
}
const title=c=>stamps[suit(c)]+' '+num(c);
const player=p=>s.humans===1&&p===0?'自分':names[p];
const tag=p=>`<span class="tag" style="--tag:${colors[p]}">${player(p)}</span>`;
const pending=()=>s&&!(s.phase==='result'&&s.game===s.length);
const chip=c=>`<span class="chip s${suit(c)}" aria-label="${title(c)}">${stamp(suit(c))}${num(c)}</span>`;
const action=(key,body,cls='',off=false,label='')=>`<button class="${cls}" data-act="${key}" ${off?'disabled':''} ${label?'aria-label="'+label+'"':''}>${body}</button>`;
const go=(key,txt,off=false)=>action(key,txt,'btn primary',off);
function card(c){
 if(c===-1)return `<span class="card reverse">${mail}<em>FLOE</em></span>`;
 if(c===-2)return '<span class="card empty">待機中</span>';
 return `<span class="card s${suit(c)}"><b>${num(c)}</b>${stamp(suit(c))}<span class="hills"></span><em>${stamps[suit(c)]}</em></span>`
}
function home(){
 visible=live=false;$('back').textContent='‹　PLAYROOM';
 app.innerHTML=`<section class="home"><div class="art"><img src="aurora.webp" alt="オーロラの下、手紙を運ぶペンギン"></div>
 <div class="welcome"><div class="eyebrow">✦　FLOE POST OFFICE　✦</div><h1>流氷郵便局</h1><div class="subtitle">消えた一通</div>
 <p class="intro">4羽の配達員と、20通の手紙。<br>伏せ札の順位から、消えた1通を探そう。</p>
 ${pending()?go('resume',`続きから　<small>第${s.game}局・${s.humans}人</small>`)+'<div style="height:14px"></div>':''}
 ${btn('setup:1',mail+'ひとりで遊ぶ　›',pending()?'pale':'primary')}
 <div class="pair">${btn('setup:2','みんなで遊ぶ<small>2〜4人・端末交代</small>','pale')}${btn('setup:0','今日の配達<small>'+today().slice(5).replace('-',' / ')+'　'+(stats.day===today()?'挑戦済み':'1日1問')+'</small>','pale')}</div>
 <div class="stats"><span>ひとりで<strong>${stats.games}</strong> 局</span><span>発見<strong>${stats.found}</strong> 通</span><span>首位<strong>${stats.wins}</strong> 回</span></div>
 </div></section><div class="homefoot">1〜4人用　／　空席にはCPUが入ります<br><a href="questions.html">以前の質問版を遊ぶ</a>　・　<a href="https://14games.base.shop/items/124496081" target="_blank" rel="noopener">参考作品 シュプールノート ↗</a></div>`;
 window.scrollTo(0,0)
}
function setup(){
 const {humans,level,length,day}=config;
 function segment(key,vals,names){
  return '<div class="segment">'+vals.map((v,i)=>action('config:'+key+':'+v,names[i],config[key]===v?'on':'')).join('')+'</div>'
 }
 const crew=seats.map(p=>`<div>${portrait(p)}<b>${names[p]}</b><small>${p<humans?(humans===1?'あなた':(p+1)+'人目'):'CPU'}</small></div>`).join('');
 modal(day?'今日の配達':'配達員の準備',`${day?`<p>${day.replaceAll('-',' / ')} の共通配札。CPUは「ふつう」で1局勝負です。日本時間の午前0時に更新します。</p>${stats.day===day?'<small>再挑戦は戦績に含みません。</small>':''}`:`<h3>遊ぶ人数</h3>${segment('humans',[1,2,3,4],['1人','2人','3人','4人'])}`}
 <div class="crew">${crew}</div>
 <div class="inset">人間 ${humans}人 ＋ CPU ${4-humans}人　／　計4人${humans>1?'<br>1台を交代で使い、自分の手札だけを確認します。':''}</div>
 ${!day&&humans<4?`<h3>CPUの強さ</h3>${segment('level',Object.keys(levels),Object.values(levels))}<small>${({easy:'手元の手がかりを頼りに、直感で予想します。',normal:'最後に記録を照合し、矛盾する候補を消します。',hard:'伏せ札を調べるときも、残る配札を比較します。'})[level]}</small>`:''}
 ${!day?`<h3>勝負の長さ</h3>${segment('length',[1,4],['1局勝負','4局の合計点'])}`:''}
 ${pending()?'<p class="alert">開始すると途中の対戦は終了します。</p>':''}
 ${go('start',length+'局勝負を始める')}`)
}
function help(){
 modal('遊び方',`<p>切手は太陽・月・雪・魚。各1〜5番の計20通から、<b>誰にも配られなかった1通</b>を当てます。港に3通を公開し、4人に4通ずつ配ります。</p>
 <h3>1　親と同じ切手を出す</h3><p>親が1枚を表にします。ほかの3人は同じ切手があればその中から、なければ好きな1枚を伏せて出します。出した札は手元に戻りません。</p>
 <h3>2　順位を見てから、1枚だけ開く</h3><p>番号が大きい順に順位がつきます。切手は順位に影響しません。同じ番号は同順位です。全員に「切手が何種類出たか」も伝わります。親を含め、全員が他人の伏せ札を1枚ずつ自分だけで確認します。</p>
 <div class="inset"><b>推理の例</b><br>親の「月 4」が2位なら、1位は必ず5番。同じ2位の人もいれば、その人は月以外の4番です。その時点で月を持っていなかったと分かります。</div>
 <h3>3　2便目に切手を予想</h3><p>親を1人ずつ交代し、4便まで繰り返します。2便が終わったところで消えた手紙の切手だけを予想。的中すれば、最終回答と別に2点が入ります。</p>
 <h3>4　4便目に最終回答</h3><p>推理帳から1通か2通選びます。1通に絞って正解なら4点、2通に正解が含まれれば2点。切手予想に縛られずに選べます。回答は全員が決めるまで秘密です。</p>
 <p>合計点で競い、同点なら同じ順位です。全員0点なら勝者なし。4局戦では最初の親も1局ずつ交代します。</p>
 <h3>推理帳の読み方</h3><p>見た札は自動で記入。未確認のマスには × と ○ のメモを付けられます。最後の回答時はマスを押して選択します。ヒントは自分に見えた情報だけを使います。</p>${btn('close','閉じて戻る')}`)
}
function start(){
 const {humans,level,length,day}=config;
 const seed=day?Math.imul(+day.replaceAll('-',''),2654435761)>>>0:Math.floor(Math.random()*4294967296);
 s=create(humans,level,length,seed,day);tone();route()
}
function persist(){storageOk=save('game',s)}
function user(){return s.review??s.turn}
function route(previous=-1){
 live=true;visible=false;selected=[];highlight=false;
 $('back').textContent='‹　流氷郵便局';
 if(s.review==null)autoplay(s);
 if(s.phase==='result'&&s.review==null){finish();return}
 persist();
 if(s.humans>1&&previous!==user())curtain();else board();
 window.scrollTo(0,0)
}
function curtain(){
 visible=false;selected=[];highlight=false;
 const p=user();
 app.innerHTML=`<section class="curtain"><img src="aurora.webp" alt=""><div class="stripe"></div><div class="inner">${portrait(p)}<h2>${p+1}人目　${player(p)}の番</h2><p>本人に端末を渡してください。</p><small>画面はほかの人に見せないでください。</small>${go('ready',player(p)+'の画面を開く')}</div></section>`
}
function who(v){
 const owners=deck.map(()=>null);
 for(const c of v.port)owners[c]='港';
 for(const c of v.hand)owners[c]='手札';
 for(const [t,h] of v.log.entries())h.cards.forEach((c,p)=>{
  if(c>=0)owners[c]=p===v.p?'自分':(t+1)+'便'
 });
 if(v.leadCard>=0)owners[v.leadCard]='親';
 return owners
}
function logRow(h,t){
 const order=seats.slice().sort((a,b)=>h.ranks[a]-h.ranks[b]);
 return `<div class="record"><div class="row"><b>第${t+1}便　親 ${player(h.lead)}</b><small>切手 ${h.types}種類</small></div><div class="four">${order.map(j=>`<div><small>${h.ranks[j]}位 ${player(j)}</small>${h.cards[j]<0?'<span class="unknown">？</span>':chip(h.cards[j])}</div>`).join('')}</div></div>`
}
function ledger(v,final){
 const owners=who(v),d=highlight?deductions(v):null;
 const cols=seats.map(k=>{
  let row=`<div class="routeName s${k}">${stamp(k)}${stamps[k]}</div>`;
  for(let j=0;j<5;j++){
   const c=k*5+j,own=owners[c],mark=['','×','○'][s.notes[v.p][c]],on=selected.includes(c)&&final;
   row+=action('note:'+c,`<strong>${num(c)}</strong>${own?'<small>'+own+'</small>':on?'<span>✓</span>':mark?'<span>'+mark+'</span>':''}`,'sq s'+k+(own?' used':'')+(on?' chosen':'')+(d&&d.counts[c]?' possible':''),!!own,title(c)+' '+(own|| (on?'回答に選択中':mark||'未確認')))
  }
  return row
 }).join('');
 return `<div class="ledger"><div class="row"><h3>${final?'回答する手紙を選択':'推理帳'}</h3>${final?action('hint',highlight?'ヒントを隠す':'ヒント','link'):'<small>見た札を自動記入</small>'}</div>
 <div class="squares">${cols}</div>
 <div class="fine">${d?'金枠の'+d.possible.length+'通が候補です。 '+action('why','絞り込みの根拠','link'):final?'マスを押すと選択・解除。○と×は自分のメモです。':'白いマスを押してメモ　× 候補外　○ 本命'}</div></div>`
}
function cardTable(v,mode){
 const showing=mode!=='play',h=v.log.at(-1);
 const order=showing?seats.slice().sort((a,b)=>h.ranks[a]-h.ranks[b]):seats.map(x=>(x+v.lead)%4);
 const lead=showing?h.lead:v.lead;
 const items=order.map(j=>{
  let c=showing?h.cards[j]:j===lead?v.leadCard:-2;
  if(!showing&&j===lead&&c<0)c=-2;
  const can=mode==='inspect'&&c===-1;
  const status=showing?h.ranks[j]+'位':j===lead?'親':j===v.p?'あなた':'子';
  const under=can?'開く':j===lead&&showing?'親':showing&&j===h.peek?'確認済':j===v.p?'自分':j>=s.humans?'CPU':'';
  const body=`<span class="player">${portrait(j)}${player(j)}</span><span class="placing">${status}</span>${card(c)}<span class="under">${under||'　'}</span>`;
  return can?action('peek:'+j,body,'seat inspectable',false,player(j)+'の伏せ札を開く'):`<div class="seat ${showing&&j===h.peek?'seen':''}">${body}</div>`
 }).join('');
 return `<div class="four mat">${items}</div>`
}
function playPanel(v){
 const options=legal(v.hand,v.leadCard),leads=v.lead===v.p;
 const must=!leads&&options.some(c=>suit(c)===suit(v.leadCard));
 const hint=leads?'あなたが親です。好きな札を表向きに出します。':must?'親と同じ「'+stamps[suit(v.leadCard)]+'」を出してください。':'同じ切手がないので、好きな札を出せます。';
 const choice=selected[0];
 return `<div class="boardTitle"><h2>${leads?'親の札を選ぶ':'伏せる札を選ぶ'}</h2><p>${hint}</p></div>${cardTable(v,'play')}
 <div class="row group"><h3>手札　${v.hand.length}枚</h3><small>${options.length===1?'出せる札は1枚です':'1枚選んで確定'}</small></div>
 <div class="hand">${v.hand.map(c=>action('pick:'+c,card(c),choice===c?'picked':'',!options.includes(c),title(c)+'を選ぶ')).join('')}</div>
 ${go('play',choice==null?'手札を選んでください':title(choice)+(leads?' を表に出す':' を伏せて出す'),choice==null)}`
}
function inspectPanel(v,review){
 const h=v.log.at(-1);
 let heading=review?'開いた札は '+title(h.cards[h.peek]):'誰の札を調べる？';
 const info=review?player(h.peek)+'の札を推理帳に記録しました。':'順位と切手の種類数を手がかりに、1枚だけ開けます。';
 const next=v.log.length===2?'切手の予想へ':v.log.length===4?'最終回答へ':'次の便へ';
 const marker=review&&suit(h.cards[h.peek])!==suit(h.cards[h.lead]);
 return `<div class="boardTitle"><h2>${heading}</h2><p>${info}</p></div>
 <div class="row group"><b>親　${player(h.lead)} ${chip(h.cards[h.lead])}</b><b>切手 ${h.types}種類</b></div>
 ${cardTable(v,review?'review':'inspect')}
 ${review?`<div class="inset">${marker?player(h.peek)+'はこの時点で「'+stamps[suit(h.cards[h.lead])]+'」を持っていません。':h.types===1?'全員が親と同じ切手を出しました。':'確認した札は自分だけの情報です。ほかの人には開いた札は伝わりません。'}</div>${go('continue',s.humans>1?'確認して進む':next)}`:'<div class="inset">数字が大きいほど上位です。同順位なら同じ番号で、切手は違います。</div>'}`
}
function forecastPanel(v){
 return `<div class="boardTitle"><h2>中間予想　切手はどれ？</h2><p>消えた手紙の切手を予想します。的中で2点。最後の回答では、別の切手も選べます。</p></div>
 <div class="forecasts">${seats.map(k=>action('predict:'+k,stamp(k)+stamps[k],'s'+k+(selected[0]===k?' picked':''))).join('')}</div>
 ${go('forecast',selected.length?stamps[selected[0]]+' で予想を確定':'切手を選んでください',!selected.length)}`
}
function answerPanel(v){
 return `<div class="boardTitle"><h2>消えた1通はどれ？</h2><p>1通に絞って的中なら4点。2通選んで当てれば2点。</p></div>
 ${ledger(v,true)}<div class="answerStrip">${selected.length?selected.map(chip).join(''):'未確認のマスから1〜2通を選択'}</div>
 ${go('answer',selected.length?'この'+selected.length+'通で回答　／　的中 '+(selected.length===1?4:2)+'点':'回答を選んでください',!selected.length)}
 <p class="fine">中間予想　${stamp(v.forecast)} ${stamps[v.forecast]}　／　的中 2点</p>`
}
function board(){
 visible=true;
 const p=user(),v=perspective(s,p),mode=s.review!=null?'review':v.phase;
 const final=mode==='answer',trick=v.log.length+(mode==='play'?1:0);
 if(mode==='play'&&legal(v.hand,v.leadCard).length===1)selected=legal(v.hand,v.leadCard);
 const panel=mode==='play'?playPanel(v):final?answerPanel(v):mode==='forecast'?forecastPanel(v):inspectPanel(v,mode==='review');
 const log=v.log.map((h,t)=>logRow(h,t)).reverse().join('');
 const badge=s.day?'今日の配達':(s.length===1?'1局勝負':'第'+s.game+' / 4局')+(s.humans===4?'・4人対戦':'・CPU '+levels[s.level]);
 app.innerHTML=`<div class="stage"><div class="status">${portrait(p)}<div><small>${badge}</small><br><b class="who">${s.humans===1?'あなた':player(p)}の手番</b></div><strong>第 ${trick} / 4 便</strong></div>
 <section class="paper">${panel}${!storageOk?'<p class="alert">保存できません。画面を閉じると進行が失われます。</p>':''}</section>
 <section class="log"><div class="row port"><b>港の公開札</b><div>${v.port.map(chip).join('')}</div></div>
 ${!final?ledger(v,false):''}
 <div class="row group"><h3>配達記録</h3>${action('records','詳しく見る','link',!log)}</div>
 ${log||'<p class="fine">4人が出し終わると順位を記録します。</p>'}
 ${s.length>1?'<div class="row group">'+seats.map(j=>tag(j)+' '+s.totals[j]+'点').join('')+'</div>':''}
 </section></div>`
}
function reasoning(v,d){
 const rows=[];
 for(const [t,h] of v.log.entries())for(const p of seats)if(h.cards[p]<0){
  const xs=Array.from(d.choices[t][p]).sort((a,b)=>a-b);
  rows.push(`<div class="deduced"><b>${t+1}便　${player(p)}・${h.ranks[p]}位</b><div>${xs.map(chip).join(' ')}</div></div>`)
 }
 return `<p>番号の順位と切手の種類数に加え、親と違う切手を出した人は、その後も親の切手を出せないことを使います。</p>
 <div class="inset">伏せ札の並べ方は${d.total}通り。どの並べ方でも場に出る手紙は候補から消せます。</div>
 <h3>開かなかった札に入る候補</h3>${rows.join('')}
 <h3>消えた手紙の候補</h3><p>${d.possible.map(chip).join(' ')}</p>`
}
function records(){
 const v=perspective(s,user());
 const content=v.log.map((h,t)=>{
  let text='親の札と自分の札を基準に、番号の範囲を比べましょう。';
  if(h.types===1)text='全員が同じ切手を出しました。';
  if(h.types===4)text='親以外の3人は、親の切手を持っていません。';
  if(h.peek>=0&&suit(h.cards[h.peek])!==suit(h.cards[h.lead]))text=player(h.peek)+'はこの時点で「'+stamps[suit(h.cards[h.lead])]+'」を持っていません。';
  return logRow(h,t)+'<div class="inset">'+text+'</div>'
 }).join('');
 modal('配達記録',content+btn('close','戻る','pale'))
}
function finish(){
 visible=false;
 const last=s.game===s.length,pts=s.results.at(-1).points,high=Math.max(...s.totals);
 const winners=seats.filter(p=>high&&s.totals[p]===high);
 const won=winners.includes(0);
 if(s.humans===1&&s.recorded!==s.game&&(!s.day||s.day!==stats.day)){
  stats.games++;if(pts[0]&&pts[0]===Math.max(...pts))stats.wins++;
  if(score(s,0).hit)stats.found++;
  if(s.day)stats.day=s.day;
  save('stats',stats)
 }
 s.recorded=s.game;persist();
 const message=!last?'第'+s.game+'局の結果':!high?'全員0点・勝者なし':winners.length>1?'同点優勝！':s.humans===1&&won?'あなたの勝ち！':player(winners[0])+'の勝ち！';
 const list=seats.slice().sort((a,b)=>s.totals[b]-s.totals[a]).map(p=>{
  const {bonus,hit}=score(s,p);
  return `<div class="tally"><div>${portrait(p)}<strong>${player(p)}</strong><small>${p>=s.humans?'CPU':'人間'}</small></div>
  <div><div>中間 ${stamp(s.forecast[p])} <b>+${bonus}点</b></div><div>回答 ${s.guess[p].map(chip).join('')} <b>+${hit}点</b></div>${s.hints[p]?'<small>ヒント使用</small>':''}</div>
  <div><b>${s.totals[p]}点</b><small>${s.length>1?'今回 +'+pts[p]+'点':''}</small></div></div>`
 }).join('');
 const recap=seats.slice(0,s.humans).map(p=>{
  const d=deductions(perspective(s,p));
  if(s.humans===1)return reasoning(perspective(s,p),d);
  return `<p>${tag(p)}　最後の候補 ${d.possible.length}通<br>${d.possible.map(chip).join(' ')}</p>`
 }).join('');
 app.innerHTML=`<section class="result"><img src="aurora.webp" alt=""><div class="stripe"></div><div class="inner">
 <div class="eyebrow">FLOE POST　/　${s.game} OF ${s.length}</div><h2>${message}</h2>
 <div class="found">消えた手紙　${chip(s.lost)} ${stamps[suit(s.lost)]}の${num(s.lost)}番</div>
 ${list}
 <details><summary>伏せ札と推理の答え合わせ</summary><p>港の公開札　${s.port.map(chip).join('')}</p>${s.log.map((h,t)=>logRow(h,t)).join('')}<h3>各自の記録と矛盾しない候補</h3>${recap}</details>
 ${s.length>1?`<details><summary>これまでの得点</summary>${s.results.map((r,t)=>`<p>第${t+1}局 ${chip(r.lost)}<br>${r.points.map((x,p)=>tag(p)+' '+x).join('　')}</p>`).join('')}</details>`:''}
 ${go(last?'again':'next',last?s.day?'今日の配達に再挑戦':'同じ設定でもう一度':'第'+(s.game+1)+'局へ')}
 ${btn('home','タイトルに戻る','pale')}</div></section>`;
 tone(won);window.scrollTo(0,0)
}
function respond(key){
 const [actName,arg,val]=key.split(':'),i=Number(arg);
 if(actName!=='sound')pop.close();
 switch(actName){
  case 'close':return;
  case 'sound':sound=!sound;save('sound',sound);soundLabel();tone();return;
  case 'home':home();return;
  case 'help':help();return;
  case 'setup':config={humans:i||1,level:'normal',length:1,day:i===0?today():''};setup();return;
  case 'config':config[arg]=arg==='level'?val:Number(val);setup();return;
  case 'resume':route();return;
  case 'start':start();return
 }
 if(!live||!s)return;
 if(s.phase==='result'){
  if(actName==='next'&&s.game<s.length){deal(s);route()}
  if(actName==='again'){config={humans:s.humans,level:s.level,length:s.length,day:s.day?today():''};start()}
  return
 }
 if(actName==='ready'){board();window.scrollTo(0,0);return}
 if(!visible)return;
 const p=user();
 switch(actName){
  case 'pick':selected=[i];board();break;
  case 'play':act(s,selected[0]);tone();route(p);break;
  case 'peek':act(s,i);s.review=p;tone();route(p);break;
  case 'continue':delete s.review;route(p);break;
  case 'predict':selected=[i];board();break;
  case 'forecast':act(s,selected[0]);tone();route(p);break;
  case 'note':
   if(s.phase==='answer'&&s.review==null){
    if(selected.includes(i))selected=selected.filter(c=>c!==i);
    else if(selected.length<2)selected.push(i);
    else{modal('回答は2通まで','<p>先に選んだマスをもう一度押すと、選択を解除できます。</p>'+btn('close','戻る'));return}
   }else{
    s.notes[p][i]=(s.notes[p][i]+1)%3;persist()
   }
   board();break;
  case 'hint':
   if(highlight){highlight=false;board();break}
   modal('記録から照合',`<p>順位、切手の種類数、同じ切手を出すルール、あなたが見た札を照合し、残る候補をすべて表示します。</p><p>メモは判定に含みません。結果にヒント使用と表示します。</p>${btn('reveal','候補を表示')}`);break;
  case 'reveal':highlight=s.hints[p]=true;persist();board();break;
  case 'why':{
   const frame=perspective(s,p);
   modal('推理帳の照合結果',reasoning(frame,deductions(frame))+btn('close','回答へ戻る'));break
  }
  case 'records':records();break;
  case 'answer':modal('回答を封じますか？',`<div class="answerStrip">${selected.map(chip).join('')}</div><p>的中で${selected.length===1?4:2}点。全員が答えるまで結果は秘密です。</p>${go('lock','この回答で確定する')}${btn('close','もう少し考える','pale')}`);break;
  case 'lock':act(s,selected);route(p);break
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-act]');
 if(el&&!el.disabled)respond(el.dataset.act)
});
$('back').addEventListener('click',e=>{if(live){e.preventDefault();home()}});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&live&&s.humans>1&&s.phase!=='result'){pop.close();curtain()}
});
soundLabel();home();
