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
  const page = $("travel-page");
  if (!page) return;

  const search = $("travel-search");
  const rows = [...page.querySelectorAll("[data-travel-row]")];

  const fold = (text) =>
    text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

  const entries = [...page.querySelectorAll("button[data-travel]")].map(
    (button) => ({
      button,
      value: button.dataset.travel,
      search: fold(button.dataset.search),
      caption: button.querySelector(".name"),
      name: button.querySelector(".name").textContent,
    }),
  );

  // SEARCH AND FILTER

  function filter() {
    const terms = fold(search.value).trim().split(/\s+/).filter(Boolean);
    let count = 0;

    for (const item of entries) {
      const visible = terms.every((term) => item.search.includes(term));

      item.button.hidden = !visible;

      if (visible) count++;
    }

    for (const row of rows) {
      row.hidden = !row.querySelector("button[data-travel]:not([hidden])");
    }

    $("travel-count").textContent = `${count} of ${entries.length} emojis`;

    $("travel-no-results").hidden = count !== 0;
  }

  search.addEventListener("input", filter);

  $("travel-clear").addEventListener("click", () => {
    search.value = "";
    filter();
    search.focus();
  });

  // CLIPBOARD AND COPY FEEDBACK

  let sequence = 0;
  let last = null;
  let timer;

  function clearFeedback() {
    if (!last) return;

    last.caption.textContent = last.name;
    last.button.classList.remove("travel-copied");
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

    $("travel-manual").hidden = ok;

    $("travel-status").textContent = ok
      ? `Copied: ${item.value} (${item.name})`
      : "Clipboard unavailable. Copy the selected text manually.";

    if (!ok) {
      const field = $("travel-manual-value");

      field.value = item.value;

      field.focus();
      field.select();

      return;
    }

    last = item;

    item.caption.textContent = "Copied!";
    item.button.classList.add("travel-copied");

    timer = setTimeout(clearFeedback, 1400);
  }

  for (const item of entries) {
    item.button.addEventListener("click", () => copy(item));
  }

  // INITIALISE

  filter();
});
