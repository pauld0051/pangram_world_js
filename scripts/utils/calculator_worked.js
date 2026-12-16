/* Pangram World. Copyright © 2026 Paul S. Davis. All rights reserved. */
import { latexNumber, buildWorkedLatex, appendWorkedLatex } from "./worked_latex.js";
const recipes = {"average":"v=\\frac{@s}{@!t}\ns=@v\\cdot @t\nt=\\frac{@s}{@!v}","spring":"T=2\\pi\\sqrt{\\frac{@m}{@!k}}\nm=@k\\left(\\frac{@T}{2\\pi}\\right)^2\nk=@m\\left(\\frac{2\\pi}{@!T}\\right)^2","period":"f=\\frac{1}{@!T}\nf=\\frac{@omega}{2\\pi}\nT=\\frac{1}{@!f}\nT=\\frac{2\\pi}{@!omega}\nomega=\\frac{2\\pi}{@!T}\nomega=2\\pi\\cdot @f","stokes":"Fd=6\\pi\\cdot @eta\\cdot @r\\cdot @v\neta=\\frac{@Fd}{6\\pi\\cdot @!r\\cdot @!v}\nr=\\frac{@Fd}{6\\pi\\cdot @!eta\\cdot @!v}\nv=\\frac{@Fd}{6\\pi\\cdot @!eta\\cdot @!r}","buoyancy":"Fb=@rho\\cdot @V\\cdot @g\nrho=\\frac{@Fb}{@!V\\cdot @!g}\nV=\\frac{@Fb}{@!rho\\cdot @!g}\ng=\\frac{@Fb}{@!rho\\cdot @!V}","gravity":"F=@m\\cdot @g\nm=\\frac{@F}{@!g}\ng=\\frac{@F}{@!m}","resistivity":"R=\\frac{@rho\\cdot @L}{@!A}\nrho=\\frac{@R\\cdot @A}{@!L}\nL=\\frac{@R\\cdot @A}{@!rho}\nA=\\frac{@rho\\cdot @L}{@!R}\ndiameter=2\\sqrt{\\frac{@A}{\\pi}}\nradius=\\sqrt{\\frac{@A}{\\pi}}","hooke":"F=@m\\cdot @g\nm=\\frac{@F}{@!g}\nF=@k\\cdot @x\nx=\\frac{@F}{@!k}\nk=\\frac{@F}{@!x}\nE=\\frac{1}{2}\\cdot @k\\cdot @x^2\nE=\\frac{1}{2}\\cdot @F\\cdot @x\nE=\\frac{@F^2}{2\\cdot @!k}\nx=\\sqrt{\\frac{2\\cdot @E}{@!k}}\nk=\\frac{2\\cdot @E}{@!x^2}\nx=\\frac{2\\cdot @E}{@!F}\nF=\\frac{2\\cdot @E}{@!x}\nF=\\sqrt{2\\cdot @E\\cdot @k}\nk=\\frac{@F^2}{2\\cdot @!E}","newton":"F=@m\\cdot @a\na=\\frac{@F}{@!m}\nm=\\frac{@F}{@!a}\np=@F\\cdot @t\nF=\\frac{@p}{@!t}\nt=\\frac{@p}{@!F}","static":"N=@m\\cdot @g\nm=\\frac{@N}{@!g}\nW=@N\nlimit=@mu\\cdot @N\nminimumMu=\\frac{@F}{@!N}\nactual=@F","kinetic":"N=@m\\cdot @g\nm=\\frac{@N}{@!g}\nW=@N\nF=@m\\cdot @a+@direction\\cdot @mu\\cdot @N\nmu=\\frac{@direction\\left(@F-@m\\cdot @a\\right)}{@!N}\na=\\frac{@F-@direction\\cdot @mu\\cdot @N}{@!m}\nfk=@mu\\cdot @N\nnet=@F-@direction\\cdot @fk","projectile":"u=\\frac{@ux}{\\cos(@theta^\\circ)}\nu=\\frac{@uy}{\\sin(@theta^\\circ)}\nu=\\sqrt{@ux^2+@uy^2}\nux=@u\\cdot \\cos(@theta^\\circ)\nuy=@u\\cdot \\sin(@theta^\\circ)\nuy=\\sqrt{@u^2-@ux^2}\nux=\\sqrt{@u^2-@uy^2}\ntheta=\\frac{180}{\\pi}\\operatorname{atan2}(@uy,@ux)\ntPeak=\\frac{@uy}{@!g}\ntFlight=\\frac{@uy+\\sqrt{\\max(0,@uy^2-2\\cdot @g\\cdot(@yL-@y0))}}{@!g}\nrange=@ux\\cdot @tFlight\nyMax=@y0+\\frac{@uy^2}{2\\cdot @!g}\nvyFinal=-\\sqrt{\\max(0,@uy^2-2\\cdot @g\\cdot(@yL-@y0))}\nimpactSpeed=\\sqrt{@ux^2+@vyFinal^2}\nimpactAngle=\\frac{180}{\\pi}\\operatorname{atan2}(@vyFinal,@ux)"};
const symbols = {"Fd":"F_d","Fb":"F_b","rho":"\\rho","eta":"\\eta","omega":"\\omega","p":"\\Delta p","limit":"F_{s,\\max}","actual":"F_s","minimumMu":"\\mu_{s,\\min}","mu":"\\mu","direction":"\\sigma","fk":"F_k","net":"F_{net}","diameter":"d","radius":"r","theta":"\\theta","ux":"u_x","uy":"u_y","tPeak":"t_{peak}","tFlight":"t_{flight}","range":"R","y0":"y_0","yL":"y_L","yMax":"y_{max}","vyFinal":"v_y","impactSpeed":"v","impactAngle":"\\theta_{impact}"};
const units = {"F":"N","Fd":"N","Fb":"N","N":"N","W":"N","limit":"N","actual":"N","fk":"N","net":"N","m":"kg","k":"N\\,m^{-1}","E":"J","r":"m","x":"m","s":"m","L":"m","diameter":"m","radius":"m","T":"s","t":"s","f":"Hz","omega":"rad\\,s^{-1}","v":"m\\,s^{-1}","a":"m\\,s^{-2}","g":"m\\,s^{-2}","p":"kg\\,m\\,s^{-1}","eta":"Pa\\,s","rho":"kg\\,m^{-3}","V":"m^3","R":"\\Omega","A":"m^2","u":"m\\,s^{-1}","ux":"m\\,s^{-1}","uy":"m\\,s^{-1}","vyFinal":"m\\,s^{-1}","impactSpeed":"m\\,s^{-1}","tPeak":"s","tFlight":"s","range":"m","y0":"m","yL":"m","yMax":"m"};
export function clearWorking(form) {
  try {
    form.ownerDocument.getElementById("pw-worked-solution")?.remove();
  } catch (error) {
    console.warn("Worked LaTeX clearing:", error);
  }
}
export function showWorking(form, recipe, known, values, format) {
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
