/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearWorking, showWorking } from "../../utils/calculator_worked.js";

import {
  convertVelocity,
  convertDisplacement,
  convertAcceleration,
  convertTime,
} from "../../utils/units.js";

import {
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

import { attachGravityPresets } from "../../utils/gravity_presets.js";

const launchKeys = ["theta", "u", "ux", "uy"];

const rad = Math.PI / 180;

// ========================================
// SOLVE LAUNCH CONDITIONS
// Any two of the four launch quantities.
// ========================================

export function solveLaunch(q) {
  const has = (k) => Object.hasOwn(q, k);

  if (launchKeys.filter(has).length !== 2)
    throw Error("Enter exactly two launch quantities.");

  let { theta, u, ux, uy } = q;

  for (const k of launchKeys.filter(has)) {
    if (!Number.isFinite(q[k]) || q[k] < 0)
      throw Error("Launch quantities must be non-negative.");
  }

  if (has("theta")) {
    if (theta > 90) throw Error("Launch angle must be between 0° and 90°.");

    const c = theta === 90 ? 0 : Math.cos(theta * rad);

    const s = theta === 0 ? 0 : Math.sin(theta * rad);

    if (has("ux")) {
      if (c === 0)
        throw Error(
          "At 90°, horizontal velocity must be zero and does not determine launch speed. Enter initial or vertical speed instead.",
        );

      u = ux / c;
    } else if (has("uy")) {
      if (s === 0)
        throw Error(
          "At 0°, vertical velocity must be zero and does not determine launch speed. Enter initial or horizontal speed instead.",
        );

      u = uy / s;
    }

    ux = u * c;
    uy = u * s;
  } else if (has("u")) {
    const component = has("ux") ? ux : uy;

    if (component > u)
      throw Error("A velocity component cannot exceed the initial speed.");

    const other =
      u === 0 ? 0 : u * Math.sqrt((1 - component / u) * (1 + component / u));

    if (has("ux")) uy = other;
    else ux = other;

    theta = u === 0 ? null : Math.atan2(uy, ux) / rad;
  } else {
    u = Math.hypot(ux, uy);

    theta = u === 0 ? null : Math.atan2(uy, ux) / rad;
  }

  if (![u, ux, uy].every(Number.isFinite) || u >= 299792458)
    throw Error(
      "Launch speed must be finite and below the speed of light. This is a classical model.",
    );

  return { theta, u, ux, uy };
}

// ========================================
// SOLVE PROJECTILE TRAJECTORY
// The landing event is the descending
// crossing of the selected landing height.
// ========================================

export function solveTrajectory({ y0, yL, g, ux, uy }) {
  if (![y0, yL, g, ux, uy].every(Number.isFinite) || g <= 0 || ux < 0 || uy < 0)
    throw Error("Gravity must be positive and launch components non-negative.");

  const delta = yL - y0;

  const square = uy * uy;

  const term = 2 * g * delta;

  let d = square - term;

  if (!Number.isFinite(d))
    throw Error("Result outside the supported numeric range.");

  const tolerance = 16 * Number.EPSILON * Math.max(square, Math.abs(term));

  if (d < -tolerance)
    throw Error(
      "The projectile cannot reach the landing height. Lower the landing height or increase the vertical launch velocity.",
    );

  d = Math.max(0, d);

  const root = Math.sqrt(d);

  const tFlight = (uy + root) / g;

  const tPeak = uy / g;

  const range = ux * tFlight;

  const yMax = y0 + square / (2 * g);

  const vyFinal = root === 0 ? 0 : -root;

  const impactSpeed = Math.hypot(ux, vyFinal);

  const impactAngle = impactSpeed === 0 ? null : Math.atan2(vyFinal, ux) / rad;

  if (![tFlight, tPeak, range, yMax, impactSpeed].every(Number.isFinite))
    throw Error("Result outside the supported numeric range.");

  if (impactSpeed >= 299792458)
    throw Error(
      "The calculated impact speed exceeds the classical model's valid range.",
    );

  return {
    tPeak,
    tFlight,
    range,
    yMax,
    vyFinal,
    impactSpeed,
    impactAngle,
  };
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);

  const form = $("projectileForm");

  const sig = $("sigFigCheckbox");

  // Field definitions:
  // [Field ID, unit ID, SI unit, converter]

  const definitions = {
    y0: ["inputLaunchHeight", "unitLaunchHeight", "m", convertDisplacement],

    yL: ["inputLandingHeight", "unitLandingHeight", "m", convertDisplacement],

    g: ["inputGravity", "unitGravity", "ms2", convertAcceleration],

    theta: ["inputAngle"],

    u: ["inputInitialSpeed", "unitInitialSpeed", "ms", convertVelocity],

    ux: ["inputHorizontalSpeed", "unitHorizontalSpeed", "ms", convertVelocity],

    uy: ["inputVerticalSpeed", "unitVerticalSpeed", "ms", convertVelocity],

    tPeak: ["outputTimeToPeak", "unitTimeToPeak", "s", convertTime],

    tFlight: ["outputFlightTime", "unitFlightTime", "s", convertTime],

    range: ["outputRange", "unitRange", "m", convertDisplacement],

    yMax: ["outputMaxHeight", "unitMaxHeight", "m", convertDisplacement],

    vyFinal: [
      "outputFinalVerticalVelocity",
      "unitFinalVerticalVelocity",
      "ms",
      convertVelocity,
    ],

    impactSpeed: [
      "outputImpactSpeed",
      "unitImpactSpeed",
      "ms",
      convertVelocity,
    ],

    impactAngle: ["outputImpactAngle"],
  };

  const inputs = ["y0", "yL", "g", ...launchKeys];

  const outputs = Object.keys(definitions).filter((k) => !inputs.includes(k));

  const fields = Object.fromEntries(
    Object.entries(definitions).map(([k, d]) => [k, $(d[0])]),
  );

  const units = Object.fromEntries(
    Object.entries(definitions)

      .filter(([, d]) => d[1])

      .map(([k, d]) => [k, $(d[1])]),
  );

  const cache = {};

  const locked = new Set();

  // ========================================
  // SOLUTION STATUS AND WARNINGS
  // ========================================

  function message(text, error = false) {
    const box = $("projectileStatusBox");

    $("projectileStatus").textContent = text;

    $("projectileStatusHeading").textContent = error
      ? "Solution status: check your inputs"
      : "Solution status";

    box.classList.toggle("bg-light", !error);

    for (const cls of ["bg-danger-subtle", "border-danger", "border-2"])
      box.classList.toggle(cls, error);

    $("projectileWarning").hidden = !error;

    $("projectileWarningText").textContent = error ? text : "";

    $("projectileCopyFeedback").textContent = "";
  }

  // ========================================
  // UNIT CONVERSIONS
  // ========================================

  function convert(k, n, from, to) {
    const result = definitions[k][3](n, from, to);

    if (!Number.isFinite(result) || (n !== 0 && result === 0))
      throw Error("Value outside the supported numeric range.");

    return result;
  }

  // ========================================
  // READ AND VALIDATE INPUT
  // ========================================

  function read(k) {
    const text = fields[k].value

      .trim()

      .replace(/−/g, "-").replace(/,/g, ".");

    const unit = units[k]?.value ?? "";

    if (!text) {
      delete cache[k];

      return null;
    }

    if (cache[k]?.text === text && cache[k].unit === unit) return cache[k];

    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text))
      throw Error(
        `${fields[k].labels[0].textContent.trim()} must be a valid number.`,
      );

    const n = Number(text);

    if (!Number.isFinite(n) || (n === 0 && /[1-9]/.test(text.split(/[eE]/)[0])))
      throw Error("Value outside the supported numeric range.");

    const si = units[k] ? convert(k, n, unit, definitions[k][2]) : n;

    if (si !== 0 && (Math.abs(si) > 1e100 || Math.abs(si) < 1e-100))
      throw Error(
        "Use SI quantities between 1e-100 and 1e100 in magnitude, or zero.",
      );

    return (cache[k] = {
      text,
      unit,
      si,
      raw: text,
    });
  }

  // ========================================
  // CLEAR PREVIOUS CALCULATED VALUES
  // ========================================

  function clearResults() {
    clearWorking(form);
    for (const k of locked) {
      fields[k].value = "";

      fields[k].placeholder = "";

      fields[k].readOnly = false;

      fields[k].classList.remove("calculated-value");

      delete cache[k];
    }

    locked.clear();

    for (const k of outputs) {
      fields[k].value = "";

      fields[k].placeholder = "";
    }
  }

  // ========================================
  // DISPLAY CALCULATED QUANTITIES
  // ========================================

  function put(k, n, raws) {
    const field = fields[k];

    if (n === null) {
      field.value = "";

      field.placeholder = "Undefined";
    } else {
      const value = units[k]
        ? convert(k, n, definitions[k][2], units[k].value)
        : n;

      const digits = Math.min(15, findLeastSigFigs(raws));

      field.value =
        scientificInput(value === 0
          ? "0"
          : sig.checked && digits
            ? formatToSigFigs(value, digits)
            : formatPlainNumber(value));
    }

    if (launchKeys.includes(k)) {
      field.readOnly = true;

      field.classList.add("calculated-value");

      locked.add(k);
    }
  }

  // ========================================
  // MAIN CALCULATION
  // ========================================

  function calculate() {
    clearResults();

    try {
      const known = {};

      const launch = {};

      for (const k of inputs) {
        const entry = read(k);

        if (!entry) continue;

        known[k] = entry;

        if (launchKeys.includes(k)) launch[k] = entry.si;
      }

      // Gravity is a positive magnitude.
      // Vertical acceleration is negative.

      if (known.g && known.g.si <= 0)
        throw Error(
          "Enter gravity as a positive magnitude. Vertical acceleration is −g.",
        );

      for (const k of launchKeys) {
        if (launch[k] < 0)
          throw Error("Launch quantities must be non-negative in this model.");
      }

      if (launch.theta > 90)
        throw Error("Launch angle must be between 0° and 90°.");

      if (!["y0", "yL", "g"].every((k) => known[k]))
        return message("Enter launch height, landing height and gravity.");

      const count = Object.keys(launch).length;

      if (count < 2)
        return message(
          `Enter two known launch quantities (${count}/2 entered).`,
        );

      if (count > 2)
        throw Error(
          "Enter exactly two launch quantities. Clear the extra known value.",
        );

      // Resolve launch conditions.

      const resolved = solveLaunch(launch);

      // Calculate trajectory.

      const trajectory = solveTrajectory({
        y0: known.y0.si,

        yL: known.yL.si,

        g: known.g.si,

        ux: resolved.ux,

        uy: resolved.uy,
      });

      // Preserve input precision.

      const launchRaws = launchKeys

        .filter((k) => known[k])

        .map((k) => known[k].raw);

      const allRaws = Object.values(known)

        .map((e) => e.raw);

      // Display missing launch quantities.

      for (const k of launchKeys.filter((k) => !known[k]))
        put(k, resolved[k], launchRaws);

      // Display trajectory results.

      for (const k of outputs) put(k, trajectory[k], allRaws);
      showWorking(form, "projectile", Object.fromEntries(Object.entries(known).map(([k,e])=>[k,e.si])), {...resolved,...trajectory}, (k,n)=>{const digits=Math.min(15,findLeastSigFigs(launchKeys.includes(k)?launchRaws:allRaws));return n === 0 ? "0" : sig.checked && digits > 0 ? formatToSigFigs(n, digits) : formatPlainNumber(n);});

      // ====================================
      // EXPLAIN PHYSICAL OUTCOME
      // ====================================

      let text =
        trajectory.tFlight === 0
          ? "Zero flight time: the projectile is already at the landing height and does not rise above it."
          : "Solution found using the descending intersection with the landing height. Negative vertical velocity or impact angle indicates downward motion.";

      if (resolved.u === 0 || trajectory.impactSpeed === 0)
        text += " The direction of a zero velocity is undefined.";

      message(text);
    } catch (error) {
      clearResults();

      message(error.message, true);
    }
  }

  // ========================================
  // INPUT EVENTS
  // ========================================

  for (const k of inputs) {
    fields[k].addEventListener("input", () => {
      if (locked.has(k)) return;

      delete cache[k];

      calculate();
    });

    // ====================================
    // INPUT UNIT CHANGE
    // Preserve the physical quantity and
    // original significant figures.
    // ====================================

    units[k]?.addEventListener("change", () => {
      const entry = cache[k];

      if (
        !locked.has(k) &&
        entry &&
        fields[k].value.trim().replace(/−/g, "-").replace(/,/g, ".") === entry.text
      ) {
        try {
          fields[k].value = formatPlainNumber(
            convert(k, entry.si, definitions[k][2], units[k].value),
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
  // OUTPUT UNIT CHANGE
  // ========================================

  for (const k of outputs) units[k]?.addEventListener("change", calculate);

  // ========================================
  // CLICK TO COPY
  // ========================================

  for (const k of [...launchKeys, ...outputs]) {
    fields[k].addEventListener("click", async () => {
      if (!fields[k].readOnly || !fields[k].value) return;

      try {
        await navigator.clipboard.writeText(fields[k].value);

        $("projectileCopyFeedback").textContent = "Value copied.";
      } catch {
        fields[k].select();

        $("projectileCopyFeedback").textContent =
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

    // Reset all units to their SI defaults.

    for (const [k, unit] of Object.entries(units))
      unit.value = definitions[k][2];

    for (const k of Object.keys(cache)) delete cache[k];

    calculate();

    fields.theta.focus();
  });

  // ========================================
  // VISIBLE GRAVITY PRESETS
  // ========================================

  attachGravityPresets(fields.g, units.g);

  // ========================================
  // RENDER EQUATIONS
  // ========================================

  [
    String.raw`u_x=u\cos\theta`,

    String.raw`u_y=u\sin\theta`,

    String.raw`y=y_0+u_yt-\frac12gt^2`,

    String.raw`x=u_xt`,

    String.raw`v_y=u_y-gt`,

    String.raw`t=\frac{u_y+\sqrt{u_y^2-2g(y_L-y_0)}}{g}`,
  ].forEach((eq, i) => {
    const el = $("equation" + (i + 1));

    if (window.katex)
      window.katex.render(eq, el, {
        displayMode: true,

        throwOnError: false,
      });
    else el.textContent = eq;
  });

  calculate();
}
