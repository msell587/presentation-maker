// Drafts a presentation with the Claude API, directly from this browser.
import { normalizeDeck, PIC_CHOICES } from "./deck.js";

const KEY = "pm.apiKey";
export const getKey = () => localStorage.getItem(KEY) || "";
export const setKey = k => (k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY));

const S = { type: "string" };
const arr = items => ({ type: "array", items });
const obj = props => ({ type: "object", properties: props, required: Object.keys(props), additionalProperties: false });
const PIC = { type: "string", enum: ["", ...PIC_CHOICES] };
const COLOR = { type: "string", enum: ["green", "orange"] };
const slide = (type, props) => obj({ type: { type: "string", const: type }, title: S, ...props, notes: S });
const column = { anyOf: [obj({ h: S, color: COLOR, text: S, tag: S, pic: PIC }), obj({ h: S, color: COLOR, points: arr(S) })] };

const SCHEMA = obj({
  title: S,
  slides: arr({ anyOf: [
    slide("title", { subtitle: S, footer: S, pics: arr(PIC) }),
    slide("section", { subtitle: S, color: COLOR, pics: arr(PIC) }),
    slide("points", { points: arr(S), pic: PIC }),
    slide("two", { left: column, right: column }),
    slide("highlight", { color: COLOR, label: S, text: S, label2: S, chips: arr(S) }),
    slide("steps", { steps: arr(obj({ h: S, t: S })), note: S }),
    slide("end", { subtitle: S, pics: arr(PIC) }),
  ] }),
});

const SYSTEM = `You write slide presentations that a teacher shows on a projector and reads from the back of a room.
Return the presentation as JSON in the given format.

Shape of the talk: the first slide is "title" and the last is "end". Use "section" to open a new part, and mix "points", "two", "highlight" and "steps" so neighbouring slides don't all look alike.

Slides must stay readable, so keep the text short:
- titles up to 6 words
- points: 3 to 5, each up to 14 words
- two: each column has a short heading with either one sentence plus a tag, or up to 5 short points
- highlight: one sentence of up to 35 words, then up to 6 short chips
- steps: 3 to 5 steps, heading up to 3 words, text up to 14 words

"notes" is what the speaker says aloud for that slide: 2 to 5 natural sentences, adding to the slide rather than reading it out.

"pic" and "pics" are optional simple drawings of classroom movement materials: zig (zigzag tape line), cups (cup tower and ball), line, hoops, ball, foot, bench, tape, bell, target, scarf, cones, hoopbag (hoop and beanbag), rope, basket, both (zigzag and cups). Use one only when it fits the slide; otherwise use "" or an empty list.

Don't invent names, dates, statistics or quotations. Leave "footer" empty.`;

// Reads the server-sent events of a streamed reply and returns the full text.
async function readStream(res, onText) {
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "", text = "", stop = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const event = JSON.parse(line.slice(5));
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        text += event.delta.text;
        onText(text);
      } else if (event.type === "message_delta") {
        stop = event.delta.stop_reason || stop;
      } else if (event.type === "error") {
        throw new Error("Claude stopped with an error: " + (event.error?.message || "unknown") + " Please try again.");
      }
    }
  }
  if (stop === "refusal") throw new Error("Claude declined to write about this topic. Try wording it differently.");
  if (stop === "max_tokens") throw new Error("The reply was cut off. Try fewer slides.");
  if (stop !== "end_turn") throw new Error("The connection dropped before the reply finished. Please try again.");
  return text;
}

async function ask(key, messages, onText, signal) {
  let res;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal,
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: "claude-sonnet-5-5",
        max_tokens: 24000,
        stream: true,
        system: SYSTEM,
        messages,
        output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      }),
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new Error("Could not reach Claude. Check your internet connection.");
  }
  if (!res.ok) {
    const detail = (await res.json().catch(() => null))?.error?.message || "";
    const known = {
      401: "That API key was not accepted. Check it and try again.",
      429: "Too many requests, or your API account is out of credit. Wait a minute and try again.",
      529: "Claude is busy right now. Try again in a minute.",
    }[res.status];
    throw new Error(known || `Claude returned an error (${res.status}). ${detail}`);
  }
  return readStream(res, onText);
}

function check(text, lang) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error("the reply was not valid JSON"); }
  const deck = normalizeDeck({ ...raw, lang });
  deck.slides.forEach((s, i) => {
    const where = `slide ${i + 1} (${s.type})`;
    if (!s.title.trim()) throw new Error(`${where} has no title`);
    if (!s.notes.trim()) throw new Error(`${where} has no speaker notes`);
    if (s.type === "points" && !s.points.length) throw new Error(`${where} has no points`);
    if (s.type === "steps" && !s.steps.length) throw new Error(`${where} has no steps`);
    if (s.type === "highlight" && !s.text.trim()) throw new Error(`${where} has no main sentence`);
  });
  return deck;
}

export async function draftDeck({ key, topic, audience, lang, count }, onStatus, signal) {
  const language = lang === "es" ? "Spanish" : "English";
  const messages = [{
    role: "user",
    content: `Topic: ${topic}\nAudience: ${audience || "not specified"}\nLanguage of all slides and notes: ${language}\nNumber of slides: exactly ${count}`,
  }];
  for (let attempt = 1; ; attempt++) {
    onStatus(attempt === 1 ? "Planning your slides…" : "Fixing the draft…");
    const text = await ask(key, messages, partial => {
      const written = (partial.match(/"type"\s*:/g) || []).length;
      if (written) onStatus(`Writing slide ${Math.min(written, count)} of ${count}…`);
    }, signal);
    try {
      const deck = check(text, lang);
      if (deck.slides.length !== count && attempt === 1) throw new Error(`there are ${deck.slides.length} slides instead of ${count}`);
      return deck;
    } catch (err) {
      if (attempt >= 2) throw new Error(`The draft had a problem (${err.message}). Please try again.`);
      messages.push({ role: "assistant", content: text }, { role: "user", content: `There is a problem: ${err.message}. Send the whole presentation again, corrected.` });
    }
  }
}
