// ========================================
// PANGRAM-WORLD
// International numerical input
// ========================================

export function normaliseNumberInput(value) {
  return String(value).trim().replace(/−/g, "-").replace(/,/g, ".");
}
