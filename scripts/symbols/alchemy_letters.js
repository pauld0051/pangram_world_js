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

  // Unicode 18.0 character repertoire. Names are adapted for readability.
  // Each code point is the single source for display, copying and search.

  const block = (start, names) =>
    names.map((name, i) => [0x1f700 + start + i, name]);

  const groups = {
    // ========================================
    // BASE ELEMENTS
    // ========================================

    "base-elements-container": block(0x00, [
      "Quintessence",
      "Air",
      "Fire",
      "Earth",
      "Water",
    ]),

    // ========================================
    // PLANETARY METALS
    // ========================================

    "planetary-metals-container": [
      [0x2609, "Gold (Sol)"],
      [0x1f71a, "Gold (alchemical form)"],
      [0x263d, "Silver (Luna)"],
      [0x263e, "Silver (alternate crescent)"],
      [0x1f71b, "Silver (alchemical form)"],
      [0x2642, "Iron (Mars)"],
      [0x2640, "Copper (Venus)"],
      [0x263f, "Mercury (Mercurius)"],
      [0x2643, "Tin (Jupiter)"],
      [0x2644, "Lead (Saturn)"],
    ],

    // ========================================
    // ALCHEMICAL SUBSTANCES
    // ========================================

    "alchemical-substances-container": [
      ...block(0x05, [
        "Aqua fortis",
        "Aqua regia",
        "Aqua regia (2)",
        "Aqua vitae",
        "Aqua vitae (2)",
        "Vinegar",
        "Vinegar (2)",
        "Vinegar (3)",
        "Sulphur",
        "Philosopher's sulphur",
        "Black sulphur",
        "Mercury sublimate",
        "Mercury sublimate (2)",
        "Mercury sublimate (3)",
        "Cinnabar",
        "Salt",
        "Nitre",
        "Vitriol",
        "Vitriol (2)",
        "Rock salt",
        "Rock salt (2)",
      ]),

      ...block(0x1c, [
        "Iron ore",
        "Iron ore (2)",
        "Crocus of iron",
        "Regulus of iron",
        "Copper ore",
        "Iron-copper ore",
        "Sublimate of copper",
        "Crocus of copper",
        "Crocus of copper (2)",
        "Copper antimoniate",
        "Salt of copper antimoniate",
        "Sublimate of salt of copper",
        "Verdigris",
        "Tin ore",
        "Lead ore",
        "Antimony ore",
        "Sublimate of antimony",
        "Salt of antimony",
        "Sublimate of salt of antimony",
        "Vinegar of antimony",
        "Regulus of antimony",
        "Regulus of antimony (2)",
        "Regulus",
        "Regulus (2)",
        "Regulus (3)",
        "Regulus (4)",
        "Alkali",
        "Alkali (2)",
        "Marcasite",
        "Sal-ammoniac",
        "Arsenic",
        "Realgar",
        "Realgar (2)",
        "Auripigment",
        "Bismuth ore",
        "Tartar",
        "Tartar (2)",
        "Quicklime",
        "Borax",
        "Borax (2)",
        "Borax (3)",
        "Alum",
        "Oil",
        "Spirit",
        "Tincture",
        "Gum",
        "Wax",
        "Powder",
        "Calx",
        "Tutty",
      ]),

      ...block(0x53, [
        "Lodestone",
        "Soap",
        "Urine",
        "Horse dung",
        "Ashes",
        "Pot ashes",
        "Brick",
        "Powdered brick",
        "Amalgam",
      ]),

      // Unicode 18.0 additions

      [0x1ced2, "Oil inverted"],
      [0x1ced4, "Salt of tartar"],
    ],

    // ========================================
    // ALCHEMICAL PROCESSES
    // ========================================

    "alchemical-processes-container": block(0x5c, [
      "Stratum super stratum",
      "Stratum super stratum (2)",
      "Sublimation",
      "Precipitate",
      "Distil",
      "Dissolve",
      "Dissolve (2)",
      "Purify",
      "Putrefaction",
    ]),

    // ========================================
    // ALCHEMICAL INSTRUMENTS
    // ========================================

    "alchemical-instruments-container": block(0x65, [
      "Crucible",
      "Crucible (2)",
      "Crucible (3)",
      "Crucible (4)",
      "Crucible (5)",
      "Alembic",
      "Bath of Mary",
      "Bath of vapours",
      "Retort",
    ]),

    // ========================================
    // MISCELLANEOUS SYMBOLS
    // ========================================

    "miscellaneous-symbols-container": [
      ...block(0x4e, [
        "Caput mortuum",
        "Sceptre of Jove",
        "Caduceus",
        "Trident",
        "Starred trident",
      ]),

      ...block(0x6e, [
        "Hour",
        "Night",
        "Day-night",
        "Month",
        "Half dram",
        "Half ounce",
      ]),

      // Unicode 18.0 addition

      [0x1ced3, "Moon-Jupiter"],
    ],
  };

  const status = $("alchemy-status");
  const search = $("alchemy-search");
  const manual = $("alchemy-manual");
  const manualValue = $("alchemy-manual-value");

  const panels = [];
  const timers = new WeakMap();

  let request = 0;

  // ========================================
  // CLIPBOARD FALLBACK
  // ========================================

  function fallbackCopy(value) {
    const field = document.createElement("textarea");

    field.value = value;
    field.readOnly = true;

    field.style.cssText = "position:fixed;left:0;top:0;opacity:0;";

    const focused = document.activeElement;

    document.body.append(field);

    field.select();

    let success = false;

    try {
      success = document.execCommand("copy");
    } catch {
      success = false;
    } finally {
      field.remove();

      focused?.focus({ preventScroll: true });
    }

    return success;
  }

  // ========================================
  // COPY SYMBOL
  // ========================================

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

    if (success) {
      manual.hidden = true;

      status.textContent = `Copied: ${name} (${value})`;

      caption.textContent = "Copied!";

      button.classList.add("alchemy-copied");
    } else {
      status.textContent =
        "Clipboard unavailable. Copy the selected character manually.";

      manual.hidden = false;

      manualValue.value = value;

      manualValue.focus();
      manualValue.select();
    }

    timers.set(
      button,
      setTimeout(() => {
        caption.textContent = name;

        button.classList.remove("alchemy-copied");
      }, 1400),
    );
  }

  // ========================================
  // CREATE SYMBOL BUTTONS
  // ========================================

  for (const [id, symbols] of Object.entries(groups)) {
    const container = $(id);
    const items = [];

    for (const [point, name] of symbols) {
      const value = String.fromCodePoint(point);

      const code = "U+" + point.toString(16).toUpperCase().padStart(4, "0");

      const button = document.createElement("button");

      button.type = "button";

      button.className = "alphabet-key";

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

      codeLabel.className = "alchemy-code";

      codeLabel.textContent = code;

      button.append(letter, caption, codeLabel);

      button.addEventListener("click", () =>
        copy(value, name, button, caption),
      );

      container.append(button);

      // Allow alternative spellings in searches.

      const aliases = name
        .toLowerCase()
        .replaceAll("sulphur", "sulfur")
        .replaceAll("distil", "distill")
        .replaceAll("aqua fortis", "aquafortis");

      items.push({
        button,

        text: `${name} ${aliases} ${code} ${value}`.toLowerCase(),
      });
    }

    panels.push({
      panel: container.closest("[data-alchemy-panel]"),

      items,
    });
  }

  const total = panels.reduce((sum, p) => sum + p.items.length, 0);

  // ========================================
  // SYMBOL SEARCH
  // ========================================

  function filter() {
    const terms = search.value
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    let shown = 0;

    for (const { panel, items } of panels) {
      let matches = 0;

      for (const { button, text } of items) {
        const visible = terms.every((term) => text.includes(term));

        button.hidden = !visible;

        if (visible) matches++;
      }

      panel.hidden = matches === 0;

      shown += matches;
    }

    $("alchemy-count").textContent = `${shown} of ${total} symbols`;

    $("alchemy-no-results").hidden = shown !== 0;
  }

  search.addEventListener("input", filter);

  $("alchemy-clear").addEventListener("click", () => {
    search.value = "";

    filter();

    search.focus();
  });

  filter();
});
