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
  convertAcceleration,
} from "../../utils/units.js";

import {
  calculateSigFigs,
  findLeastSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

// ========================================
// CELESTIAL BODY PRESETS
// ========================================

import { attachGravityPresets } from "../../utils/gravity_presets.js";

// ========================================
// STATIC FRICTION PHYSICS ENGINE
// ========================================
// All forces are magnitudes in newtons.
// F = null means the applied force is unknown.

export function solveStatic(N, mu, F) {
  for (const [name, value] of Object.entries({ N, mu, F })) {
    if (value !== null && (!Number.isFinite(value) || value < 0)) {
      throw Error(`Invalid ${name}.`);
    }
  }

  if (N <= 0) {
    throw Error("Normal force must be positive.");
  }

  const limit = mu === null ? null : mu * N;

  const minimumMu = F === null ? null : F / N;

  if ([limit, minimumMu].some((x) => x !== null && !Number.isFinite(x))) {
    throw Error("Result outside the supported numeric range.");
  }

  if ((mu > 0 && limit === 0) || (F > 0 && minimumMu === 0)) {
    throw Error("Result outside the supported numeric range.");
  }

  const r = {
    limit,
    minimumMu,
    actual: null,
    state: "unknown",
  };

  // Applied force is not known.

  if (F === null) return r;

  // No applied horizontal force.

  if (F === 0) {
    return {
      ...r,
      actual: 0,
      state: "rest",
    };
  }

  // Friction coefficient is not known.

  if (limit === null) return r;

  // Floating-point tolerance for equality.

  const tol = 32 * Number.EPSILON * Math.max(F, limit);

  // Limiting equilibrium.

  if (Math.abs(F - limit) <= tol) {
    return {
      ...r,
      actual: F,
      state: "limit",
    };
  }

  // Static friction maintains equilibrium.

  if (F < limit) {
    return {
      ...r,
      actual: F,
      state: "rest",
    };
  }

  // Static friction is no longer applicable
  // after sliding begins.

  return {
    ...r,
    state: "slip",
  };
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("staticFrictionForm");
  const sig = $("sigFigCheckbox");

  const fields = {
    m: $("inputM"),
    N: $("inputN"),
    F: $("inputFApp"),
    mu: $("inputMuS"),
    g: $("inputG"),
  };

  const units = {
    m: $("unitMass"),
    N: $("unitNormal"),
    F: $("unitAppliedForce"),
    g: $("unitGravity"),
  };

  const base = {
    m: "kg",
    N: "N",
    F: "N",
    g: "ms2",
  };

  const converters = {
    m: convertMass,
    N: convertForce,
    F: convertForce,
    g: convertAcceleration,
  };

  const names = {
    m: "Mass",
    N: "Normal force",
    F: "Applied force",
    mu: "Static friction coefficient",
    g: "Gravity",
  };

  const outputs = [
    "outputW",
    "outputFsMax",
    "outputFsActual",
    "outputFMin",
    "outputMinimumMu",
  ];

  // Preserve original input precision.

  const cache = {};

  // Determines whether mass or normal force
  // is the independently entered quantity.

  let source = null;

  // ========================================
  // STATUS MESSAGES
  // ========================================

  function message(text, error = false, slipping = false) {
    const status = $("motionState");
    const box = $("motionStateWrapper");
    const heading = $("motionStateHeading");
    const warning = $("staticWarning");

    const attention = error || slipping;

    status.textContent = text;

    heading.textContent = error
      ? "Solution status: check your inputs"
      : slipping
        ? "Solution status: sliding begins"
        : "Solution status";

    // Highlight the solution status.

    box.classList.toggle("bg-light", !attention);

    box.classList.toggle("bg-danger-subtle", error);
    box.classList.toggle("border-danger", error);

    box.classList.toggle("bg-warning-subtle", slipping);
    box.classList.toggle("border-warning", slipping);

    box.classList.toggle("border-2", attention);

    status.classList.toggle("text-danger-emphasis", error);

    status.classList.toggle("text-warning-emphasis", slipping);

    status.classList.toggle("fw-semibold", attention);

    // Display a prominent warning above the inputs.

    warning.hidden = !attention;

    warning.className = slipping
      ? "alert alert-warning border-warning mb-3"
      : "alert alert-danger border-danger mb-3";

    $("staticWarningHeading").textContent = slipping
      ? "Static friction is insufficient"
      : "Check your inputs";

    $("staticWarningText").textContent = attention ? text : "";

    // Highlight calculated fields without locking them.

    fields.m.classList.toggle(
      "calculated-value",

      source === "N" && !!fields.m.value,
    );

    fields.N.classList.toggle(
      "calculated-value",

      source === "m" && !!fields.N.value,
    );
  }

  // ========================================
  // NUMERIC RANGE VALIDATION
  // ========================================

  function checked(n, original = n) {
    if (!Number.isFinite(n) || (original !== 0 && n === 0)) {
      throw Error("Value outside the supported numeric range.");
    }

    return n;
  }

  // ========================================
  // UNIT CONVERSIONS
  // ========================================

  function convert(k, n, from, to) {
    return checked(converters[k](n, from, to), n);
  }

  // ========================================
  // READ AND VALIDATE INPUT
  // ========================================

  function read(k) {
    const text = fields[k].value.trim().replace(/−/g, "-").replace(/,/g, ".");

    const unit = units[k]?.value ?? "";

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
      n < 0 ||
      (n === 0 &&
        (/[1-9]/.test(text.split(/[eE]/)[0]) || ["m", "N", "g"].includes(k)))
    ) {
      throw Error(
        `${names[k]} must be ${["m", "N", "g"].includes(k) ? "positive" : "non-negative"} and within the supported numeric range.`,
      );
    }

    const si = units[k] ? convert(k, n, unit, base[k]) : n;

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

  function format(...args) {
    return scientificInput(decimalFormat(...args));
}
function decimalFormat(n, sources) {
    if (n === null) return "";

    if (n === 0) return "0";

    const digits = Math.min(15, findLeastSigFigs(sources));

    if (!sig.checked || !digits) {
      return formatPlainNumber(n);
    }

    const text = n.toPrecision(digits);

    // Preserve unambiguous trailing zeros.

    return calculateSigFigs(text) === digits
      ? text
      : n.toExponential(digits - 1);
  }

  // ========================================
  // CLEAR OLD RESULTS
  // ========================================

  function clearOutputs() {
    clearWorking(form);
    for (const id of outputs) {
      $(id).value = "";
    }

    $("outputFsActual").placeholder = "";

    $("frictionDirection").textContent = "";

    $("forceDiagram").replaceChildren();
  }

  // ========================================
  // DYNAMIC FORCE DIAGRAM
  // ========================================

  function draw(N, F, actual, right) {
    const svg = $("forceDiagram");

    const ns = "http://www.w3.org/2000/svg";

    function add(tag, attrs, text) {
      const el = document.createElementNS(ns, tag);

      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, v);
      }

      if (text) el.textContent = text;

      svg.append(el);
    }

    // Horizontal surface.

    add("line", {
      x1: 20,
      y1: 129,
      x2: 340,
      y2: 129,
      stroke: "#64748b",
      "stroke-width": 2,
    });

    // Block.

    add("rect", {
      x: 150,
      y: 89,
      width: 60,
      height: 40,
      rx: 4,
      fill: "#7b2d39",
    });

    // All force arrows use the same scale.

    const maxForce = Math.max(N, F ?? 0, actual ?? 0);

    const scaled = (n) => 75 * (n / maxForce);

    function arrow(dx, dy, label, colour) {
      const length = Math.hypot(dx, dy);

      if (length < 0.1) return;

      const ux = dx / length;
      const uy = dy / length;

      const x = 180;
      const y = 109;

      const x2 = x + dx;
      const y2 = y + dy;

      const h = Math.min(7, length / 2);

      add("line", {
        x1: x,
        y1: y,
        x2,
        y2,
        stroke: colour,
        "stroke-width": 3,
      });

      // Arrowhead.

      add("path", {
        d: `M${x2} ${y2} L${x2 - h * ux - h * 0.5 * uy} ${y2 - h * uy + h * 0.5 * ux} L${x2 - h * ux + h * 0.5 * uy} ${y2 - h * uy - h * 0.5 * ux} Z`,
        fill: colour,
      });

      // Force label.

      add(
        "text",
        {
          x: x2 + 12 * ux,
          y: y2 + 12 * uy + 4,
          fill: colour,
          "font-size": 12,
          "font-weight": 700,
          "text-anchor": "middle",
        },
        label,
      );
    }

    // Normal force.

    arrow(0, -scaled(N), "N", "#2563eb");

    // Weight.

    arrow(0, scaled(N), "W", "#334155");

    // Applied force.

    if (F !== null) {
      arrow((right ? 1 : -1) * scaled(F), 0, "F", "#b45309");
    }

    // Actual static friction.
    // Do not draw after slipping begins.

    if (actual !== null) {
      arrow((right ? -1 : 1) * scaled(actual), 0, "fₛ", "#16805c");
    }
  }

  // ========================================
  // MAIN CALCULATION
  // ========================================

  function calculate() {
    clearOutputs();

    const derived = source === "m" ? "N" : source === "N" ? "m" : null;

    if (derived) {
      fields[derived].value = "";

      delete cache[derived];
    }

    try {
      // Read only independently entered
      // mass or normal force.

      const m = source === "m" ? read("m") : null;

      const normal = source === "N" ? read("N") : null;

      const g = read("g");
      const mu = read("mu");
      const force = read("F");

      const F = force?.si ?? null;

      if (!m && !normal) {
        return message("Enter mass or normal force to begin.");
      }

      if (m && !g) {
        return message("Enter gravity to calculate the normal force.");
      }

      // Normal force equals weight for
      // this horizontal-surface model.

      const N = normal ? normal.si : checked(m.si * g.si, 1);

      const nSources = normal ? [normal.raw] : [m.raw, g.raw];

      // ====================================
      // LINK MASS AND NORMAL FORCE
      // ====================================

      if (source === "m") {
        fields.N.value = format(
          convert("N", N, "N", units.N.value),

          nSources,
        );
      } else if (g) {
        const mass = checked(N / g.si, N);

        fields.m.value = format(
          convert("m", mass, "kg", units.m.value),

          [normal.raw, g.raw],
        );
      }

      // ====================================
      // SOLVE THE PHYSICAL SITUATION
      // ====================================

      const r = solveStatic(N, mu?.si ?? null, F);

      const right = $("inputDirection").value === "right";

      const way = right ? "right" : "left";

      const opposite = right ? "left" : "right";

      // ====================================
      // FORMAT OUTPUTS
      // ====================================

      function out(id, n, unit, raws) {
        if (n !== null) {
          $(id).value = format(
            convert("N", n, "N", $(unit).value),

            raws,
          );
        }
      }

      // Weight.

      out("outputW", N, "unitWeight", nSources);

      // Maximum static friction.

      out("outputFsMax", r.limit, "unitFsMax", [...nSources, mu?.raw]);

      // Threshold applied force.

      out("outputFMin", r.limit, "unitFMin", [...nSources, mu?.raw]);

      // Actual static friction is equal
      // to the applied force in equilibrium.

      out("outputFsActual", r.actual, "unitFsActual", [force?.raw]);

      // Minimum coefficient for equilibrium.

      $("outputMinimumMu").value = format(r.minimumMu, [
        ...nSources,
        force?.raw,
      ]);

      // Friction direction.

      if (r.actual !== null) {
        $("frictionDirection").textContent =
          r.actual === 0
            ? "No horizontal friction required."
            : `Acts to the ${opposite}.`;
      }

      // ====================================
      // DISPLAY MOTION STATE
      // ====================================

      if (r.state === "rest") {
        message(
          "At rest: static friction balances the applied force. Resultant force and acceleration are zero.",
        );
      } else if (r.state === "limit") {
        message(
          "Limiting equilibrium: static friction is at its maximum. Any greater applied force causes slipping.",
        );
      } else if (r.state === "slip") {
        message(
          `The applied force exceeds maximum static friction. The object begins sliding to the ${way}. Actual static friction is no longer applicable; use the kinetic friction calculator to determine acceleration.`,
          false,
          true,
        );

        $("outputFsActual").placeholder = "Not applicable";

        $("frictionDirection").textContent =
          "Not applicable after slipping begins.";
      } else if (F === null) {
        message(
          mu
            ? "Static-friction threshold calculated. Enter an applied force to test equilibrium."
            : "Enter the static friction coefficient to calculate the threshold, or an applied force to find the required coefficient.",
        );
      } else {
        message(
          "Minimum coefficient calculated. Enter the actual static friction coefficient to test equilibrium.",
        );
      }

      // Update the force diagram.

      draw(N, F, r.actual, right);
      showWorking(form, "static", {m:m?.si,N:normal?.si,g:g?.si,mu:mu?.si,F}, {N,m:m?.si ?? (g ? N/g.si : null),W:N,limit:r.limit,minimumMu:r.minimumMu,actual:r.actual}, (key,n) => format(n,key==="actual"?[force?.raw]:key==="minimumMu"?[...nSources,force?.raw]:key==="limit"?[...nSources,mu?.raw]:key==="m"?[normal?.raw,g?.raw]:nSources));
    } catch (e) {
      clearOutputs();

      message(e.message, true);
    }
  }

  // ========================================
  // INPUT EVENTS
  // ========================================

  for (const k of Object.keys(fields)) {
    fields[k].addEventListener("input", () => {
      delete cache[k];

      // Editing either linked quantity
      // makes it the independent input.

      if (k === "m" || k === "N") {
        source = k;

        const other = k === "m" ? "N" : "m";

        fields[other].value = "";

        delete cache[other];
      }

      calculate();
    });
  }

  // ========================================
  // INPUT UNIT CHANGE EVENTS
  // ========================================

  // Preserve the actual physical quantity
  // and its original significant figures.

  for (const k of Object.keys(units)) {
    units[k].addEventListener("change", () => {
      const entry = cache[k];

      if (entry && fields[k].value.trim().replace(/−/g, "-").replace(/,/g, ".") === entry.text) {
        try {
          const n = convert(k, entry.si, base[k], units[k].value);

          fields[k].value = formatPlainNumber(n);

          entry.text = fields[k].value;

          entry.unit = units[k].value;
        } catch (e) {
          units[k].value = entry.unit;

          return message(e.message, true);
        }
      }

      calculate();
    });
  }

  // ========================================
  // OUTPUT UNIT AND OPTION EVENTS
  // ========================================

  for (const id of [
    "unitWeight",
    "unitFsMax",
    "unitFsActual",
    "unitFMin",
    "inputDirection",
    "sigFigCheckbox",
  ]) {
    $(id).addEventListener("change", calculate);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    calculate();
  });

  // ========================================
  // CLEAR CALCULATOR
  // ========================================

  $("clearButton").addEventListener("click", () => {
    form.reset();

    source = null;

    for (const k of Object.keys(cache)) {
      delete cache[k];
    }

    calculate();

    fields.m.focus();
  });

  // ========================================
  // CLICK TO COPY
  // ========================================

  for (const id of outputs) {
    $(id).addEventListener("click", async () => {
      if (!$(id).value) return;

      try {
        await navigator.clipboard.writeText($(id).value);
      } catch {
        $(id).select();
      }
    });
  }

  // ========================================
  // VISIBLE GRAVITY PRESETS
  // ========================================

  attachGravityPresets(fields.g, units.g);

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  const equations = [
    String.raw`N=W=mg`,

    String.raw`|f_s|\leq \mu_s N`,

    String.raw`f_{s,\max}=\mu_s N`,

    String.raw`\mu_{s,\min}=\frac{|F_{\mathrm{app}}|}{N}`,
  ];

  equations.forEach((eq, i) => {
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