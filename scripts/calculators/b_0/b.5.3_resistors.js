/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import {
  calculateSigFigs,
  findLeastSigFigs,
  formatToSigFigs,
  formatPlainNumber,
} from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";

(() => {
  "use strict";

  const $ = (id) => document.getElementById("rc-" + id);

  const RUnits = [
    ["mΩ", 0.001],
    ["Ω", 1],
    ["kΩ", 1000],
    ["MΩ", 1e6],
  ];

  const supplyUnits = {
    V: [
      ["µV", 1e-6],
      ["mV", 0.001],
      ["V", 1],
      ["kV", 1000],
    ],
    I: [
      ["µA", 1e-6],
      ["mA", 0.001],
      ["A", 1],
      ["kA", 1000],
    ],
  };

  const resistors = [];

  let total, supply;

  // ========================================
  // NUMBER HANDLING
  // ========================================

  function parse(raw) {
    const s = raw.trim().replace(",", ".");

    if (!s) return null;

    if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) {
      return NaN;
    }

    const n = Number(s);

    return Number.isFinite(n) ? n : NaN;
  }

  function read(field, name, allowZero = false) {
    const raw = parse(field.input.value);

    if (raw === null) return null;

    const n = raw * Number(field.unit.value);

    if (
      !Number.isFinite(n) ||
      n < 0 ||
      (!allowZero && n === 0) ||
      n > 1e12 ||
      (n !== 0 && n < 1e-12)
    ) {
      throw Error(
        `${name}: enter ${allowZero ? "a non-negative" : "a positive"} finite SI value (non-zero values from 10⁻¹² to 10¹²).`,
      );
    }

    return n;
  }

  function fmt(n, electrical = false) {
    if (!Number.isFinite(n)) return "–";

    if (!$("sig").checked) {
      return formatPlainNumber(n);
    }

    const inputs = [...resistors, total]
      .filter((f) => f.input.dataset.calculated !== "true")
      .map((f) => f.input.value);

    if (electrical && supply) {
      inputs.push(supply.input.value);
    }

    const sf = findLeastSigFigs(inputs);

    return sf ? formatToSigFigs(n, sf) : formatPlainNumber(n);
  }

  // ========================================
  // DYNAMIC INPUT FIELDS
  // ========================================

  function field(root, id, label, units) {
    const row = document.createElement("div");

    row.className = "rc-row";

    const caption = document.createElement("label");

    caption.htmlFor = "rc-" + id;
    caption.textContent = label;

    const input = document.createElement("input");

    input.id = caption.htmlFor;
    input.className = "form-control";
    input.type = "text";
    input.inputMode = "decimal";
    input.autocomplete = "off";
    input.maxLength = 30;
    input.placeholder = "Unknown";

    const unit = document.createElement("select");

    unit.className = "form-select";

    unit.setAttribute("aria-label", `Unit for ${label}`);

    for (const [symbol, factor] of units) {
      unit.add(new Option(symbol, factor));
    }

    unit.value = "1";

    let last = 1;

    unit.addEventListener("change", () => {
      const n = parse(input.value);

      if (n !== null && Number.isFinite(n)) {
        const converted = (n * last) / Number(unit.value);
        const sf = calculateSigFigs(input.value);

        if (input.dataset.calculated !== "true") {
          input.value = sf
            ? formatToSigFigs(converted, sf)
            : formatPlainNumber(converted);
        }
      }

      last = Number(unit.value);

      update();
    });

    input.addEventListener("input", update);

    row.append(caption, input, unit);

    root.append(row);

    return {
      row,
      input,
      unit,

      reset(value = "") {
        input.value = value;
        input.readOnly = false;
        input.classList.remove("calculated-value");
        delete input.dataset.calculated;

        unit.value = "1";
        last = 1;
      },
    };
  }

  // ========================================
  // NUMBER OF RESISTORS
  // ========================================

  function setCount() {
    const n = Number($("count").value);

    while (resistors.length > n) {
      resistors.pop().row.remove();
    }

    while (resistors.length < n) {
      const i = resistors.length + 1;

      resistors.push(field($("resistors"), "r" + i, "R" + i, RUnits));
    }

    update();
  }

  // ========================================
  // OPTIONAL SUPPLY VOLTAGE OR CURRENT
  // ========================================

  function setSupply() {
    $("supply").replaceChildren();

    const mode = $("supply-mode").value;

    supply = field(
      $("supply"),
      "supply-value",
      mode === "V" ? "Total voltage" : "Total current",
      supplyUnits[mode],
    );

    supply.input.placeholder = "Optional";

    update();
  }

  // ========================================
  // EQUIVALENT RESISTANCE
  // ========================================

  // Positive finite resistors only.
  // All calculations use SI units.

  function equivalent(rs, mode) {
    return mode === "series"
      ? rs.reduce((a, r) => a + r, 0)
      : 1 / rs.reduce((a, r) => a + 1 / r, 0);
  }

  // ========================================
  // SOLVE MISSING RESISTANCE
  // ========================================

  function solve(rs, rt, mode) {
    const missing = rs
      .map((r, i) => (r === null ? i : -1))
      .filter((i) => i >= 0);

    if (missing.length + (rt === null ? 1 : 0) > 1) {
      return null;
    }

    const known = rs.filter((r) => r !== null);

    // Calculate equivalent resistance.

    if (rt === null) {
      const value = equivalent(rs, mode);

      return {
        rs,
        rt: value,
        unknown: -1,
      };
    }

    // Check consistency if every field is filled.

    if (!missing.length) {
      const value = equivalent(rs, mode);

      if (Math.abs(value - rt) > 1e-9 * Math.max(value, rt)) {
        throw Error(
          "All fields are filled but inconsistent. Clear one resistance to calculate it.",
        );
      }

      return {
        rs,
        rt: value,
        unknown: -1,
      };
    }

    // Calculate one missing resistor.

    const x = mode === "series" ? rt : 1 / rt;

    const sum = known.reduce((a, r) => a + (mode === "series" ? r : 1 / r), 0);

    const d = x - sum;

    if (d <= 0) {
      throw Error(
        mode === "series"
          ? "Total resistance must exceed the sum of the known resistances."
          : "Total resistance must be smaller than the equivalent resistance of the known parallel branches.",
      );
    }

    if (d <= Math.max(x, sum) * 1e-12) {
      throw Error(
        "The difference is too small to resolve reliably. Enter more precise or better separated values.",
      );
    }

    const value = mode === "series" ? d : 1 / d;

    if (!Number.isFinite(value) || value <= 0) {
      throw Error("The missing resistance is outside the numerical range.");
    }

    rs[missing[0]] = value;

    return {
      rs,
      rt,
      unknown: missing[0],
    };
  }

  // ========================================
  // LIVE SVG CIRCUIT DIAGRAM
  // ========================================

  function diagram() {
    const n = resistors.length;

    const series = $("mode").value === "series";

    const lines = [];

    const line = (x1, y1, x2, y2) =>
      lines.push(
        `<line x1="${x1}" y1="${y1}"
          x2="${x2}" y2="${y2}"/>`,
      );

    const dot = (x, y) =>
      lines.push(
        `<circle cx="${x}" cy="${y}"
          r="3" fill="#222"/>`,
      );

    const terminal = (x, y) =>
      lines.push(
        `<circle cx="${x}" cy="${y}"
          r="4" fill="white"/>`,
      );

    const resistor = (x, y, i) => {
      lines.push(
        `<rect x="${x - 23}" y="${y - 10}"
          width="46" height="20" fill="white"/>`,
      );

      lines.push(
        `<text x="${x}" y="${y - 17}"
          fill="#222" stroke="none"
          text-anchor="middle" font-size="14">R${i + 1}</text>`,
      );
    };

    let W, H;

    if (series) {
      // Fold the circuit after four resistors.

      const cols = Math.min(n, 4);
      const rows = Math.ceil(n / 4);

      W = cols * 80 + 64;
      H = rows * 76 + 24;

      let x = 16;
      let y = 48;

      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / 4);
        const col = i % 4;
        const dir = row % 2 ? -1 : 1;

        const cy = 48 + row * 76;

        const cx = dir === 1 ? 64 + col * 80 : W - 64 - col * 80;

        if (cy !== y) {
          line(x, y, x, cy);
          y = cy;
        }

        line(x, y, cx - dir * 23, y);

        resistor(cx, y, i);

        x = cx + dir * 23;

        if (col === 3 || i === n - 1) {
          const end = dir === 1 ? W - 16 : 16;

          line(x, y, end, y);

          x = end;
        }
      }

      terminal(16, 48);
      terminal(x, y);
    } else {
      // Every parallel resistor shares two rails.

      W = 320;
      H = 60 + n * 50;

      const left = 64;
      const right = 256;
      const top = 42;

      const bottom = top + (n - 1) * 50;

      line(16, top, left, top);
      line(right, top, W - 16, top);

      line(left, top, left, bottom);
      line(right, top, right, bottom);

      for (let i = 0; i < n; i++) {
        const y = top + i * 50;

        line(left, y, 137, y);

        resistor(160, y, i);

        line(183, y, right, y);

        if (i < n - 1) {
          dot(left, y);
          dot(right, y);
        }
      }

      terminal(16, top);
      terminal(W - 16, top);
    }

    $("diagram").innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 ${W} ${H}"
        role="img"
        aria-label="${n} resistors connected in ${series ? "series" : "parallel"}">

        <g stroke="#222"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          fill="none"
          font-family="Arial,sans-serif">

          ${lines.join("")}

        </g>

      </svg>`;
  }

  // ========================================
  // LIVE CALCULATIONS
  // ========================================

  function update() {
    if (!total || !supply) return;

    // Clear previous calculated values before solving again.
    for (const f of [...resistors, total]) {
      if (f.input.dataset.calculated === "true") {
        f.input.value = "";
        f.input.readOnly = false;
        f.input.classList.remove("calculated-value");
        delete f.input.dataset.calculated;
      }
    }

    diagram();

    $("answer").textContent = "";
    $("working").textContent = "";

    $("results").hidden = true;
    $("rows").replaceChildren();

    $("status-box").classList.remove("border-danger", "bg-danger-subtle");

    try {
      const mode = $("mode").value;

      const rs = resistors.map((f, i) => read(f, "R" + (i + 1)));

      const rt = read(total, "Total resistance");

      const solution = solve([...rs], rt, mode);

      if (!solution) {
        $("status").textContent =
          "Enter all resistance values except one. Leave the unknown field blank.";

        return;
      }

      const { rs: values, rt: R, unknown } = solution;

      const output = unknown < 0 ? total : resistors[unknown];

      const result = unknown < 0 ? R : values[unknown];

      // Populate and highlight the calculated field.
      if (rt === null || unknown >= 0) {
        output.input.value = scientificInput(fmt(result / Number(output.unit.value)));

        output.input.readOnly = true;
        output.input.dataset.calculated = "true";
        output.input.classList.add("calculated-value");
      }

      $("status").textContent =
        unknown < 0
          ? "Equivalent resistance"
          : `Missing resistor R${unknown + 1}`;

      $("answer").textContent =
        `${unknown < 0 ? "Rₜ" : "R" + (unknown + 1)} = ` +
        `${scientificText(fmt(result / Number(output.unit.value)))} ` +
        `${output.unit.selectedOptions[0].textContent}`;

      // ========================================
      // WORKED SOLUTION AND RAW LATEX
      // ========================================

      const texNum = (n, rounded = false) =>
        (rounded ? scientificInput(fmt(n)) : String(Number(n.toPrecision(15)))).replace(
          /e([+-]?\d+)/,
          (_, e) => `\\times10^{${Number(e)}}`,
        );

      const reciprocal = (n) => `\\frac{1}{${texNum(n)}}`;

      const terms = values.filter((_, i) => i !== unknown);

      const target = unknown < 0 ? "R_T" : `R_{${unknown + 1}}`;

      let expression;

      if (mode === "series") {
        const sum = terms.map((n) => texNum(n)).join("+");

        expression = unknown < 0 ? sum : `${texNum(R)}-\\left(${sum}\\right)`;
      } else {
        const sum = terms.map(reciprocal).join("+");

        const denominator =
          unknown < 0 ? sum : `${reciprocal(R)}-\\left(${sum}\\right)`;

        expression = `\\left(${denominator}\\right)^{-1}`;
      }

      const latex = `${target}=${expression}\\approx ${texNum(result, true)}\\,\\Omega`;

      const note = document.createElement("p");

      note.className = "mb-2";

      note.textContent = "Substitution in ohms (answer rounded for display):";

      const equation = document.createElement("div");

      equation.className = "mb-2 overflow-auto";

      equation.textContent = latex;

      if (window.katex) {
        window.katex.render(latex, equation, { throwOnError: false });
      }

      const details = document.createElement("details");

      const summary = document.createElement("summary");

      summary.textContent = "Raw LaTeX";

      const code = document.createElement("code");

      code.textContent = latex;

      details.append(summary, code);

      $("working").append(note, equation, details);

      // ========================================
      // OPTIONAL ELECTRICAL QUANTITIES
      // ========================================

      let knownSupply;

      try {
        knownSupply = read(supply, "Supply quantity", true);
      } catch (e) {
        $("status").textContent += ". " + e.message;

        $("status-box").classList.add("border-danger", "bg-danger-subtle");

        return;
      }

      const V =
        knownSupply === null
          ? null
          : $("supply-mode").value === "V"
            ? knownSupply
            : knownSupply * R;

      const I =
        knownSupply === null
          ? null
          : $("supply-mode").value === "I"
            ? knownSupply
            : knownSupply / R;

      // ========================================
      // RESULTS TABLE
      // ========================================

      const rows = [["Total", R, I, V]];

      values.forEach((r, i) => {
        rows.push([
          "R" + (i + 1),

          r,

          I === null ? null : mode === "series" ? I : V / r,

          V === null ? null : mode === "parallel" ? V : I * r,
        ]);
      });

      for (const [name, r, i, v] of rows) {
        const tr = document.createElement("tr");

        const th = document.createElement("th");

        th.scope = "row";
        th.textContent = name;

        tr.append(th);

        for (const [col, x] of [
          r,
          i,
          v,
          i === null || v === null ? null : i * v,
        ].entries()) {
          const td = document.createElement("td");

          td.textContent = scientificText(fmt(x, col !== 0));

          tr.append(td);
        }

        $("rows").append(tr);
      }

      $("results").hidden = false;
    } catch (e) {
      $("status").textContent = e.message;

      $("status-box").classList.add("border-danger", "bg-danger-subtle");
    }
  }

  // ========================================
  // INITIALISE
  // ========================================

  total = field($("total"), "rt", "Total Rₜ", RUnits);

  setCount();
  setSupply();

  $("count").addEventListener("change", setCount);

  $("supply-mode").addEventListener("change", setSupply);

  for (const id of ["mode", "sig"]) {
    $(id).addEventListener("change", update);
  }

  // ========================================
  // CLEAR BUTTON
  // ========================================

  document.getElementById("clearButton").onclick = () => {
    [...resistors, total, supply].forEach((f) => f.reset());

    update();
  };

  // ========================================
  // LOAD EXAMPLE
  // ========================================

  $("example").onclick = () => {
    $("count").value = "3";

    setCount();

    resistors.forEach((f, i) => f.reset(["4", "6", "12"][i]));

    total.reset();

    $("supply-mode").value = "V";

    setSupply();

    supply.reset("12");

    update();
  };

  update();
})();
