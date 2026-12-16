const fs = require("node:fs");
const path = require("node:path");

const apply = process.argv.includes("--apply");

const FOLDERS = ["symbols_pages", "alphabet_pages", "font_pages"];

const MESSAGE =
  "Some Unicode characters may not display correctly in other applications " +
  "or on older devices, depending on font and Unicode support.";

const MARKER = "data-unicode-compatibility-note";
const pending = [];

let skipped = 0;

// ========================================
// OUTDATED EMOJI VERSION STATEMENTS
// ========================================

const outdated = {
  "emoji_faces.html": [
    "This collection includes face and expression emojis through Emoji 15.1; the newest additions are omitted to reduce missing-glyph boxes.",
  ],
  "emoji_foods.html": [
    "The collection covers Emoji 15.1 food and drink, with related plant and aquatic symbols.",
  ],
  "emoji_objects.html": ["This collection uses Emoji 15.1 and earlier."],
  "emoji_people.html": ["This collection uses Emoji 15.1 and earlier."],
  "emoji_tools.html": ["This collection uses Emoji 15.1 and earlier."],
  "emoji_travel_and_places.html": [
    "This collection uses established emojis from Emoji 15.1 and earlier.",
  ],
  "emoji_weather.html": [
    "This collection uses established emojis from Emoji 15.1 and earlier.",
  ],
};

// ========================================
// CREATE COMPATIBILITY NOTE
// ========================================

function makeNote(classes) {
  return `<p class="${classes}" ${MARKER}>${MESSAGE}</p>`;
}

function insertAfter(html, match, classes) {
  const nl = html.includes("\r\n") ? "\r\n" : "\n";

  const lineStart = html.lastIndexOf("\n", match.index) + 1;

  const indent = html.slice(lineStart, match.index).match(/^[ \t]*/)[0];

  const end = match.index + match[0].length;

  return html.slice(0, end) + nl + indent + makeNote(classes) + html.slice(end);
}

// ========================================
// PROCESS PAGES
// ========================================

for (const folder of FOLDERS) {
  const directory = path.join(__dirname, folder);

  for (const entry of fs.readdirSync(directory, {
    withFileTypes: true,
  })) {
    if (!entry.isFile() || !entry.name.endsWith(".html")) continue;

    const file = path.join(directory, entry.name);
    const original = fs.readFileSync(file, "utf8");

    // Skip redirects and pages already containing the note.

    if (
      /<meta\b[^>]*http-equiv\s*=\s*["']refresh["']/i.test(original) ||
      original.includes(MARKER)
    ) {
      skipped++;
      continue;
    }

    let html = original;
    let placement = "";

    // Remove outdated version claims from recently updated emoji pages.

    if (folder === "symbols_pages") {
      for (const sentence of outdated[entry.name] || []) {
        html = html.replace(sentence + " ", "").replace(sentence, "");
      }
    }

    // ========================================
    // PERIODIC TABLE
    // ========================================

    if (entry.name === "periodic_table.html") {
      const anchor = '<div class="pt-legend mb-3"';
      const index = html.indexOf(anchor);

      if (index < 0) {
        throw new Error("Missing periodic table anchor");
      }

      const nl = html.includes("\r\n") ? "\r\n" : "\n";

      html =
        html.slice(0, index) +
        makeNote("small text-muted mb-3 pt-no-print") +
        nl +
        html.slice(index);

      placement = "filter area";
    } else {
      const search = /<input\b[^>]*\btype=["']search["'][^>]*>/i.exec(html);

      // ========================================
      // PAGES WITH SEARCH CONTROLS
      // ========================================

      if (search) {
        const afterSearch = search.index + search[0].length;

        const nearby = html.slice(afterSearch, afterSearch + 4000);

        const status =
          /<p\b[^>]*\brole=["']status["'][^>]*>[\s\S]*?<\/p>/i.exec(nearby);

        if (!status) {
          throw new Error("Search status not found: " + file);
        }

        status.index += afterSearch;

        html = insertAfter(html, status, "small text-muted mt-2 mb-0");

        placement = "search area";

        // ========================================
        // TEXT AND FRACTION GENERATORS
        // ========================================
      } else if (
        folder === "font_pages" ||
        entry.name === "fraction_gen.html"
      ) {
        const helper =
          /<div\b[^>]*class=["'][^"']*\bhelper-text\b[^"']*["'][^>]*>[\s\S]*?<\/div>/i.exec(
            html,
          );

        if (!helper) {
          throw new Error("Input guidance not found: " + file);
        }

        html = insertAfter(html, helper, "small text-muted mt-2 mb-0");

        placement = "input guidance";

        // ========================================
        // ALPHABET AND OTHER SYMBOL PAGES
        // ========================================
      } else {
        const lead =
          /<p\b[^>]*class=["'][^"']*\blead\b[^"']*["'][^>]*>[\s\S]*?<\/p>/i.exec(
            html,
          );

        if (!lead) {
          throw new Error("Heading introduction not found: " + file);
        }

        html = insertAfter(html, lead, "small text-light mt-2 mb-0");

        placement = "heading";
      }
    }

    pending.push({ file, html });

    console.log("READY: " + folder + "/" + entry.name + " (" + placement + ")");
  }
}

// ========================================
// REPORT AND APPLY
// ========================================

console.log("\nPages to update: " + pending.length);
console.log("Skipped: " + skipped);

if (apply) {
  for (const { file, html } of pending) {
    fs.writeFileSync(file, html, "utf8");
  }

  console.log("Applied.");
} else {
  console.log("Preview only. No files changed.");
}
