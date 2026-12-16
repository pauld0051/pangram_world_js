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
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

import { attachGravityPresets } from "../../utils/gravity_presets.js";

// ========================================
// KINETIC FRICTION PHYSICS ENGINE
// Right is positive.
// Friction opposes the current velocity.
// ========================================

export function solveKinetic(m, N, direction, F, mu, a) {
  if (
    ![m, N].every((x) => Number.isFinite(x) && x > 0) ||
    ![1, -1].includes(direction)
  ) {
    throw Error("Mass and normal force must be positive.");
  }

  if (
    [F, mu, a].some((x) => x !== null && !Number.isFinite(x)) ||
    (mu !== null && mu < 0)
  ) {
    throw Error("Enter finite values and a non-negative friction coefficient.");
  }

  const known = [F, mu, a].filter((x) => x !== null).length;

  if (known < 2) {
    return {
      F,
      mu,
      a,
      fk: mu === null ? null : mu * N,
      net: null,
      complete: false,
    };
  }

  // Solve the missing quantity.

  if (F === null) {
    F = m * a + direction * mu * N;
  } else if (mu === null) {
    mu = (direction * (F - m * a)) / N;

    if (mu < 0) {
      throw Error(
        "These inputs require a negative kinetic friction coefficient. Check the force and acceleration directions.",
      );
    }
  } else if (a === null) {
    a = (F - direction * mu * N) / m;
  }

  const fk = mu * N;
  const net = F - direction * fk;

  if (![F, mu, a, fk, net, m * a].every(Number.isFinite)) {
    throw Error("Result outside the supported numeric range.");
  }

  // Check Newton's second law.

  const tolerance =
    64 * Number.EPSILON * Math.max(Math.abs(F), fk, Math.abs(m * a));

  if (Math.abs(net - m * a) > tolerance) {
    throw Error(
      "Applied force, friction and acceleration do not satisfy Newton's second law. Clear one quantity to calculate it, or check the values and directions.",
    );
  }

  return {
    F,
    mu,
    a,
    fk,
    net,
    complete: true,
  };
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("kineticFrictionForm");

  const fields = {
    m: $("inputM"),
    N: $("inputN"),
    F: $("inputFApp"),
    mu: $("inputMuK"),
    a: $("inputA"),
    g: $("inputG"),
  };

  const units = {
    m: $("unitMass"),
    N: $("unitNormal"),
    F: $("unitAppliedForce"),
    a: $("unitAcceleration"),
    g: $("unitGravity"),
  };

  const base = {
    m: "kg",
    N: "N",
    F: "N",
    a: "ms2",
    g: "ms2",
  };

  const converters = {
    m: convertMass,
    N: convertForce,
    F: convertForce,
    a: convertAcceleration,
    g: convertAcceleration,
  };

  const names = {
    m: "Mass",
    N: "Normal force",
    F: "Applied force magnitude",
    mu: "Kinetic friction coefficient",
    a: "Acceleration magnitude",
    g: "Gravity",
  };

  const directions = {
    F: $("inputForceDirection"),
    a: $("inputADirection"),
  };

  const outputs = {
    outputW: ["N", "unitWeight"],
    outputFk: ["N", "unitFk"],
    outputFNet: ["N", "unitFNet"],
    outputA: ["a", "unitAccelerationOut"],
  };

  const derived = new Set();

  const cache = {};

  const sig = $("sigFigCheckbox");

  let source = null;

  // ========================================
  // SOLUTION STATUS AND WARNINGS
  // ========================================

  function message(text, error = false) {
    $("motionState").textContent = text;

    $("motionStateHeading").textContent = error
      ? "Solution status: check your inputs"
      : "Solution status";

    const box = $("motionStateWrapper");

    box.classList.toggle("bg-light", !error);

    for (const cls of ["bg-danger-subtle", "border-danger", "border-2"]) {
      box.classList.toggle(cls, error);
    }

    $("motionState").classList.toggle("fw-semibold", error);

    $("kineticWarning").hidden = !error;

    $("kineticWarningText").textContent = error ? text : "";

    $("kineticCopyFeedback").textContent = "";
  }

  // ========================================
  // UNIT CONVERSIONS
  // ========================================

  function convert(k, n, from, to) {
    const value = converters[k](n, from, to);

    if (!Number.isFinite(value) || (n !== 0 && value === 0)) {
      throw Error("Value outside the supported numeric range.");
    }

    return value;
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

    const positive = ["m", "N", "g"].includes(k);

    if (
      !Number.isFinite(n) ||
      n < 0 ||
      (n === 0 && (positive || /[1-9]/.test(text.split(/[eE]/)[0])))
    ) {
      throw Error(
        `${names[k]} must be ${positive ? "positive" : "non-negative"} and within the supported numeric range.`,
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
function decimalFormat(n, raws) {
    if (n === null) return "";

    if (!Number.isFinite(n)) {
      throw Error("Result outside the supported numeric range.");
    }

    if (n === 0) return "0";

    const digits = Math.min(15, findLeastSigFigs(raws));

    return sig.checked && digits
      ? formatToSigFigs(n, digits)
      : formatPlainNumber(n);
  }

  // ========================================
  // CLEAR PREVIOUS CALCULATED VALUES
  // ========================================

  function clearResults() {
    clearWorking(form);
    for (const k of derived) {
      fields[k].value = "";

      fields[k].classList.remove("calculated-value");

      delete cache[k];
    }

    derived.clear();

    for (const id of Object.keys(outputs)) {
      $(id).value = "";
    }
  }

  // ========================================
  // DISPLAY CALCULATED INPUT FIELDS
  // ========================================

  function put(k, n, raws) {
    if (n === null) return;

    fields[k].value = format(
      units[k] ? convert(k, Math.abs(n), base[k], units[k].value) : n,

      raws,
    );

    if (directions[k]) {
      directions[k].value = n === 0 ? "zero" : n > 0 ? "right" : "left";
    }

    fields[k].classList.add("calculated-value");

    derived.add(k);
  }

  // ========================================
  // DISPLAY OUTPUT VALUES
  // ========================================

  function out(id, n, raws) {
    if (n === null) return;

    const [k, unit] = outputs[id];

    $(id).value = format(
      convert(k, Math.abs(n), base[k], $(unit).value),

      raws,
    );
  }

  // ========================================
  // APPLY DIRECTION CONVENTIONS
  // ========================================

  function signed(k, entry) {
    if (!entry) return null;

    if (directions[k].value === "zero" && entry.si !== 0) {
      throw Error(
        `Choose a direction for the non-zero ${names[k].toLowerCase()}.`,
      );
    }

    return entry.si * (directions[k].value === "left" ? -1 : 1);
  }

  // ========================================
  // MAIN CALCULATION
  // ========================================

  function calculate() {
    clearResults();

    try {
      const g = read("g");

      const m = source === "m" ? read("m") : null;

      const N = source === "N" ? read("N") : null;

      const F = read("F");

      const mu = read("mu");

      const a = read("a");

      if (!m && !N) {
        return message("Enter mass or normal force to begin.");
      }

      if (!g) {
        return message(
          "Enter a positive gravity value or select a celestial body.",
        );
      }

      // Link mass and normal force.

      const mass = m ? m.si : N.si / g.si;

      const normal = N ? N.si : m.si * g.si;

      const massRaws = m ? [m.raw] : [N.raw, g.raw];

      const normalRaws = N ? [N.raw] : [m.raw, g.raw];

      if (
        !Number.isFinite(mass) ||
        !Number.isFinite(normal) ||
        mass <= 0 ||
        normal <= 0
      ) {
        throw Error(
          "Mass or normal force outside the supported numeric range.",
        );
      }

      if (m) {
        put("N", normal, normalRaws);
      } else {
        put("m", mass, massRaws);
      }

      // Solve kinetic friction.

      const direction = $("inputMotion").value === "right" ? 1 : -1;

      const r = solveKinetic(
        mass,

        normal,

        direction,

        signed("F", F),

        mu?.si ?? null,

        signed("a", a),
      );

      out("outputW", normal, normalRaws);

      out(
        "outputFk",

        r.fk,

        mu
          ? [...normalRaws, mu.raw]
          : [...massRaws, ...normalRaws, F?.raw, a?.raw],
      );

      showWorking(form, "kinetic", {m:m?.si,N:N?.si,g:g.si,F:signed("F",F),mu:mu?.si,a:signed("a",a),direction}, {m:mass,N:normal,W:normal,F:r.F,mu:r.mu,a:r.a,fk:r.fk,net:r.net}, (key,n) => format(n,key==="m"?massRaws:["N","W"].includes(key)?normalRaws:key==="fk"&&mu?[...normalRaws,mu.raw]:[...massRaws,...normalRaws,F?.raw,mu?.raw,a?.raw]));
      if (!r.complete) {
        return message(
          "Enter any two of applied force, kinetic friction coefficient and acceleration. Leave the third blank.",
        );
      }

      const raws = [...massRaws, ...normalRaws, F?.raw, mu?.raw, a?.raw];

      // Display the solved quantity.

      if (!F) put("F", r.F, raws);

      if (!mu) put("mu", r.mu, raws);

      if (!a) put("a", r.a, raws);

      out("outputFNet", r.net, raws);

      out("outputA", r.a, raws);

      // ====================================
      // EXPLAIN THE PHYSICAL OUTCOME
      // ====================================

      const motion = direction > 0 ? "right" : "left";

      const friction = direction > 0 ? "left" : "right";

      const state =
        r.a === 0
          ? "at constant speed"
          : Math.sign(r.a) === direction
            ? "and speeding up"
            : "and slowing down";

      const acceleration =
        r.a === 0
          ? "Acceleration is zero."
          : `Acceleration is to the ${r.a > 0 ? "right" : "left"}.`;

      message(
        `Sliding to the ${motion} ${state}. ` +
          acceleration +
          " " +
          (r.fk === 0
            ? "Kinetic friction is zero."
            : `Kinetic friction acts to the ${friction}.`) +
          (r.a * direction < 0
            ? " This model applies until the block stops."
            : ""),
      );
    } catch (error) {
      clearResults();

      message(error.message, true);
    }
  }

  // ========================================
  // INPUT EVENTS
  // ========================================

  for (const k of Object.keys(fields)) {
    fields[k].addEventListener("input", () => {
      derived.delete(k);

      fields[k].classList.remove("calculated-value");

      delete cache[k];

      // Editing either linked quantity
      // makes it the independent input.

      if (k === "m" || k === "N") {
        source = k;

        const other = k === "m" ? "N" : "m";

        fields[other].value = "";

        delete cache[other];
      }

      if (directions[k]?.value === "zero" && Number(fields[k].value.replace(/,/g, ".")) > 0) {
        directions[k].value = "right";
      }

      calculate();
    });

    // ====================================
    // INPUT UNIT CHANGE
    // Preserve the physical quantity.
    // ====================================

    units[k]?.addEventListener("change", () => {
      const entry = cache[k];

      if (
        !derived.has(k) &&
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

          return message(error.message, true);
        }
      }

      calculate();
    });
  }

  // ========================================
  // DIRECTION EVENTS
  // ========================================

  for (const k of ["F", "a"]) {
    directions[k].addEventListener("change", () => {
      if (derived.has(k) && directions[k].value !== "zero") {
        return calculate();
      }

      if (directions[k].value === "zero") {
        fields[k].value = "0";

        fields[k].dispatchEvent(
          new Event("input", {
            bubbles: true,
          }),
        );
      } else {
        calculate();
      }
    });
  }

  $("inputMotion").addEventListener("change", calculate);

  sig.addEventListener("change", calculate);

  // ========================================
  // OUTPUT UNIT CHANGES AND CLICK TO COPY
  // ========================================

  for (const [id, [, unit]] of Object.entries(outputs)) {
    $(unit).addEventListener("change", calculate);

    $(id).addEventListener("click", async () => {
      if (!$(id).value) return;

      try {
        await navigator.clipboard.writeText($(id).value);

        $("kineticCopyFeedback").textContent = "Value copied.";
      } catch {
        $(id).select();

        $("kineticCopyFeedback").textContent =
          "Value selected. Press Ctrl+C to copy.";
      }
    });
  }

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

    source = null;

    for (const k of Object.keys(cache)) {
      delete cache[k];
    }

    calculate();

    fields.m.focus();
  });

  // ========================================
  // VISIBLE GRAVITY PRESETS
  // ========================================

  attachGravityPresets(fields.g, units.g);

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  [
    String.raw`N=W=mg`,

    String.raw`f_k=\mu_k N`,

    String.raw`\sum F_x=F_{\mathrm{app},x}+f_{k,x}`,

    String.raw`a_x=\frac{\sum F_x}{m}`,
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
