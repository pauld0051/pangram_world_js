/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis. All rights reserved.
 * One-off worked LaTeX migration. Dry run unless --apply is supplied.
 */
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

const root = process.cwd();
const raw = String.raw;
const recipes = {
  average: raw`v=\frac{@s}{@!t}
s=@v\cdot @t
t=\frac{@s}{@!v}`,
  spring: raw`T=2\pi\sqrt{\frac{@m}{@!k}}
m=@k\left(\frac{@T}{2\pi}\right)^2
k=@m\left(\frac{2\pi}{@!T}\right)^2`,
  period: raw`f=\frac{1}{@!T}
f=\frac{@omega}{2\pi}
T=\frac{1}{@!f}
T=\frac{2\pi}{@!omega}
omega=\frac{2\pi}{@!T}
omega=2\pi\cdot @f`,
  stokes: raw`Fd=6\pi\cdot @eta\cdot @r\cdot @v
eta=\frac{@Fd}{6\pi\cdot @!r\cdot @!v}
r=\frac{@Fd}{6\pi\cdot @!eta\cdot @!v}
v=\frac{@Fd}{6\pi\cdot @!eta\cdot @!r}`,
  buoyancy: raw`Fb=@rho\cdot @V\cdot @g
rho=\frac{@Fb}{@!V\cdot @!g}
V=\frac{@Fb}{@!rho\cdot @!g}
g=\frac{@Fb}{@!rho\cdot @!V}`,
  gravity: raw`F=@m\cdot @g
m=\frac{@F}{@!g}
g=\frac{@F}{@!m}`,
  resistivity: raw`R=\frac{@rho\cdot @L}{@!A}
rho=\frac{@R\cdot @A}{@!L}
L=\frac{@R\cdot @A}{@!rho}
A=\frac{@rho\cdot @L}{@!R}
diameter=2\sqrt{\frac{@A}{\pi}}
radius=\sqrt{\frac{@A}{\pi}}`,
  hooke: raw`F=@m\cdot @g
m=\frac{@F}{@!g}
F=@k\cdot @x
x=\frac{@F}{@!k}
k=\frac{@F}{@!x}
E=\frac{1}{2}\cdot @k\cdot @x^2
E=\frac{1}{2}\cdot @F\cdot @x
E=\frac{@F^2}{2\cdot @!k}
x=\sqrt{\frac{2\cdot @E}{@!k}}
k=\frac{2\cdot @E}{@!x^2}
x=\frac{2\cdot @E}{@!F}
F=\frac{2\cdot @E}{@!x}
F=\sqrt{2\cdot @E\cdot @k}
k=\frac{@F^2}{2\cdot @!E}`,
  newton: raw`F=@m\cdot @a
a=\frac{@F}{@!m}
m=\frac{@F}{@!a}
p=@F\cdot @t
F=\frac{@p}{@!t}
t=\frac{@p}{@!F}`,
  static: raw`N=@m\cdot @g
m=\frac{@N}{@!g}
W=@N
limit=@mu\cdot @N
minimumMu=\frac{@F}{@!N}
actual=@F`,
  kinetic: raw`N=@m\cdot @g
m=\frac{@N}{@!g}
W=@N
F=@m\cdot @a+@direction\cdot @mu\cdot @N
mu=\frac{@direction\left(@F-@m\cdot @a\right)}{@!N}
a=\frac{@F-@direction\cdot @mu\cdot @N}{@!m}
fk=@mu\cdot @N
net=@F-@direction\cdot @fk`,
  projectile: raw`u=\frac{@ux}{\cos(@theta^\circ)}
u=\frac{@uy}{\sin(@theta^\circ)}
u=\sqrt{@ux^2+@uy^2}
ux=@u\cdot \cos(@theta^\circ)
uy=@u\cdot \sin(@theta^\circ)
uy=\sqrt{@u^2-@ux^2}
ux=\sqrt{@u^2-@uy^2}
theta=\frac{180}{\pi}\operatorname{atan2}(@uy,@ux)
tPeak=\frac{@uy}{@!g}
tFlight=\frac{@uy+\sqrt{\max(0,@uy^2-2\cdot @g\cdot(@yL-@y0))}}{@!g}
range=@ux\cdot @tFlight
yMax=@y0+\frac{@uy^2}{2\cdot @!g}
vyFinal=-\sqrt{\max(0,@uy^2-2\cdot @g\cdot(@yL-@y0))}
impactSpeed=\sqrt{@ux^2+@vyFinal^2}
impactAngle=\frac{180}{\pi}\operatorname{atan2}(@vyFinal,@ux)`,
};

const symbols = {
  Fd: "F_d",
  Fb: "F_b",
  rho: raw`\rho`,
  eta: raw`\eta`,
  omega: raw`\omega`,
  p: raw`\Delta p`,
  limit: raw`F_{s,\max}`,
  actual: "F_s",
  minimumMu: raw`\mu_{s,\min}`,
  mu: raw`\mu`,
  direction: raw`\sigma`,
  fk: "F_k",
  net: "F_{net}",
  diameter: "d",
  radius: "r",
  theta: raw`\theta`,
  ux: "u_x",
  uy: "u_y",
  tPeak: "t_{peak}",
  tFlight: "t_{flight}",
  range: "R",
  y0: "y_0",
  yL: "y_L",
  yMax: "y_{max}",
  vyFinal: "v_y",
  impactSpeed: "v",
  impactAngle: raw`\theta_{impact}`,
};

const units = {
  F: "N",
  Fd: "N",
  Fb: "N",
  N: "N",
  W: "N",
  limit: "N",
  actual: "N",
  fk: "N",
  net: "N",
  m: "kg",
  k: raw`N\,m^{-1}`,
  E: "J",
  r: "m",
  x: "m",
  s: "m",
  L: "m",
  diameter: "m",
  radius: "m",
  T: "s",
  t: "s",
  f: "Hz",
  omega: raw`rad\,s^{-1}`,
  v: raw`m\,s^{-1}`,
  a: raw`m\,s^{-2}`,
  g: raw`m\,s^{-2}`,
  p: raw`kg\,m\,s^{-1}`,
  eta: raw`Pa\,s`,
  rho: raw`kg\,m^{-3}`,
  V: "m^3",
  R: raw`\Omega`,
  A: "m^2",
  u: raw`m\,s^{-1}`,
  ux: raw`m\,s^{-1}`,
  uy: raw`m\,s^{-1}`,
  vyFinal: raw`m\,s^{-1}`,
  impactSpeed: raw`m\,s^{-1}`,
  tPeak: "s",
  tFlight: "s",
  range: "m",
  y0: "m",
  yL: "m",
  yMax: "m",
};

// These two functions become a shared browser module.

function clearWorking(form) {
  try {
    form.ownerDocument.getElementById("pw-worked-solution")?.remove();
  } catch (error) {
    console.warn("Worked LaTeX clearing:", error);
  }
}

function showWorking(form, recipe, known, values, format) {
  clearWorking(form);

  try {
    const doc = form.ownerDocument;
    const panel = doc.createElement("section");

    panel.id = "pw-worked-solution";
    panel.className = "d-grid gap-2 mt-3";

    const ready = Object.fromEntries(
      Object.entries(known).filter(([, n]) => Number.isFinite(n)),
    );

    const derived = Object.keys(values).filter(
      (k) => Number.isFinite(values[k]) && !Object.hasOwn(ready, k),
    );

    const sym = (k) => symbols[k] || k;
    const pattern = /@(!?)([A-Za-z][A-Za-z0-9]*)/g;

    const rules = recipes[recipe].split("\n").map((line) => {
      const [key, expression] = line.split("=");

      return {
        key,
        expression,
        refs: [...expression.matchAll(pattern)],
      };
    });

    let count = 0;

    for (let pass = 0; pass <= derived.length; pass++) {
      const before = count;

      for (const { key, expression, refs } of rules) {
        if (!derived.includes(key) || Object.hasOwn(ready, key)) continue;

        if (
          !refs.every(
            ([, bang, k]) =>
              Number.isFinite(ready[k]) && (!bang || ready[k] !== 0),
          )
        )
          continue;

        const formula = expression.replace(pattern, (_, bang, k) => sym(k));

        const substitution = expression.replace(pattern, (_, bang, k) =>
          latexNumber(String(Number(ready[k].toPrecision(15))), true),
        );

        const unit =
          key === "theta" || key === "impactAngle"
            ? "{}^{\\circ}"
            : recipe === "resistivity" && key === "rho"
              ? "\\Omega\\,\\mathrm{m}"
              : units[key]
                ? "\\mathrm{" + units[key] + "}"
                : "";

        appendWorkedLatex(
          panel,
          buildWorkedLatex({
            symbol: sym(key),
            formula,
            substitution,
            result: format(key, values[key]),
            unit,
          }),
        );

        ready[key] = values[key];
        count++;
      }

      if (before === count) break;
    }

    if (!derived.length) return;

    const note = doc.createElement("p");

    note.className = "small text-muted mb-0";

    note.textContent =
      "Worked solution in SI units" +
      (recipe === "projectile"
        ? " (angles in degrees)."
        : recipe === "kinetic"
          ? " (right positive; σ is +1 for rightward motion and −1 for leftward motion)."
          : ".");

    if (count < derived.length) {
      note.textContent +=
        " Some special-case results do not have a numerical substitution here.";
    }

    panel.prepend(note);
    form.after(panel);
  } catch (error) {
    console.warn("Worked LaTeX unavailable:", error);
  }
}

const shared = [
  "/* Pangram World. Copyright © 2026 Paul S. Davis. All rights reserved. */",
  'import { latexNumber, buildWorkedLatex, appendWorkedLatex } from "./worked_latex.js";',
  "const recipes = " + JSON.stringify(recipes) + ";",
  "const symbols = " + JSON.stringify(symbols) + ";",
  "const units = " + JSON.stringify(units) + ";",
  "export " + clearWorking.toString(),
  "export " + showWorking.toString(),
  "",
].join("\n");

const precision = (digits) =>
  '(k,n) => n === 0 ? "0" : sig.checked && ' +
  digits +
  " > 0 ? formatToSigFigs(n, " +
  digits +
  ") : formatPlainNumber(n)";

const linked =
  '(k,n) => n === 0 ? "0" : sig.checked ? formatToSigFigs(n, Math.min(15, findLeastSigFigs(sources[k].map(p => entries[p].raw)))) : formatPlainNumber(n)';

const call = (recipe, known, values, formatter) =>
  'showWorking(form, "' +
  recipe +
  '", ' +
  known +
  ", " +
  values +
  ", " +
  formatter +
  ");";

const result = (recipe) =>
  call(recipe, "known", "{...known, [k]: result.value}", precision("digits"));

const missing = (recipe) => call(recipe, "known", "values", precision("sf"));

const files = [
  [
    "a_0/a.1.0_average_velocity",
    "3651b4cebcbc1849",
    "clearResult",
    "locked = missing;",
    missing("average"),
  ],

  [
    "c_0/c.1.3_spring",
    "6b33952dcb5b4355",
    "clearResult",
    "locked = missing;",
    missing("spring"),
  ],

  [
    "c_0/c.1.2_period",
    "ac8e2f00b713cc4f",
    "clearOutputs",
    "const outputs = {};",
    call("period", "{[source]: entry.si}", "result", precision("digits")),
  ],

  [
    "a_0/a.2.1f_stokes_drag",
    "4bc4dcfbb5044905",
    "clearResult",
    "locked = k;",
    result("stokes"),
  ],

  [
    "a_0/a.2.5_buoyant_force",
    "92339ec02d721f73",
    "clearResult",
    "locked = k;",
    result("buoyancy"),
  ],

  [
    "a_0/a.2.6_force_due_to_gravity",
    "f4add88e4ab7d7ef",
    "clearResult",
    "locked = k;",
    result("gravity"),
  ],

  [
    "a_0/a.2.3_hookes_law",
    "9a1a0704d16d78f4",
    "clearResults",
    'const missing = ["m", "F", "x", "k", "E"].filter(',
    call("hooke", "known", "values", linked),
    true,
  ],

  [
    "a_0/a.2.9_newtons_second_law",
    "99fe49e7d0bb8082",
    "clearResults",
    "const missing = keys.filter((k) => !Object.hasOwn(values, k));",
    call("newton", "known", "values", linked),
    true,
  ],

  [
    "b_0/b.5.2_resistivity",
    "f7f02f78b8407beb",
    "clearResult",
    'const label = k === "A" ? geometryLabels[mode] : names[k];',
    'showWorking(form, "resistivity", known, {...known,[k]:result.value, ...(k === "A" && mode !== "area" ? {[mode]:areaToGeometry(result.value,mode,"m")} : {})}, (key,n) => format(n,raws));',
    true,
  ],

  [
    "a_0/a.2.1a_static_friction_horizontal",
    "db0c7bfdfe2830fd",
    "clearOutputs",
    "draw(N, F, r.actual, right);",
    'showWorking(form, "static", {m:m?.si,N:normal?.si,g:g?.si,mu:mu?.si,F}, {N,m:m?.si ?? (g ? N/g.si : null),W:N,limit:r.limit,minimumMu:r.minimumMu,actual:r.actual}, (key,n) => format(n,key==="actual"?[force?.raw]:key==="minimumMu"?[...nSources,force?.raw]:key==="limit"?[...nSources,mu?.raw]:key==="m"?[normal?.raw,g?.raw]:nSources));',
  ],

  [
    "a_0/a.2.1b_kinetic_friction_horizontal",
    "797167c49f2229f1",
    "clearResults",
    "if (!r.complete) {",
    'showWorking(form, "kinetic", {m:m?.si,N:N?.si,g:g.si,F:signed("F",F),mu:mu?.si,a:signed("a",a),direction}, {m:mass,N:normal,W:normal,F:r.F,mu:r.mu,a:r.a,fk:r.fk,net:r.net}, (key,n) => format(n,key==="m"?massRaws:["N","W"].includes(key)?normalRaws:key==="fk"&&mu?[...normalRaws,mu.raw]:[...massRaws,...normalRaws,F?.raw,mu?.raw,a?.raw]));',
    true,
  ],

  [
    "a_0/a.2_projectile_motion",
    "73b217f5a79776b3",
    "clearResults",
    "for (const k of outputs) put(k, trajectory[k], allRaws);",
    'showWorking(form, "projectile", Object.fromEntries(Object.entries(known).map(([k,e])=>[k,e.si])), {...resolved,...trajectory}, (k,n)=>{const digits=Math.min(15,findLeastSigFigs(launchKeys.includes(k)?launchRaws:allRaws));return ' +
      precision("digits").split(" => ")[1] +
      ";});",
  ],
];

const apply = process.argv.includes("--apply");

if (process.argv.slice(2).some((a) => a !== "--apply")) {
  throw Error("Use no arguments for a preview, or --apply.");
}

const util = path.join(root, "scripts/utils/worked_latex.js");

if (
  !fs.existsSync(util) ||
  !["latexNumber", "buildWorkedLatex", "appendWorkedLatex"].every((k) =>
    fs.readFileSync(util, "utf8").includes("export function " + k),
  )
) {
  throw Error(
    "Run in the Pangram World root; the shared worked_latex.js module must already be installed.",
  );
}

const normalize = (s) => s.replace(/\r\n/g, "\n");

const hash = (s) =>
  crypto.createHash("sha256").update(s).digest("hex").slice(0, 16);

const plan = [];

function replaceOnce(s, from, to) {
  if (s.split(from).length !== 2) {
    throw Error("Expected exactly one matching anchor: " + from);
  }

  return s.replace(from, () => to);
}

function syntaxCheck(s) {
  const check = spawnSync(
    process.execPath,
    ["--check", "--input-type=module"],
    { input: s, encoding: "utf8" },
  );

  if (check.status !== 0) {
    throw Error(check.stderr || "Syntax check failed");
  }
}

function prepare(name, expected, transform) {
  const file = path.join(root, "scripts/calculators", name + ".js");

  if (!fs.existsSync(file)) {
    console.log("SKIP missing:", name);
    return;
  }

  const original = fs.readFileSync(file, "utf8");
  const source = normalize(original);

  if (
    source.includes("calculator_worked.js") ||
    source.includes(
      'import { appendWorkedLatex } from "../../utils/worked_latex.js"',
    )
  ) {
    console.log("SKIP already migrated:", name);
    return;
  }

  if (hash(source) !== expected) {
    console.log("SKIP changed since audited ZIP:", name);
    return;
  }

  let next = transform(source);

  syntaxCheck(next);

  if (original.includes("\r\n")) {
    next = next.replace(/\n/g, "\r\n");
  }

  plan.push({ file, original, next });

  console.log("READY:", name);
}

for (const [name, expected, clear, anchor, code, before] of files) {
  prepare(name, expected, (s) => {
    s = replaceOnce(
      s,
      "*/\n",
      '*/\n\nimport { clearWorking, showWorking } from "../../utils/calculator_worked.js";\n',
    );

    s = replaceOnce(
      s,
      "function " + clear + "() {",
      "function " + clear + "() {\n    clearWorking(form);",
    );

    return replaceOnce(
      s,
      anchor,
      before ? code + "\n      " + anchor : anchor + "\n      " + code,
    );
  });
}

prepare("b_0/b.5.3_resistors", "967a552ce5bbfafe", (s) => {
  s = replaceOnce(
    s,
    "*/\n",
    '*/\n\nimport { appendWorkedLatex } from "../../utils/worked_latex.js";\n',
  );

  const start = '      const note = document.createElement("p");';
  const end = '      $("working").append(note, equation, details);';

  const i = s.indexOf(start);
  const j = s.indexOf(end);

  if (
    i < 0 ||
    j < i ||
    s.indexOf(start, i + 1) >= 0 ||
    s.indexOf(end, j + 1) >= 0
  ) {
    throw Error("Resistor working anchors changed.");
  }

  return (
    s.slice(0, i) +
    '      appendWorkedLatex($("working"), latex, {title:"Substitution in ohms"});' +
    s.slice(j + end.length)
  );
});

const helper = path.join(root, "scripts/utils/calculator_worked.js");

if (plan.some((p) => p.next.includes("calculator_worked.js"))) {
  syntaxCheck(shared);

  if (fs.existsSync(helper)) {
    if (normalize(fs.readFileSync(helper, "utf8")) !== shared) {
      throw Error("Existing calculator_worked.js differs. No files written.");
    }
  } else {
    plan.push({ file: helper, original: null, next: shared });
  }
}

console.log(
  "LEFT UNCHANGED: SUVAT, forces on slope, internal resistance, measurement tools, pendulum, electrical power.",
);

console.log(
  plan.length +
    " file(s) ready. " +
    (apply ? "Applying..." : "Dry run only. Nothing written."),
);

if (apply && plan.length) {
  const backup = fs.mkdtempSync(path.join(os.tmpdir(), "pangram-latex-"));

  for (const p of plan) {
    if (p.original === null) continue;

    const out = path.join(backup, path.relative(root, p.file));

    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, p.original);
  }

  const touched = [];

  try {
    // Write the helper first, so migrated scripts
    // never point at a missing module.

    for (const p of [...plan].reverse()) {
      touched.push(p);

      fs.writeFileSync(p.file, p.next, {
        flag: p.original === null ? "wx" : "w",
      });
    }
  } catch (error) {
    for (const p of touched.reverse()) {
      if (p.original === null) {
        if (fs.existsSync(p.file)) fs.unlinkSync(p.file);
      } else {
        fs.writeFileSync(p.file, p.original);
      }
    }

    throw error;
  }

  console.log("Done. Original files backed up to " + backup);
}
