/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { clearAdvancedWorking, showSlope } from "../../utils/calculator_advanced_worked.js";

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
// INCLINED PLANE PHYSICS ENGINE
// ========================================
// All calculations use SI units.
// Positive direction is uphill.
//
// m = mass
// W = weight
// theta = angle in radians
// F = signed applied force
// s = static friction coefficient
// k = kinetic friction coefficient
// a = target acceleration

export function solveSlope({ m, W, theta, F, s, k, a, mode, target }) {
  const N = W * Math.cos(theta);
  const P = W * Math.sin(theta);

  const close = (x, y) =>
    Math.abs(x - y) <= 32 * Number.EPSILON * Math.max(Math.abs(x), Math.abs(y));

  const difference = (x, y) => (close(x, y) ? 0 : x - y);

  const verge = mode.startsWith("verge_");
  const moving = mode.startsWith("moving_");
  const free = mode === "frictionless";

  const direction = mode.endsWith("_up") ? 1 : -1;

  const r = {
    N,
    P,
    F,
    s,
    k,
    a: null,
    f: null,
    net: null,
    status: "",
  };

  if (!Number.isFinite(N) || !Number.isFinite(P) || N <= 0) {
    throw Error("Normal force outside the supported numeric range.");
  }

  // ========================================
  // REVERSE CALCULATIONS
  // ========================================

  if (target === "force") {
    const coefficient = verge ? s : k;

    if (!free && coefficient === null) {
      r.status = "Enter the relevant friction coefficient.";

      return r;
    }

    if (!verge && a === null) {
      r.status = "Enter the required acceleration.";

      return r;
    }

    F = P + (verge ? 0 : m * a) + (free ? 0 : direction * coefficient * N);

    r.F = F;
  } else if (target === "coefficient") {
    if (!verge && a === null) {
      r.status = "Enter the required acceleration.";

      return r;
    }

    const coefficient =
      (direction * difference(F, P + (verge ? 0 : m * a))) / N;

    if (!Number.isFinite(coefficient) || coefficient < 0) {
      throw Error(
        "The requested motion requires a negative coefficient. Check the force, acceleration and motion direction.",
      );
    }

    if (verge) {
      r.s = s = coefficient;
    } else {
      r.k = k = coefficient;
    }
  }

  // ========================================
  // VALIDATION
  // ========================================

  if (!Number.isFinite(F)) {
    throw Error("Applied force outside the supported numeric range.");
  }

  if (s !== null && k !== null && k > s && !close(k, s)) {
    throw Error(
      "For this classroom model, kinetic friction must not exceed static friction.",
    );
  }

  // Resultant force before friction.

  const D = difference(F, P);

  r.minimum = Math.abs(D) / N;
  r.limit = s === null ? null : s * N;

  if (
    !Number.isFinite(r.minimum) ||
    (r.limit !== null && !Number.isFinite(r.limit))
  ) {
    throw Error("Friction outside the supported numeric range.");
  }

  function finish(f, status, equilibrium = false) {
    r.f = f;

    r.net = equilibrium ? 0 : difference(D, -f);

    r.a = r.net / m;
    r.status = status;

    return r;
  }

  // ========================================
  // FRICTIONLESS MOTION
  // ========================================

  if (free) {
    return finish(0, "Frictionless motion.");
  }

  // ========================================
  // OBJECT INITIALLY AT REST
  // ========================================

  if (mode === "static") {
    if (D === 0) {
      return finish(0, "Equilibrium: no friction is required.", true);
    }

    // Without static friction coefficient,
    // report the minimum required value.

    if (s === null) {
      r.status =
        "Enter μs to test equilibrium. The minimum μs required is shown below.";

      return r;
    }

    // Static friction is sufficient.

    if (Math.abs(D) < r.limit || close(Math.abs(D), r.limit)) {
      return finish(
        -D,

        close(Math.abs(D), r.limit)
          ? "Limiting equilibrium: static friction is at its maximum."
          : "Remains at rest: static friction balances the other forces.",

        true,
      );
    }

    // Static friction is insufficient.

    r.slipping = true;

    const way = D > 0 ? "up" : "down";

    // Do not assume kinetic friction.

    if (k === null) {
      r.status = `Static friction is insufficient. The object begins sliding ${way} the slope. Enter μk to calculate friction and acceleration.`;

      return r;
    }

    // Kinetic friction opposes sliding.

    return finish(
      -Math.sign(D) * k * N,
      `Begins sliding ${way} the slope. Kinetic friction now acts.`,
    );
  }

  // ========================================
  // LIMITING EQUILIBRIUM
  // ========================================

  if (verge) {
    if (s === null) {
      r.status = "Enter μs or choose Solve for friction coefficient.";

      return r;
    }

    if (
      target !== "force" &&
      !close(D, direction * r.limit) &&
      !close(F, P + direction * r.limit)
    ) {
      r.error = true;

      r.status =
        "These inputs do not describe the selected limiting equilibrium. Choose Solve for applied force to find the threshold.";

      return r;
    }

    return finish(
      -direction * r.limit,
      "Limiting equilibrium at the selected threshold.",
      true,
    );
  }

  // ========================================
  // OBJECT ALREADY MOVING
  // ========================================

  if (moving) {
    if (k === null) {
      r.status = "Enter μk for an object already sliding.";

      return r;
    }

    return finish(
      -direction * k * N,

      `Object currently moving ${direction > 0 ? "up" : "down"} the slope. Friction opposes its velocity, not necessarily its acceleration.`,
    );
  }

  throw Error("Unknown motion case.");
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

export function initialise() {
  const $ = (id) => document.getElementById(id);
  const form = $("slopeForm");

  // ========================================
  // UNIT SELECTIONS
  // ========================================

  const forceUnits = {
    N: "N",
    mN: "mN",
    μN: "μN",
    kN: "kN",
    dyn: "dyn",
  };

  const accelerationUnits = {
    ms2: "m s⁻²",
    g: "g (standard gravity)",
    gal: "Gal",
    fts2: "ft s⁻²",
    kmh2: "km h⁻²",
    mih2: "mi h⁻²",
  };

  const unitSets = {
    unitMass: {
      kg: "kg",
      g: "g",
      mg: "mg",
      lb: "lb",
      oz: "oz",
      t: "t",
    },

    unitWeight: forceUnits,

    unitTheta: {
      deg: "degrees",
      rad: "radians",
    },

    unitAppliedForce: forceUnits,
    unitGravity: accelerationUnits,
    unitAcceleration: accelerationUnits,

    unitNormalOut: forceUnits,
    unitParallelOut: forceUnits,
    unitFrictionMaxOut: forceUnits,
    unitFrictionOut: forceUnits,
    unitNetForceOut: forceUnits,
    unitAccelerationOut: accelerationUnits,
  };

  for (const [id, options] of Object.entries(unitSets)) {
    $(id).replaceChildren(
      ...Object.entries(options).map(([v, label]) => new Option(label, v)),
    );
  }

  attachGravityPresets($("inputG"), $("unitGravity"));

  // ========================================
  // NUMERIC VALIDATION
  // ========================================

  const inputUnitState = new Map();

  const numericText = (id) =>
    $(id).value.trim().replace(/−/g, "-").replace(/,/g, ".");

  // Keep the precision of the original measurement.

  const raw = (id) => {
    const text = numericText(id);
    const entry = inputUnitState.get(id);

    return entry?.display === text ? entry.originalText : text;
  };

  const num = (id, label, min = -Infinity, strict = false) => {
    const text = numericText(id);

    if (!text) return null;

    const entry = inputUnitState.get(id);

    const value = entry?.display === text ? entry.value : Number(text);

    if (
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text) ||
      !Number.isFinite(value) ||
      value < min ||
      (strict && value === min) ||
      (value === 0 && /[1-9]/.test(text.split(/[eE]/)[0]))
    ) {
      throw Error(`Invalid ${label}. Check the value and units.`);
    }

    return value;
  };

  // ========================================
  // UNIT CONVERSIONS
  // ========================================

  const convert = (n, id, fn, base, reverse = false) => {
    if (n === null) return null;

    const value = reverse ? fn(n, base, $(id).value) : fn(n, $(id).value, base);

    if (!Number.isFinite(value) || (n !== 0 && value === 0)) {
      throw Error("Value outside the supported numeric range.");
    }

    return value;
  };

  // ========================================
  // SIGNIFICANT FIGURES
  // ========================================

  const fmt = (...args) => scientificInput(decimalFmt(...args));
const decimalFmt = (n, sources) => {
    if (n === null || n === undefined) return "";

    if (!Number.isFinite(n)) {
      throw Error("Result outside the supported numeric range.");
    }

    if (n === 0) return "0";

    const digits = Math.min(15, findLeastSigFigs(sources));

    if (!$("sigFigCheckbox").checked || !digits) {
      return formatPlainNumber(n);
    }

    const text = n.toPrecision(digits);

    return calculateSigFigs(text) === digits
      ? text
      : n.toExponential(digits - 1);
  };

  // ========================================
  // DIRECTION AND OUTPUT FIELDS
  // ========================================

  const direction = (n) =>
    n == null ? "" : n === 0 ? "Zero" : n > 0 ? "Up slope" : "Down slope";

  const outputs = [
    "outputNormal",
    "outputParallel",
    "outputFrictionMax",
    "outputFriction",
    "outputNetForce",
    "outputAcceleration",
    "outputMinimumMu",
    "outputApplied",
    "outputMu",
    "outputFrictionDirection",
    "outputNetForceDirection",
    "outputAccelerationDirection",
  ];

  const status = (text, error = false, slipping = false) => {
    const box = $("solutionStateWrapper");
    const heading = $("solutionStateHeading");
    const message = $("solutionState");
    const warning = $("slopeWarning");

    const attention = error || slipping;

    message.textContent = text;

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

    message.classList.toggle("text-danger-emphasis", error);

    message.classList.toggle("text-warning-emphasis", slipping);

    message.classList.toggle("fw-semibold", attention);

    // Display warnings above the input fields.

    warning.hidden = !attention;

    warning.className = slipping
      ? "alert alert-warning border-warning mb-3"
      : "alert alert-danger border-danger mb-3";

    $("slopeWarningHeading").textContent = slipping
      ? "Static friction is insufficient"
      : "Check your inputs";

    $("slopeWarningText").textContent = attention ? text : "";

    $("slopeCopyFeedback").textContent = "";
  };

  function clearOutputs() {
    clearAdvancedWorking(form);
    for (const id of outputs) {
      $(id).value = "";
    }

    $("slopeDiagram").replaceChildren();
  }

  // ========================================
  // CONFIGURE AVAILABLE INPUTS
  // ========================================

  function configure() {
    const mode = $("motionMode").value;
    const target = $("solveTarget");

    const auto = mode === "static";
    const free = mode === "frictionless";
    const verge = mode.startsWith("verge_");

    target.options[1].disabled = auto;
    target.options[2].disabled = auto || free;

    if (target.selectedOptions[0].disabled) {
      target.value = "forward";
    }

    $("inputM").readOnly = $("massSource").value === "weight";

    $("inputW").readOnly = !$("inputM").readOnly;

    $("inputFApp").disabled = target.value === "force";

    $("inputFAppDirection").disabled = target.value === "force";

    $("inputMu").disabled = free || (verge && target.value === "coefficient");

    $("inputMuK").disabled =
      free || verge || (!auto && target.value === "coefficient");

    $("accelerationRow").hidden = target.value === "forward" || verge;

    $("inputA").disabled = $("accelerationRow").hidden;

    $("outputAppliedRow").hidden = target.value !== "force";

    $("outputMuRow").hidden = target.value !== "coefficient";
  }

  // ========================================
  // DYNAMIC FORCE DIAGRAM
  // ========================================

  function draw(theta, W, result) {
    const svg = $("slopeDiagram");

    const c = Math.cos(theta);
    const s = Math.sin(theta);

    const x = 70 + 90 * c - 18 * s;
    const y = 200 - 90 * s - 18 * c;

    // Label, horizontal force component,
    // vertical component, colour and offset.

    const vectors = [
      ["W", 0, W, "#334155", 0],

      ["N", -s * result.N, -c * result.N, "#2563eb", 0],

      ["F", c * (result.F ?? 0), -s * (result.F ?? 0), "#b45309", -9],

      ["f", c * (result.f ?? 0), -s * (result.f ?? 0), "#16805c", 9],
    ];

    const scale =
      66 / Math.max(W, ...vectors.map((v) => Math.hypot(v[1], v[2])));

    const ns = "http://www.w3.org/2000/svg";

    function add(tag, attrs, text) {
      const el = document.createElementNS(ns, tag);

      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, v);
      }

      if (text) el.textContent = text;

      svg.append(el);

      return el;
    }

    // Draw inclined plane.

    add("path", {
      d: `M70 200 L${70 + 180 * c} ${200 - 180 * s} L${70 + 180 * c} 200 Z`,

      fill: "#e5e7eb",
      stroke: "#64748b",
    });

    // Draw object.

    add("rect", {
      x: -23,
      y: -18,
      width: 46,
      height: 36,
      rx: 3,
      fill: "#7b2d39",

      transform: `translate(${x} ${y}) rotate(${(-theta * 180) / Math.PI})`,
    });

    // Draw force arrows.

    for (const [label, dx, dy, color, offset] of vectors) {
      const length = Math.hypot(dx, dy) * scale;

      if (length < 0.01) continue;

      const ux = dx / Math.hypot(dx, dy);
      const uy = dy / Math.hypot(dx, dy);

      const x1 = x - s * offset;
      const y1 = y - c * offset;

      const x2 = x1 + dx * scale;
      const y2 = y1 + dy * scale;

      const head = Math.min(7, length / 2);

      add("line", {
        x1,
        y1,
        x2,
        y2,

        stroke: color,
        "stroke-width": 2.5,
      });

      add("path", {
        d: `M${x2} ${y2} L${x2 - head * ux - head * 0.5 * uy} ${y2 - head * uy + head * 0.5 * ux} L${x2 - head * ux + head * 0.5 * uy} ${y2 - head * uy - head * 0.5 * ux} Z`,

        fill: color,
      });

      add(
        "text",
        {
          x: x2 + 10 * ux,
          y: y2 + 10 * uy + 4,

          fill: color,
          "font-size": 12,
          "font-weight": 700,
          "text-anchor": "middle",
        },
        label,
      );
    }
  }

  // ========================================
  // MAIN CALCULATION
  // ========================================

  function calculate() {
    configure();
    clearOutputs();

    const weightSource = $("massSource").value === "weight";

    $(weightSource ? "inputM" : "inputW").value = "";

    const mode = $("motionMode").value;
    const target = $("solveTarget").value;

    try {
      // Gravity.

      const g = convert(
        num("inputG", "gravity", 0, true),
        "unitGravity",
        convertAcceleration,
        "ms2",
      );

      // Incline angle.

      const thetaRaw = num("inputTheta", "incline angle", 0);

      const theta =
        thetaRaw === null
          ? null
          : $("unitTheta").value === "deg"
            ? (thetaRaw * Math.PI) / 180
            : thetaRaw;

      if (theta !== null && theta >= Math.PI / 2) {
        throw Error("Incline angle must be at least 0° and less than 90°.");
      }

      // Mass or weight.

      let m = weightSource
        ? null
        : convert(
            num("inputM", "mass", 0, true),
            "unitMass",
            convertMass,
            "kg",
          );

      let W = weightSource
        ? convert(
            num("inputW", "weight", 0, true),
            "unitWeight",
            convertForce,
            "N",
          )
        : null;

      if (g === null || (m === null && W === null)) {
        return status("Enter mass or weight, and gravity.");
      }

      const wg = [raw(weightSource ? "inputW" : "inputM"), raw("inputG")];

      // Calculate mass from weight,
      // or weight from mass.

      if (weightSource) {
        m = W / g;

        $("inputM").value = fmt(
          convert(m, "unitMass", convertMass, "kg", true),

          wg,
        );
      } else {
        W = m * g;

        $("inputW").value = fmt(
          convert(W, "unitWeight", convertForce, "N", true),

          wg,
        );
      }

      if (!Number.isFinite(m) || !Number.isFinite(W) || m <= 0 || W <= 0) {
        throw Error("Mass or weight outside the supported numeric range.");
      }

      if (theta === null) {
        return status("Enter the incline angle.");
      }

      // Read friction coefficients.

      const s = $("inputMu").disabled
        ? null
        : num("inputMu", "static coefficient", 0);

      const k = $("inputMuK").disabled
        ? null
        : num("inputMuK", "kinetic coefficient", 0);

      // Applied force.
      // A blank force field means zero
      // unless force is the requested unknown.

      const F =
        target === "force"
          ? null
          : (convert(
              num("inputFApp", "applied force", 0),
              "unitAppliedForce",
              convertForce,
              "N",
            ) ?? 0) * ($("inputFAppDirection").value === "up" ? 1 : -1);

      // Target acceleration for reverse
      // calculations.

      const a = $("inputA").disabled
        ? null
        : convert(
            num("inputA", "target acceleration"),
            "unitAcceleration",
            convertAcceleration,
            "ms2",
          );

      // Solve the physical situation.

      const r = solveSlope({
        m,
        W,
        theta,
        F,
        s,
        k,
        a,
        mode,
        target,
      });

      // ====================================
      // TRACK SIGNIFICANT-FIGURE SOURCES
      // ====================================

      const geometry = [
        ...(weightSource ? [raw("inputW")] : wg),

        raw("inputTheta"),
      ];

      const verge = mode.startsWith("verge_");
      const free = mode === "frictionless";

      const motionInput = verge ? raw("inputMu") : raw("inputMuK");

      const accelSources = verge ? [] : [...wg, raw("inputA")];

      const forceSources =
        target === "force"
          ? [...geometry, ...accelSources, ...(free ? [] : [motionInput])]
          : [raw("inputFApp")];

      const driveSources = [...geometry, ...forceSources];

      const coefficientSources =
        target === "coefficient"
          ? [...driveSources, ...accelSources]
          : [motionInput];

      const staticSources =
        verge && target === "coefficient"
          ? coefficientSources
          : [raw("inputMu")];

      const frictionSources = free
        ? []
        : mode === "static" && r.net === 0
          ? driveSources
          : [...geometry, ...coefficientSources];

      const motionSources = [...driveSources, ...frictionSources];

      // ====================================
      // DISPLAY CALCULATED RESULTS
      // ====================================

      function out(id, n, unit, fn, base, sources) {
        $(id).value = fmt(
          convert(n ?? null, unit, fn, base, true),

          sources,
        );
      }

      out("outputNormal", r.N, "unitNormalOut", convertForce, "N", geometry);

      out(
        "outputParallel",
        r.P,
        "unitParallelOut",
        convertForce,
        "N",
        geometry,
      );

      out(
        "outputFrictionMax",
        r.limit,
        "unitFrictionMaxOut",
        convertForce,
        "N",
        [...geometry, ...staticSources],
      );

      out(
        "outputFriction",
        r.f == null ? null : Math.abs(r.f),
        "unitFrictionOut",
        convertForce,
        "N",
        frictionSources,
      );

      out(
        "outputNetForce",
        r.net == null ? null : Math.abs(r.net),
        "unitNetForceOut",
        convertForce,
        "N",
        motionSources,
      );

      out(
        "outputAcceleration",
        r.a == null ? null : Math.abs(r.a),
        "unitAccelerationOut",
        convertAcceleration,
        "ms2",
        [...motionSources, ...wg],
      );

      $("outputMinimumMu").value = fmt(r.minimum, driveSources);

      if (target === "force" && r.F !== null) {
        $("outputApplied").value = fmt(
          convert(r.F, "unitAppliedForce", convertForce, "N", true),

          forceSources,
        );
      }

      if (target === "coefficient") {
        $("outputMu").value = fmt(verge ? r.s : r.k, coefficientSources);
      }

      $("outputFrictionDirection").value = direction(r.f);

      $("outputNetForceDirection").value = direction(r.net);

      $("outputAccelerationDirection").value = direction(r.a);

      showSlope(form,{m,W,g,theta,a,mode,target,weightSource},r,(key,n)=>fmt(n,({
    m:wg,W:wg,N:geometry,P:geometry,F:forceSources,
    muS:coefficientSources,muK:coefficientSources,
    minimum:driveSources,limit:[...geometry,...staticSources],
    f:frictionSources,net:motionSources,a:[...motionSources,...wg]
  })[key]||[]));
      draw(theta, W, r);

      status(r.status, r.error === true, r.slipping === true);
    } catch (e) {
      clearOutputs();

      status(e.message, true);
    }
  }

  // ========================================
  // MASS OR WEIGHT INPUT
  // ========================================

  $("massSource").addEventListener("change", () => {
    $("inputM").value = "";
    $("inputW").value = "";

    inputUnitState.set("inputM", {
      unit: $("unitMass").value,
    });

    inputUnitState.set("inputW", {
      unit: $("unitWeight").value,
    });
  });

  // ========================================
  // PRESERVE INPUT QUANTITIES ON UNIT CHANGE
  // ========================================

  const convertAngle = (n, from, to) =>
    from === to
      ? n
      : from === "deg"
        ? n * (Math.PI / 180)
        : n * (180 / Math.PI);

  const inputUnits = [
    ["inputM", "unitMass", convertMass],
    ["inputW", "unitWeight", convertForce],
    ["inputTheta", "unitTheta", convertAngle],
    ["inputG", "unitGravity", convertAcceleration],
    ["inputFApp", "unitAppliedForce", convertForce],
    ["inputA", "unitAcceleration", convertAcceleration],
  ];

  function resetUnitTracking() {
    inputUnitState.clear();

    for (const [id, unitId] of inputUnits) {
      inputUnitState.set(id, {
        unit: $(unitId).value,
      });
    }
  }

  resetUnitTracking();

  for (const [id, unitId, fn] of inputUnits) {
    const field = $(id);
    const unit = $(unitId);

    field.addEventListener("input", () => {
      // Also handles gravity presets,
      // which set both values.

      inputUnitState.set(id, {
        unit: unit.value,
      });
    });

    function preserveQuantity(e) {
      const entry = inputUnitState.get(id);
      const nextUnit = unit.value;

      if (nextUnit === entry.unit) return;

      const text = numericText(id);

      // Derived mass or weight is recalculated
      // automatically by calculate().

      if (
        field.readOnly ||
        !text ||
        !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text) ||
        !Number.isFinite(Number(text)) ||
        (Number(text) === 0 && /[1-9]/.test(text.split(/[eE]/)[0]))
      ) {
        inputUnitState.set(id, {
          unit: nextUnit,
        });

        return;
      }

      // Retain the original value and precision
      // to avoid accumulated rounding errors.

      const originalText = entry.display === text ? entry.originalText : text;

      const originalUnit =
        entry.display === text ? entry.originalUnit : entry.unit;

      const n = Number(originalText);

      const converted =
        originalUnit === nextUnit ? n : fn(n, originalUnit, nextUnit);

      if (!Number.isFinite(converted) || (n !== 0 && converted === 0)) {
        unit.value = entry.unit;

        e.stopPropagation();

        status("Unit conversion outside the supported numeric range.", true);

        return;
      }

      field.value =
        nextUnit === originalUnit
          ? originalText
          : String(Number(converted.toPrecision(15)));

      inputUnitState.set(id, {
        unit: nextUnit,
        display: numericText(id),
        value: converted,
        originalText,
        originalUnit,
      });
    }

    // Convert before either event reaches
    // the form's calculation handler.

    unit.addEventListener("input", preserveQuantity);
    unit.addEventListener("change", preserveQuantity);
  }

  // ========================================
  // GENERAL INPUT EVENTS
  // ========================================

  form.addEventListener("input", calculate);

  form.addEventListener("change", calculate);

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    calculate();
  });

  // ========================================
  // CLEAR CALCULATOR
  // ========================================

  $("clearButton").addEventListener("click", () => {
    form.reset();

    for (const id of Object.keys(unitSets)) {
      $(id).selectedIndex = 0;
    }

    resetUnitTracking();

    calculate();

    $("inputM").focus();
  });

  // ========================================
  // CLICK TO COPY
  // ========================================

  form.addEventListener("click", async (e) => {
    const el = e.target;

    if (el.tagName !== "INPUT" || !el.readOnly || !el.value) return;

    try {
      await navigator.clipboard.writeText(el.value);

      $("slopeCopyFeedback").textContent = "Value copied.";
    } catch {
      el.select();

      $("slopeCopyFeedback").textContent =
        "Value selected. Press Ctrl+C to copy.";
    }
  });

  calculate();
}
