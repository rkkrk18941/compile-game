'use strict';
/* ワーリング・ウィッチクラフト — the sounds of the table: wood, parchment, bubbles, iron, plucked strings, voices. se/spells.mp3 holds them one after
   the other, se/places.mp3 those for arriving somewhere. Both are made from scratch by se/make/make.py, which also prints this table.
   WWSE.play(name) takes one of the takes, not the same one twice in a row. The music and the spoken lines are in sound.js. */
const WWSE=(()=>{
 /* where each take begins in its file, and how long it is, in seconds */
 const TAKES={
  spells:{tok:[[0.05,0.1],[0.24,0.1],[0.43,0.099]],card:[[0.62,0.24],[0.95,0.24]],flip:[[1.28,0.395],[1.765,0.395]],lay:[[2.25,1.456]],reveal:[[3.795,2.858]],brew:[[6.743,1.662],[8.495,1.669],[10.254,1.666]],swap:[[12.011,0.565],[12.666,0.556]],back:[[13.312,1.171]],potion:[[14.572,1.662]],raven:[[16.324,1.875]],book:[[18.29,1.929]],drop:[[20.309,0.789]],hands:[[21.188,0.88]],pour:[[22.158,3.357]],score:[[25.605,2.348]],win:[[28.043,3.975]],knock:[[32.108,1.476]],hello:[[33.674,1.957]]},
  places:{"arrive-atelier":[[0.05,3.166]],"arrive-forest":[[3.306,3.161]],"arrive-tower":[[6.556,3.177]],"arrive-grave":[[9.824,3.166]],"arrive-lava":[[13.08,3.19]],"arrive-ice":[[16.36,3.175]],"arrive-sea":[[19.625,3.183]],"arrive-sakura":[[22.898,3.184]],"arrive-candy":[[26.172,3.168]],"arrive-cloud":[[29.431,3.178]],"arrive-desert":[[32.699,3.167]],"arrive-clock":[[35.956,3.185]]}
 };
 const files={},last={},since={};let out=null;
 const fileOf=name=>Object.keys(TAKES).find(f=>TAKES[f][name]);
 function load(f){
  if(files[f])return files[f];const x=files[f]={buffer:null,want:null};
  fetch('se/'+f+'.mp3?v='+(f==='places'?2:1)).then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status)).then(b=>new Promise((ok,no)=>audio.decodeAudioData(b,ok,no)))
   .then(b=>{x.buffer=b;const w=x.want;x.want=null;if(w&&performance.now()-w.t<1500)play(w.name)}).catch(e=>{console.warn('sounds',e);setTimeout(()=>{delete files[f]},20000)});
  return x
 }
 function play(name){
  if(!sound||!audio||document.hidden)return;const f=fileOf(name);if(!f)return;const x=load(f),now=performance.now();if(!x.buffer){x.want={name,t:now};return}
  // several at once, such as points for two people, come one after the other
  const s=since[name],n=s&&now-s.t<120?s.n+1:0;if(n>2)return;since[name]={t:n?s.t:now,n};
  const l=TAKES[f][name];let k=Math.floor(Math.random()*l.length);if(l.length>1&&k===last[name])k=(k+1)%l.length;last[name]=k;
  if(!out){out=audio.createGain();out.gain.value=.95;out.connect(audio.destination)}
  const src=audio.createBufferSource(),g=audio.createGain();src.buffer=x.buffer;src.playbackRate.value=f==='places'?1:.97+Math.random()*.06;g.gain.value=1-.25*n;src.connect(g).connect(out);src.start(audio.currentTime+.09*n,l[k][0],l[k][1])
 }
 return {play,ready(){if(audio)Object.keys(TAKES).forEach(load)}}
})();
