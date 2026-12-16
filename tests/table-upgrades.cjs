// node tests/table-upgrades.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const code=read('index.html');
for(const m of code.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) if(!m[1].includes('src=')) new vm.Script(m[2]);
function extract(a,b){
  const i=code.indexOf(a),j=code.indexOf(b,i+1);
  assert(i>=0&&j>i,a);return code.slice(i,j);
}
const core=vm.createContext({window:{},SET:{},G:null,other:p=>1-p});
vm.runInContext([
  extract('const D5=', 'const HEX='),
  extract('Object.assign(DB,{','\n});')+'\n});',
  extract('function cardLocation(', 'function fieldLocation('),
  extract('function sameStackHasDarkness2(', 'function hasSpiritBypass('),
  extract('const set2BaseStackTotal=', 'let set2ShuffleDepth='),
  extract('function placementScore(', 'function pickLineWithGhost('),
  'this.db=DB;this.actual=stackTotal;',
  read('assets/command-deck.js')
].join('\n'),core);
const lib=core.window.CommandDeck;
assert.equal(Object.keys(core.db).length,24);
let commands=0,faces=0,marks=new Set();
function fake(){
  return {style:{},children:[],append(el){this.children.push(el)},animate(){},querySelector(){return this;}};
}
core.protocolPoolForSet=()=>Object.keys(core.db);
core.document={createElement:fake};
core.matchMedia=()=>({matches:false});
for(const [protocol,entries] of Object.entries(core.db)){
  assert.equal(Object.keys(entries).length,6);
  for(const [v,entry] of Object.entries(entries)){
    faces++;
    for(const desc of Object.values(entry)){
      const el=fake();lib.animate(el,protocol,+v,desc,3);
      assert.equal(el.children[0].textContent,'0'+v);
      assert(el.children[1].children.length>=2);
      marks.add(el.children[1].children[0].className);
      commands++;
    }
  }
}
assert(marks.size>=10);
for(const mode of ['read','quick','normal']){
  core.SET.commandPace=mode;
  assert(lib.timing(7,30,false,false)<=7);
  assert(lib.timing(7,30,true,true)>lib.timing(7,30,false,false));
}
let seed=777;
function rand(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;}
const effects=[['DARKNESS',2],['METAL',0],['SMOKE',2],['MIRROR',0],['CLARITY',0],['ICE',6],['DEATH',4]];
function card(){const [protocol,value]=effects[rand(effects.length)];return {protocol,value,faceDown:rand(4)===0};}
const player=()=>({lines:Array.from({length:3},()=>Array.from({length:rand(8)},card)),hand:Array.from({length:1+rand(7)},card),deck:[],discard:[]});
function reference(own,opp,n){
  const count=(arr,p,v)=>arr.filter(x=>!x.faceDown&&x.protocol===p&&x.value===v).length;
  const hidden=arr=>arr.filter(x=>x.faceDown).length;
  return own.filter(x=>!x.faceDown).reduce((n,c)=>n+c.value,0)+(count(own,'DARKNESS',2)?4:2)*hidden(own)-count(opp,'METAL',0)*2+
    count(own,'CLARITY',0)*n+count(own,'MIRROR',0)*opp.length+count(own,'SMOKE',2)*(hidden(own)+hidden(opp));
}
for(let i=0;i<2500;i++){
  const players=[player(),player()],p=i%2,l=rand(3),a=players[p],b=players[1-p],c=a.hand[0],mode=rand(7)>2?'down':'up';
  core.G={players};
  const before=JSON.stringify(players);
  const result=core.placementScore(p,l,c,mode);
  assert.equal(JSON.stringify(players),before);
  a.hand.shift();c.faceDown=mode==='down';a.lines[l].push(c);
  assert.equal(result.mine,reference(a.lines[l],b.lines[l],a.hand.length));
  assert.equal(result.theirs,reference(b.lines[l],a.lines[l],b.hand.length));
  assert.equal(result.mine,core.actual(p,l));assert.equal(result.theirs,core.actual(1-p,l));
  assert.equal(result.need===0,result.mine>=10&&result.mine>result.theirs);
}
console.log('COMPILE',faces,'cards,',commands,'command previews, 2500 placements passed');
const E=require('../hatatori-nine/engine.js');
const field=vm.createContext({window:{HTN_ENG:E}});
vm.runInContext(read('hatatori-nine/field.js').replace(/export function/g,'function'),field);
let actions=0,claims=0,previews=0;
for(let seed=1;seed<=100;seed++){
  const s=E.newGame({seed,tactics:seed%4!==0,claims:seed%2?'manual':'auto'}),m={};
  field.recordPosition(m,E.viewFor(s,0));
  for(let i=0;i<500&&s.phase!=='over';i++){
    const me=s.turn,v=E.viewFor(s,me),all=E.legalActions(s);
    const a=all.find(a=>a.t==='claim')??all[rand(all.length)];
    assert(a);
    const before=JSON.stringify(v);
    const t=v.flags.map((fl,f)=>field.scoutLine(v,f,a.c));
    for(const [f,x] of t.entries())if(x.target!=null){
      assert.notEqual(x.target,a.c);
      assert(E.unseenMask(v)[x.target]);
      const cards=v.flags[f].side[me].map(e=>e.c).concat(a.c,x.target);
      assert.equal(x.ceiling,E.bestStrength(cards,cards.length,v.flags[f].fog>=0,null));
    }
    assert.equal(before,JSON.stringify(v));
    const res=E.apply(s,a);assert(res.ok,a.t);actions++;
    let publicView=E.viewFor(s,0);
    for(const e of res.ev){
      field.recordPosition(m,publicView,e);
      if(e.k==='claim')claims++;
      if(e.k==='card'&&t[e.f]?.score!=null){
        assert.equal(t[e.f].score,E.sideStrength(s.flags[e.f],me));previews++;
      }
    }
    assert.equal((field.lanes(publicView,{},0).match(/data-flag=/g)||[]).length,9);
  }
  assert.equal(s.phase,'over');
  assert(!/hand|deck|discard|scout|seed/.test(JSON.stringify(m.review)));
  assert.equal(JSON.stringify(m.review.at(-1).flags),JSON.stringify(s.flags));
}
assert(previews>100);
const v=E.viewFor(E.newGame({seed:9}),0);
v.flags[2].claimed=v.flags[4].claimed=0;
v.flags[1].claimed=v.flags[5].claimed=v.flags[7].claimed=v.flags[8].claimed=1;
assert.equal(field.scoutLine(v,3).mine,'breakthrough');
assert.equal(field.scoutLine(v,3).rival,'envelopment');
v.flags[3].side[0]=[{c:3},{c:4}];v.flags[3].side[1]=[{c:13},{c:14},{c:15}];
assert.equal(field.scoutLine(v,3,5).comparison,'同点・相手が先に完成');
v.flags[3].mud=1;
assert.equal(field.scoutLine(v,3,5).left,1);
v.flags[3].fog=1;v.flags[3].side[0].push({c:5});
assert.equal(field.scoutLine(v,3,60).score,25);
console.log('Battle Line 100 games,',actions,'actions,',claims,'claims,',previews,'formation forecasts passed');
