/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearWorking, showWorking } from "../../utils/calculator_worked.js";

import { convertTime, convertFrequency } from "../../utils/units.js";

import {
  calculateSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

// ========================================
// PERIOD, FREQUENCY AND ANGULAR FREQUENCY
// ========================================

const keys = ["T", "f", "omega"];

const names = {
  T: "Period",
  f: "Frequency",
  omega: "Angular frequency",
};

const base = {
  T: "s",
  f: "Hz",
  omega: "rad_s",
};

const tau = 2 * Math.PI;

const angularRates = {
  mrad_s: 1e-3,
  rad_s: 1,
  krad_s: 1e3,
};

// ========================================
// UNIT CONVERSIONS
// ========================================

function convert(k, value, from, to) {
  const n =
    k === "T"
      ? convertTime(value, from, to)
      : k === "f"
        ? convertFrequency(value, from, to)
        : (value * angularRates[from]) / angularRates[to];

  if (!Number.isFinite(n) || n <= 0) {
    throw Error("Value or unit conversion outside the supported range.");
  }

  return n;
}

// ========================================
// INTERNATIONAL NUMERICAL INPUT
// ========================================

export function normalise(text) {
  return String(text).trim().replace(/−/g, "-").replace(/,/g, ".");
}

export function readNumber(text) {
  const raw = normalise(text);

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) {
    throw Error(
      "Enter a valid number using a decimal point or comma, or scientific notation.",
    );
  }

  const value = Number(raw);

  if (!Number.isFinite(value) || value <= 0) {
    throw Error(
      "Enter a finite, positive value. Zero and negative values do not describe periodic motion here.",
    );
  }

  return value;
}

// ========================================
// PHYSICS ENGINE
// SI units: seconds, hertz and rad/s.
// ========================================

export function solvePeriod(key, value) {
  if (
    !keys.includes(key) ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value < 1e-80 ||
    value > 1e80
  ) {
    throw Error("Enter a positive known SI quantity between 1e-80 and 1e80.");
  }

  const f = key === "T" ? 1 / value : key === "omega" ? value / tau : value;

  return {
    T: key === "T" ? value : 1 / f,

    f,

    omega: key === "omega" ? value : tau * f,
  };
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("periodForm");

  const sig = $("sigFigCheckbox");

  const fields = Object.fromEntries(keys.map((k) => [k, $("input" + k)]));

  const units = Object.fromEntries(keys.map((k) => [k, $("unit" + k)]));

  let source = null;

  let entry = null;

  const previousUnits = Object.fromEntries(
    keys.map((k) => [k, units[k].value]),
  );

  // ====================================
  // SOLUTION STATUS
  // ====================================

  function status(text, error = false) {
    $("periodStatus").textContent = text;

    $("periodStatusHeading").textContent = error
      ? "Check your input"
      : "Solution status";

    $("periodStatusBox").classList.toggle("bg-danger-subtle", error);

    $("periodStatusBox").classList.toggle("border-danger", error);

    $("periodStatusBox").classList.toggle("bg-light", !error);

    $("periodCopyFeedback").textContent = "";
  }

  // ====================================
  // CLEAR PREVIOUS CALCULATED VALUES
  // ====================================

  function clearOutputs() {
    clearWorking(form);
    for (const k of keys) {
      if (k !== source) {
        fields[k].value = "";
      }

      fields[k].readOnly = false;

      fields[k].classList.remove("bg-success-subtle", "border-success");

      $("copy" + k).disabled = true;

      $("role" + k).textContent = k === source ? "Known value" : "";
    }
  }

  // ====================================
  // MAIN CALCULATION
  // ====================================

  function calculate() {
    clearOutputs();

    if (!source) {
      status(
        "Enter one known quantity. The other two are calculated automatically.",
      );

      return;
    }

    try {
      const text = normalise(fields[source].value);

      if (!entry || entry.text !== text || entry.unit !== units[source].value) {
        const value = readNumber(text);

        entry = {
          text,

          raw: text,

          unit: units[source].value,

          originalUnit: units[source].value,

          si: convert(source, value, units[source].value, base[source]),
        };
      }

      const result = solvePeriod(source, entry.si);

      const digits = Math.min(15, calculateSigFigs(entry.raw));

      const outputs = {};
      showWorking(form, "period", {[source]: entry.si}, result, (k,n) => n === 0 ? "0" : sig.checked && digits > 0 ? formatToSigFigs(n, digits) : formatPlainNumber(n));

      for (const k of keys) {
        if (k === source) continue;

        const value = convert(k, result[k], base[k], units[k].value);

        outputs[k] =
          sig.checked && digits > 0
            ? formatToSigFigs(value, digits)
            : formatPlainNumber(value);
      }

      // Display and lock calculated fields.

      for (const k of keys) {
        if (k === source) continue;

        fields[k].value = scientificInput(outputs[k]);

        fields[k].readOnly = true;

        fields[k].classList.add("bg-success-subtle", "border-success");

        $("copy" + k).disabled = false;

        $("role" + k).textContent = "Calculated value";
      }

      status(
        `Solution found using ${names[source].toLowerCase()}. Clear the known value to solve from a different quantity.`,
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
      if (fields[k].readOnly) return;

      if (source !== k) {
        const typed = fields[k].value;

        clearOutputs();

        if (source) {
          fields[source].value = "";
        }

        fields[k].value = typed;
      }

      source = fields[k].value.trim() ? k : null;

      entry = null;

      calculate();
    });

    // =================================
    // PRESERVE QUANTITIES ON UNIT CHANGE
    // =================================

    units[k].addEventListener("change", () => {
      const before = previousUnits[k];

      const after = units[k].value;

      if (before === after) return;

      if (k === source && fields[k].value.trim()) {
        try {
          const text = normalise(fields[k].value);

          const current =
            entry && entry.text === text && entry.unit === before
              ? entry
              : {
                  raw: text,

                  originalUnit: before,

                  si: convert(k, readNumber(text), before, base[k]),
                };

          const n = convert(k, current.si, base[k], after);

          // Preserve original measurement
          // precision and underlying SI value.

          fields[k].value =
            after === current.originalUnit
              ? current.raw
              : String(Number(n.toPrecision(15)));

          entry = {
            ...current,

            text: normalise(fields[k].value),

            unit: after,
          };
        } catch (error) {
          units[k].value = before;

          status(error.message, true);

          return;
        }
      }

      previousUnits[k] = after;

      calculate();
    });

    // =================================
    // COPY CALCULATED VALUES
    // =================================

    async function copy() {
      if (!fields[k].readOnly || !fields[k].value) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        $("periodCopyFeedback").textContent = `${names[k]} copied.`;
      } catch {
        fields[k].focus();

        fields[k].select();

        $("periodCopyFeedback").textContent =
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
    form.reset();

    source = null;

    entry = null;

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
