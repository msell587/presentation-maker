import { h } from "./dom.js";
import { TYPES, PIC_CHOICES, blankSlide, convertSlide, leftOut, newId, isMedia, isUnfinished } from "./deck.js";
import * as store from "./store.js";
import { mount, thumbnail } from "./slides.js";
import { draftDeck, getKey, setKey } from "./ai.js";
import { present } from "./present.js";
import { offlineStatus } from "./offline.js";
import { TEMPLATES, fromTemplate } from "./templates.js";

const app = document.getElementById("app");
let leave = null;       // cleanup of the current screen
let inApp = false;      // has the user navigated inside the app?
let renderCount = 0;
// Undo steps for each presentation, kept until you go back to the home screen.
const undoSteps = new Map();

const go = hash => { location.hash = hash; };
const back = () => (inApp ? history.back() : go("#/"));

function startPresenting(deck, index = 0) {
  // Full screen must be asked for during the tap itself. iPhones don't allow it, which is fine.
  const root = document.documentElement;
  if (matchMedia("(display-mode: browser)").matches) {
    root.requestFullscreen?.({ navigationUI: "hide" })
      .then(() => screen.orientation?.lock?.("landscape")).catch(() => {});
  }
  go(`#/present/${deck.id}/${index}`);
}

const button = (label, onclick, cls = "") => h("button", { type: "button", class: cls, onclick }, label);

const run = fn => async () => {
  try { await fn(); } catch (err) { alert(err.message || String(err)); }
};

function filePicker(accept, onFile) {
  return h("input", { type: "file", accept, hidden: true, onchange: async e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (file) await run(() => onFile(file))();
  } });
}

/* ---------------- home ---------------- */
function deckCard(deck, redraw) {
  const first = deck.slides[0];
  const todo = deck.slides.filter(isUnfinished).length;
  return h("article", { class: "deck" },
    h("button", { type: "button", class: "plain", "aria-label": "Present " + deck.title, onclick: () => startPresenting(deck) }, thumbnail(first)),
    h("h3", {}, deck.title),
    h("p", { class: "muted" }, `${deck.slides.length} slides · ${deck.lang === "es" ? "Español" : "English"}`),
    todo ? h("p", { class: "todo" }, todo === 1 ? "1 slide still needs filling in" : `${todo} slides still need filling in`) : null,
    h("div", { class: "actions" },
      button("▶ Present", () => startPresenting(deck), "primary"),
      button("Edit", () => go(`#/edit/${deck.id}`)),
      button("Print notes", () => go(`#/notes/${deck.id}`)),
      button("Backup", run(() => store.exportDeck(deck))),
      button("Delete", () => {
        if (!confirm(`Delete “${deck.title}”? This cannot be undone.`)) return;
        store.deleteDeck(deck.id);
        redraw();
      }, "danger")));
}

async function home() {
  const mine = Object.values(store.userDecks()).sort((a, b) => b.updated - a.updated);
  const picker = filePicker(".json,application/json", async file => {
    await store.importDeck(file);
    render();
  });
  undoSteps.clear(); // photos only an undo step still needs are removed next
  store.cleanupMedia().catch(() => {});
  return h("main", { class: "page" },
    h("header", {},
      h("h1", {}, "My presentations"),
      h("div", { class: "actions" },
        button("✨ New with AI", () => go("#/new"), "primary"),
        button("From a template", () => go("#/templates")),
        button("New blank", () => {
          const deck = { id: newId(), lang: "en", title: "My presentation",
            slides: ["title", "points", "end"].map(t => blankSlide(t)) };
          store.saveDeck(deck);
          go(`#/edit/${deck.id}`);
        }),
        button("Load a backup", () => picker.click()), picker)),
    offlineStatus(),
    mine.length
      ? h("div", { class: "decks" }, mine.map(d => deckCard(d, render)))
      : h("p", { class: "empty" }, "No presentations yet. Make one with “New with AI”, “From a template” or “New blank”, or open a saved one with “Load a backup”."),
    h("p", { class: "muted small" }, "Your presentations, photos and videos are saved only in this browser. Use Backup to keep a copy or move one to another device."));
}

/* ---------------- new with AI ---------------- */
function newWithAI() {
  const topic = h("textarea", { rows: 3, required: true, placeholder: "e.g. Why movement matters from 3 to 6" });
  const audience = h("input", { type: "text", placeholder: "e.g. parents of my class" });
  const lang = h("select", {}, h("option", { value: "en" }, "English"), h("option", { value: "es" }, "Español"));
  const count = h("input", { type: "number", min: 6, max: 15, value: "10", required: true, inputmode: "numeric" });
  const key = h("input", { type: "password", autocomplete: "off", spellcheck: "false", value: getKey(), placeholder: "sk-ant-…" });
  const status = h("p", { class: "status", role: "status" });
  const submit = h("button", { type: "submit", class: "primary" }, "Write my slides");
  const forget = button("Forget my key", () => { setKey(""); key.value = ""; status.textContent = "Key removed from this browser."; });
  const abort = new AbortController();
  leave = () => abort.abort();

  const form = h("form", { class: "form", onsubmit: async e => {
    e.preventDefault();
    const apiKey = key.value.trim();
    status.className = "status";
    if (!apiKey) { status.textContent = "Paste your Claude API key first."; key.focus(); return; }
    if (!topic.value.trim()) { status.textContent = "Type a topic first."; topic.focus(); return; }
    setKey(apiKey);
    submit.disabled = true;
    try {
      const deck = await draftDeck(
        { key: apiKey, topic: topic.value.trim(), audience: audience.value.trim(), lang: lang.value, count: Number(count.value) },
        text => { status.textContent = text; }, abort.signal);
      if (abort.signal.aborted) return;
      store.saveDeck(deck);
      go(`#/edit/${deck.id}`);
    } catch (err) {
      if (abort.signal.aborted) return;
      status.className = "status error";
      status.textContent = err.message;
      submit.disabled = false;
    }
  } },
    h("label", {}, "Topic", topic),
    h("label", {}, "Who it is for", audience),
    h("div", { class: "pair" }, h("label", {}, "Language", lang), h("label", {}, "Slides (6–15)", count)),
    h("label", {}, "Your Claude API key", key),
    h("p", { class: "muted small" }, "Saved only in this browser and sent only to Anthropic. Each draft is charged to your API account. Get a key at console.anthropic.com. Don't save it on a shared computer."),
    h("div", { class: "actions" }, submit, forget),
    status);

  return h("main", { class: "page narrow" },
    h("header", {}, button("← Home", () => go("#/")), h("h1", {}, "New with AI")),
    form);
}

/* ---------------- templates ---------------- */
function templates() {
  const title = h("input", { type: "text", placeholder: "e.g. Walking on the line" });
  const lang = h("select", {}, h("option", { value: "en" }, "English"), h("option", { value: "es" }, "Español"));
  return h("main", { class: "page narrow" },
    h("header", {}, button("← Home", () => go("#/")), h("h1", {}, "From a template")),
    h("div", { class: "form" },
      h("label", {}, "Title (you can leave it empty)", title),
      h("label", {}, "Language of the slides", lang),
      TEMPLATES.map(t => h("button", { type: "button", class: "template", onclick: () => {
        const deck = fromTemplate(t.id, lang.value, title.value.trim());
        store.saveDeck(deck);
        go(`#/edit/${deck.id}`);
      } }, h("strong", {}, t.name), h("span", { class: "muted" }, t.about))),
      h("p", { class: "muted small" }, "Replace the words in [square brackets] before you present.")));
}

/* ---------------- editor ---------------- */
async function editor(id, start) {
  const deck = await store.getDeck(id);
  if (!deck) return missing();
  let index = Math.min(Math.max(Number(start) || 0, 0), deck.slides.length - 1);
  let timer = null;

  const saved = h("span", { class: "muted small", role: "status" }, "Saved");
  const titleInput = h("input", { type: "text", class: "deck-title", value: deck.title, "aria-label": "Presentation title",
    oninput: e => { deck.title = e.target.value; changed(e.target); } });
  const list = h("ol", { class: "slide-list" });
  const stage = h("div", { class: "stage preview" });
  const form = h("div", { class: "form" });
  const notice = h("div", { class: "notice", role: "status" });

  /* undo: each step holds the presentation as it was before one change */
  if (!undoSteps.has(deck.id)) undoSteps.set(deck.id, []);
  const steps = undoSteps.get(deck.id);
  const snapshot = () => JSON.stringify({ title: deck.title, slides: deck.slides });
  let last = snapshot(), lastIndex = index, typingIn = null, typedAt = 0;
  const undoButton = button("↶ Undo", () => undo());
  undoButton.disabled = !steps.length;

  // Typing in one box without a pause counts as a single change.
  function remember(box) {
    const now = snapshot();
    if (now === last) return;
    if (!(box && box === typingIn && Date.now() - typedAt < 1000)) {
      steps.push({ before: last, at: lastIndex });
      if (steps.length > 100) steps.shift();
    }
    last = now;
    typingIn = box;
    typedAt = Date.now();
    undoButton.disabled = false;
  }

  function undo() {
    const step = steps.pop();
    if (!step) return;
    Object.assign(deck, JSON.parse(step.before));
    last = step.before;
    typingIn = null;
    titleInput.value = deck.title;
    undoButton.disabled = !steps.length;
    save();
    select(Math.min(step.at, deck.slides.length - 1)); // show what came back
  }

  function save() {
    try {
      store.saveDeck(deck);
      saved.textContent = "Saved";
    } catch {
      saved.textContent = "Could not save: this browser's storage is full";
    }
  }

  function changed(box) {
    remember(box);
    save();
    clearTimeout(timer);
    timer = setTimeout(() => { drawPreview(); drawList(); }, 250);
  }

  const drawPreview = () => mount(stage, deck.slides[index]);

  // Which slides would show something unfinished on the projector.
  function drawNotice() {
    const todo = deck.slides.flatMap((s, i) => (isUnfinished(s) ? [i] : []));
    notice.hidden = !todo.length;
    notice.replaceChildren(
      h("p", {}, (todo.length === 1 ? "1 slide still needs" : `${todo.length} slides still need`) + " filling in: [blanks] or an empty video box."),
      h("div", { class: "actions" }, todo.map(i => button("Slide " + (i + 1), () => select(i)))));
  }

  function drawList() {
    drawNotice();
    const scroll = [list.scrollLeft, list.scrollTop];
    list.replaceChildren(...deck.slides.map((s, i) => h("li", {},
      h("button", { type: "button", class: "plain" + (i === index ? " current" : ""), "aria-current": i === index ? "true" : null,
        onclick: () => select(i) },
        h("span", { class: "num" + (isUnfinished(s) ? " unfinished" : "") }, String(i + 1)), thumbnail(s), h("span", { class: "name" }, s.title || TYPES[s.type])))));
    [list.scrollLeft, list.scrollTop] = scroll;
  }

  function select(i) {
    index = lastIndex = i;
    typingIn = null;
    history.replaceState(null, "", `#/edit/${deck.id}/${index}`);
    drawList(); drawPreview(); drawForm();
    showCurrent();
  }

  // Scroll the slide strip (not the page) to the slide being edited.
  function showCurrent() {
    const current = list.querySelector(".current");
    if (!current) return;
    const a = current.getBoundingClientRect(), b = list.getBoundingClientRect();
    if (a.top < b.top || a.bottom > b.bottom) list.scrollTop += a.top - b.top - (b.height - a.height) / 2;
    if (a.left < b.left || a.right > b.right) list.scrollLeft += a.left - b.left - (b.width - a.width) / 2;
  }

  const structural = () => { changed(); select(index); };

  function move(step) {
    const to = index + step;
    if (to < 0 || to >= deck.slides.length) return;
    [deck.slides[index], deck.slides[to]] = [deck.slides[to], deck.slides[index]];
    index = to;
    structural();
  }

  /* form pieces */
  const field = (label, control) => h("label", {}, label, control);
  const text = (label, target, key, rows) => field(label, h(rows ? "textarea" : "input",
    { rows, type: rows ? null : "text", value: target[key] || "", oninput: e => { target[key] = e.target.value; changed(e.target); } }));
  const lines = (label, target, key) => field(label + " (one per line)", h("textarea", {
    rows: Math.max(3, (target[key] || []).length + 1), value: (target[key] || []).join("\n"),
    oninput: e => { target[key] = e.target.value.split("\n").filter(l => l.trim()); changed(e.target); } }));
  const select2 = (label, options, value, onchange) => field(label,
    h("select", { value, onchange: e => onchange(e.target.value) }, options.map(([v, t]) => h("option", { value: v }, t))));
  const colorField = target => select2("Colour", [["green", "Green"], ["orange", "Orange"]], target.color || "green",
    v => { target.color = v; changed(); });
  const picOptions = current => [["", "None"], ...PIC_CHOICES.map(p => [p, p === "both" ? "zigzag + cups" : p]),
    ...(isMedia(current) ? [[current, "My photo or video"]] : [])];
  const picField = (label, target) => select2(label, picOptions(target.pic), target.pic || "",
    v => { target.pic = v; changed(); drawForm(); });

  function upload(target, key, label = "Photo or video from this device") {
    const picker = filePicker("image/*,video/*", async file => {
      if (!/^(image|video)\//.test(file.type)) throw new Error("Choose a photo or a video.");
      saved.textContent = "Adding…";
      try { target[key] = await store.putMedia(file); }
      catch { saved.textContent = ""; throw new Error("There is not enough space in this browser for that file."); }
      changed(); drawForm();
    });
    return h("div", { class: "upload" }, h("span", {}, label), h("div", { class: "actions" },
      button(isMedia(target[key]) ? "Replace" : "Add", () => picker.click()),
      isMedia(target[key]) ? button("Remove", () => { delete target[key]; changed(); drawForm(); }) : null,
      picker));
  }

  const picsField = s => h("fieldset", {}, h("legend", {}, "Drawings"),
    h("div", { class: "checks" }, PIC_CHOICES.filter(p => p !== "both").map(p => h("label", {},
      h("input", { type: "checkbox", checked: (s.pics || []).includes(p), onchange: e => {
        s.pics = (s.pics || []).filter(x => x !== p);
        if (e.target.checked) s.pics.push(p);
        changed();
      } }), p))));

  function columnFields(s, side, label) {
    const c = s[side];
    return h("fieldset", {}, h("legend", {}, label),
      text("Heading", c, "h"),
      colorField(c),
      select2("Content", [["text", "Sentence, tag and picture"], ["list", "List of points"]], c.points ? "list" : "text", v => {
        s[side] = v === "list"
          ? { h: c.h, color: c.color, points: c.text ? [c.text] : [] }
          : { h: c.h, color: c.color, text: (c.points || []).join(" "), tag: "", pic: "" };
        structural();
      }),
      c.points ? lines("Points", c, "points") : [text("Sentence", c, "text", 2), text("Tag", c, "tag"), picField("Drawing", c), upload(c, "pic")]);
  }

  function stepFields(s) {
    s.steps ||= [];
    return h("fieldset", {}, h("legend", {}, "Steps"),
      s.steps.map((step, i) => h("div", { class: "step-row" },
        text(`Step ${i + 1} heading`, step, "h"),
        text("What happens", step, "t", 2),
        button("Remove step", () => { s.steps.splice(i, 1); structural(); }))),
      s.steps.length < 6 ? button("Add step", () => { s.steps.push({ h: "", t: "" }); structural(); }) : null);
  }

  const FIELDS = {
    title: s => [text("Subtitle", s, "subtitle", 2), text("Footer", s, "footer"), picsField(s), upload(s, "src")],
    section: s => [text("Subtitle", s, "subtitle"), colorField(s), picsField(s), upload(s, "src")],
    points: s => [lines("Points", s, "points"), picField("Drawing", s), upload(s, "src")],
    two: s => [columnFields(s, "left", "Left"), columnFields(s, "right", "Right"), upload(s, "src", "Extra photo or video")],
    highlight: s => [colorField(s), text("First heading", s, "label"), text("Main sentence", s, "text", 3),
      text("Second heading", s, "label2"), lines("Short items", s, "chips"), upload(s, "src")],
    steps: s => [stepFields(s), text("Note under the steps", s, "note", 2), upload(s, "src")],
    media: s => [upload(s, "src"), text("Tag", s, "tag"), colorField(s), text("Heading", s, "label"), lines("Points", s, "points")],
    end: s => [text("Subtitle", s, "subtitle"), picsField(s), upload(s, "src")],
  };

  // Changing the type keeps the words. A converted slide remembers what it was made from,
  // so until it is edited, other types are built from that and the first type comes back exactly.
  const origins = new WeakMap();
  const body = ({ title, notes, ...rest }) => JSON.stringify(rest);

  function changeType(type) {
    const old = deck.slides[index];
    const origin = origins.get(old);
    const from = origin && origin.made === body(old) ? origin.from : old;
    let next;
    if (type === from.type) {
      next = { ...structuredClone(from), title: old.title, notes: old.notes };
    } else {
      next = convertSlide(from, type, deck.lang);
      const lost = leftOut(from, next, deck.lang);
      if (lost.length) {
        const shown = lost.slice(0, 6).map(w => "• " + (w.length > 60 ? w.slice(0, 60) + "…" : w));
        if (lost.length > 6) shown.push(`…and ${lost.length - 6} more`);
        if (!confirm(`“${TYPES[type]}” has no place for:\n\n${shown.join("\n")}\n\nChange the slide type anyway?`)) return drawForm();
      }
      origins.set(next, { from, made: body(next) });
    }
    deck.slides[index] = next;
    structural();
  }

  function drawForm() {
    const s = deck.slides[index];
    const addType = h("select", { "aria-label": "Type of the new slide" },
      Object.entries(TYPES).map(([v, t]) => h("option", { value: v }, t)));
    addType.value = "points";
    form.replaceChildren(
      h("div", { class: "actions" },
        button("↑ Earlier", () => move(-1)),
        button("↓ Later", () => move(1)),
        button("Duplicate", () => { deck.slides.splice(index + 1, 0, structuredClone(s)); index++; structural(); }),
        button("Delete slide", () => {
          if (deck.slides.length === 1) return alert("A presentation needs at least one slide.");
          if (!confirm(`Delete slide ${index + 1}?`)) return;
          deck.slides.splice(index, 1);
          index = Math.min(index, deck.slides.length - 1);
          structural();
        }, "danger")),
      h("div", { class: "actions" }, addType, button("+ Add slide after this one", () => {
        deck.slides.splice(index + 1, 0, blankSlide(addType.value, deck.lang));
        index++;
        structural();
      })),
      select2("Slide type", Object.entries(TYPES), s.type, changeType),
      text("Title", s, "title"),
      ...FIELDS[s.type](s).flat(),
      text("Speaker notes", s, "notes", 6));
  }

  // Inside a text box, the browser's own undo handles these keys.
  const undoKey = e => {
    if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== "z") return;
    if (e.target.closest?.("input[type=text], textarea")) return;
    e.preventDefault();
    undo();
  };
  addEventListener("keydown", undoKey);
  leave = () => { clearTimeout(timer); removeEventListener("keydown", undoKey); };
  const view = h("main", { class: "editor" },
    h("header", {},
      button("← Home", () => go("#/")),
      titleInput,
      h("div", { class: "actions" },
        button("▶ Present", () => startPresenting(deck, index), "primary"),
        button("Print notes", () => go(`#/notes/${deck.id}`)),
        button("Backup", run(() => store.exportDeck(deck)))),
      undoButton,
      saved),
    h("nav", { "aria-label": "Slides" }, list),
    h("section", { class: "work" }, notice, stage, form));
  // Wait until the editor is on the page before measuring it.
  setTimeout(() => { drawList(); drawPreview(); drawForm(); requestAnimationFrame(showCurrent); });
  return view;
}

/* ---------------- printable notes ---------------- */
async function notes(id) {
  const deck = await store.getDeck(id);
  if (!deck) return missing();
  const es = deck.lang === "es";
  return h("main", { class: "page narrow notes", lang: deck.lang },
    h("div", { class: "actions no-print" }, button("← Back", back), button("🖨 Print", () => print(), "primary")),
    h("h1", {}, deck.title),
    h("ol", {}, deck.slides.map(s => h("li", {},
      h("h2", {}, s.title || TYPES[s.type]),
      h("p", {}, s.notes || (es ? "(sin notas)" : "(no notes)"))))));
}

function missing() {
  return h("main", { class: "page narrow" },
    h("p", {}, "That presentation is not in this browser."),
    button("← Home", () => go("#/")));
}

/* ---------------- router ---------------- */
async function render() {
  const turn = ++renderCount;
  leave?.();
  leave = null;
  const [, screenName, id, extra] = location.hash.split("/");
  if (screenName !== "present" && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  try {
    if (screenName === "present") {
      const deck = await store.getDeck(id);
      if (turn !== renderCount) return;
      if (!deck) return app.replaceChildren(missing());
      leave = present(app, deck, Number(extra) || 0, back);
      return;
    }
    const view = screenName === "new" ? newWithAI()
      : screenName === "templates" ? templates()
      : screenName === "edit" ? await editor(id, extra)
      : screenName === "notes" ? await notes(id)
      : await home();
    if (turn !== renderCount) return;
    app.replaceChildren(view);
    scrollTo(0, 0);
  } catch (err) {
    app.replaceChildren(h("main", { class: "page narrow" },
      h("p", { class: "status error" }, "Something went wrong: " + err.message),
      button("Try again", () => location.reload())));
  }
}

addEventListener("hashchange", () => { inApp = true; render(); });
render();
