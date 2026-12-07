// The septarian with a second cavity event (issue 55): halfway through the white calcite stage a narrow crack network of its own opens,
// cutting the earlier lining or not. Shared by tests/events.test.ts (CPU plan) and tests/eventCheck.ts (GPU run).

import { getPreset } from '../src/sim/presets';
import type { Preset } from '../src/sim/presets/types';

export function eventPreset(cutsDeposits: boolean): Preset {
  const base = getPreset('septarian');
  return {
    ...base,
    stages: base.stages.map((s, i) =>
      i === 2
        ? { ...s, rupture: { atFrac: 0.5, cutsDeposits, src: 'test', open: { scaleCm: 7, crack: { partition: { random: 8 }, widthCm: 0.3, taperExp: 0.2, reachFrac: 0.95, coreRadiusCm: 0, openFrac: 0.5 } } } }
        : s,
    ),
  };
}
