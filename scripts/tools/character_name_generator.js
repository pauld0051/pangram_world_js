/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById("ng-" + id);

  const BASE = "https://pauld0051.github.io/pangram-world-name-data/data/";

  const fmt = (n) => n.toLocaleString("en-GB");
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const fold = (s) => s.normalize("NFC").toLowerCase();

  // ========================================
  // GEOGRAPHICAL REGIONS
  // ========================================

  const regions = {
    Worldwide: "*",
    Nordic: "DK FI IS NO SE FO GL AX SJ",
    Scandinavian: "DK NO SE",
    "English-speaking (UK, Ireland, US, Canada, Australia, NZ)":
      "GB IE US CA AU NZ",
    "British and Irish": "GB IE IM JE GG",
    Baltic: "EE LV LT",
    "German-speaking countries": "DE AT CH LI",
    "French-speaking Europe": "FR BE CH LU MC",
    Iberian: "ES PT AD",
    "Central and Eastern Europe": "PL CZ SK HU RO MD UA BY BG",
    Balkans: "AL BA BG GR HR ME MK RS SI RO",
    Mediterranean: "ES FR IT MT GR CY TR HR ME AL SI TN MA DZ EG IL LB LY",
    "Middle East and North Africa":
      "AE BH DZ EG IL IQ IR JO KW LB LY MA OM PS QA SA SY TN TR YE",
    "East Asia": "CN HK MO JP KR KP MN TW",
    "South Asia": "AF BD BT IN LK MV NP PK",
    "Southeast Asia": "BN ID KH LA MM MY PH SG TH TL VN",
    "Central Asia": "KZ KG TJ TM UZ",
    "Pacific islands": "FJ FM KI MH NR NZ PG PW SB TO TV VU WS CK NU PF NC",
    "West Africa": "BJ BF CV CI GM GH GN GW LR ML MR NE NG SN SL TG",
    "East Africa": "BI DJ ER ET KE RW SO SS SD TZ UG",
    "Southern Africa": "BW LS MW MZ NA SZ ZA ZM ZW",
    "Central Africa": "AO CD CF CG CM GA GQ TD ST",
    "Latin America": "AR BO BR CL CO CR CU DO EC GT HN MX NI PA PE PY SV UY VE",
    Caribbean: "AG BB BS CU DM DO GD HT JM KN LC TT VC",
    "Custom selection": "",
  };

  let manifest;
  let countries = [];
  let selected = new Set();
  let results = [];
  let run = null;

  let regionRows = [""];
  let individual = new Set();

  const cache = new Map();

  let names;

  try {
    names = new Intl.DisplayNames(["en"], {
      type: "region",
    });
  } catch {}

  const countryName = (code) => names?.of(code) || code;

  const status = (s) => ($("status").textContent = s);
  const notice = (s) => ($("action-status").textContent = s);

  // ========================================
  // LOCAL STORAGE
  // ========================================

  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem("pw-names-" + key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem("pw-names-" + key, JSON.stringify(value));
      return true;
    } catch {
      notice(
        "Browser storage unavailable. Export your current selection before leaving.",
      );
      return false;
    }
  }

  let favourites = read("favourites", []);
  let presets = read("presets", []);

  const validRow = (r) =>
    r &&
    typeof r.name === "string" &&
    Array.isArray(r.sources) &&
    r.sources.length > 0 &&
    r.sources.every(
      (s) => s && typeof s.original === "string" && /^[A-Z]{2}$/.test(s.code),
    );

  favourites = Array.isArray(favourites)
    ? favourites.filter(validRow).slice(0, 500)
    : [];

  presets = Array.isArray(presets)
    ? presets
        .filter(
          (p) => p && typeof p.label === "string" && Array.isArray(p.codes),
        )
        .slice(0, 50)
    : [];

  // ========================================
  // HTML ELEMENT HELPERS
  // ========================================

  function element(tag, text, cls) {
    const node = document.createElement(tag);

    if (text !== undefined) {
      node.textContent = text;
    }

    if (cls) node.className = cls;

    return node;
  }

  function option(value, text) {
    const o = element("option", text);
    o.value = value;
    return o;
  }

  // ========================================
  // COUNTRY AND REGION SELECTION
  // ========================================

  function codesForRegion(region) {
    const value = regions[region];

    if (value === "*") return countries;

    return (value || "").split(" ").filter((c) => countries.includes(c));
  }

  function regionCodes() {
    return new Set(regionRows.flatMap(codesForRegion));
  }

  function availableRegions() {
    return Object.keys(regions).filter(
      (r) => r !== "Custom selection" && codesForRegion(r).length,
    );
  }

  function updateSelection() {
    if (!manifest) return;

    const covered = regionCodes();

    selected = new Set([...covered, ...individual]);

    const count = [...selected].reduce(
      (n, c) => n + manifest.countries[c].count,
      0,
    );

    $("selection").textContent =
      `${fmt(selected.size)} countries/territories selected · ${fmt(count)} source entries`;

    $("individual-count").textContent =
      `${fmt(individual.size)} individually selected`;

    $("generate").disabled = !!run || !selected.size;

    $("none").disabled = !selected.size && regionRows.length === 1;

    $("clear-countries").disabled = !individual.size;

    $("countries-only").disabled = !individual.size || !covered.size;

    $("add").disabled =
      regionRows.includes("") || regionRows.length >= availableRegions().length;

    $("regions")
      .querySelectorAll("select")
      .forEach((select, i) => {
        for (const o of select.options) {
          o.disabled =
            !!o.value && regionRows.some((r, j) => i !== j && r === o.value);
        }
      });

    $("countries")
      .querySelectorAll("input")
      .forEach((box) => {
        const code = box.value;

        box.checked = individual.has(code);

        box.parentElement.querySelector("span").textContent =
          `${countryName(code)} (${code})` +
          (covered.has(code) ? " · in region" : "");
      });
  }

  function drawRegions() {
    $("regions").replaceChildren();

    regionRows.forEach((value, i) => {
      const row = element("div", undefined, "d-flex gap-2");

      const select = element("select", undefined, "form-select");

      select.setAttribute("aria-label", `Geographical region ${i + 1}`);

      select.append(option("", "Choose a region…"));

      availableRegions().forEach((r) => {
        select.append(option(r, r));
      });

      select.value = value;

      const remove = element("button", "Remove", "btn ng-secondary");

      remove.type = "button";

      remove.setAttribute("aria-label", `Remove region ${i + 1}`);

      remove.disabled = regionRows.length === 1 && !value;

      select.addEventListener("change", () => {
        regionRows[i] = select.value;

        updateSelection();

        remove.disabled = regionRows.length === 1 && !select.value;
      });

      remove.addEventListener("click", () => {
        regionRows.splice(i, 1);

        if (!regionRows.length) {
          regionRows.push("");
        }

        drawRegions();

        const controls = $("regions").querySelectorAll("select");

        controls[Math.min(i, controls.length - 1)].focus();
      });

      row.append(select, remove);
      $("regions").append(row);
    });

    updateSelection();
  }

  function drawCountries() {
    const q = $("search").value.trim().toLowerCase();

    $("countries").replaceChildren();

    for (const code of countries) {
      const label = countryName(code);

      if (!(label + " " + code).toLowerCase().includes(q)) continue;

      const row = element("label", undefined, "ng-country");

      const box = element("input");

      box.type = "checkbox";
      box.className = "form-check-input";
      box.value = code;

      box.addEventListener("change", () => {
        if (box.checked) {
          individual.add(code);
        } else {
          individual.delete(code);
        }

        updateSelection();
      });

      row.append(
        box,
        element("span", `${label} (${code})`),
        element("small", fmt(manifest.countries[code].count)),
      );

      $("countries").append(row);
    }

    if (!$("countries").childElementCount) {
      $("countries").append(element("p", "No matching countries.", "ng-empty"));
    }

    updateSelection();
  }

  function clearSelection() {
    regionRows = [""];
    individual.clear();

    $("search").value = "";

    drawRegions();
    drawCountries();
  }

  // ========================================
  // FICTIONAL CULTURE PRESETS
  // ========================================

  function refreshPresets() {
    $("presets").replaceChildren(
      option(
        "",
        presets.length ? "Choose a saved culture" : "No saved cultures",
      ),
    );

    presets.forEach((p, i) => {
      $("presets").append(option(String(i), p.label));
    });
  }

  function presetIndex() {
    return $("presets").value === "" ? -1 : Number($("presets").value);
  }

  // ========================================
  // STREET NAME CLEANING RULES
  // ========================================

  // Approximate country-based rules.
  // These are not linguistic translations.

  const english = "GB IE US CA AU NZ IM JE GG";

  const suffixes = {
    SE: /(?:gatan|vägen|gränden|gränd|allén|stigen|torget|leden|väg|gata)$/iu,
    NO: /(?:veien|vegen|gaten|gata|veit|plassen|stien|veg|vei)$/iu,
    DK: /(?:gaden|gade|vejen|vej|stræde|allé)$/iu,
    FI: /(?:katu|tie|kuja|polku|raitti|vägen|gatan|gränd)$/iu,
    IS: /(?:vegur|gata|stígur|braut)$/iu,
    DE: /(?:straße|strasse|weg|gasse|platz)$/iu,
    AT: /(?:straße|strasse|weg|gasse|platz)$/iu,
    CH: /(?:straße|strasse|weg|gasse|platz)$/iu,
    NL: /(?:straat|laan|weg|plein|gracht)$/iu,
    EE: /\s+(?:tee|tänav|maantee|pst|tn)$/iu,
    LV: /\s+(?:iela|aleja|gatve|bulvāris)$/iu,
    LT: /\s+(?:gatvė|g\.|alėja|prospektas)$/iu,
    PL: /\s+(?:ulica|aleja|plac)$/iu,
  };

  const prefixes = {
    FR: /^(?:rue|avenue|boulevard|chemin|impasse|route|place|allée)\s+(?:(?:de la|des|du|de)\s+|d['’])?/iu,
    ES: /^(?:calle|avenida|camino|paseo|plaza|carretera)\s+(?:(?:de la|del|de)\s+)?/iu,
    PT: /^(?:rua|avenida|travessa|estrada|praça)\s+(?:(?:da|do|de|das|dos)\s+)?/iu,
    IT: /^(?:via|viale|piazza|vicolo|strada|corso)\s+/iu,
    PL: /^(?:ulica|ul\.|aleja|al\.|plac)\s+/iu,
  };

  const enEnd =
    /\s+(?:road|rd\.?|street|st\.?|lane|ln\.?|avenue|ave\.?|drive|dr\.?|close|court|ct\.?|place|pl\.?|way|crescent|cres\.?|boulevard|blvd\.?|terrace|terr\.?|highway|hwy\.?|trail|track|walk|square|grove|circle|parkway|pkwy\.?|rise|spur)$/iu;

  function clean(s, code) {
    let t = s.trim().replace(/\s+/gu, " ");

    if (prefixes[code]) {
      t = t.replace(prefixes[code], "");
    }

    if (suffixes[code]) {
      t = t.replace(suffixes[code], "");
    }

    if (english.split(" ").includes(code)) {
      t = t.replace(enEnd, "");
    }

    return t.replace(/[\s,.;:/-]+$/gu, "").trim();
  }

  // ========================================
  // OPTIONAL LATIN SPELLING SIMPLIFICATION
  // ========================================

  function simplify(s) {
    const map = {
      æ: "ae",
      Æ: "Ae",
      ø: "o",
      Ø: "O",
      ð: "d",
      Ð: "D",
      þ: "th",
      Þ: "Th",
      ß: "ss",
      ẞ: "SS",
      ł: "l",
      Ł: "L",
      œ: "oe",
      Œ: "Oe",
      đ: "d",
      Đ: "D",
      ı: "i",
    };

    return s
      .normalize("NFD")
      .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
      .normalize("NFC")
      .replace(/[æÆøØðÐþÞßẞłŁœŒđĐı]/gu, (c) => map[c]);
  }

  // ========================================
  // NAME TRANSFORMATIONS
  // ========================================

  function transform(source, opts) {
    let s =
      opts.mode === "original"
        ? source.original
        : clean(source.original, source.code);

    if (opts.simplify) {
      s = simplify(s);
    }

    if (
      opts.mode === "fantasy" &&
      /\p{Script=Latin}$/u.test(s) &&
      Array.from(s).length >= 3
    ) {
      s += /[aeiouy]$/iu.test(s)
        ? pick(["n", "r", "s"])
        : pick(["a", "en", "or", "is"]);
    }

    return s;
  }

  function passes(s, o) {
    const len = Array.from(s).length;
    const words = s.trim().split(/\s+/u).length;

    return (
      /\p{L}/u.test(s) &&
      len >= o.min &&
      len <= o.max &&
      (!o.noDigits || !/\p{N}/u.test(s)) &&
      (o.words === "any" || (o.words === "one" ? words === 1 : words > 1))
    );
  }

  // ========================================
  // DATABASE ACCESS
  // ========================================

  async function json(url, signal) {
    const r = await fetch(url, {
      signal,
      credentials: "omit",
    });

    if (!r.ok) {
      throw new Error(`HTTP ${r.status}`);
    }

    return r.json();
  }

  async function getShard(code, index, ctx) {
    const key = `${code}/${String(index).padStart(5, "0")}`;

    if (cache.has(key)) {
      const data = cache.get(key);

      cache.delete(key);
      cache.set(key, data);

      return data;
    }

    if (ctx.pending.has(key)) {
      return ctx.pending.get(key);
    }

    // Limit network usage per generation.

    if (ctx.requests >= 100) {
      return null;
    }

    ctx.requests++;

    const promise = json(BASE + key + ".json", ctx.controller.signal)
      .then((data) => {
        const expected = Math.min(
          manifest.shardSize,
          manifest.countries[code].count - index * manifest.shardSize,
        );

        if (
          !Array.isArray(data) ||
          data.length !== expected ||
          !data.every((x) => typeof x === "string")
        ) {
          throw new Error("Invalid data partition");
        }

        cache.set(key, data);

        if (cache.size > 64) {
          cache.delete(cache.keys().next().value);
        }

        return data;
      })
      .finally(() => {
        ctx.pending.delete(key);
      });

    ctx.pending.set(key, promise);

    return promise;
  }

  // ========================================
  // RANDOM COUNTRY WEIGHTING
  // ========================================

  function randomCountry(codes, total, weighted) {
    if (!weighted) {
      return pick(codes);
    }

    let r = Math.random() * total;

    for (const c of codes) {
      r -= manifest.countries[c].count;

      if (r < 0) return c;
    }

    return codes[codes.length - 1];
  }

  // ========================================
  // RANDOM DATABASE SAMPLING
  // ========================================

  async function candidates(ctx, opts) {
    const groups = new Map();
    const draws = [];

    for (let i = 0; i < 12; i++) {
      const code = randomCountry(opts.codes, opts.total, opts.weighted);

      if (!groups.has(code)) {
        const count = manifest.countries[code].count;

        const shard = Math.floor(
          Math.floor(Math.random() * count) / manifest.shardSize,
        );

        groups.set(
          code,
          getShard(code, shard, ctx).catch(() => {
            if (!ctx.controller.signal.aborted) {
              ctx.errors++;
            }

            return null;
          }),
        );
      }

      draws.push(code);
    }

    // Reuse a randomly selected partition
    // for repeated country draws in this batch.

    await Promise.all(groups.values());

    const out = [];

    for (const code of draws) {
      const data = await groups.get(code);

      if (data?.length) {
        out.push({
          code,
          original: pick(data),
        });
      }
    }

    return out;
  }

  // ========================================
  // RESULT CARDS
  // ========================================

  function rowKey(r) {
    return fold(r.name);
  }

  function makeCard(r, fav) {
    const card = element("article", undefined, "ng-result");

    const name = element("div", r.name, "ng-name");

    name.dir = "auto";

    const origin = element(
      "p",
      r.sources
        .map((s) => `${s.original} · ${countryName(s.code)} (${s.code})`)
        .join(" / "),
      "ng-origin",
    );

    origin.dir = "auto";

    const actions = element("div", undefined, "ng-actions");

    const copy = element("button", "Copy", "btn ng-secondary");

    copy.type = "button";

    copy.addEventListener("click", () => {
      copyText(r.name);
    });

    const stored = favourites.some((x) => rowKey(x) === rowKey(r));

    const star = element(
      "button",
      fav ? "Remove" : stored ? "Saved" : "Save",
      "btn ng-secondary",
    );

    star.type = "button";
    star.disabled = !fav && stored;

    star.addEventListener("click", () => {
      if (fav) {
        favourites = favourites.filter((x) => rowKey(x) !== rowKey(r));
      } else if (favourites.length < 500 && !stored) {
        favourites.push(r);
      } else {
        notice("Favourites limit reached. Export or remove some first.");

        return;
      }

      if (save("favourites", favourites)) {
        notice(fav ? "Favourite removed." : "Favourite saved.");
      }

      render();
    });

    actions.append(copy, star);
    card.append(name, origin, actions);

    return card;
  }

  function render() {
    const collections = [
      ["results", results, false],
      ["favourites", favourites, true],
    ];

    for (const [id, rows, fav] of collections) {
      const node = $(id);

      node.replaceChildren();

      if (!rows.length) {
        node.append(
          element(
            "p",
            fav ? "No favourites yet." : "Generate names to see suggestions.",
            "ng-empty",
          ),
        );
      } else {
        rows.forEach((r) => {
          node.append(makeCard(r, fav));
        });
      }
    }

    $("fav-count").textContent = fmt(favourites.length);

    ["copy", "txt", "csv"].forEach((id) => {
      $(id).disabled = !results.length;
    });

    ["fav-copy", "fav-csv"].forEach((id) => {
      $(id).disabled = !favourites.length;
    });
  }

  // ========================================
  // CLIPBOARD AND EXPORT
  // ========================================

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);

      notice("Copied to clipboard.");
    } catch {
      notice(
        "Clipboard unavailable. Select the text manually or use TXT/CSV export.",
      );
    }
  }

  function plain(rows) {
    return rows.map((r) => r.name).join("\n");
  }

  function csvCell(s) {
    s = String(s);

    // Protect against spreadsheet formula
    // interpretation of geographical text.

    if (/^[\s\uFEFF]*[=+\-@\t\r\n]/u.test(s)) {
      s = "'" + s;
    }

    return '"' + s.replace(/"/g, '""') + '"';
  }

  function csv(rows) {
    return (
      "\uFEFFName,Original street names,Country codes\r\n" +
      rows
        .map((r) =>
          [
            r.name,
            r.sources.map((s) => s.original).join(" / "),
            r.sources.map((s) => s.code).join(" / "),
          ]
            .map(csvCell)
            .join(","),
        )
        .join("\r\n")
    );
  }

  function download(data, ext, label) {
    const url = URL.createObjectURL(
      new Blob([data], {
        type:
          ext === "csv" ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8",
      }),
    );

    const a = element("a");

    a.href = url;
    a.download = label + "." + ext;

    document.body.append(a);

    a.click();
    a.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  // ========================================
  // GENERATE NAME SUGGESTIONS
  // ========================================

  async function generate() {
    if (run || !manifest || !selected.size) {
      return;
    }

    const min = Number($("min").value);
    const max = Number($("max").value);

    if (
      !Number.isInteger(min) ||
      !Number.isInteger(max) ||
      min < 1 ||
      max > 100 ||
      min > max
    ) {
      status(
        "Enter whole character limits from 1 to 100, with minimum no greater than maximum.",
      );

      return;
    }

    const codes = [...selected];

    const opts = {
      codes,

      total: codes.reduce((n, c) => n + manifest.countries[c].count, 0),

      weighted: $("weight").value === "size",
      mode: $("mode").value,
      simplify: $("diacritics").checked,
      noDigits: $("no-digits").checked,
      min,
      max,
      words: $("words").value,
      quantity: Number($("quantity").value),
    };

    const ctx = {
      controller: new AbortController(),
      pending: new Map(),
      requests: 0,
      errors: 0,
    };

    run = ctx;

    let timedOut = false;
    let first = null;

    const seen = new Set();

    results = [];

    render();
    updateSelection();

    $("cancel").disabled = false;

    const timeout = setTimeout(() => {
      timedOut = true;
      ctx.controller.abort();
    }, 45000);

    status("Finding names…");

    try {
      for (
        let round = 0;
        round < 50 &&
        results.length < opts.quantity &&
        !ctx.controller.signal.aborted;
        round++
      ) {
        const batch = await candidates(ctx, opts);

        if (ctx.controller.signal.aborted) {
          break;
        }

        for (const source of batch) {
          let name = transform(source, opts);
          let sources = [source];

          if (
            !name ||
            !/\p{L}/u.test(name) ||
            (opts.noDigits && /\p{N}/u.test(name))
          )
            continue;

          // Combine two independently
          // sampled geographical names.

          if (opts.mode === "combine") {
            if (!first) {
              first = { name, source };
              continue;
            }

            if (fold(name) === fold(first.name)) continue;

            name = first.name + (opts.words === "one" ? "" : " ") + name;

            sources = [first.source, source];

            first = null;
          }

          const key = fold(name);

          if (!passes(name, opts) || seen.has(key)) continue;

          seen.add(key);

          results.push({
            name,
            sources,
          });

          if (results.length === opts.quantity) break;
        }

        render();

        status(`Found ${results.length} of ${opts.quantity} suggestions…`);

        if (!batch.length && ctx.requests >= 100) break;

        if (ctx.errors >= 12 && !results.length) break;
      }

      const count = `${results.length} of ${opts.quantity} distinct suggestions found.`;

      status(
        (timedOut
          ? "Request timed out. "
          : ctx.controller.signal.aborted
            ? "Cancelled. "
            : "") +
          count +
          (ctx.errors ? " Some database partitions could not be loaded." : "") +
          (results.length < opts.quantity && !ctx.controller.signal.aborted
            ? " Try broader filters or generate again."
            : ""),
      );
    } catch {
      status(
        "Could not complete the request. Any results already found are retained.",
      );
    } finally {
      clearTimeout(timeout);

      run = null;

      $("cancel").disabled = true;

      updateSelection();
      render();
    }
  }

  // ========================================
  // COUNTRY AND REGION EVENTS
  // ========================================

  $("add").onclick = () => {
    if (!manifest || $("add").disabled) return;

    regionRows.push("");

    drawRegions();

    $("regions").querySelector("div:last-child select").focus();
  };

  $("none").onclick = () => {
    if (manifest) {
      clearSelection();
    }
  };

  $("countries-only").onclick = () => {
    if (!manifest || !individual.size) return;

    regionRows = [""];

    drawRegions();
  };

  $("clear-countries").onclick = () => {
    if (!manifest) return;

    individual.clear();

    updateSelection();
  };

  $("search").oninput = () => {
    if (manifest) {
      drawCountries();
    }
  };

  // ========================================
  // GENERATION AND EXPORT EVENTS
  // ========================================

  $("generate").onclick = generate;

  $("cancel").onclick = () => {
    run?.controller.abort();
  };

  $("copy").onclick = () => {
    copyText(plain(results));
  };

  $("fav-copy").onclick = () => {
    copyText(plain(favourites));
  };

  $("txt").onclick = () => {
    download(plain(results), "txt", "character-names");
  };

  $("csv").onclick = () => {
    download(csv(results), "csv", "character-names");
  };

  $("fav-csv").onclick = () => {
    download(csv(favourites), "csv", "favourite-names");
  };

  // ========================================
  // SAVED CULTURE EVENTS
  // ========================================

  $("save-preset").onclick = () => {
    const label = $("preset-name").value.trim();

    if (!label || !selected.size) {
      notice("Enter a culture name and select at least one country.");

      return;
    }

    const existing = presets.findIndex((p) => fold(p.label) === fold(label));

    if (existing < 0 && presets.length >= 50) {
      notice("Saved culture limit reached.");

      return;
    }

    const p = {
      label,
      codes: [...selected],
    };

    if (existing < 0) {
      presets.push(p);
    } else {
      presets[existing] = p;
    }

    if (save("presets", presets)) {
      notice("Culture saved.");
    }

    refreshPresets();
  };

  $("load-preset").onclick = () => {
    const p = presets[presetIndex()];

    if (!manifest || !p) return;

    regionRows = [""];

    individual = new Set(p.codes.filter((c) => countries.includes(c)));

    $("search").value = "";

    drawRegions();
    drawCountries();

    notice("Culture loaded.");
  };

  $("delete-preset").onclick = () => {
    const i = presetIndex();

    if (i < 0) return;

    presets.splice(i, 1);

    if (save("presets", presets)) {
      notice("Culture deleted.");
    }

    refreshPresets();
  };

  // ========================================
  // INITIALISE WORLDWIDE DATABASE
  // ========================================

  async function init() {
    render();
    refreshPresets();

    try {
      const m = await json(
        BASE + "manifest.json",

        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(20000)
          : undefined,
      );

      if (
        m.version !== 1 ||
        !Number.isInteger(m.shardSize) ||
        m.shardSize < 1 ||
        !m.countries
      ) {
        throw new Error("Unsupported manifest");
      }

      countries = Object.keys(m.countries)
        .filter(
          (c) =>
            /^[A-Z]{2}$/.test(c) &&
            Number.isSafeInteger(m.countries[c].count) &&
            m.countries[c].count > 0 &&
            m.countries[c].shards ===
              Math.ceil(m.countries[c].count / m.shardSize),
        )
        .sort((a, b) => countryName(a).localeCompare(countryName(b), "en"));

      if (!countries.length) {
        throw new Error("Empty manifest");
      }

      manifest = m;

      const total = countries.reduce((n, c) => n + m.countries[c].count, 0);

      $("dataset").textContent =
        `${fmt(total)} source entries · ${fmt(countries.length)} countries and territories`;

      drawRegions();
      drawCountries();

      status("Ready. Choose your inspiration and generate names.");
    } catch {
      status(
        "Could not load the geographical index. Check your connection and reload the page to retry.",
      );
    }
  }

  init();
})();
