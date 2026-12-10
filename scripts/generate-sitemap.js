const fs = require("fs");
const path = require("path");

// ==========================================
// CONFIGURATION
// ==========================================

const SITE_URL = "https://www.pangram-world.com";
const ROOT_DIR = path.resolve(__dirname, "..");
const OUTPUT_FILE = path.join(ROOT_DIR, "sitemap.xml");

// Directories that do not contain public pages
const IGNORE_DIRS = new Set([
  ".git",
  ".github",
  ".vscode",
  "node_modules",
  "scripts",
  "styles",
  "css",
  "js",
  "images",
  "img",
  "fonts",
  "assets",
  "partials",
  "templates",
  "includes",
  "components",
]);

// HTML files that should not appear in Google
const IGNORE_FILES = new Set([
  "404.html",
  "header.html",
  "footer.html",
  "main-template.html",
  "latex_generator_partial.html",
]);

const excludedPages = [];
const canonicalWarnings = [];

// ==========================================
// READ HTML ATTRIBUTES
// ==========================================

function getAttribute(tag, attribute) {
  const pattern = new RegExp(
    "\\s" + attribute + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'<>]+))",
    "i",
  );

  const match = tag.match(pattern);

  return match ? (match[1] ?? match[2] ?? match[3]) : null;
}

// ==========================================
// CLEAN HTML FOR METADATA INSPECTION
// ==========================================

function cleanHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template\s*>/gi, "");
}

// ==========================================
// EXCLUDE NOINDEX PAGES
// ==========================================

function isNoIndex(html) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];

  return metaTags.some((tag) => {
    const name = (getAttribute(tag, "name") || "").trim().toLowerCase();

    const content = (getAttribute(tag, "content") || "").toLowerCase();

    return (
      (name === "robots" || name === "googlebot") &&
      /\b(noindex|none)\b/.test(content)
    );
  });
}

// ==========================================
// DETECT HTML REDIRECT PAGES
// ==========================================

function isRedirect(html) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];

  return metaTags.some((tag) => {
    const httpEquiv = (getAttribute(tag, "http-equiv") || "")
      .trim()
      .toLowerCase();

    const content = (getAttribute(tag, "content") || "").trim();

    return httpEquiv === "refresh" && /(?:^|[;,])\s*url\s*=/i.test(content);
  });
}

// ==========================================
// FIND ALL PUBLIC HTML FILES
// ==========================================

function walk(dir) {
  const entries = fs.readdirSync(dir, {
    withFileTypes: true,
  });

  let files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    const relPath = path.relative(ROOT_DIR, fullPath).split(path.sep).join("/");

    // Ignore hidden files and directories
    if (entry.name.startsWith(".")) continue;

    // Process directories recursively
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name.toLowerCase())) {
        continue;
      }

      files = files.concat(walk(fullPath));
      continue;
    }

    // Include HTML files only
    if (!entry.isFile()) continue;

    if (!entry.name.toLowerCase().endsWith(".html")) {
      continue;
    }

    // Exclude internal templates and error pages
    if (IGNORE_FILES.has(entry.name.toLowerCase())) {
      excludedPages.push({
        file: relPath,
        reason: "Internal or excluded page",
      });

      continue;
    }

    // Read and clean HTML
    const html = cleanHtml(fs.readFileSync(fullPath, "utf8"));

    // Exclude pages marked noindex
    if (isNoIndex(html)) {
      excludedPages.push({
        file: relPath,
        reason: "Marked noindex",
      });

      continue;
    }

    // Exclude HTML redirect pages
    if (isRedirect(html)) {
      excludedPages.push({
        file: relPath,
        reason: "HTML meta refresh redirect",
      });

      continue;
    }

    files.push({
      file: relPath,
      html: html,
    });
  }

  return files;
}

// ==========================================
// GENERATE ACCURATE PAGE URLS
// ==========================================

function toUrl(relFilePath) {
  let urlPath = relFilePath.replace(/\\/g, "/");

  // Homepage
  if (urlPath === "index.html") {
    return `${SITE_URL}/`;
  }

  // Folder index pages
  if (urlPath.endsWith("/index.html")) {
    urlPath = urlPath.slice(0, -"index.html".length);
  }

  // Encode URL characters while preserving folders
  urlPath = urlPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  // Preserve the actual .html extension
  return `${SITE_URL}/${urlPath}`;
}

// ==========================================
// CHECK CANONICAL URLS
// ==========================================

function checkCanonical(page, expectedUrl) {
  const linkTags = page.html.match(/<link\b[^>]*>/gi) || [];

  const canonicals = [];

  for (const tag of linkTags) {
    const rel = (getAttribute(tag, "rel") || "").toLowerCase().split(/\s+/);

    if (!rel.includes("canonical")) continue;

    canonicals.push(getAttribute(tag, "href"));
  }

  // Warn about missing canonical tags.
  // Keep the page in the sitemap.
  if (canonicals.length === 0) {
    canonicalWarnings.push({
      file: page.file,
      current: "Missing canonical tag",
      expected: expectedUrl,
    });

    return true;
  }

  // Warn about multiple canonical tags.
  // Keep the page for manual review.
  if (canonicals.length > 1) {
    canonicalWarnings.push({
      file: page.file,
      current: "Multiple canonical tags",
      expected: expectedUrl,
    });

    return true;
  }

  const canonical = canonicals[0];

  // Warn about empty canonical tags.
  if (!canonical || !canonical.trim()) {
    canonicalWarnings.push({
      file: page.file,
      current: "Empty canonical URL",
      expected: expectedUrl,
    });

    return true;
  }

  let resolvedCanonical;

  try {
    // Support absolute and relative canonical URLs
    const parsed = new URL(canonical.trim(), expectedUrl);

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("Invalid canonical protocol");
    }

    resolvedCanonical = parsed.href;
  } catch {
    canonicalWarnings.push({
      file: page.file,
      current: `Invalid canonical: ${canonical}`,
      expected: expectedUrl,
    });

    return true;
  }

  // Exclude pages canonicalised to another URL
  if (resolvedCanonical !== expectedUrl) {
    canonicalWarnings.push({
      file: page.file,
      current: resolvedCanonical,
      expected: expectedUrl,
    });

    excludedPages.push({
      file: page.file,
      reason: `Canonical points elsewhere: ${resolvedCanonical}`,
    });

    return false;
  }

  return true;
}

// ==========================================
// ESCAPE XML SPECIAL CHARACTERS
// ==========================================

function escapeXml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// ==========================================
// BUILD SITEMAP
// ==========================================

const htmlFiles = walk(ROOT_DIR);

if (htmlFiles.length === 0) {
  throw new Error("No public HTML pages found. Sitemap not overwritten.");
}

const uniqueUrls = new Set();

let includedPages = 0;

for (const page of htmlFiles) {
  const url = toUrl(page.file);

  // Exclude pages pointing to another canonical URL
  if (!checkCanonical(page, url)) {
    continue;
  }

  includedPages++;
  uniqueUrls.add(url);
}

const sortedUrls = Array.from(uniqueUrls).sort();

// Prevent accidental creation of an empty sitemap
if (sortedUrls.length === 0) {
  throw new Error("No eligible URLs found. Sitemap not overwritten.");
}

const urls = sortedUrls.map((url) => {
  return `  <url>
    <loc>${escapeXml(url)}</loc>
  </url>`;
});

// Official XML sitemap namespace
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;

// ==========================================
// WRITE SITEMAP
// ==========================================

fs.writeFileSync(OUTPUT_FILE, sitemap, "utf8");

// ==========================================
// REPORT RESULTS
// ==========================================

console.log("");
console.log("==========================================");
console.log("PANGRAM-WORLD SITEMAP GENERATOR");
console.log("==========================================");
console.log("");

console.log(`Public HTML pages: ${includedPages}`);
console.log(`Unique URLs: ${sortedUrls.length}`);
console.log(`Excluded HTML pages: ${excludedPages.length}`);
console.log(`Duplicate URLs removed: ${includedPages - sortedUrls.length}`);

console.log("");
console.log(`Sitemap saved to: ${OUTPUT_FILE}`);

if (excludedPages.length > 0) {
  console.log("");
  console.log("Excluded HTML pages:");
  console.log("------------------------------------------");

  for (const page of excludedPages) {
    console.log(`  - ${page.file}: ${page.reason}`);
  }
}

if (canonicalWarnings.length > 0) {
  console.log("");
  console.log("WARNING: Canonical URL issues");
  console.log("------------------------------------------");

  for (const warning of canonicalWarnings) {
    console.log(`File: ${warning.file}`);
    console.log(`Current: ${warning.current}`);
    console.log(`Expected: ${warning.expected}`);
    console.log("");
  }

  console.log(`Total canonical warnings: ${canonicalWarnings.length}`);
} else {
  console.log("");
  console.log("Canonical checks: Passed");
}

console.log("");
console.log("Sitemap generation complete.");
console.log("==========================================");
