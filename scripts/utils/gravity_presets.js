/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

// ========================================
// PANGRAM-WORLD
// SHARED GRAVITY PRESETS
// ========================================

export const gravityByCode = Object.freeze({
  e: Object.freeze(["Earth", "9.807"]),
  me: Object.freeze(["Mercury", "3.70"]),
  ve: Object.freeze(["Venus", "8.87"]),
  ma: Object.freeze(["Mars", "3.71"]),
  ju: Object.freeze(["Jupiter", "24.79"]),
  sa: Object.freeze(["Saturn", "10.44"]),
  ur: Object.freeze(["Uranus", "8.69"]),
  ne: Object.freeze(["Neptune", "11.15"]),
  pl: Object.freeze(["Pluto", "0.620"]),
  mo: Object.freeze(["Moon", "1.625"]),
  su: Object.freeze(["Sun", "274"]),
  io: Object.freeze(["Io", "1.796"]),
  eu: Object.freeze(["Europa", "1.314"]),
  ga: Object.freeze(["Ganymede", "1.428"]),
  ca: Object.freeze(["Callisto", "1.235"]),
  ti: Object.freeze(["Titan", "1.352"]),
  tr: Object.freeze(["Triton", "0.779"]),
});

// ========================================
// LOOKUP BY NAME
// ========================================

export const gravityByName = Object.freeze(
  Object.fromEntries(Object.values(gravityByCode)),
);

// ========================================
// BACKWARDS COMPATIBILITY
// ========================================

export function getGravityConstant(key) {
  return Object.hasOwn(gravityByCode, key)
    ? Number(gravityByCode[key][1])
    : undefined;
}

// ========================================
// SYNCHRONISE EXISTING PLANET DROPDOWNS
// ========================================

export function syncGravityOptions(select) {
  for (const option of select.options) {
    if (!Object.hasOwn(gravityByCode, option.value)) continue;

    const [name, value] = gravityByCode[option.value];

    option.textContent = `${name} (${value} m s⁻²)`;
  }
}

// ========================================
// CREATE VISIBLE PLANETARY SELECTOR
// ========================================

export function attachGravityPresets(input, unit) {
  if (!input || !unit) {
    throw Error("Missing gravity input or unit selector.");
  }

  const id = `${input.id}-planet-select`;

  // Prevent duplicate selectors.

  if (document.getElementById(id)) return;

  // Create container.

  const wrapper = document.createElement("div");

  wrapper.className = "border rounded bg-light p-3 mb-3";

  // Create accessible label.

  const label = document.createElement("label");

  label.htmlFor = id;

  label.className = "form-label fw-bold";

  label.textContent = "Gravity preset (optional)";

  // Create visible dropdown.

  const select = document.createElement("select");

  select.id = id;
  select.className = "form-select";

  select.append(new Option("Choose a celestial body", "", true, true));

  // Populate all celestial bodies.

  for (const [name, value] of Object.entries(gravityByName)) {
    select.append(new Option(`${name} (${value} m s⁻²)`, name));
  }

  wrapper.append(label, select);

  // Insert directly below gravity input.

  const anchor = input.closest(".input-group") || input.parentElement;

  anchor.after(wrapper);

  // Replace hidden autocomplete with
  // the visible selector.

  input.removeAttribute("list");

  input.setAttribute("inputmode", "text");

  // ========================================
  // APPLY SELECTED GRAVITY
  // ========================================

  function apply(name) {
    input.value = gravityByName[name];

    unit.value = "ms2";

    input.dataset.unit = "ms2";

    input.dataset.autofilled = "false";
  }

  // ========================================
  // RECOGNISE TYPED PLANET NAMES
  // ========================================

  input.addEventListener(
    "input",
    () => {
      if (input.readOnly || input.disabled) return;

      const text = input.value.trim().toLowerCase();

      const name = Object.keys(gravityByName).find(
        (p) => p.toLowerCase() === text,
      );

      if (name) {
        apply(name);

        select.value = name;
      } else {
        select.value = "";
      }
    },
    { capture: true },
  );

  // ========================================
  // HANDLE DROPDOWN SELECTION
  // ========================================

  select.addEventListener("change", () => {
    const name = select.value;

    if (!Object.hasOwn(gravityByName, name)) return;

    if (input.readOnly || input.disabled) {
      select.value = "";

      return;
    }

    apply(name);

    // Trigger existing calculator logic.

    input.dispatchEvent(
      new Event("input", {
        bubbles: true,
      }),
    );

    select.value = name;
  });

  // ========================================
  // RESET PRESET SELECTION
  // ========================================

  unit.addEventListener("change", () => {
    select.value = "";
  });

  document.getElementById("clearButton")?.addEventListener("click", () => {
    select.value = "";
  });
}
