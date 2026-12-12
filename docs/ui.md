# Interface

The user interface is plain TypeScript and CSS in `src/ui/`, no framework. It sits over the canvas of the renderer (`renderer.md`) and drives the simulation (`sim-model.md`). `src/main.ts` boots it unless a capture or automation mode is asked for.

## Modes

| URL | What you get |
|---|---|
| `/` | The interface: start screen, growth, cut. |
| `/?start=parana-amethyst` | The interface, skipping the start screen (also `&seed=N`). |
| `/?auto=1`, `?test=...`, `?preset=...` | No interface and no chrome at all: the bare canvas and the `window.__geode` hooks described in `renderer.md`. The hill-climb and render scripts use these. |
| `&offscreen=1` | Headless capture mode. The interface mirrors read back frames onto the canvas with a 2D context so Playwright can screenshot it. |
| `&scale=0.5` | Fixes the render scale. Without it the interface picks one after the first geode loads (`Renderer.autoScale`). |

## Flow

```
boot -> start -> loading -> growing -> grown -> opening -> opened -> closing -> grown
growing, grown -> loading            regrow (the geode grows again from the start)
growing, grown, opened -> start      new geode
growing -> grown (halt set)          halt: Pause, or a stop at a stage end
grown (halt set) -> growing          resume
```

A halted geode is `grown` with `model.halt` set (`{ stage, stageEnd, time }`); a fully grown one has `halt` null. The cut flow (opening, opened, closing) is the same for both and comes back to the halted `grown`.

- **Start**: title, one paragraph, one card per preset (name, locality, one plain sentence, three colour stripes from the opened look; all in `presetInfo.ts`, which falls back to the preset description for an unlisted id, and a line may only promise what the simulation shows), seed, Start. A calm cut-away of a synthetic volume turns slowly behind it.
- **Growing**: the simulation steps each frame at the chosen speed (years per second, log slider, 1e3 to 1e6) and the renderer shows a live cut-away (x-ray, on by default) whose plane always faces the camera, or the whole nodule with x-ray off. A timeline shows the stages and the simulated age. "Grow to the end" runs the rest as fast as the GPU allows, past any stop. The speed is capped by what the GPU delivers per frame and says so when it is.
- **Pause and stops** (issue 72): Pause halts the run where it is and goes to the cut panel, so the geode can be cracked or sawn as far as it got, to show how it builds up stage by stage. The panel then says "Paused after chalcedony." (at a stage end) or "Paused in chalcedony, at 1.2 million years." and has a Resume button, which grows on from the same state; Regrow still starts again from the beginning. The "Stop" select under the timeline (shown while growing or halted) stops by itself: "at the end" (default), "after every stage", or "after" one stage. The controller caps each batch of steps so the run lands exactly on the stage end step (`stageEndSteps` in `src/sim/timeline.ts`, the same boundaries `sim-check` stops at; pure logic in `stops.ts`). The choice is kept across a regrow, so a regrow with other dials stops at the same stage again. The end of the last stage finishes the run and is never a halt. Halting does not change the simulation: a run halted at every stage end, measured and read back as a cut does, ends in the same state as one grown straight through (`tests/pauseGpu.test.ts`). The halt marks the stage just grown on the timeline (`model.halt.stage`), which a stage highlight can use.
- **Dials** (left panel): temperature offset, burial depth, depth scale, geothermal gradient, silica supply, heat treatment, iron, fluid pulses, cavity size, crystal seed density. Changing one shows a "regrow" badge and applies when you click Regrow, which grows the geode again from the start. Heat treatment is the exception: it has no badge, recolours the crystals at once (amethyst pales near 400 °C, then green and yellow, `research/heat-treatment.md`) and never regrows. The depth dials are honest about what they do for each locality (`dialUse` in `tweaks.ts`): *Burial depth* (0 to 6 km) gives a flat depth to every stage that has no depth track, which is all of the current localities. Their stages carry a temperature track, and a temperature track wins over depth, so burial only raises the fluid pressure (hydrostatic, a few percent more quartz solubility) and never changes the temperature; the dial's own text says so. *Geothermal gradient* only matters for a stage that gives a depth and no temperature, so on a locality without one it is greyed out with "Not used here". *Depth scale* is shown only on a locality that has depth tracks of its own and then also stretches the burial. All three show the "regrow" badge. The dials hide while a cut geode is open; the workshop drawer keeps the same parameter (Colour group), also after a cut.
- **Workshop** (right drawer): every parameter of `src/sim/params.ts`, grouped by category, with unit, range, the default for this preset, a reset, an "uncertain" mark and the source key as a small citation. A parameter that needs a regrow shows "regrow"; `yearsPerSecond` and `heatTreatmentC` apply at once (the controller hands the heat value to `Renderer.setHeat` on every render). Two edits of the preset itself sit on top: the number of fluid pulses (a multiplier on each pulsed stage) and the cavity size (a multiplier on the cavity radii); a third, the burial depth, is the dial above (`Tweaks.burialM`, applied by `buildPreset`). The four depth parameters have their own category, "Depth, heat and pressure", after "Fluid and chemistry": depth scale, geothermal gradient, surface temperature and the fluid pressure ratio. A parameter that cannot act on this locality (no stage takes its temperature from depth, or no stage has a depth, burial included) carries a one-line note and is dimmed.
- **P-T readout** (under the timeline): one line for the current stage, "name: 90 to 60 °C, 420 bar, depth 4.3 km", computed by `stageReadouts` from `compositionAt` at the start and end of each stage with the parameters of the running geode (so it updates after a regrow, not while a dial is pending). Depth appears only for a stage that has one. Hover or focus a stage on the bar to read another stage, click or press Enter to pin it, again to let go; the same text is the stage's tooltip and accessible name.
- **Grown**: a faint dashed outline shows the cut plane. The slider moves it along its normal. Dragging on the geode turns it (switch "Drag" to "Moves the camera" to orbit instead; Alt plus arrow keys also turn the plane). "Face the camera" resets it.
- **Tilt (enhydros only)**: when the finished geode holds trapped water, a third drag mode "Tilts the geode" appears. The rock is opaque, so the geode is then shown as a cut-away window facing the camera; dragging tilts it (right drag rolls the top toward the right, down drag nods it toward you, Alt plus arrow keys do the same) and the bubble moves to the top of the cavity while the water stays level. "Level it" (the link that says "Face the camera" in the other modes) rights it. Cutting rights it first. Details in `renderer.md`, "Enhydro water".
- **Opening**: "Crack it open" (rough, matte) or "Saw and polish" (flat, glossy). The halves open like a book over 1.8 s with an eased camera move to the halves view; then the user can orbit. "Close it again" reverses it, "New geode" returns to the start screen. On an enhydro the water does not vanish at once: a saw holds the water line for a moment, then it falls over a few seconds, and a half keeps only what it can hold (a bowl lying cut face up keeps its water to the rim). The halves keep their own sides when they open: half A, the side the plane normal points into, stays on that side.
- **Info card**: after a cut of a halted geode the heading says "while growing", the hollow zone says how much has filled so far and that the rest is still full of fluid (the view leaves it out so the deposits show), and the time zone says where growth stopped. After a full cut, zone by zone (host rock, rim, agate bands, fibrous calcite, crystals, calcite, celestine, hollow or water pocket, time), generated from `Simulation.metrics()`. The material zones appear only when the material holds more than 1 percent of the hollow. The crystals zone names the kinds that grew (quartz, calcite, celestine) from their volumes, calcite is described as separate crystals (never a coat), and the host zone adds a sentence about the cavity shape where a preset has one (`hostNote`: thunderegg star, septarian cracks, keokuk knobs).
- **Loading** and **fatal** screens: the fatal one covers missing WebGPU, a lost device and a failed simulation start.

## Code

| File | Role |
|---|---|
| `model.ts` | The UI state machine: `reduce(model, event)`, pure. Phases, play and x-ray flags, workshop, info, the halt and the stop choice. |
| `stops.ts` | Where growth stops by itself (`nextStop`, `stepsBeforeStop`) and the halt record (`haltAt`). Pure. |
| `tweaks.ts` | Dials, workshop groups, `buildPreset` (pulses, cavity and burial edit a copy of the preset), pending-change tracking, depth dial relevance (`dialUse`, `paramNote`), P-T readout (`stageReadouts`, `readoutText`). Pure. |
| `plane.ts` | Plane geometry, trackball rotation, the tilt drag (`tiltByDrag`, `xrayPlaneTilted`), outline projection, camera goals (`exteriorGoal`, `halvesGoal`) that frame the geode in the free part of the canvas. Pure. |
| `describe.ts`, `presetInfo.ts`, `format.ts` | Text: zone descriptions from metrics, preset cards, number formatting. |
| `screens.ts`, `hud.ts`, `workshop.ts`, `style.css`, `dom.ts` | Views and styling. They own no state. |
| `controller.ts` | Glue: owns the model, the tweaks and the simulation, steps it per frame, animates the cut, draws the plane outline. |
| `engine.ts` | The interface `main.ts` implements for the controller (`loadSim`, `showBackdrop`, `sim`). |

The pure modules are covered by `tests/ui.*.test.ts`. `node scripts/ui-check.mjs [--sizes 1440x900,390x844] [--preset id] [--flow pause,regrow,depth,keys,close,plane,tilt,crack,newgeode]` drives the real interface headless and writes screenshots to `hillclimb/runs/ui/`; after the cut it prints the "What you see" text of the preset, so the wording can be checked against the opened view. The `pause` flow stops after every stage, saws the halted geode, closes it, resumes, then pauses mid-stage. `--port` picks another port when 5230 is taken.

## Layout

One breakpoint: 760 px wide and below is the phone layout (dials collapse to a button, the dock stacks, the info card becomes a sheet above the dock and starts hidden after a cut). Every control is a native button, slider, radio or `details`, so keyboard and screen readers work; Escape closes the workshop and returns focus.
