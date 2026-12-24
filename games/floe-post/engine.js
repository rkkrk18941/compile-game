/* A letter is the intersection of a recipient (row) and a stamp (column).
   A view contains only information its owner may see. CPU and hint logic
   never receive the deal, the seed, or anyone else's private receipts. */
const ids=Array.from({length:16},(_,i)=>i);
const lines=[15,240,3840,61440,4369,8738,17476,34952];
const bit=i=>1<<i;
const bits=xs=>xs.reduce((a,i)=>a|bit(i),0);
const values=m=>ids.filter(i=>m&bit(i));
const count=new Uint8Array(65536);
for(let i=1;i<count.length;i++)count[i]=count[i>>1]+(i&1);
function random(s){
  s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
  return s.seed/4294967296;
}
function deal(humans,mode,seed,daily=''){
  const n=Math.max(3,humans);
  const s={humans,mode,seed,daily,n,round:1,phase:'ask',turn:0,history:[],
    notes:Array.from({length:n},()=>Array(16).fill(0)),sealed:Array(n).fill(null),
    assisted:Array(n).fill(false)};
  const deck=ids.slice();
  for(let j=15;j>0;j--){const k=Math.floor(random(s)*(j+1));[deck[j],deck[k]]=[deck[k],deck[j]]}
  s.lost=deck.pop();
  s.hands=Array.from({length:n},()=>bits(deck.splice(0,Math.floor(15/n))));
  s.public=bits(deck);
  return s;
}
function view(s,p){
  const known=s.hands.map((h,i)=>p===i?h:0);
  const counts=s.hands.map((h,i)=>lines.map(l=>p===i?count[h&l]:-1));
  for(const h of s.history){
    counts[h.to][h.line]=h.num;
    if(h.from===p && h.peek>=0)known[h.to]|=bit(h.peek);
  }
  const fixed=s.public|known.reduce((a,m)=>a|m,0);
  return {p,n:s.n,known,counts,fixed,public:s.public,round:s.round};
}
// Enumerate compatible hands, not permutations of the cards within a hand.
function infer(v,collect=false){
  const freq=ids.map(()=>0),size=Math.floor(15/v.n);
  const need=v.known.map((m,i)=>({i,m,k:size-count[m],tests:v.counts[i].map((c,j)=>[lines[j],c]).filter(x=>x[1]>=0)}))
    .filter(t=>t.i!==v.p).sort((a,b)=>a.k-b.k||b.tests.length-a.tests.length);
  const worlds=[],hands=v.known.slice();
  let total=0;
  function visit(idx,free){
    if(idx===need.length){
      const lost=31-Math.clz32(free);
      freq[lost]++;total++;
      if(collect)worlds.push([...hands,lost]);
      return;
    }
    const t=need[idx];
    function subset(mask,left,k){
      if(!k){
        for(const [l,c] of t.tests)if(count[mask&l]!==c)return;
        hands[t.i]=mask;
        visit(idx+1,free&~mask);
        return;
      }
      while(count[left]>=k){
        const b=left&-left;
        left^=b;subset(mask|b,left,k-1);
      }
    }
    subset(t.m,free,t.k);
  }
  visit(0,65535^v.fixed);
  const possible=ids.filter(i=>freq[i]);
  return {possible,mask:bits(possible),freq,total,worlds};
}
function choices(v){
  const ret=[];
  for(let to=0;to<v.n;to++)if(to!==v.p)for(let line=0;line<8;line++)
    if(v.counts[to][line]===-1)ret.push({to,line});
  return ret;
}
function ask(s,{to,line}){
  const from=s.turn,v=view(s,from);
  if(s.phase!=='ask'||!choices(v).some(q=>q.to===to&&q.line===line))throw Error('Invalid question');
  const m=s.hands[to]&lines[line], fresh=m&~v.known[to];
  const pool=values(fresh||m);
  const peek=pool.length?pool[Math.floor(random(s)*pool.length)]:-1;
  s.history.push({round:s.round,from,to,line,num:count[m],peek});
  advance(s);
}
function seal(s,i){
  if(s.phase!=='seal'||(i<0&&s.round===5)||i>=16||(i>=0&&(view(s,s.turn).fixed&bit(i))))throw Error('Invalid answer');
  if(i>=0)s.sealed[s.turn]={letter:i,round:s.round};
  advance(s);
}
function advance(s){
  do {
    s.turn=(s.turn+1)%s.n;
    if(s.turn===(s.round-1)%s.n){
      if(s.phase==='ask')s.phase='seal';
      else if(s.sealed.every(Boolean)){s.phase='end';return}
      else {s.phase='ask';s.round++;s.turn=(s.round-1)%s.n}
    }
  }while(s.sealed[s.turn]);
}
// Expected entropy of the lost letter given the public count AND the
// uniformly sampled, previously unseen private letter.
function uncertainty(v,q,worlds){
  const bins=new Map();
  for(const w of worlds){
    const m=w[q.to]&lines[q.line], fresh=m&~v.known[q.to], lost=w[v.n];
    const weight=1/(count[fresh]||1);
    let pool=fresh;
    do {
      const b=pool&-pool,key=count[m]*65536+b;
      if(!bins.has(key))bins.set(key,new Float64Array(17));
      const bin=bins.get(key);
      bin[lost]+=weight;bin[16]+=weight;
      pool^=b;
    }while(pool);
  }
  let sum=0;
  for(const bin of bins.values())for(let i=0;i<16;i++)if(bin[i])sum+=bin[i]*Math.log2(bin[16]/bin[i]);
  return sum/worlds.length;
}
function cpuQuestion(v,mode,rnd){
  const hard=mode==='hard',a=infer(v,hard);
  let best=-Infinity,choice;
  for(const q of choices(v)){
    const m=lines[q.line], k=count[a.mask&m];
    const score=hard?-uncertainty(v,q,a.worlds)+rnd()*1e-7:
      (k?1:0)+k*.3+v.counts.filter(r=>r[q.line]!==-1).length*.48+rnd()*(mode==='easy'?3:.9);
    if(score>best){choice=q;best=score}
  }
  return choice;
}
function cpuAnswer(v,mode,rnd){
  const a=infer(v);
  const tops=a.possible.filter(i=>a.freq[i]===Math.max(...a.freq));
  if(v.round<5){
    if(mode==='easy'&&v.round<4)return -1;
    if(a.possible.length>1 && (mode!=='hard'||v.round<2||a.freq[tops[0]]/a.total<.76))return -1;
  }
  return tops[Math.floor(rnd()*tops.length)];
}
function runBots(s){
  while(s.phase!=='end'&&s.turn>=s.humans){
    const v=view(s,s.turn),rnd=()=>random(s);
    if(s.phase==='ask')ask(s,cpuQuestion(v,s.mode,rnd));
    else seal(s,cpuAnswer(v,s.mode,rnd));
  }
}
function points(s,i){
  const a=s.sealed[i];
  return a&&a.letter===s.lost?6-a.round:0;
}
