// A test-only mineral, to show that a new mineral is a table row plus a shape and needs no kernel code: "testite" grows octahedra
// from a stage track on bare wall, at the carbonate rate. It reuses the Calcite material (no new material id is needed for the test).
// Used by tests/minerals.test.ts (CPU side) and tests/mineralCheck.ts (the same row on the GPU, run by tests/mineralGpu.test.ts).

import type { ShapeDef } from '../src/sim/crystalShape';
import { SHAPES } from '../src/sim/crystalShape';
import { MINERALS, type MineralDef } from '../src/sim/minerals';
import { quartzGeode } from '../src/sim/presets/quartz-geode';
import { flat, stage, type Preset } from '../src/sim/presets/types';

export const TESTITE: MineralDef = {
  id: 'testite', label: 'Testite', material: 'Calcite', growth: 'crystal', solute: 'track', driveTrack: 'testite',
  rate: { kind: 'arrhenius', eaParam: 'calciteEaKJ', scaleParam: 'calciteRateScale', src: 'test' },
  habits: [7],
  nucleation: {
    primary: { substrate: ['wall'], bare: true, densityParam: 'calciteNucleation', coneParam: 'cAxisConeDeg' },
    spacingParam: 'calciteSpacingCm',
  },
  // a brassy opaque metal (pyrite-like): no transmission, F0 about 0.5 (tests/opticsGpu.test.ts draws it)
  optics: { ior: 1.5, sigma: [0, 0, 0], milk: 0, model: 'opaque-metal', f0: [0.62, 0.5, 0.2], src: 'test only (F0 of a brass tint, not a measurement)' },
  src: 'test only',
};
/** The same row with glass optics (calcite model), to draw next to the metal one. */
export const TESTITE_GLASS: MineralDef = {
  ...TESTITE,
  optics: { ior: 1.6, sigma: [0.03, 0.09, 0.28], milk: 0.1, model: 'calcite', src: 'test only' },
};

const s3 = 1 / Math.sqrt(3);
/** An octahedron: eight faces on slot 0. Shape id 7 (the built-in shapes are 0 to 6). */
export const OCTAHEDRON: ShapeDef = {
  id: 7, name: 'octahedron', mineral: 'testite', material: 'Calcite',
  faces: [1, -1].flatMap((x) => [1, -1].flatMap((y) => [1, -1].map((z) => ({ n: [x * s3, y * s3, z * s3] as [number, number, number], slot: 0 as const, mul: 1 })))),
  growth: { ratio: [1, 1, 1], lengthen: false },
};

export const TEST_MINERALS: readonly MineralDef[] = [...MINERALS, TESTITE];
export const TEST_MINERALS_GLASS: readonly MineralDef[] = [...MINERALS, TESTITE_GLASS];
export const TEST_SHAPES: readonly ShapeDef[] = [...SHAPES, OCTAHEDRON];

/** One stage that has only testite (no phase), in the cavity of the quartz geode. */
export const testitePreset: Preset = {
  ...quartzGeode,
  id: 'testite-check',
  label: 'Testite check',
  params: { calciteNucleation: 0.2, calciteSpacingCm: 0.4 },
  stages: [
    stage({
      name: 'testite',
      durationYears: 20_000,
      durationSrc: 'test',
      phases: [],
      minerals: [{ id: 'testite', drive: flat(1, 'test') }],
      temperatureC: flat(25, 'test'),
      silicaPpm: flat(0, 'test'),
    }),
  ],
};
