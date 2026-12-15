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
  const groups = JSON.parse($("arrow-data").textContent);
  const search = $("arrow-search");
  const status = $("arrow-status");
  const manual = $("arrow-manual");
  const manualValue = $("arrow-manual-value");
  const panels = [];
  const timers = new WeakMap();

  let request = 0;

  // ========================================
  // CLIPBOARD
  // ========================================

  function fallbackCopy(value) {
    const field = document.createElement("textarea");

    field.value = value;
    field.readOnly = true;

    field.style.cssText = "position:fixed;left:0;top:0;opacity:0;";

    const focused = document.activeElement;

    document.body.append(field);

    field.focus();
    field.select();

    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      field.remove();

      focused?.focus({ preventScroll: true });
    }
  }

  async function copy(value, name, button, caption) {
    const current = ++request;

    let success = false;

    try {
      if (!navigator.clipboard?.writeText) {
        throw Error();
      }

      await navigator.clipboard.writeText(value);

      success = true;
    } catch {
      if (current !== request) return;

      success = fallbackCopy(value);
    }

    if (current !== request) return;

    clearTimeout(timers.get(button));

    manual.hidden = success;

    if (success) {
      status.textContent = `Copied: ${value} (${name})`;

      caption.textContent = "Copied!";

      button.classList.add("arrow-copied");
    } else {
      status.textContent =
        "Clipboard unavailable. Copy the selected character manually.";

      manualValue.value = value;

      manualValue.focus();
      manualValue.select();
    }

    timers.set(
      button,
      setTimeout(() => {
        caption.textContent = name;

        button.classList.remove("arrow-copied");
      }, 1400),
    );
  }

  // ========================================
  // CREATE SYMBOL BUTTONS
  // ========================================

  for (const [id, records] of Object.entries(groups)) {
    const container = $(id);

    const items = [];

    const category = container
      .closest(".card")
      .querySelector(".card-header").textContent;

    for (const [hex, name, legacyId] of records) {
      const value = String.fromCodePoint(parseInt(hex, 16));

      const code = "U+" + hex;

      const button = document.createElement("button");

      button.type = "button";

      button.className = "alphabet-key";

      if (legacyId) button.id = legacyId;

      button.dataset.unicode = value;

      button.title = `${name} (${code})`;

      button.setAttribute("aria-label", `Copy ${name}, ${code}`);

      const letter = document.createElement("span");

      letter.className = "letter";

      letter.textContent = value;

      letter.setAttribute("aria-hidden", "true");

      const caption = document.createElement("span");

      caption.className = "name";

      caption.textContent = name;

      const codeLabel = document.createElement("span");

      codeLabel.className = "arrow-code";

      codeLabel.textContent = code;

      button.append(letter, caption, codeLabel);

      button.addEventListener("click", () =>
        copy(value, name, button, caption),
      );

      container.append(button);

      // Include alternative terminology for searches.

      const aliases = name
        .toLowerCase()

        .replace(/wards\b/g, "")

        .replace(/white/g, "hollow outline")

        .replace(/black/g, "solid filled")

        .replace(/anticlockwise/g, "counterclockwise")

        .replace(/harpoon/g, "harpoon equilibrium");

      items.push({
        button,

        letter,

        value,

        supported: true,

        text: `${name} ${aliases} ${category} ${code} ${value}`.toLowerCase(),
      });
    }

    panels.push({
      panel: container.closest("[data-arrow-panel]"),

      items,
    });
  }

  // ========================================
  // SEARCH AND COUNTS
  // ========================================

  function filter() {
    const terms = search.value
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    let shown = 0;

    let total = 0;

    for (const { panel, items } of panels) {
      let matches = 0;

      for (const item of items) {
        if (item.supported) total++;

        const visible =
          item.supported && terms.every((term) => item.text.includes(term));

        item.button.hidden = !visible;

        if (visible) matches++;
      }

      panel.hidden = matches === 0;

      shown += matches;
    }

    $("arrow-count").textContent = `${shown} of ${total} available symbols`;

    $("arrow-no-results").hidden = shown !== 0;
  }

  search.addEventListener("input", filter);

  $("arrow-clear").addEventListener("click", () => {
    search.value = "";

    filter();

    search.focus();
  });

  // ========================================
  // MISSING-GLYPH CHECK
  // ========================================

  // After the fonts load, compare glyph images against known missing
  // characters. Hide blank or matching placeholder glyphs. This is a
  // best-effort check, not a universal font coverage detector.

  function checkGlyphs() {
    const items = panels.flatMap((p) => p.items);

    if (!items.length) return;

    const canvas = document.createElement("canvas");

    canvas.width = 180;

    canvas.height = 80;

    const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
    });

    if (!ctx) return;

    const style = getComputedStyle(items[0].letter);

    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

    ctx.textBaseline = "middle";

    ctx.fillStyle = "#000";

    function pixels(value) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.fillText(value, 16, 40);

      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    }

    try {
      const missing = ["\u0378", "\u0380", "\u{10FFFF}", "\uFFFD"].map(pixels);

      let hidden = 0;

      for (const item of items) {
        const data = pixels(item.value);

        const blank = !data.some((v, i) => i % 4 === 3 && v !== 0);

        const placeholder = missing.some((sample) =>
          data.every((v, i) => v === sample[i]),
        );

        item.supported = !blank && !placeholder;

        if (!item.supported) hidden++;
      }

      const note = $("arrow-font-note");

      note.hidden = hidden === 0;

      note.textContent = `${hidden} symbol(s) hidden because a usable glyph could not be detected.`;

      filter();
    } catch {
      // Canvas access can be restricted by privacy settings.
      // Keep the normal font fallbacks in that case.
    }
  }

  // ========================================
  // INITIALISE
  // ========================================

  filter();

  requestAnimationFrame(() => {
    if (document.fonts) {
      document.fonts.ready.then(checkGlyphs).catch(() => {});
    } else {
      checkGlyphs();
    }
  });
});
