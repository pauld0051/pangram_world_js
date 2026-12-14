/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const page = $("periodicPage");

  const tiles = [...page.querySelectorAll(".pt-tile")];

  const elements = new Map(tiles.map((b) => [b.dataset.z, b]));

  const sup = Object.fromEntries(
    [..."0123456789+-"].map((c, i) => [c, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻"][i]]),
  );

  const sub = Object.fromEntries(
    [..."0123456789"].map((c, i) => [c, [..."₀₁₂₃₄₅₆₇₈₉"][i]]),
  );

  const script = (value, map) =>
    [...String(value)].map((c) => map[c] ?? c).join("");

  const normalise = (value) => value.trim().replace(/−/g, "-");

  let selected = elements.get("6");

  let feedbackTimer;

  let copySequence = 0;

  // ========================================
  // COPY AND EXPORT FEEDBACK
  // ========================================

  function feedback(text) {
    const box = $("ptFeedback");

    clearTimeout(feedbackTimer);

    box.hidden = false;

    box.textContent = text;

    feedbackTimer = setTimeout(() => {
      box.hidden = true;
    }, 4000);
  }

  // ========================================
  // TEXT CLIPBOARD, WITH MANUAL FALLBACK
  // ========================================

  async function copyText(text) {
    if (!text) return;

    const sequence = ++copySequence;

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (sequence !== copySequence) return;

      const previous = document.activeElement;

      const temp = document.createElement("textarea");

      temp.value = text;

      temp.readOnly = true;

      temp.style.cssText = "position:fixed;top:0;left:0;opacity:0;";

      document.body.append(temp);

      temp.select();

      let copied = false;

      try {
        copied = document.execCommand("copy");
      } catch {
        // Manual fallback below.
      } finally {
        temp.remove();

        previous?.focus();
      }

      if (!copied) {
        $("ptManual").hidden = false;

        $("ptManualText").value = text;

        $("ptManualText").focus();

        $("ptManualText").select();

        feedback("Clipboard unavailable. Use the manual copy box.");

        return;
      }
    }

    if (sequence !== copySequence) return;

    $("ptManual").hidden = true;

    feedback("Copied to clipboard.");
  }

  // ========================================
  // FILTERS AND TABLE / COMPACT LIST
  // ========================================

  function filter() {
    const q = $("ptSearch").value.trim().toLowerCase();

    const family = $("ptFamily").value;

    let count = 0;

    for (const tile of tiles) {
      const e = tile.dataset;

      const aliases = {
        Al: "aluminum",

        Cs: "cesium",

        S: "sulphur",
      };

      const match =
        !q ||
        (/^\d+$/.test(q)
          ? Number(q) === Number(e.z)
          : `${e.name} ${e.symbol} ${aliases[e.symbol] || ""}`
              .toLowerCase()
              .includes(q));

      tile.hidden = !(match && (!family || e.family === family));

      if (!tile.hidden) count++;
    }

    // Hide detached row headings and placeholders
    // when no elements from that family are visible.

    const visibleFamilies = new Set(
      tiles

        .filter((tile) => !tile.hidden)

        .map((tile) => tile.dataset.family),
    );

    page
      .querySelectorAll("[data-series]")

      .forEach((element) => {
        element.hidden = !visibleFamilies.has(element.dataset.series);
      });

    $("ptCount").textContent = `${count} of 118 elements`;

    $("ptEmpty").hidden = count !== 0;
  }

  function layout() {
    $("ptGrid").classList.toggle(
      "pt-list",

      $("ptLayout").value === "list",
    );
  }

  // ========================================
  // SELECTED ELEMENT AND DETAILS
  // ========================================

  function tileBackground(e) {
    return $("ptTileStyle").value === "plain" ? "#ffffff" : e.color;
  }

  function updateTile() {
    const e = selected.dataset;

    $("ptPreview").style.setProperty(
      "--tile",

      tileBackground(e),
    );
  }

  // ========================================
  // DEFAULT ISOTOPE SELECTION
  // Based on representative natural abundance.
  // CIAAW isotopic compositions (2024).
  // Pb-208 uses NIST reference composition.
  // ========================================

  const mostAbundant = Object.freeze({
    H: 1,
    He: 4,
    Li: 7,
    B: 11,
    C: 12,
    N: 14,
    O: 16,
    Ne: 20,
    Mg: 24,
    Si: 28,
    S: 32,
    Cl: 35,
    Ar: 40,
    K: 39,
    Ca: 40,
    Ti: 48,
    V: 51,
    Cr: 52,
    Fe: 56,
    Ni: 58,
    Cu: 63,
    Zn: 64,
    Ga: 69,
    Ge: 74,
    Se: 80,
    Br: 79,
    Kr: 84,
    Rb: 85,
    Sr: 88,
    Zr: 90,
    Mo: 98,
    Ru: 102,
    Pd: 106,
    Ag: 107,
    Cd: 114,
    In: 115,
    Sn: 120,
    Sb: 121,
    Te: 130,
    Xe: 132,
    Ba: 138,
    La: 139,
    Ce: 140,
    Nd: 142,
    Sm: 152,
    Eu: 153,
    Gd: 158,
    Dy: 164,
    Er: 166,
    Yb: 174,
    Lu: 175,
    Hf: 180,
    Ta: 181,
    W: 184,
    Re: 187,
    Os: 192,
    Ir: 193,
    Pt: 195,
    Hg: 202,
    Tl: 205,
    Pb: 208,
    Th: 232,
    U: 238,
  });

  function defaultMassNumber(e) {
    const natural = (e.natural || "").split(",").filter(Boolean);

    const preferred = String(mostAbundant[e.symbol] ?? "");

    // Select the most abundant natural isotope.

    if (natural.includes(preferred)) {
      return preferred;
    }

    // Elements with only one listed natural isotope.

    if (natural.length === 1) {
      return natural[0];
    }

    // Elements without characteristic natural
    // isotopic abundances use a reference isotope.

    const reference = (e.reference || "").split(",").filter(Boolean);

    return reference[0] || "";
  }

  function selectElement(tile) {
    if (!tile) return;

    const changed = selected !== tile;

    selected.setAttribute("aria-pressed", "false");

    selected = tile;

    selected.setAttribute("aria-pressed", "true");

    const e = tile.dataset;

    $("ptElementSelect").value = e.z;

    $("ptSelectedHeading").textContent = `Selected element: ${e.name}`;

    $("ptPreviewZ").textContent = e.z;

    $("ptPreviewSymbol").textContent = e.symbol;

    $("ptPreviewName").textContent = e.name;

    $("ptPreviewWeight").textContent = e.weight;

    $("ptZ").textContent = e.z;

    $("ptWeight").textContent = e.weight === "—" ? "Not assigned" : e.weight;

    $("ptWeightCopy").disabled = e.weight === "—";

    $("ptGroup").textContent = `${e.period} / ${e.group || "Detached row"}`;

    $("ptCategory").textContent = e.category;

    if (changed || !$("ptIsotopeChoices").dataset.z) {
      $("ptMass").value = defaultMassNumber(e);

      $("ptCharge").value = "0";
    }
    updateTile();

    notation();
  }

  // ========================================
  // ISOTOPE SUGGESTIONS
  // ========================================

  function renderIsotopes() {
    const container = $("ptIsotopeChoices");

    const e = selected.dataset;

    const Z = Number(e.z);

    // Rebuild the buttons only when
    // a different element is selected.

    if (container.dataset.z !== e.z) {
      container.replaceChildren();

      const groups = [
        {
          masses: e.natural,
          label: "Natural isotope",
        },

        {
          masses: e.reference,
          label: "Radioactive reference",
        },

        {
          masses: e.examples,
          label: "Radioactive teaching example",
        },
      ];

      const suggestions = [];

      for (const group of groups) {
        if (!group.masses) continue;

        for (const mass of group.masses.split(",")) {
          const A = Number(mass);

          if (
            !Number.isInteger(A) ||
            A < Z ||
            suggestions.some((s) => s.A === A)
          )
            continue;

          suggestions.push({
            A,

            label: group.label,
          });
        }
      }

      // Natural abundance selections are
      // stored in HTML. Display in mass order.

      suggestions.sort((a, b) => a.A - b.A);

      for (const isotope of suggestions.slice(0, 6)) {
        const button = document.createElement("button");

        button.type = "button";

        button.className = "btn btn-outline-secondary";

        button.dataset.mass = String(isotope.A);

        button.setAttribute("aria-pressed", "false");

        button.setAttribute(
          "aria-label",

          `${e.name}-${isotope.A}, ` +
            `${isotope.label}, ` +
            `${Z} protons and ` +
            `${isotope.A - Z} neutrons`,
        );

        // Stacked scientific notation.

        const visual = document.createElement("span");

        visual.className = "pt-notation";

        visual.setAttribute("aria-hidden", "true");

        const numbers = document.createElement("span");

        numbers.className = "pt-left";

        const mass = document.createElement("span");

        mass.textContent = isotope.A;

        const atomic = document.createElement("span");

        atomic.textContent = Z;

        numbers.append(mass, atomic);

        const symbol = document.createElement("strong");

        symbol.textContent = e.symbol;

        visual.append(numbers, symbol);

        // Written isotope information.

        const name = document.createElement("span");

        name.className = "fw-semibold small";

        name.textContent = `${e.name}-${isotope.A}`;

        const neutrons = document.createElement("span");

        neutrons.className = "pt-isotope-note";

        neutrons.textContent = `${isotope.A - Z} neutrons`;

        const category = document.createElement("span");

        category.className = "pt-isotope-note";

        category.textContent = isotope.label;

        button.append(
          visual,

          name,

          neutrons,

          category,
        );

        // Selecting a known isotope updates
        // the existing notation generator.

        button.addEventListener("click", () => {
          $("ptMass").value = String(isotope.A);

          notation();
        });

        container.append(button);
      }

      if (!suggestions.length) {
        const text = document.createElement("p");

        text.textContent =
          "No isotope suggestions available. Enter a mass number manually below.";

        container.append(text);
      }

      container.dataset.z = e.z;
    }

    // Highlight the currently selected mass
    // number, including manually typed values.

    const currentMass = $("ptMass").value.trim();

    const validMass = /^\d+$/.test(currentMass);

    for (const button of container.querySelectorAll("[data-mass]")) {
      const active =
        validMass && Number(button.dataset.mass) === Number(currentMass);

      button.setAttribute(
        "aria-pressed",

        String(active),
      );
    }
  }

  // ========================================
  // ISOTOPE AND ION NOTATION
  // ========================================

  function notation() {
    renderIsotopes();

    const e = selected.dataset;

    const Z = Number(e.z);

    const mass = normalise($("ptMass").value);

    const charge = normalise($("ptCharge").value) || "0";

    let error = "";

    if (
      mass &&
      (!/^\d+$/.test(mass) || Number(mass) < Z || Number(mass) > 9999)
    ) {
      error = `Mass number must be a whole number from ${Z} to 9999.`;
    } else if (!/^[+-]?\d+$/.test(charge) || Math.abs(Number(charge)) > 999) {
      error = "Enter a whole-number charge, such as -2, 0 or +3.";
    } else if (Number(charge) > Z) {
      error = "Positive charge cannot exceed the number of protons.";
    }

    $("ptNotationError").textContent = error;

    $("ptCopyUnicode").disabled = !!error;

    $("ptCopyLatex").disabled = !!error;

    if (error) {
      for (const id of ["ptUnicode", "ptLatex"]) {
        $(id).value = "";
      }

      for (const id of [
        "ptMassVisual",
        "ptZVisual",
        "ptSymbolVisual",
        "ptChargeVisual",
        "ptNucleons",
      ]) {
        $(id).textContent = "";
      }

      return;
    }

    const A = mass ? String(Number(mass)) : "";

    const q = Number(charge);

    const qLabel =
      q === 0
        ? ""
        : `${Math.abs(q) === 1 ? "" : Math.abs(q)}${q > 0 ? "+" : "-"}`;

    $("ptMassVisual").textContent = A;

    $("ptZVisual").textContent = e.z;

    $("ptSymbolVisual").textContent = e.symbol;

    $("ptChargeVisual").textContent = qLabel.replace("-", "−");

    $("ptUnicode").value =
      script(A, sup) + script(e.z, sub) + e.symbol + script(qLabel, sup);

    $("ptLatex").value =
      `${A ? `{}^{${A}}` : "{}"}_{${e.z}}\\mathrm{${e.symbol}}${qLabel ? `^{${qLabel}}` : ""}`;

    $("ptNucleons").textContent =
      `${Z} protons · ${A ? Number(A) - Z + " neutrons" : "Neutrons: enter mass number"} · ${Z - q} electrons`;
  }

  // ========================================
  // FORMULA FORMATTER
  // Not a chemical formula validator.
  // ========================================

  function formula() {
    const text = $("ptFormula")
      .value.trim()

      .replace(/\s+/g, "");

    const valid =
      !text || (/^[A-Za-z0-9()[\]·.]+$/.test(text) && /[A-Za-z]/.test(text));

    $("ptFormulaError").textContent = valid
      ? ""
      : "Use letters, digits, parentheses, brackets and hydrate dots. Use the ion tool for charges.";

    $("ptFormulaOutput").value = valid
      ? text.replace(
          /([A-Za-z)\]])(\d+)/g,

          (_, a, b) => a + script(b, sub),
        )
      : "";

    $("ptCopyFormula").disabled = !$("ptFormulaOutput").value;
  }

  // ========================================
  // ELEMENT TILE: PNG AND SVG
  // ========================================

  function canvasFor(e, background) {
    const canvas = document.createElement("canvas");

    // Read and validate the selected export size.

    const requestedSize = Number($("ptPngSize").value);

    const size = [150, 300, 600, 1200].includes(requestedSize)
      ? requestedSize
      : 300;

    canvas.width = canvas.height = size;

    const ctx = canvas.getContext("2d");

    if (!ctx) throw Error("Canvas unavailable.");

    // Preserve the original 600-pixel design
    // while scaling to the requested dimensions.

    ctx.scale(size / 600, size / 600);

    // Background and border.

    ctx.fillStyle = background;

    ctx.fillRect(0, 0, 600, 600);

    ctx.strokeStyle = "#344054";

    ctx.lineWidth = 6;

    ctx.strokeRect(3, 3, 594, 594);

    // Text styling.

    ctx.fillStyle = "#192331";

    ctx.textBaseline = "middle";

    // Atomic number.

    ctx.textAlign = "left";

    ctx.font = "bold 48px Arial, sans-serif";

    ctx.fillText(e.z, 36, 64);

    // Chemical symbol.

    ctx.textAlign = "center";

    ctx.font = "bold 200px Arial, sans-serif";

    ctx.fillText(e.symbol, 300, 262, 510);

    // Element name.

    ctx.font = "bold 48px Arial, sans-serif";

    ctx.fillText(e.name, 300, 412, 530);

    // Standard atomic weight.

    ctx.font = "40px Arial, sans-serif";

    ctx.fillText(e.weight, 300, 493, 530);

    // Element family.

    ctx.font = "22px Arial, sans-serif";

    ctx.fillText(e.category, 300, 552, 530);

    return canvas;
  }

  function pngBlob(e, background) {
    return new Promise((resolve, reject) => {
      canvasFor(e, background).toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(Error("PNG creation failed.")),

        "image/png",
      );
    });
  }

  // ========================================
  // ESCAPE XML CONTENT
  // ========================================

  const xml = (s) =>
    String(s).replace(
      /[&<>"']/g,

      (c) =>
        ({
          "&": "&amp;",

          "<": "&lt;",

          ">": "&gt;",

          '"': "&quot;",

          "'": "&apos;",
        })[c],
    );

  // ========================================
  // CREATE SCALABLE SVG TILE
  // ========================================

  function svgFor(e, background) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><title>${xml(e.name)}</title><rect x="3" y="3" width="594" height="594" fill="${xml(background)}" stroke="#344054" stroke-width="6"/><g fill="#192331" font-family="Arial,sans-serif" dominant-baseline="middle"><text x="36" y="64" font-size="48" font-weight="bold">${xml(e.z)}</text><g text-anchor="middle"><text x="300" y="262" font-size="200" font-weight="bold">${xml(e.symbol)}</text><text x="300" y="412" font-size="48" font-weight="bold">${xml(e.name)}</text><text x="300" y="493" font-size="40">${xml(e.weight)}</text><text x="300" y="552" font-size="22">${xml(e.category)}</text></g></g></svg>`;
  }

  // ========================================
  // DOWNLOAD IMAGE
  // ========================================

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = filename;

    document.body.append(link);

    link.click();

    link.remove();

    setTimeout(
      () => URL.revokeObjectURL(url),

      30000,
    );
  }

  // ========================================
  // COPY PNG TO CLIPBOARD
  // ========================================

  async function copyPng() {
    const sequence = ++copySequence;

    const e = { ...selected.dataset };

    const background = tileBackground(e);

    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
        throw Error("Image clipboard unavailable.");
      }

      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": pngBlob(e, background),
        }),
      ]);

      if (sequence === copySequence) {
        feedback(`${e.name} PNG copied.`);
      }
    } catch {
      if (sequence !== copySequence) return;

      $("ptSelectedHeading").focus();

      feedback("Image copying unavailable. Use Download PNG or Download SVG.");
    }
  }

  // ========================================
  // EXPORT PNG OR SVG
  // ========================================

  async function exportTile(type) {
    const e = { ...selected.dataset };

    const background = tileBackground(e);

    try {
      const blob =
        type === "png"
          ? await pngBlob(e, background)
          : new Blob(
              [svgFor(e, background)],

              {
                type: "image/svg+xml;charset=utf-8",
              },
            );

      download(
        blob,

        `${e.z}-${e.symbol}-${e.name.toLowerCase()}.${type}`,
      );

      feedback(`${type.toUpperCase()} download requested.`);
    } catch {
      feedback("Image export failed. Try the other format.");
    }
  }

  // ========================================
  // EVENT CONNECTIONS
  // ========================================

  function initialise() {
    $("ptSearch").addEventListener("input", filter);

    $("ptFamily").addEventListener("change", filter);

    $("ptLayout").addEventListener("change", layout);

    // Reset search and family filters.

    $("ptReset").addEventListener("click", () => {
      $("ptSearch").value = "";

      $("ptFamily").value = "";

      filter();

      $("ptSearch").focus();
    });

    // Periodic table element buttons.

    $("ptGrid").addEventListener("click", (event) => {
      const tile = event.target.closest(".pt-tile");

      if (!tile) return;

      selectElement(tile);

      const action = $("ptAction").value;

      if (action === "symbol") {
        copyText(tile.dataset.symbol);
      } else if (action === "png") {
        copyPng();
      } else {
        $("ptSelectedHeading").focus();
      }
    });

    // Direct element selection.

    $("ptElementSelect").addEventListener("change", () =>
      selectElement(elements.get($("ptElementSelect").value)),
    );

    // Return to the selected table element.

    $("ptBack").addEventListener("click", () => {
      (selected.hidden ? $("ptSearch") : selected).focus();
    });

    // Tile appearance.

    $("ptTileStyle").addEventListener("change", updateTile);

    // Isotope and ion inputs.

    $("ptMass").addEventListener("input", notation);

    $("ptCharge").addEventListener("input", notation);

    // Chemical formula input.

    $("ptFormula").addEventListener("input", formula);

    // Copy notation.

    $("ptCopyUnicode").addEventListener("click", () =>
      copyText($("ptUnicode").value),
    );

    $("ptCopyLatex").addEventListener("click", () =>
      copyText($("ptLatex").value),
    );

    $("ptCopyFormula").addEventListener("click", () =>
      copyText($("ptFormulaOutput").value),
    );

    // Image exports.

    $("ptCopyPng").addEventListener("click", copyPng);

    $("ptDownloadPng").addEventListener("click", () => exportTile("png"));

    $("ptDownloadSvg").addEventListener("click", () => exportTile("svg"));

    // Manual clipboard fallback.

    $("ptCloseManual").addEventListener("click", () => {
      $("ptManual").hidden = true;

      $("ptSearch").focus();
    });

    // Quick-copy chemistry symbols
    // and selected-element information.

    page.addEventListener("click", (event) => {
      const quick = event.target.closest("[data-copy]");

      if (quick) {
        return copyText(quick.dataset.copy);
      }

      const button = event.target.closest("[data-selected-copy]");

      if (!button) return;

      const e = selected.dataset;

      const values = {
        ...e,

        latex: `\\mathrm{${e.symbol}}`,

        summary: `${e.name} (${e.symbol})\nAtomic number: ${e.z}\nStandard atomic weight: ${e.weight === "—" ? "Not assigned" : e.weight}\nPeriod: ${e.period}\nGroup: ${e.group || "Detached row"}\nFamily: ${e.category}`,
      };

      copyText(values[button.dataset.selectedCopy]);
    });

    // Use the compact layout by default
    // on smaller screens.

    if (matchMedia("(max-width: 700px)").matches) {
      $("ptLayout").value = "list";
    }

    layout();

    filter();

    selectElement(selected);

    formula();
  }

  // ========================================
  // INITIALISE AND REPORT STARTUP ERRORS
  // ========================================

  try {
    initialise();
  } catch (error) {
    $("ptStartup").textContent =
      `The interactive tools could not start: ${error.message}`;
  }

  // ========================================
  // ISOTOPE IMAGE EXPORTS
  // ========================================

  (function () {
    const preview = $("ptIsoExportPreview");
    const size = $("ptIsoExportSize");
    const bg = $("ptIsoExportBg");
    const info = $("ptIsoExportInfo");
    const corner = $("ptIsoExportCorner");
    const counts = $("ptIsoShowCounts");
    const note = $("ptIsoShowNote");

    const buttons = [
      $("ptIsoCopyPng"),
      $("ptIsoDownloadPng"),
      $("ptIsoDownloadSvg"),
    ];

    // ========================================
    // BACKGROUND AND TEXT COLOURS
    // ========================================

    const palette = {
      white: ["#ffffff", "#192331"],
      parchment: ["#f8f1df", "#2e2417"],
      slate: ["#243447", "#ffffff"],
      transparent: ["none", "#192331"],
    };

    const measure = document.createElement("canvas").getContext("2d");

    // ========================================
    // MEASURE TEXT WIDTH
    // Prevent overlapping isotope notation.
    // ========================================

    function textWidth(text, fontSize, bold = false) {
      measure.font = `${bold ? "bold " : ""}${fontSize}px Arial, sans-serif`;

      return measure.measureText(text).width;
    }

    // ========================================
    // BUILD ISOTOPE IMAGE
    // ========================================

    function buildImage() {
      if (
        $("ptNotationError").textContent.trim() ||
        !$("ptSymbolVisual").textContent.trim()
      ) {
        return null;
      }

      const e = selected.dataset;

      const A = $("ptMassVisual").textContent;
      const Z = e.z;
      const q = $("ptChargeVisual").textContent;

      const minimal = info.value === "minimal";

      const [fill, ink] = palette[bg.value] || [e.color, "#192331"];

      const lines = [];

      // ====================================
      // OPTIONAL TEACHING INFORMATION
      // ====================================

      if (!minimal) {
        lines.push([e.name + (A ? `-${A}` : ""), 28, true]);

        if (counts.checked) {
          lines.push([$("ptNucleons").textContent, 20, false]);
        }

        if (info.value === "detailed") {
          lines.push([e.category, 19, false]);

          if (e.weight !== "—") {
            lines.push([`Standard atomic weight: ${e.weight}`, 19, false]);
          }
        }

        if (note.checked) {
          const active = $("ptIsotopeChoices").querySelector(
            '[aria-pressed="true"]',
          );

          const label = active?.querySelectorAll(".pt-isotope-note");

          if (label?.length) {
            lines.push([label[label.length - 1].textContent, 18, false]);
          }
        }
      }

      // ====================================
      // DYNAMIC IMAGE DIMENSIONS
      // ====================================

      const left = Math.max(textWidth(A, 44), textWidth(Z, 44));

      const centre = textWidth(e.symbol, 112, true);

      const right = q ? textWidth(q, 44) + 8 : 0;

      const groupWidth = left + 8 + centre + right;

      const width = Math.ceil(
        Math.max(
          groupWidth + 40,

          ...lines.map(([s, f, b]) => textWidth(s, f, b) + 48),
        ),
      );

      const height = 152 + lines.reduce((n, [, f]) => n + f + 14, 0);

      const x = (width - groupWidth) / 2 + left;

      const rx = [0, 12, 24].includes(Number(corner.value))
        ? Number(corner.value)
        : 24;

      // ====================================
      // SVG TEXT GENERATOR
      // ====================================

      const text = (s, x, y, f, anchor, bold = false) =>
        `<text x="${x}"
               y="${y}"
               font-size="${f}"
               text-anchor="${anchor}"
               font-weight="${bold ? 700 : 400}">${xml(s)}</text>`;

      let y = 144;

      const details = lines
        .map(([s, f, b]) => {
          y += f + 10;

          return text(s, width / 2, y, f, "middle", b);
        })
        .join("");

      // Transparent images have no border.

      const border =
        fill === "none"
          ? ""
          : `<rect x="1"
                 y="1"
                 width="${width - 2}"
                 height="${height - 2}"
                 rx="${rx}"
                 fill="${xml(fill)}"
                 stroke="${ink}"
                 stroke-width="2"/>`;

      // ====================================
      // CORRECTLY STACKED NUCLEAR NOTATION
      // ====================================

      const svg = `
<svg xmlns="http://www.w3.org/2000/svg"
     width="${width}"
     height="${height}"
     viewBox="0 0 ${width} ${height}"
     role="img"
     aria-label="${xml(e.name + (A ? "-" + A : "") + (q ? " " + q : ""))}">

    ${border}

    <g fill="${ink}"
       font-family="Arial,sans-serif">

        ${A ? text(A, x, 60, 44, "end") : ""}

        ${text(Z, x, 126, 44, "end")}

        ${text(e.symbol, x + 8, 118, 112, "start", true)}

        ${q ? text(q, x + 8 + centre + 8, 60, 44, "start") : ""}

        ${details}

    </g>

</svg>`;

      // ====================================
      // VALIDATE EXPORT SIZE
      // ====================================

      const pngWidth = [400, 800, 1200, 1600].includes(Number(size.value))
        ? Number(size.value)
        : 800;

      // Preserve the selected isotope and
      // charge in the downloaded filename.

      const filename =
        `${e.name.toLowerCase()}-${A || "ion"}` +
        (q ? "-charge-" + q.replace("−", "minus").replace("+", "plus") : "");

      return {
        svg,
        width,
        height,
        pngWidth,
        filename,
      };
    }

    // ========================================
    // LIVE EXPORT PREVIEW
    // ========================================

    function render() {
      const image = buildImage();

      buttons.forEach((b) => (b.disabled = !image));

      counts.disabled = note.disabled = info.value === "minimal";

      if (!image) {
        preview.textContent =
          "Correct the isotope or ion notation before exporting.";
      } else {
        preview.innerHTML = image.svg;
      }
    }

    // ========================================
    // CONVERT SVG INTO PNG
    // ========================================

    async function makePng(image) {
      const url = URL.createObjectURL(
        new Blob([image.svg], {
          type: "image/svg+xml;charset=utf-8",
        }),
      );

      try {
        const img = new Image();

        await new Promise((resolve, reject) => {
          img.onload = resolve;

          img.onerror = reject;

          img.src = url;
        });

        const canvas = document.createElement("canvas");

        canvas.width = image.pngWidth;

        canvas.height = Math.max(
          1,

          Math.round((image.pngWidth * image.height) / image.width),
        );

        canvas
          .getContext("2d")
          .drawImage(img, 0, 0, canvas.width, canvas.height);

        return await new Promise((resolve, reject) => {
          canvas.toBlob(
            (blob) =>
              blob ? resolve(blob) : reject(Error("PNG creation failed.")),

            "image/png",
          );
        });
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    // ========================================
    // COPY ISOTOPE PNG
    // ========================================

    async function copyIsotope() {
      const image = buildImage();

      if (!image) return;

      const sequence = ++copySequence;

      try {
        if (
          !navigator.clipboard?.write ||
          typeof ClipboardItem === "undefined"
        ) {
          throw Error("Image clipboard unavailable.");
        }

        // Request clipboard access immediately,
        // while the user's click is still active.

        await navigator.clipboard.write([
          new ClipboardItem({
            "image/png": makePng(image),
          }),
        ]);

        if (sequence === copySequence) {
          feedback("Isotope PNG copied.");
        }
      } catch {
        if (sequence === copySequence) {
          feedback(
            "Image copying unavailable. Use Download PNG or Download SVG.",
          );
        }
      }
    }

    // ========================================
    // DOWNLOAD PNG OR SVG
    // ========================================

    async function exportIsotope(type) {
      const image = buildImage();

      if (!image) return;

      try {
        const blob =
          type === "png"
            ? await makePng(image)
            : new Blob([image.svg], {
                type: "image/svg+xml;charset=utf-8",
              });

        download(blob, `${image.filename}.${type}`);

        feedback(`${type.toUpperCase()} download requested.`);
      } catch {
        feedback("Isotope export failed. Try the other format.");
      }
    }

    // ========================================
    // ELEMENT AND ISOTOPE SELECTION EVENTS
    //
    // These run after the original selection
    // and notation handlers.
    // ========================================

    $("ptGrid").addEventListener("click", render);

    $("ptElementSelect").addEventListener("change", render);

    $("ptMass").addEventListener("input", render);

    $("ptCharge").addEventListener("input", render);

    $("ptIsotopeChoices").addEventListener("click", render);

    // Double-click a specific isotope
    // suggestion to copy its PNG.

    $("ptIsotopeChoices").addEventListener("dblclick", (event) => {
      if (event.target.closest("button[data-mass]")) {
        copyIsotope();
      }
    });

    // ========================================
    // EXPORT SETTINGS
    // ========================================

    [size, bg, info, corner, counts, note].forEach((el) => {
      el.addEventListener("change", render);
    });

    // ========================================
    // EXPORT BUTTONS
    // ========================================

    buttons[0].addEventListener("click", copyIsotope);

    buttons[1].addEventListener("click", () => exportIsotope("png"));

    buttons[2].addEventListener("click", () => exportIsotope("svg"));

    // ========================================
    // INITIALISE EXPORT PREVIEW
    // ========================================

    render();
  })();
})();
