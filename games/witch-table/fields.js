/* ワーリング・ウィッチクラフト — the places where the table can stand: ground, light, air, and what stands around it. scene.js calls set(id)
   with the names below, layout() whenever the seats have moved, and tick() before every picture. The grounds are pictures in field/
   (painted by field/make/ground.py); everything else is built here out of simple shapes, merged into a few meshes. Nothing in here takes
   part in the game: no taps, no rules. */
const V='?v=2',DIR='field/';
export const PLACES={
 atelier:{fog:'#1c0b1f',far:[27,64],hemi:['#ffe3d0','#3a1b52',1.3],sun:['#ffe9cc',2.0],fire:['#ff8a3c',26],rune:['#ffcf90',.30],size:9.6,rough:.66,bump:.9,air:{kind:'drift',color:'#ffc46b',size:.15,n:.8}},
 forest:{fog:'#081a1c',far:[24,58],hemi:['#c8ecff','#17402c',1.35],sun:['#d3e8ff',1.9],fire:['#62f0b0',15],rune:['#8dffc4',.30],size:9,rough:.9,bump:1.1,air:{kind:'drift',color:'#c8ff7a',size:.2,n:1.25}},
 tower:{fog:'#0b0a28',far:[40,120],hemi:['#dcd8ff','#2a2370',1.45],sun:['#f1ecff',1.9],fire:['#9a8cff',18],rune:['#ffe3a0',.0],size:0,rough:.52,bump:.9,air:{kind:'twinkle',color:'#dfe6ff',size:.19,n:1.3}},
 grave:{fog:'#150c24',far:[23,56],hemi:['#dcc8ff','#3a2036',1.3],sun:['#d9ccff',1.7],fire:['#ff8b2a',24],rune:['#d59bff',.26],size:9,rough:.93,bump:1.2,air:{kind:'fall',color:'#ff9a3a',size:.17,n:.7,leaf:1}},
 lava:{fog:'#1d0808',far:[24,60],hemi:['#ffd9c0','#5a1408',1.15],sun:['#ffdcc4',1.75],fire:['#ff5a1e',42],rune:['#ff9a4a',.30],size:12.5,at:[0,-4.7],rough:.86,bump:1.3,air:{kind:'rise',color:'#ff8a34',size:.15,n:1.2}},
 ice:{fog:'#0c2340',far:[26,62],hemi:['#e0f4ff','#1f4a78',1.15],sun:['#e4f6ff',1.55],fire:['#6fd8ff',5],rune:['#c4f6ff',.2],size:12,at:[0,-4.7],rough:.42,bump:.6,tint:'#d0dae8',air:{kind:'fall',color:'#ffffff',size:.13,n:1.7}},
 sea:{fog:'#06262f',far:[20,50],hemi:['#c6fff2','#0f4a55',1.4],sun:['#d6fff0',1.9],fire:['#4fe0d0',18],rune:['#a4ffe8',.28],size:9.5,rough:.88,bump:1.0,air:{kind:'rise',color:'#d4fffa',size:.17,n:1.1,bubble:1}},
 sakura:{fog:'#1b1238',far:[27,66],hemi:['#ffe4f0','#3a2a5c',1.35],sun:['#fff0f6',1.9],fire:['#ff9a5c',14],rune:['#ffc4de',.24],size:10.5,rough:.84,bump:.9,air:{kind:'fall',color:'#ffbdd6',size:.17,n:1.2,leaf:1}},
 candy:{fog:'#e498b3',far:[30,94],hemi:['#fff0f4','#6a3050',1.35],sun:['#fff3e4',1.85],fire:['#ff9ac4',12],rune:['#ffd6ea',.26],size:36,at:[0,-4.7],rough:.82,bump:0,air:{kind:'fall',color:'#ffffff',size:.10,n:1.0}},
 cloud:{fog:'#5a4c9a',far:[34,96],hemi:['#fff4ee','#6a62b8',1.35],sun:['#fff0e0',1.7],fire:['#ffc89a',8],rune:['#fff0d8',.30],size:10,at:[0,-4.7],rough:.5,metal:.12,bump:.7,clear:1,air:{kind:'drift',color:'#fff0dc',size:.15,n:.8}},
 desert:{fog:'#2c1628',far:[28,74],hemi:['#ffe8cc','#5c2e34',1.3],sun:['#ffe0b0',1.9],fire:['#ff9a3c',14],rune:['#ffe2a4',.26],size:10,at:[0,-4.7],rough:.86,bump:.9,air:{kind:'drift',color:'#ffd596',size:.12,n:1.0}},
 clock:{fog:'#170c12',far:[26,64],hemi:['#ffe8d0','#3c2834',1.3],sun:['#ffe6c4',2.0],fire:['#ff9a3c',18],rune:['#ffd9a0',.0],size:9.5,rough:.55,bump:.9,air:{kind:'drift',color:'#ffc07a',size:.13,n:.9}}
};
export const NAMES=Object.keys(PLACES);

export function makeField(T,ctx){
const {scene,tex,glow,low,calm,rune,sun,fire,hemi,img}=ctx,cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c},lerp=(a,b,t)=>a+(b-a)*t,PI=Math.PI;
/* a die of its own for every thing, so that a place looks the same every time */
const dice=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

/* ------------------------------------------------------------------ shapes, merged: matt, polished, and what shines by itself */
const mats={
 matt:new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.02}),
 gloss:new T.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.18,emissive:'#ffffff',emissiveIntensity:.03}),
 shine:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
};
function kit(skip=()=>false){
 const box={matt:[[],[],[]],gloss:[[],[],[]],shine:[[],[],[]]},v=new T.Vector3(),nm=new T.Matrix3(),q=new T.Quaternion(),e=new T.Euler(),s3=new T.Vector3(),p3=new T.Vector3(),a=new T.Color(),b=new T.Color(),stack=[new T.Matrix4()],lights=[];
 const top=()=>stack[stack.length-1],mat=o=>{const [x,y,z]=o.at||[0,0,0],r=o.rot||[0,0,0],s=o.s??1;return new T.Matrix4().compose(p3.set(x,y,z),q.setFromEuler(e.set(r[0],r[1],r[2],'YXZ')),Array.isArray(s)?s3.set(...s):s3.setScalar(s))};
 const K={
  sections:[],
  /* one shape. c = colour, or [foot, head]; as = matt, gloss or shine; flat = edges stay sharp */
  add(g,o={}){
   if(stack.length<2&&o.at&&skip(o.at)){g.dispose();return K}let m=g;if(m.index)m=m.toNonIndexed();if(o.flat)m.computeVertexNormals();const M=top().clone().multiply(mat(o));nm.getNormalMatrix(M);const P=m.attributes.position,Nn=m.attributes.normal,[bp,bn,bc]=box[o.as||'matt'];let y0=1e9,y1=-1e9;
   for(let i=0;i<P.count;i++){const y=P.getY(i);y0=Math.min(y0,y);y1=Math.max(y1,y)}a.set(Array.isArray(o.c)?o.c[0]:o.c||'#888888');b.set(Array.isArray(o.c)?o.c[1]:o.c||'#888888');
   for(let i=0;i<P.count;i++){const t=(P.getY(i)-y0)/(y1-y0||1),f=1+(o.jit?((Math.sin((i/3|0)*91.7)*43758.5)%1)*o.jit:0);v.fromBufferAttribute(P,i).applyMatrix4(M);bp.push(v.x,v.y,v.z);v.fromBufferAttribute(Nn,i).applyMatrix3(nm).normalize();bn.push(v.x,v.y,v.z);bc.push(lerp(a.r,b.r,t)*f,lerp(a.g,b.g,t)*f,lerp(a.b,b.b,t)*f)}
   if(m!==g)m.dispose();g.dispose();return K
  },
  in(o,f){if(stack.length<2&&o.at&&skip(o.at))return K;stack.push(top().clone().multiply(mat(o)));f(K);stack.pop();return K},
  light(x,y,z,size,color,flick=0){v.set(x,y,z).applyMatrix4(top());lights.push({x:v.x,y:v.y,z:v.z,size,color,flick});return K},
  done(){const g=new T.Group();for(const k in box){const [p,n,c]=box[k];if(!p.length)continue;const u=new T.BufferGeometry();u.setAttribute('position',new T.Float32BufferAttribute(p,3));u.setAttribute('normal',new T.Float32BufferAttribute(n,3));u.setAttribute('color',new T.Float32BufferAttribute(c,3));const m=new T.Mesh(u,mats[k]);m.castShadow=k!=='shine';m.receiveShadow=k!=='shine';g.add(m)}g.userData.lights=lights;return g}
 };return K
}
const cyl=(r1,r2,h,n=12)=>new T.CylinderGeometry(r1,r2,h,n).translate(0,h/2,0),ball=(r,n=14)=>new T.SphereGeometry(r,n,Math.max(6,n*.7|0)),block=(x,y,z)=>new T.BoxGeometry(x,y,z).translate(0,y/2,0),ring=(r,t,n=28)=>new T.TorusGeometry(r,t,6,n),cone=(r,h,n=10)=>new T.ConeGeometry(r,h,n).translate(0,h/2,0);
const lathe=(pts,n=18)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),n);
const spotKey=(p,i)=>Math.round(p.getX(i)*1e3)*4e10+Math.round(p.getY(i)*1e3)*2e5+Math.round(p.getZ(i)*1e3); // the same corner of several triangles
function stone(r,R,d=1,k=.3){const g=new T.IcosahedronGeometry(r,d),p=g.attributes.position,m=new Map();for(let i=0;i<p.count;i++){const id=spotKey(p,i);if(!m.has(id))m.set(id,1-k/2+R()*k);const f=m.get(id);p.setXYZ(i,p.getX(i)*f,p.getY(i)*f*.8,p.getZ(i)*f)}return g}
/* a limb from one point to another */
function limb(K,a,b,r1,r2,o){const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=d.length(),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),g=cyl(r2,r1,l,o.n||7).applyQuaternion(q).translate(a[0],a[1],a[2]);K.add(g,o)}
function branch(K,R,a,dir,l,r,depth,o){const b=[a[0]+dir[0]*l,a[1]+dir[1]*l,a[2]+dir[2]*l];limb(K,a,b,r,r*.68,o);if(o.tip&&!depth)o.tip(b,r);if(depth)for(let k=0,m=2+(R()<.35);k<m;k++){const t=.62,w=[dir[0]*t+(R()-.5)*1.5,dir[1]*t+R()*.45,dir[2]*t+(R()-.5)*1.5],n=Math.hypot(...w);branch(K,R,b,w.map(x=>x/n),l*(.62+R()*.2),r*.64,depth-1,o)}}
/* a long leaf that rises and bends over */
function blade(l,w,up,bend,n=6){const p=[],c=[];for(let i=0;i<=n;i++){const t=i/n,x=l*t,y=up*Math.sin(t*PI*bend),h=w*Math.sin(Math.min(1,.12+t*1.02)*PI)*.5+.004;p.push([x,y,h],[x,y,-h])}const g=new T.BufferGeometry(),q=[];for(let i=0;i<n;i++){const [a,b,d,e]=[p[i*2],p[i*2+1],p[i*2+2],p[i*2+3]];q.push(...a,...d,...b,...b,...d,...e,...a,...b,...d,...b,...e,...d)}g.setAttribute('position',new T.Float32BufferAttribute(q,3));g.computeVertexNormals();return g}

/* ------------------------------------------------------------------ things. One unit is about two ingredients wide */
const flame=(K,y,s=1,c='#ff9a3c')=>K.add(lathe([[0,0],[.055,.06],[.062,.12],[.035,.22],[0,.34]],8).scale(s,s,s),{at:[0,y,0],c:['#ffb04a','#fff6cf'],as:'shine'}).light(0,y+.14*s,0,2.5*s,c,1);
const wax=(K,R,h,r,x=0,z=0)=>K.in({at:[x,0,z],rot:[0,R()*6,0]},K=>{K.add(lathe([[r*1.35,0],[r*1.3,.04],[r*1.02,.10],[r,h*.6],[r*.98,h],[r*.72,h-.035],[0,h-.05]],14),{c:['#cfa877','#fff1d2']});for(let i=0;i<4;i++){const a=i*1.7+R(),l=h*(.25+R()*.4);K.add(ball(r*.2,7).scale(1,l/(r*.4),1),{at:[Math.cos(a)*r,h-l*.5,Math.sin(a)*r],c:['#ecd6ad','#fff4da']})}K.add(cyl(.012,.012,.07,5),{at:[0,h-.05,0],c:'#2a1a18'});flame(K,h,.95+R()*.2)});
const tome=(K,R,w,h,d,c,y,a)=>K.in({at:[0,y,0],rot:[0,a,0]},K=>{K.add(block(w,h,d),{c,jit:.04});K.add(block(w-.02,h*.72,d-.03),{at:[.045,h*.14,0],c:['#cdb387','#f3e3bd']});for(const s of [-.3,.3])K.add(block(w*.02+.015,h+.012,d*.12),{at:[-w/2+.02,-.006,d*s],c:'#e6b755',as:'gloss'});K.add(block(w*.34,.012,d*.34),{at:[0,h,0],c:'#e6b755',as:'gloss'})});
function flask(K,R,kind,c1,c2,s=1){
 const P=[[[0,0],[.2,.01],[.3,.1],[.33,.24],[.26,.39],[.12,.47],[.085,.56],[.085,.68],[.12,.7],[.12,.73],[.08,.73]],[[0,0],[.17,0],[.19,.03],[.19,.44],[.13,.54],[.07,.6],[.07,.74],[.1,.76],[.1,.8],[.06,.8]],[[0,0],[.31,0],[.34,.04],[.28,.2],[.1,.46],[.085,.64],[.12,.66],[.12,.69],[.08,.69]]][kind],top=P[P.length-1][1];
 K.in({s},K=>{K.add(lathe(P,20),{c:[c1,c2],as:'gloss'});K.add(cyl(.075,.065,.12,9),{at:[0,top-.04,0],c:['#8a5a34','#c08a55']});K.add(ball(.05,8).scale(1,1.6,.5),{at:[-.15,.3,.2],rot:[0,-.6,0],c:'#ffffff',as:'shine'});K.light(0,.25,0,1.15,c1,.25)})
}
function openBook(K,R){
 for(const s of [-1,1]){const n=7,w=.62,d=.86,q=[];for(let i=0;i<n;i++){const f=t=>[s*w*t,.05+.12*Math.sin(Math.min(1,t*1.15)*PI*.86)];const [x0,y0]=f(i/n),[x1,y1]=f((i+1)/n),z=d/2,t=s>0?[[x0,y0,z],[x1,y1,z],[x1,y1,-z],[x0,y0,-z]]:[[x1,y1,z],[x0,y0,z],[x0,y0,-z],[x1,y1,-z]];q.push(...t[0],...t[1],...t[2],...t[0],...t[2],...t[3])}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q,3));g.computeVertexNormals();K.add(g,{c:'#f6e6c0'});K.add(block(w+.04,.035,d+.08),{at:[s*(w/2+.01),0,0],c:'#6a1f45'});
  for(let i=0;i<8;i++){const l=.36*(.65+R()*.35);K.add(block(l,.006,.024),{at:[s*(.1+l/2),.155+.0*i,-.32+i*.09],rot:[0,0,s*.03],c:'#7a4a3a'})}}
 K.add(block(.05,.008,1.1),{at:[.02,.07,.06],c:'#d23b5e'})
}
/* a mushroom, plain; the small ones lean back a little, so that one sees the stem from above */
const cap=(K,R,x,z,h,r,c,lit,lean=-.5)=>K.in({at:[x,0,z],rot:[lean+(R()-.5)*.16,0,(R()-.5)*.24]},K=>{
 K.add(lathe([[r*.34,0],[r*.24,h*.12],[r*.17,h*.55],[r*.2,h*.98],[0,h]],12),{c:lit?['#8fc9c0','#eafff4']:['#b99a78','#fff3dc']});
 K.add(lathe([[r*.9,h-.03],[r,h-.02],[r*.97,h+r*.08],[r*.74,h+r*.36],[r*.38,h+r*.56],[0,h+r*.62]],20),{c:lit?[c[1],c[0]]:c,as:lit?'shine':'gloss'});K.add(lathe([[0,h+r*.1],[r*.2,h+r*.1],[r*.92,h-.03]],16),{c:lit?c[1]:'#e8cfae'});
 if(lit)K.light(0,h+r*.35,0,r*4.4,c[0],.18)
});
const fernBush=(K,R,n,l,c,x=0,z=0)=>{for(let i=0;i<n;i++)K.add(blade(l*(.7+R()*.4),l*.24,l*(.34+R()*.2),.86),{at:[x,.02,z],rot:[0,i*2*PI/n+R()*.5,0],c})};
const pumpkin=(K,R,r,x,z,face,turn=0)=>K.in({at:[x,0,z],rot:[0,turn,0]},K=>{
 const g=new T.SphereGeometry(r,40,16),p=g.attributes.position,f=(x,y,z)=>{const a=Math.atan2(z,x),k=1-.10*Math.abs(Math.cos(a*5))**.7,d=Math.hypot(x,z)/r,dip=y>0?.22*r*Math.exp(-((d/.28)**2)):0;return [x*k,y*.78-dip,z*k]};for(let i=0;i<p.count;i++)p.setXYZ(i,...f(p.getX(i),p.getY(i),p.getZ(i)));g.computeVertexNormals();K.add(g,{at:[0,r*.72,0],c:['#a8440f','#ff8f2a'],as:'gloss'});
 limb(K,[0,r*1.2,0],[r*.1,r*1.62,-r*.05],r*.13,r*.08,{c:['#4c6a2c','#8aa04a']});
 if(face){const on=(u,w)=>{const d=new T.Vector3(u,w,Math.sqrt(Math.max(.02,1-u*u-w*w))).multiplyScalar(r*1.015),q=f(d.x,d.y,d.z);return [q[0],q[1]+r*.72,q[2]*1.01]},tri=l=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(l.flatMap(([u,w])=>on(u,w)),3));g.computeVertexNormals();K.add(g,{c:'#ffe27a',as:'shine'})};
  for(const s of [-1,1])tri(s>0?[[.16,.34],[.52,.44],[.34,.72]]:[[-.52,.44],[-.16,.34],[-.34,.72]]);tri([[-.07,.16],[.07,.16],[0,.3]]);const m=[-.56,-.4,-.24,-.08,.08,.24,.4,.56],lo=u=>-.16-.17*Math.cos(u*2.4),hi=u=>.1-.16*Math.cos(u*2.4);for(let i=0;i<7;i++){const a=m[i],b=m[i+1],t=i%2?.12:0;tri([[a,lo(a)],[b,lo(b)],[b,hi(b)-t]]);tri([[a,lo(a)],[b,hi(b)-t],[a,hi(a)-t]])}
  K.light(0,r*.8,r*.75,r*4.6,'#ff8a1e',.55)}
});
const tomb=(K,R,h,x,z,turn,lean=-.42)=>K.in({at:[x,0,z],rot:[lean,turn,(R()-.5)*.16]},K=>{
 const w=h*.62,s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h*.62);s.absarc(0,h*.62,w/2,0,PI,false);s.lineTo(-w/2,0);K.add(new T.ExtrudeGeometry(s,{depth:.2,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:1,curveSegments:9}).translate(0,0,-.1),{c:['#4c4862','#8d88a6'],jit:.05});
 K.add(block(.07,h*.4,.04),{at:[0,h*.34,.13],c:'#3a354e'});K.add(block(h*.24,.07,.04),{at:[0,h*.56,.13],c:'#3a354e'});K.add(ball(w*.5,9).scale(1.15,.16,.5),{at:[0,.0,.1],c:['#2c4a3a','#4f7a4a']})
});
const spire=(K,R,h,r,c,o={})=>K.in(o,K=>{K.add(cyl(r*.86,r,h*.7,6),{c:[c[0],c[1]],as:'gloss',flat:1});K.add(cone(r*.86,h*.34,6),{at:[0,h*.7,0],c:[c[1],c[2]],flat:1})});
const cluster=(K,R,n,h,c,lit)=>{for(let i=0;i<n;i++){const a=i*2.4+R(),d=i?.16+.13*Math.sqrt(i):0,k=i?.42+R()*.4:1;spire(K,R,h*k,h*(.12+R()*.05),c,{at:[Math.cos(a)*d*h,0,Math.sin(a)*d*h],rot:[Math.sin(a)*(i?.5:.06),R()*3,-Math.cos(a)*(i?.5:.06)]})}if(lit)K.light(0,h*.5,0,h*4,lit,.12)};
const pine=(K,R,h,x,z)=>K.in({at:[x,0,z],rot:[0,R()*6,0]},K=>{K.add(cyl(h*.03,h*.045,h*.2,7),{c:'#4a3026'});for(let i=0;i<4;i++){const y=h*(.13+i*.2),r=h*(.31-i*.062);K.add(cone(r,h*.34,9),{at:[0,y,0],rot:[0,i,0],c:i>2?['#8fc0c4','#ffffff']:['#2a6260','#6fb0a6'],flat:1})}K.add(cone(h*.31,h*.10,9),{at:[0,h*.125,0],rot:[0,.4,0],c:['#d8ecf6','#ffffff'],flat:1})});
const hat=(K,o,c='#4b2a7a',b='#ffb52e')=>K.in(o,K=>{K.add(lathe([[0,.02],[.5,0],[.52,.03],[.3,.07],[0,.08]],22),{c});K.add(lathe([[.29,.05],[.22,.3],[.13,.52],[.05,.7],[0,.74]],14),{c:[c,'#7a52b8']});K.add(cone(.055,.24,7),{at:[0,.68,0],rot:[0,0,-.9],c:'#7a52b8'});K.add(cyl(.27,.295,.08,16),{at:[0,.075,0],c:b,as:'gloss'});K.add(block(.13,.09,.02),{at:[0,.072,.28],c:'#fff0b0',as:'gloss'})});
/* what a ship has lost: an anchor, and the wheel she was steered with */
const anchor=(K,s,o)=>K.in({...o,s},K=>{const c=['#33525e','#a4c4c8'];limb(K,[0,0,-.60],[0,0,.58],.055,.07,{c,n:12,as:'gloss'});K.add(ring(.14,.04,22),{at:[0,0,-.75],rot:[PI/2,0,0],c,as:'gloss'});limb(K,[-.36,0,-.42],[.36,0,-.42],.045,.045,{c:['#6a4022','#c08a55'],n:9});K.add(new T.TorusGeometry(.54,.06,9,30,PI).rotateX(PI/2),{at:[0,0,.05],c,as:'gloss'});for(const f of [-1,1])K.add(plate([[-.15,0],[.15,0],[0,.27]],.08,.02),{at:[f*.54,0,.10],rot:[-PI/2,0,f*.18],c,as:'gloss'})});
const helm=(K,s,o)=>K.in({...o,s},K=>{const w=['#6a4022','#c08a55'];K.add(ring(.46,.06,36),{rot:[PI/2,0,0],c:w});K.add(ring(.46,.02,36),{at:[0,.055,0],rot:[PI/2,0,0],c:'#e6b755',as:'gloss'});for(let i=0;i<8;i++){const a=i*PI/4+.2;limb(K,[0,0,0],[Math.cos(a)*.70,0,Math.sin(a)*.70],.032,.032,{c:w,n:7});limb(K,[Math.cos(a)*.56,0,Math.sin(a)*.56],[Math.cos(a)*.74,0,Math.sin(a)*.74],.045,.035,{c:w,n:8})}K.add(cyl(.12,.12,.14,18),{at:[0,-.07,0],c:'#e6b755',as:'gloss'})});

/* a flat outline with a thickness, lying in the plane x y */
const plate=(pts,d,b=0)=>{const s=new T.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:1}).translate(0,0,-d/2)};
const starry=(r,d=.05,q=.45,n=5)=>plate(Array.from({length:n*2},(_,i)=>{const a=PI/2+i*PI/n,k=i%2?r*q:r;return [Math.cos(a)*k,Math.sin(a)*k]}),d,d*.3);
const crescent=(r,d=.12)=>{const s=new T.Shape(),ex=Math.cos(.84)*r,ey=Math.sin(.84)*r,cx=r*.46,q=Math.hypot(ex-cx,ey),w=Math.atan2(ey,ex-cx);s.absarc(0,0,r,.84,2*PI-.84,false);s.absarc(cx,0,q,-w,w,true);return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:d*.3,bevelThickness:d*.3,bevelSegments:2,curveSegments:16}).translate(0,0,-d/2)};
function gear(r,n,d,arms=5,fine=true){
 const s=new T.Shape();for(let i=0;i<n;i++)[[.0,.88],[.24,.88],[.35,1],[.65,1]].concat(fine?[[.76,.88]]:[]).forEach(([u,k],j)=>{const a=(i+u)*2*PI/n,x=Math.cos(a)*r*k,y=Math.sin(a)*r*k;i||j?s.lineTo(x,y):s.moveTo(x,y)});s.closePath();
 const hole=pts=>{const p=new T.Path();pts.forEach(([a,k],i)=>{const x=Math.cos(a)*k,y=Math.sin(a)*k;i?p.lineTo(x,y):p.moveTo(x,y)});p.closePath();s.holes.push(p)};hole(Array.from({length:12},(_,i)=>[-i*PI/6,r*.11]));
 for(let i=0;i<arms;i++){const a=i*2*PI/arms,w=PI/arms*.74,o=[];for(let j=0;j<=4;j++)o.push([a+w-j*w/2,r*.70]);for(let j=0;j<=3;j++)o.push([a-w*.72+j*2*w*.72/3,r*.30]);hole(o)}
 return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:fine,bevelSize:r*.018,bevelThickness:d*.22,bevelSegments:1}).translate(0,0,-d/2)
}
/* a little cloud, in one piece */
const puff=(K,x,z,r)=>{for(const [a,b,q] of [[0,0,1],[-.72,.10,.70],[.74,.06,.74]])K.add(ball(r*q,20).scale(1.2,.55,.95),{at:[x+a*r,r*q*.40,z+b*r],c:['#e6dcf6','#ffffff'],as:'shine'})};
const PINK=[['#c2587f','#ffc2d6'],['#d06c92','#ffd6e4'],['#b04a74','#ffaecb'],['#cf6f9c','#ffe6ef']];
/* a cherry tree in bloom */
const cherry=(K,R,h,x,z,big)=>K.in({at:[x,0,z],rot:[0,R()*6,0]},K=>{const tip=[];branch(K,R,[0,0,0],[(R()-.5)*.34,1,(R()-.5)*.34],h*.36,h*.062,big?2:3,{c:['#24141c','#5a3844'],n:6,tip:b=>tip.push(b)});for(const b of tip)for(let i=0;i<(big?3:1);i++)K.add(stone(h*(.15+R()*.10),R,1,.32),{at:[b[0]+(R()-.5)*h*.22*(big?1:.3),b[1]+(R()-.4)*h*.14,b[2]+(R()-.5)*h*.22*(big?1:.3)],c:PINK[R()*4|0],flat:1,jit:.07})});
/* a garden lantern of stone, lit */
const toro=(K,R,h,x,z,a=0)=>K.in({at:[x,0,z],rot:[0,a,0],s:h},K=>{const c=['#4a465e','#a9a5bd'];K.add(cyl(.27,.31,.1,6),{c,flat:1});K.add(cyl(.09,.12,.38,8),{at:[0,.1,0],c});K.add(cyl(.24,.13,.1,6),{at:[0,.47,0],c,flat:1});K.add(cyl(.15,.15,.2,6),{at:[0,.57,0],c:['#ffb84a','#ffe9a8'],as:'shine'});for(let i=0;i<6;i++){const b=i*PI/3+PI/6;K.add(block(.035,.2,.035),{at:[Math.cos(b)*.155,.57,Math.sin(b)*.155],c:'#5a566e'})}K.add(lathe([[.34,0],[.35,.03],[.2,.12],[.09,.2],[0,.21]],6),{at:[0,.76,0],c,flat:1});K.add(ball(.05,8),{at:[0,1.0,0],c:'#a9a5bd'});K.light(0,.67,0,1.9,'#ffb45a',.3)});
/* a lamp of paper */
const chochin=(K,R,r,x,y,z,c=['#c8262c','#ff8a5c'])=>K.in({at:[x,y,z]},K=>{K.add(new T.SphereGeometry(r,16,11).scale(1,1.22,1),{at:[0,r*1.3,0],c,as:'shine'});for(let i=-3;i<=3;i++)K.add(ring(r*Math.sqrt(1-(i/3.8)**2)*1.005,r*.022,18),{at:[0,r*1.3+i*r*.29,0],rot:[PI/2,0,0],c:'#7a1418'});for(const s of [0,1])K.add(cyl(r*.42,r*.42,r*.16,12),{at:[0,s?r*2.42:r*.06,0],c:'#1c1218'});K.light(0,r*1.3,0,r*7,'#ff7a4a',.2)});
/* a lantern that stands on the ground: paper in a square frame of wood */
const andon=(K,s,x,z,a=0,c=['#ffa83c','#fff0c0'])=>K.in({at:[x,0,z],rot:[0,a,0],s},K=>{const w='#2a1a20';K.add(block(.52,.05,.52),{c:w});K.add(block(.38,.60,.38),{at:[0,.05,0],c,as:'shine'});for(const i of [-1,1]){for(const j of [-1,1])K.add(block(.05,.72,.05),{at:[i*.20,0,j*.20],c:w});for(const y of [.05,.35,.64]){K.add(block(.42,.03,.03),{at:[0,y,i*.20],c:w});K.add(block(.03,.03,.42),{at:[i*.20,y,0],c:w})}}K.light(0,.4,0,2.6,'#ffb45a',.2)});
/* a cherry blossom, lying flat: five petals, each with its notch */
const bloom=(K,r,x,y,z,a=0,c=['#ff9fc0','#ffe6ef'])=>K.in({at:[x,y,z],rot:[-PI/2,0,a]},K=>{const n=70;K.add(plate(Array.from({length:n},(_,i)=>{const t=i/n*2*PI,u=(i/n*5%1)*2-1,q=r*(1-.60*Math.abs(u)**3.2-.16*Math.exp(-((u/.14)**2)));return [Math.cos(t)*q,Math.sin(t)*q]}),r*.10),{c});K.add(new T.CircleGeometry(r*.17,14),{at:[0,0,r*.09],c:'#e86a94'})});
const lolly=(K,R,h,r,x,z,c1,c2,lean=0)=>K.in({at:[x,0,z],rot:[lean,R()*.8-.4,(R()-.5)*.3]},K=>{K.add(cyl(r*.075,r*.075,h,7),{c:'#fff6ea'});K.in({at:[0,h+r*.8,0]},K=>{K.add(new T.CylinderGeometry(r,r,r*.26,26).rotateX(PI/2),{c:c1,as:'gloss'});for(const f of [-1,1]){const g=[],n=40;for(let i=0;i<n;i++){const p=t=>{const a=t*4.6*PI,q=r*(.06+.88*t);return [Math.cos(a)*q*f,Math.sin(a)*q]},w=r*.085,[x0,y0]=p(i/n),[x1,y1]=p((i+1)/n),l=Math.hypot(x1-x0,y1-y0)||1,nx=-(y1-y0)/l*w,ny=(x1-x0)/l*w,z=f*r*.136,q=[[x0-nx,y0-ny,z],[x1-nx,y1-ny,z],[x1+nx,y1+ny,z],[x0+nx,y0+ny,z]];if(f<0)q.reverse();g.push(...q[0],...q[1],...q[2],...q[0],...q[2],...q[3])}const u=new T.BufferGeometry();u.setAttribute('position',new T.Float32BufferAttribute(g,3));u.computeVertexNormals();K.add(u,{c:c2})}})});
/* a stick of sugar with stripes, along a path */
function cane(K,h,r,o,c=['#d8243c','#ff6a70']){K.in(o,K=>{const p=[],R=h*.2,n=22;for(let i=0;i<=n;i++){const l=i/n*(h*.8+PI*R);p.push(l<h*.8?[0,l,0]:[R-R*Math.cos((l-h*.8)/R),h*.8+R*Math.sin((l-h*.8)/R),0])}for(let i=0;i<n;i++)limb(K,p[i],p[i+1],r,r,{c:i%2?'#fff4ee':c,n:8,as:'gloss'});for(const q of [p[0],p[n]])K.add(ball(r,8),{at:q,c:'#fff4ee',as:'gloss'})})}
const gumdrop=(K,r,x,z,c,y=0)=>K.add(lathe([[0,0],[r*.95,0],[r,r*.16],[r*.9,r*.7],[r*.62,r*1.12],[r*.25,r*1.3],[0,r*1.32]],14),{at:[x,y,z],c,as:'gloss'});
function cupcake(K,R,s,o,c=['#e0608e','#ffc4da']){K.in({...o,s},K=>{const n=18,g=new T.CylinderGeometry(.40,.29,.36,n*2,1).translate(0,.18,0),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=Math.round(Math.atan2(p.getZ(i),p.getX(i))/(PI/n)),k=a%2?.93:1;p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}K.add(g,{c:['#7a3fb0','#c08cf0'],flat:1});for(let i=0;i<4;i++)K.add(new T.TorusGeometry(.30-i*.075,.125-i*.017,9,20).rotateX(PI/2),{at:[Math.sin(i*2)*.015,.42+i*.135,Math.cos(i*2)*.015],c,as:'gloss'});K.add(cone(.085,.16,9),{at:[0,.86,0],c:c[1],as:'gloss'});K.add(ball(.10,12),{at:[0,1.03,0],c:['#a80f24','#ff4a58'],as:'gloss'});limb(K,[0,1.12,0],[.07,1.28,.02],.012,.01,{c:'#5a7a2a',n:4})})}
/* a house of gingerbread with icing */
function gingerbread(K,R,s,o,c='#ffb8d4'){K.in({...o,s},K=>{const b=['#7a3d1c','#c57a3c'],ice='#fff8f4',W=1.1,D=.9,H=.62;K.add(block(W,H,D),{c:b,jit:.05});const g=new T.Shape();g.moveTo(-W/2,0);g.lineTo(W/2,0);g.lineTo(0,.56);g.closePath();K.add(new T.ExtrudeGeometry(g,{depth:D,bevelEnabled:false}).translate(0,0,-D/2),{at:[0,H,0],c:b});
 for(const f of [-1,1]){K.in({at:[f*.33,H+.29,0],rot:[0,0,-f*.794]},K=>{K.add(block(.90,.07,D+.22),{c:['#d06a96',c]});for(const x of [-.40,0])K.add(block(.06,.10,D+.23),{at:[x*f,-.012,0],c:ice})})}
 for(const f of [-1,1])for(const e of [-1,1])limb(K,[e*(W/2+.10),H-.05,f*(D/2+.11)],[0,H+.62,f*(D/2+.11)],.045,.045,{c:ice,n:8});
 K.add(block(.26,.40,.03),{at:[0,0,D/2],c:['#4a1f10','#7a3a1c']});K.add(new T.TorusGeometry(.13,.022,6,14,PI),{at:[0,.40,D/2+.02],c:ice});K.add(ball(.02,6),{at:[.08,.2,D/2+.03],c:'#ffd34d',as:'gloss'});for(const x of [-.36,.36]){K.add(block(.20,.20,.02),{at:[x,.26,D/2],c:['#ffb52e','#fff0a8'],as:'shine'});for(const [a,b,w,h] of [[0,-.012,.25,.03],[0,.20,.25,.03],[-.115,0,.03,.22],[.115,0,.03,.22],[0,0,.018,.22]])K.add(block(w,h,.04),{at:[x+a,.26+b,D/2],c:ice});K.light(x,.36,D/2+.1,.9,'#ffc04a',.2)}
 K.add(new T.CircleGeometry(.10,14),{at:[0,H+.23,D/2+.006],c:'#ffe48a',as:'shine'});K.add(block(.18,.42,.18),{at:[.30,H+.30,-.18],c:['#8a4a26','#c98048']});K.add(ball(.13,9).scale(1,.5,1),{at:[.30,H+.73,-.18],c:ice});for(const x of [-W/2,W/2])for(const z of [-D/2,D/2])K.add(cyl(.045,.045,H,8),{at:[x,0,z],c:ice});K.add(ball(.72,16).scale(1.15,.10,1),{c:['#e6d2dc','#ffffff']})})}
const balloon=(K,R,s,o,cs)=>K.in({...o,s},K=>{const n=12,P=[[.13,-.42],[.17,-.36],[.36,-.10],[.54,.20],[.60,.48],[.52,.74],[.30,.93],[0,1.0]];for(let i=0;i<n;i++)K.add(new T.LatheGeometry(P.map(p=>new T.Vector2(p[0],p[1])),2,i*2*PI/n,2*PI/n),{at:[0,1.05,0],c:cs[i%cs.length],as:'gloss'});for(let i=0;i<4;i++){const a=i*PI/2+.4;limb(K,[Math.cos(a)*.13,.64,Math.sin(a)*.13],[Math.cos(a)*.11,.30,Math.sin(a)*.11],.008,.008,{c:'#3a2618',n:4})}K.add(cyl(.15,.115,.2,10),{at:[0,.12,0],c:['#6a4222','#b98450']});K.add(ring(.15,.018,12),{at:[0,.32,0],rot:[PI/2,0,0],c:'#d9a860'});K.light(0,.62,0,1.3,'#ffc070',.4)});
/* an island that floats, with grass on it */
const isle=(K,R,r,o,f)=>K.in(o,K=>{const g=new T.IcosahedronGeometry(r,2),p=g.attributes.position,m=new Map();for(let i=0;i<p.count;i++){const y=p.getY(i),id=spotKey(p,i);if(!m.has(id))m.set(id,.9+R()*.24);const k=m.get(id);y>0?p.setXYZ(i,p.getX(i)*k,y*.16,p.getZ(i)*k):p.setXYZ(i,p.getX(i)*k*(1+y/r*.35),y*1.15*k,p.getZ(i)*k*(1+y/r*.35))}K.add(g,{c:['#3a2f5c','#a98a9a'],flat:1,jit:.09});K.add(ball(r*.93,18).scale(1.02,.17,1.02),{at:[0,r*.035,0],c:['#3f7a5a','#a6d98a']});f&&f(K)});
const pillar=(K,h,r,o,whole=1,c=['#a8703f','#f0cf98'])=>K.in(o,K=>{K.add(block(r*3,r*.6,r*3),{c});K.add(cyl(r*1.25,r*1.35,r*.45,14),{at:[0,r*.6,0],c});K.add(cyl(r*.86,r,h,12),{at:[0,r*1.0,0],c,flat:1});if(whole){K.add(cyl(r*1.4,r*.9,r*.9,12),{at:[0,h+r*.9,0],c,flat:1});K.add(block(r*3.1,r*.5,r*3.1),{at:[0,h+r*1.75,0],c})}else K.add(stone(r*.92,()=>.4,1,.5),{at:[0,h+r*.95,0],c,flat:1})});
const jar=(K,h,o,c)=>K.in({...o,s:h},K=>{K.add(lathe([[0,0],[.16,0],[.18,.04],[.31,.3],[.33,.48],[.26,.68],[.12,.8],[.11,.9],[.17,.96],[.17,1],[.11,1],[.09,.9]],18),{c});for(const y of [.36,.44,.60])K.add(ring(y===.60?.295:.327,.012,22),{at:[0,y,0],rot:[PI/2,0,0],c:'#f2d08a'});for(const s of [-1,1])K.add(new T.TorusGeometry(.13,.024,6,12,PI),{at:[s*.17,.78,0],rot:[0,0,-s*PI/2],c})});
const cactus=(K,R,h,x,z)=>K.in({at:[x,0,z],rot:[0,R()*6,0]},K=>{const c=['#1f5a3c','#7cc06a'],rod=(a,b,r)=>{limb(K,a,b,r,r*.96,{c,n:9,flat:1});K.add(ball(r*.97,9),{at:b,c:c[1]})};rod([0,0,0],[0,h,0],h*.13);for(const s of [-1,1]){const y=h*(s>0?.38:.5),q=h*.32*s;rod([0,y,0],[q,y+h*.04,0],h*.075);rod([q,y+h*.04,0],[q,y+h*(s>0?.38:.28),0],h*.075)}for(let i=0;i<5;i++){const a=i*1.257;K.add(ball(h*.05,7).scale(1,.5,1),{at:[Math.cos(a)*h*.055,h*1.13,Math.sin(a)*h*.055],c:'#ff5f9a'})}K.add(ball(h*.035,7),{at:[0,h*1.15,0],c:'#ffe27a'})});
const palm=(K,R,h,x,z)=>K.in({at:[x,0,z],rot:[0,R()*6,0]},K=>{let p=[0,0,0];const n=7,l=.18+R()*.12;for(let i=0;i<n;i++){const t=(i+1)/n,q=[h*l*t*t,h*t,0];limb(K,p,q,h*.035*(1.35-t*.5),h*.030*(1.3-t*.5),{c:['#4a2c22','#8a5a3c'],n:7});p=q}for(let i=0;i<9;i++)K.add(blade(h*.52,h*.12,h*.16,.98,6),{at:p,rot:[0,i*.7+R()*.3,(R()-.6)*.5],c:['#1f4f3a','#5f9a54']});for(let i=0;i<3;i++)K.add(ball(h*.035,7),{at:[p[0]+Math.cos(i*2.1)*h*.04,p[1]-h*.04,Math.sin(i*2.1)*h*.04],c:'#7a4a24'})});
/* a cat of black stone and gold, sitting */
const catStatue=(K,s,o)=>K.in({...o,s},K=>{const c=['#0d0a18','#3a3358'],g='#ffce5a';K.add(block(.62,.12,.84),{c:['#8a5a24',g],as:'gloss'});K.in({at:[0,.12,0]},K=>{K.add(ball(.26,14).scale(1,1.05,1.12),{at:[0,.25,-.12],c,as:'gloss'});K.add(lathe([[.22,0],[.21,.2],[.15,.48],[.10,.62],[0,.66]],14),{at:[0,.12,.02],rot:[.12,0,0],c,as:'gloss'});for(const x of [-.09,.09]){limb(K,[x,.42,.17],[x,.03,.26],.055,.045,{c,n:8,as:'gloss'});K.add(ball(.06,8).scale(1,.6,1.4),{at:[x,.03,.30],c:c[1],as:'gloss'})}K.add(ball(.15,14).scale(1,.95,1.02),{at:[0,.86,.10],c,as:'gloss'});K.add(ball(.07,9).scale(1,.75,1.1),{at:[0,.82,.23],c:c[1],as:'gloss'});for(const x of [-.085,.085]){K.add(cone(.062,.17,5),{at:[x,.95,.07],rot:[0,0,-x*2.2],c,as:'gloss'});K.add(ball(.022,7),{at:[x*.75,.885,.225],c:'#7dffb0',as:'shine'})}K.add(ring(.125,.03,18),{at:[0,.70,.085],rot:[PI/2-.12,0,0],c:g,as:'gloss'});K.add(ball(.035,8),{at:[0,.67,.215],c:'#2fd0c0',as:'shine'});let p=[.1,.06,-.34];for(let i=0;i<7;i++){const a=i*.42,q=[.1+.24*Math.sin(a),.06,-.34+.24*(1-Math.cos(a))];limb(K,p,q,.045,.042,{c,n:6,as:'gloss'});p=q}})});
/* the face of a clock, glowing: in the plane x y */
function dialFace(K,r,o,h=2,m=10,c=['#ffcf7a','#fff4cf']){K.in(o,K=>{K.add(new T.CircleGeometry(r,40),{c,as:'shine'});K.add(new T.TorusGeometry(r*1.04,r*.07,8,40),{c:['#8a5a24','#ffdf96'],as:'gloss'});for(let i=0;i<12;i++){const a=i*PI/6;K.add(block(r*(i%3?.035:.06),r*(i%3?.12:.2),r*.02),{at:[Math.sin(a)*r*.9,Math.cos(a)*r*.9,r*.015],rot:[0,0,-a+PI],c:'#3a1f16'})}for(const [a,l,w] of [[(h+m/60)*PI/6,.5,.055],[m*PI/30,.78,.036]])K.add(plate([[-w*r,-r*.12],[w*r,-r*.12],[w*r*.5,l*r],[0,(l+.08)*r],[-w*r*.5,l*r]],r*.02),{at:[0,0,r*.03],rot:[0,0,-a],c:'#1d0f14'});K.add(new T.CylinderGeometry(r*.07,r*.07,r*.05,14).rotateX(PI/2),{at:[0,0,r*.04],c:'#e0a24a',as:'gloss'})})}
const BRASS=['#7a4c1c','#ffdc8c'],COPPER=['#5a2a1c','#e08a5c'],STEEL=['#3a4256','#aab8cc'];
const pipe=(K,p,r,c=COPPER)=>{for(let i=1;i<p.length;i++){limb(K,p[i-1],p[i],r,r,{c,n:10,as:'gloss'});if(i<p.length-1)K.add(ball(r*1.22,10),{at:p[i],c,as:'gloss'})}for(const q of [p[0],p[p.length-1]])K.add(ball(r*1.3,10),{at:q,c:BRASS,as:'gloss'})};

/* ------------------------------------------------------------------ what stands around the table in each place. small: things for the free spots
   between the seats, most important first. far: the ring behind everything, seen when the view is tilted */
/* A biscuit courtyard, sugar paths, and a village facing the cake palace.
   Canvas coordinates below are world metres, with the table at (0,0). */
const sweetHouses=[
 [-9.6,-14.2,4.5,.43,'#ec7194'],[11,-12,3.7,-.55,'#72d6c6'],
 [-17,-8,5.4,1.1,'#f3a549'],[19,-17,5,-.78,'#cd99ec'],
 [-14,9,3.4,2.15,'#9b85d4'],[16,7,4.1,-2.1,'#ec7995'],
 [-12,-24,3,.32,'#89d2c3'],[9,-23,4,-.33,'#f2ab60'],
 [-22,18,5,2.32,'#77c8e9'],[22,21,5,-2.1,'#e38ecf']
];
const sweetHedges=[
 [-6.9,-9.8,1.9],[7.8,-8.6,1.4],[-10,1,1.2],[10,-2,1.8],
 [-7,8.8,1.15],[7.1,8,1.45],[-9.5,15,1.65],[11,17,1.6],
 [-4.5,-19,1.44],[5.4,-18,1.25],[-18,1,2.1],[17,-4,1.9]
];
const candyColors=['#f66488','#ffe49a','#87dddb','#bba0f4','#fff1da'];
function sugarscape(plaza){
 const size=plaza?(low?1024:2048):768,side=plaza?72:36;
 const k=cv(size,size),x=k.getContext('2d'),R=dice(plaza?535:752);
 x.translate(size/2,size/2);x.scale(size/side,size/side);x.lineCap='round';
 function dot(a,b,r,c,h=r){
  x.fillStyle=c;x.beginPath();x.ellipse(a,b,r,h,0,0,PI*2);x.fill()
 }
 function shade(a,b,r,c){
  const g=x.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');
  dot(a,b,r,g)
 }
 function dust(n,extent){
  for(let i=0;i<n;i++){
   const a=(R()-.5)*extent,b=(R()-.5)*extent;
   dot(a,b,.012+.046*R(),i%2?'#fff2d236':'#63213221')
  }
 }
 if(!plaza){
  x.fillStyle='#d5819e';x.fillRect(-18,-18,36,36);
  for(let i=0;i<48;i++){
   const a=36*R()-18,b=36*R()-18,r=2+7*R(),c=['#ffe2bcbc','#b793dcad','#ffadc6d0','#bf548376'][i%4];
   for(const u of [-36,0,36])for(const v of [-36,0,36])
    if(Math.abs(a+u)<18+r&&Math.abs(b+v)<18+r)shade(a+u,b+v,r,c)
  }
  dust(4800,36);
  for(let i=0;i<780;i++){
   const a=35.6*R()-17.8,b=35.6*R()-17.8;
   if(i%4===0){dot(a,b,.07,'#fff4d0');continue}
   x.save();x.translate(a,b);x.rotate(PI*R());x.lineWidth=.08;
   for(const d of [.047,0]){x.strokeStyle=d?'#8d405e70':candyColors[i%5];x.beginPath();x.moveTo(-.1,d);x.lineTo(.1,d);x.stroke()}
   x.restore()
  }
  return k
 }
 // Winding paths edged in caramel with an inset dashed line of icing.
 for(const [a,b,c,d,e,f] of [[-9,-14,8,-16,0,-29],[8,12,-8,16,2,31],[-13,-6,-17,10,-31,2],[10,6,21,-9,32,-3]]){
  x.beginPath();x.moveTo(0,0);x.bezierCurveTo(a,b,c,d,e,f);
  for(const [w,col] of [[4.1,'#ad536f'],[3.82,'#ffefcc'],[3.36,'#dc9068'],[3.05,'#ffcb89'],[2.61,'#ffdfa7']]){
   x.setLineDash(w===2.61?[.16,1.52]:[]);x.lineWidth=w;x.strokeStyle=col;x.stroke()
  }
  x.setLineDash([]);
  for(let i=1;i<25;i++){
   const t=i/25,v=1-t,px=t*(3*v*v*a+3*t*v*c+t*t*e),pz=t*(3*v*v*b+3*t*v*d+t*t*f);
   if(Math.hypot(px,pz)<10.3||i%3!==0)continue;
   x.save();x.translate(px,pz);x.rotate(i*1.4);
   x.beginPath();for(let j=0;j<10;j++){const r=j%2?.20:.41;x.lineTo(Math.cos(j*PI/5)*r,Math.sin(j*PI/5)*r)}
   x.closePath();x.fillStyle='#e99250';x.fill();x.strokeStyle='#fff4d4';x.lineWidth=.06;x.stroke();x.restore()
  }
 }
 for(const [a,b,r] of [...sweetHouses,...sweetHedges,[0,-28,8]]){
  shade(a+r*.19,b+.18,r*1.3,'#66204dc4');shade(a,b,r*.82,'#501533c7')
 }
 for(let j=0;j<2;j++)for(let i=0;i<52;i++){
  const t=i*PI/26,a=9.24*Math.cos(t),b=9.24*Math.sin(t);
  dot(a,b+(j?0:.17),.76,j?'#ffeed4':'#a3475c')
 }
 for(const [r,c] of [[9.54,'#ad4d4b'],[9.4,'#e8964a'],[9.24,'#ffce72'],[8.98,'#964142'],[8.82,'#ffdf92'],[8.68,'#78384a']])dot(0,0,r,c);
 x.save();x.beginPath();x.arc(0,0,8.56,0,PI*2);x.clip();x.rotate(PI/4);
 for(let i=-7;i<7;i++)for(let j=-7;j<7;j++){
  const a=i*1.32,b=j*1.32,q=(i+j)%2;
  for(const [y,c] of [[.045,'#582039'],[0,q?'#df966e':'#ac6060'],[.066,q?'#bf7356':'#934b50']]){
   x.fillStyle=c;x.beginPath();if(x.roundRect)x.roundRect(a+.019,b+.016+y,1.28,1.22,.13);else x.rect(a+.019,b+.016+y,1.28,1.22);x.fill()
  }
  dot(a+.66,b+.66,.071,'#59223c50');dot(a+.66,b+.69,.035,'#ffd29066')
 }
 shade(0,0,9,'#50183885');dust(2900,18);x.restore();
 for(let i=0;i<104;i++){
  const t=PI*i/52,c=Math.cos(t),s=Math.sin(t);
  if(i%2===0)dot(9.58*c,9.58*s,.14,candyColors[(i/2)%5]);
  dot(9.13*c,9.13*s,.082,'#fff1bf');
 }
 // Fade the ends of the paths into the surrounding sugar.
 x.globalCompositeOperation='destination-in';const f=x.createRadialGradient(0,0,24,0,0,35);
 f.addColorStop(0,'white');f.addColorStop(1,'#ffffff00');x.fillStyle=f;x.fillRect(-36,-36,72,72);
 return k
}
function sweetVillage(K,R){
 // Keep tall scenery in separate batches so the camera can pass behind it.
 function landmark(x,z,r,h,build){
  const part=kit();build(part);const g=part.done();
  g.userData.bounds={x,z,r,h};for(const lamp of g.userData.lights)lamp.mount=g;
  K.sections.push(g)
 }
 const cream='#fff0ce',gold='#ffc149',mint=['#28859c','#8cf3df'],jam=['#ae1e59','#ff7ba3'];
 function bakery(K){
  // Gateau tiers, piped frosting, glazed berries and illuminated windows.
  function tier(y,r,h,trim,n){
   K.add(cyl(r,r,h,32),{at:[0,y,0],c:['#bf624d','#ffe6a2']});
   for(const [a,b,c] of [[0,.22,cream],[.27,.14,trim],[.78,.13,trim],[.88,.19,cream]])
    K.add(cyl(r+.07,r+.07,b*h,32),{at:[0,y+a*h,0],c});
   for(let i=0;i<n;i++){
    const t=i*2*PI/n,x=Math.sin(t),z=Math.cos(t);
    K.add(ball(.86,9).scale(1,.52,.6),{at:[x*r,y+h*.9,z*r],rot:[0,t,0],c:cream});
    K.add(ball(.3,7),{at:[x*r,y+h*1.1,z*r],c:i%2?jam:gold,as:'gloss'});
    if(i%2===1)K.in({at:[x*r,y+.39*h,z*r],rot:[0,t,0]},K=>{
     K.add(block(.63,.8,.11),{c:'#864054'});
     K.add(block(.42,.66,.16),{at:[0,.06,0],c:'#ffef9b',as:'shine'});
     K.add(block(.065,.74,.19),{c:'#a35742'})
    })
   }
  }
  tier(0,5.6,3.3,'#dd516f',24);tier(3.5,3.4,3.2,'#bc5c99',16);
  for(const [x,z,h,r,roof] of [[-5,2,5.4,1.22,mint],[5,2,5.4,1.22,mint],[-3,-1,7.4,1,jam],[3,-1,7.4,1,jam],[0,0,8.35,1.52,jam]]){
   K.in({at:[x,0,z]},K=>{
    K.add(cyl(.9*r,r,h,18),{c:['#f19171','#fff3bf']});
    for(const y of [h*.58,h-.43,h])K.add(cyl(1.09*r,1.1*r,.22,18),{at:[0,y,0],c:y===h?gold:cream});
    K.add(cone(1.36*r,r*2.26,18),{at:[0,h+.2,0],c:roof,as:'gloss'});
    for(let j=0;j<3;j++)K.add(ring((1.36-j*.39)*r-.181,.083,16),{at:[0,h+.51+j*.65*r,0],rot:[PI/2,0,0],c:cream});
    K.add(starry(x?.44:.81,.16),{at:[0,h+r*2.26+.48,0],c:gold,as:'gloss'});
    K.add(ball(.26,9).scale(1,1.8,.5),{at:[0,h-.96,r*.92],c:'#fff9ae',as:'shine'});
    K.light(0,h-.96,r,1.8,'#ffeaae',.05)
   })
  }
  K.add(block(1.78,1.91,.32),{at:[0,0,5.66],c:['#481633','#992c51']});
  K.add(new T.CircleGeometry(.89,22),{at:[0,1.9,5.81],c:'#992c51'});
  K.add(new T.TorusGeometry(.9,.124,7,18,PI),{at:[0,1.9,5.86],c:cream});
  for(const s of [-1,1])K.add(cyl(.123,.123,1.9),{at:[s*.9,0,5.86],c:cream});
  K.add(starry(.42,.12),{at:[0,1.62,5.91],c:gold,as:'shine'})
 }
 landmark(0,-32.7,6.4,13,p=>p.in({at:[0,0,-32.7]},bakery));
 for(const [x,z,s,yaw,col] of sweetHouses){
  landmark(x,z-4.7,.74*s,1.45*s,K=>{
   gingerbread(K,R,s,{at:[x,0,z-4.7],rot:[0,yaw,0]},col);
  // A little row of coloured sweets on each ridge.
  K.in({at:[x,0,z-4.7],s,rot:[0,yaw,0]},K=>{
   for(let j=-3;j<=3;j++)K.add(ball(.074,7),{at:[0,1.29,j*.16],c:candyColors[(j+3)%5],as:'gloss'});
   for(const f of [-1,1])for(let j=-2;j<=2;j++)
    K.add(ball(.125,7).scale(.85,.68,1),{at:[.66*f,.60,.21*j],c:cream});
  })
  })
 }
 for(const [i,[x,z,s]] of sweetHedges.entries()){
  K.in({at:[x,0,z-4.7],s,rot:[0,Math.atan2(-x,-z),0]},K=>{
   if(i%3===0)lolly(K,R,1.32,.57,0,0,'#f43869',cream);
   else if(i%3===1)cane(K,2.12,.112,{at:[-.12,0,0],rot:[0,.12,.25]});
   else cupcake(K,R,1.47,{at:[0,0,0]},mint);
   for(let j=0;j<5;j++){
    const a=j*2.4;gumdrop(K,.24+R()*.31,.88*Math.sin(a),.78*Math.cos(a),['#ab5178',candyColors[(j+i)%5]])
   }
  })
 }
 // The low strings of lights leave the central path and the cards visible.
 for(const side of [-1,1]){
  const poles=[[4.8,10,1.25],[7.9,3.6,1.72],[9.6,-3.6,2.35],[5.5,-11.8,2.72],[4.1,-19.3,3.15]];
  let last;
  for(const [a,b,y] of poles){
   const p=[a*side,y,b-4.7];
   K.add(cyl(.07,.12,y,8),{at:[p[0],0,p[2]],c:'#96464b'});
   K.add(ball(.26,9),{at:p,c:'#ffeb8b',as:'shine'});K.light(...p,1.45,'#ffbf45',.12);
   if(last){
    let prev=last;
    for(let i=1;i<=10;i++){
     const t=i/10,q=last.map((v,j)=>lerp(v,p[j],t));q[1]-=.55*Math.sin(PI*t);
     limb(K,prev,q,.022,.022,{c:'#9d4a5d',n:4});
     if(i%2)K.add(ball(.099,6),{at:q,c:i%4===1?'#fff4ab':'#ff92ae',as:'shine'});
     prev=q
    }
   }
   last=p
  }
 }
 // Soft distant clustered hills, with a valley behind the palace.
 for(let j=0;j<31;j++){
  const a=j*2.4,u=38+R()*20,r=4.2+R()*7.2,h=(.57+R()*.86)*(Math.cos(a)<-.86?.52:1);
  const x=u*Math.sin(a),z=u*Math.cos(a)-5;
  landmark(x,z,r,r*h*1.1+1,p=>p.in({at:[x,-.42,z]},K=>{
   K.add(ball(r,16).scale(1,h,1),{c:['#a04483',['#fcbada','#f8d698','#a9e3de','#bea0f4'][j%4]]});
   K.add(ball(r*.71,14).scale(1,h*.55,1),{at:[0,r*h*.64,0],c:['#e99ec2','#fff2da']});
   if(j%3===1)K.add(ball(.85,10),{at:[0,r*h*1.05,0],c:jam,as:'gloss'})
  }))
 }
}

const SMALL={
 atelier:[(K,R)=>{wax(K,R,.78,.17,-.15,-.35);wax(K,R,.52,.2,.36,-.05);wax(K,R,.32,.15,-.32,.22);K.in({at:[.1,0,.55],rot:[0,.5,0]},K=>tome(K,R,.9,.17,.62,'#7a2348',0,0))},
  (K,R)=>K.in({rot:[0,-.32,0]},K=>openBook(K,R)),
  (K,R)=>{K.in({at:[-.34,0,-.2]},K=>flask(K,R,0,'#b03ce0','#e6b0ff',1.15));K.in({at:[.36,0,-.32]},K=>flask(K,R,1,'#1fb89a','#b4ffe8',1.2));K.in({at:[.12,0,.38]},K=>flask(K,R,2,'#f0692a','#ffd0a0',1.05))},
  (K,R)=>{tome(K,R,1,.2,.72,'#28536e',0,.2);tome(K,R,.92,.17,.66,'#7a2348',.2,-.25);tome(K,R,.8,.16,.58,'#4d6a2e',.37,.4);K.in({at:[0,.53,0]},K=>wax(K,R,.36,.14))},
  (K,R)=>{for(let i=0;i<4;i++)K.in({at:[-.1+R()*.2,.09,-.4+i*.24],rot:[0,.5+R()*.4,PI/2]},K=>{K.add(cyl(.085,.085,1.05,10).translate(0,-.52,0),{c:'#f0dcae'});K.add(cyl(.09,.09,.09,10).translate(0,-.05,0),{c:'#b8324a'})});wax(K,R,.42,.16,.55,.35)},
  (K,R)=>{K.in({at:[0,0,0]},K=>flask(K,R,2,'#3f7fe0','#cfe4ff',1.3));wax(K,R,.6,.17,-.55,.2);wax(K,R,.3,.15,.5,.4)}],
 forest:[(K,R)=>{cap(K,R,.05,-.05,.62,.50,['#ff4fa8','#ffc0e6'],1);cap(K,R,.66,.36,.36,.27,['#ff6fbf','#ffd6ee'],1);fernBush(K,R,7,.7,['#1f5a3a','#5fae5a'],-.42,-.45)},
  (K,R)=>{cap(K,R,-.1,-.05,.60,.50,['#c81f2c','#ff6a4a']);cap(K,R,.55,.36,.38,.27,['#d22c30','#ff7a52']);K.add(stone(.30,R),{at:[.50,.05,-.45],c:['#3b4a48','#7d9184'],flat:1})},
  (K,R)=>{cap(K,R,0,-.05,.80,.44,['#22d0d8','#c4fff4'],1);cap(K,R,-.52,.36,.46,.26,['#2fe0b8','#d0fff0'],1);fernBush(K,R,6,.55,['#1c5040','#54a068'],.34,-.40)},
  (K,R)=>{K.add(cyl(.52,.66,.42,13),{c:['#3a271e','#6d4c34'],jit:.1});for(let i=0;i<4;i++)K.add(cyl(.5-i*.12,.5-i*.12,.012,18),{at:[0,.42+i*.006,0],c:i%2?'#c3986a':'#d9b17a'});for(let i=0;i<5;i++){const a=i*1.26+.3;limb(K,[Math.cos(a)*.5,.14,Math.sin(a)*.5],[Math.cos(a)*.98,-.02,Math.sin(a)*.98],.14,.05,{c:['#33231b','#5c4030']})}cap(K,R,.42,.42,.40,.17,['#ffb03a','#fff0b0'],1)},
  (K,R)=>{fernBush(K,R,11,1.05,['#1d5a3e','#74c060']);fernBush(K,R,7,.6,['#2f7a48','#9ade78'])},
  (K,R)=>{for(let i=0;i<2;i++)K.add(stone(.46-i*.14,R),{at:[i*.62-.25,.08,i*.16],c:['#37463f','#83987f'],flat:1});cap(K,R,.12,.52,.34,.22,['#9a6bff','#e0d0ff'],1);fernBush(K,R,6,.55,['#1f5a3a','#5fae5a'],-.42,.40)}],
 tower:[(K,R)=>{K.add(cyl(.34,.42,.12,18),{c:'#8a6426',as:'gloss'});K.add(cyl(.05,.05,.4,9),{at:[0,.1,0],c:'#e0a24a',as:'gloss'});K.spin=[0,.95,0]},
  (K,R)=>{for(let i=0;i<3;i++){const a=i*2.094;limb(K,[0,.75,0],[Math.cos(a)*.5,0,Math.sin(a)*.5],.04,.03,{c:['#7a4a2a','#a8703f']})}K.in({at:[0,.8,0],rot:[0,.7,0]},K=>K.in({rot:[0,0,1.02]},K=>{K.add(cyl(.17,.17,.62,16).translate(0,-.1,0),{c:['#c8872f','#ffd98a'],as:'gloss'});K.add(cyl(.12,.12,.5,16).translate(0,-.55,0),{c:['#7a4a1c','#c8872f'],as:'gloss'});K.add(cyl(.205,.205,.06,16),{at:[0,.5,0],c:'#ffe6a0',as:'gloss'});K.add(cyl(.165,.165,.01,16),{at:[0,.562,0],c:'#a8c8ff',as:'shine'});K.add(cyl(.14,.14,.05,16),{at:[0,-.08,0],c:'#ffe6a0',as:'gloss'})}))},
  (K,R)=>{K.add(lathe([[0,0],[.4,0],[.4,.07],[.24,.14],[.2,.3],[.28,.36],[0,.36]],18),{c:['#5a3a8a','#c9a2ff'],as:'gloss'});K.add(ball(.44,24),{at:[0,.72,0],c:['#3b56d8','#c8f0ff'],as:'gloss'});for(let i=0;i<9;i++){const a=R()*6.3,u=R()*2-1,r=.45;K.add(new T.OctahedronGeometry(.022+R()*.02),{at:[Math.cos(a)*r*Math.sqrt(1-u*u),.72+u*r,Math.sin(a)*r*Math.sqrt(1-u*u)],c:'#ffffff',as:'shine'})}K.light(0,.74,0,2.7,'#7fa8ff',.12)},
  (K,R)=>{tome(K,R,1,.2,.72,'#28306e',0,-.2);tome(K,R,.86,.17,.62,'#5a2a7a',.2,.25);K.in({at:[0,.37,0],rot:[0,.2,0]},K=>{K.add(ring(.26,.02),{at:[0,.3,0],c:'#ffd98a',as:'gloss'});K.add(ball(.15,14),{at:[0,.3,0],c:['#e0903a','#ffe0a0'],as:'gloss'})})},
  (K,R)=>cluster(K,R,6,.95,['#4a3fb8','#8f8aff','#e6e4ff'],'#8a86ff'),
  (K,R)=>{for(let i=0;i<3;i++)K.in({at:[(i-1)*.46,0,(i%2)*.36],rot:[0,i,0]},K=>{K.add(cyl(.1,.14,.36+i*.14,9),{c:['#3a3f7a','#8a90d0']});K.add(new T.OctahedronGeometry(.13),{at:[0,.62+i*.14,0],c:'#fff2b8',as:'shine'});K.light(0,.62+i*.14,0,1.7,'#ffd98a',.3)})}],
 grave:[(K,R)=>{pumpkin(K,R,.52,0,0,1,.35);pumpkin(K,R,.3,.62,.42,1,-.2);pumpkin(K,R,.24,-.52,.5,0)},
  (K,R)=>{pumpkin(K,R,.46,.1,.1,1,-.45);K.in({at:[-.55,0,.3],rot:[0,.4,0]},K=>wax(K,R,.4,.15));K.in({at:[-.35,0,-.35]},K=>wax(K,R,.62,.15))},
  (K,R)=>{tomb(K,R,1.15,0,-.1,.25);K.in({at:[.52,0,.42]},K=>wax(K,R,.36,.14))},
  (K,R)=>{tomb(K,R,.95,-.2,-.1,-.3);pumpkin(K,R,.28,.5,.35,1,-.3)},
  (K,R)=>K.in({rot:[-.55,0,.05]},K=>{K.add(cyl(.05,.06,1.15,7),{c:'#2a2438'});K.in({at:[0,1.05,0]},K=>{K.add(cyl(.17,.12,.3,6),{c:'#ffd070',as:'shine'});for(let i=0;i<6;i++){const a=i*PI/3;limb(K,[Math.cos(a)*.13,0,Math.sin(a)*.13],[Math.cos(a)*.18,.32,Math.sin(a)*.18],.016,.016,{c:'#1d1826',n:4})}K.add(cone(.25,.2,6),{at:[0,.3,0],c:'#2a2438'});K.light(0,.16,0,3.4,'#ffa63a',.35)})}),
  (K,R)=>{for(let i=0;i<4;i++)wax(K,R,.24+R()*.44,.13+R()*.05,(i%2-.5)*.62+R()*.1,((i/2|0)-.5)*.6)}],
 lava:[(K,R)=>{cluster(K,R,5,1.15,['#6a1c14','#e0541e','#ffd890'],'#ff5a1e')},
  (K,R)=>{for(let i=0;i<4;i++)K.add(cyl(.27,.29,.2+R()*.55,6),{at:[(i%2)*.5-.25+(i>1)*.24,0,(i/2|0)*.44-.2],rot:[0,.2,0],c:['#7a2a14','#5a4650'],flat:1});K.light(0,.05,.3,2.6,'#ff5a1e',.3)},
  (K,R)=>{K.add(cyl(.46,.54,.20,6),{c:['#33222c','#66525c'],flat:1});K.add(cyl(.32,.38,.16,6),{at:[0,.20,0],rot:[0,.5,0],c:['#33222c','#66525c'],flat:1});K.add(new T.OctahedronGeometry(.32).scale(.82,1.35,.82),{at:[0,.86,0],rot:[-.2,.4,0],c:['#ff5a1e','#ffe08a'],as:'shine'});K.light(0,.86,0,3.4,'#ff6a1e',.25)},
  (K,R)=>{for(const [x,z,h,q] of [[-.30,-.10,.62,.32],[.32,.02,.38,.32],[.02,.46,.22,.32]])K.add(cyl(q*.95,q,h,6),{at:[x,0,z],rot:[0,.26,0],c:['#7a2a14','#5a4650'],flat:1});K.light(0,.05,.1,2.4,'#ff4a14',.3)},
  (K,R)=>cluster(K,R,4,.90,['#6a1c14','#e0541e','#ffd890'],'#ff6a1e'),
  (K,R)=>{for(let i=0;i<3;i++)K.add(cyl(.3,.33,.25+i*.24,6),{at:[(i-1)*.5,0,(i%2)*.3],c:['#7a2a14','#54424c'],flat:1,jit:.06})}],
 ice:[(K,R)=>{K.add(ball(.5,16),{at:[0,.38,0],c:['#a8cce6','#ffffff']});K.add(ball(.34,16),{at:[0,1.0,.02],c:['#c4def0','#ffffff']});hat(K,{at:[0,1.24,-.02],rot:[-.16,0,.12],s:.92});for(const s of [-1,1]){K.add(ball(.035,7),{at:[s*.12,1.12,.3],c:'#1a1426'});limb(K,[s*.4,.55,.05],[s*.86,.86,.18],.03,.018,{c:'#5a3c2a',n:5});limb(K,[s*.72,.76,.14],[s*.84,.7,.3],.018,.012,{c:'#5a3c2a',n:5})}K.add(cone(.05,.3,8),{at:[0,1.02,.32],rot:[1.45,0,0],c:['#ff7a1e','#ffb05a']});for(let i=0;i<3;i++)K.add(ball(.04,7),{at:[0,.36+i*.15,.49-Math.abs(i-1)*.03],c:'#1a1426'})},
  (K,R)=>cluster(K,R,7,1.1,['#2f8fd0','#8fe0ff','#ffffff'],'#5fd0ff'),
  (K,R)=>{pine(K,R,1.5,-.1,-.1);pine(K,R,1,.55,.35)},
  (K,R)=>{cluster(K,R,5,.8,['#4a7ae0','#a8c8ff','#ffffff'],'#7fa8ff');K.add(ball(.6,14).scale(1.2,.24,.9),{at:[.3,0,.4],c:['#a4c8e2','#ffffff']})},
  (K,R)=>{K.add(ball(.62,20).scale(1.35,.34,1),{at:[0,0,.05],c:['#9cc4e0','#ffffff']});pine(K,R,.9,.05,-.05)},
  (K,R)=>{K.add(lathe([[.3,0],[.3,.1],[.2,.16],[.12,.5],[.17,.54],[.17,.6],[0,.6]],8),{c:['#7fb4d8','#e8fbff'],as:'gloss',flat:1});K.add(new T.OctahedronGeometry(.24),{at:[0,.92,0],c:['#7fe0ff','#ffffff'],as:'shine'});K.light(0,.92,0,3,'#7fe0ff',.2)}],
 sea:[(K,R)=>anchor(K,1.02,{at:[0,.06,.05],rot:[.05,.42,0]}),
  (K,R)=>K.in({rot:[0,-.35,0]},K=>{K.add(block(1.06,.44,.66),{c:['#4a2a1c','#8a5430'],jit:.06});K.in({at:[0,.44,-.33],rot:[-1.0,0,0]},K=>{K.add(new T.CylinderGeometry(.33,.33,1.06,14,1,false,0,PI).rotateZ(PI/2).rotateX(-PI/2).translate(0,0,.33),{c:['#5c3420','#a0683c']})});for(const s of [-.4,.4])K.add(block(.07,.46,.69),{at:[s,0,0],c:'#e6b755',as:'gloss'});for(let i=0;i<11;i++)K.add(cyl(.115,.115,.03,14),{at:[-.36+(i%4)*.24+(R()-.5)*.06,.41+(i>7)*.05,-.17+(i/4|0)*.17],rot:[(R()-.5)*.5,0,(R()-.5)*.5],c:['#e0a028','#ffe48a'],as:'gloss'});K.add(new T.OctahedronGeometry(.1),{at:[.2,.58,.1],c:'#ff4f7a',as:'shine'});K.add(new T.OctahedronGeometry(.08),{at:[-.22,.57,-.05],c:'#5fffd0',as:'shine'});K.light(0,.6,0,2.4,'#ffd060',.15)}),
  (K,R)=>{for(let i=0;i<7;i++)K.add(blade(.95+R()*.5,.16,.55+R()*.3,.62,8),{at:[0,0,0],rot:[0,i*.9+R()*.4,0],c:['#17614c','#6fd08a']});K.add(stone(.30,R,2,.10),{at:[.42,.08,.36],c:['#4f7f86','#b4d4cc']})},
  (K,R)=>helm(K,1.0,{at:[0,.10,0],rot:[.12,0,.06]}),
  (K,R)=>{K.in({rot:[0,.4,1.18],at:[-.4,.28,0]},K=>{K.add(cyl(.27,.3,1.25,14),{c:['#6f9a94','#cfe6d8'],flat:1});K.add(cyl(.36,.36,.12,14),{at:[0,1.25,0],c:'#cfe6d8'})});K.add(stone(.24,R,2,.10),{at:[.46,.06,.45],c:['#4f7f86','#b4d4cc']})},
  (K,R)=>K.in({at:[0,.24,.42],rot:[0,.45,0]},K=>{K.add(lathe([[0,0],[.20,0],[.235,.04],[.235,.56],[.20,.70],[.085,.84],[.08,1.02],[.105,1.03],[.105,1.08],[.07,1.08]],26).rotateX(-PI/2),{c:['#2f8f84','#a8efdc'],as:'gloss'});K.add(cyl(.242,.242,.34,26).rotateX(-PI/2),{at:[0,0,-.13],c:'#f6e6bc'});K.add(cyl(.247,.247,.07,26).rotateX(-PI/2),{at:[0,0,-.27],c:'#c8303c'});K.add(cyl(.075,.085,.12,14).rotateX(-PI/2),{at:[0,0,-1.05],c:['#8a5a34','#c08a55']})})],
 sakura:[(K,R)=>{toro(K,R,1.34,-.05,-.10,.3);K.add(cyl(.26,.29,.07,9).scale(1.25,1,.9),{at:[.52,0,.36],c:['#55516c','#9d98b2'],flat:1})},
  (K,R)=>{K.in({at:[0,.40,0],rot:[.66,.55,0]},K=>{const n=24;for(let i=0;i<n;i++)K.add(new T.LatheGeometry([[.78,.04],[.60,.14],[.34,.25],[0,.34]].map(p=>new T.Vector2(...p)),1,i*2*PI/n,2*PI/n),{c:i%2?['#a81f30','#ff5a5a']:['#8f1526','#f0444c']});K.add(new T.LatheGeometry([[.60,.158],[.36,.262]].map(p=>new T.Vector2(...p)),n),{c:'#fff2ea'});K.add(cyl(.05,.07,.08,10),{at:[0,.33,0],c:'#241014',as:'gloss'});limb(K,[0,.34,0],[0,-.62,0],.02,.022,{c:'#c9964e',n:6});for(let i=0;i<8;i++){const a=i*PI/4;limb(K,[0,.02,0],[Math.cos(a)*.6,.12,Math.sin(a)*.6],.008,.008,{c:'#d8a860',n:3})}})},
  (K,R)=>{const L=(a,b,p,q)=>limb(K,a,b,p,q,{c:['#2a171f','#6a4550'],n:7});L([-.78,.07,.40],[-.12,.10,.06],.055,.045);L([-.12,.10,.06],[.52,.10,-.44],.045,.022);L([-.12,.10,.06],[.46,.08,.34],.032,.018);L([-.44,.09,.22],[-.52,.08,-.22],.028,.016);for(const [x,z,r] of [[-.54,-.26,.22],[-.10,.02,.25],[.26,-.22,.21],[.56,-.48,.24],[.50,.36,.23],[-.62,.34,.17]])bloom(K,r,x,.14,z,R()*6)},
  (K,R)=>{const b=['#5f7a34','#c4d68a'];K.add(lathe([[0,0],[.33,0],[.36,.12],[.33,.22],[.28,.22],[.24,.1],[0,.1]],14),{at:[.22,0,.30],c:['#4d4a60','#a4a0b8'],flat:1});K.add(cyl(.27,.27,.01,18),{at:[.22,.17,.30],c:['#5fc8e8','#d8fbff'],as:'shine'});for(const z of [-.17,.17]){limb(K,[-.30,0,z-.05],[-.30,.52,z-.05],.045,.045,{c:b,n:8})}limb(K,[-.30,.40,-.28],[-.30,.40,.20],.03,.03,{c:b,n:7});limb(K,[-.72,.24,-.05],[.16,.50,.08],.075,.085,{c:b,n:10});for(const t of [.2,.55,.85])K.add(ring(.083,.012,12),{at:[-.72+.88*t,.24+.26*t,-.05+.13*t],rot:[0,.15,1.28],c:'#8a9a50'});limb(K,[.10,.92,-.5],[.24,.60,.16],.055,.055,{c:b,n:9});K.light(.22,.2,.3,1.1,'#9ae8ff',.1)},
  (K,R)=>{andon(K,1.05,-.22,-.05,.3);andon(K,.74,.46,.34,-.25)},
  (K,R)=>{K.add(block(1.0,.05,.62),{c:['#4a1418','#8a2a2a'],as:'gloss'});K.in({at:[-.22,.13,-.04],rot:[0,.2,0]},K=>{limb(K,[-.26,0,0],[.42,.02,0],.014,.014,{c:'#d8b070',n:5});['#ff9ab8','#fff4ea','#8fc46a'].forEach((c,i)=>K.add(ball(.10,12),{at:[-.12+i*.19,.01,0],c}))});K.add(lathe([[0,.02],[.07,0],[.12,.06],[.135,.2],[.12,.2],[.105,.08],[0,.05]],16),{at:[.33,.05,.02],c:['#2f4a5a','#8ab8c0'],as:'gloss'});K.add(cyl(.115,.115,.005,14),{at:[.33,.2,.02],c:'#9ad05a',as:'shine'})}],
 candy:[(K,R)=>{K.add(ball(.60,24).scale(1.1,.22,.9),{c:['#e6cdd8','#fffafc'],as:'gloss'});lolly(K,R,.74,.36,-.24,-.16,'#ff4f86','#fff2f6',-.30);lolly(K,R,.44,.28,.34,.14,'#36b8e8','#eafcff',-.30)},
  (K,R)=>{cupcake(K,R,1,{at:[-.12,0,-.1]});cupcake(K,R,.66,{at:[.52,0,.34]},['#7fd0c0','#dcfff4'])},
  (K,R)=>gingerbread(K,R,.98,{rot:[0,.32,0]}),
  (K,R)=>{const mac=(x,y,z,c)=>K.in({at:[x,y,z],rot:[0,R()*3,(R()-.5)*.2]},K=>{for(const f of [0,1])K.add(new T.SphereGeometry(.24,20,7,0,2*PI,0,PI/2).scale(1,.62,1),{at:[0,f?.17:.10,0],rot:[f?0:PI,0,0],c:f?c:[c[1],c[0]]});for(const y of [.095,.175])K.add(ring(.225,.028,20),{at:[0,y,0],rot:[PI/2,0,0],c:c[0]});K.add(cyl(.205,.205,.07,18),{at:[0,.10,0],c:'#fff4e6'})});mac(-.36,0,-.20,['#c04a86','#ff9ccb']);mac(-.32,.28,-.18,['#3f9a78','#a8efcf']);mac(-.38,.56,-.20,['#7a55c0','#d0b4ff']);K.in({at:[.34,.16,.14],rot:[.42,.2,0]},K=>{K.add(new T.TorusGeometry(.30,.145,12,26).rotateX(PI/2),{c:['#a8622c','#e8b06a']});K.add(new T.TorusGeometry(.30,.152,12,26).rotateX(PI/2).scale(1,.62,1),{at:[0,.055,0],c:['#d84a86','#ff9cc4'],as:'gloss'});})},
  (K,R)=>{cane(K,1.15,.068,{at:[-.18,0,-.15],rot:[-.32,-.3,.16]});cane(K,.9,.06,{at:[.30,0,.05],rot:[-.34,2.6,-.1]},['#1f9a6a','#6fe0a4']);gumdrop(K,.2,.05,.42,['#6a2ab0','#c890ff']);gumdrop(K,.16,-.34,.40,['#c8561a','#ffb45a'])},
  (K,R)=>{const bon=(x,z,a,q,c,w)=>K.in({at:[x,.24*q,z],rot:[0,a,0],s:q},K=>{K.add(ball(.27,20).scale(1.12,.84,.88),{c,as:'gloss'});for(const f of [-1,1]){K.add(new T.ConeGeometry(.25,.34,12,1).rotateZ(f*PI/2).translate(f*.45,0,0).scale(1,.55,1),{c:w,as:'gloss'});K.add(ring(.232,.028,24),{at:[f*.10,0,0],rot:[0,PI/2,0],c:w[1],as:'gloss'})}});bon(-.10,-.14,.5,1.12,['#b01f4c','#ff7a9c'],['#d8a8bc','#fff0f6']);bon(.34,.42,-.55,.78,['#1f7ab0','#8fd8ff'],['#a8c4dc','#f0faff'])}],
 cloud:[(K,R)=>{K.in({at:[0,.34,0],rot:[-1.05,0,.35]},K=>K.add(crescent(.66,.18),{c:['#ffb84a','#fff4b8'],as:'shine'}));K.in({at:[.34,.30,-.10],rot:[-1.05,0,.2]},K=>K.add(starry(.19,.07,.50),{c:['#ffe6a0','#ffffff'],as:'shine'}));K.light(0,.4,0,3.4,'#ffd070',.1)},
  (K,R)=>balloon(K,R,1.0,{at:[0,.02,0],rot:[-.20,.2,.06]},['#ff5a6a','#fff2e0','#ffb52e','#fff2e0']),
  (K,R)=>{K.in({at:[0,.30,0],rot:[-1.05,0,.12]},K=>K.add(starry(.62,.18,.50),{c:['#ffc04a','#fff6c8'],as:'shine'}));K.in({at:[.58,.12,.44],rot:[-1.2,0,.4]},K=>K.add(starry(.24,.08,.50),{c:['#a8c8ff','#ffffff'],as:'shine'}));K.light(0,.3,0,2.8,'#ffd98a',.12)},
  (K,R)=>{const c=['#ff5a6a','#ff9a3c','#ffe05a','#6fdc7a','#5ab4ff','#a77bff'];K.in({rot:[-.34,.22,0]},K=>c.forEach((c,i)=>K.add(new T.TorusGeometry(.82-i*.075,.040,7,26,PI),{at:[0,.02,0],c,as:'shine'})));for(const x of [-.64,.64])puff(K,x,.04,.27)},
  (K,R)=>{K.add(cyl(.32,.38,.08,28),{c:BRASS,as:'gloss'});limb(K,[0,.05,0],[0,.98,0],.03,.022,{c:BRASS,n:8,as:'gloss'});K.in({at:[0,1.0,0],rot:[0,.7,0]},K=>{limb(K,[-.40,0,0],[.34,0,0],.017,.017,{c:'#ffd98a',n:6,as:'gloss'});K.add(cone(.07,.18,8),{at:[.32,0,0],rot:[0,0,-PI/2],c:'#ffe9a8',as:'gloss'});K.add(plate([[-.46,.12],[-.28,0],[-.46,-.12],[-.40,0]],.02),{c:'#ffd98a',as:'gloss'});K.add(starry(.19,.05),{at:[0,.23,0],c:['#ffcf5a','#fff6c8'],as:'shine'})});K.light(0,1.2,0,2.2,'#ffe08a',.15)},
  (K,R)=>{hat(K,{at:[-.10,.02,-.10],rot:[-.24,.3,.10],s:1.0},'#3c2a72','#ffb52e');K.in({at:[.06,.13,.46],rot:[0,.35,0]},K=>{limb(K,[-.75,0,0],[.42,.03,0],.028,.026,{c:['#6a4022','#b9814a'],n:7});for(let i=0;i<16;i++){const a=i*2.4,q=.03+.09*(i/16);limb(K,[.38,.03,0],[.86,.02+Math.sin(a)*q*1.3,Math.cos(a)*q*1.3],.022,.012,{c:['#a86f2c','#f0c56a'],n:4})}K.add(ring(.055,.016,12),{at:[.46,.03,0],rot:[0,PI/2,0],c:'#c8303c'})})}],
 desert:[(K,R)=>{K.in({rot:[0,.3,0]},K=>{K.add(block(1.25,.025,.86),{at:[0,0,0],c:'#8a1f34'});K.add(block(1.05,.03,.66),{c:'#c8963c'});K.add(block(.95,.034,.56),{c:'#5a1a3c'});for(let i=0;i<9;i++)for(const s of [-1,1])K.add(block(.10,.014,.02),{at:[s*.67,.0,-.38+i*.095],c:'#e8c878'})});K.in({at:[0,.03,0],rot:[0,-.25,0]},K=>{const g=['#8a5a1c','#ffe08a'];K.add(lathe([[0,0],[.19,.0],[.17,.05],[.06,.09],[.07,.13],[.26,.20],[.32,.29],[.25,.38],[.12,.43],[.13,.46],[.05,.53],[.05,.56],[0,.6]],20).scale(1.2,1,.92),{c:g,as:'gloss'});let p=[.30,.26,0];for(const q of [[.46,.30,0],[.58,.38,0],[.66,.47,0]]){limb(K,p,q,.07-.02*(q[0]-.4),.05-.05*(q[0]-.4),{c:g,n:9,as:'gloss'});p=q}K.add(new T.TorusGeometry(.14,.026,7,16,PI*1.25).rotateZ(PI*.38),{at:[-.42,.29,0],c:g,as:'gloss'});K.in({at:[.67,.46,0],rot:[-.5,0,-.2]},K=>flame(K,0,1.15))})},
  (K,R)=>{pillar(K,.55,.21,{at:[-.12,0,-.12]},0);K.in({at:[.34,.18,.42],rot:[0,.5,PI/2-.06]},K=>K.add(cyl(.17,.18,.52,12).translate(0,-.26,0),{c:['#a8703f','#f0cf98'],flat:1}));K.add(stone(.15,R),{at:[-.44,.04,.50],c:['#8a5a38','#e0b880'],flat:1})},
  (K,R)=>{jar(K,.92,{at:[-.2,0,-.18]},['#8a3f24','#e8925a']);K.in({at:[.42,.20,.22],rot:[.3,.9,1.36]},K=>jar(K,.66,{},['#1f6a72','#7fd8d0']));for(const [x,z] of [[-.10,.52],[.14,.62],[.00,.74],[-.32,.66],[.30,.80]])K.add(cyl(.095,.095,.024,18),{at:[x,.012,z],rot:[(R()-.5)*.16,0,(R()-.5)*.16],c:['#d8981f','#ffe28a'],as:'gloss'});K.light(.3,.1,.5,1.3,'#ffd060',.15)},
  (K,R)=>catStatue(K,1.02,{rot:[0,.3,0]}),
  (K,R)=>{cactus(K,R,1.1,-.1,-.1);cactus(K,R,.55,.46,.30);K.add(ball(.62,14).scale(1.1,.13,.9),{at:[0,0,0],c:['#a8683a','#f0c07a']})},
  (K,R)=>{K.add(plate([[-.23,0],[.23,0],[.15,1.05],[0,1.25],[-.15,1.05]],.34,.02),{at:[0,.12,0],rot:[0,.4,0],c:['#7a4a34','#f0cf98']});K.add(block(.72,.14,.62),{rot:[0,.4,0],c:['#7a4a34','#d8a870']});for(let i=0;i<4;i++)K.in({rot:[0,.4,0]},K=>K.add([starry(.07,.02),ring(.05,.014,12),plate([[-.06,-.04],[.06,-.04],[0,.07]],.02),crescent(.06,.02)][i],{at:[0,.34+i*.2,.205],c:'#7ff0ff',as:'shine'}));K.light(0,.7,.3,1.8,'#5fd8ff',.15)}],
 clock:[(K,R)=>K.in({at:[0,0,.25],rot:[-.62,0,.10]},K=>{for(const y of [0,1.02])K.add(cyl(.40,.42,.09,18),{at:[0,y,0],c:['#4a2416','#a8623a'],as:'gloss'});for(let i=0;i<4;i++){const a=i*PI/2+.5;limb(K,[Math.cos(a)*.33,.08,Math.sin(a)*.33],[Math.cos(a)*.33,1.03,Math.sin(a)*.33],.03,.03,{c:BRASS,n:7,as:'gloss'})}K.add(lathe([[0,0],[.24,.03],[.26,.18],[.20,.34],[.045,.46],[.045,.49],[.20,.61],[.26,.77],[.24,.91],[0,.94]],20),{at:[0,.09,0],c:['#5a7a88','#d4eef4'],as:'gloss'});K.add(lathe([[0,0],[.215,.02],[.19,.10],[0,.25]],18),{at:[0,.115,0],c:['#ff9a2e','#ffe08a'],as:'shine'});K.light(0,.4,0,2.0,'#ffb04a',.15)}),
  (K,R)=>K.in({at:[0,.09,0],rot:[0,-.35,0]},K=>{K.add(cyl(.55,.55,.11,32),{at:[0,-.05,0],c:BRASS,as:'gloss'});dialFace(K,.47,{at:[0,.075,0],rot:[-PI/2,0,0]},10,9);K.add(cyl(.07,.07,.10,12).rotateX(PI/2),{at:[0,.0,-.64],c:BRASS,as:'gloss'});K.add(new T.TorusGeometry(.12,.025,8,18).rotateX(PI/2),{at:[0,.0,-.76],c:BRASS,as:'gloss'});for(let i=0;i<9;i++){const a=.2+i*.23;K.add(new T.TorusGeometry(.052,.017,6,12),{at:[-.12-Math.sin(a)*.55,-.03,-.80+(1-Math.cos(a))*.62],rot:[i%2?PI/2:.5,a,0],c:'#ffd98a',as:'gloss'})}K.light(0,.12,0,1.9,'#ffd98a',.08)}),
  (K,R)=>{K.in({rot:[0,.25,0]},K=>{const w=['#4a2216','#a05a34'];K.add(block(.86,.12,.52),{c:w,as:'gloss'});K.add(block(.70,.86,.40),{at:[0,.12,0],c:w,as:'gloss'});K.in({at:[0,.98,0]},K=>{const g=new T.Shape();g.moveTo(-.5,0);g.lineTo(.5,0);g.lineTo(0,.42);g.closePath();K.add(new T.ExtrudeGeometry(g,{depth:.5,bevelEnabled:false}).translate(0,0,-.25),{c:w,as:'gloss'});for(const f of [-1,1])K.add(block(.66,.055,.62),{at:[f*.255,.215,0],rot:[0,0,-f*.70],c:['#1f4a44','#5fa890']})});dialFace(K,.23,{at:[0,.70,.205]},10,10);K.add(block(.30,.34,.02),{at:[0,.17,.20],c:'#160a10'});limb(K,[0,.50,.215],[.06,.27,.215],.011,.011,{c:'#ffd98a',n:5});K.add(cyl(.065,.065,.02,16).rotateX(PI/2),{at:[.062,.26,.22],c:BRASS,as:'gloss'});K.light(0,.72,.35,1.7,'#ffd98a',.1)})},
  (K,R)=>{const r=(x,y,z,q)=>[x,y,z];pipe(K,[[-.62,0,-.2],[-.62,.52,-.2],[.10,.52,-.2],[.10,.24,.1],[.62,.24,.1],[.62,0,.1]],.085);K.in({at:[-.26,.62,-.2]},K=>{limb(K,[0,-.1,0],[0,.12,0],.03,.03,{c:BRASS,n:8,as:'gloss'});K.add(new T.TorusGeometry(.16,.03,8,22).rotateX(PI/2),{at:[0,.13,0],c:['#a01f24','#ff6a5a'],as:'gloss'});for(let i=0;i<3;i++){const a=i*2.094;limb(K,[0,.13,0],[Math.cos(a)*.15,.13,Math.sin(a)*.15],.017,.017,{c:'#d8443c',n:6,as:'gloss'})}});K.in({at:[.10,.64,-.12],rot:[-.6,0,0]},K=>{K.add(new T.CylinderGeometry(.17,.17,.07,22).rotateX(PI/2),{c:BRASS,as:'gloss'});K.add(new T.CircleGeometry(.14,20),{at:[0,0,.038],c:'#fff4d8',as:'shine'});for(let i=0;i<7;i++){const a=-2.2+i*.73;K.add(block(.014,.035,.01),{at:[Math.sin(a)*.112,Math.cos(a)*.112-.0,.042],rot:[0,0,-a+PI],c:i>4?'#d8202c':'#2a1a20'})}K.add(plate([[-.014,-.03],[.014,-.03],[0,.11]],.01),{at:[0,0,.046],rot:[0,0,-.8],c:'#d8202c'})});},
  (K,R)=>K.in({at:[0,.08,0],rot:[0,.55,0]},K=>{for(const f of [-1,1])K.add(new T.TorusGeometry(.25,.07,11,30).rotateX(PI/2).scale(1.05,1,.86),{at:[-.46,0,f*.23],c:BRASS,as:'gloss'});limb(K,[-.34,0,0],[.60,0,0],.085,.08,{c:BRASS,n:16,as:'gloss'});for(const x of [-.16,.42])K.add(new T.CylinderGeometry(.115,.115,.07,18).rotateZ(PI/2),{at:[x,0,0],c:COPPER,as:'gloss'});K.add(block(.18,.17,.17),{at:[.66,-.085,0],c:BRASS,as:'gloss'})}),
  (K,R)=>{K.add(gear(.52,18,.10,5),{at:[-.12,.06,-.05],rot:[-PI/2,0,0],c:BRASS,as:'gloss'});K.add(gear(.34,12,.10,4),{at:[.12,.17,.10],rot:[-PI/2,0,.2],c:COPPER,as:'gloss'});K.add(gear(.20,9,.10,3),{at:[-.02,.28,.02],rot:[-PI/2,0,.5],c:STEEL,as:'gloss'});K.in({at:[.42,.33,.36],rot:[-1.0,.3,0]},K=>K.add(gear(.33,13,.08,5),{c:STEEL,as:'gloss'}));K.add(cyl(.05,.05,.5,9),{at:[-.02,0,.02],c:BRASS,as:'gloss'})}]
};
const FAR={
 atelier(K,R){for(let i=0;i<15;i++){const a=-PI*.98+i*PI*.96/14,r=21+R()*1.5;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[0,-a-PI/2,0]},K=>{const w=4.3,h=9+R()*2.5;K.add(block(w,h,1),{c:['#2a1420','#4c2a30']});for(let j=0;j<5;j++){const y=.7+j*1.75;K.add(block(w-.5,1.3,.2),{at:[0,y,.45],c:'#140a12'});let x=-w/2+.35;while(x<w/2-.45){const b=.14+R()*.2,t=.7+R()*.5;if(R()<.86)K.add(block(b,t,.34),{at:[x+b/2,y,.62],rot:[0,0,R()<.12?.16:0],c:['#7a2348','#28536e','#4d6a2e','#8a5a24','#4a2f78','#8f3324'][R()*6|0]});x+=b+.03}if(R()<.4)K.in({at:[(R()-.5)*2,y,.85]},K=>{K.add(cyl(.14,.14,.5,8),{c:'#fff0cc'});flame(K,.5,1.7)})}})}for(let i=0;i<9;i++){const a=i*.7+.3,r=14+R()*3;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5]},K=>{K.add(cyl(.09,.3,3.4,8),{c:'#3a2a3a',as:'gloss'});K.in({at:[0,3.4,0]},K=>{K.add(lathe([[0,0],[.42,.04],[.5,.14],[.44,.14],[0,.1]],14),{c:'#e0a24a',as:'gloss'});wax(K,R,.7,.2)})})}},
 forest(K,R){for(let i=0;i<30;i++){const a=i*2*PI/30+R()*.12,r=17+R()*13,h=13+R()*8,w=.65+R()*.75;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[(R()-.5)*.1,R()*6,(R()-.5)*.1]},K=>{K.add(cyl(w*.5,w,h,9),{c:['#122420','#24463e'],jit:.1});for(let j=0;j<5;j++){const b=j*1.26+R();limb(K,[Math.cos(b)*w*.7,.9,Math.sin(b)*w*.7],[Math.cos(b)*w*2.3,-.1,Math.sin(b)*w*2.3],w*.34,w*.1,{c:'#152a24',n:5})}for(let j=0;j<3;j++)K.add(stone(2.3+R()*1.9,R,1,.34),{at:[(R()-.5)*3.6,h-R()*3.4,(R()-.5)*3.6],c:['#0d2c26','#235444'],flat:1,jit:.12})})}for(let i=0;i<13;i++){const a=i*2.4,r=13.5+R()*6;cap(K,R,Math.cos(a)*r,Math.sin(a)*r-5,1.2+R()*2.4,.8+R()*1.1,[['#ff4fa8','#ffc0e6'],['#22d0d8','#c4fff4'],['#9a6bff','#e0d0ff']][i%3],1,0)}for(let i=0;i<16;i++){const a=R()*6.3,r=13+R()*8;fernBush(K,R,8,1.8,['#164234','#3f8a58'],Math.cos(a)*r,Math.sin(a)*r-5)}},
 tower(K,R){K.add(cyl(11.62,11.1,1.5,72),{at:[0,-1.54,-4.7],c:['#0f1032','#3c4286']});for(let i=0;i<12;i++){const a=i*PI/6+.26,r=12.6,h=i%3===1?1.4+R()*1.6:5.4;K.in({at:[Math.cos(a)*r,-.2,Math.sin(a)*r-4.7]},K=>{K.add(cyl(.72,.8,.5,14),{c:['#23265c','#5a60a8']});K.add(cyl(.46,.52,h,12),{at:[0,.5,0],c:['#3a3f80','#8f95d8'],flat:1});if(h>5){K.add(cyl(.76,.56,.45,14),{at:[0,h+.4,0],c:'#c89a4a',as:'gloss'});K.add(new T.OctahedronGeometry(.5),{at:[0,h+1.6,0],c:['#ffd070','#fffbe0'],as:'shine'});K.light(0,h+1.6,0,5,'#ffd98a',.2)}})}for(let i=0;i<14;i++){const a=R()*6.3,r=21+R()*17;K.add(stone(1.2+R()*2.4,R,1,.45),{at:[Math.cos(a)*r,-7+R()*15,Math.sin(a)*r-5],c:['#17164a','#5058a8'],flat:1,jit:.1})}K.add(ball(4.6,28),{at:[-17,13,-34],c:['#8a3f7a','#ffb48a']});K.in({at:[-17,13,-34],rot:[1.25,0,.35]},K=>{K.add(new T.RingGeometry(6,8.6,48),{c:'#d8a8ff',as:'shine'})})},
 grave(K,R){for(let i=0;i<9;i++){const a=-PI+i*PI/8+(R()-.5)*.2,r=17+R()*7;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-4]},K=>branch(K,R,[0,0,0],[(R()-.5)*.16,1,0],3.4+R()*1.5,.5,3,{c:['#150d22','#33244a'],n:6}))}for(let i=0;i<22;i++){const a=R()*6.3,r=12.8+R()*7;tomb(K,R,1.4+R()*1.1,Math.cos(a)*r,Math.sin(a)*r-5,(R()-.5)*.8,-.1)}for(let i=0;i<9;i++){const a=i*.72,r=12.6+R()*3;pumpkin(K,R,.6+R()*.5,Math.cos(a)*r,Math.sin(a)*r-5,1,(R()-.5)*.8)}for(let i=0;i<46;i++){const a=i*2*PI/46,r=24;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[0,-a-PI/2,0]},K=>{for(const x of [-1.1,0,1.1]){K.add(cyl(.07,.07,2.9,5),{at:[x,0,0],c:'#1b1430'});K.add(cone(.16,.4,4),{at:[x,2.9,0],c:'#3a2d58'})}K.add(block(3.4,.1,.08),{at:[0,2.3,0],c:'#1b1430'});K.add(block(3.4,.1,.08),{at:[0,.6,0],c:'#1b1430'})})}},
 lava(K,R){for(let i=0;i<64;i++){const a=i*2.4,r=15.5+Math.sqrt(i)*1.9,h=.8+R()*R()*(3+r*.32);K.add(cyl(1.0,1.06,h,6),{at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[0,.3,0],c:['#6a2010','#4a3640'],flat:1,jit:.05})}for(let i=0;i<11;i++){const a=i*.61+R()*.2,r=17+R()*9;spire(K,R,6+R()*6,1.0+R()*.6,['#ff5a1e','#2a1620','#5c4450'],{at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[(R()-.5)*.3,0,(R()-.5)*.3]});K.light(Math.cos(a)*r,.6,Math.sin(a)*r-5,7,'#ff4a14',.3)}},
 ice(K,R){for(let i=0;i<30;i++){const a=i*2*PI/30+R()*.14,r=15+R()*13;pine(K,R,5+R()*5,Math.cos(a)*r,Math.sin(a)*r-5)}for(let i=0;i<9;i++){const a=i*.72+.3,r=13.5+R()*4;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5]},K=>cluster(K,R,6,2.4+R()*1.6,['#2f7fc8','#8fd8ff','#ffffff'],'#5fd0ff'))}for(let i=0;i<20;i++){const a=R()*6.3,r=14+R()*12;K.add(ball(2+R()*2,12).scale(1.4,.32,1.1),{at:[Math.cos(a)*r,-.1,Math.sin(a)*r-5],c:['#7fb0d4','#f4fbff']})}},
 sea(K,R){for(let i=0;i<8;i++){const a=-PI+i*PI/7,r=16+R()*3,h=i%3===2?2.6:8;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[(R()-.5)*.12,0,(R()-.5)*.12]},K=>{K.add(cyl(1.1,1.2,.5,14),{c:'#5f8a86'});K.add(cyl(.7,.8,h,13),{at:[0,.5,0],c:['#3f6a6a','#a8d0c4'],flat:1});K.add(cyl(1.15,.8,.6,14),{at:[0,h+.4,0],c:'#a8d0c4'})})}for(let i=0;i<17;i++){const a=i*2.4,r=17+R()*10,h=7+R()*8;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5]},K=>{for(let j=0;j<3;j++){let x=(R()-.5)*1.4,z=(R()-.5)*1.4;const p=R()*6;for(let y=0;y<h;y+=1.05){const u=x+Math.sin(y*.7+p)*.3,w=z+Math.cos(y*.6+p)*.3;limb(K,[x,y,z],[u,y+1.05,w],.09,.08,{c:'#1c6a50',n:4});if(y>.5)for(const s of [-1,1])K.add(blade(1.3,.44,.5,.7,3),{at:[u,y+.4,w],rot:[0,y*1.7+(s>0?0:PI),.35],c:['#1f7a58','#8fe08a']});x=u;z=w}}})}for(let i=0;i<14;i++){const a=i*2.4,r=13.4+R()*7,q=1.1+R()*1.4,x=Math.cos(a)*r,z=Math.sin(a)*r-5;K.add(stone(q,R,1,.24),{at:[x,q*.25,z],c:['#1f5560','#7fb4a8'],flat:1});for(let j=0;j<6;j++)K.add(blade(2.2+R(),.42,1.3+R()*.8,.64,6),{at:[x+q*.7,0,z+q*.5],rot:[0,j*1.05+R()*.5,0],c:['#17614c','#6fd08a']})}},
 sakura(K,R){for(let i=0;i<15;i++){const a=i*2*PI/15+R()*.2,r=16.5+R()*10;cherry(K,R,9+R()*5,Math.cos(a)*r,Math.sin(a)*r-5,1)}
  for(let i=0;i<4;i++)K.in({at:[-1.5+i*.7,0,-20-i*3.6],s:1.25},K=>{const c=['#8a1a1c','#f0503c'];for(const x of [-2,2]){limb(K,[x*1.08,0,0],[x,5,0],.27,.22,{c,n:10});K.add(cyl(.36,.4,.5,10),{at:[x*1.08,0,0],c:'#1c1420'})}K.add(block(4.9,.26,.3),{at:[0,3.9,0],c});K.add(block(5.6,.3,.42),{at:[0,4.95,0],c});K.add(plate([[-3.2,.2],[-2.6,0],[2.6,0],[3.2,.2],[3.2,.44],[2.6,.26],[-2.6,.26],[-3.2,.44]],.6),{at:[0,5.25,0],c:'#1c1420'});K.add(block(.5,.8,.14),{at:[0,4.1,.1],c:'#1c1420'})});
  for(let i=0;i<11;i++){const a=i*.62+.3,r=13.4+R()*2.4;toro(K,R,2.5,Math.cos(a)*r,Math.sin(a)*r-5,R())}
  for(let i=0;i<4;i++){const a=-2.6+i*.70,r=14.5,b=a+.36,p=[Math.cos(a)*r,Math.sin(a)*r-5],q=[Math.cos(b)*r,Math.sin(b)*r-5];for(const [x,z] of [p,q])limb(K,[x,0,z],[x,5.4,z],.1,.08,{c:'#2a1c28',n:6});for(let j=0;j<=5;j++){const t=j/5,s=1-t,y=5.3-Math.sin(t*PI)*1.0,x=p[0]*s+q[0]*t,z=p[1]*s+q[1]*t;if(j)limb(K,K.last,[x,y,z],.02,.02,{c:'#2a1c28',n:4});K.last=[x,y,z];if(j&&j<5)chochin(K,R,.36,x,y-1.0,z)}}
  K.in({at:[15,0,-30],s:1.5},K=>{for(let i=0;i<4;i++){const w=4.4-i*.8,y=i*2.5;K.add(block(w*.62,1.6,w*.62),{at:[0,y,0],c:['#ffb45a','#8a3a34'],as:i%2?'matt':'matt'});K.add(lathe([[w*.80,.0],[w*.84,.08],[w*.42,.75],[w*.36,.9],[0,.9]],4),{at:[0,y+1.55,0],rot:[0,PI/4,0],c:['#1c1a34','#4a4a78'],flat:1});K.light(0,y+.8,w*.36,2.4,'#ffa04a',.1)}K.add(cone(.16,2.6,6),{at:[0,10.6,0],c:'#c89a4a'})})},
 candy:sweetVillage,
 cloud(K,R){const c=['#5f4cb4','#ffdfd6'];for(let i=0;i<20;i++){const a=i*2*PI/20+R()*.2,r=18+R()*15,h=1+R()*1.6;K.in({at:[Math.cos(a)*r,-1.4,Math.sin(a)*r-5],s:h},K=>{for(let j=0;j<10;j++){const b=j*2.4+R(),d=1.7*Math.sqrt(j/10),y=1.9*(1-d/2.1)*(.7+R()*.5);K.add(ball(1.25-d*.28+R()*.25,13).scale(1.1,.86,1),{at:[Math.cos(b)*d*1.5,y+.5,Math.sin(b)*d],c,as:'shine'})}})}
  const keep=(K,s)=>K.in({s},K=>{const w=['#c8b4d8','#fff6ee'],t=['#3a4ab0','#8fb4ff'];K.add(block(2.2,1.4,1.3),{c:w});for(const [x,z,h,q] of [[-1.2,.5,2.4,.42],[1.2,.5,2.4,.42],[-.7,-.5,3.2,.46],[.75,-.5,3.8,.5],[0,.2,2.6,.6]]){K.add(cyl(q,q*1.06,h,12),{at:[x,0,z],c:w});K.add(cone(q*1.34,q*3.1,12),{at:[x,h,z],c:t});K.add(block(q*.4,.34,.05),{at:[x,h*.72,z+q*.98],c:'#ffd070',as:'shine'});K.light(x,h*.76,z+q,1.0,'#ffc060',.1)}K.add(block(.5,.8,.06),{at:[0,0,.80],c:'#7a4a34'})});
  isle(K,R,4.2,{at:[-13,8.4,-30],rot:[0,.4,0]},K=>K.in({at:[0,.7,0]},K=>keep(K,1.15)));isle(K,R,2.5,{at:[15,6.4,-25]},K=>{for(let i=0;i<7;i++){const a=i*2.4,d=.6*Math.sqrt(i);K.add(cone(.42,1.5,8),{at:[Math.cos(a)*d*1.2,.3,Math.sin(a)*d*1.2],c:['#1f5a4a','#8fd08a'],flat:1})}K.add(block(.7,4.2,.06),{at:[.4,-4.0,2.2],c:['#9ad8ff','#f0fcff'],as:'shine'})});isle(K,R,1.7,{at:[3,10.5,-36]},K=>K.add(stone(1.2,R,1,.3),{at:[0,1.1,0],c:PINK[1],flat:1}));
  balloon(K,R,2.6,{at:[7,5.4,-22]},['#ff5a6a','#fff2e0','#ffb52e','#fff2e0']);balloon(K,R,1.8,{at:[-7,7.6,-26]},['#4a8aff','#fff2e0','#8fe0ff','#fff2e0']);balloon(K,R,2.2,{at:[-18,5,-14]},['#8a5ae0','#ffe0f0','#ff9ac8','#ffe0f0']);balloon(K,R,2.0,{at:[19,7,-10]},['#2fb890','#fff2e0','#ffe05a','#fff2e0']);
  K.add(crescent(3.4,.5),{at:[13,17,-44],rot:[0,-.2,.5],c:['#ffc86a','#fff6cc'],as:'shine'})},
 desert(K,R){for(const [x,z,h] of [[-17,-40,15],[4,-46,19],[21,-37,12]])K.add(new T.ConeGeometry(h*.92,h,4,9).rotateY(PI/4).translate(0,h/2,0),{at:[x,-.4,z],c:['#7a4428','#e8b070'],flat:1,jit:.05});
  for(let i=0;i<22;i++){const a=i*2.4,r=17+R()*20;K.add(ball(5+R()*5,16).scale(1.5,.18+R()*.08,1),{at:[Math.cos(a)*r,-.3,Math.sin(a)*r-5],rot:[0,R()*3,0],c:['#6a3a28','#dca262']})}
  for(let i=0;i<13;i++){const a=i*.483+.1,r=14+R()*2.4,whole=i%3!==1;pillar(K,whole?5.2:1.2+R()*2.4,.62,{at:[Math.cos(a)*r,-.1,Math.sin(a)*r-5],rot:[0,R(),whole?0:(R()-.5)*.14]},whole)}
  for(let i=0;i<10;i++){const a=i*.628+.32,r=16.5+R()*7;palm(K,R,5.5+R()*3,Math.cos(a)*r,Math.sin(a)*r-5)}
  for(const [x,z] of [[-6.6,-19],[6.6,-19]]){K.add(plate([[-.8,0],[.8,0],[.5,8],[0,9],[-.5,8]],1.3,.05),{at:[x,0,z],c:['#7a4a34','#f0cf98']});for(let i=0;i<6;i++)K.add([ring(.22,.06,14),starry(.3,.08),plate([[-.25,-.2],[.25,-.2],[0,.28]],.08)][i%3],{at:[x,1.4+i*1.05,z+.72],c:'#7ff0ff',as:'shine'});K.light(x,4,z+1,5,'#5fd8ff',.1)}
  for(const x of [-3.4,3.4])catStatue(K,3.4,{at:[x,0,-17.6],rot:[0,-x*.05,0]})},
 clock(K,R){const wall=['#2a161a','#5a3430'];for(let i=0;i<34;i++){const a=i*2*PI/34,r=25;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[0,-a-PI/2,0]},K=>{K.add(block(4.9,24,.8),{c:wall});for(let j=0;j<15;j++)for(let k=0;k<3;k++)if(R()<.5)K.add(block(1.2,.5,.12),{at:[-1.6+k*1.55+(j%2)*.7,.5+j*1.05,.44],c:['#6a3c34','#7f4a3c','#4a2a2c'][R()*3|0]});if(i%2)K.add(block(.7,24,.7),{at:[2.4,0,.5],c:['#3a2028','#7a4a3c']})})}
  for(let i=0;i<5;i++){const a=-PI*.92+i*PI*.84/4,r=23.6;dialFace(K,3.1,{at:[Math.cos(a)*r,8.4,Math.sin(a)*r-5],rot:[0,-a-PI/2,0]},2+i*2,7+i*11);}
  for(let i=0;i<12;i++){const a=i*.52+.2,r=22.5,x=Math.cos(a)*r,z=Math.sin(a)*r-5,h=3+R()*5;pipe(K,[[x,0,z],[x,h,z],[x*.985+R()*1.6-.8,h+.2,z+.6],[x*.985,h+6+R()*4,z+.4]],.2+R()*.16,i%2?COPPER:STEEL)}
  for(let i=0;i<8;i++){const a=i*.785+.36,r=14+R()*1.6;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5]},K=>{K.add(cyl(.10,.34,3.5,10),{c:['#1f1a24','#5a4a50'],as:'gloss'});K.add(cyl(.34,.2,.24,12),{at:[0,3.5,0],c:BRASS,as:'gloss'});K.add(lathe([[.22,0],[.40,.45],[.40,.75],[.2,1.05],[0,1.1]],14),{at:[0,3.72,0],c:['#ffa83c','#fff0b8'],as:'shine'});K.light(0,4.2,0,5,'#ffb45a',.15)})}}
};

/* ------------------------------------------------------------------ the sky, painted: 4 : 1 round the horizon */
function sky(id){
 const W=1024,H=256,k=cv(W,H),x=k.getContext('2d'),R=dice(NAMES.indexOf(id)*77+5),grad=(...s)=>{const g=x.createLinearGradient(0,0,0,H);s.forEach(([p,c])=>g.addColorStop(p,c));x.fillStyle=g;x.fillRect(0,0,W,H)},dots=(n,h,c)=>{for(let i=0;i<n;i++){x.globalAlpha=.3+R()*.7;x.fillStyle=c;const s=R()*1.3+.4;x.fillRect(R()*W,R()*h,s*.62,s)}x.globalAlpha=1},moon=(X,Y,r,c,h)=>{const g=x.createRadialGradient(X,Y,r*.8,X,Y,r*4);g.addColorStop(0,h);g.addColorStop(1,'#0000');x.fillStyle=g;x.fillRect(X-r*4,Y-r*4,r*8,r*8);x.fillStyle=c;x.beginPath();x.arc(X,Y,r,0,7);x.fill()};
 const row=(c,f)=>{x.fillStyle=c;x.beginPath();x.moveTo(0,H);for(let i=0;i<=W;i+=4)x.lineTo(i,f(i));x.lineTo(W,H);x.fill()},wave=(a,b,p)=>i=>a+Math.sin(i/W*2*PI*3+p)*b+Math.sin(i/W*2*PI*7+p*2)*b*.5+Math.sin(i/W*2*PI*19+p)*b*.22;
 const F=PLACES[id].fog;
 if(id==='atelier'){grad([0,'#170a1c'],[.6,'#331526'],[1,F]);for(let i=0;i<4;i++){const X=60+i*256;x.fillStyle='#8fb0ff';x.beginPath();x.moveTo(X,190);x.lineTo(X,90);x.arc(X+34,90,34,PI,0);x.lineTo(X+68,190);x.fill();x.strokeStyle='#241020';x.lineWidth=5;x.strokeRect(X+32,56,3,134);for(const y of [100,145]){x.beginPath();x.moveTo(X,y);x.lineTo(X+68,y);x.stroke()}}}
 else if(id==='forest'){grad([0,'#0a2233'],[.5,'#17505a'],[.8,'#2a7a68'],[1,F]);dots(140,120,'#e8fff4');moon(300,62,24,'#f4ffe4','#c4ffe8a0');row('#12403c',i=>150+Math.sin(i*.9)*9+Math.sin(i*.23)*16);row(F,i=>178+Math.sin(i*1.3)*10+Math.sin(i*.31)*14)}
 else if(id==='grave'){grad([0,'#1a0f38'],[.5,'#4a2468'],[.78,'#a8486a'],[1,F]);dots(120,110,'#fff0ff');moon(700,74,34,'#ffe6b0','#ffb46aa0');row('#33194a',wave(170,14,1));x.fillStyle='#1d1030';x.fillRect(440,120,46,90);x.beginPath();x.moveTo(436,122);x.lineTo(463,58);x.lineTo(490,122);x.fill();x.fillRect(486,150,70,60);x.fillStyle='#ffc860';x.fillRect(458,140,9,16);row(F,wave(198,8,2))}
 else if(id==='lava'){grad([0,'#180608'],[.5,'#4a1210'],[.8,'#a83214'],[1,F]);x.fillStyle='#1a080a';for(let i=0;i<46;i++){const X=R()*W,l=30+R()*90,w=9+R()*20;x.beginPath();x.moveTo(X-w,0);x.lineTo(X+w,0);x.lineTo(X+R()*6-3,l);x.fill()}x.shadowColor='#ff5a1e';x.shadowBlur=22;for(let i=0;i<9;i++){const X=40+i*112+R()*60,w=2+R()*5,g=x.createLinearGradient(0,40,0,215);g.addColorStop(0,'#a8280a');g.addColorStop(.5,'#ff7a1e');g.addColorStop(1,'#ffd76a');x.fillStyle=g;x.beginPath();x.moveTo(X-w,40+R()*30);for(let y=60;y<=215;y+=12)x.lineTo(X-w-R()*2.4-y*.012,y);for(let y=215;y>=60;y-=12)x.lineTo(X+w+R()*2.4+y*.012,y);x.fill()}x.shadowBlur=0;row('#2a0c0c',wave(196,16,1))}
 else if(id==='ice'){grad([0,'#0a1a3c'],[.55,'#1f4f80'],[.85,'#7fb8d8'],[1,F]);dots(170,130,'#ffffff');for(let j=0;j<3;j++)for(let i=0;i<W;i+=3){const y=52+j*17+Math.sin(i/W*2*PI*2+j)*22+Math.sin(i/W*2*PI*5+j*2)*8,g=x.createLinearGradient(0,y-44,0,y+12);g.addColorStop(0,'#5fffb000');g.addColorStop(.8,['#5fffb050','#7fe8ff48','#c88fff40'][j]);g.addColorStop(1,'#5fffb000');x.fillStyle=g;x.fillRect(i,y-44,3,56)}row('#c4deef',i=>160+Math.abs(((i*1.7+60)%170)-85)*.5+Math.sin(i*.4)*4);row('#5f93bc',i=>182+Math.abs(((i*1.3)%120)-60)*.4+Math.sin(i*.7)*3)}
 else if(id==='sea'){grad([0,'#2f9a98'],[.35,'#157078'],[.8,'#0a3f4c'],[1,F]);x.globalCompositeOperation='lighter';for(let i=0;i<20;i++){const X=R()*W,w=14+R()*40,g=x.createLinearGradient(0,0,0,220);g.addColorStop(0,'#bffff040');g.addColorStop(1,'#bffff000');x.fillStyle=g;x.beginPath();x.moveTo(X,0);x.lineTo(X+w,0);x.lineTo(X+w*2+40,220);x.lineTo(X+30,220);x.fill()}x.globalCompositeOperation='source-over';row('#0a3844',wave(190,18,2))}
 else if(id==='sakura'){grad([0,'#0d0c2c'],[.45,'#33205e'],[.74,'#8a3f7a'],[.88,'#d8799a'],[1,F]);dots(150,120,'#fff0ff');moon(512,70,40,'#fff6e2','#ffd8ecb0');x.fillStyle='#ffffff10';for(const [a,b,c] of [[494,60,9],[526,82,12],[520,50,5]]){x.fillStyle='#d8c0c040';x.beginPath();x.arc(a,b,c,0,7);x.fill()}row('#4a2f6c',i=>188-52*Math.exp(-(((i-760)/70)**2))-30*Math.exp(-(((i-900)/90)**2))-34*Math.exp(-(((i-190)/110)**2))+Math.sin(i*.05)*3);x.fillStyle='#e8d8f0';x.beginPath();x.moveTo(760,136);x.lineTo(738,151);x.lineTo(748,149);x.lineTo(756,154);x.lineTo(764,148);x.lineTo(774,153);x.lineTo(783,151);x.fill();row('#2a1c48',wave(200,9,2));for(let i=0;i<120;i++){x.globalAlpha=.5+R()*.4;x.fillStyle=['#c96a92','#a84f7c','#e694b2'][i%3];x.beginPath();x.arc(R()*W,203+R()*14,6+R()*12,0,7);x.fill()}x.globalAlpha=1}
 else if(id==='candy'){grad([0,'#41226d'],[.4,'#9053bd'],[.66,'#f78eb9'],[.84,'#ffdfaa'],[1,F]);dots(160,178,'#fff9cd');for(let i=0;i<9;i++){const X=60+i*114+R()*30,Y=92+R()*77,l=Array.from({length:9},(_,j)=>[X+(j-4)*9,Y+Math.abs(j-4)*2.6-R()*9,8+R()*8+(4-Math.abs(j-4))*1.8]);for(const [c,dx,dy,k] of [['#d890d0',0,3,1],['#ffc0de',-1,-1,.92],['#ffe4f0',-2,-6,.62]]){x.fillStyle=c;x.beginPath();for(const [a,b,q] of l){x.moveTo(a+dx+q*k*.62,b+dy);x.ellipse(a+dx,b+dy,q*k*.62,q*k,0,0,7)}x.fill()}}row('#e99dc0',i=>187+18*Math.sin(i/W*2*PI*5)+9*Math.sin(i/W*2*PI*11+1));row('#ce72a5',i=>206+12*Math.sin(i/W*2*PI*7+2)+5*Math.sin(i/W*2*PI*17));row('#d980a6',i=>226+7*Math.sin(i/W*2*PI*9+1))}
 else if(id==='cloud'){grad([0,'#141a50'],[.35,'#40409a'],[.6,'#a05cae'],[.78,'#ff9a9a'],[.88,'#ffd08a'],[1,'#ffe8b4']);dots(150,95,'#ffffff');const g=x.createRadialGradient(256,214,4,256,214,150);g.addColorStop(0,'#fffbe0');g.addColorStop(.2,'#ffe49ad0');g.addColorStop(1,'#ffb07000');x.fillStyle=g;x.fillRect(90,64,340,192);for(let i=0;i<26;i++){const X=R()*W,Y=126+R()*70,w=50+R()*110;x.globalAlpha=.30+R()*.3;const c=x.createLinearGradient(0,Y-8,0,Y+8);c.addColorStop(0,'#ffe8d8');c.addColorStop(1,'#a86ab0');x.fillStyle=c;for(const o of [-W,0,W]){x.beginPath();x.ellipse(X+o,Y,w,3+R()*5,0,0,7);x.fill()}}x.globalAlpha=1}
 else if(id==='desert'){grad([0,'#10123a'],[.4,'#40306e'],[.66,'#b0506a'],[.82,'#ff9a5a'],[.92,'#ffd08a'],[1,F]);dots(170,110,'#fff6e0');moon(790,58,20,'#fff4d8','#ffd8a080');x.fillStyle='#2c2258';x.beginPath();x.arc(799,53,17,0,7);x.fill();row('#7a3f50',i=>200-10*Math.sin(i/W*2*PI*3+1)-5*Math.sin(i/W*2*PI*7));row('#4a2636',i=>214-7*Math.sin(i/W*2*PI*4)-4*Math.sin(i/W*2*PI*9+2))}
 else if(id==='clock'){grad([0,'#0c0608'],[.5,'#2a1416'],[1,F]);for(let i=0;i<W;i+=16){x.fillStyle=i%32?'#3a1e1c':'#30181a';x.fillRect(i,0,14,H)}for(let i=0;i<4;i++){const g=x.createRadialGradient(128+i*256,120,10,128+i*256,120,110);g.addColorStop(0,'#ffcf7a80');g.addColorStop(1,'#ffcf7a00');x.fillStyle=g;x.fillRect(i*256,0,256,H)}}
 // Blend the last strip of the sky into the same colour the ground fog reaches.
 const horizon=x.createLinearGradient(0,H*.82,0,H*.93);
 horizon.addColorStop(0,F+'00');horizon.addColorStop(1,F);
 x.fillStyle=horizon;x.fillRect(0,H*.81,W,H*.19);
 return k
}
/* a soft picture that moves over the ground: moonlight through leaves, mist, northern lights, the light of a window */
function veil(id){
 const k=cv(512,512),x=k.getContext('2d'),R=dice(NAMES.indexOf(id)*31+9),blob=(X,Y,r,c)=>{for(const dx of [-512,0,512])for(const dy of [-512,0,512]){if(X+dx+r<0||X+dx-r>512||Y+dy+r<0||Y+dy-r>512)continue;const g=x.createRadialGradient(X+dx,Y+dy,0,X+dx,Y+dy,r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');x.fillStyle=g;x.fillRect(X+dx-r,Y+dy-r,2*r,2*r)}};
 if(id==='forest')for(let i=0;i<70;i++)blob(R()*512,R()*512,12+R()*42,'#d8fff0'+(R()<.5?'30':'55'));
 if(id==='grave')for(let i=0;i<60;i++)blob(R()*512,R()*512,50+R()*90,'#cbb8ff22');
 if(id==='ice')for(let i=0;i<46;i++)blob(R()*512,R()*512,40+R()*80,['#5fffc0','#7fd8ff','#c08fff'][i%3]+'20');
 if(id==='sakura')for(let i=0;i<26;i++)blob(R()*512,R()*512,60+R()*90,['#ffe0f0','#e8e0ff'][i%2]+'30');
 if(id==='candy')for(let i=0;i<40;i++)blob(R()*512,R()*512,40+R()*80,['#ffd0f0','#ffe8d0','#d8d0ff'][i%3]+'20');
 if(id==='atelier'){x.filter='blur(9px)';x.fillStyle='#a8c4ff';x.translate(256,256);x.transform(1,.16,-.42,1,0,0);for(let i=0;i<2;i++)for(let j=0;j<3;j++)x.fillRect(-92+i*98,-168+j*116,86,104);x.filter='none'}
 return k
}

/* ------------------------------------------------------------------ the place that is up now */
const base=new T.Mesh(new T.PlaneGeometry(76,76),new T.MeshStandardMaterial({color:'#3a2436',roughness:.85}));base.rotation.x=-PI/2;base.receiveShadow=true;scene.add(base);
const dome=new T.Mesh(new T.CylinderGeometry(52,52,46,40,1,true).translate(0,16,-5),new T.MeshBasicMaterial({side:T.BackSide,fog:false,toneMapped:false,depthWrite:false}));dome.renderOrder=-9;scene.add(dome);
const film=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,depthWrite:false}));film.rotation.x=-PI/2;film.renderOrder=-3;film.visible=false;scene.add(film);
const film2=new T.Mesh(film.geometry,film.material.clone());film2.rotation.x=-PI/2;film2.renderOrder=-3;film2.visible=false;scene.add(film2);
const under=new T.Mesh(new T.PlaneGeometry(76,76),new T.MeshBasicMaterial({toneMapped:false}));under.rotation.x=-PI/2;under.position.y=-.16;under.visible=false;scene.add(under);
/* everything that glows: one set of points for the whole place */
const LN=160,lp=new Float32Array(LN*3),lc=new Float32Array(LN*3),ls=new Float32Array(LN),lg=new T.BufferGeometry();lg.setAttribute('position',new T.BufferAttribute(lp,3));lg.setAttribute('color',new T.BufferAttribute(lc,3));lg.setAttribute('aSize',new T.BufferAttribute(ls,1));
const lm=new T.PointsMaterial({size:1,map:glow,vertexColors:true,transparent:true,opacity:.62,depthWrite:false,blending:T.AdditiveBlending});lm.onBeforeCompile=s=>{s.vertexShader='attribute float aSize;\n'+s.vertexShader.replace('gl_PointSize = size;','gl_PointSize = size*aSize;')};
const lamps=new T.Points(lg,lm);lamps.frustumCulled=false;lamps.renderOrder=2;scene.add(lamps);let glows=[];
/* what floats in the air */
const AN=low?70:130,ap=new Float32Array(AN*3),ag=new T.BufferGeometry();ag.setAttribute('position',new T.BufferAttribute(ap,3));const am=new T.PointsMaterial({size:.16,map:glow,color:'#ffc46b',transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending}),air=new T.Points(ag,am);air.frustumCulled=false;scene.add(air);
const mote=Array.from({length:AN},(_,i)=>{const R=dice(i+1);return [R()*18-9,R(),R()*19-14,R()*6.28,.3+R()*.6]});
const bubble=(()=>{const k=cv(64,64),x=k.getContext('2d');x.strokeStyle='#fff';x.lineWidth=5;x.beginPath();x.arc(32,32,22,0,7);x.stroke();x.fillStyle='#ffffff50';x.fill();x.fillStyle='#fff';x.beginPath();x.arc(24,23,5,0,7);x.fill();return tex(k,{flat:1})})();
const petal=(()=>{const k=cv(64,64),x=k.getContext('2d');x.translate(32,32);x.rotate(.7);x.fillStyle='#fff';x.beginPath();x.moveTo(0,-26);x.quadraticCurveTo(20,-4,0,26);x.quadraticCurveTo(-20,-4,0,-26);x.fill();return tex(k,{flat:1})})();

const files=new Map(),pic=n=>{if(!files.has(n))files.set(n,img(DIR+n+'.webp'+V).catch(()=>null));return files.get(n)};
function picture(i,o={}){const c=o.max&&i.naturalWidth>o.max?(()=>{const k=cv(o.max,o.max*i.naturalHeight/i.naturalWidth);k.getContext('2d').drawImage(i,0,0,k.width,k.height);return k})():i,t=new T.Texture(c);if(!o.data)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=o.once?T.ClampToEdgeWrapping:T.RepeatWrapping;t.anisotropy=o.data?1:8;t.needsUpdate=true;return t}
let id='',run=0,owned=[],spots=[],far=null,orrery=null,bats=null,works=null,last=null;
const own=t=>{owned.push(t);return t};
function clear(){
 releaseGrid();
 owned.forEach(t=>t.dispose());owned=[];for(const g of [...spots.map(s=>s.g),far,orrery,bats,works])if(g){scene.remove(g);g.traverse(m=>{if(m.geometry)m.geometry.dispose()})}spots=[];far=orrery=bats=works=null;glows=[];film.visible=film2.visible=under.visible=dial.visible=false;
}
const DRIFT={sakura:[1,'#ffffff',.20,4],candy:[1,'#ffffff',.14,4]}; // what is seen of veil(): shines or not, colour, how much, how often it repeats
/* the great dial in the floor of the clock tower. Its hands show what time it really is, and the thin one goes on with every second */
const dial=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:.5,metalness:.12,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));dial.rotation.x=-PI/2;dial.position.set(0,.004,-4.7);dial.renderOrder=-5;dial.receiveShadow=true;dial.visible=false;scene.add(dial);
const DIAL=15.4,brass=mats.gloss.clone();brass.transparent=true; // the hands are drawn after the dial, whatever the angle
function hands(){
 works=new T.Group();for(const [l,w,back,y] of [[2.30,.20,.5,.016],[3.36,.14,.6,.024],[3.52,.05,.9,.032]]){const K=kit();K.add(plate(w>.1?[[-w*.3,-back],[w*.3,-back],[w*.5,l*.60],[0,l],[-w*.5,l*.60]]:[[-w/2,-back],[w/2,-back],[w*.3,l],[-w*.3,l]],.012),{rot:[-PI/2,0,0],c:w>.1?['#8a5a24','#ffe2a0']:['#c8503c','#ff9a7a'],as:'gloss'});const g=K.done();g.position.y=y;works.add(g)}
 const K=kit();K.add(cyl(.16,.16,.02,24),{at:[0,.03,0],c:BRASS,as:'gloss'});works.add(K.done());works.traverse(m=>{if(m.isMesh){m.material=brass;m.renderOrder=-4}});works.position.set(0,0,-4.7);scene.add(works);turn()
}
function turn(){const d=new Date(),q=d.getMilliseconds()/1000,s=d.getSeconds()+(calm?0:q<.18?q/.18-1:0),m=d.getMinutes()+d.getSeconds()/60,h=d.getHours()%12+m/60,c=works.children;[h/12,m/60,s/60].forEach((u,i)=>{c[i].rotation.y=-u*2*PI})}
/* fetch the pictures of a place ahead of time */
const MORE={tower:'stars',lava:'lava-flow',sea:'sea-light',cloud:'cloud-land',clock:'clock-dial'},load=k=>k==='candy'?Promise.resolve([]):Promise.all([k,k+'-n',...MORE[k]?[MORE[k]]:[]].map(pic));
async function set(k){
 if(!PLACES[k])k='atelier';if(k===id)return;const r=++run,P=PLACES[k],[ground,rough,extra]=await load(k);if(r!==run)return;clear();id=k;
 // light and air
 scene.background=new T.Color(P.fog);scene.fog=new T.Fog(P.fog,...P.far);hemi.color.set(P.hemi[0]);hemi.groundColor.set(P.hemi[1]);hemi.intensity=P.hemi[2];sun.color.set(P.sun[0]);sun.intensity=P.sun[1];fire.color.set(P.fire[0]);fire.userData.base=P.fire[1];rune.material.color.set(P.rune[0]);rune.material.opacity=P.rune[1];rune.visible=P.rune[1]>0;
 am.color.set(P.air.color);am.size=P.air.size;am.map=P.air.bubble?bubble:P.air.leaf?petal:glow;am.blending=P.air.leaf?T.NormalBlending:T.AdditiveBlending;am.needsUpdate=true;ag.setDrawRange(0,Math.min(AN,Math.round((low?26:46)*P.air.n)));
 // the ground
 const m=base.material;m.color.set(ground?P.tint||'#ffffff':P.fog);m.map=ground?own(picture(ground,{once:k==='tower',max:low?1024:0})):null;m.normalMap=rough&&!low?own(picture(rough,{once:k==='tower',data:1})):null;m.normalScale.setScalar(P.bump);m.roughness=P.rough;m.metalness=P.metal||(k==='ice'?.12:.03);m.transparent=k==='lava'||k==='tower'||!!P.clear;m.needsUpdate=true;base.renderOrder=m.transparent?-6:0;
 base.position.set(0,0,k==='tower'?-4.7:0);if(P.size)for(const t of [m.map,m.normalMap])if(t){t.repeat.setScalar(76/P.size);t.offset.set(P.at?.5-38/P.size-P.at[0]/P.size:.5,P.at?.5-38/P.size+P.at[1]/P.size:.5)}under.position.y=-.16;under.material.color.set('#ffffff');
 if(k==='lava'&&extra){under.material.map=own(picture(extra));under.material.map.repeat.setScalar(11);under.material.needsUpdate=true;under.visible=true}
 under.scale.setScalar(k==='cloud'?4:1);if(k==='cloud'&&extra){under.material.map=own(picture(extra));under.material.map.repeat.setScalar(10.4);under.material.needsUpdate=true;under.position.y=-11;under.visible=true}
 if(k==='candy'){
  m.color.set('#ffffff');m.map=own(tex(sugarscape(false),{wrap:1}));
  dial.material.map=own(tex(sugarscape(true)));dial.material.needsUpdate=true;dial.visible=true
 }
 if(k==='clock'&&extra){dial.material.map=own(picture(extra,{once:1,max:low?1024:0}));dial.material.needsUpdate=true;dial.visible=true;hands()}
 if(k==='sea'&&extra){const a=own(picture(extra)),b=own(picture(extra));a.repeat.setScalar(7);b.repeat.setScalar(4.6);for(const [f,t] of [[film,a],[film2,b]]){f.material.map=t;f.material.blending=T.AdditiveBlending;f.material.color.set('#8ffff0');f.material.opacity=.13;f.material.needsUpdate=true;f.scale.setScalar(60);f.position.set(0,.011,-5);f.visible=true}}
 if(k in DRIFT){const [blend,color,o,rep]=DRIFT[k],t=own(tex(veil(k),{wrap:1}));film.material.map=t;film.material.blending=blend?T.AdditiveBlending:T.NormalBlending;film.material.color.set(color);film.material.opacity=o;film.material.needsUpdate=true;t.repeat.setScalar(rep);film.scale.setScalar(60);film.position.set(0,.011,-5);film.visible=true}
 if(['forest','grave','ice','atelier'].includes(k)){const t=own(tex(veil(k),{wrap:1}));film.material.map=t;film.material.blending=k==='grave'?T.NormalBlending:T.AdditiveBlending;film.material.color.set(k==='grave'?'#b9a4e0':'#ffffff');film.material.opacity={forest:.16,grave:.4,ice:.34,atelier:.2}[k];film.material.needsUpdate=true;if(k==='atelier'){t.repeat.setScalar(1);film.scale.setScalar(13);film.position.set(-1.2,.009,-4.4)}else{t.repeat.setScalar(5);film.scale.setScalar(60);film.position.set(0,.011,-5)}film.visible=true}
 // the horizon
 const d=dome.material;if(k==='tower'){d.map=extra?own(picture(extra)):null;if(d.map){d.map.repeat.set(2,1)}dome.scale.set(1.25,2.7,1.25);dome.position.y=-44}else{const t=own(tex(sky(k),{wrap:1}));t.repeat.set(1,1);d.map=t;dome.scale.setScalar(1);dome.position.y=-9}d.color.set('#ffffff');d.needsUpdate=true;
 // things
 spots=SMALL[k].map((f,i)=>{const K=kit();f(K,dice(i*13+k.length*7));const g=K.done();g.userData.spin=K.spin;scene.add(g);return {g,l:g.userData.lights}});
 {const K=kit(([x,,z])=>k!=='candy'&&z>3.5&&Math.abs(x)<26);FAR[k](K,dice(99));far=K.done();
  for(const g of K.sections){far.add(g);far.userData.lights.push(...g.userData.lights);delete g.userData.lights}
  far.traverse(m=>{m.castShadow=false;m.receiveShadow=false});scene.add(far)}
 if(k==='tower'){const K=kit();K.add(ring(.62,.03,36),{c:'#ffd98a',as:'gloss'});K.add(ring(.56,.026,36),{rot:[PI/2,0,0],c:'#e0a24a',as:'gloss'});K.add(ring(.5,.024,36),{rot:[.8,.6,0],c:'#ffe6a0',as:'gloss'});K.add(ball(.13,14),{c:['#ffb03a','#fff6cf'],as:'shine'});K.add(ball(.06,9),{at:[.56,0,0],c:'#7fc8ff',as:'shine'});orrery=K.done();scene.add(orrery)}
 if(k==='grave'){bats=new T.Group();for(let i=0;i<4;i++){const g=new T.Group();for(const s of [-1,1]){const w=new T.BufferGeometry();w.setAttribute('position',new T.Float32BufferAttribute([0,0,-.12,s*.5,.0,-.2,s*.36,0,.1,0,0,-.12,s*.36,0,.1,s*.16,0,.04,0,0,-.12,s*.16,0,.04,0,0,.14],3));g.add(new T.Mesh(w,new T.MeshBasicMaterial({color:'#0c0618',side:T.DoubleSide})))}g.userData={p:i*1.6,v:.35+i*.06};bats.add(g)}scene.add(bats)}
 if(last)layout(last);return true
}
/* the free spots between the seats. o = {wide, n, lane: where the line of the cauldrons is, back: behind the seats, short} */
function layout(o){
 last=o;if(!spots.length)return;const big=id==='tower'?(o.wide?1.3:1):0,q=o.wide?1.3:1;dial.scale.setScalar(id==='candy'?72:DIAL*q);if(works)works.scale.set(q,1,q);base.scale.setScalar(big?23.4*big/76:1);far.scale.setScalar(big||1);far.position.set(0,0,big?4.7*(big-1):0);const L=o.lane,list=o.wide?[[-5.0,1.75,1.15],[5.2,1.9,1.15],[-10.9,1.6,1.3],[10.9,1.7,1.3],[-11.6,-6.4,1.2],[11.6,-6.6,1.2]]:[[-4.55,.85,1],[4.65,.95,1],[-4.8,-2.75,.92],[4.95,-2.6,.86],[-5.15,L+.55,.8],[5.2,L+.65,.8]];
 if(o.n===2&&!o.wide){list[4]=[-4.9,L-3.4,1.05];list[5]=[4.9,L-3.2,1.05]}
 glows=[];spots.forEach((s,i)=>{const [x,z,k]=list[i]||[0,0,0];s.g.visible=k>0;s.g.position.set(x,0,z);s.g.scale.setScalar(k||.001);if(!k)return;for(const l of s.l)glows.push({...l,x:x+l.x*k,y:l.y*k,z:z+l.z*k,size:l.size*k});if(s.g.userData.spin&&orrery){orrery.position.set(x,s.g.userData.spin[1]*k+.12*k,z);orrery.scale.setScalar(k)}});
 for(const l of far.userData.lights)if(glows.length<LN)glows.push(big>1?{...l,x:l.x*big,y:l.y*big,z:l.z*big+far.position.z,size:l.size*big}:l);glows=glows.slice(0,LN);lg.setDrawRange(0,glows.length);const c=new T.Color();glows.forEach((l,i)=>{lp.set([l.x,l.y,l.z],i*3);c.set(l.color);l.r=c.r;l.g=c.g;l.b=c.b;ls[i]=l.size});lg.attributes.position.needsUpdate=lg.attributes.aSize.needsUpdate=true;light(0)
}
function light(t){glows.forEach((l,i)=>{const f=l.mount&&!l.mount.visible?0:l.flick?1-l.flick*.3+l.flick*.3*(Math.sin(t*9.1+i*2.3)*.5+Math.sin(t*23+i*5.1)*.5):1;lc[i*3]=l.r*f;lc[i*3+1]=l.g*f;lc[i*3+2]=l.b*f});lg.attributes.color.needsUpdate=true}
function tick(t){
 if(!id)return;const A=PLACES[id].air,n=ag.drawRange.count;light(t);
 for(let i=0;i<n;i++){const [x,y,z,p,v]=mote[i];let X=x,Y,Z=z;
  if(A.kind==='rise'){const u=(y+t*v*.11)%1;Y=u*6.5;X+=Math.sin(t*v*2+p)*.5*(.3+u);Z+=Math.cos(t*v*1.6+p)*.4*u}
  else if(A.kind==='fall'){const u=(y+t*v*(A.leaf?.07:.10))%1;Y=6.2*(1-u);X+=Math.sin(t*v*(A.leaf?1.8:1.1)+p)*(A.leaf?1.1:.5)+u*1.2;Z+=Math.cos(t*v+p)*.5}
  else if(A.kind==='twinkle'){Y=.25+y*5+Math.sin(t*v*.7+p)*.3;X+=Math.sin(t*v*.3+p)*.6;if(Math.sin(t*v*3+p*7)<-.25)Y=-9}
  else{Y=.6+y*3+Math.sin(t*v*1.7+p)*.4;X+=Math.sin(t*v+p)*1.1;Z+=Math.cos(t*v*.8+p)*1.1}
  ap[i*3]=X;ap[i*3+1]=Y;ap[i*3+2]=Z}
 ag.attributes.position.needsUpdate=true;am.opacity=A.leaf?.9:A.bubble?.55:.6+.2*Math.sin(t*2);
 fire.intensity=(fire.userData.base||24)*(1+.15*Math.sin(t*9)+.1*Math.sin(t*23));
 if(works)turn();
 const f=film.material.map;if(film.visible&&f){if(id==='sakura')f.offset.set(Math.sin(t*.31)*.02,Math.cos(t*.23)*.016);else if(id==='candy')f.offset.set(t*.004,-t*.006);else if(id==='forest')f.offset.set(Math.sin(t*.35)*.018,Math.cos(t*.27)*.014);else if(id==='grave')f.offset.set(t*.010,t*.004);else if(id==='ice'){f.offset.set(Math.sin(t*.11)*.12,t*.012);film.material.opacity=.28+.10*Math.sin(t*.6)}else if(id==='sea'){f.offset.set(t*.017,t*.011);film2.material.map.offset.set(-t*.013,t*.009);film.material.opacity=.13+.035*Math.sin(t*1.3)}}
 if(under.visible){if(id==='lava'){under.material.map.offset.set(t*.012,Math.sin(t*.2)*.03+t*.006);under.material.color.setScalar(.86+.14*Math.sin(t*1.7))}else under.material.map.offset.set(t*.0030,t*.0012)}
 if(orrery){orrery.children.forEach(m=>{m.rotation.y=t*.45});orrery.rotation.set(.38,t*.2,.2)}
 if(bats)bats.children.forEach(b=>{const u=b.userData,a=t*u.v+u.p,r=11.5+Math.sin(a*.7)*1.6;b.position.set(Math.cos(a)*r,4.4+Math.sin(t*1.3+u.p)*.8,-6+Math.sin(a)*r);b.rotation.y=-a;const w=Math.sin(t*13+u.p)*.8;b.children[0].rotation.z=-w;b.children[1].rotation.z=w})
}
/* Reuse the stage's own props in a fixed-size grid. The seed belongs to
   the world tile, so visiting the same place again gives the same scene. */
const details={atelier:[3,0],forest:[1,4],tower:[4,5],grave:[2,3],lava:[1,4],ice:[2,1],sea:[0,2],sakura:[0,4],candy:[4,5],cloud:[2,1],desert:[4,1],clock:[3,5]};
const stars=new T.Mesh(new T.SphereGeometry(1,48,32),dome.material);
stars.renderOrder=-9;stars.visible=false;scene.add(stars);
const dummy=new T.Object3D(),clipSpace=new T.Matrix4(),bounds=new T.Frustum(),ballTest=new T.Sphere();
let groups=[],cell='';
const lastView=new T.Matrix4(),lastProj=new T.Matrix4();
function releaseGrid(){
 for(const group of groups)for(const m of group){scene.remove(m);m.dispose()}
 groups=[];cell=''
}
function landscape(x,z,d,camera){
 const r=low?3:4,key=[x,z,d].join();
 if(key===cell&&lastView.equals(camera.matrixWorldInverse)&&lastProj.equals(camera.projectionMatrix))return;
 lastView.copy(camera.matrixWorldInverse);lastProj.copy(camera.projectionMatrix);
 bounds.setFromProjectionMatrix(clipSpace.multiplyMatrices(lastProj,lastView));
 cell=key;
 if(!groups.length)groups=details[id].map(j=>spots[j].g.children.map(obj=>{
  const copy=new T.InstancedMesh(obj.geometry,obj.material,2*(2*r+1)**2);
  copy.frustumCulled=false;scene.add(copy);return copy
 }));
 for(const group of groups)for(const m of group)m.count=0;
 // Blend neighbouring distances so a small pinch does not replace
 // the entire horizon at once. Taper the outermost tiles during pans.
 const scale=Math.max(0,Math.log2(d/51)),tier=Math.floor(scale);
 const mix=T.MathUtils.smoothstep(scale-tier,0,.55);
 for(let layer=0;layer<2;layer++){
  const weight=layer?mix:1-mix;if(weight<.001)continue;
  const step=16*2**(tier+layer),u=Math.round(x/step),v=Math.round(z/step);
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
  const a=u+i,b=v+j,R=dice(Math.imul(a,182527)^Math.imul(b,76463)^id.length);
  const X=(a+.64*R()-.32)*step,Z=(b+.64*R()-.32)*step;
  if(Math.hypot(X,Z)<Math.max(id==='candy'?41:29,.65*step))continue;
  const border=Math.max(Math.abs(a-x/step),Math.abs(b-z/step));
  const fade=1-T.MathUtils.smoothstep(border,r-.36,r+.5);
  const group=groups[R()>.5?1:0],s=(.10+.18*R())*step*weight*fade;
  if(s<.01)continue;
  dummy.position.set(X,id==='tower'?-s*(1+R()):0,Z);
  ballTest.center.copy(dummy.position);ballTest.radius=2.4*s;
  if(!bounds.intersectsSphere(ballTest))continue;
  dummy.rotation.y=R()*2*PI;dummy.scale.setScalar(s);dummy.updateMatrix();
  for(const m of group)m.setMatrixAt(m.count++,dummy.matrix)
 }
 }
 for(const group of groups)for(const m of group)m.instanceMatrix.needsUpdate=true
}
/* Keep UVs fixed in world space, even when the ground plane is recycled.
   Its edge stays beyond the fog, including the corners on wide screens. */
function surround(camera,d,free,x,z){
 if(!id||!far)return;
 const P=PLACES[id],eye=camera.position,extra=Math.max(0,d-24);
 const reach=P.far[1]+1.7*extra,radius=reach*Math.hypot(1,Math.tan(camera.fov*PI/360)*Math.hypot(1,camera.aspect))*1.1;
 scene.fog.near=P.far[0]+extra;scene.fog.far=reach;
 const clip=Math.max(160,radius*2),near=Math.max(.08,d*.003);
 if(camera.far!==clip||camera.near!==near){
  camera.far=clip;camera.near=near;camera.updateProjectionMatrix()
 }
 far.visible=id==='candy'||free||eye.y<d*.9;
 if(id==='candy'){
  const dx=eye.x-x,dz=eye.z-z,len=Math.hypot(dx,dz)||1;
  for(const g of far.children){
   const b=g.userData.bounds;if(!b)continue;
   const u=b.x-x,v=b.z-z,along=(u*dx+v*dz)/len,across=Math.abs(u*dz-v*dx)/len;
   // Keep the near side of the plaza visible while orbiting. When the
   // building itself is the focus of a pan it remains in view.
   const entry=Math.max(0,along-b.r);
   g.visible=along<=0||entry>len||across>b.r+2.8||entry*eye.y/len>b.h+1;
  }
 }
 stars.visible=id==='tower';dome.visible=!stars.visible;
 if(stars.visible){stars.position.copy(eye);stars.scale.setScalar(radius)}
 else{
  const s=radius/52;
  dome.scale.set(s,s*(id==='candy'?.78:1.35),s);dome.position.set(eye.x,eye.y+(id==='candy'?3.1:6)*s,eye.z+5*s)
 }
 const snap=(a,n)=>Math.round(a/n)*n;
 if(P.size){
  const n=P.size,span=Math.ceil((2*radius+2*n)/76)*76;
  base.scale.setScalar(span/76);base.position.set(snap(eye.x,n),0,snap(eye.z,n));
  for(const t of [base.material.map,base.material.normalMap])if(t){
   t.repeat.setScalar(span/n);
   t.offset.set(.5+((P.at?-P.at[0]:38)-span/2)/n,.5+((P.at?P.at[1]:38)-span/2)/n)
  }
 }
 if(under.visible){
  const cloud=id==='cloud',initial=cloud?10.4:11,n=(cloud?304:76)/initial;
  const rep=initial+2*Math.max(0,Math.ceil(radius/n+.5-initial/2));
  under.scale.setScalar(rep*n/76);under.material.map.repeat.setScalar(rep);
  under.position.x=snap(eye.x,n);under.position.z=snap(eye.z,n)
 }
 if(free)landscape(x,z,d,camera);
 for(const group of groups)for(const m of group)m.visible=free
}
return {set,load,layout,tick,surround,get fog(){return id?PLACES[id].fog:'#1a0b22'},get id(){return id},parts:()=>({base,dome,far,spots,lamps,air})}
}
