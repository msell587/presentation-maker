// Draws one slide on a fixed 1600x900 canvas, then scales it to whatever box it sits in.
import { h } from "./dom.js";
import { picNames, picSVG } from "./pics.js";
import { isMedia } from "./deck.js";
import { resolveMedia } from "./store.js";

function mediaBox(src, cls, live) {
  const box = h("div", { class: "media " + cls });
  resolveMedia(src).then(m => {
    if (!m) return box.append(h("span", { class: "missing" }, "Photo or video not found in this browser"));
    if (!m.video) return box.append(h("img", { src: m.url, alt: "" }));
    const video = h("video", { src: live ? m.url : m.url + "#t=0.5", playsinline: true, preload: live ? "auto" : "metadata" });
    video.muted = true;
    box.append(video);
    if (!live) return;
    const badge = h("span", { class: "sound" });
    const label = () => { badge.textContent = video.paused ? "▶ Tap to play" : video.muted ? "🔇 Tap for sound" : "🔊"; };
    for (const e of ["play", "pause", "volumechange", "ended"]) video.addEventListener(e, label);
    box.append(badge);
    label();
    video.play().catch(label);
  }).catch(() => box.append(h("span", { class: "missing" }, "Could not open this file")));
  return box;
}

// A drawing name, or a photo/video the user added.
function picture(value, cls, live) {
  if (isMedia(value)) return [mediaBox(value, "photo " + cls, live)];
  return picNames(value).map(name => {
    const el = h("div", { class: "drawing " + cls });
    el.innerHTML = picSVG(name); // built-in markup only
    return el;
  });
}

const bullets = points => h("ul", {}, (points || []).map(p => h("li", {}, p)));

const LAYOUTS = {
  title: (s, live) => [
    h("div", { class: "pics" }, s.src ? picture(s.src, "", live) : (s.pics || []).flatMap(p => picture(p, "", live))),
    h("h1", {}, s.title),
    h("p", { class: "subtitle" }, s.subtitle),
    h("p", { class: "footer" }, s.footer),
  ],
  section: (s, live) => LAYOUTS.title({ ...s, footer: "" }, live),
  end: (s, live) => LAYOUTS.title({ ...s, footer: "" }, live),
  points: (s, live) => [
    h("h2", {}, s.title),
    h("div", { class: "body row" },
      h("div", { class: "grow" }, bullets(s.points)),
      s.src || s.pic ? h("div", { class: "side" }, picture(s.src || s.pic, "", live)) : null),
  ],
  two: (s, live) => [
    h("h2", {}, s.title),
    h("div", { class: "body row" },
      [s.left, s.right].map((c = {}) => h("div", { class: "col c-" + (c.color || "green") },
        h("h3", {}, c.h),
        c.tag ? h("span", { class: "tag" }, c.tag) : null,
        c.pic ? picture(c.pic, "", live) : null,
        c.text ? h("p", {}, c.text) : null,
        c.points ? bullets(c.points) : null)),
      s.src ? h("div", { class: "side" }, picture(s.src, "", live)) : null),
  ],
  highlight: (s, live) => [
    h("h2", {}, s.title),
    h("div", { class: "body row" },
      h("div", { class: "grow" },
        h("p", { class: "label" }, s.label),
        h("p", { class: "big" }, s.text),
        h("p", { class: "label" }, s.label2),
        h("div", { class: "chips" }, (s.chips || []).map(c => h("span", {}, c)))),
      s.src ? h("div", { class: "side" }, picture(s.src, "", live)) : null),
  ],
  steps: (s, live) => [
    h("h2", {}, s.title),
    h("div", { class: "body row" },
      h("ol", { class: "steps grow" }, (s.steps || []).map((step, i) =>
        h("li", {}, h("b", {}, String(i + 1)), h("h3", {}, step.h), h("p", {}, step.t)))),
      s.src ? h("div", { class: "side" }, picture(s.src, "", live)) : null),
    h("p", { class: "note" }, s.note),
  ],
  media: (s, live) => [
    h("h2", {}, s.title),
    h("div", { class: "body row" },
      s.src ? mediaBox(s.src, "main", live) : h("div", { class: "media main empty" }, "Add a photo or video"),
      h("div", { class: "panel" },
        s.tag ? h("span", { class: "tag" }, s.tag) : null,
        s.label ? h("p", { class: "label" }, s.label) : null,
        bullets(s.points))),
  ],
};

// live = true only while presenting (videos play).
export function renderSlide(slide, { live = false } = {}) {
  return h("div", { class: `slide s-${slide.type} c-${slide.color || "green"}` },
    h("div", { class: "card" }, (LAYOUTS[slide.type] || LAYOUTS.points)(slide, live)));
}

// Shrink the text a little when a slide has a lot on it.
function fit(slide) {
  const card = slide.firstElementChild;
  let k = 1;
  slide.style.setProperty("--k", k);
  while (k > 0.68 && (card.scrollHeight > card.clientHeight + 1 || card.scrollWidth > card.clientWidth + 1)) {
    k -= 0.04;
    slide.style.setProperty("--k", k.toFixed(2));
  }
}

const observer = new ResizeObserver(entries => {
  for (const { target } of entries) {
    const slide = target.firstElementChild;
    if (slide && target.clientWidth) slide.style.transform = `scale(${target.clientWidth / 1600})`;
  }
});

// Put a slide into a 16:9 box.
export function mount(box, slide, options) {
  const el = renderSlide(slide, options);
  box.replaceChildren(el);
  fit(el);
  if (box.clientWidth) el.style.transform = `scale(${box.clientWidth / 1600})`;
  observer.observe(box);
  return el;
}
export function thumbnail(slide, cls = "thumb") {
  const box = h("div", { class: "stage " + cls });
  queueMicrotask(() => mount(box, slide));
  return box;
}
