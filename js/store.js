// Everything stays in this browser: presentations in localStorage, photos and videos in IndexedDB.
import { normalizeDeck, newId } from "./deck.js";

const DECKS = "pm.decks";

export function userDecks() {
  try { return JSON.parse(localStorage.getItem(DECKS)) || {}; } catch { return {}; }
}
export function saveDeck(deck) {
  const all = userDecks();
  all[deck.id] = { ...deck, updated: Date.now() };
  localStorage.setItem(DECKS, JSON.stringify(all));
}
export function deleteDeck(id) {
  const all = userDecks();
  delete all[id];
  localStorage.setItem(DECKS, JSON.stringify(all));
}

export async function getDeck(id) {
  const mine = userDecks()[id];
  return mine ? structuredClone(mine) : null;
}

/* ---- photos and videos ---- */
let dbPromise;
function db() {
  dbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open("pm", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("media");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(req.error); };
  });
  return dbPromise;
}
async function tx(mode, run) {
  const database = await db();
  return new Promise((resolve, reject) => {
    const t = database.transaction("media", mode);
    const req = run(t.objectStore("media"));
    t.oncomplete = () => resolve(req.result);
    t.onerror = t.onabort = () => reject(t.error);
  });
}
const getBlob = id => tx("readonly", s => s.get(id));

export async function putMedia(blob) {
  const id = newId();
  await tx("readwrite", s => s.put(blob, id));
  navigator.storage?.persist?.().catch(() => {});
  return "idb:" + id;
}

const urls = new Map();
// Resolves a slide's src to something a <img> or <video> can show.
export async function resolveMedia(src) {
  if (!urls.has(src)) {
    const blob = await getBlob(src.slice(4));
    if (!blob) return null;
    urls.set(src, { url: URL.createObjectURL(blob), video: blob.type.startsWith("video/") });
  }
  return urls.get(src);
}

const refs = deck => deck.slides.flatMap(s => [
  s.src, s.pic, s.left?.pic, s.right?.pic, ...(s.pics || []),
]).filter(v => typeof v === "string" && v.startsWith("idb:"));

// Remove photos and videos no presentation uses any more.
export async function cleanupMedia() {
  const used = new Set(Object.values(userDecks()).flatMap(refs).map(r => r.slice(4)));
  for (const key of await tx("readonly", s => s.getAllKeys())) {
    if (!used.has(key)) await tx("readwrite", s => s.delete(key));
  }
}

/* ---- backup files ---- */
const toBase64 = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

export async function exportDeck(deck) {
  const media = {};
  for (const ref of new Set(refs(deck))) {
    const blob = await getBlob(ref.slice(4));
    if (blob) media[ref] = { type: blob.type, data: await toBase64(blob) };
  }
  const { id, updated, ...rest } = deck;
  const file = new Blob([JSON.stringify({ ...rest, media }, null, 1)], { type: "application/json" });
  const name = (deck.title || "presentation").normalize("NFD").replace(/[^\w ]+/g, "").trim().replace(/ +/g, "-").toLowerCase() || "presentation";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name + ".backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export async function importDeck(file) {
  let raw;
  try { raw = JSON.parse(await file.text()); } catch { throw new Error("That is not a presentation file."); }
  const deck = normalizeDeck(raw);
  const renamed = new Map();
  for (const [ref, item] of Object.entries(raw.media || {})) {
    if (!/^(image|video)\//.test(item?.type)) continue;
    const binary = atob(item.data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    renamed.set(ref, await putMedia(new Blob([bytes], { type: item.type })));
  }
  const swap = v => renamed.get(v) || v;
  for (const s of deck.slides) {
    if (s.src) s.src = swap(s.src);
    if (s.pic) s.pic = swap(s.pic);
    if (s.pics) s.pics = s.pics.map(swap);
    for (const side of [s.left, s.right]) if (side?.pic) side.pic = swap(side.pic);
  }
  saveDeck(deck);
  return deck;
}
