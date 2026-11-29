// 画面の骨組み：ヘッダー・タブ・行き先（#/...）・お知らせ・下から出る画面
import { $, esc, price, signed, pct, cls, jtime, n } from "./util.js";
import { info } from "./catalog.js";
import { market } from "./market.js";
import { store } from "./store.js";

export const ICON = {
  logo: `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3v14M10 5v12M16 2v12" stroke="#8a94a3" stroke-width="1.3"/><rect x="2.4" y="8" width="3.2" height="6" rx=".7" fill="#d7261e"/><rect x="8.4" y="7" width="3.2" height="7" rx=".7" fill="#1556b8"/><rect x="14.4" y="4" width="3.2" height="7" rx=".7" fill="#d7261e"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-6h4v6"/></svg>`,
  market: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20h18"/><path d="m4 15 5-5 4 3 7-7"/><path d="M15 6h5v5"/></svg>`,
  trade: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4v14"/><path d="m3 14 4 4 4-4"/><path d="M17 20V6"/><path d="m13 10 4-4 4 4"/></svg>`,
  account: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M8 6V4h8v2"/><path d="M3 12h18"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  down: `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  chev: `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  dots: `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="4" cy="10" r="1.8" fill="currentColor"/><circle cx="10" cy="10" r="1.8" fill="currentColor"/><circle cx="16" cy="10" r="1.8" fill="currentColor"/></svg>`,
  close: `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 4l10 10M14 4 4 14" stroke="currentColor" stroke-width="2"/></svg>`,
  plus: `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="2.2"/></svg>`,
};

const TABS = [
  ["home", "ホーム", ""], ["market", "マーケット", "/market"], ["trade", "取引", "/trade"],
  ["account", "口座管理", "/account"], ["menu", "メニュー", "/menu"],
];

export function go(path) {
  if (location.hash === "#" + path) route();
  else location.hash = path;
}

let current = null;
const routes = [];
export function addRoute(re, view, opts = {}) { routes.push({ re, view, ...opts }); }

export function route() {
  const h = decodeURI(location.hash.replace(/^#/, "")) || "/";
  for (const r of routes) {
    const m = h.match(r.re);
    if (!m) continue;
    const params = m.groups || {};
    let thread = null;
    if (params.id) {
      thread = store.thread(params.id);
      if (!thread) { go("/"); return; }
    }
    if (current?.destroy) { try { current.destroy(); } catch (e) { console.error(e); } }
    closeSheet();
    layout(thread, r.tab, r.back);
    const root = $("#view");
    root.innerHTML = "";
    window.scrollTo(0, 0);
    current = r.view({ thread, params, root });
    current?.render?.(root);
    document.title = (current?.title ? current.title + " | " : "") + "カソウ証券（仮想売買）";
    return;
  }
  go("/");
}

function layout(thread, tab, back) {
  const hdr = $("#hdr-right");
  const base = thread ? `#/t/${thread.id}` : "";
  if (thread) {
    hdr.innerHTML = `<button class="hdr-thread" id="thread-switch" type="button" aria-label="スレッドを切り替える"><span>${esc(thread.name)}</span>${ICON.down}</button>`;
    $("#thread-switch").onclick = () => switcher(thread);
  } else {
    hdr.innerHTML = back ? `<a class="hdr-back" href="${back}">‹ スレッド一覧</a>` : "";
  }
  const navHtml = (cls) => TABS.map(([k, label, p]) =>
    `<a href="${base}${p}" class="${k === tab ? "on" : ""}" ${k === tab ? 'aria-current="page"' : ""}>${cls === "b" ? ICON[k] : ""}<span>${label}</span></a>`).join("");
  $("#gnav").classList.toggle("hidden", !thread);
  $("#bnav").classList.toggle("hidden", !thread);
  if (thread) {
    $("#gnav .gnav-in").innerHTML = navHtml("g");
    $("#bnav").innerHTML = navHtml("b");
  }
  document.body.classList.toggle("has-bnav", !!thread);
  document.body.classList.remove("has-bar");
}

function switcher(thread) {
  const items = store.threads().map((t) => `<li><a class="row" href="#/t/${t.id}" style="--tc:${t.color}">
      <span class="dot ${t.id === thread.id ? "on" : ""}"></span><div class="nm"><b>${esc(t.name)}</b><span>初期資金 ${n(t.initialCash)}円</span></div>${ICON.chev}</a></li>`).join("");
  sheet("スレッドを切り替える", `<ul class="rows">${items}</ul>
    <div class="btns" style="margin-top:12px"><a class="btn" href="#/">スレッド一覧</a><a class="btn pri" href="#/new">${ICON.plus}新しいスレッド</a></div>`);
}

// ---------------------------------------------------------------- 更新（値段が動いたら）
let pending = new Set(), scheduled = false, lastRun = 0;
export function liveUpdate(keys) {
  for (const k of keys) pending.add(k);
  if (scheduled) return;
  scheduled = true;
  const wait = Math.max(0, 300 - (Date.now() - lastRun));
  setTimeout(() => requestAnimationFrame(() => {
    scheduled = false;
    lastRun = Date.now();
    const ks = [...pending];
    pending = new Set();
    try { current?.update?.(ks); } catch (e) { console.error(e); }
  }), wait);
}
export function rerender() {
  if (current?.refresh) current.refresh();
  else route();
}
/** 注文の約定などのあと、いまの画面を描き直す（入力中の注文画面などはそのまま） */
export function softRefresh() {
  try { current?.refresh?.(); } catch (e) { console.error(e); }
}

// ---------------------------------------------------------------- お知らせ・シート
let toastTimer = null;
export function toast(msg, kind = "") {
  document.querySelector(".toast")?.remove();
  const d = document.createElement("div");
  d.className = "toast " + kind;
  d.setAttribute("role", "status");
  d.textContent = msg;
  document.body.appendChild(d);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => d.remove(), kind === "fill" ? 5000 : 3200);
}

let sheetEl = null;
export function sheet(title, html, mount) {
  closeSheet();
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-h">${esc(title)}<button class="iconbtn" type="button" data-close aria-label="閉じる">${ICON.close}</button></div>
    <div class="sheet-b">${html}</div></div>`;
  bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest("[data-close]")) closeSheet(); });
  document.body.appendChild(bg);
  sheetEl = bg;
  const onKey = (e) => { if (e.key === "Escape") closeSheet(); };
  document.addEventListener("keydown", onKey);
  bg._off = () => document.removeEventListener("keydown", onKey);
  mount?.(bg.querySelector(".sheet-b"), closeSheet);
  bg.querySelector(".sheet-b a, .sheet-b button, .sheet-b input")?.focus?.({ preventScroll: true });
  return closeSheet;
}
export function closeSheet() {
  if (sheetEl) { sheetEl._off?.(); sheetEl.remove(); sheetEl = null; }
}

export function confirmSheet(title, body, okLabel = "OK", danger = false) {
  return new Promise((resolve) => {
    let done = false;
    sheet(title, `<p style="margin:0 0 14px">${body}</p><div class="btns"><button class="btn" data-no type="button">やめる</button>
      <button class="btn ${danger ? "danger" : "pri"}" data-yes type="button">${esc(okLabel)}</button></div>`, (el, close) => {
      el.querySelector("[data-yes]").onclick = () => { done = true; close(); resolve(true); };
      el.querySelector("[data-no]").onclick = () => { close(); resolve(false); };
    });
    const obs = new MutationObserver(() => { if (!document.body.contains(sheetEl) && !done) { obs.disconnect(); resolve(false); } });
    obs.observe(document.body, { childList: true });
  });
}

// ---------------------------------------------------------------- 値段の表し方
export function priceOf(key) {
  const q = market.quote(key);
  const i = info(key);
  return { q, i };
}

/** 一覧の右側：現在値と前日比 */
export function pxCell(key) {
  const q = market.quote(key);
  if (!q) return `<b class="muted">—</b><span class="muted">取得中</span>`;
  const i = info(key);
  const c = cls(q.change);
  return `<b class="${c}" data-px="${esc(key)}">${price(q.price, i.ccy)}</b><span class="${c}">${signed(q.change, digitsFor(q.price, i.ccy))}（${pct(q.changePct)}）</span>`;
}

export function digitsFor(p, ccy) {
  const a = Math.abs(p || 0);
  if (ccy === "USD") return a >= 1 ? 2 : 4;
  if (a >= 10000) return 0;
  if (a >= 100) return Number.isInteger(Math.round((p || 0) * 10) / 10) ? 0 : 1;
  if (a >= 1) return 2;
  return a >= 0.01 ? 4 : 6;
}

/** 値段の時刻と遅れ */
export function whenBadge(key, q) {
  const [m] = key.split(":");
  if (!q) return "";
  if (m === "cc") return `<span class="badge live">リアルタイム</span><span>${jtime(q.time)}</span>`;
  if (m === "fx") return `<span>${jtime(q.time)}</span>`;
  const d = q.delay ?? 20;
  // 取引時間中なのにフィードの更新が止まっているときは、そう書く
  const fi = market.feedInfo(m === "ix" ? "jp" : m);
  const st = market.status(key);
  const late = st.open && fi?.updatedAt && Date.now() - fi.updatedAt > 40 * 60e3
    ? `<span class="badge" style="background:#fdeceb;color:#a3231c;border-color:#f5c4c1">更新が遅れています（${jtime(fi.updatedAt)}）</span>` : "";
  return `<span class="badge delay">約${d || 20}分遅れ</span><span>${jtime(q.time)} 時点</span>${late}`;
}

export function flash(el, dir) {
  if (!el || !dir) return;
  el.classList.remove("flash-up", "flash-down");
  void el.offsetWidth;
  el.classList.add(dir > 0 ? "flash-up" : "flash-down");
}

export function keyHref(thread, key) { return `#/t/${thread.id}/s/${encodeURIComponent(key)}`; }

export function marketLabel(i) {
  if (i.mkt === "jp") return `${esc(i.code)} ${esc(i.label)}`;
  if (i.mkt === "us") return `${esc(i.code)} ${esc(i.label)}`;
  if (i.mkt === "cc") return `${esc(i.code)}/JPY 仮想通貨`;
  return esc(i.label);
}
