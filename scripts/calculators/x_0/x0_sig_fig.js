/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { calculateSigFigs } from "../../utils/sig_fig_util.js";

// ========================================
// ANALYSE ORIGINAL NUMBER
// ========================================

function analyse(input) {
  const text = input
    .trim()
    .replace(/−/g, "-").replace(/,/g, ".")
    .replace(/\s*[×x*]\s*10\s*\^\s*/i, "e");

  const match = text.match(/^([+-]?)(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d+))?$/i);

  if (!match || text.length > 200) return null;

  const [, sign, mantissa, power] = match;

  const exponent = Number(power ?? 0);

  if (!Number.isInteger(exponent) || Math.abs(exponent) > 10000) return null;

  const [whole, fraction = ""] = mantissa.split(".");

  const digits = whole + fraction;
  const first = digits.search(/[1-9]/);
  const zero = first === -1;

  const count = zero ? 0 : calculateSigFigs(mantissa);

  return {
    negative: sign === "-",
    mantissa,
    zero,
    count,
    digits: zero ? "0" : digits.slice(first),
    exponent: zero ? 0 : whole.length - first - 1 + exponent,
    ambiguous: !zero && !mantissa.includes(".") && /0$/.test(mantissa),
  };
}

// ========================================
// EXPLAIN SIGNIFICANT FIGURES
// ========================================

function explain(number) {
  if (number.zero) {
    return "For zero, this tool does not assign a significant-figure count. Decimal places can still express measurement precision.";
  }

  if (number.ambiguous) {
    return "Whole-number trailing zeros are ambiguous. This tool treats them as placeholders unless a decimal point is shown. Scientific notation makes the precision explicit.";
  }

  return "Leading zeros do not count. Zeros between significant digits count, as do trailing zeros in a number written with a decimal point. The exponent does not affect the count.";
}

// ========================================
// EXACT DECIMAL ROUNDING
// ========================================
// Halfway values are rounded away from zero.
// Avoid binary floating-point rounding errors.

function roundNumber(number, places, scientific) {
  if (number.zero) return "0";

  let digits = number.digits.slice(0, places).padEnd(places, "0");

  let exponent = number.exponent;

  if ((number.digits[places] ?? "0") >= "5") {
    digits = (BigInt(digits) + 1n).toString();

    if (digits.length > places) {
      exponent++;

      digits = digits.slice(0, places);
    }
  }

  const sign = number.negative ? "-" : "";
  const point = exponent + 1;

  const ambiguousInteger =
    point > places || (point === places && digits.endsWith("0"));

  // Use scientific notation whenever ordinary
  // notation would obscure significant figures.

  if (scientific || ambiguousInteger || exponent < -6 || exponent > 11) {
    const coefficient = digits[0] + (places > 1 ? "." + digits.slice(1) : "");

    return sign + coefficient + "e" + (exponent >= 0 ? "+" : "") + exponent;
  }

  if (point <= 0) {
    return sign + "0." + "0".repeat(-point) + digits;
  }

  if (point < places) {
    return sign + digits.slice(0, point) + "." + digits.slice(point);
  }

  return sign + digits;
}

// ========================================
// INITIALISE CALCULATOR
// ========================================

function initialise() {
  const $ = (id) => document.getElementById(id);

  const input = $("inputNumber");
  const target = $("roundDigits");
  const notation = $("notation");

  const countOutput = $("sigFigOutput");
  const explanation = $("sigFigExplanation");

  const roundOutput = $("roundedOutput");
  const roundNote = $("roundNote");
  const copyButton = $("copyRounded");

  let rounded = "";

  // ========================================
  // COUNT AND ROUND SIGNIFICANT FIGURES
  // ========================================

  function update() {
    rounded = "";

    roundOutput.textContent = "—";
    roundNote.textContent = "";

    copyButton.disabled = true;

    explanation.textContent = "";
    countOutput.textContent = "—";

    if (!input.value.trim()) return;

    const number = analyse(input.value);

    if (!number) {
      explanation.textContent =
        "Enter a valid number, for example 0.00450 or 1.20e-3. Use a decimal point or comma.";

      return;
    }

    countOutput.textContent = number.zero
      ? "Not assigned"
      : String(number.count);

    explanation.textContent = explain(number);

    const requested = Number(target.value);

    if (
      !/^\d+$/.test(target.value.trim()) ||
      !Number.isInteger(requested) ||
      requested < 1 ||
      requested > 15
    ) {
      roundNote.textContent = "Choose 1–15 significant figures.";

      return;
    }

    rounded = roundNumber(number, requested, notation.value === "scientific");

    roundOutput.textContent = rounded;
    copyButton.disabled = false;

    if (number.zero) {
      roundNote.textContent =
        "Zero is displayed as 0; this does not specify measurement precision.";
    } else if (requested > number.count) {
      roundNote.textContent =
        "Extra displayed digits do not increase the precision of the original measurement.";
    } else {
      roundNote.textContent = `Rounded to ${requested} significant figure${requested === 1 ? "" : "s"}.`;
    }
  }

  // ========================================
  // CALCULATOR EVENTS
  // ========================================

  input.addEventListener("input", update);
  target.addEventListener("input", update);
  notation.addEventListener("change", update);

  $("clearButton").addEventListener("click", () => {
    input.value = "";
    target.value = "3";
    notation.value = "auto";

    update();

    input.focus();
  });

  copyButton.addEventListener("click", async () => {
    if (!rounded) return;

    try {
      await navigator.clipboard.writeText(rounded);

      roundNote.textContent = "Rounded number copied.";
    } catch {
      roundNote.textContent =
        "Clipboard unavailable. Select the result and copy it manually.";
    }
  });

  // ========================================
  // SIGNIFICANT FIGURES PRACTICE QUIZ
  // ========================================

  const question = $("generateNumber");
  const guess = $("inputSigFigs");
  const feedback = $("testResultOutput");
  const score = $("quizScore");

  let attempted = 0;
  let correct = 0;
  let answered = false;

  const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

  // Generate different types of questions,
  // deliberately including challenging zero patterns.

  function makeQuestion() {
    const a = rand(1, 9);
    const b = rand(1, 9);
    const c = rand(1, 9);

    const zeros = "0".repeat(rand(1, 4));

    const pool = [
      `${a}${b}${c}`,
      `${a}${zeros}${b}`,
      `${a}${b}${zeros}`,
      `0.${zeros}${a}${b}`,
      `${a}.${b}${zeros}`,
      `${a}${b}${zeros}.`,
      `0.${zeros}${a}0${b}0`,
      `${a}.${b}${zeros}e${rand(-8, 8)}`,
      `-${a}0${b}.${c}`,
    ];

    return pool[rand(0, pool.length - 1)];
  }

  // ========================================
  // UPDATE SCORE
  // ========================================

  function updateScore() {
    score.textContent = `${correct} / ${attempted} correct on first attempt`;
  }

  // ========================================
  // GENERATE NEW QUESTION
  // ========================================

  function newQuestion() {
    let next = makeQuestion();

    // Avoid repeating the previous question.

    if (next === question.value) {
      next = next.startsWith("-") ? next.slice(1) : "-" + next;
    }

    question.value = next;
    guess.value = "";

    feedback.textContent =
      "Count the significant figures, then check your answer.";

    answered = false;

    $("checkAnswerBtn").disabled = false;
    $("revealResultBtn").disabled = false;
  }

  // ========================================
  // CHECK OR REVEAL ANSWER
  // ========================================

  function check(reveal = false) {
    if (answered) return;

    const number = analyse(question.value);

    if (!reveal && !/^\d+$/.test(guess.value.trim())) {
      feedback.textContent = "Enter a whole number.";

      return;
    }

    const right = !reveal && Number(guess.value) === number.count;

    attempted++;

    if (right) correct++;

    answered = true;

    $("checkAnswerBtn").disabled = true;
    $("revealResultBtn").disabled = true;

    feedback.textContent =
      (reveal ? "Answer: " : right ? "Correct! " : "Not quite. ") +
      `${number.count} significant figure${number.count === 1 ? "" : "s"}. ` +
      explain(number);

    updateScore();
  }

  // ========================================
  // QUIZ EVENTS
  // ========================================

  $("quizForm").addEventListener("submit", (event) => {
    event.preventDefault();

    check();
  });

  $("revealResultBtn").addEventListener("click", () => check(true));

  $("newQuestionButton").addEventListener("click", () => {
    newQuestion();

    guess.focus();
  });

  $("resetQuizButton").addEventListener("click", () => {
    attempted = correct = 0;

    updateScore();
    newQuestion();
  });

  // Initial page state.

  update();
  updateScore();
  newQuestion();
}

// ========================================
// START CALCULATOR
// ========================================

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialise, { once: true });
} else {
  initialise();
}
