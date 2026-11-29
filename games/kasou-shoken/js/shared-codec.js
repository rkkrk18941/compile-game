const ID = /^[a-f0-9]{24}$/;
const KEY = /^[A-Za-z0-9_-]{43}$/;

export function validShareId(id) { return typeof id === "string" && ID.test(id); }
export function validShareKey(key) { return typeof key === "string" && KEY.test(key); }

function encode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decode(encoded) {
  return Uint8Array.from(atob(encoded.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
}

const encoder = new TextEncoder();

function algorithm(id, iv) {
  return { name: "AES-GCM", iv, additionalData: encoder.encode("kasou-shoken/share/v1/" + id) };
}

function importKey(id, key, usage) {
  if (!validShareId(id) || !validShareKey(key)) throw new Error("共有リンクの形式が正しくありません");
  return crypto.subtle.importKey("raw", decode(key), "AES-GCM", false, [usage]);
}

export function sharedThread(snapshot) {
  const t = snapshot?.threads?.[0];
  if (snapshot?.app !== "kasou-shoken" || snapshot.v !== 1 || snapshot.threads?.length !== 1
    || !Number.isFinite(Date.parse(snapshot.exportedAt)) || !t
    || typeof t.id !== "string" || typeof t.name !== "string"
    || !Number.isFinite(t.cash) || !Number.isFinite(t.initialCash) || !Number.isFinite(t.realized)
    || !Number.isFinite(t.createdAt) || !t.pos || typeof t.pos !== "object" || Array.isArray(t.pos)
    || ![t.watch, t.deposits, t.orders, t.fills].every(Array.isArray)) {
    throw new Error("共有スレッドのデータを確認できません");
  }
  return t;
}

export async function sealShared(id, key, snapshot) {
  sharedThread(snapshot);
  const secret = await importKey(id, key, "encrypt");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(algorithm(id, iv), secret, encoder.encode(JSON.stringify(snapshot)));
  return { v: 1, iv: encode(iv), data: encode(new Uint8Array(encrypted)) };
}

export async function openShared(id, key, envelope) {
  if (envelope?.v !== 1 || typeof envelope.iv !== "string" || typeof envelope.data !== "string") {
    throw new Error("共有データの形式が正しくありません");
  }
  const iv = decode(envelope.iv);
  if (iv.length !== 12) throw new Error("共有データの形式が正しくありません");
  const secret = await importKey(id, key, "decrypt");
  const plaintext = await crypto.subtle.decrypt(algorithm(id, iv), secret, decode(envelope.data));
  const snapshot = JSON.parse(new TextDecoder().decode(plaintext));
  sharedThread(snapshot);
  return snapshot;
}
