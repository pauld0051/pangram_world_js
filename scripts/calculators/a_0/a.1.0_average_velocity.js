/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearWorking, showWorking } from "../../utils/calculator_worked.js";

import {
  convertDisplacement,
  convertTime,
  convertVelocity,
} from "../../utils/units.js";

import {
  calculateSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

// ========================================
// A.1.0 AVERAGE VELOCITY AND SPEED
// ========================================

const keys = ["s", "t", "v"];

const base = {
  s: "m",
  t: "s",
  v: "ms",
};

const converters = {
  s: convertDisplacement,
  t: convertTime,
  v: convertVelocity,
};

const names = (mode) => ({
  s: mode === "speed" ? "Distance travelled" : "Displacement",

  t: "Elapsed time",

  v: mode === "speed" ? "Average speed" : "Average velocity",
});

// ========================================
// INTERNATIONAL NUMERICAL INPUT
// ========================================

const normalise = (text) =>
  String(text).trim().replace(/−/g, "-").replace(/,/g, ".");

export function readNumber(text) {
  const raw = normalise(text);

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) {
    throw Error(
      "Enter a valid number using a decimal point or comma, or scientific notation.",
    );
  }

  const n = Number(raw);

  if (!Number.isFinite(n) || (n === 0 && /[1-9]/.test(raw.split(/e/i)[0]))) {
    throw Error("Number outside the supported numerical range.");
  }

  return n === 0 ? 0 : n;
}

// ========================================
// SHARED UNIT CONVERSIONS
// ========================================

function convert(k, value, from, to) {
  const n = converters[k](value, from, to);

  if (!Number.isFinite(n) || (value !== 0 && n === 0)) {
    throw Error("Value or unit conversion outside the supported range.");
  }

  return n === 0 ? 0 : n;
}

// ========================================
// PHYSICAL VALIDATION
// ========================================

function validate(k, n, mode) {
  if (
    !Number.isFinite(n) ||
    (n !== 0 && (Math.abs(n) < 1e-80 || Math.abs(n) > 1e80))
  ) {
    throw Error(
      `${names(mode)[k]} must have an SI magnitude between 1e-80 and 1e80, or be zero.`,
    );
  }

  if (k === "t" && n <= 0) {
    throw Error("Elapsed time must be greater than zero.");
  }

  if (mode === "speed" && n < 0) {
    throw Error(`${names(mode)[k]} cannot be negative.`);
  }
}

// ========================================
// PHYSICS ENGINE
// Solve exactly two known quantities.
// All internal values use SI units.
// ========================================

export function solveAverage(known, mode = "velocity") {
  if (!["velocity", "speed"].includes(mode)) {
    throw Error("Unknown calculation mode.");
  }

  const supplied = keys.filter((k) => Object.hasOwn(known, k));

  if (supplied.length !== 2 || Object.keys(known).length !== 2) {
    throw Error("Enter exactly two known quantities.");
  }

  for (const k of supplied) {
    validate(k, known[k], mode);
  }

  const missing = keys.find((k) => !supplied.includes(k));

  const v = { ...known };

  // Calculate average velocity or speed.

  if (missing === "v") {
    v.v = v.s / v.t;
  }

  // Calculate displacement or distance.

  if (missing === "s") {
    v.s = v.v * v.t;
  }

  // Calculate elapsed time.

  if (missing === "t") {
    if (v.v === 0) {
      if (v.s === 0) {
        throw Error(
          "Zero displacement or distance and zero average velocity or speed do not determine elapsed time. Supply a time instead.",
        );
      }

      throw Error(
        "A non-zero displacement or distance with zero average velocity or speed cannot occur in a finite elapsed time.",
      );
    }

    v.t = v.s / v.v;

    if (v.t <= 0) {
      throw Error(
        "Elapsed time must be positive. Check the signs of displacement and velocity, or the supplied distance and speed.",
      );
    }
  }

  validate(missing, v[missing], mode);

  if (v[missing] === 0) {
    v[missing] = 0;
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

  const form = $("averageForm");

  const mode = $("averageMode");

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
    $("averageStatus").textContent = text;

    $("averageStatusHeading").textContent = error
      ? "Check your inputs"
      : "Solution status";

    $("averageStatusBox").classList.toggle("bg-danger-subtle", error);

    $("averageStatusBox").classList.toggle("border-danger", error);

    $("averageStatusBox").classList.toggle("bg-light", !error);

    $("averageCopyFeedback").textContent = "";
  }

  // ====================================
  // VELOCITY OR SPEED MODE
  // ====================================

  function updateLabels() {
    const n = names(mode.value);

    for (const k of keys) {
      $("label" + k).textContent =
        n[k] +
        (k === "t"
          ? " (Δt)"
          : mode.value === "speed"
            ? k === "s"
              ? " (d)"
              : " (speed)"
            : k === "s"
              ? " (Δs)"
              : " (v̄)");

      units[k].setAttribute("aria-label", "Unit of " + n[k]);

      $("copy" + k).setAttribute("aria-label", "Copy " + n[k]);
    }

    $("averageModeNote").textContent =
      mode.value === "speed"
        ? "Use total distance travelled, not displacement. Distance and speed cannot be negative."
        : "Choose a positive direction. Displacement and average velocity may be negative or zero.";
  }

  // ====================================
  // READ MEASUREMENTS
  // Preserve original measurement text
  // and SI value when changing units.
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

    const si = convert(k, readNumber(display), unit, base[k]);

    validate(k, si, mode.value);

    const entry = {
      display,

      raw: normalise(display),

      originalDisplay: display,

      originalUnit: unit,

      unit,

      si,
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

        const sf = calculateSigFigs(e.raw);

        if (sf > 0) digits.push(sf);
      }

      const count = Object.keys(known).length;

      if (count < 2) {
        return status(
          `Enter two known quantities (${count}/2 entered). Leave the unknown field blank.`,
        );
      }

      const { missing, values } = solveAverage(known, mode.value);

      const n = convert(
        missing,
        values[missing],
        base[missing],
        units[missing].value,
      );

      const sf = Math.min(15, ...digits);

      // Display zero without inventing
      // measurement precision.

      fields[missing].value =
        scientificInput(n === 0
          ? "0"
          : sig.checked && digits.length
            ? formatToSigFigs(n, sf)
            : formatPlainNumber(n));

      // Lock and identify calculated field.

      locked = missing;
      showWorking(form, "average", known, values, (k,n) => n === 0 ? "0" : sig.checked && sf > 0 ? formatToSigFigs(n, sf) : formatPlainNumber(n));

      fields[missing].readOnly = true;

      fields[missing].classList.add("bg-success-subtle", "border-success");

      $("copy" + missing).disabled = false;

      $("role" + missing).textContent = "Calculated value";

      // Explain the meaning of zero velocity
      // and zero speed.

      const note =
        mode.value === "velocity" && values.v === 0
          ? " Zero average velocity means zero net displacement, not necessarily that the object stayed still."
          : mode.value === "speed" && values.v === 0
            ? " Zero average speed means no distance was travelled."
            : "";

      status(
        `${names(mode.value)[missing]} calculated. Erase a known value or press Clear to solve for another quantity.${note}`,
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

        $("averageCopyFeedback").textContent =
          `${names(mode.value)[k]} copied.`;
      } catch {
        fields[k].focus();

        fields[k].select();

        $("averageCopyFeedback").textContent =
          "Value selected. Press Ctrl+C or Command+C to copy.";
      }
    }

    fields[k].addEventListener("click", copy);

    $("copy" + k).addEventListener("click", copy);
  }

  // ====================================
  // CLEAR MEASUREMENTS
  // ====================================

  function clearMeasurements() {
    clearResult();

    for (const k of keys) {
      fields[k].value = "";
    }

    cache.clear();
  }

  // Changing mode clears measurements to
  // avoid treating distance as displacement.

  mode.addEventListener("change", () => {
    clearMeasurements();

    updateLabels();

    calculate();
  });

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
  // Retain mode, units and rounding.
  // ====================================

  $("clearButton").addEventListener("click", () => {
    clearMeasurements();

    calculate();

    fields.s.focus();
  });

  // ====================================
  // INITIALISE
  // ====================================

  updateLabels();

  calculate();
}
