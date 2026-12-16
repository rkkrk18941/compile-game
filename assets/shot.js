/* Presentation clock shared by the two tables. No game state or network access. */
(() => {
  'use strict';
  const tau=2*Math.PI, clamp=t=>Math.max(0,Math.min(1,t)), mix=(a,b,t)=>a+(b-a)*t;
  const span=(t,a=0,b=1)=>clamp((t-a)/(b-a));
  const smooth=(t,a,b)=>{const k=span(t,a,b);return k*k*(3-2*k);};
  const out=t=>1-(1-clamp(t))**3;
  const rng=seed=>()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  function circle(g,x,y,r,c){
    if(r<=0)return;
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  }
  function line(g,pts,c,w,closed=false){
    g.beginPath();g.moveTo(pts[0],pts[1]);
    for(let j=2;j<pts.length;j+=2)g.lineTo(pts[j],pts[j+1]);
    if(closed){g.closePath();g.fillStyle=c;g.fill();}
    if(w>0){g.strokeStyle=c;g.lineWidth=w;g.stroke();}
  }
  const poly=(g,pts,c)=>line(g,pts,c,0,true);
  const gradient=(g,x,y,xx,yy,colors)=>{
    const grad=g.createLinearGradient(x,y,xx,yy);
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));return grad;
  };
  function glow(g,x,y,r,color,alpha=1,ratio=1){
    if(r<.1||alpha<=0)return;
    const l=g.createRadialGradient(0,0,0,0,0,r);
    l.addColorStop(0,color);l.addColorStop(.24,color+'a0');l.addColorStop(1,color+'00');
    g.save();g.translate(x,y);g.scale(1,ratio);g.globalAlpha*=clamp(alpha);
    g.fillStyle=l;g.fillRect(-r,-r,2*r,2*r);g.restore();
  }
  function star(g,x,y,r,col){
    glow(g,x,y,r*.7,col,.53);
    poly(g,[x-r,y,x-r*.07,y-r*.05,x,y-r*.55,x+r*.07,y-r*.05,x+r,y,x+r*.07,y+r*.05,x,y+r*.55,x-r*.07,y+r*.05],'#fffce6');
  }
  function sheet(w,h){
    const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(w));cv.height=Math.max(1,Math.round(h));return cv;
  }
  function run({host,ms,paint,onEnd,onCue,markers=[],interactive=false,label='',className='',light=false}){
    const cv=sheet(1,1),g=cv.getContext('2d',{alpha:true});
    if(!g)throw Error('Canvas unavailable');
    cv.className=className;
    Object.assign(cv.style,{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:interactive?'auto':'none'});
    if(interactive){cv.setAttribute('aria-label',label+'　タップでスキップ');cv.setAttribute('role','button');cv.tabIndex=0;cv.style.cursor='pointer';}
    else cv.setAttribute('aria-hidden','true');
    host.append(cv);
    let stopped=false,raf=0,timeout=0,last=-1000,cue=0,w=0,h=0,res=1,resolve;
    const promise=new Promise(r=>{resolve=r;}),start=performance.now();
    const stop=()=>{
      if(stopped)return;stopped=true;
      clearTimeout(timeout);cancelAnimationFrame(raf);cv.remove();
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('pagehide',stop);
      if(interactive)window.removeEventListener('keydown',key,true);
      try{onEnd?.();}finally{resolve();}
    };
    const key=e=>{
      if(['Escape',' ','Enter'].includes(e.key)){
        e.stopPropagation();e.preventDefault();if(!e.repeat)stop();
      }
    };
    function hidden(){if(document.hidden)stop();}
    if(interactive){
      cv.addEventListener('click',e=>{e.stopPropagation();stop();});
      window.addEventListener('keydown',key,true);
    }
    document.addEventListener('visibilitychange',hidden);
    window.addEventListener('pagehide',stop);
    const frame=ts=>{
      if(stopped)return;
      if(!cv.isConnected||document.hidden||ts>=start+ms){stop();return;}
      try{
        if(ts-last>=(light?32:15)){
          last=ts;
          const nw=host.clientWidth||innerWidth,nh=host.clientHeight||innerHeight;
          if(nw!==w||nh!==h){
            w=nw;h=nh;
            res=Math.min(devicePixelRatio||1,light?1.1:2,Math.sqrt((light?480000:1550000)/(w*h)));
            cv.width=Math.round(w*res);cv.height=Math.round(h*res);
          }
          const t=clamp((ts-start)/ms);
          while(cue<markers.length&&markers[cue][0]<=t){
            const mark=markers[cue++];
            if(t-mark[0]<.12)try{onCue?.(mark[1]);}catch{}
          }
          g.setTransform(res,0,0,res,0,0);g.clearRect(0,0,w,h);
          g.save();paint(g,w,h,t);g.restore();
        }
        raf=requestAnimationFrame(frame);
      }catch(err){console.warn('Scene interrupted',err);stop();}
    };
    timeout=setTimeout(stop,ms+250);
    frame(start);
    return {promise,stop,cv};
  }
  window.TableShot=Object.freeze({tau,clamp,mix,span,smooth,out,rng,circle,line,poly,gradient,glow,star,sheet,run});
})();
