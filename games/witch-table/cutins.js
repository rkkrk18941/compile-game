'use strict';
// Presentation only. The match never waits for artwork, a transition or a tap.
const WWCutins=(()=>{
 const labels=['閃光','魔法陣','流星'];
 const palettes={
  24:['#e6dcff','#633f98'],
  0:['#61f5ed','#07566f'],1:['#ff90bf','#841038'],2:['#c3fb72','#245827'],
  3:['#ffbc45','#952411'],4:['#bbc0ff','#361c86'],6:['#ffb6d6','#862454'],
  9:['#9bfbd8','#105d50'],12:['#92bbff','#173790'],
  20:['#ffc6d3','#a43671'],21:['#9ee1ff','#165392'],23:['#ffd07a','#ba4825']
 };
 // A bar is an intentional line break on narrow displays. Text is independent of audio/movie cues.
 const lines={
  24:['パック、見ててね！','やった！|うまくいったわ！','もうひとつ、|いいかしら？','ちょっとだけ、|冷たくするわね。','スバル、見てた？','次は私の番ね。','すごーく|いい感じ！','あら、もう|いっぱいなの？','これで、どう？','魔法陣に、|あといくつ？','ふふっ、|大成功ね！'],
  12:[
   '覚悟はいいか？|俺は出来てる。','アリーヴェデルチ！','スティッキィ・|フィンガーズ！',
   'この味は……|ウソをついてる味だぜ','アリアリアリアリ|アリーヴェデルチ！','閉じろッ！|ジッパーッ！',
   '両方やるのが|幹部の務めだ。','ついて来い、|ジョルノ。','オレは自分の道を|行くぜ。','後悔はない。','これがオレの|覚悟だッ！'
  ],
  9:[
   'これ、毒です。','毒見なら、私が。','ああ……|いい痺れだ。','その茸、|捨てるんですか？',
   'できれば毒殺で|お願いします。','牛黄……！','壬氏さま、|顔が近いです。','間に合え、|間に合え！',
   'この匂い……|なるほど。','一口だけ。|ほんの一口だけ。','残りは薬に|しましょうか。'
  ],
  6:[
   '死になさい、バルス。','豚のように鳴きながら|死になさい。','はっ。|バルスのくせに。','ラムは優秀だもの。','レム、見ていた？',
   '褒めてあげるわ。|少しだけね。','バルス、|芋を蒸かしなさい。','千里眼を使うまでも|ないわね。','ロズワール様の|お望みとあれば。','フーラ。','ラムに勝つつもり|だったのかしら？'
  ],
  20:['わ、わァ……！','ヤーッ！','フッ……！','ウ……ウワッ！','エッ……エッ？','わァ……ァ……','ヤダッ！','もぐ……もぐ……','ウンッ！','ワッ！　ワッ！','フフッ……！'],
  21:['わッ、泣いちゃった！','なんとかなれーッ！','ってコト！？','なんか……|勝てそうじゃない？','やったねッ！','心がふたつある～','これって……|報酬！？','討伐成功ッ！','喜びがあるッ！','おいしいねッ！','一緒に帰ろッ！'],
  23:['お師匠！|やりましたッ！','働かせてくださいッ！','スーパー|アルバイターです！','お待たせしましたッ！','一丁あがりです！','おかわり、|いかがですか？','郎の味ですッ！','勉強の成果です！','はいッ！|よろこんで！','お酒の資格も|取りますッ！','お疲れさまですッ！'],
  0:['真珠の大潮！','潮が満ちるわ。','波に乗って！','一滴で十分よ。','ほら、あふれた。','真珠、見つけた！','引き波にご用心。','次の波が来るわよ。','深い海の底まで。','泡になって、弾けて！','お返しは波に乗せて。'],
  1:['薔薇の戴冠！','棘にはご注意を。','ごきげんよう。','一輪、差し上げるわ。','お茶の時間ですわ。','咲き誇りなさい！','甘い香りでしょう？','花びらを数えて。','お庭が満開ですわ。','赤がお似合いね。','最後の一輪は、私に。'],
  2:['目覚めの森！','芽が出たよ！','ほら、足もと。','根っこは正直だね。','森がざわめいてる。','キノコ、もうひとつ！','木の実が落ちたよ。','ここ、よく育つね。','蔦よ、伸びて！','種まきは大成功！','そろそろ収穫だね。'],
  3:['太陽の花火！','火力、全開！','熱いうちにどうぞ！','もう一発いくよ！','ぱーっといこう！','見て、この火花！','晴れたね！','真昼の一撃！','焦がさないでね！','燃えてきたっ！','特大のをご注文？'],
  4:['星を結ぶ月。','星がひとつ、増えた。','月が満ちる頃ね。','静かに、流れ星よ。','願いごとは決めた？','いい夢を。','今夜はよく見えるわ。','運命の星が動いた。','夜空に線を引いて。','月明かりを一滴。','次の星は、あそこ。']
 };
 const scriptFor=k=>lines[k]||[window.WWCHARA[k]?.spell||'魔法陣'];
 const duration=2200;
 let active,timer;
 function clear(){
  clearTimeout(timer);active?.remove();active=null
 }
 function strip(k,points,name,take,index){
  const meta=window.WWCHARA[k],mode=take-1;
  const [light,dark]=palettes[k]||palettes[k%5];
  const el=document.createElement('div');
  el.className='cut-strip cut-'+mode;
  el.style.setProperty('--lit',light);el.style.setProperty('--deep',dark);
  const pose=meta.stand&&!meta.roundArt&&mode!==1?2:0;
  const mood=k===20&&[0,4,5,6].includes(index)?'panic':mode===2?'normal':'happy';
  const parts=scriptFor(k)[index].split('|');
  const length=Math.max(...parts.map(s=>Array.from(s).length));
  el.style.setProperty('--quote-size',Math.min(5.6,37/length)+'cqw');
  if(points>9)el.className+=' cut-double';
  el.innerHTML='<div class="cut-band"></div><div class="cut-dial"></div>'+
   '<div class="cut-figure">'+CAST.preview(k,mood,pose)+'</div>'+
   '<div class="cut-title"><small><b></b><span></span></small><q></q></div><strong>+'+points+'<i>点</i></strong>'+
   '<div class="cut-stars" aria-hidden="true">✦<span>✧</span>✦</div>';
  el.querySelector('small span').textContent=name&&name!==CAST.name(k)?' ／ '+name:'';
  el.querySelector('q').textContent=parts.join('\n');
  el.querySelector('b').textContent=CAST.name(k);
  return el
 }
 function show(ps,gains){
  if(!casting()||cfg.cuts===false||document.hidden||window.WW_STILL||!$('show').hidden)return;
  const list=ps.filter((p,i)=>Number.isSafeInteger(gains[i])&&gains[i]>0&&CAST.order.includes(p.who));
  if(!list.length)return;
  clear();
  const box=active=document.createElement('div');
  box.id='score-cuts';box.setAttribute('role','status');
  box.style.setProperty('--rows',list.length);
  box.style.setProperty('--length',duration+'ms');
  for(const p of list){
   const take=CAST.drawTake('cut-'+p.who,3);
   const index=CAST.drawTake('cut-line-v1-'+p.who,scriptFor(p.who).length,true)-1;
   box.append(strip(p.who,gains[ps.indexOf(p)],p.name,take,index))
  }
  document.body.append(box);
  timer=setTimeout(clear,duration);return duration
 }
 // Only overflow from the forced draw counts here. A gift to one's own circle never does.
 const forcedSince=(ps,old)=>ps.map((p,i)=>Math.max(0,(p.forceGain||0)-(old?.[i]?.forceGain||0)));
 function force(ps,old){show(ps,forcedSince(ps,old))}
 function controls(){
  const on=cfg.cuts!==false;
  return '<div class="field cut-controls"><b>得点カットイン</b><div class="seg">'+
   btn('cuts:0','なし',on?'':'sel')+btn('cuts:1','あり',on?'sel':'')+'</div></div>'+
   btn('trycut','全キャラのカットインを見る　›','full')
 }
 function demo(k,take,index=0){
  if(!CAST.order.includes(k))k=myCharacter();
  if(!CAST.order.includes(k))k=CAST.order[0];
  if(![1,2,3].includes(take))take=1;
  const count=scriptFor(k).length;
  if(!Number.isInteger(index)||index<0||index>=count)index=0;
  const nav='trycut:'+k+':'+take+':';
  const arrows='<div class="cut-page">'+btn(nav+((index+count-1)%count),'‹ 前のセリフ')+
   '<span aria-live="polite">'+(index+1)+' / '+count+'</span>'+btn(nav+((index+1)%count),'次のセリフ ›')+'</div>';
  const sel=CAST.order.map(id=>btn('trycut:'+id+':'+take,CAST.tag(id)+'<small>'+CAST.name(id)+'</small>',id===k?'sel':'')).join('');
  const modes=labels.map((name,i)=>btn('trycut:'+k+':'+(i+1)+':'+index,name,i+1===take?'sel':'')).join('');
  const y=$('dialog').querySelector('.cut-demo')?$('dialog').scrollTop:0;
  modal('<h2>得点カットイン</h2><div class="cut-demo"></div>'+arrows+'<div class="seg cut-modes">'+modes+'</div>'+
   '<div class="cut-select">'+sel+'</div>'+
   (!g&&!N&&window.WWCHARA[k].panel?btn('panelwin:'+k+':'+take+':'+index,'▶ '+CAST.name(k)+'の勝利演出を見る','full cut-win'):'')+
   (!g&&!N?btn('usecut:'+k,CAST.name(k)+'を選んでカットインをオンにする','full primary'):'')+
   btn('places','表示設定に戻る','full'),true);
  $('dialog').querySelector('.cut-demo').append(strip(k,2,CAST.name(k),take,index));
  $('dialog').scrollTop=y
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
 return {clear,show,force,forcedSince,controls,demo}
})();
