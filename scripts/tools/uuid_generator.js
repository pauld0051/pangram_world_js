/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(`uu-${id}`);
  const MAX = 10000;
  const MAX_INPUT = 1000000;
  const cryptoAPI = globalThis.crypto;
  let batch = [];

  // ========================================
  // GENERATE RANDOM VERSION 4 UUIDs
  // ========================================

  function uuid4() {
    if (typeof cryptoAPI?.randomUUID === "function") {
      return cryptoAPI.randomUUID().toLowerCase();
    }

    // Secure fallback for browsers without randomUUID().
    if (!cryptoAPI?.getRandomValues) {
      throw new Error("Secure randomness is unavailable in this browser.");
    }

    const bytes = cryptoAPI.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
      "",
    );

    return hyphenate(hex);
  }

  function hyphenate(hex) {
    return [
      hex.slice(0, 8),
      hex.slice(8, 12),
      hex.slice(12, 16),
      hex.slice(16, 20),
      hex.slice(20),
    ].join("-");
  }

  function status(id, message, error = false) {
    $(id).textContent = message;
    $(id).dataset.error = String(error);
  }

  function formatted() {
    return batch.map((uuid) => {
      if ($("upper").checked) uuid = uuid.toUpperCase();
      if ($("compact").checked) uuid = uuid.replace(/-/g, "");
      if ($("braces").checked) uuid = `{${uuid}}`;
      return uuid;
    });
  }

  function render() {
    $("output").value = formatted().join("\n");
    $("copy-status").textContent = "";

    for (const id of ["copy", "txt", "csv", "json", "use"]) {
      $(id).disabled = batch.length === 0;
    }
  }

  function generate() {
    const raw = $("count").value.trim();
    const count = Number(raw);

    if (!raw || !Number.isInteger(count) || count < 1 || count > MAX) {
      status(
        "status",
        "Enter a whole number from 1 to 10,000. Previous results are unchanged.",
        true,
      );
      return;
    }

    try {
      const unique = new Set();
      let attempts = 0;

      while (unique.size < count) {
        if (++attempts > count + 100) {
          throw new Error("Too many repeated random values. Please try again.");
        }

        unique.add(uuid4());
      }

      batch = Array.from(unique);
      render();

      status(
        "status",
        `${count.toLocaleString("en-GB")} UUID${count === 1 ? "" : "s"} generated. No duplicates within this batch.`,
      );
    } catch (error) {
      status("status", error.message || "UUID generation failed.", true);
    }
  }

  // ========================================
  // COPY AND DOWNLOAD
  // ========================================

  async function copy() {
    const output = $("output");
    const text = output.value;

    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);

      if (output.value === text) {
        $("copy-status").textContent = "Copied to clipboard.";
      }
    } catch {
      if (output.value !== text) return;

      output.focus();
      output.select();

      $("copy-status").textContent =
        "Clipboard unavailable. Copy the selected text manually.";
    }
  }

  function download(format) {
    if (!batch.length) return;

    const list = formatted();

    const contents = {
      txt: () => list.join("\n") + "\n",
      csv: () => "uuid\r\n" + list.join("\r\n") + "\r\n",
      json: () => JSON.stringify(list, null, 2) + "\n",
    };

    const types = {
      txt: "text/plain",
      csv: "text/csv",
      json: "application/json",
    };

    const blob = new Blob([contents[format]()], {
      type: `${types[format]};charset=utf-8`,
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `pangram-world-uuids.${format}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  // ========================================
  // NORMALISE AND VALIDATE UUIDs
  // ========================================

  function normalise(value) {
    let text = value.trim().replace(/^urn:uuid:/i, "");

    if (text.startsWith("{") && text.endsWith("}")) {
      text = text.slice(1, -1);
    }

    const compact = /^[0-9a-f]{32}$/i;
    const standard =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!compact.test(text) && !standard.test(text)) {
      return null;
    }

    return text.replace(/-/g, "").toLowerCase();
  }

  function classify(hex) {
    if (/^0{32}$/.test(hex)) return ["valid", "Nil UUID"];
    if (/^f{32}$/.test(hex)) return ["valid", "Max UUID"];

    if (!"89ab".includes(hex[16])) {
      return ["other", "Other UUID variant"];
    }

    const version = parseInt(hex[12], 16);

    if (version < 1 || version > 8) {
      return ["other", `Reserved version ${version}`];
    }

    return ["valid", `UUID v${version}${version === 2 ? " (historical)" : ""}`];
  }

  function parseInput(raw) {
    if (raw.length > MAX_INPUT) {
      throw new Error(
        "Input is too large. Paste at most 1,000,000 characters.",
      );
    }

    let text = raw.trim();

    if (!text) {
      throw new Error("Enter at least one UUID to check.");
    }

    let items;

    if (text.startsWith("[")) {
      try {
        items = JSON.parse(text);
      } catch {
        throw new Error("Invalid JSON. Paste a JSON array of UUID strings.");
      }

      if (
        !Array.isArray(items) ||
        !items.every((item) => typeof item === "string")
      ) {
        throw new Error("JSON must be an array of strings.");
      }
    } else {
      // Accept the one-column CSV exported by this tool.
      text = text.replace(/^uuid[ \t]*\r?\n/i, "");
      items = text.split(/[\s,;]+/).filter(Boolean);
    }

    if (!items.length || items.length > MAX) {
      throw new Error("Paste between 1 and 10,000 identifiers.");
    }

    return items;
  }

  function resetReport(message = "Enter identifiers to check their format.") {
    for (const id of ["total", "valid", "other", "invalid", "dupes"]) {
      $(id).textContent = "0";
    }

    $("report").value = "";

    status("check-status", message);
  }

  function validate() {
    resetReport();

    try {
      const items = parseInput($("input").value);

      const counts = {
        valid: 0,
        other: 0,
        invalid: 0,
        dupes: 0,
      };

      const seen = new Map();
      const report = [];

      items.forEach((item, index) => {
        const hex = normalise(item);
        const row = index + 1;

        if (!hex) {
          counts.invalid++;

          const excerpt = JSON.stringify(item.slice(0, 120));

          report.push(
            `${row}. Malformed: ${excerpt}${item.length > 120 ? "…" : ""}`,
          );

          return;
        }

        const [type, description] = classify(hex);

        counts[type]++;

        let note = "";

        if (seen.has(hex)) {
          counts.dupes++;
          note = ` | Duplicate of entry ${seen.get(hex)}`;
        } else {
          seen.set(hex, row);
        }

        report.push(`${row}. ${description} | ${hyphenate(hex)}${note}`);
      });

      $("total").textContent = items.length.toLocaleString("en-GB");

      for (const [id, count] of Object.entries(counts)) {
        $(id).textContent = count.toLocaleString("en-GB");
      }

      $("report").value = report.join("\n");

      const clean = !counts.invalid && !counts.other && !counts.dupes;

      status(
        "check-status",
        clean
          ? "All entries are recognised UUIDs. No duplicates found."
          : "Check complete. Review the counts and detailed results.",
      );
    } catch (error) {
      status("check-status", error.message || "Validation failed.", true);
    }
  }

  // ========================================
  // INTERFACE EVENTS
  // ========================================

  $("generate").addEventListener("click", generate);

  $("count").addEventListener("keydown", (event) => {
    if (event.key === "Enter") generate();
  });

  document.querySelectorAll("#uuidPage [data-uu-count]").forEach((button) => {
    button.addEventListener("click", () => {
      $("count").value = button.dataset.uuCount;
      generate();
    });
  });

  for (const id of ["upper", "compact", "braces"]) {
    $(id).addEventListener("change", render);
  }

  $("clear").addEventListener("click", () => {
    batch = [];
    render();
    status("status", "Generated list cleared.");
  });

  $("copy").addEventListener("click", copy);

  for (const format of ["txt", "csv", "json"]) {
    $(format).addEventListener("click", () => download(format));
  }

  $("validate").addEventListener("click", validate);

  $("input").addEventListener("input", () => {
    resetReport("Input changed. Select Check UUIDs to validate.");
  });

  $("check-clear").addEventListener("click", () => {
    $("input").value = "";
    resetReport();
  });

  $("example").addEventListener("click", () => {
    $("input").value = [
      "550e8400-e29b-41d4-a716-446655440000",
      "{550E8400E29B41D4A716446655440000}",
      "00000000-0000-0000-0000-000000000000",
      "not-a-uuid",
    ].join("\n");

    validate();
  });

  $("use").addEventListener("click", () => {
    $("input").value = $("output").value;
    validate();
  });

  // ========================================
  // INITIALISE
  // ========================================

  // Start with one ready-to-copy UUID.
  generate();
})();
