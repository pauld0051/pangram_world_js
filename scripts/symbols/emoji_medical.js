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
  const page = $("medical-page");
  if (!page) return;

  const search = $("medical-search");
  const tone = $("medical-tone");
  const rows = [...page.querySelectorAll("[data-medical-row]")];

  const fold = (text) =>
    text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

  const entries = [...page.querySelectorAll("button[data-medical]")].map(
    (button) => ({
      button,
      value: button.dataset.medical,
      tone: button.dataset.tone,
      mod: button.dataset.mod === "1",
      search: fold(button.dataset.search),
      caption: button.querySelector(".name"),
      name: button.getAttribute("aria-label").replace(/^Copy /, ""),
      label: button.querySelector(".name").textContent,
    }),
  );

  // SEARCH AND SKIN-TONE FILTER

  function filter() {
    const terms = fold(search.value).trim().split(/\s+/).filter(Boolean);
    const selected = tone.value;
    let count = 0;
    let available = 0;

    for (const item of entries) {
      const eligible =
        selected === "all" || (item.mod ? item.tone === selected : true);

      const visible = eligible && terms.every((t) => item.search.includes(t));

      item.button.hidden = !visible;

      if (eligible) available++;
      if (visible) count++;
    }

    for (const row of rows) {
      row.hidden = !row.querySelector("button[data-medical]:not([hidden])");
    }

    $("medical-count").textContent =
      `${count} of ${available} emojis (${entries.length} total including variants)`;

    $("medical-no-results").hidden = count !== 0;
  }

  search.addEventListener("input", filter);
  tone.addEventListener("change", filter);

  $("medical-clear").addEventListener("click", () => {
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

    last.caption.textContent = last.label;
    last.button.classList.remove("medical-copied");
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

    $("medical-manual").hidden = ok;

    $("medical-status").textContent = ok
      ? `Copied: ${item.value} (${item.name})`
      : "Clipboard unavailable. Copy the selected text manually.";

    if (!ok) {
      const field = $("medical-manual-value");

      field.value = item.value;
      field.focus();
      field.select();

      return;
    }

    last = item;

    item.caption.textContent = "Copied!";
    item.button.classList.add("medical-copied");

    timer = setTimeout(clearFeedback, 1400);
  }

  for (const item of entries) {
    item.button.addEventListener("click", () => copy(item));
  }

  // INITIALISE

  filter();
});
