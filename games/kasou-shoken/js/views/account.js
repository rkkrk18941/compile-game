// 口座管理：ポートフォリオ・注文照会・約定履歴・実現損益・入出金
import { $, esc, n, signed, pct, cls, jtime, jdatetime, price, parseNum } from "../util.js";
import { info } from "../catalog.js";
import { market } from "../market.js";
import { store } from "../store.js";
import { valuation, cancel, deposit, STATUS, reserved } from "../engine.js";
import { go, toast, confirmSheet, keyHref, marketLabel, ICON } from "../ui.js";

const TABS = [["portfolio", "ポートフォリオ"], ["orders", "注文照会"], ["fills", "約定履歴"], ["pnl", "実現損益"], ["cash", "入出金"]];
const GROUPS = [["jp", "国内株式（現物）"], ["us", "米国株式（現物）"], ["cc", "仮想通貨"]];

const q8 = (x) => Number(x).toLocaleString("ja-JP", { maximumFractionDigits: 8 });

export function account({ thread: t, root, params }) {
  let tab = TABS.some(([k]) => k === params.tab) ? params.tab : "portfolio";
  let unsub = () => {};

  function portfolio() {
    const v = valuation(t);
    let html = `<div class="card"><div class="sec-h">評価額の合計</div><div class="kv">
      <div>総資産</div><div style="font-weight:800;font-size:17px">${n(v.total)}円</div>
      <div>保有銘柄の評価額</div><div>${n(v.value)}円</div>
      <div>評価損益</div><div class="${cls(v.unrealized)}" style="font-weight:800">${signed(v.unrealized)}円（${pct(v.cost ? v.unrealized / v.cost : 0)}）</div>
      <div>現金（預り金）</div><div>${n(v.cash)}円</div>
      <div>うち注文で押さえ中</div><div>${n(v.reserved)}円</div>
      <div>買付余力</div><div style="font-weight:800">${n(v.power)}円</div></div></div>`;
    for (const [g, label] of GROUPS) {
      const rows = v.rows.filter((r) => r.key.startsWith(g + ":"));
      if (!rows.length) continue;
      const sum = rows.reduce((a, r) => ({ value: a.value + r.value, pnl: a.pnl + r.pnl }), { value: 0, pnl: 0 });
      html += `<div class="card"><div class="sec-h">${label}<span class="more ${cls(sum.pnl)}">${signed(sum.pnl)}円</span></div>
        ${rows.map((r) => {
          const i = r.info;
          const unit = i.mkt === "cc" ? " " + i.code : i.qtyUnit;
          const avg = i.ccy === "USD" && r.avgUsd ? `$${n(r.avgUsd, 2)}` : price(r.avg, "JPY");
          const cur = r.price != null ? price(r.price, i.ccy) : "—";
          return `<a class="hold" href="${keyHref(t, r.key)}"><div class="t"><b>${esc(i.name)}</b><span class="${cls(r.pnl)}" style="font-weight:800">${signed(r.pnl)}円</span></div>
            <div class="small muted">${marketLabel(i)}</div>
            <div class="g"><div><span>数量</span><span>${q8(r.qty)}${esc(unit)}</span></div><div><span>取得単価</span><span>${avg}</span></div>
              <div><span>現在値</span><span>${cur}</span></div><div><span>評価額</span><span>${n(r.value)}円</span></div>
              <div><span>損益率</span><span class="${cls(r.pnl)}">${pct(r.pnlPct)}</span></div><div><span>前日比</span><span class="${cls(r.day)}">${signed(r.day)}円</span></div></div></a>`;
        }).join("")}</div>`;
    }
    if (!v.rows.length) html += `<div class="card"><div class="empty">保有している銘柄はありません</div></div>`;
    if (v.stale) html += `<div class="note">一部の銘柄は値段を読み込み中のため、最後に分かった値段で計算しています</div>`;
    return html;
  }

  function orderLine(o) {
    const i = info(o.key);
    const unit = i.mkt === "cc" ? " " + i.code : i.qtyUnit;
    const st = o.status;
    const detail = [
      `${o.type === "market" ? "成行" : "指値 " + price(o.limit, i.ccy)}`, `${q8(o.qty)}${unit}`,
      o.expDay && st === "open" ? `期限 ${+o.expDay.slice(4, 6)}/${+o.expDay.slice(6)}${i.mkt === "us" ? "（現地）" : ""}` : "",
      `${jtime(o.createdAt)} 受付`,
    ].filter(Boolean).join("・");
    const fill = st === "filled" ? `<div class="det">約定 ${jtime(o.filledAt)}・${price(o.fillPrice, i.ccy)}${i.ccy === "USD" ? `（$1=${n(o.fx, 2)}円）` : ""}・${n(o.amount)}円${o.how ? `・${esc(o.how)}` : ""}${o.pnl != null ? `・<span class="${cls(o.pnl)}">損益 ${signed(o.pnl)}円</span>` : ""}</div>` : "";
    const why = st === "expired" && o.reason ? `<div class="det">${esc(o.reason)}</div>` : "";
    return `<li><div class="top"><span class="badge ${o.side}">${o.side === "buy" ? "現物買" : "現物売"}</span><b>${esc(i.name)}</b>
        <span class="badge st-${st}">${STATUS[st]}</span>
        ${st === "open" ? `<button class="btn sm danger act" type="button" data-cancel="${o.id}">取消</button>` : ""}</div>
      <div class="det">注文番号 ${o.no}・${detail}</div>${fill}${why}</li>`;
  }

  function orders() {
    const open = t.orders.filter((o) => o.status === "open");
    const done = t.orders.filter((o) => o.status !== "open").slice(0, 60);
    return `<div class="card"><div class="sec-h">待機中の注文（${open.length}件）</div>${open.length ? `<ul class="olist">${open.map(orderLine).join("")}</ul>` : `<div class="empty">待機中の注文はありません</div>`}</div>
      <div class="card"><div class="sec-h">終わった注文</div>${done.length ? `<ul class="olist">${done.map(orderLine).join("")}</ul>` : `<div class="empty">まだありません</div>`}</div>
      <div class="note info">株の注文は、約20分遅れで届く株価をもとに約定します（成行は注文した時刻より後の値段、時間外の注文は次の寄付の始値）。アプリを閉じていても、次に開いたときに判定します。</div>`;
  }

  function fills() {
    if (!t.fills.length) return `<div class="card"><div class="empty">約定した取引はまだありません</div></div>`;
    return `<div class="card"><div class="sec-h">約定履歴（${t.fills.length}件）</div><ul class="olist">
      ${t.fills.slice(0, 200).map((f) => {
        const i = info(f.key);
        const unit = i.mkt === "cc" ? " " + i.code : i.qtyUnit;
        return `<li><div class="top"><span class="badge ${f.side}">${f.side === "buy" ? "買" : "売"}</span><b><a href="${keyHref(t, f.key)}" style="color:inherit">${esc(i.name)}</a></b>
            <span class="muted small" style="margin-left:auto">${jdatetime(f.t).slice(5, 16)}</span></div>
          <div class="det">${q8(f.qty)}${esc(unit)} @ ${price(f.price, i.ccy)}${i.ccy === "USD" ? `（$1=${n(f.fx, 2)}円）` : "円"}・受渡 ${n(f.amount)}円${f.how ? `・${esc(f.how)}` : ""}
            ${f.pnl != null ? `・<span class="${cls(f.pnl)}" style="font-weight:800">損益 ${signed(f.pnl)}円</span>` : ""}</div></li>`;
      }).join("")}</ul></div>`;
  }

  function pnl() {
    const by = new Map();
    for (const f of t.fills) {
      if (f.pnl == null) continue;
      const e = by.get(f.key) || { pnl: 0, n: 0, amount: 0 };
      e.pnl += f.pnl; e.n++; e.amount += f.amount;
      by.set(f.key, e);
    }
    const rows = [...by.entries()].sort((a, b) => b[1].pnl - a[1].pnl);
    return `<div class="card"><div class="sec-h">実現損益の合計</div><div class="kv">
        <div>実現損益</div><div class="${cls(t.realized)}" style="font-weight:800;font-size:17px">${signed(t.realized)}円</div>
        <div>売った回数</div><div>${t.fills.filter((f) => f.side === "sell").length}回</div></div></div>
      <div class="card"><div class="sec-h">銘柄ごと</div>${rows.length ? `<table class="tbl"><thead><tr><th>銘柄</th><th class="r">売却回数</th><th class="r">実現損益</th></tr></thead><tbody>
        ${rows.map(([k, e]) => `<tr><td><a href="${keyHref(t, k)}">${esc(info(k).name)}</a></td><td class="r">${e.n}</td><td class="r ${cls(e.pnl)}" style="font-weight:800">${signed(e.pnl)}円</td></tr>`).join("")}</tbody></table>`
        : `<div class="empty">まだ売った銘柄はありません</div>`}</div>
      <div class="note info">仮想売買なので、税金・手数料はかかりません（手数料0円）。</div>`;
  }

  function cash() {
    const v = valuation(t);
    return `<div class="card"><div class="sec-h">現金</div><div class="kv">
        <div>現金（預り金）</div><div style="font-weight:800">${n(t.cash)}円</div>
        <div>うち注文で押さえ中</div><div>${n(reserved(t))}円</div>
        <div>元本（初期資金＋入出金）</div><div>${n(v.principal)}円</div></div></div>
      <div class="card"><div class="sec-h">入金・出金（仮想）</div><div class="field">
        <label for="dep">金額（円）</label><input class="inp num" id="dep" inputmode="numeric" placeholder="例：100,000（10万 と書いてもOK）">
        <div class="btns" style="margin-top:10px"><button class="btn pri" type="button" data-dep="1">入金する</button><button class="btn" type="button" data-dep="-1">出金する</button></div>
        <div class="small muted" style="margin-top:6px">入出金は元本に含めるので、損益の計算は変わりません</div></div></div>
      ${t.deposits.length ? `<div class="card"><div class="sec-h">入出金の記録</div><table class="tbl"><tbody>${[...t.deposits].reverse().map((d) => `<tr><td>${jdatetime(d.t).slice(0, 16)}</td><td class="r ${cls(d.amount)}">${signed(d.amount)}円</td></tr>`).join("")}</tbody></table></div>` : ""}`;
  }

  const body = { portfolio, orders, fills, pnl, cash };

  function paint() {
    root.innerHTML = `<h1 class="page-t">口座管理</h1>
      <div class="card" style="margin-bottom:12px"><div class="tabs">${TABS.map(([k, l]) => `<a href="#/t/${t.id}/account/${k}" class="${k === tab ? "on" : ""}">${l}</a>`).join("")}</div></div>
      <div id="ab">${body[tab]()}</div>`;
  }

  return {
    title: "口座管理",
    render() {
      paint();
      unsub = market.subscribe(Object.keys(t.pos));
      root.addEventListener("click", async (e) => {
        const c = e.target.closest("[data-cancel]");
        if (c) {
          const o = t.orders.find((x) => x.id === +c.dataset.cancel);
          if (o && await confirmSheet("注文の取消", `${esc(info(o.key).name)}の注文（注文番号 ${o.no}）を取り消しますか？`, "取り消す", true)) {
            cancel(t, o.id);
            toast("取り消しました");
            paint();
          }
          return;
        }
        const d = e.target.closest("[data-dep]");
        if (d) {
          const amt = parseNum($("#dep", root).value);
          if (!(amt > 0)) { toast("金額を入れてください", "warn"); return; }
          const r = deposit(t, Math.round(amt) * +d.dataset.dep);
          if (!r.ok) { toast(r.error, "warn"); return; }
          toast(+d.dataset.dep > 0 ? "入金しました" : "出金しました");
          paint();
        }
      });
    },
    update() {
      if (tab === "portfolio") $("#ab", root).innerHTML = portfolio();
    },
    refresh() { paint(); },
    destroy() { unsub(); },
  };
}
