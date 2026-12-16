/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearWorking, showWorking } from "../../utils/calculator_worked.js";

import {
  convertForce,
  convertMass,
  convertAcceleration,
} from "../../utils/units.js";

import {
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

import { attachGravityPresets } from "../../utils/gravity_presets.js";

const keys = ["F", "m", "g"];

const names = {
  F: "Weight",
  m: "Mass",
  g: "Gravity",
};

const base = {
  F: "N",
  m: "kg",
  g: "ms2",
};

const converters = {
  F: convertForce,
  m: convertMass,
  g: convertAcceleration,
};

// ========================================
// GRAVITY PHYSICS ENGINE
// All quantities are non-negative magnitudes.
// ========================================

function validate(k, n) {
  if (!Number.isFinite(n) || n < 0) {
    throw Error(`${names[k]} must be a finite, non-negative number.`);
  }
}

export function solveGravity(known) {
  const missing = keys.filter((k) => !Object.hasOwn(known, k));

  if (missing.length !== 1) {
    throw Error("Enter exactly two known quantities.");
  }

  for (const k of keys) {
    if (Object.hasOwn(known, k)) {
      validate(k, known[k]);
    }
  }

  const unknown = missing[0];

  const { F, m, g } = known;

  let value;

  if (unknown === "F") {
    value = m * g;
  } else {
    const denominator = unknown === "m" ? g : m;

    if (denominator === 0) {
      if (F !== 0) {
        throw Error(
          `Non-zero weight is impossible with zero ${unknown === "m" ? "gravity" : "mass"}. Check your inputs.`,
        );
      }

      return {
        unknown,

        value: null,

        message:
          unknown === "m"
            ? "Zero weight in zero gravity cannot determine mass. Any non-negative mass satisfies F = mg."
            : "Zero weight with zero mass cannot determine gravity. Any non-negative gravitational field strength satisfies F = mg.",
      };
    }

    value = F / denominator;
  }

  if (
    !Number.isFinite(value) ||
    (value === 0 && Object.values(known).every((n) => n > 0))
  ) {
    throw Error("Result outside the supported numerical range.");
  }

  return { unknown, value };
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("gravityForm");

  const sig = $("sigFigCheckbox");

  const fields = {
    F: $("inputF"),

    m: $("inputM"),

    g: $("inputG"),
  };

  const units = {
    F: $("unitForce"),

    m: $("unitMass"),

    g: $("unitGravity"),
  };

  const cache = {};

  let locked = null;

  // Attach the shared planetary selector.

  attachGravityPresets(fields.g, units.g);

  const planetSelect = $("inputG-planet-select");

  // ========================================
  // SOLUTION STATUS AND WARNINGS
  // ========================================

  function message(text, kind = "") {
    const error = kind === "error";

    const caution = kind === "warning";

    const attention = error || caution;

    const box = $("gravityStatusBox");

    const warning = $("gravityWarning");

    $("gravityStatus").textContent = text;

    $("gravityStatusHeading").textContent = error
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

    $("gravityStatus").classList.toggle("fw-semibold", attention);

    warning.hidden = !attention;

    warning.className = caution
      ? "alert alert-warning border-warning mb-3"
      : "alert alert-danger border-danger mb-3";

    $("gravityWarningHeading").textContent = caution
      ? "No unique solution"
      : "Check your inputs";

    $("gravityWarningText").textContent = attention ? text : "";

    $("gravityCopyFeedback").textContent = "";

    // Calculated gravity cannot also
    // be a planetary preset.

    if (planetSelect) {
      planetSelect.disabled = locked === "g";

      if (locked === "g") {
        planetSelect.value = "";
      }
    }
  }

  // ========================================
  // UNIT CONVERSIONS AND VALIDATION
  // ========================================

  function convert(k, n, from, to) {
    const result = converters[k](n, from, to);

    if (!Number.isFinite(result) || (n !== 0 && result === 0)) {
      throw Error("Value outside the supported numerical range.");
    }

    return result;
  }

  function read(k) {
    const text = fields[k].value

      .trim()

      .replace(/−/g, "-").replace(/,/g, ".");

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

    validate(k, n);

    if (n === 0 && /[1-9]/.test(text.split(/[eE]/)[0])) {
      throw Error(`${names[k]} is outside the supported numerical range.`);
    }

    const si = convert(k, n, unit, base[k]);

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
    if (locked === null) return;

    fields[locked].value = "";

    fields[locked].readOnly = false;

    fields[locked].classList.remove("calculated-value");

    delete cache[locked];

    locked = null;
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

      if (count < 2) {
        return message(
          `Enter two known quantities (${count}/2 entered). Leave the unknown field blank.`,
        );
      }

      if (count > 2) {
        throw Error("Leave exactly one quantity blank.");
      }

      const result = solveGravity(known);

      if (result.value === null) {
        return message(result.message, "warning");
      }

      const k = result.unknown;

      const n = convert(
        k,

        result.value,

        base[k],

        units[k].value,
      );

      const digits = Math.min(
        15,

        findLeastSigFigs(raws),
      );

      fields[k].value =
        scientificInput(n === 0
          ? "0"
          : sig.checked && digits
            ? formatToSigFigs(n, digits)
            : formatPlainNumber(n));

      fields[k].readOnly = true;

      fields[k].classList.add("calculated-value");

      locked = k;
      showWorking(form, "gravity", known, {...known, [k]: result.value}, (k,n) => n === 0 ? "0" : sig.checked && digits > 0 ? formatToSigFigs(n, digits) : formatPlainNumber(n));

      // Explain the physical quantity.

      const explanation =
        k === "F"
          ? n === 0
            ? "Zero mass or gravity gives zero weight."
            : "Weight acts in the direction of the gravitational field."
          : k === "m"
            ? "Mass is independent of the local gravitational field strength."
            : "Gravitational field strength is the gravitational force per unit mass.";

      message(`${names[k]} calculated. ${explanation}`);
    } catch (error) {
      clearResult();

      message(error.message, "error");
    }
  }

  // ========================================
  // INPUT AND UNIT EVENTS
  // ========================================

  for (const k of keys) {
    fields[k].addEventListener("input", () => {
      if (locked === k) return;

      delete cache[k];

      calculate();
    });

    // Preserve the physical quantity and
    // original significant figures.

    units[k].addEventListener("change", () => {
      const entry = cache[k];

      if (
        locked !== k &&
        entry &&
        fields[k].value

          .trim()

          .replace(/−/g, "-").replace(/,/g, ".") === entry.text
      ) {
        try {
          fields[k].value = formatPlainNumber(
            convert(
              k,

              entry.si,

              base[k],

              units[k].value,
            ),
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

    // ====================================
    // CLICK TO COPY CALCULATED VALUES
    // ====================================

    fields[k].addEventListener("click", async () => {
      if (locked !== k) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        $("gravityCopyFeedback").textContent = "Value copied.";
      } catch {
        fields[k].select();

        $("gravityCopyFeedback").textContent =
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

    fields.F.focus();
  });

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  [
    String.raw`F_g=mg`,

    String.raw`m=\frac{F_g}{g}`,

    String.raw`g=\frac{F_g}{m}`,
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
