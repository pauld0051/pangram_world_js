/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

// sig_fig_util.js

function normaliseInput(value) {
  if (value == null) return "";
  return String(value).trim().replace(/−/g, "-").replace(/,/g, ".");
}

export function calculateSigFigs(value) {
  const input = normaliseInput(value);

  // Validate the entire number, including any exponent.
  const match = input.match(/^[+-]?(\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i);

  if (!match) return 0;

  // Only the coefficient determines significant figures.
  const str = match[1];

  // Decimal numbers
  if (str.includes(".")) {
    const digits = str.replace(".", "");
    const trimmed = digits.replace(/^0+/, "");

    return trimmed.length;
  }

  // Integers without a decimal point
  const noLeadingZeros = str.replace(/^0+/, "");
  const noTrailingZeros = noLeadingZeros.replace(/0+$/, "");

  return noTrailingZeros.length;
}

export function findLeastSigFigs(inputs) {
  let least = Infinity;

  for (const value of inputs) {
    const str = normaliseInput(value);

    if (str === "") continue;

    const sigFigs = calculateSigFigs(str);

    if (sigFigs > 0 && sigFigs < least) {
      least = sigFigs;
    }
  }

  return least === Infinity ? 0 : least;
}

export function formatToSigFigs(value, sigFigs) {
  if (!Number.isFinite(value)) return "";

  if (!Number.isInteger(sigFigs) || sigFigs < 1 || sigFigs > 100) {
    return String(value);
  }

  const rounded = value.toPrecision(sigFigs);

  // Preserve the existing zero formatting convention.
  if (value === 0) return rounded;

  // Scientific notation makes significant trailing zeros explicit.
  return calculateSigFigs(rounded) === sigFigs
    ? rounded
    : value.toExponential(sigFigs - 1);
}

export function formatPlainNumber(value) {
  if (!Number.isFinite(value)) return "";

  // Avoid binary floating-point noise and forced trailing zeros.
  return Number.parseFloat(Number(value).toPrecision(12)).toString();
}
