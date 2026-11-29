// スレッド（仮想の口座）の保存。データはこの端末のブラウザ（localStorage）に入る
import { Emitter, uid } from "./util.js";

const KEY = "kasou-shoken.v1";
const COLORS = ["#0b3d91", "#c0392b", "#16825d", "#8e44ad", "#d35400", "#1f7a8c", "#7f6a00", "#b03a6b"];

class Store extends Emitter {
  constructor() {
    super();
    this.data = { v: 1, rev: 0, threads: [] };
    this.timer = null;
    this.load();
    window.addEventListener("storage", (e) => {
      if (e.key === KEY) { this.load(); this.emit("change", { external: true }); }
    });
    window.addEventListener("pagehide", () => this.flush());
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && Array.isArray(d.threads)) this.data = d;
      }
    } catch (e) { console.warn("読めないデータ", e); }
    for (const t of this.data.threads) migrate(t);
  }

  save() {
    clearTimeout(this.timer);
    this.dirty = true;
    this.timer = setTimeout(() => this.flush(), 200);
    this.emit("change", {});
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    if (!this.dirty) return;
    this.dirty = false;
    try {
      this.data.rev = (this.data.rev || 0) + 1;
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (e) {
      this.emit("error", "保存できませんでした（ブラウザの保存容量がいっぱいかもしれません）");
    }
  }

  threads() { return this.data.threads; }
  thread(id) { return this.data.threads.find((t) => t.id === id) || null; }

  create({ name, cash, watch }) {
    const t = {
      id: uid(), name: name || "スレッド", createdAt: Date.now(), color: COLORS[this.data.threads.length % COLORS.length],
      initialCash: cash, cash, deposits: [], watch: [...new Set(watch)], pos: {}, orders: [], fills: [],
      realized: 0, hist: [[Date.now(), cash]], notices: [], seq: 0,
    };
    this.data.threads.unshift(t);
    this.save();
    return t;
  }

  remove(id) {
    this.data.threads = this.data.threads.filter((t) => t.id !== id);
    this.save();
  }

  exportJSON() {
    return JSON.stringify({ app: "kasou-shoken", exportedAt: new Date().toISOString(), ...this.data }, null, 1);
  }

  importJSON(text) {
    const d = JSON.parse(text);
    if (!d || !Array.isArray(d.threads)) throw new Error("カソウ証券のデータではありません");
    let added = 0;
    for (const t of d.threads) {
      if (!t.id || !t.name) continue;
      migrate(t);
      const i = this.data.threads.findIndex((x) => x.id === t.id);
      if (i >= 0) this.data.threads[i] = t; else this.data.threads.push(t);
      added++;
    }
    this.save();
    return added;
  }
}

function migrate(t) {
  t.deposits ||= [];
  t.watch ||= [];
  t.pos ||= {};
  t.orders ||= [];
  t.fills ||= [];
  t.hist ||= [];
  t.notices ||= [];
  t.realized ||= 0;
  t.seq ||= t.orders.length;
}

export const store = new Store();
