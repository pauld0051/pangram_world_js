/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

// ========================================
// PANGRAM-WORLD
// Shared LaTeX colour and size preferences
// ========================================

const KEY = "pangram-world.latex.preferences.v1";

const hex = (value) => /^#[0-9a-f]{6}$/i.test(value || "");

export function attachLatexPreferences({
  backgroundSelect,
  colourSelect,
  renderSizeSelect,
}) {
  const defaults = {
    background: "transparent",
    colour: "#1f1f1f",
    size: "normal",
    customBackground: "#e3f2e7",
    customColour: "#124c63",
  };

  // ========================================
  // CREATE NATIVE COLOUR PICKERS
  // ========================================

  function addPicker(select, label, initial) {
    select.add(new Option("Custom colour", "custom"));

    const row = document.createElement("div");

    row.className = "d-flex align-items-stretch gap-2";

    select.before(row);
    row.append(select);

    select.style.flex = "1 1 0%";
    select.style.minWidth = "0";

    const picker = document.createElement("input");

    picker.type = "color";
    picker.id = `${select.id}-custom`;

    picker.className = "form-control form-control-color";

    picker.value = initial;
    picker.title = label;

    picker.setAttribute("aria-label", label);

    picker.style.width = "3rem";
    picker.style.height = "auto";
    picker.style.flex = "0 0 3rem";

    row.append(picker);

    return picker;
  }

  const backgroundPicker = addPicker(
    backgroundSelect,
    "Choose custom background colour",
    defaults.customBackground,
  );

  const colourPicker = addPicker(
    colourSelect,
    "Choose custom equation colour",
    defaults.customColour,
  );

  // ========================================
  // READ SAVED PREFERENCES
  // ========================================

  function read() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
      return {};
    }
  }

  function validOption(select, value, fallback) {
    return Array.from(select.options).some((option) => option.value === value)
      ? value
      : fallback;
  }

  // ========================================
  // RESTORE SAVED PREFERENCES
  // ========================================

  function restore(saved) {
    saved = saved || {};

    backgroundPicker.value = hex(saved.customBackground)
      ? saved.customBackground
      : defaults.customBackground;

    colourPicker.value = hex(saved.customColour)
      ? saved.customColour
      : defaults.customColour;

    backgroundSelect.value = validOption(
      backgroundSelect,
      saved.background,
      defaults.background,
    );

    colourSelect.value = validOption(
      colourSelect,
      saved.colour,
      defaults.colour,
    );

    renderSizeSelect.value = validOption(
      renderSizeSelect,
      saved.size,
      defaults.size,
    );
  }

  // ========================================
  // SAVE PREFERENCES
  // ========================================

  let restoring = false;

  function save() {
    if (restoring) return;

    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          background: backgroundSelect.value,

          colour: colourSelect.value,

          size: renderSizeSelect.value,

          customBackground: backgroundPicker.value,

          customColour: colourPicker.value,
        }),
      );
    } catch {
      // Rendering still works when browser
      // storage is unavailable.
    }
  }

  const selects = [backgroundSelect, colourSelect, renderSizeSelect];

  selects.forEach((select) => {
    select.addEventListener("change", save);
  });

  const changed = (select) =>
    select.dispatchEvent(new Event("change", { bubbles: true }));

  // ========================================
  // AUTOMATIC CUSTOM COLOUR ACTIVATION
  // ========================================

  function connectPicker(picker, select) {
    const activate = () => {
      select.value = "custom";

      changed(select);
    };

    ["click", "input", "change"].forEach((event) => {
      picker.addEventListener(event, activate);
    });
  }

  connectPicker(backgroundPicker, backgroundSelect);

  connectPicker(colourPicker, colourSelect);

  // ========================================
  // RESET BUTTON AND PREFERENCE INFORMATION
  // ========================================

  const controls = renderSizeSelect.parentElement.parentElement;

  const footer = document.createElement("div");

  footer.className = "d-flex flex-wrap align-items-center gap-2 mb-3";

  const note = document.createElement("small");

  note.className = "text-secondary";

  note.textContent =
    "Colour and size preferences are remembered in this browser when storage is available.";

  const reset = document.createElement("button");

  reset.type = "button";

  reset.className = "btn btn-sm btn-outline-secondary";

  reset.textContent = "Reset colours and size";

  footer.append(note, reset);

  controls.after(footer);

  // ========================================
  // APPLY PREFERENCES WITHOUT SAVING AGAIN
  // ========================================

  function apply(saved) {
    restoring = true;

    try {
      restore(saved);

      selects.forEach(changed);
    } finally {
      restoring = false;
    }
  }

  reset.addEventListener("click", () => {
    apply(defaults);

    save();
  });

  // ========================================
  // SYNCHRONISE BETWEEN BROWSER TABS
  // ========================================

  window.addEventListener("storage", (event) => {
    if (event.key === KEY || event.key === null) {
      apply(read());
    }
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      apply(read());
    }
  });

  // ========================================
  // INITIALISE
  // ========================================

  restore(read());

  return {
    getBackground: () => backgroundPicker.value,

    getColour: () => colourPicker.value,
  };
}
