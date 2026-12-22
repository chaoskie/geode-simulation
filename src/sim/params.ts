// Parameter schema for the simulation. Every parameter has a unit, a range, a default and a source key that
// resolves in docs/research/formation.md (or docs/sim-model.md for numerical ones). `uncertain: true` means the
// research marks the value as unknown or free, so hill climbing may tune it inside [min, max].
//
// Mapping of the "Simulation parameters" table in formation.md:
//   T                     -> preset stage temperature track, plus `temperatureOffsetC`
//   c_SiO2                -> preset stage silica track, plus `silicaScale`
//   c_eq,qz / c_eq,am     -> chemistry.ts (no parameter, equations; quartz also depends on pressure, see below)
//   depth, pressure       -> preset stage `depthM` track, plus `geothermalGradientCPerKm`, `surfaceTempC`, `fluidPressureRatio`, `depthScale`
//   Ea_precip             -> `activationEnergyKJ`
//   S_am threshold        -> `samThreshold` (opal: the sol threshold S_crit, `nucleationBarrierKT`; its ageing: `opalAgeingA`, `opalAgeingEaKJ`)
//   S_qz window           -> regime logic in the kernels (no parameter)
//   face rate ratios      -> `rateR`, `rateZ` (m is 1 by definition)
//   c-axis anisotropy A   -> `caxisAnisotropy`
//   nucleation density    -> `nucleationDensity` (per cell and cell of growth, see docs/sim-model.md)
//   sugary quartz         -> `secondaryNucleation`, `secondarySqz`, `secondaryConeDeg` (nuclei on crystal surfaces)
//   crystal size spread   -> `growthDispersion` (per-crystal log-normal rate factor), `lateNucleation` (low-rate nucleation that never stops)
//   late calcite          -> `calciteNucleation`, `calciteSpacingCm`, stage `calciteHabit`
//   druse permeability    -> `druseTransmission`
//   regime blending       -> `regimeBlend`
//   supply pulses, band period -> preset stage `pulse` (periodYears, duty, low, jitter) and `oscillator` (fine bands)
//   flat (settled) bands  -> bulk colloid reservoir (issue 79): S_crit, flocculation, `colloidGelGL`, `bulkExchangePerKyr`, `colloidSettleYears`, `sedimentPorosity`
//   fluid pH and cations  -> preset stage `fluid` block (src/sim/fluid.ts), plus `solParticleNm`, `nucleationBarrierKT`, `polyvalentCritMM`, `flocExponent`
//   cavity size and shape -> preset `cavity` spec
//   Fe, Al in quartz      -> preset stage tracks, plus `feScale`, `alScale`
//   irradiation dose      -> `irradiationDose` (stored per crystal for the renderer)
//   heat treatment        -> `heatTreatmentC` (display parameter, read by the renderer)
//   Fe-oxide pigment      -> preset stage `pigment` track
//   celadonite rim        -> preset celadonite stage (duration sets the thickness)
//   late calcite          -> preset stage `calcite` track and phase flag
//   carbonate rate        -> `calciteRateScale`, `calciteEaKJ` (fringe layer and wall-substrate crystals), stage `calciteSubstrate`
//   enhydro fill          -> emergent (seal test and enhydroBubbleFraction)
//   geologic time per second -> `yearsPerSecond` (display parameter)

export type ParamScope = 'physical' | 'numerical' | 'display';

export interface ParamDef {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  default: number;
  /** Key from docs/research/formation.md, or `numerical` / `TODO(...)` for values without a source. */
  source: string;
  uncertain: boolean;
  scope: ParamScope;
  integer?: boolean;
  /** The value must be a multiple of this (gridN: 8, the workgroup size). Implies integer. */
  multipleOf?: number;
}

export const PARAMS = [
  { key: 'temperatureOffsetC', label: 'Temperature offset', unit: '°C', min: -20, max: 20, default: 0, source: 'Gotze2020, Moxon2020, Gilg2014', uncertain: true, scope: 'physical' },
  { key: 'geothermalGradientCPerKm', label: 'Geothermal gradient (temperature from depth)', unit: '°C/km', min: 15, max: 50, default: 30, source: 'Tester2006 (15 to more than 50, mean 25 to 30; see docs/research/pressure-temperature.md section 6)', uncertain: true, scope: 'physical' },
  { key: 'surfaceTempC', label: 'Surface temperature (depth zero)', unit: '°C', min: 0, max: 30, default: 10, source: 'TODO(no source, a mean land surface value)', uncertain: false, scope: 'physical' },
  { key: 'fluidPressureRatio', label: 'Fluid pressure relative to hydrostatic (1 hydrostatic, about 2.7 lithostatic)', unit: 'x', min: 1, max: 2.7, default: 1, source: 'YB2014 (qualitative); the 2.7 is rho_rock 2700 / rho_w 1000, rock density from memory', uncertain: true, scope: 'physical' },
  { key: 'depthScale', label: 'Depth scale (multiplies every stage depth)', unit: 'x', min: 0.25, max: 4, default: 1, source: 'numerical', uncertain: false, scope: 'physical' },
  { key: 'silicaScale', label: 'Silica supply scale', unit: 'x', min: 0.5, max: 2, default: 1, source: 'Rimstidt1997, Gunnarsson2000', uncertain: true, scope: 'physical' },
  { key: 'activationEnergyKJ', label: 'Activation energy of silica precipitation', unit: 'kJ/mol', min: 45, max: 55, default: 49.8, source: 'Rimstidt1980', uncertain: false, scope: 'physical' },
  { key: 'samThreshold', label: 'Amorphous saturation ratio for chalcedony', unit: 'S_am', min: 0.9, max: 1.5, default: 0.988, source: 'Williams1985b, Sunagawa1999', uncertain: true, scope: 'physical' }, // hill-climb cycle 5, see hillclimb/log.md (was 1)
  // ageing of opal-A to opal-CT (issue 59, src/sim/opal.ts). A and Ea belong together: the range ends are the two published fits, so they are not climbed one by one
  { key: 'opalAgeingA', label: 'Opal-A to opal-CT: pre-exponential factor', unit: '1/yr', min: 8421, max: 23700, default: 23700, source: 'Mizutani1970 via Aiello2024 Table 4 note p.79 (2.37e4, MODELLED, default); Aiello2024 p.79 (8421, MODELLED, the slow option, with Ea 70.0); docs/research/opal-banding-thresholds.md 1.4', uncertain: false, scope: 'physical' },
  { key: 'opalAgeingEaKJ', label: 'Opal-A to opal-CT: activation energy', unit: 'kJ/mol', min: 66.9, max: 70, default: 66.9, source: 'Mizutani1970 via Aiello2024 Table 4 note p.79 (66.9, MODELLED, default); Aiello2024 p.79 (70.0, MODELLED, the slow option); docs/research/opal-banding-thresholds.md 1.4', uncertain: false, scope: 'physical' },
  { key: 'mgAgeingFactor', label: 'Speed-up of opal-A to opal-CT in a stage with mgNuclei', unit: 'x', min: 100, max: 100000, default: 1000, source: 'PROXY: Kastner1977 Tables 2 and 3, pp.1044-1055 (Mg plus alkalinity switches opal-CT on, MEASURED; the size of the speed-up in a geode fluid is not known), docs/research/opal-banding-thresholds.md 4.1', uncertain: true, scope: 'physical' },
  { key: 'regimeBlend', label: 'Half width of the chalcedony / quartz transition, relative to the S_am threshold', unit: '-', min: 0, max: 0.5, default: 0.08, source: 'Sunagawa1999 (regimes grade into each other), numerical', uncertain: true, scope: 'numerical' },
  { key: 'rateR', label: 'Major rhombohedron (r) rate ratio', unit: 'm = 1', min: 1.1, max: 1.25, default: 1.1, source: 'Byrappa2001', uncertain: true, scope: 'physical' },
  { key: 'rateZ', label: 'Minor rhombohedron (z) rate ratio', unit: 'm = 1', min: 0.8, max: 1.0, default: 0.9, source: 'Byrappa2001', uncertain: true, scope: 'physical' },
  { key: 'caxisAnisotropy', label: 'c-axis growth anisotropy A', unit: '-', min: 1.5, max: 2.5, default: 2.0, source: 'Byrappa2001 (derived)', uncertain: true, scope: 'physical' },
  { key: 'terminationElongation', label: 'Termination elongation', unit: 'x', min: 0.6, max: 1.6, default: 1.1, source: 'numerical', uncertain: true, scope: 'numerical' }, // hill-climb cycle 2, see hillclimb/log.md (was 1.4)
  { key: 'calciteNucleation', label: 'Calcite nucleation density on quartz', unit: 'seeds per cell of growth', min: 0.00005, max: 0.2, default: 0.003, source: 'Gilg2003 (late euhedral crystals, few), numerical', uncertain: true, scope: 'physical' },
  { key: 'calciteSpacingCm', label: 'Minimum distance between late calcite crystals', unit: 'cm', min: 0, max: 3, default: 0.8, source: 'Gilg2003 (late euhedral crystals, few), numerical', uncertain: true, scope: 'physical' },
  { key: 'calciteAnisotropy', label: 'Calcite c-axis anisotropy', unit: '-', min: 0, max: 2, default: 0, source: 'TODO(presets.md)', uncertain: true, scope: 'physical' }, // hill-climb cycle 1, see hillclimb/log.md (was 0.3)
  { key: 'calciteRateScale', label: 'Carbonate growth velocity at 25 °C for a calcite driving force of 1 (fringe layer and wall-substrate crystals)', unit: 'cm per 1000 yr', min: 0.0001, max: 10, default: 0.03, source: 'TODO(no source: no calcite growth velocity was opened; a sim choice that gives a few mm of fringe in 10^5 yr, docs/sim-model.md "Carbonate layer")', uncertain: true, scope: 'physical' },
  { key: 'calciteEaKJ', label: 'Activation energy of calcite growth (fringe layer and wall-substrate crystals)', unit: 'kJ/mol', min: 10, max: 80, default: 40, source: 'TODO(no source in docs/research: from memory, a surface-controlled carbonate rate is of order tens of kJ/mol, not verified; Plummer1978 is not in the research docs)', uncertain: true, scope: 'physical' },
  { key: 'celestineRateScale', label: 'Celestine growth velocity at 25 °C for a driving force of 1 (relative supersaturation minus one)', unit: 'cm per 1000 yr', min: 0.0001, max: 10, default: 0.004, source: 'TODO(no source: no celestine growth velocity was opened; a sim choice that gives crystals of a few cm in 10^5 to 10^6 yr from the low drive of presets.md section 6)', uncertain: true, scope: 'physical' },
  { key: 'celestineEaKJ', label: 'Activation energy of celestine growth', unit: 'kJ/mol', min: 10, max: 90, default: 50, source: 'TODO(no source in docs/research: from memory, sulfate mineral growth is surface controlled with tens of kJ/mol, not verified)', uncertain: true, scope: 'physical' },
  { key: 'celestineNucleation', label: 'Celestine nucleation density on bare wall', unit: 'seeds per cell of growth', min: 0.00001, max: 0.05, default: 0.002, source: 'TODO(presets.md section 6: few large crystals at low supersaturation; the number is a sim choice, ref-14)', uncertain: true, scope: 'physical' },
  { key: 'celestineSpacingCm', label: 'Minimum distance between celestine crystals', unit: 'cm', min: 0, max: 5, default: 1.8, source: 'TODO(presets.md section 6: crystals of 2 to 15 cm in a cavity of 20 cm and more; sim choice, ref-14)', uncertain: true, scope: 'physical' },
  { key: 'pyriteRateScale', label: 'Pyrite growth velocity at 25 °C for a driving force of 1', unit: 'cm per 1000 yr', min: 0.0001, max: 10, default: 0.002, source: 'TODO(no source: no pyrite growth velocity was opened; a sim choice that gives cubes of a few mm in 10^5 yr)', uncertain: true, scope: 'physical' },
  { key: 'pyriteEaKJ', label: 'Activation energy of pyrite growth', unit: 'kJ/mol', min: 10, max: 120, default: 60, source: 'TODO(no source in docs/research: sim choice, sulfide growth is surface controlled with tens of kJ/mol, not verified)', uncertain: true, scope: 'physical' },
  { key: 'pyriteNucleation', label: 'Pyrite nucleation density on quartz and wall', unit: 'seeds per cell of growth', min: 0.00001, max: 0.05, default: 0.0008, source: 'TODO(presets.md section 5: few small pyrite cubes in the Keokuk photos ref-16 and ref-19; the number is a sim choice)', uncertain: true, scope: 'physical' },
  { key: 'pyriteSpacingCm', label: 'Minimum distance between pyrite crystals', unit: 'cm', min: 0, max: 5, default: 0.6, source: 'TODO(sparse small crystals; sim choice)', uncertain: true, scope: 'physical' },
  { key: 'dolomiteRateScale', label: 'Dolomite growth velocity at 25 °C for a driving force of 1', unit: 'cm per 1000 yr', min: 0.0001, max: 10, default: 0.0012, source: 'TODO(no source: no dolomite growth velocity was opened; a sim choice that gives crystals of a few mm in 6 x 10^4 yr at 65 °C)', uncertain: true, scope: 'physical' },
  { key: 'dolomiteEaKJ', label: 'Activation energy of dolomite growth', unit: 'kJ/mol', min: 10, max: 120, default: 50, source: 'TODO(no source in docs/research: sim choice, carbonate growth is of order tens of kJ/mol, not verified)', uncertain: true, scope: 'physical' },
  { key: 'dolomiteNucleation', label: 'Dolomite nucleation density on quartz and wall', unit: 'seeds per cell of growth', min: 0.00001, max: 0.2, default: 0.001, source: 'TODO(presets.md section 5, ref-16: a crust on some of the quartz; the number is a sim choice)', uncertain: true, scope: 'physical' },
  { key: 'dolomiteSpacingCm', label: 'Minimum distance between dolomite crystals', unit: 'cm', min: 0, max: 3, default: 0.3, source: 'TODO(a crust of close crystals; sim choice)', uncertain: true, scope: 'physical' },
  { key: 'nucleationDensity', label: 'Nucleation density', unit: 'seeds per cell of growth', min: 0.005, max: 1, default: 0.0512, source: 'TODO(no source, cosmetic)', uncertain: true, scope: 'physical' }, // hill-climb cycle 2, see hillclimb/log.md (was 0.02)
  { key: 'secondaryNucleation', label: 'Secondary nucleation on crystal surfaces', unit: 'seeds per surface cell of growth', min: 0, max: 1, default: 0.8, source: 'ArduinRode2025 (sugary quartz), Sunagawa1999 (nucleation recurs at high sigma), numerical', uncertain: true, scope: 'physical' },
  { key: 'secondarySqz', label: 'S_qz above which secondary nucleation starts', unit: 'S_qz', min: 1, max: 10, default: 3, source: 'Sunagawa1999 (qualitative), numerical', uncertain: true, scope: 'physical' },
  { key: 'growthDispersion', label: 'Growth rate dispersion: log-normal sigma of the per-crystal quartz growth rate factor', unit: 'ln units', min: 0, max: 0.8, default: 0.35, source: 'Randolph1977, Garside1976, Zumstein1987, Ulrich1989, Ristic1990 (rate spread between crystals of one size; the magnitude is from memory, see docs/sim-model.md), numerical', uncertain: true, scope: 'physical' },
  { key: 'lateNucleation', label: 'Late secondary nucleation on crystal surfaces at any supersaturation', unit: 'seeds per surface cell of growth', min: 0, max: 0.2, default: 0.01, source: 'Garside1980 (secondary nucleation rate is a power law of the supersaturation, nonzero above 1), numerical', uncertain: true, scope: 'physical' },
  { key: 'secondaryConeDeg', label: 'Cone half angle of secondary nuclei around the crystal surface normal', unit: '°', min: 30, max: 90, default: 90, source: 'ArduinRode2025 (randomly oriented sugary quartz), numerical', uncertain: true, scope: 'physical' },
  { key: 'cAxisConeDeg', label: 'c-axis cone half angle around the wall normal', unit: '°', min: 10, max: 90, default: 50, source: 'Kolmogorov1949 (initial orientations are free)', uncertain: true, scope: 'physical' }, // hill climb proposed 18 (cycle 2), kept at 50: a narrow cone pre-orients crystals and hides the geometric selection the survivor targets ask for
  { key: 'colloidGelGL', label: 'Colloid load above which the sol gels in place instead of settling in a stage with fluid', unit: 'g/L', min: 0.5, max: 30, default: 10, source: 'Iler1979 pp.220, 225, 365; Siahpoosh2011 (3 wt% minimum gel); docs/research/opal-banding-thresholds.md 2.2 and 4.2 (c_gel 1 wt%, range 0.5 to 30 g/L, INFERRED)', uncertain: true, scope: 'physical' },
  // bulk colloid reservoir (issue 79, src/sim/bulkFluid.ts); OBT = docs/research/opal-banding-thresholds.md
  { key: 'bulkExchangePerKyr', label: 'Exchange of the cavity fluid with the inflow (reservoir turnover) in a stage with fluid', unit: 'per 1000 yr', min: 1, max: 5000, default: 100, source: 'PROXY: no source gives a reservoir turnover (rechargePerKyr is the relaxation of wall cells, not this). Presets set it from q = 2.65e6 f / (dC T), docs/sim-model.md "Exchange rate per preset"; groundwater analogue ArduinRode2025 pp.712, 717; issue 79', uncertain: true, scope: 'physical' },
  { key: 'colloidSettleYears', label: 'Settling time of a fully flocculated sol in a stage with fluid', unit: 'yr', min: 0.003, max: 1, default: 0.1123, source: 'PROXY: Metin2010 (salted sols separated as a sediment within days to 41 days, MEASURED, lab; default 41 days); Stokes settling of flocs in hours to weeks (INFERRED), OBT 2.2', uncertain: true, scope: 'physical' },
  { key: 'sedimentPorosity', label: 'Porosity of the settled sol layer in a stage with fluid', unit: '0..1', min: 0.3, max: 0.8, default: 0.5, source: 'PROXY: OBT 2.2 (mass per episode with porosity 0.5, a guess); particle density 2000 kg/m3 (INFERRED, OBT 2.2)', uncertain: true, scope: 'physical' },
  // fluid chemistry and the sol (issue 52, src/sim/fluid.ts); OBT = docs/research/opal-banding-thresholds.md
  { key: 'solParticleNm', label: 'Sol particle diameter for the Ca and Mg flocculation limits in a stage with fluid', unit: 'nm', min: 5, max: 24, default: 8, source: 'Tobler2009, Tobler2013 (primary particles about 8 nm, MEASURED, OBT 2.2 and 3); range = the 5 to 24 nm of Iler1979 Fig. 4.17b; particles grow larger when hot (Iler1979 p.175)', uncertain: true, scope: 'physical' },
  { key: 'nucleationBarrierKT', label: 'Nucleation barrier at the sol threshold S_crit in a stage with fluid', unit: 'kT', min: 22, max: 30, default: 23.5, source: 'Weres1980 Table 3.1, eq. 2.17.1 (crossover between the homogeneous runs at 16.8 to 23.1 kT and the heterogeneous runs at 23.9 to 60.5 kT; 23.5 is the value between them, 25 misplaced the 50 °C heterogeneous run; INFERRED, OBT 1.2 and 3, issue 52)', uncertain: true, scope: 'physical' },
  { key: 'polyvalentCritMM', label: 'Critical Fe3+ and Al3+ concentration for flocculating the sol in a stage with fluid', unit: 'mmol/L', min: 0.1, max: 10, default: 1, source: 'PROXY: Iler1979 p.379 (polyvalent metals coagulate silica at very low concentration; the one number is Cu at 1e-3 M at pH 5.2), MoxonPalyanova2020 p.11 (Fe3+ at 0.18 to 0.72 mM had no visible effect), OBT 2.1, 4.2', uncertain: true, scope: 'physical' },
  { key: 'flocExponent', label: 'Power of the coagulation rate in the salt concentration below the critical one, in a stage with fluid', unit: '-', min: 2, max: 12, default: 6, source: 'vanderLinden2015 Table 1 (gelation time of silica against NaCl: exponent -5.67 to -6.60 in five series, MEASURED; use for Ca, Mg, Fe and Al INFERRED); range = the -2 to -12 it quotes for other colloids; OBT 10', uncertain: true, scope: 'physical' },
  { key: 'sealThicknessCm', label: 'Lining thickness at which wall permeability halves', unit: 'cm', min: 0.2, max: 20, default: 1.236, source: 'Enhydro-WP (no quantitative criterion)', uncertain: true, scope: 'physical' }, // hill-climb cycle 4, see hillclimb/log.md (was 4)
  { key: 'druseTransmission', label: 'Fraction of the wall permeability that reaches fluid through a crystal druse', unit: '0..1', min: 0, max: 1, default: 0.05, source: 'Cartwright2026 (supply limit), numerical', uncertain: true, scope: 'numerical' },
  { key: 'sealExponent', label: 'Permeability decline exponent', unit: '-', min: 1, max: 4, default: 2, source: 'numerical', uncertain: true, scope: 'numerical' },
  { key: 'sealThreshold', label: 'Mean wall permeability below which the geode counts as sealed', unit: '0..1', min: 0.01, max: 0.5, default: 0.15, source: 'numerical', uncertain: true, scope: 'numerical' },
  { key: 'rateScale', label: 'Growth rate calibration factor over the literal Rimstidt and Barnes rate', unit: 'x', min: 1, max: 200, default: 30, source: 'Rimstidt1980 (units uncertain), docs/sim-model.md', uncertain: true, scope: 'numerical' },
  { key: 'quartzRateFactor', label: 'Faceted growth rate relative to fibrous growth', unit: 'x', min: 0.1, max: 1, default: 0.89, source: 'Sunagawa1999 (qualitative)', uncertain: true, scope: 'numerical' }, // hill-climb cycle 2, see hillclimb/log.md (was 0.8)
  { key: 'depletionPpm', label: 'Depletion factor: silica removed per cell of deposit', unit: 'ppm', min: 50, max: 20000, default: 1500, source: 'Heaney1995 (tip depletion), numerical', uncertain: true, scope: 'numerical' },
  { key: 'rechargePerKyr', label: 'Wall recharge rate at full permeability', unit: 'per 1000 yr', min: 0.01, max: 5, default: 0.4, source: 'Cartwright2026 (supply limit), numerical', uncertain: true, scope: 'numerical' },
  { key: 'diffusionAlpha', label: 'Diffusion number per iteration', unit: '-', min: 0.02, max: 0.166, default: 0.16, source: 'numerical', uncertain: false, scope: 'numerical' },
  { key: 'diffusionIters', label: 'Diffusion iterations per step', unit: '-', min: 1, max: 64, default: 12, source: 'numerical', uncertain: false, scope: 'numerical', integer: true },
  { key: 'yearsPerStep', label: 'Simulated years per step', unit: 'yr', min: 20, max: 20000, default: 1000, source: 'numerical', uncertain: false, scope: 'numerical' },
  { key: 'gridN', label: 'Grid cells per axis', unit: 'cells', min: 96, max: 192, default: 128, source: 'numerical', uncertain: false, scope: 'numerical', integer: true, multipleOf: 8 },
  { key: 'irradiationDose', label: 'Irradiation dose (relative)', unit: '0..1', min: 0, max: 1, default: 0.5, source: 'Sawakuchi2005 (uncertain)', uncertain: true, scope: 'physical' },
  { key: 'feScale', label: 'Fe in quartz scale', unit: 'x', min: 0, max: 3, default: 1, source: 'RPC2013 (uncertain)', uncertain: true, scope: 'physical' },
  { key: 'alScale', label: 'Al in quartz scale', unit: 'x', min: 0, max: 3, default: 1, source: 'Rezaee (uncertain)', uncertain: true, scope: 'physical' },
  { key: 'heatTreatmentC', label: 'Heat treatment temperature (0 = off)', unit: '°C', min: 0, max: 600, default: 0, source: 'Cheng2020', uncertain: false, scope: 'display' },
  { key: 'yearsPerSecond', label: 'Geologic time per second of display', unit: 'yr/s', min: 1e3, max: 1e6, default: 1e4, source: 'section 8 (very uncertain)', uncertain: false, scope: 'display' },
] as const satisfies readonly ParamDef[];

export type ParamKey = (typeof PARAMS)[number]['key'];
export type ParamValues = Record<ParamKey, number>;
export type ParamOverrides = Partial<ParamValues>;

/**
 * A value moved onto the schema's grid: clamped to [min, max], rounded to an integer for integer parameters and to the nearest multiple
 * of `multipleOf` that lies inside the range. UIs call it so that a slider or a typed number can never produce a value that
 * resolveParams rejects.
 */
export function snapParam(d: ParamDef, value: number): number {
  let v = Math.min(d.max, Math.max(d.min, value));
  if (d.multipleOf) {
    const m = d.multipleOf;
    v = Math.round(v / m) * m;
    if (v > d.max) v -= m;
    if (v < d.min) v += m;
  } else if (d.integer) v = Math.round(v);
  return v;
}

const BY_KEY = new Map<string, ParamDef>(PARAMS.map((p) => [p.key, p]));

export function paramDef(key: string): ParamDef {
  const d = BY_KEY.get(key);
  if (!d) throw new Error(`unknown parameter "${key}"`);
  return d;
}

export function defaultParams(): ParamValues {
  const out: Record<string, number> = {};
  for (const p of PARAMS) out[p.key] = p.default;
  return out as ParamValues;
}

/**
 * Merge layers (a preset's own overrides, then the caller's) over the defaults. Unknown keys and out-of-range
 * values throw, so hill climbing can never leave the published range. gridN must be a multiple of 8 (workgroup size).
 */
export function resolveParams(...layers: (ParamOverrides | undefined)[]): ParamValues {
  const out: Record<string, number> = { ...defaultParams() };
  for (const layer of layers) {
    if (!layer) continue;
    for (const [key, v] of Object.entries(layer)) {
      if (v === undefined) continue;
      const d = paramDef(key);
      if (!Number.isFinite(v) || v < d.min || v > d.max) throw new RangeError(`parameter ${key}=${v} is outside [${d.min}, ${d.max}]`);
      if (d.integer && !Number.isInteger(v)) throw new RangeError(`parameter ${key} must be an integer`);
      out[key] = v;
    }
  }
  for (const d of PARAMS as readonly ParamDef[]) if (d.multipleOf && out[d.key] % d.multipleOf !== 0) throw new RangeError(`${d.key} must be a multiple of ${d.multipleOf}`);
  return out as ParamValues;
}

/** Parameters hill climbing may move. */
export const tunableKeys = (): ParamKey[] => PARAMS.filter((p) => p.uncertain).map((p) => p.key);
