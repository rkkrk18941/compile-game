import {cols,code,text} from './engine.js';
// Estimates use public stack totals, the acting side's hand and known choices.
// No simulated peek at a future shuffle, face-down rival card or hidden hand.
const talent={SPEED0:3,WATER1:4,LIFE0:3,SPIRIT1:2,ICE1:2,ICE6:-1.8,DARKNESS0:2.4,LIGHT1:2,SMOKE0:2,WAR0:2,FEAR1:1.8,PLAGUE0:1.7,MIRROR1:2,MIRROR4:2.3,PSYCHIC0:2,CHAOS4:1,GRAVITY0:1.7,FIRE0:1.8};
const removal=/^(FIRE[12]|PSYCHIC[34]|DEATH[014]|METAL1|GRAVITY[12]|SPEED3|ICE2|COURAGE1|FEAR[02]|DARKNESS1|CORRUPTION1)$/;
export function decide(g,q,level,rand){
 const {opts,p,kind}=q,b=g.players[p],o=g.players[1-p];
 const own=l=>g.total(p,l),vs=l=>g.total(1-p,l),risk=l=>g.ready(1-p,l)&&!o.pr[l].done;
 const best=opts.map((a,i)=>i), noise=[4,1.1,.21][level]??1;
 if(kind==='discard'){
  const cost=opts.map(({c})=>c.v+(talent[code(c)]||0)+2*Number(removal.test(code(c)))+rand()*noise);
  const mandatory=q.source&&['CORRUPTION6','FIRE3','COURAGE0'].includes(code(q.source))&&b.hand.length>1;
  return best.sort((i,j)=>cost[i]-cost[j]).slice(0,Math.min(q.max,Math.max(q.min,mandatory?1:0)));
 }
 const threat=cols.some(risk);
 function value(a,i){
  if(a.skip)return 0;
  if(a.pulse==='draw')return b.hand.length<=4?35:2;
  if(a.pulse==='shift')return 16;
  if(a.refresh)return b.hand.length===0?24: (b.hand.length<=1&&!threat?4.5:1);
  if(kind==='line'){
   if(q.move){const u=g.loc(q.move);return u?.p===p?(b.pr[a.l].done?-6:0)+own(a.l)-.35*vs(a.l):(o.pr[a.l].done?7:0)-vs(a.l)}
   return q.compile?(b.pr[a.l].done?-15:5)+vs(a.l)-own(a.l):vs(a.l)-own(a.l);
  }
  if(kind==='order'){
   const u=g.players[a.target],xs=[...u.pr],before=cols.map(j=>g.total(a.target,j));
   if(a.row.length===2){const [j,k]=a.row,arr=a.stacks?before:xs;[arr[j],arr[k]]=[arr[k],arr[j]]}
   return before.reduce((s,v,j)=>s+(xs[a.row.length===3?a.row[j]:j].done?-v:0),0)*(a.target===p?1:-1);
  }
  if(kind==='target'){
   const sign=a.p===p?-1:1,v=g.val(a.c);
   if(q.verb==='複製')return 2+(talent[code(a.c)]||0)+(removal.test(code(a.c))?3:0)-(a.c.v===5?6:0);
   if(q.verb==='反転')return sign*(a.c.d?-1.1:v-2)+Number(risk(a.l)&&a.p!==p&&v>2)*7;
   if(q.verb==='移動'&&a.p===p)return (b.pr[a.l].done?5:-2)+(own(a.l)<6?1:-4);
   return sign*(v+1.8+Number(risk(a.l))*7+(a.top?1:0));
  }
  if(kind==='menu'){
   if(q.title.includes('予想'))return i<3?1:0;
   if(q.title.includes('CONTROL'))return i===0?2:i===1&&cols.some(j=>b.pr[j].done&&g.ready(p,j))?5:0;
   if(q.source&&code(q.source)==='SPIRIT1')return i===(b.hand.length>=3?0:1)?5:0;
   return i===0?1:0;
  }
  if(!a.c)return 0;
  if(kind==='select')return a.c.v+(talent[code(a.c)]||0);
  const {c,l,d}=a,k=code(c),base=own(l),opp=vs(l);
  if(a.p!==p)return -6;
  const next=g.total(p,l,{...c,d},1);
  let v=next-base+(d?-.2:talent[k]||0)+(b.pr[l].done?-3.8:Math.min(base,9)*.22);
  if(next>=10&&next>opp&&!g.ready(p,l))v+=b.pr[l].done?2:9;
  if(risk(l)&&next>=opp)v+=13;
  if(g.ready(p,l))v-=6;
  if(!d){
   if(removal.test(k)&&threat&&(!k.startsWith('FIRE')||b.hand.length>=2))v+=10;
   if(c.v===5&&b.hand.length>=2)v-=1.1;
   if(k==='PEACE6'&&b.hand.length>=3)v-=4;
   if(k==='METAL6')v+=.6;
   if(k==='GRAVITY0')v+=Math.floor((b.lanes[l].length+o.lanes[l].length+1)/2)*2;
   if(text(c).m?.includes('引く')&&b.hand.length<=2)v+=2.7;
  }
  return v;
 }
 const scores=opts.map((a,i)=>value(a,i)+rand()*noise);
 return best.reduce((i,j)=>scores[j]>scores[i]?j:i,0);
}
