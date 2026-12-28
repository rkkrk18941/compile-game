'use strict';
/* The places. Whoever has won more often stands higher, and nothing can change that. Only between people with the same number of wins it counts
   how often somebody gave the winner the points: settle() in engine.js notes +1 for a win, -1 for whoever gave the winner 5 points or more.
   This browser keeps one record per game for the book, each under a key of its own, so that two tabs can finish at the same time. People are
   known by the name they play under. */
const WWRank=(()=>{
 const prefix='playroom.ww.finish.1.',volatile=new Map(),MOST=200;
 const safe=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const valid=x=>x&&typeof x.id==='string'&&/^[a-z0-9-]{5,80}$/.test(x.id)&&
  Array.isArray(x.rows)&&x.rows.length>=2&&x.rows.length<=5&&x.rows.every(r=>
   r&&typeof r.name==='string'&&r.name.length<=32&&[-1,0,1].includes(r.delta)&&(r.who==null||Number.isInteger(r.who)&&r.who>=0&&r.who<100));
 const people=r=>r.rows.filter(x=>!x.cpu).map(x=>x.name),keyOf=(r,cast)=>cast?'c'+r.who:(r.cpu?'bot:':'human:')+r.name;
 function put(r){ // one record more, unless it is here already
  const key=prefix+r.id;if(volatile.has(key))return;
  try{if(localStorage.getItem(key)==null)localStorage.setItem(key,JSON.stringify(r))}
  catch{volatile.set(key,r)}
 }
 function record(game,cast){
  const r=game?.ranking;if(game?.phase!=='result'||!game.win?.length||!valid(r))return;
  put({id:r.id,rows:r.rows.map(({name,who,cpu,delta})=>({name,who,cpu:!!cpu,delta})),cast:!!cast})
 }
 function read(){
  const all=new Map(volatile);
  try{for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);if(!key?.startsWith(prefix))continue;
   try{const r=JSON.parse(localStorage.getItem(key));if(valid(r)&&key===prefix+r.id)all.set(key,r)}catch{}
  }}catch{}
  return [...all.values()]
 }
 function totals(history,cast){
  const map=new Map();
  for(const item of history){
   if(cast&&!item.cast)continue;
   for(const row of item.rows){
    if(cast&&!CAST.order.includes(row.who))continue;
    const key=keyOf(row,cast);
    const a=map.get(key)||{key,name:cast?CAST.name(row.who)||'キャラ '+(row.who+1):row.name,cpu:!cast&&row.cpu,n:0,w:0,l:0};
    a.n++;a.w+=+(row.delta===1);a.l+=+(row.delta===-1);map.set(key,a)
   }
  }
  const list=[...map.values()].sort((a,b)=>b.w-a.w||a.l-b.l||a.name.localeCompare(b.name,'ja'));
  list.forEach((x,i)=>x.rank=i&&x.w===list[i-1].w&&x.l===list[i-1].l?list[i-1].rank:i+1);return list
 }

 /* ---- after a game: the places in this match, the same on every phone because they come with the game */
 function places(game){
  const s=game.series,rows=valid(game.ranking)?game.ranking.rows:game.ps.map(p=>({delta:+game.win.includes(p.name)})),all=game.ps.map((_,i)=>i),id=i=>game.ps[i].id??i;
  const wins=s?s.wins:rows.map(x=>+(x.delta>0)),gave=s?s.wins.map((w,i)=>s.points?w-s.points[i]:0):rows.map(x=>+(x.delta<0));
  const first=i=>s&&WW.finished(game)&&wins[i]>=s.goal; // two who get there in the same game are both first
  const above=(a,b)=>wins[a]>wins[b]||wins[a]===wins[b]&&!first(a)&&gave[a]<gave[b];
  return all.map(i=>({i,wins:wins[i],place:1+all.filter(j=>above(j,i)).length,minus:!first(i)&&all.some(j=>j!==i&&wins[j]===wins[i])?gave[i]:0})).sort((a,b)=>a.place-b.place||id(a.i)-id(b.i))
 }
 const label=x=>safe(x.name)+(x.cpu&&!/^CPU /.test(x.name)?' <small>CPU</small>':'');
 function summary(game){
  const s=game.series,list=places(game);
  return `<div class="ww-rank"><div class="ww-rhead"><b>${!s?'順位':WW.finished(game)?'最終順位':'ここまでの順位'}</b>${s?`<span>${s.goal}勝先取</span>`:''}</div>${list.map(x=>{const p=game.ps[x.i];
   return `<div class="ww-rrow c${tone(p)}${game.h===1&&x.i===viewer()?' me':''}"><span class="p${x.place}">${x.place}位</span><b>${label(p)}</b><strong>${x.minus?'−'+x.minus:''}</strong><em>${s?x.wins+'勝':x.wins?'勝ち':''}</em></div>`}).join('')}
  ${list.some(x=>x.minus)?'<p class="ww-rnote">−は勝利点を渡した回数。勝ち数が同じ人どうしの順位だけに使います。</p>':''}</div>`
 }

 /* ---- the book */
 const kind=r=>people(r).length>1?'friends':'solo',TABS=[['friends','友達と'],['solo','CPUと'],['cast','キャラ']];
 function open(tab){
  const all=read(),of=t=>all.filter(x=>t==='cast'?x.cast:kind(x)===t);if(!TABS.some(t=>t[0]===tab))tab=of('friends').length||!all.length?'friends':'solo';
  const cast=tab==='cast',list=of(tab),rows=totals(list,cast).map(s=>`<tr><td>${s.rank}</td><th scope="row">${label(s)}</th><td><strong>${s.w}</strong></td><td>${s.l}</td><td>${s.n}</td></tr>`).join('');
  modal(`<div class="ww-book"><small>この端末の記録　／　${list.length}戦</small><h2>通算ランキング</h2><div class="seg">${TABS.map(([k,t])=>btn('rank:'+k,t,k===tab?'sel':'')).join('')}</div>
  ${rows?`<table><thead><tr><th>位</th><th>${cast?'キャラ':'名前'}</th><th>勝ち</th><th>渡した</th><th>対戦</th></tr></thead><tbody>${rows}</tbody></table>`:`<p>まだ記録がありません。${{friends:'友達との対戦が終わると、ここに順位が出ます。',solo:'CPUとの対戦が終わると、ここに順位が出ます。',cast:'「キャラ　あり」で対戦すると、ここに順位が出ます。'}[tab]}</p>`}
  <p>勝った数が多い人が上です。同じ数なら、勝利点を渡した回数が少ない人が上になります。何勝先取でも、1戦ごとに数えます。</p>
  <p>${cast?'キャラありの対戦を、人とCPUを合わせて集計します。':'名前ごとに集計するので、いつも同じ名前で遊んでください。'}</p>
  ${volatile.size?'<p role="status">この端末では保存できないため、一部はページを閉じるまでの記録です。</p>':''}</div>`)
 }

 /* ---- Two phones that have played together keep the same records of it: one may have slept while a game ended, or its browser may have
    cleared its memory. They compare a short sum, and only if that differs do they send each other the games in which both took part. */
 const shared=(a,b)=>read().filter(r=>{const n=people(r);return n.includes(a)&&n.includes(b)}).sort((p,q)=>p.id<q.id?-1:1).slice(-MOST);
 const pack=list=>list.map(r=>[r.id,+!!r.cast,...r.rows.map(x=>[x.name,x.who??0,+!!x.cpu,x.delta])]);
 function digest(a,b){const l=shared(a,b);let h=0;for(const r of l)for(let i=0;i<r.id.length;i++)h=h*31+r.id.charCodeAt(i)|0;return l.length+'.'+(h>>>0).toString(36)}
 function merge(list,a,b){ // -> the games that the other side does not have
  const got=new Set();
  for(const x of Array.isArray(list)?list.slice(-MOST):[]){
   if(!Array.isArray(x))continue;const r={id:x[0],rows:x.slice(2).map(q=>Array.isArray(q)?{name:q[0],who:q[1],cpu:!!q[2],delta:q[3]}:null),cast:!!x[1]};
   if(!valid(r))continue;got.add(r.id);const n=people(r);if(n.includes(a)&&n.includes(b))put(r)
  }
  return pack(shared(a,b).filter(r=>!got.has(r.id)))
 }
 return {record,places,totals,summary,open,read,digest,merge,all:(a,b)=>pack(shared(a,b))}
})();
