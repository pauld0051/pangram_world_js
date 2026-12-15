/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import {
  calculateSigFigs,
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

const $ = (id) => document.getElementById(id);

const keys = ["P", "V", "I", "R"];

const names = {
  P: "Power",
  V: "Potential difference",
  I: "Current",
  R: "Resistance",
};

const base = {
  P: "W",
  V: "V",
  I: "A",
  R: "Ω",
};

const cache = {};
const calculated = new Set();
const previousUnit = {};

const input = (k) => $("ep-" + k);
const unit = (k) => $("ep-unit-" + k);
const factor = (k) => Number(unit(k).value);
const raw = String.raw;

// ========================================
// READ AND VALIDATE INPUTS
// ========================================

function read(k, f = factor(k)) {
  const text = input(k).value.trim().replace(/−/g, "-").replace(/,/g, ".");

  if (!text) {
    delete cache[k];
    return null;
  }

  if (cache[k]?.text === text && cache[k].factor === f) {
    return cache[k];
  }

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
    throw Error(`${names[k]}: enter a valid number.`);
  }

  const n = Number(text);
  const si = n * f;

  if (
    !Number.isFinite(si) ||
    (n === 0 && /[1-9]/.test(text.split(/[eE]/)[0])) ||
    (n !== 0 && si === 0) ||
    Math.abs(si) > 1e12 ||
    (si !== 0 && Math.abs(si) < 1e-12)
  ) {
    throw Error(
      `${names[k]} is outside the supported SI range (10⁻¹² to 10¹², or zero).`,
    );
  }

  if (si < 0 || (k === "R" && si === 0)) {
    throw Error(
      k === "R"
        ? "Resistance must be positive."
        : `${names[k]} must be non-negative.`,
    );
  }

  return (cache[k] = {
    text,
    factor: f,
    si,
    original: text,
  });
}

// ========================================
// SOLVE ALL SIX INPUT COMBINATIONS
// ========================================

function solve(known) {
  const { P, V, I, R } = known;

  const pair = keys.filter((k) => k in known).join("");

  // Zero values without a known resistance
  // may be inconsistent or indeterminate.

  if (!pair.includes("R") && Object.values(known).includes(0)) {
    if (Object.values(known).every((v) => v === 0)) {
      throw Error(
        "Two zero values cannot determine the resistance. Enter a known positive resistance instead.",
      );
    }

    throw Error(
      "These values are inconsistent for a finite, positive resistance.",
    );
  }

  const t = (n) => texNumber(formatPlainNumber(n));

  const rows = {
    // Power and voltage

    PV: () => [
      ["I", raw`\frac{P}{V}`, raw`\frac{${t(P)}}{${t(V)}}`, P / V],

      ["R", raw`\frac{V^2}{P}`, raw`\frac{(${t(V)})^2}{${t(P)}}`, (V * V) / P],
    ],

    // Power and current

    PI: () => [
      ["V", raw`\frac{P}{I}`, raw`\frac{${t(P)}}{${t(I)}}`, P / I],

      ["R", raw`\frac{P}{I^2}`, raw`\frac{${t(P)}}{(${t(I)})^2}`, P / (I * I)],
    ],

    // Power and resistance

    PR: () => [
      ["V", raw`\sqrt{PR}`, raw`\sqrt{${t(P)}\times${t(R)}}`, Math.sqrt(P * R)],

      [
        "I",
        raw`\sqrt{\frac{P}{R}}`,
        raw`\sqrt{\frac{${t(P)}}{${t(R)}}}`,
        Math.sqrt(P / R),
      ],
    ],

    // Voltage and current

    VI: () => [
      ["P", "VI", raw`${t(V)}\times${t(I)}`, V * I],

      ["R", raw`\frac{V}{I}`, raw`\frac{${t(V)}}{${t(I)}}`, V / I],
    ],

    // Voltage and resistance

    VR: () => [
      ["I", raw`\frac{V}{R}`, raw`\frac{${t(V)}}{${t(R)}}`, V / R],

      ["P", raw`\frac{V^2}{R}`, raw`\frac{(${t(V)})^2}{${t(R)}}`, (V * V) / R],
    ],

    // Current and resistance

    IR: () => [
      ["V", "IR", raw`${t(I)}\times${t(R)}`, I * R],

      ["P", "I^2R", raw`(${t(I)})^2\times${t(R)}`, I * I * R],
    ],
  };

  return rows[pair]();
}

// ========================================
// NUMBER FORMATTING
// ========================================

function texNumber(text) {
  return String(text).replace(
    /e([+-]?\d+)$/i,
    (_, e) => raw`\times 10^{${Number(e)}}`,
  );
}

function format(...args) {
    return scientificInput(decimalFormat(...args));
}
function decimalFormat(n, originals) {
  const sf = Math.min(15, findLeastSigFigs(originals));

  return $("sigFigCheckbox").checked && sf && n !== 0
    ? formatToSigFigs(n, sf)
    : formatPlainNumber(n);
}

// ========================================
// SOLUTION STATUS
// ========================================

function message(text, error = false) {
  $("ep-status").textContent = text;

  $("ep-status-box").classList.toggle("bg-light", !error);

  $("ep-status-box").classList.toggle("bg-danger-subtle", error);

  $("ep-status-box").classList.toggle("border-danger", error);
}

// ========================================
// CLEAR PREVIOUS CALCULATED VALUES
// ========================================

function clearResults() {
  for (const k of calculated) {
    input(k).value = "";

    input(k).readOnly = false;

    input(k).classList.remove("calculated-value");

    $("ep-label-" + k).textContent = `${names[k]} (${k})`;
  }

  calculated.clear();

  $("ep-working").replaceChildren();

  $("ep-results").hidden = true;

  $("ep-copy-feedback").textContent = "";
}

// ========================================
// WORKED CALCULATIONS AND RAW LATEX
// ========================================

function addWorking(k, formula, substitution, value, originals) {
  const unitTex = k === "R" ? "\\Omega" : base[k];

  const latex = raw`${k}=${formula}=${substitution}\approx ${texNumber(format(value, originals))}\,\mathrm{${unitTex}}`;

  const card = document.createElement("div");

  card.className = "ep-equation";

  const heading = document.createElement("strong");

  heading.textContent = names[k];

  const math = document.createElement("div");

  math.className = "ep-math my-2";

  math.textContent = latex;

  if (window.katex) {
    window.katex.render(latex, math, {
      throwOnError: false,
    });
  }

  const details = document.createElement("details");

  const summary = document.createElement("summary");

  summary.textContent = "Raw LaTeX";

  const code = document.createElement("code");

  code.textContent = latex;

  details.append(summary, code);

  card.append(heading, math, details);

  $("ep-working").append(card);
}

// ========================================
// MAIN CALCULATION
// ========================================

function update() {
  clearResults();

  try {
    const known = {};
    const originals = [];

    for (const k of keys) {
      const entry = read(k);

      if (entry) {
        known[k] = entry.si;

        originals.push(entry.original);
      }
    }

    const count = Object.keys(known).length;

    if (count < 2) {
      return message(`Enter two known quantities (${count}/2 entered).`);
    }

    if (count > 2) {
      throw Error("Leave two quantities blank.");
    }

    const rows = solve(known);

    // Validate numerical results before
    // populating any calculated fields.

    for (const [k, , , n] of rows) {
      if (!Number.isFinite(n) || !Number.isFinite(n / factor(k))) {
        throw Error("Result outside the supported numerical range.");
      }
    }

    const values = { ...known };

    // Populate both missing quantities.

    for (const [k, formula, substitution, n] of rows) {
      values[k] = n;

      input(k).value = format(n / factor(k), originals);

      input(k).readOnly = true;

      input(k).classList.add("calculated-value");

      $("ep-label-" + k).textContent = `${names[k]} (${k}) · calculated`;

      calculated.add(k);

      addWorking(k, formula, substitution, n, originals);
    }

    // Display all four results in SI units.

    for (const k of keys) {
      $("ep-result-" + k).textContent = `${scientificText(format(
        values[k],
        calculated.has(k) ? originals : [cache[k].original],
      ))} ${base[k]}`;
    }

    $("ep-results").hidden = false;

    message(`${rows.map((r) => names[r[0]]).join(" and ")} calculated.`);
  } catch (error) {
    clearResults();

    message(error.message, true);
  }
}

// ========================================
// INPUT EVENTS AND UNIT CONVERSIONS
// ========================================

for (const k of keys) {
  previousUnit[k] = factor(k);

  input(k).addEventListener("input", () => {
    if (calculated.has(k)) return;

    delete cache[k];

    update();
  });

  unit(k).addEventListener("change", () => {
    const old = previousUnit[k];
    const next = factor(k);

    try {
      if (!calculated.has(k)) {
        const entry = read(k, old);

        if (entry) {
          const sf = Math.min(15, calculateSigFigs(entry.original));

          const converted = entry.si / next;

          input(k).value =
            sf && converted !== 0
              ? formatToSigFigs(converted, sf)
              : formatPlainNumber(converted);

          // Preserve the original physical
          // quantity and measurement precision.

          cache[k] = {
            ...entry,

            text: input(k).value,

            factor: next,
          };
        }
      }

      previousUnit[k] = next;

      update();
    } catch (error) {
      unit(k).value = String(old);

      message(error.message, true);
    }
  });

  // Copy calculated quantities.

  input(k).addEventListener("click", async () => {
    if (!calculated.has(k)) return;

    try {
      await navigator.clipboard.writeText(input(k).value);

      $("ep-copy-feedback").textContent = "Value copied.";
    } catch {
      input(k).select();

      $("ep-copy-feedback").textContent = "Value selected for manual copying.";
    }
  });
}

// ========================================
// RESET
// ========================================

function reset() {
  clearResults();

  for (const k of keys) {
    input(k).value = "";

    unit(k).value = "1";

    previousUnit[k] = 1;

    delete cache[k];
  }
}

// ========================================
// SIGNIFICANT FIGURES
// ========================================

$("sigFigCheckbox").addEventListener("change", update);

$("ep-form").addEventListener("submit", (event) => event.preventDefault());

// ========================================
// CLEAR BUTTON
// ========================================

$("clearButton").addEventListener("click", () => {
  reset();

  update();
});

// ========================================
// LOAD EXAMPLE
// ========================================

$("ep-example").addEventListener("click", () => {
  reset();

  input("V").value = "12.0";

  input("R").value = "6.00";

  update();
});

// ========================================
// INITIALISE
// ========================================

update();
