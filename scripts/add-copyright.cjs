/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const root = path.resolve(__dirname, "..");
const apply = process.argv.includes("--apply");

// ========================================
// COPYRIGHT NOTICE
// ========================================

const notice = [
  "Pangram World",
  "Copyright © 2026 Paul S. Davis",
  "All rights reserved.",
  "https://www.pangram-world.com",
  "See LICENSE for usage permissions.",
];

// ========================================
// WEBSITE DIRECTORIES
// ========================================

const htmlFolders = [
  "alphabet_pages",
  "equations",
  "font_pages",
  "phys_pages",
  "symbols_pages",
  "tools_pages",
];

// ========================================
// EXCLUDE THIRD-PARTY LIBRARIES
// ========================================

const excludedDirs = new Set([
  "node_modules",
  "vendor",
  "vendors",
  "third-party",
  "third_party",
  "lib",
  "libs",
  "dist",
  "build",
  "handlebars",
  "katex",
  "html-to-image",
  "fonts",
]);

const excludedFiles = new Set([
  "bootstrap.bundle.js",
  "bootstrap.css",
  "katex.js",
  "katex.css",
  "katex.scss",
  "auto-render.js",
  "fonts.scss",
]);

// ========================================
// VALIDATE REPOSITORY
// ========================================

if (
  !fs.existsSync(path.join(root, "index.html")) ||
  !fs.existsSync(path.join(root, "scripts", "generate-sitemap.js")) ||
  !fs.existsSync(path.join(root, "LICENSE"))
) {
  throw Error("Place this file in Pangram-World/scripts/.");
}

// ========================================
// FIND ELIGIBLE FILES
// ========================================

const files = [];

function scan(folder, extensions, recursive = true) {
  if (!fs.existsSync(folder)) return;

  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const name = entry.name.toLowerCase();
    const full = path.join(folder, entry.name);

    if (name.startsWith(".") || entry.isSymbolicLink()) continue;

    if (entry.isDirectory()) {
      if (recursive && !excludedDirs.has(name)) {
        scan(full, extensions);
      }

      continue;
    }

    if (
      !entry.isFile() ||
      full === __filename ||
      excludedFiles.has(name) ||
      /\.min\./i.test(name)
    )
      continue;

    if (extensions.includes(path.extname(name))) {
      files.push(full);
    }
  }
}

// Root HTML pages

scan(root, [".html"], false);

// Website page directories

for (const folder of htmlFolders) {
  scan(path.join(root, folder), [".html"]);
}

// JavaScript and stylesheets

scan(path.join(root, "scripts"), [".js", ".mjs", ".cjs"]);

scan(path.join(root, "styles"), [".css", ".scss"]);

// ========================================
// PREPARE COPYRIGHT UPDATES
// ========================================

const changes = [];
const review = [];

let already = 0;

for (const file of files.sort()) {
  const relative = path.relative(root, file);
  const original = fs.readFileSync(file);

  let source = original.toString("utf8");

  // Avoid modifying non-UTF-8 files.

  if (!Buffer.from(source, "utf8").equals(original)) {
    review.push(relative + " (not valid UTF-8)");
    continue;
  }

  // Preserve the original byte-order mark.

  const bom = source.startsWith("\uFEFF") ? "\uFEFF" : "";

  if (bom) source = source.slice(1);

  // Preserve Windows or Unix line endings.

  const eol = source.includes("\r\n") ? "\r\n" : "\n";

  const ext = path.extname(file).toLowerCase();

  // Inspect existing copyright comments.

  const prefix = source.slice(0, 4096);

  const comments =
    prefix.match(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|^\s*\/\/[^\r\n]*/gm) || [];

  // Do not duplicate our existing notice.

  if (comments.some((c) => notice.every((line) => c.includes(line)))) {
    already++;
    continue;
  }

  // Preserve other existing copyright notices.

  if (
    comments.some((c) =>
      /copyright|@license|SPDX-License-Identifier|all rights reserved|licensed under/i.test(
        c,
      ),
    )
  ) {
    review.push(relative + " (existing copyright or licence comment)");

    continue;
  }

  // ========================================
  // CREATE THE APPROPRIATE COMMENT
  // ========================================

  const header =
    ext === ".html"
      ? ["<!--", ...notice.map((s) => "    " + s), "-->"].join(eol)
      : ["/*", ...notice.map((s) => " * " + s), " */"].join(eol);

  // Preserve declarations that must appear first.

  let first = "";

  if (ext === ".html") {
    first = source.match(/^\s*<!doctype\b[^>]*>/i)?.[0] || "";
  } else if (ext === ".css" || ext === ".scss") {
    first = source.match(/^@charset\s+['"][^'"]+['"]\s*;/i)?.[0] || "";
  } else {
    first = source.match(/^#![^\r\n]*/)?.[0] || "";
  }

  const updated = first
    ? bom + first + eol + header + eol + source.slice(first.length)
    : bom + header + eol + eol + source;

  changes.push({
    file,
    relative,
    original,
    updated,
  });
}

// ========================================
// REPORT
// ========================================

console.log("Files inspected: " + files.length);
console.log("Already marked: " + already);
console.log("Notices to add: " + changes.length);
console.log("Files requiring review: " + review.length);

for (const item of review) {
  console.log("REVIEW: " + item);
}

// ========================================
// PREVIEW OR APPLY
// ========================================

if (!apply) {
  console.log("Preview only. No files modified.");
  console.log("Run again with --apply to install the notices.");
} else if (changes.length) {
  // Back up every affected file outside the repository.

  const backup = fs.mkdtempSync(path.join(os.tmpdir(), "pw-copyright-"));

  for (const c of changes) {
    const destination = path.join(backup, c.relative);

    fs.mkdirSync(path.dirname(destination), { recursive: true });

    fs.writeFileSync(destination, c.original);
  }

  console.log("Original files backed up to: " + backup);

  // Ensure files have not changed during scanning.

  for (const c of changes) {
    if (!fs.readFileSync(c.file).equals(c.original)) {
      throw Error("File changed during scan: " + c.relative);
    }
  }

  // Install copyright notices.

  for (const c of changes) {
    fs.writeFileSync(c.file, c.updated, "utf8");
  }

  console.log("SUCCESS: Added " + changes.length + " copyright notices.");
} else {
  console.log("No changes needed.");
}
