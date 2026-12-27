/* ワーリング・ウィッチクラフト — the places where the table can stand: ground, light, air, and what stands around it. scene.js calls set(id)
   with the names below, layout() whenever the seats have moved, and tick() before every picture. The grounds are pictures in field/
   (painted by field/make/ground.py); everything else is built here out of simple shapes, merged into a few meshes. Nothing in here takes
   part in the game: no taps, no rules. */
const V='?v=1',DIR='field/';
export const PLACES={
 atelier:{fog:'#1c0b1f',far:[27,64],hemi:['#ffe3d0','#3a1b52',1.3],sun:['#ffe9cc',2.0],fire:['#ff8a3c',26],rune:['#ffcf90',.30],size:9.6,rough:.66,bump:.9,air:{kind:'drift',color:'#ffc46b',size:.15,n:.8}},
 forest:{fog:'#081a1c',far:[24,58],hemi:['#c8ecff','#17402c',1.35],sun:['#d3e8ff',1.9],fire:['#62f0b0',15],rune:['#8dffc4',.30],size:9,rough:.9,bump:1.1,air:{kind:'drift',color:'#c8ff7a',size:.2,n:1.25}},
 tower:{fog:'#0b0a28',far:[40,120],hemi:['#dcd8ff','#2a2370',1.45],sun:['#f1ecff',1.9],fire:['#9a8cff',18],rune:['#ffe3a0',.0],size:0,rough:.52,bump:.9,air:{kind:'twinkle',color:'#dfe6ff',size:.19,n:1.3}},
 grave:{fog:'#150c24',far:[23,56],hemi:['#dcc8ff','#3a2036',1.3],sun:['#d9ccff',1.7],fire:['#ff8b2a',24],rune:['#d59bff',.26],size:9,rough:.93,bump:1.2,air:{kind:'fall',color:'#ff9a3a',size:.17,n:.7,leaf:1}},
 lava:{fog:'#1d0808',far:[24,60],hemi:['#ffd9c0','#5a1408',1.15],sun:['#ffdcc4',1.75],fire:['#ff5a1e',42],rune:['#ff9a4a',.30],size:9.5,rough:.86,bump:1.3,air:{kind:'rise',color:'#ff8a34',size:.15,n:1.5}},
 ice:{fog:'#0c2340',far:[26,62],hemi:['#e0f4ff','#1f4a78',1.15],sun:['#e4f6ff',1.55],fire:['#6fd8ff',5],rune:['#c4f6ff',.2],size:10.5,rough:.34,bump:.8,tint:'#c3cddd',air:{kind:'fall',color:'#ffffff',size:.13,n:2.4}},
 sea:{fog:'#06262f',far:[20,50],hemi:['#c6fff2','#0f4a55',1.4],sun:['#d6fff0',1.9],fire:['#4fe0d0',18],rune:['#a4ffe8',.28],size:9.5,rough:.88,bump:1.0,air:{kind:'rise',color:'#d4fffa',size:.17,n:1.1,bubble:1}}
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
function stone(r,R,d=1,k=.3){const g=new T.IcosahedronGeometry(r,d),p=g.attributes.position,m=new Map();for(let i=0;i<p.count;i++){const id=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(3)).join();if(!m.has(id))m.set(id,1-k/2+R()*k);const f=m.get(id);p.setXYZ(i,p.getX(i)*f,p.getY(i)*f*.8,p.getZ(i)*f)}return g}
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
const cap=(K,R,x,z,h,r,c,dots,lit)=>K.in({at:[x,0,z],rot:[(R()-.5)*.22,R()*6,(R()-.5)*.22]},K=>{
 K.add(lathe([[r*.34,0],[r*.24,h*.12],[r*.17,h*.55],[r*.2,h*.98],[0,h]],12),{c:lit?['#8fc9c0','#eafff4']:['#b99a78','#fff3dc']});
 K.add(lathe([[r*.9,h-.03],[r,h-.02],[r*.97,h+r*.08],[r*.74,h+r*.36],[r*.38,h+r*.56],[0,h+r*.62]],20),{c:lit?[c[1],c[0]]:c,as:lit?'shine':'gloss'});K.add(lathe([[0,h+r*.1],[r*.2,h+r*.1],[r*.92,h-.03]],16),{c:lit?c[1]:'#e8cfae'});
 for(let i=0;i<dots;i++){const t=i?.36+R()*.42:0,a=i*2.4+R()*.5,x=Math.sin(t*PI/2)*r*.98,y=h+r*.62*Math.cos(t*PI/2);K.add(ball(r*(.07+R()*.07),8).scale(1,.45,1),{at:[Math.cos(a)*x,y,Math.sin(a)*x],rot:[Math.sin(a)*t*1.1,0,-Math.cos(a)*t*1.1],c:lit?'#ffffff':'#fff4e0',as:lit?'shine':'matt'})}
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
const spire=(K,R,h,r,c,o={})=>K.in(o,K=>{K.add(cyl(r*.86,r,h*.7,6),{c:[c[0],c[1]],as:'gloss',flat:1});K.add(cone(r*.86,h*.34,6),{at:[0,h*.7,0],c:[c[1],c[2]],as:'gloss',flat:1})});
const cluster=(K,R,n,h,c,lit)=>{for(let i=0;i<n;i++){const a=i*2.4+R(),d=i?.16+.13*Math.sqrt(i):0,k=i?.42+R()*.4:1;spire(K,R,h*k,h*(.12+R()*.05),c,{at:[Math.cos(a)*d*h,0,Math.sin(a)*d*h],rot:[Math.sin(a)*(i?.5:.06),R()*3,-Math.cos(a)*(i?.5:.06)]})}if(lit)K.light(0,h*.5,0,h*4,lit,.12)};
const pine=(K,R,h,x,z)=>K.in({at:[x,0,z],rot:[0,R()*6,0]},K=>{K.add(cyl(h*.03,h*.045,h*.2,7),{c:'#4a3026'});for(let i=0;i<4;i++){const y=h*(.13+i*.2),r=h*(.31-i*.062);K.add(cone(r,h*.34,9),{at:[0,y,0],rot:[0,i,0],c:['#1d4a4c','#3d7f78'],flat:1});K.add(cone(r*.8,h*.255,9),{at:[(R()-.5)*.03,y+h*.092,0],rot:[0,i+.4,0],c:['#c6e2f2','#ffffff'],flat:1})}});
const hat=(K,o,c='#4b2a7a',b='#ffb52e')=>K.in(o,K=>{K.add(lathe([[0,.02],[.5,0],[.52,.03],[.3,.07],[0,.08]],22),{c});K.add(lathe([[.29,.05],[.22,.3],[.13,.52],[.05,.7],[0,.74]],14),{c:[c,'#7a52b8']});K.add(cone(.055,.24,7),{at:[0,.68,0],rot:[0,0,-.9],c:'#7a52b8'});K.add(cyl(.27,.295,.08,16),{at:[0,.075,0],c:b,as:'gloss'});K.add(block(.13,.09,.02),{at:[0,.072,.28],c:'#fff0b0',as:'gloss'})});
const coralTree=(K,R,h,c,x=0,z=0)=>K.in({at:[x,0,z]},K=>branch(K,R,[0,0,0],[0,1,0],h*.36,h*.085,3,{c,n:6,tip:(b,r)=>K.add(ball(r*1.25,7),{at:b,c:c[1]})}));
const barnacle=(K,R,r,x,z,c)=>K.in({at:[x,0,z]},K=>{K.add(stone(r,R,3,.10),{c,jit:.12});for(let i=0;i<9;i++){const a=R()*6.3,t=R()*1.1;K.add(ring(r*.14,r*.04,9),{at:[Math.cos(a)*Math.sin(t)*r,Math.cos(t)*r*.8,Math.sin(a)*Math.sin(t)*r],rot:[PI/2-Math.sin(a)*t,0,Math.cos(a)*t],c:'#ffe3d4'})}});

/* ------------------------------------------------------------------ what stands around the table in each place. small: things for the free spots
   between the seats, most important first. far: the ring behind everything, seen when the view is tilted */
const SMALL={
 atelier:[(K,R)=>{wax(K,R,.78,.17,-.15,-.35);wax(K,R,.52,.2,.36,-.05);wax(K,R,.32,.15,-.32,.22);K.in({at:[.1,0,.55],rot:[0,.5,0]},K=>tome(K,R,.9,.17,.62,'#7a2348',0,0))},
  (K,R)=>K.in({rot:[0,-.32,0]},K=>openBook(K,R)),
  (K,R)=>{K.in({at:[-.34,0,-.2]},K=>flask(K,R,0,'#b03ce0','#e6b0ff',1.15));K.in({at:[.36,0,-.32]},K=>flask(K,R,1,'#1fb89a','#b4ffe8',1.2));K.in({at:[.12,0,.38]},K=>flask(K,R,2,'#f0692a','#ffd0a0',1.05))},
  (K,R)=>{tome(K,R,1,.2,.72,'#28536e',0,.2);tome(K,R,.92,.17,.66,'#7a2348',.2,-.25);tome(K,R,.8,.16,.58,'#4d6a2e',.37,.4);K.in({at:[0,.53,0]},K=>wax(K,R,.36,.14))},
  (K,R)=>{for(let i=0;i<4;i++)K.in({at:[-.1+R()*.2,.09,-.4+i*.24],rot:[0,.5+R()*.4,PI/2]},K=>{K.add(cyl(.085,.085,1.05,10).translate(0,-.52,0),{c:'#f0dcae'});K.add(cyl(.09,.09,.09,10).translate(0,-.05,0),{c:'#b8324a'})});wax(K,R,.42,.16,.55,.35)},
  (K,R)=>{K.in({at:[0,0,0]},K=>flask(K,R,2,'#3f7fe0','#cfe4ff',1.3));wax(K,R,.6,.17,-.55,.2);wax(K,R,.3,.15,.5,.4)}],
 forest:[(K,R)=>{cap(K,R,0,-.1,.62,.52,['#ff4fa8','#ffc0e6'],7,1);cap(K,R,.55,.28,.34,.3,['#ff6fbf','#ffd6ee'],4,1);cap(K,R,-.5,.34,.26,.24,['#c86bff','#ecd0ff'],4,1);fernBush(K,R,7,.7,['#1f5a3a','#5fae5a'],-.35,-.5)},
  (K,R)=>{cap(K,R,-.1,0,.5,.55,['#c81f2c','#ff6a4a'],9);cap(K,R,.52,.32,.3,.32,['#d22c30','#ff7a52'],6);cap(K,R,-.55,.4,.2,.22,['#c81f2c','#ff6a4a'],4);K.add(stone(.3,R),{at:[.45,.05,-.45],c:['#3b4a48','#7d9184'],flat:1,jit:.08})},
  (K,R)=>{cap(K,R,0,0,.8,.46,['#22d0d8','#c4fff4'],6,1);cap(K,R,-.42,.3,.44,.28,['#2fe0b8','#d0fff0'],4,1);cap(K,R,.42,.2,.3,.22,['#33c8ff','#d4f4ff'],3,1);fernBush(K,R,6,.55,['#1c5040','#54a068'],.3,-.45)},
  (K,R)=>{K.add(cyl(.52,.66,.42,13),{c:['#3a271e','#6d4c34'],jit:.1});for(let i=0;i<4;i++)K.add(cyl(.5-i*.12,.5-i*.12,.012,18),{at:[0,.42+i*.006,0],c:i%2?'#a97c4d':'#d9b17a'});for(let i=0;i<5;i++){const a=i*1.26+.3;limb(K,[Math.cos(a)*.5,.14,Math.sin(a)*.5],[Math.cos(a)*.98,-.02,Math.sin(a)*.98],.14,.05,{c:['#33231b','#5c4030']})}cap(K,R,.3,.18,.62,.15,['#ffb03a','#fff0b0'],0,1);cap(K,R,.16,.36,.55,.11,['#ffb03a','#fff0b0'],0,1)},
  (K,R)=>{fernBush(K,R,11,1.05,['#1d5a3e','#74c060']);fernBush(K,R,7,.6,['#2f7a48','#9ade78'])},
  (K,R)=>{for(let i=0;i<3;i++)K.add(stone(.44-i*.1,R),{at:[(i-1)*.52,.08,R()*.4],c:['#37463f','#83987f'],flat:1,jit:.08});cap(K,R,.1,.5,.3,.22,['#9a6bff','#e0d0ff'],3,1);fernBush(K,R,6,.55,['#1f5a3a','#5fae5a'],-.3,.4)}],
 tower:[(K,R)=>{K.add(cyl(.34,.42,.12,18),{c:'#8a6426',as:'gloss'});K.add(cyl(.05,.05,.4,9),{at:[0,.1,0],c:'#e0a24a',as:'gloss'});K.spin=[0,.95,0]},
  (K,R)=>{for(let i=0;i<3;i++){const a=i*2.094;limb(K,[0,.75,0],[Math.cos(a)*.5,0,Math.sin(a)*.5],.04,.03,{c:['#7a4a2a','#a8703f']})}K.in({at:[0,.8,0],rot:[0,.7,0]},K=>K.in({rot:[0,0,1.02]},K=>{K.add(cyl(.17,.17,.62,16).translate(0,-.1,0),{c:['#c8872f','#ffd98a'],as:'gloss'});K.add(cyl(.12,.12,.5,16).translate(0,-.55,0),{c:['#7a4a1c','#c8872f'],as:'gloss'});K.add(cyl(.205,.205,.06,16),{at:[0,.5,0],c:'#ffe6a0',as:'gloss'});K.add(cyl(.165,.165,.01,16),{at:[0,.562,0],c:'#a8c8ff',as:'shine'});K.add(cyl(.14,.14,.05,16),{at:[0,-.08,0],c:'#ffe6a0',as:'gloss'})}))},
  (K,R)=>{K.add(lathe([[0,0],[.4,0],[.4,.07],[.24,.14],[.2,.3],[.28,.36],[0,.36]],18),{c:['#5a3a8a','#c9a2ff'],as:'gloss'});K.add(ball(.44,24),{at:[0,.72,0],c:['#3b56d8','#c8f0ff'],as:'gloss'});for(let i=0;i<9;i++){const a=R()*6.3,u=R()*2-1,r=.45;K.add(new T.OctahedronGeometry(.022+R()*.02),{at:[Math.cos(a)*r*Math.sqrt(1-u*u),.72+u*r,Math.sin(a)*r*Math.sqrt(1-u*u)],c:'#ffffff',as:'shine'})}K.light(0,.74,0,2.7,'#7fa8ff',.12)},
  (K,R)=>{tome(K,R,1,.2,.72,'#28306e',0,-.2);tome(K,R,.86,.17,.62,'#5a2a7a',.2,.25);K.in({at:[0,.37,0],rot:[0,.2,0]},K=>{K.add(ring(.26,.02),{at:[0,.3,0],c:'#ffd98a',as:'gloss'});K.add(ball(.15,14),{at:[0,.3,0],c:['#e0903a','#ffe0a0'],as:'gloss'})})},
  (K,R)=>cluster(K,R,6,.95,['#4a3fb8','#8f8aff','#e6e4ff'],'#8a86ff'),
  (K,R)=>{for(let i=0;i<3;i++)K.in({at:[(i-1)*.46,0,(i%2)*.36],rot:[0,i,0]},K=>{K.add(cyl(.1,.14,.36+i*.14,9),{c:['#3a3f7a','#8a90d0']});K.add(new T.OctahedronGeometry(.13),{at:[0,.62+i*.14,0],c:'#fff2b8',as:'shine'});K.light(0,.62+i*.14,0,1.7,'#ffd98a',.3)})}],
 grave:[(K,R)=>{pumpkin(K,R,.52,0,0,1,.35);pumpkin(K,R,.3,.62,.42,1,-.2);pumpkin(K,R,.24,-.52,.5,0)},
  (K,R)=>{pumpkin(K,R,.46,.1,.1,1,-.45);K.in({at:[-.55,0,.3],rot:[0,.4,0]},K=>wax(K,R,.4,.15));K.in({at:[-.35,0,-.35]},K=>wax(K,R,.62,.15))},
  (K,R)=>{tomb(K,R,1.15,0,-.1,.25);K.in({at:[.5,0,.55]},K=>{K.add(ball(.2,14).scale(1,.92,1.08),{at:[0,.2,0],c:['#cbbfae','#f7efdf']});K.add(block(.2,.1,.16),{at:[0,.03,.1],c:'#e0d4c0'});for(const s of [-1,1])K.add(ball(.06,8),{at:[s*.08,.22,.17],c:'#1d1226'});K.add(cone(.025,.05,4),{at:[0,.13,.205],c:'#1d1226'})})},
  (K,R)=>{tomb(K,R,.95,-.2,-.1,-.3);pumpkin(K,R,.28,.5,.35,1,-.3)},
  (K,R)=>{K.add(cyl(.05,.06,1.15,7),{c:'#2a2438'});K.in({at:[0,1.05,0]},K=>{K.add(cyl(.17,.12,.3,6),{c:'#ffd070',as:'shine'});for(let i=0;i<6;i++){const a=i*PI/3;limb(K,[Math.cos(a)*.13,0,Math.sin(a)*.13],[Math.cos(a)*.18,.32,Math.sin(a)*.18],.016,.016,{c:'#1d1826',n:4})}K.add(cone(.25,.2,6),{at:[0,.3,0],c:'#2a2438'});K.light(0,.16,0,3.4,'#ffa63a',.35)});K.add(stone(.26,R),{at:[.25,.02,.15],c:['#3d3850','#77708e'],flat:1})},
  (K,R)=>{for(let i=0;i<4;i++)wax(K,R,.24+R()*.44,.13+R()*.05,(i%2-.5)*.62+R()*.1,((i/2|0)-.5)*.6)}],
 lava:[(K,R)=>{cluster(K,R,7,1.15,['#ff6a1e','#2a1a28','#8a7088'],'#ff5a1e')},
  (K,R)=>{for(let i=0;i<4;i++)K.add(cyl(.27,.29,.2+R()*.55,6),{at:[(i%2)*.5-.25+(i>1)*.24,0,(i/2|0)*.44-.2],rot:[0,.2,0],c:['#7a2a14','#5a4650'],flat:1,jit:.06});K.light(0,.05,.3,2.6,'#ff5a1e',.3)},
  (K,R)=>{K.add(lathe([[.75,0],[.55,.3],[.34,.56],[.26,.6],[.2,.5],[0,.48]],13),{c:['#3a2028','#7a5a5c'],flat:1,jit:.1});K.add(cyl(.2,.2,.01,12),{at:[0,.5,0],c:'#ffe27a',as:'shine'});for(let i=0;i<4;i++){const a=i*1.7+.4;K.add(blade(.52,.12,-.0,.5),{at:[Math.cos(a)*.26,.58,Math.sin(a)*.26],rot:[0,-a,-.86],c:'#ff8a1e',as:'shine'})}K.light(0,.62,0,3.4,'#ff6a1e',.4)},
  (K,R)=>{for(let i=0;i<5;i++)K.add(stone(.2+R()*.26,R,1,.4),{at:[(R()-.5)*1.2,.06,(R()-.5)*1.1],c:['#7a2410','#4c3a42'],flat:1,jit:.1});K.light(0,.1,0,2.4,'#ff4a14',.35)},
  (K,R)=>cluster(K,R,5,.85,['#ff8a2a','#3a2030','#9a7a90'],'#ff6a1e'),
  (K,R)=>{for(let i=0;i<3;i++)K.add(cyl(.3,.33,.25+i*.24,6),{at:[(i-1)*.5,0,(i%2)*.3],c:['#7a2a14','#54424c'],flat:1,jit:.06})}],
 ice:[(K,R)=>{K.add(ball(.5,16),{at:[0,.38,0],c:['#a8cce6','#ffffff']});K.add(ball(.34,16),{at:[0,1.0,.02],c:['#c4def0','#ffffff']});hat(K,{at:[0,1.24,-.02],rot:[-.16,0,.12],s:.92});for(const s of [-1,1]){K.add(ball(.035,7),{at:[s*.12,1.12,.3],c:'#1a1426'});limb(K,[s*.4,.55,.05],[s*.86,.86,.18],.03,.018,{c:'#5a3c2a',n:5});limb(K,[s*.72,.76,.14],[s*.84,.7,.3],.018,.012,{c:'#5a3c2a',n:5})}K.add(cone(.05,.3,8),{at:[0,1.02,.32],rot:[1.45,0,0],c:['#ff7a1e','#ffb05a']});for(let i=0;i<3;i++)K.add(ball(.04,7),{at:[0,.36+i*.15,.49-Math.abs(i-1)*.03],c:'#1a1426'})},
  (K,R)=>cluster(K,R,7,1.1,['#2f8fd0','#8fe0ff','#ffffff'],'#5fd0ff'),
  (K,R)=>{pine(K,R,1.5,-.1,-.1);pine(K,R,1,.55,.35)},
  (K,R)=>{cluster(K,R,5,.8,['#4a7ae0','#a8c8ff','#ffffff'],'#7fa8ff');K.add(ball(.6,14).scale(1.2,.24,.9),{at:[.3,0,.4],c:['#a4c8e2','#ffffff']})},
  (K,R)=>{for(let i=0;i<4;i++)K.add(ball(.3+R()*.3,13).scale(1.25,.42,1),{at:[(R()-.5)*1,0,(R()-.5)*.8],c:['#9cc4e0','#ffffff']});pine(K,R,.8,.1,-.1)},
  (K,R)=>{K.add(lathe([[.3,0],[.3,.1],[.2,.16],[.12,.5],[.17,.54],[.17,.6],[0,.6]],8),{c:['#7fb4d8','#e8fbff'],as:'gloss',flat:1});K.add(new T.OctahedronGeometry(.24),{at:[0,.92,0],c:['#7fe0ff','#ffffff'],as:'shine'});K.light(0,.92,0,3,'#7fe0ff',.2)}],
 sea:[(K,R)=>{coralTree(K,R,1.25,['#c8364a','#ff8f7a'],-.1,-.1);coralTree(K,R,.8,['#d8641e','#ffc07a'],.55,.35);barnacle(K,R,.26,-.5,.5,['#7a3f8a','#d8a0e0'])},
  (K,R)=>K.in({rot:[0,-.35,0]},K=>{K.add(block(1.06,.44,.66),{c:['#4a2a1c','#8a5430'],jit:.06});K.in({at:[0,.44,-.33],rot:[-1.0,0,0]},K=>{K.add(new T.CylinderGeometry(.33,.33,1.06,14,1,false,0,PI).rotateZ(PI/2).rotateX(-PI/2).translate(0,0,.33),{c:['#5c3420','#a0683c']})});for(const s of [-.4,.4])K.add(block(.07,.46,.69),{at:[s,0,0],c:'#e6b755',as:'gloss'});for(let i=0;i<34;i++)K.add(cyl(.075,.075,.022,9),{at:[(R()-.5)*.9,.4+R()*.13,(R()-.5)*.5],rot:[(R()-.5)*1.2,0,(R()-.5)*1.2],c:['#e0a028','#ffe48a'],as:'gloss'});K.add(new T.OctahedronGeometry(.1),{at:[.2,.58,.1],c:'#ff4f7a',as:'shine'});K.add(new T.OctahedronGeometry(.08),{at:[-.22,.57,-.05],c:'#5fffd0',as:'shine'});K.light(0,.6,0,2.4,'#ffd060',.15)}),
  (K,R)=>{for(let i=0;i<7;i++)K.add(blade(.95+R()*.5,.16,.55+R()*.3,.62,8),{at:[0,0,0],rot:[0,i*.9+R()*.4,0],c:['#17614c','#6fd08a']});barnacle(K,R,.34,.35,.4,['#a83f5a','#ffb0b0'])},
  (K,R)=>{barnacle(K,R,.46,-.1,0,['#3f5fa0','#a8d0f0']);barnacle(K,R,.28,.5,.3,['#c8643a','#ffc89a']);coralTree(K,R,.75,['#7a3fc8','#d8a8ff'],-.55,.45)},
  (K,R)=>{K.in({rot:[0,.4,1.18],at:[-.4,.28,0]},K=>{K.add(cyl(.27,.3,1.25,14),{c:['#6f9a94','#cfe6d8'],flat:1});K.add(cyl(.36,.36,.12,14),{at:[0,1.25,0],c:'#cfe6d8'})});coralTree(K,R,.55,['#c8364a','#ff8f7a'],.5,.45)},
  (K,R)=>{K.in({at:[0,.1,0]},K=>{K.add(new T.SphereGeometry(.5,20,9,0,PI*2,0,PI*.5).scale(1,.42,.86),{at:[0,-.08,0],rot:[PI,0,0],c:['#f2b7c4','#fff0f2']});K.in({at:[0,.0,-.42],rot:[-.85,0,0]},K=>K.add(new T.SphereGeometry(.5,20,9,0,PI*2,0,PI*.5).scale(1,.4,.86).translate(0,0,.42),{c:['#e08aa4','#ffd8e0']}));K.add(ball(.15,14),{at:[0,.1,.1],c:['#e8e0f8','#ffffff'],as:'gloss'});K.light(0,.12,.1,1.8,'#ffe8ff',.1)})}]
};
const FAR={
 atelier(K,R){for(let i=0;i<15;i++){const a=-PI*.98+i*PI*.96/14,r=21+R()*1.5;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[0,-a-PI/2,0]},K=>{const w=4.3,h=9+R()*2.5;K.add(block(w,h,1),{c:['#2a1420','#4c2a30']});for(let j=0;j<5;j++){const y=.7+j*1.75;K.add(block(w-.5,1.3,.2),{at:[0,y,.45],c:'#140a12'});let x=-w/2+.35;while(x<w/2-.45){const b=.14+R()*.2,t=.7+R()*.5;if(R()<.86)K.add(block(b,t,.34),{at:[x+b/2,y,.62],rot:[0,0,R()<.12?.16:0],c:['#7a2348','#28536e','#4d6a2e','#8a5a24','#4a2f78','#8f3324'][R()*6|0]});x+=b+.03}if(R()<.4)K.in({at:[(R()-.5)*2,y,.85]},K=>{K.add(cyl(.14,.14,.5,8),{c:'#fff0cc'});flame(K,.5,1.7)})}})}for(let i=0;i<9;i++){const a=i*.7+.3,r=14+R()*3;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5]},K=>{K.add(cyl(.09,.3,3.4,8),{c:'#3a2a3a',as:'gloss'});K.in({at:[0,3.4,0]},K=>{K.add(lathe([[0,0],[.42,.04],[.5,.14],[.44,.14],[0,.1]],14),{c:'#e0a24a',as:'gloss'});wax(K,R,.7,.2)})})}},
 forest(K,R){for(let i=0;i<30;i++){const a=i*2*PI/30+R()*.12,r=17+R()*13,h=13+R()*8,w=.65+R()*.75;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[(R()-.5)*.1,R()*6,(R()-.5)*.1]},K=>{K.add(cyl(w*.5,w,h,9),{c:['#122420','#24463e'],jit:.1});for(let j=0;j<5;j++){const b=j*1.26+R();limb(K,[Math.cos(b)*w*.7,.9,Math.sin(b)*w*.7],[Math.cos(b)*w*2.3,-.1,Math.sin(b)*w*2.3],w*.34,w*.1,{c:'#152a24',n:5})}for(let j=0;j<3;j++)K.add(stone(2.3+R()*1.9,R,1,.34),{at:[(R()-.5)*3.6,h-R()*3.4,(R()-.5)*3.6],c:['#0d2c26','#235444'],flat:1,jit:.12})})}for(let i=0;i<13;i++){const a=i*2.4,r=13.5+R()*6;cap(K,R,Math.cos(a)*r,Math.sin(a)*r-5,1.2+R()*2.4,.8+R()*1.1,[['#ff4fa8','#ffc0e6'],['#22d0d8','#c4fff4'],['#9a6bff','#e0d0ff']][i%3],7,1)}for(let i=0;i<16;i++){const a=R()*6.3,r=13+R()*8;fernBush(K,R,8,1.8,['#164234','#3f8a58'],Math.cos(a)*r,Math.sin(a)*r-5)}},
 tower(K,R){K.add(cyl(11.62,11.1,1.5,72),{at:[0,-1.54,-4.7],c:['#0f1032','#3c4286']});for(let i=0;i<12;i++){const a=i*PI/6+.26,r=12.6,h=i%3===1?1.4+R()*1.6:5.4;K.in({at:[Math.cos(a)*r,-.2,Math.sin(a)*r-4.7]},K=>{K.add(cyl(.72,.8,.5,14),{c:['#23265c','#5a60a8']});K.add(cyl(.46,.52,h,12),{at:[0,.5,0],c:['#3a3f80','#8f95d8'],flat:1});if(h>5){K.add(cyl(.76,.56,.45,14),{at:[0,h+.4,0],c:'#c89a4a',as:'gloss'});K.add(new T.OctahedronGeometry(.5),{at:[0,h+1.6,0],c:['#ffd070','#fffbe0'],as:'shine'});K.light(0,h+1.6,0,5,'#ffd98a',.2)}})}for(let i=0;i<14;i++){const a=R()*6.3,r=21+R()*17;K.add(stone(1.2+R()*2.4,R,1,.45),{at:[Math.cos(a)*r,-7+R()*15,Math.sin(a)*r-5],c:['#17164a','#5058a8'],flat:1,jit:.1})}K.add(ball(4.6,28),{at:[-17,13,-34],c:['#8a3f7a','#ffb48a']});K.in({at:[-17,13,-34],rot:[1.25,0,.35]},K=>{K.add(new T.RingGeometry(6,8.6,48),{c:'#d8a8ff',as:'shine'})})},
 grave(K,R){for(let i=0;i<9;i++){const a=-PI+i*PI/8+(R()-.5)*.2,r=17+R()*7;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-4]},K=>branch(K,R,[0,0,0],[(R()-.5)*.16,1,0],3.4+R()*1.5,.5,3,{c:['#150d22','#33244a'],n:6}))}for(let i=0;i<22;i++){const a=R()*6.3,r=12.8+R()*7;tomb(K,R,1.4+R()*1.1,Math.cos(a)*r,Math.sin(a)*r-5,(R()-.5)*.8,-.1)}for(let i=0;i<9;i++){const a=i*.72,r=12.6+R()*3;pumpkin(K,R,.6+R()*.5,Math.cos(a)*r,Math.sin(a)*r-5,1,(R()-.5)*.8)}for(let i=0;i<46;i++){const a=i*2*PI/46,r=24;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[0,-a-PI/2,0]},K=>{for(const x of [-1.1,0,1.1]){K.add(cyl(.07,.07,2.9,5),{at:[x,0,0],c:'#1b1430'});K.add(cone(.16,.4,4),{at:[x,2.9,0],c:'#3a2d58'})}K.add(block(3.4,.1,.08),{at:[0,2.3,0],c:'#1b1430'});K.add(block(3.4,.1,.08),{at:[0,.6,0],c:'#1b1430'})})}},
 lava(K,R){for(let i=0;i<64;i++){const a=i*2.4,r=15.5+Math.sqrt(i)*1.9,h=.8+R()*R()*(3+r*.32);K.add(cyl(1.0,1.06,h,6),{at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[0,.3,0],c:['#6a2010','#4a3640'],flat:1,jit:.05})}for(let i=0;i<11;i++){const a=i*.61+R()*.2,r=17+R()*9;spire(K,R,6+R()*6,1.0+R()*.6,['#ff5a1e','#2a1620','#5c4450'],{at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[(R()-.5)*.3,0,(R()-.5)*.3]});K.light(Math.cos(a)*r,.6,Math.sin(a)*r-5,7,'#ff4a14',.3)}},
 ice(K,R){for(let i=0;i<30;i++){const a=i*2*PI/30+R()*.14,r=15+R()*13;pine(K,R,5+R()*5,Math.cos(a)*r,Math.sin(a)*r-5)}for(let i=0;i<9;i++){const a=i*.72+.3,r=13.5+R()*4;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5]},K=>cluster(K,R,6,2.4+R()*1.6,['#2f7fc8','#8fd8ff','#ffffff'],'#5fd0ff'))}for(let i=0;i<20;i++){const a=R()*6.3,r=14+R()*12;K.add(ball(2+R()*2,12).scale(1.4,.32,1.1),{at:[Math.cos(a)*r,-.1,Math.sin(a)*r-5],c:['#7fb0d4','#f4fbff']})}},
 sea(K,R){for(let i=0;i<8;i++){const a=-PI+i*PI/7,r=16+R()*3,h=i%3===2?2.6:8;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5],rot:[(R()-.5)*.12,0,(R()-.5)*.12]},K=>{K.add(cyl(1.1,1.2,.5,14),{c:'#5f8a86'});K.add(cyl(.7,.8,h,13),{at:[0,.5,0],c:['#3f6a6a','#a8d0c4'],flat:1});K.add(cyl(1.15,.8,.6,14),{at:[0,h+.4,0],c:'#a8d0c4'})})}for(let i=0;i<17;i++){const a=i*2.4,r=17+R()*10,h=7+R()*8;K.in({at:[Math.cos(a)*r,0,Math.sin(a)*r-5]},K=>{for(let j=0;j<3;j++){let x=(R()-.5)*1.4,z=(R()-.5)*1.4;const p=R()*6;for(let y=0;y<h;y+=1.05){const u=x+Math.sin(y*.7+p)*.3,w=z+Math.cos(y*.6+p)*.3;limb(K,[x,y,z],[u,y+1.05,w],.09,.08,{c:'#1c6a50',n:4});if(y>.5)for(const s of [-1,1])K.add(blade(1.3,.44,.5,.7,3),{at:[u,y+.4,w],rot:[0,y*1.7+(s>0?0:PI),.35],c:['#1f7a58','#8fe08a']});x=u;z=w}}})}for(let i=0;i<20;i++){const a=i*2.4,r=12.8+R()*7;coralTree(K,R,2.2+R()*2,[['#d8304a','#ff9f8a'],['#e8641e','#ffd08a'],['#8a3fd8','#e6b8ff'],['#e0408a','#ffc0dc']][i%4],Math.cos(a)*r,Math.sin(a)*r-5)}}
};

/* ------------------------------------------------------------------ the sky, painted: 4 : 1 round the horizon */
function sky(id){
 const W=1024,H=256,k=cv(W,H),x=k.getContext('2d'),R=dice(NAMES.indexOf(id)*77+5),grad=(...s)=>{const g=x.createLinearGradient(0,0,0,H);s.forEach(([p,c])=>g.addColorStop(p,c));x.fillStyle=g;x.fillRect(0,0,W,H)},dots=(n,h,c)=>{for(let i=0;i<n;i++){x.globalAlpha=.3+R()*.7;x.fillStyle=c;const s=R()*1.3+.4;x.fillRect(R()*W,R()*h,s,s)}x.globalAlpha=1},moon=(X,Y,r,c,h)=>{const g=x.createRadialGradient(X,Y,r*.8,X,Y,r*4);g.addColorStop(0,h);g.addColorStop(1,'#0000');x.fillStyle=g;x.fillRect(X-r*4,Y-r*4,r*8,r*8);x.fillStyle=c;x.beginPath();x.arc(X,Y,r,0,7);x.fill()};
 const row=(c,f)=>{x.fillStyle=c;x.beginPath();x.moveTo(0,H);for(let i=0;i<=W;i+=4)x.lineTo(i,f(i));x.lineTo(W,H);x.fill()},wave=(a,b,p)=>i=>a+Math.sin(i/W*2*PI*3+p)*b+Math.sin(i/W*2*PI*7+p*2)*b*.5+Math.sin(i/W*2*PI*19+p)*b*.22;
 const F=PLACES[id].fog;
 if(id==='atelier'){grad([0,'#170a1c'],[.6,'#331526'],[1,F]);for(let i=0;i<4;i++){const X=60+i*256;x.fillStyle='#8fb0ff';x.beginPath();x.moveTo(X,190);x.lineTo(X,90);x.arc(X+34,90,34,PI,0);x.lineTo(X+68,190);x.fill();x.strokeStyle='#241020';x.lineWidth=5;x.strokeRect(X+32,56,3,134);for(const y of [100,145]){x.beginPath();x.moveTo(X,y);x.lineTo(X+68,y);x.stroke()}}}
 else if(id==='forest'){grad([0,'#0a2233'],[.5,'#17505a'],[.8,'#2a7a68'],[1,F]);dots(140,120,'#e8fff4');moon(300,62,24,'#f4ffe4','#c4ffe8a0');row('#12403c',i=>150+Math.sin(i*.9)*9+Math.sin(i*.23)*16);row(F,i=>178+Math.sin(i*1.3)*10+Math.sin(i*.31)*14)}
 else if(id==='grave'){grad([0,'#1a0f38'],[.5,'#4a2468'],[.78,'#a8486a'],[1,F]);dots(120,110,'#fff0ff');moon(700,74,34,'#ffe6b0','#ffb46aa0');row('#33194a',wave(170,14,1));x.fillStyle='#1d1030';x.fillRect(440,120,46,90);x.beginPath();x.moveTo(436,122);x.lineTo(463,58);x.lineTo(490,122);x.fill();x.fillRect(486,150,70,60);x.fillStyle='#ffc860';x.fillRect(458,140,9,16);row(F,wave(198,8,2))}
 else if(id==='lava'){grad([0,'#180608'],[.5,'#4a1210'],[.8,'#a83214'],[1,F]);x.fillStyle='#1a080a';for(let i=0;i<46;i++){const X=R()*W,l=30+R()*90,w=9+R()*20;x.beginPath();x.moveTo(X-w,0);x.lineTo(X+w,0);x.lineTo(X+R()*6-3,l);x.fill()}x.shadowColor='#ff5a1e';x.shadowBlur=22;for(let i=0;i<9;i++){const X=40+i*112+R()*60,w=2+R()*5,g=x.createLinearGradient(0,40,0,215);g.addColorStop(0,'#a8280a');g.addColorStop(.5,'#ff7a1e');g.addColorStop(1,'#ffd76a');x.fillStyle=g;x.beginPath();x.moveTo(X-w,40+R()*30);for(let y=60;y<=215;y+=12)x.lineTo(X-w-R()*2.4-y*.012,y);for(let y=215;y>=60;y-=12)x.lineTo(X+w+R()*2.4+y*.012,y);x.fill()}x.shadowBlur=0;row('#2a0c0c',wave(196,16,1))}
 else if(id==='ice'){grad([0,'#0a1a3c'],[.55,'#1f4f80'],[.85,'#7fb8d8'],[1,F]);dots(170,130,'#ffffff');for(let j=0;j<3;j++)for(let i=0;i<W;i+=3){const y=52+j*17+Math.sin(i/W*2*PI*2+j)*22+Math.sin(i/W*2*PI*5+j*2)*8,g=x.createLinearGradient(0,y-44,0,y+12);g.addColorStop(0,'#5fffb000');g.addColorStop(.8,['#5fffb050','#7fe8ff48','#c88fff40'][j]);g.addColorStop(1,'#5fffb000');x.fillStyle=g;x.fillRect(i,y-44,3,56)}row('#c4deef',i=>160+Math.abs(((i*1.7+60)%170)-85)*.5+Math.sin(i*.4)*4);row('#5f93bc',i=>182+Math.abs(((i*1.3)%120)-60)*.4+Math.sin(i*.7)*3)}
 else if(id==='sea'){grad([0,'#2f9a98'],[.35,'#157078'],[.8,'#0a3f4c'],[1,F]);x.globalCompositeOperation='lighter';for(let i=0;i<20;i++){const X=R()*W,w=14+R()*40,g=x.createLinearGradient(0,0,0,220);g.addColorStop(0,'#bffff040');g.addColorStop(1,'#bffff000');x.fillStyle=g;x.beginPath();x.moveTo(X,0);x.lineTo(X+w,0);x.lineTo(X+w*2+40,220);x.lineTo(X+30,220);x.fill()}x.globalCompositeOperation='source-over';row('#0a3844',wave(190,18,2))}
 return k
}
/* a soft picture that moves over the ground: moonlight through leaves, mist, northern lights, the light of a window */
function veil(id){
 const k=cv(512,512),x=k.getContext('2d'),R=dice(NAMES.indexOf(id)*31+9),blob=(X,Y,r,c)=>{for(const dx of [-512,0,512])for(const dy of [-512,0,512]){if(X+dx+r<0||X+dx-r>512||Y+dy+r<0||Y+dy-r>512)continue;const g=x.createRadialGradient(X+dx,Y+dy,0,X+dx,Y+dy,r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');x.fillStyle=g;x.fillRect(X+dx-r,Y+dy-r,2*r,2*r)}};
 if(id==='forest')for(let i=0;i<70;i++)blob(R()*512,R()*512,12+R()*42,'#d8fff0'+(R()<.5?'30':'55'));
 if(id==='grave')for(let i=0;i<60;i++)blob(R()*512,R()*512,50+R()*90,'#cbb8ff22');
 if(id==='ice')for(let i=0;i<46;i++)blob(R()*512,R()*512,40+R()*80,['#5fffc0','#7fd8ff','#c08fff'][i%3]+'20');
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
let id='',run=0,owned=[],spots=[],far=null,orrery=null,bats=null,last=null;
const own=t=>{owned.push(t);return t};
function clear(){
 owned.forEach(t=>t.dispose());owned=[];for(const g of [...spots.map(s=>s.g),far,orrery,bats])if(g){scene.remove(g);g.traverse(m=>{if(m.geometry)m.geometry.dispose()})}spots=[];far=orrery=bats=null;glows=[];film.visible=film2.visible=under.visible=false;
}
/* fetch the pictures of a place ahead of time */
const load=k=>Promise.all((k==='tower'?['tower','tower-n','stars']:k==='lava'?['lava','lava-n','lava-flow']:k==='sea'?['sea','sea-n','sea-light']:[k,k+'-n']).map(pic));
async function set(k){
 if(!PLACES[k])k='atelier';if(k===id)return;const r=++run,P=PLACES[k],[ground,rough,extra]=await load(k);if(r!==run)return;clear();id=k;
 // light and air
 scene.background=new T.Color(P.fog);scene.fog=new T.Fog(P.fog,...P.far);hemi.color.set(P.hemi[0]);hemi.groundColor.set(P.hemi[1]);hemi.intensity=P.hemi[2];sun.color.set(P.sun[0]);sun.intensity=P.sun[1];fire.color.set(P.fire[0]);fire.userData.base=P.fire[1];rune.material.color.set(P.rune[0]);rune.material.opacity=P.rune[1];rune.visible=P.rune[1]>0;
 am.color.set(P.air.color);am.size=P.air.size;am.map=P.air.bubble?bubble:P.air.leaf?petal:glow;am.blending=P.air.leaf?T.NormalBlending:T.AdditiveBlending;am.needsUpdate=true;ag.setDrawRange(0,Math.min(AN,Math.round((low?26:46)*P.air.n)));
 // the ground
 const m=base.material;m.color.set(ground?P.tint||'#ffffff':P.fog);m.map=ground?own(picture(ground,{once:k==='tower',max:low?1024:0})):null;m.normalMap=rough&&!low?own(picture(rough,{once:k==='tower',data:1})):null;m.normalScale.setScalar(P.bump);m.roughness=P.rough;m.metalness=k==='ice'?.12:.03;m.transparent=k==='lava'||k==='tower';m.needsUpdate=true;base.renderOrder=m.transparent?-6:0;
 base.position.set(0,0,k==='tower'?-4.7:0);if(P.size)for(const t of [m.map,m.normalMap])if(t){t.repeat.setScalar(76/P.size);t.offset.set(.5,.5)}
 if(k==='lava'&&extra){under.material.map=own(picture(extra));under.material.map.repeat.setScalar(11);under.material.needsUpdate=true;under.visible=true}
 if(k==='sea'&&extra){const a=own(picture(extra)),b=own(picture(extra));a.repeat.setScalar(7);b.repeat.setScalar(4.6);for(const [f,t] of [[film,a],[film2,b]]){f.material.map=t;f.material.blending=T.AdditiveBlending;f.material.color.set('#8ffff0');f.material.opacity=.13;f.material.needsUpdate=true;f.scale.setScalar(60);f.position.set(0,.011,-5);f.visible=true}}
 if(['forest','grave','ice','atelier'].includes(k)){const t=own(tex(veil(k),{wrap:1}));film.material.map=t;film.material.blending=k==='grave'?T.NormalBlending:T.AdditiveBlending;film.material.color.set(k==='grave'?'#b9a4e0':'#ffffff');film.material.opacity={forest:.22,grave:.5,ice:.5,atelier:.2}[k];film.material.needsUpdate=true;if(k==='atelier'){t.repeat.setScalar(1);film.scale.setScalar(13);film.position.set(-1.2,.009,-4.4)}else{t.repeat.setScalar(5);film.scale.setScalar(60);film.position.set(0,.011,-5)}film.visible=true}
 // the horizon
 const d=dome.material;if(k==='tower'){d.map=extra?own(picture(extra)):null;if(d.map){d.map.repeat.set(2,1)}dome.scale.set(1.25,2.7,1.25);dome.position.y=-44}else{const t=own(tex(sky(k),{wrap:1}));t.repeat.set(1,1);d.map=t;dome.scale.setScalar(1);dome.position.y=-9}d.color.set('#ffffff');d.needsUpdate=true;
 // things
 spots=SMALL[k].map((f,i)=>{const K=kit();f(K,dice(i*13+k.length*7));const g=K.done();g.userData.spin=K.spin;scene.add(g);return {g,l:g.userData.lights}});
 {const K=kit(([x,,z])=>z>3.5&&Math.abs(x)<26);FAR[k](K,dice(99));far=K.done();far.children.forEach(m=>{m.castShadow=false;m.receiveShadow=false});scene.add(far)}
 if(k==='tower'){const K=kit();K.add(ring(.62,.03,36),{c:'#ffd98a',as:'gloss'});K.add(ring(.56,.026,36),{rot:[PI/2,0,0],c:'#e0a24a',as:'gloss'});K.add(ring(.5,.024,36),{rot:[.8,.6,0],c:'#ffe6a0',as:'gloss'});K.add(ball(.13,14),{c:['#ffb03a','#fff6cf'],as:'shine'});K.add(ball(.06,9),{at:[.56,0,0],c:'#7fc8ff',as:'shine'});orrery=K.done();scene.add(orrery)}
 if(k==='grave'){bats=new T.Group();for(let i=0;i<4;i++){const g=new T.Group();for(const s of [-1,1]){const w=new T.BufferGeometry();w.setAttribute('position',new T.Float32BufferAttribute([0,0,-.12,s*.5,.0,-.2,s*.36,0,.1,0,0,-.12,s*.36,0,.1,s*.16,0,.04,0,0,-.12,s*.16,0,.04,0,0,.14],3));g.add(new T.Mesh(w,new T.MeshBasicMaterial({color:'#0c0618',side:T.DoubleSide})))}g.userData={p:i*1.6,v:.35+i*.06};bats.add(g)}scene.add(bats)}
 if(last)layout(last);return true
}
/* the free spots between the seats. o = {wide, n, lane: where the line of the cauldrons is, back: behind the seats, short} */
function layout(o){
 last=o;if(!spots.length)return;const big=id==='tower'?(o.wide?1.3:1):0;base.scale.setScalar(big?23.4*big/76:1);far.scale.setScalar(big||1);far.position.set(0,0,big?4.7*(big-1):0);const L=o.lane,list=o.wide?[[-5.0,1.75,1.15],[5.2,1.9,1.15],[-10.9,1.6,1.3],[10.9,1.7,1.3],[-11.6,-6.4,1.2],[11.6,-6.6,1.2]]:[[-4.55,.85,1],[4.65,.95,1],[-4.8,-2.75,.92],[4.95,-2.6,.86],[-5.15,L+.55,.8],[5.2,L+.65,.8]];
 if(o.n===2&&!o.wide){list[4]=[-4.9,L-3.4,1.05];list[5]=[4.9,L-3.2,1.05]}
 glows=[];spots.forEach((s,i)=>{const [x,z,k]=list[i]||[0,0,0];s.g.visible=k>0;s.g.position.set(x,0,z);s.g.scale.setScalar(k||.001);if(!k)return;for(const l of s.l)glows.push({...l,x:x+l.x*k,y:l.y*k,z:z+l.z*k,size:l.size*k});if(s.g.userData.spin&&orrery){orrery.position.set(x,s.g.userData.spin[1]*k+.12*k,z);orrery.scale.setScalar(k)}});
 for(const l of far.userData.lights)if(glows.length<LN)glows.push(big>1?{...l,x:l.x*big,y:l.y*big,z:l.z*big+far.position.z,size:l.size*big}:l);glows=glows.slice(0,LN);lg.setDrawRange(0,glows.length);const c=new T.Color();glows.forEach((l,i)=>{lp.set([l.x,l.y,l.z],i*3);c.set(l.color);l.r=c.r;l.g=c.g;l.b=c.b;ls[i]=l.size});lg.attributes.position.needsUpdate=lg.attributes.aSize.needsUpdate=true;light(0)
}
function light(t){glows.forEach((l,i)=>{const f=l.flick?1-l.flick*.3+l.flick*.3*(Math.sin(t*9.1+i*2.3)*.5+Math.sin(t*23+i*5.1)*.5):1;lc[i*3]=l.r*f;lc[i*3+1]=l.g*f;lc[i*3+2]=l.b*f});lg.attributes.color.needsUpdate=true}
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
 const f=film.material.map;if(film.visible&&f){if(id==='forest')f.offset.set(Math.sin(t*.35)*.018,Math.cos(t*.27)*.014);else if(id==='grave')f.offset.set(t*.010,t*.004);else if(id==='ice'){f.offset.set(Math.sin(t*.11)*.12,t*.012);film.material.opacity=.42+.14*Math.sin(t*.6)}else if(id==='sea'){f.offset.set(t*.017,t*.011);film2.material.map.offset.set(-t*.013,t*.009);film.material.opacity=.13+.035*Math.sin(t*1.3)}}
 if(under.visible){under.material.map.offset.set(t*.012,Math.sin(t*.2)*.03+t*.006);under.material.color.setScalar(.86+.14*Math.sin(t*1.7))}
 if(orrery){orrery.children.forEach(m=>{m.rotation.y=t*.45});orrery.rotation.set(.38,t*.2,.2)}
 if(bats)bats.children.forEach(b=>{const u=b.userData,a=t*u.v+u.p,r=11.5+Math.sin(a*.7)*1.6;b.position.set(Math.cos(a)*r,4.4+Math.sin(t*1.3+u.p)*.8,-6+Math.sin(a)*r);b.rotation.y=-a;const w=Math.sin(t*13+u.p)*.8;b.children[0].rotation.z=-w;b.children[1].rotation.z=w})
}
/* the ring behind everything is only drawn when the view is low enough to see it */
const low_=v=>{if(far)far.visible=dome.visible=v};
return {set,load,layout,tick,low:low_,get fog(){return id?PLACES[id].fog:'#1a0b22'},get id(){return id},parts:()=>({base,dome,far,spots,lamps,air})}
}
