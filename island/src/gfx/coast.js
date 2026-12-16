// Light, topography and camp dressing for South Shore. Coordinates in metres.
// Static details are merged into a few indexed meshes. No extra network requests.
import * as THREE from "three";
import { patchMaterial, G } from "./shaderlib.js";

const TAU = Math.PI * 2;
const up = [0,1,0];
function rng(seed) {
  return () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
}
const add = (p,q,s=1) => [p[0]+q[0]*s,p[1]+q[1]*s,p[2]+q[2]*s];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = v => v.map(x=>x/(Math.hypot(...v)||1));
const dir = a => [Math.cos(a),0,Math.sin(a)];
const shade = (col,f) => col.map(x=>x*f);

class CoastMesh {
  constructor(){this.v=[]; this.c=[]; this.i=[];}
  point(p,c){this.v.push(...p); this.c.push(...c);return this.v.length/3-1;}
  link(a,b,c,d){this.i.push(a,b,d,b,c,d);}
  quad(a,b,c,d,col,high=col) {
    this.link(this.point(a,col),this.point(b,col),this.point(c,high),this.point(d,high));
  }
  tube(a,b,r,col,n=6,r2=r){
    const ax=unit(add(b,a,-1)), u=unit(cross(ax,Math.abs(ax[1])>.97?[1,0,0]:up)), v=cross(ax,u);
    const base=this.v.length/3;
    for(let j=0;j<n;j++){
      const t=j*TAU/n, radial=add(shade(u,Math.cos(t)),v,Math.sin(t));
      const i=base+j*2, k=base+((j+1)%n)*2;
      this.point(add(a,radial,r),col);this.point(add(b,radial,r2),col);
      this.link(i,k,k+1,i+1);
      if(j>0 && j<n-1) this.i.push(base+1,i+1,k+1,base,k,i);
    }
  }
  box(p,w,h,d,col) {
    const b=[[-1,0,-1],[-1,0,1],[1,0,1],[1,0,-1]].map(v=>add(p,[v[0]*w/2,0,v[2]*d/2]));
    const t=b.map(a=>add(a,up,h));
    for(let j=0;j<4;j++){const k=(j+1)%4;this.quad(b[j],b[k],t[k],t[j],shade(col,.56),col);}
    this.quad(...t,col);
    this.quad(...b.reverse(),col);
  }
  finish(game,name,opt={}){
    if(!this.i.length)return;
    const geo=new THREE.BufferGeometry();
    for(const [k,a] of [["position",this.v],["color",this.c]])geo.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),3));
    geo.setIndex(this.i); geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m=new THREE.MeshStandardMaterial({vertexColors:true,side:2,roughness:opt.rough??.87,metalness:opt.metal||0});
    patchMaterial(m,{csm:game.engine.csm,sky:!opt.far,extra:opt.extra});
    const mesh=new THREE.Mesh(geo,m); mesh.name=name;
    mesh.castShadow=!!opt.cast;mesh.receiveShadow=!opt.far;
    game.engine.scene.add(mesh);
    return mesh;
  }
}

// Distant volcanic islands. Geometry stays beyond the playable coast and has
// real parallax, so the silhouettes also hold up looking out from the summit.
function buildRidges(game) {
  const rnd=rng(19075), detail=game.engine.quality.tier;
  const salt=Float32Array.from({length:4096},rnd);
  function noise(x,y) {
    const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
    const r=(a,b)=>salt[(a&63)+((b&63)<<6)];
    return ((1-u)*r(i,j)+u*r(i+1,j))*(1-v)+((1-u)*r(i,j+1)+u*r(i+1,j+1))*v;
  }
  const rings=[
    [-565,-1280,900,420,625,1.62], [400,-1630,870,550,490,2.18],
    [-1240,84,475,955,390,1.8], [1410,-42,532,910,437,1.75],
    [570,1430,362,307,135,1.68],[-1000,1280,460,360,325,1.28]
  ];
  for (const [cx,cz,w,d,h,sharp] of rings) {
    const m=new CoastMesh();
    const n=(detail>=2?99:65);
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++) {
      const x=i*2/n-1,z=j*2/n-1;
      const a=x*4+cx*.04,b=z*3+cz*.07;
      const warp=noise(a*.73,b*.86)-.5;
      const spine=1-Math.hypot(x*.86+warp*.22,z+.18*Math.sin(x*6)+warp*.32);
      const F=(k)=>1-Math.abs(2*noise(a*k+warp,b*k)-1);
      const f=F(1)*.53+F(2.12)*.27+F(4.3)*.13+F(9)*.07;
      const cutoff=Math.min(1,8*(1-Math.max(Math.abs(x),Math.abs(z))));
      const y=h*cutoff*(Math.pow(Math.max(0,spine),sharp*.68)*(.49+.7*f)+Math.max(spine+.16,0)*(.28*noise(a*1.4,b*.51)-.15)) - 17;
      const alt=Math.max(0,y/h);
      const col=shade(alt>.52?[.092,.083,.071]:[.026,.065,.033],.44+f*.56+noise(45*a,b*30)*.36);
      const id=m.point([cx+x*w,y,cz+z*d],col);
      if(i&&j)m.link(id-n-2,id-1,id,id-n-1);
    }
    m.finish(game,"offshore ridges",{far:true,extra:{key:"basalt",
    fragment:`
      float erode = fbm3(vAtmoWorld.xz*vec2(.024,.055)+vAtmoWorld.y*.003);
      outgoingLight *= .33+1.08*erode;
      float wisp = exp(-abs(vAtmoWorld.y-96.-erode*134.)*.017);
      outgoingLight += uFogColor*wisp*.24*(1.-uNight);
    `}});
  }
}

// Rain fly, lattice radio mast, utility lines and equipment tied down for the night.
function makeStation(game,rand,occlude) {
  const metal=new CoastMesh(), awning=new CoastMesh(), goods=new CoastMesh(), glow=new CoastMesh();
  const zinc=[.27,.31,.29], dark=[.035,.041,.038], oxide=[.48,.084,.026], rope=[.16,.107,.057], ivory=[.73,.64,.44];
  const p0=(x,z)=>[x,game.terrain.heightAt(x,346+z)-.06,346+z];
  const poles=[];
  for (const side of [-1,1]) for(const end of [-1,1]){
    const p=p0(3.48+3.92*side,-8.24+2.84*end), top=add(p,up,end===1?3.41:2.73);
    poles.push(top);
    metal.tube(p,top,.065,zinc,8);
    for(const h of [.14,.35,2.48])metal.tube(add(p,up,h),add(p,up,h+.12),.075,oxide);
    const pin=p0(p[0]+1.22*side,p[2]-346+end*1.45);
    metal.tube(pin,add(pin,up,.28),.044,dark);metal.tube(top,add(pin,up,.23),.013,rope,4);
    occlude(p[0],p[2],.54,.48,.75);
  }
  const canvas=(u,v)=>{
    const pt=add(shade(poles[0],(1-u)*(1-v)),shade(poles[1],(1-u)*v));
    const p=add(add(pt,poles[2],u*(1-v)),poles[3],u*v);
    p[1]+=.89*(1-Math.abs(2*u-1))-.29*Math.sin(v*Math.PI)+.047*Math.sin(u*53+v*2);
    return p;
  };
  for(let i=0;i<40;i++)for(let j=0;j<12;j++) {
    const u=i/40,v=j/12, u1=u+.025,v1=v+1/12;
    const col=i===1||i===38?oxide:shade([.418,.361,.21],.77+rand()*.12+.11*Math.sin(i));
    awning.quad(canvas(u,v),canvas(u,v1),canvas(u1,v1),canvas(u1,v),col);
    if(!j)awning.quad(canvas(u,1),canvas(u1,1),add(canvas(u1,1),up,-.18),add(canvas(u,1),up,-.18),shade(col,.74));
  }
  for(const v of [0,1]){
    for(const u of [0,.5])metal.tube(canvas(u,v),canvas(u+.5,v),.042,dark);
    const p=canvas(.5,v);metal.tube(p,add(p,up,-3.7),.045,dark);
    for(const u of [.15,.85]) {
      const a=canvas(u,v);metal.tube(a,add(a,up,-.62),.018,dark);
      glow.tube(add(a,up,-.6),add(a,up,-.78),.068,ivory);
      metal.tube(add(a,up,-.61),add(a,up,-.54),.145,dark,9,.067);
    }
  }
  metal.tube(canvas(.5,0),canvas(.5,1),.05,dark);
  occlude(3.5,338,6,4,.55);
  // Radio tower stands to the west of the tents, clear of the route to the receiver.
  const base=p0(-13.1,-13.55);
  const corner=(k,h)=>add(add(base,up,h),dir(k*TAU/3),1.15-h*.042);
  for(let i=0;i<10;i++)for(let j=0;j<3;j++){
    const h=i*1.65,a=corner(j,h),b=corner(j+1,h),c=corner(j,h+1.65),d=corner(j+1,h+1.65);
    const tint=i>5&&(i%4<2)?oxide:zinc;
    metal.tube(a,c,.079,tint);metal.tube(a,b,.047,tint);
    metal.tube(a,d,.028,tint,4);metal.tube(b,c,.028,tint,4);
    if(!i)goods.box(a,.48,.32,.48,[.24,.25,.22]);
    if(i===9)metal.tube(c,d,.067,oxide);
  }
  const tip=add(base,up,16.5);
  metal.tube(tip,add(tip,up,3.6),.047,dark,6,.022);
  glow.tube(add(tip,up,3.56),add(tip,up,3.82),.11,oxide);
  for(const h of [12.1,14.4,17.2]){
    const p=add(base,up,h);
    metal.tube(add(p,[1,0,0],-1.25),add(p,[1,0,0],1.25),.047,zinc);
    for(const x of [-1.25,1.25])metal.tube(add(p,[x,-.29,0]),add(p,[x,1.09,0]),.062,ivory);
  }
  for(let j=0;j<3;j++){
    const a=corner(j,11.6), d=dir(j*TAU/3), b=p0(base[0]+d[0]*6,-13.55+d[2]*6);
    metal.tube(a,b,.014,dark,3);
  }
  const cable=(a,b,sag,n,hang=false)=>{
    let p=a;
    for(let j=1;j<=n;j++){
      const f=j/n,q=add(add(shade(a,1-f),b,f),up,-4*f*(1-f)*sag);
      metal.tube(p,q,.018,dark,4);
      if(hang && j%3===1){
        metal.tube(q,add(q,up,-.18),.025,dark);
        glow.tube(add(q,up,-.16),add(q,up,-.27),.051,ivory);
      }
      p=q;
    }
  };
  cable(corner(0,7),poles[1],1.51,25,true);
  cable(corner(1,6.73),poles[0],1.21,25);
  cable(corner(2,10.4),p0(-27,-21),1.22,20);
  occlude(base[0],base[2],2.8,2,.79);
  game.world.colliders.push({x:base[0],z:base[2],r:1.1});
  for(const [x,z,layers] of [[-11.7,-5,2],[-12.67,-5.1,1],[-10.1,-3.6,1],[1.7,-4.6,1],[2.7,-4.6,2],[4.7,-5.5,2],[6.1,-4,1],[-12.8,4.8,1]]){
    const b=p0(x,z);
    occlude(x,b[2],1.12,.84,.86);
    for(let k=0;k<layers;k++){
      const p=add(b,up,k*.7);
      const col=rand()>.45?[.19,.21,.12]:[.37,.235,.11];
      goods.box(p,.97,.61,.7,col);goods.box(add(p,up,.6),1,.078,.74,shade(col,1.35));
      for(const dx of [-.33,.33])goods.box(add(p,[dx,-.007,0]),.062,.7,.76,dark);
      goods.box(add(p,[0,.27,.356]),.26,.17,.016,ivory);
      for(let i=0;i<3;i++)goods.box(add(p,[0,.31+.032*i,.368]),.18-i*.026,.012,.008,dark);
    }
  }
  const fabric={key:"weathering",fragment:`
    float weather = fbm3(vAtmoWorld.xz*3.+vAtmoWorld.y*vec2(.67,2.));
    outgoingLight *= .7+.5*weather;
    outgoingLight += diffuseColor.rgb*.09*uSunColor*weather;
  `};
  metal.finish(game,"mast and power",{cast:true,rough:.52,metal:.45});
  goods.finish(game,"cargo",{cast:true,extra:fabric});
  awning.finish(game,"tarpaulin",{cast:true,extra:fabric});
  const lamps=glow.finish(game,"work lights");
  lamps.material.emissive.setRGB(3.6,1.65,.48);
}

// Wind-bent coconut palms, broadleaf clumps, strand grass and coral gravel.
function plantShore(game,rand,occlude) {
  const woods=new CoastMesh(),fronds=new CoastMesh(),floor=new CoastMesh(),stones=new CoastMesh();
  const tier=game.engine.quality.tier;
  const at=(x,z)=>[x,game.terrain.heightAt(x,z),z];
  const palmSites=[[-14,2,10,-.8],[-15,5,7,1.6],[-11.8,9,8,2.8],[2.3,1.8,9,-2.3],[6,4,12,1.6],
    [-18,-7,13,2.5],[10,-9,11,3.4],[13,-13,8,.5],[-8,-19,10,-1.7],[-3.5,-22,14,2.4],[11,-23,15,2.5],[-20,-14,13,0]];
  for(const [x,dz,h,a] of palmSites) {
    const z=346+dz,b=at(x,z);
    if(b[1]<.5)continue;
    const point=t=>add(add(b,up,h*t-.18),dir(a),h*(.36*t-.196*t*t));
    const top=point(1);
    game.foliage.addCollider(x,z,.32,"palm");
    occlude(x,z,1.3,1.04,.87);
    if(game.kit){game.kit.palm(game,b,h,a);continue;}
    for(let j=0;j<29;j++){
      const t=j/29,r=.128+.13*(1-t)**4;
      woods.tube(point(t),point((j+1)/29),r,shade([.24,.155,.085],.66+rand()*.5),7,r*.88);
    }
    for(let k=0;k<16;k++) {
      const a=k*2.4+dz, u=dir(a), v=dir(a+Math.PI/2), f=k/16;
      const len=2.86+rand()*1.47;
      const spine=t=>add(add(top,u,len*t*(1-f*.32)),up,len*((1+f*.88)*t-(1.72-f*.77)*t*t));
      const col=k<2?[.27,.149,.044]:shade([.065,.15,.028],.53+rand()*.7+f*.2);
      for(let j=0;j<7;j++)woods.tube(spine(j/7),spine((j+1)/7),.039*(1-j/7),shade(col,1.27),3,.036*(1-j/7));
      const count=tier?26:18;
      for(let j=0;j<count;j++)for(const side of [-1,1]){
        const t=(j+rand()*.32)/count, w=(.13+.54*Math.sin(Math.PI*t)**.65)*(.73+rand()*.41);
        const l=spine(t),r=spine(t+1.34/count);
        const off=add(add(shade(v,side*w),u,.14+t*.36),up,-w*(.26+.64*rand()));
        fronds.quad(l,r,add(r,off,.86),add(l,off),shade(col,.57),shade(col,.88+rand()*.48));
      }
    }
  }
  const nearPalm=(x,z)=>palmSites.some(([px,pz])=>Math.hypot(px-x,pz+346-z)<2.3);
  const path=(x,z)=>Math.abs(x+5.9-.14*(344-z))<2.12 && z<359;
  for(let k=0;k<(tier?730:420);k++){
    const x=(rand()-.5)*71, z=312+rand()*46, r=Math.hypot(x,z-346);
    const accent=nearPalm(x,z);
    if(path(x,z)||Math.hypot(x,z-360)<8 || (!accent && r<14.8+rand()*9))continue;
    const p=at(x,z); if(p[1]<.28||game.terrain.slopeAt(x,z)>39)continue;
    const height=(.23+rand()**1.6*(r>17?2.25:1.08));
    const color=rand()<.08?[.39,.25,.056]:shade([.094,.207,.037],.48+rand()*.75);
    const base=add(p,up,-.045);
    if(r<28)occlude(x,z,height*1.24,height,.38);
    for(let i=0;i<11;i++){
      const a=rand()*TAU,v=dir(a),l=dir(a+Math.PI/2);
      const w=height*(.048+.127*rand()),h=height*(.58+rand()*.67);
      const c=shade(color,.7+rand()*.57);
      let prev=base,L=base,R=base;
      const lean=.38+.77*rand();
      for(let j=1;j<=3;j++) {
        const t=j/3;
        const mid=add(add(base,v,lean*h*t),up,h*(1.9*t-(.74+.83*lean)*t*t));
        const side=add(mid,up,-w*.27);
        const left=add(side,l,-Math.sin(t*Math.PI)*w),right=add(side,l,Math.sin(t*Math.PI)*w);
        floor.quad(prev,L,left,mid,shade(c,.21+.2*j),shade(c,.41+.2*j));
        floor.quad(R,prev,mid,right,shade(c,.25+.22*j),shade(c,.42+.22*j));
        prev=mid;L=left;R=right;
      }
    }
  }
  for(let k=0;k<(tier?810:480);k++){
    const x=rand()*41-23,z=325+rand()*36;
    if(path(x,z)||Math.hypot(x,z-360)<7 || (Math.hypot(x,z-346)<13&&!nearPalm(x,z)&&rand()<.82))continue;
    const p=at(x,z); if(p[1]<.24)continue;
    const sz=rand()*.48+.12;
    for(let j=0;j<15;j++){
      const a=rand()*TAU,u=dir(a),v=dir(a+1.57);
      const b=add(add(p,u,rand()*.32),up,-.06);
      const tip=add(add(b,up,sz*(.4+rand()*.91)),u,sz*rand());
      const color=shade([.31,.32,.076],.4+rand());
      floor.quad(b,add(b,v,.042),add(tip,v,.003),tip,shade(color,.14),color);
    }
  }
  const rock=(p,s)=>{
    const col=shade([.18,.14,.109],.25+rand()*1.36);
    const h=s*(.44+rand()*.53);
    const ring=Array.from({length:7},(_,j)=>add(p,dir(TAU*j/7),s*(rand()*.43+.72)));
    const high=ring.map(v=>add(add(p,add(v,p,-1),.78),up,h*(.37+rand()*.45)));
    const q=add(p,up,h);
    for(let j=0;j<7;j++){
      const k=(j+1)%7;
      stones.quad(ring[k],ring[j],high[j],high[k],shade(col,.31),col);
      stones.i.push(stones.point(high[k],col),stones.point(high[j],col),stones.point(q,shade(col,1.2)));
    }
  };
  for(let k=0;k<(tier?1580:900);k++){
    const x=-6+(rand()-.5)*39,z=327+rand()*35;
    const p=at(x,z);
    const perimeter=Math.hypot(x,z-346)>15.1;
    if(p[1]<0)continue;
    const r=.016+rand()**4*((perimeter&&!path(x,z)&&z<345) ? .35 : .071);
    if(r>.097)occlude(x,z,r*1.95,r*1.88,.69);
    rock(add(p,up,-r*.12),r);
  }
  for(const [x,z,s] of [[-13,349,1],[-14,348,1.36],[6,346,.9],[7.1,346,1.56],[-17,334,1.87],[13,334,2.4],[-17,344,1.65],[-10,353,.48]]){
    occlude(x,z,s*1.8,s*1.6,.84);rock(add(at(x,z),up,-.15*s),s);
    if(s>.65)game.world.colliders.push({x,z,r:s*.92});
  }
  woods.finish(game,"coconut trunks",{cast:true});
  const leaves={key:"backlit",fragment:`
    float back = pow(max(dot(normalize(vAtmoRay),uSunDir),0.),4.);
    outgoingLight += diffuseColor.rgb * uSunColor * (.039+.23*back);
    outgoingLight *= .74+.42*vnoise(vAtmoWorld.xz*7.4);
  `};
  fronds.finish(game,"coconut leaves",{cast:true,extra:leaves});
  floor.finish(game,"strand vegetation",{cast:tier>=2,extra:leaves});
  stones.finish(game,"coral and basalt",{cast:tier>=1,extra:{key:"gravel",fragment:`
    float grain = fbm3(vAtmoWorld.xz*18.+vAtmoWorld.y*5.);
    outgoingLight *= .58+.71*grain;
  `}});
}

// A local occlusion map records broad contacts even on low-end devices.
// The moving explorer is evaluated separately, without updating the texture.
function sandPass(game,canvas) {
  const footprints = new THREE.Texture(canvas);
  footprints.flipY=false;footprints.needsUpdate=true;
  const m=game.terrain.material;
  const before=m.onBeforeCompile;
  m.onBeforeCompile=(s,r)=>{
    before(s,r);
    s.uniforms.uCampAO={value:footprints};
    s.uniforms.uHiker={value:game.player.pos};
    s.fragmentShader = "uniform sampler2D uCampAO; uniform vec3 uHiker;\n"+s.fragmentShader.replace("#include <opaque_fragment>",`
      vec2 offset = vAtmoWorld.xz-vec2(0.,346.);
      float metres = length(vAtmoRay);
      vec2 uvCamp = offset / 84. + .5;
      float occlusion = texture2D(uCampAO,clamp(uvCamp,0.,1.)).r;
      float campr = max(abs(offset.x),abs(offset.y));
      float contact = mix(occlusion,1.,smoothstep(36.,41.,campr));
      vec2 hiker = vAtmoWorld.xz-uHiker.xz;
      contact *= 1.-.79*exp(-dot(hiker,hiker)*7.9)*step(.1,uHiker.y);
      // Broad dappled cover under palms, small organic flecks of shell underfoot.
      vec2 st = vAtmoWorld.xz;
      float wash = fbm3(st*.47 + fbm3(st*.09));
      float grit = vnoise(st*48.);
      float dark = smoothstep(.51,.78,wash);
      float closeGrain = (1.-smoothstep(4.,22.,metres));
      float beach = 1.-smoothstep(2.7,6.9,abs(vAtmoWorld.y));
      float ripple = sin(st.y*17.6+st.x*4.+vnoise(st*1.36)*6.4);
      vec3 sand = mix(vec3(1.16,1.04,.9),vec3(.46,.367,.249),dark*.87);
      sand *= 1. + closeGrain * ((grit-.5)*.43 + ripple*.047 - smoothstep(.79,.92,grit)*.44);
      sand *= .87+.26*wash;
      float mask = (1.-smoothstep(26.,38.,campr))*smoothstep(6.,15.,length(offset+vec2(4.,5.)));
      float palms = fbm3(st*.26+vec2(sin(st.y*.56),cos(st.x*.6))*.25+uTime*.013);
      float cover = smoothstep(.3,.61,palms)*mask;
      outgoingLight *= mix(vec3(1.),sand,beach);
      outgoingLight *= mix(vec3(1.),vec3(.28,.38,.52),cover*.92*(1.-uNight));
      outgoingLight *= contact;
      #include <opaque_fragment>`);
  };
  m.needsUpdate=true;
}

// Contact shading from opposing depth samples. Ignore silhouette jumps, distant
// ground, and the sky. The original depth buffer is shared with the sun rays.
function finishFilm(engine) {
  const post=engine.post, m=post.final, u=post.u;
  u.uVignette.value=.43;u.uNoise.value=.007;u.uBloom.value=.046;
  u.uSat.value=1.095;u.uContrast.value=1.14;
  if(post.sceneRT.depthTexture) {
    u.tContact={value:post.sceneRT.depthTexture};
    u.uClipRange={value:engine.camera.near/engine.camera.far};
    u.uClipNear={value:engine.camera.near};
    m.fragmentShader=m.fragmentShader.replace("vec3 agxContrast",`
      uniform sampler2D tContact;
      uniform float uClipRange, uClipNear;
      float cameraZ(vec2 uv) {
        float d = texture2D(tContact,uv).x;
        return uClipNear / max(1.-d*(1.-uClipRange),.000001);
      }
      float pairShade(vec2 delta, float z, float width){
        vec2 steps = z-vec2(cameraZ(vUv+delta),cameraZ(vUv-delta));
        steps *= 1.-smoothstep(vec2(width*2.5),vec2(width*5.),abs(steps));
        return clamp((steps.x+steps.y)/width-.15,0.,1.);
      }
      vec3 agxContrast`).replace("c += texture2D(tBloom",`
        float zNear = cameraZ(vUv);
        if(zNear<48.){
          vec2 duv = 1./vec2(textureSize(tScene,0));
          float span = clamp(68./zNear,2.,13.);
          float world = span*duv.y*zNear;
          float occ = pairShade(duv*vec2(.4,.1)*span,zNear,world*.48)
                    + pairShade(duv*vec2(-.1,.4)*span,zNear,world*.48)
                    + pairShade(duv*vec2(.73,.66)*span,zNear,world)
                    + pairShade(duv*vec2(-.66,.73)*span,zNear,world);
          c *= 1.-.17*occ*(1.-smoothstep(30.,48.,zNear));
        }
        c += texture2D(tBloom`);
  }
  m.fragmentShader=m.fragmentShader.replace("c = agxEotf(c);",`
    c = agxEotf(c);
    float brightness = dot(c,vec3(.22,.71,.07));
    float dusk = (1.-uScotopic)*(1.-smoothstep(.015,.32,brightness));
    c *= mix(vec3(1.),vec3(.85,1.,1.14),dusk);
    c += vec3(.002,.004,.007)*dusk;
    c *= mix(vec3(1.),vec3(1.04,1.01,.967),smoothstep(.14,.58,brightness));`);
  m.needsUpdate=true;
}

export function installCoast(game) {
  const E=game.engine;
  const random=rng(702641);
  const size=E.quality.tier>0?1024:512;
  // Prevent the baked contact maps from crushing the detail on the pack and clothes.
  game.explorer.root.traverse(o=>{
    if(!o.isMesh || !o.material?.isMeshStandardMaterial)return;
    const mat=o.material;
    mat.aoMapIntensity=.39;
    if(mat.name==="nylon_pack")mat.color.setHex(0x75805d);
    if(mat.name==="cloth_hat")mat.color.setHex(0xa67d4c);
    if(mat.name==="cloth_shirt")mat.color.setHex(0xce733b);
    mat.envMapIntensity=1.48;
  });
  const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="white";ctx.fillRect(0,0,size,size);
  function contact(x,z,rx,rz,dark){
    ctx.save();
    ctx.translate((.5+x/84)*size,(.5+(z-346)/84)*size);ctx.scale(rx*size/84,rz*size/84);
    const grad=ctx.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,"rgba(0,0,0,"+dark+")");grad.addColorStop(.38,"rgba(0,0,0,"+(dark*.63)+")");grad.addColorStop(1,"rgba(0,0,0,0)");
    ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  for(const c of game.world.colliders) if(Math.hypot(c.x,c.z-346)<34)contact(c.x,c.z,c.r*1.87,c.r*1.51,.84);
  for(const s of game.foliage.species)for(const t of s.instances){
    if(Math.hypot(t.x,t.z-346)<40)contact(t.x,t.z,2.4*t.s,2.3*t.s,.68);
  }
  contact(-5.8,347.4,.94,.69,.69);
  buildRidges(game);
  makeStation(game,random,contact);
  plantShore(game,random,contact);
  sandPass(game,canvas);
  finishFilm(E);
  for (const light of E.csm.lights){
    light.shadow.bias=-.000018;light.shadow.normalBias=.024;
    light.shadow.radius=1.6;
  }
  E.sky.cloudU.value.x=.538;
  const sun=E.sky.sunDir;
  let lastMenu="",settled=0;
  const loadingArt=document.getElementById("coast");
  // Real-time camera studies. These use the same scene and never create an expedition.
  const bar=document.getElementById("vista"), place=document.getElementById("vistaPlace");
  const line=document.getElementById("vistaLine");
  const stillLife=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const views=[
    ["01   /   南岸の入り江",[-77,43,313,-99,-9],[-54,39,319,-96,-12],.294],
    ["02   /   浜辺の通信塔",[-12,13,375,-17,-19],[-6,10,369,-9,-13],.324],
    ["03   /   調査拠点",[-6.9,3.86,356,-13,3],[-5.3,3.78,350,2,4],.3125]
  ];
  let index=0, seconds=0;
  function show(n){
    index=n;seconds=0;
    place.textContent=views[n][0];
    E.setTime(views[n][3]);
    document.getElementById("vistaNext").textContent=n===views.length-1?"最初から　↻":"次の景色　→";
  }
  function begin(){
    if(game.state!=="title")return;
    game.state="vista";game.input.enabled=false;
    document.getElementById("title").hidden=true;bar.hidden=false;
    settled=0;lastMenu="";show(0);
  }
  function leave(){
    bar.hidden=true;game.toTitle();settled=0;lastMenu="";
    game.input.endFrame();
  }
  document.getElementById("btnVista").onclick=begin;
  document.getElementById("vistaClose").onclick=leave;
  document.getElementById("vistaNext").onclick=()=>show((index+1)%views.length);
  window.addEventListener("keydown",e=>{if(game.state==="vista" && e.key==="Escape")leave();});
  return {
    begin,
    fly(elapsed) {
      if(!document.hidden && !stillLife)seconds+=Math.min(.33,elapsed);
      if(seconds>=7){
        if(index+1===views.length){leave();game.update(0);return;}
        show(index+1);
      }
      const t=seconds/7, u=stillLife ? .5 : t*t*(3-2*t);
      line.style.transform="scaleX("+(stillLife?1:t)+")";
      const [,a,b]=views[index];
      const [x,y,z,yaw,pitch]=a.map((v,i)=>v+(b[i]-v)*u);
      E.camera.position.set(x,y,z);
      E.camera.rotation.set((pitch-(E.camera.aspect<1&&index===0?10:0))*Math.PI/180,yaw*Math.PI/180,0);
      E.canopyAtCamera=0;
    },
    menuReady(){
      if(game.state==="cabinet"){lastMenu="";return false;}
      const key=game.state+":"+innerWidth+"x"+innerHeight;
      if(key!==lastMenu){lastMenu=key;settled=0;}
      return settled>=2;
    },
    update(){
      const playing=game.state==="play" || game.state==="debug";
      if(playing){ lastMenu="";settled=0; } else {
        settled++;
        E.exposure=E.targetExposure*1.14;
      }
      if(loadingArt)loadingArt.hidden=true;
      const dawn=Math.max(0,1-Math.abs(sun.y-.22)*1.65)*(1-G.uNight.value);
      const daylight=1-G.uNight.value;
      const focus=game.state==="play" ? E.canopyAtCamera : 0;
      E.post.u.uGrade.value.set(1.08+.075*dawn,1.06,1.06+.025*dawn);
      E.post.u.uTint.value.copy(E.grade.tint);
      const light=G.uSunColor.value;
      light.r*=1.25+dawn*.13; light.g*=1.12-dawn*.03;light.b*=1.08-.26*dawn;
      for(const l of E.csm.lights)l.color.copy(light);
      E.scene.environmentIntensity=.85-.16*daylight+.19*focus;
    }
  };
}
