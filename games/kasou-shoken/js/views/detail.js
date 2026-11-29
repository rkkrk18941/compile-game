// 銘柄のページ：現在値・チャート・四本値・保有状況・売買ボタン
import { $, esc, n, yen, signed, pct, cls, jtime, price, qtyText } from "../util.js";
import { info } from "../catalog.js";
import { market } from "../market.js";
import { crypto } from "../crypto.js";
import { store } from "../store.js";
import { valuation, STATUS, sellable } from "../engine.js";
import { ICON, go, toast, flash, whenBadge, marketLabel, digitsFor, keyHref } from "../ui.js";
import { drawChart, overlay } from "../chart.js";

const PERIODS = [["1d", "1日"], ["5d", "5日"], ["1m", "1ヶ月"], ["6m", "6ヶ月"], ["1y", "1年"], ["5y", "5年"]];

export function detail({ thread: t, root, params }) {
  const key = decodeURIComponent(params.key);
  let i = info(key);
  let period = sessionStorage.getItem("kasou.period") || "1d";
  let unsub = () => {};
  let chart = null, chartTimer = null, lastPx = null, drawing = 0;
  const tradable = i.tradable;

  function head() {
    const q = market.quote(key);
    const st = market.status(key);
    const usd = i.ccy === "USD";
    const unitName = i.mkt === "ix" ? "" : i.mkt === "fx" ? "円" : usd ? "" : "円";
    return `<div class="nm">${esc(i.name)}</div>
      <div class="cd">${marketLabel(i)}${i.sector ? `<span>・${esc(i.sector)}</span>` : ""}${i.en && i.en !== i.name ? `<span>・${esc(i.en)}</span>` : ""}</div>
      <div class="px"><span class="big ${cls(q?.change)}" id="d-px">${q ? price(q.price, i.mkt === "ix" ? "JPY" : i.ccy) : "—"}</span><span class="muted" style="font-weight:700">${unitName}</span>
        <span class="chg ${cls(q?.change)}" id="d-chg">${q && q.change != null ? `${signed(q.change, digitsFor(q.price, i.ccy))}（${pct(q.changePct)}）` : ""}</span>
        ${usd && i.mkt !== "ix" && q?.priceJpy ? `<span class="jpy" id="d-jpy">約${n(q.priceJpy)}円</span>` : ""}</div>
      <div class="when" id="d-when">${whenBadge(key, q)}<span>${esc(st.label)}</span>${i.mkt === "cc" ? `<span>前日比は24時間前との比較</span>` : ""}</div>`;
  }

  function fourValues() {
    const q = market.quote(key);
    const c = (k, v) => `<div class="cell"><span>${k}</span><span class="num">${v}</span></div>`;
    const p = (x) => (x == null ? "—" : price(x, i.mkt === "ix" ? "JPY" : i.ccy));
    if (!q) return `<div class="empty">値段を読み込み中…</div>`;
    if (i.mkt === "cc") {
      return `<div class="kv4">${c("24時間高値", p(q.high))}${c("24時間安値", p(q.low))}${c("24時間前", p(q.prevClose))}${c("出来高(24h)", q.volume != null ? n(q.volume, 4) : "—")}
        ${q.ask ? c("売気配（買うとき）", p(q.ask)) + c("買気配（売るとき）", p(q.bid)) : ""}${c("価格の出どころ", q.src === "bitbank" ? "bitbank" : "Binance")}${q.src === "binance" ? c("USDT建て", "$" + n(q.usd, q.usd >= 1 ? 2 : 6)) : ""}</div>`;
    }
    return `<div class="kv4">${c("始値", p(q.open))}${c("高値", p(q.high))}${c("安値", p(q.low))}${c("前日終値", p(q.prevClose))}
      ${i.mkt === "jp" || i.mkt === "us" ? c("出来高", q.volume != null ? n(q.volume) : "—") + c("売買単位", i.mkt === "jp" ? `${i.unit}${i.qtyUnit}${i.unit === 100 ? "（1株からも可）" : ""}` : `1${i.qtyUnit}`) : ""}
      ${i.ccy === "USD" && i.mkt === "us" ? c("米ドル/円", market.fx() ? n(market.fx(), 2) : "—") : ""}</div>`;
  }

  function holding() {
    const p = t.pos[key];
    const orders = t.orders.filter((o) => o.key === key && o.status === "open");
    if (!tradable) return "";
    let html = "";
    if (p?.qty > 0) {
      const v = valuation(t).rows.find((r) => r.key === key);
      html += `<div class="card"><div class="sec-h">このスレッドでの保有</div><div class="kv">
        <div>保有数量</div><div>${qtyText(p.qty, i.qtyUnit === i.code ? " " + i.code : i.qtyUnit)}</div>
        <div>平均取得単価</div><div>${i.ccy === "USD" && v?.avgUsd ? `$${n(v.avgUsd, 2)}（約${n(v.avg, 0)}円）` : `${price(v?.avg, "JPY")}円`}</div>
        <div>評価額</div><div>${n(v?.value)}円</div>
        <div>評価損益</div><div class="${cls(v?.pnl)}" style="font-weight:800">${signed(v?.pnl)}円（${pct(v?.pnlPct)}）</div></div></div>`;
    }
    if (orders.length) {
      html += `<div class="card"><div class="sec-h">待機中の注文<a class="more" href="#/t/${t.id}/account/orders">注文照会 ›</a></div><ul class="olist">${orders.map((o) => `<li><div class="top">
        <span class="badge ${o.side}">${o.side === "buy" ? "現物買" : "現物売"}</span><b>${o.type === "market" ? "成行" : "指値 " + price(o.limit, i.ccy)}</b><span class="badge st-open">${STATUS.open}</span></div>
        <div class="det">${o.qty.toLocaleString("ja-JP", { maximumFractionDigits: 8 })}${esc(i.qtyUnit)}・${jtime(o.createdAt)} 受付・注文番号 ${o.no}</div></li>`).join("")}</ul></div>`;
    }
    return html;
  }

  async function loadChart() {
    const el = $("#chart", root);
    if (!el) return;
    const my = ++drawing;
    overlay(el, `<span class="spinner"></span>`);
    try {
      const res = await market.chart(key, period);
      if (my !== drawing) return;
      if (res.empty) {
        res.emptyText = i.mkt === "jp" || i.mkt === "us"
          ? (period === "1d" || period === "5d" ? "この日の値動きはまだありません（取引時間中に10分ごとにたまっていきます）" : "この銘柄の過去の値動きを準備中です（数時間以内に表示されます）")
          : "データがありません";
      }
      chart?.remove?.();
      chart = drawChart(el, res, { ccy: i.mkt === "ix" ? "JPY" : i.ccy });
      $("#chart-note", root).textContent = res.note ? "※" + res.note : "";
    } catch (e) {
      if (my !== drawing) return;
      overlay(el, "チャートを読み込めませんでした");
    }
  }

  function paint() {
    i = info(key);
    const canSell = tradable && sellable(t, key) > 0;
    root.innerHTML = `<div class="cols"><div>
      <div class="card"><div class="qhead" id="qh">${head()}</div>
        <div class="ptabs" role="tablist">${PERIODS.map(([k, l]) => `<button type="button" data-p="${k}" class="${k === period ? "on" : ""}">${l}</button>`).join("")}</div>
        <div class="chart" id="chart"></div><div class="chart-note" id="chart-note"></div></div>
      <div class="card"><div class="sec-h">四本値など</div><div id="fv">${fourValues()}</div></div>
      </div><div>
      <div id="hold">${holding()}</div>
      ${tradable ? `<div class="card"><div class="card-b small muted">${noteFor()}</div></div>` : ""}
      ${tradable ? `<div class="btns" style="margin-bottom:12px">${t.watch.includes(key) ? `<button class="btn ghost" type="button" id="unwatch">登録銘柄から外す</button>` : `<button class="btn" type="button" id="watch">${ICON.plus}登録銘柄に入れる</button>`}</div>` : ""}
      </div></div>
      ${tradable ? `<div class="bar"><div class="bar-in"><a class="btn buy" href="#/t/${t.id}/order/${encodeURIComponent(key)}/buy">現物買</a>
        <a class="btn sell" href="#/t/${t.id}/order/${encodeURIComponent(key)}/sell" ${canSell ? "" : 'aria-disabled="true" style="opacity:.45;pointer-events:none"'}>現物売</a></div></div>` : ""}`;
    if (tradable) document.body.classList.add("has-bar");
    root.querySelector(".ptabs").onclick = (e) => {
      const b = e.target.closest("[data-p]");
      if (!b) return;
      period = b.dataset.p;
      sessionStorage.setItem("kasou.period", period);
      root.querySelectorAll(".ptabs button").forEach((x) => x.classList.toggle("on", x.dataset.p === period));
      loadChart();
    };
    $("#unwatch", root)?.addEventListener("click", () => {
      if (t.pos[key]?.qty > 0 || t.orders.some((o) => o.key === key && o.status === "open")) { toast("保有中・注文中の銘柄は外せません", "warn"); return; }
      t.watch = t.watch.filter((k) => k !== key); store.save(); toast("登録銘柄から外しました"); paint();
    });
    $("#watch", root)?.addEventListener("click", () => { t.watch.push(key); store.save(); toast("登録銘柄に入れました"); paint(); });
    loadChart();
  }

  function noteFor() {
    if (i.mkt === "cc") return "仮想通貨は24時間いつでも売買できます。値段はリアルタイムです（成行は売気配・買気配で約定）。";
    if (i.mkt === "jp") return "日本株の取引時間は 9:00〜11:30・12:30〜15:30（土日祝・年末年始は休み）。株価は約20分遅れで、10分ごとに更新されます。";
    return "米国株の取引時間は 日本時間 23:30〜6:00（夏時間は 22:30〜5:00）。株価は約15〜20分遅れで、10分ごとに更新されます。代金は円で払い、その時のドル円で換算します。";
  }

  return {
    title: i.name,
    render() {
      paint();
      unsub = market.subscribe([key]);
      crypto.setFast(i.mkt === "cc");
      // 1日チャートは、新しい値が届いたら描き直す
      chartTimer = setInterval(() => { if (!document.hidden && (period === "1d") && i.mkt !== "cc") loadChart(); }, 5 * 60e3);
    },
    update(keys) {
      if (!keys.includes(key) && !keys.includes("fx:USDJPY")) return;
      const q = market.quote(key);
      $("#qh", root).innerHTML = head();
      if (q && lastPx != null && q.price !== lastPx) flash($("#d-px", root), q.price - lastPx);
      if (q) lastPx = q.price;
      $("#fv", root).innerHTML = fourValues();
      $("#hold", root).innerHTML = holding();
    },
    refresh() { paint(); },
    destroy() { unsub(); clearInterval(chartTimer); chart?.remove?.(); crypto.setFast(false); document.body.classList.remove("has-bar"); },
  };
}
