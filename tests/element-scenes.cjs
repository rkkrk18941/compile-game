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
W.window=W;W.HTN_ENG=engine;
vm.createContext(W);
for(const p of ['assets/shot.js','assets/command-scenes.js','assets/command-props.js','assets/command-chimes.js','assets/protocol-fx.js','assets/element-scenes.js','hatatori-nine/tactical-scenes.js','hatatori-nine/charge.js'])vm.runInContext(read(p),W);
function tick(ms){
  now+=ms;
  const q=[...frames.values()];frames.clear();q.forEach(f=>f(now));
}
const source=read('index.html');
const cardDB=source.slice(source.indexOf('const D5='),source.indexOf('const HEX='))+
  source.slice(source.indexOf('Object.assign(DB,{'),source.indexOf('\n});',source.indexOf('Object.assign(DB,{')))+'\n});DB';
W.DB=vm.runInNewContext(cardDB);
const cards={...Object.fromEntries(Object.entries(W.DB).map(([p,v])=>[p,Object.keys(v).map(Number)])),FINAL:[0]};
const plans=W.CommandScenes;
let printed=0,casts=0;
assert.equal(Object.keys(W.ProtocolFX.motif).length,20);
assert.deepEqual(Object.keys(plans.score).sort(),Object.keys(W.DB).sort());
for(const [p,rows] of Object.entries(W.DB))for(const [v,desc] of Object.entries(rows)){
  printed++;
  assert(W.ElementScenes.handles(p));
  const directions=plans.score[p][v];
  assert.deepEqual(typeof directions==='string'?['m']:Object.keys(directions).sort(),Object.keys(desc).sort());
  for(const [key,str] of Object.entries(desc)){
    casts++;
    assert.equal(plans.channel(p,v,str),key);
    assert.equal(plans.channel(p,v,'',{t:'上段',m:'中段',b:'下段'}[key]+'・プレビュー'),key);
    const steps=plans.plan(p,v,key);
    assert(steps.length);assert(steps.every(step=>step.options.every(o=>o.label&&!o.label.includes('undefined'))));
    const preview=W.ElementScenes.portrait(p,Number(v),true,false,key);
    for(const [i,op] of steps.entries()){
      preview(ctx,390,844,(i+.44)/steps.length*.77+.092);
      W.CommandChimes.play(p,'motion-'+op.kind,(f,d,len,amp,type,end)=>{assert(f>0&&len>0&&amp>0);},()=>{});
    }
  }
}
assert.equal(printed,144);assert.equal(casts,172);
assert.equal(plans.plan('FIRE',0,'t').map(x=>x.kind).join(','),'draw,flip');
assert.equal(plans.plan('FIRE',0,'m').map(x=>x.kind).join(','),'flip,draw');
assert.equal(plans.plan('WATER',2)[0].count,2);assert.equal(plans.plan('WATER',2)[1].kind,'swap');
assert.equal(plans.plan('ICE',4,'b')[0].kind,'seal');
assert.equal(plans.plan('LIFE',1).length,2);
assert.equal(plans.plan('FEAR',0,'m')[0].options.length,2);
assert.equal(plans.plan('CLARITY',2).map(x=>x.kind).join(','),'reveal,draw,shuffle,play');
(async()=>{
  for(const [protocol,values] of Object.entries(cards)){
    for(const value of values){
      const play=W.ElementScenes.portrait(protocol,value,false,true);
      play(ctx,360,764,.14);play(ctx,1152,660,.54);play(ctx,844,390,.84);
    }
    const cues=[];
    const cut=W.ElementScenes.cutin(node(),protocol,values[0],2,(stage)=>cues.push(stage));
    tick(894);tick(128);tick(1070);await cut.promise;
    assert.deepEqual(cues.filter(c=>!c.startsWith('motion-')),['opening','impact']);assert.equal(stack.size,0);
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
  const fx=W.Legion.create({clear(){},formation(){throw Error('unexpected fallback');}},{low:()=>false,sound(){},paintCard(){}});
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
  for(let c=60;c<70;c++){
    const e={k:c<64?'card':c<66?'env':'guile',c,p:0,f:c<66?2:undefined};
    const next=c>66?{k:'move',p:0,from:2,to:c===68?-1:6}:null;
    const d=W.TacticalScenes.event(e,next,0);
    assert.equal(d.c,c);assert(d.mine);
    if(next){assert.equal(d.from,2);assert.equal(d.to,next.to);}
    const p=fx.tactic({...d,speed:1});assert(fx.busy);
    tick(268);tick(507);tick(539);tick(953);await p;assert(!fx.busy);
  }
  for(let c=0;c<60;c++){
    const e={k:'card',c,p:0,f:3};
    assert.equal(W.TacticalScenes.event(e,null,0),null);
    const a=W.TacticalScenes.accent({host:node(),scene:{screenOf:()=>[136,123]},e,mine:true,colors:Array(6).fill('#ffaa88'),speed:1,low:true});
    tick(202);tick(368);await a.promise;
  }
  for(const k of ['draw','sret','sdraw','move','turn','claim']){
    assert.equal(W.TacticalScenes.event({k,get c(){throw Error('private event');}},null,0),null);
  }
  paused=true;assert.equal(W.ElementScenes.enabled(),false);assert.equal(fx.available(),false);
  paused=false;W.SET.fx=0;assert.equal(W.ElementScenes.enabled(),false);
  assert.equal(stack.size,0);assert.equal(frames.size,0);assert.deepEqual(warnings,[]);
  console.log('24 protocols / 144 cards / 172 commands, hidden targets & cleanup, 10 tactics, 60 troops, 7 formations and results passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
