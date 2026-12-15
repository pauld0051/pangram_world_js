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
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");

const apply = process.argv.includes("--apply");

const marker = "scientificNotationCheckbox";

const moduleName = "scientific_notation.js";

// ========================================
// SUPPORTED CALCULATORS
// ========================================

const plans = {
  "a_0/a.1.0_average_velocity": "average",

  "a_0/a.1_kinematics": "kinematics",

  "a_0/a.2.1a_static_friction_horizontal": "format",

  "a_0/a.2.1b_kinetic_friction_horizontal": "format",

  "a_0/a.2.1c_forces_on_slope": "slope",

  "a_0/a.2.1f_stokes_drag": "standard",

  "a_0/a.2.3_hookes_law": "standard",

  "a_0/a.2.5_buoyant_force": "standard",

  "a_0/a.2.6_force_due_to_gravity": "standard",

  "a_0/a.2.9_newtons_second_law": "standard",

  "a_0/a.2_projectile_motion": "projectile",

  "b_0/b.5.1_internal_resistance": "internal",

  "b_0/b.5.2_resistivity": "resistivity",

  "b_0/b.5.3_resistors": "resistors",

  "b_0/b.5.4_electrical_power": "power",

  "c_0/c.1.2_period": "period",

  "c_0/c.1.3_spring": "spring",
};

// ========================================
// FILE UTILITIES
// ========================================

const abs = (file) => path.join(root, file);

const read = (file) => fs.readFileSync(abs(file), "utf8");

const exists = (file) => fs.existsSync(abs(file));

const eol = (source) => (source.includes("\r\n") ? "\r\n" : "\n");

// ========================================
// SAFE PATTERN REPLACEMENT
// ========================================

function replaceOne(source, pattern, replacement, label) {
  const n = [...source.matchAll(pattern)].length;

  if (n !== 1) {
    throw Error(`${label}: expected 1 match, found ${n}`);
  }

  return source.replace(pattern, replacement);
}

// ========================================
// JAVASCRIPT SYNTAX CHECK
// ========================================

function syntaxCheck(source, file) {
  const r = spawnSync(process.execPath, ["--input-type=module", "--check"], {
    input: source,
    encoding: "utf8",
  });

  if (r.status !== 0) {
    throw Error(
      `${file}: JavaScript syntax check failed\n${r.stderr || r.error}`,
    );
  }
}

// ========================================
// INSTALL HTML TOGGLE
// ========================================

function patchHtml(source, file, kind) {
  const nl = eol(source);

  const sigId = kind === "resistors" ? "rc-sig" : "sigFigCheckbox";

  const pattern =
    /<div\b[^>]*class=["'][^"']*\bcalculator-toggle\b[^"']*["'][^>]*>[\s\S]*?<\/div>/g;

  return replaceOne(
    source,
    pattern,
    (old) => {
      if (!new RegExp(`\\bid=["']${sigId}["']`).test(old)) {
        throw Error(`${file}: significant-figures control not recognised`);
      }

      return [
        '<div class="d-flex flex-wrap gap-2 mb-4 align-items-start">',

        old.replace(/\bmb-[34]\b/, ""),

        '    <div class="calculator-toggle">',

        `        <input class="form-check-input" type="checkbox" id="${marker}">`,

        `        <label class="form-check-label" for="${marker}">Scientific notation</label>`,

        "    </div>",

        "</div>",
      ].join(nl);
    },
    file + " toggle",
  );
}

// ========================================
// INSTALL JAVASCRIPT FORMATTING
// ========================================

function patchJs(source, file, kind) {
  const nl = eol(source);

  const one = (re, replacement) => {
    source = replaceOne(source, re, replacement, file + " " + re);
  };

  const assignment = (re) => one(re, "$1scientificInput($2);");

  const text = (re) => one(re, (_, expr) => "${scientificText(" + expr + ")}");

  // Wrap an existing display formatter
  // without changing its rounding.

  const wrapFormat = () =>
    one(
      /function format\(n,\s*(sources|raws|originals)\)\s*\{/g,

      (_, args) =>
        [
          "function format(...args) {",

          "    return scientificInput(decimalFormat(...args));",

          "}",

          `function decimalFormat(n, ${args}) {`,
        ].join(nl),
    );

  // ========================================
  // INDIVIDUAL CALCULATOR PATCHES
  // ========================================

  switch (kind) {
    case "average":
      assignment(
        /(fields\[missing\]\.value\s*=\s*)(n\s*===\s*0\s*\?[^;]+?formatPlainNumber\(n\));/g,
      );

      break;

    case "standard":
      assignment(
        /(fields\[k\]\.value\s*=\s*)(n\s*===\s*0\s*\?[^;]+?formatPlainNumber\(n\));/g,
      );

      break;

    case "kinematics":
      one(
        /fields\[k\]\.value\s*=\s*text;/g,
        "fields[k].value = scientificInput(text);",
      );

      text(/\$\{(display\(r,\s*k\))\}/g);

      break;

    case "format":
      wrapFormat();

      break;

    case "slope":
      one(
        /const fmt\s*=\s*\(n,\s*sources\)\s*=>\s*\{/g,

        "const fmt = (...args) => scientificInput(decimalFmt(...args));" +
          nl +
          "const decimalFmt = (n, sources) => {",
      );

      break;

    case "projectile":
      assignment(
        /(field\.value\s*=\s*)(value\s*===\s*0\s*\?[^;]+?formatPlainNumber\(value\));/g,
      );

      break;

    case "internal":
      assignment(
        /(fields\[k\]\.value\s*=\s*)(formatPlainNumber\(converted\));/g,
      );

      assignment(
        /(fields\[k\]\.value\s*=\s*)(formatToSigFigs\(rounded,\s*count\));/g,
      );

      assignment(
        /(fields\[k\]\.value\s*=\s*)(formatToSigFigs\(converted,\s*Math\.min\(15,\s*digits\)\));/g,
      );

      break;

    case "resistivity":
      one(
        /fields\[k\]\.value\s*=\s*output;/g,
        "fields[k].value = scientificInput(output);",
      );

      text(
        /\$\{(format\(areaToGeometry\(area,\s*["']area["'],\s*["']mm2["']\),\s*raws\))\}/g,
      );

      text(
        /\$\{(format\(areaToGeometry\(area,\s*["']diameter["'],\s*["']mm["']\),\s*raws\))\}/g,
      );

      break;

    case "resistors":
      assignment(
        /(output\.input\.value\s*=\s*)(fmt\(result\s*\/\s*Number\(output\.unit\.value\)\));/g,
      );

      text(/\$\{(fmt\(result\s*\/\s*Number\(output\.unit\.value\)\))\}/g);

      one(
        /td\.textContent\s*=\s*(fmt\(x,\s*col\s*!==\s*0\));/g,
        "td.textContent = scientificText($1);",
      );

      one(/rounded\s*\?\s*fmt\(n\)/g, "rounded ? scientificInput(fmt(n))");

      break;

    case "power":
      wrapFormat();

      text(
        /\$\{(format\(\s*values\[k\]\s*,\s*calculated\.has\(k\)\s*\?\s*originals\s*:\s*\[cache\[k\]\.original\]\s*,?\s*\))\}/g,
      );

      break;

    case "period":
      one(
        /fields\[k\]\.value\s*=\s*outputs\[k\];/g,
        "fields[k].value = scientificInput(outputs[k]);",
      );

      break;

    case "spring":
      assignment(
        /(fields\[missing\]\.value\s*=\s*)(sig\.checked\s*&&\s*sf\s*>\s*0\s*\?[^;]+?formatPlainNumber\(n\));/g,
      );

      break;

    default:
      throw Error("Unknown patch: " + kind);
  }

  // ========================================
  // IMPORT SHARED UTILITY
  // ========================================

  one(
    /^import\s*\{[^}]*\}\s*from\s*["']\.\.\/\.\.\/utils\/sig_fig_util\.js["'];/gm,

    (match) =>
      match +
      nl +
      'import { scientificInput, scientificText } from "../../utils/scientific_notation.js";',
  );

  syntaxCheck(source, file);

  return source;
}

// ========================================
// MAIN INSTALLER
// ========================================

function main() {
  if (!exists("index.html") || !exists("scripts/utils/" + moduleName)) {
    throw Error("Wrong directory or missing scripts/utils/" + moduleName);
  }

  syntaxCheck(read("scripts/utils/" + moduleName), moduleName);

  const changes = [];
  const errors = [];

  let already = 0;
  let optional = 0;

  // ========================================
  // PREFLIGHT VALIDATION
  // ========================================

  for (const [stem, kind] of Object.entries(plans)) {
    const name = path.basename(stem);

    const html = `phys_pages/${name}.html`;

    const js = `scripts/calculators/${stem}.js`;

    try {
      if (kind === "power" && !exists(html) && !exists(js)) {
        console.log("NOT PRESENT YET: " + name);

        optional++;

        continue;
      }

      const h = read(html);

      const j = read(js);

      const hDone = h.includes(marker);

      const jDone = j.includes(moduleName);

      if (hDone && jDone) {
        console.log("ALREADY INSTALLED: " + name);

        already++;

        continue;
      }

      if (hDone || jDone) {
        throw Error("Partial installation. Review first.");
      }

      const hNew = patchHtml(h, html, kind);

      const jNew = patchJs(j, js, kind);

      changes.push({
        file: html,
        original: h,
        updated: hNew,
      });

      changes.push({
        file: js,
        original: j,
        updated: jNew,
      });

      console.log("READY: " + name);
    } catch (error) {
      errors.push(name + ": " + error.message);
    }
  }

  // ========================================
  // REPORT UNSUPPORTED CALCULATORS
  // ========================================

  const supported = new Set(
    Object.keys(plans).map((p) => path.basename(p) + ".html"),
  );

  const unmodified = fs
    .readdirSync(abs("phys_pages"))
    .filter((p) => p.endsWith(".html") && !supported.has(p));

  if (unmodified.length) {
    console.log("OUTSIDE THIS INSTALLER: " + unmodified.join(", "));
  }

  // ========================================
  // ABORT IF ANY VALIDATION FAILED
  // ========================================

  if (errors.length) {
    console.error("\nVALIDATION FAILED. No files written.");

    errors.forEach((e) => console.error(e));

    process.exitCode = 1;

    return;
  }

  console.log(`\nCalculators ready: ${changes.length / 2}`);

  console.log(`Already installed: ${already}`);

  console.log(`Optional calculator not present: ${optional}`);

  console.log(`Files to modify: ${changes.length}`);

  // ========================================
  // PREVIEW MODE
  // ========================================

  if (!apply || !changes.length) {
    console.log(
      apply ? "No changes needed." : "PREVIEW ONLY. No files written.",
    );

    return;
  }

  // ========================================
  // VERIFY ORIGINAL FILES
  // ========================================

  for (const c of changes) {
    if (read(c.file) !== c.original) {
      throw Error("File changed: " + c.file);
    }
  }

  // ========================================
  // CREATE BACKUPS
  // ========================================

  const backup = fs.mkdtempSync(path.join(os.tmpdir(), "pw-scientific-"));

  for (const c of changes) {
    const destination = path.join(backup, c.file);

    fs.mkdirSync(path.dirname(destination), { recursive: true });

    fs.copyFileSync(abs(c.file), destination);
  }

  console.log("Backup: " + backup);

  // ========================================
  // APPLY CHANGES
  // ========================================

  try {
    for (const c of changes) {
      fs.writeFileSync(abs(c.file), c.updated, "utf8");
    }
  } catch (error) {
    // Restore originals if writing fails.

    for (const c of changes) {
      fs.copyFileSync(path.join(backup, c.file), abs(c.file));
    }

    throw Error("Write failed; originals restored: " + error.message);
  }

  console.log(`SUCCESS: ${changes.length / 2} calculators updated.`);
}

// ========================================
// EXECUTE
// ========================================

try {
  main();
} catch (error) {
  console.error(error.message);

  process.exitCode = 1;
}
