// The South Shore expedition. A found recording has to be delivered just like research.
import * as THREE from "three";
import { Save } from "./save.js";
import { placeable } from "./world.js";
import { Audio } from "../audio/audio.js";
import { $, UI } from "../ui/ui.js";

const distance = (a,b) => Math.hypot(b.x-a.x,b.z-a.z);
const angle = (a,b) => Math.atan2(b.x-a.x, a.z-b.z);
const degrees = a => (a*180/Math.PI+360)%360;
const bearing = (p, goal) => ["北","北東","東","南東","南","南西","西","北西"][Math.round(degrees(angle(p,goal))/45)%8];
const roles = { scout:"観測員", tech:"通信員", medic:"救護員" };
const reports = [
  ["relay","第7中継所","録音を回収して報告","受信機の強化（生物の接近方位）"],
  ["track","電波を追う影","電波を追うか、アンテナをかじるデンクイを調査","中継アンテナ ＋1"],
  ["hunt","森の食物連鎖","ヤシガニを追うオオトカゲを調査","救急キット ＋1"],
  ["water","波紋の主","水中から近づくヌマカクシを調査","湿地の調査速度 ＋50%"],
  ["ridge","静寂の尾根","音を探しているクロハミを調査","音響デコイ ＋1"]
];
function geometry(points) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(points),3));
  return g;
}

// Low-poly equipment cases and marker lamps, all faces in local metres.
function cuboid(w,h,d,color) {
  const v=[], corners=[];
  for(let i=0;i<8;i++) corners.push([i&1?w:-w,i&2?h:0,i&4?d:-d]);
  for(const i of [0,2,3,0,3,1,4,5,7,4,7,6,0,4,6,0,6,2,1,3,7,1,7,5,2,6,7,2,7,3,0,1,5,0,5,4]) v.push(...corners[i]);
  const geo=geometry(v); geo.computeVertexNormals();
  return new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.68}));
}
function marker(g,point,fallen) {
  const group = new THREE.Group();
  const height = g.terrain.heightAt(point.x,point.z);
  group.position.set(point.x,height,point.z);
  group.rotation.y=fallen ? -.66 : .3;
  const base = cuboid(.54,.42,.36,0xc05b1e);
  const lid = cuboid(.56,.11,.38,0x293330); lid.position.y=.42;
  group.add(base,lid);
  for(const x of [-.34,.34]) {
    const band=cuboid(.036,.55,.392,0x182426); band.position.x=x; group.add(band);
  }
  if(fallen){
    const ant=placeable(g.world.antennaModel);
    ant.position.set(.55,.12,-.28); ant.rotation.z=-1.18; group.add(ant);
  } else if(g.world.items.scanner){
    const radio=placeable(g.world.items.scanner);
    radio.position.set(.2,.65,0); group.add(radio);
  }
  const lamp = cuboid(.11,.09,.08,0xffc65f);
  lamp.position.y=.55; lamp.material.emissive.setRGB(1,.42,.04);
  group.add(lamp);
  g.engine.scene.add(group);
  return {group,lamp};
}
function tracks(g,a,b) {
  const v=[];
  for(let i=0;i<22;i++) {
    const t=(i+1)/23;
    const x=a.x+(b.x-a.x)*t+Math.sin(t*10)*1.2+(i%2?-.48:.48);
    const z=a.z+(b.z-a.z)*t;
    for(let j=-1;j<=1;j++){
      const dx=x+j*.08;
      for(const [u,w] of [[-.045,.19],[.045,.19],[j*.07,-.21]]) {
        v.push(dx+u,g.terrain.heightAt(dx+u,z+w)+.036,z+w);
      }
    }
  }
  const mesh=new THREE.Mesh(geometry(v),new THREE.MeshBasicMaterial({color:0x261908,transparent:true,opacity:.68,side:2,depthWrite:false}));
  g.engine.scene.add(mesh); return mesh;
}

export class Field {
  constructor(g) {
    this.g=g;
    this.case={x:g.lz.x-5.8,z:g.lz.z+1.4};
    this.site=this.clearPoint(3,-50);
    this.beacons=[marker(g,this.case,false),marker(g,this.site,true)];
    this.traces=tracks(g,this.case,this.site);
    this.hide();
    $("role").value=Object.hasOwn(roles,Save.data.role)?Save.data.role:"scout";
    $("coopRole").value=$("role").value;
    for (const id of ["role","coopRole"]) $(id).onchange=()=>{
      Save.data.role=$(id).value;
      $("role").value=$("coopRole").value=Save.data.role;
      Save.write();
    };
    $("pcPing").onclick=()=>this.ping();
  }

  clearPoint(dx,dz) {
    const g=this.g;
    for(let i=0;i<90;i++){
      const x=g.lz.x+dx+Math.cos(i*2.4)*Math.sqrt(i),z=g.lz.z+dz+Math.sin(i*2.4)*Math.sqrt(i);
      if(g.terrain.heightAt(x,z)<1.1||g.terrain.slopeAt(x,z)>21) continue;
      if(![...g.foliage.collidersNear(x,z,[]),...g.world.colliders].some(c=>distance(c,{x,z})<c.r+1.6)) return {x,z};
    }
    return {x:g.lz.x+dx,z:g.lz.z+dz};
  }

  hide(){
    for(const b of this.beacons) b.group.visible=false;
    this.traces.visible=false;
    $("pin").hidden=$("fieldHUD").hidden=true;
    this.mark=null;
  }
  brief() {
    $("assignments").replaceChildren();
    for (const [id,title,how,prize] of reports) {
      const el=document.createElement("li");
      const done=Save.data.files?.[id];
      el.textContent=(done?"✓ ":"")+title+"　"+(done?prize:how);
      el.className=done?"done":"";
      $("assignments").appendChild(el);
    }
    $("order").textContent=Save.data.files?.relay?
      "録音に混じっていたのは、電波に反応する生物の足音だった。行動を観察し、北の火口へ。":
      "今朝、森の中継所が沈黙した。浜辺で橙色のケースを開き、最後の通信をたどれ。";
  }
  start(){
    const g=this.g, e=g.exp, done=Save.data.files||{};
    e.files={}; e.role=$("role").value;
    if(e.role==="tech") e.antennas++;
    if(e.role==="medic") e.aid+=2;
    if(done.track) e.antennas++;
    if(done.hunt) e.aid++;
    if(done.ridge) e.decoy++;
    this.stage=done.relay?3:0;
    this.warn=0; this.ring=0; this.cool=0; this.mark=null;
    this.beacons[0].group.visible=this.stage===0;
    this.beacons[1].group.visible=true;
    this.traces.visible=this.stage<3;
    const add=(id,x,z)=>{
      if(!g.fauna.models[id]) return;
      const p=this.clearPoint(x,z);
      return g.fauna.add(id,p.x,p.z,0,1.08);
    };
    const sentry=add("denkui",this.site.x-g.lz.x+10,this.site.z-g.lz.z-17);
    if(sentry) sentry.sentry=true;
    add("crab",-11,-29);
    add("crab",-19,-39);
    add("monitor",-30,-46);
    add("crab",26,-52);
    add("monitor",36,-57);
  }
  get goal(){
    const g=this.g;
    if(g.pickup && ["inbound","landing","waiting"].includes(g.heli.state)) return g.pickup;
    if(this.mark) return this.mark;
    if(this.stage===0) return this.case;
    if(this.stage===1) return this.site;
    if(this.stage===2 && g.signal<=0) return g.world.mastPos;
    if(this.stage===3 && !Save.complete("heart") && Save.known("heart")+(g.exp.pending.heart||0)<.999) {
      const a=g.terrain.landmarks.heart; return {x:a[0],z:a[2]};
    }
    return null;
  }
  prompt(){
    if(this.stage>1) return null;
    const g=this.g,p=g.player.pos;
    const atSite=distance(p,this.site)<4.3;
    if(!atSite && (this.stage!==0 || distance(p,this.case)>3.6)) return null;
    return {text:atSite?"中継所の録音を回収":"受信機を再生",key:"E",fn:()=>{
      this.beacons[0].group.visible=false;
      this.stage=atSite?2:1; this.mark=null;
      Audio.play("static");
      if(atSite){
        this.record("relay");
        g.toast("録音「送信を切れ！　またこっちに向きを変えた！」","bad",6500);
        // Offline playback is safe. The first emission is the player's choice.
      }else{
        g.toast("受信記録 07:12　「第7中継所。今、アンテナの上で何かが……」","ok",6200);
      }
    }};
  }
  record(id){
    if(Save.data.files?.[id] || this.g.exp.files[id]) return;
    this.g.exp.files[id]=true;
    Audio.play("discover");
    this.g.toast("記録を取得　"+reports.find(r=>r[0]===id)[1]+"（未送信）","ok");
  }
  inspect(target) {
    const c=target?.creature;
    if(!c) return;
    if(c.id==="denkui" && ["track","feed","seek"].includes(c.behaviour)) this.record("track");
    if(c.id==="monitor" && c.behaviour==="hunt") this.record("hunt");
    if(c.id==="numa" && ["stalk","lunge"].includes(c.behaviour)) this.record("water");
    if(c.id==="kurohami" && ["listen","hunt"].includes(c.behaviour)) this.record("ridge");
  }
  fileNames(){return reports.filter(r=>this.g.exp.files[r[0]]).map(r=>r[1]);}
  deliver(){
    const res=[];
    Save.data.files ||= {};
    for (const [id,title,,reward] of reports) {
      if(!this.g.exp.files[id]) continue;
      Save.data.files[id]=true;
      res.push(title+"を報告　"+reward);
      if(id==="relay"){ this.stage=3; this.traces.visible=false; }
    }
    this.g.exp.files={};
    return res;
  }
  sharePulse(pos,quiet) {
    const net=this.g.coop;
    if(net.active && !net.isHost) net.send("pulse",{x:pos.x,z:pos.z,quiet});
  }
  transmit(quiet){
    const g=this.g,p=g.player.pos;
    g.fauna.pulse(p.x,p.z,quiet);
    this.sharePulse(p,quiet);
    Audio.play("radio");
    this.warn=0;
  }
  ping(){
    const g=this.g;
    if(this.cool>0 || g.state!=="play" || UI.open || g.player.state==="down") return;
    const p=g.player.pos, t=g.scanner.pick(g.engine.camera,p);
    const pos=t || {x:p.x,z:p.z};
    this.mark={x:pos.x,z:pos.z,time:12};
    const net=g.coop;
    if(net.active) {
      const packet={x:pos.x,z:pos.z};
      if(net.isHost) net.broadcast({...packet,t:"ping"}); else net.send("ping",packet);
    }
    g.toast((t?"調査対象":"現在地")+(net.active?"を共有した":"に目印を置いた"),"ok");
    Audio.play("click"); this.cool=2;
  }
  map(){
    const goal=this.goal;
    if(!goal) return;
    const m=this.g.map, c=m.c, scale=c.clientWidth/m.t.size*m.zoom;
    const x=c.clientWidth/2+(goal.x-m.cx)*scale, y=c.clientHeight/2+(goal.z-m.cz)*scale;
    const ctx=c.getContext("2d");
    ctx.save(); ctx.translate(x,y);
    ctx.strokeStyle="#ffba53"; ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,9,0,2*Math.PI);ctx.stroke();
    ctx.fillStyle="#ffc773";ctx.fillRect(-2,-2,4,4);
    ctx.restore();
  }
  tick(dt){
    const g=this.g, p=g.player.pos,e=g.exp;
    this.cool-=dt;
    if(this.mark && (this.mark.time-=dt)<=0) this.mark=null;
    if(g.input.wasPressed("ping")) this.ping();
    let closest=Infinity, danger=null, rescue=null;
    for(const partner of g.partners.values()) if(partner.down && (!rescue||distance(p,partner.pos)<distance(p,rescue))) rescue=partner.pos;
    for(const c of g.fauna.list){
      if(c.id!=="denkui") continue;
      const d=distance(p,c.pos);
      if(d<closest){closest=d;danger=c;}
    }
    const tracking=danger && ["track","seek","feed","strike"].includes(danger.behaviour);
    const alert=closest<(tracking?50:Save.data.files?.relay?38:21);
    const el=$("fieldHUD");
    el.hidden=!!UI.open;
    const goal=rescue||this.goal;
    let note="";
    if(rescue) note="要救助　"+(g.input.touch?"操作":"E")+" 長押し";
    else if(goal===g.pickup && goal) note="回収ヘリ";
    else if(this.mark) note="目印";
    else if(this.stage===0) note="橙色の受信機";
    else if(this.stage===1) note="爪痕を追う";
    else if(this.stage===2) note=goal?"通信圏へ戻る":"録音を送信、またはヘリで帰還";
    else if(goal) note="北の火口";
    else note=Save.complete("heart")?"無線で回収ヘリを要請":"記録を本部へ届ける";
    $("fieldText").textContent=note;
    $("fieldDist").textContent=goal?bearing(p,goal)+"  "+Math.round(distance(p,goal))+" m":"";
    const pin=$("pin"); pin.hidden=true;
    if(goal && !UI.open && !g.action){
      const a=angle(p,goal)+g.player.camYaw;
      const delta=Math.atan2(Math.sin(a),Math.cos(a));
      pin.hidden=distance(p,goal)<3;
      pin.style.left=(50+Math.max(-39,Math.min(39,delta*48)))+"%";
      pin.textContent=Math.abs(delta)>.8?(delta<0?"◀":"▶"):"◆";
      pin.style.color=rescue?"#ff805a":"#ffca75";
    }
    let warning="";
    if(alert){
      warning=(tracking?"電波に反応中":"枝のきしむ音")+"　"+bearing(p,danger.pos);
      if(Save.data.files?.relay) warning+="  "+Math.ceil(closest)+" m";
      if((this.warn-=dt)<=0){ Audio.play("creak",{x:danger.pos.x,z:danger.pos.z}); this.warn=tracking?2.7:6; }
    }
    if(g.player.state==="down") warning="行動不能　救助を待っています";
    $("fieldWarn").textContent=warning;
    this.ring-=dt;
    if(this.stage<2 && this.ring<=0 && goal && distance(p,goal)<32){
      Audio.play("click"); this.ring=.65+distance(p,goal)/14;
    }
    for(let i=0;i<2;i++) this.beacons[i].lamp.material.emissiveIntensity=this.stage===i?1+4*Math.pow(Math.max(0,Math.sin(g.engine.time*5)),4):.08;
  }
}
