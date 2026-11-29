// メニュー（スレッドの設定・バックアップ）と「このアプリについて」
import { $, esc, n, jdate, jtime } from "../util.js";
import { store } from "../store.js";
import { market } from "../market.js";
import { crypto } from "../crypto.js";
import { feed } from "../feed.js";
import { principal } from "../engine.js";
import { go, toast, confirmSheet, ICON } from "../ui.js";
import { threadMenu, renameSheet } from "./threads.js";

export function menu({ thread: t, root }) {
  function paint() {
    root.innerHTML = `<h1 class="page-t">メニュー</h1>
      <div class="card"><div class="sec-h">このスレッド</div><div class="kv">
        <div>名前</div><div>${esc(t.name)}</div><div>作成日</div><div>${jdate(t.createdAt)}</div>
        <div>初期資金</div><div>${n(t.initialCash)}円</div><div>元本（入出金込み）</div><div>${n(principal(t))}円</div>
        <div>取引する銘柄</div><div>${t.watch.length}銘柄</div><div>注文の数</div><div>${t.orders.length}件</div></div>
        <div class="card-b btns"><button class="btn" type="button" id="rn">名前を変える</button><a class="btn" href="#/t/${t.id}/add">銘柄を追加・外す</a><a class="btn" href="#/t/${t.id}/account/cash">入金・出金</a></div></div>
      <div class="card"><div class="sec-h">スレッド</div><div class="card-b btns" style="flex-direction:column">
        <a class="btn" href="#/">スレッド一覧へ</a><a class="btn pri" href="#/new">${ICON.plus}新しいスレッドを作る</a>
        <button class="btn" type="button" id="more">このスレッドを複製する・消す</button></div></div>
      ${backupCard()}
      <div class="card"><div class="sec-h">このアプリについて</div><div class="card-b small">${aboutText()}</div></div>`;
    $("#rn", root).onclick = () => renameSheet(t, paint);
    $("#more", root).onclick = () => threadMenu(t, paint);
    bindBackup(root);
  }
  return { title: "メニュー", render: paint, refresh: paint };
}

export function backupCard() {
  return `<div class="card"><div class="sec-h">データのバックアップ</div><div class="card-b">
    <p class="small muted" style="margin:0 0 10px">スレッドのデータは、この端末のブラウザの中だけに保存されています。ほかの端末に移すときや、念のための控えに、ファイルに書き出せます。</p>
    <div class="btns"><button class="btn" type="button" id="exp">ファイルに書き出す</button><label class="btn" for="imp">ファイルから読み込む</label></div>
    <input type="file" id="imp" accept="application/json,.json" class="hidden"></div></div>`;
}

export function bindBackup(root) {
  $("#exp", root).onclick = () => {
    const blob = new Blob([store.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `kasou-shoken-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast("書き出しました");
  };
  $("#imp", root).onchange = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      if (!(await confirmSheet("読み込む", "ファイルのスレッドを読み込みます。同じスレッドがあれば、ファイルの内容で置き換えます。", "読み込む"))) return;
      const k = store.importJSON(text);
      toast(`${k}件のスレッドを読み込みました`);
      go("/");
    } catch (err) {
      toast("読み込めませんでした：" + err.message, "warn");
    }
  };
}

function aboutText() {
  const j = market.feedInfo("jp"), u = market.feedInfo("us");
  return `<p style="margin-top:0"><b>仮想売買のアプリです。</b>実際の注文は出ず、お金も動きません。投資の助言ではありません。</p>
    <p><b>値段の出どころ</b></p>
    <ul style="padding-left:18px;margin:0 0 8px">
      <li>日本株・米国株・ETF・指数・ドル円：Yahoo!ファイナンスの値を10分ごとに取り込んでいます（取引時間中）。<b>日本株・米国株とも約15〜20分遅れ</b>です。${j?.updatedAt ? `最新の取り込み：日本株 ${jtime(j.updatedAt)}` : ""}${u?.updatedAt ? `・米国株 ${jtime(u.updatedAt)}` : ""}</li>
      <li>仮想通貨：bitbank の公開データ（円建て・リアルタイム）。bitbank にない銘柄は Binance の値（USDT建て）を、今のドル円で円に直しています。</li>
      <li>ドル円（米国株の円換算）：Coinbase の公開レート。</li>
      <li>銘柄名：日本取引所グループ（JPX）の上場銘柄一覧。</li></ul>
    <p><b>約定のしかた</b></p>
    <ul style="padding-left:18px;margin:0 0 8px">
      <li>仮想通貨の成行は、その時の売気配・買気配ですぐ約定します。指値は値段が届いたら約定します。</li>
      <li>株の成行は、注文した時刻より後の値段で約定します（株価が遅れて届くため、約定まで20〜30分かかります）。取引時間外の注文は、次の寄付の始値です。</li>
      <li>株の指値は、注文した後に安値（売りは高値）が指値に届いたら約定します。期間は当日中・今週中・15営業日。</li>
      <li>手数料・税金はかかりません。日本株は100株単位（単元未満株は1株から・成行のみ）、米国株は1株から。</li></ul>
    <p>データはこの端末のブラウザに保存されます。ブラウザのデータを消すとスレッドも消えるので、ときどき「データのバックアップ」で書き出してください。</p>
    <p style="margin-bottom:0">チャート：TradingView Lightweight Charts™（Apache License 2.0）</p>`;
}

export function about({ root }) {
  return {
    title: "このアプリについて",
    render() {
      root.innerHTML = `<h1 class="page-t">このアプリについて</h1><div class="card"><div class="card-b small">${aboutText()}</div></div>${backupCard()}
        <div class="btns"><a class="btn" href="#/">スレッド一覧へ</a></div>`;
      bindBackup(root);
    },
  };
}
