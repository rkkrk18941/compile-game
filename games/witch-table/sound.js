'use strict';
const WWMusic=(()=>{
 const key='playroom.ww.sound.1',player=new Audio(),tracks=[
  ['midnight','真夜中の調合室','エレクトロスウィング','music/witch-1.mp3'],
  ['garden-ww','星降る薬草園','月夜のケルト幻想曲','music/witch-2.mp3'],
  ['battle-ww','魔女たちの決戦','シンフォニックロック','music/witch-3.mp3']
 ];
 const old=[],cfgSound={id:tracks[0][0],volume:28,on:false,enabled:true};
 let held=false,unlocked=false,revision=0,message='',catalogReady=false;
 const line=new Audio(),lastCue=new Map();
 function volume(){player.volume=cfgSound.volume/100*(line.paused?1:.34)}
 function speak(who,cue){
  if(!sound||!casting()||held||document.hidden||!window.WWCHARA?.[who])return;
  const key=(who+1)+'-'+cue,now=performance.now();
  if(cue!=='select'&&(!line.paused||now-(lastCue.get(key)??-Infinity)<(cue==='brew'?22000:9000)))return;
  const src=WWCAST.speech(who,cue);if(!src)return;
  lastCue.set(key,now);
  line.pause();line.src=src;
  line.play().catch(volume)
 }
 const current=()=>tracks.concat(old).find(t=>t[0]===cfgSound.id);
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(cfgSound))}catch{}};
 const wanted=()=>sound&&unlocked&&!held&&!document.hidden&&cfgSound.enabled&&cfgSound.volume>0&&!!current();
 function refresh(){
  $('audio').textContent=sound?'音 ON':'音 OFF';$('audio').setAttribute('aria-pressed',String(sound));
  $('music').classList.toggle('playing',!player.paused);
  const ui=$('tunes');if(!ui)return;
  const track=current();
  ui.querySelectorAll('[data-song]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.song===cfgSound.id&&cfgSound.enabled)));
  $('archive').value=old.includes(track)?track[0]:'';
  $('np').textContent=track?track[1]:'選曲中';
  $('state').textContent=message||(!sound?'全体の音がOFFです':held?'勝利ムービーを再生中':!cfgSound.enabled?'BGM停止中':!cfgSound.volume?'音量 0%':player.paused?'停止中':'再生中');
  $('levelValue').textContent=cfgSound.volume+'%';
  $('pauseSong').textContent=wanted()&&!message?'BGMを止める':'BGMを再生';
  $('allSound').textContent=sound?'全て消音':'音を出す';
 }
 function sync(){
  const id=++revision;message='';
  if(held||!sound||document.hidden)line.pause();
  volume();
  if(!wanted()){player.pause();refresh();return}
  const src=new URL(current()[3],document.baseURI).href;
  if(player.src!==src){player.pause();player.src=src}
  if(player.paused){
   message='読み込み中';
   player.play().then(()=>{if(id===revision){message='';refresh()}}).catch(()=>{if(id===revision){message='再生できません。もう一度お試しください';refresh()}})
  }
  refresh()
 }
 function wake(){
  unlocked=true;
  try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});WWSE.ready()}catch{}
 }
 function toggle(){
  sound=cfgSound.on=!sound;
  if(sound)wake();
  save();sync();if(sound)cue('hello')
 }
 function play(id){
  if(id)cfgSound.id=id;
  cfgSound.enabled=sound=cfgSound.on=true;
  if(!cfgSound.volume)cfgSound.volume=28;
  if($('tunes'))$('songVolume').value=cfgSound.volume;
  wake();save();sync()
 }
 function library(){
  const el=$('archive');if(!el)return;
  el.replaceChildren(new Option(old.length?'これまでの曲（'+old.length+'曲）':catalogReady?'曲一覧を取得できませんでした':'曲一覧を読み込み中',''));
  for(const [id,title] of old)el.add(new Option(title,id));
  el.disabled=!old.length;refresh()
 }
 function open(){
  modal(`<div id="tunes"><small>✦　MUSIC ROOM</small><h2>BGMを選ぶ</h2>
   <div class="now"><small id="state" role="status"></small><b id="np"></b></div>
   ${tracks.map(([id,title,style],i)=>`<button type="button" data-song="${id}"><i>0${i+1}</i><span><b>${title}</b><small>${style}</small></span></button>`).join('')}
   <select id="archive" aria-label="これまでの曲"></select>
   <label>BGM音量 <input type="range" min="0" max="100" id="songVolume" value="${cfgSound.volume}"><output id="levelValue"></output></label>
   <div class="actions"><button id="allSound"></button><button id="pauseSong" class="primary"></button></div>
   <p class="tip">「キャラあり」で対戦中のセリフも流れます。BGMを止めても効果音とボイスは残ります。</p></div>`);
  library();
  $('tunes').onclick=e=>{const b=e.target.closest('[data-song]');if(b)play(b.dataset.song)};
  $('archive').onchange=e=>{if(e.target.value)play(e.target.value);else refresh()};
  $('songVolume').oninput=e=>{cfgSound.volume=+e.target.value;save();sync()};
  $('allSound').onclick=toggle;
  $('pauseSong').onclick=()=>{if(wanted()&&!message){cfgSound.enabled=false;save();sync()}else play()};
 }
 function init(){
  line.id='voiceAudio';line.hidden=true;line.volume=.88;document.body.append(line);
  for(const e of ['playing','pause','ended','error'])line.addEventListener(e,volume);
  player.preload='none';player.loop=true;player.hidden=true;player.id='scoreAudio';document.body.append(player);
  try{const o=JSON.parse(localStorage.getItem(key));if(o){
   cfgSound.on=o.on===true;cfgSound.enabled=o.enabled!==false;
   if(Number.isInteger(o.volume)&&o.volume>=0&&o.volume<=100)cfgSound.volume=o.volume;
   if(typeof o.id==='string')cfgSound.id=o.id
  }}catch{}
  sound=cfgSound.on;
  import('../../assets/gemini-catalog.mjs?v=20261227r').then(({RECORDINGS})=>{
   const seen=new Set();
   for(const t of Object.values(RECORDINGS))if(!seen.has(t.url)){seen.add(t.url);old.push([t.id,t.title,t.style,t.url])}
   if(!current())cfgSound.id=tracks[0][0];
  }).catch(()=>{}).finally(()=>{catalogReady=true;library();sync()});
  const gesture=()=>{if(!sound||!player.paused&&audio?.state==='running')return;wake();if(wanted()&&player.paused)sync()};
  document.addEventListener('click',gesture,true);
  document.addEventListener('keydown',gesture,true);
  document.addEventListener('visibilitychange',sync);
  addEventListener('pagehide',()=>{revision++;line.pause();player.pause()});addEventListener('pageshow',sync);
  refresh()
 }
 return {init,open,toggle,speak,quiet(){line.pause()},hold(value){held=value;sync()}}
})();
