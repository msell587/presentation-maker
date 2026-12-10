// Saves the app on this device and says when it is safe to go without internet.
import { h } from "./dom.js";

const supported = "serviceWorker" in navigator && "caches" in window;
let failed = false;

if (supported) {
  navigator.serviceWorker.register("sw.js").then(registration => {
    const worker = registration.installing;
    worker?.addEventListener("statechange", () => {
      if (worker.state === "redundant" && !registration.active) failed = true;
    });
  }).catch(() => { failed = true; });
  navigator.storage?.persist?.().catch(() => {});
}

const ready = async () => {
  return Boolean(await caches.match("js/app.js")); // all files are saved together
};

export function offlineStatus() {
  const line = h("p", { class: "offline", role: "status" });
  if (!supported) {
    line.textContent = "This browser needs internet to open the app.";
    return line;
  }
  let timer;
  const check = async () => {
    if (await ready()) {
      line.textContent = "✓ Ready to use without internet";
      line.classList.add("ok");
      return;
    }
    line.textContent = failed
      ? "Could not save for offline use. Reload the page while you have internet."
      : "Saving for offline use… keep this page open.";
    // Stop checking once the screen has been replaced.
    timer = setTimeout(() => { if (line.isConnected) check(); }, 1000);
  };
  check().catch(() => { clearTimeout(timer); line.textContent = ""; });
  return line;
}
