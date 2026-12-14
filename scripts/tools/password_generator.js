/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const checked = (id) => $(id).checked;

  const LOWER = "abcdefghijklmnopqrstuvwxyz";
  const UPPER = LOWER.toUpperCase();
  const DIGITS = "0123456789";

  const SYMBOLS = Array.from({ length: 94 }, (_, i) =>
    String.fromCharCode(i + 33),
  )
    .filter((c) => !/[a-zA-Z0-9]/.test(c))
    .join("");

  // ========================================
  // LETTER SUBSTITUTION MAPS
  // ========================================

  // Each replacement token identifies exactly
  // one original letter.

  const NUMBER_MAP = {
    a: ["4"],
    b: ["8"],
    e: ["3"],
    g: ["9"],
    l: ["1"],
    o: ["0"],
    s: ["5"],
    t: ["7"],
    z: ["2"],
  };

  const SYMBOL_MAP = {
    a: ["@"],
    i: ["!"],
    o: ["()"],
    s: ["$"],
    t: ["+"],
    x: ["*"],
  };

  const UNICODE_MAP = {
    a: ["å", "ä", "á", "à", "â", "ã", "α"],
    b: ["β"],
    c: ["ç", "ć"],
    d: ["ď"],
    e: ["é", "è", "ê", "ë", "ε", "Σ"],
    f: ["ƒ"],
    g: ["ğ"],
    h: ["ħ"],
    i: ["í", "ì", "î", "ï"],
    j: ["ĵ"],
    k: ["κ"],
    l: ["ł"],
    n: ["ñ", "ń"],
    o: ["ö", "ó", "ò", "ô", "ø", "õ", "ο"],
    p: ["ρ"],
    r: ["ř"],
    s: ["ś", "š", "σ"],
    t: ["ţ", "τ"],
    u: ["ü", "ú", "ù", "û", "µ"],
    v: ["ν"],
    w: ["ŵ"],
    x: ["χ"],
    y: ["ý", "ÿ"],
    z: ["ź", "ž"],
  };

  const UNICODE = [...new Set(Object.values(UNICODE_MAP).flat())].join("");

  const randomBuffer = new Uint32Array(1);

  let dictionaryPromise;
  let generation = 0;

  // ========================================
  // CRYPTOGRAPHICALLY SECURE RANDOMNESS
  // ========================================

  // Rejection sampling avoids modulo bias.
  // No Math.random() fallback.

  function randomIndex(size) {
    if (!Number.isSafeInteger(size) || size < 1 || size > 2 ** 32) {
      throw new Error("Invalid random selection size.");
    }

    const limit = 2 ** 32 - (2 ** 32 % size);

    do {
      globalThis.crypto.getRandomValues(randomBuffer);
    } while (randomBuffer[0] >= limit);

    return randomBuffer[0] % size;
  }

  const pick = (items) => items[randomIndex(items.length)];

  // ========================================
  // INPUT VALIDATION
  // ========================================

  function integer(id, min, max, label) {
    const raw = $(id).value.trim();
    const n = Number(raw);

    if (!raw || !Number.isInteger(n) || n < min || n > max) {
      throw new Error(`${label} must be a whole number from ${min} to ${max}.`);
    }

    return n;
  }

  // ========================================
  // LOAD PANGRAM-WORLD VOCABULARY
  // ========================================

  // Load only when needed.
  // Remove comments and duplicate words.

  async function dictionary() {
    if (!dictionaryPromise) {
      dictionaryPromise = (async () => {
        const response = await fetch("/data/pangram_vocabulary.txt", {
          credentials: "omit",
        });

        if (!response.ok) {
          throw new Error("Could not load the vocabulary. Please try again.");
        }

        const text = await response.text();

        const words = [
          ...new Set(
            text
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter((word) => /^[a-z]{3,8}$/.test(word)),
          ),
        ];

        const five = words.filter((word) => word.length === 5);

        if (words.length < 1000 || five.length < 1000) {
          throw new Error(
            "The vocabulary is incomplete. Please try again later.",
          );
        }

        return { words, five };
      })().catch((error) => {
        dictionaryPromise = undefined;
        throw error;
      });
    }

    const data = await dictionaryPromise;

    $("dictionary-note").textContent =
      `${data.words.length.toLocaleString("en-GB")} eligible English words (3–8 letters).`;

    return data;
  }

  // ========================================
  // EXACT PASSWORD ENTROPY CALCULATION
  // ========================================

  // Inclusion-exclusion counts strings
  // containing every selected group.

  function validCount(length, groups) {
    let count = 0n;

    for (let mask = 0; mask < 2 ** groups.length; mask++) {
      let size = 0;
      let omitted = 0;

      groups.forEach((group, i) => {
        if (mask & (1 << i)) {
          omitted++;
        } else {
          size += group.length;
        }
      });

      const term = BigInt(size) ** BigInt(length);

      count += omitted % 2 ? -term : term;
    }

    return count;
  }

  // ========================================
  // RANDOM CHARACTER GENERATOR
  // ========================================

  function randomCharacters(length, groups) {
    const pool = groups.flat();

    // Sample whole strings uniformly.
    // Reject strings missing a selected type.

    let chars;

    do {
      chars = Array.from({ length }, () => pick(pool));
    } while (!groups.every((group) => chars.some((c) => group.includes(c))));

    return chars.join("");
  }

  // ========================================
  // PASSWORD GENERATOR
  // ========================================

  async function password() {
    const length = integer("password-length", 8, 128, "Password length");

    const count = integer("password-words", 0, 3, "Number of words");

    const lower = checked("lowercase");
    const upper = checked("uppercase");

    const groups = [
      lower && LOWER,
      upper && UPPER,
      checked("password-numbers") && DIGITS,
      checked("password-symbols") && SYMBOLS,
      checked("password-unicode") && UNICODE,
    ]
      .filter(Boolean)
      .map((chars) => Array.from(chars));

    if (!groups.length) {
      throw new Error("Select at least one character type.");
    }

    if (count && !lower && !upper) {
      throw new Error(
        "Select lowercase or uppercase letters to include English words.",
      );
    }

    const remaining = length - count * 5;

    if (remaining < groups.length) {
      throw new Error(
        `Use at least ${count * 5 + groups.length} characters for these settings.`,
      );
    }

    let prefix = "";
    let wordBits = 0;

    if (count) {
      const { five } = await dictionary();

      prefix = Array.from({ length: count }, () => {
        const word = pick(five);

        return lower ? word : word.toUpperCase();
      }).join("");

      wordBits = count * Math.log2(five.length);
    }

    const bits = wordBits + Math.log2(Number(validCount(remaining, groups)));

    return {
      text: prefix + randomCharacters(remaining, groups),

      bits,

      detail: count
        ? "Counts independent five-letter words and random characters satisfying your selected types."
        : "Counts uniformly random strings containing every selected character type.",
    };
  }

  // ========================================
  // RANDOM LETTER SUBSTITUTION
  // ========================================

  function substitute(word, maps) {
    return Array.from(word, (letter) => {
      const options = maps.flatMap((map) => map[letter] || []);

      return options.length && randomIndex(4) === 0 ? pick(options) : letter;
    }).join("");
  }

  // ========================================
  // PASSPHRASE GENERATOR
  // ========================================

  async function phrase() {
    const count = integer("phrase-words", 3, 12, "Number of words");

    const separator = $("phrase-separator").value;

    const numbers = checked("phrase-numbers");
    const symbols = checked("phrase-symbols");
    const replace = checked("phrase-substitute");
    const unicode = checked("phrase-unicode");

    if (!["-", " ", "_", "."].includes(separator)) {
      throw new Error("Choose a valid word separator.");
    }

    const maps = [];

    if (replace && numbers) {
      maps.push(NUMBER_MAP);
    }

    if (replace && symbols) {
      maps.push(SYMBOL_MAP);
    }

    if (unicode) {
      maps.push(UNICODE_MAP);
    }

    const { words } = await dictionary();

    let text = Array.from({ length: count }, () =>
      substitute(pick(words), maps),
    ).join(separator);

    let bits = count * Math.log2(words.length);

    // Fixed-position suffix characters
    // guarantee the selected character types.

    if (numbers) {
      text += pick(DIGITS);
      bits += Math.log2(DIGITS.length);
    }

    if (symbols) {
      text += pick(SYMBOLS);
      bits += Math.log2(SYMBOLS.length);
    }

    return {
      text,
      bits,

      detail:
        "Conservative estimate: counts random words and suffixes, not letter substitutions.",
    };
  }

  // ========================================
  // USER INTERFACE
  // ========================================

  function status(message, error = false) {
    $("status").textContent = message;
    $("status").dataset.error = String(error);
  }

  function clearResult() {
    $("result").value = "";

    $("copy").disabled = true;
    $("copy-status").textContent = "";

    $("strength-meter").value = 0;
    $("strength-label").textContent = "Not generated yet";

    $("result-length").textContent = "Length: —";

    $("strength-detail").textContent =
      "Strength depends on how the result is generated, not simply how complicated it looks.";
  }

  function reset(message) {
    generation++;

    clearResult();

    const isPhrase = checked("mode-phrase");

    $("password-settings").hidden = isPhrase;
    $("phrase-settings").hidden = !isPhrase;

    $("generate").textContent = isPhrase
      ? "Generate passphrase"
      : "Generate password";

    $("generate").disabled =
      !globalThis.isSecureContext || !globalThis.crypto?.getRandomValues;

    status(
      $("generate").disabled
        ? "Open this page using HTTPS or localhost in a browser with secure randomness."
        : message,
      $("generate").disabled,
    );
  }

  // ========================================
  // GENERATE AND DISPLAY RESULT
  // ========================================

  async function generate() {
    const ticket = ++generation;

    clearResult();

    $("generate").disabled = true;

    status("Generating locally…");

    try {
      const result = await (checked("mode-phrase") ? phrase() : password());

      if (ticket !== generation) {
        return;
      }

      $("result").value = result.text;
      $("copy").disabled = false;

      $("strength-meter").value = Math.min(128, result.bits);

      const rating =
        result.bits < 40
          ? "Low"
          : result.bits < 60
            ? "Moderate"
            : result.bits < 80
              ? "Strong"
              : "Very strong";

      $("strength-label").textContent =
        `${rating} · ${Math.floor(result.bits)} bits`;

      $("result-length").textContent =
        `Length: ${Array.from(result.text).length} characters`;

      $("strength-detail").textContent = result.detail;

      status("Generated on your device.");
    } catch (error) {
      if (ticket === generation) {
        status(error.message || "Generation failed. Please try again.", true);
      }
    } finally {
      if (ticket === generation) {
        $("generate").disabled = false;
      }
    }
  }

  // ========================================
  // COPY TO CLIPBOARD
  // ========================================

  async function copy() {
    const ticket = generation;
    const result = $("result");

    if (!result.value) {
      return;
    }

    try {
      await navigator.clipboard.writeText(result.value);

      if (ticket === generation) {
        $("copy-status").textContent =
          "Copied. Your clipboard may retain this text.";
      }
    } catch {
      if (ticket !== generation) {
        return;
      }

      result.focus();
      result.select();

      $("copy-status").textContent =
        "Clipboard access is unavailable. Copy the selected text manually.";
    }
  }

  // ========================================
  // EVENT LISTENERS
  // ========================================

  document.querySelectorAll("input, select").forEach((control) => {
    control.addEventListener("input", () => {
      reset("Settings changed. Generate a new result.");
    });
  });

  $("generate").addEventListener("click", generate);

  $("clear").addEventListener("click", () => {
    reset("Result cleared. Your clipboard is not cleared.");
  });

  $("copy").addEventListener("click", copy);

  window.addEventListener("pagehide", () => {
    reset("Result cleared.");
  });

  // ========================================
  // INITIALISE
  // ========================================

  reset("Choose your options and generate a password.");
})();
