/* Read-only tactical display and the command viewer. No simulation, RNG or
   network calls. The live player, protocol list and text come from the game. */
(()=>{
  'use strict';
  const channels=[['t','上段'],['m','中段'],['b','下段']];
  const effects=[
    ['erase','削除',/削除/],['flip','反転',/反転/],['shift','移動',/移動/],
    ['recall','回収',/戻す|戻し|戻せ/],['swap','交換',/入れ替|並べ替/],
    ['peek','公開',/公開|見る|確認でき/],['draw','ドロー',/引く|引き|引け|引い/],
    ['drop','捨て札',/捨て/],['deploy','配置',/プレイ/],['cycle','循環',/リフレッシュ|シャッフル/],
    ['copy','複製',/発動/],['seal','制限',/できない|省略|無視/],['boost','強化',/値|合計/]
  ];
  function actions(s){
    const hits=[];
    for(const [kind,name,pattern] of effects){
      const at=s.search(pattern);
      if(at>=0)hits.push({kind,name,at});
    }
    hits.sort((a,b)=>a.at-b.at);
    return hits.length?hits:[{kind:'boost',name:'能力'}];
  }
  function pace(host) {
    const row=document.createElement('div');
    row.className='cmd-pace';
    row.innerHTML='<span>対戦テンポ</span>';
    const opt=[['quick','高速'],['normal','標準'],['read','じっくり']];
    const paint=()=>row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String((SET.commandPace||'read')===b.value)));
    for(const [key,label] of opt){
      const b=document.createElement('button');
      b.type='button';b.value=key;b.textContent=label;
      b.onclick=()=>{SET.commandPace=key;saveSettings();document.querySelectorAll('.cmd-pace button').forEach(el=>el.setAttribute('aria-pressed',String(el.value===key)));};
      row.append(b);
    }
    host.append(row);paint();
    return row;
  }
  function timing(reading,count,compile,final) {
    const mode=SET.commandPace;
    if(mode==='quick') return compile?(final?2.9:1.9):Math.min(2.7,1.15+count*.012);
    if(mode==='normal')return Math.min(reading,Math.min(7,2.45+count*.033))+(final?1:0);
    return reading+(final?.65:0);
  }
  // Same action vocabulary, but distinct paths, rhythm and geometry for each value.
  const motion={
    erase:[[0,0,0],[0,-12,-6],[92,36,132]],
    flip:[[-45,0,-20],[0,-18,0],[45,0,20]],
    shift:[[-108,25,-30],[0,-27,-5],[108,-10,26]],
    recall:[[85,-44,54],[15,0,4],[-6,12,0]],
    swap:[[-75,14,-32],[0,-50,5],[76,15,38]],
    peek:[[0,42,0],[0,-18,0],[0,-58,0]],
    draw:[[-24,76,-24],[0,0,0],[8,-53,14]],
    drop:[[3,-50,-4],[0,2,0],[-32,99,-65]],
    deploy:[[0,-105,-22],[0,0,0],[0,4,0]],
    cycle:[[-60,-8,-75],[0,-56,0],[52,8,80]],
    copy:[[0,28,0],[0,0,0],[62,0,22]],
    seal:[[80,0,35],[10,0,3],[0,0,0]],
    boost:[[0,40,0],[0,0,0],[0,-12,0]]
  };
  function animate(cut,protocol,value,desc,duration) {
    if(!DB[protocol]?.[value])return;
    const sigil=cut.querySelector('.cin-cutsigil');
    const seq=actions(String(desc).replace(/<[^>]*>/g,''));
    const badge=document.createElement('span');
    badge.className='cmd-id';badge.textContent=String(value).padStart(2,'0');
    sigil.append(badge);
    if(!sigil.animate||matchMedia('(prefers-reduced-motion: reduce)').matches||SET.cinemaQuality==='classic')return;
    const serial=protocolPoolForSet('mixed').indexOf(protocol)*7+Number(value);
    const field=document.createElement('div');field.className='cmd-motion';sigil.append(field);
    const ms=Math.min(duration*880,1950);
    const max=SET.cinemaQuality==='light'?1:3;
    seq.slice(0,max).forEach(({kind},step)=>{
      const path=motion[kind];
      const count=kind==='swap'||kind==='copy'||kind==='seal'?2:kind==='erase'?6:1+serial%3;
      for(let j=0;j<count;j++){
        const piece=document.createElement('i');
        piece.className='cmd-piece '+kind;
        const k=j-(count-1)/2, sign=j%2?-1:1;
        const origin=kind==='erase'?360*j/count:kind==='shift'||kind==='swap'?0:k*15;
        piece.style.rotate=origin+'deg';
        field.append(piece);
        const keys=path.map(([x,y,r],index)=>{
          const scale=index===1?1:kind==='deploy'&&index===0?1.7:.74;
          const offset=(kind==='swap'||kind==='seal'||kind==='copy'?sign:1);
          const pitch=kind==='flip'?index*180:0;
          return {opacity:[0,.94,0][index],transform:'translate('+((x*offset+k*21)*(1+(serial%7)*.035))+'px,'+(y+Math.sin(serial+j)*10)+'px) rotate('+r*offset+'deg) rotateY('+pitch+'deg) scale('+scale+')'};
        });
        piece.animate(keys,{duration:ms*.61,delay:ms*(.02+step*.13+j*.019),fill:'both',easing:'cubic-bezier(.18,.63,.34,1)'});
      }
    });
    // Dashed orbital mark with a dedicated notch pattern for the protocol / value.
    const orbit=document.createElement('span');orbit.className='cmd-orbit';
    const n=4+Number(value);
    for(let j=0;j<n;j++){
      const tick=document.createElement('i');tick.style.transform='rotate('+(j*360/n+serial*17)+'deg)';orbit.append(tick);
    }
    field.append(orbit);
    orbit.animate([{transform:'rotate(0deg) scale(.3)',opacity:0},{opacity:1,offset:.27},{transform:'rotate('+((serial%2?-1:1)*(110+serial%83))+'deg) scale(1.18)',opacity:0}],{duration:ms,fill:'both'});
  }

  function score(el,p,i,a,b){
    const count=el.querySelector('.pctotal');
    if(!count||el.closest('.swaprow'))return;
    const pr=G.players[p].protocols[i], player=G.players[p];
    const need=Math.max(0,10-a,b+1-a);
    const lock=p===G.current?player.noCompileThisTurn:player.noCompileNextTurn;
    const final=!pr.compiled&&player.protocols.filter(x=>x.compiled).length===2;
    const state=lock?'禁止':need?'+'+need:pr.compiled?'再':final?'決勝':'達成';
    count.dataset.need=state;
    count.classList.toggle('ready-final',!need&&final&&!lock);
    count.classList.toggle('rdy',!need&&!lock);
    el.title=pr.name+'　'+a+' 対 '+b+'　'+(lock?'コンパイル禁止':need?'あと'+need+'点':pr.compiled?'再コンパイル条件達成':'コンパイル条件達成');
    el.setAttribute('aria-label',el.title);
    if(!el.hasAttribute('role')){
      el.setAttribute('role','button');el.tabIndex=0;
      el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click();}};
    }
  }
  function details(pr,p,l){
    const root=document.getElementById('ovList');
    if(!root||!G)return;
    const wrap=document.createElement('div');wrap.className='cmd-stats';
    const side=(q,name)=>{
      const cards=G.players[q].lines[l], total=stackTotal(q,l);
      const need=Math.max(0,10-total,stackTotal(other(q),l)+1-total);
      const raw=rawStackTotal(q,l);
      const player=G.players[q],lock=q===G.current?player.noCompileThisTurn:player.noCompileNextTurn;
      const facts=[cards.length+'枚', '基本値 '+raw];
      const penalties=G.players[other(q)].lines[l].filter(c=>!c.faceDown&&c.protocol==='METAL'&&c.value===0).length;
      if(penalties)facts.push('METAL −'+2*penalties);
      const extra=total-raw+penalties*2;
      if(extra)facts.push('加算 +'+extra);
      if(lineBlocked(q,l))facts.push('配置不可');else if(faceDownBlocked(q,l))facts.push('裏向き不可');
      if(lock)facts.push('コンパイル禁止');
      return '<div><strong>'+name+'　'+total+'</strong><b>'+(need?'あと'+need+'点':'点数条件達成')+'</b><small>'+facts.join(' ／ ')+'</small></div>';
    };
    const me=uiViewer();
    wrap.innerHTML=side(me,'自分')+side(other(me),'相手')+'<p>合計10以上、かつ相手を1点以上上回ると、自分のコンパイルフェイズに実行できます。＋は現在の相手の点数に対する不足分です。</p>';
    root.prepend(wrap);
  }

  function library(preview){
    if(document.querySelector('.cmd-library'))return;
    const el=document.createElement('section'),previous=document.activeElement;
    el.className='cmd-library';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','カード図鑑');
    el.innerHTML='<div class="cmd-shell"><header><div><small>COMPILE　/　ARCHIVE</small><h2>カード図鑑・演出</h2></div><button type="button" class="cmd-close">閉じる ×</button></header><div class="cmd-search"><select aria-label="カードセット"><option value="mixed">全セット</option><option value="set1">第1セット</option><option value="set2">第2セット</option></select><input type="search" placeholder="属性名・効果で検索" aria-label="属性名・効果で検索"></div><div class="cmd-body"><nav aria-label="プロトコル"></nav><article></article></div></div>';
    const find=s=>el.querySelector(s);
    const nav=find('nav'),body=find('article'),filter=find('select'),input=find('input');
    let selected='FIRE',number=0,found=[];
    function render(){
      nav.replaceChildren();body.replaceChildren();
      if(!found.length){body.textContent='該当するカードがありません。';return;}
      const entry=found.find(x=>x.p===selected)||found[0];selected=entry.p;
      for(const {p} of found){
        const b=document.createElement('button');b.type='button';b.style.setProperty('--ac',pmeta(p).ac);
        b.innerHTML=hexIcon(p,'')+'<span>'+esc(p)+'<small>'+esc(pmeta(p).k)+'</small></span>';
        b.setAttribute('aria-pressed',String(p===selected));b.onclick=()=>{selected=p;number=0;render();};nav.append(b);
      }
      const active=nav.querySelector('[aria-pressed=true]');
      if(active.offsetLeft<nav.scrollLeft||active.offsetLeft+active.offsetWidth>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=active.offsetLeft-10;
      if(active.offsetTop<nav.scrollTop||active.offsetTop+active.offsetHeight>nav.scrollTop+nav.clientHeight)nav.scrollTop=active.offsetTop-10;
      const p=selected,v=entry.values[number]??entry.values[0], card={protocol:p,value:v,id:'archive',owner:0,faceDown:false};
      body.style.setProperty('--ac',pmeta(p).ac);
      body.innerHTML='<div class="cmd-values"></div><div class="cmd-stage"><div class="cmd-face"></div><div class="cmd-commands"><h3>'+esc(p)+' '+v+'　<small>'+esc(pmeta(p).k)+'</small></h3></div></div>';
      const bar=find('.cmd-values'), cmds=find('.cmd-commands');
      entry.values.forEach((x,i)=>{
        const b=document.createElement('button');b.type='button';b.textContent=x;b.setAttribute('aria-label',p+' '+x);b.setAttribute('aria-pressed',String(i===number));
        b.onclick=()=>{number=i;render();};bar.append(b);
      });
      find('.cmd-face').append(scaled(fullCard(card),Math.min(252,Math.max(104,Math.floor(body.clientWidth*.39)))));
      for(const [key,label] of channels){
        const desc=DB[p][v][key];if(!desc)continue;
        const plan=window.CommandScenes?.plan(p,v,key).map(e=>e.label).join(' › ');
        const b=document.createElement('button');b.className='cmd-run';b.type='button';
        b.innerHTML='<strong>'+label+'　▷ 演出を見る</strong>'+(plan?'<small class="cmd-plan">'+esc(plan)+'</small>':'')+'<span>'+esc(desc)+'</span>';
        b.onclick=()=>{if(!Number(SET.fx)){toast('「音・演出」で演出をオンにしてください');return;}preview(card,desc,label);};
        cmds.append(b);
      }
      body.scrollTop=0;
    }
    function search(){
      const terms=input.value.trim().normalize('NFKC').toUpperCase().split(/\s+/);
      found=protocolPoolForSet(filter.value).map(p=>({p,values:valuesForProtocol(p).filter(v=>{
        const text=[p,pmeta(p).k,v,...Object.values(DB[p][v])].join(' ').normalize('NFKC').toUpperCase();
        return terms.every(t=>text.includes(t));
      })})).filter(x=>x.values.length);
      number=0;render();
    }
    const close=()=>{el.remove();previous?.focus({preventScroll:true});};
    find('.cmd-close').onclick=close;input.oninput=search;filter.onchange=search;
    el.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();close();}
      if(e.key==='Tab'){
        const items=el.querySelectorAll('button,input,select'),a=items[0],b=items[items.length-1];
        if(e.shiftKey&&document.activeElement===a){b.focus();e.preventDefault();}
        else if(!e.shiftKey&&document.activeElement===b){a.focus();e.preventDefault();}
      }
    };
    document.body.append(el);search();find('.cmd-close').focus();
  }
  window.CommandDeck=Object.freeze({pace,timing,animate,score,details,library});
})();
