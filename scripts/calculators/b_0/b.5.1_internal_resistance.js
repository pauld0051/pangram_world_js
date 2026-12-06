import { convertBUnit, getBUnitConversionRate } from "../../utils/units.js";

import {
  calculateSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";

// ========================================
// PASSIVE DC CELL: epsilon = I(R + r)
// All inputs are magnitudes in SI units.
// ========================================

const keys = ["emf", "I", "R", "r"];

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
// INTERNAL RESISTANCE PHYSICS ENGINE
// ========================================

export function solveInternalResistance(known) {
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

  const v = { ...known };

  const ambiguous = (message) => ({
    unknown,
    values: null,
    message,
  });

  // ========================================
  // CALCULATE EMF
  // ========================================

  if (unknown === "emf") {
    v.emf = v.I * (v.R + v.r);

    // ========================================
    // CALCULATE CURRENT
    // ========================================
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

    // ========================================
    // CALCULATE EXTERNAL OR INTERNAL
    // RESISTANCE
    // ========================================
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

    // Tolerate floating-point noise
    // at exactly zero.

    const tolerance = 16 * Number.EPSILON * Math.max(total, other);

    if (difference < -tolerance) {
      throw Error(
        `These inputs require negative ${names[unknown].toLowerCase()}. Check EMF, current and the other resistance. The total resistance is EMF divided by current.`,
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

  // ========================================
  // TERMINAL VOLTAGE AND LOST VOLTS
  // ========================================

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
// SHARED ELECTRICAL UNIT CONVERSIONS
// ========================================

const electricalKind = {

    emf: "voltage",

    I: "current",

    R: "resistance",

    r: "resistance",

    V: "voltage",

    loss: "voltage"
};

const base = {

    emf: "V",

    I: "A",

    R: "ohm",

    r: "ohm",

    V: "V",

    loss: "V"
};

function convert(k, n, from, to) {

    const result = convertBUnit(

        electricalKind[k],

        n,

        from,

        to
    );

    if (
        !Number.isFinite(result) ||
        (n !== 0 && result === 0)
    ) {

        throw Error(
            "Unsupported unit or value outside the supported numerical range."
        );
    }

    return result;
}

// ========================================
// SIGNIFICANT FIGURES
// Multiplication/division: fewest s.f.
// Addition/subtraction: coarsest place.
// Zero is treated as exact, as elsewhere.
// ========================================

const exponent = (n) => Number(Math.abs(n).toExponential().split("e")[1]);

const digitsFor = (n, place) =>
  n === 0 || !Number.isFinite(place)
    ? Infinity
    : Math.max(0, exponent(n) - place + 1);

const placeFor = (n, digits) =>
  n === 0 || !Number.isFinite(digits) ? -Infinity : exponent(n) - digits + 1;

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
    const totalDigits = digitsFor(
      total,

      Math.max(place("R"), place("r")),
    );

    d[unknown] = Math.min(
      totalDigits,

      d[unknown === "emf" ? "I" : "emf"],
    );
  } else {
    const other = unknown === "R" ? "r" : "R";

    const totalPlace = placeFor(
      values.emf / values.I,

      Math.min(d.emf, d.I),
    );

    subtractionPlace = Math.max(
      totalPlace,

      place(other),
    );

    d[unknown] = digitsFor(
      values[unknown],

      subtractionPlace,
    );
  }

  d.V = Math.min(d.I, d.R);

  d.loss = Math.min(d.I, d.r);

  return { d, subtractionPlace };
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

  let locked = null;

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
    const text = fields[k].value

      .trim()

      .replace(/−/g, "-");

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
        `${names[k]} must be a valid number. Use a decimal point or scientific notation such as 1.25e-3.`,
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
    if (locked !== null) {
      fields[locked].value = "";

      fields[locked].placeholder = "";

      fields[locked].readOnly = false;

      fields[locked].classList.remove("calculated-value");

      delete cache[locked];

      locked = null;
    }

    for (const k of ["V", "loss"]) {
      fields[k].value = "";

      fields[k].placeholder = "";
    }
  }

  // ========================================
  // DISPLAY CALCULATED QUANTITIES
  // ========================================

  function put(k, n, digits, subtractionPlace = null) {
    const unit = units[k].value;

    const converted = convert(
      k,

      n,

      base[k],

      unit,
    );

    if (converted === 0) {
      fields[k].value = "0";

      return;
    }

    if (!sig.checked || !Number.isFinite(digits)) {
      fields[k].value = formatPlainNumber(converted);

      return;
    }

    // For subtraction, preserve the
    // last reliable decimal place.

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

      const count = Math.max(
        1,

        Math.min(15, exponent(rounded) - p + 1),
      );

      fields[k].value = formatToSigFigs(rounded, count);

      return;
    }

    if (digits <= 0) {
      fields[k].value = "";

      fields[k].placeholder = "Below input precision";

      return;
    }

    fields[k].value = formatToSigFigs(
      converted,

      Math.min(15, digits),
    );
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
          `Enter three known quantities (${count}/3 entered). Leave the unknown field blank.`,
        );
      }

      if (count > 3) {
        throw Error("Leave exactly one of the four main quantities blank.");
      }

      const result = solveInternalResistance(known);

      if (result.values === null) {
        return message(
          result.message,

          "warning",
        );
      }

      const { values, unknown } = result;

      const { d, subtractionPlace } = precision(entries, values, unknown);

      // Register the lock before writing
      // to prevent stale calculated values.

      locked = unknown;

      put(
        unknown,

        values[unknown],

        d[unknown],

        subtractionPlace,
      );

      fields[unknown].readOnly = true;

      fields[unknown].classList.add("calculated-value");

      // Additional calculated outputs.

      put("V", values.V, d.V);

      put("loss", values.loss, d.loss);

      let text = result.message;

      // Detect excessive precision loss.

      if (sig.checked && d[unknown] <= 0 && values[unknown] !== 0) {
        text +=
          " The inferred resistance is comparable to or smaller than the resolution of the supplied measurements. Its rounded value and dependent voltages may not be reliable; use more precise data.";

        return message(text, "warning");
      }

      message(
        text,

        result.caution ? "warning" : "",
      );
    } catch (error) {
      clearResults();

      message(error.message, "error");
    }
  }

  // ========================================
  // INPUT EVENTS, CONVERSIONS AND COPY
  // ========================================

  for (const k of [...keys, "V", "loss"]) {
    if (keys.includes(k)) {
      fields[k].addEventListener("input", () => {
        if (locked === k) return;

        delete cache[k];

        calculate();
      });
    }

    // Preserve the physical quantity
    // and original significant figures.

    units[k].addEventListener("change", () => {
      const entry = cache[k];

      if (
        locked !== k &&
        entry &&
        fields[k].value.trim().replace(/−/g, "-") === entry.text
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

    // Copy calculated values without
    // replacing the solution status.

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

    for (const k of [...keys, "V", "loss"]) {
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

    String.raw`V_{\mathrm{lost}}=Ir`,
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
