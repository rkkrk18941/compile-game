'use strict';
/* ワーリング・ウィッチクラフト — the characters. chara/chara.js says which pictures and movies there are; whatever is missing is
   filled with the stand-ins in chara/kari. Used by the game and by the page that shows the slots. */
const WWCAST=(()=>{
 const MOODS=['normal','panic','sleepy','happy'],here=new URL('chara/',document.currentScript.src),list=Array.isArray(window.WWCHARA)?window.WWCHARA:[];
 const BLANK='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
 const ready=new Map(),wait=new Map(),frames=new Map(),ears=new Set();
 const entry=k=>list[k]||{},own=(k,m)=>entry(k)[m]||entry(k).normal||'',stand=(k,m)=>`kari/${k%5+1}-${m}.svg`;
 const name=k=>String(entry(k).name||'').replace(/[<>&"'`]/g,'').slice(0,8);
 // Shuffle each witch and cue independently. Persist the remaining takes across matches.
 const draws=new Map(),version='20261227trio';
 function drawTake(key,count=3,lead=false){
  if(count<=1)return 1;
  const id='playroom.ww.takes.1.'+key;
  let saved=draws.get(id);
  if(!saved)try{saved=JSON.parse(localStorage.getItem(id))}catch{}
  const {last,rest}=saved||{};
  const values=Array.from({length:count},(_,i)=>i+1);
  let bag=Array.isArray(rest)&&rest.length&&rest.length<count&&new Set(rest).size===rest.length&&rest.every(v=>v!==last&&values.includes(v))?rest.slice():values;
  const choices=bag.filter(v=>v!==last);
  const pick=lead&&!saved?1:choices[Math.floor(Math.random()*choices.length)];
  const state={last:pick,rest:bag.filter(v=>v!==pick)};
  draws.set(id,state);try{localStorage.setItem(id,JSON.stringify(state))}catch{}
  return pick
 }
 const voice=(key,take)=>new URL('voice/'+key+(take>1?'-'+take:'')+'.mp3?v='+version,here).href;
 // A custom roster may supply one to five completed clips. Never pick an absent slot.
 function clips(k){return Array.isArray(entry(k).movies)?entry(k).movies.filter(Boolean).slice(0,5):[]}
 function nextMovie(k){
  const size=clips(k).length||((entry(k).movie||'').split('?')[0]===(k+1)+'-win.mp4'?3:1);
  return movie(k,drawTake((k+1)+'-win-'+size,size,!!entry(k).leadFirst))
 }
 function speech(k,cue){
  const pack=entry(k).lines;
  if(!pack)return cue==='start'?'':voice((k+1)+'-'+cue,drawTake((k+1)+'-'+cue));
  const files=Array.isArray(pack[cue])?pack[cue].filter(Boolean).slice(0,10):[];
  return files.length?new URL(files[drawTake(k+'-line-'+cue+'-'+files.length,files.length)-1],here).href:''
 }
 function movie(k,take=1){
  const files=clips(k);if(files.length)return new URL(files[take-1]||files[0],here).href;
  const file=entry(k).movie;
  if(!file)return '';
  if(take>1&&file.split('?')[0]===(k+1)+'-win.mp4')return new URL((k+1)+'-win-'+take+'.mp4?v='+version,here).href;
  return new URL(file,here).href
 }
 const img=u=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('missing '+u));i.src=new URL(u,here)});
 /* where the character is inside a picture of its own: an empty margin is cut off, the same way for every mood */
 function frame(k){
  if(!frames.has(k))frames.set(k,(async()=>{
   const f=own(k,'normal'),all={x:0,y:0,w:1,h:1,solid:false};if(!f)return all;
   try{
    const i=await img(f),n=96,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,n,n);const d=x.getImageData(0,0,n,n).data,a=(u,v)=>d[(v*n+u)*4+3];
    if([[1,1],[n-2,1],[1,n-2],[n-2,n-2]].every(([u,v])=>a(u,v)>240))return {...all,solid:true};      // no transparent background: shown as a round picture
    let l=n,r=0,t=n,b=0;for(let v=0;v<n;v++)for(let u=0;u<n;u++)if(a(u,v)>24){l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v)}
    if(r<=l||b<=t)return all;const p=1.5;l=Math.max(0,l-p);t=Math.max(0,t-p);r=Math.min(n,r+1+p);b=Math.min(n,b+1+p);return {x:l/n,y:t/n,w:(r-l)/n,h:(b-t)/n,solid:false}
   }catch{return all}
  })());return frames.get(k)
 }
 function draw(i,f){
  const c=document.createElement('canvas'),x=c.getContext('2d'),W=i.naturalWidth||512,H=i.naturalHeight||512,SIZE=Math.min(896,Math.max(320,Math.round(Math.max(W*f.w,H*f.h))));c.width=c.height=SIZE;x.imageSmoothingQuality='high';
  const sx=f.x*W,sy=f.y*H,sw=f.w*W,sh=f.h*H;
  if(f.solid){const s=Math.min(sw,sh);x.save();x.beginPath();x.arc(SIZE/2,SIZE/2,SIZE/2-5,0,7);x.clip();x.drawImage(i,sx+(sw-s)/2,sy+(sh-s)*.25,s,s,0,0,SIZE,SIZE);x.restore();x.beginPath();x.arc(SIZE/2,SIZE/2,SIZE/2-7,0,7);x.lineWidth=10;x.strokeStyle='#ffe3a3';x.stroke();return c}
  const s=Math.min(SIZE/sw,SIZE/sh);x.drawImage(i,sx,sy,sw,sh,(SIZE-sw*s)/2,SIZE-sh*s,sw*s,sh*s);return c
 }
 /* -> {canvas, url}. A missing file falls back to the stand-in, so a typing error in the table never leaves an empty seat. */
 // Each guest sheet holds four transparent, foot-aligned poses in mood order.
 const sheets=new Map(),detail={6:'ram',9:'mao',24:'emilia'},expressions=[6,1,7,0];
 const asset=file=>new URL('detail/'+file+'.webp',here).href;
 function sheet(file){
  if(!sheets.has(file))sheets.set(file,img(file));
  return sheets.get(file)
 }
 // High-detail faces and standing artwork have independent compositions.
 // Only the four moods needed on the board are decoded into reusable textures.
 function portraitTile(n){
  const top=n<4?0:444;
  return {x:Math.round(n%4*443.5)/1774,y:top/887,w:443/1774,h:443/887}
 }
 async function portraits(k,n){
  const file=detail[k],tile=portraitTile(expressions[n]);
  const [face,long]=await Promise.all([sheet(asset(file)),sheet(asset(file+'-long'))]);
  const near={x:tile.x+.021,y:tile.y,w:.208,h:.416};
  const full={x:n/4,y:0,w:.25,h:1};
  return [draw(face,tile),draw(long,full),draw(face,near)]
 }
 // Extra reaction tiles are fetched on demand. The browser shares one atlas
 // for the whole set, including the copies displayed on remote boards.
 function sticker(k,n){
  if(detail[k])return atlas(detail[k],n%4,Math.floor(n/4),2);
  if(k===12){
   const m=['happy','panic','sleepy','normal'][n-4];
   return m?preview(k,m,2):null
  }
  const trio=[20,21,23].indexOf(k);
  if(trio>=0){
   const x=[1,3,4,5].indexOf(n);
   return x>=0?atlas('trio',x,trio,3):n===2?tag(k,'panic'):null
  }
  if(k>=0&&k<5){
   const x=[2,3,4,5].indexOf(n);
   if(x>=0)return k<3?atlas('witches',x,k,3):atlas('duo',x,k-3,2)
  }
  return null
 }
 function atlas(file,x,y,rows){
  return '<span class="stamp-tile"><span style="background-image:url('+asset(file)+');background-size:400% '+rows*100+'%;background-position:'+x*100/3+'% '+y*100/(rows-1)+'%"></span></span>'
 }
 // Extra expressions are cosmetic. Keep the four game-state moods separate
 // so rules, speech and saved games never see the transient tap choices.
 const comic=['surprise','angry','love','bow'],bust=['sad','angry','grateful','flustered'];
 const specials=['wink','shy','excited','pout'];
 function tapMoods(k,pose=0){
  if(entry(k).roundArt)return MOODS.concat(comic,k===23?specials:[]);
  if(k<5||detail[k]&&pose!==1)return MOODS.concat(bust);
  return MOODS
 }
 function tapSource(k,m){
  if(k===23&&specials.includes(m))return ['shisa-taps',specials.indexOf(m),2,2];
  if(comic.includes(m)&&entry(k).roundArt)return ['trio',[20,21,23].indexOf(k)*4+comic.indexOf(m),4,3];
  if(bust.includes(m)){
   if(detail[k])return [detail[k],[2,3,4,5][bust.indexOf(m)],4,2];
   if(k<5)return [k<3?'witches':'duo',(k%3)*4+bust.indexOf(m),4,k<3?3:2]
  }
 }
 async function tapArt(k,src){
  const [file,n,cols,rows]=src,i=await sheet(asset(file));
  const tile={x:(n%cols)/cols,y:Math.floor(n/cols)/rows,w:1/cols,h:1/rows};
  if(entry(k).roundArt){
   // Crops stay inside a single cell, including surrounding reaction marks.
   const crop=(x,y,w)=>draw(i,{x:tile.x+x/cols,y:tile.y+y/rows,w:w/cols,h:w/rows});
   if(file==='shisa-taps')return [crop(.06,.01,.88),draw(i,tile),crop(.144,.048,.712)]
   return [crop(.027,.01,.946),draw(i,tile),crop(.097,.018,.806)]
  }
  if(detail[k]){
   const rect=portraitTile(n);
   return [draw(i,rect),null,draw(i,{...rect,x:rect.x+.021,w:.208,h:.416})]
  }
  return [draw(i,tile)]
 }
 async function poses(k,m){
  const n=Math.max(0,MOODS.indexOf(m));
  if(detail[k])try{return await portraits(k,n)}catch(e){console.warn(e.message)}
  const i=await sheet(entry(k).stand);
  const tile={x:(n%2)/2,y:Math.floor(n/2)/2,w:.5,h:.5};
  if(entry(k).roundArt){
   // Compact characters occupy a square rather than a tall standing pose.
   const crop=(left,top,size)=>draw(i,{x:tile.x+left,y:tile.y+top,w:size,h:size});
   return [crop(.03,.005,.44),draw(i,tile),crop(.072,.024,.356)]
  }
  const bust={...tile,x:tile.x+.0625,w:.375,h:.1875};
  // Square crop from the original sheet. Leave the hair and shoulders in frame.
  const side=k===12?184:168;
  const close={x:tile.x+.25-(side/2+(k===6?7:0))/i.naturalWidth,y:tile.y,w:side/i.naturalWidth,h:side/i.naturalHeight};
  let near;
  if(own(k,m))try{
   const [face,f]=await Promise.all([img(own(k,m)),frame(k)]);
   if(face.naturalWidth>side)near=draw(face,f)
  }catch(e){console.warn(e.message)}
  return [draw(i,bust),draw(i,tile),near||draw(i,close)]
 }
 function load(k,m){
  const id=k+':'+m;
  if(!wait.has(id))wait.set(id,(async()=>{
   let canvas,full,close;
   const src=tapSource(k,m);
   if(src)[canvas,full,close]=await tapArt(k,src);
   else if(entry(k).stand)try{[canvas,full,close]=await poses(k,m)}catch(e){console.warn(e.message)}
   if(!canvas){
   let i=null,f={x:0,y:0,w:1,h:1};const u=own(k,m);if(u)try{[i,f]=await Promise.all([img(u),frame(k)])}catch(e){console.warn(String(e.message||e))}
   if(!i){i=await img(stand(k,m));f={x:0,y:0,w:1,h:1}}
   canvas=draw(i,f)
   }
   const urlOf=async c=>{const b=await new Promise(ok=>c.toBlob(ok));return b?URL.createObjectURL(b):c.toDataURL()};
   const [url,long,near]=await Promise.all([canvas,full,close].map(c=>c&&urlOf(c)));
   const r={canvas,full,close,url,long,near};ready.set(id,r);
   if(near)document.querySelectorAll(`img[data-near="${id}"]`).forEach(e=>{e.src=near});
   if(r.long)document.querySelectorAll(`img[data-long="${id}"]`).forEach(e=>{e.src=r.long});
   document.querySelectorAll(`img[data-face="${id}"]`).forEach(e=>{e.src=r.url});ears.forEach(g=>g(k,m,canvas));return r
  })().catch(()=>null));
  return wait.get(id)
 }
 const tag=(k,m='normal',cls='')=>{const id=k+':'+m,r=ready.get(id);if(!r)load(k,m);return `<img class="face ${cls}" data-face="${id}" src="${r?r.url:BLANK}" alt="" draggable="false">`};
 const preview=(k,m='normal',pose=1)=>{
  if(pose===0)return tag(k,m);
  const source=pose===2?'near':'long';
  const id=k+':'+m,r=ready.get(id);if(!r)load(k,m);
  return `<img class="face" data-${source}="${id}" src="${r?.[source]||r?.url||BLANK}" alt="" draggable="false">`
 };
 // A fine parchment edge keeps small playing pieces legible against the dark tabletop.
 // Keep the gallery, selector and victory art at their original resolution.
 const canvas=(k,m,pose=0)=>{
  const r=ready.get(k+':'+m);
  if(!r){load(k,m);return null}
  const source=(pose===2?r.close:pose?r.full:null)||r.canvas;
  const key=source===r.close?'detail':source===r.full?'standing':'piece';
  if(!r[key]){
   const c=document.createElement('canvas'),x=c.getContext('2d'),SIZE=source.width,edge=Math.round(SIZE*(entry(k).stand?.009:.014));
   c.pose=entry(k).roundArt?('round'+pose):entry(k).stand?(pose===2?'close':pose?'full':'bust'):'';
   c.width=c.height=SIZE;x.imageSmoothingQuality='high';
   const stamp=(dx,dy)=>x.drawImage(source,edge+dx,edge+dy,SIZE-2*edge,SIZE-2*edge);
   for(let n=0;n<12;n++){const a=n*Math.PI/6;stamp((edge-1)*Math.cos(a),(edge-1)*Math.sin(a))}
   x.globalCompositeOperation='source-in';x.fillStyle='#ffdfa1';x.fillRect(0,0,SIZE,SIZE);
   x.globalCompositeOperation='source-over';stamp(0,0);r[key]=c
  }
  return r[key]
 };
 const all=ks=>{
  const loading=Promise.all(ks.flatMap(k=>MOODS.map(m=>load(k,m))));
  // Pre-fetch shared artwork after the normal game art without blocking play.
  loading.then(()=>{
   const files=new Set(ks.flatMap(k=>tapMoods(k).map(m=>tapSource(k,m)?.[0])));
   for(const f of files)if(f)sheet(asset(f)).catch(()=>{})
  });
  return loading
 };
 // Display order is independent of saved seat and ranking IDs.
 const order=Array.from({length:Math.max(5,list.length)},(_,k)=>k).filter(k=>k<5||list[k]).sort((a,b)=>(list[a]?.displayOrder??a)-(list[b]?.displayOrder??b));
 const count=order.length;
 return {MOODS,tapMoods,ready:(k,m)=>ready.has(k+':'+m),order,count,name,movie,nextMovie,speech,voice,drawTake,own,load,tag,preview,sticker,canvas,all,listen:f=>ears.add(f)}
})();
