/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const MIN = 8,
    MAX = 15;
  const FULL = (1 << 26) - 1;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  const $ = (id) => document.getElementById(id);

  const random = (list) => list[Math.floor(Math.random() * list.length)];

  const wordCount = (text) =>
    text.trim() ? text.trim().split(/\s+/).length : 0;

  // ========================================
  // ALPHABET COVERAGE
  // ========================================

  function letterMask(text) {
    let mask = 0;

    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i) | 32;

      if (code >= 97 && code <= 122) {
        mask |= 1 << (code - 97);
      }
    }

    return mask;
  }

  function bitCount(mask) {
    let count = 0;

    while (mask) {
      mask &= mask - 1;
      count++;
    }

    return count;
  }

  // ========================================
  // RANDOM WORD ORDER
  // Fisher-Yates shuffle.
  // ========================================

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));

      [list[i], list[j]] = [list[j], list[i]];
    }

    return list;
  }

  // ========================================
  // BUILD INDEXED DICTIONARY
  //
  // Each word is indexed according to
  // the letters it contains.
  //
  // Licence notices and comments are ignored.
  // ========================================

  function buildDictionary(text) {
    const words = [
      ...new Set(
        text
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter((s) => /^[a-z]{3,10}$/.test(s)),
      ),
    ];

    const entries = words.map((word) => ({
      word,
      mask: letterMask(word),
    }));

    const byLetter = Array.from({ length: 26 }, () => []);

    for (const entry of entries) {
      for (let i = 0; i < 26; i++) {
        if (entry.mask & (1 << i)) {
          byLetter[i].push(entry);
        }
      }
    }

    if (entries.length < 1000 || byLetter.some((list) => !list.length)) {
      throw new Error("Invalid vocabulary file.");
    }

    return { entries, byLetter };
  }

  // ========================================
  // RANDOM PANGRAM GENERATION
  //
  // No sentence templates.
  // No repeated full dictionary searches.
  // No unlimited search attempts.
  // ========================================

  function generate(n, dictionary, recent = new Set()) {
    if (!Number.isInteger(n) || n < MIN || n > MAX) {
      throw new Error("Invalid word count.");
    }

    const { entries, byLetter } = dictionary;

    for (let attempt = 0; attempt < 32; attempt++) {
      const chosen = new Set();

      let covered = 0;

      // Begin with a genuinely random word.

      const first = random(entries);

      chosen.add(first.word);

      covered |= first.mask;

      // Add words containing missing letters.

      while (covered !== FULL && chosen.size < n) {
        const missing = FULL & ~covered;

        const targets = [];

        for (let i = 0; i < 26; i++) {
          if (missing & (1 << i)) {
            targets.push(i);
          }
        }

        // Prioritise rarer missing letters.

        targets.sort((a, b) => byLetter[a].length - byLetter[b].length);

        // Randomly select from the three
        // rarest remaining letters.

        const target = random(targets.slice(0, 3));

        const pool = byLetter[target];

        let best = null;
        let bestScore = -Infinity;

        const remaining = n - chosen.size;

        // Sample only 48 candidates.
        // Never scan the full dictionary.

        for (let i = 0; i < 48; i++) {
          const entry = random(pool);

          if (chosen.has(entry.word)) {
            continue;
          }

          const gain = bitCount(entry.mask & missing);

          // Reward new letter coverage,
          // while retaining randomness.

          const score =
            gain * (remaining <= 3 ? 2 : 1.2) +
            Math.random() * 3 -
            entry.word.length * 0.08;

          if (score > bestScore) {
            best = entry;
            bestScore = score;
          }
        }

        if (!best) break;

        chosen.add(best.word);

        covered |= best.mask;
      }

      // Reject incomplete pangrams.

      if (covered !== FULL) continue;

      // Fill remaining spaces with genuinely
      // random, distinct dictionary words.

      for (let i = 0; i < 128 && chosen.size < n; i++) {
        chosen.add(random(entries).word);
      }

      if (chosen.size !== n) continue;

      // Shuffle every word, including those
      // selected to cover rare letters.

      const phrase = shuffle([...chosen]).join(" ");

      const output = phrase[0].toUpperCase() + phrase.slice(1) + ".";

      // Independently verify the result.

      if (
        !recent.has(output) &&
        letterMask(output) === FULL &&
        wordCount(output) === n
      ) {
        return output;
      }
    }

    throw new Error(
      "No verified pangram found in the allowed attempts. Try again.",
    );
  }

  // ========================================
  // OPTIONAL NODE.JS TEST SUPPORT
  // ========================================

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      buildDictionary,
      generate,
      letterMask,
      wordCount,
      FULL,
    };
  }

  if (typeof document === "undefined") return;

  // ========================================
  // BROWSER INTERFACE
  // ========================================

  function initialise() {
    const output = $("generatedPangramOutput");

    const status = $("generatorStatus");

    const note = $("generatorCopyNote");

    const count = $("pangramLengthSelector");

    const checker = $("pangramCheckerInput");

    const copy = $("copyGeneratedPangramButton");

    const use = $("useGeneratedPangramButton");

    const button = $("generatePangramButton");

    const recent = new Set();

    let dictionary = null;
    let busy = false;

    // ====================================
    // CREATE ALPHABET DISPLAY
    // ====================================

    const tiles = [...alphabet].map((letter) => {
      const tile = document.createElement("span");

      tile.className = "pangram-letter";

      tile.textContent = letter;

      $("pangramLetters").append(tile);

      return tile;
    });

    // ====================================
    // LIVE PANGRAM CHECKER
    // ====================================

    function updateChecker() {
      const text = checker.value;

      const mask = letterMask(text);

      const missing = [...alphabet].filter((_, i) => !(mask & (1 << i)));

      const covered = 26 - missing.length;

      $("pangramCheckResult").textContent = !text.trim()
        ? "Enter text to check its alphabet coverage."
        : mask === FULL
          ? "Yes! This is a pangram."
          : `Not yet a pangram: ${covered} of 26 letters present.`;

      $("missingLettersOutput").textContent = missing.length
        ? missing.join(", ")
        : "None. Every letter is present.";

      $("pangramCheckerStats").textContent =
        `${covered}/26 letters • ${wordCount(text)} words`;

      tiles.forEach((tile, i) => {
        const present = Boolean(mask & (1 << i));

        tile.dataset.present = String(present);

        tile.title = `${alphabet[i]}: ${present ? "present" : "missing"}`;

        tile.setAttribute("aria-hidden", "true");
      });
    }

    // ====================================
    // LOAD DICTIONARY AND GENERATE
    // ====================================

    async function runGeneration() {
      if (busy) return;

      busy = true;

      button.disabled = count.disabled = true;

      copy.disabled = use.disabled = true;

      note.textContent = "";

      try {
        // Load the vocabulary only once.

        if (!dictionary) {
          status.textContent = "Loading English vocabulary…";

          const controller = new AbortController();

          const timeout = setTimeout(() => controller.abort(), 15000);

          try {
            const response = await fetch("../data/pangram_vocabulary.txt", {
              signal: controller.signal,
            });

            if (!response.ok) {
              throw new Error(`Vocabulary request failed: ${response.status}`);
            }

            dictionary = buildDictionary(await response.text());
          } finally {
            clearTimeout(timeout);
          }

          $("pangramPoolSize").textContent =
            `${dictionary.entries.length.toLocaleString("en-GB")} English words • random combinations`;
        }

        const n =
          count.value === "random"
            ? MIN + Math.floor(Math.random() * (MAX - MIN + 1))
            : Number(count.value);

        const text = generate(n, dictionary, recent);

        // Prevent recent results repeating.

        recent.add(text);

        if (recent.size > 200) {
          recent.delete(recent.values().next().value);
        }

        output.value = text;

        status.textContent = `Verified pangram • ${n} words • 26/26 letters • ${text.replace(/[^A-Za-z]/g, "").length} letters in total`;

        copy.disabled = use.disabled = false;
      } catch (error) {
        output.value = "";

        status.textContent = dictionary
          ? "No verified pangram found. Select Generate another to retry."
          : "Could not load the word list. Select Generate another to retry.";

        console.error(error);
      } finally {
        busy = false;

        button.disabled = count.disabled = false;
      }
    }

    // ====================================
    // GENERATION CONTROLS
    // ====================================

    button.addEventListener("click", runGeneration);

    count.addEventListener("change", runGeneration);

    // ====================================
    // COPY PANGRAM
    // ====================================

    copy.addEventListener("click", async () => {
      if (!output.value) return;

      try {
        await navigator.clipboard.writeText(output.value);

        note.textContent = "Copied to clipboard.";
      } catch {
        output.focus();
        output.select();

        note.textContent =
          "Clipboard unavailable. Press Ctrl+C or Command+C to copy the selected text.";
      }
    });

    // ====================================
    // SEND GENERATED TEXT TO CHECKER
    // ====================================

    use.addEventListener("click", () => {
      checker.value = output.value;

      updateChecker();

      checker.focus();
    });

    // ====================================
    // CHECKER CONTROLS
    // ====================================

    checker.addEventListener("input", updateChecker);

    $("checkPangramButton").addEventListener("click", updateChecker);

    $("clearCheckerButton").addEventListener("click", () => {
      checker.value = "";

      updateChecker();

      checker.focus();
    });

    $("pangramExampleButton").addEventListener("click", () => {
      checker.value = "The quick brown fox jumps over the lazy dog.";

      updateChecker();
    });

    // ====================================
    // INITIALISE
    // ====================================

    updateChecker();

    runGeneration();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialise, { once: true });
  } else {
    initialise();
  }
})();
