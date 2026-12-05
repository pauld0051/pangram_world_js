const fs = require("fs");
const path = require("path");

// ========================================
// PANGRAM-WORLD SEO GENERATOR
// ========================================

const ROOT = path.resolve(__dirname, "..");
const SITE = "https://www.pangram-world.com";
const IMAGE = SITE + "/images/pangram-world-title-trsp.png";

// Default mode is preview only.
const APPLY = process.argv.includes("--apply");

// Calculators awaiting repairs.
const hold = new Set([
  "/phys_pages/a.2.1c_forces_on_slope.html",
  "/phys_pages/a.2.6_force_due_to_gravity.html",
  "/phys_pages/a.2.9_newtons_second_law.html",
  "/phys_pages/x0_sig_fig.html",
]);

const landingPages = [
  "fonts_and_styles.html",
  "symbols.html",
  "alphabets.html",
  "tools.html",
  "physics_calculators.html",
];

// ========================================
// HTML UTILITIES
// ========================================

function decode(text) {
  const named = {
    amp: "&",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
    nbsp: " ",
    ndash: "–",
    mdash: "—",
    rsquo: "’",
    lsquo: "‘",
  };

  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, key) => {
    if (key[0] !== "#") {
      return named[key.toLowerCase()] ?? whole;
    }

    const n =
      key[1].toLowerCase() === "x"
        ? parseInt(key.slice(2), 16)
        : Number(key.slice(1));

    return n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });
}

function plain(text) {
  return decode(text.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function escapeAttr(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function attr(tag, key) {
  const m = tag.match(
    new RegExp(`\\s${key}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );

  return m ? decode(m[1] ?? m[2] ?? m[3]) : "";
}

function tagMatches(head, kind, key, value) {
  return [
    ...head.matchAll(
      new RegExp(`<${kind}\\b(?:"[^"]*"|'[^']*'|[^'">])*?>`, "gi"),
    ),
  ].filter((m) => attr(m[0], key).toLowerCase() === value.toLowerCase());
}

function meta(head, key, value) {
  const tags = tagMatches(head, "meta", key, value);

  if (tags.length > 1) {
    throw Error(`Duplicate metadata: ${value}`);
  }

  return tags.length ? attr(tags[0][0], "content") : "";
}

function setTag(head, kind, key, value, replacement) {
  const tags = tagMatches(head, kind, key, value);

  if (tags.length > 1) {
    throw Error(`Duplicate metadata: ${value}`);
  }

  if (tags.length) {
    return (
      head.slice(0, tags[0].index) +
      replacement +
      head.slice(tags[0].index + tags[0][0].length)
    );
  }

  return head.replace(/<\/head\s*>/i, (m) => `    ${replacement}\n${m}`);
}

function setMeta(head, key, value, content) {
  if (meta(head, key, value) === content) {
    return head;
  }

  return setTag(
    head,
    "meta",
    key,
    value,
    `<meta ${key}="${value}" content="${escapeAttr(content)}">`,
  );
}

// Identify empty or obsolete generic metadata.

function generic(value) {
  return (
    !value.trim() ||
    /^(pangram[ -]world|for all your physics needs.*|physics calculators for clear, exam-ready mechanics\.?)$/i.test(
      value.trim(),
    )
  );
}

// ========================================
// READ EXISTING CATEGORY DESCRIPTIONS
// ========================================

const cards = new Map();

for (const filename of landingPages) {
  const html = fs.readFileSync(path.join(ROOT, filename), "utf8");

  for (const [article] of html.matchAll(
    /<article\b[^>]*>[\s\S]*?<\/article>/gi,
  )) {
    const opening = article.match(/^<article\b[^>]*>/i)[0];

    if (!attr(opening, "class").split(/\s+/).includes("quick-start-card")) {
      continue;
    }

    const link = article.match(/<a\b[^>]*>/i);

    const paragraph = article.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);

    if (!link || !paragraph) continue;

    const href = attr(link[0], "href");

    if (!href.startsWith("/")) continue;

    cards.set(href, plain(paragraph[1]));
  }
}

// ========================================
// GENERATE PAGE-SPECIFIC DESCRIPTIONS
// ========================================

function descriptionFor(head, route) {
  // Preserve good existing descriptions.
  const existing = meta(head, "name", "description");

  if (!generic(existing)) return existing;

  // Reuse meaningful social media descriptions.
  const social = meta(head, "property", "og:description");

  if (!generic(social)) return social;

  // Otherwise use the relevant category card.
  const card = cards.get(route);

  if (!card) {
    throw Error("No trustworthy description source");
  }

  if (route.startsWith("/alphabet_pages/")) {
    return `${card} Select individual Unicode characters to copy into documents, messages and posts.`;
  }

  if (route.startsWith("/symbols_pages/")) {
    return `${card} Copy and paste Unicode symbols or emojis into your own text.`;
  }

  if (route.startsWith("/phys_pages/")) {
    return `${card} A free online physics tool for students and teachers.`;
  }

  return card;
}

// ========================================
// READ SITEMAP
// ========================================

const sitemap = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8");

const urls = [...sitemap.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map(
  (m) => new URL(decode(m[1])),
);

if (!urls.length) {
  throw Error("No URLs found in sitemap");
}

const plan = [];
const seen = new Set();

let skipped = 0;

// ========================================
// PROCESS PUBLIC HTML PAGES
// ========================================

for (const url of urls) {
  if (url.origin !== SITE || url.search || url.hash) {
    throw Error(`Unexpected URL: ${url}`);
  }

  const route = decodeURIComponent(url.pathname);

  if (seen.has(route)) {
    throw Error(`Duplicate sitemap URL: ${route}`);
  }

  seen.add(route);

  if (hold.has(route)) {
    skipped++;
    console.log(`HOLD ${route}`);
    continue;
  }

  const relative = route.slice(1) + (route.endsWith("/") ? "index.html" : "");

  const file = path.resolve(ROOT, relative);

  if (!file.startsWith(ROOT + path.sep) || !file.endsWith(".html")) {
    throw Error(`Invalid file: ${file}`);
  }

  const html = fs.readFileSync(file, "utf8");

  const match = html.match(/<head\b[^>]*>[\s\S]*?<\/head\s*>/i);

  if (!match) {
    throw Error(`Missing head: ${route}`);
  }

  const original = match[0];
  let head = original;

  try {
    // Do not optimise intentionally excluded pages.

    if (
      ["robots", "googlebot"].some((name) =>
        /\b(noindex|none)\b/i.test(meta(head, "name", name)),
      )
    ) {
      skipped++;
      console.log(`NOINDEX ${route}`);
      continue;
    }

    const titleMatch = head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);

    const title = titleMatch ? plain(titleMatch[1]) : "";

    if (!title) {
      throw Error("Missing title");
    }

    const description = descriptionFor(head, route);

    // ====================================
    // CANONICAL URL
    // ====================================

    const canonical = tagMatches(head, "link", "rel", "canonical");

    if (
      canonical.length > 1 ||
      (canonical.length && attr(canonical[0][0], "href") !== url.href)
    ) {
      throw Error("Existing canonical conflicts with sitemap");
    }

    if (!canonical.length) {
      head = setTag(
        head,
        "link",
        "rel",
        "canonical",
        `<link rel="canonical" href="${escapeAttr(url.href)}">`,
      );
    }

    // ====================================
    // SEARCH ENGINE DESCRIPTION
    // ====================================

    head = setMeta(head, "name", "description", description);

    // ====================================
    // OPEN GRAPH METADATA
    // ====================================

    head = setMeta(head, "property", "og:url", url.href);

    if (generic(meta(head, "property", "og:title"))) {
      head = setMeta(head, "property", "og:title", title);
    }

    if (generic(meta(head, "property", "og:description"))) {
      head = setMeta(head, "property", "og:description", description);
    }

    if (!meta(head, "property", "og:type")) {
      head = setMeta(head, "property", "og:type", "website");
    }

    if (!meta(head, "property", "og:site_name")) {
      head = setMeta(head, "property", "og:site_name", "Pangram-World");
    }

    if (!meta(head, "property", "og:image")) {
      head = setMeta(head, "property", "og:image", IMAGE);
    }

    // ====================================
    // TWITTER / X CARD METADATA
    // ====================================

    const twitter = {
      "twitter:card": "summary_large_image",
      "twitter:title": meta(head, "property", "og:title"),
      "twitter:description": meta(head, "property", "og:description"),
      "twitter:image": meta(head, "property", "og:image"),
    };

    for (const [name, content] of Object.entries(twitter)) {
      if (generic(meta(head, "name", name))) {
        head = setMeta(head, "name", name, content);
      }
    }

    // ====================================
    // PREPARE CHANGES
    // ====================================

    if (head !== original) {
      const newline = html.includes("\r\n") ? "\r\n" : "\n";

      head = head.replace(/\r?\n/g, newline);

      plan.push({
        file,
        route,
        description,
        html:
          html.slice(0, match.index) +
          head +
          html.slice(match.index + original.length),
      });
    }
  } catch (error) {
    throw Error(`${route}: ${error.message}`);
  }
}

// ========================================
// REPORT RESULTS
// ========================================

for (const item of plan) {
  console.log(`UPDATE ${item.route}\n  ${item.description}`);
}

console.log(
  `\n${urls.length} sitemap URLs; ` +
    `${skipped} skipped; ` +
    `${plan.length} files to update.`,
);

// ========================================
// APPLY ONLY WHEN EXPLICITLY REQUESTED
// ========================================

if (APPLY) {
  for (const item of plan) {
    fs.writeFileSync(item.file, item.html, "utf8");
  }

  console.log("SEO update complete. Review Git changes before publishing.");
} else {
  console.log("Preview only. No HTML files changed. Run with --apply to save.");
}
