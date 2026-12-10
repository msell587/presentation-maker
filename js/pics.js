// Simple flat drawings of the materials, in the same style as the Montessori Movement Cards.
const R = "#c2483d", B = "#3d6ea5", Y = "#e3b341", W = "#dcb98f", D = "#b98d5c", P = "#e2a7a5", C = "#7cc3dd";
const ball = (x, r, c) => `<circle cx="${x}" cy="${110 - r}" r="${r}" fill="${c}"/>`;
const hoop = (x, r, c, w) => `<circle cx="${x}" cy="${110 - r - w / 2}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const cone = (x, w, h, c) => `<path d="M${x - w} 110L${x - w / 5} ${110 - h}h${w * 2 / 5}L${x + w} 110z" fill="${c}"/>`;
const bag = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 0c-12-2-9-12-7-20s-1-19 10-19h54c11 0 8 11 10 19s5 18-7 20z" fill="${c}"/><path d="M-27-20h54" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="5 4"/></g>`;
const cup = (x, y) => `<path d="M${x - 11} ${y}l3-25h16l3 25z" fill="${C}"/><path d="M${x - 9.6} ${y - 5}h19.2" stroke="#fff" stroke-width="2.5"/>`;

const DRAWINGS = {
  zig: `<path d="M12 104L40 76 68 104 96 76 124 104 148 80" fill="none" stroke="${R}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>`,
  cups: cup(30, 110) + cup(54, 110) + cup(78, 110) + cup(42, 84) + cup(66, 84) + cup(54, 58) + ball(132, 16, Y) + `<path d="M132 86l7 5-3 9h-8l-3-9z" fill="#4a4038"/>`,
  line: `<path d="M14 102h132v8H14z" fill="${R}"/>` + bag(80, 102, 1, B),
  hoops: hoop(54, 38, R, 7) + hoop(122, 19, B, 7),
  ball: ball(80, 46, R) + `<path d="M34 64c24-22 68-22 92 0" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="7"/>`,
  foot: `<g fill="${P}"><path d="M65 64c-1-15 7-22 18-21 12 1 17 11 15 24-1 9-5 14-4 24 1 11-4 19-12 19s-13-7-12-18c1-11-4-16-5-28z"/><circle cx="65" cy="35" r="8"/><circle cx="78" cy="30" r="6"/><circle cx="89" cy="31" r="5.2"/><circle cx="98" cy="36" r="4.6"/><circle cx="104" cy="43" r="4"/></g>`,
  bench: `<path d="M28 80h12v30H28zM120 80h12v30h-12z" fill="${D}"/><rect x="8" y="66" width="144" height="14" rx="3" fill="${W}"/>`,
  tape: `<circle cx="66" cy="72" r="29" fill="none" stroke="${R}" stroke-width="18"/><path d="M66 101h84v9H66z" fill="${R}"/>`,
  bell: `<circle cx="80" cy="100" r="10" fill="${D}"/><rect x="74" y="6" width="12" height="26" rx="6" fill="${D}"/><path d="M80 26c-22 0-25 20-27 42L42 96h76L107 68c-2-22-5-42-27-42z" fill="${Y}"/>`,
  target: `<circle cx="64" cy="62" r="46" fill="${R}"/><circle cx="64" cy="62" r="31" fill="#fff"/><circle cx="64" cy="62" r="16" fill="${R}"/>` + ball(138, 13, B),
  scarf: `<path d="M34 34c30-18 56 14 92-8-7 32 9 52-12 80-24-10-40 8-68-3 9-26-18-42-12-69z" fill="${P}"/><path d="M62 34c-4 24 12 40 6 66M94 34c-6 22 8 42 2 64" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3"/>`,
  cones: cone(28, 21, 62, Y) + cone(132, 21, 62, Y) + ball(80, 20, B),
  hoopbag: hoop(58, 38, B, 7) + bag(130, 110, .62, R),
  rope: `<path d="M32 46c0 80 96 80 96 0" fill="none" stroke="${R}" stroke-width="6"/><rect x="26" y="14" width="12" height="38" rx="5" fill="${D}"/><rect x="122" y="14" width="12" height="38" rx="5" fill="${D}"/>`,
  basket: `<circle cx="62" cy="56" r="17" fill="${R}"/><circle cx="98" cy="56" r="17" fill="${Y}"/><circle cx="80" cy="44" r="17" fill="${B}"/><path d="M34 60h92l-11 50H45z" fill="${W}"/><path d="M37 75h86M41 92h78" stroke="${D}" stroke-width="3"/>`,
};

export const PIC_NAMES = Object.keys(DRAWINGS);

// Returns trusted, built-in SVG markup only. "both" means the zigzag and the cups.
export function picNames(name) {
  if (name === "both") return ["zig", "cups"];
  return Object.hasOwn(DRAWINGS, name) ? [name] : [];
}
export function picSVG(name) {
  return `<svg viewBox="0 0 160 116" aria-hidden="true">${DRAWINGS[name]}</svg>`;
}
