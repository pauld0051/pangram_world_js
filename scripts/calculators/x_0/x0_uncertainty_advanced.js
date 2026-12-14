/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { formatPlainNumber } from "../../utils/sig_fig_util.js";

// ========================================
// NUMERICAL INPUT AND FORMATTING
// ========================================

const constants = {
  pi: Math.PI,
  e: Math.E,
};

const functions = {
  sqrt: 0.5,
  cbrt: 1 / 3,
};

const own = (obj, key) => Object.hasOwn(obj, key);

const supers = (s) =>
  String(s).replace(
    /[0-9+-]/g,
    (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻"["0123456789+-".indexOf(c)],
  );

const scientific = (s) =>
  String(s).replace(/e([+-]?\d+)$/i, (_, p) => " × 10" + supers(Number(p)));

const fmt = (x) => scientific(formatPlainNumber(x));

export function number(text) {
  const s = String(text).trim().replace(/−/g, "-").replace(/,/g, ".");

  const x = Number(s);

  if (
    !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s) ||
    !Number.isFinite(x) ||
    (x === 0 && /[1-9]/.test(s.split(/e/i)[0])) ||
    (x !== 0 && (Math.abs(x) < 1e-40 || Math.abs(x) > 1e40))
  )
    throw Error(
      "Enter a valid number (decimal point or comma; magnitude 1e-40 to 1e40, or zero).",
    );

  return x;
}

// ========================================
// SAFE EXPRESSION PARSER
// No eval or executable user input.
// ========================================

export function parse(source) {
  const s = String(source)
    .trim()
    .replace(/−/g, "-")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/π/g, "pi")
    .replace(/,/g, ".")
    .replace(
      /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g,
      (t) =>
        "^(" +
        [...t].map((c) => "0123456789+-"["⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻".indexOf(c)]).join("") +
        ")",
    );

  if (s.length > 300) throw Error("Use an equation of at most 300 characters.");

  const parts = s.split("=");

  const name = parts.length === 2 ? parts[0].trim() : "y";

  if (parts.length > 2 || !/^[A-Za-z][A-Za-z0-9_]*$/.test(name))
    throw Error(
      "Enter an expression, or a single result name followed by = and an expression.",
    );

  const rhs = parts.at(-1);

  const tokens = [];

  const pattern =
    /\s+|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[A-Za-z][A-Za-z0-9_]*|[+*/^()-]/giy;

  while (pattern.lastIndex < rhs.length) {
    const start = pattern.lastIndex;

    const m = pattern.exec(rhs);

    if (!m) throw Error(`Unrecognised character at position ${start + 1}.`);

    if (m[0].trim()) tokens.push(m[0]);
  }

  let i = 0;

  const variables = new Set();

  const take = (t) => (tokens[i] === t ? (++i, true) : false);

  const requireToken = (t) => {
    if (!take(t)) throw Error(`Expected '${t}'.`);
  };

  // Numbers, variables, constants and brackets.

  function primary() {
    if (take("(")) {
      const a = sum();

      requireToken(")");

      return {
        type: "group",
        a,
      };
    }

    const t = tokens[i++];

    if (!t) throw Error("Finish the equation first.");

    if (/^[\d.]/.test(t))
      return {
        type: "number",
        value: number(t),
        text: t,
      };

    if (/^[A-Za-z]/.test(t)) {
      if (own(functions, t)) {
        requireToken("(");

        const a = sum();

        requireToken(")");

        return { type: t, a };
      }

      if (own(constants, t))
        return {
          type: "constant",
          value: constants[t],
          text: t,
        };

      variables.add(t);

      return {
        type: "variable",
        text: t,
      };
    }

    throw Error(`Unexpected token '${t}'.`);
  }

  // Powers have higher precedence than
  // unary positive and negative signs.

  function power() {
    const a = primary();

    return take("^") ? { type: "^", a, b: unary() } : a;
  }

  function unary() {
    if (take("+")) return { type: "+u", a: unary() };

    if (take("-")) return { type: "-u", a: unary() };

    return power();
  }

  // Multiplication and division.

  function product() {
    let a = unary();

    while (["*", "/"].includes(tokens[i])) {
      const type = tokens[i++];

      a = { type, a, b: unary() };
    }

    return a;
  }

  // Addition and subtraction.

  function sum() {
    let a = product();

    while (["+", "-"].includes(tokens[i])) {
      const type = tokens[i++];

      a = { type, a, b: product() };
    }

    return a;
  }

  const tree = sum();

  if (i !== tokens.length)
    throw Error("Use * for multiplication, e.g. 2*a or m*v^2. Check brackets.");

  if (variables.size > 12) throw Error("Use at most 12 different variables.");

  return {
    tree,
    name,
    variables: [...variables],
  };
}

// ========================================
// LATEX EQUATION RENDERING
// Render the parsed mathematical tree.
// ========================================

const symbol = (s) => `\\mathrm{${s.replace(/_/g, "\\_")}}`;

function latex(t) {
  const a = () => latex(t.a);
  const b = () => latex(t.b);

  switch (t.type) {
    case "number":
      return /e/i.test(t.text)
        ? `\\left(${t.text.replace(
            /e([+-]?\d+)$/i,
            (_, p) => `\\times 10^{${Number(p)}}`,
          )}\\right)`
        : t.text;

    case "constant":
      return t.text === "pi" ? "\\pi" : "e";

    case "variable":
      return symbol(t.text);

    case "group":
      return `\\left(${a()}\\right)`;

    case "+u":
      return `+${a()}`;

    case "-u":
      return `-${a()}`;

    case "sqrt":
      return `\\sqrt{${a()}}`;

    case "cbrt":
      return `\\sqrt[3]{${a()}}`;

    case "/":
      return `\\frac{${a()}}{${b()}}`;

    case "^":
      return `{${a()}}^{${b()}}`;

    case "*":
      return `${a()}\\times ${b()}`;

    default:
      return `${a()} ${t.type} ${b()}`;
  }
}

export function equationLatex(parsed) {
  return `${symbol(parsed.name)}=${latex(parsed.tree)}`;
}

// ========================================
// MEASUREMENTS
// Convert uncertainties to absolute form.
// ========================================

export function measurement(value, uncertainty, kind) {
  const x = number(value);

  const u = kind === "exact" ? 0 : number(uncertainty);

  if (u < 0) throw Error("Uncertainty cannot be negative.");

  if (["pct", "frac"].includes(kind) && x === 0)
    throw Error("Relative uncertainty is undefined at zero.");

  return {
    x,
    u:
      kind === "pct"
        ? (Math.abs(x) * u) / 100
        : kind === "frac"
          ? Math.abs(x) * u
          : u,
  };
}

// ========================================
// AUTOMATIC DIFFERENTIATION
//
// One derivative per distinct variable.
// Repeated variables retain their identity.
//
// Intervals provide conservative domain
// checks, not reported uncertainties.
// ========================================

export function evaluate(parsed, measurements) {
  const names = parsed.variables;

  const n = names.length;

  const zeros = () => Array(n).fill(0);

  function pack(x, g, lo = x, hi = x, hasVariable = false) {
    if (![x, lo, hi, ...g].every(Number.isFinite))
      throw Error(
        "Result or derivative outside the supported numerical range.",
      );

    return {
      x,
      g,
      lo,
      hi,
      hasVariable,
    };
  }

  // ====================================
  // POWERS AND ROOTS
  // ====================================

  function power(a, p, cubeRoot = false) {
    if (!Number.isFinite(p) || Math.abs(p) > 12)
      throw Error("Use exact powers from −12 to 12.");

    if (p === 0) {
      if (a.lo <= 0 && a.hi >= 0)
        throw Error("Zero to the power zero is undefined.");

      return pack(1, zeros(), 1, 1, a.hasVariable);
    }

    if (!cubeRoot && !Number.isInteger(p) && a.lo < 0)
      throw Error(
        "A fractional power may have a negative base in the input interval.",
      );

    if (p < 0 && a.lo <= 0 && a.hi >= 0)
      throw Error(
        "A negative power may have a zero base in the input interval.",
      );

    const fn = cubeRoot ? Math.cbrt : (x) => x ** p;

    const x = fn(a.x);

    if (a.x === 0 && p < 1 && a.hasVariable)
      throw Error("The derivative at zero is not finite for this root.");

    const derivative = a.hasVariable
      ? cubeRoot
        ? 1 / (3 * x * x)
        : p * a.x ** (p - 1)
      : 0;

    const bounds = [fn(a.lo), fn(a.hi)];

    if (p > 0 && a.lo <= 0 && a.hi >= 0) bounds.push(0);

    return pack(
      x,
      a.g.map((g) => (g === 0 ? 0 : g * derivative)),
      Math.min(...bounds),
      Math.max(...bounds),
      a.hasVariable,
    );
  }

  // ====================================
  // EVALUATE EXPRESSION TREE
  // ====================================

  function visit(t) {
    if (["number", "constant"].includes(t.type)) return pack(t.value, zeros());

    // Measured variable.

    if (t.type === "variable") {
      const m = measurements[t.text];

      if (
        !own(measurements, t.text) ||
        !m ||
        !Number.isFinite(m.x) ||
        !Number.isFinite(m.u) ||
        m.u < 0
      )
        throw Error(`Enter valid measurements for ${t.text}.`);

      const g = zeros();

      g[names.indexOf(t.text)] = 1;

      return pack(m.x, g, m.x - m.u, m.x + m.u, true);
    }

    const a = visit(t.a);

    if (["group", "+u"].includes(t.type)) return a;

    if (t.type === "-u")
      return pack(
        -a.x,
        a.g.map((g) => -g),
        -a.hi,
        -a.lo,
        a.hasVariable,
      );

    if (own(functions, t.type))
      return power(a, functions[t.type], t.type === "cbrt");

    const b = visit(t.b);

    const hv = a.hasVariable || b.hasVariable;

    // Exact powers.

    if (t.type === "^") {
      if (b.hasVariable)
        throw Error(
          "Exponents must be exact numerical expressions, e.g. 2 or (1/3).",
        );

      return power(a, b.x);
    }

    // Addition rule.

    if (t.type === "+")
      return pack(
        a.x + b.x,
        a.g.map((g, i) => g + b.g[i]),
        a.lo + b.lo,
        a.hi + b.hi,
        hv,
      );

    // Subtraction rule.

    if (t.type === "-")
      return pack(
        a.x - b.x,
        a.g.map((g, i) => g - b.g[i]),
        a.lo - b.hi,
        a.hi - b.lo,
        hv,
      );

    // Product rule.

    if (t.type === "*") {
      const bounds = [a.lo * b.lo, a.lo * b.hi, a.hi * b.lo, a.hi * b.hi];

      return pack(
        a.x * b.x,
        a.g.map((g, i) => g * b.x + a.x * b.g[i]),
        Math.min(...bounds),
        Math.max(...bounds),
        hv,
      );
    }

    // Quotient rule.

    if (b.lo <= 0 && b.hi >= 0)
      throw Error(
        "A denominator may include zero in its uncertainty interval. Check inputs or simplify the expression.",
      );

    const x = a.x / b.x;

    const bounds = [a.lo / b.lo, a.lo / b.hi, a.hi / b.lo, a.hi / b.hi];

    return pack(
      x,
      a.g.map((g, i) => (g - x * b.g[i]) / b.x),
      Math.min(...bounds),
      Math.max(...bounds),
      hv,
    );
  }

  // ====================================
  // TOTAL PROPAGATED UNCERTAINTY
  // ====================================

  const r = visit(parsed.tree);

  const terms = names.map((name, i) => ({
    name,

    derivative: r.g[i],

    u: measurements[name].u,

    contribution: Math.abs(r.g[i]) * measurements[name].u,
  }));

  const u = terms.reduce((s, t) => s + t.contribution, 0);

  if (
    ![r.x, u].every(
      (v) =>
        Number.isFinite(v) &&
        (v === 0 || (Math.abs(v) >= 1e-100 && Math.abs(v) <= 1e100)),
    )
  )
    throw Error("Result outside the supported numerical range.");

  const warnings = [];

  if (
    names.some(
      (k) =>
        measurements[k].u > 0 &&
        measurements[k].u >= 0.1 * Math.abs(measurements[k].x),
    )
  )
    warnings.push(
      "Large relative input uncertainty (or a zero central input): first-order propagation may be inaccurate.",
    );

  if (terms.some((t) => t.u > 0 && t.derivative === 0))
    warnings.push(
      "A zero first-order contribution may indicate cancellation or a stationary point. Higher-order uncertainty is not included.",
    );

  if (r.x !== 0 && u / Math.abs(r.x) < 1e-12 && u > 0)
    warnings.push(
      "Uncertainty is below the reliable reporting precision; the display is unrounded.",
    );

  return {
    x: r.x,
    u,
    terms,
    fractional: r.x === 0 ? null : u / Math.abs(r.x),
    warnings,
  };
}

// ========================================
// REPORTING AND ROUNDING
// Round absolute uncertainty first.
// Match the central value's decimal place.
// ========================================

export function report(r, sf, kind = "abs", unit = "") {
  const exp = (x) => Number(Math.abs(x).toExponential().split("e")[1]);

  const rounded = (x, d) => Number(Number(x.toPrecision(14)).toPrecision(d));

  const relative = r.fractional;

  const suffix = unit.trim() ? " " + unit.trim() : "";

  // Percentage or fractional result.

  if (kind !== "abs") {
    if (relative === null)
      return "Relative uncertainty undefined (central value is zero).";

    const v = relative * (kind === "pct" ? 100 : 1);

    return `± ${sf ? scientific(v.toPrecision(sf)) : fmt(v)}${
      kind === "pct" ? "%" : " (fractional)"
    }`;
  }

  // Unrounded or exact result.

  if (!sf || r.u === 0 || (r.x !== 0 && r.u / Math.abs(r.x) < 1e-12))
    return `${fmt(r.x)} ± ${fmt(r.u)}${suffix}`;

  // Round absolute uncertainty.

  const u = rounded(r.u, sf);

  const p = exp(u) - sf + 1;

  const step = 10 ** p;

  // Round central value to the same place.

  const x =
    Math.sign(r.x) *
    Math.round(Number((Math.abs(r.x) / step).toPrecision(15))) *
    step;

  const e = exp(Math.max(Math.abs(x), u));

  const common = p > 0 || p < -8 || e >= 9 ? e : 0;

  const places = Math.max(0, common - p);

  const scale = 10 ** common;

  const pair = `${(x / scale).toFixed(places)} ± ${(u / scale).toFixed(places)}`;

  return (common ? `(${pair}) × 10${supers(common)}` : pair) + suffix;
}

// ========================================
// WEBSITE INTERFACE
// ========================================

function initialise() {
  const $ = (id) => document.getElementById(id);

  const equation = $("advEquation");

  const rows = $("advVariables");

  const fields = new Map();

  const saved = new Map();

  let parsed = null;

  let copied = "";

  let rawLatex = "";

  function text(id, s) {
    $(id).textContent = s;
  }

  // ====================================
  // RETAIN MEASUREMENTS WHILE EDITING
  // ====================================

  function snapshot() {
    for (const [k, f] of fields)
      saved.set(k, {
        value: f.value.value,

        u: f.u.value,

        kind: f.kind.value,
      });
  }

  // ====================================
  // CREATE VARIABLE INPUT ROWS
  // ====================================

  function addRow(name) {
    const row = document.createElement("fieldset");

    row.className = "border rounded p-3 mb-2";

    const legend = document.createElement("legend");

    legend.className = "h6 float-none w-auto px-2 mb-0";

    legend.textContent = name;

    row.append(legend);

    const grid = document.createElement("div");

    grid.className = "row g-2";

    row.append(grid);

    function make(key, label, select = false) {
      const col = document.createElement("div");

      col.className = "col-12 col-sm-4";

      const l = document.createElement("label");

      const f = document.createElement(select ? "select" : "input");

      f.id = `adv-${key}-${name}`;

      l.htmlFor = f.id;

      l.className = "form-label small";

      l.textContent = label;

      f.className = select ? "form-select" : "form-control";

      if (!select) {
        f.type = "text";

        f.inputMode = "decimal";

        f.autocomplete = "off";
      }

      col.append(l, f);

      grid.append(col);

      return f;
    }

    const value = make("value", "Measured value");

    const u = make("u", "Uncertainty (±)");

    const kind = make("kind", "Uncertainty type", true);

    for (const [v, l] of [
      ["abs", "Absolute"],

      ["pct", "Percentage (%)"],

      ["frac", "Fractional"],

      ["exact", "Exact (zero)"],
    ])
      kind.add(new Option(l, v));

    const old = saved.get(name) || {
      value: "",

      u: "",

      kind: "abs",
    };

    value.value = old.value;

    u.value = old.u;

    kind.value = old.kind;

    u.disabled = kind.value === "exact";

    fields.set(name, {
      value,
      u,
      kind,
    });

    rows.append(row);
  }

  // ====================================
  // UPDATE EQUATION PREVIEW
  // ====================================

  function refreshEquation() {
    snapshot();

    parsed = null;

    rawLatex = "";

    $("advCopyLatex").disabled = true;

    try {
      parsed = parse(equation.value);

      rawLatex = equationLatex(parsed);

      if (window.katex)
        window.katex.render(rawLatex, $("advPreview"), {
          displayMode: true,
          throwOnError: true,
        });
      else text("advPreview", equation.value);

      text(
        "advEquationStatus",

        parsed.variables.length
          ? `${parsed.variables.length} distinct variable(s) detected.`
          : "Exact numerical expression; no measured variables.",
      );

      $("advCopyLatex").disabled = false;

      // Rebuild only if variables change.

      if ([...fields.keys()].join("|") !== parsed.variables.join("|")) {
        rows.replaceChildren();

        fields.clear();

        parsed.variables.forEach(addRow);
      }

      rows.hidden = false;
    } catch (e) {
      parsed = null;

      text("advPreview", "Enter a complete equation.");

      text("advEquationStatus", e.message);

      rows.hidden = true;
    }

    calculate();
  }

  // ====================================
  // CALCULATE AND DISPLAY RESULT
  // ====================================

  function calculate() {
    copied = "";

    $("advCopy").disabled = true;

    ["advDetails", "advWarning", "advCopyNote"].forEach((id) => text(id, ""));

    $("advTerms").replaceChildren();

    if (!parsed) {
      text("advResult", "Enter a valid equation.");

      return;
    }

    try {
      const m = Object.create(null);

      for (const [name, f] of fields) {
        f.u.disabled = f.kind.value === "exact";

        if (!f.value.value.trim() || (!f.u.disabled && !f.u.value.trim())) {
          text("advResult", "Enter all measurements and uncertainties.");

          return;
        }

        try {
          m[name] = measurement(
            f.value.value,

            f.u.value,

            f.kind.value,
          );
        } catch (e) {
          throw Error(`${name}: ${e.message}`);
        }
      }

      const r = evaluate(parsed, m);

      const sf = Number($("advRound").value);

      const kind = $("advOutput").value;

      copied = report(r, sf, kind, $("advUnit").value);

      text("advResult", copied);

      text(
        "advDetails",

        `Central value: ${fmt(r.x)} · Absolute uncertainty: ± ${fmt(r.u)} · Fractional: ${
          r.fractional === null ? "undefined" : fmt(r.fractional)
        } · Percentage: ${
          r.fractional === null ? "undefined" : fmt(100 * r.fractional) + "%"
        }`,
      );

      text("advWarning", r.warnings.join(" "));

      // Show contributions separately.

      for (const t of r.terms) {
        const li = document.createElement("li");

        li.textContent = `${t.name}: |${fmt(t.derivative)}| × ${fmt(t.u)} = ${fmt(t.contribution)}`;

        $("advTerms").append(li);
      }

      if (!r.terms.length) {
        const li = document.createElement("li");

        li.textContent = "Exact constants only: no uncertainty contribution.";

        $("advTerms").append(li);
      }

      $("advCopy").disabled = kind !== "abs" && r.fractional === null;
    } catch (e) {
      text("advResult", "Check inputs");

      text("advWarning", e.message);
    }
  }

  // ====================================
  // EQUATION BUILDER BUTTONS
  // Insert at current cursor position.
  // ====================================

  function insert(s) {
    const a = equation.selectionStart;

    const b = equation.selectionEnd;

    equation.setRangeText(s, a, b, "end");

    equation.focus();

    refreshEquation();
  }

  $("advKeys").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-insert]");

    if (b) insert(b.dataset.insert);
  });

  equation.addEventListener("input", refreshEquation);

  // ====================================
  // CALCULATOR INPUT EVENTS
  // ====================================

  $("advForm").addEventListener("input", (e) => {
    if (e.target !== equation) calculate();
  });

  $("advForm").addEventListener("change", calculate);

  $("advForm").addEventListener("submit", (e) => {
    e.preventDefault();

    calculate();
  });

  // ====================================
  // EXAMPLE EQUATIONS
  // ====================================

  $("advExamples").addEventListener("change", (e) => {
    if (!e.target.value) return;

    equation.value = e.target.value;

    refreshEquation();

    e.target.value = "";
  });

  // ====================================
  // CLEAR CALCULATOR
  // ====================================

  $("advClear").addEventListener("click", () => {
    saved.clear();

    fields.clear();

    rows.replaceChildren();

    $("advForm").reset();

    equation.value = "";

    refreshEquation();

    equation.focus();
  });

  // ====================================
  // COPY RESULT OR RAW LATEX
  // ====================================

  async function copy(s) {
    try {
      await navigator.clipboard.writeText(s);

      text("advCopyNote", "Copied.");
    } catch {
      text(
        "advCopyNote",
        "Clipboard unavailable. Select and copy the displayed text manually.",
      );
    }
  }

  $("advCopy").addEventListener("click", () => copy(copied));

  $("advCopyLatex").addEventListener("click", () => copy(rawLatex));

  // ====================================
  // INITIALISE
  // ====================================

  refreshEquation();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", initialise, { once: true });
  else initialise();
}
