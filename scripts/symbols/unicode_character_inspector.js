(function inspector() {
  const $ = (id) => document.getElementById(id);
  const input = $("inspect-text");
  const codes = $("inspect-codes");
  const rows = $("inspect-rows");

  const h = (n) => n.toString(16).toUpperCase().padStart(4, "0");

  let db = null;
  let failed = false;

  function info(n) {
    if (!db) {
      return [failed ? "Name data unavailable" : "Loading names...", ""];
    }

    if (db.chars[n]) return db.chars[n];

    const range = db.ranges.find((r) => n >= r[0] && n <= r[1]);

    if (!range) return ["Unassigned in Unicode 18.0", "Cn"];

    if (/CJK Ideograph/i.test(range[2])) {
      return ["CJK UNIFIED IDEOGRAPH-" + h(n), range[3]];
    }

    if (/Tangut Ideograph/i.test(range[2])) {
      return ["TANGUT IDEOGRAPH-" + h(n), range[3]];
    }

    if (n >= 0xac00 && n <= 0xd7a3) {
      const x = n - 0xac00;

      const l = [
        "G",
        "GG",
        "N",
        "D",
        "DD",
        "R",
        "M",
        "B",
        "BB",
        "S",
        "SS",
        "",
        "J",
        "JJ",
        "C",
        "K",
        "T",
        "P",
        "H",
      ];

      const v = [
        "A",
        "AE",
        "YA",
        "YAE",
        "EO",
        "E",
        "YEO",
        "YE",
        "O",
        "WA",
        "WAE",
        "OE",
        "YO",
        "U",
        "WEO",
        "WE",
        "WI",
        "YU",
        "EU",
        "YI",
        "I",
      ];

      const t = [
        "",
        "G",
        "GG",
        "GS",
        "N",
        "NJ",
        "NH",
        "D",
        "L",
        "LG",
        "LM",
        "LB",
        "LS",
        "LT",
        "LP",
        "LH",
        "M",
        "B",
        "BS",
        "S",
        "SS",
        "NG",
        "J",
        "C",
        "K",
        "T",
        "P",
        "H",
      ];

      return [
        "HANGUL SYLLABLE " +
          l[Math.floor(x / 588)] +
          v[Math.floor(x / 28) % 21] +
          t[x % 28],
        range[3],
      ];
    }

    return [range[2] + " (assigned range)", range[3]];
  }

  function render() {
    rows.replaceChildren();

    const points = Array.from(input.value);

    if (points.length > 256) {
      $("inspect-summary").textContent = "Please use at most 256 code points.";
      return;
    }

    const count =
      typeof Intl.Segmenter === "function"
        ? [
            ...new Intl.Segmenter(undefined, {
              granularity: "grapheme",
            }).segment(input.value),
          ].length
        : null;

    $("inspect-summary").textContent =
      `${points.length} code points; ` +
      `${input.value.length} UTF-16 code units` +
      (count === null
        ? ""
        : `; ${count} grapheme clusters (browser segmentation)`) +
      ".";

    for (const ch of points) {
      const n = ch.codePointAt(0);
      const [name, cat] = info(n);

      const block =
        db?.blocks.find((b) => n >= b[0] && n <= b[1])?.[2] ||
        (db ? "No block" : "");

      const invalid = n >= 0xd800 && n <= 0xdfff;

      const bytes = invalid
        ? "Invalid scalar"
        : [...new TextEncoder().encode(ch)]
            .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
            .join(" ");

      const utf16 = Array.from({ length: ch.length }, (_, i) =>
        h(ch.charCodeAt(i)),
      ).join(" ");

      const display =
        invalid || /^[CZ]/.test(cat) || /[\p{C}\p{Z}]/u.test(ch)
          ? "(not displayed)"
          : /^M/.test(cat)
            ? "\u25CC" + ch
            : ch;

      const tr = document.createElement("tr");

      [
        display,
        "U+" + h(n),
        name,
        block,
        cat,
        bytes,
        utf16,
        invalid ? "Invalid scalar" : "&#x" + h(n) + ";",
        "\\u{" + h(n) + "}",
      ].forEach((value, i) => {
        const td = document.createElement("td");
        td.textContent = value;

        if (i === 0) td.className = "inspect-glyph";

        tr.append(td);
      });

      rows.append(tr);
    }
  }

  input.addEventListener("input", render);

  $("inspect-convert").addEventListener("click", () => {
    const parts = codes.value
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean);

    if (!parts.length || parts.length > 256) {
      $("inspect-feedback").textContent =
        "Enter 1 to 256 hexadecimal code points.";
      return;
    }

    const parsed = parts.map((p) =>
      /^(?:U\+|0x)?[0-9a-f]{1,6}$/i.test(p)
        ? parseInt(p.replace(/^(U\+|0x)/i, ""), 16)
        : NaN,
    );

    if (
      parsed.some(
        (n) =>
          !Number.isInteger(n) || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff),
      )
    ) {
      $("inspect-feedback").textContent =
        "Invalid Unicode scalar. Try U+0041 U+1F600.";
      return;
    }

    input.value = String.fromCodePoint(...parsed);
    $("inspect-feedback").textContent = "Converted to text.";
    render();
  });

  $("inspect-copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      $("inspect-feedback").textContent = "Copied text.";
    } catch {
      input.focus();
      input.select();

      $("inspect-feedback").textContent = "Copy the selected text manually.";
    }
  });

  $("inspect-clear").addEventListener("click", () => {
    input.value = codes.value = "";
    $("inspect-feedback").textContent = "";

    render();
    input.focus();
  });

  render();

  fetch("/data/unicode18/inspector.json")
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .then((data) => {
      db = data;
      render();
    })
    .catch(() => {
      failed = true;
      render();
    });
})();
