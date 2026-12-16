import {Match,keys,stream,shuffle,valid,name} from '../v2/engine.js';
import {decide} from '../v2/rival.js';
import assert from 'node:assert/strict';
const hits=new Set(),plays=new Set(),tally={},rnd=stream(666);
let rounds=0,ties=0,asks=0;
function test(seed){
 const pool=shuffle([...keys],rnd),conf={seed,first:seed%2,decks:[pool.slice(0,3),pool.slice(3,6)],pulse:seed%4>0,control:!!(seed%3)};
 const g=new Match(conf),it=g.run();
 let step=it.next(),n=0;
 while(!step.done){
  const e=step.value;
  if(++n>4000)throw Error('loop');
  if(e.type==='ask'){
   const x=decide(g,e,seed%3,rnd);
   assert(valid(e,x));
   if(!asks++)assert.equal(it.next(-1).value,e);
   if(seed%5===0&&e.kind!=='discard')step=it.next(Math.floor(rnd()*e.opts.length));
   else step=it.next(x);
  }else{
   tally[e.kind]=(tally[e.kind]||0)+1;
   if(e.kind==='turn'||e.kind==='end'){
    const list=g.players.flatMap(a=>a.deck.concat(a.hand,a.bin,...a.lanes)).map(c=>c.id);
    assert.equal(list.length,36);
    assert.equal(new Set(list).size,36);
    for(const a of g.players)assert.equal(new Set(a.pr.map(t=>t.k)).size,3);
   }
   if(e.kind==='trigger')hits.add(name(e.c)+e.ch);
   if(e.kind==='play'&&!e.d)plays.add(name(e.c));
   step=it.next();
  }
 }
 if(g.winner<0)ties++;else assert.equal(g.score(g.winner),3);
 rounds+=g.turn;
}
let runs=+process.argv[2]||500;
for(let i=0;i<runs;i++)test(i+1);
console.log({runs,ties,rounds,asks,faces:plays.size,triggered:hits.size,tally});

import {DB} from '../v2/cards.js';
import {plan} from '../v2/actions.js';
import {parseCode,newCode} from '../v2/link.js';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const original=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const extra=original.indexOf('Object.assign(DB,{');
const source=original.slice(original.indexOf('const D5='),original.indexOf('const HEX='))+
 original.slice(extra,original.indexOf('\n});',extra)+4)+';JSON.stringify(DB);';
assert.deepEqual(DB,JSON.parse(runInNewContext(source)));
let commands=0;
for(const k of keys){
 assert.equal(Object.keys(DB[k]).length,6);
 for(const [v,fields] of Object.entries(DB[k]))for(const field of Object.keys(fields)){
  const score=plan(k,v,field);
  assert(score.length&&score.every(t=>t.label&&!t.label.includes('undefined')),k+v+field);
  commands++;
 }
}
assert.equal(commands,172);
assert.equal(keys.length,24);
assert.equal(parseCode('bad'),'' );
for(let i=0;i<100;i++){const pin=newCode();assert.equal(parseCode(pin.toLowerCase()),pin)}
const layout={seed:35115,decks:[['FIRE','WATER','LIFE'],['ICE','SPEED','METAL']],pulse:true};
const check=new Match(layout);
const water=check.players[0].hand.find(c=>c.id==='WATER1');
assert.deepEqual(check.legal(0,water).filter(o=>!o.d).map(o=>o.l),[1]);
assert.equal(check.legal(0,water).filter(o=>o.d).length,3);
const sequence=check.run();sequence.next();const choice=sequence.next().value;
let res=sequence.next(choice.opts.findIndex(o=>o.c===water&&!o.d));
while(res.value.type!=='ask')res=sequence.next();
assert.deepEqual([0,1,2].map(i=>check.total(0,i)),[2,1,2]);
assert.equal(check.players[0].charge,1);
const more=new Match(layout);
more.players[0].charge=3;
const play=more.action(0),ready=play.next().value;
let x=play.next(ready.opts.findIndex(a=>a.pulse==='draw'));
while(x.value.type!=='ask')x=play.next();
assert.equal(more.players[0].charge,0);assert.equal(more.players[0].hand.length,6);
assert.equal(x.value.kind,'play');
let testState=new Match(layout);
testState.players[0].lanes[0].push({k:'LIFE',v:5},{k:'FIRE',v:5});
assert(testState.ready(0,0));
testState.players[1].lanes[0].push({k:'METAL',v:5},{k:'ICE',v:5});
assert(!testState.ready(0,0));
console.log('Verified V1 card data, 172 descriptions, all action labels, legal plays, thresholds, bonus and room keys.');
