/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById("cd-" + id);

  const types = {
    resistor: ["Resistor", "R"],
    lamp: ["Light bulb", "L"],
    open: ["Open switch", "S"],
    closed: ["Closed switch", "S"],
  };

  const limits = {
    sections: 6,
    branches: 4,
    parts: 3,
    total: 24,
  };

  const storageKey = "pw-circuit-v2";

  const part = (r = "4", type = "resistor") => ({
    type,
    r,
    label: "",
    volt: false,
  });

  const branch = (...parts) => ({
    amp: false,
    parts: parts.length ? parts : [part()],
  });

  const group = (...branches) => ({
    volt: false,
    branches,
  });

  let blocks = [];
  let exporting = false;

  const count = () =>
    blocks.reduce(
      (n, g) => n + g.branches.reduce((a, b) => a + b.parts.length, 0),
      0,
    );

  const status = (text) => {
    $("status").textContent = text;
  };

  const saveStatus = (text) => {
    $("save-status").textContent = text;
  };

  const isLoad = (p) => p.type === "resistor" || p.type === "lamp";

  const fmt = (n) =>
    n === Infinity
      ? "∞"
      : Number.isFinite(n)
        ? String(Number(n.toPrecision(4)))
        : "—";

  const reading = (n, unit) => (Number.isFinite(n) ? fmt(n) + " " + unit : "");

  const esc = (s) =>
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
  // INPUT VALIDATION
  // ========================================

  function number(raw, max) {
    const s = String(raw).trim().replace(",", ".");

    if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) {
      return null;
    }

    const n = Number(s);

    return Number.isFinite(n) && n >= 0 && n <= max && (n === 0 || n >= 1e-9)
      ? n
      : null;
  }

  // ========================================
  // HTML ELEMENT HELPERS
  // ========================================

  function el(tag, cls, text) {
    const e = document.createElement(tag);

    if (cls) e.className = cls;

    if (text !== undefined) {
      e.textContent = text;
    }

    return e;
  }

  function button(text, fn, disabled = false, label = text) {
    const b = el("button", "btn cd-secondary cd-small", text);

    b.type = "button";
    b.disabled = disabled;

    b.setAttribute("aria-label", label);
    b.onclick = fn;

    return b;
  }

  function check(text, value, fn) {
    const label = el("label", "cd-check small mt-2");
    const input = el("input", "form-check-input");

    input.type = "checkbox";
    input.checked = value;

    input.onchange = () => {
      fn(input.checked);
      render();
    };

    label.append(input, document.createTextNode(text));

    return label;
  }

  function field(label, value, fn, numeric = false) {
    const wrap = el("label", "d-block");
    const input = el("input", "form-control");

    input.type = "text";
    input.maxLength = 24;
    input.value = value;

    if (numeric) input.inputMode = "decimal";

    input.oninput = () => {
      fn(input.value);
      render();
    };

    wrap.append(document.createTextNode(label), input);

    return wrap;
  }

  function meterControls(title, obj, fitted, flag, caption) {
    const box = el("div", "cd-meter-options");

    const read = check(
      caption,
      obj[flag] !== false,
      (v) => { obj[flag] = v; }
    );

    read.classList.add("cd-reading");
    read.hidden = !obj[fitted];

    const fit = check(title, obj[fitted], (v) => {
      obj[fitted] = v;
      read.hidden = !v;
    });

    box.append(fit, read);

    return box;
  }

  function change(fn) {
    fn();

    builder();
    render();

    status("Diagram updated.");
  }

  // ========================================
  // QUICK CIRCUIT PRESETS
  // ========================================

  function preset(name) {
    change(() => {
      if (name === "parallel") {
        blocks = [group(branch(part("4")), branch(part("6")))];
      } else if (name === "mixed") {
        blocks = [
          group(branch(part("4"), part("6"))),
          group(branch(part("8")), branch(part("8"))),
        ];
      } else if (name === "branches") {
        blocks = [
          group(branch(part("4"), part("6")), branch(part("8"), part("2"))),
        ];
      } else {
        blocks = [group(branch(part("4"), part("6")))];
      }
    });
  }

  // ========================================
  // CIRCUIT BUILDER
  // ========================================

  function builder() {
    const root = $("sections");

    root.replaceChildren();

    blocks.forEach((g, i) => {
      const box = el("div", "cd-block");
      const head = el("div", "cd-block-head");

      head.append(
        el(
          "strong",
          "",
          `Section ${i + 1}: ${g.branches.length > 1 ? "Parallel" : "Series"}`,
        ),
        button(
          "Remove",
          () => change(() => blocks.splice(i, 1)),
          false,
          `Remove section ${i + 1}`,
        ),
      );

      box.append(head);

      g.branches.forEach((b, j) => {
        const row = el("div", "cd-branch");
        const title = el("div", "cd-block-head");

        title.append(
          el(
            "strong",
            "small",
            g.branches.length > 1 ? `Branch ${j + 1}` : "Single path",
          ),
        );

        if (g.branches.length > 1) {
          title.append(
            button("Remove branch", () =>
              change(() => g.branches.splice(j, 1)),
            ),
          );
        }

        row.append(
          title,
          meterControls("Ammeter in this path", b, "amp", "showA", "Show ammeter reading"),
        );

        b.parts.forEach((p, k) => {
          const card = el("div", "cd-component-card");

          const fields = el("div", "cd-component");

          const type = el("select", "form-select");

          type.setAttribute(
            "aria-label",
            `Section ${i + 1}, branch ${j + 1}, component ${k + 1} type`,
          );

          for (const [key, info] of Object.entries(types)) {
            type.add(new Option(info[0], key));
          }

          type.value = p.type;

          type.onchange = () => {
            p.type = type.value;

            resistance.hidden = !isLoad(p);
            valueControl.hidden = !isLoad(p);
            render();
          };

          const resistance = field(
            "Resistance (Ω)",
            p.r,
            (v) => (p.r = v),
            true,
          );

          resistance.hidden = !isLoad(p);

          const typeWrap = el("label", "cd-type-field");
          typeWrap.append(document.createTextNode("Component"), type);

          fields.append(
            typeWrap,
            field("Extra label", p.label, (v) => (p.label = v)),
            button(
              "×",
              () => change(() => b.parts.splice(k, 1)),
              b.parts.length === 1,
              `Remove component ${k + 1}`,
            ),
          );

          const valueControl = check(
            "Show resistance value on diagram",
            p.showValue !== false,
            (v) => { p.showValue = v; }
          );

          valueControl.hidden = !isLoad(p);

          card.append(
            fields,
            resistance,

            check(
              "Show identifier and extra label",
              p.showLabel !== false,
              (v) => { p.showLabel = v; }
            ),

            valueControl,
            meterControls("Voltmeter across component", p, "volt", "showV", "Show component voltmeter reading"),
          );

          row.append(card);
        });

        row.append(
          button(
            "+ Component in series",
            () => change(() => b.parts.push(part())),
            b.parts.length >= limits.parts || count() >= limits.total,
          ),
        );

        box.append(row);
      });

      box.append(
        button(
          "+ Parallel branch",
          () => change(() => g.branches.push(branch())),
          g.branches.length >= limits.branches || count() >= limits.total,
        ),
        meterControls("Voltmeter across whole section", g, "volt", "showV", "Show section voltmeter reading"),
      );

      root.append(box);
    });

    if (!blocks.length) {
      root.append(
        el("p", "cd-help", "Add a series section or parallel group."),
      );
    }

    $("add-series").disabled =
      blocks.length >= limits.sections || count() >= limits.total;

    $("add-parallel").disabled =
      blocks.length >= limits.sections || count() + 2 > limits.total;

    $("clear").disabled = !blocks.length;
  }

  // ========================================
  // IDEAL DC CIRCUIT SOLVER
  // ========================================

  // Infinity represents an open path.
  // Zero represents an ideal wire.

  function solve() {
    const rows = [];
    const ids = {};

    const model = blocks.map((g, i) => ({
      ...g,

      name: `Section ${i + 1}`,

      branches: g.branches.map((b, j) => ({
        ...b,

        name: `Section ${i + 1}, branch ${j + 1}`,

        parts: b.parts.map((p) => {
          const prefix = types[p.type][1];

          ids[prefix] = (ids[prefix] || 0) + 1;

          return {
            ...p,

            name: prefix + ids[prefix],

            R: isLoad(p) ? number(p.r, 1e9) : p.type === "open" ? Infinity : 0,
          };
        }),
      })),
    }));

    const result = {
      model,
      rows,
      R: null,
      I: null,
      V: number($("voltage").value, 1e6),
      P: null,
      warning: false,
      message: "",
    };

    if (!model.length) {
      result.message = "Add components to calculate a circuit.";

      return result;
    }

    if (
      model.some((g) =>
        g.branches.some((b) => b.parts.some((p) => p.R === null)),
      )
    ) {
      result.message =
        "Enter a valid resistance for every resistor and bulb (0 to 10⁹ Ω; non-zero values at least 10⁻⁹ Ω). Bulbs use fixed resistance.";

      result.warning = true;

      return result;
    }

    // Calculate branch and section resistance.

    for (const g of model) {
      for (const b of g.branches) {
        b.R = b.parts.reduce((n, p) => n + p.R, 0);
      }

      const rs = g.branches.map((b) => b.R);

      const conductance = rs.reduce(
        (n, r) => n + (r === Infinity ? 0 : 1 / r),
        0,
      );

      g.R = rs.includes(0) ? 0 : conductance === 0 ? Infinity : 1 / conductance;
    }

    // All sections are connected in series.

    result.R = model.reduce((n, g) => n + g.R, 0);

    // An ideal short circuit has no finite,
    // uniquely determined source current.

    if (result.R === 0) {
      result.warning = true;

      result.message =
        "Short circuit: total resistance is zero. An ideal voltage source cannot determine a finite unique current. No current or power answers are shown.";

      return result;
    }

    if (result.V === null) {
      result.warning = true;

      result.message =
        "Equivalent resistance is available. Enter a valid total supply voltage (0 to 10⁶ V; non-zero values at least 10⁻⁹ V) to calculate currents and voltages.";

      return result;
    }

    result.I = result.R === Infinity ? 0 : result.V / result.R;

    result.P = result.V * result.I;

    const openGroups = model.filter((g) => g.R === Infinity).length;

    let ambiguous = false;

    // Calculate section, branch and
    // individual component quantities.

    for (const g of model) {
      g.I = result.I;

      g.V = g.R === Infinity ? (openGroups === 1 ? result.V : null) : g.I * g.R;

      g.P = g.V === null ? 0 : g.V * g.I;

      rows.push(g);

      const zeroBranches = g.branches.filter((b) => b.R === 0).length;

      for (const b of g.branches) {
        b.V = g.V;

        b.I =
          b.R === Infinity
            ? 0
            : b.R === 0
              ? zeroBranches === 1
                ? g.I
                : null
              : g.V === null
                ? null
                : g.V / b.R;

        b.P =
          b.I === 0 || b.V === 0
            ? 0
            : b.I === null || b.V === null
              ? null
              : b.I * b.V;

        rows.push(b);

        const opens = b.parts.filter((p) => p.R === Infinity).length;

        for (const p of b.parts) {
          p.I = b.I;

          p.V =
            p.R === Infinity
              ? opens === 1
                ? b.V
                : null
              : p.R === 0
                ? 0
                : p.I === null
                  ? null
                  : p.I * p.R;

          p.P =
            p.R === Infinity || p.R === 0 ? 0 : p.I === null ? null : p.I * p.V;

          if (p.V === null || p.I === null) {
            ambiguous = true;
          }

          rows.push(p);
        }
      }
    }

    result.message =
      result.R === Infinity
        ? "Open circuit: no current through the supply."
        : "Calculated using ideal meters, wires and a fixed-voltage supply.";

    if (ambiguous) {
      result.message +=
        " Some readings are indeterminate (multiple open gaps or ideal zero-resistance paths).";
    }

    const bypass = model.some(
      (g) =>
        g.R === 0 && g.branches.length > 1 && g.branches.some((b) => b.R > 0),
    );

    if (bypass) {
      result.message +=
        " A zero-resistance branch bypasses other branches in its section.";
    }

    result.warning = ambiguous || bypass || result.R === Infinity;

    return result;
  }

  // ========================================
  // VECTOR DRAWING ENGINE
  // ========================================

  const measure = document.createElement("canvas").getContext("2d");

  function textWidth(s) {
    if (!measure) {
      return String(s).length * 12;
    }

    measure.font = "17px Arial";

    return measure.measureText(String(s)).width;
  }

  function diagram(result, transparent = false) {
    const showIds = $("identifiers").checked;
    const values = $("values").checked;
    const answers = $("answers").checked;

    const cells = Number($("cells").value);
    const zigzag = $("style").value === "ansi";

    const label = (...parts) => parts.filter(Boolean).join(" · ");

    const meterLabel = (n, u, visible = true) =>
      answers && $("meter-readings").checked && visible !== false
        ? reading(n, u) : "";

    const source = !$("source-caption").checked ? "" : label(
      values
        ? result.V === null
          ? "? V"
          : $("voltage").value.trim() + " V"
        : "",
      $("source-label").value.trim(),
    );

    const supplyV = result.R === 0 ? "" : meterLabel(result.V, "V", $("source-v-reading").checked);

    const totalA = meterLabel(result.I, "A", $("total-a-reading").checked);

    const sourceWidth = Math.max(
      168,
      textWidth(source) + 38,
      textWidth(supplyV) + 38,
      cells * 24 + 85,
    );

    const lead = $("total-a").checked
      ? Math.max(122, textWidth(totalA) + 28)
      : 38;

    // Calculate the space required by each
    // component, label, meter and branch.

    const groups = result.model.map((g) => {
      const branches = g.branches.map((b) => {
        const parts = b.parts.map((p) => {
          const text = label(
            showIds && p.showLabel !== false ? p.name : "",
            values && p.showValue !== false && isLoad(p)
              ? p.R === null
                ? "? Ω"
                : p.r.trim() + " Ω"
              : "",
            p.showLabel !== false ? p.label.trim() : "",
          );

          const v = meterLabel(p.V, "V", p.showV);

          return {
            ...p,
            text,
            v,
            width: Math.max(
              112,
              Math.ceil(textWidth(text)) + 28,
              p.volt ? Math.ceil(textWidth(v)) + 28 : 0,
            ),
          };
        });

        const a = meterLabel(b.I, "A", b.showA);

        return {
          ...b,
          parts,
          a,
          aw: b.amp ? Math.max(88, textWidth(a) + 25) : 0,
        };
      });

      const taps = branches.some((b) => b.parts.some((p) => p.volt));

      const pitch = taps ? 140 : 86;

      const last = (branches.length - 1) * pitch;

      const voltY = last + (taps ? 121 : 64);

      const depth = g.volt ? voltY + 34 : last + (taps ? 84 : 20);

      const v = meterLabel(g.V, "V", g.showV);

      const width = Math.max(
        124,
        ...branches.map(
          (b) => b.aw + b.parts.reduce((n, p) => n + p.width, 0) + 44,
        ),
        textWidth(v) + 50,
      );

      return {
        ...g,
        branches,
        pitch,
        voltY,
        depth,
        width,
        v,
      };
    });

    // ========================================
    // AUTOMATIC AND COMPACT LAYOUTS
    // ========================================

    const gap = 24;
    const left = 34;
    const top = 48;

    const span = (gs) =>
      gs.reduce((n, g) => n + g.width, 0) + Math.max(0, gs.length - 1) * gap;

    const depth = (gs) => Math.max(0, ...gs.map((g) => g.depth));

    const dimensions = (split) => {
      const a = groups.slice(0, split);
      const b = groups.slice(split);

      const width =
        Math.max(lead + span(a) + 38, sourceWidth + span(b) + 38, 350) +
        2 * left;

      const bottom = top + depth(a) + 100;

      const height =
        bottom + Math.max(depth(b), $("source-v").checked ? 109 : 30) + 34;

      return {
        a,
        b,
        width,
        bottom,
        height,
      };
    };

    const wide = dimensions(groups.length);

    let compact = wide;

    if (groups.length > 1) {
      compact = dimensions(1);

      for (let i = 2; i < groups.length; i++) {
        const d = dimensions(i);

        if (d.width + 0.6 * d.height < compact.width + 0.6 * compact.height) {
          compact = d;
        }
      }
    }

    const mode = $("layout").value;

    const d =
      mode === "compact" ||
      (mode === "auto" &&
        wide.width / wide.height > 2.25 &&
        compact.width < 0.9 * wide.width)
        ? compact
        : wide;

    const W = Math.ceil(d.width);
    const H = Math.ceil(d.height);

    const right = W - left;
    const bottom = d.bottom;

    const out = [];

    // ========================================
    // SVG PRIMITIVES
    // ========================================

    const line = (x1, y1, x2, y2) =>
      out.push(
        `<line x1="${x1}" y1="${y1}"
                    x2="${x2}" y2="${y2}"/>`,
      );

    const dot = (x, y) =>
      out.push(
        `<circle cx="${x}" cy="${y}"
                    r="3.5" fill="#161616" stroke="none"/>`,
      );

    const text = (x, y, s, size = 17) => {
      if (s) {
        out.push(
          `<text x="${x}" y="${y}"
                        text-anchor="middle"
                        stroke="none"
                        fill="#161616"
                        font-size="${size}"
                        xml:space="preserve">${esc(s)}</text>`,
        );
      }
    };

    // ========================================
    // CORRECT METER CONNECTIONS
    // ========================================

    function meter(x, y, kind, caption, below = false) {
      out.push(`<circle cx="${x}" cy="${y}" r="16"/>`);

      text(x, y + 5.5, kind, 16);

      text(x, y + (below ? 34 : -25), caption);
    }

    function voltmeter(a, b, y, vy, caption) {
      const c = (a + b) / 2;

      line(a, y, a, vy);
      line(a, vy, c - 16, vy);

      meter(c, vy, "V", caption, true);

      line(c + 16, vy, b, vy);
      line(b, vy, b, y);

      dot(a, y);
      dot(b, y);
    }

    // ========================================
    // COMPONENT SYMBOLS
    // ========================================

    function symbol(p, x, y) {
      const a = x - 32;
      const b = x + 32;

      if (p.type === "resistor") {
        if (zigzag) {
          const pts = [
            `${a},${y}`,

            ...Array.from(
              { length: 8 },
              (_, j) => `${a + 7 + j * 7},${y + (j % 2 ? 10 : -10)}`,
            ),

            `${b},${y}`,
          ];

          out.push(`<polyline points="${pts.join(" ")}"/>`);
        } else {
          out.push(
            `<rect x="${a}" y="${y - 11}"
                            width="64" height="22"/>`,
          );
        }
      } else if (p.type === "lamp") {
        line(a, y, x - 17, y);
        line(x + 17, y, b, y);

        out.push(`<circle cx="${x}" cy="${y}" r="17"/>`);

        line(x - 12, y - 12, x + 12, y + 12);
        line(x - 12, y + 12, x + 12, y - 12);
      } else {
        line(a, y, a + 7, y);
        line(b - 7, y, b, y);

        line(
          a + 7,
          y,
          b - (p.type === "open" ? 12 : 7),
          y - (p.type === "open" ? 23 : 0),
        );

        dot(a + 7, y);
        dot(b - 7, y);
      }

      text(x, y - 30, p.text);
    }

    // ========================================
    // DRAW CIRCUIT SECTIONS
    // ========================================

    function drawGroup(g, x, y, reverse) {
      const end = x + g.width;

      const lastY = y + (g.branches.length - 1) * g.pitch;

      const busEnd = g.volt ? y + g.voltY : lastY;

      if (busEnd > y) {
        line(x, y, x, busEnd);
        line(end, y, end, busEnd);
      }

      g.branches.forEach((b, j) => {
        const yy = y + j * g.pitch;

        const total = b.aw + b.parts.reduce((n, p) => n + p.width, 0);

        let start = x + (g.width - total) / 2;

        line(x, yy, start, yy);

        const drawA = () => {
          const c = start + b.aw / 2;

          line(start, yy, c - 16, yy);

          meter(c, yy, "A", b.a);

          line(c + 16, yy, start + b.aw, yy);

          start += b.aw;
        };

        if (b.amp && !reverse) drawA();

        const list = reverse ? [...b.parts].reverse() : b.parts;

        for (const p of list) {
          const c = start + p.width / 2;

          line(start, yy, c - 32, yy);

          symbol(p, c, yy);

          line(c + 32, yy, start + p.width, yy);

          if (p.volt) {
            voltmeter(c - 46, c + 46, yy, yy + 50, p.v);
          }

          start += p.width;
        }

        if (b.amp && reverse) drawA();

        line(start, yy, end, yy);

        if (g.volt || j < g.branches.length - 1) {
          dot(x, yy);
          dot(end, yy);
        }
      });

      if (g.volt) {
        const vy = y + g.voltY;
        const c = (x + end) / 2;

        line(x, vy, c - 16, vy);

        meter(c, vy, "V", g.v, true);

        line(c + 16, vy, end, vy);
      }
    }

    function drawRow(gs, start, y, reverse) {
      let x = start;

      gs.forEach((g, i) => {
        drawGroup(g, x, y, reverse);

        x += g.width;

        if (i < gs.length - 1) {
          line(x, y, x + gap, y);

          x += gap;
        }
      });

      line(x, y, right, y);
    }

    // Total circuit ammeter.

    if ($("total-a").checked) {
      const c = left + lead / 2;

      line(left, top, c - 16, top);

      meter(c, top, "A", totalA);

      line(c + 16, top, left + lead, top);
    } else {
      line(left, top, left + lead, top);
    }

    // Upper side of the circuit.

    drawRow(d.a, left + lead, top, false);

    line(right, top, right, bottom);
    line(left, top, left, bottom);

    // Return side of the circuit.
    // Reverse the visual order to preserve
    // the original electrical connections.

    drawRow([...d.b].reverse(), left + sourceWidth, bottom, true);

    // ========================================
    // CELL OR BATTERY SYMBOL
    // ========================================

    const cx = left + sourceWidth / 2;

    const first = cx - ((cells - 1) * 24 + 12) / 2;

    const last = first + (cells - 1) * 24 + 12;

    line(left, bottom, first, bottom);
    line(last, bottom, left + sourceWidth, bottom);

    for (let i = 0; i < cells; i++) {
      const x = first + i * 24;

      line(x, bottom - 21, x, bottom + 21);

      line(x + 12, bottom - 11, x + 12, bottom + 11);
    }

    text(cx, bottom - 30, source);

    if ($("source-v").checked) {
      voltmeter(first - 22, last + 22, bottom, bottom + 65, supplyV);
    }

    return {
      W,
      H,

      svg: `<svg
                xmlns="http://www.w3.org/2000/svg"
                width="${W}"
                height="${H}"
                viewBox="0 0 ${W} ${H}"
                role="img"
                aria-label="Electrical circuit schematic">

                <title>Electrical circuit schematic</title>

                ${
                  transparent
                    ? ""
                    : `<rect width="${W}" height="${H}" fill="white"/>`
                }

                <g stroke="#161616"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    fill="none"
                    font-family="Arial,sans-serif">

                    ${out.join("")}

                </g>

            </svg>`,
    };
  }

  // ========================================
  // LIVE PREVIEW AND CALCULATED RESULTS
  // ========================================

  function render() {
    const r = solve();

    const show = $("answers").checked;

    $("total-a-reading").closest("label").hidden =
      !$("total-a").checked;

    $("source-v-reading").closest("label").hidden =
      !$("source-v").checked;

    $("meter-readings").disabled = !show;

    const preview = $("preview");

    if (blocks.length) {
      const d = diagram(r);

      preview.innerHTML = d.svg;

      preview.firstElementChild.style.width =
        $("zoom").value === "fit"
          ? "100%"
          : `${d.W * Number($("zoom").value)}px`;
    } else {
      preview.replaceChildren(
        el("p", "p-3 text-muted", "Add components to draw a circuit."),
      );
    }

    $("count").textContent =
      `${count()} components · ${blocks.length} sections · ${$("cells").value} cell(s)`;

    ["png", "copy", "svg", "fullscreen"].forEach((id) => {
      $(id).disabled = !blocks.length || exporting;
    });

    $("summary").classList.toggle("cd-warning", r.warning && show);

    $("summary").textContent = !show
      ? "Answers hidden. Diagram labels follow your visibility settings."
      : r.R === null
        ? r.message
        : `R = ${fmt(r.R)} Ω · I = ${fmt(r.I)} A · P = ${fmt(r.P)} W. ${r.message}`;

    $("results").hidden = !show;
    $("result-link").hidden = !show;

    $("solve-status").textContent = r.message;

    const totals = $("totals");

    totals.replaceChildren();

    if (r.R !== null) {
      for (const [name, n, u] of [
        ["Equivalent resistance", r.R, "Ω"],
        ["Supply voltage", r.V, "V"],
        ["Total current", r.I, "A"],
        ["Total power", r.P, "W"],
      ]) {
        const card = el("div", "cd-total");

        card.append(el("small", "", name), el("strong", "", fmt(n) + " " + u));

        totals.append(card);
      }
    }

    const rows = $("rows");

    rows.replaceChildren();

    $("table").hidden = !r.rows.length;

    for (const row of r.rows) {
      const tr = el("tr", row.branches ? "cd-section-result" :
        row.parts ? "cd-branch-result" : "cd-part-result");

      const th = el("th", "", row.name);

      th.scope = "row";

      tr.append(th);

      for (const n of [row.R, row.I, row.V, row.P]) {
        tr.append(el("td", "", fmt(n)));
      }

      rows.append(tr);
    }
  }

  // ========================================
  // SAVE AND RESTORE EDITABLE CIRCUITS
  // ========================================

  const selectFields = {
    cells: ["1", "2", "3", "4"],
    style: ["iec", "ansi"],
    background: ["white", "transparent"],
    layout: ["auto", "compact", "wide"],
    zoom: ["fit", "1", "1.5", "2"],
  };

  const optionalChecks = [
    "source-caption",
    "total-a-reading",
    "source-v-reading",
    "meter-readings"
  ];

  const checkFields = [
    ...optionalChecks,
    "identifiers",
    "values",
    "answers",
    "total-a",
    "source-v",
  ];

  const textFields = ["voltage", "source-label"];

  function snapshot() {
    const settings = {};

    for (const key of [...Object.keys(selectFields), ...textFields]) {
      settings[key] = $(key).value;
    }

    for (const key of checkFields) {
      settings[key] = $(key).checked;
    }

    return {
      version: 2,
      settings,
      blocks,
    };
  }

  // Validate imported data before replacing
  // the user's current circuit.

  function restore(data) {

    const readFlag = (v) => {

      if (v !== undefined && typeof v !== "boolean") {
        throw Error("Invalid label setting.");
      }

      return v !== false;
    };
    const validText = (v) => typeof v === "string" && v.length <= 24;

    const s = data?.settings;
    const b = data?.blocks;

    if (
      data?.version !== 2 ||
      !s ||
      !Array.isArray(b) ||
      b.length > limits.sections
    ) {
      throw Error("Unsupported or invalid circuit file.");
    }

    for (const [key, opts] of Object.entries(selectFields)) {
      if (!opts.includes(s[key])) {
        throw Error("Invalid circuit settings.");
      }
    }

    for (const key of checkFields) {
      if (typeof s[key] !== "boolean" &&
          !(optionalChecks.includes(key) && s[key] === undefined)) {
        throw Error("Invalid circuit settings.");
      }
    }

    for (const key of textFields) {
      if (!validText(s[key])) {
        throw Error("Invalid circuit settings.");
      }
    }

    let n = 0;

    const clean = b.map((g) => {
      if (
        !g ||
        typeof g.volt !== "boolean" ||
        !Array.isArray(g.branches) ||
        !g.branches.length ||
        g.branches.length > limits.branches
      ) {
        throw Error("Invalid sections.");
      }

      return {
        volt: g.volt,
        showV: readFlag(g.showV),

        branches: g.branches.map((br) => {
          if (
            !br ||
            typeof br.amp !== "boolean" ||
            !Array.isArray(br.parts) ||
            !br.parts.length ||
            br.parts.length > limits.parts
          ) {
            throw Error("Invalid branches.");
          }

          return {
            amp: br.amp,
            showA: readFlag(br.showA),

            parts: br.parts.map((p) => {
              if (
                !p ||
                !Object.hasOwn(types, p.type) ||
                !validText(p.r) ||
                !validText(p.label) ||
                typeof p.volt !== "boolean" ||
                ++n > limits.total
              ) {
                throw Error("Invalid components.");
              }

              return {
                type: p.type,
                r: p.r,
                label: p.label,
                volt: p.volt,
                showV: readFlag(p.showV),
                showLabel: readFlag(p.showLabel),
                showValue: readFlag(p.showValue),
              };
            }),
          };
        }),
      };
    });

    blocks = clean;

    for (const key of [...Object.keys(selectFields), ...textFields]) {
      $(key).value = s[key];
    }

    for (const key of checkFields) {
      $(key).checked = s[key] !== false;
    }

    builder();
    render();
  }

  // ========================================
  // FILE DOWNLOAD HELPER
  // ========================================

  function save(blob, name) {
    const url = URL.createObjectURL(blob);

    const a = el("a");

    a.href = url;
    a.download = name;

    document.body.append(a);

    a.click();
    a.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 2000);
  }

  // ========================================
  // BROWSER STORAGE
  // ========================================

  $("save-local").onclick = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(snapshot()));

      saveStatus("Saved in this browser (replaces the previous save).");
    } catch {
      saveStatus(
        "Browser storage unavailable. Download editable JSON instead.",
      );
    }
  };

  $("load-local").onclick = () => {
    try {
      const raw = localStorage.getItem(storageKey);

      if (!raw) {
        saveStatus("No saved circuit in this browser.");

        return;
      }

      restore(JSON.parse(raw));

      saveStatus("Saved circuit loaded.");
    } catch (e) {
      saveStatus("Could not load: " + e.message);
    }
  };

  // ========================================
  // JSON EXPORT AND IMPORT
  // ========================================

  $("save-file").onclick = () => {
    save(
      new Blob([JSON.stringify(snapshot(), null, 2)], {
        type: "application/json",
      }),
      "circuit.json",
    );

    saveStatus("Editable circuit exported.");
  };

  $("load-file").onclick = () => {
    $("file").click();
  };

  $("file").onchange = async () => {
    const f = $("file").files[0];

    if (!f) return;

    try {
      if (f.size > 100000) {
        throw Error("File too large.");
      }

      restore(JSON.parse(await f.text()));

      saveStatus("Circuit file loaded.");
    } catch (e) {
      saveStatus("Could not load: " + e.message);
    } finally {
      $("file").value = "";
    }
  };

  // ========================================
  // PNG EXPORT
  // ========================================

  async function pngBlob() {
    const d = diagram(solve(), $("background").value === "transparent");

    const url = URL.createObjectURL(
      new Blob([d.svg], {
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

      const scale = Math.min(3, 4096 / Math.max(d.W, d.H));

      const canvas = el("canvas");

      canvas.width = Math.ceil(d.W * scale);
      canvas.height = Math.ceil(d.H * scale);

      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw Error("Canvas unavailable");
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      return await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(Error("PNG failed"))),
          "image/png",
        );
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function exportImage(copy) {
    if (exporting || !blocks.length) return;

    if (copy && (!navigator.clipboard?.write || !window.ClipboardItem)) {
      status("Image clipboard unavailable. Download PNG instead.");

      return;
    }

    exporting = true;

    render();

    try {
      if (copy) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "image/png": pngBlob(),
          }),
        ]);
      } else {
        save(await pngBlob(), "circuit-diagram.png");
      }

      status(copy ? "Image copied." : "PNG downloaded.");
    } catch {
      status(
        copy
          ? "Could not copy image. Download PNG instead."
          : "PNG export failed. Try SVG.",
      );
    } finally {
      exporting = false;

      render();
    }
  }

  // ========================================
  // SVG EXPORT
  // ========================================

  $("svg").onclick = () => {
    if (blocks.length) {
      save(
        new Blob(
          [diagram(solve(), $("background").value === "transparent").svg],
          {
            type: "image/svg+xml;charset=utf-8",
          },
        ),
        "circuit-diagram.svg",
      );

      status("SVG downloaded.");
    }
  };

  $("png").onclick = () => exportImage(false);

  $("copy").onclick = () => exportImage(true);

  // ========================================
  // FULL-SCREEN PREVIEW
  // ========================================

  $("fullscreen").onclick = async () => {
    try {
      if (!$("preview").requestFullscreen) {
        throw Error();
      }

      await $("preview").requestFullscreen();
    } catch {
      status(
        "Full screen unavailable in this browser. Use preview zoom instead.",
      );
    }
  };

  // ========================================
  // BUTTONS AND CONTROLS
  // ========================================

  document.querySelectorAll("[data-cd-preset]").forEach((b) => {
    b.onclick = () => preset(b.dataset.cdPreset);
  });

  $("add-series").onclick = () => change(() => blocks.push(group(branch())));

  $("add-parallel").onclick = () =>
    change(() => blocks.push(group(branch(), branch())));

  $("clear").onclick = () => change(() => (blocks = []));

  [...Object.keys(selectFields), ...checkFields].forEach((id) => {
    $(id).addEventListener("change", render);
  });

  textFields.forEach((id) => {
    $(id).addEventListener("input", render);
  });

  // ========================================
  // INITIALISE
  // ========================================

  preset("series");
})();
