const W=require('../games/witch-table/engine.js'),R=require('../games/witch-table/room.js'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const local=new Map(),ls={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v),get length(){return local.size},key:i=>Array.from(local.keys())[i]};
const view=()=>{let els={},fn=()=>{},el=(k)=>els[k]??={hidden:true,classList:{add:fn,remove:fn,toggle:fn,contains:()=>false},querySelector:()=>({focus:fn}),querySelectorAll:()=>[]};
let ctx=vm.createContext({URL,console,Image:class{},localStorage:ls,window:{scrollTo:fn},document:{currentScript:{src:'https://example.org/team/cast.js?v=test'},querySelector:()=>null,addEventListener:fn,getElementById:el,body:el('body')},addEventListener:fn,WW:W,WWAI:{loadModels:fn,LEVELS:['','1','2','3','4','5']},WWMIX:{},WWMODELS:{},N:null,onlineDo:()=>false,WWMusic:{speak:fn},setTimeout,clearTimeout});
let ev=t=>vm.runInContext(t,ctx);
for(let name of ['chara/chara','cast','ranking','witch'])ev(fs.readFileSync(require.resolve('../games/witch-table/'+name+'.js'),'utf8').split('WWMusic.init();')[0]);
return {ctx,ev,el,rank:ev('WWRank'),cast:ev('WWCAST')}};
const {ctx,ev,el,rank,cast}=view();
const game=(n=3)=>{let g=W.create(n,1,false,2);W.fresh(g);g.ps.forEach((p,i)=>{p.who=i;p.name='A'+i;p.s=W.zero()});g.ps[0].circle[0]=4;g.i=0;return g};
function pour(g,i=0){g.ps[i].pot[0]=1;W.target(g,i).s[0]=W.cap[0]}
const check=(g,d)=>{W.settle(g);assert.deepEqual(g.ranking.rows.map(x=>x.delta),d);let id=g.ranking.id;W.settle(g);assert.equal(id,g.ranking.id)};
let g=game();W.settle(g);assert(!g.ranking);rank.record(g,true);assert.equal(rank.read().length,0);
g=game();pour(g);check(g,[1,-1,0]);rank.record(g,true);rank.record(JSON.parse(JSON.stringify(g)),true);assert.equal(rank.read().length,1);
assert.equal(view().rank.read().length,1);
ctx.G=g;ev('g=G;cfg.cast=true;flat=true;render(true)');assert.match(el('main').innerHTML,/A1 <small>CPU<\/small><\/b>\s*<strong class="rdDown"><small>渡した<\/small>−1/);
assert.match(ev('resultBody()'),/通算順位/);ev("dispatch('rank')");assert.match(el('dialog').innerHTML,/通算ランキング/);ev("dispatch('rank:cast')");assert.match(el('dialog').innerHTML,/ロゼッタ/);ev("dispatch('close');home()");assert.match(el('main').innerHTML,/通算ランキング/);
g=game();g.ps[0].pot[0]=1;W.power(g.ps[0],4,0);pour(g);check(g,[1,0,0]);
g=game();g.ps[1].s[0]=1;W.force(g,1,0);check(g,[1,-1,0]);
g=game();g.ps[1].s[0]=1;W.force(g,1,0);g.ps[0].pot[0]=1;W.power(g.ps[0],4,0);check(g,[1,-1,0]);
g=game(2);g.ps[1].circle[0]=4;pour(g);pour(g,1);check(g,[1,1]);
g=game(5);g.ps[0].circle[0]=0;g.ps[4].circle[0]=4;pour(g,4);check(g,[-1,0,0,0,1]);
let r=new R.Room({seats:[0,1,2].map(i=>({who:i,name:'P'+i,cid:String(i)})),goal:2});r.start();
for(let i=0;i<3;i++)r.act(i,r.step,{u:r.G.ps[i].hand[0].u});
r.G.ps[1].circle[0]=4;r.G.ps[1].out[0]=2;r.G.ps[2].s[0]=3;
for(let i=0;i<3;i++)r.act(i,r.step,{log:[]});
assert.equal(r.G.phase,'result');assert.deepEqual(r.G.ranking.rows.map(x=>x.delta),[0,1,-1]);
for(let i=0;i<3;i++)rank.record(R.open(r.view(i)),false);
let restored=new R.Room({saved:r.save()});rank.record(R.open(restored.view(1)),false);
assert.equal(rank.read().length,2);assert.equal(rank.totals(rank.read(),true).length,3);
restored.start();assert(!restored.G.ranking);assert.equal(restored.G.series.number,2);
assert.deepEqual([...rank.totals(rank.read(),false)].map(x=>x.rank),[1,1,3,3,5,5]);
ctx.window.WWCHARA.push({name:'Test',movies:['1.mp4','2.mp4','3.mp4','4.mp4','5.mp4'],lines:{brew:Array.from({length:10},(_,i)=>i+'.mp3')}});
for(const [fn,n] of [[()=>cast.nextMovie(5),5],[()=>cast.speech(5,'brew'),10],[()=>cast.nextMovie(0),3]]){
 let prev='';for(let run=0;run<100;run++){let seen=new Set();for(let i=0;i<n;i++){let v=fn();assert(v);assert.notEqual(v,prev);seen.add(v);prev=v}assert.equal(seen.size,n)}
}
assert.equal(cast.speech(0,'start'),'');assert.match(cast.speech(2,'brew'),/3-brew/);
const deny=view();deny.ctx.localStorage={setItem(){throw Error()},getItem(){throw Error()}};deny.rank.record(g,true);assert.equal(deny.rank.read().length,1);
/* the points of a match go along with the people to their new seats */
{const ends=(r,name)=>{const G=r.G,w=G.ps.findIndex(p=>p.name===name);for(let i=0;i<G.n;i++)r.act(i,r.step,{u:G.ps[i].hand[0].u});G.ps.forEach(p=>{p.circle=W.zero();p.s=W.zero();p.k=0;p.forced=-1});G.ps[w].circle[0]=4;G.ps[w].pot[0]=1;W.target(G,w).s[0]=W.cap[0];for(let i=0;i<G.n;i++)r.act(i,r.step,{log:[]});assert.equal(G.win.join(),name)};
let t=new R.Room({seats:[0,1,2,3].map(i=>({who:i,name:'P'+i,cid:String(i)})),goal:3}),pts={},n=0;t.start();
for(const who of ['P2','P0','P2','P1','P2']){n++;ends(t,who);t.G.ranking.rows.forEach(x=>pts[x.name]=(pts[x.name]||0)+x.delta);assert.equal(t.G.series.number,n);assert.deepEqual(t.G.ps.map((p,i)=>t.G.series.points[i]),t.G.ps.map(p=>pts[p.name]));
 assert.deepEqual(t.view(1).g.series.points,t.G.series.points);if(n===2)t=new R.Room({saved:JSON.parse(JSON.stringify(t.save()))});if(n<5)t.start()}
assert(W.finished(t.G));t.start();assert.deepEqual(t.G.series.points,[0,0,0,0]);
const o=new R.Room({seats:[0,1,2].map(i=>({who:i,name:'P'+i,cid:String(i)})),goal:3});o.start();ends(o,'P0');delete o.G.series.points;o.start();assert.equal(o.G.series.points,undefined);ends(o,'P1')} // a match from before there were points goes on without
/* alone or with friends; everybody who sits here must have been there; the page that runs the game adds up */
{local.clear();const v=view(),K=v.rank,rec=(id,...rows)=>local.set('playroom.ww.finish.1.'+id,JSON.stringify({id,cast:false,rows:rows.map(([name,delta,cpu])=>({name,who:0,cpu:!!cpu,delta}))}));
rec('solo-1',['A',1],['CPU 1',-1,1]);rec('solo-2',['A',1],['CPU 1',0,1]);rec('duo-1',['A',1],['B',-1]);rec('duo-2',['A',0],['B',1],['CPU 1',-1,1]);rec('trio-1',['A',1],['B',0],['C',-1]);rec('other',['A',1],['C',-1]);
const game=(id,...rows)=>({phase:'result',win:['A'],n:rows.length,i:0,ps:rows.map(([name])=>({name,who:0})),ranking:{id,rows:rows.map(([name,delta,cpu])=>({name,who:0,cpu:!!cpu,delta}))}});
let q=game('now-1',['B',0],['A',1],['CPU 1',-1,1]);K.tally(q,false);assert.deepEqual(q.ranking.sum,[0,3,-2]);assert.equal(q.ranking.of,4);assert(!local.get('playroom.ww.finish.1.now-1').includes('sum'));
q=game('now-2',['A',1],['CPU 1',-1,1]);K.tally(q,false);assert.deepEqual(q.ranking.sum,[3,-2]);assert.equal(q.ranking.of,3);
v.ctx.G=q;v.ev('g=G');q.ranking.sum=[7,-7];assert.match(K.summary(q),/＋7/);delete q.ranking.sum;assert.match(K.summary(q),/＋3/);
q=game('now-1',['B',0],['A<b>',1]);K.tally(q,false);assert(!K.summary(q).includes('<b>A<b>'));
/* two phones make up what the other lacks, but only of games in which both took part */
const mine=new Map(local),his=new Map([['playroom.ww.finish.1.his-1',JSON.stringify({id:'his-1',cast:true,rows:[{name:'A',who:1,cpu:false,delta:0},{name:'B',who:2,cpu:false,delta:1}]})],['playroom.ww.finish.1.his-2',JSON.stringify({id:'his-2',cast:false,rows:[{name:'B',who:1,cpu:false,delta:0},{name:'D',who:2,cpu:false,delta:1}]})]]);
const at=(m,f)=>{const keep=new Map(local);local.clear();m.forEach((x,k)=>local.set(k,x));const r=f();m.clear();local.forEach((x,k)=>m.set(k,x));local.clear();keep.forEach((x,k)=>local.set(k,x));return r},wire=x=>JSON.parse(JSON.stringify(x));
const all=wire(at(mine,()=>K.all('A','B')));assert.equal(all.length,4);assert(!JSON.stringify(all).includes('other')&&!JSON.stringify(all).includes('solo'));
assert.notEqual(at(mine,()=>K.digest('A','B')),at(his,()=>K.digest('A','B')));const lack=wire(at(his,()=>K.merge(all,'A','B')));assert.deepEqual(lack.map(x=>x[0]),['his-1']);at(mine,()=>K.merge(lack,'A','B'));
assert.equal(at(mine,()=>K.digest('A','B')),at(his,()=>K.digest('A','B')));assert.equal(at(his,()=>K.merge(at(mine,()=>K.all('A','B')),'A','B')).length,0);
const n0=mine.size;for(const bad of [null,5,'x',[null],[[1,2]],[['ok-id',0,['A',0,0,5],['B',0,0,0]]],[['ok-id',0,['A',0,0,1],['Z',0,0,0]]],[['BAD ID!',0,['A',0,0,1],['B',0,0,0]]],[['ok-id',0,['A','x',0,1],['B',0,0,0]]]])at(mine,()=>K.merge(bad,'A','B'));assert.equal(mine.size,n0)}
console.log('PASS settlement / points of a match / who counts / records made up / online view / resume / tie / UI / shuffle / private mode')
