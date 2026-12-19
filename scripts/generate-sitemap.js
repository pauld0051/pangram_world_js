/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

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
// HTML files that should not appear in the sitemap or search index
const IGNORE_FILES = new Set([
  "404.html",
  "header.html",
  "footer.html",
  "main-template.html",
  "latex_generator_partial.html",
  "DP1_Christmas_Physics_Review_Interactive.html",
  "M10_Christmas_Physics_Review_Interactive.html",
].map(name => name.toLowerCase()));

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

// ==========================================
// ACCURATE LAST MODIFICATION DATES
// ==========================================

const { execFileSync } = require("node:child_process");

function git(args) {
  return execFileSync("git", ["--literal-pathspecs", ...args], {
    cwd: ROOT_DIR,
    encoding: "utf8",
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 16 * 1024 * 1024,
  });
}

// Identify modified and newly created files.

let changed;

try {
  changed = new Set(
    git([
      "status",
      "--porcelain=v1",
      "-z",
      "--untracked-files=all",
      "--no-renames",
    ])
      .split("\0")
      .filter(Boolean)
      .map((entry) => entry.slice(3))
  );
} catch {
  console.warn("Git status unavailable; omitting lastmod dates.");
}

const pagesByUrl = new Map(
  htmlFiles.map((page) => [toUrl(page.file), page])
);

const today = new Date().toISOString().slice(0, 10);

// Determine the last modification of a page
// and its directly linked, page-specific JavaScript.

function pageLastmod(page) {
  if (!page || !changed) return "";

  const files = new Set([page.file]);

  const rawHtml = fs
    .readFileSync(path.join(ROOT_DIR, page.file), "utf8")
    .replace(/<!--[\s\S]*?-->/g, "");

  const scriptTags = rawHtml.match(/<script\b[^>]*>/gi) || [];

  for (const tag of scriptTags) {
    const src = getAttribute(tag, "src");

    if (!src) continue;

    try {
      const url = new URL(src, toUrl(page.file));

      if (url.origin !== SITE_URL) continue;

      const file = decodeURIComponent(url.pathname.slice(1));

      // Include page-specific scripts.
      // Exclude shared libraries and general site scripts.

      const pageScript =
        /^scripts\/(tools|calculators|equations|symbols|alphabet_pages|font_pages|worksheets)\/.+\.js$/i;

      if (
        pageScript.test(file) &&
        fs.existsSync(path.join(ROOT_DIR, file))
      ) {
        files.add(file);
      }
    } catch {
      // Ignore invalid or unsupported script URLs.
    }
  }

  // Include new and modified files that have not
  // yet been committed to Git.

  if ([...files].some((file) => changed.has(file))) {
    return today;
  }

  // Otherwise, obtain the latest relevant Git commit.

  try {
    const value = git([
      "log",
      "-1",
      "--format=%cI",
      "--",
      ...files,
    ]).trim();

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) return "";

    const formatted = date.toISOString().slice(0, 10);

    return formatted <= today ? formatted : "";
  } catch {
    return "";
  }
}

// ==========================================
// GENERATE SITEMAP ENTRIES WITH LASTMOD
// ==========================================

let datedPages = 0;

const urls = sortedUrls.map((url) => {
  const lastmod = pageLastmod(pagesByUrl.get(url));

  if (lastmod) datedPages++;

  return `  <url>
    <loc>${escapeXml(url)}</loc>${
      lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ""
    }
  </url>`;
});

console.log(
  `Last modification dates: ${datedPages}/${sortedUrls.length} pages`
);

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

// ==========================================
// BUILD THE LOCAL SITE SEARCH INDEX
// ==========================================
{
  const aliases = {
    "worksheets.html": "free printable physics science chemistry worksheet generator worksheets answer key answer sheet PDF homework classroom practice revision IB physics",
    "phys_pages/b.3.1_ideal_gas.html": "ideal gas law worksheets PV nRT Boyle Charles Gay-Lussac Avogadro combined gas law pressure particles printable worksheet answers PDF",
    "phys_pages/b.3.2_gas_laws.html": "Boyle Charles Gay-Lussac Avogadro combined gas law two states calculator worksheets answer key",
    "phys_pages/e.3.1_half_life.html": "half life half-life radioactive decay worksheet generator activity exponential decay practice answers PDF",
    "phys_pages/x0_uncertainty.html": "measurement uncertainty propagation absolute fractional percentage uncertainty worksheet experimental data worksheet answers PDF",
    "tools_pages/word_frequency_counter.html":
      "word frequency counter analyser word count repeated phrases repetition checker overused crutch words manuscript novel author writing editing word usage word occurrence non AI private text analysis",
    "tools_pages/character_name_generator.html":
      "fantasy names character names surnames worldbuilding author writer novel nordic names baltic names street names place names fictional cultures",
    "tools_pages/qr_generator.html":
      "qr code qrcode isbn qr wifi link permanent static qr png svg",
    "tools_pages/image_converter.html":
      "jpg jpeg png webp image compression compress photo resize picture convert image file size",
    "tools_pages/password_generator.html":
      "password passphrase random secure password maker memorable words",
    "tools_pages/uuid_generator.html":
      "uuid guid unique identifier random id uuid v4 validator",
    "tools_pages/latex_generator.html":
      "latex equation renderer maths math png transparent equation image powerpoint google slides",
    "tools_pages/classroom_timer.html":
      "countdown count down count up stopwatch clock alarm chime nixie classroom timer",
    "tools_pages/signal_generator.html":
      "beats frequency tone sound wave oscillator sine wave superposition hertz audio signal generator",
    "tools_pages/decibel_meter.html":
      "microphone sound level db dbfs spl decibel noise audio spectrum fft oscilloscope waveform",
    "tools_pages/pangram_generator.html":
      "pangram alphabet sentence quick brown fox all letters",
    "tools_pages/roman_num.html": "roman numeral numbers convert roman digits",
    "tools_pages/circuit_drawer.html":
      "circuit drawer circuit diagram maker electrical schematic series parallel resistors light bulbs lamps cells batteries ammeter voltmeter switches electricity worksheet",
    "tools_pages/radioactive_decay.html":
      "radioactive decay nuclear equation builder generator balancer alpha beta minus plus gamma neutron proton emission electron capture neutrino antineutrino isotope nuclide daughter parent mass atomic number decay chain uranium thorium worksheet practice quiz latex physics E3",
    "symbols_pages/periodic_table.html":
      "periodic table elements isotope nuclide atom ion atomic mass atomic number chemistry carbon oxygen radioisotope",
    "symbols_pages/chemical_equation.html":
      "chemical formula chemical equation balance balancing stoichiometry reaction chemistry",
    "symbols_pages/symbols_powers.html":
      "scientific notation powers exponents superscript subscript micro mu 10ⁿ ×10",
    "symbols_pages/greek_letters.html":
      "alpha beta gamma delta epsilon theta lambda mu pi sigma omega Ω α β γ Δ θ λ µ μ π σ",
    "alphabet_pages/greek_alphabet.html":
      "greek letters alpha beta gamma delta theta lambda pi omega Ω α β γ Δ θ λ π",
    "alphabet_pages/nordic_letters.html":
      "swedish danish norwegian icelandic finnish letters å ä ö æ ø þ ð",
    "font_pages/super_sub_text.html":
      "superscript subscript super sub small raised lowered text exponent",
    "equations/booklet_reference.html":
      "ib physics data booklet formula booklet formula sheet reference equations",
    "equations/B5_current_and_circuits.html":
      "ohm ohms law voltage current resistance electrical circuits power emf",
    "phys_pages/a.1_kinematics.html":
      "suvat kinematics acceleration displacement velocity free fall motion calculator worksheets worksheet generator printable practice PDF answer key two stage motion planetary gravity",
    "phys_pages/a.1.0_average_velocity.html":
      "average speed velocity distance displacement time calculator",
    "phys_pages/a.2.3_hookes_law.html":
      "hooke hookes law spring constant force extension calculator",
    "phys_pages/c.1.3_spring.html":
      "spring mass oscillation simple harmonic motion period frequency calculator",
    "phys_pages/b.5.1_internal_resistance.html":
      "emf internal resistance terminal voltage battery cell calculator",
    "phys_pages/b.5.3_resistors.html":
      "resistor resistors resistance series parallel equivalent combined total missing unknown resistor ohm ohms law current voltage potential difference power electrical circuit calculator",
    "phys_pages/x0_sig_fig.html":
      "significant figures sig figs rounding precision calculator",
    "bookshop.html":
      "fantasy books novels essence wars the seekers wrath an envious god the anvil and the throne the white beast of trie new york recovery days p s davis",
  };

  function searchText(value = '') {
    const entities = {
      amp: '&',
      lt: '<',
      gt: '>',
      quot: '"',
      apos: "'",
      nbsp: ' ',
      ndash: '–',
      mdash: '–',
      times: '×',
      micro: 'µ'
    };

    return value.replace(/<[^>]*>/g, ' ')
      .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, key) => {
        if (key[0] !== '#') {
          return entities[key.toLowerCase()] ?? whole;
        }

        const n = key[1].toLowerCase() === 'x'
          ? parseInt(key.slice(2), 16)
          : Number(key.slice(1));

        return n > 0 && n <= 0x10ffff
          ? String.fromCodePoint(n)
          : whole;

      }).replace(/\s+/g, ' ').trim();
  }

  function searchMeta(html, name) {
    const tag = (html.match(/<meta\b[^>]*>/gi) || []).find(t =>
      (getAttribute(t, 'name') || '').toLowerCase() === name
    );

    return searchText(
      tag ? getAttribute(tag, 'content') || '' : ''
    );
  }

  function searchCategory(file) {
    if (file === 'worksheets.html') return 'Worksheet generators';

    if (file === 'tools_pages/character_name_generator.html' || file === 'tools_pages/word_frequency_counter.html') {
      return 'Author tools';
    }

   if (
     /^tools_pages\/(classroom_timer|decibel_meter|signal_generator|circuit_drawer|radioactive_decay)\.html$/.test(
       file,
     )
   ) {
     return "Classroom tools";
   }

    if (/^tools_pages\//.test(file)) return 'General tools';
    if (/^phys_pages\//.test(file)) return 'Physics calculators';
    if (/^equations\//.test(file)) return 'Physics equations';
    if (/^alphabet_pages\//.test(file)) return 'Alphabets';
    if (/^font_pages\//.test(file)) return 'Fonts and styles';
    if (/^symbols_pages\//.test(file)) return 'Symbols and icons';
    if (file === 'bookshop.html') return 'Books';

    return 'Site pages';
  }

  const accepted = new Set(sortedUrls);
  const entries = new Map();

  for (const page of htmlFiles) {

    const url = toUrl(page.file);

    if (!accepted.has(url)) continue;

    const title = searchText(
      page.html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ''
    )
      .replace(/\s*[|–-]\s*Pangram[ -]World\s*$/i, '')
      .replace(/^Pangram[ -]World\s*[|–-]\s*/i, '')
      .trim();

    const heading = searchText(
      page.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || ''
    );

    entries.set(url, {
      url: new URL(url).pathname,
      title: title || heading || page.file,
      category: searchCategory(page.file),
      description: searchMeta(page.html, 'description'),
      keywords: searchMeta(page.html, 'keywords'),
      aliases: aliases[page.file] || '',
      heading
    });
  }

  const searchFile = path.join(
    ROOT_DIR,
    'data',
    'site_search_index.json'
  );

  fs.mkdirSync(
    path.dirname(searchFile),
    { recursive: true }
  );

  fs.writeFileSync(
    searchFile,
    JSON.stringify([...entries.values()]),
    'utf8'
  );

  console.log(
    `Search index: ${entries.size} pages → ${searchFile}`
  );
}