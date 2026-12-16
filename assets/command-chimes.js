/* Mix a material sound with one short accent per actual command step.
   Sources route through the existing game bus and respect its volume controls. */
(()=>{
  'use strict';
  const voices={
    SPIRIT:[440,1.498,2.0,890],LIFE:[329.63,1.25,1.498,1550],WATER:[246.94,2,2.99,680],
    PLAGUE:[146.83,.74,1.056,1860],METAL:[293.66,2.72,4.12,3400],LIGHT:[587.33,1.25,2,5690],
    SPEED:[164.81,1.5,3,2210],DARKNESS:[73.42,1.06,.667,302],PSYCHIC:[392,1.012,1.498,1530],
    CHAOS:[220,1.413,2.06,2350],CLARITY:[659.25,1.5,2,4300],CORRUPTION:[123.47,1.044,.75,1430],
    COURAGE:[196,1.5,2,1090],FEAR:[103.83,1.03,2.88,422],LUCK:[493.88,1.26,1.5,2800],
    MIRROR:[523.25,1.5,2,3960],PEACE:[349.23,1.25,1.5,770],SMOKE:[164.81,1.5,1.96,513],
    TIME:[293.66,2,3.01,1940],WAR:[98,1.5,2,510],
    DEATH:[138.59],FIRE:[196],GRAVITY:[110],ICE:[659.25]
  };
  function play(p,stage,tone,air){
    const [f,q,r,hz]=voices[p]||[294,1.5,2,1200];
    if(stage.startsWith('motion-')){
      const verb=stage.slice(7),pitch=Math.min(820,Math.max(f,241));
      const note=(k,when=0,end=k)=>tone(pitch*k,when,.28,.061,'triangle',pitch*end);
      switch(verb){
        case 'draw':case 'refill':case 'reveal':case 'free':case 'plus':case 'four':
          note(1);note(1.5,.052);air(0,.17,2690,.042);break;
        case 'force':case 'both':case 'drop':case 'minus':case 'random':
          air(0,.19,1170,.12);note(1,0,.51);break;
        case 'move':case 'recall':case 'deck':case 'recycle':
          air(0,.24,3100,.139);note(.68,0,1.6);break;
        case 'sort':case 'shuffle':case 'cycle':case 'cross':case 'swap':
          air(0,.19,2580,.106);air(.11,.17,1500,.09);note(.72,0,1.47);note(1.47,.076,.72);break;
        case 'flip':case 'copy':case 'veil':
          air(0,.136,4100,.107);note(1.24,0,.83);note(.83,.071,1.24);break;
        case 'erase':tone(157,0,.33,.25,'sine',44);air(0,.26,4600,.171);break;
        case 'seal':case 'skip':case 'mute':tone(331,0,.24,.079,'triangle',141);tone(661,.034,.18,.04);break;
        case 'declare':for(let i=0;i<3;i++)note(1+i*.25,i*.05);break;
        default:tone(119,0,.247,.146,'sine',61);air(0,.19,1200,.051);
      }
      return;
    }
    const hit=stage==='impact'||stage==='contact',short=stage==='launch'||stage==='contact';
    const d=short?.44:hit?.79:.95;
    const mode=['WAR','COURAGE','SPEED','METAL','CHAOS'].includes(p)?'triangle':'sine';
    air(0,d*.87,hz,p==='SMOKE'?.275:hit?.11:.075);
    tone(hit?f*q:f,0,d,.127,mode,p==='SPEED'?f*(hit?.5:3):f*(hit?1:.98));
    tone(f*r,.062,d*.94,.072,'sine',f*r*(hit?1.007:.994));
    if(hit)tone(f>319?155:98,.005,.38,.19,'sine',42);
    if(p==='TIME'||p==='LUCK')for(let i=0;i<(short?2:4);i++)tone(1250+i*282,.1*i,.072,.079,'triangle',513);
    if(['DARKNESS','PLAGUE','FEAR','WAR','CORRUPTION'].includes(p))tone(87,.083,d,.196,'sine',32);
    if(p==='WATER'||p==='LIFE')for(let i=0;i<3;i++)tone(f*(2+i*.5),.12*i,.29,.058,'sine',f*(3+i*.56));
  }
  window.CommandChimes=Object.freeze({play,voices});
})();
