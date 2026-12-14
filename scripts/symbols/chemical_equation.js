/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

// Pangram-World: chemical formula and equation editor.
// ES module; exact integer atom counts and rational balancing.

const SYMBOLS = new Set(
  "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og".split(
    " ",
  ),
);

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻";
const DIGITS = "0123456789+-";

const LIMIT = 1000000000n;

const fail = (message) => {
  throw new Error(message);
};

const token = (text, kind = "base") => ({
  text,
  kind,
});

const mapDigits = (s, alphabet) =>
  [...s].map((c) => alphabet[DIGITS.indexOf(c)] ?? c).join("");

const bounded = (n) => {
  if (n > LIMIT || n < 1n) {
    fail("Counts and coefficients must be between 1 and 1,000,000,000.");
  }

  return n;
};

const addAtoms = (target, source, factor = 1n) => {
  for (const [e, n] of source) {
    target.set(e, bounded((target.get(e) || 0n) + n * factor));
  }
};

// ========================================
// NORMALISE INPUT
// Support pasted Unicode notation.
// ========================================

function normalise(s) {
  return s
    .trim()

    .replace(/[₀-₉]/g, (c) => String(SUB.indexOf(c)))

    .replace(
      /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g,
      (s) => "^" + [...s].map((c) => DIGITS[SUP.indexOf(c)]).join(""),
    )

    .replace(/−/g, "-")

    .replace(/\u00b7|⋅/g, ".");
}

// ========================================
// SEPARATE CHEMICAL SPECIES
// Distinguish + separators from charges.
// ========================================

function splitSide(s) {
  const parts = [];

  let buf = "";

  for (const ch of s) {
    if (ch === "+" && !/\^\d*\s*$/.test(buf)) {
      if (!buf.trim()) {
        fail("Missing formula near +. Use Fe^3+ or Na^+ for ions.");
      }

      parts.push(buf.trim());

      buf = "";
    } else {
      buf += ch;
    }
  }

  if (!buf.trim()) {
    fail("A formula is missing. Use ^+ or ^- for an ionic charge.");
  }

  parts.push(buf.trim());

  return parts;
}

// ========================================
// RECURSIVE CHEMICAL FORMULA PARSER
// Supports nested parentheses and brackets.
// ========================================

function parseGroup(s) {
  let i = 0;

  function number() {
    const m = s.slice(i).match(/^\d+/);

    if (!m) return [1n, ""];

    i += m[0].length;

    if (m[0].startsWith("0") || m[0].length > 10) {
      fail("Subscripts must be positive integers without leading zeros.");
    }

    return [bounded(BigInt(m[0])), m[0]];
  }

  function group(end = "", depth = 0) {
    if (depth > 12) {
      fail("Too many nested brackets.");
    }

    const atoms = new Map();

    const tokens = [];

    while (i < s.length && s[i] !== end) {
      const ch = s[i];

      if (ch === "(" || ch === "[") {
        i++;

        const close = ch === "(" ? ")" : "]";

        const inner = group(close, depth + 1);

        if (s[i] !== close) {
          fail("Unmatched bracket in " + s);
        }

        i++;

        const [n, digits] = number();

        addAtoms(atoms, inner.atoms, n);

        tokens.push(token(ch), ...inner.tokens, token(close));

        if (digits) {
          tokens.push(token(digits, "sub"));
        }
      } else {
        const m = s.slice(i).match(/^[A-Z][a-z]?/);

        if (!m || !SYMBOLS.has(m[0])) {
          fail(
            "Unknown element or invalid formula near " +
              s.slice(i, i + 18) +
              ". Check capitalisation and brackets.",
          );
        }

        i += m[0].length;

        const [n, digits] = number();

        addAtoms(atoms, new Map([[m[0], n]]));

        tokens.push(token(m[0]));

        if (digits) {
          tokens.push(token(digits, "sub"));
        }
      }
    }

    if (!atoms.size) {
      fail("Empty formula or bracket group.");
    }

    return { atoms, tokens };
  }

  return group();
}

// ========================================
// PARSE A CHEMICAL SPECIES
// Coefficients, states, charges and hydrates.
// ========================================

function species(raw) {
  let s = raw.replace(/\s+/g, "");

  let coefficient = 1n;

  const c = s.match(/^\d+/);

  if (c) {
    if (c[0].startsWith("0") || c[0].length > 10) {
      fail("Use positive whole-number coefficients.");
    }

    coefficient = bounded(BigInt(c[0]));

    s = s.slice(c[0].length);
  }

  const body = s;

  // State symbols.

  const state = s.match(/\((aq|s|l|g)\)$/);

  if (state) {
    s = s.slice(0, -state[0].length);
  }

  // Ionic charges.

  const ion = s.match(/\^(\d*)([+-])$/);

  let charge = 0n;

  let chargeLabel = "";

  if (ion) {
    if (ion[1].length > 3 || (ion[1] && ion[1].startsWith("0"))) {
      fail("Use ionic charges from 1 to 999.");
    }

    const magnitude = BigInt(ion[1] || "1");

    charge = magnitude * (ion[2] === "+" ? 1n : -1n);

    chargeLabel = (magnitude === 1n ? "" : String(magnitude)) + ion[2];

    s = s.slice(0, -ion[0].length);
  }

  const atoms = new Map();

  const tokens = [];

  // Electrons in ionic half-equations.

  if (s === "e") {
    if (charge !== -1n || state) {
      fail("An electron must be written e^- without a state symbol.");
    }

    tokens.push(token("e"));
  } else {
    // Hydrates and compound groups.

    const parts = s.split(".");

    for (let j = 0; j < parts.length; j++) {
      let part = parts[j];

      let multiplier = 1n;

      if (j) {
        tokens.push(token("·"));

        const m = part.match(/^\d+/);

        if (m) {
          if (m[0].startsWith("0") || m[0].length > 10) {
            fail("Invalid hydrate multiplier.");
          }

          multiplier = bounded(BigInt(m[0]));

          tokens.push(token(m[0]));

          part = part.slice(m[0].length);
        }
      }

      const g = parseGroup(part);

      addAtoms(atoms, g.atoms, multiplier);

      tokens.push(...g.tokens);
    }
  }

  if (chargeLabel) {
    tokens.push(token(chargeLabel, "sup"));
  }

  if (state) {
    tokens.push(token(state[0]));
  }

  return {
    body,
    coefficient,
    atoms,
    charge,
    tokens,
  };
}

// ========================================
// PARSE COMPLETE EQUATION
// ========================================


export function parseEquation(input) {
  if (input.length > 500) {
    fail("Use at most 500 characters.");
  }

  const s = normalise(input);

  if (!s) {
    fail("Enter a chemical formula or equation.");
  }

  const parts = s.split(/(<=>|<->|⇌|↔|->|=>|→|=)/);

  if (parts.length !== 1 && parts.length !== 3) {
    fail("Use only one reaction arrow.");
  }

  const left = parts[0].trim() ? splitSide(parts[0]).map(species) : [];

  const right =
    parts.length === 3 && parts[2].trim()
      ? splitSide(parts[2]).map(species)
      : [];

  if (!left.length && !right.length) {
    fail("Enter at least one chemical species.");
  }

  if (left.length + right.length > 24) {
    fail("Use at most 24 chemical species.");
  }

  const arrow =
    parts.length === 1 ? "" : /^(<=>|<->|⇌|↔)$/.test(parts[1]) ? "⇌" : "→";

  return { left, right, arrow };
}

// ========================================
// ATOM AND CHARGE CONSERVATION
// ========================================

const allSpecies = (eq) => [...eq.left, ...eq.right];

const elementNames = (eq) =>
  [...new Set(allSpecies(eq).flatMap((s) => [...s.atoms.keys()]))].sort();

const hasCharge = (eq) => allSpecies(eq).some((s) => s.charge !== 0n);

const amount = (s, e) => (e === "Charge" ? s.charge : s.atoms.get(e) || 0n);

export function conservation(eq) {
  const rows = elementNames(eq);

  if (hasCharge(eq)) {
    rows.push("Charge");
  }

  const sum = (side, e) =>
    side.reduce(
      (n, s) => n + amount(s, e) * s.coefficient,

      0n,
    );

  return rows.map((e) => ({
    name: e,

    left: sum(eq.left, e),

    right: sum(eq.right, e),
  }));
}

// ========================================
// EXACT RATIONAL ARITHMETIC
// No floating-point rounding in balancing.
// ========================================

const abs = (n) => (n < 0n ? -n : n);

function gcd(a, b) {
  a = abs(a);

  b = abs(b);

  while (b) {
    [a, b] = [b, a % b];
  }

  return a;
}

function frac(n, d = 1n) {
  if (!d) {
    fail("Invalid matrix division.");
  }

  if (d < 0n) {
    n = -n;

    d = -d;
  }

  const g = gcd(n, d);

  return [n / g, d / g];
}

const mul = (a, b) => frac(a[0] * b[0], a[1] * b[1]);

const div = (a, b) => frac(a[0] * b[1], a[1] * b[0]);

const subtract = (a, b) => frac(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);

// ========================================
// AUTOMATIC EQUATION BALANCING
// Exact Gaussian elimination.
// ========================================

export function balanceEquation(eq) {
  if (!eq.left.length || !eq.right.length) {
    fail("Enter reactants and products before balancing.");
  }

  const species = allSpecies(eq);

  const n = species.length;

  const rows = elementNames(eq);

  if (hasCharge(eq)) {
    rows.push("Charge");
  }

  // Reactants are positive;
  // products are negative.

  const M = rows.map((e) =>
    species.map((s, i) => frac(amount(s, e) * (i < eq.left.length ? 1n : -1n))),
  );

  const pivots = [];

  let r = 0;

  // Reduced row-echelon form.

  for (let c = 0; c < n && r < M.length; c++) {
    const p = M.findIndex((row, i) => i >= r && row[c][0] !== 0n);

    if (p < 0) continue;

    [M[r], M[p]] = [M[p], M[r]];

    const pivot = M[r][c];

    M[r] = M[r].map((v) => div(v, pivot));

    for (let i = 0; i < M.length; i++) {
      if (i !== r && M[i][c][0] !== 0n) {
        const factor = M[i][c];

        M[i] = M[i].map((v, j) => subtract(v, mul(factor, M[r][j])));
      }
    }

    pivots.push(c);

    r++;
  }

  const free = Array.from(
    { length: n },

    (_, i) => i,
  ).filter((i) => !pivots.includes(i));

  // Impossible or ambiguous reactions.

  if (!free.length) {
    fail("No non-zero balance exists. Check the reactants and products.");
  }

  if (free.length !== 1) {
    fail(
      "More than one independent solution exists. Specify a narrower reaction or balance manually.",
    );
  }

  const x = Array.from(
    { length: n },

    () => frac(0n),
  );

  x[free[0]] = frac(1n);

  pivots.forEach((c, i) => {
    x[c] = frac(
      -M[i][free[0]][0],

      M[i][free[0]][1],
    );
  });

  if (x.some((v) => v[0] <= 0n)) {
    fail("No balance with all positive coefficients exists for these species.");
  }

  // Convert rational solutions into
  // the smallest positive integers.

  const lcm = x.reduce(
    (a, v) => (a / gcd(a, v[1])) * v[1],

    1n,
  );

  const integers = x.map((v) => v[0] * (lcm / v[1]));

  const common = integers.reduce(gcd);

  return integers.map((v) => bounded(v / common));
}

// ========================================
// FORMATTED EQUATION TOKENS
// ========================================

function equationTokens(eq) {
  const side = (list) =>
    list.flatMap((s, i) => [
      ...(i ? [token(" + ", "operator")] : []),

      ...(s.coefficient !== 1n ? [token(String(s.coefficient))] : []),

      ...s.tokens,
    ]);

  return [
    ...side(eq.left),

    ...(eq.arrow
      ? [token(" " + eq.arrow + " ", "operator"), ...side(eq.right)]
      : []),
  ];
}

// ========================================
// UNICODE EXPORT
// ========================================

export function unicodeText(eq) {
  return equationTokens(eq)
    .map((t) =>
      t.kind === "sub"
        ? mapDigits(t.text, SUB)
        : t.kind === "sup"
          ? mapDigits(t.text, SUP)
          : t.text,
    )
    .join("");
}

// ========================================
// LATEX EXPORT
// ========================================

export function latexText(eq) {
  return equationTokens(eq)
    .map((t) => {
      if (t.kind === "sub") {
        return `_{${t.text}}`;
      }

      if (t.kind === "sup") {
        return `^{${t.text}}`;
      }

      if (t.kind === "operator") {
        return t.text.includes("→")
          ? " \\rightarrow "
          : t.text.includes("⇌")
            ? " \\rightleftharpoons "
            : " + ";
      }

      return t.text === "·" ? "\\cdot " : `\\mathrm{${t.text}}`;
    })
    .join("");
}

// ========================================
// REBUILD BALANCED INPUT
// Preserve formulas and state symbols.
// ========================================

export function balancedInput(eq, coefficients) {
  let i = 0;

  const side = (list) =>
    list
      .map((s) => {
        const c = coefficients[i++];

        return (c === 1n ? "" : String(c)) + s.body;
      })
      .join(" + ");

  return (
    side(eq.left) +
    (eq.right.length ? " " + eq.arrow + " " + side(eq.right) : "")
  );
}

// ========================================
// BROWSER INTERFACE
// ========================================

function initialise() {
  const $ = (id) => document.getElementById(id);

  const input = $("ceInput");

  const status = $("ceStatus");

  const preview = $("cePreview");

  const controls = [
    "ceQuickCopyPng",
    "ceCopyUnicode",
    "ceCopyLatex",
    "ceCopyPng",
    "cePng",
    "ceSvg",
    "ceCopySvg",
  ].map($);

  const measure = document.createElement("canvas").getContext("2d");

  let eq = null;

  let image = null;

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
  // STATUS AND COPY FEEDBACK
  // ========================================

  function message(text, kind = "neutral") {
    status.textContent = text;

    status.dataset.kind = kind;
  }

  const quickFeedback = document.createElement("p");

  quickFeedback.className = "small fw-semibold mb-2";
  quickFeedback.hidden = true;

  quickFeedback.setAttribute("aria-hidden", "true");

  $("ceQuickCopyPng").parentElement.after(quickFeedback);

  function feedback(s) {
    $("ceFeedback").textContent = s;

    quickFeedback.textContent = s;
    quickFeedback.hidden = !s;
  }

  // ========================================
  // GENERATE SVG IMAGE
  // Real subscript and superscript positioning.
  // ========================================

  function renderImage() {
    const raw = input.value.trim().replace(/\s+/g, " ");

    if (!raw) return;

    const bg = $("ceBackground").value;

    const ink = $("ceInk").value;

    const fill =
      bg === "transparent"
        ? "none"
        : bg === "custom"
          ? $("ceCustom").value
          : bg === "dark"
            ? "#243447"
            : "#ffffff";

    let x = 18;

    const tokens = eq ? equationTokens(eq) : [token(raw)];

    let lastSub = null;

    const markup = tokens
      .map((t) => {
        const f = t.kind === "sub" || t.kind === "sup" ? 26 : 40;

        const y = t.kind === "sub" ? 65 : t.kind === "sup" ? 32 : 53;

        measure.font = `${f}px Arial, sans-serif`;

        const w = measure.measureText(t.text).width;

        // Stack a charge above the preceding
        // subscript when both are present.

        const start = t.kind === "sup" && lastSub !== null ? lastSub : x;

        const text = `<text x="${start}" y="${y}" font-size="${f}" xml:space="preserve">${xml(t.text)}</text>`;

        lastSub = t.kind === "sub" ? start : null;

        x = Math.max(x, start + w);

        return text;
      })
      .join("");

    const width = Math.ceil(x + 18);

    const height = 84;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${xml(eq ? unicodeText(eq) : raw)}"><rect width="100%" height="100%" fill="${fill}"/><g fill="${ink}" font-family="Arial,sans-serif">${markup}</g></svg>`;

    const size = [300, 600, 1200, 2400].includes(Number($("ceSize").value))
      ? Number($("ceSize").value)
      : 600;

    const pngHeight = Math.max(
      1,

      Math.round((size * height) / width),
    );

    image = {
      svg,
      width,
      height,
      size,
      pngHeight,
    };

    preview.innerHTML = svg;

    preview.dataset.transparent = String(bg === "transparent");

    $("ceDimensions").textContent =
      `PNG: ${size} × ${pngHeight} px · SVG: scalable`;
  }

  // ========================================
  // LIVE EDITOR AND CONSERVATION TABLE
  // ========================================

  function update() {
    eq = null;

    image = null;

    feedback("");

    $("ceManual").hidden = true;

    $("ceUnicode").value = $("ceLatex").value = "";

    $("ceRows").replaceChildren();

    $("ceTable").hidden = true;

    $("ceBalance").disabled = true;

    controls.forEach((b) => (b.disabled = true));

    preview.textContent = "Your formatted notation appears here.";

    $("ceDimensions").textContent = "";

    input.removeAttribute("aria-invalid");

    if (!input.value.trim()) {
      message("Enter a formula or equation.");

      return;
    }

    try {
      eq = parseEquation(input.value);

      $("ceUnicode").value = unicodeText(eq);

      $("ceLatex").value = latexText(eq);

      renderImage();

      controls.forEach((b) => (b.disabled = false));

      // Formula only: no balancing required.

      if (!eq.left.length || !eq.right.length) {
        message(
          eq.arrow
            ? "Incomplete equation. You can still copy or export the notation."
            : "Formula formatted. Add reactants and products to check balance.",
        );

        return;
      }

      $("ceBalance").disabled = false;

      $("ceTable").hidden = false;

      const rows = conservation(eq);

      let ok = true;

      for (const row of rows) {
        const equal = row.left === row.right;

        ok &&= equal;

        const tr = document.createElement("tr");

        for (const text of [
          row.name,

          String(row.left),

          String(row.right),

          equal ? "Balanced" : "Not balanced",
        ]) {
          const td = document.createElement("td");

          td.textContent = text;

          tr.append(td);
        }

        $("ceRows").append(tr);
      }

      message(
        ok
          ? "Balanced: all atoms and net charge are conserved."
          : "Not balanced. Compare the counts below or select Balance equation.",

        ok ? "success" : "warning",
      );
    } catch (e) {
      eq = null;
      image = null;

      input.setAttribute("aria-invalid", "true");

      // Clear invalid calculated results.

      $("ceUnicode").value = "";
      $("ceLatex").value = "";

      $("ceRows").replaceChildren();
      $("ceTable").hidden = true;
      $("ceBalance").disabled = true;

      controls.forEach((b) => (b.disabled = true));

      // Preserve the original text for image exports.

      try {
        renderImage();

        ["ceQuickCopyPng", "ceCopyPng", "cePng", "ceSvg", "ceCopySvg"].forEach(
          (id) => {
            $(id).disabled = !image;
          },
        );

        message(
          e.message +
            " Showing original text; image copying is still available.",
          "error",
        );
      } catch {
        image = null;

        preview.textContent = "Unable to generate an image.";

        $("ceDimensions").textContent = "";

        message(e.message, "error");
      }
    }
  }

  // ========================================
  // APPLY AUTOMATIC BALANCING
  // Independently verify the result.
  // ========================================

  function balance() {
    if (!eq) return;

    try {
      const coefficients = balanceEquation(eq);

      const next = balancedInput(eq, coefficients);

      const checked = parseEquation(next);

      if (conservation(checked).some((r) => r.left !== r.right)) {
        fail("Internal verification failed.");
      }

      input.value = next;

      update();
    } catch (e) {
      message(e.message, "error");
    }
  }

  // ========================================
  // COPY TEXT
  // Manual fallback if clipboard is unavailable.
  // ========================================

  async function copyText(text) {
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);

      feedback("Copied to clipboard.");

      $("ceManual").hidden = true;
    } catch {
      $("ceManual").hidden = false;

      $("ceManualText").value = text;

      $("ceManualText").focus();

      $("ceManualText").select();

      feedback("Clipboard unavailable. Copy the selected text manually.");
    }
  }

  // ========================================
  // DOWNLOAD FILE
  // ========================================

  function save(blob, name) {
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;

    a.download = name;

    document.body.append(a);

    a.click();

    a.remove();

    setTimeout(
      () => URL.revokeObjectURL(url),

      30000,
    );
  }

  // ========================================
  // CONVERT SVG INTO PNG
  // ========================================

  async function png(current) {
    const url = URL.createObjectURL(
      new Blob(
        [current.svg],

        {
          type: "image/svg+xml;charset=utf-8",
        },
      ),
    );

    try {
      const img = new Image();

      await new Promise((resolve, reject) => {
        img.onload = resolve;

        img.onerror = reject;

        img.src = url;
      });

      const canvas = document.createElement("canvas");

      canvas.width = current.size;

      canvas.height = current.pngHeight;

      canvas.getContext("2d").drawImage(
        img,

        0,

        0,

        canvas.width,

        canvas.height,
      );

      return await new Promise((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(Error("PNG failed"))),

          "image/png",
        ),
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // ========================================
  // PNG CLIPBOARD, PNG AND SVG DOWNLOADS
  // ========================================

  async function exportImage(kind) {
    if (!image) return;

    const current = image;

    try {
      if (kind === "copy") {
        if (
          !navigator.clipboard?.write ||
          typeof ClipboardItem === "undefined"
        ) {
          fail("Image clipboard unavailable.");
        }

        await navigator.clipboard.write([
          new ClipboardItem({
            "image/png": png(current),
          }),
        ]);

        feedback("PNG copied.");
      } else {
        const blob =
          kind === "png"
            ? await png(current)
            : new Blob(
                [current.svg],

                {
                  type: "image/svg+xml;charset=utf-8",
                },
              );

        save(blob, "chemical-equation." + kind);

        feedback(kind.toUpperCase() + " download requested.");
      }
    } catch {
      feedback("Image export unavailable. Try Download PNG or Download SVG.");
    }
  }

  // ========================================
  // INPUT AND BUTTON EVENTS
  // ========================================

  input.addEventListener("input", update);

  $("ceBalance").addEventListener("click", balance);

  $("ceClear").addEventListener("click", () => {
    input.value = "";

    update();

    input.focus();
  });

  // Load example formulas and reactions.

  document.querySelectorAll("[data-ce-example]").forEach((b) => {
    b.addEventListener("click", () => {
      input.value = b.dataset.ceExample;

      update();
    });
  });

  // ========================================
  // BACKGROUND AND COLOUR SETTINGS
  // ========================================

  $("ceBackground").addEventListener("change", () => {
    $("ceInk").value =
      $("ceBackground").value === "dark" ? "#ffffff" : "#192331";

    renderImage();
  });

  // Automatically activate the custom background
  // when the colour picker is opened or changed.

  function applyCustomBackground() {
    $("ceBackground").value = "custom";

    renderImage();
  }

  $("ceCustom").addEventListener("click", applyCustomBackground);

  $("ceCustom").addEventListener("input", applyCustomBackground);

  $("ceCustom").addEventListener("change", applyCustomBackground);

  // Text colour and image resolution.

  ["ceInk", "ceSize"].forEach((id) => {
    $(id).addEventListener("input", renderImage);

    $(id).addEventListener("change", renderImage);
  });

  // Copy Unicode notation.

  $("ceCopyUnicode").addEventListener(
    "click",

    () => copyText($("ceUnicode").value),
  );

  // Copy raw LaTeX.

  $("ceCopyLatex").addEventListener(
    "click",

    () => copyText($("ceLatex").value),
  );

  // Copy raw SVG.

  $("ceCopySvg").addEventListener(
    "click",

    () => copyText(image?.svg),
  );

  // Image clipboard and downloads.

  $("ceCopyPng").addEventListener("click", () => exportImage("copy"));

  $("ceQuickCopyPng").addEventListener("click", () => exportImage("copy"));

  $("cePng").addEventListener("click", () => exportImage("png"));

  $("ceSvg").addEventListener("click", () => exportImage("svg"));

  // ========================================
  // INITIALISE EDITOR
  // ========================================

  $("ceCustom").disabled = false;

  update();
}

if (typeof document !== "undefined") {
  initialise();
}
