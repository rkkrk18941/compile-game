// はじまり：行き先の登録、値段の取得開始、注文の判定
import { addRoute, route, liveUpdate, toast } from "./ui.js";
import { market } from "./market.js";
import { store } from "./store.js";
import { startShared } from "./shared.js";
import { processAll } from "./engine.js";
import { loadJpNames, loadUsNames } from "./catalog.js";
import { feed } from "./feed.js";
import { threadList, createThread } from "./views/threads.js?v=20261129f";
import { threadHome, watchList, addInstruments, tradeTop } from "./views/home.js";
import { detail } from "./views/detail.js";
import { orderView } from "./views/order.js";
import { account } from "./views/account.js";
import { menu, about } from "./views/menu.js";
import { sharedDetail, sharedJoin } from "./views/shared.js";
import * as ui from "./ui.js";

addRoute(/^\/$/, threadList);
addRoute(/^\/new$/, createThread, { back: "#/" });
addRoute(/^\/share\/(?<shareId>[^/]+)\/(?<secret>[^/]+)$/, sharedJoin, { back: "#/" });
addRoute(/^\/shared\/(?<shareId>[a-f0-9]{24})$/, sharedDetail, { back: "#/" });
addRoute(/^\/about$/, about, { back: "#/" });
addRoute(/^\/t\/(?<id>[^/]+)$/, threadHome, { tab: "home" });
addRoute(/^\/t\/(?<id>[^/]+)\/market$/, watchList, { tab: "market" });
addRoute(/^\/t\/(?<id>[^/]+)\/add$/, addInstruments, { tab: "market" });
addRoute(/^\/t\/(?<id>[^/]+)\/trade$/, tradeTop, { tab: "trade" });
addRoute(/^\/t\/(?<id>[^/]+)\/s\/(?<key>[^/]+)$/, detail, { tab: "market" });
addRoute(/^\/t\/(?<id>[^/]+)\/order\/(?<key>[^/]+)\/(?<side>buy|sell)$/, orderView, { tab: "trade" });
addRoute(/^\/t\/(?<id>[^/]+)\/account(?:\/(?<tab>[a-z]+))?$/, account, { tab: "account" });
addRoute(/^\/t\/(?<id>[^/]+)\/menu$/, menu, { tab: "menu" });

window.addEventListener("hashchange", route);

// ---- 待機中の注文：銘柄の値段を受け取り続け、届いたら判定する
let orderSub = () => {};
let orderKeys = "";
function watchOrders() {
  const keys = [...new Set(store.threads().flatMap((t) => t.orders.filter((o) => o.status === "open").map((o) => o.key)))].sort();
  const k = keys.join(",");
  if (k === orderKeys) return keys;
  orderKeys = k;
  orderSub();
  orderSub = keys.length ? market.subscribe(keys) : () => {};
  return keys;
}

let lastNotice = Math.max(0, ...store.threads().map((t) => t.notices[0]?.t || 0));
function announce() {
  const fresh = [];
  for (const t of store.threads()) {
    for (const x of t.notices) {
      if (x.t <= lastNotice) break;
      if (x.kind === "fill" || x.kind === "warn") fresh.push({ ...x, thread: t });
    }
  }
  lastNotice = Math.max(lastNotice, ...store.threads().map((t) => t.notices[0]?.t || 0));
  if (!fresh.length) return;
  const multi = store.threads().length > 1;
  const top = fresh[0];
  toast(fresh.length > 1 ? `${fresh.length}件の約定・お知らせがあります` : (multi ? `［${top.thread.name}］` : "") + top.text, top.kind);
}

let checking = null;
async function check(keys) {
  if (checking) return checking;
  checking = (async () => {
    try {
      const changed = await processAll(keys);
      if (changed) {
        announce();
        ui.softRefresh();
      }
    } catch (e) { console.warn(e); }
    finally { checking = null; }
  })();
  return checking;
}

let ccTimer = null;
market.on("quotes", (keys) => {
  liveUpdate(keys);
  const open = watchOrders();
  const hit = keys.filter((k) => open.includes(k));
  if (!hit.length) return;
  if (hit.every((k) => k.startsWith("cc:"))) {
    if (!ccTimer) ccTimer = setTimeout(() => { ccTimer = null; check(hit); }, 1500);
  } else check(hit);
});
market.on("meta", () => { liveUpdate(["meta"]); check(); });
store.on("change", (e) => { watchOrders(); if (e.external) ui.softRefresh(); });
store.on("error", (msg) => toast(msg, "warn"));

setInterval(() => { if (!document.hidden) check(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(() => check(), 3000); });

// 動作確認用（コンソールから見られるように）
Promise.all([import("./feed.js"), import("./engine.js")]).then(([{ feed }, engine]) => { window.__kasou = { store, market, feed, engine, check }; });

startShared(ui.softRefresh);
market.start();
watchOrders();
// 日本株の名前と売買単位（同梱の一覧）を読んでから画面を出す。米国株の名前はあとから
const names = loadJpNames((p) => feed.urlAsync(p), () => ui.softRefresh());
Promise.race([names, new Promise((r) => setTimeout(r, 4000))]).then(() => route());
loadUsNames((p) => feed.urlAsync(p)).then(() => ui.softRefresh());
setTimeout(() => check(), 4000);
