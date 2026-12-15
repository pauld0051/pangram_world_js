/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const groups = JSON.parse($("math-data").textContent);
  const panels = [];
  const timers = new WeakMap();

  let request = 0;

  // ========================================
  // COPY TEXT, WITH A MANUAL FALLBACK
  // ========================================

  async function copyText(value, status, manual, wrapper = manual) {
    const current = ++request;

    let success = false;

    try {
      await navigator.clipboard.writeText(value);

      success = true;
    } catch {
      if (current !== request) return false;

      const field = document.createElement("textarea");

      field.value = value;
      field.readOnly = true;

      field.style.cssText = "position:fixed;left:0;top:0;opacity:0";

      const focused = document.activeElement;

      document.body.append(field);

      field.select();

      try {
        success = document.execCommand("copy");
      } catch {
        success = false;
      } finally {
        field.remove();

        focused?.focus({ preventScroll: true });
      }
    }

    if (current !== request) return false;

    wrapper.hidden = success;

    if (!success) {
      manual.value = value;

      manual.focus();
      manual.select();
    }

    status.textContent = success
      ? "Copied!"
      : "Clipboard unavailable. Copy the selected text manually.";

    return success;
  }

  // ========================================
  // UNICODE CODE POINTS
  // ========================================

  const codePoints = (value) =>
    Array.from(
      value,
      (c) =>
        "U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"),
    ).join(" ");

  // ========================================
  // SYMBOL BUTTONS
  // ========================================

  for (const [id, records] of Object.entries(groups)) {
    const container = $(id);

    const panel = container.closest("[data-math-panel]");

    const category = panel.querySelector(".card-header").textContent;

    const items = [];

    for (const [value, name, legacyId] of records) {
      const button = document.createElement("button");

      button.type = "button";

      button.className = "alphabet-key";

      if (legacyId) button.id = legacyId;

      button.dataset.unicode = value;

      const code = codePoints(value);

      button.title = `${name} (${code})`;

      button.setAttribute("aria-label", `Copy ${name}: ${value}`);

      const letter = document.createElement("span");

      letter.className = "letter";

      letter.textContent = value;

      letter.setAttribute("aria-hidden", "true");

      const caption = document.createElement("span");

      caption.className = "name";

      caption.textContent = name;

      const codeLabel = document.createElement("span");

      codeLabel.className = "math-code";

      codeLabel.textContent = code;

      button.append(letter, caption, codeLabel);

      container.append(button);

      button.addEventListener("click", async () => {
        const ok = await copyText(
          value,
          $("math-status"),
          $("math-manual-value"),
          $("math-manual"),
        );

        if (!ok) return;

        $("math-status").textContent = `Copied: ${value} (${name})`;

        clearTimeout(timers.get(button));

        caption.textContent = "Copied!";

        button.classList.add("math-copied");

        timers.set(
          button,
          setTimeout(() => {
            caption.textContent = name;

            button.classList.remove("math-copied");
          }, 1400),
        );
      });

      // Alternative spellings and terminology.

      const aliases = name
        .toLowerCase()

        .replace(/generalised/g, "generalized generalised")

        .replace(/metre/g, "meter metre")

        .replace(/anticlockwise/g, "counterclockwise anticlockwise");

      items.push({
        button,

        letter,

        value,

        supported: true,

        text: `${name} ${aliases} ${category} ${code} ${value} ${value.normalize("NFKC")}`.toLowerCase(),
      });
    }

    panels.push({ panel, items });
  }

  // ========================================
  // SEARCH AND COUNTS
  // Repeated symbols are counted only once.
  // ========================================

  function filter() {
    const terms = $("math-search")
      .value.toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    const shown = new Set();

    const total = new Set();

    for (const { panel, items } of panels) {
      let matches = 0;

      for (const item of items) {
        if (item.supported) {
          total.add(item.value);
        }

        const visible =
          item.supported && terms.every((t) => item.text.includes(t));

        item.button.hidden = !visible;

        if (visible) {
          shown.add(item.value);

          matches++;
        }
      }

      panel.hidden = matches === 0;

      // Hide unrelated generators during a search.

      const builder = panel.querySelector(".math-builder");

      if (builder) {
        builder.hidden = terms.length > 0;
      }
    }

    $("math-count").textContent =
      `${shown.size} of ${total.size} unique symbols and notations`;

    $("math-no-results").hidden = shown.size !== 0;
  }

  $("math-search").addEventListener("input", filter);

  $("math-clear").addEventListener("click", () => {
    $("math-search").value = "";

    filter();

    $("math-search").focus();
  });

  // ========================================
  // FRACTION BUILDER
  // ========================================

  const raised = "⁰¹²³⁴⁵⁶⁷⁸⁹";

  const lowered = "₀₁₂₃₄₅₆₇₈₉";

  const digits = (s, alphabet) => s.replace(/\d/g, (d) => alphabet[Number(d)]);

  // Use existing single-character fractions wherever possible.

  const fractionChars = {};

  for (const c of "½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅐⅛⅜⅝⅞⅑⅒↉") {
    fractionChars[c.normalize("NFKC").replace("⁄", "/")] = c;
  }

  let fraction = null;

  function readInteger(id) {
    const text = $(id).value.trim();

    return /^\d{1,9}$/.test(text) ? String(Number(text)) : null;
  }

  function updateFraction() {
    const n = readInteger("math-numerator");

    const d = readInteger("math-denominator");

    const valid = n !== null && d !== null && d !== "0";

    fraction = valid
      ? {
          text:
            fractionChars[`${n}/${d}`] ||
            `${digits(n, raised)}⁄${digits(d, lowered)}`,

          latex: `\\frac{${n}}{${d}}`,
        }
      : null;

    $("math-fraction-preview").textContent = fraction?.text || "";

    $("math-fraction-error").textContent = valid
      ? ""
      : "Enter whole numbers up to nine digits; the denominator must be positive.";

    $("math-fraction-copy").disabled = !valid;

    $("math-fraction-latex").disabled = !valid;

    $("math-fraction-manual").hidden = true;

    $("math-fraction-status").textContent = "";
  }

  for (const id of ["math-numerator", "math-denominator"]) {
    $(id).addEventListener("input", updateFraction);
  }

  for (const [id, key] of [
    ["math-fraction-copy", "text"],

    ["math-fraction-latex", "latex"],
  ]) {
    $(id).addEventListener("click", () => {
      if (fraction) {
        copyText(
          fraction[key],
          $("math-fraction-status"),
          $("math-fraction-manual"),
        );
      }
    });
  }

  // ========================================
  // ORDINAL NUMBER BUILDER
  // ========================================

  const modifiers = {
    st: "ˢᵗ",

    nd: "ⁿᵈ",

    rd: "ʳᵈ",

    th: "ᵗʰ",
  };

  let ordinal = null;

  function updateOrdinal() {
    const n = readInteger("math-ordinal");

    ordinal = null;

    const preview = $("math-ordinal-formatted");

    preview.replaceChildren();

    if (n !== null) {
      const last = Number(n) % 10;

      const lastTwo = Number(n) % 100;

      // Account for the 11th, 12th and 13th exceptions.

      const suffix =
        lastTwo >= 11 && lastTwo <= 13
          ? "th"
          : {
              1: "st",
              2: "nd",
              3: "rd",
            }[last] || "th";

      ordinal = {
        plain: n + suffix,

        unicode: n + modifiers[suffix],

        html: `${n}<sup>${suffix}</sup>`,
      };

      // Render a genuine typographical superscript.

      const sup = document.createElement("sup");

      sup.textContent = suffix;

      preview.append(n, sup);
    }

    $("math-ordinal-preview").textContent = ordinal?.unicode || "";

    $("math-ordinal-error").textContent = ordinal
      ? ""
      : "Enter a whole number from 0 to 999999999.";

    $("math-ordinal-copy").disabled = !ordinal;

    $("math-ordinal-rich").disabled = !ordinal;

    $("math-ordinal-manual").hidden = true;

    $("math-ordinal-status").textContent = "";
  }

  $("math-ordinal").addEventListener("input", updateOrdinal);

  // Copy Unicode modifier letters.

  $("math-ordinal-copy").addEventListener("click", () => {
    if (ordinal) {
      copyText(
        ordinal.unicode,
        $("math-ordinal-status"),
        $("math-ordinal-manual"),
      );
    }
  });

  // Copy genuine rich-text superscript formatting.

  $("math-ordinal-rich").addEventListener("click", async () => {
    if (!ordinal) return;

    const value = { ...ordinal };

    const current = ++request;

    try {
      if (!navigator.clipboard?.write || !window.ClipboardItem) {
        throw Error();
      }

      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([value.plain], { type: "text/plain" }),

          "text/html": new Blob([value.html], { type: "text/html" }),
        }),
      ]);

      if (current !== request) return;

      $("math-ordinal-manual").hidden = true;

      $("math-ordinal-status").textContent =
        "Formatted ordinal copied. Paste into an app that accepts rich text.";
    } catch {
      if (current !== request) return;

      const ok = await copyText(
        value.plain,
        $("math-ordinal-status"),
        $("math-ordinal-manual"),
      );

      if (ok) {
        $("math-ordinal-status").textContent =
          "Rich text unavailable. Ordinary ordinal copied instead; apply superscript in your document.";
      }
    }
  });

  // ========================================
  // BEST-EFFORT MISSING GLYPH CHECK
  // ========================================

  function checkGlyphs() {
    const items = panels.flatMap((p) => p.items);

    if (!items.length) return;

    const canvas = document.createElement("canvas");

    canvas.width = 120;

    canvas.height = 100;

    const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
    });

    if (!ctx) return;

    const style = getComputedStyle(items[0].letter);

    ctx.font = `400 32px ${style.fontFamily}`;

    ctx.textBaseline = "middle";

    ctx.fillStyle = "#000";

    function pixels(c) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.fillText(c, 20, 50);

      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    }

    try {
      const missing = ["\u0378", "\u0380", "\u{10FFFF}", "\uFFFD"].map(pixels);

      const checked = new Map();

      function supported(c) {
        if (/\s/u.test(c)) return true;

        if (!checked.has(c)) {
          const data = pixels(c);

          const blank = !data.some((v, i) => i % 4 === 3 && v !== 0);

          const tofu = missing.some((sample) =>
            data.every((v, i) => v === sample[i]),
          );

          checked.set(c, !blank && !tofu);
        }

        return checked.get(c);
      }

      const hidden = new Set();

      for (const item of items) {
        item.supported = Array.from(item.value).every(supported);

        if (!item.supported) {
          hidden.add(item.value);
        }
      }

      $("math-font-note").hidden = hidden.size === 0;

      $("math-font-note").textContent =
        `${hidden.size} symbol(s) hidden because a usable glyph could not be detected.`;

      filter();
    } catch {
      // Canvas may be restricted by browser privacy settings.
      // Retain the normal font fallbacks in this situation.
    }
  }

  // ========================================
  // INITIALISE
  // ========================================

  updateFraction();

  updateOrdinal();

  filter();

  requestAnimationFrame(() => {
    if (document.fonts) {
      document.fonts.ready.then(checkGlyphs).catch(() => {});
    } else {
      checkGlyphs();
    }
  });
});
