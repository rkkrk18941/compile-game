/* ワーリング・ウィッチクラフト ― キャラクターの枠

   画像や動画を差し替えるときは、このフォルダー（games/witch-table/chara/）にファイルを置いて、
   下の表にそのファイル名を書くだけです。空欄（''）のところは kari/ の仮の絵が使われます。

     name    キャラの名前（空欄なら、CPUは「CPU 1」のように表示されます）
     normal  ふつうの顔
     panic   焦った顔    … 在庫がパンクしそうなとき
     sleepy  眠そうな顔  … 在庫がスカスカのとき
     happy   勝った顔    … 得点したときと、勝ったとき
     movie   勝利ムービー（mp4 か webm）… 勝ったときに全画面で流れます

   例： {name:'ルナ', normal:'luna-normal.webp', panic:'luna-panic.webp', sleepy:'luna-sleepy.webp', happy:'luna-happy.webp', movie:'luna-win.mp4'},

   normal だけ入れても動きます（残りの表情は normal の絵になります）。くわしくは README.md を見てください。
   いま入っているものは https://rkkrk18941.github.io/compile-game/games/witch-table/chara/ で確認できます。 */
window.WWCHARA=[
 {name:'マリナ',normal:'1-normal.webp',panic:'1-panic.webp',sleepy:'1-sleepy.webp',happy:'1-happy.webp',movie:'1-win.mp4?v=20261227fish',cover:'1-cover.webp',spell:'真珠の大潮'},   // 1  青緑
 {name:'ロゼッタ',normal:'2-normal.webp',panic:'2-panic.webp',sleepy:'2-sleepy.webp',happy:'2-happy.webp',movie:'2-win.mp4?v=20261227rose',cover:'2-cover.webp',spell:'薔薇の戴冠'},   // 2  赤紫
 {name:'ヘーゼル',normal:'3-normal.webp',panic:'3-panic.webp',sleepy:'3-sleepy.webp',happy:'3-happy.webp',movie:'3-win.mp4?v=20261227fish',cover:'3-cover.webp',spell:'目覚めの森'},   // 3  緑
 {name:'ソレイユ',normal:'4-normal.webp',panic:'4-panic.webp',sleepy:'4-sleepy.webp',happy:'4-happy.webp',movie:'4-win.mp4?v=20261227fish',cover:'4-cover.webp',spell:'太陽の花火'},   // 4  オレンジ
 {name:'ルナ',normal:'5-normal.webp',panic:'5-panic.webp',sleepy:'5-sleepy.webp',happy:'5-happy.webp',movie:'5-win.mp4?v=20261227fish',cover:'5-cover.webp',spell:'星を結ぶ月'}    // 5  紫
];

// 既存の対戦記録と同じ番号を使う。未公開の席は空けておく。
const catPath='encore/maomao';
window.WWCHARA[9]={
 name:'猫猫',wide:true,lines:{},spell:'間に合え！',
 normal:catPath+'-normal.webp',panic:catPath+'-panic.webp',
 sleepy:catPath+'-sleepy.webp',happy:catPath+'-happy.webp',
 stand:catPath+'-stand.webp?v=20261228stand4',
 cover:catPath+'.webp?v=20261228score2',movie:catPath+'.mp4?v=20261228restore2'
};

const brunoPath='encore/bruno';
window.WWCHARA[12]={
 name:'ブチャラティ',wide:true,lines:{},spell:'アリーヴェデルチ！',revealAt:2.1,
 normal:brunoPath+'-normal.webp',panic:brunoPath+'-panic.webp',
 sleepy:brunoPath+'-sleepy.webp',happy:brunoPath+'-happy.webp',
 stand:brunoPath+'-stand.webp?v=20261228zip',
 cover:brunoPath+'-arrivederci.webp',movie:brunoPath+'-arrivederci.mp4'
};

window.WWCHARA[24]={
 name:'エミリア',wide:true,lines:{},displayOrder:12.5,stand:'detail/emilia-long.webp',
 spell:'エミネム vs エミリア',spells:['エミネム vs エミリア 前半','エミネム vs エミリア 後半'],
 cover:'encore/emilia-1.webp',covers:['encore/emilia-1.webp','encore/emilia-2.webp'],
 movies:['encore/emilia-1.mp4','encore/emilia-2.mp4'],leadFirst:true,revealAt:8.6
};

const ramPath='encore/ram',outfitRev='?v=20261228outfit';
window.WWCHARA[6]={
 name:'ラム',wide:true,lines:{},spell:'豚のように',revealAt:7.1,displayOrder:13,
 normal:ramPath+'-normal.webp'+outfitRev,panic:ramPath+'-panic.webp'+outfitRev,
 sleepy:ramPath+'-sleepy.webp'+outfitRev,happy:ramPath+'-happy.webp'+outfitRev,
 stand:ramPath+'-stand.webp'+outfitRev,cover:ramPath+'.webp?v=20261228ram3',
 movie:ramPath+'.mp4?v=20261228ram3'
};

// Stable IDs outside the reserved guest slots. Four expressions per square sheet.
for(const [id,name,file,spell] of [
 [20,'ちいかわ','chiikawa','わァ…ァ…'],
 [21,'ハチワレ','hachiware','わッ 泣いちゃった!!'],
 [23,'シーサー','shisa','やりましたッ！']
]){
 window.WWCHARA[id]={name,stand:'trio/'+file+'.webp',roundArt:true,lines:{},spell,panel:'trio/panel.webp'};
}
Object.assign(window.WWCHARA[20],{
 wide:true,cover:'trio/chiikawa-win.webp',movie:'trio/chiikawa-win.mp4',revealAt:8.2
});
