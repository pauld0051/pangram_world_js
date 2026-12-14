/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");
const FONT_DIR = path.join(ROOT_DIR, "font_pages");

const APPLY = process.argv.includes("--apply");

const files = [
  "alternating_text.html",
  "bold_text.html",
  "circle_text.html",
  "doublestruck_text.html",
  "gothic_text.html",
  "italic_text.html",
  "line_text.html",
  "mirror_text.html",
  "monospace_text.html",
  "sansserif_text.html",
  "script_text.html",
  "serif_text.html",
  "smallcaps_text.html",
  "square_text.html",
  "super_sub_text.html",
  "upsidedown_text.html",
  "wide_text.html",
];

const changes = [];
const warnings = [];

console.log("");
console.log("========================================");
console.log("PANGRAM WORLD - FONT HEADING FIX");
console.log("========================================");
console.log("Mode: " + (APPLY ? "APPLY" : "PREVIEW"));
console.log("");

for (const file of files) {
  const fullPath = path.join(FONT_DIR, file);

  if (!fs.existsSync(fullPath)) {
    warnings.push(`${file}: File not found`);
    continue;
  }

  const html = fs.readFileSync(fullPath, "utf8");

  const mainMatch = html.match(/<main\b[^>]*>[\s\S]*?<\/main\s*>/i);

  if (!mainMatch) {
    warnings.push(`${file}: No main section found`);
    continue;
  }

  const main = mainMatch[0];

  if (/<h1\b/i.test(main)) {
    console.log(`SKIPPED: ${file} - Already has H1`);
    continue;
  }

  // Locate the first heading inside main.

  const heading = main.match(/<(h[1-6])\b([^>]*)>([\s\S]*?)<\/\1\s*>/i);

  if (!heading) {
    warnings.push(`${file}: No heading found`);
    continue;
  }

  if (heading[1].toLowerCase() !== "h2") {
    warnings.push(`${file}: First heading is ${heading[1]}, not H2`);
    continue;
  }

  const original = heading[0];
  const content = heading[3];

  let attributes = heading[2];

  // Preserve existing classes and add Bootstrap h2
  // to retain the original heading size.

  if (/\bclass\s*=\s*(["'])(.*?)\1/i.test(attributes)) {
    attributes = attributes.replace(
      /\bclass\s*=\s*(["'])(.*?)\1/i,
      (match, quote, classes) => {
        const updated = new Set(classes.split(/\s+/).filter(Boolean));

        updated.add("h2");

        return `class=${quote}${[...updated].join(" ")}${quote}`;
      },
    );
  } else {
    attributes += ' class="h2"';
  }

  const replacement = `<h1${attributes}>${content}</h1>`;

  const updatedMain = main.replace(original, () => replacement);

  const updatedHtml = html.replace(main, () => updatedMain);

  changes.push({
    file,
    fullPath,
    updatedHtml,
  });

  console.log(file);
  console.log("  BEFORE: " + original);
  console.log("  AFTER:  " + replacement);
  console.log("");
}

// Stop before writing anything if unexpected
// page structures have been encountered.

if (warnings.length > 0) {
  console.log("WARNINGS:");

  warnings.forEach((warning) => {
    console.log("  - " + warning);
  });

  console.log("");
  console.log("No files modified.");
  console.log("Review warnings before applying.");

  process.exitCode = 1;
} else if (APPLY) {
  for (const change of changes) {
    fs.writeFileSync(change.fullPath, change.updatedHtml, "utf8");
  }

  console.log(`Successfully updated ${changes.length} HTML files.`);
} else {
  console.log(`${changes.length} pages ready to update.`);

  console.log("No files modified.");
  console.log("");
  console.log("To apply the changes, run:");
  console.log("node scripts/fix-font-headings.js --apply");
}

console.log("========================================");
