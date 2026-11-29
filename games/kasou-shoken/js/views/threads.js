// スレッド一覧・新しいスレッド
import { $, esc, n, yen, signed, pct, cls, jdate, parseNum, price } from "../util.js";
import { info, INDICES } from "../catalog.js";
import { market } from "../market.js";
import { store } from "../store.js";
import { sharedAccounts } from "../shared.js";
import { valuation } from "../engine.js";
import { ICON, go, sheet, closeSheet, confirmSheet, toast, digitsFor } from "../ui.js";
import { picker } from "./picker.js";

const STRIP = ["ix:N225", "ix:DJI", "fx:USDJPY", "cc:BTC", "cc:ETH", "ix:SPX", "ix:IXIC"];

export function marketStrip(keys = STRIP, href = (k) => null) {
  return keys.map((k) => {
    const i = info(k);
    const q = market.quote(k);
    const name = i.short || (i.mkt === "cc" ? i.code + "/円" : i.name);
    const h = href(k);
    const inner = `<div class="k">${esc(name)}</div><div class="v ${cls(q?.change)}" data-px="${esc(k)}">${q ? price(q.price, i.ccy === "USD" && i.mkt !== "ix" ? "USD" : "JPY") : "—"}</div>
      <div class="c ${cls(q?.change)}">${q && q.change != null ? `${signed(q.change, digitsFor(q.price, "JPY"))}（${pct(q.changePct)}）` : "&nbsp;"}</div>`;
    return h ? `<a href="${h}">${inner}</a>` : `<a role="presentation">${inner}</a>`;
  }).join("");
}

export function threadList({ root }) {
  let unsub = () => {};
  let subscribed = "";
  function watchPositions() {
    const threads = [...store.threads(), ...sharedAccounts().map((item) => item.thread)];
    const keys = [...new Set(threads.flatMap((thread) => Object.keys(thread.pos)).concat(STRIP))].sort();
    if (keys.join(",") === subscribed) return;
    subscribed = keys.join(",");
    unsub();
    unsub = market.subscribe(keys);
  }
  function card(t, shareId = "") {
    const v = valuation(t);
    const href = shareId ? `#/shared/${shareId}` : `#/t/${t.id}`;
    const color = shareId ? "#0b3d91" : t.color;
    return `<a class="tcard" href="${href}" style="--tc:${color}">
      <div class="tcard-b">
        <div class="tcard-top"><b>${esc(t.name)}</b>
          ${shareId ? '<span class="small muted">共有・閲覧専用</span>' : `<button class="iconbtn menu" type="button" data-menu="${t.id}" aria-label="${esc(t.name)}のメニュー">${ICON.dots}</button>`}</div>
        <div class="muted small" style="font-weight:700">総資産</div>
        <div class="tot">${n(v.total)}<small>円</small></div>
        <div class="${cls(v.pnl)}" style="font-weight:800;font-size:14px">${signed(v.pnl)}円（${pct(v.pnlPct)}）</div>
        <div class="meta"><span>初期資金 ${n(t.initialCash)}円</span><span>銘柄 ${t.watch.length}</span><span>保有 ${Object.keys(t.pos).length}</span><span>${jdate(t.createdAt)} 作成</span></div>
      </div></a>`;
  }
  function cards() {
    return store.threads().map((t) => card(t)).concat(sharedAccounts().map((item) => card(item.thread, item.id))).join("")
      || '<div class="card"><div class="empty">まだスレッドがありません。<br>「新しいスレッドを作る」から始めましょう。</div></div>';
  }
  function paint() {
    watchPositions();
    root.innerHTML = `
      <section class="hero">
        <h1>スレッド</h1>
        <p>スレッドごとに「初期資金」と「取引する銘柄」を決めて、本物の値段・値動きで株と仮想通貨を売買できます。お金と注文は仮想です。</p>
        <a class="btn org" href="#/new">${ICON.plus}新しいスレッドを作る</a>
        <svg class="deco" viewBox="0 0 200 120" aria-hidden="true"><g fill="#fff"><rect x="10" y="60" width="16" height="40"/><rect x="40" y="40" width="16" height="50"/><rect x="70" y="50" width="16" height="30"/><rect x="100" y="25" width="16" height="45"/><rect x="130" y="15" width="16" height="40"/><rect x="160" y="5" width="16" height="35"/></g></svg>
      </section>
      <div class="strip" id="strip">${marketStrip()}</div>
      <div id="tl">${cards()}</div>
      <div class="foot">これは仮想売買のアプリです。実際の注文は出ず、お金も動きません。株価はYahoo!ファイナンスの値（日本株・米国株とも約20分遅れ）、仮想通貨はbitbank・Binanceの公開データです。自分のスレッドはこの端末のブラウザに保存されます。<br><a href="#/about">データの出どころ・注意</a>　<a href="../">ゲームの棚にもどる</a></div>`;
  }
  return {
    title: "スレッド一覧",
    render() {
      paint();
      root.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-menu]");
        if (!b) return;
        e.preventDefault();
        threadMenu(store.thread(b.dataset.menu), paint);
      });
    },
    update() {
      $("#strip", root).innerHTML = marketStrip();
      $("#tl", root).innerHTML = cards();
    },
    refresh() { paint(); },
    destroy() { unsub(); },
  };
}

export function threadMenu(t, after) {
  if (!t) return;
  sheet(t.name, `<div class="btns" style="flex-direction:column">
      <a class="btn" href="#/t/${t.id}">開く</a>
      <button class="btn" type="button" data-a="rename">名前を変える</button>
      <button class="btn" type="button" data-a="copy">同じ条件で新しく作る（初期資金・銘柄）</button>
      <button class="btn danger" type="button" data-a="del">このスレッドを消す</button></div>`, (el, close) => {
    el.addEventListener("click", async (e) => {
      const a = e.target.closest("[data-a]")?.dataset.a;
      if (!a) return;
      if (a === "rename") {
        close();
        renameSheet(t, after);
      } else if (a === "copy") {
        close();
        const c = store.create({ name: t.name + "（2）", cash: t.initialCash, watch: t.watch });
        toast("新しいスレッドを作りました");
        go(`/t/${c.id}`);
      } else if (a === "del") {
        close();
        if (await confirmSheet("スレッドを消す", `「${esc(t.name)}」を消します。注文や保有銘柄の記録もすべて消え、元に戻せません。`, "消す", true)) {
          store.remove(t.id);
          toast("消しました");
          if (location.hash.startsWith(`#/t/${t.id}`)) go("/"); else after?.();
        }
      }
    });
  });
}

export function renameSheet(t, after) {
  sheet("名前を変える", `<input class="inp" id="rn" value="${esc(t.name)}" maxlength="40"><div class="btns" style="margin-top:12px"><button class="btn pri" type="button" id="rn-ok">変える</button></div>`, (el, close) => {
    const inp = el.querySelector("#rn");
    inp.select();
    const ok = () => {
      const v = inp.value.trim();
      if (!v) return;
      t.name = v;
      store.save();
      close();
      after?.();
    };
    el.querySelector("#rn-ok").onclick = ok;
    inp.onkeydown = (e) => { if (e.key === "Enter") ok(); };
  });
}

const CASH = [100000, 500000, 1000000, 3000000, 5000000, 10000000, 100000000];

export function createThread({ root }) {
  const selected = new Set(["cc:BTC", "cc:ETH", "jp:7203", "us:NVDA"]);
  let cash = 1000000;
  let pk = null;
  return {
    title: "新しいスレッド",
    render() {
      document.body.classList.add("has-bar");
      const num = store.threads().length + 1;
      root.innerHTML = `
        <h1 class="page-t">新しいスレッド</h1>
        <div class="card">
          <div class="sec-h">1. スレッドの名前</div>
          <div class="field"><input class="inp" id="nm" value="スレッド${num}" maxlength="40" aria-label="スレッドの名前"></div>
          <div class="sec-h">2. 初期資金（仮想のお金）</div>
          <div class="field">
            <div class="chips" id="cash">${CASH.map((c) => `<button type="button" class="chip" data-c="${c}">${c >= 1e8 ? n(c / 1e8) + "億円" : n(c / 1e4) + "万円"}</button>`).join("")}</div>
            <div style="display:flex;align-items:center;gap:8px;margin-top:10px">
              <input class="inp num" id="cash-in" inputmode="numeric" aria-label="初期資金（円）" style="max-width:220px"><span class="muted">円</span></div>
            <div class="small muted" style="margin-top:4px">1万円〜100億円。あとから「入出金」で増やしたり減らしたりもできます</div>
          </div>
          <div class="sec-h">3. 取引する銘柄</div>
          <div id="pk"></div>
        </div>
        <div class="bar" style="bottom:0"><div class="bar-in"><a class="btn" href="#/" style="flex:1">やめる</a><button class="btn org" type="button" id="go" style="flex:2.2;white-space:nowrap">このスレッドで始める</button></div></div>`;
      const ci = $("#cash-in", root);
      const paintCash = () => {
        root.querySelectorAll("[data-c]").forEach((b) => b.classList.toggle("on", +b.dataset.c === cash));
        if (document.activeElement !== ci) ci.value = n(cash);
      };
      paintCash();
      $("#cash", root).onclick = (e) => { const b = e.target.closest("[data-c]"); if (b) { cash = +b.dataset.c; paintCash(); } };
      ci.oninput = () => { const v = parseNum(ci.value); if (v > 0) { cash = Math.round(v); paintCash(); } };
      ci.onblur = () => paintCash();
      pk = picker($("#pk", root), { selected });
      $("#go", root).onclick = () => {
        const name = $("#nm", root).value.trim() || `スレッド${num}`;
        if (!(cash >= 10000 && cash <= 1e10)) { toast("初期資金は1万円〜100億円にしてください", "warn"); return; }
        const t = store.create({ name, cash, watch: [...selected] });
        toast("スレッドを作りました");
        go(`/t/${t.id}`);
      };
    },
    destroy() { pk?.destroy(); document.body.classList.remove("has-bar"); },
  };
}
