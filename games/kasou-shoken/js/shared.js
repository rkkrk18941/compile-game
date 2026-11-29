import { fetchJSON } from "./util.js";
import { openShared, sharedThread, validShareId, validShareKey } from "./shared-codec.js";

const KEY = "kasou-shoken.shared.v1";
const SOURCE = "https://raw.githubusercontent.com/rkkrk18941/compile-game/kasou-shared/snapshots";
const INTERVAL = 60000;
const entries = new Map();
const accounts = new Map();
let onChange = () => {};
let refreshPending = null;

function readEntries() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) {
      for (const item of saved) {
        if (validShareId(item?.id) && validShareKey(item?.key)) entries.set(item.id, item);
      }
    }
  } catch (e) { console.warn("共有スレッドの設定を読めません", e); }
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify([...entries.values()]));
}

function install(entry, snapshot) {
  const previous = accounts.get(entry.id);
  if (previous && Date.parse(previous.exportedAt) >= Date.parse(snapshot.exportedAt)) return false;
  accounts.set(entry.id, { id: entry.id, thread: sharedThread(snapshot), exportedAt: snapshot.exportedAt });
  return true;
}

async function readRemote(entry) {
  const envelope = await fetchJSON(`${SOURCE}/${entry.id}.json?t=${Math.floor(Date.now() / INTERVAL)}`, { timeout: 10000 });
  const snapshot = await openShared(entry.id, entry.key, envelope);
  return { envelope, snapshot };
}

async function loadEntry(entry) {
  if (entry.envelope && !accounts.has(entry.id)) {
    try {
      const snapshot = await openShared(entry.id, entry.key, entry.envelope);
      if (install(entry, snapshot)) onChange();
    } catch { /* 更新時に配信元を確認する */ }
  }
  const { envelope, snapshot } = await readRemote(entry);
  if (install(entry, snapshot)) {
    entry.envelope = envelope;
    onChange();
  }
  if (entry.failed) {
    entry.failed = false;
    onChange();
  }
}

export function refreshShared() {
  if (!refreshPending) {
    refreshPending = (async () => {
      await Promise.all([...entries.values()].map(async (entry) => {
        try {
          await loadEntry(entry);
        } catch {
          if (!entry.failed) {
            entry.failed = true;
            onChange();
          }
        }
      }));
      try { persist(); } catch { /* この画面では取得済みの情報を使う */ }
    })().finally(() => { refreshPending = null; });
  }
  return refreshPending;
}

export function startShared(change) {
  onChange = change;
  readEntries();
  if (entries.size) refreshShared();
  setInterval(() => { if (entries.size && !document.hidden) refreshShared(); }, INTERVAL);
  document.addEventListener("visibilitychange", () => {
    if (entries.size && !document.hidden) refreshShared();
  });
}

export async function joinShared(id, key) {
  if (!validShareId(id) || !validShareKey(key)) throw new Error("共有リンクの形式が正しくありません");
  if (!crypto.subtle) throw new Error("共有リンクはHTTPSで開いてください");
  const entry = { id, key };
  const { envelope, snapshot } = await readRemote(entry);
  const previous = entries.get(id);
  entries.set(id, { ...entry, envelope });
  try {
    persist();
  } catch (error) {
    if (previous) entries.set(id, previous); else entries.delete(id);
    throw error;
  }
  install(entry, snapshot);
}

export function sharedAccounts() { return [...accounts.values()]; }
export function sharedAccount(id) { return accounts.get(id); }
export function sharedUnavailable(id) { return entries.get(id)?.failed === true; }
