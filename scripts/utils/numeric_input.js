/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

// ========================================
// PANGRAM-WORLD
// International numerical input
// ========================================

export function normaliseNumberInput(value) {
  return String(value).trim().replace(/−/g, "-").replace(/,/g, ".");
}
