/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearWorking, showWorking } from "../../utils/calculator_worked.js";

import { convertForce, convertAcceleration } from "../../utils/units.js";

import {
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

import { attachGravityPresets } from "../../utils/gravity_presets.js";

const keys = ["Fb", "rho", "V", "g"];

const names = {
  Fb: "Buoyant force",
  rho: "Fluid density",
  V: "Displaced volume",
  g: "Gravity",
};

// ========================================
// ARCHIMEDES' PRINCIPLE
// Magnitudes in SI units.
// ========================================

function validate(k, n) {
  const positive = k === "rho" || k === "g";

  if (!Number.isFinite(n) || n < 0 || (positive && n === 0)) {
    throw Error(
      `${names[k]} must be ${positive ? "positive" : "non-negative"}.`,
    );
  }

  if (n !== 0 && (n < 1e-90 || n > 1e90)) {
    throw Error(
      "Quantity outside the supported SI numerical range (1e-90 to 1e90, or zero).",
    );
  }
}

export function solveBuoyancy(known) {
  for (const k of keys) {
    if (Object.hasOwn(known, k)) {
      validate(k, known[k]);
    }
  }

  const missing = keys.filter((k) => !Object.hasOwn(known, k));

  if (missing.length !== 1) {
    throw Error("Enter exactly three known quantities.");
  }

  const unknown = missing[0];

  const { Fb, rho, V, g } = known;

  let value;

  // No displaced fluid means
  // no buoyant force.

  if (V === 0 && Fb !== undefined) {
    if (Fb !== 0) {
      throw Error(
        "A non-zero buoyant force is impossible when no fluid is displaced.",
      );
    }

    return {
      unknown,
      value: null,
      message:
        "Zero displaced volume and zero buoyant force do not uniquely determine density or gravity. Enter a non-zero displaced volume to solve this quantity.",
    };
  }

  switch (unknown) {
    case "Fb":
      value = rho * V * g;
      break;

    case "rho":
      value = Fb / (V * g);
      break;

    case "V":
      value = Fb / (rho * g);
      break;

    case "g":
      value = Fb / (rho * V);
      break;
  }

  if (value === 0 && (unknown === "rho" || unknown === "g")) {
    throw Error(
      `Zero buoyant force with non-zero displaced volume would require zero ${unknown === "rho" ? "fluid density" : "gravity"}. This model requires both to be positive.`,
    );
  }

  validate(unknown, value);

  return { unknown, value };
}

// ========================================
// UNIT CONVERSIONS
// ========================================

function scaled(value, from, to, rates) {
  if (!Object.hasOwn(rates, from) || !Object.hasOwn(rates, to)) {
    throw Error("Unsupported unit.");
  }

  return (value * rates[from]) / rates[to];
}

function convertDensity(value, from, to) {
  return scaled(value, from, to, {
    kgm3: 1,

    gcm3: 1000,

    gml: 1000,
  });
}

function convertVolume(value, from, to) {
  return scaled(value, from, to, {
    m3: 1,

    cm3: 1e-6,

    ml: 1e-6,

    L: 1e-3,
  });
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("buoyantForceForm");

  const sig = $("sigFigCheckbox");

  const fields = {
    Fb: $("inputFb"),

    rho: $("inputRho"),

    V: $("inputV"),

    g: $("inputG"),
  };

  const units = {
    Fb: $("unitFb"),

    rho: $("unitRho"),

    V: $("unitV"),

    g: $("unitG"),
  };

  const base = {
    Fb: "N",

    rho: "kgm3",

    V: "m3",

    g: "ms2",
  };

  const converters = {
    Fb: convertForce,

    rho: convertDensity,

    V: convertVolume,

    g: convertAcceleration,
  };

  const cache = {};

  let locked = null;

  // Attach before registering
  // calculator input events.

  attachGravityPresets(fields.g, units.g);

  const planetSelect = $("inputG-planet-select");

  // ========================================
  // SOLUTION STATUS AND WARNINGS
  // ========================================

  function message(text, kind = "") {
    const error = kind === "error";

    const caution = kind === "warning";

    const attention = error || caution;

    const box = $("buoyantStatusBox");

    const warning = $("buoyantWarning");

    $("solutionState").textContent = text;

    $("buoyantStatusHeading").textContent = error
      ? "Solution status: check your inputs"
      : caution
        ? "Solution status: insufficient information"
        : "Solution status";

    box.classList.toggle("bg-light", !attention);

    box.classList.toggle("bg-danger-subtle", error);

    box.classList.toggle("border-danger", error);

    box.classList.toggle("bg-warning-subtle", caution);

    box.classList.toggle("border-warning", caution);

    box.classList.toggle("border-2", attention);

    $("solutionState").classList.toggle("fw-semibold", attention);

    warning.hidden = !attention;

    warning.className = caution
      ? "alert alert-warning border-warning mb-3"
      : "alert alert-danger border-danger mb-3";

    $("buoyantWarningHeading").textContent = caution
      ? "No unique solution"
      : "Check your inputs";

    $("buoyantWarningText").textContent = attention ? text : "";

    $("buoyantCopyFeedback").textContent = "";

    // A calculated gravity cannot
    // also be a preset.

    if (planetSelect) {
      planetSelect.disabled = locked === "g";

      if (locked === "g") {
        planetSelect.value = "";
      }
    }
  }

  // ========================================
  // READ AND VALIDATE INPUTS
  // ========================================

  function convert(k, n, from, to) {
    const result = converters[k](n, from, to);

    if (!Number.isFinite(result) || (n !== 0 && result === 0)) {
      throw Error("Value outside the supported numerical range.");
    }

    return result;
  }

  function read(k) {
    const text = fields[k].value.trim().replace(/−/g, "-").replace(/,/g, ".");

    const unit = units[k].value;

    if (!text) {
      delete cache[k];

      return null;
    }

    if (cache[k]?.text === text && cache[k].unit === unit) {
      return cache[k];
    }

    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
      throw Error(`${names[k]} must be a valid number.`);
    }

    const n = Number(text);

    if (
      !Number.isFinite(n) ||
      (n === 0 && /[1-9]/.test(text.split(/[eE]/)[0]))
    ) {
      throw Error(`${names[k]} is outside the supported numerical range.`);
    }

    const si = convert(k, n, unit, base[k]);

    validate(k, si);

    return (cache[k] = {
      text,

      unit,

      si,

      raw: text,
    });
  }

  // ========================================
  // CLEAR OLD CALCULATED RESULTS
  // ========================================

  function clearResult() {
    clearWorking(form);
    if (locked !== null) {
      fields[locked].value = "";

      fields[locked].readOnly = false;

      fields[locked].classList.remove("calculated-value");

      delete cache[locked];

      locked = null;
    }
  }

  // ========================================
  // MAIN CALCULATION
  // ========================================

  function calculate() {
    clearResult();

    try {
      const known = {};

      const raws = [];

      for (const k of keys) {
        const entry = read(k);

        if (!entry) continue;

        known[k] = entry.si;

        raws.push(entry.raw);
      }

      const count = Object.keys(known).length;

      if (count < 3) {
        return message(
          `Enter three known quantities (${count}/3 entered). Leave the unknown field blank.`,
        );
      }

      if (count > 3) {
        throw Error(
          "Leave exactly one quantity blank. Clear the default gravity value if you want to calculate gravity.",
        );
      }

      const result = solveBuoyancy(known);

      if (result.value === null) {
        return message(result.message, "warning");
      }

      const k = result.unknown;

      const n = convert(k, result.value, base[k], units[k].value);

      const digits = Math.min(15, findLeastSigFigs(raws));

      fields[k].value =
        scientificInput(n === 0
          ? "0"
          : sig.checked && digits
            ? formatToSigFigs(n, digits)
            : formatPlainNumber(n));

      fields[k].readOnly = true;

      fields[k].classList.add("calculated-value");

      locked = k;
      showWorking(form, "buoyancy", known, {...known, [k]: result.value}, (k,n) => n === 0 ? "0" : sig.checked && digits > 0 ? formatToSigFigs(n, digits) : formatPlainNumber(n));

      message(
        `Solved ${names[k].toLowerCase()}. ${result.value === 0 ? "The calculated quantity is zero. " : ""}A non-zero buoyant force acts upwards, opposite gravity.`,
      );
    } catch (error) {
      clearResult();

      message(error.message, "error");
    }
  }

  // ========================================
  // INPUT EVENTS AND UNIT CONVERSIONS
  // ========================================

  for (const k of keys) {
    fields[k].addEventListener("input", () => {
      if (locked === k) return;

      delete cache[k];

      calculate();
    });

    units[k].addEventListener("change", () => {
      const entry = cache[k];

      if (
        locked !== k &&
        entry &&
        fields[k].value.trim().replace(/−/g, "-").replace(/,/g, ".") === entry.text
      ) {
        try {
          fields[k].value = formatPlainNumber(
            convert(k, entry.si, base[k], units[k].value),
          );

          entry.text = fields[k].value;

          entry.unit = units[k].value;
        } catch (error) {
          units[k].value = entry.unit;

          return message(error.message, "error");
        }
      }

      calculate();
    });

    // Copy a calculated result without
    // replacing its solution status.

    fields[k].addEventListener("click", async () => {
      if (locked !== k) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        $("buoyantCopyFeedback").textContent = "Value copied.";
      } catch {
        fields[k].select();

        $("buoyantCopyFeedback").textContent =
          "Value selected. Press Ctrl+C to copy.";
      }
    });
  }

  // ========================================
  // SIGNIFICANT FIGURES
  // ========================================

  sig.addEventListener("change", calculate);

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    calculate();
  });

  // ========================================
  // RESET CALCULATOR
  // ========================================

  $("clearButton").addEventListener("click", () => {
    clearResult();

    form.reset();

    for (const k of keys) {
      units[k].value = base[k];

      delete cache[k];
    }

    calculate();

    fields.Fb.focus();
  });

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  [
    String.raw`F_b=\rho Vg`,

    String.raw`\rho=\frac{F_b}{Vg}`,

    String.raw`V=\frac{F_b}{\rho g}`,

    String.raw`g=\frac{F_b}{\rho V}`,
  ].forEach((eq, i) => {
    const el = $("equation" + (i + 1));

    if (window.katex) {
      window.katex.render(eq, el, {
        displayMode: true,

        throwOnError: false,
      });
    } else {
      el.textContent = eq;
    }
  });

  calculate();
}
