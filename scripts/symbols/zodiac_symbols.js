/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const page = $("symbol-page");
  if (!page) return;

  const search = $("symbol-search");
  const rows = [...page.querySelectorAll("[data-symbol-row]")];

  const fold = (text) =>
    text
      .normalize("NFKD")
      .replace(/\p{M}/gu, (mark) => (/[\uFE0E\uFE0F]/u.test(mark) ? mark : ""))
      .toLowerCase();

  const entries = [...page.querySelectorAll("button[data-copy-symbol]")].map(
    (button) => ({
      button,
      value: button.dataset.copySymbol,
      search: fold(button.dataset.search),
      caption: button.querySelector(".name"),
      name: button.querySelector(".name").textContent,
    }),
  );

  // Search and filter

  function filter() {
    const terms = fold(search.value).trim().split(/\s+/).filter(Boolean);

    const visible = entries.filter((item) => {
      const match = terms.every((term) => item.search.includes(term));

      item.button.hidden = !match;

      return match;
    });

    for (const row of rows) {
      row.hidden = !row.querySelector("button[data-copy-symbol]:not([hidden])");
    }

    const unique = new Set(visible.map((item) => item.value)).size;

    $("symbol-count").textContent =
      `${visible.length} of ${entries.length} tiles (${unique} unique sequences)`;

    $("symbol-no-results").hidden = visible.length !== 0;
  }

  search.addEventListener("input", filter);

  $("symbol-clear").addEventListener("click", () => {
    search.value = "";

    filter();

    search.focus();
  });

  // Clipboard and copy feedback

  let sequence = 0;
  let last = null;
  let timer;

  function clearFeedback() {
    if (!last) return;

    last.caption.textContent = last.name;

    last.button.classList.remove("symbol-copied");

    last = null;
  }

  async function copy(item) {
    const request = ++sequence;

    clearTimeout(timer);
    clearFeedback();

    let ok = false;

    try {
      await navigator.clipboard.writeText(item.value);

      ok = true;
    } catch {
      if (request !== sequence) return;

      const previous = document.activeElement;
      const field = document.createElement("textarea");

      field.value = item.value;
      field.readOnly = true;

      field.style.cssText = "position:fixed;left:0;top:0;opacity:0";

      document.body.append(field);

      field.focus();
      field.select();

      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      } finally {
        field.remove();

        previous?.focus({ preventScroll: true });
      }
    }

    if (request !== sequence) return;

    $("symbol-manual").hidden = ok;

    $("symbol-status").textContent = ok
      ? `Copied: ${item.value} (${item.name})`
      : "Clipboard unavailable. Copy the selected text manually.";

    if (!ok) {
      const field = $("symbol-manual-value");

      field.value = item.value;
      field.focus();
      field.select();

      return;
    }

    last = item;

    item.caption.textContent = "Copied!";

    item.button.classList.add("symbol-copied");

    timer = setTimeout(clearFeedback, 1400);
  }

  for (const item of entries) {
    item.button.addEventListener("click", () => copy(item));
  }

  filter();
});
