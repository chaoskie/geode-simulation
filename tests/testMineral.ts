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
  habits: [3],
  nucleation: {
    primary: { substrate: ['wall'], bare: true, densityParam: 'calciteNucleation', coneParam: 'cAxisConeDeg' },
    spacingParam: 'calciteSpacingCm',
  },
  optics: null, src: 'test only',
};

const s3 = 1 / Math.sqrt(3);
/** An octahedron: eight faces on slot 0. Shape id 3 (the built-in shapes are 0 to 2). */
export const OCTAHEDRON: ShapeDef = {
  id: 3, name: 'octahedron', mineral: 'testite', material: 'Calcite',
  faces: [1, -1].flatMap((x) => [1, -1].flatMap((y) => [1, -1].map((z) => ({ n: [x * s3, y * s3, z * s3] as [number, number, number], slot: 0 as const, mul: 1 })))),
  growth: { ratio: [1, 1, 1], lengthen: false },
};

export const TEST_MINERALS: readonly MineralDef[] = [...MINERALS, TESTITE];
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
