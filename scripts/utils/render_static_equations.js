/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
// Render static LaTeX equation references after the local KaTeX library is ready.
// Dynamic calculator and worked-solution equations retain their own renderers.
(function () {
    "use strict";

    function renderStaticEquations() {
        if (!window.katex || typeof window.katex.render !== "function") return false;
        for (const element of document.querySelectorAll("[data-equation]")) {
            if (element.dataset.equationRendered === "true") continue;
            const fallback = element.textContent;
            try {
                window.katex.render(element.dataset.equation, element, {
                    displayMode: element.tagName !== "SPAN" || element.dataset.display === "true",
                    throwOnError: true
                });
                element.dataset.equationRendered = "true";
            } catch (error) {
                // Keep the readable HTML fallback if a formula cannot be rendered.
                element.textContent = fallback;
                console.error("Could not render equation:", element.dataset.equation, error);
            }
        }
        return true;
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", renderStaticEquations, { once: true });
    } else {
        renderStaticEquations();
    }
    if (document.readyState !== "complete") {
        window.addEventListener("load", renderStaticEquations, { once: true });
    }
})();

