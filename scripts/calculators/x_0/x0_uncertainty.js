/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import {
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";

// ========================================
// NUMERICAL INPUT AND FORMATTING
// ========================================

const fmt = (n) => (Number.isFinite(n) ? formatPlainNumber(n) : "Undefined");

const exponent = (n) => Number(Math.abs(n).toExponential().split("e")[1]);

function roundSF(n, sf) {
  if (!Number.isFinite(n) || n === 0) return n;

  const step = 10 ** (exponent(n) - sf + 1);

  const v =
    Math.sign(n) *
    Math.round(Number((Math.abs(n) / step).toPrecision(14))) *
    step;

  return Number(formatToSigFigs(v, sf));
}

const rounded = (n) => roundSF(n, 3);

export function number(text) {
  const s = String(text).trim().replace(/−/g, "-").replace(/,/g, ".");

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s))
    throw Error("Enter a valid number using a decimal point or comma.");

  const n = Number(s);

  if (
    !Number.isFinite(n) ||
    (n === 0 && /[1-9]/.test(s.split(/e/i)[0])) ||
    (n !== 0 && (Math.abs(n) < 1e-40 || Math.abs(n) > 1e40))
  )
    throw Error(
      "Use non-zero values between 1e-40 and 1e40 in magnitude, or zero.",
    );

  return n;
}

// ========================================
// MEASUREMENTS AND UNCERTAINTY TYPES
// ========================================

export function measurement(value, uncertainty, kind = "abs") {
  const x = number(value);

  const u = kind === "exact" ? 0 : number(uncertainty);

  if (u < 0) throw Error("Uncertainty cannot be negative.");

  if ((kind === "pct" || kind === "frac") && x === 0)
    throw Error("Relative uncertainty is undefined for a zero central value.");

  return {
    x,
    u:
      kind === "pct"
        ? (Math.abs(x) * u) / 100
        : kind === "frac"
          ? Math.abs(x) * u
          : u,
  };
}

// ========================================
// FIRST-ORDER UNCERTAINTY PROPAGATION
// ========================================

export function propagate(op, a, b = null, n = 1) {
  let x, u, rule;

  // Convert uncertainty types.

  if (op === "convert") {
    ({ x, u } = a);

    rule =
      "Fractional uncertainty = ΔA / |A|; percentage = 100 × fractional uncertainty.";

    // Addition and subtraction.
  } else if (op === "add" || op === "sub") {
    x = op === "add" ? a.x + b.x : a.x - b.x;

    u = a.u + b.u;

    rule = `ΔY = ΔA + ΔB = ${fmt(a.u)} + ${fmt(b.u)} = ${fmt(u)}.`;

    // Multiplication and division.
  } else if (op === "mul" || op === "div") {
    if (a.x === 0 || b.x === 0)
      throw Error(
        "This relative propagation rule requires non-zero central values.",
      );

    if (op === "div" && Math.abs(b.x) <= b.u)
      throw Error("The denominator uncertainty interval includes zero.");

    x = op === "mul" ? a.x * b.x : a.x / b.x;

    const p = a.u / Math.abs(a.x);
    const q = b.u / Math.abs(b.x);

    u = Math.abs(x) * (p + q);

    rule = `ΔY / |Y| = ΔA / |A| + ΔB / |B| = ${fmt(p)} + ${fmt(q)} = ${fmt(p + q)}. Multiply by |Y| to obtain ΔY = ${fmt(u)}.`;

    // Powers and roots.
  } else if (op === "pow") {
    if (a.x <= 0) throw Error("Enter a positive base for powers and roots.");

    if (!Number.isFinite(n) || Math.abs(n) > 12)
      throw Error("Use an exact exponent between −12 and 12.");

    if (n !== 0 && a.x <= a.u && (n < 0 || !Number.isInteger(n)))
      throw Error(
        "The uncertainty interval reaches zero or negative values; this power rule is not suitable.",
      );

    x = a.x ** n;

    const p = Math.abs(n) * (a.u / a.x);

    u = Math.abs(x) * p;

    rule = `ΔY / |Y| = |n| × ΔA / |A| = ${fmt(Math.abs(n))} × ${fmt(a.u / a.x)} = ${fmt(p)}. Therefore ΔY = ${fmt(u)}.`;
  } else {
    throw Error("Unknown operation.");
  }

  if (["mul", "div", "pow"].includes(op) && x === 0)
    throw Error("Result outside the supported numerical range.");

  const warning =
    [a, b].some(
      (m) => m && (m.x === 0 ? m.u > 0 : m.u / Math.abs(m.x) >= 0.1),
    ) && ["mul", "div", "pow"].includes(op)
      ? "Large relative uncertainty: first-order propagation may be inaccurate."
      : "";

  return result(x, u, rule, warning);
}

// ========================================
// VALIDATE AND RETURN RESULT
// ========================================

function result(x, u, rule, warning = "") {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(u) ||
    u < 0 ||
    [x, u].some((v) => v !== 0 && (Math.abs(v) < 1e-100 || Math.abs(v) > 1e100))
  )
    throw Error("Result outside the supported numerical range.");

  return {
    x,
    u,
    fractional: x === 0 ? null : u / Math.abs(x),
    rule,
    warning,
  };
}

// ========================================
// REPEATED MEASUREMENTS
// ========================================

export function repeated(values) {
  if (values.length < 2 || values.length > 100)
    throw Error("Enter 2–100 readings.");

  const x = values.reduce((s, v) => s + v, 0) / values.length;

  const min = Math.min(...values);
  const max = Math.max(...values);

  const u = (max - min) / 2;

  return result(
    x,
    u,
    `Mean = sum of ${values.length} readings / ${values.length} = ${fmt(x)}. ΔA = (maximum − minimum) / 2 = (${fmt(max)} − ${fmt(min)}) / 2 = ${fmt(u)}.`,
    u === 0
      ? "Identical readings do not establish zero instrument uncertainty."
      : "Half-range estimates spread, not standard error.",
  );
}

// ========================================
// REPORTING UNCERTAINTY
// Match the decimal place of the result
// to the rounded absolute uncertainty.
// ========================================

export function report(r, sf) {
  if (!sf || r.u === 0) return `${fmt(r.x)} ± ${fmt(r.u)}`;

  if (r.x !== 0 && r.u / Math.abs(r.x) < 1e-12)
    return `${fmt(r.x)} ± ${fmt(r.u)}`;

  const u = roundSF(r.u, sf);

  const p = exponent(u) - sf + 1;

  const e = Math.max(r.x === 0 ? exponent(u) : exponent(r.x), exponent(u));

  const common = p > 0 || p < -8 || e >= 9 ? Math.max(e, p) : 0;

  const digits = Math.max(0, common - p);

  const scale = 10 ** common;
  const step = 10 ** p;

  const centre =
    (Math.sign(r.x) *
      Math.round(Number((Math.abs(r.x) / step).toPrecision(15))) *
      step) /
    scale;

  const pair = `${centre.toFixed(digits)} ± ${(u / scale).toFixed(digits)}`;

  const superscripts = {
    0: "⁰",
    1: "¹",
    2: "²",
    3: "³",
    4: "⁴",
    5: "⁵",
    6: "⁶",
    7: "⁷",
    8: "⁸",
    9: "⁹",
    "-": "⁻",
    "+": "⁺",
  };

  const superscript = String(common)
    .split("")
    .map((c) => superscripts[c] || c)
    .join("");

  return common ? `(${pair}) × 10${superscript}` : pair;
}

// ========================================
// RANDOM QUESTION UTILITIES
// ========================================

const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

const pick = (a) => a[rand(0, a.length - 1)];

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(0, i);

    [a[i], a[j]] = [a[j], a[i]];
  }

  return a;
}

const M = (x, u) => ({ x, u });

const pct = (r) => 100 * r.fractional;

// ========================================
// QUESTION TOPICS
// ========================================

const topics = {
  basics: ["percent", "fraction", "absolute"],

  add: ["add", "sub"],

  mul: ["mul", "div", "mulabs", "divabs", "constant"],

  powers: ["square", "cube", "root", "cuberoot", "reciprocal", "inverseSquare"],

  data: ["mean", "range", "digital", "analogue"],

  applied: ["density", "energy", "cylinder", "mixed"],
};

// ========================================
// RANDOMISED QUESTION GENERATOR
// ========================================

export function makeQuestion(topic = "mixed") {
  const t = pick(
    topic === "mixed" ? Object.values(topics).flat() : topics[topic],
  );

  const a = rand(12, 95) / 2;
  const b = rand(4, 10) / 2;

  const p = rand(2, 10) / 2;
  const q = rand(2, 8) / 2;

  const c = p / 10;
  const d = q / 10;

  let prompt, answer, unit, why;

  let wrong = [];

  const A = M(a, c);
  const B = M(b, d);

  const describe = (m, unit) => `(${fmt(m.x)} ± ${fmt(m.u)}) ${unit}`;

  // ====================================
  // ABSOLUTE, FRACTIONAL AND PERCENTAGE
  // ====================================

  if (["percent", "fraction", "absolute"].includes(t)) {
    const r = propagate("convert", A);

    if (t === "absolute") {
      prompt = `A length of ${a} cm has an uncertainty of ${p}%. Find its absolute uncertainty in cm.`;

      answer = measurement(a, p, "pct").u;

      unit = "cm";

      why = `ΔA = ${a} × ${p}/100 = ${fmt(answer)} cm.`;

      wrong = [p, a / p, a * p];
    } else {
      unit = t === "percent" ? "%" : "";

      prompt = `A length is ${describe(A, "cm")}. Find its ${t === "percent" ? "percentage uncertainty (%)" : "fractional uncertainty"}.`;

      answer = t === "percent" ? pct(r) : r.fractional;

      why = r.rule + ` Answer: ${fmt(answer)} ${unit}.`;

      wrong = [c, a / c, t === "percent" ? r.fractional : pct(r)];
    }

    // ====================================
    // ADDITION AND SUBTRACTION
    // ====================================
  } else if (["add", "sub"].includes(t)) {
    const r = propagate(t, A, B);

    prompt = `${describe(A, "cm")} ${t === "add" ? "plus" : "minus"} ${describe(B, "cm")}. Find the absolute uncertainty in cm.`;

    answer = r.u;
    unit = "cm";
    why = r.rule;

    wrong = [Math.abs(c - d), c * d, Math.max(c, d)];

    // ====================================
    // MULTIPLICATION AND DIVISION
    // Percentage uncertainty.
    // ====================================
  } else if (["mul", "div"].includes(t)) {
    const r = propagate(t, measurement(a, p, "pct"), measurement(b, q, "pct"));

    prompt = `Two quantities with uncertainties ${p}% and ${q}% are ${t === "mul" ? "multiplied" : "divided"}. Find the percentage uncertainty.`;

    answer = pct(r);
    unit = "%";

    why = `Add percentage uncertainties: ${p}% + ${q}% = ${p + q}%.`;

    wrong = [Math.abs(p - q), p * q, Math.max(p, q)];

    // ====================================
    // MULTIPLICATION AND DIVISION
    // Absolute uncertainty and constants.
    // ====================================
  } else if (["mulabs", "divabs", "constant"].includes(t)) {
    if (t === "constant") {
      const k = rand(2, 8);

      const r = propagate("mul", A, M(k, 0));

      prompt = `A length is ${describe(A, "cm")}. It is multiplied by the exact number ${k}. Find the absolute uncertainty in cm.`;

      answer = r.u;
      unit = "cm";

      why = `An exact factor multiplies absolute uncertainty: ${k} × ${fmt(c)} = ${fmt(answer)} cm.`;

      wrong = [c, c / k, k + c];
    } else {
      const r = propagate(t === "mulabs" ? "mul" : "div", A, B);

      unit = t === "mulabs" ? "cm²" : "m/s";

      prompt =
        t === "mulabs"
          ? `A rectangle measures ${describe(A, "cm")} by ${describe(B, "cm")}. Find the absolute uncertainty in its area in cm².`
          : `Distance is ${describe(A, "m")} and time is ${describe(B, "s")}. Find the absolute uncertainty in average speed in m/s.`;

      answer = r.u;
      why = r.rule;

      wrong = [c + d, pct(r), (Math.abs(r.x) * c) / a];
    }

    // ====================================
    // POWERS, ROOTS AND RECIPROCALS
    // ====================================
  } else if (
    [
      "square",
      "cube",
      "root",
      "cuberoot",
      "reciprocal",
      "inverseSquare",
    ].includes(t)
  ) {
    const [n, label] = {
      square: [2, "square"],
      cube: [3, "cube"],
      root: [0.5, "square root"],
      cuberoot: [1 / 3, "cube root"],
      reciprocal: [-1, "reciprocal"],
      inverseSquare: [-2, "inverse square"],
    }[t];

    const r = propagate("pow", measurement(a, p, "pct"), null, n);

    prompt = `A measured quantity has a percentage uncertainty of ${p}%. Find the percentage uncertainty in its ${label}.`;

    answer = pct(r);
    unit = "%";

    why = `Multiply the percentage uncertainty by |n| = ${fmt(Math.abs(n))}: ${p} × ${fmt(Math.abs(n))} = ${fmt(answer)}%.`;

    wrong = [p, p * 2, p / 2, p * 3];

    // ====================================
    // REPEATED MEASUREMENTS
    // ====================================
  } else if (["mean", "range"].includes(t)) {
    const readings = shuffle(
      [a - c, a, a + d, a + 2 * d].map((x) => Number(x.toFixed(2))),
    );

    const r = repeated(readings);

    prompt = `Repeated lengths (cm): ${readings.join("; ")}. Find ${t === "mean" ? "the mean" : "the absolute uncertainty using half-range"} in cm.`;

    answer = t === "mean" ? r.x : r.u;

    unit = "cm";
    why = r.rule;

    wrong = [Math.min(...readings), Math.max(...readings), 2 * r.u];

    // ====================================
    // INSTRUMENT RESOLUTION
    // ====================================
  } else if (["digital", "analogue"].includes(t)) {
    const res = pick([0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2]);

    prompt = `A ${t} instrument has a smallest ${t === "digital" ? "display increment" : "scale division"} of ${res} mm. Using ± ${t === "digital" ? "one increment" : "half a division"}, find the absolute uncertainty in mm.`;

    answer = t === "digital" ? res : res / 2;

    unit = "mm";

    why = `${t === "digital" ? "One increment" : "Half a division"} gives ±${fmt(answer)} mm.`;

    wrong = [res / 2, res, 2 * res, res / 10];

    // ====================================
    // APPLIED PHYSICS
    // ====================================
  } else {
    const aa = measurement(a, p, "pct");
    const bb = measurement(b, q, "pct");

    let r;

    unit = "%";

    // Density.

    if (t === "density") {
      r = propagate("div", aa, bb);

      prompt = `Density = mass / volume. Mass has ${p}% uncertainty and volume has ${q}%. Find the percentage uncertainty in density.`;

      wrong = [p, q, Math.abs(p - q)];

      // Kinetic energy.
    } else if (t === "energy") {
      r = propagate("mul", aa, propagate("pow", bb, null, 2));

      prompt = `Kinetic energy = ½mv². Mass has ${p}% uncertainty and speed has ${q}%. Find the percentage uncertainty in kinetic energy.`;

      wrong = [p + q, 2 * p + q, (p + 2 * q) / 2];

      // Cylinder volume.
    } else if (t === "cylinder") {
      r = propagate("mul", propagate("pow", aa, null, 2), bb);

      prompt = `Cylinder volume = πr²h. Radius has ${p}% uncertainty and height has ${q}%. Find the percentage uncertainty in volume.`;

      wrong = [p + q, p + 2 * q, 2 * (p + q)];

      // Combined operations.
    } else {
      const length = propagate("add", A, B);

      const time = M(4, 0.1);

      r = propagate("div", length, time);

      prompt = `A runner covers ${describe(A, "m")} then ${describe(B, "m")} in a total time of (4.0 ± 0.1) s. Find the percentage uncertainty in average speed.`;

      wrong = [
        (100 * c) / a + (100 * d) / b + 2.5,
        (100 * length.u) / length.x,
        2.5,
      ];
    }

    answer = pct(r);

    why =
      t === "energy"
        ? `${p}% + 2 × ${q}% = ${fmt(answer)}%. The factor ½ is exact.`
        : t === "cylinder"
          ? `2 × ${p}% + ${q}% = ${fmt(answer)}%. π is exact.`
          : t === "mixed"
            ? `First add distances and absolute uncertainties: ${fmt(a + b)} ± ${fmt(c + d)} m. Then add percentage uncertainties for division: ${fmt((100 * (c + d)) / (a + b))}% + 2.5% = ${fmt(answer)}%.`
            : r.rule;
  }

  // ====================================
  // CREATE FOUR DISTINCT ANSWER OPTIONS
  // ====================================

  const correct = rounded(answer);

  const opts = [...new Set([correct, ...wrong.map(rounded)])]
    .filter((v) => Number.isFinite(v) && v >= 0)
    .slice(0, 4);

  for (let k = 1; opts.length < 4; k++) {
    const v = rounded(
      correct + k * (correct === 0 ? 0.1 : Math.abs(correct) * 0.25),
    );

    if (!opts.includes(v)) opts.push(v);
  }

  return {
    prompt,
    answer: correct,
    unit,
    why,
    options: shuffle(opts),
  };
}

// ========================================
// NUMERICAL ANSWER VALIDATION
// ========================================

export function isCorrect(text, question) {
  return rounded(number(text)) === question.answer;
}

// ========================================
// WEBSITE INTERFACE
// ========================================

function initialise() {
  const $ = (id) => document.getElementById(id);

  const value = (id) => $(id).value;

  const text = (id, s) => {
    $(id).textContent = s;
  };

  const show = (id, yes) => {
    $(id).hidden = !yes;
  };

  let copied = "";

  // ====================================
  // CALCULATOR
  // ====================================

  function calculate() {
    const op = value("uncOp");

    const rep = op === "repeat";

    const instrument = ["digital", "analogue"].includes(op);

    show("uncAGroup", !rep && !instrument);

    show("uncBGroup", ["add", "sub", "mul", "div"].includes(op));

    show("uncPowerGroup", op === "pow");
    show("uncRepeatGroup", rep);
    show("uncInstrumentGroup", instrument);

    $("uncRound").disabled = instrument;

    $("uncDA").disabled = value("uncKindA") === "exact";

    $("uncDB").disabled = value("uncKindB") === "exact";

    copied = "";

    $("uncCopy").disabled = true;

    ["uncDetails", "uncWarning", "uncWorking", "uncCopyNote"].forEach((id) =>
      text(id, ""),
    );

    try {
      // Instrument resolution.

      if (instrument) {
        const resolution = number(value("uncResolution"));

        if (resolution <= 0)
          throw Error("Enter a positive instrument increment.");

        const u = resolution / (op === "analogue" ? 2 : 1);

        copied = `± ${fmt(u)} ${value("uncUnit").trim()}`.trim();

        text("uncResult", copied);

        text(
          "uncWorking",
          `ΔA = ${fmt(resolution)} / ${op === "analogue" ? 2 : 1} = ${fmt(u)}.`,
        );

        text(
          "uncWarning",
          "Instrument convention only; consult the actual instrument specification.",
        );
      } else {
        let r;

        // Repeated measurements.

        if (rep) {
          r = repeated(
            value("uncReadings")
              .trim()
              .split(/[;\s]+/)
              .filter(Boolean)
              .map(number),
          );

          // Propagation calculations.
        } else {
          const a = measurement(
            value("uncA"),
            value("uncDA"),
            value("uncKindA"),
          );

          const b = ["add", "sub", "mul", "div"].includes(op)
            ? measurement(value("uncB"), value("uncDB"), value("uncKindB"))
            : null;

          let n = 1;

          if (op === "pow") {
            const parts = value("uncN").split("/");

            if (parts.length > 2)
              throw Error("Enter an exponent or a fraction such as 1/3.");

            n = number(parts[0]) / (parts.length === 2 ? number(parts[1]) : 1);
          }

          r = propagate(op, a, b, n);
        }

        const sf = Number(value("uncRound"));

        copied = `${report(r, sf)} ${value("uncUnit").trim()}`.trim();

        text("uncResult", copied);

        text(
          "uncDetails",
          `Before reporting-rounding: ${fmt(r.x)} ± ${fmt(r.u)}. Fractional: ${r.fractional === null ? "undefined" : fmt(r.fractional)}. Percentage: ${r.fractional === null ? "undefined" : fmt(pct(r)) + "%"}.`,
        );

        text("uncWorking", r.rule);

        text(
          "uncWarning",
          [
            r.warning,

            sf && r.x !== 0 && r.u !== 0 && r.u / Math.abs(r.x) < 1e-12
              ? "Uncertainty below supported reporting precision; unrounded display used."
              : "",
          ]
            .filter(Boolean)
            .join(" "),
        );
      }

      $("uncCopy").disabled = false;
    } catch (e) {
      text("uncResult", "Check inputs");

      text("uncWarning", e.message);
    }
  }

  // ====================================
  // CALCULATOR EVENTS
  // ====================================

  $("uncForm").addEventListener("submit", (e) => {
    e.preventDefault();
    calculate();
  });

  $("uncForm").addEventListener("input", calculate);

  $("uncForm").addEventListener("change", calculate);

  $("uncPowerButtons").addEventListener("click", (e) => {
    if (e.target.dataset.power) {
      $("uncN").value = e.target.dataset.power;
      calculate();
    }
  });

  $("clearButton").addEventListener("click", () => {
    $("uncForm").reset();

    [
      "uncA",
      "uncDA",
      "uncB",
      "uncDB",
      "uncReadings",
      "uncResolution",
      "uncUnit",
    ].forEach((id) => ($(id).value = ""));

    calculate();

    $("uncA").focus();
  });

  $("uncCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(copied);

      text("uncCopyNote", "Copied.");
    } catch {
      text(
        "uncCopyNote",
        "Clipboard unavailable. Select and copy the result manually.",
      );
    }
  });

  // ====================================
  // PRACTICE AND ASSESSMENT STATE
  // ====================================

  let session, question, done, history, seen;

  function unique(topic, used) {
    let q;

    for (let i = 0; i < 80; i++) {
      q = makeQuestion(topic);

      if (!used.has(q.prompt)) break;
    }

    used.add(q.prompt);

    return q;
  }

  function score() {
    const total = history.length;

    const correct = history.filter((h) => h.correct).length;

    text(
      "uncScore",

      session.limit && total < session.limit
        ? `${total} / ${session.limit} answered`
        : `${correct} / ${total} correct${session.limit ? "" : " on first attempt"}`,
    );
  }

  const answerText = (q) => `${fmt(q.answer)}${q.unit ? " " + q.unit : ""}`;

  // ====================================
  // DISPLAY NEXT QUESTION
  // ====================================

  function next() {
    question = unique(session.topic, seen);

    done = false;

    text("uncQuestion", `Question ${history.length + 1}: ${question.prompt}`);

    show("uncOptions", session.mode === "mc");

    show("uncTypedGroup", session.mode === "typed");

    text("uncAnswerUnit", question.unit ? `(${question.unit})` : "");

    $("uncTyped").value = "";

    $("uncTyped").disabled = false;

    $("uncChoices").replaceChildren();

    // Multiple-choice options.

    if (session.mode === "mc")
      question.options.forEach((v, i) => {
        const row = document.createElement("div");

        row.className = "form-check mb-2";

        const input = document.createElement("input");

        input.type = "radio";
        input.name = "uncChoice";
        input.id = `uncChoice${i}`;
        input.value = String(v);
        input.className = "form-check-input";

        const label = document.createElement("label");

        label.htmlFor = input.id;
        label.className = "form-check-label";

        label.textContent = answerText({
          ...question,
          answer: v,
        });

        row.append(input, label);

        $("uncChoices").append(row);
      });

    $("uncCheck").disabled = false;

    show("uncReveal", !session.limit);

    $("uncReveal").disabled = false;

    show("uncNext", false);

    text("uncFeedback", "Choose or enter an answer.");

    score();
  }

  // ====================================
  // START OR RESTART SESSION
  // ====================================

  function start() {
    session = {
      topic: value("uncTopic"),

      mode: value("uncAnswerMode"),

      limit: Number(value("uncSession")),
    };

    history = [];

    seen = new Set();

    show("uncReview", false);

    show("uncQuizArea", true);

    next();
  }

  // ====================================
  // ASSESSMENT REVIEW
  // ====================================

  function finish() {
    show("uncQuizArea", false);

    show("uncReview", true);

    score();

    $("uncReviewList").replaceChildren();

    history.forEach((h) => {
      const li = document.createElement("li");

      li.className = "mb-3 text-break";

      li.textContent = `${h.correct ? "Correct" : "Incorrect"}: ${h.q.prompt} Your answer: ${h.input}. Correct answer: ${answerText(h.q)}. ${h.q.why}`;

      $("uncReviewList").append(li);
    });
  }

  // ====================================
  // CHECK OR REVEAL ANSWER
  // ====================================

  function submit(reveal = false) {
    if (done || (reveal && session.limit)) return;

    const raw =
      session.mode === "mc"
        ? ($("uncChoices").querySelector("input:checked")?.value ?? "")
        : value("uncTyped");

    let correct = false;

    if (!reveal) {
      try {
        correct = isCorrect(raw, question);
      } catch {
        text("uncFeedback", "Choose an answer or enter a valid number.");

        return;
      }
    }

    done = true;

    history.push({
      q: question,

      input: reveal ? "Revealed" : raw,

      correct,
    });

    score();

    $("uncCheck").disabled = true;
    $("uncReveal").disabled = true;
    $("uncTyped").disabled = true;

    $("uncChoices")
      .querySelectorAll("input")
      .forEach((i) => (i.disabled = true));

    if (session.limit && history.length === session.limit) {
      finish();

      return;
    }

    text(
      "uncFeedback",

      session.limit
        ? "Answer recorded."
        : `${reveal ? "Answer revealed" : correct ? "Correct!" : "Not quite."} ${answerText(question)}. ${question.why}`,
    );

    show("uncNext", true);
  }

  // ====================================
  // PRACTICE EVENTS
  // ====================================

  $("uncStart").addEventListener("click", start);

  $("uncQuizForm").addEventListener("submit", (e) => {
    e.preventDefault();
    submit();
  });

  $("uncReveal").addEventListener("click", () => submit(true));

  $("uncNext").addEventListener("click", () => {
    if (done) next();
  });

  // ====================================
  // PRINTABLE RANDOMISED WORKSHEET
  // Independent of the current quiz.
  // ====================================

  $("uncPrint").addEventListener("click", () => {
    const w = window.open("", "_blank");

    if (!w) {
      text("uncPrintNote", "Allow pop-ups to open the printable worksheet.");

      return;
    }

    w.opener = null;

    const used = new Set();

    const qs = Array.from(
      {
        length: Number(value("uncSession")) || 10,
      },
      () => unique(value("uncTopic"), used),
    );

    const doc = w.document;

    doc.title = "Pangram-World uncertainty worksheet";

    const style = doc.createElement("style");

    style.textContent =
      "body{font:12pt/1.5 system-ui,sans-serif;max-width:180mm;margin:15mm auto;padding:0 6mm}li{margin-bottom:5mm;break-inside:avoid}h1{font-size:20pt}button{padding:8px 14px}@media print{button{display:none}.answers{break-before:page;page-break-before:always}body{margin:0;padding:0}}";

    doc.head.append(style);

    const add = (tag, s, parent = doc.body) => {
      const el = doc.createElement(tag);

      el.textContent = s;

      parent.append(el);

      return el;
    };

    const print = add("button", "Print / save as PDF");

    print.addEventListener("click", () => w.print());

    add("h1", "Uncertainty practice");

    add("p", "Name: ________________________   Date: ______________");

    add(
      "p",
      "Give answers to 3 significant figures or equivalent. Show your working. Use first-order classroom propagation rules.",
    );

    // Question sheet.

    const list = add("ol", "");

    qs.forEach((q) => {
      const li = add("li", q.prompt, list);

      add("p", "Answer: ________________________", li);
    });

    // Separate answer sheet.

    const answers = add("section", "");

    answers.className = "answers";

    add("h1", "Answer sheet", answers);

    const al = add("ol", "", answers);

    qs.forEach((q) => add("li", `${answerText(q)}. ${q.why}`, al));

    add("p", "Generated by pangram-world.com", answers);

    text("uncPrintNote", "");
  });

  // ====================================
  // INITIALISE PAGE
  // ====================================

  calculate();

  start();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", initialise, { once: true });
  else initialise();
}
