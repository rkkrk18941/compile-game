/* A visual score for each printed command. Only public protocol, number and
   channel go in. A possible branch is not a prediction of either player's move. */
(()=>{
  'use strict';
  const score={
    SPIRIT:{0:{m:'cycle draw',b:'skip'},1:{t:'free',m:'draw2',b:'drop|flip'},2:'flip?',3:{t:'move?'},4:'swap',5:'drop'},
    LIFE:{0:{t:'erase',m:'placeAll'},1:'flip flip',2:'draw flip?',3:{t:'place'},4:'draw',5:'drop'},
    WATER:{0:'flip flip',1:'place2',2:'draw2 swap',3:'recallAll',4:'recall',5:'drop'},
    DEATH:{0:'erase2',1:{t:'draw? erase erase'},2:'eraseAll',3:'erase',4:'erase',5:'drop'},
    PLAGUE:{0:{m:'force',b:'seal'},1:{t:'draw',m:'force'},2:'dropMany forceMany',3:'flipAll',4:{b:'erase flip?'},5:'drop'},
    GRAVITY:{0:'buryMany',1:'draw2 move',2:'flip move',4:'move',5:'drop',6:'place'},
    METAL:{0:{t:'minus2',m:'flip'},1:'draw2 seal',2:{t:'seal'},3:'draw eraseAll',5:'drop',6:{t:'erase'}},
    LIGHT:{0:'flip drawMany',1:{b:'draw'},2:'draw2 reveal move?|flip?',3:'moveAll',4:'revealAll',5:'drop'},
    FIRE:{0:{t:'draw flip',m:'flip draw2'},1:'drop erase',2:'drop recall',3:{b:'drop? flip'},4:'dropMany drawMany',5:'drop'},
    SPEED:{0:'play',1:{t:'draw',m:'draw2'},2:{t:'move'},3:{m:'move',b:'move? flip'},4:'move',5:'drop'},
    DARKNESS:{0:'draw3 move',1:'flip move?',2:{t:'four',m:'flip?'},3:'place',4:'move',5:'drop'},
    PSYCHIC:{0:'draw2 force2 revealAll',1:{m:'veil',b:'flip'},2:'force2 swap?',3:'force move',4:{b:'recall? flip'},5:'drop'},
    CHAOS:{0:{m:'flip3',b:'cross'},1:'sort sort',2:'move',3:{b:'free'},4:{b:'dropAll drawMany'},5:'drop'},
    CLARITY:{0:{t:'plus'},1:{t:'reveal drop?',m:'revealAll',b:'draw3'},2:'revealAll draw shuffle play',3:'revealAll draw shuffle',4:'recycle?',5:'drop'},
    CORRUPTION:{0:{t:'flip',b:'free'},1:{m:'recall',b:'deck'},2:{t:'force',m:'draw drop'},3:'flip?',5:'drop',6:{t:'drop|erase'}},
    COURAGE:{0:{t:'draw',m:'draw',b:'drop? force'},1:'erase',2:{m:'draw',b:'draw'},3:{b:'move?'},5:'drop',6:{t:'flip'}},
    FEAR:{0:{t:'mute',m:'move|flip'},1:'draw2 forceAll refill',2:'recall',3:'move',4:'random',5:'drop'},
    ICE:{1:{m:'move?',b:'force'},2:'move',3:{t:'move?'},4:{b:'seal'},5:'drop',6:{t:'seal'}},
    LUCK:{0:'declare draw3 reveal play?',1:'place flip',2:'drop drawMany',3:'declare drop erase',4:'drop erase',5:'drop'},
    MIRROR:{0:{t:'plus'},1:{b:'copy?'},2:'swapAll',3:'flip flip',4:{b:'draw'},5:'drop'},
    PEACE:{1:{m:'both',b:'draw'},2:'draw place',3:'drop? flip',4:{b:'draw'},5:'drop',6:'flip'},
    SMOKE:{0:'placeAll',1:'flip move?',2:{t:'plus'},3:'place',4:'move',5:'drop'},
    TIME:{0:'play recycle',1:'flip dropAll',2:{t:'draw move?',m:'recycle?'},3:'reveal place',4:'draw2 drop2',5:'drop'},
    WAR:{0:{t:'flip?',b:'erase?'},1:{b:'dropMany cycle'},2:{m:'flip',b:'forceAll'},3:{m:'draw',b:'place?'},4:'force',5:'drop'}
  };
  const words={cycle:'リフレッシュ',draw:'ドロー',skip:'省略',free:'自由配置',flip:'反転',drop:'捨て札',move:'移動',swap:'交換',
    erase:'削除',place:'裏向き配置',recall:'手札へ',force:'相手が捨てる',seal:'制限',bury:'下に配置',minus:'減算',reveal:'公開',
    play:'プレイ',four:'値を4に',veil:'裏向き限定',cross:'相互ドロー',sort:'並べ替え',plus:'加算',shuffle:'シャッフル',
    recycle:'山札に戻す',deck:'山札の上へ',mute:'無効化',refill:'相手が引く',random:'ランダム破棄',declare:'宣言',copy:'複製',both:'両者が捨てる'};
  function channel(p,v,desc='',tag=''){
    const r=score[p]?.[v];if(!r||typeof r==='string')return 'm';
    for(const [name,key] of [['上段','t'],['中段','m'],['下段','b']])if(tag.startsWith(name)&&r[key])return key;
    const entries=Object.keys(r);
    if(entries.length===1)return entries[0];
    if(typeof DB!=='undefined'){
      const match=entries.find(k=>DB[p]?.[v]?.[k]===desc);
      if(match)return match;
    }
    if(/プレイ効果|公開により|反転により|能力発動/.test(tag)&&r.m)return 'm';
    if(/開始|終了|誘発|覆われる前/.test(tag+desc)){
      if(p==='WAR'&&v===0)return /リフレッシュ/.test(desc)?'t':'b';
      if(p==='CLARITY'&&v===1)return /覆われる/.test(desc)?'b':'t';
      if(p==='COURAGE'&&v===0)return /終了/.test(tag+desc)?'b':'t';
      if(p==='SPIRIT'&&v===1)return 'b';
      return r.t?'t':'b';
    }
    return r.m?'m':entries[0];
  }
  function step(str){
    const [,kind,n,optional]=/^([a-z]+)([23]|All|Many)?(\?)?$/.exec(str);
    return {kind,count:n==='All'?4:n==='Many'?3:Number(n)||1,label:words[kind]+(n==='All'?'・全体':Number(n)?' ×'+n:'')+(optional?'〈任意〉':'')};
  }
  function plan(p,v,key='m'){
    const row=score[p]?.[v];
    const seq=(typeof row==='string'?row:row?.[key]||row?.m||row?.t||row?.b);
    if(!seq)return [];
    const steps=seq.split(' ').map(x=>{
      const options=x.split('|').map(step);
      return {...options[0],options,label:options.map(o=>o.label).join(' / ')};
    });
    if(p==='TIME'&&Number(v)===1)steps[1].label='山札を捨てる';
    if(p==='CORRUPTION'&&Number(v)===1&&key==='b')steps[0].label='山札の上へ';
    if(p==='LIGHT'&&Number(v)===0)steps[1].label='値の分ドロー';
    if(p==='FIRE'&&Number(v)===4)steps[1].label='枚数＋1ドロー';
    if(p==='CLARITY'&&Number(v)===0)steps[0].label='手札1枚につき＋1';
    if(p==='CLARITY'&&[2,3].includes(Number(v)))steps[1].label='値'+(Number(v)===2?'1':'5')+'を引く';
    if(p==='MIRROR'&&Number(v)===2)steps[0].label='スタック交換';
    return steps;
  }
  const verbs={move:'move',flip:'flip',return:'recall',erase:'erase',deck:'deck'};
  function phase(t,n){
    const x=Math.min(.99999,Math.max(0,(t-.092)/.77))*n,i=Math.floor(x);
    return {i,u:x-i};
  }
  const cues=(n,ratio)=>Array.from({length:n},(_,i)=>[(.092+(i+.48)*.77/n)*ratio,'action'+i]);
  window.CommandScenes=Object.freeze({score,words,plan,channel,phase,cues,hit:k=>step(verbs[k]||'move')});
})();
