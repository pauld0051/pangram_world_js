const fs = require("node:fs");
const path = require("node:path");

const domain = "https://www.pangram-world.com";

const redirects = {
  // ========================================
  // TEXT AND FONT GENERATORS
  // ========================================

  "alternate_text.html": "font_pages/alternating_text.html",

  "bold_italics_text.html": "font_pages/bold_text.html",

  "bold_text.html": "font_pages/bold_text.html",

  "bubble_negative_text.html": "font_pages/circle_text.html",

  "bubble_text.html": "font_pages/circle_text.html",

  "doublestruck_text.html": "font_pages/doublestruck_text.html",

  "gothic_text.html": "font_pages/gothic_text.html",

  "italics_text.html": "font_pages/italic_text.html",

  "parenthesis_text.html": "fonts_and_styles.html",

  "script_text.html": "font_pages/script_text.html",

  "square_negative_text.html": "font_pages/square_text.html",

  "square_text.html": "font_pages/square_text.html",

  "sub_sup_text.html": "font_pages/super_sub_text.html",

  "wide_text.html": "font_pages/wide_text.html",

  // ========================================
  // SYMBOLS
  // ========================================

  "symbols_alchemy.html": "symbols_pages/alchemy_letters.html",

  "symbols_astronomical.html": "symbols_pages/astronomical_symbols.html",

  "symbols_chemistry.html": "symbols_pages/chemistry.html",

  "symbols_constants.html": "equations/constants.html",

  "symbols_currency.html": "symbols_pages/currency_symbols.html",

  "symbols_gender.html": "symbols_pages/gender_and_sex.html",

  "symbols_greek_lc.html": "symbols_pages/greek_letters.html",

  "symbols_greek_uc.html": "symbols_pages/greek_letters.html",

  "symbols_mathematical.html": "symbols_pages/mathematics_symbols.html",

  "symbols_powers.html": "symbols_pages/symbols_powers.html",

  "symbols_runic.html": "symbols_pages/runic_letters.html",

  "symbols_zodiac.html": "symbols_pages/zodiac_symbols.html",

  // ========================================
  // PHYSICS: SPACE, TIME AND MOTION
  // ========================================

  "physics_A1_kinematics.html": "equations/A1_kinemartics.html",

  "physics_A2_forces_and_momentum.html": "equations/A2_forces_momentum.html",

  "physics_A3_work_energy_power.html": "equations/A3_work_energy_power.html",

  "physics_A4_rigid_body_mechanics.html":
    "equations/A4_rigid_body_mechanics.html",

  "physics_A5_special_relativity.html":
    "equations/A5_galilean_special_relativity.html",

  // ========================================
  // PHYSICS: PARTICULATE NATURE OF MATTER
  // ========================================

  "physics_B1_thermal_energy.html":
    "equations/B1_thermal_energy_transfers.html",

  "physics_B2_greenhouse_effect.html": "equations/B2_greenhouse_effect.html",

  "physics_B3_gas_laws.html": "equations/B3_gas_laws.html",

  "physics_B4_thermodynamics.html": "equations/B4_thermodynamics.html",

  "physics_B5_current_circuits.html": "equations/B5_current_and_circuits.html",

  // ========================================
  // PHYSICS: WAVE BEHAVIOUR
  // ========================================

  "physics_C1_simple_harmonic_motion.html":
    "equations/C1_simple_harmonic_motion.html",

  "physics_C2_wave_model.html": "equations/C2_wave_model.html",

  "physics_C3_wave_phenomena.html": "equations/C3_wave_phenomena.html",

  "physics_C5_doppler_effect.html": "equations/C5_doppler_effect.html",

  // ========================================
  // PHYSICS: FIELDS
  // ========================================

  "physics_D1_gravitational_fields.html":
    "equations/D1_gravitational_fields.html",

  "physics_D2_electric_magnetic_fields.html":
    "equations/D2_electric_and_magnetic_fields.html",

  "physics_D3_motion_electromagnetic_fields.html":
    "equations/D3_motion_in_electromagnetic_fields.html",

  "physics_D4_induction.html": "equations/D4_induction.html",

  // ========================================
  // PHYSICS: NUCLEAR AND QUANTUM PHYSICS
  // ========================================

  "physics_E1_structure_atom.html": "equations/E1_structure_of_the_atom.html",

  "physics_E2_quantum_physics.html": "equations/E2_quantum_physics.html",

  "physics_E3_radioactive_decay.html": "equations/E3_radioactive_decay.html",

  "physics_E5_fusion_stars.html": "equations/E5_fusion_and_stars.html",

  // ========================================
  // PHYSICS: GENERAL REFERENCE
  // ========================================

  "physics_mathematical_equations.html": "equations/booklet_reference.html",

  // ========================================
  // TOOLS
  // ========================================

  "latex.html": "tools_pages/latex_generator.html",

  "latex_insert.html": "tools_pages/latex_generator.html",

  "roman_numerals.html": "tools_pages/roman_num.html",

  // ========================================
  // BOOKS
  // ========================================

  "book.html": "bookshop.html",
};

// ========================================
// VALIDATE REPOSITORY
// ========================================

if (
  !fs.existsSync("index.html") ||
  !fs.existsSync("scripts/generate-sitemap.js") ||
  !fs.existsSync("physics_calculators.html")
) {
  throw new Error("Run this script from the Pangram-World repository root.");
}

// ========================================
// VALIDATE ALL DESTINATIONS
// ========================================

console.log("Checking redirect destinations...");

const missing = [];

for (const destination of new Set(Object.values(redirects))) {
  if (!fs.existsSync(path.resolve(destination))) {
    missing.push(destination);
  }
}

if (missing.length) {
  console.error("Missing destinations:");

  missing.forEach((file) => console.error(" - " + file));

  throw new Error("Validation failed. No redirect files have been created.");
}

console.log("All destinations exist.");
console.log("");

// ========================================
// CREATE REDIRECTS
// ========================================

let created = 0;
let existing = 0;
let review = 0;

for (const [oldFile, newFile] of Object.entries(redirects)) {
  const target = `${domain}/${newFile}`;

  // Preserve all existing files.

  if (fs.existsSync(oldFile)) {
    const content = fs.readFileSync(oldFile, "utf8");

    if (
      /http-equiv\s*=\s*["']refresh["']/i.test(content) &&
      content.includes(target)
    ) {
      console.log(`ALREADY CORRECT: ${oldFile}`);

      existing++;
    } else {
      console.log(`REVIEW: ${oldFile} exists but may differ`);

      review++;
    }

    continue;
  }

  const html = `<!DOCTYPE html>
<html lang="en-GB">

<head>

    <meta charset="UTF-8">

    <meta name="viewport"
        content="width=device-width, initial-scale=1.0">

    <title>Page Moved | Pangram-World</title>

    <link rel="canonical" href="${target}">

    <meta http-equiv="refresh" content="0; url=${target}">

</head>

<body>

    <h1>This page has permanently moved</h1>

    <p>
        <a href="${target}">
            Continue to the new Pangram-World page
        </a>
    </p>

</body>

</html>
`;

  fs.writeFileSync(oldFile, html, {
    encoding: "utf8",
    flag: "wx",
  });

  console.log(`CREATED: ${oldFile} -> ${newFile}`);

  created++;
}

// ========================================
// FINAL REPORT
// ========================================

console.log("");
console.log("========================================");
console.log("PANGRAM-WORLD LEGACY REDIRECT AUDIT");
console.log("========================================");

console.log(`Total mappings: ${Object.keys(redirects).length}`);
console.log(`New redirects created: ${created}`);
console.log(`Existing correct redirects: ${existing}`);
console.log(`Existing files requiring review: ${review}`);

console.log("========================================");
console.log("Finished.");
