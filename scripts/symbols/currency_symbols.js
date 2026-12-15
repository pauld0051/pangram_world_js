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
  const page = $("currency-page");

  const buttons = [...page.querySelectorAll("button[data-currency]")];

  const rows = [...page.querySelectorAll("[data-currency-row]")];

  const timers = new WeakMap();

  let request = 0;

  // ========================================
  // SEARCH
  // Currency, country, code, symbol or
  // Unicode number.
  // ========================================

  const fold = (text) =>
    text
      .normalize("NFKD")

      .replace(/\p{M}/gu, "")

      .toLowerCase();

  const entries = buttons.map((button) => ({
    button,

    search: fold(button.dataset.search),

    name: button.querySelector(".name").textContent,
  }));

  function filter() {
    const terms = fold($("currency-search").value)
      .trim()

      .split(/\s+/)

      .filter(Boolean);

    let count = 0;

    for (const { button, search } of entries) {
      const visible = terms.every((term) => search.includes(term));

      button.hidden = !visible;

      if (visible) count++;
    }

    for (const row of rows) {
      row.hidden = !row.querySelector("button[data-currency]:not([hidden])");
    }

    $("currency-count").textContent =
      `${count} of ${buttons.length} copyable entries`;

    $("currency-no-results").hidden = count !== 0;
  }

  $("currency-search").addEventListener("input", filter);

  $("currency-clear").addEventListener("click", () => {
    $("currency-search").value = "";

    filter();

    $("currency-search").focus();
  });

  // ========================================
  // CLIPBOARD
  //
  // Always copy the underlying text,
  // even if its glyph is unavailable.
  // ========================================

  async function copy(button, name) {
    const value = button.dataset.currency;

    const current = ++request;

    let ok = false;

    try {
      await navigator.clipboard.writeText(value);

      ok = true;
    } catch {
      if (current !== request) return;

      const previous = document.activeElement;

      const field = document.createElement("textarea");

      field.value = value;

      field.readOnly = true;

      field.style.cssText = "position:fixed;left:0;top:0;opacity:0";

      document.body.append(field);

      field.focus();

      field.select();

      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      } finally {
        field.remove();

        previous?.focus({ preventScroll: true });
      }
    }

    if (current !== request) return;

    $("currency-manual").hidden = ok;

    $("currency-status").textContent = ok
      ? `Copied: ${name}`
      : "Clipboard unavailable. Copy the selected text manually.";

    if (!ok) {
      const field = $("currency-manual-value");

      field.value = value;

      field.focus();

      field.select();

      return;
    }

    const caption = button.querySelector(".name");

    clearTimeout(timers.get(button));

    caption.textContent = "Copied!";

    button.classList.add("currency-copied");

    timers.set(
      button,
      setTimeout(() => {
        caption.textContent = name;

        button.classList.remove("currency-copied");
      }, 1400),
    );
  }

  for (const { button, name } of entries) {
    button.addEventListener("click", () => copy(button, name));
  }

  // ========================================
  // BEST-EFFORT MISSING GLYPH DETECTION
  //
  // Keep unavailable signs copyable
  // rather than deleting them.
  // ========================================

  function checkGlyphs() {
    const canvas = document.createElement("canvas");

    canvas.width = 120;

    canvas.height = 100;

    const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
    });

    if (!ctx || !buttons.length) return;

    ctx.font = `400 32px ${
      getComputedStyle(buttons[0].querySelector(".letter")).fontFamily
    }`;

    ctx.textBaseline = "middle";

    ctx.fillStyle = "#000";

    function pixels(text) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.fillText(text, 24, 50);

      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    }

    try {
      const missing = ["\u0378", "\u0380", "\u{10FFFF}", "\uFFFD"].map(pixels);

      let count = 0;

      for (const { button } of entries) {
        const value = button.dataset.currency;

        if (Array.from(value).length !== 1) continue;

        const data = pixels(value);

        const blank = !data.some((v, i) => i % 4 === 3 && v !== 0);

        const tofu = missing.some((sample) =>
          data.every((v, i) => v === sample[i]),
        );

        if (blank || tofu) {
          button.querySelector(".letter").textContent = "Font unavailable";

          button.classList.add("currency-unavailable");

          count++;
        }
      }

      $("currency-font-note").hidden = count === 0;

      $("currency-font-note").textContent =
        `${count} signs may need a newer font. Their tiles still copy the original Unicode character.`;
    } catch {
      // Canvas may be restricted by
      // browser privacy settings.
    }
  }

  // ========================================
  // INITIALISE
  // ========================================

  filter();

  if (document.fonts) {
    document.fonts.ready

      .then(checkGlyphs)

      .catch(() => {});
  } else {
    checkGlyphs();
  }
});
