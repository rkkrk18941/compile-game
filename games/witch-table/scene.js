/* ワーリング・ウィッチクラフト — the 3D table (three.js r160; the copy in assets/vendor first, a CDN as a fallback).
   World: y is up, the table top is y = 0, the person at this screen sits at the bottom (+z). The middle of their
   workbench is the origin. The neighbour who sends to them is on the left, the one they send to is on the right,
   and both workbenches face the viewer, so everything that matters this round is in one picture:
     left bench + recipes  ->  left cauldron  ->  own bench + recipes  ->  own cauldron  ->  right bench + recipes
   Next to its recipes sits the character of each seat, whose face shows how full the bench is.
   The page never moves single pieces. It hands over a snapshot of the table and a hint about what just happened,
   and sync() works out which cubes and cards have to travel where. Undo therefore animates by itself. */

const THREE_URLS=['../../assets/vendor/three-r160.module.min.js','https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js','https://unpkg.com/three@0.160.0/build/three.module.min.js'];
const CAP=[3,4,9,9,9],LET='BWRUG';
const SEAT=[['#1f6f78','#0f3140','#7fe3dc'],['#8a2f63','#3d1238','#ffa3d0'],['#3f7a3a','#17381f','#b6ef8e'],['#a5502a','#46190f','#ffc48f'],['#5146a3','#211a55','#b9b1ff']];
const CUBE=['#2c2538','#f3ece0','#e8433b','#2f80e4','#8fc52b'];
const TILE=['#b3a9c6','#f4eee2','#ffb9ac','#acd0ff','#d3e88f'],TEDGE=['#4a3f63','#9b8f7c','#c2473d','#2f6cc0','#6f9420'];
const C=.42,PX=.5,PZ=.54,BW=6.4,BD=3,BH=.14,CR=1.4;        // cube, slot pitch, board, card height / width
const FONT='"Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic",system-ui,sans-serif';
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,io=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,out=t=>1-Math.pow(1-t,3),back=t=>1+2.2*Math.pow(t-1,3)+1.2*Math.pow(t-1,2);
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const img=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
function rr(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}

/* ------------------------------------------------------------------ where things sit on a recipe card (card width = 1, centre = 0,0, up = +) */
function spots(n,base){
 const p=n<3?.36:n<4?.288:.25,one={1:[[0,0]],2:[[-.5,0],[.5,0]],3:[[-1,0],[0,0],[1,0]],4:[[-.5,.5],[.5,.5],[-.5,-.5],[.5,-.5]],5:[[-1,.5],[0,.5],[1,.5],[-.5,-.5],[.5,-.5]]}[n]||[];
 return one.map(([x,y])=>({x:x*p,y:base+y*p,s:n<3?.335:n<4?.274:.238}))
}
const inSpots=s=>spots(s.length,.215),outSpots=s=>spots(s.length,-.365);

export async function createTable(host,opt){
let T,err;
for(const u of THREE_URLS){try{T=await import(u);break}catch(e){err=e}}
if(!T)throw err;
const [pic,sig,places]=await Promise.all([img('ingredients.webp'),img('sigils.webp'),import('./fields.js'+new URL(import.meta.url).search)]);
const low=(navigator.hardwareConcurrency||4)<=4,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:!!opt.still});
const minRatio=Math.min(window.devicePixelRatio||1,1.5);
let ratio=Math.min(window.devicePixelRatio||1,low?2:2.5);renderer.setPixelRatio(ratio);
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
host.appendChild(renderer.domElement);renderer.domElement.style.touchAction='none';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.1,120);scene.add(camera);
scene.background=new T.Color('#1a0b22');scene.fog=new T.Fog('#1a0b22',26,62);
const tex=(c,o={})=>{const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=o.flat?1:Math.min(8,renderer.capabilities.getMaxAnisotropy());if(o.wrap){t.wrapS=t.wrapT=T.RepeatWrapping}return t};

/* ------------------------------------------------------------------ painting */
function tile(x,cx,cy,s,ch){ // one ingredient space; r g t are either/or, * is any
 const r=s*.2;
 if(ch==='*'){rr(x,cx-s/2,cy-s/2,s,s,r);const g=x.createLinearGradient(cx-s/2,cy-s/2,cx+s/2,cy+s/2);TILE.slice(1).concat(TILE[0]).forEach((c,i)=>g.addColorStop(i/4,c));x.fillStyle=g;x.fill();x.lineWidth=s*.05;x.strokeStyle='#7a4a24';x.stroke();x.fillStyle='#5b2a18';x.font=`900 ${s*.72}px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText('?',cx,cy+s*.04);return}
 const list={r:[2,3],g:[3,4],t:[2,4]}[ch]||[LET.indexOf(ch)];
 x.save();rr(x,cx-s/2,cy-s/2,s,s,r);x.clip();
 list.forEach((i,k)=>{
  x.save();
  if(list.length>1){x.beginPath();if(k){x.moveTo(cx+s/2,cy-s/2);x.lineTo(cx+s/2,cy+s/2);x.lineTo(cx-s/2,cy+s/2)}else{x.moveTo(cx-s/2,cy-s/2);x.lineTo(cx+s/2,cy-s/2);x.lineTo(cx-s/2,cy+s/2)}x.closePath();x.clip()}
  x.fillStyle=TILE[i];x.fillRect(cx-s/2,cy-s/2,s,s);x.globalCompositeOperation='multiply';
  const z=list.length>1?s*.62:s*.98,o=list.length>1?(k?s*.19:-s*.19):0;x.drawImage(pic,i*64+2,2,60,60,cx+o-z/2,cy+o-z/2,z,z);x.restore()
 });
 if(list.length>1){x.strokeStyle='#5b2a18';x.lineWidth=s*.045;x.beginPath();x.moveTo(cx+s/2,cy-s/2);x.lineTo(cx-s/2,cy+s/2);x.stroke()}
 x.restore();rr(x,cx-s/2,cy-s/2,s,s,r);x.lineWidth=s*.06;x.strokeStyle=list.length>1?'#5b2a18':TEDGE[list[0]];x.stroke()
}
function sigil(x,i,cx,cy,s){x.save();x.beginPath();x.arc(cx,cy,s/2,0,7);x.clip();x.drawImage(sig,i*42,0,42,42,cx-s/2,cy-s/2,s,s);x.restore();x.beginPath();x.arc(cx,cy,s/2,0,7);x.lineWidth=s*.07;x.strokeStyle='#ffe9b8';x.stroke()}
const W1=320,H1=W1*CR;
function paintCard(c){
 const k=cv(W1,H1),x=k.getContext('2d'),px=(a)=>W1/2+a*W1,py=b=>H1/2-b*W1;
 rr(x,2,2,W1-4,H1-4,26);let g=x.createLinearGradient(0,0,0,H1);if(c.id<0){g.addColorStop(0,'#c98a2b');g.addColorStop(.5,'#6d3a2a');g.addColorStop(1,'#3a2450')}else{g.addColorStop(0,'#8a2f86');g.addColorStop(.55,'#45306f');g.addColorStop(1,'#285079')}
 x.fillStyle=g;x.fill();x.lineWidth=5;x.strokeStyle='#ffd98f';x.stroke();
 const marks=[];c.marks.forEach((m,i)=>{for(let j=0;j<m;j++)marks.push(i)});
 // parchment
 const t=py(.485),b=py(-.655);x.beginPath();x.moveTo(20,t+8);x.quadraticCurveTo(26,t,40,t+2);x.lineTo(W1-34,t);x.quadraticCurveTo(W1-18,t+2,W1-20,t+16);x.lineTo(W1-18,b-14);x.quadraticCurveTo(W1-20,b,W1-36,b-1);x.lineTo(34,b);x.quadraticCurveTo(16,b,20,b-16);x.closePath();
 g=x.createLinearGradient(16,0,W1-16,0);g.addColorStop(0,'#c98f4d');g.addColorStop(.08,'#f3cf8e');g.addColorStop(.3,'#fff0c9');g.addColorStop(.75,'#ffe9b6');g.addColorStop(.93,'#efc27c');g.addColorStop(1,'#b87a3b');x.fillStyle=g;x.fill();x.lineWidth=3;x.strokeStyle='#8c5426';x.stroke();
 x.fillStyle='#ffeecb';x.font='900 46px Georgia,serif';x.textAlign='left';x.textBaseline='middle';
 if(c.id<0){x.font=`900 34px ${FONT}`;x.fillText('固有',20,py(.59))}else x.fillText(String(c.id).padStart(2,'0'),20,py(.592));
 if(marks.length>3)c.marks.forEach((m,i)=>{sigil(x,i,W1-34-(2-i)*66,py(.592),48);x.font='900 34px Georgia,serif';x.fillStyle='#fff';x.strokeStyle='#2b1238';x.lineWidth=7;x.textAlign='center';x.strokeText(m,W1-34-(2-i)*66-25,py(.56));x.fillText(m,W1-34-(2-i)*66-25,py(.56))});
 else marks.forEach((i,j)=>sigil(x,i,W1-38-(marks.length-1-j)*58,py(.592),52));
 x.textAlign='center';x.fillStyle='#6b3a1f';
 if(!c.a&&!c.b){x.font=`900 34px ${FONT}`;x.fillText('レシピなし',W1/2,py(.3));[0,1,2].forEach(i=>{sigil(x,i,px((i-1)*.27),py(-.02),74);x.font='900 34px Georgia,serif';x.fillStyle='#6b3a1f';x.fillText('×'+c.marks[i],px((i-1)*.27),py(-.24))});return k}
 const draw=(s,sp)=>sp.forEach((q,i)=>tile(x,px(q.x),py(q.y),q.s*W1*.95,s[i]));
 if(c.a)draw(c.a,inSpots(c.a));else{x.font=`900 40px ${FONT}`;x.fillText('無料',W1/2,py(.21))}
 if(c.b)draw(c.b,outSpots(c.b));else{x.font=`900 40px ${FONT}`;x.fillText('なし',W1/2,py(-.36))}
 // arrow; two heads when the card may be turned before it is played
 const ay=py(-.075),l=c.rev?40:20;x.strokeStyle=x.fillStyle=c.rev?'#a32f55':'#6b3a1f';x.lineWidth=7;x.lineCap='round';
 x.beginPath();x.moveTo(W1/2-l*(c.rev?1:0),ay-13);x.lineTo(W1/2-l*(c.rev?1:0),ay+4);x.stroke();x.beginPath();x.moveTo(W1/2-l*(c.rev?1:0)-14,ay+2);x.lineTo(W1/2-l*(c.rev?1:0)+14,ay+2);x.lineTo(W1/2-l*(c.rev?1:0),ay+19);x.fill();
 if(c.rev){x.beginPath();x.moveTo(W1/2+l,ay+16);x.lineTo(W1/2+l,ay-1);x.stroke();x.beginPath();x.moveTo(W1/2+l-14,ay+1);x.lineTo(W1/2+l+14,ay+1);x.lineTo(W1/2+l,ay-16);x.fill()}
 return k
}
function paintBack(){
 const k=cv(200,280),x=k.getContext('2d');rr(x,1,1,198,278,17);const g=x.createRadialGradient(100,140,10,100,140,170);g.addColorStop(0,'#b5377a');g.addColorStop(.55,'#5a1f63');g.addColorStop(1,'#2a1346');x.fillStyle=g;x.fill();x.lineWidth=4;x.strokeStyle='#ffd98f';x.stroke();
 x.translate(100,140);x.strokeStyle='#ffdf8fcc';x.lineWidth=2.5;[58,49].forEach(r=>{x.beginPath();x.arc(0,0,r,0,7);x.stroke()});for(let i=0;i<8;i++){x.rotate(Math.PI/4);x.beginPath();x.moveTo(0,-47);x.lineTo(7,-14);x.lineTo(0,0);x.lineTo(-7,-14);x.closePath();x.stroke()}
 x.beginPath();x.arc(0,0,9,0,7);x.fillStyle='#ffdf8f';x.fill();return k
}
const U=170; // pixels per unit on a workbench
function paintBench(seat){
 const k=cv(BW*U,BD*U),x=k.getContext('2d'),[a,b,hi]=SEAT[seat%5],X=v=>(v+BW/2)*U,Y=v=>(v+BD/2)*U;
 rr(x,3,3,BW*U-6,BD*U-6,34);const g=x.createRadialGradient(X(.6),Y(-.8),20,X(0),Y(0),BW*U*.62);g.addColorStop(0,a);g.addColorStop(1,b);x.fillStyle=g;x.fill();x.save();x.clip();
 x.globalAlpha=.5;for(let i=0;i<90;i++){x.fillStyle=i%3?hi:'#ffe9a8';const s=Math.random()*2.6+.6;x.beginPath();x.arc(Math.random()*BW*U,Math.random()*BD*U,s,0,7);x.fill()}
 x.globalAlpha=.16;x.strokeStyle=hi;x.lineWidth=5;for(let i=0;i<7;i++){const sx=Math.random()*BW*U;x.beginPath();x.moveTo(sx,BD*U);x.bezierCurveTo(sx+40,BD*U*.7,sx-70,BD*U*.4,sx+50*(i%2?1:-1),BD*U*.1);x.stroke()}
 x.globalAlpha=1;x.restore();
 for(let t=0;t<5;t++){
  const y=Y((t-2)*PZ);tile(x,X(-2.8),y,.47*U,LET[t]);
  for(let i=0;i<CAP[t];i++){const cx=X(-2.2+i*PX),s=.43*U;rr(x,cx-s/2,y-s/2,s,s,11);x.fillStyle='#0c0616a8';x.fill();x.lineWidth=4;x.strokeStyle=['#a99cc4','#e8dfcf','#ff8a7d','#7fb6ff','#bfe06a'][t]+'b8';x.stroke()}
 }
 // the witch's circle, where captured ingredients go
 x.save();x.translate(X(1.62),Y(-.81));x.strokeStyle='#ffe39a';x.fillStyle='#12061c9c';x.lineWidth=4;x.beginPath();x.arc(0,0,.53*U,0,7);x.fill();x.stroke();x.lineWidth=2;x.beginPath();x.arc(0,0,.46*U,0,7);x.stroke();
 x.beginPath();for(let i=0;i<=5;i++){const w=-Math.PI/2+i*4*Math.PI/5;x[i?'lineTo':'moveTo'](Math.cos(w)*.46*U,Math.sin(w)*.46*U)}x.stroke();x.restore();
 rr(x,5,5,BW*U-10,BD*U-10,32);x.lineWidth=6;x.strokeStyle='#ffd98fcc';x.stroke();return k
}
const V=110;
/* the numbers on a workbench: amount / room, plus what the recipes in play can use */
function paintInfo(x,s){
 x.clearRect(0,0,BW*V,BD*V);const X=v=>(v+BW/2)*V,Y=v=>(v+BD/2)*V;x.textBaseline='middle';x.lineJoin='round';
 for(let t=0;t<5;t++){
  const n=s.bench[t],full=n>=CAP[t],at=t===0?-.38:t===1?.12:2.66,y=Y((t-2)*PZ),soon=CAP[t]-n<=(t<2?1:2);
  x.textAlign='center';x.font='900 50px system-ui,sans-serif';const a=String(n),b='/'+CAP[t];const wa=x.measureText(a).width;x.font='800 29px system-ui,sans-serif';const wb=x.measureText(b).width,l=X(at)-(wa+wb)/2;
  if(soon&&n){rr(x,l-11,y-29,wa+wb+22,58,15);x.fillStyle=full?'#e0303c':'#d9731c';x.fill()}
  x.textAlign='left';x.lineWidth=7;x.strokeStyle='#0a0412d0';x.font='900 50px system-ui,sans-serif';x.strokeText(a,l,y+2);x.fillStyle='#fff';x.fillText(a,l,y+2);x.font='800 29px system-ui,sans-serif';x.strokeText(b,l+wa,y+8);x.fillStyle='#ffeccd';x.fillText(b,l+wa,y+8);
  const u=s.use&&s.use[t];
  if(s.use){const bx=X(-2.8)+.17*V+6,by=y-.17*V-4;
   if(u){x.beginPath();x.arc(bx,by,19,0,7);x.fillStyle='#ffd34d';x.fill();x.lineWidth=4;x.strokeStyle='#5a2a08';x.stroke();x.fillStyle='#4a1d05';x.textAlign='center';x.font='900 29px system-ui,sans-serif';x.fillText(u,bx,by+2)}
   else{x.fillStyle='#120818a6';rr(x,X(-2.8)-.25*V,y-.25*V,.5*V,.5*V,9);x.fill();x.strokeStyle='#ff9d9d';x.lineWidth=6;x.beginPath();x.moveTo(X(-2.8)-15,y-15);x.lineTo(X(-2.8)+15,y+15);x.moveTo(X(-2.8)+15,y-15);x.lineTo(X(-2.8)-15,y+15);x.stroke()}}
 }
 const p=s.circle.reduce((a,b)=>a+b,0);x.textAlign='center';x.font='900 46px Georgia,serif';x.lineWidth=8;x.strokeStyle='#0a0412d0';x.strokeText(p,X(2.5),Y(-.86));x.fillStyle=p>=4?'#ff9d8d':'#ffe58f';x.fillText(p,X(2.5),Y(-.86));x.font='800 25px Georgia,serif';x.strokeText('/ 5',X(2.86),Y(-.8));x.fillText('/ 5',X(2.86),Y(-.8))
}
function paintRune(){
 const k=cv(1024,1024),x=k.getContext('2d');x.translate(512,512);x.strokeStyle='#ffd989';x.shadowColor='#ff9f4a';x.shadowBlur=18;
 [500,470,330,318].forEach((r,i)=>{x.lineWidth=i%2?3:6;x.beginPath();x.arc(0,0,r,0,7);x.stroke()});x.lineWidth=4;
 for(let i=0;i<7;i++){const a=i*2*Math.PI/7;x.beginPath();x.moveTo(Math.cos(a)*318,Math.sin(a)*318);const b=a+3*2*Math.PI/7;x.lineTo(Math.cos(b)*318,Math.sin(b)*318);x.stroke()}
 for(let i=0;i<28;i++){x.save();x.rotate(i*Math.PI/14);x.translate(0,-400);x.lineWidth=5;x.beginPath();const q=i*7%5;x.moveTo(-14,30);x.lineTo(q*6-12,-30);x.lineTo(14,q*7-10);if(q%2)x.lineTo(-10,6);x.stroke();x.restore()}
 return k
}
function paintSwirl(){
 const k=cv(256,256),x=k.getContext('2d');x.translate(128,128);const g=x.createRadialGradient(0,0,4,0,0,128);g.addColorStop(0,'#fffbe0');g.addColorStop(.25,'#ffe0a0');g.addColorStop(.7,'#ffffff');g.addColorStop(1,'#c9c9c9');x.fillStyle='#8d8d8d';x.beginPath();x.arc(0,0,128,0,7);x.fill();
 x.strokeStyle='#fff';x.lineCap='round';for(let a=0;a<5;a++)for(let i=0;i<46;i++){const w=a*1.2566+i*.105,r=10+i*2.6;x.globalAlpha=.2+.5*(1-i/46);x.lineWidth=5+i*.26;x.beginPath();x.arc(Math.cos(w)*r,Math.sin(w)*r,3+i*.09,0,7);x.stroke()}
 x.globalAlpha=1;x.globalCompositeOperation='lighter';x.fillStyle=g;x.globalAlpha=.25;x.beginPath();x.arc(0,0,60,0,7);x.fill();return k
}
function paintFx(kind){ // what floats around a worried, sleepy or happy head
 const k=cv(96,96),x=k.getContext('2d');x.translate(48,48);x.lineJoin=x.lineCap='round';x.strokeStyle='#2a1230';x.lineWidth=7;x.beginPath();
 if(kind==='drop'){x.moveTo(0,-36);x.bezierCurveTo(12,-12,23,0,23,13);x.arc(0,13,23,0,Math.PI);x.bezierCurveTo(-23,0,-12,-12,0,-36);x.closePath();x.stroke();x.fillStyle='#8fdcff';x.fill();x.beginPath();x.ellipse(-8,12,5,9,0,0,7);x.fillStyle='#fff';x.fill()}
 else if(kind==='zed'){x.moveTo(-24,-26);x.lineTo(24,-26);x.lineTo(-24,26);x.lineTo(24,26);x.lineWidth=26;x.strokeStyle='#fff';x.stroke();x.lineWidth=13;x.strokeStyle='#6b7de0';x.stroke()}
 else{x.moveTo(0,-40);x.quadraticCurveTo(7,-7,40,0);x.quadraticCurveTo(7,7,0,40);x.quadraticCurveTo(-7,7,-40,0);x.quadraticCurveTo(-7,-7,0,-40);x.stroke();x.fillStyle='#ffe36b';x.fill()}
 return k
}
function glowTex(){const k=cv(128,128),x=k.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.25,'#ffffffa0');g.addColorStop(1,'#ffffff00');x.fillStyle=g;x.fillRect(0,0,128,128);return tex(k,{flat:1})}
function word(text,o={}){ // a line of text on a transparent strip, 4 : 1
 const k=cv(512,128),x=k.getContext('2d');x.textAlign='center';x.textBaseline='middle';let z=o.size||66;x.font=`900 ${z}px ${FONT}`;const m=x.measureText(text).width,top=o.max||444;if(m>top){z*=top/m;x.font=`900 ${z}px ${FONT}`}const w=Math.min(500,x.measureText(text).width+56);
 if(o.pill){rr(x,256-w/2,14,w,100,50);x.fillStyle=o.pill;x.fill();if(o.edge){x.lineWidth=6;x.strokeStyle=o.edge;x.stroke()}}
 x.lineWidth=12;x.lineJoin='round';x.strokeStyle=o.line||'#1a0820cc';if(!o.pill)x.strokeText(text,256,68);x.fillStyle=o.color||'#fff1cf';x.fillText(text,256,68);return k
}

/* ------------------------------------------------------------------ light and the room */
const hemi=new T.HemisphereLight('#ffe3d0','#3a1b52',1.35);scene.add(hemi);
const sun=new T.DirectionalLight('#fff0d6',2.1);sun.castShadow=true;sun.shadow.mapSize.set(low?1024:2048,low?1024:2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;sun.shadow.radius=3;scene.add(sun,sun.target);
const fire=new T.PointLight('#ff8a3c',26,15,1.7);scene.add(fire);
const rune=new T.Mesh(new T.PlaneGeometry(8.6,8.6),new T.MeshBasicMaterial({map:tex(paintRune()),transparent:true,opacity:.3,depthWrite:false,blending:T.AdditiveBlending}));rune.rotation.x=-Math.PI/2;rune.position.y=.012;scene.add(rune);
const glow=glowTex(),field=places.makeField(T,{scene,tex,glow,low,calm,rune,sun,fire,hemi,img}); // the place where the table stands: fields.js

/* ------------------------------------------------------------------ cubes: one instanced mesh per ingredient, one for the see-through ones */
function softBox(s,r,n=3){const g=new T.BoxGeometry(1,1,1,n,n,n),p=g.attributes.position,nr=g.attributes.normal,v=new T.Vector3(),q=new T.Vector3(),h=s/2-r;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).multiplyScalar(s);q.set(clamp(v.x,-h,h),clamp(v.y,-h,h),clamp(v.z,-h,h));v.sub(q).normalize();nr.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(q);p.setXYZ(i,v.x,v.y,v.z)}return g}
const cubeGeo=softBox(C,.055),NMAX=140,cubeMat=CUBE.map((c,i)=>new T.MeshStandardMaterial({color:c,roughness:i?.5:.34,metalness:i?0:.25,emissive:i?c:'#5a3f8a',emissiveIntensity:i?.1:.34}));
const solid=cubeMat.map(m=>{const s=new T.InstancedMesh(cubeGeo,m,NMAX);s.castShadow=s.receiveShadow=true;s.frustumCulled=false;s.count=0;scene.add(s);return s});
const ghostMesh=new T.InstancedMesh(cubeGeo,new T.MeshBasicMaterial({transparent:true,opacity:.5,depthWrite:false}),160);ghostMesh.frustumCulled=false;ghostMesh.count=0;ghostMesh.renderOrder=3;scene.add(ghostMesh);
const ghostEdge=new T.InstancedMesh(new T.PlaneGeometry(C*1.2,C*1.2),new T.MeshBasicMaterial({map:(()=>{const k=cv(64,64),x=k.getContext('2d');rr(x,5,5,54,54,12);x.lineWidth=6;x.setLineDash([11,8]);x.strokeStyle='#fff';x.stroke();return tex(k)})(),transparent:true,depthWrite:false}),160);ghostEdge.frustumCulled=false;ghostEdge.count=0;ghostEdge.renderOrder=4;scene.add(ghostEdge);
/* a golden frame around every ingredient that the open recipe would use */
const markMesh=new T.InstancedMesh(new T.PlaneGeometry(C*1.5,C*1.5),new T.MeshBasicMaterial({map:(()=>{const k=cv(96,96),x=k.getContext('2d');x.shadowColor='#ffb52e';x.shadowBlur=13;x.lineWidth=9;x.strokeStyle='#fff3a8';rr(x,17,17,62,62,14);x.stroke();x.stroke();return tex(k)})(),transparent:true,depthWrite:false,depthTest:false,toneMapped:false}),12);markMesh.frustumCulled=false;markMesh.count=0;markMesh.renderOrder=6;scene.add(markMesh);
const cubes=[];let cubesDirty=true;           // {t, zone key, x y z, s, r}
const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P3=new T.Vector3(),S3=new T.Vector3(),COL=new T.Color();
function writeCubes(){
 const n=[0,0,0,0,0];for(const c of cubes){if(n[c.t]>=NMAX||c.s<=.01)continue;E.set(c.rx||0,c.r||0,c.rz||0);M.compose(P3.set(c.x,c.y,c.z),Q.setFromEuler(E),S3.setScalar(c.s));solid[c.t].setMatrixAt(n[c.t]++,M)}
 solid.forEach((m,i)=>{m.count=n[i];m.instanceMatrix.needsUpdate=true});cubesDirty=false
}
let ghosts=[];
function writeGhosts(time){
 let n=0;const wave=.86+.1*Math.sin(time*3.4);for(const g of ghosts){if(n>=160)break;E.set(0,0,0);M.compose(P3.set(g.x,g.y,g.z),Q.setFromEuler(E),S3.setScalar(g.s*wave));ghostMesh.setMatrixAt(n,M);ghostMesh.setColorAt(n,COL.set(g.bad?'#ff3b4a':g.t===0?'#8d74c9':CUBE[g.t]));
  E.set(-Math.PI/2,0,0);M.compose(P3.set(g.x,g.y+C*.52*g.s,g.z),Q.setFromEuler(E),S3.setScalar(g.s));ghostEdge.setMatrixAt(n,M);ghostEdge.setColorAt(n,COL.set(g.bad?'#ff6b73':'#fff6d8'));n++}
 let m=0;for(const c of cubes){if(!c.up||c.gone||m>=12)continue;E.set(-Math.PI/2,0,0);M.compose(P3.set(c.x,c.y+C*.53*c.s,c.z),Q.setFromEuler(E),S3.setScalar(c.s*(1.02+.07*Math.sin(time*6))));markMesh.setMatrixAt(m++,M)}markMesh.count=m;markMesh.instanceMatrix.needsUpdate=true;
 ghostMesh.count=ghostEdge.count=n;ghostMesh.instanceMatrix.needsUpdate=ghostEdge.instanceMatrix.needsUpdate=true;if(ghostMesh.instanceColor)ghostMesh.instanceColor.needsUpdate=ghostEdge.instanceColor.needsUpdate=true
}

/* ------------------------------------------------------------------ cards */
function cardGeo(){
 const w=1,h=CR,r=.075,s=new T.Shape();s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
 const g=new T.ShapeGeometry(s,5),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)+.5,p.getY(i)/h+.5);return g
}
const cGeo=cardGeo(),edgeGeo=softBox(1,.02,1),faceTex=new Map(),backMat=new T.MeshStandardMaterial({map:tex(paintBack()),roughness:.6}),edgeMat=new T.MeshStandardMaterial({color:'#e9d6b0',roughness:.8});
const faceKey=c=>c.id+(c.flip?'r':'')+(c.set?c.a+'-'+c.b:'');
function textureOf(c){const k=faceKey(c);let t=faceTex.get(k);if(!t){t=tex(paintCard(c));faceTex.set(k,t)}return t}
const haloMat=new T.MeshBasicMaterial({map:(()=>{const k=cv(160,212),x=k.getContext('2d');x.shadowColor='#ffd34d';x.shadowBlur=22;x.lineWidth=9;x.strokeStyle='#ffe07a';rr(x,24,24,112,164,14);x.stroke();x.stroke();return tex(k)})(),transparent:true,depthWrite:false,blending:T.AdditiveBlending});
const openMat=haloMat.clone();openMat.color.set('#7dffef');
const LIT=.34; // recipes shine a little by themselves, so that they stay readable at the far end
function newCard(c){
 const g=new T.Group(),f=new T.Mesh(cGeo,new T.MeshStandardMaterial({map:textureOf(c),emissiveMap:textureOf(c),emissive:'#ffffff',emissiveIntensity:LIT,roughness:.8,toneMapped:false})),b=new T.Mesh(cGeo,backMat),e=new T.Mesh(edgeGeo,edgeMat),h=new T.Mesh(new T.PlaneGeometry(1.36,1.36*212/160),haloMat);
 f.position.z=.0125;b.rotation.y=Math.PI;b.position.z=-.0125;e.scale.set(.985,CR*.99,.022);h.position.z=-.004;h.visible=false;f.castShadow=e.castShadow=true;f.receiveShadow=true;g.add(f,b,e,h);
 g.userData={c,face:f,halo:h};scene.add(g);return g
}
function setFace(g,c){if(faceKey(g.userData.c)!==faceKey(c)){const m=g.userData.face.material;m.map=m.emissiveMap=textureOf(c);m.needsUpdate=true}g.userData.c=c}
// pose of a card: centre, width, tilt (0 = flat on the table), turn (1 = face up, 0 = face down), yaw
const flatQ=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0)),qa=new T.Quaternion(),qb=new T.Quaternion(),ax=new T.Vector3(1,0,0),ay=new T.Vector3(0,1,0),az=new T.Vector3(0,0,1);
function pose(g,p){g.position.set(p.x,p.y,p.z);g.scale.setScalar(p.w);if(p.q)g.quaternion.copy(p.q);else{g.quaternion.setFromAxisAngle(ay,p.yaw||0);g.quaternion.multiply(qa.copy(flatQ)).multiply(qb.setFromAxisAngle(ax,p.tilt||0));if(p.turn!==undefined&&p.turn<1)g.quaternion.multiply(qb.setFromAxisAngle(ay,Math.PI*(1-p.turn)))}g.userData.pose=p}

/* ------------------------------------------------------------------ cauldrons */
const potBody=new T.LatheGeometry([[0,.06],[.34,.07],[.62,.17],[.78,.38],[.79,.58],[.7,.74],[.66,.8],[.74,.84],[.77,.88],[.74,.92],[.66,.92],[.63,.86],[.62,.7],[0,.66]].map(p=>new T.Vector2(p[0],p[1])),40);
const iron=new T.MeshStandardMaterial({color:'#2a3158',roughness:.38,metalness:.62}),brass=new T.MeshStandardMaterial({color:'#e0a24a',roughness:.3,metalness:.85,emissive:'#5a2f08',emissiveIntensity:.35}),swirl=tex(paintSwirl());
function newPot(seat){
 const g=new T.Group(),b=new T.Mesh(potBody,iron);b.castShadow=b.receiveShadow=true;g.add(b);
 const ring=new T.Mesh(new T.TorusGeometry(.745,.035,8,44),brass);ring.rotation.x=Math.PI/2;ring.position.y=.9;g.add(ring);const belt=new T.Mesh(new T.TorusGeometry(.8,.022,6,44),brass);belt.rotation.x=Math.PI/2;belt.position.y=.48;g.add(belt);
 for(const s of [-1,1]){const h=new T.Mesh(new T.TorusGeometry(.17,.035,8,22),brass);h.position.set(s*.9,.6,0);h.castShadow=true;g.add(h)}
 for(let i=0;i<3;i++){const l=new T.Mesh(new T.ConeGeometry(.1,.3,9),iron),a=i*2.094+.5;l.position.set(Math.cos(a)*.5,.08,Math.sin(a)*.5);l.rotation.x=Math.PI;g.add(l)}
 const liq=new T.Mesh(new T.CircleGeometry(.655,40),new T.MeshBasicMaterial({map:swirl,color:SEAT[seat%5][2]}));liq.rotation.x=-Math.PI/2;liq.position.y=.78;g.add(liq);
 const aura=new T.Sprite(new T.SpriteMaterial({map:glow,color:SEAT[seat%5][2],transparent:true,opacity:.36,depthWrite:false,blending:T.AdditiveBlending}));aura.scale.set(2.7,1.9,1);aura.position.y=1.05;g.add(aura);
 g.userData={liq,aura};scene.add(g);return g
}
const inPot=i=>{const a=i*2.399,r=i<1?0:Math.min(.44,.17*Math.sqrt(i));return {x:Math.cos(a)*r,y:.86+Math.floor(i/9)*.24+(i%3)*.035,z:Math.sin(a)*r,s:.74,r:a}};

/* ------------------------------------------------------------------ seats */
let seats=[],n=0,me=0,wide=false,short=0;         // short: 0 on a tall phone screen, 1 on a low one
let spread=-1;                                   // the seat across that is being looked at, see place()
const trio=()=>n===4&&!wide;let row=.6;           // on an upright phone the three others sit side by side, all the same size: row, see share()
const benchArt=[];                               // painted once per seat colour and kept
/* give back what belongs to one game only */
function leave(q){clearTimeout(q.doll.tapTimer);scene.remove(q.g,q.pot);q.cards.forEach(o=>drop(o.g));for(const o of [q.g,q.pot])o.traverse(m=>{if(m.geometry&&m.geometry!==potBody&&m.geometry!==cGeo)m.geometry.dispose()});q.t.dispose();q.info.material.dispose();scene.remove(q.doll.g);const n=q.doll.plate.material;if(n.map)n.map.dispose();n.dispose();[q.doll.body,...q.doll.fx].forEach(m=>m.material.dispose())}
function newSeat(i,tone){
 const g=new T.Group(),top=new T.Mesh(new T.PlaneGeometry(BW,BD),new T.MeshStandardMaterial({map:benchArt[tone]||(benchArt[tone]=tex(paintBench(tone))),roughness:.7,transparent:true,alphaTest:.4})),body=new T.Mesh(softBox(1,.05,1),new T.MeshStandardMaterial({color:SEAT[tone%5][1],roughness:.7}));
 top.rotation.x=-Math.PI/2;top.position.y=BH;top.receiveShadow=true;body.scale.set(BW-.04,BH*2-.02,BD-.04);body.castShadow=body.receiveShadow=true;g.add(body,top);
 const k=cv(BW*V,BD*V),t=tex(k),info=new T.Mesh(new T.PlaneGeometry(BW,BD),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false}));info.rotation.x=-Math.PI/2;info.position.set(0,BH+C+.03,.2);info.renderOrder=5;g.add(info);
 const hit=new T.Mesh(new T.BoxGeometry(BW,.3,BD),new T.MeshBasicMaterial({visible:false}));hit.userData.seat=i;g.add(hit);
 scene.add(g);return {i,tone,g,body,top,info,k,x:k.getContext('2d'),t,hit,pot:newPot(tone),doll:newDoll(i),cards:[],place:null,sig:''}
}
const rel=i=>(i-me+n)%n;
let DOLL=opt.cast?1.62:0,STRIP=DOLL?0:.6;         // the room of the character beside the recipes, in units of the seat. Without characters the name gets a strip behind the bench.
const edge=r=>r===n-1?-1:1;                      // on which side of the recipes: outside for the neighbours, right for the person at this screen
// Keep the old footprint through 145%. Only the local guest needs extra room.
const localGuest=r=>!r&&DOLL&&snap&&opt.guest?.(snap.seats[me]?.who);
const guestScale=()=>opt.portraitScale?.()||1;
const extraSpace=r=>localGuest(r)?Math.max(0,guestScale()-1.45):0;
function dollWidth(r){
 const base=DOLL+1.5*extraSpace(r);
 if(!localGuest(r)||!opt.closeUp?.())return base;
 // Broader shoulders need more lateral clearance. Keep the space for the recipes on the left.
 return Math.max(base,DOLL*1.02*guestScale());
}
function cardRow(r,m){ // width of a card, cards per row, rows, for m recipes in play
 if(!DOLL){const l=m>5?2:1,per=l>1?Math.ceil(m/2):Math.max(m,3),w=Math.min(l>1?1.22:m>4?1.2:m>3?1.45-.12*short:r===0?1.6-.18*short:1.8-.25*short,(BW-.05)/per-.07);return {w,h:w*CR,lines:l,per}}
 const lines=m>4?2:1,per=lines>1?Math.ceil(m/2):Math.max(m,3),w=Math.min(m>3?1.2:r===0?1.5-.1*short:1.72-.2*short,(BW-dollWidth(r)-.05)/per-.07);return {w,h:w*CR,lines,per}
}
function depth(r,m){const c=cardRow(r,m),tall=localGuest(r);return Math.max(DOLL?1.66+DOLL*1.02*(tall?Math.max(1.45,guestScale()):1)/.9:3.1,1.62+STRIP+c.lines*(c.h+.1))} // from the middle of the bench to behind the recipes and the character
/* Where a seat's bench stands. Everybody is always in the picture: the person at this screen in front, the two neighbours next to
   each other, and whoever is left between them or, where there is no room for that, in a row of their own right behind them. */
const lane=counts=>depth(0,counts[me])+1.32-.32*short+(trio()?.18*(1-short):0);  // how far away the line is on which the cauldrons stand
function place(i,counts){
 const r=rel(i);if(!r)return {x:0,z:0,s:1};
 const mid=lane(counts);
 if(n===2)return wide?{x:7.1,z:-1.4,s:.98}:{x:0,z:-(mid+1.25+1.5*.88),s:.88};       // on a wide screen two players sit side by side
 const s=wide?.92:trio()?row:.668,x=wide?6.95:trio()?6.62*row:2.2,z=wide?-2.1:-(mid+1.3-.22*short+1.5*s);
 if(r===1)return {x,z,s};if(r===n-1)return {x:-x,z,s};if(trio())return {x:0,z,s};
 const a=across(counts),c=n-2-r;return {x:a.x+c*a.cell+a.col+BW/2*a.s,z:a.front-BD/2*a.s,s:a.s,...(spread===i?{}:a.above?{zone:a.zone}:{side:(a.cell-a.col-.12)/a.s-BW})}
}
/* The row across the table, from left to right for each seat: name and cauldron, workbench, recipes. At its right end stands the
   cauldron of the right neighbour, which will be poured into this row. Five players on an upright phone: the recipes go behind the
   benches, there is no room beside them. */
function across(counts){
 const mid=lane(counts),s=wide?.92:.668,back=(wide?-2.1:-(mid+1.3-.22*short+1.5*s))-depth(1,Math.max(1,counts[(me+1)%n],counts[(me+n-1)%n]))*s;
 const a=wide?(n===4?{s:.8,x:-6.5,cell:11.5,col:2.4,pot:.6,pz:.62,doll:1.8,dz:.95,tag:3.1,tz:.18}:{s:.68,x:-9.85,cell:9.2,col:2,pot:.5,pz:.52,doll:1.5,dz:.8,tag:2.6,tz:.14})
  :{s:.5,x:-4.75,cell:4.24,col:1.03,above:.96,zone:4.15,pot:.36,pz:.34,doll:1.04,dz:.5,tag:2.75,tz:2};
 a.back=back;a.front=(wide?Math.min(back,-(mid+.78)):back)-.15;a.top=a.front-Math.max(BD*a.s+(a.above||0),a.dz+a.doll/.92)-.04;a.end=a.x+(n-3)*a.cell+1.05;return a
}
function potPlace(i,counts){ // between its owner and the bench it will be poured on
 const r=rel(i),mid=.05-lane(counts);
 if(trio())return {x:[3.05,1.88,-1.88,-3.05][r],z:mid-(r%3?.3:0),s:r%3?.46:.84}; // from left to right: the left neighbour's (for this person), the one across, the right neighbour's, the own
 if(r===0)return {x:2.42,z:mid,s:.9};if(r===n-1)return {x:-2.42,z:mid,s:.9};
 if(n===3){const p=place(i,counts);return wide?{x:p.x+.6,z:p.z-(depth(r,counts[i])+.9)*p.s,s:.8}:{x:p.x+1.75,z:p.z-(depth(r,counts[i])+.75)*p.s,s:.66}}
 const a=across(counts);return r===1?{x:a.x+(n-3)*a.cell+.53,z:a.front-BD/2*a.s+.2*a.s,s:a.pot}:{x:a.x+(n-2-r)*a.cell+a.col/2,z:a.front-a.pz,s:a.pot}
}
const at=(p,x,y,z)=>({x:p.x+x*p.s,y:y*p.s,z:p.z+z*p.s});
function benchSlot(p,t,i){const e=i-CAP[t];return e<0?{...at(p,-2.2+i*PX,BH+C/2,(t-2)*PZ),s:p.s}:{...at(p,-2.2+(CAP[t]-1-e%CAP[t])*PX,BH+C*1.55+Math.floor(e/CAP[t])*C,(t-2)*PZ),s:p.s}}
function circleSlot(p,i){const a=-Math.PI/2+i%5*1.2566+(i>4?.6:0),l=Math.floor(i/5);return {...at(p,1.62+Math.cos(a)*.31,BH+.14+l*.27,-.81+Math.sin(a)*.31),s:.6*p.s,r:-a}}
function cardAt(p,r,j,m){
 if(p.side){ // beside the bench, in one line or two, whichever leaves them larger
  const one=Math.min(1.95,p.side/m-.08),two=Math.min(1.04,p.side/Math.ceil(m/2)-.08),l=two>one,w=l?two:one,per=l?Math.ceil(m/2):m,b=l&&j>=per?1:0;
  return {...at(p,BW/2+.17+(j-b*per+.5)*(w+.08),.03,l?(b-.5)*(w*CR+.08):0),w:w*p.s,yaw:0,turn:1}
 }
 if(p.zone){const w=Math.min(1.3,p.zone/m-.08);return {...at(p,BW/2-p.zone/2+(j-(m-1)/2)*(w+.08),.03,-(1.6+w*CR/2)),w:w*p.s,yaw:0,turn:1}}
 const c=cardRow(r,m),line=c.lines>1?Math.floor(j/c.per):0,k=j-line*c.per,here=c.lines>1?(line?m-c.per:c.per):m;return {...at(p,(k-(here-1)/2)*(c.w+.07)-edge(r)*dollWidth(r)/2,.03,-(1.6+STRIP+c.h/2+line*(c.h+.1))),w:c.w*p.s,yaw:0,turn:1}}

/* own arcana icons: three coins, lit when one more icon sets them off */
const coins=[0,1,2].map(i=>{const k=cv(160,160),t=tex(k),m=new T.Mesh(new T.CylinderGeometry(.44,.47,.1,40),[brass,new T.MeshStandardMaterial({map:t,roughness:.5,emissiveMap:t,emissive:'#ffffff',emissiveIntensity:.25}),brass]);m.rotation.y=Math.PI/2;m.castShadow=m.receiveShadow=true;m.visible=false;m.userData.tap={type:'coin',i};scene.add(m);return {m,k,x:k.getContext('2d'),t,v:-1}});
function setCoins(s){
 const z=seats[me].home.z,gap=trio()?.9:.97;
 coins.forEach((c,i)=>{c.m.visible=!!s.counts;if(!s.counts)return;c.m.position.set((i-1)*gap,.05,z);const v=s.counts[i],h=!!(s.hot&&s.hot[i]);if(c.v===v+(h?100:0))return;const x=c.x;
  if(c.v>=0&&v>c.v%100)burst(c.m.position.x,.3,z,['#ff8ac0','#c9b6ff','#8ff0d8'][i],14,.8);c.v=v+(h?100:0);x.clearRect(0,0,160,160);x.fillStyle=v%2||h?'#ffd34d':'#b79a6a';x.fillRect(0,0,160,160);sigil(x,i,80,80,134);
  x.font='900 78px Georgia,serif';x.textAlign='center';x.textBaseline='middle';x.lineWidth=17;x.lineJoin='round';x.strokeStyle='#1b0a26';x.strokeText(v,80,108);x.fillStyle=h?'#ffe45c':'#fff';x.fillText(v,80,108);c.t.needsUpdate=true})
}
const tags=[0,1].map(()=>{const m=new T.Mesh(new T.PlaneGeometry(3,.75),new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}));m.rotation.x=-Math.PI/2;m.renderOrder=2;m.visible=false;scene.add(m);return {m,s:''}});
function setTags(s){
 [[(me+n-1)%n,s.labels&&s.labels[0],'#8a3b14e0','#ffc48f'],[me,s.labels&&s.labels[1],'#0f5a52e0','#8ff5e0']].forEach(([i,text,pill,edge],k)=>{const t=tags[k];if(short>.5)text='';t.m.visible=!!text;if(!text)return;const h=seats[i].home;t.m.position.set(trio()?k?2.42:-2.42:h.x+(k?-.05:.05),.03,h.z+1.02);if(t.s!==text){t.s=text;if(t.m.material.map)t.m.material.map.dispose();t.m.material.map=tex(word(text,{pill,edge,size:50}));t.m.material.needsUpdate=true}})
}
/* ------------------------------------------------------------------ motion */
let clock=0,rush=false;const tweens=[];
function tween(ms,fn,o={}){if(rush||calm||opt.still===true||!ms&&!o.delay){fn(1,1);wake();return Promise.resolve()}return new Promise(done=>{tweens.push({a:clock+(o.delay||0),d:ms,fn,done,ease:o.ease||io});wake()})}
const pause=ms=>tween(ms,()=>{});
function runTweens(){for(let k=0;k<tweens.length;k++){const t=tweens[k];if(clock<t.a)continue;const p=t.d?Math.min(1,(clock-t.a)/t.d):1;t.fn(t.ease(p),p);if(p>=1){tweens.splice(k--,1);t.done()}}}
function hurry(){let guard=0;while(tweens.length&&guard++<400){const t=tweens.shift();t.fn(1,1);t.done()}cubesDirty=true;wake()}
function fly(c,to,o={}){
 const a={x:c.x,y:c.y,z:c.z,s:c.s,r:c.r||0},far=Math.hypot(to.x-a.x,to.z-a.z),arc=o.arc===undefined?.35+Math.min(1.7,far*.22):o.arc,spin=o.spin===undefined?(far>.6?Math.PI*2:0):o.spin;c.to=to;
 return tween(o.ms||Math.min(760,340+far*70),(e)=>{c.x=lerp(a.x,to.x,e);c.z=lerp(a.z,to.z,e);c.y=lerp(a.y,to.y,e)+arc*4*e*(1-e);c.s=lerp(a.s,to.s,e);c.r=lerp(a.r,to.r||0,e)+spin*e;c.rx=e<1?spin*.7*e*(1-e)*2:0;cubesDirty=true},{delay:o.delay,ease:o.ease||(t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2)})
}
function glide(g,to,o={}){ // sent somewhere else on the way, a card goes there from where it is
 const a=g.userData.pose||{x:to.x,y:to.y,z:to.z,w:to.w,tilt:0,turn:to.turn,yaw:0},way=g.userData.way=(g.userData.way||0)+1;if(o.instant){pose(g,to);return Promise.resolve()}
 const qs=g.quaternion.clone();pose(g,to);const qe=g.quaternion.clone(),pe=to;pose(g,a);const lift=o.lift||0;
 return tween(o.ms||420,e=>{if(g.userData.way!==way)return;g.position.set(lerp(a.x,to.x,e),lerp(a.y,to.y,e)+lift*4*e*(1-e),lerp(a.z,to.z,e));g.scale.setScalar(lerp(a.w,to.w,e));g.quaternion.slerpQuaternions(qs,qe,e);g.userData.pose=e<1?{...pe,x:g.position.x,y:g.position.y,z:g.position.z,w:g.scale.x,q:g.quaternion.clone()}:to},{delay:o.delay,ease:o.ease})
}
// sparks: a small pool of additive points
const SN=low?170:320,spk={p:new Float32Array(SN*3),v:new Float32Array(SN*3),c:new Float32Array(SN*3),l:new Float32Array(SN),i:0},sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(spk.p,3));sg.setAttribute('color',new T.BufferAttribute(spk.c,3));
const sparks=new T.Points(sg,new T.PointsMaterial({size:.22,map:glow,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));sparks.frustumCulled=false;scene.add(sparks);let alive=0;
function burst(x,y,z,color,k=16,pow=1){if(calm)return;COL.set(color);for(let j=0;j<k;j++){const i=spk.i++%SN,a=Math.random()*6.28,u=(.5+Math.random())*pow;spk.p.set([x,y,z],i*3);spk.v.set([Math.cos(a)*u,1.2*pow+Math.random()*1.8*pow,Math.sin(a)*u],i*3);spk.c.set([COL.r,COL.g,COL.b],i*3);spk.l[i]=.55+Math.random()*.5;alive=Math.max(alive,1.1)}wake()}
function runSparks(dt){if(alive<=0)return;alive-=dt;for(let i=0;i<SN;i++){if(spk.l[i]<=0){spk.p[i*3+1]=-9;continue}spk.l[i]-=dt;spk.v[i*3+1]-=4.6*dt;for(let k=0;k<3;k++){spk.p[i*3+k]+=spk.v[i*3+k]*dt;spk.c[i*3+k]*=.975}}sg.attributes.position.needsUpdate=sg.attributes.color.needsUpdate=true}

/* ------------------------------------------------------------------ the snapshot -> the table */
let snap=null;const arrows=[];
function targetOf(c,counts){ // where a cube belongs by its zone and index
 const p=seats[c.seat].place;
 if(c.zone==='bench'){const b=benchSlot(p,c.t,c.idx);if(c.up)b.y+=.3*p.s;return b}if(c.zone==='circle')return circleSlot(p,c.idx);
 if(c.zone==='pot'){const g=seats[c.seat].pot,q=inPot(c.idx),s=g.scale.x;return {x:g.position.x+q.x*s,y:g.position.y+q.y*s,z:g.position.z+q.z*s,s:q.s*s,r:q.r}}
 const o=seats[c.seat].cards.find(x=>x.key===c.card);if(!o)return {...at(p,0,.4,-2.4),s:p.s*.8};
 const q=c.spot,w=o.goal.w;return {x:o.goal.x+q.x*w,y:.05+C*.31*w/1.3+(c.pile||0)*.3*w+(c.up?.22*w:0),z:o.goal.z-q.y*w,s:Math.min(1,w*.72)*.86}
}
const outOf=o=>outSpots(o.c.b).map((s,i)=>({...s,ch:o.c.b[i]}));
function fits(ch,t){return ch==='*'||({r:'RU',g:'UG',t:'RG'}[ch]||ch).includes(LET[t])}
function takeSpot(seat,t,card){ // a free output space for a new ingredient
 const own=seats[seat].cards,list=card!==undefined&&own[card]?[own[card]]:own.filter(o=>o.used);
 for(const o of list){const sp=outOf(o),taken=cubes.filter(c=>c.zone==='out'&&c.seat===seat&&c.card===o.key).map(c=>c.spot.k);const k=sp.findIndex((s,i)=>fits(s.ch,t)&&!taken.includes(i));if(k>=0)return {card:o.key,spot:{...sp[k],k}}}
 const o=list[0]||own[0];return o?{card:o.key,spot:{x:(Math.random()-.5)*.4,y:-.35,k:-1},pile:1}:null
}
function onSpace(seat,q){ // the space the page names. q = {card, k, t}; without a card the ingredient lies beside the spaces
 const o=q.card!==null&&seats[seat].cards.find(o=>o.key===q.card);if(o)return {card:o.key,spot:{...outOf(o)[q.k],k:q.k},pile:0};
 const f=seats[seat].cards.find(o=>o.used)||seats[seat].cards[0];return {card:f?f.key:null,spot:{x:(Math.random()-.5)*.4,y:-.35,k:-1},pile:1}
}
/* s = {n, me, seats:[{name, bench, pot, out, laid, circle, cards:[{key,c,used,ready}], use, inc, bad}], names}
   out = how many products of each kind there are, laid = what lies on which recipe: [{card,k,t}], or null if only the numbers are known
   hint = {seat, card, kind:'brew'|'potion'|'raven'|'reveal'|'pour'|'deal', instant} */
function sync(s,hint={}){
 if(!['collect','pour','reveal'].includes(hint.kind))rush=false;
 if(!seats.length||n!==s.n)build(s);
 const first=!snap||hint.instant,jobs=[];me=s.me;const counts=s.seats.map(p=>p.cards.length);snap=s;if(Math.abs(lowness()-short)>.02)short=lowness();share(counts);
 // 1. benches, cauldrons and the camera's idea of the table
 for(const q of seats){
  const tone=(s.seats[q.i].who??q.i)%5;
  if(q.tone!==tone){
   q.tone=tone;q.doll.text='';
   q.body.material.color.set(SEAT[tone][1]);
   q.top.material.map=benchArt[tone]||(benchArt[tone]=tex(paintBench(tone)));
   for(const m of [q.pot.userData.liq,q.pot.userData.aura])m.material.color.set(SEAT[tone][2])
  }
  const p=place(q.i,counts),o=q.place;q.place=p;q.g.position.set(p.x,0,p.z);q.g.scale.setScalar(p.s);if(o&&!first&&Math.hypot(o.x-p.x,o.z-p.z)>.02){const g=q.g,a={...o};jobs.push(tween(480,e=>{g.position.set(lerp(a.x,p.x,e),0,lerp(a.z,p.z,e));g.scale.setScalar(lerp(a.s,p.s,e))}))}
  const u=potPlace(q.i,counts),g=q.pot,a={x:g.position.x,z:g.position.z,s:g.scale.x};
  if(first||!o){g.position.set(u.x,0,u.z);g.scale.setScalar(u.s)}else if(hint.kind!=='pour'&&Math.hypot(a.x-u.x,a.z-u.z)>.02)jobs.push(tween(480,e=>{g.position.set(lerp(a.x,u.x,e),0,lerp(a.z,u.z,e));g.scale.setScalar(lerp(a.s,u.s,e))}));
  q.home=u;const d=s.seats[q.i],sigNow=JSON.stringify([d.bench,d.circle,d.use]);if(sigNow!==q.sig){q.sig=sigNow;const late=!first&&hint.kind;const go=()=>{paintInfo(q.x,d);q.t.needsUpdate=true;wake()};late?pause(hint.kind==='pour'?900:330).then(go):go()}
 }
 const midZ=potPlace(me,counts).z;field.layout({wide,short,n,lane:-lane(counts)});rune.position.set(0,.012,midZ);fire.position.set(0,2.6,midZ+.4);
 // 2. recipes in play
 for(const q of seats){
  const d=s.seats[q.i],old=q.cards,r=rel(q.i);q.cards=d.cards.map((x,j)=>{
   let o=old.find(y=>y.key===x.key),fresh=!o;const goal=cardAt(q.place,r,j,d.cards.length);
   if(fresh){let g=held.get(x.key);if(g){held.delete(x.key)}else{g=newCard(x.c);const f=q.i===me?{x:0,y:.6,z:3}:{...at(q.place,0,1.4,-1)};pose(g,{x:f.x,y:f.y,z:f.z,w:goal.w*.8,turn:0,tilt:0,yaw:0})}o={key:x.key,g}}
   setFace(o.g,x.c);o.c=x.c;const moved=!o.goal||Math.abs(o.goal.x-goal.x)+Math.abs(o.goal.z-goal.z)+Math.abs(o.goal.w-goal.w)>.01||o.g.userData.pose.turn!==1,up=aloft&&aloft.g===o.g;o.goal=goal;o.used=x.used;o.ready=x.ready;
   if(up);else if(first)pose(o.g,goal);else if(fresh)jobs.push(glide(o.g,{...goal,turn:0},{ms:430,lift:.6}).then(()=>pause(hint.kind==='reveal'?260:60)).then(()=>glide(o.g,o.goal,{ms:360,lift:.7})).then(()=>{if(hint.kind==='reveal')burst(o.goal.x,.3,o.goal.z,'#ffd98f',9,.8)}));
   else if(moved)jobs.push(glide(o.g,goal,{ms:430}));
   const m=o.g.userData.face.material;const off=x.idle&&!x.ready&&!x.open;m.color.set(x.used?(x.open?'#e6dbea':q.i===me?'#a597ad':'#c4bac9'):off?'#cfc4d4':'#ffffff');m.emissiveIntensity=x.used?(x.open?.24:q.i===me?.09:.16):off?.17:LIT;o.g.userData.halo.visible=!!x.ready||!!x.open;o.g.userData.halo.material=x.open?openMat:haloMat;o.g.userData.tap={type:'card',seat:q.i,j};return o
  });
  for(const o of old)if(!q.cards.includes(o)){const g=o.g,a=g.userData.pose;jobs.push(tween(300,e=>{g.scale.setScalar(a.w*(1-e)+.001)}).then(()=>drop(g)))}
 }
 if(hint.kind==='reveal'){held.forEach(drop);held.clear()}
 // 3. cubes: keep what is right, move what is left over to where something is missing, make or dissolve the rest
 const want=[];s.seats.forEach((d,i)=>{for(const z of ['bench','out','pot','circle'])d[z].forEach((k,t)=>{want.push({seat:i,zone:z,t,k})})});
 const spare=[[],[],[],[],[]],need=[[],[],[],[],[]],lost=c=>c.zone==='out'&&!c.pile&&seats[c.seat].cards.some(o=>o.key===c.card&&!o.used)?1:0; // lies on a recipe that was taken back
 s.seats.forEach((d,i)=>{ // products: exactly the ones the page names stay where they are. Counting alone would mix up what a recipe takes and what it makes of the same kind
  if(!d.laid)return;const have=cubes.filter(c=>c.seat===i&&c.zone==='out');
  for(const q of d.laid){const j=have.findIndex(c=>c.t===q.t&&(q.card===null?c.pile:!c.pile&&c.card===q.card&&c.spot&&c.spot.k===q.k));if(j>=0)have.splice(j,1);else need[q.t].push({seat:i,zone:'out',t:q.t,k:1,idx:0,lay:q})}
  for(const c of have)spare[c.t].push(c)
 });
 for(const w of want){if(w.zone==='out'&&s.seats[w.seat].laid)continue;const have=cubes.filter(c=>c.seat===w.seat&&c.zone===w.zone&&c.t===w.t).sort((a,b)=>lost(a)-lost(b)||a.idx-b.idx);while(have.length>w.k)spare[w.t].push(have.pop());for(let k=have.length;k<w.k;k++)need[w.t].push({...w,idx:k})}
 let order=0;const moved=new Set();
 for(let t=0;t<5;t++){
  for(const w of need[t]){
   // nearest story first: same seat, then the seat before it (poured), then anything
   const rank=c=>(c.seat===w.seat?0:(c.seat+1)%n===w.seat&&c.zone==='pot'?1:c.seat===(w.seat+1)%n&&w.zone==='circle'?2:9)+(c.zone==='out'&&w.zone==='pot'?-.5:0);
   let b=-1,br=8;if(!(w.lay&&hint.kind==='brew'))spare[t].forEach((c,k)=>{const x=rank(c);if(x<br){br=x;b=k}}); // what a recipe takes is used up, what it makes is new
   if(b>=0){const c=spare[t].splice(b,1)[0];c.from=c.zone;Object.assign(c,{seat:w.seat,zone:w.zone,idx:w.idx,card:null,spot:null,pile:0});if(w.zone==='out')Object.assign(c,w.lay?onSpace(w.seat,w.lay):takeSpot(w.seat,t,hint.card));moved.add(c)}
   else{const c={t,seat:w.seat,zone:w.zone,idx:w.idx,x:0,y:0,z:0,s:.01,r:0,born:true};if(w.zone==='out')Object.assign(c,w.lay?onSpace(w.seat,w.lay):takeSpot(w.seat,t,hint.seat===w.seat?hint.card:undefined));cubes.push(c);moved.add(c)}
  }
 }
 for(const c of cubes)if(lost(c)&&!spare[c.t].includes(c)){const k=c.t;c.card=null;Object.assign(c,{spot:null,pile:0},takeSpot(c.seat,k));moved.add(c)}
 // numbering inside the circle and the cauldron runs over all kinds together
 s.seats.forEach((_,i)=>{for(const z of ['circle','pot']){const l=cubes.filter(c=>c.seat===i&&c.zone===z&&!spare[c.t].includes(c));l.sort((a,b)=>(a.pos??99)-(b.pos??99));l.forEach((c,k)=>{c.idx=k;c.pos=k})}for(let t=0;t<5;t++)cubes.filter(c=>c.seat===i&&c.zone==='bench'&&c.t===t&&!spare[t].includes(c)).sort((a,b)=>a.idx-b.idx).forEach((c,k)=>c.idx=k)});
 const gone=spare.flat(),plan=s.plan;
 for(const c of cubes)c.up=!!plan&&c.seat===me&&!spare[c.t].includes(c)&&(c.zone==='bench'?c.idx>=s.seats[me].bench[c.t]-plan.bench[c.t]:c.zone==='out'&&plan.lay.some(q=>q.t===c.t&&(q.card===null?c.pile:!c.pile&&q.card===c.card&&c.spot&&q.k===c.spot.k)));
 // cubes that a recipe uses up fly onto the spaces for their kind and burst
 const src=hint.card!==undefined&&seats[hint.seat]?seats[hint.seat].cards[hint.card]:null,ins=src?inSpots(src.c.a):[],open=src?Array.from(src.c.a):[];
 gone.forEach((c,k)=>{
  let j=open.indexOf(LET[c.t]);if(j<0)j=open.findIndex(ch=>ch&&fits(ch,c.t));if(j<0)j=k%Math.max(1,ins.length);open[j]=0;
  c.gone=true;const w=src?src.goal.w:1,q=ins[j];
  const to=hint.kind==='raven'?{x:c.x+(Math.random()-.5)*2,y:5.5,z:c.z-3,s:.5}:src&&q?{x:src.goal.x+q.x*w,y:.24,z:src.goal.z-q.y*w,s:Math.min(1,w*.72)*.86}:{x:c.x,y:c.y+.9,z:c.z,s:.05};
  const end=()=>{const x=cubes.indexOf(c);if(x>=0)cubes.splice(x,1);cubesDirty=true};
  if(first){end();return}jobs.push(fly(c,to,{delay:k*36,ms:hint.kind==='raven'?620:360}).then(()=>{if(src)burst(c.x,.4,c.z,CUBE[c.t]==='#2c2538'?'#a678ff':CUBE[c.t],7,.7);return tween(130,e=>{c.s=to.s*(1-e);cubesDirty=true})}).then(end))
 });
 const wait=gone.length&&src?430+gone.length*30:0;
 for(const c of cubes){
  if(c.gone)continue;const to=targetOf(c,counts),was=c.to;
  if(first){Object.assign(c,to);c.to=to;c.born=false;continue}
  if(c.born){c.born=false;const k=order++;
   if(c.zone==='out'){Object.assign(c,to,{y:to.y-.12,s:.02});c.to=to;jobs.push(tween(300,e=>{if(c.to!==to)return;c.s=to.s*e;c.y=to.y+Math.sin(Math.min(1,e)*Math.PI)*.5;c.r=(1-e)*3;cubesDirty=true},{delay:wait+k*55,ease:back}))}
   else if(c.zone==='pot'){Object.assign(c,{x:to.x,y:4.6,z:to.z,s:to.s});jobs.push(fly(c,to,{arc:0,ms:520,delay:k*70,ease:t=>t*t,spin:5}).then(()=>burst(to.x,to.y+.2,to.z,'#ffe07a',12)))}
   else{Object.assign(c,to,{y:to.y+2.6,s:.05});c.to=to;const a=c.y;jobs.push(tween(420,e=>{if(c.to!==to)return;c.y=lerp(a,to.y,e);c.s=to.s*Math.min(1,e*1.6);cubesDirty=true},{delay:k*34,ease:t=>t<.72?(t/.72)**2:1-Math.sin((t-.72)/.28*Math.PI)*.05}))}
  }else if(!was||Math.abs(was.x-to.x)+Math.abs(was.y-to.y)+Math.abs(was.z-to.z)+Math.abs(was.s-to.s)>.012){if(!moved.has(c)){jobs.push(fly(c,to,{ms:480,arc:0,spin:0,ease:io}));continue}const near=Math.hypot(c.x-to.x,c.z-to.z)<.8;jobs.push(fly(c,to,{delay:near?0:(order++)*42,arc:near?.1:undefined,spin:near?0:undefined}))}
 }
 cubesDirty=true;setGhosts(s);setFlows(s);setCoins(s);setTags(s);if(hint.kind==='pour'&&!first)pause(900).then(()=>snap&&setDolls(snap));else setDolls(s,first);wake();return Promise.all(jobs)
}
/* ---- the characters: a picture that always faces the viewer, a name plate, and what floats around the head */
const FX={panic:tex(paintFx('drop'),{flat:1}),sleepy:tex(paintFx('zed'),{flat:1}),happy:tex(paintFx('star'),{flat:1})},dolls=new Map(),plateGeo=new T.PlaneGeometry(4,1);
function newDoll(i){
 const g=new T.Group(),sp=o=>{const m=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false,toneMapped:false,fog:false}));m.renderOrder=o;m.visible=false;g.add(m);return m},body=sp(6),fx=[0,1,2].map(()=>sp(8));
 const plate=new T.Mesh(plateGeo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,depthTest:false,toneMapped:false}));plate.rotation.x=-Math.PI/2;plate.renderOrder=7;g.add(plate);
 body.userData.tap=plate.userData.tap={type:'name',seat:i};scene.add(g);return {g,body,fx,plate,h:1,mood:'',who:-1,pop:0,at:null,text:'',ph:i*1.7}
}
/* where the character of seat q belongs, how tall it is, and where its name lies */
function dollAt(q,counts){
 const r=rel(q.i),p=q.place;
 if(p.side||p.zone){const a=across(counts),x=a.x+(n-2-r)*a.cell+a.col/2;return {x,z:a.front-a.dz,h:a.doll,tag:a.tag,tx:a.above?.56:0,tz:a.dz-a.tz}}
 if(!DOLL)return {x:p.x,z:p.z-(1.5+STRIP/2)*p.s,h:.01,tag:(r?3.3:2.9)*p.s,tx:0,tz:0};
 const e=edge(r);return {x:p.x+e*(BW/2-dollWidth(r)/2+.03)*p.s,z:p.z-1.66*p.s,h:DOLL*1.02*p.s,tag:2.5*p.s,tx:0,tz:.06*p.s}
}
function dollEffects(d){
 const m=d.tapMood||d.mood;
 // A temporary face replaces the play-state icon for the same duration.
 const t=DOLL&&(m==='excited'||m==='grateful'||m==='wink'?FX.happy:FX[m]);
 for(const f of d.fx){
  f.visible=!!t;
  if(t&&f.material.map!==t){f.material.map=t;f.material.needsUpdate=true}
 }
}
function dress(d){ // the picture for its mood, once the page has it
 if(!DOLL){dollEffects(d);d.body.visible=false;d.portrait=false;d.plate.userData.tap.type='name';return}
 dollEffects(d);
 const mood=d.tapMood||d.mood;
 const c=opt.face&&opt.face(d.who,mood);if(!c)return;
 const k=d.who+mood+(c.pose||'');d.full=c.pose==='full';d.portrait=!!c.pose||!!opt.guest?.(d.who);d.plate.userData.tap.type=d.portrait?'figure':'name';d.body.userData.tap={type:d.portrait?'figure':'name',seat:d.plate.userData.tap.seat,half:d.full?.2:c.pose==='bust'?.37:.47};let t=dolls.get(k);if(!t){t=tex(c);dolls.set(k,t)}if(d.body.material.map!==t){d.body.material.map=t;d.body.material.needsUpdate=true}d.body.visible=true
}
// Tap feedback belongs to the seat, never to the shared character texture.
function tapDoll(i,mood){
 const d=seats[i]?.doll;
 if(!d||!DOLL)return;
 clearTimeout(d.tapTimer);
 d.tapMood=mood;d.tapAge=0;dress(d);
 if(!calm)d.pop=1;
 wake();
 d.tapTimer=setTimeout(()=>{
  d.tapMood=null;dress(d);wake()
 },1050)
}
function faces(resize=false){
 seats.forEach(q=>dress(q.doll));
 if(resize&&localGuest(0)){sync(snap,{instant:true});aim({instant:true})}
 wake()
}
function cast(v){ // show the characters or leave them out
 if(!!v===!!DOLL)return;DOLL=v?1.62:0;STRIP=v?0:.6;rowFor='';if(!snap)return;seats.forEach(q=>{q.doll.mood=''});sync(snap,{instant:true});aim({instant:true})
}
function setDolls(s,still){
 const c=s.seats.map(p=>p.cards.length);
 for(const q of seats){
  const d=q.doll,x=s.seats[q.i],r=rel(q.i),far=r>1&&r<n-1,to=dollAt(q,c),text=(x.short||x.name)+(far&&spread!==q.i?' ✧'+x.circle.reduce((a,b)=>a+b,0):'')+(x.ok?' ✓':'');
  if(d.who!==x.who||d.mood!==x.mood){if(d.mood&&!still)d.pop=1;if(d.who!==x.who){clearTimeout(d.tapTimer);d.tapMood=null;d.body.visible=false}d.who=x.who;d.mood=x.mood||'normal';dress(d)}
  if(d.text!==text){d.text=text;const m=d.plate.material;if(m.map)m.map.dispose();m.map=tex(word(text,{pill:SEAT[q.tone%5][1]+'f0',edge:SEAT[q.tone%5][2],size:74,max:far?380:292}));m.needsUpdate=true}
  d.to=to;if(still||!d.at||calm||opt.still===true)d.at={...to}
 }
}
function moveDolls(t,dt){
 const k=1-Math.exp(-dt*8);
 for(const q of seats){
  const d=q.doll,a=d.at;if(!a)continue;for(const v in a)a[v]=lerp(a[v],d.to[v],calm||opt.still===true?1:k);
  d.g.position.set(a.x,0,a.z);d.plate.position.set(a.tx,.05,a.tz);d.plate.scale.set(a.tag/4,a.tag/4,1);
  const w=calm?0:t+d.ph,m=d.tapMood||d.mood;let y=0,x=0,turn=0,sy=1;
  if(m==='panic'){x=.018*Math.sin(w*37);turn=.05*Math.sin(w*19);sy=1+.03*Math.sin(w*15)}else if(m==='sleepy'){turn=.075*Math.sin(w*.95);sy=.975+.025*Math.sin(w*1.4)}
  else if(m==='happy'){y=.13*Math.abs(Math.sin(w*4.6));turn=.05*Math.sin(w*4.6)}else{turn=.018*Math.sin(w*1.3);sy=1+.014*Math.sin(w*2.1)}
  if(d.tapMood&&!calm){
   d.tapAge+=dt;
   const u=Math.min(1,d.tapAge/.82),s=Math.sin(Math.PI*u);
   if(m==='surprise'||m==='excited')y=.19*Math.sin(Math.PI*Math.min(1,u*1.7));
   if(m==='bow'||m==='grateful'||m==='sad'){turn=-.10*s;sy=1-.06*s}
   if(m==='wink'||m==='shy'||m==='love')turn=.12*s;
   if(m==='angry'||m==='pout'||m==='flustered')turn=.065*Math.sin(5*Math.PI*u)*s
  }
  if(d.pop>0){d.pop=Math.max(0,d.pop-dt*2.4);sy*=1+.22*Math.sin(d.pop*9)*d.pop}
  // Grow around the feet. Distant seats share a narrow strip with the turn summary.
  const scale=d.portrait?(rel(q.i)===0?guestScale():Math.min(guestScale(),1.12)):1, height=scale*a.h;
  d.body.position.y=.07;d.body.scale.set(height*(2-sy),height*sy,1);d.body.center.set(.5+x,(-y-(d.full?.105:0))/scale);d.body.material.rotation=turn;
  d.fx.forEach((f,j)=>{
   if(!f.visible)return;let u=calm?.5:(w*(m==='sleepy'?.34:m==='panic'?.95:.7)+j/3)%1,ox,oy,z,o=Math.sin(Math.PI*u);
   if(m==='panic'){const l=j===1?-1:1;ox=l*(.4+.15*u);oy=.7+.03*j+.2*u-.32*u*u;z=.24;o=Math.min(1,o*1.6)}else if(m==='sleepy'){ox=.27+.24*u+.03*Math.sin(u*9);oy=.72+.4*u;z=.16+.15*u}else{ox=[-.44,.44,.3][j];oy=[.62,.82,.36][j];z=.2+.12*o}
   z*=a.h;f.position.y=.09;f.scale.set(z,z,1);f.center.set(.5-ox*height/z,.5-oy*height/z);f.material.opacity=o
  })
 }
}
/* see-through cubes: what is expected to arrive on a bench. Red ones would not fit. */
function setGhosts(s){
 ghosts=[];const pl=s.plan,o=pl&&seats[me].cards[pl.card];if(o){const w=o.goal.w,k=Math.min(1,w*.72)*.8;outSpots(o.c.b).forEach((q,i)=>ghosts.push({x:o.goal.x+q.x*w,y:.05+C*.31*w/1.3,z:o.goal.z-q.y*w,s:k,t:pl.makes[i]}));inSpots(o.c.a).forEach((q,i)=>ghosts.push({x:o.goal.x+q.x*w,y:.05+C*.31*w/1.3,z:o.goal.z-q.y*w,s:k,t:pl.kinds[i]}))}
 s.seats.forEach((d,i)=>{if(!d.inc)return;const p=seats[i].place;d.inc.forEach((k,t)=>{const base=d.bench[t];for(let j=0;j<k;j++){const e=base+j,q=benchSlot(p,t,e);ghosts.push({...q,t,s:q.s*.92,bad:e>=CAP[t]})}})
 })
}
/* the two streams that matter: into the own bench, and out of the own cauldron */
function ribbon(color){
 const k=cv(128,32),x=k.getContext('2d');x.fillStyle='#fff';for(let i=0;i<2;i++){x.beginPath();x.moveTo(12+i*64,4);x.lineTo(34+i*64,16);x.lineTo(12+i*64,28);x.lineTo(22+i*64,16);x.closePath();x.fill()}const t=tex(k,{wrap:1});
 const m=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({map:t,color,transparent:true,opacity:.9,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));m.position.y=.03;m.renderOrder=1;scene.add(m);return {m,t}
}
function bend(r,a,b,c,w=.42){const N=22,p=new Float32Array((N+1)*6),u=new Float32Array((N+1)*4),ix=[];let len=0,lx,lz;for(let i=0;i<=N;i++){const t=i/N,k=1-t,x=k*k*a.x+2*k*t*b.x+t*t*c.x,z=k*k*a.z+2*k*t*b.z+t*t*c.z,dx=2*k*(b.x-a.x)+2*t*(c.x-b.x),dz=2*k*(b.z-a.z)+2*t*(c.z-b.z),l=Math.hypot(dx,dz)||1;if(i)len+=Math.hypot(x-lx,z-lz);lx=x;lz=z;p.set([x-dz/l*w/2,0,z+dx/l*w/2,x+dz/l*w/2,0,z-dx/l*w/2],i*6);u.set([len/1.5,1,len/1.5,0],i*4);if(i<N)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
 r.m.geometry.dispose();const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(u,2));g.setIndex(ix);r.m.geometry=g}
function setFlows(s){
 if(!arrows.length)arrows.push(ribbon('#ff9a5c'),ribbon('#6ff2d2'));const counts=s.seats.map(p=>p.cards.length),L=(me+n-1)%n,R=(me+1)%n,pl=seats[L].place,pr=seats[R].place,cl=seats[L].home,cm=seats[me].home;
 bend(arrows[0],{x:cl.x-.55,z:cl.z+.75},{x:-3.25,z:cl.z+1.3},{x:-3.02,z:-1.25});
 if(wide)bend(arrows[1],{x:cm.x+.8,z:cm.z+.1},{x:cm.x+2,z:cm.z+.2},{x:pr.x-3.1,z:pr.z-.6});else bend(arrows[1],{x:cm.x,z:cm.z-.72},{x:cm.x,z:cm.z-1},{x:pr.x+(n===2?1.6:0),z:pr.z+1.42*pr.s});
}

/* ------------------------------------------------------------------ the hand and the card being looked at */
const held=new Map();let hand=[],chosen=-1,aloft=null; // aloft = the recipe from the table that is held up, see peek()
const veil=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshBasicMaterial({color:'#12051a',transparent:true,opacity:0,depthTest:false,depthWrite:false}));veil.renderOrder=20;veil.visible=false;camera.add(veil);veil.position.z=-7.2;
function handAt(j,m){const w=wide?1.6:Math.min(1.62+.36*short,(6.6+1.5*short)/Math.max(m,4)-.04),t=.42,h=w*CR;return {x:(j-(m-1)/2)*(w+.04),y:.1+Math.sin(t)*h/2,z:1.98-.1*short+Math.cos(t)*h/2,w,tilt:t,turn:1}}
function onTop(g,v){g.userData.top=v;g.traverse(o=>{if(o.isMesh&&o!==g.userData.halo){o.renderOrder=v?30:0;const m=o.material;if(v&&!m.userData.own&&o!==g.userData.face){o.userData.keep=m;o.material=m.clone();o.material.userData.own=1}else if(!v&&o.userData.keep){o.material=o.userData.keep;o.userData.keep=null}o.material.depthTest=!v;o.material.transparent=!!v}})}
function drop(g){scene.remove(g);g.userData.face.material.dispose()}
/* list = [{key,c}] or null */
function setHand(list,o={}){
 const old=new Map(hand.map(h=>[h.key,h])),stay=chosen>=0&&list&&list[chosen]&&hand[chosen]&&list[chosen].key===hand[chosen].key&&o.sel===chosen?chosen:-1;if(stay<0){chosen=-1;fade(aloft?.62:0)}
 const next=(list||[]).map((x,j)=>{const h=old.get(x.key)||{key:x.key,g:held.get(x.key)||null};old.delete(x.key);held.delete(x.key);const to=handAt(j,list.length);if(j===stay)return h;
  if(!h.g){h.g=newCard(x.c);pose(h.g,{x:4.5,y:1.6,z:-1.5,w:to.w*.7,turn:0,tilt:.4,yaw:0});if(!o.instant)glide(h.g,to,{ms:470,delay:60+j*85,lift:.6})}else if(!o.instant){const back=h.g.userData.top;glide(h.g,to,{ms:260}).then(()=>{if(back&&chosen!==j)onTop(h.g,false)})}else onTop(h.g,false)
  setFace(h.g,x.c);h.c=x.c;h.g.userData.tap={type:'hand',j};if(o.instant)pose(h.g,to);return h});
 for(const h of old.values()){if(o.keep&&o.keep===h.key){onTop(h.g,false);held.set(h.key,h.g);h.g.userData.tap=null}else if(o.instant)drop(h.g);else{const a=h.g.userData.pose,b={...a,q:null,z:a.z+2.6,y:.05,tilt:.42};glide(h.g,b,{ms:240}).then(()=>drop(h.g))}}
 hand=next;wake()
}
/* the chosen recipe waits face down next to the own ones until everybody has chosen. c = the card, for a page that has just been loaded */
const resting=()=>({x:3.66,y:.06,z:-(2.75+STRIP),w:1.05,turn:0,tilt:0,yaw:-.14});
function lay(key,c){
 let g=held.get(key);const late=!g;if(late){if(!c)return;held.set(key,g=newCard(c));pose(g,resting());wake()}else{if(c)setFace(g,c);if(g.userData.tap&&g.userData.tap.type==='laid')return}
 g.userData.tap={type:'laid'};if(!late){onTop(g,false);glide(g,resting(),{ms:420,lift:.5})}
}
/* a recipe from the table, held up to the eyes of the person at this screen: {key} the one lying face down, {seat,j} one in play, null = put it back */
function peek(o){
 const c=o&&!o.key&&seats[o.seat]&&seats[o.seat].cards[o.j],g=!o?null:o.key?held.get(o.key):c&&c.g;if((aloft?aloft.g:null)===(g||null))return;
 if(aloft){const q=aloft;aloft=null;if(q.c?seats.some(s=>s.cards.includes(q.c)):held.get(q.key)===q.g)glide(q.g,q.c?q.c.goal:resting(),{ms:260,lift:.25}).then(()=>{if(!aloft||aloft.g!==q.g)onTop(q.g,false)});else onTop(q.g,false);if(!g)fade(0)}
 if(!g)return;aloft={g,c,key:o.key};onTop(g,true);fade(.62);camera.updateMatrixWorld();glide(g,front(.56),{ms:330})
}
function front(w){ // a pose right in front of the camera, w = share of the free width
 const r=free(),d=6.4,H=2*d*Math.tan(camera.fov*Math.PI/360),Wd=H*camera.aspect,px=H/size.h,cx=((r.l+size.w-r.r)/2-size.w/2)*px,cy=(size.h/2-(r.t+size.h-r.b)/2)*px,wd=Math.min(Wd*(size.w-r.l-r.r)/size.w*w,H*(size.h-r.t-r.b)/size.h*.8/CR);
 const p=new T.Vector3(cx,cy,-d).applyMatrix4(camera.matrixWorld);return {x:p.x,y:p.y,z:p.z,w:wd,q:camera.quaternion.clone()}
}
/* j < 0 puts the card back. c is the side that would be face up. */
function choose(j,c){
 if(j<0){if(chosen>=0&&hand[chosen]){const h=hand[chosen];setFace(h.g,h.c);glide(h.g,handAt(chosen,hand.length),{ms:260}).then(()=>onTop(h.g,false))}chosen=-1;fade(0);return}
 const h=hand[j],same=chosen===j;if(!h||same&&faceKey(h.g.userData.c)===faceKey(c))return;if(chosen>=0&&!same)choose(-1);chosen=j;onTop(h.g,true);fade(.62);camera.updateMatrixWorld();
 if(!same){setFace(h.g,c);glide(h.g,front(.56),{ms:330});return}
 // turning: spin around the long side and swap the picture half way
 const p=front(.56),q0=p.q,k=new T.Quaternion(),way=h.g.userData.way=(h.g.userData.way||0)+1;let done=false;tween(460,e=>{if(h.g.userData.way!==way)return;if(e>.5&&!done){done=true;setFace(h.g,c)}h.g.quaternion.copy(q0).multiply(k.setFromAxisAngle(ax,e<.5?e*Math.PI:(e-1)*Math.PI));h.g.position.set(p.x,p.y,p.z);h.g.scale.setScalar(p.w)}).then(()=>{if(h.g.userData.way===way)pose(h.g,p)})
}
let veilTo=0;function fade(v){if(veilTo===v&&(v||!veil.visible))return;veilTo=v;veil.visible=true;const a=veil.material.opacity;tween(240,e=>{if(veilTo!==v)return;veil.material.opacity=lerp(a,v,e);if(e>=1&&!v)veil.visible=false})}

/* ------------------------------------------------------------------ cauldrons on the move */
async function pour(after,ship){ // every cauldron whirls to the bench on its right, empties, and goes home
 const back=i=>rel(i)>1&&rel(i)<n-1&&!trio(),spot=i=>{const t=(i+1)%n,p=seats[t].place;return back(t)?{x:p.x+1.15*p.s,y:.6,z:p.z+.3*p.s,s:.8*p.s}:{x:p.x+(rel(t)===0?1.9:1.2)*p.s,y:1.5,z:p.z-1.1*p.s,s:.8*p.s+.08}}; // the row across lies close to the edge of the screen: stay low there
 const mv=(i,to,ms,turn)=>{const g=seats[i].pot,a={x:g.position.x,y:g.position.y,z:g.position.z,s:g.scale.x,r:g.rotation.y},own=cubes.filter(c=>c.zone==='pot'&&c.seat===i&&!c.gone),up=back((i+1)%n)?.35:1.1;
  return tween(ms,e=>{const w=Math.sin(e*Math.PI);g.position.set(lerp(a.x,to.x,e)+w*(to.x>a.x?-.5:.5),lerp(a.y,to.y,e)+w*up,lerp(a.z,to.z,e));g.scale.setScalar(lerp(a.s,to.s,e));g.rotation.y=a.r+turn*e;for(const c of own){const q=inPot(c.idx),s=g.scale.x,r=g.rotation.y;c.x=g.position.x+(q.x*Math.cos(r)+q.z*Math.sin(r))*s;c.y=g.position.y+q.y*s;c.z=g.position.z+(q.z*Math.cos(r)-q.x*Math.sin(r))*s;c.s=q.s*s;c.r=q.r+r}cubesDirty=true})};
 await Promise.all(seats.map((q,i)=>mv(i,spot(i),900,Math.PI*2))); // the splash in se/ falls into the tilting
 const tilt=v=>Promise.all(seats.map(q=>{const g=q.pot,a=g.rotation.z;return tween(240,e=>{g.rotation.z=lerp(a,v,e)})}));
 await tilt(.95);const homes=seats.map(q=>q.home);const done=sync(after,{kind:'pour'});
 seats.forEach((q,i)=>{q.home=homes[i]});after.seats.forEach((d,i)=>{const o=ship[i];if(o.points)pause(560).then(()=>{const p=seats[i].place,c=at(p,1.62,.6,-.81);burst(c.x,c.y,c.z,'#ffe07a',26,1.4);opt.onScore&&opt.onScore(i,o.points)})});
 await pause(800);await tilt(0);seats.forEach(q=>{q.pot.rotation.y=0});
 await Promise.all([done,...seats.map((q,i)=>mv(i,{...q.home,y:0},520,0))]);rush=false;wake()
}
function skip(){rush=true;hurry()}
async function cheer(list){for(let k=0;k<5;k++){for(const i of list){const p=seats[i].place;burst(p.x+(Math.random()-.5)*4*p.s,.5,p.z+(Math.random()-.5)*2*p.s,['#ffe07a','#ff7aa8','#7fe3dc'][k%3],24,1.7)}await pause(330)}}

/* ------------------------------------------------------------------ camera: frame a part of the table inside the free part of the screen */
const size={w:1,h:1},inset={t:0,b:0,l:0,r:0};let cam={p:new T.Vector3(0,14,12),t:new T.Vector3()},view={name:'home'};
const free=()=>({t:inset.t,b:inset.b,l:inset.l,r:inset.r});
/* Fit the table once in neutral orientation. Rotate the eye about the focus
   so crossing the back of the table never reverses or reframes the view. */
const own={yaw:0,tilt:0,zoom:1,x:0,z:0},still0={yaw:0,tilt:0},floorPlane=new T.Plane(new T.Vector3(0,1,0),0);
const pitchOf=()=>Math.atan2(cam.p.y,Math.hypot(cam.p.x-cam.t.x,cam.p.z-cam.t.z));
const minPitch=.14,maxPitch=Math.PI/2-.005;
function place3(){
 const pitch=clamp(pitchOf()+own.tilt,minPitch,maxPitch),d=cam.p.distanceTo(cam.t)/own.zoom;
 const x=cam.t.x+own.x,z=cam.t.z+own.z,r=d*Math.cos(pitch);
 camera.position.set(x+Math.sin(own.yaw)*r,d*Math.sin(pitch),z+Math.cos(own.yaw)*r);
 camera.lookAt(x,0,z);camera.updateMatrixWorld()
}
const turned=()=>Math.abs(own.zoom-1)>.001||Math.abs(own.yaw)>.001||Math.abs(own.tilt)>.001||Math.abs(own.x)+Math.abs(own.z)>.001;
function told(){opt.onView&&opt.onView(turned());wake()}
function under(cx,cy){
 const b=renderer.domElement.getBoundingClientRect();
 mouse.set((cx-b.left)/b.width*2-1,1-(cy-b.top)/b.height*2);ray.setFromCamera(mouse,camera);
 // Close to the horizon the intersection can be arbitrarily far away.
 if(ray.ray.direction.y>-.09)return null;
 return ray.ray.intersectPlane(floorPlane,new T.Vector3())
}
let recenter=0;
function zoomAt(f,cx,cy){
 if(!Number.isFinite(f)||f<=0)return;
 const z=clamp(own.zoom*f,1/16,8);if(z===own.zoom)return;
 recenter++;
 const a=under(cx,cy);own.zoom=z;place3();
 const b=under(cx,cy);if(a&&b){own.x+=a.x-b.x;own.z+=a.z-b.z}
 place3();told()
}
function shift(x0,y0,x1,y1){
 recenter++;
 const a=under(x0,y0),b=under(x1,y1);
 if(a&&b){own.x+=a.x-b.x;own.z+=a.z-b.z}
 else{
  const unit=2*cam.p.distanceTo(cam.t)*Math.tan(camera.fov*Math.PI/360)/(own.zoom*size.h);
  const dx=(x0-x1)*unit,dz=(y0-y1)*unit,si=Math.sin(own.yaw),co=Math.cos(own.yaw);
  own.x+=dx*co+dz*si;own.z+=dz*co-dx*si
 }
 place3();told()
}
function orbit(dx,dy){
 recenter++;
 const a=own.yaw-dx*.005,base=pitchOf();
 own.yaw=Math.atan2(Math.sin(a),Math.cos(a));
 own.tilt=clamp(base+own.tilt+dy*.0035,minPitch,maxPitch)-base;
 place3();told()
}
function level(all){
 if(!turned())return;
 const o={...own},token=++recenter;
 return tween(320,e=>{
  if(token!==recenter)return;
  own.zoom=Math.pow(o.zoom,1-e);own.x=lerp(o.x,0,e);own.z=lerp(o.z,0,e);
  if(all){own.yaw=lerp(o.yaw,0,e);own.tilt=lerp(o.tilt,0,e)}
  place3()
 }).then(told)
}
function region(v,P=i=>seats[i].place){ // corner points that must be visible, and how steeply to look
 const c=snap?snap.seats.map(p=>p.cards.length):[],box=(x0,x1,z0,z1,h=.3)=>[[x0,0,z0],[x1,0,z0],[x0,0,z1],[x1,0,z1],[x0,h,z0],[x1,h,z0]];
 if(v.name==='seat'){const p=seats[v.seat].place,r=rel(v.seat),d=depth(r,Math.max(1,c[v.seat]));return {pts:box(p.x-3.25*p.s,p.x+3.25*p.s,p.z-d*p.s,p.z+1.55*p.s),pitch:1.2}}
 const row=n>3&&!trio()?across(c):null;
 if(v.name==='all'){let a=1e9,b=-1e9,y=1e9;for(const q of seats){const p=q.place,r=rel(q.i);a=Math.min(a,p.x-3.25*p.s,q.home.x-.8);b=Math.max(b,p.x+3.25*p.s,q.home.x+.8);y=Math.min(y,row&&r>1&&r<n-1?row.top:p.z-depth(r,Math.max(1,c[q.i]))*p.s,row?1e9:q.home.z-.8)}return {pts:box(a,b,y,1.55),pitch:1.16}}
 const L=P((me+n-1)%n),R=P((me+1)%n),deep=i=>depth(1,Math.max(1,c[i])),M=trio()?(me+2)%n:-1;
 const z0=Math.min(L.z-deep((me+n-1)%n)*L.s,R.z-deep((me+1)%n)*R.s,M<0?0:P(M).z-deep(M)*P(M).s),hw=handAt(3,Math.max(4,hand.length)),z1=v.hand?hw.z+hw.w*.66:1.55,far=n===2?Math.abs(R.x)+3.22*R.s:Math.max(Math.abs(L.x-3.22*L.s),Math.abs(R.x+3.22*R.s)),near=wide&&n===2?-3.3:-far;
 const wx=v.hand&&!wide?Math.max(3.24,(hw.w+.04)*Math.max(4,hand.length)/2):3.24,pts=[...box(-3.24,3.24,-2,1.55),...box(-wx,wx,z1-.4,z1),[near,0,z0,1],[far,0,z0,1],[near,0,L.z+1.5*L.s,1],[far,0,R.z+1.5*R.s,1]];if(wide)pts.push([0,.5,seats[me].home.z-.9]);if(trio()){const z=potPlace(me,c).z;pts.push([-3.95,.5,z],[3.95,.5,z])}if(row)pts.push([row.x,0,row.top],[row.end,0,row.top],[row.x,0,row.front],[row.end,0,row.front]);return {pts,pitch:wide?1.08:1.19}
}
const probe=new T.PerspectiveCamera(),pv=new T.Vector3();
function solve(v,P,r=free(),o=still0){
 const reg=region(v,P),pts=reg.pts,pitch=clamp(reg.pitch+o.tilt,.6,1.5),w=Math.max(60,size.w-r.l-r.r),h=Math.max(60,size.h-r.t-r.b);probe.fov=camera.fov;probe.aspect=camera.aspect;probe.near=.1;probe.far=200;probe.updateProjectionMatrix();
 const sy=Math.sin(o.yaw),cy=Math.cos(o.yaw);let tx=0,tz=0,d=16,by=0;for(const p of pts){tx+=p[0]/pts.length;tz+=p[2]/pts.length}
 for(let k=0;k<14;k++){
  probe.position.set(tx+sy*Math.cos(pitch)*d,Math.sin(pitch)*d,tz+cy*Math.cos(pitch)*d);probe.lookAt(tx,0,tz);probe.updateMatrixWorld();
  let a=9,b=-9,c=9,e=-9,u=0,x=0;for(const p of pts){pv.set(p[0],p[1],p[2]).project(probe);a=Math.min(a,pv.x);b=Math.max(b,pv.x);c=Math.min(c,pv.y);e=Math.max(e,pv.y);if(p[3])u=Math.max(u,Math.abs(pv.x));else x=Math.max(x,Math.abs(pv.x))}
  const pw=(b-a)/2*size.w,ph=(e-c)/2*size.h,s=Math.max(pw/w,ph/h);by=u*size.w/w-Math.max(x*size.w/w,ph/h);d*=lerp(1,s,.9);d=clamp(d,4,70);
  const mx=((a+b)/2*.5+.5)*size.w,my=(.5-(c+e)/2*.5)*size.h,wx=r.l+w/2,wy=r.t+h/2,ppu=size.h/(2*d*Math.tan(camera.fov*Math.PI/360));const qx=(mx-wx)/ppu,qz=(my-wy)/ppu/Math.sin(pitch)*.95;tx+=qx*cy+qz*sy;tz+=qz*cy-qx*sy
 }
 return {p:new T.Vector3(tx+sy*Math.cos(pitch)*d,Math.sin(pitch)*d,tz+cy*Math.cos(pitch)*d),t:new T.Vector3(tx,0,tz),by} // by > 0: the seats at the back are what fills the screen first, see share()
}
/* The three others always fill the width. What the height leaves over goes to the own seat: they shrink against it until the hand or
   the height fills the screen as well. Worked out for the moment with the least room, choosing a recipe, and then kept. */
let rowFor='';
function share(counts){
 if(!trio()||!seats.length)return;const key=[size.w,size.h,short,inset.t,inset.r,...counts.map((c,i)=>depth(rel(i),Math.max(1,c)))].join();if(key===rowFor)return;rowFor=key;
 let a=.43,b=.64;const P=i=>place(i,counts),r={t:inset.t,b:72,l:6,r:inset.r};for(let k=0;k<6;k++){row=(a+b)/2;if(solve({name:'home',hand:true},P,r,still0).by>0)b=row;else a=row}
}
let camRun=0;
function aim(o={}){
 if(!seats.length)return Promise.resolve();const g=solve(view),a={p:cam.p.clone(),t:cam.t.clone()},id=++camRun;
 sun.position.set(g.t.x-5,15,g.t.z+3);sun.target.position.set(g.t.x,0,g.t.z);const q=sun.shadow.camera,R=clamp(g.p.distanceTo(g.t)*.62,7,16);if(Math.abs(q.right-R)>.5){q.left=-R;q.right=R;q.top=R;q.bottom=-R;q.near=1;q.far=40;q.updateProjectionMatrix()}
 return tween(o.instant?0:(o.ms||620),e=>{if(id!==camRun)return;cam.p.lerpVectors(a.p,g.p,e);cam.t.lerpVectors(a.t,g.t,e);place3()})
}
/* the opening picture of a game: in low over the ground, once along the table, and up to where it is played. Any other move of the camera ends it */
function intro(ms=2300){
 if(calm||opt.still===true||!seats.length)return Promise.resolve();
 const g=solve(view),d=g.p.distanceTo(g.t),up=Math.asin(clamp((g.p.y-g.t.y)/d,0,1)),id=++camRun,turn=Math.random()<.5?-1:1;
 return tween(ms,e=>{if(id!==camRun)return;swing(g,lerp(.62*turn,own.yaw,e),lerp(.27,up,e),d*lerp(wide?.8:.72,1,e),lerp(2.2,0,e));if(e>=1){cam.p.copy(g.p);cam.t.copy(g.t);place3()}},{ease:t=>t<.12?t*.35:lerp(.042,1,io((t-.12)/.88))})
}
function swing(g,yaw,pitch,d,lift){cam.t.set(g.t.x,lift,lerp(g.t.z,-3,lift/2.2));cam.p.set(cam.t.x+Math.sin(yaw)*Math.cos(pitch)*d,lift*.4+Math.sin(pitch)*d,cam.t.z+Math.cos(yaw)*Math.cos(pitch)*d);camera.position.copy(cam.p);camera.lookAt(cam.t);camera.updateMatrixWorld();}
function show(name,o={}){
 const same=view.name===name&&view.seat===o.seat&&!view.hand===!o.hand;view={name,...o};if(!same&&turned()&&(name==='seat'||name==='all'))level(true);const r=name==='seat'?rel(o.seat):0,f=r>1&&r<n-1&&!trio()?o.seat:-1;if(f!==spread){spread=f;if(snap)sync(snap)}return aim(o)
}
function insets(v){let ch=false;for(const k in v)if(Math.abs(inset[k]-v[k])>3){inset[k]=v[k];ch=true}if(ch)measure();return ch}
/* how low the free part of the screen is, taken once per screen size so that the table does not shift from phase to phase */
const lowness=()=>wide?0:clamp((1.72-(size.h-(n>4?265:190))/size.w)/.34,0,1);
function measure(){
 const s=lowness(),was=row;let ch=false;if(Math.abs(s-short)>.02){short=s;ch=true}
 if(!snap)return;share(snap.seats.map(p=>p.cards.length));if(ch||Math.abs(was-row)>.004)sync(snap,{instant:true})
}
function resize(){
 const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;if(!w||!h)return;size.w=w;size.h=h;renderer.setSize(w,h,false);renderer.domElement.style.width=w+'px';renderer.domElement.style.height=h+'px';camera.aspect=w/h;camera.fov=w<h?46:38;camera.updateProjectionMatrix();
 const was=wide;wide=w/h>1.12;measure();if(snap&&was!==wide)sync(snap,{instant:true});hand.forEach((h,j)=>{if(j!==chosen)pose(h.g,handAt(j,hand.length))});aim({instant:true});const up=aloft?aloft.g:chosen>=0&&hand[chosen]?hand[chosen].g:null;if(up)pose(up,front(.56));wake()
}

/* ------------------------------------------------------------------ tapping */
const ray=new T.Raycaster(),mouse=new T.Vector2();
// Card art is drawn in units of its width. UVs stay aligned at all camera angles.
function cardSymbol(c,uv){
 if(!c||!uv)return;
 const x=uv.x-.5,y=(uv.y-.5)*CR;
 for(const [items,spots] of [[c.a,inSpots],[c.b,outSpots]]){
  if(!items)continue;
  const i=spots(items).findIndex(q=>Math.max(Math.abs(q.x-x),Math.abs(q.y-y))<=q.s/2);
  if(i>=0)return items[i]
 }
}
function hitAt(cx,cy){
 scene.updateMatrixWorld();const b=renderer.domElement.getBoundingClientRect();mouse.set((cx-b.left)/b.width*2-1,1-(cy-b.top)/b.height*2);ray.setFromCamera(mouse,camera);
 const list=[];hand.forEach(h=>list.push(h.g.userData.face));if(chosen<0)coins.forEach(c=>c.m.visible&&list.push(c.m));if(chosen<0)held.forEach(g=>g.userData.tap&&list.push(g.children[2]));seats.forEach(q=>{
  list.push(q.hit);
  if(chosen<0){q.cards.forEach(o=>list.push(o.g.userData.face));list.push(q.pot.children[0])}
  // Preserve the raised card's priority, but leave exposed characters tappable.
  if(chosen<0||q.doll.body.visible){
   list.push(q.doll.plate);
   if(q.doll.body.visible)list.push(q.doll.body)
  }
 });
 for(const h of ray.intersectObjects(list,false)){
  const tap=h.object.userData.tap;
  if(tap?.type==='figure'&&h.uv&&Math.abs(h.uv.x-.5)>tap.half){
   // Give narrow full-length artwork a touch target of at least 44 CSS pixels.
   const height=seats[tap.seat].doll.body.scale.x*b.height*camera.projectionMatrix.elements[5]/(-2*h.point.clone().applyMatrix4(camera.matrixWorldInverse).z);
   if(Math.abs(h.uv.x-.5)*height>22)continue
  }
  if(h.object.userData.tap)return {...h.object.userData.tap,chosen};const g=h.object.parent;
  if(g.userData.tap){
   const symbol=h.object===g.userData.face&&cardSymbol(g.userData.c,h.uv);
   return {...g.userData.tap,chosen,...(symbol?{symbol}:{})}
  }
  const s=seats.find(q=>q.hit===h.object||q.pot===g);if(s){if(s.pot===g)return {type:'pot',seat:s.i};const local=s.g.worldToLocal(h.point.clone());
   return {type:'row',seat:s.i,icon:local.x<=-2.5,t:clamp(Math.round(local.z/PZ)+2,0,4)}}
 }
 return {type:'none',chosen}
}
/* one finger turns and tilts the table, or moves it while zoomed in; two fingers zoom and move; a short touch is a tap */
const skin=renderer.domElement,fingers=new Map();let from=null,moved=false;skin.style.touchAction='none';
skin.addEventListener('pointerdown',e=>{if(e.button>0)return;try{skin.setPointerCapture(e.pointerId)}catch{}fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fingers.size===1){from={x:e.clientX,y:e.clientY,t:performance.now()};moved=false}else moved=true});
skin.addEventListener('pointermove',e=>{
 const p=fingers.get(e.pointerId);if(!p)return;const x=p.x,y=p.y;if(chosen>=0||aloft){p.x=e.clientX;p.y=e.clientY;if(from&&Math.hypot(p.x-from.x,p.y-from.y)>16)moved=true;return}
 if(fingers.size===2){const q=[...fingers.values()].find(k=>k!==p),d0=Math.hypot(x-q.x,y-q.y),m0=[(x+q.x)/2,(y+q.y)/2];p.x=e.clientX;p.y=e.clientY;const m1=[(p.x+q.x)/2,(p.y+q.y)/2];if(d0>12)zoomAt(Math.hypot(p.x-q.x,p.y-q.y)/d0,m0[0],m0[1]);shift(m0[0],m0[1],m1[0],m1[1]);return}
 p.x=e.clientX;p.y=e.clientY;if(!moved){if(from&&Math.hypot(p.x-from.x,p.y-from.y)>10)moved=true;else return}
 if(own.zoom>1.02||e.shiftKey)shift(x,y,p.x,p.y);else orbit(p.x-x,p.y-y)
});
const lifted=e=>{const tap=fingers.size===1&&fingers.has(e.pointerId)&&!moved&&from&&performance.now()-from.t<900;fingers.delete(e.pointerId);if(!fingers.size)from=null;if(tap&&e.type==='pointerup'&&opt.onTap)opt.onTap({...hitAt(e.clientX,e.clientY),x:e.clientX,y:e.clientY})};
skin.addEventListener('pointerup',lifted);skin.addEventListener('pointercancel',lifted);
skin.addEventListener('wheel',e=>{e.preventDefault();if(chosen<0&&!aloft)zoomAt(e.deltaY>0?.9:1.11,e.clientX,e.clientY)},{passive:false});
/* screen position of a bench row or a card, for the tests and for the little score labels */
function where(o){const p=o.type==='hand'?hand[o.j].g.position.clone():o.type==='laid'?[...held.values()].find(g=>g.userData.tap).position.clone():o.type==='card'?new T.Vector3(seats[o.seat].cards[o.j].goal.x,.05,seats[o.seat].cards[o.j].goal.z):o.type==='circle'?new T.Vector3(...Object.values(at(seats[o.seat].place,1.62,.3,-.81))):new T.Vector3(...Object.values(at(seats[o.seat].place,o.type==='row'?-1.5:0,BH,o.type==='row'?(o.t-2)*PZ:0)));camera.updateMatrixWorld();p.project(camera);const b=renderer.domElement.getBoundingClientRect();return {x:b.left+(p.x+1)/2*b.width,y:b.top+(1-p.y)/2*b.height}}

/* ------------------------------------------------------------------ building and drawing */
function build(s){
 seats.forEach(leave);hand.forEach(h=>drop(h.g));held.forEach(drop);held.clear();hand=[];aloft=null;cubes.length=0;tweens.length=0;snap=null;n=s.n;me=s.me;seats=Array.from({length:n},(_,i)=>newSeat(i,(s.seats[i].who??i)%5))
}
function reset(){recenter++;faceTex.forEach(t=>t.dispose());faceTex.clear();seats.forEach(leave);hand.forEach(h=>drop(h.g));held.forEach(drop);held.clear();hand=[];aloft=null;seats=[];cubes.length=0;ghosts=[];tweens.length=0;snap=null;n=0;rowFor='';spread=-1;chosen=-1;Object.assign(own,{yaw:0,tilt:0,zoom:1,x:0,z:0});if(opt.onView)opt.onView(false);veilTo=0;veil.visible=false;veil.material.opacity=0;rush=false;coins.forEach(c=>{c.m.visible=false;c.v=-1});tags.forEach(t=>{t.m.visible=false});cubesDirty=true}
let on=false,raf=0,last=0,slow=0,odd=0,busy=0;
function wake(){busy=2;if(on&&!raf&&!opt.still)raf=requestAnimationFrame(frame)}
let seen=0;
function ambient(t){
 moveDolls(t,clamp(t-seen,0,.1));seen=t;
 swirl.center.set(.5,.5);swirl.rotation=-t*.7;arrows.forEach((r,i)=>{r.t.offset.x=-t*(i?.62:.62)});haloMat.opacity=.72+.28*Math.sin(t*4);openMat.opacity=.85+.15*Math.sin(t*6);rune.rotation.z=t*.03;field.surround(camera,cam.p.distanceTo(cam.t)/own.zoom,turned(),cam.t.x+own.x,cam.t.z+own.z);field.tick(t)
}
function draw(now){ambient(calm?0:now/1000);if(cubesDirty||tweens.length||busy>0||opt.still)renderer.shadowMap.needsUpdate=true;if(cubesDirty)writeCubes();writeGhosts(calm?0:now/1000);renderer.render(scene,camera)}
function frame(now){
 raf=0;if(!on)return;const dt=Math.min(.05,(now-last)/1000||.016);last=now;clock+=dt*1000;const moving=tweens.length>0||alive>0;runTweens();runSparks(dt);
 // when nothing moves, every other frame is enough for the flames and the liquid
 if(moving||busy>0||!(odd=(odd+1)%2)){if(busy>0)busy--;const a=performance.now();draw(now);if(moving){slow=lerp(slow,dt*1000,.06);if(slow>30&&ratio>minRatio){ratio=Math.max(minRatio,ratio-.25);renderer.setPixelRatio(ratio);resize();slow=16}}}
 if(!calm||moving||busy>0)raf=requestAnimationFrame(frame)
}
function start(){if(on)return;on=true;last=performance.now();resize();if(!opt.still)raf=requestAnimationFrame(frame)}
function stop(){on=false;cancelAnimationFrame(raf);raf=0}
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0}else if(on&&!opt.still){last=performance.now();wake()}});
new ResizeObserver(()=>{if(on&&(host.clientWidth!==size.w||host.clientHeight!==size.h))resize()}).observe(host);
renderer.domElement.addEventListener('webglcontextrestored',()=>{cubesDirty=true;wake()});
/* for the tests: how many cubes there are, and whether each lies where it belongs */
function audit(){const c=snap.seats.map(p=>p.cards.length);let bad='';for(const q of cubes){const t=targetOf(q,c);if(!(Math.abs(t.x-q.x)+Math.abs(t.z-q.z)<.02)&&!bad)bad='cube '+q.t+' of seat '+q.seat+' ('+q.zone+' '+q.idx+') is off by '+(Math.abs(t.x-q.x)+Math.abs(t.z-q.z)).toFixed(2)}for(const q of seats)q.cards.forEach((o,j)=>{const t=cardAt(q.place,rel(q.i),j,q.cards.length),p=o.g.position;if(!bad&&!(aloft&&aloft.g===o.g)&&Math.abs(t.x-p.x)+Math.abs(t.z-p.z)+Math.abs(t.w-o.g.scale.x)>.02)bad='recipe '+j+' of seat '+q.i+' is off'});const off=(g,t)=>Math.abs(t.x-g.position.x)+Math.abs(t.y-g.position.y)+Math.abs(t.z-g.position.z)+Math.abs(t.w-g.scale.x)>.03||g.userData.top;if(chosen<0)hand.forEach((h,j)=>{if(!bad&&off(h.g,handAt(j,hand.length)))bad='card '+j+' of the hand is off'});held.forEach(g=>{if(!bad&&g.userData.tap&&!(aloft&&aloft.g===g)&&off(g,resting()))bad='the recipe lying face down is off'});for(const q of seats)if(!bad&&(Math.abs(q.g.position.x-q.place.x)+Math.abs(q.g.position.z-q.place.z)+Math.abs(q.pot.position.x-q.home.x)+Math.abs(q.pot.position.z-q.home.z)+Math.abs(q.pot.position.y))>.02)bad='seat '+q.i+' is off';
 return {cubes:cubes.length,cards:seats.map(s=>s.cards.length),hand:hand.length,held:held.size,bad,up:cubes.filter(c=>c.up&&!c.gone).length,lies:cubes.filter(c=>c.zone==='out'&&c.seat===me&&!c.gone).map(c=>[c.pile?null:c.card,c.spot?c.spot.k:-1,c.t])}}
/* for the tests: the part of the screen that each seat takes up, workbench and recipes */
function frameOf(){
 place3();const px=(x,z)=>{pv.set(x,0,z).project(camera);return [(pv.x+1)/2*size.w,(1-pv.y)/2*size.h]};
 return seats.map(q=>{const p=q.place,P=[px(p.x-3.2*p.s,p.z-1.5*p.s),px(p.x+3.2*p.s,p.z-1.5*p.s),px(p.x-3.2*p.s,p.z+1.5*p.s),px(p.x+3.2*p.s,p.z+1.5*p.s)];const bench=P[3][0]-P[2][0];for(const o of q.cards){const w=o.goal.w/2,h=w*CR;P.push(px(o.goal.x-w,o.goal.z-h),px(o.goal.x+w,o.goal.z+h))}
  const X=P.map(a=>a[0]),Y=P.map(a=>a[1]);const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion).multiplyScalar(q.doll.to.h),b=[q.doll.to.x,q.doll.to.z],P2=(x,y,z)=>{pv.set(x,y,z).project(camera);return [(pv.x+1)/2*size.w,(1-pv.y)/2*size.h]},lo=P2(b[0],.07,b[1]),hi=P2(b[0]+up.x,.07+up.y,b[1]+up.z),hh=lo[1]-hi[1];
  return {rel:rel(q.i),bench,mood:q.doll.mood,face:{l:lo[0]-hh/2,r:lo[0]+hh/2,t:hi[1],b:lo[1]},box:{l:Math.min(...X),r:Math.max(...X),t:Math.min(...Y),b:Math.max(...Y)}}})
}
// Sprite anchors are at the feet. Apply the same scale, centre and rotation
// as the sprite shader so effects track the face during camera and pose changes.
function dollPoint(i){
 const d=seats[i]?.doll;
 if(!d?.at||!d.g.visible)return null;
 const obj=DOLL&&d.body.visible?d.body:d.plate,b=renderer.domElement.getBoundingClientRect();
 if(!b.width||!b.height)return null;
 camera.updateMatrixWorld();
 const p=obj.getWorldPosition(new T.Vector3()).applyMatrix4(camera.matrixWorldInverse);
 if(p.z>=0)return null;
 const unit=b.height*camera.projectionMatrix.elements[5]/(-2*p.z);
 p.applyMatrix4(camera.projectionMatrix);
 const x=b.left+(1+p.x)*b.width/2,y=b.top+(1-p.y)*b.height/2;
 if(obj===d.plate)return {x,y,h:26};
 const h=obj.scale.y*unit,r=obj.material.rotation;
 const pose=obj.material.map?.image?.pose||'';
 const level=d.full?.86:pose.startsWith('round')?.61:pose==='close'?.48:.56;
 const dx=(.5-obj.center.x)*obj.scale.x*unit,dy=(level-obj.center.y)*h;
 return {x:x+dx*Math.cos(r)-dy*Math.sin(r),y:y-dx*Math.sin(r)-dy*Math.cos(r),h:d.full?h*.4:h}
}
function spotsOf(i){const q=seats[i],o={bench:where({type:'row',seat:i,t:2}),pot:null,name:null},v=(x,y,z)=>{pv.set(x,y,z);pv.project(camera);const b=renderer.domElement.getBoundingClientRect();return {x:b.left+(pv.x+1)/2*b.width,y:b.top+(1-pv.y)/2*b.height}};o.pot=v(q.home.x,.35*q.home.s,q.home.z+.2);q.doll.plate.getWorldPosition(P3);o.name=v(P3.x,P3.y,P3.z);const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion).multiplyScalar(q.doll.at.h*.6),dp=q.doll.g.position;o.face=v(dp.x+up.x,.07+up.y,dp.z+up.z);q.cards.forEach((c,j)=>{o['recipe'+j]=where({type:'card',seat:i,j})});return o}
return {bare:v=>{seats.forEach(q=>[q.g,q.pot,q.doll.g,...q.cards.map(o=>o.g)].forEach(o=>{o.visible=!v}));coins.forEach(c=>{c.m.visible=!v});hand.forEach(h=>{h.g.visible=!v});arrows.forEach(r=>{r.m.visible=!v});tags.forEach(t=>{t.m.visible=!v&&!!t.s});solid.forEach(m=>{m.visible=!v});ghostMesh.visible=ghostEdge.visible=!v;rune.visible=!v},field:k=>field.set(k).then(()=>{host.style.setProperty('--dusk',field.fog);wake()}),ahead:k=>field.load(k),intro,swing:(yaw,pitch,k,lift)=>{const g=solve(view);swing(g,yaw,pitch,g.p.distanceTo(g.t)*k,lift)},audit,frameOf,spotsOf,dollPoint,tapDoll,peek,get aloft(){return !!aloft},cast,level:()=>level(true),turned,own,start,stop,skip,sync,setHand,lay,choose,pour,cheer,show,insets,hurry,reset,burst,where,hitAt,faces,resize,busy:()=>tweens.length>0,still:(t=0)=>{hurry();cubesDirty=true;draw(t)},step:(ms,show)=>{clock+=ms;runTweens();runSparks(ms/1000);if(show){cubesDirty=true;draw(clock)}}, // the last two are for the tests
 get view(){return view},info:()=>({...renderer.info.render,...renderer.info.memory})}
}
