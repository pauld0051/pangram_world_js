/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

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
    "worksheets.html",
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
  // BOOK CATALOGUE AND REVIEW VARIANTS
  //
  // Weight determines book selection.
  // Reviews are selected independently
  // after the book has been chosen.
  //
  // Reviewer names are retained in comments
  // for reference, but are not displayed.
  // ========================================

  const books = [
    // ====================================
    // THE SEEKER'S WRATH
    // ====================================

    {
      title: "The Seeker's Wrath",
      cover: "/images/books/tsw.webp",
      url: "https://books2read.com/theSeekersWrath",
      line: "A fractured North, political conspiracies and a war he never intended to fight.",
      colour: "#124C63",
      weight: 40,

      reviews: [
        // Katrina Zarubinski
        // Goodreads: 5 stars
        // Written review: 4.75 stars
        {
          quote: "An ambitious and intricately crafted epic fantasy.",
          writtenRating: 4.75,
        },

        // Johanna Carlucci
        {
          quote:
            "The writing is so descriptive and detailed that I was easily immersed in the world.",
          arc: true,
        },

        // Kadie Higginson
        {
          quote:
            "There are plenty of battles, secrets, betrayal, magic, and unexpected twists to keep you turning the pages.",
          arc: true,
        },

        // Mark Smith
        {
          quote:
            "A gripping book, a true fantasy adventure, with fast pace, excellent character development and plenty of excitement.",
        },

        // Michaela Ruff
        {
          quote: "The author captivates you from page one.",
        },

        // Ginderella Reads
        {
          quote:
            "The level of detail in creating this incredible world is just breathtaking.",
        },

        // Hannah
        {
          quote: "A dark, well-written story that stays with you.",
        },

        // Nigel Code
        {
          quote: "A thoroughly enjoyable read, superbly written.",
        },
      ],
    },

    // ====================================
    // AN ENVIOUS GOD
    // ====================================

    {
      title: "An Envious God",
      cover: "/images/books/aeg.webp",
      url: "https://books2read.com/AnEnviousGod",
      line: "An unlikely alliance. A threat that could unravel their world.",
      colour: "#512438",
      weight: 40,

      reviews: [
        // Kadie Higginson
        {
          quote:
            "From the very beginning, I was drawn into this unique world and the adventures waiting around every corner.",
          arc: true,
        },

        // Patti Vaz
        {
          quote:
            "The writing is beautiful, and you can taste the forest air and hear the world's sounds!",
        },

        // Lukas Edwards
        {
          quote:
            "With epic war scenes that rival George R. R. Martin, nobody is safe.",
        },

        // Brittany T
        {
          quote: "The worldbuilding and character growth are magnificent.",
        },

        // Michaela Ruff
        {
          quote:
            "The author's writing style is fluid, making the book a breeze to read.",
        },

        // Stefanie Verhelst
        {
          quote: "I would give this book a 6/5 if I could!",
        },

        // Finn Sparks
        {
          quote: "Epic fantasy at its best.",
        },
      ],
    },

    // ====================================
    // THE ANVIL AND THE THRONE
    // ====================================

    {
      title: "The Anvil and the Throne",
      cover: "/images/books/taatt.webp",
      url: "https://books2read.com/u/4XqZg1",
      line: "Eighty years of peace give way to war. Loyalties fracture.",
      colour: "#363D49",
      weight: 15,

      reviews: [
        // Kadie Higginson
        {
          quote:
            "This story just keeps getting better the further you get into it!",
          arc: true,
        },

        // Kadie Higginson
        {
          quote:
            "It is a true page-turner that constantly had me asking how, why, and what is going to happen next?",
          arc: true,
        },

        // Symon Cope
        {
          quote: "A dream I don't want to forget.",
        },

        // Symon Cope
        {
          quote:
            "It builds and sustains an unbearable pressure of a world seeming to write itself, escaping from the author until it becomes real.",
        },

        // Ashly D.
        {
          quote:
            "Most importantly, I still really enjoy the steel edge to Davis's writing.",
          arc: true,
        },

        // Ashly D.
        {
          quote:
            "I loved to be back in Teloshka; the story keeps getting better and better.",
          arc: true,
        },

        // The Book Siren
        {
          quote:
            "If you could add intensity on top of intensity, this would be it.",
        },

        // The Book Siren
        {
          quote: "The worldbuilding, as always, was phenomenal.",
        },
      ],
    },

    // ====================================
    // THE WHITE BEAST OF TRIE
    // ====================================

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
  // STEP ONE: WEIGHTED BOOK SELECTION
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
  // STEP TWO: RANDOM REVIEW SELECTION
  //
  // Adding reviews never changes a book's
  // overall advertising probability.
  // ========================================

  function chooseReview(book) {
    if (!Array.isArray(book.reviews) || !book.reviews.length) {
      return null;
    }

    const index = Math.floor(Math.random() * book.reviews.length);

    return book.reviews[index];
  }

  // ========================================
  // STEP THREE: CREATE ADVERTISEMENT
  // ========================================

  function createAdvert(book) {
    const review = chooseReview(book);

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

                    ${
                      review
                        ? ""
                        : `
                        <span class="pw-book-ad-label">
                            From the creator of Pangram-World
                        </span>
                        `
                    }

                    <span class="pw-book-ad-title">
                        ${book.title}
                    </span>

                    <span class="pw-book-ad-description">
                    </span>

                    ${
                      review
                        ? `

                        <span class="pw-book-ad-rating-row"
                              style="
                                  display: flex;
                                  align-items: center;
                                  flex-wrap: wrap;
                                  gap: 8px;
                                  margin-top: 3px;
                              ">

                            <span class="pw-book-ad-rating"
                                  role="img"
                                  aria-label="Goodreads rating: 5 out of 5 stars"
                                  style="
                                      display: inline-block;
                                      color: #FFD700;
                                      font-size: 1.15rem;
                                      letter-spacing: 2px;
                                      line-height: 1.3;
                                      white-space: nowrap;
                                  ">
                                ★★★★★
                            </span>

                            <span class="pw-book-ad-review-source"
                                  style="
                                      font-size: 0.7rem;
                                      opacity: 0.85;
                                  ">
                            </span>

                        </span>

                        `
                        : ""
                    }

                </span>

                <span class="pw-book-ad-cta">
                    Explore the book ↗
                </span>

            </a>
        `;

    const description = slot.querySelector(".pw-book-ad-description");

    // ====================================
    // REVIEW-BASED ADVERT
    // ====================================

    if (review) {
      description.textContent = `“${review.quote}”`;

      description.style.fontStyle = "italic";

      const source = slot.querySelector(".pw-book-ad-review-source");

      source.textContent = review.arc
        ? "Goodreads · ARC review"
        : "Goodreads review";

      const rating = slot.querySelector(".pw-book-ad-rating");

      let ratingDescription = "Goodreads rating: 5 out of 5 stars.";

      // Retain written fractional ratings
      // where the reviewer supplied one.

      if (review.writtenRating !== undefined) {
        ratingDescription += ` Written review: ${review.writtenRating} out of 5.`;
      }

      rating.title = ratingDescription;

      rating.setAttribute("aria-label", ratingDescription);

      slot
        .querySelector("a")
        .setAttribute(
          "aria-label",
          `Explore ${book.title}. ` +
            `${review.quote} ` +
            `${ratingDescription} ` +
            `${review.arc ? "Advance reader copy review. " : ""}` +
            `Opens in a new tab.`,
        );
    } else {
      // Original promotional advert.
      // Used by The White Beast of Trie.

      description.textContent = book.line;
    }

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

    // Alphabets displays two different books.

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
    // The Fraction Generator uses text
    // output boxes.

    if (page === "fraction_gen.html") {
      placeFontAdvert();

      return;
    }

    const container = document.querySelector(
      "main .outer-container > .container",
    );

    if (!container) return;

    const content = container.querySelector("#astronomy-content") || container;

    const characterRows = Array.from(content.children).filter(
      (row) =>
        row.classList.contains("row") &&
        row.querySelector(".alphabet-card"),
    );

    if (!characterRows.length) return;

    const lastRow = characterRows[characterRows.length - 1];

    let earlyAnchor = null;

    // ====================================
    // EXISTING CUSTOM ADVERT POSITIONS
    // ====================================

    switch (page) {
      case "arrows_and_pointers.html":
      case "astronomical_symbols.html":
        if (characterRows.length > 1) {
          earlyAnchor = characterRows[0];
        }

        break;

      case "alchemy_letters.html":
        earlyAnchor = document
          .getElementById("planetary-metals-container")
          ?.closest("[data-alchemy-panel]");

        break;

      case "mathematics_symbols.html": {
        // Separate the first pair of cards to allow
        // a full-width advertisement between categories.

        const firstRow = characterRows[0];

        const left = document
          .getElementById("common-units-container")
          ?.closest(".alphabet-card");

        const right = document
          .getElementById("common-fractions-container")
          ?.closest(".alphabet-card");

        if (
          left?.parentElement?.parentElement === firstRow &&
          right?.parentElement?.parentElement === firstRow &&
          left.parentElement !== right.parentElement
        ) {
          const topRow = firstRow.cloneNode(false);

          topRow.removeAttribute("id");

          for (const card of [left, right]) {
            const column = card.parentElement.cloneNode(false);

            column.removeAttribute("id");

            column.append(card);

            topRow.append(column);
          }

          firstRow.before(topRow);

          earlyAnchor = topRow;
        }

        break;
      }
    }

    // ====================================
    // REUSABLE EARLY ADVERT MARKER
    //
    // Chemistry, Borders and future expanded
    // symbol pages can designate their own
    // early advert position using:
    //
    // data-book-ad-early
    //
    // No additional filename is required.
    // ====================================

    if (!earlyAnchor) {
      earlyAnchor =
        characterRows.find((row) => row.hasAttribute("data-book-ad-early")) ||
        null;
    }

    // ====================================
    // SELECT BOOKS
    // ====================================

    const firstBook = chooseBook();

    // Insert the earlier advertisement.

    if (earlyAnchor) {
      const advert = createAdvert(firstBook);

      advert.classList.add("my-4");

      earlyAnchor.after(advert);
    }

    // Insert the bottom advertisement.
    // Avoid promoting the same book twice.

    const bottomAdvert = createAdvert(
      earlyAnchor ? chooseBook(firstBook) : firstBook,
    );

    bottomAdvert.classList.add("my-4");

    lastRow.after(bottomAdvert);
  }

  // ========================================
  // PHYSICS EQUATIONS AND REFERENCES
  // ========================================

  function placeEquationAdvert() {
    const shell = document.querySelector("main .constants-page-shell");

    if (!shell) return;

    // Standard equation pages:
    // between equations and LaTeX generator.

    const latexGenerator = shell.querySelector(".latex-inline-card");

    if (latexGenerator) {
      insertAdvert(latexGenerator, "before");

      return;
    }

    // Constants, booklet references and
    // electrical symbols.

    const explanation = shell.querySelector(".seo-card");

    if (explanation) {
      insertAdvert(explanation, "before");

      return;
    }

    // Graph shapes and linearisation.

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

    // Explicit placement for custom layouts.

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

    // ====================================
    // CATEGORY LANDING PAGES
    // ====================================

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
