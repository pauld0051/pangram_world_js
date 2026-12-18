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

// The simple relativistic relationships are invertible. A time, length or
// legacy mass ratio determines speed magnitude, never its direction.
const PAIRS = {
    time: { low: "t0", high: "t", title: "Time dilation", ratio: "\\frac{\\Delta t}{\\Delta t_0}" },
    length: { low: "L", high: "L0", title: "Length contraction", ratio: "\\frac{L_0}{L}" },
    mass: { low: "m0", high: "mrel", title: "Relativistic mass (legacy)", ratio: "\\frac{m_{\\mathrm{rel}}}{m_0}" }
};
const LINKED_FIELDS = {
    speed: ["Relative velocity / speed (v)", "speed", "c", "v"],
    factor: ["Lorentz factor (\u03b3)", "scalar", "none", "\\gamma"],
    t0: ["Proper time (\u0394t\u2080)", "time", "s", "\\Delta t_0"],
    t: ["Observed time (\u0394t)", "time", "s", "\\Delta t"],
    L0: ["Proper length (L\u2080)", "length", "m", "L_0"],
    L: ["Contracted length (L)", "length", "m", "L"],
    m0: ["Invariant mass (m\u2080)", "mass", "kg", "m_0"],
    mrel: ["Relativistic mass (legacy)", "mass", "kg", "m_{\\mathrm{rel}}"],
    rest: ["Rest energy (E\u2080)", "energy", "j", "E_0"],
    total: ["Total energy (E)", "energy", "j", "E"],
    kinetic: ["Kinetic energy (K)", "energy", "j", "K"],
    momentum: ["Momentum (p)", "momentum", "si", "p"]
};
const BASIC_KEYS = ["speed", "factor", "t0", "t", "L0", "L", "m0", "mrel"];
const ENERGY_KEYS = ["speed", "factor", "m0", "rest", "total", "kinetic", "momentum"];
function entryDigits(e) { return Math.min(15, calculateSigFigs(e.raw) || 15); }
function minDigits(...entries) { return Math.min(15, ...entries.map(entryDigits)); }
function halfRelative(e) {
    // Decimal last-significant-digit allowance, not a physical uncertainty.
    const n = Math.abs(Number(e.raw));
    if (!n || !Number.isFinite(n)) return 0;
    const mantissa = Number(n.toExponential().split("e")[0]);
    return 0.5 * 10 ** (1 - entryDigits(e)) / mantissa;
}
function deltaMotion(delta, direction = 1) {
    if (!Number.isFinite(delta) || delta < 0) throw new Error("The Lorentz factor must be at least 1.");
    const gamma = checked(1 + delta);
    const beta = direction * Math.sqrt((delta / gamma) * (1 + 1 / gamma));
    if (Math.abs(beta) >= 1) throw new Error("This motion is too close to the speed of light to represent reliably.");
    return { gamma, beta, v: checked(beta * C), deltaGamma: delta };
}
function logGammaFromBeta(b) {
    if (b >= 1) return Infinity;
    return -0.5 * Math.log1p(-b * b);
}
function ratioBounds(high, low) {
    const centre = Math.log(high.si) - Math.log(low.si);
    return [
        Math.max(0, centre + Math.log1p(-halfRelative(high)) - Math.log1p(halfRelative(low))),
        Math.max(0, centre + Math.log1p(halfRelative(high)) - Math.log1p(-halfRelative(low)))
    ];
}
function motionCandidate(motion, source, entries, bounds, signed = false, details = {}) {
    return { motion, source, digits: minDigits(...entries), bounds, signed, details };
}
function explicitMotion(entries) {
    const candidates = [];
    if (entries.speed) {
        const e = entries.speed;
        const motion = fromBeta(e.beta);
        const b = Math.abs(e.beta), h = halfRelative(e);
        candidates.push(motionCandidate(motion, "speed", [e],
            [logGammaFromBeta(b * (1 - h)), logGammaFromBeta(b * (1 + h))], true));
    }
    if (entries.factor) {
        const e = entries.factor, motion = fromGamma(e.si), h = halfRelative(e);
        candidates.push(motionCandidate(motion, "factor", [e],
            [Math.log(Math.max(1, e.si * (1 - h))), Math.log(e.si) + Math.log1p(h)]));
    }
    return candidates;
}
function chooseMotion(candidates, entries) {
    if (!candidates.length) return null;
    const min = Math.max(...candidates.map(c => c.bounds[0]));
    const max = Math.min(...candidates.map(c => c.bounds[1]));
    if (min > max + 1e-12) {
        throw new Error("The known quantities imply different relative speeds or Lorentz factors. Check the units or clear a conflicting value.");
    }
    const chosen = candidates[0];
    const signed = candidates.find(c => c.signed && c.motion.beta !== 0);
    if (entries.speed && entries.momentum && Math.sign(entries.speed.beta) !== Math.sign(entries.momentum.si) &&
        entries.speed.beta !== 0 && entries.momentum.si !== 0) {
        throw new Error("Velocity and momentum must have the same direction for a positive invariant mass.");
    }
    const direction = entries.speed ? Math.sign(entries.speed.beta) || 1 : signed ? Math.sign(signed.motion.beta) || 1 : 1;
    const b = direction * Math.abs(chosen.motion.beta);
    const motion = { ...chosen.motion, beta: b, v: checked(b * C) };
    const rounded = candidates.some(c => Math.abs(Math.log1p(c.motion.deltaGamma) - Math.log1p(chosen.motion.deltaGamma)) > 1e-12);
    return { ...chosen, motion, signed: !!entries.speed || !!entries.momentum || !!signed, rounded };
}
function validatePair(low, high, kind) {
    if (low.si === 0 && high.si === 0) return false;
    if (low.si === 0 || high.si === 0 || high.si < low.si) {
        if (kind === "time") throw new Error("Observed time must be at least the proper time. A non-zero interval cannot correspond to a zero interval.");
        if (kind === "length") throw new Error("Contracted length must not exceed proper length. A non-zero length cannot correspond to a zero length.");
        throw new Error("Relativistic mass under the legacy convention must be at least invariant mass.");
    }
    return true;
}
function derived(key, value, digits, formula, magnitude = false) {
    return { key, value: checked(value), digits, formula, magnitude };
}
function pairDerivation(pair, kind, entries, motionInfo) {
    const { gamma } = motionInfo.motion, low = entries[pair.low], high = entries[pair.high];
    const g = group(num(gamma));
    if (!low && high) {
        const symbol = LINKED_FIELDS[pair.high][3];
        return derived(pair.low, checked(high.si / gamma), Math.min(motionInfo.digits, entryDigits(high)),
            "\\frac{" + symbol + "}{\\gamma}=\\frac{" + group(num(high.si)) + "}{" + g + "}");
    }
    if (!high && low) {
        const symbol = LINKED_FIELDS[pair.low][3];
        return derived(pair.high, checked(low.si * gamma), Math.min(motionInfo.digits, entryDigits(low)),
            "\\gamma " + symbol + "=" + g + group(num(low.si)));
    }
    return null;
}
export function solveLinkedRelativity(entries) {
    for (const key of BASIC_KEYS) {
        if (!entries[key] || key === "speed" || key === "factor") continue;
        if (key === "m0" || key === "mrel") positive(entries[key].si, LINKED_FIELDS[key][0]);
        else nonnegative(entries[key].si, LINKED_FIELDS[key][0]);
    }
    const candidates = explicitMotion(entries);
    for (const [kind, pair] of Object.entries(PAIRS)) {
        const low = entries[pair.low], high = entries[pair.high];
        if (!low || !high || !validatePair(low, high, kind)) continue;
        const delta = checked((high.si - low.si) / low.si);
        candidates.push(motionCandidate(deltaMotion(delta), kind, [low, high], ratioBounds(high, low),
            false, { high: high.si, low: low.si, ratio: pair.ratio }));
    }
    const info = chooseMotion(candidates, entries), results = [];
    if (info) for (const [kind,pair] of Object.entries(PAIRS)) {
        const step = pairDerivation(pair, kind, entries, info);
        if (step) {
            if (kind === "mass" && step.value <= 0) throw new Error("The resulting mass is too small to represent.");
            if (step.value === 0 && (entries[pair.low]?.si > 0 || entries[pair.high]?.si > 0)) throw new Error("The resulting interval or length is too small to represent.");
            results.push(step);
        }
    }
    return { info, results, indeterminateZero: Object.values(PAIRS).some(p => entries[p.low]?.si === 0 && entries[p.high]?.si === 0) };
}

// Energy mode also permits motion to be inferred from two independent quantities.
// Work in rest-energy units where possible; preserve gamma-1 for small speeds.
function energyBounds(value, uncertainty) {
    const log = Math.log1p(value.deltaGamma);
    // Compare the nominal result with a conservative last-digit allowance.
    return [Math.max(0, log - uncertainty), log + uncertainty];
}
function energyCandidate(motion, source, known, details = {}, signed = false) {
    const uncertainty = Math.min(100, 4 * known.reduce((sum,e) => sum + halfRelative(e), 0));
    return motionCandidate(motion, source, known, energyBounds(motion, uncertainty), signed, details);
}
function nearEntry(actual, expected, allowance) {
    if (actual === expected) return true;
    if (actual === 0 || expected === 0) return false;
    if (Math.sign(actual) !== Math.sign(expected)) return false;
    return Math.abs(actual - expected) / Math.max(Math.abs(actual),Math.abs(expected)) <= Math.max(1e-12, allowance);
}
export function solveLinkedEnergy(entries) {
    for (const key of ["m0","rest","total"]) if (entries[key]) positive(entries[key].si, LINKED_FIELDS[key][0]);
    if (entries.kinetic) nonnegative(entries.kinetic.si, "Kinetic energy");
    const candidates = explicitMotion(entries), results = [], notes = [];
    const given = key => entries[key]?.si;
    const magnitudeP = entries.momentum ? Math.abs(given("momentum")) : null;
    const signedP = entries.momentum ? Math.sign(given("momentum")) || 1 : 1;
    const rs = [];
    if (entries.m0) rs.push({ value: positive(checked(given("m0") * C2),"Rest energy"), digits: entryDigits(entries.m0), deps: [entries.m0], formula: "m_0c^2=" + group(num(given("m0"))) + group(num(C)) + "^2" });
    if (entries.rest) rs.push({ value: given("rest"), digits: entryDigits(entries.rest), deps: [entries.rest], formula: num(given("rest")) });
    if (entries.total && entries.kinetic && !entries.m0 && !entries.rest) {
        const value = positive(given("total") - given("kinetic"), "Rest energy E-K");
        rs.push({ value, digits: minDigits(entries.total,entries.kinetic), deps: [entries.total,entries.kinetic],
            formula: "E-K=" + group(num(given("total"))) + "-" + group(num(given("kinetic"))) });
    }
    let rest = rs[0] || null;
    if (rest && entries.total) {
        if (given("total") < rest.value) throw new Error("Total energy must be at least the rest energy.");
        candidates.push(energyCandidate(deltaMotion((given("total") - rest.value)/rest.value), "energyTotal", [...rest.deps,entries.total],
            { total:given("total"), rest:rest.value }));
    }
    if (rest && entries.kinetic) {
        candidates.push(energyCandidate(deltaMotion(given("kinetic")/rest.value), "energyKinetic", [...rest.deps,entries.kinetic],
            { kinetic:given("kinetic"), rest:rest.value }));
    }
    if (rest && entries.momentum) {
        const q = checked((magnitudeP / rest.value) * C);
        const beta = q / Math.hypot(1,q);
        candidates.push(energyCandidate(fromBeta(signedP * beta), "energyMomentum", [...rest.deps,entries.momentum],
            { momentum:given("momentum"), rest:rest.value }, true));
    }
    if (!rest && entries.total && entries.momentum) {
        const beta = checked(given("momentum") / given("total") * C);
        candidates.push(energyCandidate(fromBeta(beta), "energyTotalP", [entries.total,entries.momentum],
            { momentum:given("momentum"), total:given("total") }, true));
    }
    if (!rest && entries.kinetic && entries.momentum) {
        const K = given("kinetic");
        if ((K === 0) !== (magnitudeP === 0)) throw new Error("For a massive particle, zero kinetic energy and zero momentum must occur together.");
        if (K > 0) {
            const z = checked(K / magnitudeP / C);
            if (z >= 1) throw new Error("For a massive particle, kinetic energy must be less than |p|c.");
            candidates.push(energyCandidate(fromBeta(signedP * (2*z/(1+z*z))), "energyKineticP", [entries.kinetic,entries.momentum],
                { kinetic:K, momentum:given("momentum"), z }, true));
        }
    }
    if (given("kinetic") === 0 || magnitudeP === 0) {
        candidates.push(motionCandidate(fromBeta(0), "energyRest", [entries.kinetic?.si === 0 ? entries.kinetic : entries.momentum],
            [0,0], true));
    }
    if (entries.m0 && entries.rest) {
        const a = rs[0].value, b = entries.rest.si;
        if (Math.abs(a-b) > Math.max(1e-12*Math.max(a,b), a*halfRelative(entries.m0)+b*halfRelative(entries.rest))) {
            throw new Error("The invariant mass and rest energy are inconsistent.");
        }
    }
    const idxK = candidates.findIndex(c=>c.source==="energyKinetic");
    const idxE = candidates.findIndex(c=>c.source==="energyTotal");
    if (idxK>=0 && idxE>=0 && idxK>idxE) {
        const k=candidates.splice(idxK,1)[0]; candidates.splice(idxE,0,k);
    }
    const info = chooseMotion(candidates, entries);
    if (info) {
        if (info.motion.beta !== 0 && (given("kinetic") === 0 || magnitudeP === 0)) throw new Error("Non-zero speed requires non-zero kinetic energy and momentum.");
        if (info.motion.beta === 0 && (given("kinetic") > 0 || magnitudeP > 0)) throw new Error("Zero speed requires zero kinetic energy and momentum.");
    }
    if (info && !rest) {
        const { gamma, deltaGamma, beta } = info.motion;
        if (entries.total) rest = { value: positive(given("total")/gamma,"Rest energy"), digits: Math.min(info.digits,entryDigits(entries.total)),
            deps: [entries.total], formula: "\\frac{E}{\\gamma}=\\frac{" + group(num(given("total"))) + "}{" + group(num(gamma)) + "}" };
        else if (entries.kinetic && deltaGamma > 0) rest = { value: positive(given("kinetic")/deltaGamma,"Rest energy"), digits: Math.min(info.digits,entryDigits(entries.kinetic)),
            deps: [entries.kinetic], formula:"\\frac{K}{\\gamma-1}=\\frac{" + group(num(given("kinetic"))) + "}{" + group(num(deltaGamma)) + "}" };
        else if (entries.momentum && beta !== 0) rest = { value: positive(checked(magnitudeP / Math.abs(beta) / gamma * C),"Rest energy"), digits: Math.min(info.digits,entryDigits(entries.momentum)),
            deps: [entries.momentum], formula:"\\frac{|p|c}{\\gamma|\\beta|}=\\frac{" + group(num(magnitudeP)) + group(num(C)) + "}{" + group(num(gamma)) + group(num(Math.abs(beta))) + "}" };
    }
    // A conservative rounding allowance catches incompatible redundant energy
    // measurements without rejecting ordinary teacher-rounded inputs.
    const allowance = Math.min(0.25, 2 * Object.values(entries).reduce((sum,e)=>sum+halfRelative(e),0));
    let rounded = false;
    function addOrCheck(key,value,digits,formula,magnitude = false) {
        if (entries[key]) {
            if (!nearEntry(entries[key].si,value,allowance)) throw new Error("The entered " + LINKED_FIELDS[key][0] + " is inconsistent with the other quantities.");
            if (!nearEntry(entries[key].si,value,1e-12)) rounded = true;
        } else results.push(derived(key,value,digits,formula,magnitude));
    }
    if (rest) {
        const R = rest.value, mass = positive(checked(R/C2),"Invariant mass"), c2 = group(num(C)) + "^2";
        addOrCheck("rest",R,rest.digits,rest.formula);
        addOrCheck("m0",mass,rest.digits,"\\frac{E_0}{c^2}=\\frac{" + group(num(R)) + "}{" + c2 + "}");
        if (info) {
            const { gamma, deltaGamma, v } = info.motion;
            const digits = Math.min(info.digits,rest.digits);
            const g = group(num(gamma)), r = group(num(R));
            addOrCheck("total",checked(gamma*R),digits,"\\gamma E_0=" + g + r);
            addOrCheck("kinetic",checked(deltaGamma*R),digits,"(\\gamma-1)E_0=" + group(num(deltaGamma)) + r);
            addOrCheck("momentum",checked((mass * gamma) * v),digits,"\\gamma m_0" + (info.signed ? "v=" : "|v|=") + g + group(num(mass)) + group(num(v)),!info.signed);
        }
    } else if (info && info.motion.beta === 0) {
        addOrCheck("kinetic",0,info.digits,"(\\gamma-1)E_0=0");
        addOrCheck("momentum",0,info.digits,"\\gamma m_0v=0");
        notes.push("At rest, zero momentum and kinetic energy cannot determine invariant mass.");
    }
    if (info?.rounded || rounded) notes.push("Redundant inputs agree within the rounding allowance; calculated quantities use the chosen known inputs.");
    return { info, results, notes };
}

export function initialise() {
    const $ = id => document.getElementById(id);
    const mode = $("relMode"), source = $("relSource"), sig = $("sigFigCheckbox");
    const fields = new Map(), outputUnits = new Map();
    let motionInput = "speed";
    let modeTarget = null;
    const isLinked = () => mode.value === "basic" || mode.value === "energy";
    const modeSaved = new Map();
    const shared = {};
    let previousMode = mode.value;
    function addLinkedInput(parent, key) {
        const [label, kind, unit] = LINKED_FIELDS[key];
        const f = addInput(parent, key, label, kind, unit, "Leave blank to calculate");
        f.linked = true;
        f.status = element("div", "small fw-semibold mt-1", "");
        f.status.id = "relFieldStatus_" + key;
        f.input.setAttribute("aria-describedby", f.status.id);
        parent.append(f.status);
        return f;
    }
    function linkedSection(parent, heading, keys) {
        const card = box(parent);
        card.append(element("h3", "h6 mb-3", heading));
        keys.forEach((key, index) => {
            if (index) card.append(element("div", "mt-3"));
            addLinkedInput(card, key);
        });
    }
    function buildLinkedParameters(parent) {
        if (mode.value === "basic") {
            linkedSection(parent, "Time dilation", ["t0","t"]);
            linkedSection(parent, "Length contraction", ["L0","L"]);
            const details = element("details", "border rounded-3 bg-light p-3");
            details.append(element("summary", "fw-bold", "Relativistic mass (legacy convention)"));
            const inside = element("div", "mt-3");
            inside.append(element("p", "small text-muted", "Invariant mass does not change with speed. The older relativistic-mass convention is E/c\u00b2."));
            addLinkedInput(inside,"m0"); inside.append(element("div","mt-3")); addLinkedInput(inside,"mrel");
            details.append(inside); parent.append(details);
        } else {
            linkedSection(parent, "Mass and energies", ["m0","rest","total","kinetic","momentum"]);
        }
    }
    function resetLinkedReadouts() {
        for (const f of fields.values()) {
            if (!f.linked) continue;
            f.input.placeholder = "Leave blank to calculate";
            delete f.input.dataset.result;
            f.input.classList.remove("border-primary");
            f.status.textContent = "";
        }
    }
    function captureFields() {
        const state = {};
        for (const [key,f] of fields) {
            state[key] = { text:f.input.value, unit:f.unit, cache:f.cache };
        }
        modeSaved.set(previousMode,state);
        if (previousMode === "basic" || previousMode === "energy") {
            shared.speed = state.speed;
            shared.factor = state.factor;
        } else if (state.motion) {
            shared.speed = state.motion;
        }
    }
    function restoreField(key, state) {
        const f = fields.get(key);
        if (!f || !state) return;
        f.input.value = state.text;
        if (f.unitEl && Object.hasOwn(UNITS[f.kind],state.unit)) {
            f.unit = state.unit; f.unitEl.value = state.unit;
        }
        f.cache = state.cache || null;
    }
    function switchCalculation() {
        captureFields();
        previousMode = mode.value;
        rebuildSpeed();
        rebuildParameters();
        for (const [key,state] of Object.entries(modeSaved.get(previousMode) || {})) restoreField(key,state);
        if (isLinked()) {
            restoreField("speed",shared.speed);
            restoreField("factor",shared.factor);
        } else {
            // Only a genuinely entered signed velocity may be used for a
            // reference-frame transformation; inferred magnitudes stay separate.
            restoreField("motion",shared.speed);
        }
        calculate();
    }
    function linkedOutput(key, value, digits, magnitude = false) {
        const f = fields.get(key);
        const shown = formatted(checked(value / UNITS[f.kind][f.unit].factor),digits);
        const label = magnitude && key === "speed" ? "Relative speed magnitude (|v|)"
            : magnitude && key === "momentum" ? "Momentum magnitude (|p|)" : LINKED_FIELDS[key][0];
        f.input.dataset.result = shown;
        f.input.placeholder = shown;
        f.input.classList.add("border-primary");
        f.status.textContent = "Calculated" + (magnitude ? " magnitude" : "") + ": " + shown + (UNITS[f.kind][f.unit].label ? " " + UNITS[f.kind][f.unit].label : "");
        f.status.classList.add("text-primary");
        return appendResult($("relResults"),label,value,f.kind,f.unit,digits);
    }
    function linkedWorkMotion(info, entries, lines) {
        const { gamma, beta, v, deltaGamma } = info.motion, d=info.digits;
        const b = group(num(beta)), g = group(num(gamma)), c = group(num(C));
        const source = info.source, details = info.details;
        if (source === "speed") {
            lines.push("v&=" + quantity(v,"speed"), "\\beta&=\\frac{v}{c}=\\frac{" + group(num(v)) + "}{" + num(C) + "}\\approx" + finalNumber(beta,d));
        } else if (["time","length","mass"].includes(source)) {
            lines.push("\\gamma&=" + details.ratio + "=\\frac{" + num(details.high) + "}{" + num(details.low) + "}\\approx" + finalNumber(gamma,d));
        } else if (source === "factor") {
            lines.push("\\gamma&=" + finalNumber(gamma,d));
        } else if (source === "energyTotal") {
            if (!entries.rest && !entries.m0 && entries.total && entries.kinetic) lines.push("E_0&=E-K=" + group(num(entries.total.si)) + "-" + group(num(entries.kinetic.si)) + "\\approx" + quantity(details.rest,"energy"));
            lines.push("\\gamma&=\\frac{E}{E_0}=\\frac{" + num(details.total) + "}{" + num(details.rest) + "}\\approx" + finalNumber(gamma,d));
        } else if (source === "energyKinetic") {
            if (!entries.rest && !entries.m0 && entries.total && entries.kinetic) lines.push("E_0&=E-K=" + group(num(entries.total.si)) + "-" + group(num(entries.kinetic.si)) + "\\approx" + quantity(details.rest,"energy"));
            lines.push("\\gamma&=1+\\frac{K}{E_0}=1+\\frac{" + num(details.kinetic) + "}{" + num(details.rest) + "}\\approx" + finalNumber(gamma,d));
        } else if (source === "energyMomentum") {
            lines.push("\\gamma&=\\sqrt{1+\\left(\\frac{pc}{E_0}\\right)^2}");
            lines.push("&=\\sqrt{1+\\left(\\frac{" + group(num(details.momentum)) + c + "}{" + num(details.rest) + "}\\right)^2}\\approx" + finalNumber(gamma,d));
        } else if (source === "energyTotalP") {
            lines.push("\\beta&=\\frac{pc}{E}=\\frac{" + group(num(details.momentum)) + c + "}{" + num(details.total) + "}\\approx" + finalNumber(beta,d));
        } else if (source === "energyKineticP") {
            lines.push("z&=\\frac{K}{|p|c}=\\frac{" + num(details.kinetic) + "}{" + group(num(Math.abs(details.momentum))) + c + "}\\approx" + num(details.z));
            lines.push("|\\beta|&=\\frac{2z}{1+z^2}=\\frac{2" + group(num(details.z)) + "}{1+" + group(num(details.z)) + "^2}\\approx" + finalNumber(Math.abs(beta),d));
        } else {
            lines.push("\\beta&=0","\\gamma&=1");
        }
        if (["speed","energyTotalP","energyKineticP"].includes(source)) {
            lines.push("\\gamma&=\\frac{1}{\\sqrt{1-\\beta^2}}=\\frac{1}{\\sqrt{1-" + b + "^2}}\\approx" + finalNumber(gamma,d));
        } else if (source !== "energyRest") {
            // The rationalised expression preserves small nonzero gamma-1.
            lines.push("|\\beta|&=\\sqrt{\\frac{(\\gamma-1)(\\gamma+1)}{\\gamma^2}}");
            lines.push("&=\\sqrt{\\frac{" + group(num(deltaGamma)) + "}{" + g + "}\\left(1+\\frac{1}{" + g + "}\\right)}\\approx" + finalNumber(Math.abs(beta),d));
        }
        const symbol = info.signed ? "v" : "|v|";
        lines.push(symbol + "&=" + (info.signed ? "\\beta c" : "|\\beta|c") + "=" + group(num(info.signed ? beta : Math.abs(beta))) + c + "\\approx" + finalQuantity(v,"speed",d));
        if (!entries.factor) linkedOutput("factor",gamma,d);
        if (!entries.speed) {
            const answer = linkedOutput("speed",v,d,!info.signed);
            if (fields.get("speed").unit !== "ms") lines.push("&\\approx" + answer);
        }
        $("relGamma").textContent = formatted(gamma,d);
        $("relBeta").textContent = formatted(beta,d);
        $("relSI").textContent = formatted(v,d);
        $("relSpeedSummaryLabel").textContent = info.signed ? "Velocity in m/s" : "Speed magnitude in m/s";
        $("relBetaSummaryLabel").textContent = info.signed ? "v/c (\u03b2)" : "|v|/c (|\u03b2|)";
    }
    function calculateLinked() {
        const entries = {};
        for (const [key,f] of fields) {
            if (!f.linked) continue;
            const e = read(key);
            if (e) entries[key] = e;
        }
        const solution = mode.value === "basic" ? solveLinkedRelativity(entries) : solveLinkedEnergy(entries);
        const lines = [];
        if (solution.info) linkedWorkMotion(solution.info,entries,lines);
        for (const step of solution.results) {
            const f = fields.get(step.key);
            const symbol = step.magnitude && step.key === "momentum" ? "|p|" : LINKED_FIELDS[step.key][3];
            const answer = linkedOutput(step.key,step.value,step.digits,step.magnitude);
            lines.push(symbol + "&=" + step.formula);
            if (f.unit === baseUnits[f.kind]) lines.push("&\\approx" + answer);
            else lines.push("&\\approx" + finalQuantity(step.value,f.kind,step.digits),"&\\approx" + answer);
        }
        if (lines.length) showWork(lines);
        let message = solution.info ? "Relative motion determined. Enter any additional known quantities to calculate their linked values."
            : "Enter a speed, Lorentz factor or two independent related quantities.";
        if (solution.results.length || (solution.info && (!entries.speed || !entries.factor))) {
            $("relResultHint").textContent = "Calculated readouts remain separate from entered data. Intermediate values retain their precision; final answers follow both formatting settings.";
        }
        if (solution.info && !solution.info.signed) message += " Speed is a magnitude; direction cannot be inferred.";
        if (solution.indeterminateZero && !solution.info) message += " Two zero intervals do not determine the Lorentz factor.";
        if (solution.info?.rounded && mode.value === "basic") message += " Redundant inputs agree within their rounding precision; calculations use the first independent motion source.";
        if (solution.notes?.length) message += " " + solution.notes.join(" ");
        setStatus(message);
    }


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
        if (isLinked()) {
            equation(p,gammaEquation);
            equation(p,inverseGammaEquation);
            if (m === "basic") {
                equation(p,"\\Delta t=\\gamma\\Delta t_0,\\quad L=\\frac{L_0}{\\gamma}");
                equation(p,"m_{\\mathrm{rel}}=\\gamma m_0");
                $("relDefinition").textContent = "Time dilation, length contraction and the legacy relativistic-mass relationship can be solved in either direction. A ratio determines speed magnitude, not direction.";
            } else {
                equation(p,"E_0=m_0c^2,\\quad E=\\gamma E_0");
                equation(p,"K=E-E_0=(\\gamma-1)E_0");
                equation(p,"p=\\gamma m_0v,\\quad E^2=E_0^2+p^2c^2");
                $("relDefinition").textContent = definitions.energy;
            }
            return;
        }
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
        const p = $("relSpeedFields"); p.replaceChildren();
        for (const key of ["motion","speed","factor"]) fields.delete(key);
        source.value = "speed";
        motionInput = "speed";
        if (isLinked()) {
            addLinkedInput(p,"speed");
            p.append(element("div","mt-3"));
            addLinkedInput(p,"factor");
            $("relSpeedHint").textContent = "Enter a speed or Lorentz factor, or leave both blank and enter a pair of related quantities below.";
            return;
        }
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
        for (const key of [...fields.keys()]) if (!["motion","speed","factor"].includes(key)) fields.delete(key);
        outputUnits.clear();
        modeTarget = null;
        const m = mode.value, directional = ["lorentz", "velocity", "galilean"].includes(m);
        if (isLinked()) { buildLinkedParameters(p); refreshEquations(); calculate(); return; }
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
        resetLinkedReadouts();
        $("relSpeedSummaryLabel").textContent = "Velocity in m/s";
        $("relBetaSummaryLabel").textContent = "v/c (\u03b2)";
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
            if (isLinked()) { calculateLinked(); return; }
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
            if (isLinked()) resetResult();
            $("relResults").replaceChildren();
            $("relWorked").classList.add("d-none"); $("relLatexPanel").classList.add("d-none"); $("relLatex").value = "";
            setStatus(error.message, true);
        }
    }
    rebuildSpeed();
    rebuildParameters();
    mode.addEventListener("change", switchCalculation);
    source.addEventListener("change", () => {
        let previous = null; try { previous = currentMotion(); } catch {}
        rebuildSpeed(previous); refreshEquations(); calculate();
    });
    sig.addEventListener("change", calculate);
    $("relForm").addEventListener("submit", event => { event.preventDefault(); calculate(); });
    $("relCopyLatex").addEventListener("click", () => copy($("relLatex").value));
    $("clearButton").addEventListener("click", () => {
        modeSaved.clear(); delete shared.speed; delete shared.factor;
        for (const f of fields.values()) { f.input.value = ""; f.cache = null; }
        calculate(); (fields.get("speed") || fields.get("motion"))?.input.focus();
    });
}
