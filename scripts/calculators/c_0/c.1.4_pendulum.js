/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import {
  convertTime,
  convertDisplacement,
  convertAcceleration,
} from "../../utils/units.js";
import {
  calculateSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput } from "../../utils/scientific_notation.js";
import { gravityByCode } from "../../utils/gravity_presets.js";

const keys = ["T", "L", "g"];
const names = { T: "Period", L: "Pendulum length", g: "Gravity" };
const base = { T: "s", L: "m", g: "ms2" };
const converters = {
  T: convertTime,
  L: convertDisplacement,
  g: convertAcceleration,
};
const tau = 2 * Math.PI;

const latexUnits = {
  micros: "\\mu\\mathrm{s}",
  ms: "\\mathrm{ms}",
  s: "\\mathrm{s}",
  min: "\\mathrm{min}",
  hr: "\\mathrm{h}",
  mm: "\\mathrm{mm}",
  cm: "\\mathrm{cm}",
  m: "\\mathrm{m}",
  km: "\\mathrm{km}",
  ms2: "\\mathrm{m\\,s^{-2}}",
  gal: "\\mathrm{cm\\,s^{-2}}",
  g: "g_0",
};

function normalise(text) {
  return String(text).trim().replace(/−/g, "-").replace(/,/g, ".");
}

function readNumber(text) {
  const raw = normalise(text);

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) {
    throw Error(
      "Enter a valid number using a decimal point, comma or scientific notation.",
    );
  }

  const n = Number(raw);

  if (!Number.isFinite(n) || n <= 0) {
    throw Error("All quantities must be positive and finite.");
  }

  return n;
}

function convert(k, value, from, to) {
  const n = converters[k](value, from, to);

  if (!Number.isFinite(n) || n <= 0) {
    throw Error("Value outside the supported range.");
  }

  return n;
}

// ========================================
// PHYSICS ENGINE
// ========================================

export function solvePendulum(known) {
  const supplied = keys.filter((k) => Object.hasOwn(known, k));

  if (supplied.length !== 2 || Object.keys(known).length !== 2) {
    throw Error("Enter exactly two known quantities.");
  }

  for (const k of supplied) {
    if (!Number.isFinite(known[k]) || known[k] < 1e-80 || known[k] > 1e80) {
      throw Error(names[k] + " must be between 1e-80 and 1e80 in SI units.");
    }
  }

  const missing = keys.find((k) => !supplied.includes(k));
  const v = { ...known };

  if (missing === "T") v.T = tau * Math.sqrt(v.L / v.g);
  if (missing === "L") v.L = v.g * (v.T / tau) ** 2;
  if (missing === "g") v.g = v.L / (v.T / tau) ** 2;

  if (!Number.isFinite(v[missing]) || v[missing] <= 0) {
    throw Error("Calculated value outside the supported range.");
  }

  return { missing, values: v };
}

// ========================================
// LATEX FORMATTING
// ========================================

function latexNumber(text, group = false) {
  const n = scientificInput(String(text));
  const m = n.match(/^([+-]?(?:\d+\.?\d*|\.\d+))e([+-]?\d+)$/i);

  if (!m) return n;

  const value = String.raw`${m[1]}\times10^{${Number(m[2])}}`;

  return group ? String.raw`\left(${value}\right)` : value;
}

// ========================================
// CALCULATOR INTERFACE
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const fields = Object.fromEntries(keys.map((k) => [k, $("input" + k)]));
  const units = Object.fromEntries(keys.map((k) => [k, $("unit" + k)]));
  const previous = Object.fromEntries(keys.map((k) => [k, units[k].value]));

  const sig = $("sigFigCheckbox");
  const preset = $("gravityPreset");
  const form = $("pendulumForm");
  const cache = new Map();

  let locked = null;

  // Gravity presets

  for (const [code, [name, value]] of Object.entries(gravityByCode)) {
    preset.add(new Option(name + " (" + value + " m s⁻²)", code));
  }

  function render(el, latex) {
    el.textContent = latex;

    if (window.katex) {
      window.katex.render(latex, el, {
        displayMode: true,
        throwOnError: false,
      });
    }
  }

  document
    .querySelectorAll("[data-equation]")
    .forEach((el) => render(el, el.dataset.equation));

  function status(text, error = false) {
    $("pendulumStatusHeading").textContent = error
      ? "Check your inputs"
      : "Solution status";

    $("pendulumStatus").textContent = text;

    $("pendulumStatusBox").classList.toggle("bg-danger-subtle", error);
    $("pendulumStatusBox").classList.toggle("border-danger", error);
    $("pendulumStatusBox").classList.toggle("bg-light", !error);
  }

  function read(k, unit = units[k].value) {
    const display = fields[k].value.trim();

    if (!display) {
      cache.delete(k);
      return null;
    }

    const old = cache.get(k);

    if (old?.display === display && old.unit === unit) return old;

    const raw = normalise(display);

    const entry = {
      display,
      raw,
      unit,
      originalUnit: unit,
      originalDisplay: display,
      si: convert(k, readNumber(raw), unit, base[k]),
    };

    cache.set(k, entry);

    return entry;
  }

  function clearResult() {
    if (locked !== null) fields[locked].value = "";

    locked = null;

    for (const k of keys) {
      fields[k].readOnly = false;
      fields[k].classList.remove("bg-success-subtle", "border-success");

      $("copy" + k).disabled = true;

      $("role" + k).textContent = fields[k].value.trim() ? "Known value" : "";
    }

    preset.disabled = false;

    $("workedEquation").classList.add("d-none");
    $("latexPanel").classList.add("d-none");
    $("workedLatex").value = "";

    $("solutionHint").textContent =
      "Enter two known values to see the substituted equation in SI units.";

    $("copyFeedback").textContent = "";
    $("latexFeedback").textContent = "";
  }

  // ========================================
  // CALCULATE AND GENERATE WORKED SOLUTION
  // ========================================

  function calculate() {
    clearResult();

    try {
      const known = {};
      const digits = [];

      for (const k of keys) {
        const e = read(k);

        if (!e) continue;

        known[k] = e.si;
        digits.push(calculateSigFigs(e.raw));
      }

      const count = Object.keys(known).length;

      if (count < 2) {
        status("Enter two known quantities (" + count + "/2 entered).");
        return;
      }

      const { missing, values: v } = solvePendulum(known);

      const sf = Math.min(15, ...digits);

      const format = (n) =>
        scientificInput(
          sig.checked && sf > 0 ? formatToSigFigs(n, sf) : formatPlainNumber(n),
        );

      const resultUnit = units[missing].value;

      const result = format(
        convert(missing, v[missing], base[missing], resultUnit),
      );

      // Use SI quantities in the numerical substitution.
      // Preserve the original measurement text when possible.

      const number = (k) => {
        const e = cache.get(k);

        return latexNumber(
          e.originalUnit === base[k]
            ? e.raw
            : String(Number(e.si.toPrecision(15))),
          true,
        );
      };

      let formula, substitution;

      if (missing === "T") {
        formula = String.raw`2\pi\sqrt{\frac{L}{g}}`;

        substitution = String.raw`2\pi\sqrt{\frac{${number("L")}}{${number("g")}}}`;
      } else if (missing === "L") {
        formula = String.raw`g\left(\frac{T}{2\pi}\right)^2`;

        substitution = String.raw`${number("g")}\left(\frac{${number("T")}}{2\pi}\right)^2`;
      } else {
        formula = String.raw`\frac{4\pi^2L}{T^2}`;

        substitution = String.raw`\frac{4\pi^2\left(${number("L")}\right)}{\left(${number("T")}\right)^2}`;
      }

      let latex = String.raw`\begin{aligned}
${missing}&=${formula}\\
&=${substitution}\\
&\approx${latexNumber(format(v[missing]))}\,${latexUnits[base[missing]]}`;

      if (resultUnit !== base[missing]) {
        latex += String.raw`\\
&\approx${latexNumber(result)}\,${latexUnits[resultUnit]}`;
      }

      latex += String.raw`\end{aligned}`;

      fields[missing].value = result;
      locked = missing;

      fields[missing].readOnly = true;
      fields[missing].classList.add("bg-success-subtle", "border-success");

      $("role" + missing).textContent = "Calculated value";
      $("copy" + missing).disabled = false;

      preset.disabled = missing === "g";

      render($("workedEquation"), latex);

      $("workedEquation").classList.remove("d-none");

      $("workedLatex").value = latex;
      $("latexPanel").classList.remove("d-none");

      $("solutionHint").textContent =
        "Values are substituted in SI units. The final result is shown in your selected unit.";

      status(
        names[missing] +
          " calculated. Edit either known value to recalculate, or erase one to solve for a different quantity.",
      );
    } catch (error) {
      status(error.message, true);
    }
  }

  // ========================================
  // COPY FUNCTIONS
  // ========================================

  async function copy(el, feedback, message) {
    try {
      await navigator.clipboard.writeText(el.value);
      feedback.textContent = message;
    } catch {
      el.focus();
      el.select();

      feedback.textContent = "Selected. Press Ctrl+C or Command+C to copy.";
    }
  }

  // ========================================
  // INPUT AND UNIT CHANGE EVENTS
  // ========================================

  for (const k of keys) {
    fields[k].addEventListener("input", () => {
      if (locked === k) return;

      if (k === "g") preset.value = "";

      cache.delete(k);

      calculate();
    });

    units[k].addEventListener("change", () => {
      const before = previous[k];
      const after = units[k].value;

      if (before === after) return;

      if (locked !== k && fields[k].value.trim()) {
        try {
          const e = read(k, before);

          const n = convert(k, e.si, base[k], after);

          fields[k].value =
            after === e.originalUnit ? e.originalDisplay : formatPlainNumber(n);

          cache.set(k, {
            ...e,
            display: fields[k].value,
            unit: after,
          });
        } catch (error) {
          units[k].value = before;
          status(error.message, true);
          return;
        }
      }

      previous[k] = after;

      calculate();
    });

    const copyValue = () => {
      if (locked === k) {
        copy(fields[k], $("copyFeedback"), names[k] + " copied.");
      }
    };

    fields[k].addEventListener("click", copyValue);
    $("copy" + k).addEventListener("click", copyValue);
  }

  // ========================================
  // GRAVITY PRESETS
  // ========================================

  preset.addEventListener("change", () => {
    const selected = gravityByCode[preset.value];

    if (!selected || locked === "g") return;

    fields.g.value = selected[1];
    units.g.value = previous.g = "ms2";

    cache.delete("g");

    calculate();
  });

  // ========================================
  // SIGNIFICANT FIGURES AND SCIENTIFIC NOTATION
  // ========================================

  sig.addEventListener("change", calculate);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    calculate();
  });

  $("copyLatex").addEventListener("click", () => {
    copy($("workedLatex"), $("latexFeedback"), "LaTeX copied.");
  });

  // ========================================
  // CLEAR CALCULATOR
  // ========================================

  $("clearButton").addEventListener("click", () => {
    clearResult();

    form.reset();
    cache.clear();

    keys.forEach((k) => {
      previous[k] = units[k].value;
    });

    calculate();

    fields.T.focus();
  });

  calculate();
}
