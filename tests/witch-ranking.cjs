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
ctx.G=g;ev('g=G;cfg.cast=true;flat=true;render(true)');assert.match(el('main').innerHTML,/1位<\/span><b>A0<\/b><strong><\/strong><em>1勝<.*2位<\/span><b>A2.*3位<\/span><b>A1 <small>CPU<\/small><\/b><strong>−1<\/strong>/s);
assert.match(ev('resultBody()'),/ここまでの順位/);ev("dispatch('rank')");assert.match(el('dialog').innerHTML,/通算ランキング/);ev("dispatch('rank:cast')");assert.match(el('dialog').innerHTML,/ロゼッタ/);ev("dispatch('close');home()");assert.match(el('main').innerHTML,/通算ランキング/);
/* the minus is for whoever gave the winner 5 points or more */
g=game();g.ps[0].pot[0]=1;W.power(g.ps[0],4,0);pour(g);check(g,[1,-1,0]);
g=game();g.ps[0].circle[0]=3;g.ps[0].pot[0]=1;W.power(g.ps[0],4,0);pour(g);check(g,[1,0,0]); // 4 given, 1 of one's own
g=game();g.ps[0].pot[0]=1;W.power(g.ps[0],4,0);check(g,[1,0,0]);
g=game(5);pour(g);g.ps[2].circle[0]=5;pour(g,2);check(g,[0,0,1,-1,0]); // A1 gave 5, but A3 gave more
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
const extra=ctx.window.WWCHARA.push({name:'Test',movies:['1.mp4','2.mp4','3.mp4','4.mp4','5.mp4'],lines:{brew:Array.from({length:10},(_,i)=>i+'.mp3')}})-1;
for(const [fn,n] of [[()=>cast.nextMovie(extra),5],[()=>cast.speech(extra,'brew'),10],[()=>cast.nextMovie(0),3]]){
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
/* the places: wins first; the minus only between people with the same number of wins */
{local.clear();var v=view(),K=v.rank,rec=(id,...rows)=>local.set('playroom.ww.finish.1.'+id,JSON.stringify({id,cast:false,rows:rows.map(([name,delta,cpu])=>({name,who:0,cpu:!!cpu,delta}))}));
const game=(goal,...l)=>({phase:'result',win:l.filter(x=>x[1]>=goal).map(x=>x[0]),n:l.length,i:0,h:1,ps:l.map(([name],i)=>({name,who:i,id:i})),series:{goal,number:9,wins:l.map(x=>x[1]),points:l.map(x=>x[1]-x[2])}}),
 order=q=>[...K.places(q)].map(x=>x.place+q.ps[x.i].name+(x.minus?'-'+x.minus:'')).join(' ');
// A has 3 wins and is first, however often A gave. B and C have 2 wins each: B gave a winner the points once, C never
assert.equal(order(game(3,['A',3,4],['B',2,1],['C',2,0],['D',0,2])),'1A 2C 3B-1 4D');
assert.equal(order(game(3,['A',3,0],['B',2,1],['C',2,1],['D',0,0])),'1A 2B-1 2C-1 4D');
assert.equal(order(game(3,['A',1,1],['B',1,0],['C',0,0],['D',0,1])),'1B 2A-1 3C 4D-1');
assert.equal(order(game(3,['A',0,0],['B',1,0],['C',0,0],['D',0,1])),'1B 2A 2C 4D-1');
assert.equal(order(game(2,['A',2,2],['B',2,0],['C',1,0])),'1A 1B 3C'); // both got there in the same game
const o=game(3,['A',2,2],['B',2,0]);delete o.series.points;assert.equal(order(o),'1A 1B'); // a match from before there were points
const one={phase:'result',win:['B'],n:3,i:0,h:1,ps:['A','B','C'].map((name,i)=>({name,who:i,id:i})),ranking:{id:'one-1',rows:[['A',0],['B',1],['C',-1]].map(([name,delta],i)=>({name,who:i,cpu:false,delta}))}};
assert.equal(order(one),'1B 2A 3C-1');delete one.ranking;assert.equal(order(one),'1B 2A 2C');
let q=game(3,['A',3,4],['B<b>',2,1],['C',2,0]);v.ctx.G=q;v.ev('g=G');let t=K.summary(q);assert.match(t,/最終順位.*3勝.*2勝.*−1.*2勝.*渡した回数/s);assert(!t.includes('<b>B<b>')&&!/−4|＋/.test(t));q.series.wins[0]=2;assert.match(K.summary(q),/ここまでの順位/);
t=K.summary(game(3,['A',3,2],['B',1,3],['C',0,1]));assert(!/−|回数/.test(t)); // nobody level with anybody: no minus to be seen
rec('solo-1',['A',1],['CPU 1',-1,1]);rec('solo-2',['A',1],['CPU 1',0,1]);rec('duo-1',['A',1],['B',-1]);rec('duo-2',['A',0],['B',1],['CPU 1',-1,1]);rec('trio-1',['A',1],['B',0],['C',-1]);rec('other',['A',0],['C',1]);rec('now-1',['B',0],['A',1],['CPU 1',-1,1]);
assert.deepEqual([...K.totals(K.read(),false)].map(x=>x.rank+x.name+x.w+x.l).join(' '),'1A50 2B11 2C11 4CPU 103');
/* two phones make up what the other lacks, but only of games in which both took part */
const mine=new Map(local),his=new Map([['playroom.ww.finish.1.his-1',JSON.stringify({id:'his-1',cast:true,rows:[{name:'A',who:1,cpu:false,delta:0},{name:'B',who:2,cpu:false,delta:1}]})],['playroom.ww.finish.1.his-2',JSON.stringify({id:'his-2',cast:false,rows:[{name:'B',who:1,cpu:false,delta:0},{name:'D',who:2,cpu:false,delta:1}]})]]);
const at=(m,f)=>{const keep=new Map(local);local.clear();m.forEach((x,k)=>local.set(k,x));const r=f();m.clear();local.forEach((x,k)=>m.set(k,x));local.clear();keep.forEach((x,k)=>local.set(k,x));return r},wire=x=>JSON.parse(JSON.stringify(x));
const all=wire(at(mine,()=>K.all('A','B')));assert.equal(all.length,4);assert(!JSON.stringify(all).includes('other')&&!JSON.stringify(all).includes('solo'));
assert.notEqual(at(mine,()=>K.digest('A','B')),at(his,()=>K.digest('A','B')));const lack=wire(at(his,()=>K.merge(all,'A','B')));assert.deepEqual(lack.map(x=>x[0]),['his-1']);at(mine,()=>K.merge(lack,'A','B'));
assert.equal(at(mine,()=>K.digest('A','B')),at(his,()=>K.digest('A','B')));assert.equal(at(his,()=>K.merge(at(mine,()=>K.all('A','B')),'A','B')).length,0);
const n0=mine.size;for(const bad of [null,5,'x',[null],[[1,2]],[['ok-id',0,['A',0,0,5],['B',0,0,0]]],[['ok-id',0,['A',0,0,1],['Z',0,0,0]]],[['BAD ID!',0,['A',0,0,1],['B',0,0,0]]],[['ok-id',0,['A','x',0,1],['B',0,0,0]]]])at(mine,()=>K.merge(bad,'A','B'));assert.equal(mine.size,n0)}
console.log('PASS settlement / points of a match / places / records made up / online view / resume / tie / UI / shuffle / private mode')
