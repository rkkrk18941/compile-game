// スレッドのホーム・マーケット（登録銘柄）・取引・銘柄の追加
import { $, esc, n, yen, signed, pct, cls, jtime, ago, price } from "../util.js";
import { info, INDICES } from "../catalog.js";
import { market } from "../market.js";
import { store } from "../store.js";
import { valuation, recordHistory, STATUS } from "../engine.js";
import { ICON, go, toast, pxCell, keyHref, flash, marketLabel, whenBadge } from "../ui.js";
import { sparkSvg } from "../chart.js";
import { marketStrip } from "./threads.js";
import { picker } from "./picker.js";

const HOME_MKT = ["ix:N225", "ix:DJI", "ix:SPX", "ix:IXIC", "fx:USDJPY", "cc:BTC", "cc:ETH", "ix:SOX"];

function assetCard(t, v) {
  return `<div class="card"><div class="sec-h">資産状況</div>
    <div class="asset"><div class="lbl">総資産（現金＋保有銘柄の評価額）</div>
      <div class="big" id="a-total">${n(v.total)}<small>円</small></div>
      <div class="chg ${cls(v.pnl)}" id="a-pnl">${signed(v.pnl)}円（${pct(v.pnlPct)}）<span class="muted small" style="font-weight:700"> 元本 ${n(v.principal)}円から</span></div></div>
    <div class="tiles">
      <div class="tile"><div class="k">評価損益</div><div class="v ${cls(v.unrealized)}" id="a-unr">${signed(v.unrealized)}円</div></div>
      <div class="tile"><div class="k">前日比（保有分）</div><div class="v ${cls(v.day)}" id="a-day">${signed(v.day)}円</div></div>
      <div class="tile"><div class="k">買付余力</div><div class="v" id="a-power">${n(v.power)}円</div></div>
      <div class="tile"><div class="k">実現損益</div><div class="v ${cls(v.realized)}">${signed(v.realized)}円</div></div>
    </div></div>`;
}

function holdRows(t, v, max = 99) {
  if (!v.rows.length) return `<div class="empty">まだ保有している銘柄はありません。<br><a href="#/t/${t.id}/market">マーケット</a>から銘柄を選んで買ってみましょう。</div>`;
  return [...v.rows].sort((a, b) => b.value - a.value).slice(0, max).map((r) => `
    <a class="row" href="${keyHref(t, r.key)}"><div class="nm"><b>${esc(r.info.name)}</b><span>${marketLabel(r.info)}</span></div>
      <div class="px"><b>${n(r.value)}円</b><span class="${cls(r.pnl)}">${signed(r.pnl)}円（${pct(r.pnlPct)}）</span></div>${ICON.chev}</a>`).join("");
}

function feedLine() {
  const s = market.feedInfo("jp");
  return `${s?.updatedAt ? `株価の更新 ${jtime(s.updatedAt)}（日本株・米国株は約20分遅れ）` : "株価を読み込み中…"}・仮想通貨はリアルタイム`;
}

export function threadHome({ thread: t, root }) {
  let unsub = () => {};
  const keys = () => [...new Set([...Object.keys(t.pos), ...HOME_MKT])];
  function paint() {
    const v = valuation(t);
    if (recordHistory(t, v)) store.save();
    const hist = t.hist.length && (t.hist.length > 1 || t.fills.length) ? [...t.hist, [Date.now(), v.total]] : null;
    root.innerHTML = `<div class="cols"><div>
        ${assetCard(t, v)}
        <div class="card"><div class="sec-h">資産推移<span class="more muted small" style="font-weight:600">アプリを開いたときに記録</span></div>
          <div class="card-b" id="hist">${hist ? sparkSvg(hist, { h: 110, base: v.principal }) + `<div class="small muted" style="display:flex;justify-content:space-between"><span>${jtime(hist[0][0])}</span><span>${jtime(hist[hist.length - 1][0])}</span></div>` : `<div class="muted small">売買を始めると、ここに総資産の動きが出ます</div>`}</div></div>
        <div class="card"><div class="sec-h">保有銘柄<a class="more" href="#/t/${t.id}/account">ポートフォリオ ›</a></div><div id="holds">${holdRows(t, v, 6)}</div></div>
      </div><div>
        <div class="card"><div class="sec-h">マーケット</div><div class="mkt" id="mkt">${marketStrip(HOME_MKT, (k) => keyHref(t, k))}</div>
          <div class="small muted" style="padding:6px 12px 8px" id="feedline">${feedLine()}</div></div>
        <div class="card"><div class="sec-h">お知らせ<a class="more" href="#/t/${t.id}/account/orders">注文照会 ›</a></div>
          ${t.notices.length ? `<ul class="notices">${t.notices.slice(0, 6).map((x) => `<li><time>${jtime(x.t)}</time><span class="${x.kind}">${esc(x.text)}</span></li>`).join("")}</ul>` : `<div class="empty">まだお知らせはありません</div>`}</div>
        <div class="btns" style="margin-bottom:12px"><a class="btn pri" href="#/t/${t.id}/market">銘柄を見る・買う</a></div>
      </div></div>`;
  }
  return {
    title: t.name,
    render() { paint(); unsub = market.subscribe(keys()); },
    update() {
      const v = valuation(t);
      const set = (id, html, c) => { const el = $(id, root); if (el) { el.innerHTML = html; if (c !== undefined) el.className = el.className.replace(/\b(up|down|flat)\b/g, "") + " " + c; } };
      set("#a-total", `${n(v.total)}<small>円</small>`);
      set("#a-pnl", `${signed(v.pnl)}円（${pct(v.pnlPct)}）<span class="muted small" style="font-weight:700"> 元本 ${n(v.principal)}円から</span>`, cls(v.pnl));
      set("#a-unr", `${signed(v.unrealized)}円`, cls(v.unrealized));
      set("#a-day", `${signed(v.day)}円`, cls(v.day));
      set("#a-power", `${n(v.power)}円`);
      set("#holds", holdRows(t, v, 6));
      set("#mkt", marketStrip(HOME_MKT, (k) => keyHref(t, k)));
      set("#feedline", feedLine());
      if (recordHistory(t, v)) store.save();
    },
    refresh() { unsub(); paint(); unsub = market.subscribe(keys()); },
    destroy() { unsub(); },
  };
}

// ---------------------------------------------------------------- マーケット（登録銘柄）
const FILTERS = [["all", "すべて"], ["jp", "日本株"], ["us", "米国株"], ["cc", "仮想通貨"]];

export function watchList({ thread: t, root, params }) {
  let unsub = () => {};
  let filter = sessionStorage.getItem("kasou.filter") || "all";
  const last = new Map();
  function rows() {
    const ks = t.watch.filter((k) => filter === "all" || k.startsWith(filter + ":"));
    if (!ks.length) return `<div class="empty">${t.watch.length ? "この種類の銘柄はありません" : "取引する銘柄がまだありません"}<br><a href="#/t/${t.id}/add">銘柄を追加する</a></div>`;
    return `<ul class="rows">${ks.map((k) => {
      const i = info(k);
      const held = t.pos[k]?.qty > 0;
      return `<li><a class="row" href="${keyHref(t, k)}"><div class="nm"><b>${esc(i.name)}</b><span>${marketLabel(i)}${held ? ' <span class="badge buy">保有</span>' : ""}</span></div>
        <div class="px" data-cell="${esc(k)}">${pxCell(k)}</div>${ICON.chev}</a></li>`;
    }).join("")}</ul>`;
  }
  function status() {
    const j = market.feedInfo("jp"), u = market.feedInfo("us");
    const st = (k) => market.status(k);
    return `<div class="small muted" style="padding:8px 12px;display:flex;flex-wrap:wrap;gap:4px 14px">
      <span>日本株：${st("jp:7203").label}</span><span>米国株：${st("us:AAPL").label}</span><span>仮想通貨：24時間</span>
      <span>${j?.updatedAt ? `株価の更新 ${jtime(j.updatedAt)}（約20分遅れ）` : "株価を読み込み中…"}</span></div>`;
  }
  function paint() {
    root.innerHTML = `<h1 class="page-t">マーケット<small>このスレッドで取引する銘柄</small></h1>
      <div class="card"><div class="tabs">${FILTERS.map(([k, l]) => `<button type="button" data-f="${k}" class="${k === filter ? "on" : ""}">${l}</button>`).join("")}</div>
        <div id="wl">${rows()}</div>${status()}</div>
      <div class="btns" style="margin-bottom:12px"><a class="btn" href="#/t/${t.id}/add">${ICON.plus}銘柄を追加・外す</a></div>`;
  }
  return {
    title: "マーケット",
    render() {
      paint();
      unsub = market.subscribe(t.watch);
      root.addEventListener("click", (e) => {
        const f = e.target.closest("[data-f]");
        if (f) { filter = f.dataset.f; sessionStorage.setItem("kasou.filter", filter); paint(); }
      });
    },
    update(keys) {
      for (const k of keys) {
        const cell = root.querySelector(`[data-cell="${CSS.escape(k)}"]`);
        if (!cell) continue;
        const q = market.quote(k);
        const prev = last.get(k);
        cell.innerHTML = pxCell(k);
        if (q && prev != null && q.price !== prev) flash(cell.querySelector("b"), q.price - prev);
        if (q) last.set(k, q.price);
      }
    },
    refresh() { paint(); },
    destroy() { unsub(); },
  };
}

// ---------------------------------------------------------------- 銘柄の追加・外す
export function addInstruments({ thread: t, root }) {
  const selected = new Set(t.watch);
  let pk = null;
  return {
    title: "銘柄の追加",
    render() {
      document.body.classList.add("has-bar");
      root.innerHTML = `<h1 class="page-t">銘柄を追加・外す</h1><div class="card" id="pk"></div>
        <div class="bar"><div class="bar-in"><a class="btn" href="#/t/${t.id}/market">やめる</a><button class="btn pri" id="save" type="button">この内容にする</button></div></div>`;
      pk = picker($("#pk", root), { selected });
      $("#save", root).onclick = () => {
        const keep = [...selected];
        // 保有中・注文中の銘柄は外さない
        for (const k of t.watch) {
          if (!selected.has(k) && (t.pos[k]?.qty > 0 || t.orders.some((o) => o.key === k && o.status === "open"))) keep.push(k);
        }
        const before = new Set(t.watch);
        t.watch = [...new Set([...t.watch.filter((k) => keep.includes(k)), ...keep.filter((k) => !before.has(k))])];
        store.save();
        toast("銘柄を更新しました");
        go(`/t/${t.id}/market`);
      };
    },
    destroy() { pk?.destroy(); },
  };
}

// ---------------------------------------------------------------- 取引（どの銘柄を注文するか）
export function tradeTop({ thread: t, root }) {
  let unsub = () => {};
  function paint() {
    const open = t.orders.filter((o) => o.status === "open");
    root.innerHTML = `<h1 class="page-t">取引</h1>
      <div class="card"><div class="sec-h">注文する銘柄を選ぶ</div>
        ${t.watch.length ? `<ul class="rows">${t.watch.map((k) => {
          const i = info(k);
          return `<li class="row" style="cursor:default"><div class="nm"><b>${esc(i.name)}</b><span>${marketLabel(i)}</span></div>
            <div class="px" data-cell="${esc(k)}" style="margin-right:6px">${pxCell(k)}</div>
            <a class="btn buy sm" href="#/t/${t.id}/order/${encodeURIComponent(k)}/buy">買</a>
            <a class="btn sell sm" href="#/t/${t.id}/order/${encodeURIComponent(k)}/sell" ${t.pos[k]?.qty > 0 ? "" : 'aria-disabled="true" style="opacity:.4;pointer-events:none"'}>売</a></li>`;
        }).join("")}</ul>` : `<div class="empty">銘柄がありません。<a href="#/t/${t.id}/add">追加する</a></div>`}</div>
      <div class="card"><div class="sec-h">待機中の注文<a class="more" href="#/t/${t.id}/account/orders">注文照会 ›</a></div>
        ${open.length ? `<ul class="olist">${open.slice(0, 8).map((o) => {
          const i = info(o.key);
          return `<li><div class="top"><span class="badge ${o.side}">${o.side === "buy" ? "現物買" : "現物売"}</span><b>${esc(i.name)}</b><span class="badge st-open">${STATUS.open}</span></div>
            <div class="det">${o.type === "market" ? "成行" : "指値 " + price(o.limit, i.ccy)}・${o.qty.toLocaleString("ja-JP", { maximumFractionDigits: 8 })}${esc(i.qtyUnit)}・${jtime(o.createdAt)} 受付</div></li>`;
        }).join("")}</ul>` : `<div class="empty">待機中の注文はありません</div>`}</div>`;
  }
  return {
    title: "取引",
    render() { paint(); unsub = market.subscribe(t.watch); },
    update(keys) {
      for (const k of keys) {
        const cell = root.querySelector(`[data-cell="${CSS.escape(k)}"]`);
        if (cell) cell.innerHTML = pxCell(k);
      }
    },
    refresh() { paint(); },
    destroy() { unsub(); },
  };
}
