const fs = require("node:fs");
const path = require("node:path");

const apply = process.argv.includes("--apply");
const root = __dirname;
const pending = new Map();
const counts = new Map();

function read(file) {
  return pending.has(file)
    ? pending.get(file)
    : fs.readFileSync(path.join(root, file), "utf8");
}

function stage(file, html) {
  pending.set(file, html);
}

// ========================================
// VERIFY FONT FILES
// ========================================

function checkFont(name, color = false) {
  const file = path.join(root, "styles/fonts", name);

  try {
    const b = fs.readFileSync(file);
    const signature = b.subarray(0, 4).toString("hex");

    if (!["00010000", "4f54544f"].includes(signature)) {
      return false;
    }

    const tables = b.readUInt16BE(4);

    if (12 + tables * 16 > b.length) return false;

    const tags = Array.from({ length: tables }, (_, i) =>
      b.toString("ascii", 12 + i * 16, 16 + i * 16),
    );

    return tags.includes("cmap") && (!color || tags.includes("COLR"));
  } catch {
    return false;
  }
}

const fonts = [
  ["Noto-COLRv1.ttf", true],
  ["unifont-18.0.02.otf", false],
  ["unifont_upper-18.0.02.otf", false],
];

let fontOK = true;

for (const [name, color] of fonts) {
  const ok = checkFont(name, color);

  console.log((ok ? "FONT OK: " : "FONT INVALID/MISSING: ") + name);

  if (!ok) fontOK = false;
}

if (apply && !fontOK) {
  throw new Error("Correct the font files before applying.");
}

// ========================================
// HELPERS
// ========================================

const points = (s) => s.split(" ").map((x) => parseInt(x, 16));

const glyph = (s) => String.fromCodePoint(...points(s));

const tones = [
  "",
  "Light skin tone",
  "Medium-light skin tone",
  "Medium skin tone",
  "Medium-dark skin tone",
  "Dark skin tone",
];

const esc = (s) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");

const eol = (s) => (s.includes("\r\n") ? "\r\n" : "\n");

// ========================================
// EMOJI ADDITIONS
// ========================================

const jobs = [
  ["faces", "face", "1FAE0", "1FAEB", "Cracking face"],
  ["faces", "face", "1F62A", "1FAE9", "Face with bags under eyes"],
  ["faces", "face", "1F621", "1FAEA", "Distorted face"],
  ["faces", "face", "1F621", "1F4AF", "Hundred points"],
  ["faces", "face", "1F621", "1F4A2", "Anger symbol"],
  ["faces", "face", "1F621", "1FAEF", "Fight cloud"],
  ["faces", "face", "1F621", "1F4A5", "Collision"],
  ["faces", "face", "1F621", "1F573 FE0F", "Hole"],
  ["faces", "face", "1F621", "1F4AC", "Speech balloon"],
  [
    "faces",
    "face",
    "1F621",
    "1F441 FE0F 200D 1F5E8 FE0F",
    "Eye in speech bubble",
  ],
  ["faces", "face", "1F621", "1F5E8 FE0F", "Left speech bubble"],
  ["faces", "face", "1F621", "1F5EF FE0F", "Right anger bubble"],
  ["faces", "face", "1F621", "1F4AD", "Thought balloon"],
  ["faces", "face", "1F634", "1F4A4", "ZZZ"],

  ["animals", "animal", "1F98B", "1FACC", "Monarch butterfly"],

  ["travel_and_places", "travel", "1F331", "1FAB9", "Empty nest"],
  ["travel_and_places", "travel", "1F331", "1FABA", "Nest with eggs"],
  ["travel_and_places", "travel", "1F333", "1FABE", "Leafless tree"],
  ["foods", "food", "1F952", "1FADD", "Pickle"],
  ["foods", "food", "1F955", "1FADC", "Root vegetable"],

  ["travel_and_places", "travel", "1F30B", "1F6D8", "Landslide"],
  ["travel_and_places", "travel", "1F6A2", "1F6D9", "Lighthouse"],
  ["travel_and_places", "travel", "1F320", "1FA8B", "Meteor"],
  ["weather", "weather", "1F320", "1FA8B", "Meteor"],

  ["activities", "activity", "1F386", "1F9E8", "Firecracker"],
  ["activities", "activity", "1F3AE", "1F52B", "Water pistol"],
  ["activities", "activity", "1F38E", "1FA86", "Nesting dolls"],
  ["activities", "activity", "1F3B8", "1FA89", "Harp"],

  ["objects", "object", "1F3BB", "1FA89", "Harp"],
  ["objects", "object", "1F4B0", "1FA8E", "Treasure chest"],
  ["objects", "object", "270F FE0F", "1FA8C", "Eraser"],
  ["tools", "tool", "270F FE0F", "1FA8C", "Eraser"],
  ["tools", "tool", "1F3A3", "1FA8D", "Net with handle"],

  ["people", "people", "1F9DE", "1FAC8", "Hairy creature"],
  [
    "people",
    "people",
    "1F483 1F3FF",
    "1F9D1 200D 1FA70",
    "Ballet dancer",
    true,
  ],
  ["body_parts", "body", "1F442", "1FAC6", "Fingerprint"],
];

for (const [page, key] of [
  ["hands", "hand"],
  ["body_parts", "body"],
]) {
  jobs.push([page, key, "1F44D 1F3FF", "1FAF9", "Leftwards thumb sign", true]);

  jobs.push([page, key, "1F44D 1F3FF", "1FAFA", "Rightwards thumb sign", true]);
}

function anchorButton(html, marker) {
  const match = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].find(
    (m) => m[0].includes(marker),
  );

  if (!match) {
    throw new Error("Missing button anchor: " + marker);
  }

  return match.index + match[0].length;
}

for (const [page, key, anchor, code, name, mod] of jobs) {
  const file = "symbols_pages/emoji_" + page + ".html";

  let html = read(file);

  const items = [];

  for (let t = 0; t <= (mod ? 5 : 0); t++) {
    const cps = points(code);

    if (t) cps.splice(1, 0, 0x1f3fa + t);

    const cp = cps.map((x) => x.toString(16).toUpperCase()).join(" ");

    const val = String.fromCodePoint(...cps);

    if (html.includes(`data-${key}="${esc(val)}"`)) continue;

    const label = name + (t ? " (" + tones[t] + ")" : "");

    const id = slug(name) + (t ? "-tone-" + t : "");

    if (html.includes(`id="${id}"`)) {
      throw new Error("ID collision: " + id);
    }

    const codeLabel = cp
      .split(" ")
      .map((x) => "U+" + x)
      .join(" ");

    const filter = ["hand", "body", "people", "activity"].includes(key)
      ? ` data-tone="${t}" data-mod="${mod ? 1 : 0}"`
      : "";

    const toneLabel = t
      ? `<span class="${key}-tone-name">${tones[t]}</span>`
      : "";

    items.push(
      `<button type="button" class="alphabet-key" data-${key}="${esc(val)}"${filter} data-search="${esc(val + " " + label + " " + codeLabel + " " + cp)}" id="${id}" title="${esc(label + " · " + codeLabel)}" aria-label="Copy ${esc(label)}"${t ? " hidden" : ""}><span class="letter" aria-hidden="true">${esc(val)}</span><span class="name">${esc(name)}</span>${toneLabel}</button>`,
    );
  }

  if (!items.length) continue;

  const end = anchorButton(html, `data-${key}="${glyph(anchor)}"`);

  const nl = eol(html) + "                        ";

  stage(file, html.slice(0, end) + nl + items.join(nl) + html.slice(end));

  counts.set(page, (counts.get(page) || 0) + items.length);
}

// ========================================
// SHARED WEBFONT CSS
// ========================================

const cssFile = "styles/symbols_pages/large_symbols.css";
const css = read(cssFile);

if (!css.includes("/* PW Unicode 18 webfonts */")) {
  if (css.includes('font-family: "PW Emoji 18"')) {
    throw new Error(
      "Existing PW Emoji 18 rule found. Inspect CSS before applying.",
    );
  }

  const rules = `
/* PW Unicode 18 webfonts */

@font-face {
    font-family: "PW Emoji 18";
    src: url("../fonts/Noto-COLRv1.ttf") format("truetype");
    font-style: normal;
    font-weight: 400;
    font-display: swap;
}

@font-face {
    font-family: "PW Currency 18";
    src: url("../fonts/unifont-18.0.02.otf") format("opentype");
    font-style: normal;
    font-weight: 400;
    font-display: swap;
    unicode-range: U+20C0-20C4;
}

@font-face {
    font-family: "PW Unifont Upper 18";
    src: url("../fonts/unifont_upper-18.0.02.otf") format("opentype");
    font-style: normal;
    font-weight: 400;
    font-display: swap;
    unicode-range: U+1CED2-1CED4;
}

:is(
    button[data-activity],
    button[data-animal],
    button[data-body],
    button[data-face],
    button[data-food],
    button[data-hand],
    button[data-heart],
    button[data-medical],
    button[data-object],
    button[data-people],
    button[data-tool],
    button[data-travel],
    button[data-weather]
) .letter {
    font-family: "PW Emoji 18", "Apple Color Emoji",
        "Segoe UI Emoji", "Noto Color Emoji", sans-serif !important;
    font-weight: 400;
}

#currency-page .alphabet-key .letter {
    font-family: "PW Currency 18", "Noto Sans Symbols 2",
        "Noto Sans Symbols", "Segoe UI Symbol",
        Roboto, Arial, sans-serif !important;
}

#alchemyPage .alphabet-key .letter {
    font-family: "PW Unifont Upper 18", "Noto Sans Symbols 2",
        "Segoe UI Symbol", "Symbola", sans-serif !important;
}
`;

  stage(cssFile, css + rules.replace(/\n/g, eol(css)));
}

// ========================================
// MALDIVIAN RUFIYAA
// ========================================

const currency = "symbols_pages/currency_symbols.html";

let h = read(currency);

if (!h.includes("U+20C2")) {
  const end = anchorButton(h, `data-currency="${glyph("20C1")}"`);

  const card = `<button type="button" class="alphabet-key" data-currency="&#x20C2;" data-search="&#x20C2; Maldivian rufiyaa MVR Maldives Unicode 18 U+20C2" title="Maldivian rufiyaa (U+20C2)" aria-label="Copy Maldivian rufiyaa"><span class="letter" aria-hidden="true">&#x20C2;</span><span class="name">Maldivian rufiyaa</span><span class="currency-code">U+20C2</span></button>`;

  stage(
    currency,
    h.slice(0, end) +
      eol(h) +
      "                            " +
      card +
      h.slice(end),
  );
}

// ========================================
// ALCHEMICAL SYMBOLS
// ========================================

const alchemy = "scripts/symbols/alchemy_letters.js";

let a = read(alchemy);

function restoreAlchemy(anchor, entries) {
  const missing = entries.filter(
    ([code]) => !a.toLowerCase().includes("0x" + code),
  );

  if (!missing.length) return;

  const nl = eol(a);

  const marker = `        "${anchor}",${nl}      ]),`;

  if (!a.includes(marker)) {
    throw new Error("Missing alchemy anchor: " + anchor);
  }

  const insert = missing
    .map(([code, name]) => `      [0x${code}, "${name}"],`)
    .join(nl);

  a = a.replace(marker, marker + nl + insert);

  stage(alchemy, a);
}

restoreAlchemy("Amalgam", [
  ["1ced2", "Oil inverted"],
  ["1ced4", "Salt of tartar"],
]);

restoreAlchemy("Half ounce", [["1ced3", "Moon-Jupiter"]]);

// ========================================
// ASTRONOMICAL SYMBOLS FONT
// ========================================

const astronomy = "symbols_pages/astronomical_symbols.html";

const ast = read(astronomy);

if (ast.includes("unifont_upper-17.0.01.otf")) {
  stage(
    astronomy,
    ast.replace("unifont_upper-17.0.01.otf", "unifont_upper-18.0.02.otf"),
  );
}

// ========================================
// REPORT AND APPLY
// ========================================

for (const [page, n] of counts) {
  console.log(page + ": +" + n);
}

console.log(
  "New emoji cards:",
  [...counts.values()].reduce((s, n) => s + n, 0),
);

for (const file of pending.keys()) {
  console.log("UPDATE:", file);
}

console.log("Files to change:", pending.size);

if (apply) {
  for (const [file, value] of pending) {
    fs.writeFileSync(path.join(root, file), value, "utf8");
  }

  console.log("Applied.");
} else {
  console.log("Preview only. No project files changed.");
}
