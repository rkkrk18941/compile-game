// All analysis and replay data are derived from the seat's visible position.
const E = window.HTN_ENG;
const glyph = ['▲','●','★','♣','◆','☾'];
const badge = ['将','将','騎','盾','霧','泥','偵','再','脱','寝'];
const rank = ['計','散','隊','密','楔'];
const compact = (n,fog) => n < 0 ? '' : (fog ? '計' : rank[E.rankOf(n)]) + E.sumOf(n);
function victoryAt(v,f,p) {
  const flags = v.flags.slice();
  flags[f] = {claimed:p};
  return E.victory({flags},p);
}
export function scoutLine(v,f,c) {
  const fl=v.flags[f], p=v.me, fog=fl.fog>=0, cap=E.capOf(fl);
  if(fl.claimed!==-1 || v.phase==='over') return {};
  const mine=victoryAt(v,f,p), rival=victoryAt(v,f,1-p);
  if(c==null || !(E.isTroop(c)||E.isMorale(c)) || fl.side[p].length>=cap) return {mine,rival};
  const ids=fl.side[p].map(x=>x.c).concat(c);
  if(ids.length===cap-1){
    // A visible hand can suggest a follow-up. Never infer which unseen
    // troops are in the opponent's hand, or use this for claim proof.
    const pool=E.unseenMask(v), picks=[];
    if(E.isTroop(c))pool[c]=0;
    const ceiling=E.bestStrength(ids,cap,fog,pool,picks);
    const available=v.hand.filter(x=>x!==c&&E.isTroop(x)&&pool[x]);
    const follow=available.map(x=>({c:x,score:E.bestStrength(ids.concat(x),cap,fog,null)})).sort((a,b)=>b.score-a.score)[0];
    const target=follow?.score===ceiling?follow.c:picks[0];
    const route=target==null?'':'候補 '+E.cardName(target)+' → '+E.strengthLabel(ceiling,fog);
    const hand=follow?'手札の'+E.cardName(follow.c)+' → '+E.strengthLabel(follow.score,fog):'';
    return {mine,rival,left:1,route:follow?.score===ceiling?hand:[route,hand].filter(Boolean).join(' ／ '),target,ceiling};
  }
  if(ids.length<cap) return {mine,rival,left:cap-ids.length};
  const score=E.bestStrength(ids,cap,fog,null), other=E.sideStrength(fl,1-p);
  return {mine,rival,score,short:compact(score,fog),label:E.strengthLabel(score,fog),
    comparison:other<0?'':score>other?'優勢':score===other?'同点・相手が先に完成':'劣勢'};
}

export function forecast(v,hl,focus,select) {
  const rail=document.querySelector('#fieldRail');
  if(!rail) return;
  const card=hl.sel, pick=card!=null && (E.isTroop(card)||E.isMorale(card)) && !!hl.flags;
  const lines=v.flags.map((fl,i)=>scoutLine(v,i,pick?card:null));
  const danger=lines.some(x=>x.mine||x.rival);
  rail.hidden=!pick&&!danger;
  if(rail.hidden) return;
  const msg=lines[focus];
  if(pick && rail.parentElement.scrollTop)rail.parentElement.scrollTop=0;
  const reason=t=>t==='breakthrough'?'3連続':'5本目';
  const detail=[msg.mine?'自分 '+reason(msg.mine):'',msg.rival?'相手 '+reason(msg.rival):'',msg.label||'',msg.comparison||''].filter(Boolean);
  rail.innerHTML='<div class="fr-key">'+(pick?'配置予測':'決着する旗')+'　'+(detail.length?'旗'+(focus+1)+' · '+detail.join(' / '):danger?'金＝自分の勝利　赤＝相手の勝利':'番号で確認、盤面で配置')+'</div><div class="fr-track">'+lines.map((x,i)=>{
    const sub=x.short||(x.left?'残'+x.left:x.mine||x.rival?'決':'–');
    return '<button type="button" class="'+(x.mine?'key-us ':'')+(x.rival?'key-them ':'')+(x.comparison==='優勢'?'ahead':'')+'" aria-pressed="'+(focus===i)+'" aria-label="旗'+(i+1)+'を確認 '+(x.label||sub)+' '+(x.mine?'自分が取れば勝利 ':'')+(x.rival?'相手が取れば勝利':'')+'">'+(i+1)+'<b>'+sub+'</b></button>';
  }).join('')+'</div>';
  if(msg.route){
    const follow=document.createElement('div');follow.className='fr-route';
    follow.textContent='旗'+(focus+1)+'の次の1枚　'+msg.route;
    rail.append(follow);
  }
  rail.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>select(i));
}

function chip(c,hl) {
  return '<button type="button" data-card="'+c+'" aria-label="'+E.cardName(c)+'" class="ft-chip suit'+Math.floor(c/10)+(hl.cards?.includes(c)?' marked':'')+(hl.last===c?' newest':'')+'">'+(c>=60?badge[c-60]:'<small>'+glyph[Math.floor(c/10)]+'</small>'+E.valueOf(c))+'</button>';
}
function lanes(v,hl,focus) {
  return v.flags.map((fl,i)=>{
    const cap=E.capOf(fl);
    function stack(p) {
      const cards=fl.side[p], sv=E.sideStrength(fl,p);
      return '<div class="ft-side" data-lane="'+i+'">'+cards.map(x=>chip(x.c,hl)).join('')+
        '<span class="ft-score">'+(sv<0?(cards.length?cards.length+'/'+cap:''):compact(sv,fl.fog>=0))+'</span></div>';
    }
    const env=(fl.fog>=0?chip(E.FOG,hl):'')+(fl.mud>=0?chip(E.MUD,hl):'');
    const owner=fl.claimed===-1?'':fl.claimed===v.me?' ours':' theirs';
    return '<div data-lane="'+i+'" class="ft-lane'+owner+(i===focus?' current':'')+(hl.flags?.includes(i)?' available':'')+'">'+stack(1-v.me)+
      '<div class="ft-center"><button type="button" data-flag="'+i+'" aria-label="旗'+(i+1)+(owner?(fl.claimed===v.me?' 自分が確保':' 相手が確保'):'')+'">'+(i+1)+'</button>'+ (env?'<div class="ft-env">'+env+'</div>':'')+'</div>'+stack(v.me)+'</div>';
  }).join('');
}
export function createField(host,{sortHand,paintCard,felt,activate}) {
  document.body.classList.add('flat-table');
  host.setAttribute('aria-label','2Dのテーブル');
  host.innerHTML='<div class="ft"><div class="ft-supply"></div><div class="ft-lanes"></div><div class="ft-hand"></div></div>';
  const root=host.firstElementChild, [supply,board,hand]=root.children;
  root.dataset.felt=felt;
  let view,hl={},focus=4,scheduled=false,faces=new Map(),previous=new Map();
  function face(c) {
    if(!faces.has(c)) {
      const cv=document.createElement('canvas');cv.width=188;cv.height=264;
      paintCard(cv.getContext('2d'),c,0,0,188,264);
      faces.set(c,cv.toDataURL());
    }
    return faces.get(c);
  }
  function paint() {
    scheduled=false;
    if(!view) return;
    const v=view;
    const active=root.contains(document.activeElement)?document.activeElement:null;
    const key=active&&['hand','flag','card','deck'].find(k=>k in active.dataset);
    supply.innerHTML='<span>相手 '+v.opp.length+'枚'+(v.tactics?' 〈戦術'+v.opp.filter(x=>x==='X').length+'〉':'')+'</span>'+
      ['T','X'].filter(d=>d==='T'||v.tactics).map(d=>'<button data-deck="'+d+'" class="'+(hl.decks?.includes(d)?'marked':'')+'">'+(d==='T'?'兵':'戦術')+' '+v.deck[d]+'</button>').join('')+
      '<button data-disc>捨 '+(v.discard[0].length+v.discard[1].length)+'</button>';
    board.innerHTML=lanes(v,hl,focus);
    hand.innerHTML=sortHand(v.hand).map(c=>'<button type="button" data-hand="'+c+'" class="suit'+Math.floor(c/10)+(hl.picked?.includes(c)||hl.sel===c?' chosen':'')+(hl.dimHand&&!hl.hand.includes(c)?' muted':'')+'" aria-label="'+E.cardName(c)+'"><img width="188" height="264" draggable="false" alt="" src="'+face(c)+'"><b>'+(c>=60?E.TAC_NAME[c]:glyph[Math.floor(c/10)]+' '+E.valueOf(c))+'</b></button>').join('');
    if(key)root.querySelector('[data-'+key+'="'+active.dataset[key]+'"]')?.focus({preventScroll:true});
    const next=new Map(), animated=!matchMedia('(prefers-reduced-motion:reduce)').matches;
    for(const el of root.querySelectorAll('[data-card],[data-hand]')){
      const c=el.dataset.card??el.dataset.hand, r=el.getBoundingClientRect(), from=previous.get(c);
      next.set(c,r);
      if(animated && previous.size && el.animate) {
        const dx=from?from.left-r.left:0, dy=from?from.top-r.top:el.hasAttribute('data-hand')?30:-45;
        if(Math.abs(dx)+Math.abs(dy)>5) el.animate([{translate:dx+'px '+dy+'px',opacity:.5},{translate:'0 0',opacity:1}],{duration:320/api.speed,easing:'cubic-bezier(.18,.74,.24,1)'});
      }
    }
    previous=next;
  }
  function queue(){if(!scheduled){scheduled=true;queueMicrotask(paint);}}
  function pickEl(el) {
    if(!el||!root.contains(el))return {};
    const d=el.closest('button')?.dataset||{};
    for(const k of ['hand','flag','card']) if(d[k]!=null)return {[k]:Number(d[k])};
    if(d.deck)return {deck:d.deck};
    if(d.disc!=null)return {disc:true};
    const lane=el.closest('[data-lane]');
    return lane?{lane:{f:Number(lane.dataset.lane)}}:{};
  }
  root.addEventListener('click',e=>{
    if(e.detail===0)activate(pickEl(e.target));
  });
  const api={
    flat:true,speed:1,mode:'tall',resize(){},setQuality(){},
    setView(v,h={}){view=v;if(h.instant)previous.clear();queue();}, setHighlights(h){hl=h;queue();},
    setFocus(f){focus=f;queue();},setAttract(a){root.inert=a;},setFelt(f){root.dataset.felt=f;},
    clear(){view=null;hl={};previous.clear();},refreshFonts(){faces.clear();queue();},
    pick(x,y){const r=host.getBoundingClientRect();return pickEl(document.elementFromPoint(r.left+x,r.top+y));},
    formationFx(f){if(!matchMedia('(prefers-reduced-motion:reduce)').matches)board.children[f]?.animate?.([{backgroundColor:'#ffcc75aa'},{backgroundColor:'transparent'}],{duration:780/api.speed});}
  };
  return api;
}

// Playback intentionally keeps no hand, deck, or card-draw records.
export function recordPosition(m,v,e) {
  if(!m || m.tournament) return;
  const actor=e?.p===v.me?'自分':'相手';
  let label='開始時の盤面', f=-1;
  if(e){
    f=e.f??e.to??-1;
    if(e.k==='claim')label=actor+'が旗'+(f+1)+'を確保 ・ '+({proof:'証明',tie:'先に完成',direct:'役勝負',end:'最終判定'}[e.how]||'宣言');
    else if(e.k==='move')label=actor+' ・ '+E.cardName(e.c)+'を旗'+(e.from+1)+'から'+(f<0?'捨て札へ':'旗'+(f+1)+'へ');
    else if(e.k==='card'||e.k==='env')label=actor+' ・ 旗'+(f+1)+'に'+E.cardName(e.c);
    else if(e.k==='guile')label=actor+' ・ '+E.cardName(e.c);
    else if(e.k==='sync')label='再接続時の盤面';
    else return;
  }
  (m.review??=[]).push({flags:JSON.parse(JSON.stringify(v.flags)),me:v.me,label,f,claim:e?.k==='claim'});
  if(m.review.length>300)m.review.shift();
}
export function showReview(m,openLayer,sheet,back) {
  const frames=m.review?.slice();
  if(!frames?.length)return;
  const el=openLayer(sheet('対局の振り返り','<div class="ft-summary" aria-live="polite"></div><div class="ft-review"><div class="ft-lanes" inert></div></div><input type="range" aria-label="手順" min="0" max="'+(frames.length-1)+'"><div class="row ft-nav"><button class="btn">前へ</button><button class="btn">次の確保</button><button class="btn">次へ</button></div><button class="btn ghost" data-close>戻る</button>'),back);
  const range=el.querySelector('input'), [prev,claim,next]=el.querySelectorAll('.ft-nav button');
  function go(i) {
    const v=frames[i];
    range.value=i;
    const mine=E.claimedBy(v,v.me),rival=E.claimedBy(v,1-v.me);
    el.querySelector('.ft-summary').textContent=i+' / '+(frames.length-1)+'　'+v.label+'　【 '+mine+' − '+rival+' 】';
    el.querySelector('.ft-lanes').innerHTML=lanes(v,{},v.f);
    prev.disabled=i===0;next.disabled=i===frames.length-1;
    const j=frames.findIndex((x,k)=>k>i&&x.claim);
    claim.disabled=j<0;
    prev.onclick=()=>go(i-1);next.onclick=()=>go(i+1);claim.onclick=()=>go(j);
  }
  range.oninput=()=>go(Number(range.value));
  go(frames.length-1);
}
