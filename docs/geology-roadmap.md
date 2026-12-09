# Geology roadmap: beyond basalt geodes

Plan for issue #21: more formations, and depth, pressure and heat as inputs. Each step is a GitHub issue (#33 to #50, labelled by area and priority). This page holds the design and the rules every step must keep.

## Order

1. **Thunderegg first, septarian second.** Both need one new piece: a cavity generator for a shrinkage crack network (radial planar gaps widest at the centre, closing toward the rim, optional central void). The thunderegg needs no new mineral; the septarian is the first non-silica layer phase (brown fibrous calcite) and needs the material class table.
2. **Material class table and crystal shape table** replace the hard-coded material ranges (`isSolid` 1 to 6, crystals 5 or 6) and the crystal kind switch. Both refactors must be bit-identical to today's runs.
3. **Depth, pressure and temperature** become optional stage tracks. Pressure only changes CPU-side numbers per step (solubility, boiling, CO2), so no kernel changes. The pressure correction is a ratio against the value at saturation pressure, so existing presets stay bit-identical.
4. **Mineral table** after the two formations, with celestine as the pilot for "a new mineral is data, not code". Non-silica minerals stay driven by stage tracks, as calcite is today; a second transported solute is deferred.

| Formation | Value | Effort | Photo targets |
|---|---|---|---|
| Thunderegg | high, iconic star, unlike anything in the sim | low to medium | ref-26, ref-27, ref-29, ref-30 |
| Septarian | high, a completely different cut face | medium | ref-38, ref-32 |
| Keokuk | medium, close to the quartz geode | low for v1 | ref-13, ref-16, ref-19 |
| Celestine | medium to high visually, thin literature | high (new mineral end to end) | ref-14 |
| Veins and vugs | high for a geology sim | highest (new domain) | none yet |

Veins and vugs: the domain spec, sources and build plan are in `docs/research/veins-vugs.md` (issue #50).

## Formations

### Thunderegg (rhyolite lithophysa)

Staples 1965 (via presets.md), Breitkreuz 2013, Götze 2023. A spherulite grows in hot glass; a cavity opens inside it along symmetric planes, ideally a pyritohedron with 12 inward-projecting pyramids, so a cut shows a 4 or 5 pointed star with exterior ribs at the star points. Infill comes much later: opal at the rim, then banded chalcedony with horizontal water-level bands, then quartz in any void left, at about 150 to 190 °C (Saxony, uncertain).

- The spherulite and cavity opening are pre-history: the generator writes their result at t = 0.
- Cavity: a crack network on a dodecahedral partition. Sector `i` is the face normal `n_i` with the largest `dot(n_i, p)`; the gap to a neighbour `j` is `dot(p, normalize(n_i - n_j))`; a cell is cavity if the smallest gap is below `w(r) = w0 (1 - r/Rc)^k` for `r < Rc`, or `r < r0` (central void). Rotation and jitter come from the seed. Exterior ribs: radius `+ ribAmp exp(-(gap/ribW)^2)`. This construction is our reading of Staples' description, not a published one.
- Needs amorphous silica solubility up to about 200 °C (Fournier and Rowe 1977, `log C = -731/T + 4.52`, mg/kg, 0 to 250 °C), joined to the current van't Hoff law at 75 °C so existing presets below 75 °C do not move.
- At 160 °C the Arrhenius rate is about 500 times the 25 °C rate, so the preset needs a small `yearsPerStep` and short stages.

### Septarian concretion

presets.md section 8. A ferroan calcite concretion cemented at shallow burial (9 to 18 °C, Paxton 2021) cracks with gaps widest at the centre (Pratt 2001; mechanism disputed: syneresis, Hendry 2006; earthquakes, Pratt 2001; overpressure, Astin 1986). Fill (Hendry 2006): a brown fibrous calcite fringe normal to the crack walls, optionally siderite, then yellow ferroan sparry calcite that may leave a central void.

- Same crack generator with a random partition (8 to 16 jittered directions) plus 1 or 2 partial concentric shells.
- The cracks open during the run, at the start of the fringe stage after an idle cementation stage (cavity event, #55).
- New layer material `FibrousCalcite`; calcite crystals seeded on walls, not only on quartz.
- A uniform layer rate closes the narrow outer cracks first and leaves the wide centre open for spar points, so stage tracks suffice.

### Keokuk v1 and celestine

Keokuk (Chowns 1974, Warren 2016): anhydrite nodules (cauliflower outline) replaced from the rim inward by length-slow chalcedony, then quartz coarsening inward. Cavity is a union of 5 to 12 overlapping spheres. Pyrite, dolomite and sphalerite wait for the tables.

Celestine: Sr sulfate replacing Ca sulfate nodules (Anenburg 2014, analogue); {210} spear prisms; blue colour centres bleaching at about 200 °C (Bernstein 1979), which couples to the heat display.

## Depth, pressure and temperature

- **Temperature from depth:** `T = Tsurf + G z` (gradient 15 to 60 °C/km, default 30, needs a source). A stage's own `temperatureC` track wins; depth then sets only pressure.
- **Pressure:** hydrostatic `P = 1 bar + rho_w g z` times a fluid pressure ratio (1 to about 2.6 for lithostatic), clamped to at least `Psat(T)` unless boiling.
- **Quartz solubility versus pressure:** Fournier and Potter 1982, `log m = A + B log V + C (log V)^2` with V the specific volume of water. Used as a ratio, `c_qz(T, P) = Rimstidt(T) * FP(T, V(T,P)) / FP(T, V(T,Psat))`, exactly 1 at saturation pressure. Below 200 °C and 500 bar the effect is a few percent; the large effects of depth come through temperature and boiling. Manning 1994 covers 500 to 900 °C, 5 to 20 kbar: deep veins only.
- **Boiling:** where `P < Psat(T) + pCO2`, from IAPWS-IF97 (regions 1 and 4, coded from the release). T is held at the boiling point, silica rises by the steam fraction, CO2 is lost, which drives calcite (Simmons and Christenson 1994). Visible as a sudden opal or chalcedony band and a calcite flush.
- **Calcite and CO2:** retrograde solubility rising with pCO2 (Plummer and Busenberg 1982). Stages may give carbonate inputs (pCO2 track, Ca-alkalinity scale) instead of a raw calcite drive.
- **Later:** a burial stage's peak T feeds the heat model (`src/render/heat.ts`), turning heat from a display dial into history.

Model hooks: `Stage.depthM?` track (then `temperatureC` optional); `Composition` gains `depthM`, `pressureBar`, `boiling`, `steamFraction`; `packUniform` computes the solubility of each active mineral from `(T, P)` (the `ceq` of its slot in the mineral block); timeline texture row 2 (pressure, depth, boiling, carbonate drive), additive, with old 2-row exports still importing. The user gets depth and gradient dials and a P-T readout per stage.

## Data contract

- **Materials:** ids 0 to 8 keep their meaning (exports, test volumes and hashes depend on them). New materials from 9: FibrousCalcite 9, Siderite 10, Celestine 11, Barite 12, Dolomite 13, Pyrite 14, Goethite 15, Sphalerite 16, Kaolinite 17. At most 32 (`STAT.MAT_WORDS`). `layout.ts` gains a `MATERIALS` table with class flags (SOLID, WALL, CRYSTAL, LAYER, VOID, WATER), generated into the sim header, `distanceField.ts` and `sceneShader.ts`.
- **Crystals:** word 3 stays the shape id. A generated shape table maps shape to mineral, material, a face range (normal, support slot 0 to 2 of words 8 to 10, multiplier; at most 24 faces) and growth ratios. Shapes 0 to 2 keep their meaning. Quartz keeps its fast `qz*` path; everything else goes through the table loop calcite already uses.
- **Mineral table** (`src/sim/minerals.ts`, CPU): solubility, rate (Arrhenius, calibrated like silica), habits, nucleation substrate and density, optics, source. T and P are uniform over the grid, so solubility and rate laws stay in TypeScript; the CPU writes a 4-slot mineral block per step (`UNIFORM_SLOT` 1024; built in issue 46, the block layout and the kernel rules are in docs/sim-model.md, "Mineral table"). Optics go into a uniform array indexed by mineral (3 vec4 per mineral, read with constant indices), with an opaque-metal branch for pyrite.
- **Solutes:** non-silica minerals are driven by stage tracks or a derived saturation index, without transport. One extra transported solute comes later if depletion should shape celestine or barite sizes. Full multi-component transport is out of scope.

## Invariants

- **Determinism:** same preset and seed give the same hash on every run. The crack generator is a pure function of position and seed.
- **Bit-identical refactors:** the material table, shape table and mineral table leave the hash of all four existing presets unchanged and Parana render captures pixel-identical. The carbonate layer and the depth work also leave existing presets unchanged.
- **Data that must not change:** material ids 0 to 8, crystal kinds 0 to 2; old exports still import.
- **Pressure:** `c_qz(T, Psat(T))` equals Rimstidt exactly.
- **New cavities** are enclosed (no fluid cell touches Outside).
- **Parameters:** every new parameter has a source key and a range.
- **Shader compile time:** no new call sites of `crystalRayN`, `crystalTest`, `traceHalf`, `shadeSolid` or `shadeCrystal` (each call site is a full copy for the driver; `fs` has exactly one of each and a test counts them, see docs/renderer.md); new minerals and materials go through table loops; log compile time on every scene shader step.

## Risks

- Shader compile time grows with inlined code; keep everything in table loops.
- High-temperature kinetics hit the 0.5 cell per step cap unless `yearsPerStep` drops to 5 to 20; the supply limit does not scale with T.
- Nucleation densities are per cell, calibrated at n = 128; a smaller box needs preset overrides, or an opt-in per-area normalisation.
- The amorphous silica change (issue 34) moved the Moroccan agate (stages at 90 and 80 °C), not Parana (its 86 °C pulse is quartz only).
- Lattice constants and axis settings are verified (docs/research/pressure-temperature.md, Handbook of Mineralogy and Miyake et al. 1978; celestine cell also checked for #48). Still from memory or a 1983 database only: calcite rate laws and activation energy, and celestine and barite solubility trends.

## Decisions (issue #51, settled by the maintainer)

1. The septarian rupture becomes an event during the run, so it can be watched: a cavity event mechanism that the veins epic reuses (#55). Built: `Stage.rupture` opens the preset's cavity or a crack network of its own in one step at a stage time, optionally cutting earlier deposits; the septarian cements for 10 kyr, then cracks at the start of the fringe stage (docs/sim-model.md "Cavity events").
2. Depth stays a fluid input only. Overpressure cracking is supported only for rapid burial of clay-rich, low-permeability mud or a sealed concretion, never by depth alone (#56, docs/research/presets.md "Crack mechanism and depth"). An opt-in trigger may come later with full-text numbers.
3. No Utah aragonite variant: no published determination of the brown layer exists (#58).
4. opalThreshold and gravityThreshold are numerical proxies: no published value exists (#57, docs/research/formation.md "Opal and gravity banding thresholds"). Replacing them needs a model change, not a number. Done for gravityThreshold and gravityRamp in #52: the flat-band gate (sol threshold S_crit, flocculation from the stage fluid's pH and cations, gel limit; docs/sim-model.md "Flat-band gate").
