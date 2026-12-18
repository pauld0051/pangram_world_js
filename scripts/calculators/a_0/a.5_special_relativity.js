/*
 * Pangram World
 * Copyright c 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */
import { calculateSigFigs, formatToSigFigs, formatPlainNumber } from "../../utils/sig_fig_util.js";
import { scientificInput } from "../../utils/scientific_notation.js";

export const C = 299792458;
const C2 = C * C;
const EV = 1.602176634e-19;
const YEAR = 365.25 * 86400;
const U = (label, factor, latex) => ({ label, factor, latex });
export const UNITS = {
    speed: {
        c: U("c", C, "c"), percent: U("% of c", C / 100, "\\%\\,c"),
        ms: U("m/s", 1, "\\mathrm{m\\,s^{-1}}"), kms: U("km/s", 1000, "\\mathrm{km\\,s^{-1}}"),
        kmh: U("km/h", 1000 / 3600, "\\mathrm{km\\,h^{-1}}"), cms: U("cm/s", .01, "\\mathrm{cm\\,s^{-1}}"),
        mms: U("mm/s", .001, "\\mathrm{mm\\,s^{-1}}"), mmin: U("m/min", 1 / 60, "\\mathrm{m\\,min^{-1}}"),
        kmmin: U("km/min", 1000 / 60, "\\mathrm{km\\,min^{-1}}"), mh: U("m/h", 1 / 3600, "\\mathrm{m\\,h^{-1}}"),
    },
    time: {
        ps: U("ps", 1e-12, "\\mathrm{ps}"), ns: U("ns", 1e-9, "\\mathrm{ns}"),
        us: U("µs", 1e-6, "\\mu\\mathrm{s}"), ms: U("ms", .001, "\\mathrm{ms}"),
        s: U("s", 1, "\\mathrm{s}"), min: U("min", 60, "\\mathrm{min}"),
        h: U("h", 3600, "\\mathrm{h}"), d: U("days", 86400, "\\mathrm{d}"),
        yr: U("years (Julian)", YEAR, "\\mathrm{yr}"),
    },
    length: {
        fm: U("fm", 1e-15, "\\mathrm{fm}"), pm: U("pm", 1e-12, "\\mathrm{pm}"),
        nm: U("nm", 1e-9, "\\mathrm{nm}"), um: U("µm", 1e-6, "\\mu\\mathrm{m}"),
        mm: U("mm", .001, "\\mathrm{mm}"), cm: U("cm", .01, "\\mathrm{cm}"),
        m: U("m", 1, "\\mathrm{m}"), km: U("km", 1000, "\\mathrm{km}"),
        au: U("AU", 149597870700, "\\mathrm{au}"), ly: U("light-years", C * YEAR, "\\mathrm{ly}"),
    },
    mass: {
        ng: U("ng", 1e-12, "\\mathrm{ng}"), ug: U("µg", 1e-9, "\\mu\\mathrm{g}"),
        mg: U("mg", 1e-6, "\\mathrm{mg}"), g: U("g", .001, "\\mathrm{g}"),
        kg: U("kg", 1, "\\mathrm{kg}"), t: U("t", 1000, "\\mathrm{t}"),
        ev: U("eV/c²", EV / C2, "\\mathrm{eV}/c^2"), mev: U("MeV/c²", 1e6 * EV / C2, "\\mathrm{MeV}/c^2"),
        gev: U("GeV/c²", 1e9 * EV / C2, "\\mathrm{GeV}/c^2"),
    },
    energy: {
        j: U("J", 1, "\\mathrm{J}"), kj: U("kJ", 1e3, "\\mathrm{kJ}"), mj: U("MJ", 1e6, "\\mathrm{MJ}"),
        gj: U("GJ", 1e9, "\\mathrm{GJ}"), ev: U("eV", EV, "\\mathrm{eV}"),
        kev: U("keV", 1e3 * EV, "\\mathrm{keV}"), mev: U("MeV", 1e6 * EV, "\\mathrm{MeV}"),
        gev: U("GeV", 1e9 * EV, "\\mathrm{GeV}"), tev: U("TeV", 1e12 * EV, "\\mathrm{TeV}"),
    },
    momentum: {
        si: U("kg·m/s", 1, "\\mathrm{kg\\,m\\,s^{-1}}"),
        ev: U("eV/c", EV / C, "\\mathrm{eV}/c"), mev: U("MeV/c", 1e6 * EV / C, "\\mathrm{MeV}/c"),
        gev: U("GeV/c", 1e9 * EV / C, "\\mathrm{GeV}/c"),
    },
    scalar: { none: U("", 1, "") },
};
const baseUnits = { speed: "ms", time: "s", length: "m", mass: "kg", energy: "j", momentum: "si", scalar: "none" };
const normalise = text => String(text).trim().replace(/\u2212/g, "-").replace(/,/g, ".");
export function readNumber(text) {
    const raw = normalise(text);
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) {
        throw new Error("Enter a number using a decimal point, comma or scientific notation.");
    }
    const n = Number(raw);
    if (!Number.isFinite(n)) throw new Error("Enter a finite number.");
    if (n === 0 && /[1-9]/.test(raw.split(/e/i)[0])) throw new Error("This value is too small to represent.");
    return n;
}
function checked(n) {
    if (!Number.isFinite(n)) throw new Error("The result is outside the numerical range of this calculator.");
    return Object.is(n, -0) ? 0 : n;
}
function positive(n, label) {
    if (!Number.isFinite(n) || n <= 0) throw new Error(label + " must be greater than zero.");
    return n;
}
function nonnegative(n, label) {
    if (!Number.isFinite(n) || n < 0) throw new Error(label + " cannot be negative.");
    return n;
}

// Use (1-|beta|)(1+|beta|) instead of subtracting nearly equal squares.
// The rationalised expression for gamma - 1 also preserves small kinetic energies.
export function fromBeta(beta) {
    if (!Number.isFinite(beta) || Math.abs(beta) >= 1) throw new Error("The relative speed must be strictly less than c (299,792,458 m/s).");
    const b = Math.abs(beta);
    const s = Math.sqrt((1 - b) * (1 + b));
    return { beta, v: checked(beta * C), gamma: 1 / s, deltaGamma: b * b / (s * (1 + s)) };
}
export function fromGamma(gamma) {
    if (!Number.isFinite(gamma) || gamma < 1) throw new Error("The Lorentz factor must be at least 1.");
    const q = 1 / gamma;
    const beta = Math.sqrt(((gamma - 1) / gamma) * (1 + q));
    if (beta >= 1) throw new Error("This gamma implies a speed too close to c to represent reliably.");
    return { beta, v: beta * C, gamma, deltaGamma: gamma - 1 };
}
export function solveInterval(mode, target, known, gamma) {
    nonnegative(known, mode === "time" ? "Time interval" : "Length");
    if (mode === "time") return checked(target === "observed" ? known * gamma : known / gamma);
    if (mode === "length") return checked(target === "observed" ? known / gamma : known * gamma);
    throw new Error("Unknown calculation.");
}
export function solveMass(target, known, gamma) {
    positive(known, "Mass");
    return positive(checked(target === "relativistic" ? known * gamma : known / gamma), "Calculated mass");
}
export function solveEnergy(knownType, known, motion) {
    const { gamma, deltaGamma, v } = motion;
    let m;
    if (knownType === "mass") m = positive(known, "Invariant mass");
    else if (knownType === "rest") m = positive(known, "Rest energy") / C2;
    else if (knownType === "total") m = positive(known, "Total energy") / gamma / C2;
    else if (knownType === "kinetic") {
        if (deltaGamma === 0) throw new Error("At zero velocity, kinetic energy cannot determine invariant mass.");
        m = positive(known, "Kinetic energy") / deltaGamma / C2;
    } else if (knownType === "momentum") {
        if (v === 0) throw new Error("At zero velocity, momentum cannot determine invariant mass.");
        if (Math.sign(known) !== Math.sign(v)) throw new Error("Momentum and velocity must have the same sign for a positive invariant mass.");
        m = known / gamma / v;
    } else throw new Error("Unknown energy input.");
    positive(m, "Calculated invariant mass");
    return { mass: m, rest: checked(m * C2), total: checked((m * C2) * gamma),
        kinetic: checked((m * C2) * deltaGamma), momentum: checked(m * gamma * v) };
}
export function transformEvent(x, t, motion, inverse = false, classical = false) {
    const v = inverse ? -motion.v : motion.v;
    const b = inverse ? -motion.beta : motion.beta;
    if (classical) return { x: checked(x - v * t), t: checked(t) };
    return { x: checked(motion.gamma * (x - v * t)), t: checked(motion.gamma * (t - b * (x / C))) };
}
export function transformVelocity(uBeta, motion, inverse = false, classical = false) {
    const b = inverse ? -motion.beta : motion.beta;
    if (!Number.isFinite(uBeta) || (!classical && Math.abs(uBeta) > 1)) throw new Error("Object velocity must be between −c and +c for special relativity.");
    if (classical) return checked(uBeta - b);
    if (Math.abs(uBeta) === 1) return uBeta; // light invariance, including near-c frames
    // Rewrite the denominator when both velocities have the same sign to avoid cancellation.
    const a = Math.abs(uBeta), d = Math.abs(b);
    const denominator = uBeta * b > 0 ? (1 - a) + a * (1 - d) : 1 - uBeta * b;
    const result = checked((uBeta - b) / denominator);
    // Round-off can reach +/-1 but cannot physically exceed c for this input domain.
    return Math.max(-1, Math.min(1, result));
}

const labels = {
    time: ["Proper time (Δt₀)", "Observed time (Δt)"],
    length: ["Proper length (L₀)", "Contracted length (L)"],
    mass: ["Invariant mass (m₀)", "Relativistic mass (mᵣₑₗ)"],
};
const symbols = {
    time: ["\\Delta t_0", "\\Delta t"], length: ["L_0", "L"], mass: ["m_0", "m_{\\mathrm{rel}}"],
};
const energyFields = {
    mass: ["Invariant mass (m₀)", "mass", "kg", "m_0"],
    rest: ["Rest energy (E₀)", "energy", "j", "E_0"],
    total: ["Total energy (E)", "energy", "j", "E"],
    kinetic: ["Kinetic energy (K)", "energy", "j", "K"],
    momentum: ["Momentum (p)", "momentum", "si", "p"],
};
const gammaEquation = "\\gamma=\\frac{1}{\\sqrt{1-\\beta^2}},\\quad\\beta=\\frac{v}{c}";
const inverseGammaEquation = "\\frac{|v|}{c}=\\sqrt{1-\\frac{1}{\\gamma^2}}";
const definitions = {
    gamma: "The Lorentz factor is dimensionless. Gamma determines the magnitude of the relative velocity, not its direction.",
    time: "Proper time is measured by a clock present at both events. The observed interval is longer or equal.",
    length: "Proper length is measured at rest. Length contraction is parallel to the motion, with endpoints measured simultaneously in the observing frame.",
    mass: "Invariant mass is unchanged with velocity. Relativistic mass is an older name for E/c², not a change in invariant mass.",
    energy: "Modern relativity uses invariant mass, total energy, rest energy, kinetic energy and signed momentum. All quantities here refer to a massive particle.",
    lorentz: "S′ moves at v relative to S; the axes are parallel and the origins coincide at t = t′ = 0. Negative time and position coordinates are valid.",
    velocity: "u and u′ are signed velocities of the same object along the x-axis. A light ray retains velocity +c or −c in every inertial frame.",
    galilean: "Classical reference-frame transformations assume universal time. They are useful for comparison but are not valid at relativistic speeds.",
};

function latexNumber(value) {
    const s = String(value);
    const match = s.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))e([+-]?\d+)$/i);
    return match ? match[1] + "\\times10^{" + Number(match[2]) + "}" : s;
}
const group = value => "\\left(" + value + "\\right)";
const precision = n => String(Number(n.toPrecision(16)));
const num = n => latexNumber(scientificInput(precision(n)));
const quantity = (n, kind) => num(n) + "\\," + UNITS[kind][baseUnits[kind]].latex;
const aligned = lines => "\\begin{aligned}\n" + lines.join("\\\\\n") + "\n\\end{aligned}";

export function initialise() {
    const $ = id => document.getElementById(id);
    const mode = $("relMode"), source = $("relSource"), sig = $("sigFigCheckbox");
    const fields = new Map(), outputUnits = new Map();
    let motionInput = "speed";
    let modeTarget = null;

    function element(tag, classes, text) {
        const el = document.createElement(tag);
        if (classes) el.className = classes;
        if (text !== undefined) el.textContent = text;
        return el;
    }
    function select(parent, id, label, options, chosen) {
        const lbl = element("label", "form-label fw-bold", label);
        lbl.htmlFor = id;
        const el = element("select", "form-select");
        el.id = id;
        for (const [value, name] of options) el.add(new Option(name, value));
        el.value = chosen;
        parent.append(lbl, el);
        return el;
    }
    function box(parent) {
        const el = element("div", "border rounded-3 bg-light p-3");
        parent.append(el);
        return el;
    }
    function setStatus(message, bad = false) {
        $("relStatusHeading").textContent = bad ? "Check your inputs" : "Solution status";
        $("relStatus").textContent = message;
        $("relStatusBox").classList.toggle("bg-danger-subtle", bad);
        $("relStatusBox").classList.toggle("border-danger", bad);
        $("relStatusBox").classList.toggle("bg-light", !bad);
    }
    function render(el, latex) {
        el.textContent = latex;
        if (window.katex) window.katex.render(latex, el, { displayMode: true, throwOnError: false });
    }
    function equation(parent, latex) {
        const outer = element("div");
        const display = element("div", "equation calculator-equation");
        // A block scroll container avoids clipping the start of wide equations on mobile.
        display.style.display = "block";
        display.style.textAlign = "center";
        render(display, latex);
        const details = element("details", "small mt-1");
        details.append(element("summary", "", "Raw LaTeX"), element("code", "text-break", latex));
        outer.append(display, details);
        parent.append(outer);
    }
    function refreshEquations() {
        const p = $("relEquations"); p.replaceChildren();
        const m = mode.value;
        if (m !== "galilean") equation(p, source.value === "factor" ? inverseGammaEquation : gammaEquation);
        if (m === "time") equation(p, modeTarget.value === "observed" ? "\\Delta t=\\gamma\\Delta t_0" : "\\Delta t_0=\\frac{\\Delta t}{\\gamma}");
        if (m === "length") equation(p, modeTarget.value === "observed" ? "L=\\frac{L_0}{\\gamma}" : "L_0=\\gamma L");
        if (m === "mass") equation(p, modeTarget.value === "relativistic" ? "m_{\\mathrm{rel}}=\\gamma m_0" : "m_0=\\frac{m_{\\mathrm{rel}}}{\\gamma}");
        if (m === "energy") {
            equation(p, "E_0=m_0c^2,\\quad E=\\gamma E_0");
            equation(p, "K=(\\gamma-1)E_0,\\quad p=\\gamma m_0v");
        }
        if (m === "lorentz" || m === "velocity" || m === "galilean") {
            const inv = modeTarget.value === "inverse", sign = inv ? "+" : "-";
            const x = inv ? "x'" : "x", t = inv ? "t'" : "t", u = inv ? "u'" : "u";
            const xp = inv ? "x" : "x'", tp = inv ? "t" : "t'", up = inv ? "u" : "u'";
            if (m === "lorentz") {
                equation(p, xp + "=\\gamma(" + x + sign + "v" + t + ")");
                equation(p, tp + "=\\gamma\\left(" + t + sign + "\\frac{v" + x + "}{c^2}\\right)");
            } else if (m === "velocity") {
                equation(p, up + "=\\frac{" + u + sign + "v}{1" + sign + "\\frac{" + u + "v}{c^2}}");
            } else {
                equation(p, xp + "=" + x + sign + "v" + t + ",\\quad " + tp + "=" + t);
                equation(p, up + "=" + u + sign + "v");
            }
        }
        $("relDefinition").textContent = definitions[m];
    }

    function addInput(parent, key, label, kind, unit, placeholder = "") {
        const labelEl = element("label", "form-label fw-bold", label);
        labelEl.htmlFor = "relInput_" + key;
        const row = element("div", "row g-2");
        const col = element("div", kind === "scalar" ? "col-12" : "col-7");
        const input = element("input", "form-control");
        input.id = labelEl.htmlFor; input.type = "text"; input.inputMode = "decimal";
        input.autocomplete = "off"; input.spellcheck = false; input.maxLength = 100; input.placeholder = placeholder;
        col.append(input); row.append(col);
        let unitEl = null;
        if (kind !== "scalar") {
            const rhs = element("div", "col-5");
            unitEl = element("select", "form-select"); unitEl.setAttribute("aria-label", "Unit of " + label);
            for (const [code, u] of Object.entries(UNITS[kind])) unitEl.add(new Option(u.label, code));
            unitEl.value = unit; rhs.append(unitEl); row.append(rhs);
        }
        parent.append(labelEl, row);
        const f = { input, unitEl, kind, unit, label, cache: null };
        fields.set(key, f);
        input.addEventListener("input", () => { f.cache = null; calculate(); });
        unitEl?.addEventListener("change", () => {
            const next = unitEl.value;
            if (input.value.trim()) {
                try {
                    const reading = read(key);
                    const n = checked(reading.si / UNITS[kind][next].factor);
                    if (n === 0 && reading.si !== 0) throw new Error("Conversion is too small to represent.");
                    input.value = next === reading.originalUnit ? reading.originalText : String(n);
                    f.cache = { ...reading, display: input.value, unit: next };
                } catch (error) { unitEl.value = f.unit; setStatus(error.message, true); return; }
            }
            f.unit = next;
            calculate();
        });
        return f;
    }
    function read(key) {
        const f = fields.get(key);
        const text = f.input.value.trim();
        if (!text) return null;
        if (f.cache && f.cache.display === text && f.cache.unit === f.unit) return f.cache;
        let raw = normalise(text);
        if (f.kind === "speed" && f.unit === "c") raw = raw.replace(/\s*c$/i, "").trim();
        if (f.kind === "speed" && f.unit === "percent") raw = raw.replace(/\s*%$/, "").trim();
        const n = readNumber(raw);
        const si = checked(n * UNITS[f.kind][f.unit].factor);
        if (n !== 0 && si === 0) throw new Error("This value is too small after unit conversion.");
        return f.cache = { display: text, raw, si, unit: f.unit, originalUnit: f.unit, originalText: text,
            beta: f.kind === "speed" ? (f.unit === "c" ? n : f.unit === "percent" ? n / 100 : si / C) : null };
    }
    function addOutputUnit(parent, key, label, kind, initial) {
        const el = select(parent, "relOutput_" + key, label,
            Object.entries(UNITS[kind]).map(([code, u]) => [code, u.label]), initial);
        outputUnits.set(key, el);
        el.addEventListener("change", calculate);
    }
    function rebuildSpeed(previousMotion = null, reset = false) {
        const p = $("relSpeedFields"); p.replaceChildren(); fields.delete("motion");
        motionInput = source.value;
        const f = motionInput === "speed"
            ? addInput(p, "motion", "Relative velocity (v)", "speed", "c", "e.g. 0.8")
            : addInput(p, "motion", "Lorentz factor (γ)", "scalar", "none", "e.g. 2");
        if (previousMotion && !reset) {
            f.input.value = String(motionInput === "speed" ? previousMotion.beta : previousMotion.gamma);
        }
        $("relSpeedHint").textContent = motionInput === "speed"
            ? "Enter a fraction of c, e.g. 0.8 or 0.8c, or choose another velocity unit. Signed values are allowed."
            : "Enter γ ≥ 1. Gamma determines only the speed magnitude; positive velocity is assumed.";
    }
    function currentMotion() {
        const entry = read("motion");
        if (!entry) return null;
        return motionInput === "speed" ? fromBeta(entry.beta) : fromGamma(entry.si);
    }

    function rebuildParameters() {
        const p = $("relParameters"); p.replaceChildren();
        for (const key of [...fields.keys()]) if (key !== "motion") fields.delete(key);
        outputUnits.clear();
        modeTarget = null;
        const m = mode.value, directional = ["lorentz", "velocity", "galilean"].includes(m);
        source.options[1].disabled = directional;
        if (directional && motionInput === "factor") {
            let previous = null; try { previous = currentMotion(); } catch {}
            source.value = "speed"; rebuildSpeed(previous);
        }
        if (m === "gamma") {
            addOutputUnit(box(p), "speed", "Velocity output unit", "speed", "c");
        } else if (["time", "length", "mass"].includes(m)) {
            const card = box(p);
            modeTarget = select(card, "relTarget", "Calculate", m === "mass"
                ? [["relativistic", labels[m][1]], ["invariant", labels[m][0]]]
                : [["observed", labels[m][1]], ["proper", labels[m][0]]], m === "mass" ? "relativistic" : "observed");
            const inputBox = box(p), outBox = box(p);
            const rebuild = () => {
                inputBox.replaceChildren(); outBox.replaceChildren(); fields.delete("known"); outputUnits.clear();
                const forward = ["observed", "relativistic"].includes(modeTarget.value);
                addInput(inputBox, "known", labels[m][forward ? 0 : 1], m, baseUnits[m]);
                addOutputUnit(outBox, "value", "Result unit", m, baseUnits[m]);
                refreshEquations(); calculate();
            };
            modeTarget.addEventListener("change", rebuild); rebuild();
        } else if (m === "energy") {
            const card = box(p);
            modeTarget = select(card, "relTarget", "Known quantity", Object.entries(energyFields).map(([k, f]) => [k, f[0]]), "mass");
            const inputBox = box(p);
            const rebuild = () => {
                inputBox.replaceChildren(); fields.delete("known");
                const f = energyFields[modeTarget.value];
                addInput(inputBox, "known", f[0], f[1], f[2]);
                calculate();
            };
            modeTarget.addEventListener("change", rebuild);
            addOutputUnit(box(p), "mass", "Mass output unit", "mass", "kg");
            addOutputUnit(box(p), "energy", "Energy output unit", "energy", "j");
            addOutputUnit(box(p), "momentum", "Momentum output unit", "momentum", "si");
            rebuild();
        } else {
            const card = box(p);
            modeTarget = select(card, "relTarget", "Transform from", [["forward", "S → S′"], ["inverse", "S′ → S"]], "forward");
            const data = box(p);
            const out = box(p);
            const rebuild = () => {
                data.replaceChildren(); out.replaceChildren(); outputUnits.clear();
                for (const key of ["x", "t", "u"]) fields.delete(key);
                const prime = modeTarget.value === "inverse" ? "′" : "";
                if (m !== "velocity") {
                    addInput(data, "x", "Position (x" + prime + ")", "length", "m");
                    data.append(element("div", "mt-3"));
                    addInput(data, "t", "Time coordinate (t" + prime + ")", "time", "s");
                    addOutputUnit(out, "x", "Position output unit", "length", "m");
                    out.append(element("div", "mt-3"));
                    addOutputUnit(out, "t", "Time output unit", "time", "s");
                }
                if (m !== "lorentz") {
                    const vBox = m === "galilean" ? element("div", "mt-3") : data;
                    if (m === "galilean") { data.append(vBox); vBox.append(element("p", "small text-muted", "Optional: enter an object velocity for the classical velocity transformation.")); }
                    addInput(vBox, "u", "Object velocity (u" + prime + ")", "speed", "c");
                    const div = element("div", "mt-3"); out.append(div);
                    addOutputUnit(div, "u", "Velocity output unit", "speed", "c");
                }
                refreshEquations(); calculate();
            };
            modeTarget.addEventListener("change", rebuild); rebuild();
        }
        refreshEquations(); calculate();
    }

    async function copy(text) {
        try { await navigator.clipboard.writeText(text); $("relCopyFeedback").textContent = "Copied."; }
        catch {
            const temp = element("textarea", "form-control");
            temp.value = text; $("relCopyFeedback").replaceChildren(temp, document.createTextNode("Select and copy the text."));
            temp.focus(); temp.select();
        }
    }
    function formatted(n, digits) {
        return scientificInput(sig.checked && digits > 0 ? formatToSigFigs(n, digits) : formatPlainNumber(n));
    }
    function finalNumber(n, digits) {
        return latexNumber(formatted(n, digits));
    }
    function finalQuantity(n, kind, digits) {
        const unit = UNITS[kind][baseUnits[kind]].latex;
        return finalNumber(n, digits) + (unit ? "\\," + unit : "");
    }
    function appendResult(parent, label, n, kind, unit, digits) {
        const code = unit || baseUnits[kind], u = UNITS[kind][code];
        const converted = checked(n / u.factor);
        const value = formatted(converted, digits);
        const row = box(parent);
        const caption = element("div", "small fw-bold text-muted mb-1", label);
        const line = element("div", "d-flex flex-wrap justify-content-between align-items-center gap-2");
        const display = element("div", "fs-4 fw-bold text-break", value + (u.label ? " " + u.label : ""));
        const button = element("button", "btn btn-sm btn-outline-secondary", "Copy value");
        button.type = "button"; button.addEventListener("click", () => copy(value));
        line.append(display, button); row.append(caption, line);
        return latexNumber(value) + (u.latex ? "\\," + u.latex : "");
    }
    function resultLine(lines, container, label, symbol, kind, value, key, digits, substitution) {
        const outCode = outputUnits.get(key)?.value || baseUnits[kind];
        const final = appendResult(container, label, value, kind, outCode, digits);
        lines.push(symbol + "&=" + substitution);
        if (outCode === baseUnits[kind]) lines.push("&\\approx" + final);
        else lines.push("&\\approx" + finalQuantity(value, kind, digits), "&\\approx" + final);
    }
    function showWork(lines) {
        const p = $("relWorked"); p.replaceChildren();
        // Separate displayed lines remain legible on a phone; one aligned block is copied.
        const chunkSize = 3;
        for (let i = 0; i < lines.length; i += chunkSize) {
            const box = element("div", "calculator-equation mb-2");
            box.style.display = "block"; box.style.textAlign = "center";
            render(box, aligned(lines.slice(i, i + chunkSize))); p.append(box);
        }
        p.classList.remove("d-none");
        $("relLatex").value = aligned(lines);
        $("relLatexPanel").classList.remove("d-none");
    }
    function resetResult() {
        $("relResults").replaceChildren();
        $("relWorked").replaceChildren(); $("relWorked").classList.add("d-none");
        $("relLatex").value = ""; $("relLatexPanel").classList.add("d-none");
        $("relCopyFeedback").textContent = "";
        $("relResultHint").textContent = "Results appear automatically as you enter values.";
        for (const id of ["relGamma", "relBeta", "relSI"]) $(id).textContent = "—";
    }
    function calculate() {
        resetResult();
        try {
            const motion = currentMotion();
            if (!motion) { setStatus("Enter a relative velocity or Lorentz factor."); return; }
            const { gamma, beta, v, deltaGamma } = motion;
            const e = read("motion");
            const motionDigits = Math.min(15, calculateSigFigs(e.raw) || 15);
            // Shared motion readouts and final approximations use the selected display precision.
            $("relGamma").textContent = formatted(gamma, motionDigits);
            $("relBeta").textContent = formatted(beta, motionDigits);
            $("relSI").textContent = formatted(v, motionDigits);
            for (const id of ["relGamma", "relBeta", "relSI"]) {
                $(id).title = "Display rounding only; the calculation uses unrounded values.";
            }
            const lines = [];
            if (motionInput === "speed") {
                lines.push("v&\\approx" + finalQuantity(v, "speed", motionDigits));
                lines.push("\\beta&=\\frac{v}{c}=\\frac{" + num(v) + "}{" + num(C) + "}\\approx" + finalNumber(beta, motionDigits));
                lines.push("\\gamma&=\\frac{1}{\\sqrt{1-\\beta^2}}=\\frac{1}{\\sqrt{1-" + group(num(beta)) + "^2}}\\approx" + finalNumber(gamma, motionDigits));
            } else {
                lines.push("\\gamma&=" + finalNumber(gamma, motionDigits), "\\beta&=\\sqrt{1-\\frac{1}{" + group(num(gamma)) + "^2}}\\approx" + finalNumber(beta, motionDigits),
                    "v&=\\beta c\\approx" + finalQuantity(v, "speed", motionDigits));
            }
            const p = $("relResults"), m = mode.value;
            const digits = (...entries) => Math.min(motionDigits, ...entries.map(f => calculateSigFigs(f.raw) || 15));
            const g = group(num(gamma)), b = group(num(beta)), vv = group(num(v));
            if (m === "gamma") {
                const gammaResult = appendResult(p, "Lorentz factor (γ)", gamma, "scalar", "none", motionDigits);
                const speedResult = appendResult(p, "Velocity in selected unit", v, "speed", outputUnits.get("speed").value, motionDigits);
                appendResult(p, "Fraction of c", beta, "scalar", "none", motionDigits);
                lines.push("\\gamma&\\approx" + gammaResult, "v&\\approx" + speedResult);
            } else if (["time", "length", "mass"].includes(m)) {
                const known = read("known");
                if (!known) { showWork(lines); setStatus("Lorentz factor calculated. Enter the known " + (m === "time" ? "time interval" : m) + "."); return; }
                const forward = ["observed", "relativistic"].includes(modeTarget.value);
                const result = m === "mass" ? solveMass(modeTarget.value, known.si, gamma) : solveInterval(m, modeTarget.value, known.si, gamma);
                const multiply = m === "length" ? !forward : forward;
                const a = symbols[m][forward ? 0 : 1], z = symbols[m][forward ? 1 : 0];
                const n = group(num(known.si));
                const formula = multiply ? "\\gamma " + a + "=" + g + n : "\\frac{" + a + "}{\\gamma}=\\frac{" + n + "}{" + g + "}";
                resultLine(lines, p, labels[m][forward ? 1 : 0], z, m, result, "value", digits(known), formula);
                if (m === "mass" && forward) appendResult(p, "Invariant mass (unchanged by speed)", known.si, "mass", outputUnits.get("value").value, digits(known));
            } else if (m === "energy") {
                const known = read("known");
                if (!known) { showWork(lines); setStatus("Lorentz factor calculated. Enter the known mass, energy or momentum."); return; }
                const values = solveEnergy(modeTarget.value, known.si, motion);
                const f = energyFields[modeTarget.value];
                const a = group(num(known.si));
                const c2 = group(num(C)) + "^2", dg = group(num(deltaGamma));
                const massFormula = { mass: a, rest: "\\frac{E_0}{c^2}=\\frac{" + a + "}{" + c2 + "}",
                    total: "\\frac{E}{\\gamma c^2}=\\frac{" + a + "}{" + g + c2 + "}",
                    kinetic: "\\frac{K}{(\\gamma-1)c^2}=\\frac{" + a + "}{" + dg + c2 + "}",
                    momentum: "\\frac{p}{\\gamma v}=\\frac{" + a + "}{" + g + vv + "}" }[modeTarget.value];
                const d = digits(known), mn = group(num(values.mass)), rest = group(num(values.rest));
                lines.push(f[3] + "&=" + quantity(known.si, f[1]));
                resultLine(lines, p, "Invariant mass", "m_0", "mass", values.mass, "mass", d, massFormula);
                resultLine(lines, p, "Rest energy", "E_0", "energy", values.rest, "energy", d, "m_0c^2=" + mn + c2);
                resultLine(lines, p, "Total energy", "E", "energy", values.total, "energy", d, "\\gamma E_0=" + g + rest);
                // Rationalised delta gamma is used rather than subtracting rounded displayed gamma.
                lines.push("\\gamma-1&\\approx" + finalNumber(deltaGamma, motionDigits));
                resultLine(lines, p, "Kinetic energy", "K", "energy", values.kinetic, "energy", d, "(\\gamma-1)E_0=" + dg + rest);
                resultLine(lines, p, "Signed momentum", "p", "momentum", values.momentum, "momentum", d, "\\gamma m_0v=" + g + mn + vv);
            } else {
                const inverse = modeTarget.value === "inverse", classical = m === "galilean", sign = inverse ? "+" : "-";
                const prime = inverse ? "'" : "", outPrime = inverse ? "" : "'";
                const xv = m !== "velocity" ? read("x") : null, tv = m !== "velocity" ? read("t") : null;
                const uv = m !== "lorentz" ? read("u") : null;
                if (classical) lines.length = 0;
                if (xv && tv) {
                    const r = transformEvent(xv.si, tv.si, motion, inverse, classical);
                    const x = group(num(xv.si)), t = group(num(tv.si));
                    const xsub = x + sign + vv + t;
                    const tsub = t + sign + "\\frac{" + vv + x + "}{" + group(num(C)) + "^2}";
                    resultLine(lines, p, "Position (x" + outPrime + ")", "x" + outPrime, "length", r.x, "x", digits(xv, tv),
                        classical ? "x" + prime + sign + "vt" + prime + "=" + xsub : "\\gamma(x" + prime + sign + "vt" + prime + ")=" + g + group(xsub));
                    resultLine(lines, p, "Time coordinate (t" + outPrime + ")", "t" + outPrime, "time", r.t, "t", digits(xv, tv),
                        classical ? "t" + prime + "=" + t : "\\gamma\\left(t" + prime + sign + "\\frac{vx" + prime + "}{c^2}\\right)=" + g + group(tsub));
                }
                if (uv) {
                    const r = transformVelocity(uv.beta, motion, inverse, classical);
                    const ub = group(num(uv.beta));
                    const usub = classical ? "u" + prime + sign + "v=" + group(num(uv.si)) + sign + vv
                        : "\\frac{u" + prime + sign + "v}{1" + sign + "u" + prime + "v/c^2}=c\\frac{" + ub + sign + b + "}{1" + sign + ub + b + "}";
                    resultLine(lines, p, "Object velocity (u" + outPrime + ")", "u" + outPrime, "speed", r * C, "u", digits(uv), usub);
                }
                if (!p.children.length) {
                    if (lines.length) showWork(lines);
                    setStatus(m === "velocity" ? "Enter the signed object velocity." : "Enter both position and time" + (classical ? ", or an object velocity." : " for the event."));
                    return;
                }
            }
            showWork(lines);
            $("relResultHint").textContent = "Calculated using unrounded internal values. Substitutions retain guard digits; displayed results follow the selected formatting. Copy any result or the complete worked LaTeX.";
            setStatus("Calculation complete. Change a known value or unit to recalculate.");
        } catch (error) {
            // Remove partial results rather than display a stale or incomplete solution.
            $("relResults").replaceChildren();
            $("relWorked").classList.add("d-none"); $("relLatexPanel").classList.add("d-none"); $("relLatex").value = "";
            setStatus(error.message, true);
        }
    }
    rebuildSpeed();
    rebuildParameters();
    mode.addEventListener("change", rebuildParameters);
    source.addEventListener("change", () => {
        let previous = null; try { previous = currentMotion(); } catch {}
        rebuildSpeed(previous); refreshEquations(); calculate();
    });
    sig.addEventListener("change", calculate);
    $("relForm").addEventListener("submit", event => { event.preventDefault(); calculate(); });
    $("relCopyLatex").addEventListener("click", () => copy($("relLatex").value));
    $("clearButton").addEventListener("click", () => {
        $("relForm").reset(); source.value = "speed"; mode.value = "gamma";
        rebuildSpeed(null, true); rebuildParameters(); fields.get("motion").input.focus();
    });
}
