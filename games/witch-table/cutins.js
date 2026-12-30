'use strict';
// Presentation only. The match never waits for artwork, a transition or a tap.
const WWCutins=(()=>{
 const labels=['閃光','魔法陣','流星'];
 const palettes={
  0:['#61f5ed','#07566f'],1:['#ff90bf','#841038'],2:['#c3fb72','#245827'],
  3:['#ffbc45','#952411'],4:['#bbc0ff','#361c86'],6:['#ffb6d6','#862454'],
  9:['#9bfbd8','#105d50'],12:['#92bbff','#173790'],
  20:['#ffc6d3','#a43671'],21:['#9ee1ff','#165392'],23:['#ffd07a','#ba4825']
 };
 let active,timer;
 function clear(){
  clearTimeout(timer);active?.remove();active=null
 }
 function strip(k,points,name,take){
  const meta=window.WWCHARA[k],mode=take-1;
  const [light,dark]=palettes[k]||palettes[k%5];
  const el=document.createElement('div');
  el.className='cut-strip cut-'+mode;
  el.style.setProperty('--lit',light);el.style.setProperty('--deep',dark);
  const pose=meta.stand&&!meta.roundArt&&mode!==1?2:0;
  const mood=mode===2?'normal':'happy';
  el.innerHTML='<div class="cut-band"></div><div class="cut-dial"></div>'+
   '<div class="cut-figure">'+CAST.preview(k,mood,pose)+'</div>'+
   '<div class="cut-title"><small></small><b></b></div><strong>+'+points+'<i>点</i></strong>'+
   '<div class="cut-stars" aria-hidden="true">✦<span>✧</span>✦</div>';
  el.querySelector('small').textContent=name&&name!==CAST.name(k)?name:meta.spell||'魔法陣';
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
  for(const p of list){
   const take=CAST.drawTake('cut-'+p.who,3);
   box.append(strip(p.who,gains[ps.indexOf(p)],p.name,take))
  }
  document.body.append(box);
  timer=setTimeout(clear,1450)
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
 function demo(k,take){
  if(!CAST.order.includes(k))k=myCharacter();
  if(!CAST.order.includes(k))k=CAST.order[0];
  if(![1,2,3].includes(take))take=1;
  const sel=CAST.order.map(id=>btn('trycut:'+id+':'+take,CAST.tag(id)+'<small>'+CAST.name(id)+'</small>',id===k?'sel':'')).join('');
  const modes=labels.map((name,i)=>btn('trycut:'+k+':'+(i+1),name,i+1===take?'sel':'')).join('');
  const y=$('dialog').querySelector('.cut-demo')?$('dialog').scrollTop:0;
  modal('<h2>得点カットイン</h2><div class="cut-demo"></div><div class="seg cut-modes">'+modes+'</div>'+
   '<div class="cut-select">'+sel+'</div>'+
   (!g&&!N?btn('usecut:'+k,CAST.name(k)+'を選んでカットインをオンにする','full primary'):'')+
   btn('places','表示設定に戻る','full'),true);
  $('dialog').querySelector('.cut-demo').append(strip(k,2,CAST.name(k),take));
  $('dialog').scrollTop=y
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
 return {clear,show,force,forcedSince,controls,demo}
})();
