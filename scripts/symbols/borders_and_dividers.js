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
  const groups = JSON.parse($("border-data").textContent);
  const panels = [];
  const timers = new WeakMap();

  let copyRequest = 0;
  let generated = "";
  let glyphSupport = () => true;

  const codePoints = (text) =>
    Array.from(
      text,
      (c) =>
        "U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"),
    ).join(" ");

  // ========================================
  // COPY EXACTLY WHAT IS DISPLAYED
  // ========================================

  async function copy(value, name, button) {
    const request = ++copyRequest;

    let ok = false;

    try {
      await navigator.clipboard.writeText(value);

      ok = true;
    } catch {
      if (request !== copyRequest) return;

      const previous = document.activeElement;

      const field = document.createElement("textarea");

      field.value = value;

      field.readOnly = true;

      field.style.cssText = "position:fixed;left:0;top:0;opacity:0";

      document.body.append(field);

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

    if (request !== copyRequest) return;

    $("border-manual").hidden = ok;

    $("border-status").textContent = ok
      ? `Copied: ${name}`
      : "Clipboard unavailable. Copy the selected text manually.";

    if (!ok) {
      const field = $("border-manual-value");

      field.value = value;

      field.focus();

      field.select();

      return;
    }

    clearTimeout(timers.get(button));

    const label = button.querySelector(".name") || button;

    label.textContent = "Copied!";

    button.classList.add("border-copied");

    timers.set(
      button,
      setTimeout(() => {
        label.textContent = button.dataset.label;

        button.classList.remove("border-copied");
      }, 1400),
    );
  }

  // ========================================
  // SYMBOL COLLECTIONS
  // ========================================

  for (const [id, records] of Object.entries(groups)) {
    const container = $(id);

    const panel = container.closest("[data-border-panel]");

    const category = panel.querySelector(".card-header").textContent;

    const items = [];

    for (const [value, name, legacyId] of records) {
      const button = document.createElement("button");

      button.type = "button";

      button.className = "alphabet-key";

      if (legacyId) button.id = legacyId;

      button.dataset.unicode = value;

      button.dataset.label = name;

      const code = codePoints(value);

      button.title = `${name} (${code})`;

      button.setAttribute("aria-label", `Copy ${name}`);

      const letter = document.createElement("span");

      letter.className = "letter";

      letter.textContent = value;

      letter.setAttribute("aria-hidden", "true");

      const caption = document.createElement("span");

      caption.className = "name";

      caption.textContent = name;

      button.append(letter, caption);

      if (Array.from(value).length === 1) {
        const codeLabel = document.createElement("span");

        codeLabel.className = "border-code";

        codeLabel.textContent = code;

        button.append(codeLabel);
      }

      button.addEventListener("click", () => copy(value, name, button));

      container.append(button);

      items.push({
        button,

        letter,

        value,

        supported: true,

        text: `${name} ${category} ${code} ${value}`.toLowerCase(),
      });
    }

    panels.push({ panel, items });
  }

  // ========================================
  // SEARCH AND COUNTS
  // ========================================

  function filter() {
    const terms = $("border-search")
      .value.toLowerCase()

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
          item.supported && terms.every((t) => item.text.includes(t));

        item.button.hidden = !visible;

        if (visible) matches++;
      }

      panel.hidden = matches === 0;

      shown += matches;
    }

    $("border-count").textContent =
      `${shown} of ${total} available symbols and dividers`;

    $("border-no-results").hidden = shown !== 0;
  }

  $("border-search").addEventListener("input", filter);

  $("border-clear").addEventListener("click", () => {
    $("border-search").value = "";

    filter();

    $("border-search").focus();
  });

  // ========================================
  // CUSTOM BORDER AND DIVIDER BUILDER
  // ========================================

  const lines = {
    light: "─",

    heavy: "━",

    double: "═",

    dash: "┄",

    dots: "·",
  };

  const centres = {
    floral: " ❦ ",

    stars: " ✦ ✧ ✦ ",

    diamond: " ◈ ",
  };

  // Top-left, top-right, bottom-left,
  // bottom-right, horizontal, vertical.

  const frames = {
    "box-light": "┌┐└┘─│",

    "box-heavy": "┏┓┗┛━┃",

    "box-double": "╔╗╚╝═║",

    "box-round": "╭╮╰╯─│",
  };

  const copyButton = $("border-copy");

  copyButton.dataset.label = copyButton.textContent;

  function updateBuilder() {
    const style = $("border-style").value;

    const frame = frames[style];

    const width = $("border-width").valueAsNumber;

    const height = $("border-height").valueAsNumber;

    const preview = $("border-preview");

    $("border-height-wrap").hidden = !frame;

    generated = "";

    let error = "";

    if (!Number.isInteger(width) || width < 8 || width > 80) {
      error = "Enter a whole-number width from 8 to 80.";
    } else if (
      frame &&
      (!Number.isInteger(height) || height < 1 || height > 15)
    ) {
      error = "Enter 1 to 15 interior rows.";
    } else if (frame) {
      const [tl, tr, bl, br, h, v] = frame;

      generated = [
        tl + h.repeat(width - 2) + tr,

        ...Array(height).fill(v + " ".repeat(width - 2) + v),

        bl + h.repeat(width - 2) + br,
      ].join("\n");
    } else if (centres[style]) {
      const centre = centres[style];

      const remaining = width - centre.length;

      const left = Math.floor(remaining / 2);

      generated = "─".repeat(left) + centre + "─".repeat(remaining - left);
    } else if (lines[style]) {
      generated = lines[style].repeat(width);
    }

    if (generated && !glyphSupport(generated, preview)) {
      error =
        "A character in this style may be unavailable in your browser. Choose another style.";

      generated = "";
    }

    preview.textContent = generated;

    $("border-builder-error").textContent = error;

    copyButton.disabled = !generated;
  }

  $("border-style").addEventListener("change", updateBuilder);

  $("border-width").addEventListener("input", updateBuilder);

  $("border-height").addEventListener("input", updateBuilder);

  copyButton.addEventListener("click", () => {
    if (generated) {
      copy(generated, "Custom border or divider", copyButton);
    }
  });

  // ========================================
  // BEST-EFFORT MISSING GLYPH CHECK
  // ========================================

  // Check individual characters rather than
  // entire decorative sequences.

  function checkGlyphs() {
    const canvas = document.createElement("canvas");

    canvas.width = 120;

    canvas.height = 100;

    const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
    });

    if (!ctx) return;

    const fonts = new Map();

    function pixels(c) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.fillText(c, 30, 50);

      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    }

    try {
      const supports = (value, element) => {
        const family = getComputedStyle(element).fontFamily;

        ctx.font = `400 32px ${family}`;

        ctx.textBaseline = "middle";

        ctx.fillStyle = "#000";

        if (!fonts.has(family)) {
          fonts.set(family, {
            missing: ["\u0378", "\u0380", "\u{10FFFF}", "\uFFFD"].map(pixels),

            cache: new Map(),
          });
        }

        const { missing, cache } = fonts.get(family);

        return Array.from(value).every((c) => {
          if (/\s/u.test(c)) return true;

          if (!cache.has(c)) {
            const data = pixels(c);

            const blank = !data.some((v, i) => i % 4 === 3 && v !== 0);

            const tofu = missing.some((sample) =>
              data.every((v, i) => v === sample[i]),
            );

            cache.set(c, !blank && !tofu);
          }

          return cache.get(c);
        });
      };

      let hidden = 0;

      for (const { items } of panels) {
        for (const item of items) {
          item.supported = supports(item.value, item.letter);

          if (!item.supported) hidden++;
        }
      }

      glyphSupport = supports;

      $("border-font-note").hidden = hidden === 0;

      $("border-font-note").textContent =
        `${hidden} entries hidden because a usable glyph could not be detected.`;

      filter();

      updateBuilder();
    } catch {
      // Canvas may be restricted by privacy settings.
      // Retain normal font fallbacks.
    }
  }

  // ========================================
  // INITIALISE
  // ========================================

  filter();

  updateBuilder();

  requestAnimationFrame(() => {
    if (document.fonts) {
      document.fonts.ready

        .then(checkGlyphs)

        .catch(() => {});
    } else {
      checkGlyphs();
    }
  });
});
