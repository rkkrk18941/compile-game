/* ワーリング・ウィッチクラフト — what a recipe is made from: which kind lies on an either/or space, where each ingredient is taken from,
   and what becomes of the rest of the turn when one of these choices is changed afterwards. No screen in here: witch.js draws it, and
   the tests use this file on its own.

   choice = {in:[kind per input space], from:[per input space: 's' workbench, 'o' made by another recipe, 'b' spellbook], out:[kind per output space]}
   have   = {s:[5], o:[5], b:[5]}: what there is to take from. An entry of p.log has the same three, and g = what the recipe made.
   p.bench (see plans() in engine.js): nothing may be taken from what other recipes have made. */
(function(root,factory){
 const W=typeof require==='function'&&!root.WW?require('./engine.js'):root.WW,api=factory(W);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.WWMIX=api
})(typeof globalThis!=='undefined'?globalThis:this,function(W){
 'use strict';
 const {zero,sum,diff,add,all,options}=W,put=(v,t,n)=>{const r=v.slice();r[t]=n;return r};
 const need=e=>add(add(e.s,e.o),e.b||zero());

 /* ---- one recipe */
 /* An open spellbook gives for nothing, and what lies on the workbench is there to be used up. What other recipes have made comes last:
    it is on its way into the cauldron. */
 const source=(r,t)=>r.b[t]?'b':r.s[t]>0?'s':r.o[t]>0?'o':null;
 const rest=(have,ch,i)=>{const r={s:have.s.slice(),o:have.o.slice(),b:have.b};ch.in.forEach((t,k)=>{if(k!==i&&ch.from[k]!=='b')r[ch.from[k]][t]--});return r}; // what is there besides the other spaces
 /* a first proposal: of two kinds the one there is more of. null = the recipe cannot be made */
 function first(have,c){
  const n=c.a.length,kinds=Array(n).fill(-1),from=Array(n).fill(null),r={s:have.s.slice(),o:have.o.slice(),b:have.b};
  const list=Array.from({length:n},(_,i)=>i).sort((i,j)=>options(c.a[i]).length-options(c.a[j]).length||i-j); // spaces without a choice first
  const go=k=>{
   if(k===n)return true;const i=list[k],ts=options(c.a[i]).slice().sort((x,y)=>(r.b[y]?99:0)-(r.b[x]?99:0)||r.s[y]-r.s[x]||r.o[y]-r.o[x]);
   for(const t of ts){const f=source(r,t);if(!f)continue;kinds[i]=t;from[i]=f;if(f!=='b')r[f][t]--;if(go(k+1))return true;if(f!=='b')r[f][t]++}
   return false
  };
  return go(0)?{in:kinds,from,out:Array.from(c.b,x=>options(x)[0])}:null
 }
 /* does it leave the person a choice of kinds? Where an ingredient comes from is no question, only something that can be changed */
 function asks(have,c){
  if(Array.from(c.b).some(x=>options(x).length>1))return true;
  return W.expand(c.a).filter(v=>v.every((n,t)=>have.b[t]||n<=have.s[t]+have.o[t])).length>1
 }
 /* the same choice with another kind on space i, or null if there is none left of it */
 function flip(have,c,ch,i,t){
  if(!options(c.a[i]).includes(t))return null;const f=source(rest(have,ch,i),t);return f&&{in:put(ch.in,i,t),from:put(ch.from,i,f),out:ch.out}
 }
 /* where the ingredient on space i could come from */
 const places=(have,ch,i)=>{const r=rest(have,ch,i),t=ch.in[i];return ['b','s','o'].filter(f=>r[f][t]>0)};
 const counts=ch=>{const r={s:zero(),o:zero(),b:zero(),g:zero()};ch.in.forEach((t,i)=>r[ch.from[i]][t]++);ch.out.forEach(t=>r.g[t]++);return r};
 const plan=(p,ch)=>{const n=counts(ch);return {s:diff(p.s,n.s),out:diff(p.out,n.o),stock:n.b,gain:n.g}};     // in the form that the rules want
 const entry=(key,ch)=>({a:'use',c:key,...counts(ch),m:ch});
 /* the choice behind an entry of the log */
 function choiceOf(c,e){
  if(e.m&&e.m.from)return e.m;const kinds=e.m?e.m.in:W.lay(c.a,need(e)),r={s:e.s.slice(),o:e.o.slice()};
  return {in:kinds,from:kinds.map(t=>r.s[t]>0?(r.s[t]--,'s'):r.o[t]>0?(r.o[t]--,'o'):'b'),out:e.m?e.m.out:W.lay(c.b,e.g)}
 }

 /* ---- the whole turn. Its uses may be put into another order, as long as each finds what it takes at that moment */
 const takes=(st,e)=>all.every(t=>e.s[t]<=st.s[t]&&e.o[t]<=(st.bench?0:st.o[t])&&(!(e.b&&e.b[t])||st.b[t]));
 const after=(st,e)=>({s:diff(st.s,e.s),o:add(diff(st.o,e.o),e.g||zero()),b:e.a==='book'?put(st.b,e.t,1):st.b,bench:st.bench});
 const uses=p=>(p.log||[]).filter(e=>e.a==='use'||e.a==='book');
 /* what there was before the first recipe */
 const start=p=>{const u=uses(p);return {s:u.reduce((a,e)=>add(a,e.s),p.s),o:u.reduce((a,e)=>diff(add(a,e.o),e.g||zero()),p.out),b:p.book.map((x,t)=>x&&!u.some(e=>e.a==='book'&&e.t===t)?1:0),bench:!!p.bench}};
 /* the same kinds taken from other places, the least different first */
 function ways(st,e){
  const n=need(e);let list=[{s:zero(),o:zero(),b:zero()}];
  for(const t of all){if(!n[t])continue;const next=[];for(const x of list)for(let s=Math.min(n[t],st.s[t]);s>=0;s--)for(let o=st.bench?0:Math.min(n[t]-s,st.o[t]);o>=0;o--){const b=n[t]-s-o;if(!b||st.b[t])next.push({s:put(x.s,t,s),o:put(x.o,t,o),b:put(x.b,t,b)})}list=next}
  const far=x=>all.reduce((d,t)=>d+Math.abs(x.s[t]-e.s[t])+Math.abs(x.o[t]-e.o[t])+Math.abs(x.b[t]-(e.b?e.b[t]:0)),0);
  return list.map(x=>({x,d:far(x)})).sort((a,b)=>a.d-b.d).map(({x,d})=>d?{...e,...x,m:e.m&&{in:e.m.in,out:e.m.out}}:e)
 }
 function order(st,list,fixed,budget){
  const log=[],dead=new Set(),go=(st,left)=>{
   if(!left.length)return true;const id=left.map(e=>list.indexOf(e)).join()+'|'+st.s+'|'+st.o+'|'+st.b;if(dead.has(id)||--budget.n<0)return false;
   for(const e of left)for(const v of fixed(e)?takes(st,e)?[e]:[]:ways(st,e)){log.push(v);if(go(after(st,v),left.filter(x=>x!==e)))return true;log.pop()}
   dead.add(id);return false
  };
  return go(st,list)?log:null
 }
 function* few(n,k,to=n){if(!k){yield [];return}for(let i=to-1;i>=k-1;i--)for(const r of few(n,k-1,i))yield [i,...r]}
 /* A working turn with as many of the uses as possible. must = the one that is being changed: it keeps its place and its sources. The
    others keep their kinds, and their sources if they can; a use that finds nothing any more is dropped, the latest first. stay(e) =
    this one cannot be taken back. -> {log, gone:[entries]} or null */
 function arrange(st,list,must,stay=()=>false){
  const budget={n:5000},own=e=>e===must,try_=l=>order(st,l,()=>true,budget)||order(st,l,own,budget);let r=try_(list);if(r)return {log:r,gone:[]};
  const loose=list.filter(e=>!own(e)&&!stay(e));
  for(let k=1;k<=loose.length;k++)for(const set of few(loose.length,k)){const gone=set.map(i=>loose[i]);r=try_(list.filter(e=>!gone.includes(e)));if(r)return {log:r,gone};if(budget.n<0)break}
  return null
 }
 /* put it on the table. key(card) = how the log names a recipe */
 function apply(p,st,log,key){
  const was=new Set(uses(p).map(e=>e.c)),now=new Set(log.map(e=>e.c));let x=st;for(const e of log)x=after(x,e);
  p.s=x.s;p.out=x.o;p.book=x.b.slice();if(p.k===9)p.scholar=log.some(e=>e.a==='book');p.log=(p.log||[]).filter(e=>e.a!=='use'&&e.a!=='book').concat(log);
  p.cards.forEach(c=>{const k=key(c);if(was.has(k)||now.has(k))c.used=now.has(k)})
 }
 /* what the recipe of entry e could be made from instead, if everything else stayed: its own share goes back, what it made itself does not count */
 const pool=(p,e)=>{const st=start(p),others=uses(p).filter(x=>x!==e);return {s:add(p.s,e.s),o:p.bench?zero():others.reduce((a,x)=>add(a,x.g||zero()),st.o),b:p.book}};
 const have=(p,book=p.book)=>({s:p.s,o:p.bench?zero():p.out,b:book});
 return {first,asks,flip,places,counts,plan,entry,choiceOf,need,start,uses,arrange,apply,pool,have,after,takes}
});
