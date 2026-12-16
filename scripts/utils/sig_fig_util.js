/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

function normaliseInput(value) {
  if (value == null) return "";
  return String(value).trim().replace(/−/g, "-").replace(/,/g, ".");
}

export function calculateSigFigs(value) {
  const match = normaliseInput(value).match(
    /^[+-]?(\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i,
  );

  if (!match) return 0;

  const str = match[1];
  const digits = str.replace(".", "").replace(/^0+/, "");

  return str.includes(".") ? digits.length : digits.replace(/0+$/, "").length;
}

export function findLeastSigFigs(inputs) {
  let least = Infinity;

  for (const value of inputs) {
    const count = calculateSigFigs(value);

    if (count > 0) least = Math.min(least, count);
  }

  return least === Infinity ? 0 : least;
}

// ========================================
// SIGNIFICANT FIGURE ROUNDING
// ========================================
// Decimal halfway values round away from zero.

export function formatToSigFigs(value, sigFigs) {
  if (!Number.isFinite(value)) return "";

  if (!Number.isInteger(sigFigs) || sigFigs < 1 || sigFigs > 100) {
    return String(value);
  }

  if (value === 0) return value.toPrecision(sigFigs);

  const sign = value < 0 ? "-" : "";

  const [coefficient, power] = Math.abs(value).toExponential().split("e");

  const source = coefficient.replace(".", "");

  let exponent = Number(power);
  let digits = source.slice(0, sigFigs).padEnd(sigFigs, "0");

  if ((source[sigFigs] ?? "0") >= "5") {
    digits = (BigInt(digits) + 1n).toString();

    if (digits.length > sigFigs) {
      exponent++;
      digits = digits.slice(0, sigFigs);
    }
  }

  const point = exponent + 1;

  const ambiguous =
    point > sigFigs || (point === sigFigs && digits.endsWith("0"));

  if (ambiguous || exponent < -6) {
    const mantissa = digits[0] + (sigFigs > 1 ? "." + digits.slice(1) : "");

    return `${sign}${mantissa}e${exponent >= 0 ? "+" : ""}${exponent}`;
  }

  if (point <= 0) {
    return sign + "0." + "0".repeat(-point) + digits;
  }

  if (point < sigFigs) {
    return sign + digits.slice(0, point) + "." + digits.slice(point);
  }

  return sign + digits;
}

// ========================================
// UNROUNDED DISPLAY
// ========================================

export function formatPlainNumber(value) {
  if (!Number.isFinite(value)) return "";

  return Number.parseFloat(Number(value).toPrecision(12)).toString();
}
