'use strict';
/* ワーリング・ウィッチクラフト — the line between the devices. The site's relay (assets/https-room.js) connects two browsers per room, so
   the person who opens a room opens one for every possible guest, all with the same four letters. Messages go only between the
   opener and that guest. Plain HTTPS: it works on mobile networks where direct connections between phones do not.

   host(code)  -> {on('msg',(cid,m)), on('leave',cid), send(cid,m), drop(cid), close()}
   join(code)  -> a link {on('msg',m), on('close'), send(m), close(), lastSeen}
   A guest's first message is {k:'hello', cid}: cid is that device's own number, it keeps the seat across reloads. */
const WWNET=(()=>{
 const ALPHA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',GUESTS=4,KEEP='gst.https-auth.',relay=()=>window.PLAYROOM_HTTPS;
 const token=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>ALPHA[b%32]).join('');
 const lane=k=>({prefix:'WW'+ALPHA[k]+'R',mark:'witch-table-v1-'+ALPHA[k]+'-',authRole:'ww.host'});
 const cleanCode=s=>String(s||'').normalize('NFKC').toUpperCase().replace(/[^A-Z2-9]/g,'').replace(/[IO]/g,'').slice(0,4);
 /* the relay knows a device by an anonymous sign-in. Kept a little longer than the tab, so that a closed page finds its place again */
 const other=new URLSearchParams(location.search).get('as');  // ?as=2: a second person in the same browser, for trying things out
 function identity(role,save){if(other)return;try{const k=KEEP+role,a='playroom.ww.id.'+role,v=sessionStorage.getItem(k),o=JSON.parse(localStorage.getItem(a)||'null');if(save){if(v)localStorage.setItem(a,JSON.stringify({t:Date.now(),v}))}else if(!v&&o&&Date.now()-o.t<432e5)sessionStorage.setItem(k,o.v)}catch{}}
 function forget(role){try{sessionStorage.removeItem(KEEP+role);localStorage.removeItem('playroom.ww.id.'+role)}catch{}}
 const limit=(p,ms)=>new Promise((ok,no)=>{const t=setTimeout(()=>no({code:'net',detail:'timeout'}),ms);p.then(v=>{clearTimeout(t);ok(v)},e=>{clearTimeout(t);no(e)})});
 const quiet=l=>{l.closed=true;clearTimeout(l.timer)};   // let go of a line without telling the other side

 async function host(code){
  if(!relay())throw {code:'net',detail:'relay missing'};identity('ww.host');
  const on={},by=new Map(),links=Array.from({length:GUESTS},(_,k)=>relay().makeHost(lane(k)));let shut=false;
  const emit=(e,a,b)=>{if(!shut&&on[e])on[e](a,b)};
  links.forEach(l=>{
   l.on('msg',(cid,m)=>{const old=by.get(cid);if(old!==l){if(m.k!=='hello')return;by.set(cid,l);if(old)old.drop(cid)}emit('msg',cid,m)});
   l.on('leave',cid=>{if(l._releaseSeat)Promise.resolve(l._releaseSeat()).catch(()=>{});if(by.get(cid)===l){by.delete(cid);emit('leave',cid)}})
  });
  const done=await limit(Promise.allSettled(links.map(l=>l.host(code))),25000).catch(e=>[{status:'rejected',reason:e}]),bad=done.find(x=>x.status==='rejected');identity('ww.host',true);
  if(bad){links.forEach(l=>l.close());if(bad.reason&&bad.reason.detail==='relay-auth')forget('ww.host');throw bad.reason}
  return {on:(e,f)=>{on[e]=f},send:(cid,m)=>{const l=by.get(cid);if(l)l.send(cid,m)},has:cid=>by.has(cid),
   drop:cid=>{const l=by.get(cid);by.delete(cid);if(l)l.drop(cid)},close:()=>{shut=true;links.forEach(l=>l.close())},quiet:()=>{shut=true;links.forEach(quiet)}}
 }
 let last=0;                                     // the lane that worked the last time
 async function join(code){
  if(!relay())throw {code:'net',detail:'relay missing'};identity('guest');
  let error={code:'notfound'};
  for(const k of [last,...Array.from({length:GUESTS},(_,k)=>k).filter(k=>k!==last)]){
   const o=lane(k),l=relay().makeGuest({prefix:o.prefix,mark:o.mark});
   try{await limit(l.join(code),20000);identity('guest',true);last=k;return l}catch(e){l.close();error=e&&e.code?e:{code:'net',detail:String(e&&e.message||e)};if(error.detail==='relay-auth')forget('guest');if(error.code!=='full'){if(k&&k===last&&error.code==='notfound'){last=0;continue}throw error}}
  }
  throw error
 }
 return {host,join,quiet,token,cleanCode,makeCode:()=>token(4),GUESTS}
})();
