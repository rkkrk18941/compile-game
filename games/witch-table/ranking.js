'use strict';
/* The ranking. Every game that somebody wins gives each player +1 (won), -1 (gave away the deciding point) or nothing: settle() in engine.js.
   This browser keeps one record per game, each under a key of its own, so that two tabs can finish at the same time. People are known by the
   name they play under.
   What counts in the table after a game: alone against the CPU, the games this person has played alone. With friends, the games in which
   everybody who sits here took part. The page that runs the game adds it up and sends it along with the result, so all phones show the same. */
const WWRank=(()=>{
 const prefix='playroom.ww.finish.1.',volatile=new Map(),MOST=200;
 const sign=n=>n>0?'＋'+n:n<0?'−'+(-n):'±0',hue=n=>n>0?'rdUp':n<0?'rdDown':'rdFlat';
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
    const key=keyOf(row,cast);
    const a=map.get(key)||{key,name:cast?CAST.name(row.who)||'キャラ '+(row.who+1):row.name,cpu:!cast&&row.cpu,points:0,n:0,w:0,l:0};
    a.points+=row.delta;a.n++;a.w+=+(row.delta===1);a.l+=+(row.delta===-1);map.set(key,a)
   }
  }
  const list=[...map.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'ja'));
  list.forEach((x,i)=>x.rank=i&&x.points===list[i-1].points?list[i-1].rank:i+1);return list
 }

 /* ---- the table after a game */
 function counts(r){const us=people(r),all=n=>us.every(x=>n.includes(x));return x=>{const n=people(x);return us.length>1?all(n):n.length===us.length&&all(n)}}
 function add(r){ // what the people of this game have altogether, this game included
  const list=read().filter(x=>x.id!==r.id&&counts(r)(x)).concat(r),t=new Map(totals(list,false).map(x=>[x.key,x.points]));
  return {sum:r.rows.map(x=>t.get(keyOf(x,false))),of:list.length}
 }
 function tally(game,cast){record(game,cast);const r=game?.ranking;if(game?.phase==='result'&&valid(r)&&!r.sum)Object.assign(r,add(r))}
 const label=x=>safe(x.name)+(x.cpu&&!/^CPU /.test(x.name)?' <small>CPU</small>':'');
 function summary(game){
  const r=game.ranking;if(!valid(r))return btn('rank','通算ランキング','full');
  const {sum,of}=Array.isArray(r.sum)&&r.sum.length===r.rows.length&&r.sum.every(Number.isInteger)?r:add(r),s=game.series,match=s?.number>1&&s.points,over=WW.finished(game);
  const id=i=>game.ps[i].id??i,place=i=>1+sum.filter(x=>x>sum[i]).length;
  const seats=r.rows.map((_,i)=>i).sort((a,b)=>id(a)-id(b)),us=seats.map(i=>r.rows[i]).filter(x=>!x.cpu).map(x=>safe(x.name)),list=seats.slice().sort((a,b)=>sum[b]-sum[a]); // people first, whatever the seating
  const row=i=>{
   const x=r.rows[i];
   return `<div class="ww-rrow c${tone(x)}${game.h===1&&i===viewer()?' me':''}"><span>${place(i)}位</span><b>${label(x)}${s&&over&&s.wins[i]>=s.goal?'<small class="champ">優勝</small>':''}</b>
   <strong class="${hue(x.delta)}">${x.delta?'<small>'+(x.delta>0?'勝ち':'渡した')+'</small>':''}${sign(x.delta)}</strong>${match?`<u>${sign(match[i])}</u>`:''}<em>${sign(sum[i])}</em></div>`
  };
  return `<div class="ww-rank${match?' match':''}"><div class="ww-rhead"><b>通算順位</b><span>今回</span>${match?'<span>'+s.number+'戦計</span>':''}<span>通算</span></div>${list.map(row).join('')}
  <p class="ww-rnote">勝つと＋1、決勝点（5点目）を渡すと−1、ほかは±0。通算は、${us.length>1?us.join('・')+'がそろった':'CPUと遊んだ'}${of}戦の合計です。</p>${btn('rank:'+kind(r),'ランキングを見る　›','full')}</div>`
 }

 /* ---- the book */
 const kind=r=>people(r).length>1?'friends':'solo',TABS=[['friends','友達と'],['solo','CPUと'],['cast','キャラ']];
 function open(tab){
  const all=read(),of=t=>all.filter(x=>t==='cast'?x.cast:kind(x)===t);if(!TABS.some(t=>t[0]===tab))tab=of('friends').length||!all.length?'friends':'solo';
  const cast=tab==='cast',list=of(tab),rows=totals(list,cast).map(s=>`<tr><td>${s.rank}</td><th scope="row">${label(s)}</th><td><strong class="${hue(s.points)}">${sign(s.points)}</strong></td><td>${s.w}</td><td>${s.l}</td><td>${s.n}</td></tr>`).join('');
  modal(`<div class="ww-book"><small>この端末の記録　／　${list.length}戦</small><h2>通算ランキング</h2><div class="seg">${TABS.map(([k,t])=>btn('rank:'+k,t,k===tab?'sel':'')).join('')}</div>
  ${rows?`<table><thead><tr><th>位</th><th>${cast?'キャラ':'名前'}</th><th>点</th><th>勝ち</th><th>渡した</th><th>対戦</th></tr></thead><tbody>${rows}</tbody></table>`:`<p>まだ記録がありません。${{friends:'友達との対戦が終わると、ここに順位が出ます。',solo:'CPUとの対戦が終わると、ここに順位が出ます。',cast:'「キャラ　あり」で対戦すると、ここに順位が出ます。'}[tab]}</p>`}
  <p>勝つと＋1、決勝点（5点目）を渡すと−1、ほかは±0です。自分の力で5点目を取ったときは、だれも減りません。何勝先取でも、1戦ごとに数えます。</p>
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
 return {record,tally,totals,summary,open,read,digest,merge,all:(a,b)=>pack(shared(a,b))}
})();
