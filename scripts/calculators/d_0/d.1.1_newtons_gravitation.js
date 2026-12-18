/*
 * Pangram World
 * Copyright c 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { calculateSigFigs, formatToSigFigs, formatPlainNumber } from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";
import { latexNumber } from "../../utils/worked_latex.js";

const U = (label, factor, latex) => ({ label, factor, latex });
export const UNITS = {
    mass: {
        ug: U("\u00b5g", 1e-9, "\\mu\\mathrm{g}"), mg: U("mg", 1e-6, "\\mathrm{mg}"),
        g: U("g", 1e-3, "\\mathrm{g}"), kg: U("kg", 1, "\\mathrm{kg}"),
        t: U("t", 1e3, "\\mathrm{t}")
    },
    distance: {
        nm: U("nm", 1e-9, "\\mathrm{nm}"), um: U("\u00b5m", 1e-6, "\\mu\\mathrm{m}"),
        mm: U("mm", 1e-3, "\\mathrm{mm}"), cm: U("cm", 1e-2, "\\mathrm{cm}"),
        m: U("m", 1, "\\mathrm{m}"), km: U("km", 1e3, "\\mathrm{km}"),
        au: U("AU", 149597870700, "\\mathrm{au}"), ly: U("ly", 9460730472580800, "\\mathrm{ly}")
    },
    force: {
        pn: U("pN", 1e-12, "\\mathrm{pN}"), nn: U("nN", 1e-9, "\\mathrm{nN}"),
        un: U("\u00b5N", 1e-6, "\\mu\\mathrm{N}"), mn: U("mN", 1e-3, "\\mathrm{mN}"),
        n: U("N", 1, "\\mathrm{N}"), kn: U("kN", 1e3, "\\mathrm{kN}"),
        MN: U("MN", 1e6, "\\mathrm{MN}"), GN: U("GN", 1e9, "\\mathrm{GN}")
    },
    field: {
        nkg: U("N kg\u207b\u00b9", 1, "\\mathrm{N\\,kg^{-1}}"),
        ms2: U("m s\u207b\u00b2", 1, "\\mathrm{m\\,s^{-2}}"),
        cms2: U("cm s\u207b\u00b2", 1e-2, "\\mathrm{cm\\,s^{-2}}"),
        g0: U("g\u2080", 9.80665, "g_0")
    }
};
const BASE = { mass: "kg", distance: "m", force: "n", field: "nkg" };
const FIELDS = {
    F: { label: "Gravitational force", labelSymbol: "F", symbol: "F", kind: "force" },
    m1: { label: "Mass of first body", labelSymbol: "m\u2081", symbol: "m_1", kind: "mass" },
    m2: { label: "Mass of second body", labelSymbol: "m\u2082", symbol: "m_2", kind: "mass" },
    M: { label: "Mass of source body", labelSymbol: "M", symbol: "M", kind: "mass" },
    r: { label: "Distance between centres", labelSymbol: "r", symbol: "r", kind: "distance" },
    g: { label: "Gravitational field strength", labelSymbol: "g", symbol: "g", kind: "field" },
    m: { label: "Mass of test body", labelSymbol: "m", symbol: "m", kind: "mass" }
};
export const CONSTANTS = { booklet: "6.67e-11", codata: "6.67430e-11" };
const MODES = {
    force: { keys: ["F", "m1", "m2", "r"], primary: "F", equation: "F=G\\frac{m_1m_2}{r^2}", 
        note: "The two bodies attract with equal and opposite forces. The result is the magnitude of the force on either body." },
    field: { keys: ["g", "M", "r"], primary: "g", equation: "g=\\frac{GM}{r^2}",
        note: "The gravitational field points towards the centre of the source mass. The field magnitude does not depend on the test mass." },
    weight: { keys: ["g", "F", "m"], primary: "g", equation: "g=\\frac{F}{m}",
        note: "The gravitational force (weight) on a body is F = mg. Local field strength is the force per unit mass." }
};
const GRAVITATION_TARGETS = {
    force: {
        F: "\\frac{Gm_1m_2}{r^2}",
        m1: "\\frac{Fr^2}{Gm_2}",
        m2: "\\frac{Fr^2}{Gm_1}",
        r: "\\sqrt{\\frac{Gm_1m_2}{F}}"
    },
    field: {
        g: "\\frac{GM}{r^2}",
        M: "\\frac{gr^2}{G}",
        r: "\\sqrt{\\frac{GM}{g}}"
    },
    weight: { g: "\\frac{F}{m}", F: "mg", m: "\\frac{F}{g}" }
};

// NASA/JPL volumetric mean radii, km; masses, kg. Sun and Moon: NASA fact sheets.
export const BODIES = {
    Sun: ["1.9884e30", "695700."],
    Mercury: ["3.30103e23", "2439.4"],
    Venus: ["4.86731e24", "6051.8"],
    Earth: ["5.97217e24", "6371.0084"],
    Moon: ["7.346e22", "1737.4"],
    Mars: ["6.41691e23", "3389.50"],
    Jupiter: ["1.898125e27", "69911"],
    Saturn: ["5.68317e26", "58232"],
    Uranus: ["8.68099e25", "25362"],
    Neptune: ["1.024092e26", "24622"],
    Pluto: ["1.30246e22", "1188.3"]
};

/* Reference orbital separations from NASA's metric planetary fact sheet.
   Values in km are idealised orbital radii, not current ephemerides. */
export const ORBIT_KM = {
    Mercury:"57.9e6", Venus:"108.2e6", Earth:"149.6e6", Mars:"228.0e6",
    Jupiter:"778.5e6", Saturn:"1432.0e6", Uranus:"2867.0e6", Neptune:"4515.0e6", Pluto:"5906.4e6"
};
function place(raw) {
    return Math.floor(Math.log10(Number(raw))) - significantDigits([raw]) + 1;
}
function addDistances(a,b,subtract=false) {
    const n = subtract ? Math.abs(Number(a)-Number(b)) : Number(a)+Number(b);
    const digits = Math.max(1,Math.floor(Math.log10(n))-Math.max(place(a),place(b))+1);
    return n.toPrecision(digits);
}
export function separationOptions(source, second) {
    const options = [];
    if (!Object.hasOwn(BODIES,source)) return options;
    if (!Object.hasOwn(BODIES,second)) {
        return [{id:"surface",label:"At the source body's mean radius",raw:BODIES[source][1],
            hint:"The source's spherical mean radius is used. Change r to model altitude or enter a known field to solve for r."}];
    }
    if (source===second) return options;
    const pair = [source,second];
    const other = source==="Sun" ? second : second==="Sun" ? source : "";
    if (other && Object.hasOwn(ORBIT_KM,other)) {
        options.push({id:"mean",label:"Approximate orbital separation",raw:ORBIT_KM[other],
            hint:"Uses the tabulated orbital radius around the Sun, not the instantaneous distance."});
    } else if (pair.includes("Earth") && pair.includes("Moon")) {
        options.push({id:"mean",label:"Mean Earth–Moon separation",raw:"3.844e5",
            hint:"Uses the mean Earth–Moon separation, not the instantaneous distance."});
    } else if (Object.hasOwn(ORBIT_KM,source) && Object.hasOwn(ORBIT_KM,second)) {
        options.push({id:"same",label:"Same side of Sun (idealised circular orbits)",raw:addDistances(ORBIT_KM[source],ORBIT_KM[second],true),
            hint:"Approximation: both bodies are on the same radial line in circular, coplanar orbits. This is not their actual or minimum separation."});
        options.push({id:"opposite",label:"Opposite sides of Sun (idealised circular orbits)",raw:addDistances(ORBIT_KM[source],ORBIT_KM[second]),
            hint:"Approximation: the Sun lies between the bodies in circular, coplanar orbits. This is not their actual or maximum separation."});
    }
    options.push({id:"contact",label:"Surfaces touching (idealised spherical bodies)",raw:addDistances(BODIES[source][1],BODIES[second][1]),
        hint:"Hypothetical contact at the sum of the mean radii, not an actual orbit. The bodies are treated as non-overlapping spheres."});
    return options;
}
export function minimumSeparation(source,second) {
    return ((Object.hasOwn(BODIES,source)?Number(BODIES[source][1]):0) +
            (Object.hasOwn(BODIES,second)?Number(BODIES[second][1]):0))*1000;
}

const normalise = text => String(text).trim().replace(/\u2212/g, "-").replace(/,/g, ".");
function positive(n, label) {
    if (!Number.isFinite(n) || n <= 0) throw new Error(label + " must be a finite number greater than zero.");
    return n;
}
export function readPositive(text, label = "Value", allowZero = false) {
    const raw = normalise(text);
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) {
        throw new Error("Enter a valid number for " + label + " (decimal point, comma or scientific notation).");
    }
    const n = Number(raw);
    if (n === 0 && /[1-9]/.test(raw.split(/e/i)[0])) throw new Error(label + " is too small to represent.");
    if (allowZero && n === 0) return 0;
    return positive(n, label);
}

// Work with bounded mantissas and separate base-ten powers to avoid squaring
// a huge separation or multiplying huge masses into Infinity before division.
function ratio(numerators, denominators, squareRoot = false) {
    let mantissa = 1, exponent = 0;
    for (const [values, direction] of [[numerators, 1], [denominators, -1]]) {
        for (const value of values) {
            const [m, e] = positive(value, "Quantity").toExponential().split("e").map(Number);
            mantissa = direction === 1 ? mantissa * m : mantissa / m;
            exponent += direction * e;
        }
    }
    if (squareRoot) {
        if (exponent % 2 !== 0) { mantissa *= 10; exponent -= 1; }
        mantissa = Math.sqrt(mantissa);
        exponent /= 2;
    }
    const result = Number(String(mantissa) + "e" + exponent);
    if (!Number.isFinite(result) || result <= 0) throw new Error("The result is outside the numerical range of this calculator.");
    return result;
}
export function solve(mode, target, quantities, G = Number(CONSTANTS.booklet)) {
    const definition = MODES[mode];
    if (!definition || !definition.keys.includes(target)) throw new Error("Unknown calculation.");
    for (const key of definition.keys) {
        if (key === target) continue;
        if (mode === "weight" && key !== "m" && quantities[key] === 0) continue;
        positive(quantities[key], FIELDS[key].label);
    }
    if (mode !== "weight") positive(G, "Gravitational constant");
    const { F, m1, m2, M, r, g, m } = quantities;
    if (mode === "force") {
        if (target === "F") return ratio([G, m1, m2], [r, r]);
        if (target === "m1") return ratio([F, r, r], [G, m2]);
        if (target === "m2") return ratio([F, r, r], [G, m1]);
        return ratio([G, m1, m2], [F], true);
    }
    if (mode === "field") {
        if (target === "g") return ratio([G, M], [r, r]);
        if (target === "M") return ratio([g, r, r], [G]);
        return ratio([G, M], [g], true);
    }
    if (target === "g") return F === 0 ? 0 : ratio([F], [m]);
    if (target === "F") return g === 0 ? 0 : ratio([m, g], []);
    if (g === 0) throw new Error(F === 0 ? "Zero force and zero field strength cannot determine the mass." : "A non-zero force is inconsistent with zero field strength.");
    if (F === 0) throw new Error("Zero force in a non-zero gravitational field cannot determine a positive mass.");
    return ratio([F], [g]);
}
export function convert(value, kind, from, to) {
    const units = UNITS[kind];
    return value === 0 ? 0 : ratio([value, units[from].factor], [units[to].factor]);
}
export function significantDigits(rawInputs, constant = null) {
    const values = constant === null ? rawInputs : [...rawInputs, constant];
    return Math.max(1, Math.min(15, ...values.map(value => calculateSigFigs(value) || 15)));
}
function guardDigits(n) { return Number(n.toPrecision(15)).toString(); }
function fmt(n, digits, sig) { return sig ? formatToSigFigs(n, digits) : formatPlainNumber(n); }
function number(n, group = false) { return latexNumber(typeof n === "number" ? guardDigits(n) : normalise(n), group); }
function times(...factors) { return factors.join("\\times "); }
function frac(top, bottom) { return "\\frac{" + top + "}{" + bottom + "}"; }
function sqrt(body) { return "\\sqrt{" + body + "}"; }
function aligned(lines) { return "\\begin{aligned}\n" + lines.join("\\\\\n") + "\n\\end{aligned}"; }
function quantity(n, unit) { return number(n) + "\\," + unit.latex; }

export function solutionSubstitution(mode, target, qs, constant) {
    const F = qs.F === undefined ? "" : number(qs.F, true);
    const m1 = qs.m1 === undefined ? "" : number(qs.m1, true);
    const m2 = qs.m2 === undefined ? "" : number(qs.m2, true);
    const M = qs.M === undefined ? "" : number(qs.M, true);
    const r = qs.r === undefined ? "" : "\\left(" + number(qs.r) + "\\right)^2";
    const g = qs.g === undefined ? "" : number(qs.g, true);
    const m = qs.m === undefined ? "" : number(qs.m, true);
    const G = number(constant, true);
    if (mode === "force") {
        if (target === "F") return frac(times(G, m1, m2), r);
        if (target === "m1") return frac(times(F, r), times(G, m2));
        if (target === "m2") return frac(times(F, r), times(G, m1));
        return sqrt(frac(times(G, m1, m2), F));
    }
    if (mode === "field") {
        if (target === "g") return frac(times(G, M), r);
        if (target === "M") return frac(times(g, r), G);
        return sqrt(frac(times(G, M), g));
    }
    if (target === "g") return frac(F, m);
    if (target === "F") return times(m, g);
    return frac(F, g);
}

export function buildSolution(mode, target, entries, constant, value, outputCode, digits, useSig) {
    const definition = MODES[mode], field = FIELDS[target], baseCode = BASE[field.kind];
    const qs = Object.fromEntries(Object.entries(entries).map(([k, entry]) => [k, entry.si]));
    const lines = [];
    if (mode !== "weight") lines.push("G&=" + number(constant) + "\\,\\mathrm{N\\,m^2\\,kg^{-2}}");
    for (const key of definition.keys) {
        if (key === target) continue;
        const entry = entries[key], f = FIELDS[key], units = UNITS[f.kind], base = units[BASE[f.kind]];
        const chosen = units[entry.unit];
        // Retain original input precision as well as the conversion to SI.
        let line = f.symbol + "&=" + quantity(entry.raw, chosen);
        if (entry.unit !== BASE[f.kind] && chosen.latex !== base.latex) {
            line += "\\approx " + quantity(entry.si, base);
        }
        lines.push(line);
    }
    lines.push(field.symbol + "&=" + GRAVITATION_TARGETS[mode][target]);
    lines.push("&=" + solutionSubstitution(mode, target, qs, constant));
    const baseUnits = UNITS[field.kind][baseCode];
    const output = UNITS[field.kind][outputCode];
    lines.push("&\\approx " + quantity(fmt(value, digits, useSig), baseUnits));
    const converted = convert(value, field.kind, baseCode, outputCode);
    const result = fmt(converted, digits, useSig);
    if (outputCode !== baseCode) lines.push("&\\approx " + quantity(result, output));
    return { latex: aligned(lines), lines, result, converted };
}

// The two independent equations share the same local gravitational field.
// F = GMm/r^2 follows directly by combining them.
const AUTO_KEYS = ["M", "m", "r", "g", "F"];
const RULES = [
    { mode: "field", keys: ["g", "M", "r"], powers: { g: 1, M: -1, r: 2 },
        constantPower: -1, name: "g = GM/r\u00b2" },
    { mode: "weight", keys: ["F", "m", "g"], powers: { F: 1, m: -1, g: -1 },
        constantPower: 0, name: "F = mg" }
];

// For redundant inputs, compare ranges consistent with the final significant
// digit supplied. This is a rounding allowance, not a measurement uncertainty.
function logBounds(value, digits, rawValue = value) {
    if (value === 0) return null;
    const mantissa = Number(rawValue.toExponential().split("e")[0]);
    const halfRelative = 0.5 * 10 ** (1 - digits) / mantissa;
    const log = Math.log(value);
    return [log + Math.log1p(-halfRelative), log + Math.log1p(halfRelative)];
}
function scaleBounds(bounds, coefficient) {
    return coefficient >= 0
        ? [coefficient * bounds[0], coefficient * bounds[1]]
        : [coefficient * bounds[1], coefficient * bounds[0]];
}
function addBounds(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
function relationBounds(rule, entries, Gbounds, omit = "") {
    let result = scaleBounds(Gbounds, rule.constantPower);
    for (const key of rule.keys) {
        if (key === omit) continue;
        result = addBounds(result, scaleBounds(entries[key].bounds, rule.powers[key]));
    }
    return result;
}
function validateCompleteRelations(entries, G, Gbounds) {
    const zeroField = entries.g?.si === 0;
    if (zeroField && (entries.M || entries.r)) {
        throw new Error("A positive source mass at a finite distance cannot produce zero field strength. Clear g or F, or clear the source mass and distance for a purely local calculation.");
    }
    let rounded = false;
    for (const rule of RULES) {
        if (!rule.keys.every(key => entries[key])) continue;
        if (rule.mode === "weight" && (entries.F.si === 0 || entries.g.si === 0)) {
            if (entries.F.si === 0 && entries.g.si === 0) continue;
            throw new Error("The entered force and field strength disagree: a positive mass has zero force only in a zero field.");
        }
        let residual = rule.constantPower * Math.log(G);
        for (const key of rule.keys) residual += rule.powers[key] * Math.log(entries[key].si);
        if (Math.abs(residual) < 1e-10) continue;
        const bounds = relationBounds(rule, entries, Gbounds);
        if (bounds[0] > 1e-10 || bounds[1] < -1e-10) {
            throw new Error("The entered quantities do not satisfy " + rule.name + ". Check the units or clear one of the known values to calculate it instead.");
        }
        rounded = true;
    }
    return rounded;
}

export function solveLinked(known, constant = CONSTANTS.booklet) {
    const G = positive(Number(constant), "Gravitational constant");
    const Gdigits = significantDigits([constant]);
    const Gbounds = logBounds(G, Gdigits);
    const entries = {}, steps = [];
    for (const key of AUTO_KEYS) {
        if (!Object.hasOwn(known, key)) continue;
        const entry = known[key];
        if (!Number.isFinite(entry.si) || entry.si < 0 ||
            (entry.si === 0 && key !== "F" && key !== "g")) {
            throw new Error(FIELDS[key].label + " must be a valid " + (key === "g" || key === "F" ? "non-negative" : "positive") + " quantity.");
        }
        const digits = significantDigits([entry.raw]);
        entries[key] = { ...entry, digits, bounds: logBounds(entry.si, digits, Number(normalise(entry.raw))), source: "known" };
    }
    let rounded = validateCompleteRelations(entries, G, Gbounds);
    // Each pass can derive one or two new quantities. There are only five.
    for (let pass = 0; pass < AUTO_KEYS.length; pass++) {
        let changed = false;
        for (const rule of RULES) {
            const missing = rule.keys.filter(key => !entries[key]);
            if (missing.length !== 1) continue;
            const target = missing[0];
            if (rule.mode === "weight" && target === "m" && entries.F.si === 0 && entries.g.si === 0) continue;
            const dependencies = Object.fromEntries(rule.keys.filter(key => key !== target).map(key => [key, entries[key]]));
            const quantities = Object.fromEntries(Object.entries(dependencies).map(([key, entry]) => [key, entry.si]));
            const value = solve(rule.mode, target, quantities, G);
            const digits = Math.min(...Object.values(dependencies).map(entry => entry.digits),
                rule.constantPower ? Gdigits : 15);
            const bounds = value === 0 ? null
                : scaleBounds(relationBounds(rule, entries, Gbounds, target), -1 / rule.powers[target]);
            const entry = { si: value, raw: guardDigits(value), unit: BASE[FIELDS[target].kind],
                digits, bounds, source: "calculated" };
            entries[target] = entry;
            steps.push({ mode: rule.mode, key: target, entry, dependencies });
            changed = true;
            rounded = validateCompleteRelations(entries, G, Gbounds) || rounded;
        }
        if (!changed) break;
    }
    return { entries, steps, rounded, remaining: AUTO_KEYS.filter(key => !entries[key]) };
}

export function initialise() {
    const $ = id => document.getElementById(id);
    const constant = $("gravConstant"), sig = $("sigFigCheckbox"), form = $("gravForm");
    const fields = new Map();
    const element = (tag, cls = "", text = "") => {
        const node = document.createElement(tag);
        node.className = cls;
        if (text) node.textContent = text;
        return node;
    };
    function render(node, latex) {
        node.textContent = latex;
        try { window.katex?.render(latex, node, { displayMode: true, throwOnError: true, trust: false }); }
        catch { node.textContent = latex; }
    }
    function option(select, value, text) {
        const o = element("option", "", text); o.value = value; select.append(o);
    }
    function fieldLabel(key) { const f = FIELDS[key]; return f.label + " (" + f.labelSymbol + ")"; }
    function setStatus(message, invalid = false) {
        $("gravStatusTitle").textContent = invalid ? "Check your inputs" : "Solution status";
        $("gravStatus").textContent = message;
        $("gravStatusBox").className = "border rounded-3 p-3 mt-4 " + (invalid ? "alert-warning" : "bg-light");
    }
    function resetReadouts() {
        for (const f of fields.values()) {
            f.input.placeholder = "Leave blank to calculate";
            f.input.classList.remove("border-primary");
            f.status.textContent = "";
            f.status.classList.remove("text-primary");
            delete f.input.dataset.result;
        }
        $("gravResults").replaceChildren();
        $("gravWorked").replaceChildren();
        $("gravLatex").value = "";
        $("gravLatexPanel").classList.add("d-none");
        $("gravCopyFeedback").textContent = "";
        $("gravResultHint").textContent = "Enter any known quantities. Calculated values will appear here and in the empty fields.";
    }
    async function copy(value, fallback) {
        if (value == null || value === "") return;
        try {
            await navigator.clipboard.writeText(value);
            $("gravCopyFeedback").textContent = "Copied.";
        } catch {
            $("gravCopyFeedback").replaceChildren();
            if (fallback) { fallback.focus(); fallback.select(); }
            else {
                const area = element("textarea", "form-control mt-2");
                area.value = value;
                area.readOnly = true;
                $("gravCopyFeedback").append(area); area.select();
            }
            $("gravCopyFeedback").append(document.createTextNode(" Selected. Press Ctrl+C to copy."));
        }
    }
    function drawResult(step, work) {
        const { key, entry } = step;
        const f = fields.get(key);
        const shown = scientificInput(work.result);
        const text = scientificText(shown);
        const unit = UNITS[FIELDS[key].kind][f.unit.value];
        // Calculated values are placeholders, not user-entered known values.
        // Typing in this field replaces the readout without silently fixing it.
        f.input.placeholder = text;
        f.input.dataset.result = shown;
        f.input.classList.add("border-primary");
        f.status.classList.add("text-primary");
        f.status.textContent = "Calculated automatically: " + text + " " + unit.label;
        const card = element("div", "border rounded-3 bg-light p-3 mb-2");
        card.dataset.quantity = key;
        card.append(element("p", "small fw-bold mb-1", fieldLabel(key)),
            element("p", "fs-4 fw-bold text-break mb-2", text + " " + unit.label));
        const footer = element("div", "d-flex flex-wrap gap-2 align-items-center justify-content-between");
        const button = element("button", "btn btn-outline-secondary btn-sm", "Copy value");
        button.type = "button";
        button.setAttribute("aria-label", "Copy " + FIELDS[key].label);
        button.addEventListener("click", () => copy(shown));
        footer.append(button);
        if (sig.checked) footer.append(element("span", "small text-muted", entry.digits + (entry.digits === 1 ? " significant figure" : " significant figures")));
        card.append(footer); $("gravResults").append(card);
    }
    const source = $("gravBody"), second = $("gravSecond"), separation = $("gravSeparation");
    const sepPanel = $("gravSeparationPanel"), sepHint = $("gravSeparationHint");
    let activeOptions = [];
    let lastSeparation = null;
    // Presets are canonical input data. Changing their display unit must not
    // change the identity, mass or separation of a body.
    function selectedPreset(key) {
        if (key==="M" && Object.hasOwn(BODIES,source.value)) return {raw:BODIES[source.value][0],unit:"kg"};
        if (key==="m" && Object.hasOwn(BODIES,second.value)) return {raw:BODIES[second.value][0],unit:"kg"};
        if (key==="r") {
            const item=activeOptions.find(item=>item.id===separation.value);
            if (item) return {raw:item.raw,unit:"km"};
        }
        return null;
    }
    function displayPreset(key) {
        const preset=selectedPreset(key), f=fields.get(key);
        if (!preset || !f) return;
        const kind=FIELDS[key].kind;
        f.input.value=f.unit.value===preset.unit ? preset.raw :
            formatToSigFigs(convert(Number(preset.raw),kind,preset.unit,f.unit.value),significantDigits([preset.raw]));
    }
    function updatePairOptions(preferred="") {
        for (const o of source.options) if(o.value) o.disabled=o.value===second.value;
        for (const o of second.options) if(o.value) o.disabled=o.value===source.value;
        activeOptions=separationOptions(source.value,second.value);
        separation.replaceChildren();
        option(separation,"","Enter or calculate separation");
        for (const item of activeOptions) option(separation,item.id,item.label);
        separation.value=activeOptions.some(item=>item.id===preferred)?preferred:"";
        sepPanel.classList.toggle("d-none",activeOptions.length===0);
        $("gravSwap").classList.toggle("d-none",!source.value||!second.value||source.value===second.value);
        updateSeparationHint();
    }
    function updateSeparationHint() {
        const item=activeOptions.find(i=>i.id===separation.value);
        sepHint.textContent=item ? item.hint :
            "Enter a centre-to-centre distance yourself, or leave it blank to solve from the other known quantities. There is no single fixed separation between independently orbiting planets.";
        $("gravPairHint").textContent=source.value && second.value ?
            "The field g is due to "+source.value+" at "+second.value+"'s centre. The force F has the same magnitude on both bodies." :
            source.value ? "The field g is due to "+source.value+" at distance r." :
            second.value ? "The selected second body supplies only m. Enter or calculate the source mass and separation." :
            "Choose either body to load its mass, or enter your own values.";
    }
    function applySeparation(id) {
        separation.value=id;
        const item=activeOptions.find(i=>i.id===id);
        if(item) put("r",item.raw,"km");
        else fields.get("r").input.value="";
        updateSeparationHint();
    }
    function bodyChanged(key) {
        const name=key==="M"?source.value:second.value;
        const mass=Object.hasOwn(BODIES,name)?BODIES[name][0]:"";
        // Respect manually entered measurements, whichever order the student
        // provides them in. Only a previous automatic separation is replaced.
        const manualDistance=!separation.value && !!fields.get("r").input.value.trim();
        const manualMeasurement=["g","F"].some(k=>fields.get(k).input.value.trim());
        put(key,mass,"kg");
        updatePairOptions();
        if (!manualDistance) {
            const defaultOption=!manualMeasurement && activeOptions.find(i=>i.id==="surface"||i.id==="mean");
            applySeparation(defaultOption?.id||"");
        }
        calculate();
    }
    function validateSeparation(solution) {
        if(source.value && source.value===second.value) throw Error("Choose two different named bodies, or enter a custom mass for an identical hypothetical body.");
        const r=solution.entries.r?.si;
        const minimum=minimumSeparation(source.value,second.value);
        // The adopted spherical radii are approximate. Allow the last-digit
        // rounding of the preset contact distance, not materially overlapping bodies.
        if(r!==undefined && minimum>0 && r<minimum*(1-1e-5) && separation.value!=="contact") {
            throw Error("The centre-to-centre separation is smaller than the selected "+(source.value&&second.value?"bodies' combined mean radii.":"body's mean radius.")+
                " The non-overlapping spherical-body model requires at least "+formatToSigFigs(minimum/1000,6)+" km.");
        }
    }

    function calculate() {
        lastSeparation=null;
        resetReadouts();
        const known = {};
        try {
            for (const [key, f] of fields) {
                const preset = selectedPreset(key);
                const raw = preset ? preset.raw : normalise(f.input.value);
                if (!raw) continue;
                const value = readPositive(raw, FIELDS[key].label, key === "g" || key === "F");
                const kind = FIELDS[key].kind;
                const inputUnit = preset ? preset.unit : f.unit.value;
                known[key] = { raw, unit: inputUnit, si: convert(value, kind, inputUnit, BASE[kind]) };
            }
            const c = CONSTANTS[constant.value];
            const solution = solveLinked(known, c);
            validateSeparation(solution);
            lastSeparation=solution.entries.r||null;
            const lines = [];
            for (const step of solution.steps) {
                const f = fields.get(step.key);
                const work = buildSolution(step.mode, step.key, step.dependencies, c, step.entry.si, f.unit.value, step.entry.digits, sig.checked);
                drawResult(step, work);
                const block = element("section", "border rounded-3 p-3 mb-3");
                block.append(element("h3", "h6 mb-2", "Calculate " + fieldLabel(step.key)));
                for (let i = 0; i < work.lines.length; i += 3) {
                    const part = element("div", "overflow-auto calculator-equation mb-2");
                    part.style.display = "block";
                    render(part, aligned(work.lines.slice(i, i + 3)));
                    block.append(part);
                }
                $("gravWorked").append(block);
                lines.push(...work.lines);
            }
            if (lines.length) {
                $("gravLatex").value = aligned(lines);
                $("gravLatexPanel").classList.remove("d-none");
                $("gravResultHint").textContent = "Calculated values remain separate from entered data. Intermediate values are not rounded before the next calculation.";
            }
            const unknowns = solution.remaining.map(key => FIELDS[key].labelSymbol).join(", ");
            const zeroCase = solution.entries.g?.si === 0 && solution.entries.F?.si === 0 && !solution.entries.m;
            let message;
            if (solution.remaining.length === 0) {
                message = solution.steps.length ? "All five quantities are now determined." : "All five quantities have been entered and are consistent.";
            } else if (solution.steps.length) {
                message = "Calculated " + solution.steps.length + (solution.steps.length === 1 ? " quantity. " : " quantities. ")
                    + "More information is needed to determine " + unknowns + ".";
            } else {
                message = "Enter enough independent known quantities. Leave the quantities you want to calculate blank.";
            }
            if (zeroCase) message += " Zero force and zero field cannot determine the test mass.";
            if (solution.rounded) message += " Entered values agree within the precision of their supplied digits; calculations use the entered values.";
            setStatus(message);
        } catch (error) {
            resetReadouts();
            setStatus(error.message, true);
        }
    }
    function clearValues(resetUnits = false) {
        for (const [key, f] of fields) {
            f.input.value = "";
            if (resetUnits) f.unit.value = BASE[FIELDS[key].kind];
        }
        $("gravBody").value = "";
        $("gravSecond").value = "";
        updatePairOptions();
    }
    function put(key, value, unit) {
        const f = fields.get(key);
        f.input.value = value; f.unit.value = unit;
    }
    function buildFields() {
        const host = $("gravInputs");
        for (const key of AUTO_KEYS) {
            const f = FIELDS[key], box = element("div", "border rounded-3 bg-light p-3");
            const label = element("label", "form-label fw-bold mb-1", fieldLabel(key)); label.htmlFor = "gravInput-" + key;
            const row = element("div", "row g-2");
            const numberCol = element("div", "col-7"), unitCol = element("div", "col-5");
            const input = element("input", "form-control");
            input.type = "text"; input.id = label.htmlFor; input.inputMode = "decimal";
            input.autocomplete = "off"; input.spellcheck = false; input.maxLength = 100;
            input.placeholder = "Leave blank to calculate";
            const unit = element("select", "form-select");
            unit.id = "gravUnit-" + key;
            unit.setAttribute("aria-label", "Unit of " + f.label);
            for (const [code, u] of Object.entries(UNITS[f.kind])) option(unit, code, u.label);
            unit.value = BASE[f.kind];
            const status = element("div", "small mt-1 fw-semibold");
            status.id = "gravFieldStatus-" + key;
            input.setAttribute("aria-describedby", status.id);
            numberCol.append(input); unitCol.append(unit); row.append(numberCol, unitCol);
            box.append(label, row, status);
            if (key === "r") box.append(element("p", "small text-muted mb-0 mt-1", "Centre-to-centre separation, not altitude above the surface."));
            host.append(box);
            fields.set(key, { input, unit, status });
            input.addEventListener("input", () => {
                // Editing a known mass releases its named preset. Editing r
                // releases only the separation preset, not either mass.
                if (key === "M") { const old = separation.value; source.value = ""; updatePairOptions(old); }
                if (key === "m") { const old = separation.value; second.value = ""; updatePairOptions(old); }
                if (key === "r") { separation.value = ""; updateSeparationHint(); }
                calculate();
            });
            unit.addEventListener("change", () => { displayPreset(key); calculate(); });
        }
    }
    function equations() {
        const host = $("gravEquations");
        for (const latex of ["F=G\\frac{Mm}{r^2}", "g=\\frac{GM}{r^2}", "g=\\frac{F}{m}"]) {
            const block = element("div", "mb-3");
            const math = element("div", "calculator-equation overflow-auto");
            math.style.display = "block"; math.style.textAlign = "center";
            render(math, latex);
            const details = element("details", "small mt-1");
            details.append(element("summary", "", "Raw LaTeX"), element("code", "text-break", latex));
            block.append(math, details); host.append(block);
        }
    }
    for (const name of Object.keys(BODIES)) {
        option(source,name,name); option(second,name,name);
    }
    source.addEventListener("change", () => bodyChanged("M"));
    second.addEventListener("change", () => bodyChanged("m"));
    separation.addEventListener("change", () => {
        applySeparation(separation.value);
        calculate();
    });
    $("gravSwap").addEventListener("click", () => {
        if(!source.value || !second.value) return;
        const a=source.value,b=second.value,old=separation.value;
        source.value=b; second.value=a;
        put("M",BODIES[b][0],"kg"); put("m",BODIES[a][0],"kg");
        fields.get("g").input.value="";
        if (!fields.get("r").input.value.trim() && !fields.get("F").input.value.trim() && lastSeparation) {
            put("r",formatToSigFigs(lastSeparation.si,lastSeparation.digits),"m");
        }
        updatePairOptions(old); calculate();
    });
    constant.addEventListener("change", calculate);
    sig.addEventListener("change", calculate); // shared scientific-notation toggle dispatches this same event
    form.addEventListener("submit", e => { e.preventDefault(); calculate(); });
    $("gravClear").addEventListener("click", () => { clearValues(true); calculate(); fields.get("M").input.focus(); });
    $("gravExample").addEventListener("click", () => {
        clearValues(true);
        put("M", "50.0", "kg"); put("m", "70.0", "kg"); put("r", "2.00", "m");
        calculate();
    });
    $("gravCopyLatex").addEventListener("click", () => copy($("gravLatex").value, $("gravLatex")));
    buildFields(); updatePairOptions(); equations(); calculate();
}
