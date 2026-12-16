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
  convertMomentum,
  convertTime,
} from "../../utils/units.js";

import {
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

import { gravityByName as planets } from "../../utils/gravity_presets.js";

const keys = ["F", "m", "a", "p", "t"];

const names = {
  F: "Net force",
  m: "Mass",
  a: "Acceleration",
  p: "Change in momentum",
  t: "Elapsed time",
};

// ========================================
// NEWTON'S SECOND LAW PHYSICS ENGINE
// F = ma; delta p = F delta t.
// Signed components along one axis.
// ========================================

function validate(k, n) {
  if (!Number.isFinite(n)) {
    throw Error(`${names[k]} must be a finite number.`);
  }

  if ((k === "m" || k === "t") && n <= 0) {
    throw Error(
      `${names[k]} must be positive. Check the signs and values of your inputs.`,
    );
  }
}

export function solveNewton(known) {
  const values = { ...known };

  const sources = Object.fromEntries(Object.keys(known).map((k) => [k, [k]]));

  const has = (k) => Object.hasOwn(values, k);

  for (const k of keys) {
    if (has(k)) validate(k, values[k]);
  }

  function derive(k, n, parents) {
    validate(k, n);

    if (n === 0 && parents.every((p) => values[p] !== 0)) {
      throw Error("Result outside the supported numerical range.");
    }

    values[k] = n === 0 ? 0 : n;

    sources[k] = [...new Set(parents.flatMap((p) => sources[p]))];
  }

  // ========================================
  // GENERAL PRODUCT SOLVER
  // Solve z = x*y, where x is positive.
  // ========================================

  function product(z, x, y) {
    if (has(x) && has(y)) {
      const expected = values[x] * values[y];

      if (!Number.isFinite(expected) || (expected === 0 && values[y] !== 0)) {
        throw Error("Result outside the supported numerical range.");
      }

      if (!has(z)) {
        derive(z, expected, [x, y]);
      } else if (
        Math.abs(values[z] - expected) >
        1e-9 * Math.max(Math.abs(values[z]), Math.abs(expected))
      ) {
        throw Error(
          `Inconsistent values: check ${names[z].toLowerCase()}, ${names[x].toLowerCase()} and ${names[y].toLowerCase()}. Clear one known value to calculate it.`,
        );
      }
    } else if (has(z) && has(x)) {
      derive(y, values[z] / values[x], [z, x]);
    } else if (has(z) && has(y)) {
      if (values[y] === 0) {
        if (values[z] !== 0) {
          throw Error(
            `Non-zero ${names[z].toLowerCase()} is impossible with zero ${names[y].toLowerCase()}.`,
          );
        }

        // Zero divided by zero
        // is undetermined.
      } else {
        derive(x, values[z] / values[y], [z, y]);
      }
    } else if (has(y) && values[y] === 0) {
      derive(z, 0, [y]);
    } else if (has(z) && values[z] === 0) {
      derive(y, 0, [z]);
    }
  }

  // ========================================
  // SOLVE BOTH LINKED EQUATIONS
  // Do not round intermediate results.
  // ========================================

  let count;

  do {
    count = Object.keys(values).length;

    product("F", "m", "a");

    product("p", "t", "F");
  } while (Object.keys(values).length > count);

  return { values, sources };
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("newtonForm");

  const sig = $("sigFigCheckbox");

  const planet = $("newtonPlanet");

  const sign = $("newtonSign");

  const fields = {
    F: $("inputF"),

    m: $("inputM"),

    a: $("inputG"),

    p: $("inputDeltaP"),

    t: $("inputT"),
  };

  const units = {
    F: $("unitForce"),

    m: $("unitMass"),

    a: $("unitGravity"),

    p: $("unitMomentum"),

    t: $("unitTime"),
  };

  const base = {
    F: "N",

    m: "kg",

    a: "ms2",

    p: "kg_m_s",

    t: "s",
  };

  const converters = {
    F: convertForce,

    m: convertMass,

    a: convertAcceleration,

    p: convertMomentum,

    t: convertTime,
  };

  const locked = new Set();

  const cache = {};

  // ========================================
  // SOLUTION STATUS AND WARNINGS
  // ========================================

  function message(text, kind = "") {
    const error = kind === "error";

    const caution = kind === "warning";

    const attention = error || caution;

    const box = $("newtonStatusBox");

    const warning = $("newtonWarning");

    $("newtonStatus").textContent = text;

    $("newtonStatusHeading").textContent = error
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

    $("newtonStatus").classList.toggle("fw-semibold", attention);

    warning.hidden = !attention;

    warning.className = caution
      ? "alert alert-warning border-warning mb-3"
      : "alert alert-danger border-danger mb-3";

    $("newtonWarningHeading").textContent = caution
      ? "No unique solution"
      : "Check your inputs";

    $("newtonWarningText").textContent = attention ? text : "";

    $("newtonCopyFeedback").textContent = "";

    // Calculated acceleration cannot
    // also be a planetary preset.

    planet.disabled = locked.has("a");

    sign.disabled = locked.has("a");

    if (locked.has("a")) {
      planet.value = "";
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
      throw Error("Value outside the supported numerical range.");
    }

    return (cache[k] = {
      text,

      unit,

      raw: text,

      si: convert(k, n, unit, base[k]),
    });
  }

  // ========================================
  // CLEAR OLD RESULTS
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

      const { values, sources } = solveNewton(known);

      // ====================================
      // DISPLAY CALCULATED QUANTITIES
      // ====================================

      for (const k of keys) {
        if (Object.hasOwn(known, k) || !Object.hasOwn(values, k)) continue;

        const n = convert(
          k,

          values[k],

          base[k],

          units[k].value,
        );

        const digits = Math.min(
          15,

          findLeastSigFigs(sources[k].map((p) => entries[p].raw)),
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

      showWorking(form, "newton", known, values, (k,n) => n === 0 ? "0" : sig.checked ? formatToSigFigs(n, Math.min(15, findLeastSigFigs(sources[k].map(p => entries[p].raw)))) : formatPlainNumber(n));
      const missing = keys.filter((k) => !Object.hasOwn(values, k));

      if (!missing.length) {
        message(
          "All quantities determined. Signed force, acceleration and momentum change refer to the same chosen axis.",
        );
      } else if (
        values.F === 0 &&
        missing.some((k) => k === "m" || k === "t")
      ) {
        message(
          "Zero net force implies zero acceleration and zero change in momentum. These zero values cannot uniquely determine mass or elapsed time. Enter an independent value if needed.",

          "warning",
        );
      } else {
        message(
          (locked.size
            ? "Calculated all quantities currently possible. "
            : "Enter independent known quantities. ") +
            "Still undetermined: " +
            missing.map((k) => names[k].toLowerCase()).join(", ") +
            ".",
        );
      }
    } catch (error) {
      clearResults();

      message(error.message, "error");
    }
  }

  // ========================================
  // FREE-FALL PRESETS
  // ========================================

  planet.replaceChildren(
    new Option("Choose a celestial body", ""),

    ...Object.entries(planets).map(
      ([name, value]) =>
        new Option(
          `${name} (${value} m s⁻²)`,

          name,
        ),
    ),
  );

  function applyPlanet() {
    if (locked.has("a") || !Object.hasOwn(planets, planet.value)) return;

    fields.a.value = (sign.value === "-" ? "-" : "") + planets[planet.value];

    units.a.value = "ms2";

    delete cache.a;

    calculate();
  }

  planet.addEventListener("change", applyPlanet);

  sign.addEventListener("change", applyPlanet);

  // ========================================
  // INPUT AND UNIT EVENTS
  // ========================================

  for (const k of keys) {
    fields[k].addEventListener("input", () => {
      if (locked.has(k)) return;

      delete cache[k];

      // Recognise typed planet names,
      // including negative acceleration.

      if (k === "a") {
        const text = fields.a.value

          .trim()

          .replace(/−/g, "-").replace(/,/g, ".");

        const name = Object.keys(planets).find(
          (p) => p.toLowerCase() === text.replace(/^[+-]/, "").toLowerCase(),
        );

        if (name) {
          planet.value = name;

          sign.value = text.startsWith("-") ? "-" : "+";

          return applyPlanet();
        }

        planet.value = "";

        sign.value = text.startsWith("-") ? "-" : "+";
      }

      calculate();
    });

    // ====================================
    // UNIT CONVERSION
    // Preserve the physical quantity and
    // original significant figures.
    // ====================================

    units[k].addEventListener("change", () => {
      const entry = cache[k];

      if (
        !locked.has(k) &&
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

      if (k === "a") {
        planet.value = "";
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

        $("newtonCopyFeedback").textContent = "Value copied.";
      } catch {
        fields[k].select();

        $("newtonCopyFeedback").textContent =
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
      units[k].value = base[k];

      delete cache[k];
    }

    planet.value = "";

    sign.value = "+";

    calculate();

    fields.F.focus();
  });

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  [
    String.raw`F=ma`,

    String.raw`m=\frac{F}{a}`,

    String.raw`a=\frac{F}{m}`,

    String.raw`\Delta p=F\Delta t`,

    String.raw`F=\frac{\Delta p}{\Delta t}`,

    String.raw`\Delta t=\frac{\Delta p}{F}`,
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
