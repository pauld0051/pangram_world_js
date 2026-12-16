/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

import { scientificInput } from "./scientific_notation.js";

// ========================================
// LATEX NUMBER FORMATTING
// ========================================

export function latexNumber(value, group = false) {
  const text = String(value).trim().replace(/−/g, "-").replace(/,/g, ".");

  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
    throw Error("Invalid number for worked LaTeX.");
  }

  const formatted = scientificInput(text);
  const match = formatted.match(/^(.+)e([+-]?\d+)$/i);

  const latex = match
    ? String.raw`${match[1]}\times 10^{${Number(match[2])}}`
    : formatted;

  return group && (match || formatted.startsWith("-"))
    ? String.raw`\left(${latex}\right)`
    : latex;
}

// ========================================
// BUILD WORKED SOLUTION
// ========================================

export function buildWorkedLatex({
  symbol,
  formula,
  substitution,
  result,
  unit = "",
  conversions = [],
}) {
  const answer = (value, units) =>
    latexNumber(value) + (units ? String.raw`\,${units}` : "");

  const lines = [
    `${symbol}&=${formula}`,
    `&=${substitution}`,
    String.raw`&\approx ${answer(result, unit)}`,
  ];

  for (const conversion of conversions) {
    lines.push(
      String.raw`&\approx ${answer(conversion.value, conversion.unit)}`,
    );
  }

  return String.raw`\begin{aligned}
${lines.join(String.raw`\\` + "\n")}
\end{aligned}`;
}

// ========================================
// DISPLAY AND COPY WORKED SOLUTION
// ========================================

export function appendWorkedLatex(
  container,
  latex,
  { title = "", cardClass = "border rounded-3 p-3" } = {},
) {
  const doc = container.ownerDocument;

  const card = doc.createElement("section");
  card.className = cardClass;
  card.style.minWidth = "0";

  if (title) {
    const heading = doc.createElement("strong");
    heading.textContent = title;
    card.append(heading);
  }

  const math = doc.createElement("div");
  math.className = "overflow-auto my-2";
  math.textContent = latex;

  try {
    if (window.katex) {
      window.katex.render(latex, math, {
        displayMode: true,
        throwOnError: true,
      });
    }
  } catch {
    // Preserve the equation if rendering fails.
    math.textContent = latex;
  }

  const details = doc.createElement("details");
  details.className = "small mb-2";

  const summary = doc.createElement("summary");
  summary.textContent = "Raw LaTeX";

  const source = doc.createElement("textarea");
  source.className = "form-control font-monospace mt-2";
  source.rows = 4;
  source.readOnly = true;
  source.spellcheck = false;

  source.setAttribute("aria-label", title ? title + " raw LaTeX" : "Raw LaTeX");

  source.value = latex;

  details.append(summary, source);

  const copy = doc.createElement("button");
  copy.type = "button";
  copy.className = "btn btn-sm btn-outline-secondary";
  copy.textContent = "Copy LaTeX";

  if (title) {
    copy.setAttribute("aria-label", "Copy " + title + " LaTeX");
  }

  const feedback = doc.createElement("span");
  feedback.className = "small text-muted ms-2";
  feedback.setAttribute("role", "status");

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(latex);
      feedback.textContent = "LaTeX copied.";
    } catch {
      details.open = true;
      source.focus();
      source.select();

      feedback.textContent = "Selected. Press Ctrl+C or Command+C to copy.";
    }
  });

  card.append(math, details, copy, feedback);
  container.append(card);

  return card;
}
