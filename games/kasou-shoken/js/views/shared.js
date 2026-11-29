import { info } from "../catalog.js";
import { STATUS, valuation } from "../engine.js";
import { market } from "../market.js";
import { joinShared, refreshShared, sharedAccount, sharedUnavailable } from "../shared.js";
import { go, toast } from "../ui.js";
import { cls, esc, jdatetime, n, pct, price, signed } from "../util.js";

export function sharedJoin({ params, root }) {
  let active = true;
  return {
    title: "共有スレッドを追加",
    async render() {
      root.innerHTML = '<div class="card"><div class="empty" role="status">共有スレッドを読み込んでいます</div></div>';
      try {
        await joinShared(params.shareId, params.secret);
        if (!active) return;
        history.replaceState(history.state, "", "#/");
        go("/");
        toast("共有スレッドを一覧に追加しました");
      } catch {
        if (!active) return;
        root.innerHTML = `<div class="card"><div class="empty">
          共有スレッドを読み込めませんでした。リンクと通信状態を確認してください。
          <div class="btns" style="justify-content:center;margin-top:12px">
            <button type="button" class="btn">再試行</button><a href="#/">スレッド一覧へ</a>
          </div></div></div>`;
        root.querySelector("button").onclick = () => this.render();
      }
    },
    destroy() { active = false; },
  };
}

const quantity = (value) => Number(value).toLocaleString("ja-JP", { maximumFractionDigits: 8 });
const dateTime = (value) => jdatetime(value).slice(0, 16);

function tradeLine(item, fill = false) {
  const instrument = info(item.key);
  const side = item.side === "buy" ? "買" : "売";
  const unit = instrument.mkt === "cc" ? instrument.code : instrument.qtyUnit;
  const detail = fill ? price(item.price, instrument.ccy) + "・受渡 " + n(item.amount) + "円"
    : item.type === "market" ? "成行" : "指値 " + price(item.limit, instrument.ccy);
  return `<li><div class="top"><span class="badge ${item.side === "buy" ? "buy" : "sell"}">${side}</span>
    <b>${esc(instrument.name)}</b>${fill ? "" : `<span class="badge">${esc(STATUS[item.status] || item.status)}</span>`}</div>
    <div class="det">${dateTime(fill ? item.t : item.createdAt)}・${quantity(item.qty)} ${esc(unit)}・${detail}</div></li>`;
}

export function sharedDetail({ params, root }) {
  let unsubscribe = () => {};
  let subscribed = "";

  function paint() {
    const entry = sharedAccount(params.shareId);
    if (!entry) {
      root.innerHTML = '<div class="card"><div class="empty">共有スレッドを確認できません。追加したブラウザで開くか、共有リンクを開き直してください。</div></div>';
      return;
    }
    const t = entry.thread;
    const v = valuation(t);
    const keys = Object.keys(t.pos).sort();
    if (keys.join(",") !== subscribed) {
      unsubscribe();
      subscribed = keys.join(",");
      unsubscribe = keys.length ? market.subscribe(keys) : () => {};
    }
    const positions = v.rows.length ? v.rows.map((row) => `<div>${esc(row.info.name)}</div>
      <div>${quantity(row.qty)} ${esc(row.info.mkt === "cc" ? row.info.code : row.info.qtyUnit)}・${n(row.value)}円</div>`).join("") : "";
    root.innerHTML = `<h1 class="page-t">${esc(t.name)}</h1>
      <p class="small muted">共有スレッド（閲覧専用）・口座の更新 ${dateTime(entry.exportedAt)}</p>
      ${sharedUnavailable(entry.id) ? '<p class="note">同期できなかったため、最後に取得した口座を表示しています。</p>' : ""}
      <div class="card"><div class="sec-h">資産状況</div><div class="kv">
        <div>総資産</div><div><b>${n(v.total)}円</b></div>
        <div>元本からの損益</div><div class="${cls(v.pnl)}">${signed(v.pnl)}円（${pct(v.pnlPct)}）</div>
        <div>現金</div><div>${n(v.cash)}円</div>
        <div>買付余力</div><div>${n(v.power)}円</div>
        <div>実現損益</div><div class="${cls(v.realized)}">${signed(v.realized)}円</div>
      </div></div>
      <div class="card"><div class="sec-h">保有銘柄</div>${positions ? `<div class="kv">${positions}</div>` : '<div class="empty">保有している銘柄はありません。</div>'}</div>
      ${v.stale ? '<p class="note">一部の評価額は最後に分かった値段で計算しています。</p>' : ""}
      <div class="card"><div class="sec-h">注文照会</div>${t.orders.length ? `<ul class="olist">${t.orders.slice(0, 60).map((o) => tradeLine(o)).join("")}</ul>` : '<div class="empty">注文はありません。</div>'}</div>
      <div class="card"><div class="sec-h">約定履歴</div>${t.fills.length ? `<ul class="olist">${t.fills.slice(0, 100).map((f) => tradeLine(f, true)).join("")}</ul>` : '<div class="empty">約定した取引はありません。</div>'}</div>`;
  }

  return {
    title: "共有スレッド",
    render() { paint(); refreshShared(); },
    refresh: paint,
    update(keys) { if (keys.some((key) => key === "fx:USDJPY" || subscribed.split(",").includes(key))) paint(); },
    destroy() { unsubscribe(); },
  };
}
