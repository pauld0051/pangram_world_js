/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const apply = process.argv.includes("--apply");
const root = process.cwd();

// ========================================
// CALCULATORS TO UPDATE
// ========================================

const calculators = [
  "a_0/a.1_kinematics.js",
  "a_0/a.2.1a_static_friction_horizontal.js",
  "a_0/a.2.1b_kinetic_friction_horizontal.js",
  "a_0/a.2.1c_forces_on_slope.js",
  "a_0/a.2.1f_stokes_drag.js",
  "a_0/a.2.3_hookes_law.js",
  "a_0/a.2.5_buoyant_force.js",
  "a_0/a.2.6_force_due_to_gravity.js",
  "a_0/a.2.9_newtons_second_law.js",
  "a_0/a.2_projectile_motion.js",
  "b_0/b.5.1_internal_resistance.js",
  "b_0/b.5.2_resistivity.js",
  "x_0/x0_sig_fig.js",
];

const changes = [];
const problems = [];

// ========================================
// INSPECT AND VALIDATE EACH FILE
// ========================================

function inspect(file, transform) {
  const full = path.join(root, file);

  if (!fs.existsSync(full)) {
    problems.push(`${file}: missing`);

    return;
  }

  const before = fs.readFileSync(full, "utf8");

  const after = transform(before, file);

  if (after === before) {
    console.log(`Unchanged: ${file}`);

    return;
  }

  // Validate JavaScript syntax before writing.

  const check = spawnSync(
    process.execPath,
    ["--input-type=module", "--check"],
    {
      input: after,
      encoding: "utf8",
    },
  );

  if (check.status !== 0) {
    problems.push(
      `${file}: syntax check failed\n${check.stderr || check.error}`,
    );

    return;
  }

  changes.push({ full, file, after });

  console.log(`Update:    ${file}`);
}

// ========================================
// UPDATE CALCULATOR INPUT HANDLING
// ========================================

for (const name of calculators) {
  inspect(`scripts/calculators/${name}`, (source, file) => {
    const normaliser = /\.replace\(\/−\/g,\s*"-"\)/g;

    if (!normaliser.test(source) && !source.includes("normaliseNumberInput(")) {
      problems.push(`${file}: input pattern not recognised`);

      return source;
    }

    // Accept decimal commas.
    // Avoid adding the amendment twice.

    let result = source.replace(
      /\.replace\(\/−\/g,\s*"-"\)(?!\s*\.replace\(\/,\/g,\s*"\."\))/g,
      '$&.replace(/,/g, ".")',
    );

    // Additional kinetic friction check.

    if (name === "a_0/a.2.1b_kinetic_friction_horizontal.js") {
      result = result.replace(
        "Number(fields[k].value) > 0",
        'Number(fields[k].value.replace(/,/g, ".")) > 0',
      );
    }

    // Update user-facing error messages.

    return result
      .replaceAll(
        "Use a decimal point or scientific notation",
        "Use a decimal point or comma, or scientific notation",
      )
      .replaceAll("Use a decimal point.", "Use a decimal point or comma.");
  });
}

// ========================================
// UPDATE SHARED SIGNIFICANT FIGURES UTILITY
// ========================================

inspect("scripts/utils/sig_fig_util.js", (source, file) => {
  const old = "return String(value).trim();";

  const updated =
    'return String(value).trim().replace(/−/g, "-").replace(/,/g, ".");';

  if (source.includes(old)) {
    return source.replace(old, updated);
  }

  if (source.includes(updated) || source.includes("normaliseNumberInput(")) {
    return source;
  }

  problems.push(`${file}: input pattern not recognised`);

  return source;
});

// ========================================
// APPLY ONLY IF ALL CHECKS PASS
// ========================================

if (problems.length) {
  console.error("\nReview required:\n" + problems.join("\n"));

  console.error("\nNo files written.");

  process.exitCode = 1;
} else {
  if (apply) {
    for (const change of changes) {
      fs.writeFileSync(change.full, change.after, "utf8");
    }
  }

  console.log(`\n${changes.length} files ${apply ? "updated" : "to update"}.`);

  if (!apply) {
    console.log("Preview only. No files written.");
  }
}
