(() => {
  "use strict";

  // ========================================
  // PANGRAM-WORLD BOOK ADVERTISING
  // ========================================

  const enabled = true;

  const page = location.pathname.split("/").pop();

  const isFontPage = /^\/font_pages\/[^/]+\.html$/i.test(location.pathname);

  const isSymbolPage = /^\/symbols_pages\/[^/]+\.html$/i.test(
    location.pathname,
  );

  const enabledPages = [
    "fonts_and_styles.html",
    "symbols.html",
    "tools.html",
    "alphabets.html",
    "physics_equations.html",
    "physics_calculators.html",
  ];

  if (!enabled) return;

  if (!enabledPages.includes(page) && !isFontPage && !isSymbolPage) return;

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
  // RESPONSIVE GRID PLACEMENT
  // CATEGORY LANDING PAGES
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
  // SECTION-BASED PLACEMENT
  // PHYSICS LANDING PAGES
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
  // FONT AND TEXT GENERATOR ADVERTS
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

    const lastOutputRow = outputRows[outputRows.length - 1];

    const advert = createAdvert(chooseBook());

    advert.classList.add("my-4");

    lastOutputRow.after(advert);
  }

  // ========================================
  // SYMBOL AND EMOJI PAGE ADVERTS
  // ========================================

  function placeSymbolAdvert() {
    // The Fraction Generator uses output boxes
    // rather than symbol collection cards.

    if (page === "fraction_gen.html") {
      placeFontAdvert();
      return;
    }

    const container = document.querySelector(
      "main .outer-container > .container",
    );

    if (!container) return;

    // Identify rows containing symbol or emoji cards.

    const symbolRows = Array.from(container.children).filter(
      (row) =>
        row.classList.contains("row") && row.querySelector(".alphabet-card"),
    );

    if (!symbolRows.length) return;

    // Place the advert after the final collection,
    // before the explanatory instructions.

    const lastSymbolRow = symbolRows[symbolRows.length - 1];

    const advert = createAdvert(chooseBook());

    advert.classList.add("my-4");

    lastSymbolRow.after(advert);
  }

  // ========================================
  // PAGE-SPECIFIC RULES
  // ========================================

  function initialiseAdverts() {
    // Prevent duplicate advertising.

    if (document.querySelector(".pw-book-ad-slot")) return;

    // Individual font and text generators.

    if (isFontPage) {
      placeFontAdvert();
      return;
    }

    // Individual symbols and emoji pages.

    if (isSymbolPage) {
      placeSymbolAdvert();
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
