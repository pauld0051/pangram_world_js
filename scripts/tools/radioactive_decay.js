/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById("rd-" + id);

  const symbols =
    "n H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og".split(
      " ",
    );

  // ========================================
  // DECAY RULES
  // Name, change in A, change in Z,
  // particle, neutrino
  // ========================================

  const modes = {
    a: ["Alpha decay", -4, -2, "{}^{4}_{2}\\mathrm{He}", ""],

    bm: [
      "Beta-minus decay",
      0,
      1,
      "{}^{\\hphantom{-}0}_{-1}\\mathrm{e}",
      "\\bar{\\nu}_{e}",
    ],

    bp: [
      "Beta-plus decay",
      0,
      -1,
      "{}^{\\hphantom{+}0}_{+1}\\mathrm{e}",
      "\\nu_e",
    ],

    g: ["Gamma emission", 0, 0, "{}^{0}_{0}\\gamma", ""],

    n: ["Neutron emission", -1, 0, "{}^{1}_{0}\\mathrm{n}", ""],

    p: ["Proton emission", -1, -1, "{}^{1}_{1}\\mathrm{p}", ""],

    ec: [
      "Electron capture",
      0,
      -1,
      "{}^{\\hphantom{-}0}_{-1}\\mathrm{e}",
      "\\nu_e",
    ],

    bn: [
      "Beta-delayed neutron emission",
      -1,
      1,
      "{}^{\\hphantom{-}0}_{-1}\\mathrm{e}+{}^{1}_{0}\\mathrm{n}",
      "\\bar{\\nu}_{e}",
    ],
  };

  // ========================================
  // LOAD EMBEDDED NUCLEAR DATA
  // ========================================

  const key = (e) => `${e.m}:${e.z}:${e.a}`;

  const pool = [];

  const source = JSON.parse($("data").textContent);

  for (const [m, text] of Object.entries(source)) {
    for (const group of text.trim().split(/\s+/)) {
      const [zText, ranges] = group.split(":");

      const z = Number(zText);

      for (const range of ranges.split(",")) {
        const [start, end = start] = range.split("-").map(Number);

        for (let a = start; a <= end; a++) {
          const [, da, dz] = modes[m];

          if (!symbols[z] || !symbols[z + dz] || a < z || a + da < z + dz) {
            throw Error("Invalid decay data");
          }

          pool.push({ a, z, m });
        }
      }
    }
  }

  pool.sort((x, y) => x.z - y.z || x.a - y.a || x.m.localeCompare(y.m));

  // ========================================
  // NATURAL AND HISTORICAL DECAY SERIES
  // ========================================

  // Explicit principal routes, with familiar
  // alternative branches.
  // Each pair represents parent A:Z.
  // Only documented library entries are used.

  const chainData = {
    u238: "238:92 234:90 234:91 234:92 230:90 226:88 222:86 218:84 214:82 214:83 214:84 210:82 210:83 210:84 218:85 210:81 206:81",

    u235: "235:92 231:90 231:91 227:89 227:90 223:87 223:88 219:86 215:84 211:82 211:83 211:84 207:81",

    th232:
      "232:90 228:88 228:89 228:90 224:88 220:86 216:84 212:82 212:83 212:84 208:81",

    np237:
      "237:93 233:91 233:92 229:90 225:88 225:89 221:87 217:85 213:83 213:84 209:81 209:82 209:83",
  };

  const chains = Object.fromEntries(
    Object.entries(chainData).map(([k, v]) => [k, new Set(v.split(" "))]),
  );

  // ========================================
  // FAMILIAR CLASSROOM ISOTOPES
  // ========================================

  const familiar = new Set(
    "3:1 7:4 8:4 10:4 14:6 22:11 24:11 32:15 35:16 40:19 42:19 45:20 51:24 55:26 57:27 60:27 63:28 64:29 67:31 85:36 89:38 90:38 90:39 99:42 99:43 111:49 113:49 115:49 125:53 131:53 133:54 137:55 137:56 153:62 177:71 192:77 198:79 210:84 222:86 226:88 241:95".split(
      " ",
    ),
  );

  const parentKey = (e) => `${e.a}:${e.z}`;

  const terminal = {
    u238: "206:82",
    u235: "207:82",
    th232: "208:82",
    np237: "205:81",
  };

  const inChain = (e, chain) => {
    const [, da, dz] = modes[e.m];

    const daughter = `${e.a + da}:${e.z + dz}`;

    return (
      ["a", "bm"].includes(e.m) &&
      chains[chain].has(parentKey(e)) &&
      (chains[chain].has(daughter) || daughter === terminal[chain])
    );
  };

  // ========================================
  // VALIDATE NUCLEON AND CHARGE CONSERVATION
  // ========================================

  const emitted = {
    a: [4, 2],
    bm: [0, -1],
    bp: [0, 1],
    g: [0, 0],
    n: [1, 0],
    p: [1, 1],
    ec: [0, -1],
    bn: [1, -1],
  };

  if (new Set(pool.map(key)).size !== pool.length) {
    throw Error("Duplicate decay records");
  }

  for (const e of pool) {
    const [, da, dz] = modes[e.m];

    const [pa, pz] = emitted[e.m];

    const sign = e.m === "ec" ? -1 : 1;

    if (da + sign * pa !== 0 || dz + sign * pz !== 0) {
      throw Error("Unbalanced equation data");
    }
  }

  // ========================================
  // APPLICATION STATE
  // ========================================

  let current = null;
  let blank = "";
  let revealed = false;

  let questions = [];

  const blanks = ["parent", "daughter", "particle", "mass", "atomic", "symbol"];

  const missingNames = {
    parent: "parent nuclide",
    daughter: "daughter nuclide",
    particle: "emitted or captured particle(s)",
    mass: "mass number (A)",
    atomic: "atomic / charge number (Z)",
    symbol: "element symbol",
  };

  const box = "\\boxed{\\;?\\;}";

  // ========================================
  // NUCLEAR NOTATION AND LATEX
  // ========================================

  const meta = (e) => e.m === "g" && ![26, 28].includes(e.z);

  const excited = (e) => e.m === "g" && !meta(e);

  function nuclide(a, z, state = "", hide = "") {
    const mass = String(a);
    const atomic = String(z);

    let A = mass;
    let Z = atomic;

    const X = hide === "symbol" ? box : `\\mathrm{${symbols[z]}}`;

    if (hide === "mass") {
      A = "\\hphantom{000}\\mathllap{\\boxed{\\scriptstyle ?}}";
      Z = `\\hphantom{000}\\mathllap{${atomic}}`;
    } else if (hide === "atomic") {
      A = `\\hphantom{000}\\mathllap{${mass}}`;
      Z = "\\hphantom{000}\\mathllap{\\boxed{\\scriptstyle ?}}";
    } else if (state === "m") {
      A = `${mass}\\mathrm{m}`;
      Z = `\\phantom{${A}}\\mathllap{${atomic}}`;
    } else {
      const difference = mass.length - atomic.length;

      if (difference > 0) {
        Z = `\\phantom{${"1".repeat(difference)}}${atomic}`;
      }
    }

    return `{}^{${A}}_{${Z}}${X}${state === "*" ? "^{*}" : ""}`;
  }

  function equation(e, hide = "", neutrinos = true) {
    const [, da, dz, particle, nu] = modes[e.m];

    const left =
      hide === "parent"
        ? box
        : nuclide(e.a, e.z, meta(e) ? "m" : excited(e) ? "*" : "");

    const right =
      hide === "daughter" ? box : nuclide(e.a + da, e.z + dz, "", hide);

    const radiation = hide === "particle" ? box : particle;

    // Electron capture has an electron
    // on the reactant side.

    return (
      (e.m === "ec"
        ? `${left}+${radiation}\\longrightarrow ${right}`
        : `${left}\\longrightarrow ${right}+${radiation}`) +
      (neutrinos && nu ? `+${nu}` : "")
    );
  }

  function renderMath(target, tex) {
    target.textContent = tex;

    if (window.katex) {
      window.katex.render(tex, target, {
        throwOnError: false,
        displayMode: false,
      });
    }
  }

  // ========================================
  // LIBRARY FILTERING
  // ========================================

  function eligible() {
    const lib = $("library").value;

    const m = $("type").value;

    return pool.filter(
      (e) =>
        (m === "all" || e.m === m) &&
        (lib === "all" ||
          (lib === "common"
            ? familiar.has(parentKey(e)) ||
              (["bp", "g", "n", "p", "bn"].includes(e.m) &&
                (e.m === "bp" || e.m === "g" || e.a <= 20)) ||
              Object.keys(chains).some((c) => inChain(e, c))
            : inChain(e, lib))),
    );
  }

  function label(e) {
    return `${symbols[e.z]}-${e.a}${meta(e) ? "m" : excited(e) ? "*" : ""} · ${modes[e.m][0]}`;
  }

  // ========================================
  // RANDOM EQUATION SELECTION
  // ========================================

  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function draw(list) {
    if (!$("mix").checked) {
      return pick(list);
    }

    // Select a decay type before selecting
    // an isotope. This prevents alpha and
    // beta-minus dominating every exercise.

    const kinds = [...new Set(list.map((e) => e.m))];

    const m = pick(kinds);

    return pick(list.filter((e) => e.m === m));
  }

  function chooseBlank() {
    return $("blank").value === "random" ? pick(blanks) : $("blank").value;
  }

  // ========================================
  // MANUAL ISOTOPE SEARCH
  // ========================================

  function manualMatches(list) {
    const q = $("isotope-search")
      .value.toLowerCase()
      .replace(/[^a-z0-9]/g, "");

    if (!q) return list;

    return list.filter((e) => {
      const x = symbols[e.z].toLowerCase();

      const a = String(e.a);

      if (/^[a-z]+$/.test(q)) {
        return x === q;
      }

      if (/^\d+$/.test(q)) {
        return a === q;
      }

      return (
        q === x + a ||
        q === a + x ||
        q === x + a + "m" ||
        q === a + x + "m" ||
        q === a + "m" + x
      );
    });
  }

  function updateOptions() {
    const list = eligible();

    const manual = $("mode").value === "manual";

    const matches = manual ? manualMatches(list) : list;

    $("count").textContent =
      `${list.length.toLocaleString("en-GB")} matching transformations · ${pool.length.toLocaleString("en-GB")} in the full library`;

    $("isotope").replaceChildren();

    for (const e of matches) {
      $("isotope").add(new Option(label(e), key(e)));
    }

    $("manual-controls").hidden = !manual;

    $("generate").disabled = !list.length;

    $("next").disabled = !matches.length;

    $("next").textContent = manual ? "Build equation" : "New equation";
  }

  function next() {
    const list =
      $("mode").value === "manual" ? manualMatches(eligible()) : eligible();

    if (!list.length) {
      current = null;

      show();

      return;
    }

    if ($("mode").value === "manual") {
      current = list.find((e) => key(e) === $("isotope").value) || list[0];
    } else {
      current = draw(
        list.length > 1
          ? list.filter((e) => !current || key(e) !== key(current))
          : list,
      );
    }

    blank = $("mode").value === "practice" ? chooseBlank() : "";

    revealed = false;

    show();
  }

  // ========================================
  // LIVE EQUATION PREVIEW
  // ========================================

  function show() {
    $("feedback").textContent = "";

    $("solution").hidden = true;

    $("reveal").hidden = !current || !blank;

    for (const id of ["copy", "png", "copy-png"]) {
      $(id).disabled = !current;
    }

    if (!current) {
      $("equation").textContent = "No matching equations";

      $("latex").value = "";

      $("prompt").textContent = "Choose another decay type or library.";

      return;
    }

    const hide = revealed ? "" : blank;

    const tex = equation(current, hide, $("neutrino").checked);

    renderMath($("equation"), tex);

    $("latex").value = tex;

    $("prompt").textContent = hide
      ? `Complete the missing ${missingNames[hide]}.`
      : "Balanced nuclear equation.";

    $("reveal").textContent = revealed ? "Hide answer" : "Reveal answer";

    // Do not display conservation results
    // that would reveal a hidden answer.

    if (hide) return;

    const e = current;

    const [name, da, dz] = modes[e.m];

    const [pa, pz] = emitted[e.m];

    $("solution").hidden = false;

    $("mode-name").textContent = name + " · conservation check";

    const leftA = e.a;

    const leftZ = e.z + (e.m === "ec" ? pz : 0);

    const rightA = e.a + da + (e.m === "ec" ? 0 : pa);

    const rightZ = e.z + dz + (e.m === "ec" ? 0 : pz);

    $("a-check").textContent = `Nucleon number: ${leftA} = ${rightA}`;

    $("z-check").textContent = `Charge number: ${leftZ} = ${rightZ}`;

    $("explanation").textContent =
      `Daughter change: ΔA = ${da}, ΔZ = ${dz}. ` +
      (e.m === "g"
        ? "The excited parent loses energy, not nucleons or charge."
        : e.m === "ec"
          ? "The captured electron is on the reactant side."
          : e.m === "bn"
            ? "Beta decay is followed by neutron emission; this is the net equation."
            : "The daughter symbol follows from its atomic number.");
  }

  // ========================================
  // COPY LATEX
  // ========================================

  async function copy(text, feedback, fallback) {
    try {
      await navigator.clipboard.writeText(text);

      feedback.textContent = "Copied.";
    } catch {
      if (fallback) {
        fallback.focus();
        fallback.select();
      }

      feedback.textContent = fallback
        ? "Clipboard unavailable. Text selected for manual copying."
        : "Clipboard unavailable. Use the printable worksheet instead.";
    }
  }

  // ========================================
  // PNG IMAGE EXPORT
  // ========================================

  // The image contains the visible equation,
  // not its hidden answer.

  async function imageBlob() {
    if (!window.htmlToImage || !window.katex) {
      throw Error("Image export unavailable");
    }

    await document.fonts.ready;

    const blob = await window.htmlToImage.toBlob($("equation"), {
      pixelRatio: 3,

      backgroundColor: $("transparent").checked ? "transparent" : "#ffffff",
    });

    if (!blob) {
      throw Error("PNG export failed");
    }

    return blob;
  }

  async function exportImage(toClipboard) {
    if (!current) return;

    $("feedback").textContent = "Preparing PNG…";

    try {
      if (toClipboard) {
        if (!navigator.clipboard?.write || !window.ClipboardItem) {
          throw Error("Clipboard unavailable");
        }

        await navigator.clipboard.write([
          new ClipboardItem({
            "image/png": imageBlob(),
          }),
        ]);
      } else {
        const url = URL.createObjectURL(await imageBlob());

        const a = document.createElement("a");

        a.href = url;

        a.download = "radioactive-decay.png";

        document.body.append(a);

        a.click();

        a.remove();

        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }

      $("feedback").textContent = toClipboard
        ? "PNG copied."
        : "PNG downloaded.";
    } catch {
      $("feedback").textContent =
        "Image export unavailable. Copy the LaTeX or try downloading the PNG.";
    }
  }

  // ========================================
  // WORKSHEET GENERATOR
  // ========================================

  // Questions are drawn without replacement.
  // Changing the settings afterwards does not
  // change a previously generated worksheet.

  function generate() {
    const list = eligible();

    if (!list.length) return;

    const requested = Number($("length").value);

    const count = Math.min(
      30,
      Math.max(1, Number.isFinite(requested) ? Math.floor(requested) : 10),
    );

    $("length").value = count;

    const remaining = [...list];

    questions = [];

    for (let i = 0; i < Math.min(count, list.length); i++) {
      const e = draw(remaining);

      remaining.splice(remaining.indexOf(e), 1);

      const hide = chooseBlank();

      const neutrinos = $("neutrino").checked;

      questions.push({
        question: equation(e, hide, neutrinos),

        answer: equation(e, "", neutrinos),

        prompt: `Find the ${missingNames[hide]}.`,
      });
    }

    $("questions").replaceChildren();

    $("answers").replaceChildren();

    for (const q of questions) {
      for (const [id, tex] of [
        ["questions", q.question],
        ["answers", q.answer],
      ]) {
        const li = document.createElement("li");

        const math = document.createElement("div");

        math.className = "rd-sheet-math";

        if (id === "questions") {
          const p = document.createElement("span");

          p.textContent = q.prompt;

          li.append(p);
        }

        renderMath(math, tex);

        li.append(math);

        $(id).append(li);
      }
    }

    $("worksheet-controls").hidden = false;

    $("print").hidden = false;

    $("show-key").checked = false;

    toggleKey();

    $("sheet-feedback").textContent =
      questions.length < count
        ? `Only ${questions.length} distinct equations match the filters.`
        : `${questions.length} distinct questions generated.`;
  }

  function toggleKey() {
    $("key").hidden = !$("show-key").checked;

    $("print").classList.toggle("rd-print-key", $("show-key").checked);
  }

  function worksheetLatex(answer) {
    return (
      "\\begin{aligned}\n" +
      questions
        .map((q, i) => `${i + 1}.\\quad & ${answer ? q.answer : q.question}`)
        .join("\\\\[12pt]\n") +
      "\n\\end{aligned}"
    );
  }

  // ========================================
  // EVENT LISTENERS
  // ========================================

  for (const id of ["library", "type", "mode"]) {
    $(id).addEventListener("change", () => {
      updateOptions();

      next();
    });
  }

  $("isotope").addEventListener("change", next);

  $("isotope-search").addEventListener("input", () => {
    updateOptions();
    next();
  });

  $("blank").addEventListener("change", () => {
    if (current && $("mode").value === "practice") {
      blank = chooseBlank();

      revealed = false;

      show();
    }
  });

  $("neutrino").addEventListener("change", show);

  $("next").addEventListener("click", next);

  $("reveal").addEventListener("click", () => {
    revealed = !revealed;

    show();
  });

  $("copy").addEventListener("click", () =>
    copy($("latex").value, $("feedback"), $("latex")),
  );

  $("png").addEventListener("click", () => exportImage(false));

  $("copy-png").addEventListener("click", () => exportImage(true));

  $("generate").addEventListener("click", generate);

  $("show-key").addEventListener("change", toggleKey);

  $("copy-questions").addEventListener("click", () =>
    copy(worksheetLatex(false), $("sheet-feedback")),
  );

  $("copy-answers").addEventListener("click", () =>
    copy(worksheetLatex(true), $("sheet-feedback")),
  );

  $("print-button").addEventListener("click", () => window.print());

  // ========================================
  // INITIALISE
  // ========================================

  updateOptions();

  next();
})();
