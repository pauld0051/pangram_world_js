/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearWorking, showWorking } from "../../utils/calculator_worked.js";

import {
  convertTime,
  convertMass,
  convertSpringConstant,
} from "../../utils/units.js";

import {
  calculateSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

// ========================================
// MASS–SPRING SIMPLE HARMONIC MOTION
// ========================================

const keys = ["T", "m", "k"];

const names = {
  T: "Period",
  m: "Oscillating mass",
  k: "Spring constant",
};

const base = {
  T: "s",
  m: "kg",
  k: "Nm",
};

const converters = {
  T: convertTime,
  m: convertMass,
  k: convertSpringConstant,
};

const tau = 2 * Math.PI;

// ========================================
// INTERNATIONAL NUMERICAL INPUT
// ========================================

const normalise = (text) =>
  String(text).trim().replace(/−/g, "-").replace(/,/g, ".");

export function readNumber(text) {
  const s = normalise(text);

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) {
    throw Error(
      "Enter a valid number using a decimal point or comma, or scientific notation.",
    );
  }

  const n = Number(s);

  if (!Number.isFinite(n) || n <= 0) {
    throw Error(
      "Enter a finite, positive value. Zero and negative values are not valid for this model.",
    );
  }

  return n;
}

// ========================================
// SHARED UNIT CONVERSIONS
// ========================================

function convert(k, value, from, to) {
  const n = converters[k](value, from, to);

  if (!Number.isFinite(n) || n <= 0) {
    throw Error("Value or unit conversion outside the supported range.");
  }

  return n;
}

// ========================================
// PHYSICS ENGINE
// Solve from exactly two known SI quantities.
// ========================================

export function solveSpring(known) {
  const supplied = keys.filter((k) => Object.hasOwn(known, k));

  if (supplied.length !== 2 || Object.keys(known).length !== 2) {
    throw Error("Enter exactly two known quantities.");
  }

  for (const k of supplied) {
    if (!Number.isFinite(known[k]) || known[k] < 1e-80 || known[k] > 1e80) {
      throw Error(
        `${names[k]} must be a positive SI value between 1e-80 and 1e80.`,
      );
    }
  }

  const missing = keys.find((k) => !supplied.includes(k));

  const v = { ...known };

  // Calculate period.

  if (missing === "T") {
    v.T = tau * Math.sqrt(v.m / v.k);
  }

  // Calculate oscillating mass.

  if (missing === "m") {
    v.m = v.k * (v.T / tau) ** 2;
  }

  // Calculate spring constant.

  if (missing === "k") {
    v.k = v.m / (v.T / tau) ** 2;
  }

  if (!Number.isFinite(v[missing]) || v[missing] <= 0) {
    throw Error("Calculated value outside the supported range.");
  }

  return {
    missing,
    values: v,
  };
}

// ========================================
// CALCULATOR INTERFACE
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("springForm");

  const sig = $("sigFigCheckbox");

  const fields = Object.fromEntries(keys.map((k) => [k, $("input" + k)]));

  const units = Object.fromEntries(keys.map((k) => [k, $("unit" + k)]));

  const previousUnits = Object.fromEntries(
    keys.map((k) => [k, units[k].value]),
  );

  const cache = new Map();

  let locked = null;

  // ====================================
  // SOLUTION STATUS
  // ====================================

  function status(text, error = false) {
    $("springStatus").textContent = text;

    $("springStatusHeading").textContent = error
      ? "Check your inputs"
      : "Solution status";

    $("springStatusBox").classList.toggle("bg-danger-subtle", error);

    $("springStatusBox").classList.toggle("border-danger", error);

    $("springStatusBox").classList.toggle("bg-light", !error);

    $("springCopyFeedback").textContent = "";
  }

  // ====================================
  // READ MEASUREMENTS
  // Preserve original measurement precision,
  // even after changing units.
  // ====================================

  function read(k, unit = units[k].value) {
    const display = fields[k].value.trim();

    if (!display) {
      cache.delete(k);

      return null;
    }

    const old = cache.get(k);

    if (old?.display === display && old.unit === unit) {
      return old;
    }

    const entry = {
      display,

      raw: normalise(display),

      originalDisplay: display,

      originalUnit: unit,

      unit,

      si: convert(k, readNumber(display), unit, base[k]),
    };

    cache.set(k, entry);

    return entry;
  }

  // ====================================
  // CLEAR OLD CALCULATED RESULTS
  // ====================================

  function clearResult() {
    clearWorking(form);
    if (locked !== null) {
      fields[locked].value = "";

      cache.delete(locked);

      locked = null;
    }

    for (const k of keys) {
      fields[k].readOnly = false;

      fields[k].classList.remove("bg-success-subtle", "border-success");

      $("copy" + k).disabled = true;

      $("role" + k).textContent = fields[k].value.trim() ? "Known value" : "";
    }
  }

  // ====================================
  // MAIN CALCULATION
  // ====================================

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
        status(
          `Enter two known quantities (${count}/2 entered). Leave the unknown field blank.`,
        );

        return;
      }

      const { missing, values } = solveSpring(known);

      const n = convert(
        missing,
        values[missing],
        base[missing],
        units[missing].value,
      );

      const sf = Math.min(15, ...digits);

      fields[missing].value =
        scientificInput(sig.checked && sf > 0 ? formatToSigFigs(n, sf) : formatPlainNumber(n));

      // Lock and identify calculated field.

      locked = missing;
      showWorking(form, "spring", known, values, (k,n) => n === 0 ? "0" : sig.checked && sf > 0 ? formatToSigFigs(n, sf) : formatPlainNumber(n));

      fields[missing].readOnly = true;

      fields[missing].classList.add("bg-success-subtle", "border-success");

      $("copy" + missing).disabled = false;

      $("role" + missing).textContent = "Calculated value";

      status(
        `${names[missing]} calculated. Erase a known value or press Clear to solve for a different quantity.`,
      );
    } catch (error) {
      status(error.message, true);
    }
  }

  // ====================================
  // INPUT EVENTS
  // ====================================

  for (const k of keys) {
    fields[k].addEventListener("input", () => {
      if (locked === k) return;

      cache.delete(k);

      calculate();
    });

    // ================================
    // PRESERVE PHYSICAL QUANTITIES
    // WHEN CHANGING UNITS
    // ================================

    units[k].addEventListener("change", () => {
      const before = previousUnits[k];

      const after = units[k].value;

      if (before === after) return;

      if (locked !== k && fields[k].value.trim()) {
        try {
          const e = read(k, before);

          const n = convert(k, e.si, base[k], after);

          fields[k].value =
            after === e.originalUnit
              ? e.originalDisplay
              : String(Number(n.toPrecision(15)));

          cache.set(k, {
            ...e,

            display: fields[k].value.trim(),

            unit: after,
          });
        } catch (error) {
          units[k].value = before;

          status(error.message, true);

          return;
        }
      }

      previousUnits[k] = after;

      calculate();
    });

    // ================================
    // COPY CALCULATED VALUES
    // ================================

    async function copy() {
      if (locked !== k || !fields[k].value) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        $("springCopyFeedback").textContent = `${names[k]} copied.`;
      } catch {
        fields[k].focus();

        fields[k].select();

        $("springCopyFeedback").textContent =
          "Value selected. Press Ctrl+C or Command+C to copy.";
      }
    }

    fields[k].addEventListener("click", copy);

    $("copy" + k).addEventListener("click", copy);
  }

  // ====================================
  // SIGNIFICANT FIGURES
  // ====================================

  sig.addEventListener("change", calculate);

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    calculate();
  });

  // ====================================
  // CLEAR CALCULATOR
  // ====================================

  $("clearButton").addEventListener("click", () => {
    clearResult();

    form.reset();

    cache.clear();

    for (const k of keys) {
      previousUnits[k] = units[k].value;
    }

    calculate();

    fields.T.focus();
  });

  // ====================================
  // INITIALISE
  // ====================================

  calculate();
}
