// 注文入力 → 注文確認 → 受付（ネット証券の注文画面の流れ）
import { $, esc, n, yen, signed, pct, cls, jtime, price, parseNum } from "../util.js";
import { info } from "../catalog.js";
import { market } from "../market.js";
import { store } from "../store.js";
import { check, place, unitOf, buyingPower, sellable, timingNote } from "../engine.js";
import { go, toast, sheet, closeSheet, whenBadge, marketLabel, digitsFor } from "../ui.js";

const TIF = [["day", "当日中"], ["week", "今週中"], ["15d", "15営業日"]];

function tick(i, p) {
  if (i.mkt === "us") return 0.01;
  if (i.mkt === "cc") {
    if (!(p > 0)) return 1;
    return Math.pow(10, Math.floor(Math.log10(p)) - 3);
  }
  if (p < 5000) return 1;
  if (p < 30000) return 5;
  if (p < 50000) return 10;
  if (p < 300000) return 50;
  return 100;
}

export function orderView({ thread: t, root, params }) {
  const key = decodeURIComponent(params.key);
  const i = info(key);
  const isCC = i.mkt === "cc";
  const s = {
    side: params.side === "sell" ? "sell" : "buy", type: "market", qty: null, limit: null, tif: "day",
    oddLot: false, mode: isCC ? "amount" : "qty", amount: null,
  };
  let unsub = () => {};
  const u = () => unitOf(key, s.oddLot);

  function q() { return market.quote(key); }
  function fx() { return i.ccy === "USD" ? market.fx() : 1; }
  function refPrice() {
    const qq = q();
    if (s.type === "limit") return s.limit;
    if (!qq) return null;
    if (isCC) return s.side === "buy" ? (qq.ask || qq.price) : (qq.bid || qq.price);
    return qq.price;
  }
  function qtyFromAmount() {
    const p = refPrice();
    if (!(s.amount > 0) || !(p > 0)) return null;
    return Math.floor((s.amount / p) * 1e8) / 1e8;
  }
  function spec() {
    const qty = isCC && s.mode === "amount" ? qtyFromAmount() : s.qty;
    return { key, side: s.side, type: s.type, qty, limit: s.type === "limit" ? s.limit : null, tif: isCC ? "gtc" : s.tif, oddLot: s.oddLot };
  }

  function quoteBox() {
    const qq = q();
    return `<div class="qhead" style="padding:10px 14px"><div class="nm" style="font-size:16px">${esc(i.name)}</div>
      <div class="cd">${marketLabel(i)}</div>
      <div class="px" style="margin-top:4px"><span class="big ${cls(qq?.change)}" style="font-size:24px">${qq ? price(qq.price, i.ccy) : "—"}</span>
      <span class="chg ${cls(qq?.change)}" style="font-size:13px">${qq && qq.change != null ? `${signed(qq.change, digitsFor(qq.price, i.ccy))}（${pct(qq.changePct)}）` : ""}</span>
      ${i.ccy === "USD" && qq?.priceJpy ? `<span class="jpy">約${n(qq.priceJpy)}円</span>` : ""}</div>
      <div class="when">${whenBadge(key, qq)}<span>${esc(market.status(key).label)}</span></div>
      ${isCC && qq?.ask ? `<div class="small muted num" style="margin-top:3px">売気配 ${price(qq.ask)} / 買気配 ${price(qq.bid)}</div>` : ""}</div>`;
  }

  function form() {
    const unit = u();
    const sideLabel = s.side === "buy" ? "現物買" : "現物売";
    const canOdd = i.mkt === "jp" && i.unit === 100;
    return `
      <div class="field"><div class="lab">取引</div>
        <div class="seg ${s.side}"><button type="button" data-side="buy" class="${s.side === "buy" ? "on" : ""}">現物買</button><button type="button" data-side="sell" class="${s.side === "sell" ? "on" : ""}">現物売</button></div></div>
      ${isCC ? `<div class="field"><div class="lab">注文の決め方</div><div class="seg"><button type="button" data-mode="amount" class="${s.mode === "amount" ? "on" : ""}">金額で</button><button type="button" data-mode="qty" class="${s.mode === "qty" ? "on" : ""}">数量で</button></div></div>` : ""}
      ${isCC && s.mode === "amount" ? `<div class="field"><label for="amt">金額（円）</label>
          <div class="stepper"><button type="button" data-step="amt:-1" aria-label="減らす">−</button><input class="inp num" id="amt" inputmode="numeric" value="${s.amount != null ? n(s.amount) : ""}" placeholder="例：10,000"><button type="button" data-step="amt:1" aria-label="増やす">＋</button></div>
          <div class="chips" style="margin-top:8px">${[1000, 10000, 50000, 100000].map((a) => `<button type="button" class="chip" data-amt="${a}">${n(a)}円</button>`).join("")}<button type="button" class="chip" data-max>最大</button></div>
          <div class="small muted" id="amt-q" style="margin-top:4px"></div></div>`
        : `<div class="field"><label for="qty">数量（${esc(unit.label)}）</label>
          <div class="stepper"><button type="button" data-step="qty:-1" aria-label="減らす">−</button><input class="inp num" id="qty" inputmode="decimal" value="${s.qty != null ? (isCC ? s.qty : n(s.qty)) : ""}" placeholder="${isCC ? "例：0.01" : unit.step + unit.label + "単位"}"><button type="button" data-step="qty:1" aria-label="増やす">＋</button></div>
          <div class="chips" style="margin-top:8px">${isCC ? "" : [1, 5, 10].map((k) => `<button type="button" class="chip" data-q="${k * unit.step}">${n(k * unit.step)}</button>`).join("")}<button type="button" class="chip" data-max>${s.side === "buy" ? "買える最大" : "全部"}</button></div>
          ${canOdd ? `<label class="check" style="margin-top:10px"><input type="checkbox" id="odd" ${s.oddLot ? "checked" : ""}>単元未満株（1株から・成行のみ）</label>` : ""}</div>`}
      <div class="field"><div class="lab">価格</div>
        <div class="seg"><button type="button" data-type="market" class="${s.type === "market" ? "on" : ""}">成行</button><button type="button" data-type="limit" class="${s.type === "limit" ? "on" : ""}" ${s.oddLot ? "disabled" : ""}>指値</button></div>
        ${s.type === "limit" ? `<div class="stepper" style="margin-top:8px"><button type="button" data-step="lim:-1" aria-label="下げる">−</button><input class="inp num" id="lim" inputmode="decimal" value="${s.limit ?? ""}" aria-label="指値"><button type="button" data-step="lim:1" aria-label="上げる">＋</button></div>
          <div class="small muted" style="margin-top:4px">${i.ccy === "USD" ? "米ドルで入れます" : "円で入れます"}${q() ? `（いま ${price(q().price, i.ccy)}）` : ""}</div>` : ""}</div>
      ${isCC ? `<div class="field"><div class="lab">期間</div><div class="muted small">${s.type === "limit" ? "取消すまで有効" : "すぐに約定します"}</div></div>`
        : `<div class="field"><div class="lab">期間</div><div class="seg">${TIF.map(([k, l]) => `<button type="button" data-tif="${k}" class="${s.tif === k ? "on" : ""}">${l}</button>`).join("")}</div></div>`}
      <div class="field"><div class="lab">預り区分</div><div class="muted small">特定預り（仮想）・手数料 0円</div></div>
      <div class="field" id="est"></div>
      <div class="field"><div class="note info" id="when" style="margin:0"></div><div class="note hidden" id="err" role="alert"></div>
        <button class="btn ${s.side === "buy" ? "buy" : "sell"} wide" type="button" id="confirm" style="margin-top:10px;min-height:52px;font-size:16px">注文確認画面へ</button></div>`;
  }

  function estimate() {
    const sp = spec();
    const c = check(t, sp);
    const p = refPrice();
    const est = sp.qty > 0 && p > 0 && fx() ? Math.round(sp.qty * p * fx()) : null;
    const power = buyingPower(t);
    const sel = sellable(t, key);
    $("#est", root).innerHTML = `<dl class="osum" style="margin:0">
      <dt>概算約定代金</dt><dd>${est != null ? n(est) + "円" : "—"}</dd>
      ${i.ccy === "USD" ? `<dt>米ドル/円</dt><dd>${fx() ? n(fx(), 2) : "—"}</dd>` : ""}
      ${s.side === "buy" ? `<dt>買付余力</dt><dd>${n(power)}円</dd>` : `<dt>売れる数量</dt><dd>${sel.toLocaleString("ja-JP", { maximumFractionDigits: 8 })}${esc(u().label)}</dd>`}
      ${isCC && s.mode === "amount" && sp.qty ? `<dt>数量（概算）</dt><dd>${sp.qty.toLocaleString("ja-JP", { maximumFractionDigits: 8 })} ${esc(i.code)}</dd>` : ""}</dl>`;
    const amtQ = $("#amt-q", root);
    if (amtQ) amtQ.textContent = sp.qty ? `≒ ${sp.qty.toLocaleString("ja-JP", { maximumFractionDigits: 8 })} ${i.code}` : "";
    $("#when", root).textContent = timingNote(key, s.type);
    const err = $("#err", root);
    const show = (sp.qty > 0 || s.amount > 0) && !c.ok;
    err.classList.toggle("hidden", !show);
    err.textContent = show ? c.error : "";
    $("#confirm", root).disabled = !c.ok;
    return c;
  }

  function maxQty() {
    const unit = u();
    if (s.side === "sell") return sellable(t, key);
    const p = refPrice();
    if (!(p > 0) || !fx()) return 0;
    const buf = isCC || s.type === "limit" ? 1 : 1.05;
    const raw = buyingPower(t) / (p * fx() * buf);
    if (isCC) return Math.floor(raw * 1e8) / 1e8;
    return Math.floor(raw / unit.step) * unit.step;
  }

  function paint() {
    root.innerHTML = `<div class="card"><div class="ohead ${s.side}">${s.side === "buy" ? "現物買" : "現物売"} 注文入力</div>${quoteBox()}</div>
      <div class="card" id="form">${form()}</div>
      <div class="foot">仮想の注文です。実際の注文は出ません。<a href="#/t/${t.id}/s/${encodeURIComponent(key)}">銘柄ページへ</a></div>`;
    bind();
    estimate();
  }

  function bind() {
    const f = $("#form", root);
    f.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.side) { s.side = b.dataset.side; paint(); return; }
      if (b.dataset.mode) { s.mode = b.dataset.mode; repaintForm(); return; }
      if (b.dataset.type) {
        s.type = b.dataset.type;
        if (s.type === "limit" && s.limit == null && q()) s.limit = +q().price.toFixed(i.ccy === "USD" ? 2 : q().price < 100 ? 4 : 0);
        repaintForm(); return;
      }
      if (b.dataset.tif) { s.tif = b.dataset.tif; repaintForm(); return; }
      if (b.dataset.q) { s.qty = +b.dataset.q; repaintForm(); return; }
      if (b.dataset.amt) { s.amount = +b.dataset.amt; repaintForm(); return; }
      if ("max" in b.dataset) {
        if (isCC && s.mode === "amount") s.amount = s.side === "buy" ? Math.floor(buyingPower(t)) : Math.floor(sellable(t, key) * (refPrice() || 0));
        else s.qty = maxQty();
        repaintForm(); return;
      }
      if (b.dataset.step) {
        const [what, dir] = b.dataset.step.split(":");
        const d = +dir;
        if (what === "qty") {
          const st = isCC ? Math.max(1e-8, Math.pow(10, Math.floor(Math.log10(Math.max(1e-8, s.qty || 0.001))))) : u().step;
          s.qty = Math.max(0, +((s.qty || 0) + d * st).toFixed(8));
        } else if (what === "amt") s.amount = Math.max(0, (s.amount || 0) + d * 1000);
        else if (what === "lim") {
          const base = s.limit || q()?.price || 0;
          const tk = tick(i, base);
          s.limit = Math.max(tk, +(base + d * tk).toFixed(8));
        }
        repaintForm(); return;
      }
      if (b.id === "confirm") openConfirm();
    };
    f.oninput = (e) => {
      const el = e.target;
      if (el.id === "qty") s.qty = parseNum(el.value) || null;
      if (el.id === "amt") s.amount = parseNum(el.value) || null;
      if (el.id === "lim") s.limit = parseNum(el.value) || null;
      if (el.id === "odd") { s.oddLot = el.checked; if (s.oddLot) s.type = "market"; repaintForm(); return; }
      estimate();
    };
    f.onchange = (e) => { if (e.target.id === "odd") { s.oddLot = e.target.checked; if (s.oddLot) s.type = "market"; repaintForm(); } };
  }

  function repaintForm() {
    const f = $("#form", root);
    const focus = document.activeElement?.id;
    f.innerHTML = form();
    if (focus && $("#" + focus, f)) $("#" + focus, f).focus();
    estimate();
  }

  function openConfirm() {
    const c = estimate();
    if (!c.ok) return;
    const sp = spec();
    const p = refPrice();
    sheet(`${s.side === "buy" ? "現物買" : "現物売"} 注文確認`, `
      <dl class="osum" style="margin-bottom:12px">
        <dt>銘柄</dt><dd>${esc(i.name)}</dd><dt>コード</dt><dd>${esc(i.code)}</dd>
        <dt>取引</dt><dd class="${s.side === "buy" ? "up" : "down"}">${s.side === "buy" ? "現物買" : "現物売"}</dd>
        <dt>数量</dt><dd>${c.qty.toLocaleString("ja-JP", { maximumFractionDigits: 8 })} ${esc(u().label)}${s.oddLot ? "（単元未満）" : ""}</dd>
        <dt>価格</dt><dd>${s.type === "market" ? "成行" : "指値 " + price(s.limit, i.ccy) + (i.ccy === "USD" ? "" : "円")}</dd>
        <dt>期間</dt><dd>${isCC ? (s.type === "limit" ? "取消まで" : "—") : TIF.find((x) => x[0] === s.tif)[1]}</dd>
        <dt>概算約定代金</dt><dd>${n(c.estimate)}円</dd>
        ${s.side === "buy" ? `<dt>注文後の買付余力</dt><dd>${n(buyingPower(t) - c.reserve)}円</dd>` : ""}
      </dl>
      <div class="note info">${esc(timingNote(key, s.type))}</div>
      <div class="btns" style="margin-top:12px"><button class="btn" type="button" data-close>修正する</button>
        <button class="btn ${s.side === "buy" ? "buy" : "sell"}" type="button" id="do">注文する</button></div>`, (el, close) => {
      el.querySelector("#do").onclick = () => {
        const r = place(t, sp);
        close();
        if (!r.ok) { toast(r.error, "warn"); estimate(); return; }
        done(r);
      };
    });
  }

  function done(r) {
    const o = r.order;
    const filled = o.status === "filled";
    root.innerHTML = `<div class="card"><div class="ohead ${o.side}">${filled ? "約定しました" : "ご注文を受け付けました"}</div>
      <div class="card-b"><dl class="osum">
        <dt>注文番号</dt><dd>${o.no}</dd><dt>銘柄</dt><dd>${esc(i.name)}</dd>
        <dt>取引</dt><dd>${o.side === "buy" ? "現物買" : "現物売"}</dd>
        <dt>数量</dt><dd>${o.qty.toLocaleString("ja-JP", { maximumFractionDigits: 8 })} ${esc(u().label)}</dd>
        <dt>価格</dt><dd>${o.type === "market" ? "成行" : "指値 " + price(o.limit, i.ccy)}</dd>
        ${filled ? `<dt>約定単価</dt><dd>${price(o.fillPrice, i.ccy)}${i.ccy === "USD" ? "" : "円"}</dd><dt>受渡金額</dt><dd>${n(o.amount)}円</dd>` : ""}
        ${o.pnl != null ? `<dt>損益</dt><dd class="${cls(o.pnl)}">${signed(o.pnl)}円</dd>` : ""}
      </dl>
      ${filled ? "" : `<div class="note info" style="margin-top:12px">${esc(timingNote(key, o.type))}。約定すると「お知らせ」と「注文照会」に出ます。</div>`}
      <div class="btns" style="margin-top:14px"><a class="btn" href="#/t/${t.id}/account/orders">注文照会へ</a><a class="btn pri" href="#/t/${t.id}/s/${encodeURIComponent(key)}">銘柄ページへ</a></div></div></div>`;
    toast(filled ? "約定しました" : "注文を受け付けました", filled ? "fill" : "");
  }

  return {
    title: (s.side === "buy" ? "現物買" : "現物売") + " " + i.name,
    render() {
      if (!i.tradable) { go(`/t/${t.id}`); return; }
      if (s.side === "sell" && !(t.pos[key]?.qty > 0)) s.side = "buy";
      if (!isCC && i.mkt === "jp") s.qty = i.unit;
      if (!isCC && i.mkt === "us") s.qty = 1;
      paint();
      unsub = market.subscribe([key]);
    },
    update(keys) {
      if (!keys.includes(key) && !keys.includes("fx:USDJPY")) return;
      const box = root.querySelector(".qhead");
      if (box) box.outerHTML = quoteBox();
      if ($("#est", root)) estimate();
    },
    destroy() { unsub(); closeSheet(); },
  };
}
