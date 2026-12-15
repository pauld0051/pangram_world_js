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
  const page = $("body-page");

  if (!page) return;

  const search = $("body-search");
  const tone = $("body-tone");
  const rows = [...page.querySelectorAll("[data-body-row]")];

  const fold = (text) =>
    text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

  const entries = [...page.querySelectorAll("button[data-body]")].map(
    (button) => ({
      button,

      value: button.dataset.body,

      tone: button.dataset.tone,

      mod: button.dataset.mod === "1",

      search: fold(button.dataset.search),

      name: button.querySelector(".name").textContent,

      caption: button.querySelector(".name"),
    }),
  );

  // ========================================
  // SEARCH AND SKIN-TONE FILTER
  // ========================================

  function filter() {
    const terms = fold(search.value).trim().split(/\s+/).filter(Boolean);

    const selected = tone.value;

    let count = 0;
    let available = 0;

    for (const item of entries) {
      // Emojis without a supported skin-tone
      // option remain visible in every mode.
      //
      // Mixed-tone handshakes appear in
      // Show all variants.

      const eligible =
        selected === "all" ||
        (item.mod ? item.tone === selected : item.tone === "0");

      const visible = eligible && terms.every((t) => item.search.includes(t));

      item.button.hidden = !visible;

      if (eligible) available++;

      if (visible) count++;
    }

    for (const row of rows) {
      row.hidden = !row.querySelector("button[data-body]:not([hidden])");
    }

    $("body-count").textContent =
      `${count} of ${available} emojis (${entries.length} total including variants)`;

    $("body-no-results").hidden = count !== 0;
  }

  search.addEventListener("input", filter);

  tone.addEventListener("change", filter);

  $("body-clear").addEventListener("click", () => {
    search.value = "";

    filter();

    search.focus();
  });

  // ========================================
  // CLIPBOARD AND COPY FEEDBACK
  // ========================================

  let sequence = 0;
  let last = null;
  let timer;

  function clearFeedback() {
    if (last) {
      last.caption.textContent = last.name;

      last.button.classList.remove("body-copied");

      last = null;
    }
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

    $("body-manual").hidden = ok;

    $("body-status").textContent = ok
      ? `Copied: ${item.value} (${item.name})`
      : "Clipboard unavailable. Copy the selected text manually.";

    if (!ok) {
      const field = $("body-manual-value");

      field.value = item.value;

      field.focus();

      field.select();

      return;
    }

    last = item;

    item.caption.textContent = "Copied!";

    item.button.classList.add("body-copied");

    timer = setTimeout(clearFeedback, 1400);
  }

  for (const item of entries) {
    item.button.addEventListener("click", () => copy(item));
  }

  // ========================================
  // INITIALISE
  // ========================================

  filter();
});
