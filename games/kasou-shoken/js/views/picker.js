// 銘柄を選ぶ部品（スレッドを作るとき・銘柄を追加するとき）
import { esc, debounce, price } from "../util.js";
import { info, search, popular, loadJpNames, loadUsNames, SEG_NAMES, CRYPTO } from "../catalog.js";
import { market } from "../market.js";
import { crypto } from "../crypto.js";
import { feed } from "../feed.js";

const KINDS = [["cc", "仮想通貨"], ["jp", "日本株"], ["us", "米国株"]];

/**
 * picker(root, { selected: Set, onChange(selectedSet) })
 */
export function picker(root, { selected, onChange, initial = "cc" }) {
  let kind = initial;
  let q = "";
  const urlFor = (p) => feed.urlAsync(p);
  loadJpNames(urlFor).then(() => paint());
  loadUsNames(urlFor).then(() => paint());
  const unsub = market.subscribe(popular("cc"));

  root.innerHTML = `
    <div class="sel-sum" style="padding:10px 14px;border-bottom:1px solid var(--line2)"></div>
    <div class="tabs" role="tablist">${KINDS.map(([k, l]) => `<button type="button" role="tab" data-k="${k}">${l}</button>`).join("")}</div>
    <div style="padding:10px 14px 6px"><input class="inp" type="search" placeholder="" aria-label="銘柄を検索" enterkeyhint="search"></div>
    <div class="pick-pop" style="padding:2px 14px 10px"></div>
    <ul class="pick" aria-label="検索結果"></ul>`;
  const inp = root.querySelector("input");
  const sum = root.querySelector(".sel-sum");
  const pop = root.querySelector(".pick-pop");
  const list = root.querySelector(".pick");

  function toggle(key, on) {
    if (on === undefined) on = !selected.has(key);
    if (on) selected.add(key); else selected.delete(key);
    onChange?.(selected);
    paint();
  }

  function paintSum() {
    if (!selected.size) {
      sum.innerHTML = `<span class="muted small">まだ選んでいません。下から選んでください（あとから追加もできます）</span>`;
      return;
    }
    sum.innerHTML = `<div class="small" style="font-weight:800;margin-bottom:6px">選んだ銘柄 ${selected.size}</div>
      <div class="chips">${[...selected].map((k) => {
        const i = info(k);
        return `<button type="button" class="chip on" data-rm="${esc(k)}" title="外す">${esc(i.mkt === "cc" ? i.code : i.name)}<span class="x">×</span></button>`;
      }).join("")}</div>`;
  }

  function line(key) {
    const i = info(key);
    const quote = market.quote(key);
    const sub = i.mkt === "jp" ? `${esc(i.code)}・${esc(SEG_NAMES[i.seg] || "東証")}${i.sector ? "・" + esc(i.sector) : ""}`
      : i.mkt === "us" ? `${esc(i.code)}・${esc(i.label)}${i.en && i.en !== i.name ? "・" + esc(i.en) : ""}`
      : `${esc(i.code)}${crypto.source(i.code) === "binance" ? "・Binance" : ""}`;
    const px = quote ? price(quote.price, i.ccy) + (i.ccy === "USD" ? "" : "円") : "";
    const avail = i.mkt !== "cc" || crypto.available(i.code);
    return `<li data-key="${esc(key)}" ${avail ? "" : 'aria-disabled="true" style="opacity:.5"'}>
      <input type="checkbox" ${selected.has(key) ? "checked" : ""} ${avail ? "" : "disabled"} aria-label="${esc(i.name)}">
      <div class="nm"><b>${esc(i.name)}</b><span>${sub}</span></div><div class="px num">${px}</div></li>`;
  }

  function paint() {
    paintSum();
    root.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.k === kind));
    inp.placeholder = kind === "jp" ? "コードか名前（例：7203、トヨタ）" : kind === "us" ? "ティッカーか名前（例：AAPL、アップル）" : "銘柄名かシンボル（例：BTC、リップル）";
    if (!q) {
      const keys = popular(kind);
      pop.innerHTML = `<div class="small muted" style="margin:2px 0 6px;font-weight:700">人気の銘柄</div><div class="chips">${keys.map((k) => {
        const i = info(k);
        if (i.mkt === "cc" && !crypto.available(i.code)) return "";
        return `<button type="button" class="chip ${selected.has(k) ? "on" : ""}" data-tg="${esc(k)}">${esc(i.mkt === "jp" ? i.name : i.mkt === "us" ? i.code : i.name)}</button>`;
      }).join("")}</div>`;
      list.innerHTML = kind === "cc"
        ? CRYPTO.filter((c) => crypto.available(c.code)).map((c) => line(c.key)).join("")
        : `<li style="cursor:default;color:var(--ink2);font-size:13px">検索すると、${kind === "jp" ? "東証の全銘柄（ETF・REITを含む）" : "米国の主な株・ETF（約1,800銘柄）"}から選べます</li>`;
    } else {
      pop.innerHTML = "";
      const keys = search(kind, q, 60);
      list.innerHTML = keys.length ? keys.map(line).join("") : `<li style="cursor:default;color:var(--ink2)">見つかりませんでした</li>`;
    }
  }

  root.addEventListener("click", (e) => {
    const rm = e.target.closest("[data-rm]");
    if (rm) { toggle(rm.dataset.rm, false); return; }
    const tg = e.target.closest("[data-tg]");
    if (tg) { toggle(tg.dataset.tg); return; }
    const tab = e.target.closest(".tabs button");
    if (tab) { kind = tab.dataset.k; q = ""; inp.value = ""; paint(); return; }
    const li = e.target.closest("li[data-key]");
    if (li && li.getAttribute("aria-disabled") !== "true") {
      if (e.target.tagName === "INPUT") toggle(li.dataset.key, e.target.checked);
      else toggle(li.dataset.key);
    }
  });
  inp.addEventListener("input", debounce(() => { q = inp.value.trim(); paint(); }, 160));
  const off = market.on("quotes", debounce(() => { if (kind === "cc") paint(); }, 600));
  paint();
  return { destroy() { unsub(); off(); }, paint, setKind(k) { kind = k; paint(); } };
}

