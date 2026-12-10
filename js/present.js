// Full-screen presentation: tap right = next, left = back, swipe or arrow keys.
import { h } from "./dom.js";
import { mount } from "./slides.js";

export function present(app, deck, start, exit) {
  const slides = deck.slides;
  let index = Math.min(Math.max(start, 0), slides.length - 1);
  const stage = h("div", { class: "stage" });
  const counter = h("span", { class: "counter" });
  const close = h("button", { type: "button", class: "close", "aria-label": "Stop presenting", onclick: exit }, "✕");
  const hint = h("p", { class: "turn" }, "Turn the phone sideways");
  const root = h("div", { class: "present" }, stage, counter, close, hint);
  app.replaceChildren(root);

  let idle;
  function wake() {
    root.classList.remove("quiet");
    clearTimeout(idle);
    idle = setTimeout(() => root.classList.add("quiet"), 2500);
  }

  function size() {
    const style = getComputedStyle(root);
    const width = root.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const height = root.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    stage.style.width = Math.min(width, height * 16 / 9) + "px";
  }

  function show(i) {
    stage.querySelectorAll("video").forEach(v => v.pause());
    index = Math.min(Math.max(i, 0), slides.length - 1);
    mount(stage, slides[index], { live: true });
    counter.textContent = `${index + 1} / ${slides.length}`;
    history.replaceState(null, "", `#/present/${deck.id}/${index}`);
  }

  function sound(video) {
    if (video.paused) {
      if (video.ended) video.currentTime = 0;
      video.muted = false;
      video.play().catch(() => { video.muted = true; video.play().catch(() => {}); });
    } else {
      video.muted = !video.muted;
    }
  }

  let down = null;
  root.addEventListener("pointerdown", e => {
    wake();
    if (e.button === 0 && !e.target.closest("button")) down = { x: e.clientX, y: e.clientY };
  });
  root.addEventListener("pointercancel", () => { down = null; });
  root.addEventListener("pointermove", e => { if (e.pointerType === "mouse") wake(); });
  root.addEventListener("pointerup", e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) return show(index + (dx < 0 ? 1 : -1));
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return;
    const place = e.clientX / root.clientWidth;
    // The screen edges always turn the page, even where a video reaches them.
    const video = e.target.closest(".media")?.querySelector("video");
    if (video && place > 0.12 && place < 0.88) return sound(video);
    show(index + (place < 0.35 ? -1 : 1));
  });

  const NEXT = ["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"];
  const PREV = ["ArrowLeft", "ArrowUp", "PageUp", "Backspace"];
  function key(e) {
    if (e.target.closest?.("button") && (e.key === "Enter" || e.key === " ")) return;
    const video = stage.querySelector("video");
    if (NEXT.includes(e.key)) show(index + 1);
    else if (PREV.includes(e.key)) show(index - 1);
    else if (e.key === "Home") show(0);
    else if (e.key === "End") show(slides.length - 1);
    else if (e.key === "Escape") exit();
    else if (e.key.toLowerCase() === "m" && video) sound(video);
    else return;
    e.preventDefault();
    wake();
  }

  // Keep the phone from going to sleep while presenting.
  let lock = null, active = true;
  async function keepAwake() {
    if (document.visibilityState !== "visible") return;
    try {
      const got = await navigator.wakeLock?.request("screen");
      if (active) lock = got; else got?.release();
    } catch { /* not supported or low battery */ }
  }

  addEventListener("keydown", key);
  addEventListener("resize", size);
  document.addEventListener("visibilitychange", keepAwake);
  size();
  show(index);
  wake();
  keepAwake();

  return () => {
    active = false;
    clearTimeout(idle);
    stage.querySelectorAll("video").forEach(v => v.pause());
    removeEventListener("keydown", key);
    removeEventListener("resize", size);
    document.removeEventListener("visibilitychange", keepAwake);
    lock?.release().catch(() => {});
  };
}
