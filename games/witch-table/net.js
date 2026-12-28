'use strict';
/* ワーリング・ウィッチクラフト — the line between the devices. The site's relay (assets/https-room.js) connects two browsers per room, so
   the person who opens a room opens one for every possible guest, all with the same four letters. Messages go only between the
   opener and that guest. Plain HTTPS: it works on mobile networks where direct connections between phones do not.

   host(code,again) -> {on('msg',(cid,m)), on('leave',cid), on('lost',cid), on('missed',cid), on('dead'), send(cid,m), has(cid), drop(cid), close(), quiet()}
   join(code)       -> a link {on('msg',m), on('close'), send(m), close(), lastSeen}
   A guest's first message is {k:'hello', cid}: cid is that device's own number, it keeps the seat across reloads.

   The relay lets nobody write over a room that is in use, not even its maker, and nobody claim a place twice. So a page that was loaded
   again asks for nothing new: it looks up what the relay still has under its own sign-in and carries on with that. A room that has run
   out cannot be had again, so ours are given three hours instead of three minutes: a phone may well be away for longer than that. */
const WWNET=(()=>{
 const ALPHA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',GUESTS=4,WATCHERS=3,LIFE=3*36e5,KEEP='gst.https-auth.',relay=()=>window.PLAYROOM_HTTPS;
 const token=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>ALPHA[b%32]).join('');
 const lane=k=>({prefix:'WW'+ALPHA[k]+'R',mark:'witch-table-v1-'+ALPHA[k]+'-',authRole:'ww.host'});
 const cleanCode=s=>String(s||'').normalize('NFKC').toUpperCase().replace(/[^A-Z2-9]/g,'').replace(/[IO]/g,'').slice(0,4);
 /* the relay knows a device by an anonymous sign-in. Kept a little longer than the tab, so that a closed page finds its place again */
 const other=new URLSearchParams(location.search).get('as');  // ?as=2: a second person in the same browser, for trying things out
 function identity(role,save){if(other)return;try{const k=KEEP+role,a='playroom.ww.id.'+role,v=sessionStorage.getItem(k),o=JSON.parse(localStorage.getItem(a)||'null');if(save){if(v)localStorage.setItem(a,JSON.stringify({t:Date.now(),v}))}else if(!v&&o&&Date.now()-o.t<432e5)sessionStorage.setItem(k,o.v)}catch{}}
 function forget(role){try{sessionStorage.removeItem(KEEP+role);localStorage.removeItem('playroom.ww.id.'+role)}catch{}}
 const nap=ms=>new Promise(r=>setTimeout(r,ms));
 const limit=(p,ms)=>new Promise((ok,no)=>{const t=setTimeout(()=>no({code:'net',detail:'timeout'}),ms);p.then(v=>{clearTimeout(t);ok(v)},e=>{clearTimeout(t);no(e)})});
 const quiet=l=>{l.closed=true;clearTimeout(l.timer)};   // let go of a line without telling the other side
 /* what the relay has under these letters; null = nothing */
 async function find(l,code){l.code=code;try{return (await l._db('/meta')).value}catch(e){if(e&&(e.status===401||e.status===404))return null;throw e}}

 /* one line of the own room: the one from before if the relay still has it, else a new one */
 async function open(l,code){
  const old=await find(l,code);
  if(old&&old.hostUid===l.auth.uid&&old.hostPeerId===l.mark+code)try{
   await l._db('/meta','PATCH',{expiresAt:Date.now()+LIFE});const m=(await l._db('/meta')).value;if(l.closed)return;
   l.clientId=m.hostClientId;l.meta=m;l.started=true;l.disconnected=false;l.lastTouch=Date.now();l._schedule(0);if(m.guestUid)l._queue({k:'who'});return
  }catch(e){if(!e||e.status!==401)throw e;await l._db('','DELETE').catch(()=>{})} // it ran out while nobody was here
  if(!l.closed)await l.host(code)
 }
 /* A guest is gone after 45 seconds without a word. Only seconds in which the relay did answer count: when this phone sleeps or is in a
    dead spot itself, that says nothing about the others. What could not be sent meanwhile is sent once the relay answers again. */
 function patient(l,missed){
  const db=l._db,gone=l._checkSilence;let seen=l.lastSeen,then=Date.now(),good=0,still=0,hole=false,told=0;
  l._db=async(path,how,body,...x)=>{if(path==='/meta'&&body&&body.expiresAt)body={...body,expiresAt:Date.now()+LIFE};try{const r=await db.call(l,path,how,body,...x);good=Date.now();l.no=0;return r}catch(e){if(e&&e.status===401)l.no=(l.no||0)+1;throw e}};
  l._checkSilence=()=>{
   const t=Date.now(),d=Math.min(5000,t-then),on=t-good<3000;then=t;
   if(!l.lastSeen){l.lastSeen=seen;hole=true}
   if(l.lastSeen!==seen){seen=l.lastSeen;still=0}else if(on)still+=d;
   if(hole&&on&&t-told>6000){hole=false;told=t;missed()}
   if(still>45000){still=0;gone.call(l)}
  }
 }
 const vacate=l=>l._releaseSeat().then(()=>{if(!l.meta.guestUid){l.disconnected=false;l.lastSeen=Date.now()}});
 async function host(code,again){
  if(!relay())throw {code:'net',detail:'relay missing'};identity('ww.host');
  const on={},by=new Map(),links=Array.from({length:GUESTS+WATCHERS},(_,k)=>relay().makeHost(lane(k)));let shut=false;
  const emit=(e,a,b)=>{if(!shut&&on[e])on[e](a,b)};
  links.forEach((l,k)=>{
   patient(l,()=>{if(l.appCid)emit('missed',k>=GUESTS?'watch:'+l.appCid:l.appCid)});
   l.on('msg',(cid,m)=>{if(!/^[A-Z0-9]{20}$/.test(cid))return;
    // The transport, not a client flag, determines access. Keep spectators outside the seat ID space.
    if(k>=GUESTS)cid='watch:'+cid;
    const old=by.get(cid);if(old!==l){if(m.k!=='hello')return;by.set(cid,l);if(old)old.drop(old.appCid)}emit('msg',cid,m)});
   l.on('leave',cid=>{if(k>=GUESTS)cid='watch:'+cid;vacate(l).catch(()=>{});if(by.get(cid)===l){by.delete(cid);emit('leave',cid)}})
  });
  const done=await limit(Promise.allSettled(links.map(l=>again?open(l,code):l.host(code))),25000).catch(e=>[{status:'rejected',reason:e}]),bad=done.find(x=>x.status==='rejected');identity('ww.host',true);
  if(bad){links.forEach(l=>again?quiet(l):l.close());if(bad.reason&&bad.reason.detail==='relay-auth')forget('ww.host');throw bad.reason}
  /* every few seconds: a line that ran out while this phone slept (or that the relay turns down for another reason) is opened again, and
     the place of somebody who is gone is given free */
  const keeper=setInterval(()=>{
   if(shut)return clearInterval(keeper);
   links.forEach(l=>{
    if(l.mending||l.closed||!l.meta)return;
    const job=Date.now()>l.meta.expiresAt+3000||l.no>3?async()=>{const cid=l.appCid&&links.indexOf(l)>=GUESTS?'watch:'+l.appCid:l.appCid;try{await open(l,code);l.lost=0}catch(e){if(e&&e.code==='taken'){l.lost=(l.lost||0)+1;if(links.every(l=>l.lost>1))emit('dead')}throw e}if(cid&&!l.meta.guestUid){l.appCid=l.remoteSession=null;l.conns={};if(by.get(cid)===l){by.delete(cid);emit('lost',cid)}}}
     :l.disconnected&&l.meta.guestUid?()=>vacate(l):null;
    if(job){l.mending=true;job().catch(()=>{}).finally(()=>{l.mending=false})}
   })
  },4000);
  return {on:(e,f)=>{on[e]=f},send:(cid,m)=>{const l=by.get(cid);if(l)l.send(l.appCid,m)},has:cid=>by.has(cid),
   drop:cid=>{const l=by.get(cid);by.delete(cid);if(l)l.drop(l.appCid)},close:()=>{shut=true;links.forEach(l=>l.close())},quiet:()=>{shut=true;links.forEach(quiet)}}
 }

 let last=0,parted=0;                            // the lane that worked the last time; when the last goodbye was said
 async function join(code,watching=false){
  if(!relay())throw {code:'net',detail:'relay missing'};identity('guest');if(parted+2500>Date.now())await nap(parted+2500-Date.now());
  let error={code:'notfound'};
  const lanes=Array.from({length:watching?WATCHERS:GUESTS},(_,k)=>k+(watching?GUESTS:0));
  if(lanes.includes(last))lanes.unshift(...lanes.splice(lanes.indexOf(last),1));
  for(const k of lanes){
   const o=lane(k),l=relay().makeGuest({prefix:o.prefix,mark:o.mark});
   const enter=async()=>{const m=await find(l,code);if(m&&m.guestName&&m.guestUid===l.auth.uid)l.session=m.guestName;l.seq=Date.now();await l.join(code)}; // still ours: go on under the old name
   try{await limit(enter(),20000);identity('guest',true);last=k;l.bound=l.lastSeen;return l}
   catch(e){l.close();error=e&&e.code?e:{code:'net',detail:String(e&&e.message||e)};if(error.detail==='relay-auth')forget('guest');if(error.code!=='full'){if(k===last&&k!==lanes.at(-1)&&error.code==='notfound'){last=0;continue}throw error}}
  }
  throw watching&&error.code==='full'?{code:'watchfull'}:error
 }
 const part=l=>{parted=Date.now();l.send({k:'bye'});setTimeout(()=>l.close(),500)};
 return {host,join,part,quiet,token,cleanCode,makeCode:()=>token(4),GUESTS,WATCHERS}
})();
