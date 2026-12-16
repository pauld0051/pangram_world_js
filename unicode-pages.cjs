/* Pangram World: Unicode 18 collections and inspector */

const fs = require("node:fs");
const path = require("node:path");
const ROOT = __dirname;
const APPLY = process.argv.includes("--apply");

const UCD = "https://www.unicode.org/Public/18.0.0/ucd/";

const SOURCES = {
  "UnicodeData.txt": UCD + "UnicodeData.txt",
  "Blocks.txt": UCD + "Blocks.txt",
  "emoji-test.txt":
    "https://www.unicode.org/Public/18.0.0/emoji/emoji-test.txt",
  "LICENSE.txt": "https://www.unicode.org/license.txt",
};

const read = (f) =>
  fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );

const hex = (n) => n.toString(16).toUpperCase().padStart(4, "0");
const cp = (n) => "U+" + hex(n);
const glyph = (n) => String.fromCodePoint(n);
const titleCase = (s) =>
  s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

const pending = new Map();
const put = (f, s) => pending.set(f, s);

async function get(name) {
  const local =
    process.env.PW_UNICODE_DATA && path.join(process.env.PW_UNICODE_DATA, name);

  if (local && fs.existsSync(local)) {
    return fs.readFileSync(local, "utf8");
  }

  const response = await fetch(SOURCES[name], {
    signal: AbortSignal.timeout(60000),
  });

  if (!response.ok) {
    throw Error(`${name}: HTTP ${response.status}`);
  }

  return response.text();
}

function parseUCD(raw) {
  const chars = {};
  const ranges = [];
  let first = null;

  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;

    const [code, name, category, , , , , , , , oldName] = line.split(";");

    const n = parseInt(code, 16);

    if (!Number.isInteger(n) || !name || !category) {
      throw Error("Invalid UnicodeData.txt");
    }

    if (name.endsWith(", First>")) {
      first = [n, name.slice(1, -8), category];
    } else if (name.endsWith(", Last>")) {
      if (!first) throw Error("Invalid UnicodeData range");

      ranges.push([first[0], n, first[1], first[2]]);
      first = null;
    } else {
      chars[n] = [name === "<control>" && oldName ? oldName : name, category];
    }
  }

  if (first || Object.keys(chars).length < 30000 || !chars[0x28ff]) {
    throw Error("Incomplete UnicodeData.txt");
  }

  return { chars, ranges };
}

function parseEmoji(raw) {
  if (!/^# Version: 18\.0\s*$/m.test(raw)) {
    throw Error("Expected Emoji 18.0 data");
  }

  const groups = new Map();

  let group = "";
  let sub = "";

  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith("# group:")) {
      group = line.slice(8).trim();
    }

    if (line.startsWith("# subgroup:")) {
      sub = line.slice(11).trim();
    }

    if (group !== "Symbols") continue;

    const m = line.match(
      /^([0-9A-F ]+)\s*;\s*fully-qualified\s*#\s*\S+\s+E[\d.]+\s+(.+)$/,
    );

    if (!m) continue;

    const ns = m[1]
      .trim()
      .split(/\s+/)
      .map((x) => parseInt(x, 16));

    if (!groups.has(sub)) groups.set(sub, []);

    groups.get(sub).push({
      ns,
      name: m[2].trim(),
      official: m[2].trim(),
      emoji: true,
    });
  }

  if ([...groups.values()].flat().length < 150) {
    throw Error("Incomplete Emoji Symbols data");
  }

  return [...groups].map(([name, cards]) => [
    titleCase(name.replace(/-/g, " ")),
    cards,
  ]);
}

/* =========================================
   UNICODE CHARACTER INSPECTOR
   ========================================= */

function inspector() {
  const $ = (id) => document.getElementById(id);
  const input = $("inspect-text");
  const codes = $("inspect-codes");
  const rows = $("inspect-rows");

  const h = (n) => n.toString(16).toUpperCase().padStart(4, "0");

  let db = null;
  let failed = false;

  function info(n) {
    if (!db) {
      return [failed ? "Name data unavailable" : "Loading names...", ""];
    }

    if (db.chars[n]) return db.chars[n];

    const range = db.ranges.find((r) => n >= r[0] && n <= r[1]);

    if (!range) return ["Unassigned in Unicode 18.0", "Cn"];

    if (/CJK Ideograph/i.test(range[2])) {
      return ["CJK UNIFIED IDEOGRAPH-" + h(n), range[3]];
    }

    if (/Tangut Ideograph/i.test(range[2])) {
      return ["TANGUT IDEOGRAPH-" + h(n), range[3]];
    }

    if (n >= 0xac00 && n <= 0xd7a3) {
      const x = n - 0xac00;

      const l = [
        "G",
        "GG",
        "N",
        "D",
        "DD",
        "R",
        "M",
        "B",
        "BB",
        "S",
        "SS",
        "",
        "J",
        "JJ",
        "C",
        "K",
        "T",
        "P",
        "H",
      ];

      const v = [
        "A",
        "AE",
        "YA",
        "YAE",
        "EO",
        "E",
        "YEO",
        "YE",
        "O",
        "WA",
        "WAE",
        "OE",
        "YO",
        "U",
        "WEO",
        "WE",
        "WI",
        "YU",
        "EU",
        "YI",
        "I",
      ];

      const t = [
        "",
        "G",
        "GG",
        "GS",
        "N",
        "NJ",
        "NH",
        "D",
        "L",
        "LG",
        "LM",
        "LB",
        "LS",
        "LT",
        "LP",
        "LH",
        "M",
        "B",
        "BS",
        "S",
        "SS",
        "NG",
        "J",
        "C",
        "K",
        "T",
        "P",
        "H",
      ];

      return [
        "HANGUL SYLLABLE " +
          l[Math.floor(x / 588)] +
          v[Math.floor(x / 28) % 21] +
          t[x % 28],
        range[3],
      ];
    }

    return [range[2] + " (assigned range)", range[3]];
  }

  function render() {
    rows.replaceChildren();

    const points = Array.from(input.value);

    if (points.length > 256) {
      $("inspect-summary").textContent = "Please use at most 256 code points.";
      return;
    }

    const count =
      typeof Intl.Segmenter === "function"
        ? [
            ...new Intl.Segmenter(undefined, {
              granularity: "grapheme",
            }).segment(input.value),
          ].length
        : null;

    $("inspect-summary").textContent =
      `${points.length} code points; ` +
      `${input.value.length} UTF-16 code units` +
      (count === null
        ? ""
        : `; ${count} grapheme clusters (browser segmentation)`) +
      ".";

    for (const ch of points) {
      const n = ch.codePointAt(0);
      const [name, cat] = info(n);

      const block =
        db?.blocks.find((b) => n >= b[0] && n <= b[1])?.[2] ||
        (db ? "No block" : "");

      const invalid = n >= 0xd800 && n <= 0xdfff;

      const bytes = invalid
        ? "Invalid scalar"
        : [...new TextEncoder().encode(ch)]
            .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
            .join(" ");

      const utf16 = Array.from({ length: ch.length }, (_, i) =>
        h(ch.charCodeAt(i)),
      ).join(" ");

      const display =
        invalid || /^[CZ]/.test(cat) || /[\p{C}\p{Z}]/u.test(ch)
          ? "(not displayed)"
          : /^M/.test(cat)
            ? "\u25CC" + ch
            : ch;

      const tr = document.createElement("tr");

      [
        display,
        "U+" + h(n),
        name,
        block,
        cat,
        bytes,
        utf16,
        invalid ? "Invalid scalar" : "&#x" + h(n) + ";",
        "\\u{" + h(n) + "}",
      ].forEach((value, i) => {
        const td = document.createElement("td");
        td.textContent = value;

        if (i === 0) td.className = "inspect-glyph";

        tr.append(td);
      });

      rows.append(tr);
    }
  }

  input.addEventListener("input", render);

  $("inspect-convert").addEventListener("click", () => {
    const parts = codes.value
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);

    if (!parts.length || parts.length > 256) {
      $("inspect-feedback").textContent =
        "Enter 1 to 256 hexadecimal code points.";
      return;
    }

    const parsed = parts.map((p) =>
      /^(?:U\+|0x)?[0-9a-f]{1,6}$/i.test(p)
        ? parseInt(p.replace(/^(U\+|0x)/i, ""), 16)
        : NaN,
    );

    if (
      parsed.some(
        (n) =>
          !Number.isInteger(n) || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff),
      )
    ) {
      $("inspect-feedback").textContent =
        "Invalid Unicode scalar. Try U+0041 U+1F600.";
      return;
    }

    input.value = String.fromCodePoint(...parsed);
    $("inspect-feedback").textContent = "Converted to text.";
    render();
  });

  $("inspect-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      $("inspect-feedback").textContent = "Copied text.";
    } catch {
      input.focus();
      input.select();

      $("inspect-feedback").textContent = "Copy the selected text manually.";
    }
  });

  $("inspect-clear").addEventListener("click", () => {
    input.value = codes.value = "";
    $("inspect-feedback").textContent = "";

    render();
    input.focus();
  });

  render();

  fetch("/data/unicode18/inspector.json")
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .then((data) => {
      db = data;
      render();
    })
    .catch(() => {
      failed = true;
      render();
    });
}

/* =========================================
   GENERATE PAGES
   ========================================= */

async function main() {
  const template = read("symbols_pages/writing_symbols.html");

  let header = read("header.html");
  let landing = read("symbols.html");

  const [raw, blockText, emojiText, license] = await Promise.all(
    Object.keys(SOURCES).map(get),
  );

  const db = parseUCD(raw);

  db.blocks = blockText.split(/\r?\n/).flatMap((line) => {
    const m = line.match(/^([A-F0-9]+)\.\.([A-F0-9]+)\s*;\s*(.+?)(?:\s*#.*)?$/);

    return m ? [[parseInt(m[1], 16), parseInt(m[2], 16), m[3].trim()]] : [];
  });

  if (db.blocks.length < 200 || !license.includes("UNICODE LICENSE")) {
    throw Error("Invalid Blocks or license data");
  }

  const aliases = {
    0x1d11e: "treble clef",
    0x1d121: "alto clef tenor clef",
    0x1d122: "bass clef",
    0x2625: "Egyptian ankh",
    0x2800: "blank cell no dots",
  };

  function card(n, alias = "") {
    const entry = db.chars[n];

    if (!entry || /^[CZ]/.test(entry[1]) || entry[0].startsWith("<")) {
      return null;
    }

    return {
      ns: [n],
      name: titleCase(entry[0]),
      official: entry[0],
      alias: (alias + " " + (aliases[n] || "")).trim(),
      mark: entry[1].startsWith("M"),
    };
  }

  function range(a, b, filter = () => true) {
    const out = [];

    for (let n = a; n <= b; n++) {
      const c = card(n);

      if (c && filter(c)) out.push(c);
    }

    return out;
  }

  const pick = (...numbers) =>
    numbers
      .map((n) => (Array.isArray(n) ? card(n[0], n[1]) : card(n)))
      .filter(Boolean);

  const shape = (c) =>
    /STAR|CIRCLE|SQUARE|DIAMOND|TRIANGLE|RECTANGLE|PENTAGON|HEXAGON|OCTAGON|PARALLELOGRAM|LOZENGE|RHOMBUS/.test(
      c.official,
    ) && !/ARROW|CIRCLED (LATIN|DIGIT|NUMBER)/.test(c.official);

  const pages = [
    /* 1. Emoji Symbols */

    [
      "emoji_symbols",
      "Emoji Symbols",
      "emoji_symbols",
      "Copy signs, keycaps, warning symbols, arrow buttons, religious emblems and coloured shapes.",
      parseEmoji(emojiText),
    ],

    /* 2. Musical Symbols */

    [
      "musical_symbols",
      "Musical Symbols",
      "music_note",
      "Copy music notes, clefs, accidentals and other Unicode musical notation symbols.",
      [
        ["Common musical symbols", range(0x2669, 0x266f)],
        ["Western musical notation", range(0x1d100, 0x1d1ff)],
        ["Byzantine musical notation", range(0x1d000, 0x1d0ff)],
        ["Ancient Greek musical notation", range(0x1d200, 0x1d24f)],
      ],
    ],

    /* 3. Chess and Game Symbols */

    [
      "chess_and_game_symbols",
      "Chess and Game Symbols",
      "casino",
      "Copy chess pieces, playing cards, dice, dominoes, mahjong, draughts and shogi pieces.",
      [
        ["Chess", range(0x2654, 0x265f)],
        ["Extended chess and game pieces", range(0x1fa00, 0x1fa6f)],
        ["Card suits", range(0x2660, 0x2667)],
        ["Playing cards", range(0x1f0a0, 0x1f0ff)],
        ["Dice", range(0x2680, 0x2685)],
        ["Dominoes", range(0x1f030, 0x1f09f)],
        ["Mahjong", range(0x1f000, 0x1f02f)],
        [
          "Draughts and shogi",
          pick(0x26c0, 0x26c1, 0x26c2, 0x26c3, 0x2616, 0x2617),
        ],
      ],
    ],

    /* 4. Geometric Shapes */

    [
      "geometric_shapes",
      "Geometric Shapes",
      "category",
      "Copy circles, squares, triangles, diamonds, stars, blocks and other geometric symbols.",
      [
        ["Geometric shapes", range(0x25a0, 0x25ff)],
        ["Extended geometric shapes", range(0x1f780, 0x1f7ff)],
        ["Block elements", range(0x2580, 0x259f)],
        [
          "Additional shapes and stars",
          [
            ...range(0x2600, 0x26ff, shape),
            ...range(0x2700, 0x27bf, shape),
            ...range(0x2b00, 0x2bff, shape),
          ],
        ],
      ],
    ],

    /* 5. Phonetic Symbols */

    [
      "phonetic_symbols",
      "Phonetic Symbols",
      "record_voice_over",
      "Copy IPA letters, phonetic extensions, modifier letters and combining diacritics. Not every character is a standard IPA symbol.",
      [
        [
          "Common Latin phonetic letters",
          [
            ...range(0x61, 0x7a),
            ...pick(
              0xe6,
              0xe7,
              0xf0,
              0xf8,
              0x131,
              0x14b,
              0x153,
              0x1c0,
              0x1c1,
              0x1c2,
              0x1c3,
              0x3b2,
              0x3b8,
              0x3c7,
            ),
          ],
        ],
        ["IPA extensions", range(0x0250, 0x02af)],
        ["Spacing modifier letters", range(0x02b0, 0x02ff)],
        ["Phonetic extensions", range(0x1d00, 0x1d7f)],
        ["Phonetic extensions supplement", range(0x1d80, 0x1dbf)],
        ["Latin extended-F", range(0x10780, 0x107bf)],
        ["Latin extended-G", range(0x1df00, 0x1dfff)],
        ["Combining diacritics", range(0x0300, 0x036f)],
      ],
    ],

    /* 6. Religious and Cultural Symbols */

    [
      "religious_and_cultural_symbols",
      "Religious and Cultural Symbols",
      "diversity_3",
      "Copy a selection of religious signs, cultural emblems and traditional symbols. Meanings vary across traditions and contexts.",
      [
        [
          "Religious and philosophical signs",
          pick(
            [0x271d, "Christian cross"],
            0x271e,
            0x271f,
            0x2720,
            0x2625,
            0x2626,
            0x2627,
            0x2628,
            0x2629,
            0x262b,
            [0x262a, "Islam crescent"],
            [0x2721, "Judaism Jewish star"],
            [0x2638, "Buddhism dharma wheel"],
            [0x262f, "Taoism Daoism"],
            [0x0950, "Hinduism Om Aum"],
            0x0ad0,
            0x0f00,
            [0x0a74, "Sikhism Ik Onkar"],
            0x1f549,
            0x1f548,
            0x1f547,
            0x1f546,
            0x2670,
            0x2671,
          ),
        ],
        [
          "Places and devotional objects",
          pick(
            0x26ea,
            0x26e9,
            0x1f54b,
            0x1f54c,
            0x1f54d,
            0x1f54e,
            0x1f6d0,
            0x1f6d5,
            0x1f4ff,
            0x1fa94,
            0x1f9ff,
            0x1faac,
          ),
        ],
        [
          "Cultural celebrations and emblems",
          pick(
            0x1f38b,
            0x1f38d,
            0x1f38e,
            0x1f38f,
            0x1f390,
            0x1f391,
            0x1f3ee,
            0x1f96e,
            0x1f9e7,
            0x1f9e8,
            0x1f384,
            0x1f383,
            0x1f54a,
            0x269c,
            0x1f33f,
          ),
        ],
      ],
    ],

    /* 7. Braille Patterns */

    [
      "braille_patterns",
      "Braille Patterns",
      "grid_on",
      "Copy all 256 six-dot and eight-dot Unicode Braille patterns, including the blank cell.",
      [
        ["Six-dot Braille patterns", range(0x2800, 0x283f)],
        ["Extended eight-dot Braille patterns", range(0x2840, 0x28ff)],
      ],
    ],

    /* 8. Unicode Character Inspector */

    [
      "unicode_character_inspector",
      "Unicode Character Inspector",
      "manage_search",
      "Inspect text, emoji sequences, Unicode names, code points, UTF-8 bytes, UTF-16 units and character escapes.",
      null,
    ],
  ];

  /* Reuse the existing Writing Symbols page layout */

  const searchStart = template.indexOf(
    '        <div class="row mb-4"><div class="col-12"><section class="card symbol-search-card',
  );

  const tileStart = template.indexOf(
    '        <div class="row mb-4" data-symbol-row',
  );

  const helpStart = template.indexOf(
    '        <div class="row"><div class="col-12"><div class="card instruction-card',
  );

  const footerStart = template.indexOf("    </div></div>\n</main>", helpStart);

  if (
    !(
      searchStart > 0 &&
      tileStart > searchStart &&
      helpStart > tileStart &&
      footerStart > helpStart
    )
  ) {
    throw Error("Writing Symbols template changed. No files written.");
  }

  const oldTitle = template.match(/<title>(.*?)<\/title>/)[1];

  const oldDescription = template.match(
    /<meta name="description" content="([^"]*)"/,
  )[1];

  /* =========================================
     LOCAL UNICODE WEBFONTS
     ========================================= */

  const fonts = `<style>
    @font-face {
      font-family: PWEmojiCollection;
      src: url('/styles/fonts/Noto-COLRv1.ttf') format('truetype');
      font-display: swap;
    }

    @font-face {
      font-family: PWGlyphBMP;
      src: url('/styles/fonts/unifont-18.0.02.otf') format('opentype');
      font-display: swap;
      unicode-range: U+0-FFFF;
    }

    @font-face {
      font-family: PWGlyphUpper;
      src: url('/styles/fonts/unifont_upper-18.0.02.otf') format('opentype');
      font-display: swap;
      unicode-range: U+10000-10FFFF;
    }

    #symbol-page .symbol-grid .letter, .inspect-glyph {
      font-family: "Noto Sans Symbols 2", "Noto Sans Symbols",
        "Noto Music", "Segoe UI Symbol", Arial,
        PWGlyphBMP, PWGlyphUpper, sans-serif;
      font-weight: 400;
    }

    #symbol-page .symbol-grid .emoji-glyph {
      font-family: PWEmojiCollection, "Apple Color Emoji",
        "Segoe UI Emoji", "Noto Color Emoji",
        PWGlyphBMP, PWGlyphUpper, sans-serif;
    }

    .inspect-glyph {
      font-family: PWEmojiCollection, "Noto Sans Symbols 2",
        "Noto Sans Symbols", "Segoe UI Symbol", Arial,
        PWGlyphBMP, PWGlyphUpper, sans-serif;
      font-size: 1.75rem;
      unicode-bidi: isolate;
    }

    #inspect-text {
      font-family: Roboto, Arial, PWEmojiCollection,
        PWGlyphBMP, PWGlyphUpper, sans-serif;
    }
  </style>`;

  const note =
    "Some Unicode characters may not display correctly in other applications or on older devices, depending on font and Unicode support.";

  const inspectorHTML = `
    <section class="card p-3 p-md-4 mb-4" data-book-ad-early>

      <label for="inspect-text" class="form-label">
        Paste or type text
      </label>

      <textarea class="form-control" id="inspect-text"
        rows="3" maxlength="1024"
        placeholder="Try a letter, emoji or symbol"></textarea>

      <div class="mt-3">
        <button class="btn btn-primary" type="button" id="inspect-copy">
          Copy text
        </button>
        <button class="btn btn-outline-secondary" type="button"
          id="inspect-clear">Clear</button>
      </div>

      <label for="inspect-codes" class="form-label mt-3">
        Or enter hexadecimal code points
      </label>

      <div class="input-group">
        <input class="form-control" id="inspect-codes"
          placeholder="U+0041 U+1F600" maxlength="2048">
        <button class="btn btn-outline-secondary"
          type="button" id="inspect-convert">
          Convert to text
        </button>
      </div>

      <p class="small mt-3 mb-1"
        id="inspect-feedback" role="status"></p>

      <p class="small mb-1"
        id="inspect-summary" aria-live="polite"></p>

      <p class="small text-muted mb-0"
        data-unicode-compatibility-note>${note}</p>
    </section>

    <section class="card p-3 mb-4">
      <h2 class="h5">Character details</h2>

      <p class="small">
        One row per code point. A dotted circle is added for display
        of combining marks only. Names for algorithmic ranges may be
        shown as range labels.
      </p>

      <div class="table-responsive">
        <table class="table table-striped align-middle">
          <thead>
            <tr>${[
              "Character",
              "Code point",
              "Name",
              "Block",
              "Category",
              "UTF-8 (hex)",
              "UTF-16 (hex)",
              "HTML entity",
              "JS escape",
            ]
              .map((t) => `<th scope="col">${t}</th>`)
              .join("")}</tr>
          </thead>
          <tbody id="inspect-rows"></tbody>
        </table>
      </div>
    </section>`;

  const newPages = [];

  for (const [slug, title, icon, desc, groups] of pages) {
    let head = template
      .slice(0, searchStart)
      .replaceAll(oldTitle, esc(title + " | Pangram World"))
      .replaceAll(oldDescription, esc(desc))
      .replaceAll("writing_symbols.html", slug + ".html")
      .replace(
        /<meta name="keywords" content="[^"]*">/,
        `<meta name="keywords" content="${esc(
          title + ", " + desc + ", Unicode, copy and paste",
        )}">`,
      )
      .replace(/(<h1\b[^>]*>)[\s\S]*?<\/h1>/, `$1${esc(title)}</h1>`)
      .replace("</head>", fonts + "\n</head>");

    let body = "";
    let count = 0;

    if (groups) {
      const seen = new Set();

      for (const [name, cards] of groups) {
        const tiles = [];

        for (const entry of cards) {
          const value = entry.ns.map(glyph).join("");

          if (seen.has(value)) continue;

          seen.add(value);

          const points = entry.ns.map(cp).join(" ");
          const rawHex = entry.ns.map(hex).join(" ");
          const label = entry.name;

          const search =
            `${value} ${label} ${entry.official} ` +
            `${entry.alias || ""} ${name} ${points} ${rawHex}`;

          tiles.push(`
            <button type="button"
              class="alphabet-key"
              data-copy-symbol="${esc(value)}"
              data-search="${esc(search)}"
              title="${esc(label + " | " + points)}"
              aria-label="${esc("Copy " + label + " (" + points + ")")}">
              <span class="letter${entry.emoji ? " emoji-glyph" : ""}"
                aria-hidden="true">${esc(
                  (entry.mark ? "\u25CC" : "") + value,
                )}</span>
              <span class="name">${esc(label)}</span>
            </button>
          `);
        }

        if (tiles.length) {
          body += `
            <div class="row mb-4" data-symbol-row${count ? "" : " data-book-ad-early"}>
              <div class="col-12">
                <section class="card alphabet-card">
                  <h2 class="card-header text-center h6 mb-0">
                    ${esc(name)}
                  </h2>
                  <div class="card-body symbol-grid">
                    ${tiles.join("\n")}
                  </div>
                </section>
              </div>
            </div>
          `;
        }

        count += tiles.length;
      }

      if (!count) {
        throw Error("No symbols generated for " + slug);
      }

      body =
        template
          .slice(searchStart, tileStart)
          .replace(
            /placeholder="Try copyright,[^"]*"/,
            'placeholder="Name, symbol or Unicode code point"',
          )
          .replace(
            /(<p class="small mt-3 mb-1" id="symbol-count"[^>]*>).*?<\/p>/,
            `$1${count} tiles</p>`,
          ) + body;
    } else {
      body = inspectorHTML;
    }

    const help = `
      <div class="row">
        <div class="col-12">
          <div class="card instruction-card text-center p-4">
            <div class="card-body">
              <h2 class="card-title h5">How to use</h2>

              <p>${
                groups
                  ? "Select a tile to copy its exact Unicode character or sequence. Search by name, symbol or code point. Combining marks are shown with a dotted circle that is not copied."
                  : "Paste text or enter hexadecimal code points. The table examines each code point separately, even inside a composite emoji. Text is processed locally in your browser."
              }${
                slug === "braille_patterns"
                  ? " Braille patterns represent dot combinations, not a universal mapping to letters. The blank pattern is not an ordinary space."
                  : ""
              }</p>

              <p>
                <a href="/symbols.html">All symbols</a> |
                <a href="https://www.unicode.org/charts/"
                   target="_blank" rel="noopener noreferrer">
                  Unicode charts
                </a> |
                <a href="/data/unicode18/LICENSE.txt">
                  Unicode data licence
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>`;

    const footer = template
      .slice(footerStart)
      .replace(
        "writing_symbols.js",
        groups ? "unicode_collections.js" : "unicode_character_inspector.js",
      );

    const url = `/symbols_pages/${slug}.html`;

    put(url.slice(1), head + body + help + footer);

    newPages.push({ slug, title, icon, desc, url });

    console.log(`${title}: ${groups ? count + " cards" : "interactive tool"}`);
  }

  /* Reuse existing clipboard and search functionality */

  const originalJS = read("scripts/symbols/writing_symbols.js");

  const newJS = originalJS.replace(
    /const fold = \(text\) =>[\s\S]*?\.toLowerCase\(\);/,
    'const fold = (text) => text.normalize("NFC").toLowerCase();',
  );

  if (newJS === originalJS) {
    throw Error("Search script pattern changed");
  }

  put("scripts/symbols/unicode_collections.js", newJS);

  put(
    "scripts/symbols/unicode_character_inspector.js",
    `(${inspector.toString()})();\n`,
  );

  put("data/unicode18/inspector.json", JSON.stringify(db));
  put("data/unicode18/LICENSE.txt", license);

  put(
    "data/unicode18/README.txt",
    "Unicode 18.0.0 data, derived from:\n" +
      Object.values(SOURCES).join("\n") +
      "\nSee LICENSE.txt.\n",
  );

  /* =========================================
     UPDATE NAVIGATION
     ========================================= */

  let generalAnchor = "writing_symbols.html";

  for (const p of newPages) {
    if (!header.includes(p.slug + ".html")) {
      const anchor =
        p.slug === "emoji_symbols" ? "emoji_tools.html" : generalAnchor;

      const lines = header.split("\n");

      const index = lines.findIndex((l) => l.includes(anchor));

      if (index < 0) {
        throw Error("Header anchor missing: " + anchor);
      }

      lines.splice(
        index + (p.slug === "emoji_symbols" ? 0 : 1),
        0,
        `                                        <li><a class="dropdown-item" href="${p.url}"><span class="material-symbols-outlined" aria-hidden="true">${p.icon}</span> ${esc(p.title)}</a></li>`,
      );

      header = lines.join("\n");
    }

    if (p.slug !== "emoji_symbols") {
      generalAnchor = p.slug + ".html";
    }
  }

  /* =========================================
     UPDATE SYMBOLS LANDING PAGE
     ========================================= */

  const cards = newPages
    .filter((p) => !landing.includes(p.slug + ".html"))
    .map(
      (p) => `
      <div class="col-12 col-sm-6 col-lg-4 col-xl-3 d-flex">
        <article class="quick-start-card w-100 p-3 d-flex flex-column align-items-start">
          <div class="quick-start-icon" aria-hidden="true">
            <span class="material-symbols-outlined">${p.icon}</span>
          </div>

          <h3>${esc(p.title)}</h3>
          <p>${esc(p.desc)}</p>

          <a class="station-button mt-auto"
            href="${p.url}"
            aria-label="Open ${esc(p.title)}">
            ${
              p.slug === "unicode_character_inspector"
                ? "Open inspector"
                : "Browse symbols"
            }
          </a>
        </article>
      </div>
    `,
    );

  const landingAnchor =
    "                    </div>\n" +
    "                </section>\n" +
    '                <section class="about-closing-card';

  if (cards.length) {
    if (!landing.includes(landingAnchor)) {
      throw Error("Landing page anchor missing");
    }

    landing = landing.replace(
      landingAnchor,
      cards.join("\n") + "\n" + landingAnchor,
    );
  }

  put("header.html", header);
  put("symbols.html", landing);

  /* Check the local fonts */

  for (const font of [
    "Noto-COLRv1.ttf",
    "unifont-18.0.02.otf",
    "unifont_upper-18.0.02.otf",
  ]) {
    const f = path.join(ROOT, "styles/fonts", font);

    if (!fs.existsSync(f) || fs.statSync(f).size < 10000) {
      console.warn("FONT MISSING OR TOO SMALL:", font);
    }
  }

  /* =========================================
     PREVIEW AND APPLY
     ========================================= */

  const changes = [];

  for (const [file, content] of pending) {
    const full = path.join(ROOT, file);
    const exists = fs.existsSync(full);

    if (exists && read(file) === content.replace(/\r\n/g, "\n")) {
      continue;
    }

    if (exists && !["header.html", "symbols.html"].includes(file)) {
      throw Error("Refusing to overwrite existing file: " + file);
    }

    changes.push([full, content]);

    console.log(`${exists ? "UPDATE" : "CREATE"}: ${file}`);
  }

  console.log(`${changes.length} files to change.`);

  if (!APPLY) {
    return console.log(
      "PREVIEW ONLY: no project files changed. Run again with --apply.",
    );
  }

  for (const [file, content] of changes) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, "utf8");
  }

  console.log("Applied. Run: node scripts/generate-sitemap.js");
}

main().catch((error) => {
  console.error(error.message);

  console.error(
    "If a download failed, set PW_UNICODE_DATA to a folder containing these four files:",
  );

  for (const [name, url] of Object.entries(SOURCES)) {
    console.error(`${name}: ${url}`);
  }

  process.exitCode = 1;
});
