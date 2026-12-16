// The Island / natural history collection. In metres, Y up, local +Z forward.
// Plain script shared by the published build and the unbundled game.
window.createIslandFieldKit = function(T,patch,G,E) {
  "use strict";
  const PI=Math.PI,tau=2*PI,{cos,sin,pow,sqrt,abs,max,min}=Math, clamp=(x,a=0,b=1)=>max(a,min(x,b));
  const rnd=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],sub=(a,b)=>add(a,b,-1);
  const blend=(a,b,t)=>add(a,sub(b,a),t), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>mul(a,1/(Math.hypot(...a)||1)),Y=[0,1,0],Z=[0,0,1],X=[1,0,0],O=[0,0,0],dir=a=>[cos(a),0,sin(a)];
  const rgb=new Map(), color=h=>{
    if(Array.isArray(h))return h;
    if(!rgb.has(h)){const c=new T.Color(h);rgb.set(h,[c.r,c.g,c.b]);}
    return rgb.get(h);
  }, tint=(c,s)=>mul(color(c),s);
  const materials=new Map();
  function material(type) {
    if(materials.has(type))return materials.get(type);
    const plant=type==="botany", glow=type==="light", wet=type==="shell", hide=type==="hide";
    const mat=new T.MeshStandardMaterial({vertexColors:true,side:2,roughness:plant?.67:wet?.38:hide?.58:.83,metalness:wet?.12:.025});
    mat.envMapIntensity=plant?.78:1.24;
    patch(mat,{csm:E.csm,sky:plant,extra:{
      key:"field-"+type,
      vertexPars:"varying vec3 vKit;",
      vertex:"vKit=position;",
      fragmentPars:"varying vec3 vKit;",
      fragment:`
        vec3 fuv=vKit*vec3(1.0,.93,1.06);
        float grain = vnoise(fuv.xy*152.+fuv.z*73.);
        float stroke = fbm3(fuv.xz*39.+fuv.y*vec2(6.,26.));
        float rim = pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        outgoingLight *= .69 + .34*stroke+.25*grain;
        outgoingLight += diffuseColor.rgb * (.038 + .15*rim)*(1.-.9*uNight);
        ${plant?`
          float ridges = vnoise(vec2(fuv.y*43.,fuv.z*7.+fuv.x*6.));
          outgoingLight *= .82+.32*ridges;
          float beam = pow(max(dot(normalize(vAtmoRay),uSunDir),0.),4.);
          outgoingLight += diffuseColor.rgb*uSunColor*(.024+.18*beam);
          outgoingLight *= .86+.27*vnoise(vAtmoWorld.xz*2.);
        `:hide?`
          float spots = fbm3((fuv.xz+fuv.y*vec2(.55,.39))*24.+.87*stroke);
          outgoingLight *= .71 + smoothstep(.25,.66,spots)*.62;
          outgoingLight += vec3(.049,.08,.09)*rim*(1.-uNight);
        `:glow?'outgoingLight += diffuseColor.rgb*2.7;':wet?`
          outgoingLight += vec3(.18,.28,.32)*rim*rim*(1.-uNight);
        `:`
          float seams = sin(vKit.y*1800.)*sin(vKit.x*1100.+vKit.z*1200.);
          outgoingLight *= 1.+seams*.072;
        `}
      `
    }});
    if(plant){
      const old=mat.onBeforeCompile;
      mat.onBeforeCompile=(s,r)=>{
        old(s,r);
        s.vertexShader=s.vertexShader.replace("#include <begin_vertex>",`
          #include <begin_vertex>
          vec3 stemCenter=vec3(0.);
          #ifdef USE_INSTANCING
            stemCenter=instanceMatrix[3].xyz;
          #endif
          float windPhase=uTime*1.84+dot(stemCenter.xz,vec2(.33,.51));
          transformed.x+=min(.19,max(0.,position.y)*.011)*sin(windPhase+position.y*.55);
          transformed.y+=min(.03,max(0.,position.y)*.02)*sin(2.*windPhase+position.z*3.7);
        `);
      };
    }
    materials.set(type,mat);return mat;
  }

  // All surfaces that move as one share an indexed mesh. A loft can turn,
  // taper and change cross-section, including soft-square fabric panels.
  class Form {
    constructor(){this.p=[];this.c=[];this.i=[];}
    pt(p,c){this.p.push(...p);this.c.push(...color(c));return this.p.length/3-1;}
    q(a,b,c,d){this.i.push(a,b,c,a,c,d);}
    strip(fn,n,k=1) {
      let last;
      for(let j=0;j<=n;j++){
        const row=[];
        for(let r=0;r<=k;r++){
          const [p,c]=fn(j/n,2*r/k-1,j,r);row.push(this.pt(p,c));
          if(r&&last)this.q(last[r-1],last[r],row[r],row[r-1]);
        } last=row;
      }
    }
    rings(n,m,fn,cap=true){
      let a=this.p.length/3;
      for(let j=0;j<m;j++)for(let k=0;k<n;k++){
        const [p,c]=fn(j,k*tau/n,k);let idx=this.pt(p,c);
        const next=k===n-1?idx+1-n:idx+1;
        if(j)this.q(idx-n,next-n,next,idx);
      }
      if(cap)for(let k=1;k<n-1;k++){
        const b=a+(m-1)*n;this.i.push(a,a+k+1,a+k,b,b+k,b+k+1);
      }
    }
    // Rows: axis position, horizontal radius, perpendicular radius, offset, X shift, luminance
    profile(rows,c,n=16,axis=1,soft=1,mod=null){
      const f=v=>Math.sign(v)*pow(abs(v),soft);
      this.rings(n,rows.length,(j,a,k)=>{
        const [d,w,h,b=0,x=0,l=1]=rows[j];
        const p=axis===1?[x+w*f(cos(a)),d,b-h*f(sin(a))]:[x+w*f(cos(a)),b+h*f(sin(a)),d];
        return mod?mod(p,tint(c,l),j,a,k):[p,tint(c,l)];
      });
    }
    oval(p,s,c,n=10,m=7){
      this.rings(n,m+1,(j,a)=>{
        const b=PI*(j/m-.5),t=max(.012,cos(b));
        return [add(p,[cos(a)*t*s[0],sin(b)*s[1],-sin(a)*t*s[2]]),tint(c,.84+sin(b)*.16)];
      });
    }
    box(p,s,c,r=.17){
      const [w,h,d]=s.map(x=>x/2),[x,y,z]=p;
      this.profile([[y-h,w*(1-r),d*(1-r),z,x,.64],[y-h*(1-r),w,d,z,x,.85],[y+h*(1-r),w,d,z,x],[y+h,w*(1-r),d*(1-r),z,x]],c,12,1,.2);
    }
    tube(ps,rs,c,n=7){
      let u;
      this.rings(n,ps.length,(j,a,k)=>{
        const p=ps[j],ax=norm(sub(ps[min(j+1,ps.length-1)],ps[max(0,j-1)]));
        if(!k)u=u?norm(cross(cross(ax,u),ax)):norm(cross(abs(ax[1])>.96?Z:Y,ax));
        const v=cross(ax,u),r=Array.isArray(rs)?rs[j]:rs;
        return [add(add(p,u,cos(a)*r),v,sin(a)*r),tint(c,.95+.05*sin(a))];
      });
    }
    geo(){
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.BufferAttribute(new Float32Array(this.p),3));
      g.setAttribute("color",new T.BufferAttribute(new Float32Array(this.c),3));g.setIndex(this.i);
      g.computeVertexNormals();g.computeBoundingSphere();return g;
    }
    put(parent,type="cloth",name="surface"){
      const o=new T.Mesh(this.geo(),material(type));o.name=name;
      o.castShadow=type!=="light";o.receiveShadow=true;parent.add(o);return o;
    }
  }
  function joint(parent,name,p=O){
    const g=new T.Group();g.name=name;g.position.set(...p);if(parent)parent.add(g);return g;
  }
  const sides=[-1,1], black=0x17252a, brass=0xc89753, ivory=0xe7dfbc, rubber=0x2a3333;
  function kitRoot(root){
    const j={};
    root.traverse(o=>{if(o.isGroup)j[o.name]=o;});return j;
  }

  function tailor(tintColor) {
    const root=joint(null,"root"), hips=joint(root,"hips",[0,.91,0]),body=joint(hips,"body",[0,.04,0]);
    const orange=tintColor?mul([tintColor.r,tintColor.g,tintColor.b],.29):0xca5929;
    const ochre=0xe7853a, deep=0x96351a, moss=0x45524a, blue=0x233d43, web=0x253331;
    const f=new Form();
    f.profile([[-.07,.169,.113,0,0,.65],[.024,.186,.125],[.066,.177,.121,.005,0,.72],[.103,.164,.11],[.18,.169,.111],[.223,.18,.12,.002,0,.8],[.32,.206,.13,.007],[.41,.222,.128,.004],[.473,.208,.116,0,0,1.07],[.524,.112,.093]],orange,22,1,.83);
    f.profile([[.393,.174,.148,-.021,0,.55],[.43,.193,.159,-.023],[.497,.177,.157,-.02,0,.77],[.539,.156,.137,-.018],[.523,.126,.116]],ochre,20);
    f.profile([[.493,.119,.104],[.521,.14,.113],[.554,.112,.112]],blue);
    f.box([0,.27,.133],[.014,.394,.015],web);
    for(const s of sides){
      const tube=[[s*.116,.061,.103],[s*.14,.32,.115],[s*.142,.47,.106],[s*.143,.498,.024],[s*.154,.464,-.14]];
      f.tube(tube,.026,web,10);
      f.box([s*.134,.312,.141],[.066,.09,.034],rubber);
      f.box([s*.136,.305,.16],[.052,.025,.011],brass);
      f.box([s*.1,.158,.124],[.119,.13,.068],moss);
      f.box([s*.1,.196,.161],[.12,.046,.016],blue);
      f.box([s*.1,.18,.17],[.026,.018,.013],brass);
    }
    f.box([0,.345,.151],[.24,.023,.018],web);
    f.box([0,.346,.163],[.05,.035,.019],rubber);
    f.box([-.079,.39,.136],[.071,.037,.016],ivory);
    for(const z of [-.14,.15])f.box([0,.025,z],[.302,.066,.038],black);
    f.box([0,.023,.179],[.09,.055,.025],brass);
    // Storm-flap rucksack, cinch bands, bedroll, side canteens and radio.
    f.box([0,.236,-.212],[.344,.448,.206],blue,.22);
    f.box([0,.225,-.302],[.282,.32,.091],0x395c5e,.2);
    f.box([0,.34,-.326],[.305,.137,.087],moss);
    f.box([0,.333,-.377],[.11,.064,.008],0xd8b375);
    f.box([0,.333,-.384],[.089,.046,.008],blue);
    for(let i=0;i<4;i++)f.box([-.03+i*.019,.33,-.389],[.009,.019+.005*i,.007],ivory);
    f.box([0,.117,-.338],[.269,.122,.065],moss);
    f.box([0,.105,-.378],[.255,.019,.012],deep);
    f.tube([[-.213,.464,-.237],[-.196,.464,-.237],[0,.464,-.237],[.196,.464,-.237],[.213,.464,-.237]],[.051,.063,.07,.063,.051],0xb19a68,16);
    for(const s of sides){
      const x=s*.103;
      f.box([x,.204,-.378],[.023,.312,.014],web);
      f.box([x,.207,-.39],[.042,.055,.022],black);
      f.box([x,.215,-.402],[.03,.011,.006],brass);
      f.tube([[x-.014,.464,-.237],[x+.014,.464,-.237]],.072,web,14);
      f.box([s*.173,.13,-.227],[.082,.17,.103],0x59634e);
      f.tube([[s*.182,.183,-.23],[s*.182,.242,-.23],[s*.182,.263,-.23]],[.049,.045,.028],0x7c8d88,10);
      f.tube([[s*.182,.263,-.23],[s*.182,.281,-.23]],.026,black);
      f.tube([[s*.147,.06,-.302],[s*.15,.32,-.31],[s*.146,.409,-.306]],.005,0x93a69a,4);
    }
    f.box([.185,.337,-.229],[.067,.135,.082],black);
    f.tube([[.187,.39,-.234],[.2,.51,-.236],[.219,.654,-.24]],[.009,.005,.003],black);
    f.put(body);
    const skull=joint(body,"skull",[0,.573,.016]),h=new Form(),g=new Form();
    h.profile([[-.05,.065,.072,.026],[.012,.105,.105,.021],[.118,.111,.108],[.18,.084,.094],[.19,.02,.028]],0x433731,18);
    // Wide-brimmed waxed canvas hat with a headlamp and smoked protective glasses.
    h.profile([[.116,.143,.153],[.126,.183,.191,.016],[.136,.181,.189,.016],[.145,.123,.13],[.225,.113,.121],[.242,.098,.105],[.237,.039,.045]],0x9a7748,28,1,1,
      (p,c,j,a)=>{p[1]+=(j<4?.019:.006)*cos(a*2+.3);return [p,c]});
    h.profile([[.146,.126,.136],[.18,.124,.131]],blue,24);
    h.box([0,.165,.135],[.079,.046,.04],black);
    g.box([0,.165,.156],[.04,.022,.012],ivory);
    h.profile([[-.045,.086,.106,.029],[.018,.114,.112,.027],[.067,.107,.118,.018]],0x344947,16);
    g.box([0,.085,.119],[.194,.066,.053],0x18434f,.27);
    g.box([0,.104,.145],[.153,.009,.004],0x91c4c4);
    for(const s of sides){
      h.oval([s*.106,.046,0],[.027,.061,.052],black);
      h.oval([s*.118,.046,0],[.02,.047,.041],ochre);
      h.tube([[s*.136,.121,0],[s*.122,.04,-.028],[s*.088,-.057,.025]],.007,moss);
      h.oval([s*.063,.016,.127],[.036,.034,.023],black);
    }
    h.put(skull);g.put(skull,"shell");
    const pelvis=new Form();pelvis.oval(O,[.177,.122,.119],blue,16);pelvis.put(hips);
    for(const s of sides){
      const thigh=joint(hips,"hip"+s,[s*.103,-.007,0]), shin=joint(thigh,"knee"+s,[0,-.412,0]), foot=joint(shin,"foot"+s,[0,-.398,0]);
      const a=new Form(),b=new Form(),c=new Form();
      a.profile([[-.441,.059,.062],[-.395,.075,.083,.008],[-.355,.082,.089,0,0,.71],[-.339,.084,.098],[-.295,.077,.09,0,0,.87],[-.16,.092,.098],[-.065,.093,.115],[.026,.085,.092]],0x40555a,14);
      a.box([s*.084,-.219,-.009],[.056,.136,.136],blue);
      a.box([s*.107,-.179,-.009],[.034,.047,.141],moss);
      a.profile([[-.122,.097,.111],[-.095,.098,.116]],black,14);
      a.put(thigh);
      b.profile([[-.369,.055,.06],[-.31,.075,.076],[-.278,.068,.07,0,0,.67],[-.26,.083,.082],[-.2,.074,.079,-.015],[-.111,.078,.084,-.009],[-.05,.068,.074],[.033,.061,.065]],0x3c5052,14);
      b.oval([0,-.025,.059],[.07,.087,.045],black);
      b.oval([0,-.022,.083],[.054,.062,.031],0x4e5a53);
      b.profile([[-.41,.067,.073],[-.319,.071,.077],[-.29,.078,.081]],0x4b3827,12);
      b.put(shin);
      c.profile([[-.088,.072,.148,.054],[-.054,.077,.151,.054],[-.018,.071,.133,.048],[.016,.063,.087],[.069,.068,.076]],0x523d2f,16,1,.68);
      c.box([0,-.074,.054],[.151,.042,.311],black);
      for(let k=0;k<4;k++)c.tube([[-.046,.03-k*.011,.069+k*.023],[.046,.033-k*.011,.069+k*.023]],.006,brass,5);
      c.put(foot);
      const arm=joint(body,"arm"+s,[.211*s,.409,0]),elbow=joint(arm,"elbow"+s,[0,-.303,0]);
      const sleeve=new Form(),glove=new Form();
      sleeve.profile([[-.337,.06,.06],[-.28,.071,.068],[-.259,.077,.08,0,0,.63],[-.23,.069,.077],[-.147,.08,.084],[-.055,.089,.098],[.008,.084,.089],[.058,.063,.063],[.074,.019,.019]],orange,14);
      sleeve.box([.081*s,-.099,0],[.019,.094,.092],blue);
      sleeve.box([.092*s,-.092,0],[.008,.022,.081],ivory);
      sleeve.profile([[-.204,.077,.084],[-.176,.08,.085]],ochre);
      sleeve.put(arm);
      glove.profile([[-.261,.052,.052],[-.22,.062,.058],[-.186,.065,.062],[-.144,.059,.071],[-.088,.07,.075],[.012,.059,.06]],deep,12);
      glove.profile([[-.26,.057,.058],[-.211,.06,.064]],blue);
      glove.oval([0,-.291,.006],[.049,.067,.055],rubber);
      for(let j=0;j<4;j++)glove.tube([[s*.013,-.312,-.034+j*.022],[s*.016,-.361,-.036+j*.022],[-.016*s,-.37,-.033+j*.022]],[.014,.013,.01],black);
      glove.oval([-.019*s,-.295,.056],[.024,.045,.021],rubber);
      glove.put(elbow);
    }
    return root;
  }
  const templates=new Map();
  class Researcher {
    constructor(tone) {
      const key=tone?("suit"+tone.getHexString()):"suit";
      if(!templates.has(key))templates.set(key,tailor(tone));
      this.root=templates.get(key).clone();this.j=kitRoot(this.root);
      this.head=this.j.skull;this.time=0;this.phase=0;this.hurt=0;this.w={};
      this.handR=joint(this.j.elbow1,"grip",[0,-.34,.05]);
      this.setPose({idle:1},{},{},1);this.update(0);
    }
    playOnce(){this.hurt=1;}
    setPose(lo,hi,speed,dt){
      const k=1-Math.exp(-dt*14);
      for(const id of ["walk","run","crouch","kneel","down","wave","radio","scan"]){
        const w=this.w[id]||0;this.w[id]=w+((lo[id]||hi[id]||0)-w)*k;
      }
      this.rate=(lo.run||0)*(speed.run||1)*1.58+(lo.walk||0)*(speed.walk||1)*1.17+(lo.crouch||0)*(speed.crouch>.5?speed.crouch*.86:0);
    }
    update(dt){
      const j=this.j,w=this.w,t=this.time+=dt;
      this.phase=(this.phase+tau*dt*this.rate)%tau;this.hurt=max(0,this.hurt-dt*3);
      const a=this.phase, run=w.run, stride=.335*w.walk+.472*run+.21*w.crouch*min(1,this.rate);
      const bend=w.crouch*.277+w.kneel*.333, h=.899-bend-.061*stride*(1+cos(2*a))-.16*stride*stride;
      j.hips.position.y=h*(1-w.down)+.305*w.down;
      j.hips.rotation.set(-1.4*w.down,.27*stride*cos(a),-.07*stride*sin(a));
      j.body.rotation.set(.022+.14*run+.38*w.crouch+.52*w.kneel+.06*w.scan+.23*this.hurt+.012*sin(2.5*t),-.54*stride*cos(a),.032*sin(a)*stride);
      j.skull.rotation.set(-.09*run-.21*w.crouch+.22*w.radio,.12*sin(t*.76)*(1-clamp(stride*3)),.022*sin(t*1.31));
      for(const s of sides){
        const dx=stride*sin(a)*s, lift=pow(max(0,cos(a)*s),1.42)*stride*(.32+.33*run);
        const y=max(.24,h-.103-lift),d=clamp(Math.hypot(dx,y),.1,.8099);
        const knee=PI-Math.acos(clamp((.412**2+.398**2-d*d)/(2*.412*.398),-1,1));
        const thigh=-Math.atan2(dx,y)-.49*knee;
        const crouchSide=s<0?1:0;
        j["hip"+s].rotation.set(thigh+w.kneel*(crouchSide?.78:-.63),0,s*(.026+.094*w.crouch));
        j["knee"+s].rotation.x=knee+w.kneel*.41;
        j["foot"+s].rotation.x=-thigh-knee+.23*lift;
        const hand=s===1;
        j["arm"+s].rotation.set(.99*dx-(hand?1.01*w.scan+.52*w.radio+2.55*w.wave:.63*w.scan)-.67*w.kneel,0,s*(.117+.034*sin(2*t+s)+.17*w.crouch+(hand?.28*w.wave*sin(6*t):0)));
        j["elbow"+s].rotation.set(-.17-.89*run-(hand?1.69*w.radio+.51*w.scan:.96*w.scan)-.34*w.kneel,0,-s*.095-s*.39*w.scan);
      }
    }
  }
  function makeScope(){
    const root=joint(E.camera,"field receiver");
    const f=new Form(),lights=new Form(),display=new Form();
    f.tube([[.11,-.13,.25],[.071,-.078,.141],[.045,-.063,.075]],[.069,.055,.042],0xbb4b20,14);
    f.tube([[.061,-.075,.127],[.045,-.064,.084]],.049,black,12);
    f.oval([.037,-.049,.046],[.046,.072,.049],0x334140);
    f.box(O,[.153,.205,.073],0x182729);f.box([0,.023,.038],[.129,.116,.014],0x385457);
    f.box([0,.023,.046],[.118,.106,.006],0x082629);
    f.tube([[-.054,.09,0],[-.054,.122,0],[-.058,.224,0]],[.011,.008,.004],rubber);
    for(const s of sides){
      f.box([.073*s,.014,-.002],[.012,.151,.072],0xdd7525);
      f.oval([s*.049,-.062,.039],[.014,.015,.008],rubber);
    }
    for(let i=0;i<4;i++)f.tube([[.072,-.072+i*.022,-.017],[.082,-.074+i*.022,.019],[.062,-.071+i*.022,.042]],[.016,.016,.012],rubber);
    f.oval([.02,-.068,.07],[.022,.041,.021],0x526057);
    for(let i=0;i<3;i++){
      const pts=Array.from({length:25},(_,k)=>[cos(tau*k/24)*(.012+.013*i),.025+sin(tau*k/24)*(.012+.013*i),.05]);
      display.tube(pts,.00092,0x33beac,4);
    }
    for(let i=0;i<4;i++)display.box([.035+i*.005,-.018+i*.001,.05],[.002,.004+i*.002,.001],ivory);
    lights.tube([[0,0,0],[.036,0,0]],.0019,0x82ffca,4);
    f.put(root);display.put(root,"light");
    const blip=new Form();blip.oval(O,[.0038,.0038,.0015],0xffaf39,9,6);
    const signal=blip.put(root,"light");
    const sweep=lights.put(root,"light");sweep.position.set(0,.025,.052);
    root.visible=false;root.traverse(o=>{o.castShadow=false;o.receiveShadow=false;});
    let lift=0;
    return (g,dt)=>{
      const p=g.player;
      root.visible=g.state==="play"&&p.firstPerson&&p.state!=="down"&&p.state!=="board";
      if(!root.visible)return;
      lift+=((p.state==="scan"||p.state==="radio"?1:0)-lift)*(1-Math.exp(-dt*9));
      const bob=sin(p.stepPhase*tau)*min(.013,p.speed*.004);
      const goal=g.field.goal;
      signal.visible=!!goal;
      if(goal){
        const dx=goal.x-p.pos.x,dz=goal.z-p.pos.z;
        const r=min(.034,Math.hypot(dx,dz)*.00096),a=Math.atan2(dx,-dz)+p.camYaw;
        signal.position.set(r*sin(a),.025+r*cos(a),.055);
        signal.scale.setScalar(.9+.18*sin(E.time*5));
      }
      const portrait=E.camera.aspect<1;
      const width=min(.252,E.camera.aspect*(portrait?.209:.181));
      root.scale.setScalar(portrait?clamp(E.camera.aspect*1.49,.58,.92):1);
      root.position.set(width-lift*width*.2,-.211+.07*lift+bob-(portrait?.012:0),-.476-.012*cos(E.time*2));
      root.rotation.set(-.25+.18*lift+bob,-.34,.064+bob);sweep.rotation.z=-E.time*(2+lift*3);
    };
  }

  // Articulated island fauna. Locomotion, detection and feeding are driven
  // by the same states replicated by the host, not a separate display loop.
  const faunaIds=["denkui","numa","kurohami","crab","booby","monitor"];
  function animalBody(id){
    const root=joint(null,"root"),frame=joint(root,"frame");
    const a=new Form(),b=new Form(),lit=new Form();
    let head;
    const bug=id==="denkui",crab=id==="crab",bird=id==="booby",swamp=id==="numa",blind=id==="kurohami";
    if(crab){
      const shell=0x93452d, lapis=0x324762;
      frame.position.y=.206;
      a.profile([[-.267,.036,.041,.04],[-.21,.116,.096,.043],[-.15,.141,.117,.04],[-.06,.17,.105,.03],[.044,.182,.121,.019],[.107,.144,.088,.043],[.159,.095,.054,.022]],shell,18,2);
      for(let i=0;i<6;i++)a.oval([0,.094-i*.002,-.006-.039*i],[.147-i*.014,.079-.004*i,.047],i%2?0x923521:0xb4552e,13,6);
      head=joint(frame,"head",[0,.009,.108]);
      b.oval([0,.002,0],[.119,.073,.073],0x61332a);
      for(const s of sides){
        b.tube([[s*.05,.03,.024],[s*.073,.091,.065]],.012,lapis);
        b.oval([s*.073,.091,.065],[.02,.02,.019],black);
        lit.oval([s*.071,.095,.081],[.007,.005,.003],0xcaa658,7,4);
        b.tube([[s*.027,0,.044],[s*.082,.087,.12],[s*.203,.11,.247]],[.008,.004,.001],brass,4);
        const claw=joint(frame,"claw"+s,[.119*s,.018,.079]),p=new Form();
        p.tube([O,[s*.104,-.036,.085],[s*.159,.014,.15]],[.044,.056,.048],lapis,9);
        p.oval([s*.135,.016,.186],[.086,.071,.092],0x934128,12);
        p.tube([[s*.164,.007,.207],[s*.124,.014,.286],[s*.056,.038,.325]],[.046,.034,.004],0xda7441);
        p.tube([[s*.102,.024,.206],[s*.053,.063,.254],[s*.034,.065,.29]],[.031,.024,.004],lapis);
        p.put(claw,"shell");
        for(let i=0;i<4;i++){
          const leg=joint(frame,"leg"+s+":"+i,[s*.106,0,.062-.072*i]),f=new Form(),z=.088-i*.063;
          const x=.24-.017*i;
          f.tube([O,[s*.13,.094,z*.57],[s*x,.108,z],[s*(x+.051),-.035,z*1.22],[s*(x+.088),-.201,z*1.39]],[.033,.041,.028,.021,.004],lapis,8);
          f.oval([s*x,.104,z],[.033,.035,.035],0xba6035,7,5);
          f.put(leg,"shell");
        }
      }
    }else if(bird){
      frame.position.y=0;head=joint(frame,"head",[0,.033,.233]);
      a.profile([[-.41,.018,.017],[-.22,.071,.065],[-.056,.101,.102],[.05,.112,.108],[.154,.083,.086,.01],[.255,.048,.048,.04]],0x654537,18,2,1,(p,c,j,r)=>[p,sin(r)<-.16&&j<5?0xeaddc6:c]);
      b.oval([0,.02,.048],[.067,.065,.127],0x57372c,12);
      b.tube([[0,.019,.115],[0,.014,.207],[0,-.006,.317]],[.046,.032,.003],0xe2b66c,10);
      for(const s of sides){
        b.oval([s*.052,.033,.114],[.012,.012,.013],black);
        const wing=joint(frame,"wing"+s,[s*.073,.026,0]), f=new Form();
        for(let k=0;k<16;k++){
          const u=k/16,v=(k+1.22)/16;
          f.strip((t,w)=>{
            const x=u+(v-u)*(.5+.5*w*(.85+.13*sin(PI*t)-pow(t,5)*.36));
            return [[s*(.673*x+.104*t*pow(x,3)),.083*sin(x*4)-t*t*.041,.106-.113*x*x-t*(.32-.137*x)-.13*pow(x,4)],tint(k<8?0x604938:0x322d2b,1.21-.46*t)];
          },4);
        }
        f.tube([O,[.25*s,.067,.076],[s*.48,.015,.034],[s*.68,-.067,-.098]],[.041,.035,.026,.003],0x6b5038);
        f.put(wing);
        for(let k=0;k<4;k++)a.tube([[0,.01,-.172],[s*(.026+k*.013),-.006,-.347],[s*(.039+k*.016),-.029,-.57+.028*k]],[.033,.025,.005],0x3f3430,5);
      }
    }else if(bug){
      const bark=0x4f592f,wood=0x643922, sap=0xf09137;
      frame.position.y=1.28;
      a.profile([[-.13,.086,.105,-.28],[.03,.17,.277,-.14],[.19,.132,.174,-.047],[.36,.081,.081,.075],[.54,.146,.132,.16],[.63,.155,.164,.184],[.76,.074,.084,.229]],bark,16,1,.76);
      for(let j=0;j<9;j++){
        const p=[0,.133-.058*j,-.26-j*.096];a.oval(p,[.156-j*.009,.132-j*.009,.117],j%2?bark:wood,10);
        a.tube([p,add(p,[0,.193,-.134])],[.045,.002],0x85734a);
      }
      head=joint(frame,"head",[0,.764,.24]);
      b.profile([[-.106,.085,.079,.074],[-.043,.181,.146,.035],[.055,.227,.119,.028],[.119,.136,.106],[.18,.026,.042,-.045]],bark,14,1,.71);
      for(const s of sides){
        b.oval([.173*s,.029,.094],[.064,.078,.068],0x241c0e);
        lit.oval([.181*s,.032,.137],[.047,.057,.026],0xc97427);
        b.tube([[s*.095,-.038,.122],[s*.086,-.14,.201],[s*.027,-.15,.235]],[.041,.023,.001],0x38241c);
        const feeler=joint(head,"feel"+s,[s*.091,.117,.061]),f=new Form();
        f.tube([O,[s*.15,.263,.062],[s*.304,.533,.25],[s*.36,.616,.505]],[.023,.014,.009,.003],wood);
        for(let j=0;j<7;j++)f.tube([[s*(.164+j*.022),.29+j*.035,.08+j*.026],[s*(.31+j*.009),.36+j*.049,.087+j*.027]],[.008,.001],0xad8842,4);
        f.put(feeler,"hide");const dot=new Form();dot.oval([s*.36,.616,.505],[.021,.023,.046],sap);dot.put(feeler,"light");
        for(let k=0;k<3;k++){
          const leg=joint(frame,"leg"+s+":"+k,[s*.105,.53-k*.245,.166-.183*k]),p=new Form();
          const h=1.81-k*.245,x=.64+.083*k,z=.68-k*.75;
          const elbow=[s*x,.46,z*.68],wrist=[s*(x+.254),-.63,z],foot=[s*(x+.107),-h,z*1.17];
          p.tube([O,elbow],[.074,.037],bark,9);p.tube([elbow,wrist,foot],[.053,.032,.009],wood,9);
          p.oval(elbow,[.064,.079,.067],0x927333);
          p.tube([foot,add(foot,[-s*.072,.004,.12])],[.018,.003],black);
          for(let i=0;i<5;i++){
            const v=blend(elbow,wrist,i*.165+.06);
            p.tube([v,add(v,[s*.088,.149,-.03])],[.026,.001],bark,5);
          }
          p.put(leg,"hide");
          const leaf=joint(frame,"blade"+s+":"+k,[s*.105,.55-.13*k,-.175*k]);
          const g=new Form();
          g.strip((t,w)=>[[s*(.36*t+.088*w*sin(t*PI)),.16*sin(t*PI)-.4*t+.024*abs(w),-.87*t+.108*w*sin(t*PI)],tint(bark,.69+.54*t-.27*abs(w))],9,2);
          g.put(leaf,"botany");
        }
      }
    }else{
      const skin=swamp?0x3b5147:blind?0x252332:0x6a633f,mark=swamp?0x748464:blind?0x61525b:0xbfa565;
      const size=swamp?1.48:blind?1.31:1;
      frame.scale.setScalar(size);
      frame.position.y=swamp?.169:blind?.76:.255;
      a.profile(blind?[[-.71,.04,.048,.006],[-.49,.176,.21],[-.34,.215,.223],[-.113,.144,.157,.074],[.134,.218,.256,.055],[.31,.24,.278,.099],[.465,.18,.197,.17],[.61,.122,.164,.195]]:[[-.59,.052,.045],[-.42,.142,.112],[-.16,.186,.145],[.083,.198,.166],[.31,.14,.134,.02],[.51,.084,.094,.047],[.64,.08,.092,.063]],skin,18,2,1,(p,c,j,k)=>[p,sin(k)<-.65?mark:c]);
      const neck=blind?.193:.068;
      head=joint(frame,"head",[0,neck,.564]);
      b.profile(blind?[[-.08,.131,.13],[.04,.179,.154,.024],[.157,.117,.116],[.272,.077,.057,-.036]]:swamp?[[-.07,.124,.082],[.081,.182,.097,.012],[.226,.148,.056],[.46,.118,.052],[.51,.064,.036]]:[[-.061,.079,.077],[.042,.098,.075],[.168,.071,.052],[.296,.041,.023]],skin,14,2,.81);
      const jaw=joint(head,"jaw",[0,-.047,.013]),m=new Form(),snout=swamp?.49:.277;
      m.profile([[0,.07,.038],[snout*.52,swamp?.15:.081,.029,-.006],[snout*.965,swamp?.091:.04,.021]],mark,12,2,.8);
      for(const s of sides)for(let i=0;i<10;i++) {
        const z=snout*(.21+i*.076);
        m.tube([[s*(swamp?.113:.051),.019,z],[s*(swamp?.111:.05),.046+(i%3)*.01,z]],[.009,.0005],ivory,5);
      }
      m.put(jaw,"shell");
      if(!blind&&!swamp){
        const q=new Form();
        for(const s of sides)q.tube([[0,-.033,.221],[0,-.041,.335],[s*.018,-.047,.457]],[.008,.006,.001],0xdb8892,6);
        q.put(joint(head,"tongue"));
      }
      for(const s of sides){
        if(!blind){
          const x=swamp?.112:.079;
          b.oval([s*x,.061,.072],[.033,.038,.057],skin);
          b.oval([s*(x+.017),.073,.086],[.02,.022,.025],0xb99e46);
          b.oval([s*(x+.028),.076,.098],[.012,.018,.014],black);
          lit.oval([s*(x+.034),.084,.102],[.004,.005,.004],ivory,6,4);
        }else{
          // Corrugated acoustic pinnae. No eyes.
          const ear=joint(head,"ear"+s,[s*.106,.037,.041]),p=new Form();
          p.strip((t,v)=>{
            const w=sin(PI*t)**.66;
            return [[s*(.35*t+.142*w*v),.35*t-.165*w*v,-.079*t+.105*w*v*v+.017*cos(v*17)*w],
              tint(abs(v)>.84?0x282935:0x983f47,.56+.29*cos(v*17)+t*.34)];
          },14,18);
          p.tube([O,[s*.038,.228,-.015],[s*.35,.35,-.079]],[.041,.027,.003],skin);p.put(ear,"hide");
        }
        const count=swamp?3:2;
        for(let i=0;i<count;i++){
          const front=i===0;
          const leg=joint(frame,"leg"+s+":"+i,[.132*s,0,.29-i*(swamp?.31:.64)]);
          const p=new Form();
          if(blind){
            const k=front?-1:1;
            p.tube([O,[s*.054,-.149,.069*k],[s*.048,-.277,.117*k],[s*.063,-.431,-.055*k],[s*.059,-.552,.013]],[.111,.095,.062,.047,.031],skin,10);
            p.oval([s*.062,-.553,.052],[.071,.042,.093],skin);
            for(let j=-1;j<2;j++)p.tube([[s*.06+j*.043,-.56,.09],[s*.06+j*.043,-.595,.166]],[.023,.002],0x967b64);
          }else{
            const depth=swamp?.12:.245;
            p.tube([O,[s*.143,-.024,front?-.083:.105],[s*.185,-depth,.011]],[.067,.052,.024],skin,9);
            for(let j=-2;j<=2;j++)p.tube([[s*.185,-depth,.011],[s*(.266+.017*j),-depth-.004,.073+j*.046]],[.016,.002],mark,6);
          }
          p.put(leg,"hide");
        }
      }
      let parent=frame;
      for(let k=0;k<8;k++){
        const r=(blind?.059:.098)*(1-k/8),l=swamp?.164:.135;
        parent=joint(parent,"tail"+k,[0,0,k?-l:-.457]);
        const p=new Form();
        p.tube([[0,0,.034],[0,0,-l*.34],[0,0,-l]],[r,r*.92,max(.002,r-.013)],k%2||blind?skin:mark,10);
        if(swamp)p.tube([[0,r*.65,0],[0,r*1.8,-l]],[r*.37,.001],mark);
        p.put(parent,"hide");
      }
      for(let k=0;k<16;k++){
        const z=-.41+k*.056;
        for(const s of sides){
          const y=blind?.23+.08*sin(z*8):.14-.06*(z*z*4);
          const base=[s*(blind?.076:.068),y,z];
          if(blind||swamp)a.tube([base,add(base,[s*.021,blind?.112:.061,-.062])],[blind?.031:.027,.001],k%3?skin:mark);
          else a.oval([s*.114,y*.77,z],[.023,.016,.014],mark,6,4);
        }
      }
    }
    a.put(frame,crab?"shell":bird?"cloth":"hide");
    b.put(head,crab?"shell":"hide");if(lit.i.length)lit.put(head,"light");
    return root;
  }

  function faunaRig(id) {
    if(!templates.has(id))templates.set(id,animalBody(id));
    const root=templates.get(id).clone(),j=kitRoot(root),base=j.frame.position.y;
    let time=0,step=0,amount=0;
    return {root,tick(dt,anim,speed=1) {
      const t=time+=dt,fast=/run|lunge|strike|pounce/.test(anim),moving=fast||/walk|swim/.test(anim);
      amount+=((moving?1:0)-amount)*(1-Math.exp(-dt*9));
      const a=step+=dt*(fast?12:id==="denkui"?3.8:7)*speed;
      j.frame.position.y=base+(.009+.008*amount)*sin(t*3)+.022*amount*abs(sin(a));
      j.head.rotation.y=.083*sin(2*t)+.069*amount*sin(a);
      j.head.rotation.x=.06*sin(t*1.7)+(anim==="feed"?.63+.16*sin(8*t):anim==="listen"?-.23:0);
      if(j.jaw)j.jaw.rotation.x=(fast?.36:.056)+.034*sin(3.6*t);
      if(j.tongue)j.tongue.scale.z=.58+.44*max(0,sin(t*4.2));
      if(anim==="pounce")j.frame.position.y+=.18*abs(sin(a*.48));
      j.frame.rotation.x=anim==="strike"?.28:anim==="feed"?.7:0;
      for(let i=0;i<8;i++)if(j["tail"+i])j["tail"+i].rotation.y=(.107+.067*amount)*sin(t*(moving?6:2.1)-i*.51);
      for(const s of sides) {
        if(j["wing"+s])j["wing"+s].rotation.z=s*(anim==="flap"?.6*sin(t*11):.07*sin(t*1.8));
        if(j["ear"+s])j["ear"+s].rotation.y=s*((anim==="listen"?.41:.11)+.17*sin(4*t+s));
        if(j["feel"+s])j["feel"+s].rotation.z=s*.136*sin(t*2+s);
        if(j["claw"+s])j["claw"+s].rotation.x=(anim==="threat"?-.91:-.14)+.083*sin(t*4+s);
        for(let i=0;i<4;i++){
          const leg=j["leg"+s+":"+i];if(!leg)continue;
          const phase=a+PI*i+(s<0?PI:0);
          leg.rotation.x=amount*sin(phase)*(id==="denkui"?.162:id==="crab"?.35:.5);
          leg.rotation.z=s*max(0,cos(phase))*amount*(id==="denkui"?.119:.207);
          if(j["blade"+s+":"+i])j["blade"+s+":"+i].rotation.z=.1*sin(t*2+i);
        }
      }
    }};
  }

  const plantIds=["palm","pandanus","morningglory","treefern","buttress","alocasia","mangrove","pitcher","mushroom","glassbloom"];
  function botanic(id,variant=0,full=false){
    const key=id+"@"+variant+":"+full;
    if(templates.has(key))return templates.get(key);
    const r=rnd(123+id.length*881+variant*53),f=new Form(),luminous=new Form(),root=joint(null,id);
    const bark=0x75614a,green=0x477936,sage=0x83aa47,tip=0xc2bd56;
    // Folded blade with rib and undulating margin, rising along its centreline.
    function blade(p,az,len,width,h,arc,c,steps=5,style="spear"){
      const d=dir(az),side=dir(az+PI/2),big=style==="heart", curl=r()*.28-.14;
      const mid=t=>add(add(p,d,len*t),Y,t*h+arc*sin(PI*t));
      f.strip((t,v,j,k)=>{
        let w=pow(max(.005,sin(PI*pow(t,big?.69:1))),big?.63:.83);
        if(big)w+=pow(1-t,5)*.21;
        const groove=(.22*abs(v)+curl*v+.046*v*sin(t*18));
        const a=add(add(mid(t),side,v*w*width),Y,w*width*groove);
        const tooth=big?-.104*abs(v)*pow(1-t,3):0;
        const col=abs(v)<.01?tint(c,1.33):tint(c,(v<0?.62:.86)+.19*sin(t*17));
        return [add(a,d,tooth*len),tint(col,.63+.46*t)];
      },steps,big?4:2);
      if(big||full){
        const line=Array.from({length:7},(_,k)=>mid(k/6));
        f.tube(line,line.map((_,j)=>width*(.025-.0038*j)),tip,4);
      }
      if(big && full)for(let i=1;i<=7;i++)for(const s of sides){
        const t=.1*i,end=t+.135,w=width*sin(PI*pow(end,.69))**.63;
        f.tube([mid(t),add(add(mid(end),side,s*w*.8),Y,w*(.18+curl*s*.8))],[.003,.0003],sage,4);
      }
    }
    function crown(p,L,n,fern){
      for(let j=0;j<n;j++){
        const u=j/n,az=j*2.4+variant,d=dir(az),v=dir(az+PI/2);
        const len=L*(.81+r()*.29),c=tint(u<.14?0x9c7235:u>.72?sage:green,.62+r()*.69);
        const mid=t=>add(add(p,d,len*t*(1-u*.33)),Y,len*((.78+.69*u)*t-(1.31-.58*u)*t*t));
        const steps=full?24:fern?10:13;
        const line=Array.from({length:7},(_,k)=>mid(k/6));
        f.tube(line,line.map((_,k)=>len*(.011-.0016*k)),tint(c,1.52),4);
        for(let k=1;k<steps;k++)for(const s of sides){
          const t=(k+r()*.23)/steps,base=mid(t),w=len*(.041+.173*sin(PI*t))*(.94+r()*.17);
          const dest=add(add(add(base,v,s*w),d,len*(.017+.097*t)),Y,-w*(fern?.214:.49+r()*.42));
          const delta=mul(sub(mid(t+.89/steps),base),.5);
          const a=add(base,delta,-.95),b=add(base,delta,1.1);
          const q=add(blend(base,dest,.51),Y,w*.177);
          const m=f.pt(a,tint(c,.55)),n=f.pt(b,tint(c,.62)),x=f.pt(add(q,delta,-.81),c),y=f.pt(add(q,delta,.81),tint(c,1.15));
          f.q(m,n,y,x);f.i.push(x,y,f.pt(dest,tint(c,.8+.39*r())));
        }
      }
    }
    if(id==="palm"||id==="treefern"){
      const tree=id==="treefern",h=(tree?4.8:9.65)*(.89+.2*r()),d=dir(variant*1.7+.2);
      const axis=t=>add([0,t*h-.135,0],d,h*(tree?.026:.15)*sin(1.91*t));
      const cnt=tree?36:74;
      f.rings(10,cnt+1,(j,a,k)=>{
        const v=j/cnt, radial=(tree?.155:.172)*(.84+.56*pow(1-v,6)+.026*cos(j*PI)+.046*r()+.012*sin(a*6));
        return [add(axis(v),dir(-a),radial),tint(bark,(j%2?.69:1.1)*(.74+.52*r()))];
      });
      const top=axis(1);
      crown(top,tree?2.26:4.21,tree?10:15,tree);
      if(!tree)for(let k=0;k<11;k++)f.oval(add(add(top,dir(k*2.4),.226+r()*.13),Y,-.17-.33*r()),[.139,.191,.138],k%2?0x8d8c38:0xb47728,7,5);
      else for(let k=0;k<3;k++){
        const d=dir(k*2.2),p=[top,add(top,Y,.63)];
        for(let j=0;j<17;j++){const a=j*.36,b=.21-.009*j;p.push(add(add(add(top,Y,.63),d,.21),add(mul(d,-cos(a)),Y,sin(a)),b));}
        f.tube(p,.023,sage,5);
      }
    }else if(id==="pandanus"){
      const base=[0,1.33,0];
      for(let j=0;j<12;j++) {
        const d=dir(j*2.4),w=.53+.9*r();
        f.tube([base,add([0,.84,0],d,w*.72),add([0,-.24,0],d,w)],[.093,.063,.04],bark,6);
      }
      for(let k=0;k<4;k++){
        const tip=add([0,2.41+r()*.93,0],dir(2.4*k),k?.92:.1);
        f.tube([[0,.84,0],base,tip],[.17,.14,.089],bark);
        for(let j=0;j<20;j++)blade(tip,j*2.4+k,1.1+r()*.44,.089,(j/20-.42)*2.45,.33, j<4?0x96803b:tint(green,.82+.55*r()),6);
        for(let i=0;i<16;i++)f.oval(add(add(tip,Y,-.34+i*.015),dir(i*2.4),.13*sin(i*PI/16)),[.062,.071,.063],i%2?0xd77618:0xf9ab33,6,4);
      }
    }else if(id==="buttress"||id==="mangrove"){
      const big=id==="buttress",h=big?19:6.3,w=big?.84:.29;
      for(let k=0;k<10;k++){
        const d=dir(k*2.4+r()*.25);
        if(big){
          const L=2.31+r()*2.74;
          f.strip((t,s)=>[add(add([0,-.65+(s+1)*.5*(.57+5*pow(1-t,2.2)),0],d,L*t),dir(k*2.4+1.52),.27*sin(5*t)+.058*s),tint(bark,.56+.21*s+.17*sin(9*t))],8);
          f.tube(Array.from({length:9},(_,j)=>add(add([0,-.08+5*pow(1-j/8,2.2),0],d,L*j/8),dir(k*2.4+1.52),.27*sin(5*j/8)+.058)),.11,bark,6);
        }else{
          const p=add([0,1.48,0],d,1.04);
          f.tube([[0,2.46,0],p,add([0,.78,0],d,1.46),add([0,-1.11,0],d,2.1)],[.146,.108,.074,.059],bark);
          f.tube([p,add([0,-.78,0],dir(k*2.4+.33),2.05)],[.069,.038],bark,5);
        }
      }
      f.tube([[0,big?-.58:1,0],[0,h*.34,0],[w*.36,h*.49,w*.28],[0,h*.76,0]],[w*1.4,w,w*.83,w*.54],bark,14);
      for(let j=0;j<14;j++){
        const d=dir(j*2.4),p=add([0,h*(.72+.37*r()),0],d,h*(.05+.26*r()));
        f.tube([[0,h*.41,0],add([0,h*.68,0],d,h*.046),p],[w*.49,w*.31,w*.055],bark);
        for(let k=0;k<9;k++) {
          const az=k*2.4+j,q=add(p,dir(az),h*.052);
          blade(q,az,h*(.07+.052*r()),h*.046,h*(r()-.65)*.153,h*.04,tint(green,.52+r()*.67),4);
        }
      }
    }else if(id==="morningglory"){
      for(let j=0;j<3;j++){
        const d=dir(j*2.07+variant),end=add([0,.044,0],d,.847);
        f.tube([O,end],.014,green,4);
        for(let k=0;k<5;k++){
          const p=blend(O,end,k/5);
          blade(p,j*2.07+(k%2?1.5:-1.5),.174,.093,.087,.041,green,4);
        }
        const anchor=add(end,Y,.064);
        f.rings(13,4,(i,a)=>[add(add(anchor,Y,i*.042+.005*sin(5*a)),dir(-a),[.011,.018,.049,.097][i]*(1+.14*sin(5*a))),[ivory,0xf6c7df,0xaf3975,0xee71af][i]],false);
      }
    }else if(id==="mushroom"){
      f.tube([[-1.19,.126,0],[-.45,.161,.035],[.49,.117,.084],[1.19,.116,.18]],[.096,.172,.141,.08],0x392c25,11);
      for(let j=0;j<23;j++){
        const p=[r()*1.91-.96,.218,r()*.22-.05],h=.071+r()*.164,w=h*.369;
        const q=add(p,[.031,h,0]);f.tube([p,q],[.018,.009],0xc1bb8a,6);
        luminous.rings(18,4,(i,a,k)=>[add(add(q,Y,w*[0,.23,.63,.76][i]),dir(-a),w*[1,.92,.56,.06][i]),tint(0x65e9a6,.4+.13*i+.28*(k%2))]);
      }
    }else if(id==="glassbloom"){
      for(let i=0;i<19;i++){
        const a=2.4*i,p=dir(a),q=dir(a+1.571),h=.34+i*.043;
        f.strip((t,v)=>[add(add([0,h*t,0],p,(.59-i*.029)*t),q,v*.106*sin(PI*t)),tint(v<0?0x68a6cd:0xb7e7ec,.26+.87*t)],4,2);
      }
      luminous.oval([0,.72,0],[.089,.24,.083],0x86dcf4);
    }else if(id==="pitcher"){
      for(let i=0;i<9;i++)blade(O,i*2.4,.68,.102,.29,.24,green);
      for(let j=0;j<4;j++){
        const az=j*2.4,p=add([0,.061,0],dir(az),.47),h=.38+.32*r();
        f.tube([O,add(p,Y,.069)],.014,green,5);
        f.rings(16,11,(i,a,k)=>{
          const w=[.024,.083,.107,.121,.117,.09,.076,.082,.094,.105,.078][i];
          return [add(add(p,Y,h*(i/10)+i*.004*sin(a)),dir(-a),w),i>8?0xdb5942:tint(k%4?0xa53d31:0xd98c48,.71+.34*sin(a*3+i))];
        },false);
        const q=add(p,Y,h);
        f.oval(add(q,Y,-.037),[.079,.013,.079],0x3f1524);
        blade(add(q,dir(az),.061),az,.185,.089,.111,.053,0xb94638);
      }
    }else if(id==="fern"){
      crown([0,.13,0],.81,7,true);
    }else{
      const tall=id==="alocasia", shrub=id==="shrub";
      for(let k=0;k<(tall?8:shrub?13:6);k++){
        const az=2.4*k+variant,L=tall?.54:shrub?.285:.189,up=tall?.58+r()*.45:shrub?.25+r()*.49:.25*r();
        const p=add([0,up,0],dir(az),L*(.17+.43*r()));
        f.tube([O,blend([0,up*.35,0],p,.49),p],[.044*L,.037*L,.03*L],sage,5);
        blade(p,az,L,L*(tall?.526:.313),L*(r()-.59),L*.29,tint(k%3?green:sage,.55+.51*r()),tall?7:4,tall?"heart":"spear");
      }
    }
    f.put(root,id==="glassbloom"?"shell":"botany");
    if(luminous.i.length)luminous.put(root,"light");
    templates.set(key,root);return root;
  }
  function wildGarden(g) {
    // Keep existing per-cell transforms, hit targets and lower detail tiers.
    const replace=(tier,id,k)=>{
      if(!tier.meshes.length)return;
      const dst=tier.meshes[0],src=botanic(id,k).children[0];
      for(const old of tier.meshes.splice(1))old.parent.remove(old);
      dst.geometry=src.geometry;dst.material=src.material;dst.customDepthMaterial=undefined;
    };
    for(const s of g.foliage.species)if(plantIds.includes(s.def.id))s.tiers.forEach((tier,k)=>replace(tier[0],s.def.id,k));
    for(const t of g.ground.types)t.variants.forEach((v,i)=>replace(v,t.def.id,i));
    for(const spec of g.world.specimens){
      if(!["mushroom","glassbloom","pitcher"].includes(spec.species))continue;
      const obj=spec.obj;obj.clear();obj.add(botanic(spec.species,spec.pos.x<0?1:0).clone());
    }
  }

  // Navigation. All projections share the terrain's world extent, north is -Z.
  const el=id=>document.getElementById(id);
  const style=`
    #hud #compassKit{position:absolute;left:calc(var(--sl) + 17px);bottom:calc(var(--sb) + 60px);display:grid;justify-items:center;gap:6px;pointer-events:auto}
    #compassKit button,#viewSelect,#atlasTools button,#modelDesk button,#modelChoice{color:#f5efdc;background:#0b2224e8;box-shadow:0 2px 9px #03181942;font:600 12px var(--ui);border:1px solid #dee1bd62;min-height:34px;padding:5px 11px;letter-spacing:.04em}
    #compassKit #nearMap{position:relative;width:133px;height:133px;min-height:0;padding:0;overflow:hidden;border-radius:50%;border:2px solid #c5d4c9}
    #nearMap canvas{width:100%;height:100%}
    #nearMap span{position:absolute;bottom:3px;left:50%;transform:translateX(-50%);letter-spacing:.13em;font:600 11px var(--mono);white-space:nowrap;padding:2px 6px;background:#0d2b30e0;border-radius:4px}
    #compassKit button:hover,#modelDesk button:hover,#atlasTools button:hover{border-color:#ffc974;background:#123539}
    #compassKit #viewSelect{white-space:nowrap;padding:5px 9px}
    #mapSheet{width:min(860px,calc(100vw - 10px));max-height:calc(100dvh - 8px - var(--st) - var(--sb));padding:10px;overflow:auto}
    #mapSheet h2{margin:0 0 6px;font-size:18px}
    #mapSheet h2 button{min-height:30px;padding:4px 12px}
    #mapSheet #mapWrap{width:min(100%,calc(100dvh - 184px - var(--st) - var(--sb)));max-height:none}
    #atlasTools{display:flex;gap:5px;align-items:center;justify-content:center;margin:6px auto;flex-wrap:wrap}
    #atlasTools button{padding:4px 9px}
    #atlasHint{font-size:12px;text-align:center;color:#d7e1d4;margin:6px 0}
    #atlasClear{color:#8fe8ea!important}
    #mapSheet .legend{margin:6px 0;font-size:11px;justify-content:center}
    #btnModels{color:#fce2b4;border:0;background:none;font:600 13px var(--ui);padding:0;min-height:32px;letter-spacing:.12em;backdrop-filter:none}
    #btnModels:hover{color:white}
    #titleFine{gap:14px}
    body.touch #compassKit #nearMap{width:96px;height:96px}
    body.touch #hud #compassKit{top:calc(var(--st) + 151px);right:calc(var(--sr) + 9px);bottom:auto;left:auto}
    body.touch #hud #fieldHUD{max-width:calc(100vw - 132px)}
    body.touch #nearMap span{font-size:10px}
    body.touch #heliInfo{top:calc(var(--st) + 304px)}
    @media(max-width:620px){
      #titleFine{left:5vw;right:5vw;letter-spacing:0}
      #titleFine #btnModels,#titleFine #btnVista{font-size:12px;letter-spacing:.03em}
      #atlasTools{gap:3px}#atlasTools button{padding:4px 7px;font-size:11px}
      #atlasHint{font-size:11px}
    }
    @media(max-height:520px) and (orientation:landscape){
      #titleFine{left:auto;right:3vw;gap:18px}
      #titleFine #btnVista{margin:0}
      #mapSheet{display:grid;grid-template-columns:1fr min(54vw,calc(100dvh - 44px));align-items:center;width:min(710px,96vw);column-gap:12px}
      #mapSheet #mapWrap{grid-column:2;grid-row:1/5;width:100%}
      #mapSheet #atlasHint{margin:0}
      #hud #compassKit{bottom:calc(var(--sb) + 12px);left:calc(var(--sl) + 12px);gap:3px}
      #compassKit #nearMap,body.touch #compassKit #nearMap{width:75px;height:75px}
      #nearMap span{font-size:9px}
      body.touch #hud #fieldHUD{max-width:31vw}
      body.touch #hud #compassKit{left:auto;bottom:auto;right:calc(var(--sr) + 102px);top:calc(var(--st) + 48px);display:flex;align-items:flex-start;flex-direction:row-reverse}
      body.touch #hud #compassKit #nearMap{width:72px;height:72px}
      body.touch #hud #heliInfo{right:calc(var(--sr) + 14px);top:88px}
      #compassKit #viewSelect{font-size:11px;min-height:30px;padding:2px 7px}
      body.touch #heliInfo{top:55px;right:116px}
    }
  `;
  function navigatorKit(g){
    const m=g.map, p=g.player, size=m.t.size, touch=g.input.touch;
    el("hud").insertAdjacentHTML("beforeend",'<div id="compassKit"><button id="nearMap" aria-label="全島地図を開く"><canvas width="280" height="280"></canvas><span>MAP'+(touch?"":"  M")+'</span></button><button id="viewSelect"></button></div>');
    el("mapWrap").insertAdjacentHTML("afterend",'<nav id="atlasTools"><button id="atlasOut" aria-label="縮小">−</button><button id="atlasIn" aria-label="拡大">＋</button><button id="atlasAll">全島</button><button id="atlasMe">現在地</button><button id="atlasGoal">目標</button><button id="atlasClear">ピンを消す</button></nav><div id="atlasHint"></div>');
    const map=el("nearMap"), legend=map.querySelector("span"), ctx=map.querySelector("canvas").getContext("2d"), fp=el("viewSelect");
    const key="island.south.pin";
    let pin=null, press=null, last=-1;
    try{const v=JSON.parse(localStorage.getItem(key));if(v&&Number.isFinite(v.x)&&Number.isFinite(v.z))pin=v;}catch{}
    const remember=v=>{pin=v;try{localStorage.setItem(key,JSON.stringify(v));}catch{}};
    const bound=()=>{
      const limit=size/2*(1-1/m.zoom);
      m.cx=clamp(m.cx,-limit,limit);m.cz=clamp(m.cz,-limit,limit);
    };
    const focus=(v,zoom)=>{if(v){m.zoom=clamp(zoom,1,5);m.cx=v.x;m.cz=v.z;bound();}};
    el("atlasOut").onclick=()=>focus({x:m.cx,z:m.cz},m.zoom/1.6);
    el("atlasIn").onclick=()=>focus({x:m.cx,z:m.cz},m.zoom*1.6);
    el("atlasAll").onclick=()=>focus({x:0,z:0},1);
    el("atlasMe").onclick=()=>focus(p.pos,4);
    el("atlasGoal").onclick=()=>focus(g.field.goal,4);
    el("atlasClear").onclick=()=>remember(null);
    m.c.addEventListener("pointerdown",e=>{press={x:e.clientX,y:e.clientY,id:e.pointerId};});
    m.c.addEventListener("pointercancel",()=>{press=null;});
    m.c.addEventListener("pointerup",e=>{
      const a=press;press=null;
      if(!a||e.pointerId!==a.id||Math.hypot(e.clientX-a.x,e.clientY-a.y)>5)return;
      bound();const b=m.c.getBoundingClientRect();
      remember({x:m.cx+((e.clientX-b.left)/b.width-.5)*size/m.zoom,z:m.cz+((e.clientY-b.top)/b.height-.5)*size/m.zoom});
    });
    const marker=(c,x,y,r,fill)=>{
      c.save();c.translate(x,y);c.rotate(.7854);c.fillStyle=fill;c.strokeStyle="#0b2531";c.lineWidth=r*.29;c.fillRect(-r,-r,2*r,2*r);c.strokeRect(-r,-r,2*r,2*r);c.restore();
    };
    // Keep labels on their actual biomes, including on a different terrain seed.
    const places=[];
    const heart=g.terrain.landmarks.heart, b={};
    places.push([heart[0],heart[2],"火口"]);
    for(const [field,label,x0,z0,threshold] of [["vol","黒い尾根",-396,-195,.45],["mire","湿地",339,-3,.35],["forest","密林",-143,80,.4]]){
      let best=Infinity, center;
      for(let z=-620;z<=400;z+=32)for(let x=-600;x<=600;x+=32){
        const d=(x-x0)**2+(z-z0)**2;
        if(d>=best||Math.hypot(x-heart[0],z-heart[2])<266)continue;
        g.terrain.biomeAt(x,z,b);
        if(!(b[field]>threshold)||g.terrain.heightAt(x,z)<(field==="forest"?3:0))continue;
        if(field!=="vol"&&b.vol>.45||field==="forest"&&b.mire>.35)continue;
        best=d;center=[x,z,label];
      }
      if(center)places.push(center);
    }
    places.push([g.lz.x,g.lz.z,"上陸地点"]);
    const draw=m.draw.bind(m);
    m.draw=state=>{
      bound();draw(state);
      const c=m.c.getContext("2d"),w=m.c.clientWidth,s=w/size*m.zoom;
      c.save();c.font="bold "+(w>480?14:12)+"px sans-serif";c.textAlign="center";
      c.lineWidth=3.5;c.lineJoin="round";c.strokeStyle="rgba(8,28,30,.72)";c.fillStyle="#fcf4d9";
      for(const [x,z,name] of places){
        const px=w/2+(x-m.cx)*s,py=w/2+(z-m.cz)*s+(name==="上陸地点"?31:3);
        if(px<32||px>w-32||py<18||py>w-17||Math.hypot(x-p.pos.x,z-p.pos.z)*s<22&&name!=="上陸地点")continue;
        c.strokeText(name,px,py);c.fillText(name,px,py);
      }
      c.restore();
      if(pin)marker(c,w/2+(pin.x-m.cx)*s,w/2+(pin.z-m.cz)*s,5,"#69fcff");
      c.save();c.font="bold 12px monospace";c.fillStyle="#0b2024c4";c.fillRect(9,9,25,26);c.fillStyle="#fffadf";c.fillText("N",18,26);
      c.restore();
      const str=pin?"◆ ピンまで "+Math.round(Math.hypot(pin.x-p.pos.x,pin.z-p.pos.z))+" m　｜　タップで移動":"地図をタップしてピンを置く　／　ドラッグで移動";
      if(el("atlasHint").textContent!==str)el("atlasHint").textContent=str;
      el("atlasClear").disabled=!pin;el("atlasGoal").disabled=!g.field.goal;
    };
    map.onclick=()=>g.toggleMap();
    fp.onclick=()=>{p.firstPerson=!p.firstPerson;try{localStorage.setItem("island.south.first",p.firstPerson?"1":"0");}catch{}};
    return ()=>{
      if(g.state!=="play")return;
      const view=(p.firstPerson?"三人称へ":"一人称へ")+(touch?"":"　V");
      if(fp.textContent!==view)fp.textContent=view;
      const now=performance.now();if(now-last<61)return;last=now;
      const c=ctx,scale=1.58;
      c.setTransform(1,0,0,1,140,140);c.fillStyle="#456c77";c.fillRect(-140,-140,280,280);
      c.drawImage(m.img,-(size/2+p.pos.x)*scale,-(size/2+p.pos.z)*scale,size*scale,size*scale);
      c.fillStyle="#03202948";c.fillRect(-140,-140,280,280);
      const dot=(v,col,k,far)=>{
        if(!v)return;
        const dx=(v.x-p.pos.x)*scale,dz=(v.z-p.pos.z)*scale,d=Math.hypot(dx,dz);
        if(!far&&d>137)return;
        const f=min(1,(dz>0&&abs(dx)<.55*dz?85:dz<0&&abs(dx)<.23*abs(dz)?80:111)/max(1,d));marker(c,dx*f,dz*f,k,col);
      };
      for(const r of g.partners.values())dot(r.pos,"#bbff8b",7,true);
      for(const n of g.radio.nodes)dot(n,"#faf9dc",5,false);
      const goal=g.field.goal;
      const caption=pin?"◆ "+Math.round(Math.hypot(pin.x-p.pos.x,pin.z-p.pos.z))+"m":touch?"MAP":"MAP  M";
      if(legend.textContent!==caption){legend.textContent=caption;legend.style.color=pin?"#7bf7ff":"";}
      const visibleBearing=v=>{
        if(!v)return null;
        const dx=v.x-p.pos.x,dz=v.z-p.pos.z,d=Math.hypot(dx,dz);
        if(d<1.5)return null;
        const f=max(1,34/(d*scale));
        return {x:p.pos.x+dx*f,z:p.pos.z+dz*f};
      };
      dot(visibleBearing(goal),"#ffbd50",10,true);dot(visibleBearing(pin),"#61faff",8,true);
      c.save();c.rotate(-p.camYaw);c.beginPath();c.moveTo(0,0);c.arc(0,0,126,-2.1,-1.04);c.fillStyle="#ffffde28";c.fill();
      c.beginPath();c.moveTo(0,-22);c.lineTo(14,15);c.lineTo(0,9);c.lineTo(-14,15);c.closePath();
      c.fillStyle="#fff8dd";c.strokeStyle="#0a2830";c.lineWidth=4;c.stroke();c.fill();c.restore();
      c.save();for(let k=0;k<36;k++){c.fillStyle=k?"#e7e9d4ca":"#ffac54";c.fillRect(-1.5,-138,3,k%9===0?13:6);c.rotate(tau/36);}c.restore();
      c.strokeStyle="#132b2b";c.lineWidth=5;c.font="bold 26px monospace";c.strokeText("N",-8,-99);c.fillStyle="#ffdf96";c.fillText("N",-8,-99);
    };
  }

  function displayCase(g,species) {
    const ids=["person",...faunaIds,...plantIds];
    const records=ids.map(id=>species.find(s=>s.id===id)||{name:"島嶼調査員",sci:"FIELD RESEARCHER",text:["耐水服と背負い式の装備で、島の生態を記録する。"]});
    el("btnVista").insertAdjacentHTML("afterend",'<button id="btnModels">立体図鑑</button>');
    document.body.insertAdjacentHTML("beforeend",`<section id="modelDesk" hidden aria-label="立体図鑑">
      <div id="specDrag"></div>
      <header><span>THE ISLAND　 /　立体図鑑</span><button id="modelsBack">タイトルへ戻る</button></header>
      <div id="specLabel"><div id="specSub"></div><h2 id="specTitle"></h2><i id="specLatin"></i><p id="specText"></p></div>
      <div id="specZoom"><button id="closer" aria-label="近づく">＋</button><button id="further" aria-label="離れる">−</button><button id="pose">動きを見る</button></div>
      <footer><small>ドラッグで回転　 /　 ＋ − で拡大・縮小</small><div><button id="specPrev" aria-label="前のモデル">〈</button><select aria-label="展示を選ぶ" id="modelChoice"></select><button id="specNext" aria-label="次のモデル">〉</button></div></footer>
    </section>`);
    const shelf=el("modelDesk"),choice=el("modelChoice");
    records.forEach((v,i)=>{choice.add(new Option(String(i+1).padStart(2,"0")+"　"+v.name,String(i)));});
    const backdrop=new T.Color(0x19343c),seen=new Map(),turn=joint(null,"specimen");
    const rig=joint(null,"exhibit",[0,25,0]);rig.add(turn);
    const stage=new Form();
    stage.profile([[-.048,.967,.967],[-.04,1,1],[-.019,1,1],[-.015,1,1],[-.002,.993,.993],[0,.982,.982],[0,.96,.96],[0,.95,.95],[0,.92,.92],[0,.48,.48],[0,.012,.012]],
      0x204047,112,1,1,(p,c,j)=>[p,j===2||j===6?brass:tint(c,j>=9?.29:.74)]);
    const table=stage.put(rig,"cloth");
    const trim=new Form();
    for(let j=0;j<96;j++){
      const a=j*tau/96;
      trim.tube([mul(dir(a),j%8?.938:.91),mul(dir(a),.965)],j%8?.0015:.0028,j%8?0x89a09c:0xf2da9e,5);
    }
    const ticks=trim.put(rig,"shell");ticks.castShadow=false;
    const Light=E.csm.lights[0].constructor,fill=new Light(0xffeddc,3.35),edge=new Light(0xa3eeff,4.8);
    fill.position.set(-4,5,3);edge.position.set(4,3,-3);fill.target=rig;edge.target=rig;rig.add(fill,edge);
    let i=0,anim,spin=0,drag=null,zoom=1,tilt=.1,hold=0,move=false,height=1,radius=1,oldBg;
    const info=v=>{el("specSub").textContent=String(i+1).padStart(2,"0")+"  /  17     "+(i===0?"調査隊":i<4?"未記載種":i<=6?"動物":"植物・菌類");
      el("specTitle").textContent=v.name;el("specLatin").textContent=v.sci;el("specText").textContent=v.text[0];};
    function choose(index){
      i=(index+ids.length)%ids.length;
      choice.value=String(i);turn.clear();const id=ids[i];info(records[i]);
      let root;
      if(!i){
        const person=new Researcher();root=person.root;
        anim=dt=>{person.setPose(move?{walk:1}:{idle:1},{},{walk:1},dt);person.update(dt);};
      }else if(i<=6){
        const animal=faunaRig(id);root=animal.root;
        anim=dt=>animal.tick(dt,move?["","walk","lunge","run","threat","flap","walk"][i]:i===3?"listen":"idle");
      }else{root=botanic(id,0,true).clone();anim=()=>{};}
      root.updateMatrixWorld(true);
      const pts=[],v=new T.Vector3();let ymin=Infinity,ymax=-Infinity,xmin=Infinity,xmax=-Infinity,zmin=Infinity,zmax=-Infinity;
      root.traverse(o=>{
        if(!o.isMesh)return;
        const pos=o.geometry.attributes.position;
        for(let n=0;n<pos.count;n++){
          v.fromBufferAttribute(pos,n).applyMatrix4(o.matrixWorld);
          ymin=min(ymin,v.y);ymax=max(ymax,v.y);xmin=min(xmin,v.x);xmax=max(xmax,v.x);zmin=min(zmin,v.z);zmax=max(zmax,v.z);
          pts.push(v.x,v.z);
        }
      });
      const cx=(xmin+xmax)/2,cz=(zmin+zmax)/2;
      height=ymax-ymin;radius=0;
      for(let j=0;j<pts.length;j+=2)radius=max(radius,Math.hypot(pts[j]-cx,pts[j+1]-cz));
      const base=max(height*.38,radius*1.046);
      root.position.set(-cx,-ymin,-cz);
      turn.add(root);table.scale.setScalar(base);ticks.scale.setScalar(base);ticks.position.y=.002*base;
      spin=i>0&&i<7?1.02:-.53;tilt=height<radius?.29:.115;zoom=1;move=false;
      el("pose").hidden=i>6;el("pose").textContent="動きを見る";hold=1.35;
    }
    function open(){
      if(g.state!=="title")return;
      oldBg=E.scene.background;
      for(const obj of E.scene.children)if(obj!==E.camera&&!obj.isLight){
        seen.set(obj,obj.visible);obj.visible=false;
      }
      E.scene.background=backdrop;E.scene.add(rig);E.setTime(.38);E.canopyAtCamera=0;
      g.state="cabinet";el("title").hidden=true;shelf.hidden=false;
      choose(i);
    }
    function close(){
      if(g.state!=="cabinet")return;
      E.scene.remove(rig);E.scene.background=oldBg;
      seen.forEach((vis,obj)=>{obj.visible=vis;});seen.clear();drag=null;
      shelf.hidden=true;g.toTitle();
    }
    const magnify=ratio=>{zoom=clamp(zoom*ratio,.69,2.65);hold=3;};
    el("btnModels").onclick=open;el("modelsBack").onclick=close;
    el("specPrev").onclick=()=>choose(i-1);el("specNext").onclick=()=>choose(i+1);
    el("closer").onclick=()=>magnify(1.23);el("further").onclick=()=>magnify(1/1.23);
    el("pose").onclick=()=>{move=!move;el("pose").textContent=move?"待機に戻す":"動きを見る";};
    choice.onchange=()=>choose(+choice.value);
    const pad=el("specDrag");
    pad.onpointerdown=e=>{drag=[e.clientX,e.clientY,spin,tilt];pad.setPointerCapture(e.pointerId);};
    pad.onpointermove=e=>{if(drag){spin=drag[2]+(e.clientX-drag[0])*.012;tilt=clamp(drag[3]+(e.clientY-drag[1])*.006,-.19,.99);}};
    pad.onpointerup=pad.onpointercancel=()=>{drag=null;hold=3;};
    pad.onwheel=e=>{e.preventDefault();magnify(e.deltaY>0?.91:1.1);};
    document.addEventListener("keydown",e=>{
      if(g.state!=="cabinet")return;
      if(e.key==="Escape")close();
      if(e.target!==choice&&/^Arrow(Left|Right)$/.test(e.key))choose(i+(e.key==="ArrowRight"?1:-1));
    });
    return {open,frame(dt){
      anim(dt);hold-=dt;
      if(!drag&&hold<0)spin+=dt*.17;
      turn.rotation.y=spin;
      const cam=E.camera,tan=Math.tan(cam.fov*PI/360);
      const wide=cam.aspect>1.26,narrow=cam.aspect<.9;
      const dist=max((height*.53+radius*abs(sin(tilt)))/(wide?.72:narrow?.46:.58),radius/(cam.aspect*(wide?.53:.78)))/tan+.54*radius;
      const d=max(dist/zoom,radius+.195),h=25+height*.51;
      rig.position.x=wide?d*tan*cam.aspect*.155:0;
      cam.position.set(0,h+sin(tilt)*d,cos(tilt)*d);cam.lookAt(0,h,0);
    }};
  }
  const galleryStyle=`
   #modelDesk{position:fixed;inset:0;z-index:28;background:radial-gradient(ellipse at center,transparent 42%,#00101993 105%);color:#f3eedc;font-family:var(--ui);touch-action:none}
   #specDrag{position:absolute;inset:0;cursor:grab;touch-action:none}
   #specDrag:active{cursor:grabbing}
   #modelDesk header,#modelDesk footer,#specLabel,#specZoom{position:absolute;left:5vw;right:5vw}
   #modelDesk header{display:flex;align-items:center;justify-content:space-between;top:calc(var(--st) + 3vh);font:600 12px var(--mono);letter-spacing:.14em;color:#bfd4ce}
   #specLabel{top:30%;max-width:22vw;text-shadow:0 1px 7px #061920;pointer-events:none}
   #specSub{color:#ffd293;font:13px var(--mono);white-space:pre;letter-spacing:.13em}
   #specTitle{font:600 clamp(25px,3vw,53px) serif;letter-spacing:.08em;margin:.33em 0;line-height:1.18}
   #specLatin{font:italic 16px Georgia,serif;color:#d6e5df}
   #specText{font:14px/1.92 var(--ui);color:#d7dfd6}
   #specZoom{display:flex;gap:6px;bottom:calc(6vh + var(--sb));right:auto}
   #modelDesk footer{bottom:calc(4vh + var(--sb));left:auto;text-align:right}
   #modelDesk footer small{display:block;color:#c8dfd5;font-size:11px;margin-bottom:9px;letter-spacing:.07em}
   #modelChoice{max-width:54vw;font-size:14px;border-radius:5px;height:40px;margin:0 5px}
   #modelDesk button{min-height:39px;background:#0318197d}
   @media(max-aspect-ratio: 126/100){
     #specLabel{top:calc(10vh + var(--st));max-width:none;text-align:center}
     #specTitle{font-size:26px;margin:6px auto}#specLatin{font-size:13px}
     #specText{display:none}
     #specZoom{bottom:calc(13vh + var(--sb));right:5vw;justify-content:center}
     #modelDesk footer{left:5vw;text-align:center;bottom:calc(2vh + var(--sb))}
   }
   @media(max-height:530px){
     #modelDesk header{top:2vh;font-size:10px}
     #specText,#modelDesk footer small{display:none}
     #modelDesk footer,#specZoom{bottom:calc(2vh + var(--sb))}
     #modelDesk button,#modelChoice{padding:4px 8px;min-height:32px;font-size:11px;height:32px}
   }
  `;

  let desk,nav,scope;
  function palm(g,b,h,a){
    const obj=botanic("palm",0).clone();
    obj.position.set(...b);obj.rotation.y=-a;obj.scale.setScalar(h/9.8);
    g.world.group.add(obj);
    g.world.specimens.push({species:"palm",pos:new T.Vector3(...b),y:h*.42,radius:1.6,obj});
  }
  function install(g,species){
    const sheet=document.createElement("style");sheet.textContent=style+galleryStyle;document.head.appendChild(sheet);
    wildGarden(g);
    desk=displayCase(g,species);
    nav=navigatorKit(g);
    scope=makeScope();
  }
  return {Researcher,faunaRig,botanic,palm,install,showModels(){desk.open();},display(dt){desk.frame(dt);},update(g,dt){nav();scope(g,dt);}};
};
