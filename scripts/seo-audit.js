/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

const crypto = require("node:crypto");

// ==========================================
// CONFIGURATION
// ==========================================

const SITE = "https://www.pangram-world.com";
const SITEMAP = SITE + "/sitemap.xml";

const SITE_HOSTS = new Set(["pangram-world.com", "www.pangram-world.com"]);

const CONCURRENCY = 4;
const TIMEOUT = 20000;
const MAX_REDIRECTS = 12;
const MAX_INCLUDE_DEPTH = 5;

const requestCache = new Map();
const issues = new Map();
const internalLinks = new Map();
const pageResults = [];

const titleGroups = new Map();
const descriptionGroups = new Map();
const contentGroups = new Map();

let externalLinksSkipped = 0;

// ==========================================
// REPORTING
// ==========================================

function issue(level, category, url, detail, source = "") {
  const key = JSON.stringify([level, category, url, detail]);

  if (!issues.has(key)) {
    issues.set(key, {
      level,
      category,
      url,
      detail,
      sources: new Set(),
    });
  }

  if (source) {
    issues.get(key).sources.add(source);
  }
}

function error(category, url, detail, source) {
  issue("ERROR", category, url, detail, source);
}

function warning(category, url, detail, source) {
  issue("WARNING", category, url, detail, source);
}

function info(category, url, detail, source) {
  issue("INFO", category, url, detail, source);
}

// ==========================================
// URL HELPERS
// ==========================================

function cleanUrl(value, base = SITE) {
  try {
    const url = new URL(value, base);

    if (!["http:", "https:"].includes(url.protocol)) {
      return null;
    }

    url.hash = "";

    return url.href;
  } catch {
    return null;
  }
}

function isInternal(value) {
  try {
    const url = new URL(value);

    return (
      ["http:", "https:"].includes(url.protocol) &&
      SITE_HOSTS.has(url.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

// ==========================================
// HTML ENTITY DECODING
// ==========================================

function decodeEntities(value = "") {
  const named = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " ",
    ndash: "\u2013",
    mdash: "\u2014",
    rsquo: "\u2019",
    lsquo: "\u2018",
    rdquo: "\u201D",
    ldquo: "\u201C",
  };

  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (original, entity) => {
    try {
      if (entity.toLowerCase().startsWith("#x")) {
        return String.fromCodePoint(parseInt(entity.slice(2), 16));
      }

      if (entity.startsWith("#")) {
        return String.fromCodePoint(parseInt(entity.slice(1), 10));
      }

      return named[entity.toLowerCase()] ?? original;
    } catch {
      return original;
    }
  });
}

function normaliseText(value = "") {
  return decodeEntities(value).replace(/\s+/g, " ").trim();
}

// ==========================================
// HTML INSPECTION HELPERS
// ==========================================

function cleanHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template\s*>/gi, "");
}

function getAttribute(tag, name) {
  const pattern = new RegExp(
    "\\s" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'<>]+))",
    "i",
  );

  const match = tag.match(pattern);

  return match ? decodeEntities(match[1] ?? match[2] ?? match[3]).trim() : "";
}

function getTags(html, name) {
  return (
    html.match(
      new RegExp("<" + name + "\\b(?:[^\"'<>]|\"[^\"]*\"|'[^']*')*>", "gi"),
    ) || []
  );
}

function inspectHtml(html, url, headers) {
  const cleaned = cleanHtml(html);

  const head = cleaned.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || "";

  const metas = getTags(head, "meta");
  const links = getTags(head, "link");

  const title = normaliseText(
    head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "",
  );

  const descriptions = metas
    .filter((tag) => getAttribute(tag, "name").toLowerCase() === "description")
    .map((tag) => normaliseText(getAttribute(tag, "content")));

  const canonicals = links
    .filter((tag) =>
      getAttribute(tag, "rel").toLowerCase().split(/\s+/).includes("canonical"),
    )
    .map((tag) => {
      const href = getAttribute(tag, "href");

      if (!href) return "EMPTY";

      return cleanUrl(href, url) || "INVALID";
    });

  const baseTag = getTags(head, "base").find((tag) =>
    getAttribute(tag, "href"),
  );

  const baseUrl = baseTag ? cleanUrl(getAttribute(baseTag, "href"), url) : url;

  const robotsMeta = metas
    .filter((tag) =>
      ["robots", "googlebot"].includes(getAttribute(tag, "name").toLowerCase()),
    )
    .map((tag) => getAttribute(tag, "content"));

  const noindex =
    robotsMeta.some((value) => /\b(noindex|none)\b/i.test(value)) ||
    /\b(noindex|none)\b/i.test(headers["x-robots-tag"] || "");

  const refreshTag = metas.find(
    (tag) => getAttribute(tag, "http-equiv").toLowerCase() === "refresh",
  );

  const refresh =
    headers["refresh"] ||
    (refreshTag ? getAttribute(refreshTag, "content") : "");

  const viewport = metas.some(
    (tag) => getAttribute(tag, "name").toLowerCase() === "viewport",
  );

  const h1 = getTags(cleaned, "h1").length;

  return {
    cleaned,
    head,
    title,
    descriptions,
    canonicals,
    baseUrl: baseUrl || url,
    noindex,
    refresh,
    viewport,
    h1,
    linkHeader: headers["link"] || "",
  };
}

// ==========================================
// FETCH LIVE RESOURCES
// ==========================================

async function request(url) {
  if (requestCache.has(url)) {
    return requestCache.get(url);
  }

  const task = (async () => {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT),
      headers: {
        "User-Agent": "PangramWorld-SEO-Audit/1.0",
      },
    });

    const headers = Object.fromEntries(response.headers.entries());

    const contentType = headers["content-type"] || "";

    let body = "";

    const isRedirect = [301, 302, 303, 307, 308].includes(response.status);

    const isText =
      /text\/|xml|json|javascript/i.test(contentType) ||
      /\/(?:robots\.txt|sitemap\.xml)$/i.test(new URL(url).pathname);

    if (!isRedirect && isText) {
      body = await response.text();
    } else {
      await response.body?.cancel();
    }

    return {
      status: response.status,
      headers,
      contentType,
      body,
    };
  })();

  requestCache.set(url, task);

  return task;
}

// ==========================================
// FOLLOW REDIRECT CHAINS
// ==========================================

async function trace(input) {
  let url = cleanUrl(input);
  const visited = new Set();
  const chain = [];

  if (!url) {
    throw new Error("Invalid URL");
  }

  for (let hop = 0; hop < MAX_REDIRECTS; hop++) {
    if (visited.has(url)) {
      throw new Error("Redirect loop: " + [...visited, url].join(" -> "));
    }

    visited.add(url);

    if (!isInternal(url)) {
      return {
        outsideSite: true,
        finalUrl: url,
        chain,
      };
    }

    const resource = await request(url);

    chain.push({
      url,
      status: resource.status,
      type: "HTTP",
    });

    if ([301, 302, 303, 307, 308].includes(resource.status)) {
      const target = cleanUrl(resource.headers.location || "", url);

      if (!resource.headers.location || !target) {
        throw new Error("Redirect has no valid destination");
      }

      url = target;

      continue;
    }

    const isHtml = /text\/html|application\/xhtml\+xml/i.test(
      resource.contentType,
    );

    const metadata = isHtml
      ? inspectHtml(resource.body, url, resource.headers)
      : null;

    const refresh = metadata?.refresh || resource.headers.refresh || "";

    if (resource.status === 200 && refresh) {
      const match = refresh.match(/^\s*(\d+(?:\.\d+)?)\s*;\s*url\s*=\s*(.+)$/i);

      if (match) {
        const target = cleanUrl(
          match[2].trim().replace(/^['"]|['"]$/g, ""),
          url,
        );

        if (!target) {
          throw new Error("Invalid meta refresh destination");
        }

        chain.push({
          url: target,
          status: Number(match[1]),
          type: "Meta refresh",
        });

        url = target;

        continue;
      }
    }

    return {
      outsideSite: false,
      finalUrl: url,
      chain,
      ...resource,
      metadata,
    };
  }

  throw new Error("Too many redirects");
}

// ==========================================
// CONCURRENCY CONTROL
// ==========================================

async function runPool(items, worker) {
  let cursor = 0;

  async function runWorker() {
    while (cursor < items.length) {
      const index = cursor++;

      await worker(items[index], index);
    }
  }

  await Promise.all(
    Array.from(
      {
        length: Math.min(CONCURRENCY, items.length),
      },
      runWorker,
    ),
  );
}

// ==========================================
// DUPLICATE CONTENT GROUPS
// ==========================================

function addGroup(map, key, url) {
  if (!key) return;

  if (!map.has(key)) {
    map.set(key, new Set());
  }

  map.get(key).add(url);
}

// ==========================================
// READ SITEMAP
// ==========================================

async function readSitemap() {
  const result = await trace(SITEMAP);

  if (result.outsideSite || result.status !== 200) {
    throw new Error("Live sitemap could not be retrieved");
  }

  if (result.finalUrl !== SITEMAP) {
    warning("Sitemap redirect", SITEMAP, "Final URL: " + result.finalUrl);
  }

  if (!/<urlset\b/i.test(result.body)) {
    throw new Error("Expected an XML urlset sitemap");
  }

  const urls = Array.from(
    result.body.matchAll(/<loc\b[^>]*>([\s\S]*?)<\/loc>/gi),
    (match) => decodeEntities(match[1].trim()),
  );

  if (!urls.length) {
    throw new Error("Sitemap contains no URLs");
  }

  const valid = new Set();

  for (const raw of urls) {
    const url = cleanUrl(raw);

    if (!url || !isInternal(url)) {
      error("Invalid sitemap URL", raw, "Not a valid internal HTTP(S) URL");

      continue;
    }

    if (valid.has(url)) {
      error("Duplicate sitemap entry", url, "URL appears more than once");
    }

    if (new URL(url).origin !== SITE) {
      error("Non-canonical sitemap domain", url, "Expected domain: " + SITE);
    }

    if (raw.includes("#")) {
      error(
        "Sitemap fragment",
        raw,
        "Sitemap URLs should not contain fragments",
      );
    }

    valid.add(url);
  }

  return [...valid].sort();
}

// ==========================================
// CHECK ROBOTS.TXT
// ==========================================

async function checkRobots() {
  console.log("\nROBOTS.TXT");
  console.log("----------------------------------------");

  try {
    const result = await trace(SITE + "/robots.txt");

    if (result.outsideSite || result.status !== 200) {
      warning(
        "Robots.txt unavailable",
        SITE + "/robots.txt",
        "Could not retrieve robots.txt",
      );

      return;
    }

    console.log(result.body.trim());

    const rules = result.body
      .replace(/#.*$/gm, "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const disallows = rules.filter((line) => /^disallow:\s*\S/i.test(line));

    if (disallows.length) {
      warning(
        "Robots.txt restrictions",
        SITE + "/robots.txt",
        "Review these rules: " + disallows.join(" | "),
      );
    } else {
      console.log("No non-empty Disallow directives found.");
    }

    const declaredSitemaps = rules
      .filter((line) => /^sitemap:/i.test(line))
      .map((line) => line.replace(/^sitemap:\s*/i, "").trim());

    if (!declaredSitemaps.includes(SITEMAP)) {
      warning(
        "Robots.txt sitemap declaration",
        SITE + "/robots.txt",
        "Preferred sitemap is not declared",
      );
    }
  } catch (e) {
    warning("Robots.txt request failed", SITE + "/robots.txt", e.message);
  }
}

// ==========================================
// COLLECT INTERNAL LINKS
// ==========================================

function collectLinks(html, baseUrl, source) {
  const cleaned = cleanHtml(html);

  const anchors = [...getTags(cleaned, "a"), ...getTags(cleaned, "area")];

  for (const tag of anchors) {
    const href = getAttribute(tag, "href");

    if (!href || href.startsWith("#")) {
      continue;
    }

    const url = cleanUrl(href, baseUrl);

    if (!url) continue;

    if (!isInternal(url)) {
      externalLinksSkipped++;
      continue;
    }

    if (!internalLinks.has(url)) {
      internalLinks.set(url, new Set());
    }

    internalLinks.get(url).add(source);
  }
}

// ==========================================
// CHECK SHARED HTML INCLUDES
// ==========================================

async function scanIncludes(
  html,
  baseUrl,
  source,
  visited = new Set(),
  depth = 0,
) {
  const cleaned = cleanHtml(html);

  const tags =
    cleaned.match(/<[a-z][\w:-]*\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi) || [];

  const includes = tags
    .map((tag) => getAttribute(tag, "data-include"))
    .filter(Boolean);

  for (const value of includes) {
    const url = cleanUrl(value, baseUrl);

    if (!url || !isInternal(url)) {
      warning(
        "Unverified HTML include",
        value,
        "Not an internal HTTP(S) address",
        source,
      );

      continue;
    }

    if (depth >= MAX_INCLUDE_DEPTH) {
      warning(
        "HTML include depth",
        url,
        "Maximum include depth reached",
        source,
      );

      continue;
    }

    if (visited.has(url)) continue;

    visited.add(url);

    try {
      const result = await trace(url);

      if (result.outsideSite || result.status !== 200) {
        error(
          "Broken HTML include",
          url,
          "Include could not be loaded",
          source,
        );

        continue;
      }

      // Included HTML is inserted into the page.
      // Relative links therefore use the page URL.

      collectLinks(result.body, baseUrl, source);

      await scanIncludes(result.body, baseUrl, source, visited, depth + 1);
    } catch (e) {
      error("HTML include request failed", url, e.message, source);
    }
  }
}

// ==========================================
// AUDIT INDIVIDUAL SITEMAP PAGES
// ==========================================

async function auditPage(url) {
  try {
    const result = await trace(url);

    if (result.outsideSite) {
      error(
        "External redirect",
        url,
        "Redirects outside website: " + result.finalUrl,
      );

      return false;
    }

    if (result.status !== 200) {
      error("Page unavailable", url, "Final HTTP status: " + result.status);

      return false;
    }

    if (result.finalUrl !== url) {
      error(
        "Redirect in sitemap",
        url,
        "Final destination: " + result.finalUrl,
      );
    }

    const meta = result.metadata;

    if (!meta) {
      error(
        "Unexpected content type",
        url,
        result.contentType || "Missing content type",
      );

      return false;
    }

    if (!meta.head) {
      error("Missing HTML head", url, "No usable head section found");
    }

    // Canonical checks

    if (meta.canonicals.length === 0) {
      error("Missing canonical", url, "No canonical tag found");
    } else if (meta.canonicals.length > 1) {
      error("Multiple canonical tags", url, meta.canonicals.join(" | "));
    } else if (meta.canonicals[0] !== url) {
      error("Incorrect canonical", url, "Declared: " + meta.canonicals[0]);
    }

    if (/rel\s*=\s*["']?canonical/i.test(meta.linkHeader)) {
      warning(
        "HTTP canonical header",
        url,
        "Check for conflicting canonical signals: " + meta.linkHeader,
      );
    }

    // Indexing checks

    if (meta.noindex) {
      error("Noindex sitemap page", url, "Noindex directive detected");
    }

    if (meta.refresh) {
      warning("Meta refresh directive", url, meta.refresh);
    }

    // Title checks

    if (!meta.title) {
      warning("Missing page title", url, "No usable title found");
    } else {
      addGroup(titleGroups, meta.title.toLowerCase(), url);
    }

    // Description checks

    if (!meta.descriptions.length || !meta.descriptions[0]) {
      warning(
        "Missing meta description",
        url,
        "No usable meta description found",
      );
    } else {
      addGroup(descriptionGroups, meta.descriptions[0].toLowerCase(), url);
    }

    if (meta.descriptions.length > 1) {
      warning(
        "Multiple meta descriptions",
        url,
        "Found " + meta.descriptions.length + " description tags",
      );
    }

    // Mobile and heading checks

    if (!meta.viewport) {
      warning("Missing viewport", url, "No mobile viewport declaration");
    }

    if (meta.h1 === 0) {
      warning("Missing H1", url, "No H1 in initial HTML");
    }

    // Possible soft 404

    if (/^(404\b|page not found\b|not found\b)/i.test(meta.title)) {
      warning("Possible soft 404", url, "HTTP 200 but error-like page title");
    }

    // Exact HTML comparison

    const hash = crypto.createHash("sha256").update(result.body).digest("hex");

    addGroup(contentGroups, hash, url);

    // Discover internal links

    collectLinks(result.body, meta.baseUrl, url);

    await scanIncludes(result.body, meta.baseUrl, url);

    return true;
  } catch (e) {
    error("Page request failed", url, e.message);

    return false;
  }
}

// ==========================================
// AUDIT DISCOVERED INTERNAL LINKS
// ==========================================

async function auditLink(url, sitemapSet) {
  const sources = internalLinks.get(url);

  function report(level, category, detail) {
    for (const source of sources) {
      issue(level, category, url, detail, source);
    }
  }

  try {
    const result = await trace(url);

    if (result.outsideSite) {
      report(
        "WARNING",
        "Internal link redirects externally",
        "Destination: " + result.finalUrl,
      );

      return;
    }

    if ([404, 410].includes(result.status)) {
      report("ERROR", "Broken internal link", "HTTP " + result.status);

      return;
    }

    if (result.status < 200 || result.status >= 300) {
      report("WARNING", "Internal link unavailable", "HTTP " + result.status);

      return;
    }

    const meta = result.metadata;

    // Internal links to PDFs and other non-HTML
    // resources do not require canonical tags.

    if (!meta) return;

    if (result.finalUrl !== url) {
      report(
        "WARNING",
        "Internal link uses redirect",
        "Prefer: " + result.finalUrl,
      );
    }

    if (/^(404\b|page not found\b|not found\b)/i.test(meta.title)) {
      report("WARNING", "Possible soft 404 link", "Error-like page title");
    }

    const hasQuery = Boolean(new URL(url).search);

    if (
      !hasQuery &&
      meta.canonicals.length === 1 &&
      sitemapSet.has(meta.canonicals[0]) &&
      meta.canonicals[0] !== url
    ) {
      report(
        "WARNING",
        "Non-canonical internal link",
        "Prefer: " + meta.canonicals[0],
      );
    }

    if (
      !hasQuery &&
      !sitemapSet.has(result.finalUrl) &&
      !meta.noindex &&
      !meta.refresh &&
      (!meta.canonicals.length || meta.canonicals.includes(result.finalUrl))
    ) {
      report(
        "INFO",
        "Linked HTML absent from sitemap",
        "Check whether intentionally excluded",
      );
    }
  } catch (e) {
    report("WARNING", "Internal link request failed", e.message);
  }
}

// ==========================================
// REPORT DUPLICATES
// ==========================================

function reportDuplicates(map, category, level) {
  for (const [value, urls] of map) {
    if (urls.size < 2) continue;

    const pages = [...urls].sort();

    issue(
      level,
      category,
      pages[0],
      category === "Identical HTML"
        ? "Pages return exactly identical HTML"
        : value,
    );

    for (const page of pages) {
      issue(
        level,
        category,
        pages[0],
        category === "Identical HTML"
          ? "Pages return exactly identical HTML"
          : value,
        page,
      );
    }
  }
}

// ==========================================
// PRINT AUDIT RESULTS
// ==========================================

function printReport() {
  const allIssues = [...issues.values()];

  const levels = ["ERROR", "WARNING", "INFO"];

  for (const level of levels) {
    const entries = allIssues
      .filter((item) => item.level === level)
      .sort(
        (a, b) =>
          a.category.localeCompare(b.category) || a.url.localeCompare(b.url),
      );

    console.log("\n========================================");
    console.log(level + " RESULTS");
    console.log("========================================");

    if (!entries.length) {
      console.log("None");
      continue;
    }

    let currentCategory = "";

    for (const item of entries) {
      if (currentCategory !== item.category) {
        currentCategory = item.category;

        console.log("\n" + currentCategory);
        console.log("----------------------------------------");
      }

      console.log("URL: " + item.url);
      console.log("Detail: " + item.detail);

      if (item.sources.size) {
        console.log("Related pages: " + item.sources.size);

        const sources = [...item.sources].sort();

        // Avoid printing the same shared footer
        // or navigation link hundreds of times.

        for (const source of sources.slice(0, 5)) {
          console.log("  - " + source);
        }

        if (sources.length > 5) {
          console.log("  ... and " + (sources.length - 5) + " more");
        }
      }

      console.log("");
    }
  }

  const errors = allIssues.filter((item) => item.level === "ERROR").length;

  const warnings = allIssues.filter((item) => item.level === "WARNING").length;

  const information = allIssues.filter((item) => item.level === "INFO").length;

  console.log("\n========================================");
  console.log("FINAL SEO AUDIT RESULTS");
  console.log("========================================");

  console.log("Sitemap pages checked: " + pageResults.length);

  console.log(
    "HTML pages successfully retrieved: " +
      pageResults.filter((item) => item.retrieved).length,
  );

  console.log("Unique internal links checked: " + internalLinks.size);

  console.log("Unique HTTP requests: " + requestCache.size);

  console.log("External link references skipped: " + externalLinksSkipped);

  console.log("Errors: " + errors);
  console.log("Warnings: " + warnings);
  console.log("Informational findings: " + information);

  console.log("");

  if (!errors && !warnings) {
    console.log("No errors or warnings found.");
  } else if (!errors) {
    console.log("No critical errors. Review warnings.");
  } else {
    console.log("Technical errors detected. Review report.");
  }

  console.log("SEO audit complete.");
  console.log("========================================");

  if (errors) {
    process.exitCode = 1;
  }
}

// ==========================================
// RUN AUDIT
// ==========================================

async function main() {
  console.log("");
  console.log("========================================");
  console.log("PANGRAM WORLD - FULL SEO AUDIT");
  console.log("========================================");
  console.log("Website: " + SITE);
  console.log("Date: " + new Date().toISOString());
  console.log("");

  const sitemapUrls = await readSitemap();
  const sitemapSet = new Set(sitemapUrls);

  console.log("Unique sitemap URLs: " + sitemapUrls.length);

  await checkRobots();

  console.log("\n========================================");
  console.log("PHASE 1 - AUDIT ALL SITEMAP PAGES");
  console.log("========================================");

  let pagesCompleted = 0;

  await runPool(sitemapUrls, async (url) => {
    const retrieved = await auditPage(url);

    pageResults.push({
      url,
      retrieved,
    });

    pagesCompleted++;

    console.log(
      `[${pagesCompleted}/${sitemapUrls.length}] ` +
        `${retrieved ? "CHECKED" : "FAILED"} ${url}`,
    );
  });

  console.log("\n========================================");
  console.log("PHASE 2 - CHECK INTERNAL LINKS");
  console.log("========================================");

  const linkUrls = [...internalLinks.keys()].sort();

  console.log("Unique internal link targets: " + linkUrls.length);

  let linksCompleted = 0;

  await runPool(linkUrls, async (url) => {
    await auditLink(url, sitemapSet);

    linksCompleted++;

    if (linksCompleted % 20 === 0 || linksCompleted === linkUrls.length) {
      console.log(`Links checked: ${linksCompleted}/${linkUrls.length}`);
    }
  });

  console.log("\n========================================");
  console.log("PHASE 3 - CHECK DUPLICATE CONTENT");
  console.log("========================================");

  reportDuplicates(titleGroups, "Duplicate page titles", "WARNING");

  reportDuplicates(descriptionGroups, "Duplicate meta descriptions", "WARNING");

  reportDuplicates(contentGroups, "Identical HTML", "WARNING");

  printReport();
}

main().catch((error) => {
  console.error("");
  console.error("SEO AUDIT STOPPED");
  console.error(error.message);

  process.exitCode = 2;
});
