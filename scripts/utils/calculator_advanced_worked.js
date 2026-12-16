/* Pangram World. Copyright © 2026 Paul S. Davis. All rights reserved. */
import { latexNumber, buildWorkedLatex, appendWorkedLatex } from "./worked_latex.js";
const raw = String.raw;
const symbols = {"s":"s","u":"u","v":"v","a":"a","t":"t","a0":"a","theta":"\\theta","muS":"\\mu_s","muK":"\\mu_k","minimum":"\\mu_{s,\\min}","limit":"F_{s,\\max}","P":"W_{\\parallel}","N":"N","W":"W","F":"F","f":"F_f","net":"F_{net}","direction":"\\sigma","emf":"\\varepsilon","loss":"V_{lost}"};
const units = {"s":"m","u":"\\mathrm{m\\,s^{-1}}","v":"\\mathrm{m\\,s^{-1}}","a":"\\mathrm{m\\,s^{-2}}","t":"s","m":"kg","g":"\\mathrm{m\\,s^{-2}}","W":"N","N":"N","P":"N","F":"N","f":"N","net":"N","limit":"N","emf":"V","V":"V","loss":"V","I":"A","R":"\\Omega","r":"\\Omega"};
export function clearAdvancedWorking(form) {
  try {
    form.ownerDocument.getElementById("pw-worked-solution")?.remove();
  } catch (error) {
    console.warn("Worked LaTeX clearing:", error);
  }
}
function publish(form, noteText, values, format, steps) {
  clearAdvancedWorking(form);
  try {
    const doc = form.ownerDocument;
    const panel = doc.createElement("section");
    panel.id = "pw-worked-solution";
    panel.className = "d-grid gap-2 mt-3";

    const sym = (k) => symbols[k] || k;
    const token = /@([A-Za-z][A-Za-z0-9]*)/g;

    const step = (key, expression) => {
      if (!Number.isFinite(values[key])) return;
      const refs = [...expression.matchAll(token)];
      if (!refs.every(([, k]) => Number.isFinite(values[k]))) return;

      const result = format(key, values[key]);
      if (result === null || result === undefined || result === "") return;

      const formula = expression.replace(token, (_, k) => sym(k));
      const substitution = expression.replace(token, (_, k) =>
        latexNumber(String(Number(values[k].toPrecision(15))), true),
      );
      const unit = units[key] || "";

      appendWorkedLatex(
        panel,
        buildWorkedLatex({
          symbol: sym(key),
          formula,
          substitution,
          result,
          unit: /^[A-Za-z]+$/.test(unit) ? raw`\mathrm{${unit}}` : unit,
        }),
      );
    };

    steps(step);
    if (!panel.children.length) return;

    const note = doc.createElement("p");
    note.className = "small text-muted mb-0";
    note.textContent = noteText;
    panel.prepend(note);
    form.after(panel);
  } catch (error) {
    console.warn("Worked LaTeX unavailable:", error);
  }
}
export function showSUVAT(form, known, v, format) {
  const has = (key) => Object.hasOwn(known, key);
  const sig = ["s", "u", "v", "a", "t"].filter(has).join("");
  const note =
    "Worked solution in SI units. Intermediate values are not rounded; any quadratic working follows the selected physical solution.";

  publish(form, note, v, format, (step) => {
    const out = (key, expr) => {
      if (!has(key)) step(key, expr);
    };
    const vt = raw`@u+@a\cdot @t`;
    const ut = raw`@v-@a\cdot @t`;
    const at = raw`\frac{@v-@u}{@t}`;
    const st = raw`\frac{@u+@v}{2}\cdot @t`;

    // A known zero duration does not determine acceleration.
    if (known.t === 0) {
      out("s", Number.isFinite(v.u) && Number.isFinite(v.v) ? st : "0");
      if (Number.isFinite(v.u)) out("v", has("a") ? vt : "@u");
      if (Number.isFinite(v.v)) out("u", has("a") ? ut : "@v");
      return;
    }

    switch (sig) {
      case "sut":
        out("v", raw`\frac{2\cdot @s}{@t}-@u`);
        out("a", at);
        break;
      case "svt":
        out("u", raw`\frac{2\cdot @s}{@t}-@v`);
        out("a", at);
        break;
      case "sat":
        out("u", raw`\frac{@s}{@t}-\frac{@a\cdot @t}{2}`);
        out("v", raw`\frac{@s}{@t}+\frac{@a\cdot @t}{2}`);
        break;
      case "uvt":
        out("a", at);
        out("s", st);
        break;
      case "uat":
        out("v", vt);
        out("s", st);
        break;
      case "vat":
        out("u", ut);
        out("s", st);
        break;
      case "suv":
        if (v.u / 2 + v.v / 2 !== 0) {
          out("t", raw`\frac{2\cdot @s}{@u+@v}`);
          if (v.t !== 0) out("a", at);
        }
        break;
      case "uva":
        if (v.a === 0) {
          if (v.u === 0) out("s", "0");
        } else {
          out("t", raw`\frac{@v-@u}{@a}`);
          out("s", st);
        }
        break;
      case "sua":
      case "sva": {
        const fromInitial = sig === "sua";
        const speed = fromInitial ? "v" : "u";
        const supplied = fromInitial ? "u" : "v";

        if (v.a === 0) {
          out(speed, "@" + supplied);
          if (v[supplied] !== 0) out("t", raw`\frac{@s}{@${supplied}}`);
          break;
        }

        // Use the signed root corresponding to the solver's chosen branch.
        // Use the ordinary SUVAT equation except at a zero root,
        // where the solver tolerates a tiny negative discriminant.
        const sign = v[speed] < 0 ? "-" : "";
        const discriminant = fromInitial
          ? raw`@u^2+2\cdot @a\cdot @s`
          : raw`@v^2-2\cdot @a\cdot @s`;
        const radicand =
          v[speed] === 0 ? raw`\max(0,${discriminant})` : discriminant;
        out(speed, sign + raw`\sqrt{${radicand}}`);

        // Use the equivalent average-velocity form when the velocity
        // change is tiny, avoiding subtraction of nearly equal speeds.
        const mean = v.u / 2 + v.v / 2;
        const change = v.v - v.u;
        if (mean !== 0 && Math.abs(change) < Math.abs(mean))
          out("t", raw`\frac{2\cdot @s}{@u+@v}`);
        else out("t", raw`\frac{@v-@u}{@a}`);
        break;
      }
    }
  });
}
export function showSlope(form, inputs, r, format) {
  if (r.error) return;
  const { m, W, g, theta, a, mode, target, weightSource } = inputs;
  const verge = mode.startsWith("verge_");
  const free = mode === "frictionless";
  const moving = mode.startsWith("moving_");
  const direction =
    mode === "static" ? Math.sign(r.F - r.P) : mode.endsWith("_up") ? 1 : -1;
  const values = {
    ...r,
    m,
    W,
    g,
    theta,
    a0: a,
    muS: r.s,
    muK: r.k,
    direction,
  };
  publish(
    form,
    "Worked solution in SI units. Uphill is positive; W∥ is the downhill weight component (magnitude); θ is in radians. σ is the direction of motion (+1 uphill, −1 downhill).",
    values,
    format,
    (step) => {
      if (weightSource) step("m", raw`\frac{@W}{@g}`);
      else step("W", raw`@m\cdot @g`);
      step("N", raw`@W\cos(@theta)`);
      step("P", raw`@W\sin(@theta)`);

      if (target === "force") {
        const base = verge ? "@P" : raw`@P+@m\cdot @a0`;
        const mu = verge ? "muS" : "muK";
        step("F", base + (free ? "" : raw`+@direction\cdot @${mu}\cdot @N`));
      }
      if (target === "coefficient") {
        step(
          verge ? "muS" : "muK",
          verge
            ? raw`\frac{@direction\cdot(@F-@P)}{@N}`
            : raw`\frac{@direction\cdot(@F-@P-@m\cdot @a0)}{@N}`,
        );
      }

      step("minimum", raw`\frac{|@F-@P|}{@N}`);
      step("limit", raw`@muS\cdot @N`);

      if (free) step("f", "0");
      else if (verge) step("f", raw`-@direction\cdot @muS\cdot @N`);
      else if (moving || r.slipping)
        step("f", raw`-@direction\cdot @muK\cdot @N`);
      else if (r.net === 0) step("f", raw`@P-@F`);

      step("net", raw`@F-@P+@f`);
      step("a", raw`\frac{@net}{@m}`);
    },
  );
}
export function showInternal(form, known, v, format) {
  const has = (k) => Object.hasOwn(known, k);
  publish(
    form,
    "Worked solution in SI units. Unrounded intermediate values are used. Results follow the circuit's significant-figure and subtraction precision rules.",
    v,
    format,
    (step) => {
      if (!has("V")) {
        if (!has("emf")) step("emf", raw`@I\cdot(@R+@r)`);
        if (!has("I")) step("I", raw`\frac{@emf}{@R+@r}`);
        if (!has("R")) step("R", raw`\frac{@emf}{@I}-@r`);
        if (!has("r")) step("r", raw`\frac{@emf}{@I}-@R`);
        step("V", raw`@I\cdot @R`);
        step("loss", raw`@I\cdot @r`);
        return;
      }
      if (has("emf")) step("loss", raw`@emf-@V`);
      if (!has("I")) {
        step(
          "I",
          has("emf") && has("r") ? raw`\frac{@loss}{@r}` : raw`\frac{@V}{@R}`,
        );
      }
      if (!has("R")) step("R", raw`\frac{@V}{@I}`);
      if (!has("r")) step("r", raw`\frac{@loss}{@I}`);
      if (!has("emf")) {
        step("loss", raw`@I\cdot @r`);
        step("emf", raw`@V+@loss`);
      }
    },
  );
}
