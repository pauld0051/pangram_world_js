/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearWorking, showWorking } from "../../utils/calculator_worked.js";

import {
  convertResistance,
  convertResistivity,
  convertDisplacement,
  convertArea,
} from "../../utils/units.js";

import {
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

const keys = ["R", "rho", "L", "A"];

const names = {
  R: "Resistance",
  rho: "Resistivity",
  L: "Length",
  A: "Cross-sectional area",
};

// ========================================
// RESISTIVITY PHYSICS ENGINE
// SI units: ohm, ohm metre, metre, m².
// ========================================

function validate(k, n) {
  const positive = k === "L" || k === "A";

  if (!Number.isFinite(n) || n < 0 || (positive && n === 0)) {
    throw Error(
      `${names[k]} must be ${positive ? "positive" : "non-negative"}.`,
    );
  }

  if (n !== 0 && (n < 1e-80 || n > 1e80)) {
    throw Error(
      "Use SI quantities between 1e-80 and 1e80, or zero where permitted.",
    );
  }
}

export function solveResistivity(known) {
  const missing = keys.filter((k) => !Object.hasOwn(known, k));

  if (missing.length !== 1) {
    throw Error("Enter exactly three known quantities.");
  }

  for (const k of keys) {
    if (Object.hasOwn(known, k)) {
      validate(k, known[k]);
    }
  }

  const unknown = missing[0];

  const { R, rho, L, A } = known;

  let value;

  if (unknown === "R") {
    value = (rho * L) / A;
  } else if (unknown === "rho") {
    value = (R * A) / L;
  } else {
    // A finite positive length and area imply
    // zero resistance if and only if rho = 0.

    if (R === 0 && rho === 0) {
      return {
        unknown,
        value: null,
        message:
          "Zero resistance and zero resistivity do not determine a unique length or cross-section. Supply another independent measurement.",
      };
    }

    if (R === 0 || rho === 0) {
      throw Error(
        "These inputs are incompatible with a finite positive length and cross-section. Resistance and resistivity must either both be positive or both be zero.",
      );
    }

    value = unknown === "L" ? (R * A) / rho : (rho * L) / R;
  }

  validate(unknown, value);

  return { unknown, value };
}

// ========================================
// CROSS-SECTION GEOMETRY AND UNITS
// ========================================

const areaOptions = [
  ["m2", "m²"],
  ["cm2", "cm²"],
  ["mm2", "mm²"],
  ["um2", "µm²"],
];

const lengthOptions = [
  ["m", "m"],
  ["cm", "cm"],
  ["mm", "mm"],
  ["um", "µm"],
  ["nm", "nm"],
];

const geometryLabels = {
  area: "Cross-sectional area (A)",

  diameter: "Wire diameter (d)",

  radius: "Wire radius (r)",
};

const base = {
  R: "ohm",

  rho: "ohm_m",

  L: "m",
};

const converters = {
  R: convertResistance,

  rho: convertResistivity,

  L: convertDisplacement,
};

function checked(n) {
  if (!Number.isFinite(n)) {
    throw Error(
      "Unsupported unit or value outside the supported numerical range.",
    );
  }

  return n;
}

// ========================================
// CONVERT GEOMETRY TO SI AREA
// ========================================

export function geometryToArea(n, mode, unit) {
  if (!Number.isFinite(n) || n <= 0) {
    throw Error("Cross-sectional area, diameter and radius must be positive.");
  }

  let area;

  if (mode === "area") {
    area = checked(convertArea(n, unit, "m2"));
  } else if (mode === "radius" || mode === "diameter") {
    const length = checked(convertDisplacement(n, unit, "m"));

    const radius = mode === "diameter" ? length / 2 : length;

    area = Math.PI * radius * radius;
  } else {
    throw Error("Unsupported cross-section mode.");
  }

  validate("A", area);

  return area;
}

// ========================================
// CONVERT SI AREA TO SELECTED GEOMETRY
// ========================================

export function areaToGeometry(area, mode, unit) {
  validate("A", area);

  if (mode === "area") {
    return checked(convertArea(area, "m2", unit));
  }

  if (mode !== "radius" && mode !== "diameter") {
    throw Error("Unsupported cross-section mode.");
  }

  const radius = Math.sqrt(area / Math.PI);

  const length = mode === "diameter" ? 2 * radius : radius;

  return checked(convertDisplacement(length, "m", unit));
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("resistivityForm");

  const sig = $("sigFigCheckbox");

  const modeSelect = $("geometryMode");

  const fields = {
    R: $("inputR"),

    rho: $("inputRho"),

    L: $("inputL"),

    A: $("inputA"),
  };

  const units = {
    R: $("unitR"),

    rho: $("unitRho"),

    L: $("unitL"),

    A: $("unitA"),
  };

  const cache = {};

  let locked = null;

  let mode = "area";

  // ====================================
  // SOLUTION STATUS AND WARNINGS
  // ====================================

  function message(text, kind = "") {
    const error = kind === "error";

    const caution = kind === "warning";

    const attention = error || caution;

    const box = $("resStatusBox");

    const warning = $("resWarning");

    $("resStatus").textContent = text;

    $("resStatusHeading").textContent = error
      ? "Solution status: check your inputs"
      : caution
        ? "Solution status: note"
        : "Solution status";

    box.classList.toggle("bg-light", !attention);

    box.classList.toggle("bg-danger-subtle", error);

    box.classList.toggle("border-danger", error);

    box.classList.toggle("bg-warning-subtle", caution);

    box.classList.toggle("border-warning", caution);

    box.classList.toggle("border-2", attention);

    warning.hidden = !attention;

    warning.className = caution
      ? "alert alert-warning border-warning mb-3"
      : "alert alert-danger border-danger mb-3";

    $("resWarningHeading").textContent = caution
      ? "Important note"
      : "Check your inputs";

    $("resWarningText").textContent = attention ? text : "";

    $("resCopyFeedback").textContent = "";
  }

  // ====================================
  // READ AND VALIDATE INPUTS
  // ====================================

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
      throw Error(
        `${k === "A" ? geometryLabels[mode] : names[k]} must be a valid number. Use a decimal point or comma, or scientific notation such as 1.72e-8.`,
      );
    }

    const n = Number(text);

    if (
      !Number.isFinite(n) ||
      (n === 0 && /[1-9]/.test(text.split(/[eE]/)[0]))
    ) {
      throw Error("Input outside the supported numerical range.");
    }

    // Validate the sign before converting.

    if (n < 0) {
      throw Error(`${names[k]} cannot be negative.`);
    }

    const si =
      k === "A"
        ? geometryToArea(n, mode, unit)
        : checked(converters[k](n, unit, base[k]));

    if (n !== 0 && si === 0) {
      throw Error("Numerical underflow.");
    }

    validate(k, si);

    return (cache[k] = {
      text,

      unit,

      si,

      raw: text,
    });
  }

  // ====================================
  // DISPLAY UNIT CONVERSIONS
  // ====================================

  function display(k, n) {
    return k === "A"
      ? areaToGeometry(n, mode, units.A.value)
      : checked(converters[k](n, base[k], units[k].value));
  }

  // ====================================
  // SIGNIFICANT FIGURES
  // ====================================

  function format(n, raws) {
    const digits = Math.min(
      15,

      findLeastSigFigs(raws),
    );

    return n === 0
      ? "0"
      : sig.checked && digits
        ? formatToSigFigs(n, digits)
        : formatPlainNumber(n);
  }

  // ====================================
  // ADDITIONAL GEOMETRY RESULTS
  // ====================================

  function showGeometry(area, raws = []) {
    $("areaResult").textContent =
      area === null
        ? "Area: not yet determined."
        : `Area: ${scientificText(format(areaToGeometry(area, "area", "mm2"), raws))} mm²`;

    $("diameterResult").textContent =
      area === null
        ? "Equivalent circular diameter: not yet determined."
        : `Equivalent circular diameter: ${scientificText(format(areaToGeometry(area, "diameter", "mm"), raws))} mm`;
  }

  // ====================================
  // CLEAR OLD RESULTS
  // ====================================

  function clearResult() {
    clearWorking(form);
    if (locked !== null) {
      fields[locked].value = "";

      fields[locked].readOnly = false;

      fields[locked].classList.remove("calculated-value");

      delete cache[locked];

      locked = null;
    }

    showGeometry(null);
  }

  // ====================================
  // MAIN CALCULATION
  // ====================================

  function calculate() {
    clearResult();

    try {
      const entries = {};

      const known = {};

      let firstError = null;

      // Read all fields, preserving valid
      // quantities even if another is invalid.

      for (const k of keys) {
        try {
          const e = read(k);

          if (e) {
            entries[k] = e;

            known[k] = e.si;
          }
        } catch (error) {
          firstError ??= error;
        }
      }

      if (firstError) throw firstError;

      if (entries.A) {
        showGeometry(known.A, [entries.A.raw]);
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

      const result = solveResistivity(known);

      if (result.value === null) {
        return message(result.message, "warning");
      }

      const k = result.unknown;

      const raws = Object.values(entries).map((e) => e.raw);

      const output = format(
        display(k, result.value),

        raws,
      );

      locked = k;

      fields[k].value = scientificInput(output);

      fields[k].readOnly = true;

      fields[k].classList.add("calculated-value");

      if (k === "A") {
        showGeometry(result.value, raws);
      }

      showWorking(form, "resistivity", known, {...known,[k]:result.value, ...(k === "A" && mode !== "area" ? {[mode]:areaToGeometry(result.value,mode,"m")} : {})}, (key,n) => format(n,raws));
      const label = k === "A" ? geometryLabels[mode] : names[k];

      message(
        `${label} calculated. ` +
          (result.value === 0
            ? "Zero resistance or resistivity represents the ideal limit of this model. "
            : "") +
          "The model assumes a uniform conductor at constant temperature.",
      );
    } catch (error) {
      clearResult();

      message(error.message, "error");
    }
  }

  // ====================================
  // GEOMETRY MODE CHANGES
  // Preserve a valid physical area.
  // ====================================

  function setGeometry(next) {
    mode = next;

    modeSelect.value = next;

    $("labelA").textContent = geometryLabels[mode];

    units.A.setAttribute(
      "aria-label",

      `Unit of ${geometryLabels[mode]}`,
    );

    const options = mode === "area" ? areaOptions : lengthOptions;

    units.A.replaceChildren(
      ...options.map(([value, label]) => new Option(label, value)),
    );

    units.A.value = mode === "area" ? "mm2" : "mm";
  }

  modeSelect.addEventListener("change", () => {
    const next = modeSelect.value;

    let entry = null;

    let invalid = false;

    if (locked !== "A") {
      try {
        entry = read("A");
      } catch {
        invalid = true;
      }
    }

    setGeometry(next);

    delete cache.A;

    if (entry) {
      fields.A.value = formatPlainNumber(display("A", entry.si));

      cache.A = {
        ...entry,

        text: fields.A.value,

        unit: units.A.value,
      };
    } else {
      fields.A.value = "";
    }

    calculate();

    if (invalid && !$("resStatusBox").classList.contains("border-danger")) {
      message(
        "The previous cross-section input was invalid and has been cleared. The calculator now uses the remaining valid inputs.",

        "warning",
      );
    }
  });

  // ====================================
  // INPUT EVENTS, UNITS AND CLIPBOARD
  // ====================================

  for (const k of keys) {
    fields[k].addEventListener("input", () => {
      if (locked === k) return;

      delete cache[k];

      calculate();
    });

    // Preserve the physical quantity
    // and original significant figures.

    units[k].addEventListener("change", () => {
      const entry = cache[k];

      if (
        locked !== k &&
        entry &&
        fields[k].value.trim().replace(/−/g, "-").replace(/,/g, ".") === entry.text
      ) {
        try {
          fields[k].value = formatPlainNumber(display(k, entry.si));

          entry.text = fields[k].value;

          entry.unit = units[k].value;
        } catch (error) {
          units[k].value = entry.unit;

          return message(error.message, "error");
        }
      }

      calculate();
    });

    // Copy calculated quantities.

    fields[k].addEventListener("click", async () => {
      if (locked !== k || !fields[k].value) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        $("resCopyFeedback").textContent = "Value copied.";
      } catch {
        fields[k].select();

        $("resCopyFeedback").textContent =
          "Value selected. Press Ctrl+C to copy.";
      }
    });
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
  // RESET CALCULATOR
  // ====================================

  $("clearButton").addEventListener("click", () => {
    clearResult();

    form.reset();

    setGeometry("area");

    for (const k of keys) {
      delete cache[k];

      if (k !== "A") {
        units[k].value = base[k];
      }
    }

    calculate();

    fields.R.focus();
  });

  // ====================================
  // RENDER EQUATIONS
  // ====================================

  [
    String.raw`\rho=\frac{RA}{L}`,

    String.raw`R=\frac{\rho L}{A}`,

    String.raw`L=\frac{RA}{\rho}`,

    String.raw`A=\frac{\rho L}{R}`,

    String.raw`A=\pi r^2`,

    String.raw`A=\frac{\pi d^2}{4}`,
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

  setGeometry("area");

  calculate();
}
