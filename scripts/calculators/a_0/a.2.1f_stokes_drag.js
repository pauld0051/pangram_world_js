/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearWorking, showWorking } from "../../utils/calculator_worked.js";

import { convertForce } from "../../utils/units.js";

import {
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

const keys = ["Fd", "eta", "r", "v"];

const names = {
  Fd: "Drag force",
  eta: "Dynamic viscosity",
  r: "Sphere radius",
  v: "Relative speed",
};

const C = 6 * Math.PI;

// ========================================
// STOKES' LAW: SI MAGNITUDES
// ========================================

function validate(k, n) {
  const positive = k === "eta" || k === "r";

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

export function solveStokes(known) {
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

  const { Fd, eta, r, v } = known;

  let value;

  // ========================================
  // ZERO RELATIVE SPEED
  // ========================================

  if (v === 0 && Fd !== undefined) {
    if (Fd !== 0) {
      throw Error(
        "Stokes drag must be zero at zero relative speed. Check the drag force or relative speed.",
      );
    }

    return {
      unknown,

      value: null,

      message:
        "Zero drag at zero relative speed cannot uniquely determine viscosity or radius. Enter a non-zero speed and drag force.",
    };
  }

  // ========================================
  // SOLVE THE UNKNOWN QUANTITY
  // ========================================

  switch (unknown) {
    case "Fd":
      value = C * eta * r * v;
      break;

    case "eta":
      value = Fd / (C * r * v);
      break;

    case "r":
      value = Fd / (C * eta * v);
      break;

    case "v":
      value = Fd / (C * eta * r);
      break;
  }

  if (value === 0 && (unknown === "eta" || unknown === "r")) {
    throw Error(
      `Zero drag at non-zero relative speed would require zero ${names[unknown].toLowerCase()}. This model requires positive viscosity and radius.`,
    );
  }

  validate(unknown, value);

  return { unknown, value };
}

// ========================================
// UNIT CONVERSIONS
// ========================================

const rates = {
  eta: {
    pas: 1,
    mpas: 0.001,
    cp: 0.001,
    p: 0.1,
  },

  r: {
    m: 1,
    cm: 0.01,
    mm: 0.001,
  },

  v: {
    mps: 1,
    cmps: 0.01,
    mmps: 0.001,
    kmph: 1 / 3.6,
  },
};

const base = {
  Fd: "N",
  eta: "pas",
  r: "m",
  v: "mps",
};

function convert(k, n, from, to) {
  let result;

  if (k === "Fd") {
    result = convertForce(n, from, to);
  } else {
    if (!Object.hasOwn(rates[k], from) || !Object.hasOwn(rates[k], to)) {
      throw Error("Unsupported unit.");
    }

    result = (n * rates[k][from]) / rates[k][to];
  }

  if (!Number.isFinite(result) || (n !== 0 && result === 0)) {
    throw Error("Value outside the supported numerical range.");
  }

  return result;
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("stokesDragForm");

  const sig = $("sigFigCheckbox");

  const fields = {
    Fd: $("inputFd"),

    eta: $("inputEta"),

    r: $("inputR"),

    v: $("inputV"),
  };

  const units = {
    Fd: $("unitFd"),

    eta: $("unitEta"),

    r: $("unitR"),

    v: $("unitV"),
  };

  const cache = {};

  let locked = null;

  // ========================================
  // SOLUTION STATUS AND WARNINGS
  // ========================================

  function message(text, kind = "") {
    const error = kind === "error";

    const caution = kind === "warning";

    const attention = error || caution;

    const box = $("stokesStatusBox");

    const warning = $("stokesWarning");

    $("solutionState").textContent = text;

    $("stokesStatusHeading").textContent = error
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

    $("stokesWarningHeading").textContent = caution
      ? "No unique solution"
      : "Check your inputs";

    $("stokesWarningText").textContent = attention ? text : "";

    $("stokesCopyFeedback").textContent = "";
  }

  // ========================================
  // READ AND VALIDATE INPUTS
  // ========================================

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

      if (count < 3) {
        return message(
          `Enter three known quantities (${count}/3 entered). Leave the unknown field blank.`,
        );
      }

      if (count > 3) {
        throw Error("Leave exactly one quantity blank.");
      }

      const result = solveStokes(known);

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
      showWorking(form, "stokes", known, {...known, [k]: result.value}, (k,n) => n === 0 ? "0" : sig.checked && digits > 0 ? formatToSigFigs(n, digits) : formatPlainNumber(n));

      message(
        `Solved ${names[k].toLowerCase()}. ${result.value === 0 ? "At zero relative speed, Stokes drag is zero. " : "Drag opposes relative motion. "}The model assumes a Reynolds number much less than 1; fluid density is needed to verify this.`,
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

    // Preserve the physical quantity and
    // original significant figures.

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

    // ====================================
    // CLICK TO COPY CALCULATED VALUES
    // ====================================

    fields[k].addEventListener("click", async () => {
      if (locked !== k) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        $("stokesCopyFeedback").textContent = "Value copied.";
      } catch {
        fields[k].select();

        $("stokesCopyFeedback").textContent =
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

    fields.Fd.focus();
  });

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  [
    String.raw`F_d=6\pi\eta rv`,

    String.raw`\eta=\frac{F_d}{6\pi rv}`,

    String.raw`r=\frac{F_d}{6\pi\eta v}`,

    String.raw`v=\frac{F_d}{6\pi\eta r}`,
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
