import {
  convertForce,
  convertMass,
  convertAcceleration,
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
// Values are approximate surface gravitational
// field strengths in m/s².
//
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
    g: byId("inputG"),
  };

  const units = {
    F: byId("unitForce"),
    m: byId("unitMass"),
    g: byId("unitGravity"),
  };

  const sig = byId("sigFigCheckbox");
  const status = byId("gravityStatus");

  const names = {
    F: "Force",
    m: "Mass",
    g: "Gravity",
  };

  const keys = ["F", "m", "g"];

  let result = null;
  let previousGravityUnit = units.g.value;

  const preset = () => Object.hasOwn(planets, units.g.value);

  const read = (key) => fields[key].value.trim();

  // ========================================
  // STATUS AND ERROR MESSAGES
  // ========================================

  function message(text, error = false) {
    status.textContent = text;

    status.classList.toggle("text-danger", error);

    status.classList.toggle("text-muted", !error);
  }

  // ========================================
  // CLEAR PREVIOUS CALCULATED RESULT
  // ========================================

  function clearResult() {
    if (result !== null) {
      fields[result].value = "";
      fields[result].readOnly = false;

      result = null;
    }

    fields.g.readOnly = preset();
  }

  // ========================================
  // VALIDATE NUMERIC INPUT
  // ========================================

  function parse(raw) {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) {
      return NaN;
    }

    return Number(raw);
  }

  // ========================================
  // UNIT CONVERSIONS
  // ========================================

  function convert(key, value, toSI) {
    const unit = key === "g" && preset() ? "ms2" : units[key].value;

    const base = {
      F: "N",
      m: "kg",
      g: "ms2",
    }[key];

    const fn = {
      F: convertForce,
      m: convertMass,
      g: convertAcceleration,
    }[key];

    return fn(value, toSI ? unit : base, toSI ? base : unit);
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

    // Use scientific notation when ordinary
    // notation would hide significant zeros.

    return calculateSigFigs(text) === digits
      ? text
      : value.toExponential(digits - 1);
  }

  // ========================================
  // MAIN CALCULATION
  // ========================================

  function calculate() {
    clearResult();

    const known = keys.filter((key) => read(key) !== "");

    const values = {};

    // Validate and convert known quantities
    // into SI units.

    for (const key of known) {
      const n = parse(read(key));

      if (!Number.isFinite(n) || n < 0) {
        message(`${names[key]} must be a non-negative number.`, true);

        return;
      }

      values[key] = convert(key, n, true);

      if (!Number.isFinite(values[key]) || (n !== 0 && values[key] === 0)) {
        message("Value outside the supported numeric range.", true);

        return;
      }
    }

    if (known.length < 2) {
      message("Enter any two values. Leave the unknown field blank.");

      return;
    }

    if (known.length !== 2) {
      message("Clear one field to choose the unknown.", true);

      return;
    }

    const missing = keys.find((key) => !known.includes(key));

    let answer;

    // Calculate force: F = mg

    if (missing === "F") {
      answer = values.m * values.g;
    } else {
      // Calculate mass or gravity.

      const denominator = missing === "m" ? values.g : values.m;

      if (denominator === 0) {
        message(
          values.F === 0
            ? "0 ÷ 0: no unique solution."
            : "No solution: cannot divide by zero.",
          true,
        );

        return;
      }

      answer = values.F / denominator;
    }

    // Convert the answer from SI into the
    // selected output unit.

    const displayed = convert(missing, answer, false);

    if (
      !Number.isFinite(displayed) ||
      (answer !== 0 && displayed === 0) ||
      (answer === 0 && known.every((key) => values[key] > 0))
    ) {
      message("Result outside the supported numeric range.", true);

      return;
    }

    fields[missing].value = format(displayed, known.map(read));

    fields[missing].readOnly = true;

    result = missing;

    message(
      `${names[missing]} calculated. Edit either known value to recalculate.`,
    );
  }

  // ========================================
  // SELECT A CELESTIAL BODY
  // ========================================

  function selectPlanet(key) {
    clearResult();

    units.g.value = key;
    previousGravityUnit = key;

    fields.g.value = planets[key][1];
    fields.g.readOnly = true;

    // If both force and mass were given,
    // retain mass and calculate its new weight.

    if (read("F") && read("m")) {
      fields.F.value = "";
    }

    calculate();
  }

  // ========================================
  // INPUT EVENTS
  // ========================================

  for (const key of keys) {
    fields[key].addEventListener("input", () => {
      if (key === "g") {
        const word = read("g").toLowerCase();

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

    // Clicking a calculated or preset value
    // copies it to the clipboard.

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
  }

  // ========================================
  // UNIT SELECTION EVENTS
  // ========================================

  units.F.addEventListener("change", calculate);

  units.m.addEventListener("change", calculate);

  units.g.addEventListener("change", () => {
    if (preset()) {
      selectPlanet(units.g.value);
      return;
    }

    // Switching away from a planet
    // allows a new custom gravity value.

    if (Object.hasOwn(planets, previousGravityUnit)) {
      fields.g.value = "";
    }

    previousGravityUnit = units.g.value;

    fields.g.readOnly = false;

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
    result = null;

    units.F.value = "N";
    units.m.value = "kg";
    units.g.value = "ms2";

    previousGravityUnit = "ms2";

    for (const key of keys) {
      fields[key].value = "";
      fields[key].readOnly = false;
    }

    calculate();

    fields.F.focus();
  });

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  const equations = [
    String.raw`F_g = mg`,
    String.raw`m = \frac{F_g}{g}`,
    String.raw`g = \frac{F_g}{m}`,
  ];

  equations.forEach((equation, i) => {
    const element = byId(`equation${i + 1}`);

    if (window.katex) {
      window.katex.render(equation, element, {
        displayMode: true,
        throwOnError: false,
      });
    } else {
      element.textContent = equation;
    }
  });

  // Initial calculator state.

  if (preset()) {
    selectPlanet(units.g.value);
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
