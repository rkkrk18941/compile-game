import {keys,text} from './engine.js';
const titles='精霊 生命 流水 死滅 疫病 重力 鋼鉄 光明 烈火 速度 暗黒 精神 混沌 透明 侵蝕 勇気 恐怖 氷結 幸運 鏡像 平和 煙霧 時間 戦争'.split(' ');
const colors='6fe8e4 d6ff54 71adff ff7967 e1ee19 d59dff d2e7f0 ffda62 ff7540 ffaa40 9f9bf9 ff79d8 ff505a 63deff f6538c ffbe53 c597ff 92eeff 4cf2bb 96f1de ffc9bb c5bfdc ffce72 ff9543'.split(' ');
const roles='手札を補充 自動展開 手札に戻す カードを削除 手札を奪う 束を動かす 行動を封じる 裏札を公開 捨てて除去 追加行動 裏札を強化 相手を妨害 両陣を操作 山札を操作 敵陣に干渉 劣勢を覆す 効果を無効化 移動を操る 運を味方に 能力を複製 手札一掃 裏札を展開 捨て札を再利用 相手に反応'.split(' ');
export const title=k=>titles[keys.indexOf(k)],role=k=>roles[keys.indexOf(k)],color=k=>'#'+(colors[keys.indexOf(k)]||'ff743b');
export function art(k){
 const i=keys.indexOf(k),x=i%4,y=Math.floor(i%12/4);
 return `--tone:${color(k)};--ax:${x*100/3}%;--ay:${y*50}%;--img:url(${i<12?'dawn':'dusk'}.webp);--ratio:${i<12?1:1.333}`;
}
export const paths={
 back:'M20 12H4m7-7-7 7 7 7',chev:'m9 5 7 7-7 7',next:'M4 12h16m-7-7 7 7-7 7',check:'m4 12 5 5L20 6',
 quick:'m4 4 8 8-8 8m9-16 8 8-8 8',close:'M5 5l14 14m0-14L5 19',pause:'M8 5v14M16 5v14',
 settings:'M3 6h11m4 0h3M3 12h3m4 0h11M3 18h8m4 0h6M14 4v4h4V4ZM6 10v4h4v-4ZM11 16v4h4v-4Z',
 on:'M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q7 7 0 14',off:'M3 9h4l5-5v16l-5-5H3zm13 0 6 6m-6 0 6-6',
 cube:'m12 1 10 6v10l-10 6-10-6V7zM2 7l10 6 10-6m-10 6v10M7 4l10 6v5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3v.3',
 route:'M3 19 14 3l7 16-9-4-9 4Zm9-4 2-12',book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 cards:'m11 5 10 3-4 13-10-3zM13 3 3 4l1 13',stack:'m2 7 10-5 10 5-10 5-10-5Zm0 5 10 5 10-5M2 17l10 5 10-5',
 log:'M5 5h14M5 12h9M5 19h12',flip:'m3 8 4 4 4-4M7 12q0-9 7-9a6 6 0 0 1 6 5m1 8-4-4-4 4m4-4q0 9-7 9a6 6 0 0 1-6-5',
 refresh:'M4 9a8 8 0 1 1 0 6m0-12v6h6',random:'M3 6h4c4 0 6 12 10 12h4m-3-3 3 3-3 3M3 18h4q2 0 3-3m4-6q1-3 3-3h4m-3-3 3 3-3 3',
 pulse:'M14 2 4 14h6l-1 8 11-13h-7z',open:'M6 18 18 6M7 6h11v11',medal:'m5 2 5 8m9-8-5 8M7 16a5 5 0 1 0 10 0 5 5 0 1 0-10 0ZM11 2l2 3',
 two:'M5 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM2 20v-2a6 5 0 0 1 12 0v2m1-16q7 2 0 6m2 3q5 0 5 7',
};
export const icon=(n,w=20)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`;
export const logo=`<svg class="logo" viewBox="0 0 527 70" role="img" aria-label="COMPILE V2"><g transform="translate(8 5) skewX(-7)" fill="currentColor" fill-rule="evenodd">
<path d="M0 15 15 0H62V15H21L16 20V45H62V60H0Z M69 15 84 0H135V45L120 60H69ZM86 20V45H113L118 40V15H91Z M143 60V0H159L181 28 203 0H219V60H202V25L181 51 160 25V60Z M228 60V0H292V29L278 43H245V60ZM245 15V29H271L276 24V15Z M300 0H317V60H300Z M326 0H343V45H382V60H326Z M389 0H451V14H389ZM389 23H441V36H389ZM389 46H451V60H389Z"/>
<path fill="#ff652f" d="M464 0h54v30l-8 8h-46Z"/><path fill="#071a1c" d="m469 9 6 20h6l9-20h-6l-5.7 13-3-13Zm23 0h19v10l-12 5h12v5h-20V19l14-5h-13Z"/>
</g></svg>`;
export function brief(c){
 const t=text(c);
 return t.m||t.b||t.t;
}
export function ability(c){
 const t=text(c);
 return Object.keys(t).map(k=>`<div class="ability"><i>${{t:'上段',m:'中段',b:'下段'}[k]}</i><span>${t[k]}</span></div>`).join('');
}
export function card(c,back=false,small=false){
 return back?`<span class="plate back"><b>2</b><i></i><strong>COMPILE</strong></span>`:
 `<span class="plate" style="${art(c.k)}"><i class="print"></i><b>${c.v}</b><em>${'✦'.repeat(Math.min(3,Object.keys(text(c)).length))}</em><strong>${c.k}</strong>${small?'':'<small>'+title(c.k)+'</small>'}</span>`;
}
export const button=(act,label,sym='',cl='button')=>`<button class="${cl}" data-a="${act}">${sym?icon(sym):''}${label}</button>`;
export const tool=(act,label,sym)=>`<button class="tool" aria-label="${label}" title="${label}" data-a="${act}">${icon(sym)}</button>`;
