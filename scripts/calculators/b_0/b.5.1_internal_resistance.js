/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearAdvancedWorking, showInternal } from "../../utils/calculator_advanced_worked.js";

import { convertBUnit, getBUnitConversionRate } from "../../utils/units.js";

import {
  calculateSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

// ========================================
// PASSIVE DC CELL
// All internal quantities use SI units.
// ========================================

const keys = ["emf", "I", "R", "r", "V"];

const originalKeys = ["emf", "I", "R", "r"];

const names = {
  emf: "EMF",
  I: "Current",
  R: "External resistance",
  r: "Internal resistance",
  V: "Terminal potential difference",
  loss: "Lost volts",
};

function validate(k, n) {
  if (!Number.isFinite(n) || n < 0) {
    throw Error(`${names[k]} must be a finite, non-negative number.`);
  }

  if (n !== 0 && (n < 1e-90 || n > 1e90)) {
    throw Error("Use SI quantities between 1e-90 and 1e90, or zero.");
  }
}

// ========================================
// ORIGINAL INTERNAL RESISTANCE SOLVER
// Retains the original four combinations.
// ========================================

function solveOriginal(known) {
  const missing = originalKeys.filter((k) => !Object.hasOwn(known, k));

  if (missing.length !== 1) {
    throw Error("Enter exactly three known quantities.");
  }

  for (const k of originalKeys) {
    if (Object.hasOwn(known, k)) {
      validate(k, known[k]);
    }
  }

  const unknown = missing[0];

  const v = { ...known };

  const ambiguous = (message) => ({
    unknown,
    values: null,
    message,
  });

  // Calculate EMF.

  if (unknown === "emf") {
    v.emf = v.I * (v.R + v.r);

    // Calculate current.
  } else if (unknown === "I") {
    const total = v.R + v.r;

    if (total === 0) {
      if (v.emf !== 0) {
        throw Error(
          "A non-zero EMF with zero total resistance is an ideal short circuit. No finite current satisfies this model.",
        );
      }

      return ambiguous(
        "Zero EMF and zero total resistance do not determine a unique current. Enter a positive resistance.",
      );
    }

    v.I = v.emf / total;

    // Calculate either resistance.
  } else {
    if (v.I === 0) {
      if (v.emf !== 0) {
        throw Error(
          "A non-zero EMF with zero current requires an open circuit or an unmodelled effect. No finite resistance satisfies this equation.",
        );
      }

      return ambiguous(
        "Zero EMF and zero current do not determine a unique resistance. Enter a non-zero current and EMF, or supply another known resistance.",
      );
    }

    const total = v.emf / v.I;

    const other = unknown === "R" ? v.r : v.R;

    const difference = total - other;

    const tolerance = 16 * Number.EPSILON * Math.max(total, other);

    if (difference < -tolerance) {
      throw Error(
        `These inputs require negative ${names[unknown].toLowerCase()}. Check EMF, current and the other resistance.`,
      );
    }

    v[unknown] = Math.abs(difference) <= tolerance ? 0 : difference;
  }

  validate(unknown, v[unknown]);

  if (v.R + v.r === 0) {
    return ambiguous(
      "An ideal circuit with zero total resistance cannot determine a unique current at zero EMF. A real circuit has some resistance.",
    );
  }

  // Terminal potential difference and lost volts.

  const V = v.I * v.R;

  const loss = v.I * v.r;

  if (![V, loss].every(Number.isFinite)) {
    throw Error("Calculated voltage outside the supported numerical range.");
  }

  let message =
    "Solution found. Terminal potential difference plus lost volts equals the EMF.";

  let caution = false;

  if (v.R === 0 && v.I > 0) {
    caution = true;

    message =
      "Short circuit in the model: terminal voltage is zero and current is limited by internal resistance. Do not short-circuit a real cell.";
  } else if (v.I === 0) {
    message =
      "Zero EMF gives zero current in this finite-resistance circuit. An open circuit with non-zero EMF is a different case.";
  } else if (v.r === 0) {
    message =
      "Ideal cell: internal resistance and lost volts are zero, so terminal potential difference equals EMF.";
  }

  return {
    unknown,
    values: { ...v, V, loss },
    message,
    caution,
  };
}

// ========================================
// EXTENDED INTERNAL RESISTANCE SOLVER
// Terminal potential difference can now
// be supplied as an independent input.
// ========================================

export function solveInternalResistance(known) {
  const supplied = keys.filter((k) => Object.hasOwn(known, k));

  if (supplied.length !== 3 || Object.keys(known).length !== 3) {
    throw Error("Enter exactly three known quantities.");
  }

  for (const k of supplied) {
    validate(k, known[k]);
  }

  const unknowns = keys.filter((k) => !Object.hasOwn(known, k));

  // Preserve all original combinations.

  if (!Object.hasOwn(known, "V")) {
    return {
      ...solveOriginal(known),
      unknowns,
    };
  }

  const v = { ...known };

  const has = (k) => Object.hasOwn(known, k);

  const ambiguous = (message) => ({
    unknowns,
    values: null,
    message,
  });

  // Safe subtraction of two voltages.

  function difference(a, b) {
    const delta = a - b;

    const tolerance = 16 * Number.EPSILON * Math.max(a, b);

    if (delta < -tolerance) {
      throw Error(
        "Terminal potential difference cannot exceed EMF for a discharging cell.",
      );
    }

    return Math.abs(delta) <= tolerance ? 0 : delta;
  }

  // Safe division, including zero cases.

  function divide(numerator, denominator, description) {
    if (denominator === 0) {
      if (numerator !== 0) {
        throw Error(
          "These values are inconsistent with a finite passive circuit: " +
            description +
            ".",
        );
      }

      return null;
    }

    return numerator / denominator;
  }

  // I, R and V are not independent.
  // They cannot determine both EMF and r.

  if (has("I") && has("R")) {
    const expected = v.I * v.R;

    const tolerance = 16 * Number.EPSILON * Math.max(expected, v.V);

    if (Math.abs(expected - v.V) > tolerance) {
      throw Error(
        "Current, external resistance and terminal potential difference are inconsistent (V = IR).",
      );
    }

    return ambiguous(
      "Current, external resistance and terminal potential difference do not determine EMF or internal resistance. Replace one with EMF or internal resistance.",
    );
  }

  // Determine current first when unknown.

  if (!has("I")) {
    if (has("emf") && has("r")) {
      v.I = divide(
        difference(v.emf, v.V),
        v.r,
        "lost volts are non-zero but internal resistance is zero",
      );
    } else {
      v.I = divide(
        v.V,
        v.R,
        "terminal voltage is non-zero but external resistance is zero",
      );
    }

    if (v.I === null) {
      return ambiguous(
        "These inputs do not determine a unique current. Supply a non-zero resistance or a known current instead.",
      );
    }
  }

  // Handle zero-current conditions.

  if (v.I === 0 && !(has("R") && has("r"))) {
    if (v.V !== 0 || (has("emf") && v.emf !== 0)) {
      throw Error(
        "Zero current with a non-zero voltage cannot be solved as a finite passive circuit. An open circuit is outside this model.",
      );
    }

    return ambiguous(
      "Zero current and zero voltage do not determine the missing resistance. Supply a non-zero current or other independent quantities.",
    );
  }

  // Determine the remaining quantities.

  if (!has("R")) {
    v.R = v.V / v.I;
  }

  if (!has("r")) {
    v.r = difference(v.emf, v.V) / v.I;
  }

  if (!has("emf")) {
    v.emf = v.V + v.I * v.r;
  }

  for (const k of keys) {
    validate(k, v[k]);
  }

  if (v.R + v.r === 0) {
    return ambiguous(
      "An ideal circuit with zero total resistance cannot determine a unique current at zero EMF. A real circuit has some resistance.",
    );
  }

  const loss = v.I * v.r;

  const caution = v.R === 0;

  const message = caution
    ? "Short circuit in the model: terminal voltage is zero and current is limited by internal resistance. Do not short-circuit a real cell."
    : v.I === 0
      ? "Zero EMF gives zero current in this finite-resistance circuit."
      : v.r === 0
        ? "Ideal cell: internal resistance and lost volts are zero, so terminal potential difference equals EMF."
        : "Solution found. Terminal potential difference plus lost volts equals the EMF.";

  return {
    unknowns,
    values: { ...v, loss },
    message,
    caution,
  };
}

// ========================================
// SHARED ELECTRICAL UNIT CONVERSIONS
// ========================================

const electricalKind = {
  emf: "voltage",
  I: "current",
  R: "resistance",
  r: "resistance",
  V: "voltage",
  loss: "voltage",
};

const base = {
  emf: "V",
  I: "A",
  R: "ohm",
  r: "ohm",
  V: "V",
  loss: "V",
};

function convert(k, n, from, to) {
  const result = convertBUnit(electricalKind[k], n, from, to);

  if (!Number.isFinite(result) || (n !== 0 && result === 0)) {
    throw Error(
      "Unsupported unit or value outside the supported numerical range.",
    );
  }

  return result;
}

// ========================================
// SIGNIFICANT FIGURES
// ========================================

const exponent = (n) => Number(Math.abs(n).toExponential().split("e")[1]);

const digitsFor = (n, place) =>
  n === 0 || !Number.isFinite(place)
    ? Infinity
    : Math.max(0, exponent(n) - place + 1);

const placeFor = (n, digits) =>
  n === 0 || !Number.isFinite(digits) ? -Infinity : exponent(n) - digits + 1;

// Original precision calculations.

function precision(known, values, unknown) {
  const d = Object.fromEntries(
    keys.map((k) => [
      k,

      known[k]
        ? calculateSigFigs(known[k].raw)
          ? Math.min(15, calculateSigFigs(known[k].raw))
          : Infinity
        : Infinity,
    ]),
  );

  const place = (k) => placeFor(values[k], d[k]);

  const total = values.R + values.r;

  let subtractionPlace = null;

  if (unknown === "emf" || unknown === "I") {
    const totalDigits = digitsFor(total, Math.max(place("R"), place("r")));

    d[unknown] = Math.min(totalDigits, d[unknown === "emf" ? "I" : "emf"]);
  } else {
    const other = unknown === "R" ? "r" : "R";

    const totalPlace = placeFor(values.emf / values.I, Math.min(d.emf, d.I));

    subtractionPlace = Math.max(totalPlace, place(other));

    d[unknown] = digitsFor(values[unknown], subtractionPlace);
  }

  d.V = Math.min(d.I, d.R);

  d.loss = Math.min(d.I, d.r);

  return { d, subtractionPlace };
}

// ========================================
// PRECISION WITH MEASURED TERMINAL P.D.
// Subtract voltages before dividing by I.
// ========================================

function resultPrecision(known, values, unknowns) {
  if (!known.V) {
    const { d, subtractionPlace } = precision(known, values, unknowns[0]);

    return {
      d,
      places: {
        [unknowns[0]]: subtractionPlace,
      },
    };
  }

  const d = Object.fromEntries(
    keys.map((k) => [
      k,

      known[k]
        ? Math.min(15, calculateSigFigs(known[k].raw) || Infinity)
        : Infinity,
    ]),
  );

  const place = (k) => placeFor(values[k], d[k]);

  const places = {};

  // Both voltages are measured.

  if (known.emf) {
    places.loss = Math.max(place("emf"), place("V"));

    d.loss = digitsFor(values.loss, places.loss);
  }

  // Propagate precision to current.

  if (!known.I) {
    d.I = known.emf && known.r ? Math.min(d.loss, d.r) : Math.min(d.V, d.R);
  }

  // Propagate precision to resistance.

  if (!known.R) {
    d.R = Math.min(d.V, d.I);
  }

  if (!known.r) {
    d.r = Math.min(d.loss, d.I);
  }

  // Propagate precision to calculated EMF.

  if (!known.emf) {
    d.loss = Math.min(d.I, d.r);

    places.emf = Math.max(place("V"), placeFor(values.loss, d.loss));

    d.emf = digitsFor(values.emf, places.emf);
  }

  return { d, places };
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("internalResistanceForm");

  const sig = $("sigFigCheckbox");

  const fields = {
    emf: $("inputEmf"),
    I: $("inputI"),
    R: $("inputR"),
    r: $("inputInternalR"),
    V: $("outputV"),
    loss: $("outputLostVolts"),
  };

  const units = {
    emf: $("unitEmf"),
    I: $("unitI"),
    R: $("unitR"),
    r: $("unitInternalR"),
    V: $("unitV"),
    loss: $("unitLostVolts"),
  };

  const cache = {};

  // Two calculated inputs may now be locked.

  const locked = new Set();

  // ========================================
  // SOLUTION STATUS AND WARNINGS
  // ========================================

  function message(text, kind = "") {
    const error = kind === "error";

    const caution = kind === "warning";

    const attention = error || caution;

    const box = $("internalStatusBox");

    const warning = $("internalWarning");

    $("internalStatus").textContent = text;

    $("internalStatusHeading").textContent = error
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

    $("internalWarningHeading").textContent = caution
      ? "Important note"
      : "Check your inputs";

    $("internalWarningText").textContent = attention ? text : "";

    $("internalCopyFeedback").textContent = "";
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
      throw Error(
        `${names[k]} must be a valid number. Use a decimal point or comma, or scientific notation such as 1.25e-3.`,
      );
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

  function clearResults() {
    clearAdvancedWorking(form);
    for (const k of locked) {
      fields[k].value = "";

      fields[k].placeholder = "";

      fields[k].readOnly = false;

      fields[k].classList.remove("calculated-value");

      delete cache[k];
    }

    locked.clear();

    fields.loss.value = "";

    fields.loss.placeholder = "";
  }

  // ========================================
  // DISPLAY CALCULATED QUANTITIES
  // ========================================

  function put(k, n, digits, subtractionPlace = null) {
    const unit = units[k].value;

    const converted = convert(k, n, base[k], unit);

    if (converted === 0) {
      fields[k].value = "0";

      return;
    }

    if (!sig.checked || !Number.isFinite(digits)) {
      fields[k].value = scientificInput(formatPlainNumber(converted));

      return;
    }

    // Preserve the last reliable
    // decimal place after subtraction.

    if (subtractionPlace !== null && Number.isFinite(subtractionPlace)) {
      const p =
        subtractionPlace -
        Math.round(Math.log10(getBUnitConversionRate(electricalKind[k], unit)));

      const step = 10 ** p;

      const rounded =
        Math.round(Number((converted / step).toPrecision(15))) * step;

      if (rounded === 0) {
        fields[k].value = "0";

        return;
      }

      const count = Math.max(1, Math.min(15, exponent(rounded) - p + 1));

      fields[k].value = scientificInput(formatToSigFigs(rounded, count));

      return;
    }

    if (digits <= 0) {
      fields[k].value = "";

      fields[k].placeholder = "Below input precision";

      return;
    }

    fields[k].value = scientificInput(formatToSigFigs(converted, Math.min(15, digits)));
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
        const e = read(k);

        if (e) {
          entries[k] = e;

          known[k] = e.si;
        }
      }

      const count = Object.keys(known).length;

      if (count < 3) {
        return message(
          `Enter three known quantities (${count}/3 entered). Leave the other two fields blank.`,
        );
      }

      if (count > 3) {
        throw Error("Enter only three of the five main quantities.");
      }

      const result = solveInternalResistance(known);

      if (result.values === null) {
        return message(result.message, "warning");
      }

      const { values, unknowns } = result;

      const { d, places } = resultPrecision(entries, values, unknowns);

      // Display and lock both calculated fields.

      for (const k of unknowns) {
        locked.add(k);

        put(k, values[k], d[k], places[k] ?? null);

        fields[k].readOnly = true;

        fields[k].classList.add("calculated-value");
      }

      // Additional result: lost volts.

      put("loss", values.loss, d.loss, places.loss ?? null);

      // Do not publish a numerical derivation below input precision.
      if (!sig.checked || [...unknowns,"loss"].every(k=>!(d[k]<=0 && values[k]!==0))) {
        showInternal(form,known,values,(k,n)=>{
          if(n===0)return "0";
          if(!sig.checked||!Number.isFinite(d[k]))return formatPlainNumber(n);
          const p=places[k];
          if(p!==null && Number.isFinite(p)){
            const step=10**p;
            const rounded=Math.round(Number((n/step).toPrecision(15)))*step;
            if(rounded===0)return "0";
            const count=Math.max(1,Math.min(15,exponent(rounded)-p+1));
            return formatToSigFigs(rounded,count);
          }
          return d[k]>0?formatToSigFigs(n,Math.min(15,d[k])):null;
        });
      }
      let text = result.message;

      // Detect insufficient input precision.

      if (
        sig.checked &&
        [...unknowns, "loss"].some((k) => d[k] <= 0 && values[k] !== 0)
      ) {
        text +=
          " An inferred quantity is below the resolution of the supplied measurements. Use more precise data.";

        return message(text, "warning");
      }

      message(text, result.caution ? "warning" : "");
    } catch (error) {
      clearResults();

      message(error.message, "error");
    }
  }

  // ========================================
  // INPUT EVENTS, CONVERSIONS AND COPY
  // ========================================

  for (const k of [...keys, "loss"]) {
    if (keys.includes(k)) {
      fields[k].addEventListener("input", () => {
        if (locked.has(k)) return;

        delete cache[k];

        calculate();
      });
    }

    // Preserve the physical quantity
    // when changing units.

    units[k].addEventListener("change", () => {
      const entry = cache[k];

      if (
        !locked.has(k) &&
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

    // Click calculated values to copy.

    fields[k].addEventListener("click", async () => {
      if (!fields[k].readOnly || !fields[k].value) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        $("internalCopyFeedback").textContent = "Value copied.";
      } catch {
        fields[k].select();

        $("internalCopyFeedback").textContent =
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
  // CLEAR CALCULATOR
  // ========================================

  $("clearButton").addEventListener("click", () => {
    clearResults();

    form.reset();

    for (const k of [...keys, "loss"]) {
      units[k].value = base[k];

      delete cache[k];
    }

    calculate();

    fields.emf.focus();
  });

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  [
    String.raw`\varepsilon=I(R+r)`,

    String.raw`I=\frac{\varepsilon}{R+r}`,

    String.raw`R=\frac{\varepsilon}{I}-r`,

    String.raw`r=\frac{\varepsilon}{I}-R`,

    String.raw`V=IR=\varepsilon-Ir`,

    String.raw`V_{\mathrm{lost}}=Ir=\varepsilon-V`,

    String.raw`r=\frac{\varepsilon-V}{I}`,

    String.raw`R=\frac{V}{I}`,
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
