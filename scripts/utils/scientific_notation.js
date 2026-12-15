/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

const toggleId = "scientificNotationCheckbox";

function enabled() {
  return (
    typeof document !== "undefined" &&
    Boolean(document.getElementById(toggleId)?.checked)
  );
}

// ========================================
// CONVERT TO SCIENTIFIC NOTATION
// ========================================

// Convert the formatted decimal string, not the underlying calculation.
// This preserves the precision selected by the existing calculator.

export function toScientific(value) {
  const text = String(value ?? "");

  const m = text.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);

  if (!m || !(m[2] + (m[3] ?? ""))) return text;

  const [, sign, whole, fraction, power] = m;

  const digits = whole + (fraction ?? "");

  const first = digits.search(/[1-9]/);

  if (first < 0) return text;

  const exponent = whole.length - first - 1 + Number(power ?? 0);

  if (!Number.isSafeInteger(exponent)) return text;

  let coefficient = digits.slice(first);

  if (fraction === undefined) {
    coefficient = coefficient.replace(/0+$/, "");
  }

  const mantissa =
    coefficient[0] + (coefficient.length > 1 ? "." + coefficient.slice(1) : "");

  return `${sign}${mantissa}e${exponent >= 0 ? "+" : ""}${exponent}`;
}

// ========================================
// CALCULATOR INPUT FIELDS
// ========================================

// Native input fields must contain ordinary machine-readable numbers.

export function scientificInput(value) {
  return enabled() ? toScientific(value) : value;
}

// ========================================
// FORMATTED SCIENTIFIC TEXT
// ========================================

// Human-readable result text: 1.23 × 10⁻⁶.

export function scientificText(value) {
  const text = String(scientificInput(value) ?? "");

  const m = text.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))e([+-]?\d+)$/i);

  if (!m) return text;

  const exponent = Number(m[2]);

  if (!Number.isSafeInteger(exponent)) return text;

  const superscript = "⁰¹²³⁴⁵⁶⁷⁸⁹";

  const raised = String(exponent).replace(/[-\d]/g, (c) =>
    c === "-" ? "⁻" : superscript[Number(c)],
  );

  return `${m[1]} × 10${raised}`;
}

// ========================================
// SCIENTIFIC NOTATION TOGGLE
// ========================================

// Reuse the same recalculation event as the significant-figures control.

if (typeof document !== "undefined") {
  document.addEventListener(
    "input",
    (event) => {
      if (event.target.id === toggleId) {
        event.stopPropagation();
      }
    },
    true,
  );

  document.addEventListener(
    "change",
    (event) => {
      if (event.target.id !== toggleId) return;

      event.stopPropagation();

      const sig =
        document.getElementById("sigFigCheckbox") ||
        document.getElementById("rc-sig");

      sig?.dispatchEvent(new Event("change", { bubbles: true }));
    },
    true,
  );
}
