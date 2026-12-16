// node tests/element-scenes.cjs — no browser, npm dependencies or saved state.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const engine=require('../hatatori-nine/engine.js');
let frames=new Map(),now=0,serial=0,paused=false;
const warnings=[],stack=new Set(),text=[];
const ctx=new Proxy({globalAlpha:1,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  fillText(s){text.push(s);},createLinearGradient:()=>ctx,createRadialGradient:()=>ctx},
  {get:(obj,key)=>obj[key]??((...args)=>{for(const a of args)if(typeof a==='number'&&!Number.isFinite(a))throw Error('Bad coordinate: '+key);})});
const node=()=>({
  style:{setProperty(){}},classList:{add(){}},dataset:{},setAttribute(){},addEventListener(){},
  append(el){stack.add(el);el.isConnected=true;},appendChild(el){this.append(el);},focus(){},querySelector(){return null;},
  clientWidth:390,clientHeight:808,getContext:()=>ctx,remove(){stack.delete(this);this.isConnected=false;},
  getBoundingClientRect:()=>({left:126,top:73,width:70,height:110})
});
const W={window:null,document:{body:node(),createElement:node,addEventListener(){},removeEventListener(){}},
  console:{warn(...m){warnings.push(m);}},performance:{now:()=>now},setTimeout,clearTimeout,devicePixelRatio:1,
  addEventListener(){},removeEventListener(){},SET:{fx:1},matchMedia:()=>({matches:paused}),
  requestAnimationFrame(fn){frames.set(++serial,fn);return serial;},cancelAnimationFrame(n){frames.delete(n);},
  elOf:c=>c.element};
W.window=W;
vm.createContext(W);
for(const p of ['assets/shot.js','assets/element-scenes.js','hatatori-nine/charge.js'])vm.runInContext(read(p),W);
function tick(ms){
  now+=ms;
  const q=[...frames.values()];frames.clear();q.forEach(f=>f(now));
}
const cards={FIRE:[0,1,2,3,4,5],ICE:[1,2,3,4,5,6],GRAVITY:[0,1,2,4,5,6],DEATH:[0,1,2,3,4,5],FINAL:[0]};
(async()=>{
  for(const [protocol,values] of Object.entries(cards)){
    for(const value of values){
      const play=W.ElementScenes.portrait(protocol,value,false,true);
      play(ctx,360,764,.14);play(ctx,1152,660,.54);play(ctx,844,390,.84);
    }
    const cues=[];
    const cut=W.ElementScenes.cutin(node(),protocol,values[0],2,(stage)=>cues.push(stage));
    tick(894);tick(128);tick(1070);await cut.promise;
    assert.deepEqual(cues,['opening','impact']);assert.equal(stack.size,0);
    if(protocol==='FINAL')continue;
    const target={element:node(),faceDown:true,get value(){throw Error('read concealed value');},get protocol(){throw Error('read concealed protocol');}};
    text.length=0;const src={protocol,value:values[0],element:node()};
    const pending=W.ElementScenes.impact(src,[target],'erase',null,null,()=>{});
    tick(430);assert.equal(target.element.style.visibility,'hidden');tick(255);W.ElementScenes.stop();
    assert.equal(await pending,true);assert.equal(target.element.style.visibility,undefined);assert(!text.some(t=>String(t).length));
    assert.equal(stack.size,0);
    assert.equal(await W.ElementScenes.impact({...src,faceDown:true},[target],'erase'),false);
  }
  // Exercise the exact table functions with the animated renderer used by the UI.
  // No target should move while a hit is playing, and every effect must settle once.
  const html=read('index.html');
  const until=(from,to)=>{const a=html.indexOf(from),b=html.indexOf(to,a+from.length);assert(a>=0&&b>a);return html.slice(a,b);};
  const player=()=>({lines:[[],[],[]],hand:[],discard:[],deck:[]});
  W.G={players:[player(),player()]};
  W.cardName=c=>c.protocol;W.stackRectOf=()=>node().getBoundingClientRect();
  for(const name of ['pace','fxAtCard','flyCard','floatLabel','log','render','revealTopIfNeeded','beforeCover','handRect','fxBurst'])W[name]=()=>{};
  const hits=[];
  W.COMPILE_CINEMA={hit:(s,targets,k,o,d)=>{hits.push([s.protocol,k]);return W.ElementScenes.impact(s,targets,k,o,d,()=>{});}};
  vm.runInContext(['let FXSRC=null;',until('function cardLocation(card){','function topCommandActive('),
    until('function sendToDiscard(card){','\n'),until('async function moveCard(card,targetLine=null,fxSource=FXSRC){','/* ---- 画面下シート'),
    until('async function attackFrom(tRect,target,kind,fxSource=FXSRC){','async function discardCardsFromHand(')].join('\n'),W);
  const target={element:node(),protocol:'SPEED',value:3,owner:1},holder=W.G.players[1];
  const src=(protocol,value)=>({element:node(),protocol,value,owner:0});
  holder.lines[0].push(target);
  for(const [op,line] of [
    [()=>W.moveCard(target,1,src('ICE',2)),0],
    [()=>W.flipCard(target,src('FIRE',3)),1],
    [()=>W.moveCard(target,2,src('GRAVITY',4)),1],
    [()=>W.deleteCard(target,{fxSource:src('DEATH',3)}),2]
  ]){
    const anim=op();
    tick(390);assert.equal(holder.lines[line][0],target);tick(800);assert.equal(await anim,true);
    assert.equal(stack.size,0);
  }
  assert.equal(holder.discard.length,1);assert.equal(holder.discard[0],target);
  assert.deepEqual(hits,[['ICE','move'],['FIRE','flip'],['GRAVITY','move'],['DEATH','erase']]);
  const samples=[[7,8,9],[8,38,48],[52,56,59],[25,36,47],[2,17,54],[12,38,46],[43,44,45,46]];
  let finished=0;
  const fx=W.Legion.create({clear(){},formation(){throw Error('unexpected fallback');}},{low:()=>false,sound(){}});
  for(const [j,cards] of samples.entries()){
    const fog=j===5,rank=engine.rankOf(engine.explain(cards,fog).strength,fog);
    assert.equal(rank,[4,3,2,1,0,0,4][j]);
    const d={cards,rank,fog,colors:cards.map(()=> '#ec513e'),mine:j!==3,flag:4,sum:27,mode:'full',effectStyle:'charge',speed:1,onEnd:()=>finished++};
    const actors=W.Legion.formation(d,.57);
    assert.equal(actors.length,cards.length);
    if(j===6)assert.equal(new Set(actors.map(a=>a.x)).size,4);
    if(j===0)assert(actors[0].z>actors[1].z&&actors[0].z>actors[2].z);
    if(j===1)assert(actors.every(a=>a.z===actors[0].z));
    const p=fx.formation(d);assert(fx.busy);tick(420);tick(795);tick(760);fx.skip();fx.clear();
    await p;assert(!fx.busy);assert.equal(finished,j+1);
  }
  for(const mine of [true,false]){
    const p=fx.finale({mine,flags:mine?[0,3,4,5]:[0,2,4,6,8],speed:1});
    tick(1450);tick(1020);tick(900);await p;
  }
  paused=true;assert.equal(W.ElementScenes.enabled(),false);assert.equal(fx.available(),false);
  paused=false;W.SET.fx=0;assert.equal(W.ElementScenes.enabled(),false);
  assert.equal(stack.size,0);assert.equal(frames.size,0);assert.deepEqual(warnings,[]);
  console.log('24 card portraits + final, concealed targets, 7 formations, both results, skip and cleanup passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
