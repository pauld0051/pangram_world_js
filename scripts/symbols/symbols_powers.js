/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  // ========================================
  // UNICODE SUPERSCRIPT CHARACTERS
  // ========================================

  const superscript = Object.freeze({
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
    "+": "⁺",
    "-": "⁻",
    n: "ⁿ",
    x: "ˣ",
    y: "ʸ",
  });

  const $ = (id) => document.getElementById(id);

  const form = $("powersForm");
  const input = $("powerInput");
  const prefix = $("powerPrefix");
  const output = $("powerOutput");
  const copyButton = $("copyPower");
  const error = $("powerError");
  const status = $("powerCopyStatus");
  const page = $("powersPage");

  // ========================================
  // SUPPORTED INPUT PATTERNS
  // ========================================

  const numeric = "[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)";

  const exponent = "[+-]?(?:\\d+|[nxy])";

  const scientific = new RegExp(
    `^(${numeric})(?:[eE]|\\s*[×xX*]\\s*10\\s*\\^\\s*)([+-]?\\d+)$`,
  );

  const power = new RegExp(
    `^(\\(${numeric}\\)|${numeric}|[A-Za-z]+)\\s*\\^\\s*(${exponent})$`,
  );

  const bare = new RegExp(`^${exponent}$`);

  // ========================================
  // CONVERT TO SUPERSCRIPT
  // ========================================

  function toSuperscript(text) {
    return Array.from(text, (ch) => superscript[ch]).join("");
  }

  function normalise(text) {
    return text.trim().replace(/−/g, "-");
  }

  // ========================================
  // PARSE CUSTOM EXPRESSION
  // ========================================

  function parse(text) {
    text = normalise(text);

    if (text.length > 120) {
      throw Error("Use at most 120 characters.");
    }

    if (!text) return "";

    // ====================================
    // SCIENTIFIC NOTATION
    // Preserve the typed coefficient
    // and all trailing zeros.
    // ====================================

    let match = text.match(scientific);

    if (match) {
      return `${match[1].replace(/-/g, "−")} × 10${toSuperscript(match[2])}`;
    }

    // ====================================
    // EXPONENT ONLY
    // Assume base 10.
    // ====================================

    if (bare.test(text)) {
      return `${prefix.checked ? "×" : ""}10${toSuperscript(text)}`;
    }

    // ====================================
    // CUSTOM BASE AND EXPONENT
    // ====================================

    match = text.match(power);

    if (match) {
      const base = match[1];

      // Preserve explicit parentheses
      // and the typed sign.

      const label = base.replace(/-/g, "−");

      return `${base === "10" && prefix.checked ? "×" : ""}${label}${toSuperscript(match[2])}`;
    }

    throw Error(
      "Enter an exponent (−6), a power (x^2 or 10^30), or scientific notation (6.02e23). Use a decimal point and an integer exponent or n, x, y.",
    );
  }

  // ========================================
  // LIVE OUTPUT
  // ========================================

  function update() {
    try {
      const text = parse(input.value);

      output.value = text;

      output.placeholder = "Your notation appears here";

      error.textContent = "";

      input.removeAttribute("aria-invalid");

      copyButton.disabled = !text;
    } catch (e) {
      output.value = "";

      copyButton.disabled = true;

      error.textContent = e.message;

      input.setAttribute("aria-invalid", "true");
    }
  }

  // ========================================
  // MULTIPLICATION SIGN SWITCH
  // Only powers of ten receive the prefix.
  // ========================================

  function updateButtons() {
    page
      .querySelectorAll("[data-ten]")

      .forEach((button) => {
        const text = `${prefix.checked ? "×" : ""}10${toSuperscript(button.dataset.ten)}`;

        button.dataset.copy = text;

        button.querySelector(".power-glyph").textContent = text;
      });
  }

  // ========================================
  // COPY FEEDBACK
  // ========================================

  let feedbackTimer;
  let lastButton;
  let lastLabel;
  let lastText;

  function clearFeedback() {
    if (lastButton) {
      lastButton.classList.remove("power-copied");
    }

    if (lastLabel) {
      lastLabel.textContent = lastText;
    }

    lastButton = lastLabel = null;
  }

  let copySequence = 0;

  // ========================================
  // CLIPBOARD
  // Modern API and local-browser fallback.
  // ========================================

  async function copy(text, button) {
    if (!text) return;

    const sequence = ++copySequence;

    clearTimeout(feedbackTimer);

    clearFeedback();

    let copied = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);

        copied = true;
      }
    } catch {
      // Try the fallback below.
    }

    // ====================================
    // FALLBACK FOR LOCAL BROWSERS
    // ====================================

    if (!copied) {
      const previous = document.activeElement;

      const temp = document.createElement("textarea");

      temp.value = text;

      temp.style.cssText = "position:fixed;left:0;top:0;opacity:0;";

      temp.setAttribute("readonly", "");

      document.body.append(temp);

      temp.select();

      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      } finally {
        temp.remove();

        previous?.focus();
      }
    }

    if (sequence !== copySequence) return;

    // ====================================
    // MANUAL COPY FALLBACK
    // Never announce success if copying
    // has actually failed.
    // ====================================

    if (!copied) {
      const manual = $("manualCopy");

      manual.hidden = false;

      $("manualCopyText").value = text;

      $("manualCopyText").focus();

      $("manualCopyText").select();

      status.textContent =
        "Clipboard unavailable. Select and copy the text in the manual copy box.";

      return;
    }

    // ====================================
    // SUCCESSFUL COPY
    // ====================================

    $("manualCopy").hidden = true;

    status.textContent = `Copied: ${text}`;

    if (button) {
      lastButton = button;

      lastLabel = button.querySelector(".power-name") || button;

      lastText = lastLabel.textContent;

      lastLabel.textContent = "Copied!";

      button.classList.add("power-copied");
    }

    feedbackTimer = setTimeout(() => {
      clearFeedback();

      status.textContent = "";
    }, 2200);
  }

  // ========================================
  // LIVE GENERATOR EVENTS
  // ========================================

  input.addEventListener("input", update);

  prefix.addEventListener("change", () => {
    updateButtons();

    update();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    update();

    copy(output.value, copyButton);
  });

  copyButton.addEventListener("click", () => {
    copy(output.value, copyButton);
  });

  output.addEventListener("click", () => {
    output.select();
  });

  $("clearPower").addEventListener("click", () => {
    input.value = "";

    update();

    input.focus();
  });

  // ========================================
  // QUICK EXAMPLES AND COPY BUTTONS
  // ========================================

  page.addEventListener("click", (event) => {
    const example = event.target.closest("[data-example]");

    if (example) {
      input.value = example.dataset.example;

      update();

      input.focus();

      return;
    }

    const button = event.target.closest("button[data-copy]");

    if (button) {
      copy(button.dataset.copy, button);
    }
  });

  // ========================================
  // CLOSE MANUAL COPY BOX
  // ========================================

  $("closeManualCopy").addEventListener("click", () => {
    $("manualCopy").hidden = true;
  });

  // ========================================
  // INITIALISE
  // ========================================

  updateButtons();

  update();
})();
