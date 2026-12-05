import {
  convertDisplacement,
  convertVelocity,
  convertAcceleration,
  convertTime,
} from "../../utils/units.js";

import {
  calculateSigFigs,
  findLeastSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";

const keys = ["s", "u", "v", "a", "t"];

// ========================================
// CELESTIAL BODY PRESETS
// ========================================

const planets = {
  Earth: "9.807",
  Mercury: "3.70",
  Venus: "8.87",
  Mars: "3.71",
  Jupiter: "24.79",
  Saturn: "10.44",
  Uranus: "8.69",
  Neptune: "11.15",
  Pluto: "0.620",
  Moon: "1.625",
  Sun: "274",
  Io: "1.796",
  Europa: "1.314",
  Ganymede: "1.428",
  Callisto: "1.235",
  Titan: "1.352",
  Triton: "0.779",
};

// ========================================
// STABLE QUADRATIC SOLVER
// ========================================
// A*t² + B*t + C = 0.
// null means every time satisfies the equation.

function roots(A, B, C) {
  if (A === 0) {
    if (B === 0) {
      return C === 0 ? null : [];
    }

    return [-C / B];
  }

  const scale = Math.max(Math.abs(A), Math.abs(B), Math.abs(C));

  A /= scale;
  B /= scale;
  C /= scale;

  if (A === 0) {
    throw Error("Numerical range exceeded.");
  }

  const b2 = B * B;
  const ac = 4 * A * C;

  let d = b2 - ac;

  const tolerance = 16 * Number.EPSILON * (b2 + Math.abs(ac));

  if (d < -tolerance) return [];

  if (Math.abs(d) <= tolerance) {
    d = 0;
  }

  if (d === 0) {
    return [-B / (2 * A)];
  }

  const q = -0.5 * (B + (B >= 0 ? 1 : -1) * Math.sqrt(d));

  return [q / A, C / q];
}

// ========================================
// SUVAT PHYSICS ENGINE
// ========================================
// Solve exactly three known quantities in SI.
// Partial results represent non-unique motions.

export function solveSUVAT(known) {
  const has = (k) => Object.hasOwn(known, k);

  const { s, u, v, a, t } = known;

  const signature = keys.filter(has).join("");

  const candidates = [];

  const add = (values) => candidates.push({ ...known, ...values });

  const partial = (values, message) => ({
    solutions: [{ ...known, ...values }],

    partial: true,
    message,
  });

  const impossible = () => ({
    solutions: [],
    partial: false,

    message:
      "No physical solution for these inputs (elapsed time must be non-negative).",
  });

  if (signature.length !== 3) {
    throw Error("Enter exactly three known quantities.");
  }

  for (const k of keys.filter(has)) {
    if (!Number.isFinite(known[k])) {
      throw Error("Invalid number.");
    }
  }

  if (has("t") && t < 0) {
    return impossible();
  }

  // ========================================
  // ZERO ELAPSED TIME
  // ========================================
  // s = 0 and v = u.
  // Unknown acceleration cannot be inferred.

  if (has("t") && t === 0) {
    if ((has("s") && s !== 0) || (has("u") && has("v") && u !== v)) {
      return impossible();
    }

    const values = { s: 0 };

    if (has("u")) values.v = u;
    if (has("v")) values.u = v;

    const combined = {
      ...known,
      ...values,
    };

    if (keys.every((k) => Object.hasOwn(combined, k))) {
      return {
        solutions: [combined],
        partial: false,
        message: "",
      };
    }

    return partial(
      values,
      "Zero elapsed time: displacement is zero and velocities are equal. The remaining unknowns cannot be uniquely determined.",
    );
  }

  // ========================================
  // ALL TEN INPUT COMBINATIONS
  // ========================================

  switch (signature) {
    // ------------------------------------
    // Known s, u, t
    // ------------------------------------

    case "sut": {
      const vf = 2 * (s / t) - u;

      add({
        v: vf,
        a: (vf - u) / t,
      });

      break;
    }

    // ------------------------------------
    // Known s, v, t
    // ------------------------------------

    case "svt": {
      const ui = 2 * (s / t) - v;

      add({
        u: ui,
        a: (v - ui) / t,
      });

      break;
    }

    // ------------------------------------
    // Known s, a, t
    // ------------------------------------

    case "sat": {
      const halfChange = (a * t) / 2;

      add({
        u: s / t - halfChange,
        v: s / t + halfChange,
      });

      break;
    }

    // ------------------------------------
    // Known u, v, t
    // ------------------------------------

    case "uvt":
      add({
        a: (v - u) / t,
        s: (u / 2 + v / 2) * t,
      });

      break;

    // ------------------------------------
    // Known u, a, t
    // ------------------------------------

    case "uat": {
      const vf = u + a * t;

      add({
        v: vf,
        s: (u / 2 + vf / 2) * t,
      });

      break;
    }

    // ------------------------------------
    // Known v, a, t
    // ------------------------------------

    case "vat": {
      const ui = v - a * t;

      add({
        u: ui,
        s: (ui / 2 + v / 2) * t,
      });

      break;
    }

    // ------------------------------------
    // Known s, u, v
    // ------------------------------------

    case "suv": {
      const mean = u / 2 + v / 2;

      if (mean === 0) {
        if (s !== 0) {
          return impossible();
        }

        return partial(
          {},
          "Infinitely many possible motions: the average velocity and displacement are zero. Supply a different known quantity, such as time.",
        );
      }

      const time = s / mean;

      if (time === 0) {
        if (u !== v) {
          return impossible();
        }

        return partial(
          { t: 0 },
          "Only zero elapsed time is possible; acceleration cannot be determined.",
        );
      }

      add({
        t: time,
        a: (v - u) / time,
      });

      break;
    }

    // ------------------------------------
    // Known u, v, a
    // ------------------------------------

    case "uva": {
      if (a === 0) {
        if (u !== v) {
          return impossible();
        }

        return partial(
          u === 0 ? { s: 0 } : {},
          "Constant velocity: elapsed time is not uniquely determined. Supply time or displacement instead of acceleration.",
        );
      }

      const time = (v - u) / a;

      add({
        t: time,
        s: (u / 2 + v / 2) * time,
      });

      break;
    }

    // ------------------------------------
    // Known s, u, a
    // ------------------------------------

    case "sua": {
      const times = roots(a / 2, u, -s);

      if (times === null) {
        return partial(
          { v: 0 },
          "Object remains at rest: any non-negative elapsed time is possible.",
        );
      }

      for (const time of times) {
        add({
          t: time,
          v: u + a * time,
        });
      }

      break;
    }

    // ------------------------------------
    // Known s, v, a
    // ------------------------------------

    case "sva": {
      const times = roots(-a / 2, v, -s);

      if (times === null) {
        return partial(
          { u: 0 },
          "Object remains at rest: any non-negative elapsed time is possible.",
        );
      }

      for (const time of times) {
        add({
          t: time,
          u: v - a * time,
        });
      }

      break;
    }
  }

  // ========================================
  // VALIDATE AND SORT SOLUTIONS
  // ========================================

  if (candidates.some((r) => keys.some((k) => !Number.isFinite(r[k])))) {
    throw Error("Numerical range exceeded. Try smaller values.");
  }

  const solutions = candidates
    .filter((r) => r.t >= 0)
    .sort((x, y) => x.t - y.t);

  // Remove negative zero.

  for (const r of solutions) {
    for (const k of keys) {
      if (Object.is(r[k], -0)) {
        r[k] = 0;
      }
    }
  }

  return solutions.length
    ? {
        solutions,
        partial: false,
        message: "",
      }
    : impossible();
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

function initialise() {
  const $ = (id) => document.getElementById(id);

  const fields = {
    s: $("inputS"),
    u: $("inputU"),
    v: $("inputV"),
    a: $("inputA"),
    t: $("inputT"),
  };

  const units = {
    s: $("unitDisplacement"),
    u: $("unitInitialVelocity"),
    v: $("unitFinalVelocity"),
    a: $("unitAcceleration"),
    t: $("unitTime"),
  };

  const base = {
    s: "m",
    u: "ms",
    v: "ms",
    a: "ms2",
    t: "s",
  };

  const converters = {
    s: convertDisplacement,
    u: convertVelocity,
    v: convertVelocity,
    a: convertAcceleration,
    t: convertTime,
  };

  const names = {
    s: "Displacement",
    u: "Initial velocity",
    v: "Final velocity",
    a: "Acceleration",
    t: "Time",
  };

  const sig = $("sigFigCheckbox");
  const choice = $("suvatChoice");
  const status = $("suvatStatus");

  const locked = new Set();

  // Preserve original numerical values
  // and precision when units change.

  const cache = {};

  let branch = 0;

  // ========================================
  // STATUS MESSAGES
  // ========================================

  function message(text, error = false) {
    status.textContent = text;

    status.classList.toggle("text-danger", error);
  }

  // ========================================
  // CLEAR OLD CALCULATED RESULTS
  // ========================================

  function clearOutputs() {
    for (const k of locked) {
      fields[k].value = "";
      fields[k].readOnly = false;
    }

    locked.clear();

    $("suvatChoiceRow").hidden = true;

    choice.replaceChildren();
  }

  // ========================================
  // UNIT CONVERSIONS
  // ========================================

  function convert(k, value, from, to) {
    const n = converters[k](value, from, to);

    if (!Number.isFinite(n) || (value !== 0 && n === 0)) {
      throw Error("Value outside the supported numeric range.");
    }

    return n;
  }

  // ========================================
  // READ AND VALIDATE INPUTS
  // ========================================

  function read(k) {
    const text = fields[k].value.trim().replace(/−/g, "-");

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

    const number = Number(text);

    if (
      !Number.isFinite(number) ||
      (number === 0 && /[1-9]/.test(text.split(/[eE]/)[0]))
    ) {
      throw Error(`${names[k]} is outside the supported numeric range.`);
    }

    const si = convert(k, number, unit, base[k]);

    // Restrict extreme numerical values
    // to protect the calculation engine.

    if (si !== 0 && (Math.abs(si) > 1e100 || Math.abs(si) < 1e-100)) {
      throw Error(
        "Use quantities between 1e-100 and 1e100 in SI units, or zero.",
      );
    }

    return (cache[k] = {
      text,
      unit,
      si,
      raw: text,
    });
  }

  // ========================================
  // SIGNIFICANT FIGURES
  // ========================================

  function format(n, digits) {
    if (n === 0) return "0";

    if (!sig.checked || !digits) {
      return formatPlainNumber(n);
    }

    const text = n.toPrecision(digits);

    // Preserve significant trailing zeros.

    return calculateSigFigs(text) === digits
      ? text
      : n.toExponential(digits - 1);
  }

  // ========================================
  // MAIN CALCULATION
  // ========================================

  function calculate() {
    clearOutputs();

    try {
      const known = {};
      const raws = [];

      for (const k of keys) {
        const input = read(k);

        if (!input) continue;

        known[k] = input.si;

        raws.push(input.raw);
      }

      if (known.t < 0) {
        throw Error("Elapsed time cannot be negative.");
      }

      // Reject velocities at or above
      // the speed of light.

      for (const k of ["u", "v"]) {
        if (Math.abs(known[k]) >= 299792458) {
          throw Error(
            "Velocity must be below the speed of light. SUVAT is a classical approximation.",
          );
        }
      }

      const count = Object.keys(known).length;

      if (count < 3) {
        return message(`Enter three known quantities (${count}/3 entered).`);
      }

      if (count > 3) {
        return message(
          "Clear one known field before solving. Enter exactly three known quantities.",
          true,
        );
      }

      // Calculate in SI units.

      const result = solveSUVAT(known);

      const solutions = result.solutions.filter((r) =>
        ["u", "v"].every(
          (k) => !Object.hasOwn(r, k) || Math.abs(r[k]) < 299792458,
        ),
      );

      if (!solutions.length) {
        return message(
          result.message || "No solution below the speed of light.",
          true,
        );
      }

      const unknowns = keys.filter((k) => !Object.hasOwn(known, k));

      const digits = Math.min(15, findLeastSigFigs(raws));

      const display = (r, k) =>
        format(
          convert(k, r[k], base[k], units[k].value),

          digits,
        );

      branch = Math.min(branch, solutions.length - 1);

      const chosen = solutions[branch];

      // ====================================
      // MULTIPLE VALID SOLUTIONS
      // ====================================

      if (solutions.length > 1) {
        choice.replaceChildren(
          ...solutions.map(
            (r, i) =>
              new Option(
                `Solution ${i + 1}: ` +
                  unknowns
                    .map(
                      (k) =>
                        `${k} = ${display(r, k)} ${units[k].selectedOptions[0].textContent}`,
                    )
                    .join("; "),

                i,
              ),
          ),
        );

        choice.value = String(branch);

        $("suvatChoiceRow").hidden = false;
      }

      // ====================================
      // DISPLAY CALCULATED VALUES
      // ====================================

      const outputs = {};

      for (const k of unknowns) {
        if (Object.hasOwn(chosen, k)) {
          outputs[k] = display(chosen, k);
        }
      }

      for (const [k, text] of Object.entries(outputs)) {
        fields[k].value = text;
        fields[k].readOnly = true;

        delete cache[k];

        locked.add(k);
      }

      // Warn about relativistic effects.

      const warning = ["u", "v"].some(
        (k) => Math.abs(chosen[k]) > 0.01 * 299792458,
      )
        ? " At high speeds, relativistic effects may matter."
        : "";

      message(
        (result.partial
          ? result.message
          : solutions.length > 1
            ? "Two valid solutions. Select the motion that matches your situation."
            : "Solution found. Edit a known value to recalculate, or clear a known value to choose new inputs.") +
          warning,
      );
    } catch (error) {
      clearOutputs();

      message(error.message, true);
    }
  }

  // ========================================
  // INPUT EVENTS
  // ========================================

  for (const k of keys) {
    fields[k].addEventListener("input", () => {
      delete cache[k];

      branch = 0;

      // Recognise planet names.
      // Accept either direction:
      // Earth or -Earth.

      if (k === "a") {
        const text = fields.a.value.trim().replace(/−/g, "-");

        const name = Object.keys(planets).find(
          (p) => p.toLowerCase() === text.replace(/^[+-]/, "").toLowerCase(),
        );

        if (name) {
          fields.a.value = (text.startsWith("-") ? "-" : "") + planets[name];

          units.a.value = "ms2";
        }
      }

      calculate();
    });

    // ====================================
    // UNIT CHANGE EVENTS
    // ====================================
    // Preserve the physical quantity and
    // original input precision.

    units[k].addEventListener("change", () => {
      if (
        !locked.has(k) &&
        cache[k] &&
        fields[k].value.trim().replace(/−/g, "-") === cache[k].text
      ) {
        try {
          const entry = cache[k];

          const n = convert(k, entry.si, base[k], units[k].value);

          fields[k].value = formatPlainNumber(n);

          entry.text = fields[k].value;
          entry.unit = units[k].value;
        } catch (error) {
          units[k].value = cache[k].unit;

          message(error.message, true);

          return;
        }
      }

      calculate();
    });

    // ====================================
    // CLICK TO COPY
    // ====================================

    fields[k].addEventListener("click", async () => {
      if (!locked.has(k)) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        message(`${names[k]} copied.`);
      } catch {
        fields[k].select();

        message("Value selected. Press Ctrl+C to copy.");
      }
    });
  }

  // ========================================
  // SELECT A DIFFERENT SOLUTION
  // ========================================

  choice.addEventListener("change", () => {
    branch = Number(choice.value);

    calculate();
  });

  sig.addEventListener("change", calculate);

  $("gravityForm").addEventListener("submit", (e) => {
    e.preventDefault();

    calculate();
  });

  // ========================================
  // CLEAR CALCULATOR
  // ========================================

  $("clearButton").addEventListener("click", () => {
    clearOutputs();

    for (const k of keys) {
      fields[k].value = "";
      units[k].value = base[k];

      delete cache[k];
    }

    branch = 0;

    calculate();

    fields.s.focus();
  });

  // ========================================
  // PLANET AUTOCOMPLETE OPTIONS
  // ========================================

  $("suvatPlanets").replaceChildren(
    ...Object.keys(planets).flatMap((p) => [
      new Option(p, p),
      new Option("-" + p, "-" + p),
    ]),
  );

  // ========================================
  // RENDER SUVAT EQUATIONS
  // ========================================

  const equations = [
    String.raw`v=u+at`,

    String.raw`s=ut+\frac{1}{2}at^2`,

    String.raw`v^2=u^2+2as`,

    String.raw`s=\frac{u+v}{2}t`,

    String.raw`s=vt-\frac{1}{2}at^2`,
  ];

  equations.forEach((equation, i) => {
    const el = $("equation" + (i + 1));

    if (window.katex) {
      window.katex.render(equation, el, {
        displayMode: true,
        throwOnError: false,
      });
    } else {
      el.textContent = equation;
    }
  });

  calculate();
}

// ========================================
// START CALCULATOR
// ========================================

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialise, { once: true });
  } else {
    initialise();
  }
}
