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

// 横画面のゲスト演出。各キャラに専用の映像3本と表情4種。
for(const [id,name,spell,second,third] of [
 ['rem','レム','月下の青薔薇','苺をひとつ','水面の願い'],
 ['ram','ラム','花吹雪の刃','内緒の相棒','芋むきの達人'],
 ['emilia','エミリア','氷花の祝福','白鳥の円舞曲','雪解けの朝'],
 ['reinhard','ラインハルト','天を分かつ一閃','流星を砕く','草原の騎士'],
 ['maomao','猫猫','間に合え！','夜光茸の森','紫の証拠'],
 ['eren','エレン','壁の向こうへ','裏切りの雨','扉の先の海'],
 ['mikasa','ミカサ','紅の軌跡','風を追って','ひと針の約束'],
 ['bruno','ブチャラティ','黄金のジッパー','特急列車の奇襲','運命のコイン']
]){
 const base='encore/'+id,rev='?v=20261228score2';
 window.WWCHARA.push({name,spell,wide:true,stand:base+'-stand.webp?v=20261228stand4',lines:{},cover:base+'.webp'+rev,spells:[spell,second,third],
  movies:['','-2','-3'].map(part=>base+part+'.mp4'+(id==='bruno'&&part==='-2'?'?v=20261228stand4':rev)),
  covers:['','-2','-3'].map(part=>base+part+'.webp'+(id==='bruno'&&part==='-2'?'?v=20261228stand4':rev)),
  normal:base+'-normal.webp'+rev,happy:base+'-happy.webp'+rev,panic:base+'-panic.webp'+rev,sleepy:base+'-sleepy.webp'+rev});
}
