/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  // Each entry contains the actual copyable character or text,
  // its name, and (where appropriate) a separate LaTeX form.
  // Unicode code points are derived from the character itself.

  const groups = {
    "classical-planets-container": [
      ["☉", "Sun"],
      ["☾", "Moon"],
      ["☿", "Mercury"],
      ["♀", "Venus"],
      ["♁", "Earth"],
      ["♂", "Mars"],
      ["♃", "Jupiter"],
      ["♄", "Saturn"],
      ["♅", "Uranus"],
      ["♆", "Neptune"],
      ["⊕", "Earth (alternative)"],
      ["⛢", "Uranus (alternative)"],
      ["⯉", "Neptune (alternative)"],
      ["☀", "Sun with rays"],
      ["☼", "White Sun with rays"],
    ],

    "dwarf-planets-asteroids-container": [
      ["⚳", "Ceres"],
      ["♇", "Pluto"],
      ["🝻", "Haumea"],
      ["🝼", "Makemake"],
      ["⯰", "Eris"],
      ["⯱", "Eris (alternative)"],
      ["⯓", "Pluto (form 2)"],
      ["⯔", "Pluto (form 3)"],
      ["⯕", "Pluto (form 4)"],
      ["⯖", "Pluto (form 5)"],
      ["⚴", "Pallas"],
      ["⚵", "Juno"],
      ["⚶", "Vesta"],
      ["🝷", "Vesta (alternative)"],
      ["⯙", "Astraea"],
      ["🝸", "Astraea (alternative)"],
      ["⯚", "Hygiea"],
      ["🝹", "Hygiea (alternative)"],
      ["🝺", "Parthenope (historical)"],
      ["⚷", "Chiron"],
      ["⯛", "Pholus"],
      ["⯜", "Nessus"],
      ["⯲", "Sedna"],
      ["🝽", "Gonggong"],
      ["🝾", "Quaoar"],
      ["🝿", "Orcus"],
    ],

    "lunar-phases-container": [
      ["🌑", "New Moon"],
      ["🌒", "Waxing Crescent"],
      ["🌓", "First Quarter Moon"],
      ["🌔", "Waxing Gibbous"],
      ["🌕", "Full Moon"],
      ["🌖", "Waning Gibbous"],
      ["🌗", "Last Quarter Moon"],
      ["🌘", "Waning Crescent"],
      ["☽", "First Quarter Moon (traditional)"],
      ["☾", "Last Quarter Moon (traditional)"],
      ["●", "New Moon (monochrome)"],
      ["◐", "First Quarter (monochrome)"],
      ["○", "Full Moon (monochrome)"],
      ["◑", "Last Quarter (monochrome)"],
      ["⚪", "Medium White Circle"],
      ["⚫", "Medium Black Circle"],
    ],

    "astronomical-phenomena-container": [
      ["☄", "Comet"],
      ["☊", "Ascending Node"],
      ["☋", "Descending Node"],
      ["☌", "Conjunction"],
      ["☍", "Opposition"],
      ["🝵", "Occultation"],
      ["🝶", "Lunar Eclipse"],
      ["★", "Black Star"],
      ["☆", "White Star"],
    ],

    // The text forms are convenient plain-text approximations.
    // The LaTeX forms use mathematical subscripts where appropriate.

    "astronomical-notation-container": [
      ["M☉", "Solar mass", "M_{\\odot}"],
      ["R☉", "Solar radius", "R_{\\odot}"],
      ["L☉", "Solar luminosity", "L_{\\odot}"],
      ["M⊕", "Earth mass", "M_{\\oplus}"],
      ["R⊕", "Earth radius", "R_{\\oplus}"],
      ["M♃", "Jupiter mass", "M_{\\mathrm{J}}"],
      ["R♃", "Jupiter radius", "R_{\\mathrm{J}}"],
      ["au", "Astronomical unit", "\\mathrm{au}"],
      ["ly", "Light-year", "\\mathrm{ly}"],
      ["pc", "Parsec", "\\mathrm{pc}"],
      ["kpc", "Kiloparsec", "\\mathrm{kpc}"],
      ["Mpc", "Megaparsec", "\\mathrm{Mpc}"],
      ["°", "Degree", "{}^{\\circ}"],
      ["′", "Arcminute", "{}^{\\prime}"],
      ["″", "Arcsecond", "{}^{\\prime\\prime}"],
      ["α", "Right ascension", "\\alpha"],
      ["δ", "Declination", "\\delta"],
      ["π", "Parallax", "\\pi"],
      ["ϖ", "Parallax (alternative)", "\\varpi"],
      ["z", "Redshift", "z"],
      ["λ", "Wavelength", "\\lambda"],
      ["Ω", "Longitude of ascending node", "\\Omega"],
      ["ω", "Argument of periapsis", "\\omega"],
      ["ε", "Obliquity", "\\varepsilon"],
      ["i", "Orbital inclination", "i"],
      ["e", "Orbital eccentricity", "e"],
      ["a", "Semi-major axis", "a"],
      ["P", "Orbital period", "P"],
      ["T_eff", "Effective temperature", "T_{\\mathrm{eff}}"],
    ],

    "space-emoji-container": [
      ["🌍", "Earth (Europe and Africa)"],
      ["🌎", "Earth (Americas)"],
      ["🌏", "Earth (Asia and Australia)"],
      ["🪐", "Ringed Planet"],
      ["🌙", "Crescent Moon"],
      ["🌞", "Sun with Face"],
      ["🌌", "Milky Way"],
      ["⭐", "Star"],
      ["🌟", "Glowing Star"],
      ["🌠", "Shooting Star / Meteor"],
      ["☄️", "Comet (emoji)"],
      ["🔭", "Telescope"],
      ["🛰️", "Satellite"],
      ["🚀", "Rocket"],
      ["🧑‍🚀", "Astronaut"],
      ["👨‍🚀", "Man Astronaut"],
      ["👩‍🚀", "Woman Astronaut"],
    ],

    // These are retained for historical and symbolic use.
    // They are not additional physical planets.

    "historical-symbols-container": [
      ["⚸", "Black Moon Lilith"],
      ["⯞", "True Black Moon Lilith"],
      ["⯝", "White Moon Selena"],
      ["🝴", "Lot of Fortune"],
    ],
  };

  const status = $("astro-status");
  const manual = $("astro-manual");
  const manualValue = $("astro-manual-value");
  const search = $("astro-search");
  const count = $("astro-count");

  const entries = [];
  const panels = [];
  const timers = new WeakMap();

  let copyRequest = 0;

  // ========================================
  // UNICODE CODE POINTS
  // ========================================

  function codePoints(value) {
    return Array.from(
      value,
      (char) =>
        "U+" + char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"),
    ).join(" ");
  }

  // ========================================
  // CLIPBOARD FALLBACK
  // ========================================

  function legacyCopy(value) {
    const field = document.createElement("textarea");

    field.value = value;
    field.setAttribute("readonly", "");

    field.style.position = "fixed";
    field.style.opacity = "0";
    field.style.left = "0";
    field.style.top = "0";

    const focused = document.activeElement;

    document.body.appendChild(field);

    field.focus();
    field.select();

    let success = false;

    try {
      success = document.execCommand("copy");
    } catch {
      success = false;
    } finally {
      field.remove();

      focused?.focus({ preventScroll: true });
    }

    return success;
  }

  // ========================================
  // COPY SYMBOL OR LATEX
  // ========================================

  async function copy(value, name, button, feedback, original) {
    const request = ++copyRequest;

    let success = false;

    try {
      if (!navigator.clipboard?.writeText) {
        throw Error();
      }

      await navigator.clipboard.writeText(value);

      success = true;
    } catch {
      // Live Server and older browsers can use this fallback.

      if (request !== copyRequest) return;

      success = legacyCopy(value);
    }

    if (request !== copyRequest) return;

    clearTimeout(timers.get(button));

    if (success) {
      manual.hidden = true;

      status.textContent = `Copied: ${name}`;

      feedback.textContent = "Copied!";

      button.classList.add("astro-copied");
    } else {
      status.textContent =
        "Clipboard unavailable. Copy the selected text manually.";

      manual.hidden = false;

      manualValue.value = value;

      manualValue.focus();
      manualValue.select();

      feedback.textContent = "Copy manually";
    }

    timers.set(
      button,
      setTimeout(() => {
        feedback.textContent = original;

        button.classList.remove("astro-copied");
      }, 1400),
    );
  }

  // ========================================
  // CREATE SYMBOL BUTTONS
  // ========================================

  function createKeys(containerId, symbols) {
    const container = $(containerId);

    const panel = container.closest("[data-astro-panel]");

    const items = [];

    for (const [value, name, latex] of symbols) {
      const tile = document.createElement("div");

      tile.className = "astro-tile";

      const button = document.createElement("button");

      button.type = "button";

      button.className = "alphabet-key astro-key";

      const points = codePoints(value);

      button.title = `${name} (${points})`;

      button.setAttribute("aria-label", `Copy ${name}: ${value}`);

      const letter = document.createElement("span");

      letter.className = "letter";

      if (value === "T_eff") {
        letter.innerHTML = "T<sub>eff</sub>";
      } else {
        letter.textContent = value;
      }

      letter.setAttribute("aria-hidden", "true");

      const caption = document.createElement("span");

      caption.className = "name";

      caption.textContent = name;

      button.append(letter, caption);

      button.addEventListener("click", () =>
        copy(value, name, button, caption, name),
      );

      tile.append(button);

      // Add a separate LaTeX button when available.

      if (latex) {
        tile.classList.add("astro-notation");

        const latexButton = document.createElement("button");

        latexButton.type = "button";

        latexButton.className = "btn btn-sm btn-outline-secondary astro-latex";

        latexButton.textContent = "Copy LaTeX";

        latexButton.title = latex;

        latexButton.setAttribute("aria-label", `Copy LaTeX for ${name}`);

        latexButton.addEventListener("click", () =>
          copy(
            latex,
            `${name} (LaTeX)`,
            latexButton,
            latexButton,
            "Copy LaTeX",
          ),
        );

        tile.append(latexButton);
      }

      const entry = {
        tile,

        searchable: [name, value, points, latex || ""].join(" ").toLowerCase(),
      };

      items.push(entry);

      entries.push(entry);

      container.append(tile);
    }

    panels.push({ panel, items });
  }

  // ========================================
  // SYMBOL SEARCH
  // ========================================

  function filter() {
    const terms = search.value
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    let shown = 0;

    for (const { panel, items } of panels) {
      let matches = 0;

      for (const item of items) {
        const visible = terms.every((term) => item.searchable.includes(term));

        item.tile.hidden = !visible;

        if (visible) matches++;
      }

      panel.hidden = matches === 0;

      shown += matches;
    }

    for (const row of new Set(panels.map((p) => p.panel.parentElement))) {
      row.hidden = !row.querySelector("[data-astro-panel]:not([hidden])");
    }

    count.textContent = `${shown} of ${entries.length} symbols and notations`;

    $("astro-no-results").hidden = shown !== 0;
  }

  // ========================================
  // INITIALISE ALL SYMBOL PANELS
  // ========================================

  for (const [containerId, symbols] of Object.entries(groups)) {
    createKeys(containerId, symbols);
  }

  search.addEventListener("input", filter);

  $("astro-clear").addEventListener("click", () => {
    search.value = "";

    filter();

    search.focus();
  });

  filter();
});
