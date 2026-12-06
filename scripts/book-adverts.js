(() => {
  "use strict";

  // ========================================
  // PANGRAM-WORLD BOOK ADVERTISING
  // ========================================

  const enabled = true;

  const pathname = location.pathname;
  const page = pathname.split("/").pop();

  // ========================================
  // PAGE FAMILY DETECTION
  // ========================================

  const isFontPage = /^\/font_pages\/[^/]+\.html$/i.test(pathname);

  const isSymbolPage = /^\/symbols_pages\/[^/]+\.html$/i.test(pathname);

  const isAlphabetPage = /^\/alphabet_pages\/[^/]+\.html$/i.test(pathname);

  const isEquationPage = /^\/equations\/[^/]+\.html$/i.test(pathname);

  const isCalculatorPage = /^\/phys_pages\/[^/]+\.html$/i.test(pathname);

  const isToolPage = /^\/tools_pages\/[^/]+\.html$/i.test(pathname);

  const enabledPages = [
    "fonts_and_styles.html",
    "symbols.html",
    "tools.html",
    "alphabets.html",
    "physics_equations.html",
    "physics_calculators.html",
  ];

  if (!enabled) return;

  if (
    !enabledPages.includes(page) &&
    !isFontPage &&
    !isSymbolPage &&
    !isAlphabetPage &&
    !isEquationPage &&
    !isCalculatorPage &&
    !isToolPage
  )
    return;

  // ========================================
  // BOOK CATALOGUE
  // ========================================

  const books = [
    {
      title: "The Seeker's Wrath",
      cover: "/images/books/tsw.webp",
      url: "https://books2read.com/theSeekersWrath",
      line: "A fractured North, political conspiracies and a war he never intended to fight.",
      colour: "#124C63",
      weight: 40,
    },
    {
      title: "An Envious God",
      cover: "/images/books/aeg.webp",
      url: "https://books2read.com/AnEnviousGod",
      line: "An unlikely alliance. A threat that could unravel their world.",
      colour: "#512438",
      weight: 40,
    },
    {
      title: "The Anvil and the Throne",
      cover: "/images/books/taatt.webp",
      url: "https://books2read.com/u/4XqZg1",
      line: "Eighty years of peace give way to war. Loyalties fracture.",
      colour: "#363D49",
      weight: 15,
    },
    {
      title: "The White Beast of Trie",
      cover: "/images/books/wbot2.webp",
      url: "https://a.co/d/01EvO1Qo",
      line: "Mysterious deaths at a mountain monastery. A standalone dark fantasy tale.",
      colour: "#624628",
      weight: 5,
    },
  ];

  // ========================================
  // WEIGHTED RANDOM SELECTION
  // ========================================

  function chooseBook(excludedBook = null) {
    const availableBooks = books.filter((book) => book !== excludedBook);

    const totalWeight = availableBooks.reduce(
      (sum, book) => sum + book.weight,
      0,
    );

    let roll = Math.random() * totalWeight;

    for (const book of availableBooks) {
      roll -= book.weight;
      if (roll < 0) return book;
    }

    return availableBooks[availableBooks.length - 1];
  }

  // ========================================
  // CREATE ADVERTISEMENT
  // ========================================

  function createAdvert(book) {
    const slot = document.createElement("aside");

    slot.className = "col-12 pw-book-ad-slot";
    slot.setAttribute("aria-label", "Book promotion");

    slot.innerHTML = `
            <a class="pw-book-ad"
               href="${book.url}"
               target="_blank"
               rel="noopener noreferrer"
               aria-label="Explore ${book.title} (opens in a new tab)"
               style="--pw-ad-bg: ${book.colour}">

                <img class="pw-book-ad-cover"
                     src="${book.cover}"
                     alt=""
                     width="64"
                     height="96"
                     loading="lazy"
                     decoding="async">

                <span class="pw-book-ad-copy">

                    <span class="pw-book-ad-label">
                        From the creator of Pangram-World
                    </span>

                    <span class="pw-book-ad-title">
                        ${book.title}
                    </span>

                    <span class="pw-book-ad-description">
                        ${book.line}
                    </span>

                </span>

                <span class="pw-book-ad-cta">
                    Explore the book ↗
                </span>

            </a>
        `;

    return slot;
  }

  // ========================================
  // STANDARD ADVERT INSERTION
  // ========================================

  function insertAdvert(anchor, position = "after") {
    if (!anchor) return;

    if (document.querySelector(".pw-book-ad-slot")) return;

    const advert = createAdvert(chooseBook());

    advert.classList.add("my-4");

    if (position === "before") {
      anchor.before(advert);
    } else {
      anchor.after(advert);
    }
  }

  // ========================================
  // CATEGORY LANDING PAGE GRID PLACEMENT
  // ========================================

  function placeGridAdverts(mode) {
    const grid = document.querySelector("main .about-section-card .row.g-3");

    if (!grid) return;

    const cards = Array.from(grid.children).filter((child) =>
      child.querySelector(".quick-start-card"),
    );

    if (!cards.length) return;

    const firstBook = chooseBook();
    const firstAdvert = createAdvert(firstBook);

    const secondAdvert =
      mode === "alphabets" ? createAdvert(chooseBook(firstBook)) : null;

    const xl = matchMedia("(min-width: 1200px)");
    const lg = matchMedia("(min-width: 992px)");
    const sm = matchMedia("(min-width: 576px)");

    function insertAfterCard(slot, position) {
      const index = Math.min(position, cards.length) - 1;

      const anchor = cards[index];

      if (anchor && anchor.nextElementSibling !== slot) {
        anchor.after(slot);
      }
    }

    function positionAdverts() {
      const columns = xl.matches ? 4 : lg.matches ? 3 : sm.matches ? 2 : 1;

      if (mode === "tools") {
        insertAfterCard(firstAdvert, cards.length);
      } else if (mode === "alphabets") {
        const firstPosition = columns === 1 ? 6 : columns * 3;

        const secondPosition = Math.ceil(32 / columns) * columns;

        insertAfterCard(firstAdvert, firstPosition);
        insertAfterCard(secondAdvert, secondPosition);
      } else {
        const position = columns === 1 ? 3 : columns * 2;

        insertAfterCard(firstAdvert, position);
      }
    }

    positionAdverts();

    [xl, lg, sm].forEach((query) =>
      query.addEventListener("change", positionAdverts),
    );
  }

  // ========================================
  // PHYSICS LANDING PAGE PLACEMENT
  // ========================================

  function placeSectionAdvert(headingText) {
    const sections = Array.from(
      document.querySelectorAll("main .about-section-card"),
    );

    const target = sections.find((section) => {
      const heading = section.querySelector("h2");

      return heading && heading.textContent.trim() === headingText;
    });

    if (!target) return;

    const advert = createAdvert(chooseBook());

    advert.classList.add("mb-4");

    target.after(advert);
  }

  // ========================================
  // FONT AND TEXT GENERATORS
  // ========================================

  function placeFontAdvert() {
    const container = document.querySelector(
      "main .outer-container > .container",
    );

    if (!container) return;

    const outputRows = Array.from(container.children).filter(
      (row) =>
        row.classList.contains("row") && row.querySelector(".output-box"),
    );

    if (!outputRows.length) return;

    insertAdvert(outputRows[outputRows.length - 1]);
  }

  // ========================================
  // SYMBOLS, EMOJIS AND ALPHABETS
  // ========================================

  function placeCharacterAdvert() {
    // The Fraction Generator uses text output boxes.

    if (page === "fraction_gen.html") {
      placeFontAdvert();
      return;
    }

    const container = document.querySelector(
      "main .outer-container > .container",
    );

    if (!container) return;

    const characterRows = Array.from(container.children).filter(
      (row) =>
        row.classList.contains("row") && row.querySelector(".alphabet-card"),
    );

    if (!characterRows.length) return;

    // Never interrupt the character collection.

    insertAdvert(characterRows[characterRows.length - 1]);
  }

  // ========================================
  // PHYSICS EQUATIONS AND REFERENCES
  // ========================================

  function placeEquationAdvert() {
    const shell = document.querySelector("main .constants-page-shell");

    if (!shell) return;

    // Standard equation pages:
    // between the equation cards and LaTeX generator.

    const latexGenerator = shell.querySelector(".latex-inline-card");

    if (latexGenerator) {
      insertAdvert(latexGenerator, "before");
      return;
    }

    // Constants, booklet references and electrical symbols:
    // before the final explanatory section.

    const explanation = shell.querySelector(".seo-card");

    if (explanation) {
      insertAdvert(explanation, "before");
      return;
    }

    // Graph shapes and linearisation:
    // before the final tips section.

    if (page === "graph_shapes_and_linearisation.html") {
      const sections = Array.from(shell.children).filter(
        (element) => element.tagName === "SECTION",
      );

      if (sections.length) {
        insertAdvert(sections[sections.length - 1], "before");
      }
    }
  }

  // ========================================
  // PHYSICS CALCULATORS
  // ========================================

  function placeCalculatorAdvert() {
    // Modern calculator layouts.

    const modernCalculator = document.querySelector(
      "main .calculator-page-shell > .calculator-layout, " +
        "main .calculator-page-shell > section.row",
    );

    if (modernCalculator) {
      insertAdvert(modernCalculator);
      return;
    }

    // Older calculator layouts.

    const legacyContainer = document.querySelector(
      "main .outer-container > .container",
    );

    if (!legacyContainer) return;

    const calculatorRows = Array.from(legacyContainer.children).filter(
      (row) =>
        row.classList.contains("row") &&
        row.querySelector("input, select, textarea"),
    );

    if (!calculatorRows.length) return;

    insertAdvert(calculatorRows[calculatorRows.length - 1]);
  }

  // ========================================
  // STANDALONE TOOLS
  // ========================================

  function placeToolAdvert() {
    // LaTeX Renderer, Pangram Generator
    // and Roman Numeral Converter.

    const tool = document.querySelector(
      "main .outer-container > .container > .row.align-items-stretch",
    );

    if (tool) {
      insertAdvert(tool);
    }
  }

  // ========================================
  // PAGE-SPECIFIC ROUTING
  // ========================================

  function initialiseAdverts() {
    // Prevent duplicate advertising.

    if (document.querySelector(".pw-book-ad-slot")) return;

    // Explicit placement for custom page layouts.

    const customAnchor = document.querySelector("[data-book-ad-after]");

    if (customAnchor) {
      insertAdvert(customAnchor);
      return;
    }

    if (isFontPage) {
      placeFontAdvert();
      return;
    }

    if (isSymbolPage || isAlphabetPage) {
      placeCharacterAdvert();
      return;
    }

    if (isEquationPage) {
      placeEquationAdvert();
      return;
    }

    if (isCalculatorPage) {
      placeCalculatorAdvert();
      return;
    }

    if (isToolPage) {
      placeToolAdvert();
      return;
    }

    // Category landing pages.

    switch (page) {
      case "fonts_and_styles.html":
        placeGridAdverts("standard");
        break;

      case "symbols.html":
        placeGridAdverts("standard");
        break;

      case "tools.html":
        placeGridAdverts("tools");
        break;

      case "alphabets.html":
        placeGridAdverts("alphabets");
        break;

      case "physics_equations.html":
        placeSectionAdvert("A. Space, time and motion");
        break;

      case "physics_calculators.html":
        placeSectionAdvert("A. Space, time and motion: Forces and momentum");
        break;
    }
  }

  // ========================================
  // INITIALISE
  // ========================================

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialiseAdverts, {
      once: true,
    });
  } else {
    initialiseAdverts();
  }
})();
