'use strict';
// One immutable result per deal. Distinct keys let two tabs finish at the same time.
const WWRank=(()=>{
 const prefix='playroom.ww.finish.1.',volatile=new Map();
 const sign=n=>n>0?'＋'+n:n<0?'−'+(-n):'±0';
 const safe=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const valid=x=>x&&typeof x.id==='string'&&/^[a-z0-9-]{5,80}$/.test(x.id)&&
  Array.isArray(x.rows)&&x.rows.length>=2&&x.rows.length<=5&&x.rows.every(r=>
   r&&typeof r.name==='string'&&r.name.length<=32&&[-1,0,1].includes(r.delta));
 function record(game,cast){
  const r=game?.ranking;
  if(game?.phase!=='result'||!game.win?.length||!valid(r))return;
  const key=prefix+r.id;if(volatile.has(key))return;
  const value={...r,cast:!!cast};
  try{if(localStorage.getItem(key)==null)localStorage.setItem(key,JSON.stringify(value))}
  catch{volatile.set(key,value)}
 }
 function read(){
  const all=new Map(volatile);
  try{for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);if(!key?.startsWith(prefix))continue;
   try{const r=JSON.parse(localStorage.getItem(key));if(valid(r)&&key===prefix+r.id)all.set(key,r)}catch{}
  }}catch{}
  return [...all.values()]
 }
 const keyOf=(r,cast)=>cast?'c'+r.who:(r.cpu?'bot:':'human:')+r.name;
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
 const delta=(d)=>'<strong class="rd'+(d>0?'Up':d<0?'Down':'Flat')+'">'+sign(d)+'</strong>';
 const label=x=>safe(x.name)+(x.cpu&&!/^CPU /.test(x.name)?' <small>CPU</small>':'');
 function summary(game){
  if(!valid(game.ranking))return btn('rank','通算ランキング','full');
  const rows=game.ranking.rows;
  const stats=totals(read(),false);
  const details=stats.map(s=>{
   const r=rows.find(x=>keyOf(x,false)===s.key);if(!r)return '';
   return '<div class="ww-rrow"><span>'+s.rank+'位</span><b>'+label(s)+'</b>'+delta(r.delta)+'<em>'+sign(s.points)+' pt</em></div>'
  }).join('');
  const loss=rows.filter(r=>r.delta<0).map(x=>safe(x.name)).join('・');
  return '<div class="ww-rank"><div class="ww-rhead"><b>通算順位</b><span>今回</span><span>累計</span></div>'+details+
   '<div class="ww-rnote">'+(loss?'決勝点を渡した人　'+loss:'今回は減点なし')+'</div>'+
   btn('rank','全員のランキングを見る　›','full')+'</div>'
 }
 function open(cast=false){
  const history=read(),list=totals(history,cast),active=history.filter(x=>!cast||x.cast).length;
  const rows=list.map(s=>'<tr><td>'+s.rank+'</td><th scope="row">'+label(s)+'</th><td>'+delta(s.points)+'</td><td>'+s.w+'</td><td>'+s.l+'</td><td>'+s.n+'</td></tr>').join('');
  modal('<div class="ww-book"><small>記録帳　／　このブラウザの '+active+' 戦</small><h2>通算ランキング</h2>'+
   '<div class="seg">'+btn('rank','プレイヤー',cast?'':'sel')+btn('rank:cast','キャラ',cast?'sel':'')+'</div>'+
   (rows?'<table><thead><tr><th>位</th><th>'+(cast?'キャラ':'名前')+'</th><th>累計</th><th>勝</th><th>失</th><th>戦</th></tr></thead><tbody>'+rows+'</tbody></table>':'<p>まだ記録がありません。'+(cast?'「キャラあり」で対戦すると記録されます。':'対戦が終わると順位が表示されます。')+'</p>')+
   '<p>勝利で＋1。作業台からあふれて相手に5点目を渡すと−1。それ以外は±0。「失」は決勝点を渡した回数です。自力の5点目は減点なし。同時勝利は勝者全員が＋1です。</p>'+
   '<p>先取戦も1戦ごとに集計。'+(cast?'キャラありの対戦で、人とCPUを合わせて集計します。':'同じ表示名の成績をまとめます。CPUと人は別集計です。')+'</p>'+
   (volatile.size?'<p role="status">保存できない成績があるため、一部はこのページを閉じるまでの記録です。</p>':'')+'</div>')
 }
 return {record,totals,summary,open,read}
})();
