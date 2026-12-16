// Private friend matches: both ends simulate the same seed locally. Only
// decision indexes travel over the data channel. Never put peer text in UI.
const symbols='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',prefix='compile2-v1-';
export const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),v=>symbols[v%32]).join('');
export function parseCode(s){
 const code=s.replace(/[\s-]/g,'').toUpperCase();
 return code.length===10&&[...code].every(c=>symbols.includes(c))?code:'';
}
let loading;
async function peerLib(){
 if(window.Peer)return;
 if(!loading)loading=new Promise((ok,no)=>{
  const s=document.createElement('script');
  s.onload=ok;s.onerror=()=>{loading=null;s.remove();no(Error('load'))};
  s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  document.head.appendChild(s);
 });
 await loading;
}
export class Link{
 constructor(host,code,play,fail){
  this.seat=host?0:1;this.code=code;
  this.play=play;this.fail=fail;this.closed=false;this.opened=false;this.started=false;this.mail=new Map();this.last=0;
 }
 async connect(ready){
  this.timer=setTimeout(()=>this.stop('timeout'),22000);
  try{
   await peerLib();if(this.closed)return;
   const host=this.seat===0;
   this.peer=host?new window.Peer(prefix+this.code):new window.Peer();
   this.peer.on('error',()=>this.stop('unreachable'));
   this.peer.on('open',()=>{
    if(this.closed)return;
    if(host){clearTimeout(this.timer);ready()}
    else this.attach(this.peer.connect(prefix+this.code,{reliable:true,serialization:'json'}));
   });
   this.peer.on('connection',c=>{if(!host||this.conn||this.closed)c.close();else this.attach(c)});
  }catch{this.stop('load')}
 }
 attach(c){
  this.conn=c;
  c.on('open',()=>{
   if(this.closed)return;
   this.opened=true;clearTimeout(this.timer);
   if(this.seat===0){
    this.seed=crypto.getRandomValues(new Uint32Array(1))[0];
    c.send(['match',this.seed]);
   }
  });
  c.on('error',()=>this.stop('lost'));c.on('close',()=>this.stop('lost'));
  c.on('data',data=>{
   if(this.closed||!Array.isArray(data))return;
   const [tag,id,value]=data;
   if(!this.started){
    if(tag==='match'&&this.seat===1&&Number.isInteger(id)&&id>=0&&id<=4294967295){this.seed=id;c.send(['ready'])}
    else if(!(tag==='ready'&&this.seat===0&&this.seed!=null))return;
    this.started=true;this.play(this.seed);return;
   }
   if(tag!=='answer'||!Number.isInteger(id)||id<=this.last||id>5000||this.mail.size>50)return;
   if(!(Number.isInteger(value)||Array.isArray(value)&&value.length<=36&&value.every(Number.isInteger)))return;
   this.mail.set(id,value);
   if(this.awaiting?.id===id)this.deliver();
  });
 }
 deliver(){
  const {id,resolve}=this.awaiting;
  const value=this.mail.get(id);this.mail.delete(id);this.last=id;this.awaiting=null;resolve(value);
 }
 take(id){
  if(this.closed)return Promise.resolve(null);
  return new Promise(resolve=>{this.awaiting={id,resolve};if(this.mail.has(id))this.deliver()});
 }
 send(id,value){
  try{if(!this.conn?.open||this.closed)throw Error('lost');this.conn.send(['answer',id,value]);return true}
  catch{this.stop('lost');return false}
 }
 stop(reason){
  if(this.closed)return;
  this.closed=true;clearTimeout(this.timer);
  this.awaiting?.resolve(null);
  this.conn?.close();this.peer?.destroy();
  if(reason)this.fail(reason);
 }
}
