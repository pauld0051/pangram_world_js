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

  const stop = new Set([
    "a",
    "an",
    "the",
    "to",
    "for",
    "of",
    "and",
    "in",
    "on",
    "with",
    "how",
    "i",
    "can",
    "do",
    "my",
    "me",
    "please",
  ]);

  const normal = (s) =>
    String(s || "")
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^\p{L}\p{N}\p{S}]+/gu, " ")
      .trim();

  const tokens = (s) => normal(s).split(/\s+/).filter(Boolean);

  let indexPromise;

  // ========================================
  // LOAD THE SEARCH DATABASE
  // ========================================

  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch("/data/site_search_index.json")
        .then((r) => {
          if (!r.ok) {
            throw Error(`HTTP ${r.status}`);
          }

          return r.json();
        })

        .then((rows) => {
          if (!Array.isArray(rows) || !rows.length) {
            throw Error("Empty search index");
          }

          return rows
            .filter(
              (r) =>
                r &&
                typeof r.title === "string" &&
                typeof r.url === "string" &&
                /^\/(?![\/\\])/.test(r.url),
            )
            .map((r) => ({
              ...r,
              fields: [
                r.title,
                r.aliases,
                r.heading,
                r.description,
                r.keywords,
                r.category,
                r.url,
              ].map(normal),
            }));
        })

        .catch((e) => {
          indexPromise = undefined;
          throw e;
        });
    }

    return indexPromise;
  }

  // ========================================
  // SEARCH AND RELEVANCE RANKING
  // ========================================

  function rank(rows, query) {
    const phrase = normal(query);
    const raw = tokens(query);

    const useful = raw.filter((t) => !stop.has(t));

    const terms = [...new Set(useful.length ? useful : raw)];

    if (!terms.length) return [];

    const weights = [18, 12, 10, 5, 4, 3, 5];

    function match(word, term) {
      if (word === term) {
        return 1;
      }

      if (term.length >= 3 && word.startsWith(term)) {
        return 0.7;
      }

      if (word.length >= 3 && [word + "s", word + "es"].includes(term)) {
        return 0.8;
      }

      return 0;
    }

    return rows
      .map((row) => {
        const fields = row.fields.map((s) => s.split(" "));

        let score = 0;

        for (const term of terms) {
          let best = 0;

          fields.forEach((words, i) => {
            for (const word of words) {
              best = Math.max(best, weights[i] * match(word, term));
            }
          });

          if (!best) return null;

          score += best;
        }

        if (row.fields[0] === phrase) {
          score += 60;
        } else if (row.fields[0].includes(phrase)) {
          score += 28;
        }

        if (row.fields[1].includes(phrase)) {
          score += 18;
        }

        if (row.fields[2].includes(phrase)) {
          score += 10;
        }

        return { row, score };
      })
      .filter(Boolean)

      .sort(
        (a, b) => b.score - a.score || a.row.title.localeCompare(b.row.title),
      )

      .map((x) => x.row);
  }

  // ========================================
  // CREATE SEARCH RESULT LINKS
  // ========================================

  function link(row, detailed) {
    const a = document.createElement("a");

    a.href = row.url;

    const title = document.createElement("strong");
    title.textContent = row.title;

    const category = document.createElement("small");
    category.textContent = row.category;

    a.append(title, category);

    if (detailed && row.description) {
      const p = document.createElement("p");

      p.textContent = row.description;

      a.append(p);
    }

    return a;
  }

  function searchURL(q) {
    return "/search.html?" + new URLSearchParams({ q });
  }

  function hideSuggestions() {
    const box = $("pw-search-suggestions");

    if (box) box.hidden = true;
  }

  function message(box, text) {
    const p = document.createElement("p");

    p.textContent = text;

    box.replaceChildren(p);
  }

  // ========================================
  // LIVE HEADER SEARCH
  // ========================================

  let headerRun = 0;

  async function suggest(input) {
    const current = ++headerRun;

    const query = input.value.trim();

    const box = $("pw-search-suggestions");
    const status = $("pw-header-search-status");

    if (!box || !status) return;

    if (!query) {
      hideSuggestions();

      status.textContent = "";

      return;
    }

    box.hidden = false;

    message(box, "Searching…");

    try {
      const rows = await loadIndex();

      if (current !== headerRun || box.hidden) return;

      const found = rank(rows, query);

      box.replaceChildren(...found.slice(0, 6).map((r) => link(r, false)));

      if (!found.length) {
        message(box, "No matching pages. Try a shorter search.");
      }

      const all = document.createElement("a");

      all.href = searchURL(query);
      all.className = "pw-search-all";

      all.textContent = `View all results (${found.length})`;

      box.append(all);

      status.textContent = `${found.length} matching pages.`;
    } catch {
      if (current === headerRun && !box.hidden) {
        message(
          box,
          "Search is temporarily unavailable. Try again or use the navigation menu.",
        );
      }
    }
  }

  // ========================================
  // HEADER EVENT HANDLING
  // ========================================

  // Event delegation allows the shared header
  // to be inserted asynchronously by main.js.

  document.addEventListener("input", (e) => {
    if (e.target.id === "pw-header-query") {
      suggest(e.target);
    }
  });

  document.addEventListener("focusin", (e) => {
    if (e.target.id === "pw-header-query" && e.target.value.trim()) {
      suggest(e.target);
    } else if (!e.target.closest("#pw-header-search")) {
      hideSuggestions();
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#pw-header-search")) {
      hideSuggestions();
    } else if (
      e.target.id === "pw-header-query" &&
      $("pw-search-suggestions")?.hidden
    ) {
      suggest(e.target);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && e.target.closest("#pw-header-search")) {
      const input = $("pw-header-query");
      const box = $("pw-search-suggestions");

      if (box && !box.hidden) {
        e.preventDefault();

        input.focus();

        hideSuggestions();
      }
    }
  });

  // ========================================
  // FULL SEARCH RESULTS PAGE
  // ========================================

  function initPage() {
    const input = $("pw-page-query");

    if (!input) return;

    const form = $("pw-page-search");
    const box = $("pw-page-results");
    const status = $("pw-page-status");

    input.value = (new URLSearchParams(location.search).get("q") || "").slice(
      0,
      120,
    );

    let current = 0;

    async function render() {
      const id = ++current;

      const query = input.value.trim();

      box.replaceChildren();

      status.textContent = "Loading the search index…";

      try {
        const rows = await loadIndex();

        if (id !== current) return;

        const found = query
          ? rank(rows, query)
          : [...rows].sort((a, b) => a.title.localeCompare(b.title));

        status.textContent = query
          ? `${found.length} matching ${
              found.length === 1 ? "page" : "pages"
            }.${found.length ? "" : " Try fewer or different words."}`
          : `${found.length} pages. Type above to filter the directory.`;

        box.replaceChildren(...found.map((r) => link(r, true)));
      } catch {
        if (id === current) {
          status.textContent =
            "Search could not load. Try again or browse by category below.";
        }
      }
    }

    input.addEventListener("input", render);

    form.addEventListener("submit", (e) => {
      e.preventDefault();

      history.replaceState(null, "", searchURL(input.value.trim()));

      render();
    });

    render();
  }

  // ========================================
  // INITIALISATION
  // ========================================

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPage, { once: true });
  } else {
    initPage();
  }
})();
