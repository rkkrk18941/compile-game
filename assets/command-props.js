/* Animated props for individual effect steps. The back sprite carries no
   number or identity. No hand, deck or unrevealed target is consulted. */
(()=>{
  'use strict';
  const S=window.TableShot;if(!S)return;
  const {tau,clamp,span,mix,smooth,out,rng,circle,line,poly,gradient,glow,star}=S;
  const {sin,cos,PI,abs,max,min}=Math;
  function prop(g,c,face,back,step,u,v,low,order=0){
    const {kind:k,count:n}=step;
    const f=smooth(u,.06,.92),a=out(span(u,.02,.59)),b=smooth(u,.35,.96),pulse=sin(PI*f);
    const side=(v+order)%2?-1:1;
    function card(x,y,r=0,h=.51,flip=0,img=face,opacity=1){
      const z=cos(flip*PI);
      if(opacity<=0)return;
      g.save();g.globalAlpha*=opacity;g.translate(x,y);g.rotate(r);
      g.scale(h*max(.023,abs(z)),h);
      g.shadowColor='#010312be';g.shadowBlur=9;
      g.drawImage(z<0?back:img,-77,-108);g.restore();
    }
    const little=(x,y,r,h=.39,alpha=1)=>card(x,y,r,h,0,back,alpha);
    const along=(len,fn)=>{for(let i=0;i<len;i++)fn(i,i-(len-1)/2);};
    const rays=(x,y,angle,len)=>{
      for(let j=-2;j<=2;j++){
        const dx=cos(angle)*len,dy=sin(angle)*len;
        line(g,[x-dx,y-dy+j*7,x,y+j*7],gradient(g,x-dx,y-dy,x,y,[c[0]+'00',c[1],c[2]]),j?1.2:2.6);
      }
    };
    const scatter=(count,enemy,rand=false)=>{
      along(count,(i,j)=>{
        const q=smooth(u,.07+i*.056,.76+i*.05),dir=enemy?-1:1;
        const x=j*43+side*(119+13*j)*q,y=dir*(-28+q*114);
        if(q>0&&q<1)rays(x,y,atan2(y+dir*28,x-j*43),57);
        little(x,y,j*.15+q*side*1.1,(.53-count*.027)*(1-.37*q),1-.88*q);
      });
    };
    const atan2=Math.atan2;
    const draw=(count,direction=1)=>{
      along(count,(i,j)=>{
        const q=out(span(u,.02+.085*i,.70+.068*i));
        const x=mix(144*side,j*57,q),y=mix(-64*direction,11*direction,q)-42*sin(PI*q);
        little(x,y,direction*(j*.21+(1-q)*side*.78),(.26+q*(.28-.025*count)),.36+.64*q);
        if(q>.03&&q<.97)star(g,x+side*19,y+13,14*sin(q*PI),c[2]);
      });
    };
    switch(k){
      case 'draw':case 'refill':draw(n,k==='draw'?1:-1);break;
      case 'drop':case 'force':scatter(n,k==='force');break;
      case 'both':scatter(3,false);g.save();g.scale(-1,1);scatter(3,true);g.restore();break;
      case 'random':
        along(5,(i,j)=>{
          const vanish=i===(v%5)?b:0;
          little(j*54+15*sin(11*u+i)*(1-b),j*j*4-vanish*97,j*.16+vanish*.68,.39,1-vanish);
          if(i===Math.floor(u*8)%5&&u<.57)star(g,j*54,-40,24,c[1]);
        });break;
      case 'cross':
        for(const sign of [-1,1]){
          const x=sign*(125-250*f),y=sign*sin(PI*f)*59;
          little(x,y,sign*(.17+sin(PI*f)*.62),.5);
          rays(x,y,sign===1?PI:0,51*pulse);
        }break;
      case 'flip':case 'reveal':case 'veil':
        along(n,(i,j)=>{
          const q=smooth(u,.07+.07*i,.68+.08*i);
          const turn=k==='reveal'?1-q:q;
          const x=j*66,y=-25*sin(PI*q);
          card(x,y,j*.112+side*(.14*sin(PI*q)),(.61-.043*n)*(1+.24*sin(PI*q)),turn);
          if(abs(q-.5)<.32)glow(g,x,y,72,c[2],1-abs(q-.5)*2,.06);
          if(k==='reveal')star(g,x+18,y-14,30*sin(q*PI),c[1]);
        });break;
      case 'move':case 'swap':case 'sort':case 'free':case 'swapAll':
        {
          const paired=k==='swap'||k==='sort',total=paired?(k==='sort'?3:2):n;
          const dir=k==='free'?-1:side;
          const lanes=k==='free'?[-1,0,1]:[-1,1];
          for(const j of lanes)line(g,[j*127-27,38,j*127-31,44,j*127+32,44,j*127+28,38],c[1],2);
          along(total,(i,j)=>{
            const q=smooth(u,.07+i*.035,.83+i*.04);
            let x=mix(-118,118,q)*dir+j*24,y=-67*sin(PI*q)+j*9;
            if(paired){
              const p=k==='sort'?107:114;
              const dest=k==='sort'?((i+1)%3)-1:-j*2;
              x=mix(k==='sort'?j:j*2,dest,q)*p;y=(i%2?41:-68)*pulse;
            }
            rays(x,y,(paired?i%2:side<0)?PI:0,pulse*68);
            card(x,y,j*.09+dir*sin(PI*q)*.29,total>2?.37:.50,0,i%2?back:face);
          });
        }break;
      case 'recall':case 'deck':case 'recycle':
        along(k==='recycle'?4:n,(i,j)=>{
          const q=smooth(u,.07+i*.044,.84+.03*i);
          const x=mix(j*62-63,115-i*3,q),y=39*q-90*sin(PI*q);
          if(q>.05&&q<.95)rays(x,y,1.1*q,58);
          card(x,y,.08*j-.74*sin(PI*q),.46-.19*q,k==='recall'?0:q);
        });break;
      case 'place':case 'play':case 'bury':
        along(n,(i,j)=>{
          const q=out(span(u,.06+i*.08,.65+i*.07));
          const x=j*66,y=-158*(1-q)+12*sin(PI*span(u,.42,.91));
          glow(g,x,27,70,c[1],pulse,.19);
          card(x,y,-.36*(1-q),(.54-n*.025)*(1+(1-q)*.64),k==='play'?0:1);
          if(k==='bury')card(x+9,12-37*sin(PI*q),.12,.38);
        });break;
      case 'erase':{
        const seed=rng(114+v);
        along(n,(i,j)=>{
          g.save();g.translate(j*72,0);g.scale(n>2?.39:.55,n>2?.39:.55);
          const q=out(span(u,.33+i*.039,.93+i*.02));
          if(q===0)g.drawImage(face,-77,-108);
          for(let y=0;y<4;y++)for(let x=0;x<4;x++){
            const angle=atan2(y-1.5,x-1.5)+(seed()-.5)*1.1,d=(93+seed()*198)*q;
            g.save();g.translate(x*38.5-57.75+d*cos(angle),54*y-81+sin(angle)*d+q*q*100);
            g.rotate((seed()-.5)*q*6.5);g.globalAlpha*=(1-q);
            if(q>0)g.drawImage(face,x*38.5,y*54,38.5,54,-19.25,-27,38.5,54);
            g.restore();
          }
          if(u>.16)star(g,0,0,156*sin(PI*span(u,.18,.64)),c[2]);g.restore();
        });break;
      }
      case 'cycle':case 'shuffle':
        for(let i=0;i<6;i++){
          const theta=i*tau/6+f*tau*(k==='cycle'?1:-1),r=114*pulse+5;
          little(cos(theta)*r,sin(theta)*r*.52,theta*pulse,.395);
        }break;
      case 'copy':
        for(const sign of [-1,1])card(sign*(6+86*a),-18*pulse,sign*.13,.51,0,face,.42+.58*a);
        line(g,[0,-71,0,67],c[2],2);glow(g,0,0,95,c[1],.74,.09);break;
      case 'declare':
        for(let i=-2;i<=2;i++){
          let x=(i*77+550*f+192.5)%385-192.5;
          facetMark(g,x,0,14+24*(1-abs(x)/192.5),c);
        }
        star(g,0,0,52*b,c[2]);break;
      case 'plus':case 'minus':case 'four':
        card(0,0,0,.53+.13*f);
        for(let i=0;i<4;i++){
          const y=((i*.25+u)%1-.5)*130;
          for(const s of [-1,1]){
            line(g,[s*72-10,y,s*72+10,y],c[2],4);
            if(k!=='minus')line(g,[s*72,y-10,s*72,y+10],c[2],4);
          }
        }break;
      case 'seal':case 'mute':case 'skip':
        card(0,0,0,.52,1);
        for(const sign of [-1,1]){
          g.save();g.rotate(sign*.72);g.translate(0,(1-a)*sign*92);
          line(g,[-94,0,94,0],c[3],17);line(g,[-94,0,94,0],c[1],4);
          for(let i=-4;i<=4;i++)poly(g,[i*20,-8,i*20+6,0,i*20,8,i*20-6,0],c[2]);g.restore();
        }
        facetMark(g,0,0,b*29,c);break;
    }
  }
  function facetMark(g,x,y,w,c){
    poly(g,[x,y-w,x+w*.65,y,x,y+w,x-w*.65,y],c[0]);
    poly(g,[x,y-w,x+w*.65,y,x,y+w],c[2]);
    glow(g,x,y,w*1.7,c[1],.46);
  }
  function perform(g,c,face,back,plan,t,v,low,scale=1,dy=119){
    const {i,u}=window.CommandScenes.phase(t,plan.length);
    const op=plan[i];if(!op)return;
    const actions=op.options||[op];
    const alpha=smooth(t,0,.105)*(i===plan.length-1?1:1-smooth(u,.87,1))*smooth(u,0,.07);
    if(alpha<=.001)return;
    g.save();g.translate(0,dy);g.scale(scale,scale);g.globalAlpha*=alpha;
    glow(g,0,0,194,'#020412',.91,.46);
    if(actions.length>1){
      line(g,[0,-44,0,44],c[2]+'ad',1.9);
      actions.forEach((item,j)=>{
        g.save();g.translate(j?89:-89,0);g.scale(.614,.614);prop(g,c,face,back,item,u,v,low,i);g.restore();
      });
    }else prop(g,c,face,back,op,u,v,low,i);
    g.restore();
  }
  window.CommandProps=Object.freeze({perform});
})();
