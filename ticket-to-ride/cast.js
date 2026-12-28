/* チケット・トゥ・ライド — the five travelling companions the computer plays: how each likes to play (ai.js knows the
   styles) and what they say. They only comment on what everybody at the table can see. */
export const CAST = [
  {
    id: 'mike', nm: 'ミケ', face: 'neko', style: 'long', trait: '長い線路が大好き',
    says: {
      start: ['よろしくね。長旅にしよう'], long: ['どーんと長いの、気持ちいい', 'まっすぐ長い線路、好きなんだ'], claim: ['ここ、もらうね', 'ちょっとだけつなぐね'],
      ticket: ['つぎはどこへ行こうかな'], loco: ['機関車、いただきます'], near: ['あ、そこ通りたかったのに', '回り道かあ…まあいいか'],
      youLong: ['わ、長い。いいなあ'], youDone: ['到着、おめでとう'], final: ['そろそろ終点だね'], win: ['のんびり走って一等賞'], lose: ['楽しい旅だったね']
    }
  },
  {
    id: 'sora', nm: 'ソラ', face: 'tsubame', style: 'rush', trait: 'さっさと敷いて早く終わらせる',
    says: {
      start: ['定刻どおりに行くよ！'], long: ['特急、通過！', '一気に行くよ！'], claim: ['はい、次！', '止まらず行くよ'],
      ticket: ['行き先、追加！'], loco: ['機関車は早い者勝ち'], near: ['進路をふさがれた！？', 'むむ、遠回りか'],
      youLong: ['やるね、速いじゃん'], youDone: ['到着、はやっ'], final: ['ラストスパート！'], win: ['一番乗り！'], lose: ['くっ、次は先に着く']
    }
  },
  {
    id: 'haru', nm: 'ハル', face: 'usagi', style: 'tickets', trait: 'チケットをたくさん引く',
    says: {
      start: ['いろんな街に行きたいな！'], long: ['遠くまでおでかけ！'], claim: ['また一歩、近づいた！', 'ここで乗りかえです'],
      ticket: ['チケットは多いほど楽しい！', 'もう1枚、もう1枚'], loco: ['わーい、機関車！'], near: ['ええっ、そこ行くの！？', 'うう、別の道をさがさなきゃ'],
      youLong: ['すごい長さ！'], youDone: ['わあ、着いたんだね！'], final: ['えっ、もう終わっちゃう！？'], win: ['全部行けたー！'], lose: ['行きそびれた街、また今度！']
    }
  },
  {
    id: 'natsu', nm: 'ナツ', face: 'shiba', style: 'block', trait: 'せまい所を先回りして取る',
    says: {
      start: ['先回りには自信あるよ'], long: ['この大通り、もーらい'], claim: ['ここ、通りたかった？', 'へへ、お先に'],
      ticket: ['ふーん、こっち方面ね'], loco: ['いいもの見っけ'], near: ['あっ、やられた！', 'やるじゃん'],
      youLong: ['うわ、それ取られたか'], youDone: ['ちぇっ、間に合わなかったか'], final: ['かけこみ乗車はご遠慮くださーい'], win: ['先回り大成功！'], lose: ['くやしー！もう一回！']
    }
  },
  {
    id: 'momo', nm: 'モモ', face: 'tanuki', style: 'hoard', trait: 'カードをためこんで一気に敷く',
    says: {
      start: ['お弁当もった？ じゃ、出発'], long: ['ためてた分、いっきに使う'], claim: ['よいしょ', 'ぼちぼちいこう'],
      ticket: ['この駅、駅弁あるかな'], loco: ['機関車は別腹'], near: ['ありゃ、行き止まり', '起きたら線路がなかった'],
      youLong: ['たくさん持ってたんだねえ'], youDone: ['着いた？ いいなあ、もう寝られる'], final: ['もう終点？ まだ眠い'], win: ['寝てたら勝ってた'], lose: ['ふわあ…またね']
    }
  }
];
export const castBy = (nm) => CAST.find((c) => c.nm === nm) || null;
export function lineOf(nm, k) { const c = castBy(nm), l = c && c.says[k]; return l ? l[Math.floor(Math.random() * l.length)] : ''; }

/* quick words for friends online: one tap sends one, it pops up over your name on every screen */
export const STAMPS = [
  { t: 'いいね！', c: '#1fae5b' }, { t: 'やられた〜', c: '#e63d34' }, { t: 'ごめん！', c: '#2f7bf0' }, { t: 'はやく〜', c: '#f28423' },
  { t: 'やった！', c: '#c98d00' }, { t: 'うーん…', c: '#5b6b7c' }, { t: 'ありがとう', c: '#e0559f' }, { t: 'おつかれ！', c: '#7a55c7' }
];
