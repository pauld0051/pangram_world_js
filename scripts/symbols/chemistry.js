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
  const groups = JSON.parse($("chem-data").textContent);
  const panels = [];
  const timers = new WeakMap();

  const sub = "₀₁₂₃₄₅₆₇₈₉";
  const sup = "⁰¹²³⁴⁵⁶⁷⁸⁹";

  const lower = (s) => s.replace(/\d/g, (d) => sub[Number(d)]);

  const upper = (s) => s.replace(/\d/g, (d) => sup[Number(d)]);

  const codes = (s) =>
    Array.from(
      s,
      (c) =>
        "U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"),
    ).join(" ");

  let copyRequest = 0;
  let generated = null;
  let supportsGlyphs = () => true;

  // ========================================
  // CLIPBOARD
  // ========================================

  async function copy(value, name, button, label = button) {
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

    if (request !== copyRequest) return;

    $("chem-manual").hidden = ok;

    $("chem-status").textContent = ok
      ? `Copied: ${name}`
      : "Clipboard unavailable. Copy the selected text manually.";

    if (!ok) {
      const field = $("chem-manual-value");

      field.value = value;
      field.focus();
      field.select();

      return;
    }

    clearTimeout(timers.get(button));

    label.textContent = "Copied!";

    button.classList.add("chem-copied");

    timers.set(
      button,
      setTimeout(() => {
        label.textContent = button.dataset.label;

        button.classList.remove("chem-copied");
      }, 1400),
    );
  }

  // ========================================
  // SEARCH NORMALISATION
  // ========================================

  function fold(s) {
    return s
      .normalize("NFKC")
      .toLowerCase()

      .replace(/−/g, "-")

      .replace(/sulph/g, "sulf")

      .replace(/aluminum/g, "aluminium")

      .replace(/cesium/g, "caesium")

      .replace(/vapor/g, "vapour");
  }

  // SO₄²⁻ is also searchable as SO4^2-
  // or SO42-.

  function asciiFormula(s) {
    return s
      .replace(
        /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g,

        (part) => "^" + part.normalize("NFKC").replace(/−/g, "-"),
      )
      .normalize("NFKC");
  }

  // ========================================
  // SYMBOL COLLECTIONS
  // ========================================

  for (const [id, records] of Object.entries(groups)) {
    const container = $(id);

    const panel = container.closest("[data-chem-panel]");

    const category = panel.querySelector(".card-header").textContent;

    const items = [];

    for (const [value, name, legacyId] of records) {
      const button = document.createElement("button");

      button.type = "button";

      button.className = "alphabet-key";

      if (legacyId) button.id = legacyId;

      button.dataset.unicode = value;

      button.dataset.label = name;

      const code = codes(value);

      button.title = `${name} (${value})`;

      button.setAttribute("aria-label", `Copy ${name}: ${value}`);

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

        codeLabel.className = "chem-code";

        codeLabel.textContent = code;

        button.append(codeLabel);
      }

      button.addEventListener("click", () =>
        copy(value, name, button, caption),
      );

      container.append(button);

      items.push({
        button,

        letter,

        value,

        supported: true,

        search: fold(
          `${name} ${category} ${value} ${asciiFormula(value)} ${code}`,
        ),
      });
    }

    panels.push({ panel, items });
  }

  // ========================================
  // SEARCH AND COUNTS
  // ========================================

  function filter() {
    const terms = fold($("chem-search").value)
      .trim()

      .split(/\s+/)

      .filter(Boolean);

    const shown = new Set();

    const total = new Set();

    for (const { panel, items } of panels) {
      let matches = 0;

      for (const item of items) {
        if (item.supported) total.add(item.value);

        const visible =
          item.supported && terms.every((t) => item.search.includes(t));

        item.button.hidden = !visible;

        if (visible) {
          shown.add(item.value);

          matches++;
        }
      }

      panel.hidden = matches === 0;
    }

    for (const row of document.querySelectorAll("#chem-page [data-chem-row]")) {
      row.hidden = !Array.from(row.querySelectorAll("[data-chem-panel]")).some(
        (panel) => !panel.hidden,
      );
    }

    $("chem-builder-row").hidden = terms.length > 0;

    $("chem-count").textContent =
      `${shown.size} of ${total.size} unique formulas and symbols`;

    $("chem-no-results").hidden = shown.size !== 0;
  }

  $("chem-search").addEventListener("input", filter);

  $("chem-clear").addEventListener("click", () => {
    $("chem-search").value = "";

    filter();

    $("chem-search").focus();
  });

  // ========================================
  // CUSTOM CHEMICAL FORMULA FORMATTER
  // ========================================

  const elements = new Set(
    (
      "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn " +
      "Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La " +
      "Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn " +
      "Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og"
    ).split(" "),
  );

  // Recognise element symbols, integer atom counts,
  // nested parentheses, square brackets and hydrates.
  //
  // This checks notation only, not whether a
  // compound actually exists.

  function formatFormula(text) {
    const input = text
      .trim()

      .replace(/\s+/g, "")

      .replace(/[·⋅]/g, ".");

    if (!input || input.length > 120) {
      throw Error("Enter a formula of 1–120 characters.");
    }

    const parts = input.split(".");

    if (parts.some((p) => !p)) {
      throw Error("Enter a formula on both sides of each hydrate dot.");
    }

    return parts
      .map((part, index) => {
        let pos = 0;
        let unicode = "";
        let latex = "";

        function readCount() {
          const digits = part.slice(pos).match(/^\d+/)?.[0] || "";

          if (digits && !/^[1-9]\d{0,5}$/.test(digits)) {
            throw Error(
              "Use positive atom counts and hydrate coefficients up to six digits.",
            );
          }

          pos += digits.length;

          return digits;
        }

        // Hydrate coefficients remain on the baseline.

        if (index > 0) {
          const coefficient = readCount();

          unicode += coefficient;

          latex += coefficient;
        }

        function group(end = "", depth = 0) {
          if (depth > 20) {
            throw Error("Too many nested groups.");
          }

          let units = 0;

          while (pos < part.length && part[pos] !== end) {
            const c = part[pos];

            if (c === "(" || c === "[") {
              pos++;

              unicode += c;

              latex += c;

              group(c === "(" ? ")" : "]", depth + 1);
            } else {
              const symbol = part.slice(pos).match(/^[A-Z][a-z]?/)?.[0];

              if (!symbol || !elements.has(symbol)) {
                throw Error(
                  "Use recognised element symbols with correct capitalisation and matching brackets.",
                );
              }

              pos += symbol.length;

              unicode += symbol;

              latex += symbol;
            }

            const count = readCount();

            if (count) {
              unicode += lower(count);

              latex += `_{${count}}`;
            }

            units++;
          }

          if (!units) {
            throw Error(
              "Each formula or bracketed group must contain at least one element.",
            );
          }

          if (end) {
            if (part[pos] !== end) {
              throw Error("Check that all brackets are closed correctly.");
            }

            pos++;

            unicode += end;

            latex += end;
          }
        }

        group();

        return { unicode, latex };
      })
      .reduce((a, b) => ({
        unicode: a.unicode + "·" + b.unicode,

        latex: a.latex + "\\cdot " + b.latex,
      }));
  }

  // ========================================
  // UPDATE CUSTOM FORMULA
  // ========================================

  function updateBuilder() {
    generated = null;

    let error = "";

    try {
      const formula = formatFormula($("chem-formula").value);

      const charge = $("chem-charge").value;

      const state = $("chem-state").value;

      let text = formula.unicode;

      let latex = `\\mathrm{${formula.latex}}`;

      if (charge !== "0") {
        const magnitude = charge.slice(1);

        const sign = charge[0];

        const number = magnitude === "1" ? "" : magnitude;

        text += upper(number) + (sign === "+" ? "⁺" : "⁻");

        latex += `^{${number}${sign}}`;
      }

      if (state) {
        text += `(${state})`;

        latex += `\\mathrm{(${state})}`;
      }

      if (!supportsGlyphs(text, $("chem-preview"))) {
        error =
          "A Unicode glyph could not be detected. Use the LaTeX output instead.";

        text = "";
      }

      generated = { text, latex };
    } catch (e) {
      error = e.message;
    }

    $("chem-preview").textContent = generated?.text || "";

    $("chem-latex").textContent = generated?.latex || "";

    $("chem-builder-error").textContent = error;

    $("chem-copy-formula").disabled = !generated?.text;

    $("chem-copy-latex").disabled = !generated;
  }

  $("chem-formula").addEventListener("input", updateBuilder);

  $("chem-charge").addEventListener("change", updateBuilder);

  $("chem-state").addEventListener("change", updateBuilder);

  for (const [id, key] of [
    ["chem-copy-formula", "text"],

    ["chem-copy-latex", "latex"],
  ]) {
    const button = $(id);

    button.dataset.label = button.textContent;

    button.addEventListener("click", () => {
      if (generated) {
        copy(generated[key], button.dataset.label, button);
      }
    });
  }

  // ========================================
  // BEST-EFFORT MISSING GLYPH CHECK
  // ========================================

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

      ctx.fillText(c, 24, 50);

      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    }

    try {
      function supports(value, el) {
        const family = getComputedStyle(el).fontFamily;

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
      }

      const hidden = new Set();

      for (const { items } of panels) {
        for (const item of items) {
          item.supported = supports(item.value, item.letter);

          if (!item.supported) {
            hidden.add(item.value);
          }
        }
      }

      supportsGlyphs = supports;

      $("chem-font-note").hidden = !hidden.size;

      $("chem-font-note").textContent =
        `${hidden.size} entries hidden because a usable glyph could not be detected.`;

      filter();

      updateBuilder();
    } catch {
      // Canvas access may be restricted by
      // browser privacy settings.
      // Retain the normal font fallbacks.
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
