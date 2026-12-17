"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");

const root = process.cwd();
const apply = process.argv.includes("--apply");

const mainPath = "scripts/main.js";
const latexPath = "scripts/equations/latex_generator_partial.js";
const partialPath = "equations/partials/latex_generator_partial.html";

const files = execFileSync("git", ["ls-files", "-z"], {
  cwd: root,
  encoding: "utf8",
})
  .split("\0")
  .filter(Boolean);

const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

const changes = new Map();

function update(file, next) {
  if (read(file) !== next) {
    changes.set(file, next);
  }
}

function replaceRequired(text, pattern, replacement, label) {
  if (!pattern.test(text)) {
    throw new Error("Expected code not found: " + label);
  }

  return text.replace(pattern, () => replacement);
}

function preserveEol(original, replacement) {
  return original.includes("\r\n")
    ? replacement.replace(/\r?\n/g, "\r\n")
    : replacement.replace(/\r\n/g, "\n");
}

// ========================================
// VALIDATE PROJECT
// ========================================

for (const p of [
  "package.json",
  "package-lock.json",
  "header.html",
  "footer.html",
  mainPath,
  latexPath,
  partialPath,
]) {
  if (!fs.existsSync(path.join(root, p))) {
    throw new Error("Required project file missing: " + p);
  }
}

// Header and footer must be ordinary static HTML.

for (const p of ["header.html", "footer.html"]) {
  if (read(p).includes("{{")) {
    throw new Error("Unexpected template expression in " + p);
  }
}

// Validate the four supported LaTeX template fields.

const partial = read(partialPath);

const placeholders = [...partial.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(
  (m) => m[1],
);

const allowed = new Set(["ns", "title", "subtitle", "placeholder"]);

if (
  new Set(placeholders).size !== 4 ||
  placeholders.some((p) => !allowed.has(p)) ||
  partial.replace(/\{\{\s*(\w+)\s*\}\}/g, "").includes("{{")
) {
  throw new Error(
    "The shared LaTeX partial contains unexpected template expressions.",
  );
}

// ========================================
// 1. HEADER AND FOOTER
// ========================================

const oldMain = read(mainPath);

let main = oldMain;

if (main.includes("Handlebars.compile")) {
  main = replaceRequired(
    main,
    /\/\/ Handlebars Script - Every Page Requires\.\. \/\//,
    "// Shared header and footer loader",
    "main.js header comment",
  );

  main = replaceRequired(
    main,
    /const html = templateSource\.includes\("\{\{"\)\s*\? Handlebars\.compile\(templateSource\)\(\)\s*:\s*templateSource;\s*document\.getElementById\(target\)\.innerHTML = html;/,
    "document.getElementById(target).innerHTML = templateSource;",
    "main.js template loader",
  );
}

update(mainPath, main);

// ========================================
// 2. SHARED LATEX GENERATOR
// ========================================

const oldLatex = read(latexPath);

let latex = oldLatex;

if (latex.includes("Handlebars.compile")) {
  // Remove the Handlebars requirement.

  latex = replaceRequired(
    latex,
    /    if \(typeof Handlebars === "undefined"\) \{\s*throw new Error\("Handlebars is not loaded\."\);\s*\}\r?\n\r?\n/,
    "",
    "Handlebars availability check",
  );

  // Native template rendering.
  // Existing HTML and generator functionality are preserved.

  const nativeRenderer = `const templateSource = await fetchTemplate(settings.templatePath);

    // Parse the trusted static partial using a native HTML template.
    const template = document.createElement("template");
    template.innerHTML = templateSource;

    const values = {
      ns: settings.ns,
      title: settings.title,
      subtitle: settings.subtitle,
      placeholder: settings.placeholder,
    };

    // Bind only the four supported fields as DOM text or attributes.
    // Values are never interpreted as HTML or executable templates.
    const bind = text => text.replace(
      /\\{\\{(ns|title|subtitle|placeholder)\\}\\}/g,
      (_, key) => String(values[key] ?? ""),
    );

    for (const element of template.content.querySelectorAll("*")) {
      for (const attribute of Array.from(element.attributes)) {
        const value = bind(attribute.value);

        if (value !== attribute.value) {
          element.setAttribute(attribute.name, value);
        }
      }
    }

    const walker = document.createTreeWalker(
      template.content,
      NodeFilter.SHOW_TEXT,
    );

    while (walker.nextNode()) {
      const node = walker.currentNode;
      node.nodeValue = bind(node.nodeValue);
    }

    mount.replaceChildren(template.content);`;

  latex = replaceRequired(
    latex,
    /const templateSource = await fetchTemplate\(settings\.templatePath\);\s*const template = Handlebars\.compile\(templateSource\);\s*mount\.innerHTML = template\(\{\s*ns: settings\.ns,\s*title: settings\.title,\s*subtitle: settings\.subtitle,\s*placeholder: settings\.placeholder,\s*\}\);/,
    preserveEol(oldLatex, nativeRenderer),
    "LaTeX template renderer",
  );
} else if (!latex.includes("mount.replaceChildren(template.content)")) {
  throw new Error("Unknown LaTeX template renderer.");
}

update(latexPath, latex);

// ========================================
// 3. REMOVE THE BROWSER LIBRARY REFERENCES
// ========================================

const vendorPrefixes = [
  "node_modules/",
  "scripts/handlebars/",
  "scripts/katex/",
  "scripts/html-to-image/",
  "scripts/vendor/",
];

const authored = (p) => !vendorPrefixes.some((prefix) => p.startsWith(prefix));

const scriptTag =
  /^[ \t]*<script\b[^>]*\bsrc\s*=\s*["'](?:\.\.\/|\/)scripts\/handlebars\/dist\/handlebars\.min\.js(?:\?[^"']*)?["'][^>]*>\s*<\/script>(?:[ \t]*<!--Must Come First-->)?[ \t]*(?:\r?\n|$)/gim;

let removed = 0;
let versionedMain = 0;
let versionedLatex = 0;

for (const file of files.filter((p) => p.endsWith(".html") && authored(p))) {
  const original = read(file);

  let next = original.replace(scriptTag, () => {
    removed++;
    return "";
  });

  // Refresh only the two changed JavaScript files.
  // Preserve all script loading order and attributes.

  next = next.replace(
    /(\bsrc\s*=\s*["'](?:\.\.\/|\/)scripts\/main\.js)(["'])/g,
    (_, prefix, quote) => {
      versionedMain++;
      return prefix + "?v=20261217-native" + quote;
    },
  );

  next = next.replace(
    /(\bsrc\s*=\s*["'](?:\.\.\/|\/)scripts\/equations\/latex_generator_partial\.js)(["'])/g,
    (_, prefix, quote) => {
      versionedLatex++;
      return prefix + "?v=20261217-native" + quote;
    },
  );

  update(file, next);
}

// ========================================
// 4. VALIDATE BEFORE WRITING
// ========================================

new vm.Script(main, {
  filename: mainPath,
});

new vm.Script(latex, {
  filename: latexPath,
});

// Confirm no author-owned HTML or ordinary JS still
// references the Handlebars browser library.

for (const file of files.filter(
  (p) => /\.(html|js|mjs)$/.test(p) && authored(p),
)) {
  const source = changes.get(file) ?? read(file);

  if (
    /\bHandlebars\s*\./.test(source) ||
    /\btypeof\s+Handlebars\b/.test(source) ||
    /scripts\/handlebars\//i.test(source)
  ) {
    throw new Error("Remaining Handlebars reference: " + file);
  }
}

console.log("Handlebars script tags removed:", removed);
console.log("Main script URLs refreshed:", versionedMain);
console.log("LaTeX script URLs refreshed:", versionedLatex);
console.log("Shared partial HTML preserved:", partialPath);
console.log("JavaScript syntax checks: passed");

for (const file of changes.keys()) {
  console.log("UPDATE:", file);
}

console.log("Files to change:", changes.size);

// ========================================
// 5. PREVIEW OR APPLY
// ========================================

if (!apply) {
  console.log("Preview only. No project files changed.");
} else {
  for (const [file, contents] of changes) {
    fs.writeFileSync(path.join(root, file), contents, "utf8");
  }

  console.log("Native template migration complete.");

  console.log(
    "Next: uninstall the npm package and remove its unused browser copy.",
  );
}
