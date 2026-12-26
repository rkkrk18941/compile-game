/* ワーリング・ウィッチクラフト — the strongest CPU off the main thread, so the table keeps moving while it thinks.
   It receives a masked game (no hidden hands) and answers with one decision. */
const v=self.location.search;
importScripts('engine.js'+v,'models.js'+v,'ai.js'+v);
WWAI.useModels(Object.fromEntries(Object.entries(WWMODELS).map(([n,m])=>[n,m.map(w=>Float64Array.from(w,x=>x/100))])));
self.onmessage=e=>{const d=e.data;let act=null;try{act=WWAI.decide(d.what,d.m,d.i,d.level,d.o)}catch(err){act=null}self.postMessage({id:d.id,act})};
