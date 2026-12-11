// The slide format, and checking of anything that comes from outside (AI or a loaded file).
import { PIC_NAMES } from "./pics.js";

export const TYPES = {
  title: "Title", section: "Section", points: "Points", two: "Two columns",
  highlight: "Highlight", steps: "Steps", media: "Photo / video", end: "End",
};
export const PIC_CHOICES = [...PIC_NAMES, "both"];

export const newId = () => "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const str = v => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "").slice(0, 2000);
const list = v => (Array.isArray(v) ? v.map(str).filter(s => s.trim()).slice(0, 12) : []);
const color = v => (v === "orange" ? "orange" : "green");
const MEDIA = /^idb:[\w-]+$/;
export const isMedia = v => typeof v === "string" && MEDIA.test(v);
const pic = v => (PIC_CHOICES.includes(v) || isMedia(v) ? v : "");
const pics = v => (Array.isArray(v) ? v.map(pic).filter(Boolean).slice(0, 4) : []);

function column(raw, fallbackColor) {
  const c = raw && typeof raw === "object" ? raw : {};
  const out = { h: str(c.h), color: c.color ? color(c.color) : fallbackColor };
  if (Array.isArray(c.points)) out.points = list(c.points);
  else Object.assign(out, { text: str(c.text), tag: str(c.tag), pic: pic(c.pic) });
  return out;
}

export function normalizeSlide(raw) {
  if (!raw || typeof raw !== "object" || !Object.hasOwn(TYPES, raw.type)) {
    throw new Error("unknown slide type: " + str(raw && raw.type));
  }
  const s = { type: raw.type, title: str(raw.title), notes: str(raw.notes) };
  if (isMedia(raw.src)) s.src = raw.src;
  switch (raw.type) {
    case "title": Object.assign(s, { subtitle: str(raw.subtitle), footer: str(raw.footer), pics: pics(raw.pics) }); break;
    case "section": Object.assign(s, { subtitle: str(raw.subtitle), color: color(raw.color), pics: pics(raw.pics) }); break;
    case "points": Object.assign(s, { points: list(raw.points), pic: pic(raw.pic) }); break;
    case "two": Object.assign(s, { left: column(raw.left, "green"), right: column(raw.right, "orange") }); break;
    case "highlight": Object.assign(s, { color: color(raw.color), label: str(raw.label), text: str(raw.text), label2: str(raw.label2), chips: list(raw.chips) }); break;
    case "steps": Object.assign(s, {
      steps: (Array.isArray(raw.steps) ? raw.steps : []).slice(0, 6).map(x => ({ h: str(x && x.h), t: str(x && x.t) })),
      note: str(raw.note),
    }); break;
    case "media": Object.assign(s, { tag: str(raw.tag), color: color(raw.color), label: str(raw.label), points: list(raw.points) }); break;
    case "end": Object.assign(s, { subtitle: str(raw.subtitle), pics: pics(raw.pics) }); break;
  }
  return s;
}

export function normalizeDeck(raw) {
  if (!raw || !Array.isArray(raw.slides) || !raw.slides.length) throw new Error("This file has no slides.");
  return {
    id: newId(),
    lang: raw.lang === "es" ? "es" : "en",
    title: str(raw.title) || "Presentation",
    slides: raw.slides.slice(0, 80).map(normalizeSlide),
  };
}

/* ---- changing a slide's type ---- */

// Every word on a slide, apart from its title and speaker notes.
const slideWords = s => [
  s.subtitle, s.footer, s.label, s.text, s.label2, s.tag, s.note,
  ...(s.points || []), ...(s.chips || []),
  ...(s.steps || []).flatMap(x => [x.h, x.t]),
  ...[s.left, s.right].flatMap(c => (c ? [c.h, c.text, c.tag, ...(c.points || [])] : [])),
].filter(w => w && w.trim());

const slidePhotos = s => [s.src, s.pic, ...(s.pics || []), s.left?.pic, s.right?.pic].filter(isMedia);

// The words that make up the body of a slide, as one list.
function mainItems(s) {
  const items = {
    points: () => s.points,
    media: () => s.points,
    highlight: () => [s.text, ...(s.chips || [])],
    steps: () => (s.steps || []).map(x => [x.h, x.t].filter(Boolean).join(": ")),
    two: () => [s.left, s.right].flatMap(c => c.points || [c.text]),
  }[s.type]?.() || [s.subtitle];
  return items.filter(w => w && w.trim());
}

// Would the audience see something unfinished? A [blank] left from a template, or an empty video box.
const BLANK = /\[[^[\]]+\]/;
export const isUnfinished = s =>
  [s.title || "", ...slideWords(s)].some(w => BLANK.test(w)) || (s.type === "media" && !s.src);

export function convertSlide(old, type, lang) {
  const next = { ...blankSlide(type, lang), title: old.title, notes: old.notes };
  for (const k of ["subtitle", "footer", "color", "label", "label2", "tag", "note", "pic", "pics"]) {
    if (old[k] && k in next) next[k] = old[k];
  }
  const [photo] = slidePhotos(old);
  if (photo) next.src = photo;

  const items = mainItems(old);
  if (!items.length) return next;
  if ("points" in next) next.points = items;
  else if ("chips" in next) [next.text, ...next.chips] = items;
  else if ("steps" in next) next.steps = items.slice(0, 6).map(t => ({ h: "", t }));
  else if (type === "two") {
    const half = Math.ceil(items.length / 2);
    next.left.points = items.slice(0, half);
    next.right.points = items.slice(half);
  } else if (items.length === 1) next.subtitle = items[0];
  return next;
}

// What the person added to `old` that `next` has no place for.
export function leftOut(old, next, lang) {
  const kept = slideWords(next);
  const standard = slideWords(blankSlide(old.type, lang)); // not worth a warning
  const words = slideWords(old).filter(w => !standard.includes(w) && !kept.some(k => k.includes(w)));
  const photos = slidePhotos(next);
  if (slidePhotos(old).some(p => !photos.includes(p))) words.push("A photo or video");
  return words;
}

export function blankSlide(type, lang = "en") {
  const es = lang === "es";
  const t = (en, sp) => (es ? sp : en);
  const base = {
    title: { title: t("My presentation", "Mi presentación"), subtitle: t("Subtitle", "Subtítulo"), footer: "", pics: ["zig", "cups"] },
    section: { title: t("New section", "Nueva sección"), subtitle: "", color: "green", pics: [] },
    points: { title: t("Points", "Puntos"), points: [t("First point", "Primer punto")], pic: "" },
    two: { title: t("Two ideas", "Dos ideas"), left: { h: t("One", "Uno"), points: [] }, right: { h: t("Two", "Dos"), points: [] } },
    highlight: { title: t("Aims", "Objetivos"), color: "green", label: t("Direct aim", "Objetivo directo"), text: "", label2: t("Indirect aims", "Objetivos indirectos"), chips: [] },
    steps: { title: t("How I present it", "Cómo lo presento"), steps: [{ h: t("Step 1", "Paso 1"), t: "" }], note: "" },
    media: { title: t("Watch", "Mira"), tag: "", color: "green", label: "", points: [] },
    end: { title: t("Thank you", "Gracias"), subtitle: t("Questions?", "¿Preguntas?"), pics: ["zig", "cups"] },
  }[type];
  return normalizeSlide({ type, notes: "", ...base });
}
