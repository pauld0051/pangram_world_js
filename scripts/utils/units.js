/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

/* =========================================================
   UNIVERSAL UNIT CONVERSIONS
   Rule used throughout:
   Each rate is the value of 1 unit expressed in SI base units.
   Conversion formula:
   result = value * fromRate / toRate
   ========================================================= */

/* Acceleration Unit Conversion
   Base unit: m/s²
*/
const accelerationConversionRates = {
  ms2: 1,
  g: 9.80665,
  gal: 0.01,
  fts2: 0.3048,
  kmh2: 1000 / (3600 * 3600),
  mih2: 1609.344 / (3600 * 3600),
};

export function getAccelerationConversionRate(unit) {
  return accelerationConversionRates[unit];
}

export function convertAcceleration(
  value,
  fromUnit,
  toUnit,
  skipGConversion = false,
) {
  if (skipGConversion && fromUnit === "g" && toUnit === "ms2") {
    return value;
  }

  const fromRate = getAccelerationConversionRate(fromUnit);
  const toRate = getAccelerationConversionRate(toUnit);

  if (fromRate === undefined || toRate === undefined) {
    console.error(
      `Invalid acceleration unit provided: fromUnit=${fromUnit}, toUnit=${toUnit}`,
    );
    return NaN;
  }

  return (value * fromRate) / toRate;
}

/* Displacement Unit Conversion
   Base unit: m
*/
const displacementConversionRates = {
  m: 1,
  km: 1000,
  cm: 0.01,
  mm: 0.001,
  um: 1e-6,
  nm: 1e-9,
  pm: 1e-12,
  in: 0.0254,
  ft: 0.3048,
  yd: 0.9144,
  mi: 1609.344,
  nmi: 1852,
};

export function getDisplacementConversionRate(unit) {
  return displacementConversionRates[unit];
}

export function convertDisplacement(value, fromUnit, toUnit) {
  const fromRate = getDisplacementConversionRate(fromUnit);
  const toRate = getDisplacementConversionRate(toUnit);

  if (fromRate === undefined || toRate === undefined) {
    console.error(
      `Invalid displacement unit provided: fromUnit=${fromUnit}, toUnit=${toUnit}`,
    );
    return NaN;
  }

  return (value * fromRate) / toRate;
}

/* Force Unit Conversion
   Base unit: N
*/
const forceConversionRates = {
  N: 1,
  kN: 1000,
  mN: 0.001,
  μN: 0.000001,
  MN: 1000000,
  GN: 1000000000,
  dyn: 0.00001,
  lbf: 4.4482216152605,
  kgf: 9.80665,
  gf: 0.00980665,
  tf: 9806.65,
  kip: 4448.2216152605,
  ozf: 0.278013850953781,
};

export function getForceConversionRate(unit) {
  return forceConversionRates[unit];
}

export function convertForce(value, fromUnit, toUnit) {
  const fromRate = getForceConversionRate(fromUnit);
  const toRate = getForceConversionRate(toUnit);

  if (fromRate === undefined || toRate === undefined) {
    console.error(
      `Invalid force unit provided: fromUnit=${fromUnit}, toUnit=${toUnit}`,
    );
    return NaN;
  }

  return (value * fromRate) / toRate;
}

/* Shared gravitational constants */
export { getGravityConstant } from "./gravity_presets.js";

export function convertGravity(value, unit) {
  switch (unit) {
    case "ms2":
      return value;
    case "gal":
      return value / 0.01;
    case "fts2":
      return value / 0.3048;
    case "kmh2":
      return value / (1000 / (3600 * 3600));
    case "mih2":
      return value / (1609.344 / (3600 * 3600));
    case "g":
      return value / 9.80665;
    default:
      return value;
  }
}

/* Mass Unit Conversion
   Base unit: kg
*/
const massConversionRates = {
  kg: 1,
  g: 0.001,
  mg: 0.000001,
  μg: 0.000000001,
  lb: 0.45359237,
  oz: 0.028349523125,
  t: 1000,
  st: 6.35029318,
  cwt: 50.80234544,
  ton: 907.18474,
  long_ton: 1016.0469088,
  gr: 0.00006479891,
  dwt: 0.00155517384,
  carat: 0.0002,
  amu: 1.6605390666e-27,
  slug: 14.59390294,
};

export function getMassConversionRate(unit) {
  return massConversionRates[unit];
}

export function convertMass(value, fromUnit, toUnit) {
  const fromRate = getMassConversionRate(fromUnit);
  const toRate = getMassConversionRate(toUnit);

  if (fromRate === undefined || toRate === undefined) {
    console.error(
      `Invalid mass unit provided: fromUnit=${fromUnit}, toUnit=${toUnit}`,
    );
    return NaN;
  }

  return (value * fromRate) / toRate;
}

/* Momentum Unit Conversion
   Base unit: kg·m/s
*/
const momentumConversionRates = {
  kg_m_s: 1,
  g_cm_s: 0.00001,
  mg_mm_s: 0.000000001,
  N_s: 1,
  slug_ft_s: 14.59390294 * 0.3048,
  lb_ft_s: 0.45359237 * 0.3048,
  oz_in_s: 0.028349523125 * 0.0254,
  dyne_s: 0.00001,
  gf_cm_s: 0.00980665 * 0.01,
};

export function getMomentumConversionRate(unit) {
  return momentumConversionRates[unit];
}

export function convertMomentum(value, fromUnit, toUnit) {
  const fromRate = getMomentumConversionRate(fromUnit);
  const toRate = getMomentumConversionRate(toUnit);

  if (fromRate === undefined || toRate === undefined) {
    console.error(
      `Invalid momentum unit provided: fromUnit=${fromUnit}, toUnit=${toUnit}`,
    );
    return NaN;
  }

  return (value * fromRate) / toRate;
}

/* Time Unit Conversion
   Base unit: s
*/
const timeConversionRates = {
  s: 1,
  min: 60,
  hr: 3600,
  day: 86400,
  week: 604800,
  month: 31536000 / 12,
  yr: 31536000,
  ms: 0.001,
  micros: 0.000001,
  ns: 0.000000001,
};

export function getTimeConversionRate(unit) {
  return timeConversionRates[unit];
}

export function convertTime(value, fromUnit, toUnit) {
  const fromRate = getTimeConversionRate(fromUnit);
  const toRate = getTimeConversionRate(toUnit);

  if (fromRate === undefined || toRate === undefined) {
    console.error(
      `Invalid time unit provided: fromUnit=${fromUnit}, toUnit=${toUnit}`,
    );
    return NaN;
  }

  return (value * fromRate) / toRate;
}

/* Velocity Unit Conversion
   Base unit: m/s
*/
const velocityConversionRates = {
  ms: 1,
  kms: 1000,
  kmph: 1000 / 3600,
  mph: 1609.344 / 3600,
  fts: 0.3048,
  ftm: 0.3048 / 60,
  mpm: 1 / 60,
  mps: 1609.344,
  kn: 1852 / 3600,
};

export function getVelocityConversionRate(unit) {
  return velocityConversionRates[unit];
}

export function convertVelocity(value, fromUnit, toUnit) {
  const fromRate = getVelocityConversionRate(fromUnit);
  const toRate = getVelocityConversionRate(toUnit);

  if (fromRate === undefined || toRate === undefined) {
    console.error(
      `Invalid velocity unit provided: fromUnit=${fromUnit}, toUnit=${toUnit}`,
    );
    return NaN;
  }

  return (value * fromRate) / toRate;
}

/* Energy Unit Conversion
   Base unit: J
*/
const energyConversionRates = {
  nJ: 1e-9,
  uJ: 1e-6,
  mJ: 1e-3,
  J: 1,
  kJ: 1e3,
  MJ: 1e6,
  GJ: 1e9,

  eV: 1.602176634e-19,
  keV: 1.602176634e-16,
  MeV: 1.602176634e-13,
  GeV: 1.602176634e-10,

  Wh: 3600,
  kWh: 3.6e6,
};

export function getEnergyConversionRate(unit) {
  return energyConversionRates[unit];
}

export function convertEnergy(value, fromUnit, toUnit) {
  const fromRate = getEnergyConversionRate(fromUnit);
  const toRate = getEnergyConversionRate(toUnit);

  if (fromRate === undefined || toRate === undefined) {
    console.error(
      `Invalid energy unit provided: fromUnit=${fromUnit}, toUnit=${toUnit}`,
    );
    return NaN;
  }

  return (value * fromRate) / toRate;
}

/* Spring Constant Unit Conversion
   Base unit: N/m
*/
const springConstantConversionRates = {
  Nmm: 1000,
  Ncm: 100,
  Nm: 1,
  kNm: 1000,
};

export function getSpringConstantConversionRate(unit) {
  return springConstantConversionRates[unit];
}

export function convertSpringConstant(value, fromUnit, toUnit) {
  const fromRate = getSpringConstantConversionRate(fromUnit);
  const toRate = getSpringConstantConversionRate(toUnit);

  if (fromRate === undefined || toRate === undefined) {
    console.error(
      `Invalid spring constant unit provided: fromUnit=${fromUnit}, toUnit=${toUnit}`,
    );
    return NaN;
  }

  return (value * fromRate) / toRate;
}


// ========================================
// PANGRAM-WORLD
// SHARED B-THEME UNIT CONVERSIONS
//
// Rates express one unit in its SI unit.
// Unit keys are case-sensitive.
//
// Used by thermal physics, gas laws,
// thermodynamics and electrical circuits.
// ========================================

export const B_UNIT_RATES = Object.freeze(

    Object.fromEntries(

        Object.entries({

            // ====================================
            // ELECTRICAL QUANTITIES
            // ====================================

            voltage: {
                uV: 1e-6,
                mV: 1e-3,
                V: 1,
                kV: 1e3,
                MV: 1e6
            },

            current: {
                nA: 1e-9,
                uA: 1e-6,
                mA: 1e-3,
                A: 1,
                kA: 1e3
            },

            resistance: {
                mohm: 1e-3,
                ohm: 1,
                kohm: 1e3,
                Mohm: 1e6,
                Gohm: 1e9
            },

            charge: {
                pC: 1e-12,
                nC: 1e-9,
                uC: 1e-6,
                mC: 1e-3,
                C: 1,
                mAh: 3.6,
                Ah: 3600,
                e: 1.602176634e-19
            },

            power: {
                uW: 1e-6,
                mW: 1e-3,
                W: 1,
                kW: 1e3,
                MW: 1e6,
                GW: 1e9,
                TW: 1e12
            },

            resistivity: {
                uohm_m: 1e-6,
                mohm_m: 1e-3,
                ohm_cm: 1e-2,
                ohm_m: 1
            },

            conductivity: {
                Sm: 1,
                Scm: 100,
                mSm: 1e-3
            },

            capacitance: {
                pF: 1e-12,
                nF: 1e-9,
                uF: 1e-6,
                mF: 1e-3,
                F: 1
            },

            permittivity: {
                pFm: 1e-12,
                nFm: 1e-9,
                uFm: 1e-6,
                Fm: 1
            },

            currentDensity: {
                Am2: 1,
                Acm2: 1e4,
                Amm2: 1e6
            },

            // ====================================
            // GEOMETRY AND MATTER
            // ====================================

            area: {
                um2: 1e-12,
                mm2: 1e-6,
                cm2: 1e-4,
                m2: 1,
                km2: 1e6
            },

            volume: {
                mm3: 1e-9,
                cm3: 1e-6,
                ml: 1e-6,
                L: 1e-3,
                m3: 1
            },

            density: {
                kgm3: 1,
                gcm3: 1000,
                gml: 1000,
                kgL: 1000,
                gL: 1
            },

            // ====================================
            // GAS LAWS AND KINETIC THEORY
            // ====================================

            pressure: {
                Pa: 1,
                hPa: 100,
                kPa: 1e3,
                MPa: 1e6,
                bar: 1e5,
                mbar: 100,
                atm: 101325,
                torr: 101325 / 760
            },

            amount: {
                umol: 1e-6,
                mmol: 1e-3,
                mol: 1,
                kmol: 1e3
            },

            molarMass: {
                gmol: 1e-3,
                kgmol: 1
            },

            numberDensity: {
                per_m3: 1,
                per_cm3: 1e6,
                per_mm3: 1e9
            },

            // ====================================
            // THERMAL PHYSICS
            // ====================================

            heatCapacity: {
                JK: 1,
                kJK: 1e3
            },

            specificHeatCapacity: {
                JkgK: 1,
                kJkgK: 1e3,
                JgK: 1e3
            },

            molarHeatCapacity: {
                JmolK: 1,
                kJmolK: 1e3
            },

            specificLatentHeat: {
                Jkg: 1,
                kJkg: 1e3,
                MJkg: 1e6,
                Jg: 1e3
            },

            thermalConductivity: {
                WmK: 1,
                mWmK: 1e-3
            },

            // ====================================
            // RADIATION AND WAVES
            // ====================================

            irradiance: {
                Wm2: 1,
                kWm2: 1e3,
                mWm2: 1e-3,
                Wcm2: 1e4
            },

            frequency: {
                Hz: 1,
                kHz: 1e3,
                MHz: 1e6,
                GHz: 1e9,
                THz: 1e12
            },

            // ====================================
            // DIMENSIONLESS QUANTITIES
            // Efficiency, emissivity and albedo.
            // ====================================

            ratio: {
                fraction: 1,
                percent: 0.01
            },

            // ====================================
            // TEMPERATURE DIFFERENCES
            // Delta K = Delta Celsius
            // ====================================

            temperatureDifference: {
                K: 1,
                degC: 1
            }

        }).map(

            ([quantity, rates]) => [
                quantity,
                Object.freeze(rates)
            ]
        )
    )
);

// ========================================
// GET A CONVERSION RATE
// ========================================

export function getBUnitConversionRate(
    quantity,
    unit
) {

    if (!Object.hasOwn(
        B_UNIT_RATES,
        quantity
    )) {

        return undefined;
    }

    const rates = B_UNIT_RATES[quantity];

    return Object.hasOwn(rates, unit)

        ? rates[unit]

        : undefined;
}

// ========================================
// UNIVERSAL B-THEME CONVERTER
// ========================================

export function convertBUnit(
    quantity,
    value,
    fromUnit,
    toUnit
) {

    const from = getBUnitConversionRate(
        quantity,
        fromUnit
    );

    const to = getBUnitConversionRate(
        quantity,
        toUnit
    );

    if (
        !Number.isFinite(value) ||
        from === undefined ||
        to === undefined
    ) {

        return NaN;
    }

    const result = value * (from / to);

    // Reject numerical overflow or underflow.

    return Number.isFinite(result) &&
        (value === 0 || result !== 0)

        ? result

        : NaN;
}

// ========================================
// NAMED CONVERSION FUNCTIONS
// Consistent with existing units.js usage.
// ========================================

const bConverter = quantity =>

    (value, fromUnit, toUnit) =>

        convertBUnit(
            quantity,
            value,
            fromUnit,
            toUnit
        );

// Electrical quantities.

export const convertVoltage =
    bConverter("voltage");

export const convertCurrent =
    bConverter("current");

export const convertResistance =
    bConverter("resistance");

export const convertCharge =
    bConverter("charge");

export const convertPower =
    bConverter("power");

export const convertResistivity =
    bConverter("resistivity");

export const convertConductivity =
    bConverter("conductivity");

export const convertCapacitance =
    bConverter("capacitance");

export const convertPermittivity =
    bConverter("permittivity");

export const convertCurrentDensity =
    bConverter("currentDensity");

// Geometry and matter.

export const convertArea =
    bConverter("area");

export const convertVolume =
    bConverter("volume");

export const convertDensity =
    bConverter("density");

// Gas laws and kinetic theory.

export const convertPressure =
    bConverter("pressure");

export const convertAmount =
    bConverter("amount");

export const convertMolarMass =
    bConverter("molarMass");

export const convertNumberDensity =
    bConverter("numberDensity");

// Thermal physics.

export const convertHeatCapacity =
    bConverter("heatCapacity");

export const convertEntropy =
    convertHeatCapacity;

export const convertSpecificHeatCapacity =
    bConverter("specificHeatCapacity");

export const convertMolarHeatCapacity =
    bConverter("molarHeatCapacity");

export const convertSpecificLatentHeat =
    bConverter("specificLatentHeat");

export const convertThermalConductivity =
    bConverter("thermalConductivity");

// Radiation and waves.

export const convertIrradiance =
    bConverter("irradiance");

export const convertFrequency =
    bConverter("frequency");

// Dimensionless quantities.

export const convertRatio =
    bConverter("ratio");

// Temperature differences.

export const convertTemperatureDifference =
    bConverter("temperatureDifference");

// ========================================
// ABSOLUTE TEMPERATURE CONVERSION
//
// Absolute temperature requires an offset.
// Temperature differences do not.
//
// Supported units:
// K    = kelvin
// degC = degrees Celsius
// ========================================

export function convertTemperature(
    value,
    fromUnit,
    toUnit
) {

    const supported = ["K", "degC"];

    if (
        !Number.isFinite(value) ||
        !supported.includes(fromUnit) ||
        !supported.includes(toUnit)
    ) {

        return NaN;
    }

    const kelvin = fromUnit === "degC"

        ? value + 273.15

        : value;

    // Absolute zero is the lower limit.

    if (
        !Number.isFinite(kelvin) ||
        kelvin < 0
    ) {

        return NaN;
    }

    if (fromUnit === toUnit) {

        return value;
    }

    return toUnit === "degC"

        ? kelvin - 273.15

        : kelvin;
}
