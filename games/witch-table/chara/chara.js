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
 {name:'',normal:'',panic:'',sleepy:'',happy:'',movie:''},   // 1  青緑
 {name:'',normal:'',panic:'',sleepy:'',happy:'',movie:''},   // 2  赤紫
 {name:'',normal:'',panic:'',sleepy:'',happy:'',movie:''},   // 3  緑
 {name:'',normal:'',panic:'',sleepy:'',happy:'',movie:''},   // 4  オレンジ
 {name:'',normal:'',panic:'',sleepy:'',happy:'',movie:''}    // 5  紫
];
