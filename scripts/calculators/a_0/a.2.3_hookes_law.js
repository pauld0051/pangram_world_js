/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearWorking, showWorking } from "../../utils/calculator_worked.js";

import {
  convertMass,
  convertForce,
  convertDisplacement,
  convertSpringConstant,
  convertEnergy,
  convertAcceleration,
} from "../../utils/units.js";

import {
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

import { attachGravityPresets } from "../../utils/gravity_presets.js";

// ========================================
// IDEAL SPRING PHYSICS ENGINE
// Magnitudes only; static hanging load.
// ========================================

export function solveHooke(known) {
  const v = { ...known };

  const sources = Object.fromEntries(Object.keys(known).map((k) => [k, [k]]));

  const has = (k) => Object.hasOwn(v, k);

  function validate(k, n) {
    if (!Number.isFinite(n) || n < 0 || (["k", "g"].includes(k) && n === 0)) {
      throw Error(
        "Mass, load, extension and energy must be non-negative; spring constant and gravity must be positive.",
      );
    }

    if (n !== 0 && (n < 1e-90 || n > 1e90)) {
      throw Error(
        "Quantity outside the supported SI numerical range (1e-90 to 1e90, or zero).",
      );
    }
  }

  for (const [k, n] of Object.entries(v)) {
    validate(k, n);
  }

  function assign(k, n, dependencies) {
    validate(k, n);

    if (has(k)) {
      if (Math.abs(v[k] - n) > 1e-8 * Math.max(Math.abs(v[k]), Math.abs(n))) {
        throw Error(
          "The entered quantities are inconsistent with the ideal spring equations. Clear a known value or check the inputs and units.",
        );
      }

      return false;
    }

    v[k] = n;

    sources[k] = [...new Set(dependencies.flatMap((d) => sources[d]))];

    return true;
  }

  // ========================================
  // CALCULATION RULES
  // Each rule specifies its dependencies.
  // Null means division is undefined.
  // ========================================

  const rules = [
    ["F", ["m", "g"], () => v.m * v.g],

    ["m", ["F", "g"], () => v.F / v.g],

    ["F", ["k", "x"], () => v.k * v.x],

    ["x", ["F", "k"], () => v.F / v.k],

    ["k", ["F", "x"], () => (v.x > 0 ? v.F / v.x : null)],

    ["E", ["k", "x"], () => 0.5 * v.k * v.x * v.x],

    ["E", ["F", "x"], () => 0.5 * v.F * v.x],

    ["E", ["F", "k"], () => 0.5 * v.F * (v.F / v.k)],

    ["x", ["E", "k"], () => Math.sqrt((2 * v.E) / v.k)],

    ["k", ["E", "x"], () => (v.x > 0 ? (2 * v.E) / (v.x * v.x) : null)],

    ["x", ["E", "F"], () => (v.F > 0 ? (2 * v.E) / v.F : null)],

    ["F", ["E", "x"], () => (v.x > 0 ? (2 * v.E) / v.x : null)],

    ["F", ["E", "k"], () => Math.sqrt(2 * v.E * v.k)],

    ["k", ["F", "E"], () => (v.E > 0 ? (v.F * v.F) / (2 * v.E) : null)],
  ];

  for (let pass = 0; pass < 6; pass++) {
    let changed = false;

    // For a positive spring constant,
    // zero load, zero extension and zero
    // energy imply one another.

    const zero = ["F", "x", "E", "m"].find((k) => has(k) && v[k] === 0);

    if (zero) {
      for (const k of ["F", "x", "E", "m"]) {
        changed = assign(k, 0, [zero]) || changed;
      }
    }

    for (const [k, dependencies, formula] of rules) {
      if (!dependencies.every(has)) continue;

      const n = formula();

      if (n !== null) {
        changed = assign(k, n, dependencies) || changed;
      }
    }

    if (!changed) break;
  }

  return {
    values: v,
    sources,
  };
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("hookesForm");

  const sig = $("sigFigCheckbox");

  // Field definitions:
  // Field ID, unit ID, SI unit, converter, label.

  const defs = {
    m: ["inputM", "unitMass", "kg", convertMass, "Mass"],

    F: ["inputF", "unitForce", "N", convertForce, "Load force"],

    x: ["inputX", "unitExtension", "m", convertDisplacement, "Extension"],

    k: [
      "inputK",
      "unitSpringConstant",
      "Nm",
      convertSpringConstant,
      "Spring constant",
    ],

    E: ["inputE", "unitEnergy", "J", convertEnergy, "Elastic potential energy"],

    g: ["inputG", "unitGravity", "ms2", convertAcceleration, "Gravity"],
  };

  const keys = Object.keys(defs);

  const fields = Object.fromEntries(keys.map((k) => [k, $(defs[k][0])]));

  const units = Object.fromEntries(keys.map((k) => [k, $(defs[k][1])]));

  const locked = new Set();

  const cache = {};

  // ========================================
  // STATUS AND PROMINENT WARNINGS
  // ========================================

  function message(text, error = false) {
    $("hookeStatus").textContent = text;

    $("hookeStatusHeading").textContent = error
      ? "Solution status: check your inputs"
      : "Solution status";

    const box = $("hookeStatusBox");

    box.classList.toggle("bg-light", !error);

    for (const cls of ["bg-danger-subtle", "border-danger", "border-2"]) {
      box.classList.toggle(cls, error);
    }

    $("hookeWarning").hidden = !error;

    $("hookeWarningText").textContent = error ? text : "";

    $("hookeCopyFeedback").textContent = "";
  }

  // ========================================
  // UNITS AND INPUT VALIDATION
  // ========================================

  function convert(k, n, from, to) {
    const result = defs[k][3](n, from, to);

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
      throw Error(`${defs[k][4]} must be a valid number.`);
    }

    const n = Number(text);

    if (
      !Number.isFinite(n) ||
      (n === 0 && /[1-9]/.test(text.split(/[eE]/)[0]))
    ) {
      throw Error(`${defs[k][4]} is outside the supported numerical range.`);
    }

    return (cache[k] = {
      text,

      unit,

      raw: text,

      si: convert(k, n, unit, defs[k][2]),
    });
  }

  // ========================================
  // CLEAR OLD CALCULATED RESULTS
  // ========================================

  function clearResults() {
    clearWorking(form);
    for (const k of locked) {
      fields[k].value = "";

      fields[k].readOnly = false;

      fields[k].classList.remove("calculated-value");

      delete cache[k];
    }

    locked.clear();
  }

  // ========================================
  // MAIN CALCULATION
  // ========================================

  function calculate() {
    clearResults();

    try {
      const entries = {};

      const known = {};

      for (const k of keys) {
        const entry = read(k);

        if (!entry) continue;

        entries[k] = entry;

        known[k] = entry.si;
      }

      const { values, sources } = solveHooke(known);

      // Display derived quantities using
      // only their relevant significant figures.

      for (const k of keys) {
        if (Object.hasOwn(known, k) || !Object.hasOwn(values, k)) continue;

        const n = convert(
          k,

          values[k],

          defs[k][2],

          units[k].value,
        );

        const digits = Math.min(
          15,

          findLeastSigFigs(sources[k].map((s) => entries[s].raw)),
        );

        fields[k].value =
          scientificInput(n === 0
            ? "0"
            : sig.checked && digits
              ? formatToSigFigs(n, digits)
              : formatPlainNumber(n));

        fields[k].readOnly = true;

        fields[k].classList.add("calculated-value");

        locked.add(k);
      }

      // ====================================
      // EXPLAIN THE PHYSICAL SOLUTION
      // ====================================

      showWorking(form, "hooke", known, values, (k,n) => n === 0 ? "0" : sig.checked ? formatToSigFigs(n, Math.min(15, findLeastSigFigs(sources[k].map(p => entries[p].raw)))) : formatPlainNumber(n));
      const missing = ["m", "F", "x", "k", "E"].filter(
        (k) => !Object.hasOwn(values, k),
      );

      if (!missing.length) {
        message(
          "Solution found. The load, extension and stored elastic energy satisfy the ideal spring equations.",
        );
      } else if (values.x === 0 && !Object.hasOwn(values, "k")) {
        message(
          "Zero load and zero extension imply zero stored energy. The spring constant cannot be determined from these values; enter a known spring constant or use a non-zero load.",
        );
      } else if (missing.length === 1 && missing[0] === "m") {
        message(
          "Spring quantities calculated. Enter gravity to determine the equivalent hanging mass.",
        );
      } else {
        message(
          "Enter enough independent quantities to determine the remaining values. For example, enter load force and spring constant, or mass and extension. Calculated fields are highlighted.",
        );
      }
    } catch (error) {
      clearResults();

      message(error.message, true);
    }
  }

  // ========================================
  // INPUT AND UNIT EVENTS
  // ========================================

  for (const k of keys) {
    fields[k].addEventListener("input", () => {
      if (locked.has(k)) return;

      delete cache[k];

      calculate();
    });

    // ====================================
    // UNIT CONVERSIONS
    // Preserve the physical quantity and
    // original significant figures.
    // ====================================

    units[k].addEventListener("change", () => {
      const entry = cache[k];

      if (
        !locked.has(k) &&
        entry &&
        fields[k].value.trim().replace(/−/g, "-").replace(/,/g, ".") === entry.text
      ) {
        try {
          fields[k].value = formatPlainNumber(
            convert(
              k,

              entry.si,

              defs[k][2],

              units[k].value,
            ),
          );

          entry.text = fields[k].value;

          entry.unit = units[k].value;
        } catch (error) {
          units[k].value = entry.unit;

          return message(error.message, true);
        }
      }

      calculate();
    });

    // ====================================
    // CLICK TO COPY CALCULATED VALUES
    // ====================================

    fields[k].addEventListener("click", async () => {
      if (!locked.has(k)) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        $("hookeCopyFeedback").textContent = "Value copied.";
      } catch {
        fields[k].select();

        $("hookeCopyFeedback").textContent =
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
    clearResults();

    form.reset();

    for (const k of keys) {
      units[k].value = defs[k][2];

      delete cache[k];
    }

    calculate();

    fields.m.focus();
  });

  // ========================================
  // VISIBLE GRAVITY PRESETS
  // ========================================

  attachGravityPresets(fields.g, units.g);

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  [
    String.raw`F=kx`,

    String.raw`E_e=\frac12 kx^2`,

    String.raw`E_e=\frac12 Fx`,

    String.raw`F=mg`,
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
