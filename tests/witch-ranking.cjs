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
ctx.G=g;ev('g=G;cfg.cast=true;flat=true;render(true)');assert.match(el('main').innerHTML,/決勝点を渡した人　A1/);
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
console.log('PASS settlement / online view / resume / tie / UI / shuffle / private mode')
