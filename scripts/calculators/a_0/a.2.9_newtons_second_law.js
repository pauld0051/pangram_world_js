import {
  convertForce,
  convertMass,
  convertAcceleration,
  convertMomentum,
  convertTime,
} from "../../utils/units.js";

import {
  calculateSigFigs,
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";

// ========================================
// CELESTIAL BODY PRESETS
// ========================================
// Approximate free-fall accelerations in m/s².
// Strings preserve significant figures.

const planets = {
  e: ["Earth", "9.807"],
  me: ["Mercury", "3.70"],
  ve: ["Venus", "8.87"],
  ma: ["Mars", "3.71"],
  ju: ["Jupiter", "24.79"],
  sa: ["Saturn", "10.44"],
  ur: ["Uranus", "8.69"],
  ne: ["Neptune", "11.15"],
  pl: ["Pluto", "0.620"],
  mo: ["Moon", "1.625"],
  su: ["Sun", "274"],
  io: ["Io", "1.796"],
  eu: ["Europa", "1.314"],
  ga: ["Ganymede", "1.428"],
  ca: ["Callisto", "1.235"],
  ti: ["Titan", "1.352"],
  tr: ["Triton", "0.779"],
};

// ========================================
// INITIALISE CALCULATOR
// ========================================

function initialise() {
  const byId = (id) => document.getElementById(id);

  const fields = {
    F: byId("inputF"),
    m: byId("inputM"),
    a: byId("inputG"),
    p: byId("inputDeltaP"),
    t: byId("inputT"),
  };

  const units = {
    F: byId("unitForce"),
    m: byId("unitMass"),
    a: byId("unitGravity"),
    p: byId("unitMomentum"),
    t: byId("unitTime"),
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

  const names = {
    F: "Net force",
    m: "Mass",
    a: "Acceleration",
    p: "Change in momentum",
    t: "Time interval",
  };

  const keys = Object.keys(fields);

  const sig = byId("sigFigCheckbox");
  const status = byId("newtonStatus");

  const calculated = new Set();

  const isPlanet = () => Object.hasOwn(planets, units.a.value);

  const read = (key) => fields[key].value.trim();

  let previousUnit = units.a.value;

  // ========================================
  // STATUS MESSAGES
  // ========================================

  function message(text, error = false) {
    status.textContent = text;

    status.classList.toggle("text-danger", error);

    status.classList.toggle("text-muted", !error);
  }

  // ========================================
  // CLEAR PREVIOUS CALCULATED RESULTS
  // ========================================

  function clearResults() {
    for (const key of calculated) {
      fields[key].value = "";
      fields[key].readOnly = false;
    }

    calculated.clear();

    fields.a.readOnly = isPlanet();
  }

  // ========================================
  // UNIT CONVERSIONS
  // ========================================

  function convert(key, value, toSI) {
    const unit = key === "a" && isPlanet() ? "ms2" : units[key].value;

    return converters[key](
      value,
      toSI ? unit : base[key],
      toSI ? base[key] : unit,
    );
  }

  // ========================================
  // NUMERIC VALIDATION
  // ========================================

  function parse(raw) {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) {
      return NaN;
    }

    return Number(raw);
  }

  // ========================================
  // SIGNIFICANT FIGURES
  // ========================================

  function format(value, raws) {
    if (value === 0) return "0";

    if (!sig.checked) {
      return formatPlainNumber(value);
    }

    const digits = Math.min(15, findLeastSigFigs(raws));

    if (!digits) {
      return formatPlainNumber(value);
    }

    const text = formatToSigFigs(value, digits);

    return calculateSigFigs(text) === digits
      ? text
      : value.toExponential(digits - 1);
  }

  // ========================================
  // MAIN CALCULATION ENGINE
  // ========================================

  function calculate() {
    clearResults();

    const values = {};
    const sources = {};
    const raw = {};

    const has = (key) => Object.hasOwn(values, key);

    try {
      // Read and validate all known inputs.

      for (const key of keys) {
        if (!read(key)) continue;

        raw[key] = read(key);

        const n = parse(raw[key]);

        if (!Number.isFinite(n)) {
          throw Error(`${names[key]} must be a valid number.`);
        }

        if ((key === "m" || key === "t") && n <= 0) {
          throw Error(`${names[key]} must be greater than zero.`);
        }

        const si = convert(key, n, true);

        if (!Number.isFinite(si) || (n !== 0 && si === 0)) {
          throw Error("Value outside the supported numeric range.");
        }

        values[key] = si;
        sources[key] = [key];
      }

      // Store a newly derived quantity.
      // Keep track of its original input sources
      // for significant figure calculations.

      function derive(key, value, parents) {
        if (!Number.isFinite(value)) {
          throw Error("Result outside the supported numeric range.");
        }

        if ((key === "m" || key === "t") && value <= 0) {
          throw Error(
            `${names[key]} must be greater than zero. Check the signs and values.`,
          );
        }

        if (value === 0 && parents.every((k) => values[k] !== 0)) {
          throw Error("Result outside the supported numeric range.");
        }

        values[key] = value;

        sources[key] = [...new Set(parents.flatMap((k) => sources[k]))];
      }

      // ====================================
      // GENERAL PRODUCT SOLVER
      // ====================================
      //
      // Solves z = x × y.
      //
      // x is always strictly positive:
      // either mass or elapsed time.

      function product(z, x, y) {
        if (has(x) && has(y)) {
          const expected = values[x] * values[y];

          if (
            !Number.isFinite(expected) ||
            (expected === 0 && values[y] !== 0)
          ) {
            throw Error("Result outside the supported numeric range.");
          }

          if (!has(z)) {
            derive(z, expected, [x, y]);
          } else if (
            Math.abs(values[z] - expected) >
            1e-9 * Math.max(Math.abs(values[z]), Math.abs(expected))
          ) {
            throw Error(
              `Inconsistent values: check ${names[z]}, ${names[x]} and ${names[y]}.`,
            );
          }
        } else if (has(z) && has(x)) {
          derive(y, values[z] / values[x], [z, x]);
        } else if (has(z) && has(y)) {
          if (values[y] === 0) {
            if (values[z] !== 0) {
              throw Error(
                `Non-zero ${names[z].toLowerCase()} is inconsistent with zero ${names[y].toLowerCase()}.`,
              );
            }

            // 0 = x × 0
            // x cannot be uniquely determined.
          } else {
            derive(x, values[z] / values[y], [z, y]);
          }
        } else if (has(y) && values[y] === 0) {
          derive(z, 0, [y]);
        } else if (has(z) && values[z] === 0) {
          derive(y, 0, [z]);
        }
      }

      // ====================================
      // SOLVE BOTH PHYSICAL EQUATIONS
      // ====================================
      //
      // F = ma
      // Δp = FΔt
      //
      // Repeat until no new quantity
      // can be calculated.
      //
      // Intermediate values are not rounded.

      let count;

      do {
        count = Object.keys(values).length;

        product("F", "m", "a");
        product("p", "t", "F");
      } while (Object.keys(values).length > count);

      // ====================================
      // PREPARE CALCULATED RESULTS
      // ====================================

      const outputs = {};

      for (const key of keys) {
        if (!has(key) || Object.hasOwn(raw, key)) {
          continue;
        }

        const display = convert(key, values[key], false);

        if (!Number.isFinite(display) || (values[key] !== 0 && display === 0)) {
          throw Error("Result outside the supported numeric range.");
        }

        outputs[key] = format(
          display,
          sources[key].map((k) => raw[k]),
        );
      }

      // Only lock quantities that have
      // actually been determined.

      for (const [key, text] of Object.entries(outputs)) {
        fields[key].value = text;
        fields[key].readOnly = true;

        calculated.add(key);
      }

      const remaining = keys.filter((k) => !has(k));

      message(
        remaining.length
          ? (calculated.size ? "Calculated what is possible. " : "") +
              "Enter more independent values if needed. Undetermined fields remain editable."
          : "All quantities determined. Edit a known value to recalculate.",
      );
    } catch (error) {
      message(error.message, true);
    }
  }

  // ========================================
  // CELESTIAL BODY SELECTION
  // ========================================

  function selectPlanet(key) {
    clearResults();

    units.a.value = key;
    previousUnit = key;

    fields.a.value = planets[key][1];
    fields.a.readOnly = true;

    calculate();
  }

  // ========================================
  // INPUT EVENTS
  // ========================================

  for (const key of keys) {
    fields[key].addEventListener("input", () => {
      // Recognise planet names typed
      // directly into acceleration.

      if (key === "a") {
        const word = read("a").toLowerCase();

        const match = Object.keys(planets).find(
          (p) => planets[p][0].toLowerCase() === word,
        );

        if (match) {
          selectPlanet(match);
          return;
        }
      }

      calculate();
    });

    // Click a calculated value to copy it.

    fields[key].addEventListener("click", async () => {
      if (!fields[key].readOnly || !read(key)) return;

      try {
        await navigator.clipboard.writeText(fields[key].value);

        message(`${names[key]} copied to clipboard.`);
      } catch {
        fields[key].select();

        message("Value selected. Press Ctrl+C to copy.");
      }
    });

    if (key !== "a") {
      units[key].addEventListener("change", calculate);
    }
  }

  // ========================================
  // ACCELERATION UNIT EVENTS
  // ========================================

  units.a.addEventListener("change", () => {
    if (isPlanet()) {
      selectPlanet(units.a.value);
      return;
    }

    if (Object.hasOwn(planets, previousUnit)) {
      fields.a.value = "";
    }

    previousUnit = units.a.value;

    fields.a.readOnly = false;

    calculate();
  });

  sig.addEventListener("change", calculate);

  byId("gravityForm").addEventListener("submit", (event) => {
    event.preventDefault();
    calculate();
  });

  // ========================================
  // CLEAR CALCULATOR
  // ========================================

  byId("clearButton").addEventListener("click", () => {
    calculated.clear();

    for (const key of keys) {
      fields[key].value = "";
      fields[key].readOnly = false;
      units[key].value = base[key];
    }

    previousUnit = base.a;

    calculate();

    fields.F.focus();
  });

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  const equations = [
    String.raw`F_{\mathrm{net}} = ma = \frac{\Delta p}{\Delta t}`,
    String.raw`m = \frac{F_{\mathrm{net}}}{a}`,
    String.raw`a = \frac{F_{\mathrm{net}}}{m}`,
    String.raw`\Delta p = F_{\mathrm{net}}\Delta t`,
    String.raw`\Delta t = \frac{\Delta p}{F_{\mathrm{net}}}`,
  ];

  equations.forEach((equation, i) => {
    const el = byId(`equation${i + 1}`);

    if (window.katex) {
      window.katex.render(equation, el, {
        displayMode: true,
        throwOnError: false,
      });
    } else {
      el.textContent = equation;
    }
  });

  // Initial calculator state.

  if (isPlanet()) {
    selectPlanet(units.a.value);
  } else {
    calculate();
  }
}

// ========================================
// START CALCULATOR
// ========================================

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialise, { once: true });
} else {
  initialise();
}
