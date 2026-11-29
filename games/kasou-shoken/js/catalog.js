// 銘柄の一覧（名前・市場・売買の単位）と検索
import { fetchJSON } from "./util.js";

// 仮想通貨：bitbank（円建て）にあればその値段、なければ Binance（USDT建て）を円に直して使う
export const CRYPTO = [
  ["BTC", "ビットコイン", "btc_jpy"], ["ETH", "イーサリアム", "eth_jpy"], ["XRP", "エックスアールピー（リップル）", "xrp_jpy"],
  ["SOL", "ソラナ", "sol_jpy"], ["DOGE", "ドージコイン", "doge_jpy"], ["ADA", "カルダノ", "ada_jpy"],
  ["BNB", "ビルドアンドビルド（BNB）", "bnb_jpy"], ["LTC", "ライトコイン", "ltc_jpy"], ["BCH", "ビットコインキャッシュ", "bcc_jpy"],
  ["DOT", "ポルカドット", "dot_jpy"], ["LINK", "チェーンリンク", "link_jpy"], ["AVAX", "アバランチ", "avax_jpy"],
  ["XLM", "ステラルーメン", "xlm_jpy"], ["TRX", "トロン", "trx_jpy"], ["SUI", "スイ", "sui_jpy"],
  ["ATOM", "コスモス", "atom_jpy"], ["POL", "ポリゴン（POL）", "pol_jpy"], ["SHIB", "シバイヌ", "shib_jpy"],
  ["PEPE", "ペペ", "pepe_jpy"], ["TON", "トンコイン", null], ["APT", "アプトス", "apt_jpy"],
  ["NEAR", "ニアープロトコル", "near_jpy"], ["ARB", "アービトラム", "arb_jpy"], ["OP", "オプティミズム", "op_jpy"],
  ["UNI", "ユニスワップ", "uni_jpy"], ["ETC", "イーサリアムクラシック", "etc_jpy"], ["HBAR", "ヘデラ", "hbar_jpy"],
  ["ICP", "インターネットコンピュータ", null], ["FIL", "ファイルコイン", "fil_jpy"], ["SAND", "ザ・サンドボックス", "sand_jpy"],
  ["MANA", "ディセントラランド", "mana_jpy"], ["CHZ", "チリーズ", "chz_jpy"], ["APE", "エイプコイン", "ape_jpy"],
  ["GALA", "ガラ", "gala_jpy"], ["AXS", "アクシーインフィニティ", "axs_jpy"], ["IMX", "イミュータブル", "imx_jpy"],
  ["ENJ", "エンジンコイン", "enj_jpy"], ["GRT", "ザ・グラフ", "grt_jpy"], ["RENDER", "レンダー", "render_jpy"],
  ["ASTR", "アスター", "astr_jpy"], ["FLR", "フレア", "flr_jpy"], ["OAS", "オアシス", "oas_jpy"],
  ["XYM", "シンボル", "xym_jpy"], ["MONA", "モナコイン", "mona_jpy"], ["QTUM", "クアンタム", "qtum_jpy"],
  ["BAT", "ベーシックアテンショントークン", "bat_jpy"], ["WLD", "ワールドコイン", null], ["TAO", "ビットテンソル", null],
  ["INJ", "インジェクティブ", null], ["SEI", "セイ", null], ["TIA", "セレスティア", null], ["ONDO", "オンド", null],
  ["ENA", "エテナ", null], ["BONK", "ボンク", null], ["WIF", "ドッグウィフハット", null], ["FET", "フェッチ・エーアイ", null],
  ["KAIA", "カイア", "kaia_jpy"], ["AAVE", "アーベ", null], ["LDO", "リド", null], ["CRV", "カーブ", null],
].map(([sym, name, bb]) => ({ key: "cc:" + sym, mkt: "cc", code: sym, name, bitbank: bb, binance: sym + "USDT", ccy: "JPY" }));

export const CRYPTO_POPULAR = ["BTC", "ETH", "XRP", "SOL", "DOGE", "ADA", "BNB", "LTC", "LINK", "AVAX", "SUI", "SHIB"];

// 米国株・ETF の日本語名（よく取引されるもの）。ほかは英語名で表示する
export const US_JA = {
  AAPL: "アップル", MSFT: "マイクロソフト", NVDA: "エヌビディア", GOOGL: "アルファベット A", GOOG: "アルファベット C",
  AMZN: "アマゾン・ドット・コム", META: "メタ・プラットフォームズ", TSLA: "テスラ", AVGO: "ブロードコム",
  "BRK-B": "バークシャー・ハサウェイ B", LLY: "イーライリリー", JPM: "JPモルガン・チェース", V: "ビザ", MA: "マスターカード",
  UNH: "ユナイテッドヘルス・グループ", XOM: "エクソンモービル", WMT: "ウォルマート", JNJ: "ジョンソン・エンド・ジョンソン",
  PG: "プロクター・アンド・ギャンブル", HD: "ホーム・デポ", COST: "コストコ・ホールセール", ORCL: "オラクル",
  NFLX: "ネットフリックス", ABBV: "アッヴィ", KO: "コカ・コーラ", PEP: "ペプシコ", BAC: "バンク・オブ・アメリカ",
  CRM: "セールスフォース", AMD: "アドバンスト・マイクロ・デバイセズ", ADBE: "アドビ", CSCO: "シスコシステムズ",
  INTC: "インテル", QCOM: "クアルコム", TXN: "テキサス・インスツルメンツ", MU: "マイクロン・テクノロジー",
  AMAT: "アプライド・マテリアルズ", LRCX: "ラムリサーチ", KLAC: "KLA", ASML: "ASMLホールディング",
  TSM: "台湾セミコンダクター（ADR）", ARM: "アーム・ホールディングス", SMCI: "スーパー・マイクロ・コンピューター",
  DELL: "デル・テクノロジーズ", IBM: "IBM", PLTR: "パランティア・テクノロジーズ", NOW: "サービスナウ", INTU: "インテュイット",
  UBER: "ウーバー・テクノロジーズ", ABNB: "エアビーアンドビー", SHOP: "ショッピファイ", SPOT: "スポティファイ・テクノロジー",
  COIN: "コインベース・グローバル", MSTR: "ストラテジー", HOOD: "ロビンフッド・マーケッツ", SOFI: "ソーファイ・テクノロジーズ",
  PYPL: "ペイパル・ホールディングス", XYZ: "ブロック", DIS: "ウォルト・ディズニー", MCD: "マクドナルド", NKE: "ナイキ",
  SBUX: "スターバックス", BA: "ボーイング", CAT: "キャタピラー", GE: "GEエアロスペース", GEV: "GEベルノバ",
  MMM: "スリーエム", HON: "ハネウェル・インターナショナル", LMT: "ロッキード・マーチン", RTX: "RTX", F: "フォード・モーター",
  GM: "ゼネラル・モーターズ", RIVN: "リビアン・オートモーティブ", LCID: "ルーシッド・グループ", BABA: "アリババ・グループ（ADR）",
  PDD: "PDDホールディングス（ADR）", TM: "トヨタ自動車（ADR）", SONY: "ソニーグループ（ADR）", GS: "ゴールドマン・サックス",
  MS: "モルガン・スタンレー", WFC: "ウェルズ・ファーゴ", C: "シティグループ", AXP: "アメリカン・エキスプレス",
  BLK: "ブラックロック", SCHW: "チャールズ・シュワブ", PFE: "ファイザー", MRK: "メルク", MRNA: "モデルナ",
  NVO: "ノボ・ノルディスク（ADR）", AZN: "アストラゼネカ（ADR）", TMO: "サーモフィッシャーサイエンティフィック",
  ABT: "アボット・ラボラトリーズ", ISRG: "インテュイティブ・サージカル", CVX: "シェブロン", COP: "コノコフィリップス",
  OXY: "オキシデンタル・ペトロリアム", NEE: "ネクステラ・エナジー", T: "AT&T", VZ: "ベライゾン・コミュニケーションズ",
  TMUS: "Tモバイル US", CMCSA: "コムキャスト", AMGN: "アムジェン", GILD: "ギリアド・サイエンシズ", VRTX: "バーテックス",
  UPS: "ユナイテッド・パーセル・サービス", FDX: "フェデックス", LOW: "ロウズ", TGT: "ターゲット", CVS: "CVSヘルス",
  MO: "アルトリア・グループ", PM: "フィリップ・モリス", MDLZ: "モンデリーズ", KHC: "クラフト・ハインツ",
  CL: "コルゲート・パーモリーブ", LULU: "ルルレモン・アスレティカ", CMG: "チポトレ・メキシカン・グリル", YUM: "ヤム・ブランズ",
  ANET: "アリスタ・ネットワークス", PANW: "パロアルトネットワークス", CRWD: "クラウドストライク", SNOW: "スノーフレーク",
  DDOG: "データドッグ", NET: "クラウドフレア", ZS: "ゼットスケーラー", MDB: "モンゴDB", TEAM: "アトラシアン",
  WDAY: "ワークデイ", ADSK: "オートデスク", EA: "エレクトロニック・アーツ", TTWO: "テイクツー・インタラクティブ",
  RBLX: "ロブロックス", U: "ユニティ・ソフトウェア", ZM: "ズーム・コミュニケーションズ", DOCU: "ドキュサイン",
  DASH: "ドアダッシュ", LYFT: "リフト", ROKU: "ロク", PINS: "ピンタレスト", SNAP: "スナップ", RDDT: "レディット",
  APP: "アップラビン", CEG: "コンステレーション・エナジー", VST: "ビストラ", VRT: "バーティブ・ホールディングス",
  IONQ: "イオンキュー", RGTI: "リゲッティ・コンピューティング", QBTS: "Dウェーブ・クオンタム", OKLO: "オクロ",
  SMR: "ニュースケール・パワー", RKLB: "ロケット・ラボ", ASTS: "ASTスペースモバイル", NU: "ヌー・ホールディングス",
  MELI: "メルカドリブレ", SE: "シー（ADR）", CPNG: "クーパン", SPGI: "S&Pグローバル", MCO: "ムーディーズ",
  ICE: "インターコンチネンタル取引所", CME: "CMEグループ", KKR: "KKR", BX: "ブラックストーン", O: "リアルティ・インカム",
  PLD: "プロロジス", AMT: "アメリカン・タワー", EQIX: "エクイニクス", WM: "ウェイスト・マネジメント", DE: "ディア",
  NOC: "ノースロップ・グラマン", GD: "ゼネラル・ダイナミクス", ACN: "アクセンチュア", ADP: "ADP", UNP: "ユニオン・パシフィック",
  LIN: "リンデ", ETN: "イートン", BKNG: "ブッキング・ホールディングス", MAR: "マリオット・インターナショナル",
  HLT: "ヒルトン・ワールドワイド", TJX: "TJX", CRWV: "コアウィーブ", CRCL: "サークル・インターネット",
  // ETF
  VOO: "バンガード S&P500 ETF", VTI: "バンガード・トータル・ストック・マーケットETF", VT: "バンガード・トータル・ワールド・ストックETF",
  SPY: "SPDR S&P500 ETF", IVV: "iシェアーズ・コア S&P500 ETF", QQQ: "インベスコ QQQ トラスト", QQQM: "インベスコ NASDAQ100 ETF",
  VYM: "バンガード・米国高配当株式ETF", HDV: "iシェアーズ・コア 米国高配当株ETF", SPYD: "SPDR ポートフォリオS&P500高配当株式ETF",
  SCHD: "シュワブ米国配当株式ETF", VIG: "バンガード・米国増配株式ETF", VUG: "バンガード・米国グロースETF",
  VTV: "バンガード・米国バリューETF", VEA: "バンガード・FTSE先進国市場ETF", VWO: "バンガード・FTSEエマージング・マーケッツETF",
  EPI: "ウィズダムツリー インド株収益ファンド", INDA: "iシェアーズ MSCI インドETF", EWJ: "iシェアーズ MSCI 日本ETF",
  TLT: "iシェアーズ 米国国債20年超ETF", IEF: "iシェアーズ 米国国債7-10年ETF", AGG: "iシェアーズ・コア 米国総合債券市場ETF",
  BND: "バンガード・米国トータル債券市場ETF", LQD: "iシェアーズ 投資適格社債ETF", HYG: "iシェアーズ ハイイールド社債ETF",
  GLD: "SPDR ゴールド・シェア", IAU: "iシェアーズ ゴールド・トラスト", SLV: "iシェアーズ シルバー・トラスト",
  USO: "USオイル・ファンド", SOXX: "iシェアーズ 半導体ETF", SMH: "ヴァンエック 半導体ETF",
  XLK: "テクノロジー・セレクト・セクターSPDR", XLF: "ファイナンシャル・セレクト・セクターSPDR",
  XLE: "エネルギー・セレクト・セクターSPDR", XLV: "ヘルスケア・セレクト・セクターSPDR", XLU: "公益事業セレクト・セクターSPDR",
  TQQQ: "プロシェアーズ・ウルトラプロQQQ（3倍）", SQQQ: "プロシェアーズ・ウルトラプロ・ショートQQQ",
  SOXL: "ディレクション 半導体株ブル3倍ETF", SOXS: "ディレクション 半導体株ベア3倍ETF", SPXL: "ディレクション S&P500ブル3倍ETF",
  TECL: "ディレクション テクノロジー株ブル3倍ETF", ARKK: "ARK イノベーションETF", IBIT: "iシェアーズ ビットコイン・トラスト",
  FBTC: "フィデリティ ワイズ・オリジン・ビットコイン", ETHA: "iシェアーズ イーサリアム・トラスト", DIA: "SPDR ダウ工業株平均ETF",
  IWM: "iシェアーズ ラッセル2000 ETF", RSP: "インベスコ S&P500 均等加重ETF", JEPI: "JPモルガン 米国株式プレミアム・インカムETF",
  JEPQ: "JPモルガン ナスダック米国株式プレミアム・インカムETF", QYLD: "グローバルX NASDAQ100 カバード・コールETF",
  VNQ: "バンガード・米国リートETF", VXUS: "バンガード・トータル・インターナショナル・ストックETF", ACWI: "iシェアーズ MSCI ACWI ETF",
  URA: "グローバルX ウラニウムETF", BOTZ: "グローバルX ロボティクス&AI ETF",
};

export const US_POPULAR = ["NVDA", "AAPL", "MSFT", "AMZN", "GOOGL", "META", "TSLA", "AVGO", "PLTR", "AMD", "NFLX", "COIN",
  "VOO", "QQQ", "VT", "SPYD", "TQQQ", "SOXL"];

export const JP_POPULAR = ["7203", "6758", "9984", "8306", "7974", "8035", "6861", "9983", "6501", "8058", "9432", "4063",
  "7011", "6857", "285A", "8316", "9434", "2914", "1306", "1321", "1570", "2558"];

export const SEG_NAMES = { P: "東証P", S: "東証S", G: "東証G", E: "ETF", R: "REIT", F: "外国株" };

// 指数・為替（ホームの「マーケット」に出す）
export const INDICES = [
  { key: "ix:N225", code: "N225", name: "日経平均株価", short: "日経平均", ccy: "JPY", mkt: "jp" },
  { key: "ix:DJI", code: "DJI", name: "NYダウ", short: "NYダウ", ccy: "USD", mkt: "us" },
  { key: "ix:SPX", code: "SPX", name: "S&P500", short: "S&P500", ccy: "USD", mkt: "us" },
  { key: "ix:IXIC", code: "IXIC", name: "ナスダック総合", short: "ナスダック", ccy: "USD", mkt: "us" },
  { key: "ix:SOX", code: "SOX", name: "フィラデルフィア半導体株指数", short: "SOX指数", ccy: "USD", mkt: "us" },
  { key: "fx:USDJPY", code: "USDJPY", name: "米ドル/円", short: "米ドル/円", ccy: "JPY", mkt: "fx" },
];

// ---------------------------------------------------------------- 銘柄情報
const jp = new Map();     // code -> {name, seg, sector}
const us = new Map();     // sym -> {name, en, type}
let jpLoaded = null, usLoaded = null;

/**
 * 日本株の名前：まず同梱の一覧（すぐ読める）、そのあとフィードの新しい一覧で上書き。
 * 返す Promise は同梱の一覧を読み終えたら解決する（売買単位もここから分かる）。
 */
let jpFresh = null;
export function loadJpNames(feedUrl, onFresh) {
  if (jpLoaded) return jpLoaded;
  const apply = (data) => {
    for (const [code, name, seg, sector] of data.d || []) jp.set(code, { name, seg, sector });
  };
  jpLoaded = fetchJSON("data/jp-names.json").then(apply).catch(() => {});
  jpFresh = jpLoaded.then(() => feedUrl && feedUrl("names/jp.json").then((u) => fetchJSON(u)).then((d) => { apply(d); onFresh?.(); }).catch(() => {}));
  return jpLoaded;
}

export function loadUsNames(feedUrl) {
  if (usLoaded) return usLoaded;
  usLoaded = (feedUrl ? feedUrl("names/us.json").then((u) => fetchJSON(u)) : Promise.reject())
    .then((data) => {
      for (const [sym, [en, kind]] of Object.entries(data.d || {})) us.set(sym, { en, type: kind });
    }).catch(() => {});
  return usLoaded;
}

/** key（jp:7203 / us:AAPL / cc:BTC / ix:N225 / fx:USDJPY）→ 銘柄情報 */
export function info(key) {
  const [mkt, code] = key.split(":");
  if (mkt === "jp") {
    const j = jp.get(code);
    const seg = j?.seg || "";
    return {
      key, mkt, code, name: j?.name || code, seg, sector: j?.sector || "", ccy: "JPY",
      label: SEG_NAMES[seg] || "東証", unit: seg === "P" || seg === "S" || seg === "G" ? 100 : 1,
      qtyUnit: seg === "E" || seg === "R" ? "口" : "株", tradable: true,
    };
  }
  if (mkt === "us") {
    const u = us.get(code);
    const ja = US_JA[code];
    return {
      key, mkt, code, name: ja || u?.en || code, en: u?.en || "", seg: u?.type === "F" ? "ETF" : "米国株", ccy: "USD",
      label: u?.type === "F" ? "米国ETF" : "米国株", unit: 1, qtyUnit: u?.type === "F" ? "口" : "株", tradable: true,
    };
  }
  if (mkt === "cc") {
    const c = CRYPTO.find((x) => x.code === code);
    return { key, mkt, code, name: c?.name || code, ccy: "JPY", label: "仮想通貨", unit: 0, qtyUnit: code, tradable: true, coin: c };
  }
  const ix = INDICES.find((x) => x.key === key);
  return { key, mkt, code, name: ix?.name || code, short: ix?.short, ccy: ix?.ccy || "JPY", label: mkt === "fx" ? "為替" : "指数", tradable: false };
}

export function jpReady() { return jp.size > 0; }

const norm = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[\s・･.\-（）()]/g, "")
  .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** 検索（コード・名前・英語名・ひらがな） */
export function search(kind, q, limit = 40) {
  const t = norm(q);
  if (!t) return [];
  const out = [];
  if (kind === "jp") {
    const exact = jp.has(q.toUpperCase().normalize("NFKC")) ? [q.toUpperCase().normalize("NFKC")] : [];
    for (const c of exact) out.push("jp:" + c);
    for (const [code, v] of jp) {
      if (out.length >= limit) break;
      if (code === exact[0]) continue;
      if (code.toLowerCase().startsWith(t) || norm(v.name).includes(t)) out.push("jp:" + code);
    }
  } else if (kind === "us") {
    const up = q.toUpperCase().normalize("NFKC").trim();
    if (us.has(up) || US_JA[up]) out.push("us:" + up);
    const seen = new Set(out);
    const consider = (sym, names) => {
      if (out.length >= limit || seen.has("us:" + sym)) return;
      if (sym.toLowerCase().startsWith(t) || names.some((x) => norm(x).includes(t))) { out.push("us:" + sym); seen.add("us:" + sym); }
    };
    for (const [sym, ja] of Object.entries(US_JA)) consider(sym, [ja, us.get(sym)?.en]);
    for (const [sym, v] of us) consider(sym, [v.en]);
  } else if (kind === "cc") {
    for (const c of CRYPTO) {
      if (out.length >= limit) break;
      if (c.code.toLowerCase().startsWith(t) || norm(c.name).includes(t)) out.push(c.key);
    }
  }
  return out;
}

export function popular(kind) {
  if (kind === "jp") return JP_POPULAR.map((c) => "jp:" + c);
  if (kind === "us") return US_POPULAR.map((c) => "us:" + c);
  return CRYPTO_POPULAR.map((c) => "cc:" + c);
}
