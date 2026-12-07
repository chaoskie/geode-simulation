# Hydrothermal veins and vugs: domain spec

Research step for issue #50 (part of #21, design in `docs/geology-roadmap.md`, where the row "Veins and vugs" is the highest-effort formation and has no photo targets yet). Nothing here is coded. It says what a vein is, which numbers are known and how well, how the domain would map onto the current sim (`docs/sim-model.md`), and how to build it in issue-sized steps.

## How to read this page

Same access levels as `docs/research/pressure-temperature.md` ("How to read this page"): **full text read**, **secondary, full text read**, **abstract only**, **bibliographic record only**, **not obtained**, **from memory**. A number without a source key is either computed from this repo's code (marked "computed") or from memory (marked "memory"). Memory items are not to be coded before a check.

What this research could not do: the veins literature that matters most here is mostly paywalled (Simmons and Christenson 1994, Dong et al. 1995, Hedenquist et al. 2000, Simmons et al. 2005, the bladed calcite paper of Moncada et al. 2012). The two papers read in full are an open-access-style author manuscript on a Turkish epithermal vein system and a publisher PDF held in a university repository on blocky quartz veins in metamorphic rock. They cover geometry, textures, boiling trigger and flow rate. They do not cover bladed calcite habit, crack-seal increment sizes or epithermal flow rates; those stay open (see "Unresolved").

## Source overview

| Key | Source | Used for | Access level |
|---|---|---|---|
| [Gulyuz2018] | Gulyuz N., Shipton Z.K., Kuscu I., Lord R.A., Kaymakci N., Gulyuz E., Gladwell D.R. (2018) Repeated reactivation of clogged permeable pathways in epithermal gold deposits: Kestanelik epithermal vein system, NW Turkey. *J. Geol. Soc.* doi:10.1144/jgs2017-039 | vein dimensions, textures (comb, cockade, colloform, pseudo-bladed), boiling trigger, episodic reopening | **full text read** (author submitted manuscript from a university repository, text layer of the PDF, tables checked) |
| [Okamoto2009] | Okamoto A., Tsuchiya N. (2009) Velocity of vertical fluid ascent within vein-forming fractures. *Geology* 37, 563-566. doi:10.1130/G25680A.1 | flow rate in a vertical vein, blocky vein textures, crack-seal layering | **full text read** (publisher PDF from a university repository). Metamorphic setting, not epithermal. |
| [MoncadaBodnar2012] | Moncada D., Bodnar R.J. (2012) Gangue mineral textures and fluid inclusion characteristics of the Santa Margarita Vein, Guanajuato. *Cent. Eur. J. Geosci.* 4, 300-309. doi:10.2478/s13533-011-0057-8 | temperature and salinity of a boiling epithermal vein | **abstract only** (paywalled page; the reference list was also read and is the origin of the bibliographic keys below) |
| [Moncada2012] | Moncada D., Mutchler S., Nieto A., Reynolds T.J., Rimstidt J.D., Bodnar R.J. (2012) Mineral textures and fluid inclusion petrography of the epithermal Ag-Au deposits at Guanajuato, Mexico. *J. Geochem. Explor.* 114, 20-35. doi:10.1016/j.gexplo.2011.12.001 | the paper the brief names for bladed calcite | **bibliographic record only** (Crossref, OpenAlex: closed access). Not opened. |
| [Ramsay1980] | Ramsay J.G. (1980) The crack-seal mechanism of rock deformation. *Nature* 284, 135-139. doi:10.1038/284135a0 | crack-seal definition | **abstract only** (one paragraph on the journal page) |
| [Bons2000] | Bons P.D. (2000) The formation of veins and their microstructures. *J. Virtual Explorer* 2, paper 4. doi:10.3809/jvirtex.2000.00007 | vein types, transport modes | **abstract only** (landing page; the full paper is in the journal viewer, not fetched) |
| [Bons2012] | Bons P.D., Elburg M.A., Gomez-Rivas E. (2012) A review of the formation of tectonic veins and their microstructures. *J. Struct. Geol.* 43, 33-62. doi:10.1016/j.jsg.2012.07.005 | review of vein microstructures | **bibliographic record only** (closed access, publisher page returned 403). Not opened. |
| [Wiki-Vein] | Wikipedia, "Vein (geology)" | vocabulary: open-space filling, crack-seal | full text read. Tertiary, flagged by Wikipedia itself as needing citations; used for definitions only. |
| [Dong1995] | Dong G., Morrison G., Jaireth S. (1995) Quartz textures in epithermal veins, Queensland. *Econ. Geol.* 90, 1841-1856 | the standard quartz texture classification | **bibliographic record only** (listed in [MoncadaBodnar2012] and [Gulyuz2018]; OpenAlex: closed). Not opened. |
| [Simmons2005] | Simmons S.F., White N.C., John D.A. (2005) Geological characteristics of epithermal precious and base metal deposits. *Econ. Geol. 100th Anniv. Vol.*, 485-522 | epithermal setting (see also `presets.md`, snippet) | **bibliographic record only** here |
| [Hedenquist2000] | Hedenquist J.W., Arribas A., Gonzalez-Urien E. (2000) Exploration for epithermal gold deposits. *Rev. Econ. Geol.* 13, 245-277 | epithermal setting | **bibliographic record only** |
| [SC1994] | Simmons S.F., Christenson B.W. (1994) Origins of calcite in a boiling geothermal system. *Am. J. Sci.* 294, 361-400 | boiling and calcite | **not obtained** (see `pressure-temperature.md`) |
| [Etoh2002] | Etoh J., Izawa E., Watanabe K., Taguchi S., Sekine R. (2002) Bladed quartz and its relationship to gold mineralization in the Hishikari deposit. *Econ. Geol.* 97, 1841-1851 | bladed quartz after calcite | **bibliographic record only** (title in the [MoncadaBodnar2012] reference list) |
| [IF97] | IAPWS-IF97, as coded in `src/sim/water.ts` | boiling point for depth (computed) | see `pressure-temperature.md` |

Tried and not opened (so they are not sources): the MDPI paper on noncrystalline silica in sinters and quartz veins (Taksavasu et al. 2018, *Minerals* 8, 331), a Geophysical Research Letters paper on incomplete crack sealing in quartz veins (2022), a HAL copy of Renard et al. 2005 on crack-seal patterns, and a repository copy of the 2017 La Luz boiling paper. The publishers' servers refused an automated fetch (HTTP 403, a robot check, a timeout); these were not pursued further. They are the first things the maintainer should open by hand. USGS Bulletin 1666 (Mosier et al. 1986, 215 vein districts) was found, but only its abstract page is open here; its tables might give vein size statistics and were not read.

## 1. What a vein is

**Definition** [Wiki-Vein, Bons2000 abstract]: a sheet-like body of minerals precipitated from an aqueous fluid in a fracture. Forming a vein is two steps: transport of the material to the fracture (diffusion, Darcy flow, or mobile hydrofractures) and precipitation of the mineral. [Bons2000] sorts vein structures by macroscopic shape, by microscopic texture (fibrous, blocky) and by growth direction (syntaxial, antitaxial).

**Open-space filling versus crack-seal** [Wiki-Vein]: in open-space filling, crystals grow from the walls into a fluid-filled gap (epithermal veins, stockworks). In crack-seal growth the rock fractures again and again and each cycle seals with a thin layer ([Ramsay1980] abstract: the walls of the open micro-crack are sealed together by crystalline material; the vein is built from a succession of crack-seal increments). Wikipedia states the open-space regime needs a confining pressure below about 0.5 GPa (3 to 5 km); that figure is Wikipedia's own, with no source given. Epithermal veins are shallower than that (section 2). [Okamoto2009] adds that a blocky vein with euhedral, zoned, double-terminated crystals records crystals suspended in an upward-moving fluid (section 3).

**Textures** (names and definitions as used in [Gulyuz2018], citing Dong et al. 1995 and others, whose papers were not opened):

| Texture | What it is | Reading for the sim |
|---|---|---|
| Comb | quartz crystals perpendicular to the vein wall, growing into open space ([Gulyuz2018]: wall-rock veins of 3 to 26 cm with comb quartz) | what the quartz druse already does on a wall |
| Cockade | isolated wall rock or earlier vein fragments rimmed by fine rhythmic bands of quartz or chalcedony ([Gulyuz2018]) | needs free-floating clasts: out of scope, see section 4 |
| Colloform | fine rhythmic bands of chalcedony ([Gulyuz2018] definition) | the existing banded chalcedony layer, now on planar walls |
| Crustiform | symmetric layers of different minerals parallel to both walls (memory; [Gulyuz2018] uses "colloform to crustiform quartz" without defining it) | a symmetry check on a two-walled domain |
| Pseudo-bladed | quartz or chalcedony aggregates replacing bladed or platy calcite along the original crystal outlines, "immediately after the boiling and removal of CO2" ([Gulyuz2018]) | a replacement step on a calcite habit (section 4, step V6) |
| Saccharoidal | quartz replacing massive granular carbonate, sugar-like ([Gulyuz2018]) | not needed |
| Blocky, equant (sugary) | equant grains, sizes under 0.01 to 1.6 mm, double-terminated, concentric zoning ([Okamoto2009]) | crystals nucleated in the fluid, not on a wall: not in the sim |
| Fibrous, stretched crystal | diffusion-fed, or crack-seal with wall-attached crystals ([Bons2000] abstract: fibrous textures form by diffusional transport to low-pressure sites; elongate blocky and stretched textures need repeated crack-seal) | not in v1 |

**Bladed calcite and boiling.** [Gulyuz2018] gives the chain "boiling, loss of CO2, platy or bladed calcite, then replacement by quartz or chalcedony" (pseudo-bladed texture) and names pseudo-bladed quartz as typical of low-sulfidation systems. [Etoh2002] names bladed quartz (title only). The habit of bladed calcite (which faces, aspect ratio, blade size, lattice-like intergrowth) is **not verified**: [Moncada2012] and [SC1994] were not opened.

**Vugs** are open pockets inside a vein. Where they come from is not established by an opened source. [Gulyuz2018] gives the geometry that makes them: veins with variable thickness along strike and dip, changing dip at depth (vertically segmented sections), growth and coalescence of small planar segments, thickness decreasing with depth (a flaring-upward geometry). A vug is therefore a locally wide part of the gap that does not seal before the flow stops (memory for the "dilational jog" wording; not read).

## 2. Typical settings and numbers

### Geometry (opened sources)

- Kestanelik, 9 major quartz veins in schist and porphyry, outcrop data ([Gulyuz2018] Table 1): strike length 47 to 510 m (veins 47, 52, 86, 150, 154, 185, 230, 240, 280, 350 m), width 0.6 to 13.6 m, mean dips 43 to 77 degrees. The deepest drill intersection is 90 to 215 m below the present surface. The authors place emplacement in "the very shallowest part of the hydrothermal system" (about 150 m of topographic relief exposed).
- Veins thin with depth and flare upward ([Gulyuz2018]).
- Wall-rock extensional veins around the main veins, with comb quartz normal to the walls: 4 to 26 cm wide near one vein, 3 to 20 cm near another; veinlets too thin to see in hand specimen show inequant granular quartz, which the authors read as opening faster than the crystals grew (citing Ramsay 1980).
- Blocky quartz-albite-calcite veins in Japanese metamorphic rock ([Okamoto2009]): 5 to 100 mm thick, 1 to 10 m long, wall-parallel laminations 0.5 to 5 mm thick separated by sharp boundaries (read by the authors as multiple crack-seal events with fluids of different composition), quartz grains under 10 micrometres to 1.6 mm, aspect ratio 1 to 3 (mean 1.5 to 1.7).
- Crack-seal increment size: **not found in an opened source**. Memory: tens of micrometres up to about a millimetre per increment. Do not use as a number.

### Temperature, depth, boiling

- Santa Margarita vein, Guanajuato ([MoncadaBodnar2012] abstract): fluid inclusion homogenization temperatures 184 to 300 degrees C, salinity 0 to 5 wt% NaCl; boiling seen in most samples from inclusions and quartz or calcite textures; vapour-rich-only inclusions ("flashing") correlate best with high gold grade.
- `presets.md` already records epithermal ore deposition at about 150 to 300 degrees C, shallower than 1.5 km, salinity under about 5 wt% NaCl eq. ([Simmons2005], snippet).
- Boiling trigger, a pressure drop: [Gulyuz2018] says that when the pressure drops suddenly (for example by faulting or fracture dilation) the fluid boils, base metals precipitate deeper and precious metals and gangue shallower "until the open spaces are sealed, and fracture permeability is occluded or lost". It connects that to co-seismic rupture, and sealing as interseismic ("repeated reactivation of clogged pathways"). The authors cite Sanchez-Alfaro et al. 2016 for boiling triggered by small earthquakes (not read).
- **Boiling point for depth (computed, pure water, hydrostatic, density of the water column from IF97, `src/sim/water.ts`)**: 150 degrees C at 41 m (4.8 bar), 200 degrees C at 165 m (15.6 bar), 250 degrees C at 463 m (39.8 bar), 280 degrees C at 784 m (64.2 bar), 300 degrees C at 1087 m (85.9 bar). This is the shape of the Haas curve used in the epithermal literature; it was not compared with Haas 1971 (not opened). CO2 and salinity push boiling deeper and are not in it. The sim's boiling rule (`Stage.boiling`, `sim-model.md`) already gives the boiling temperature and steam fraction for a stage with a depth track, so no new physics is needed for the boiling level itself.

### Flow direction and rate

- Direction: upward in vertical veins (hydrothermal ascent, [Okamoto2009] throughout; [Gulyuz2018] "epithermal fluids rise from depth along structural pathways").
- Rate, one opened number: [Okamoto2009] infers 10^-2 to 10^-1 m/s upward fluid velocity for blocky vein formation at 300 degrees C and 0.25 GPa (water density 0.91 g/cm3, viscosity 1.3e-4 Pa s). It comes from settling theory for quartz crystals of 0.27 to 1.58 mm (terminal velocity 0.09 to 0.30 m/s), reduced by crystal fraction (0.01 to 0.08 m/s at 10 to 20 vol% crystals). It is a model inference for one vein type, in a mobile-hydrofracture setting at 0.25 GPa (roughly 9 km at lithostatic pressure, my arithmetic), and an upper bound for epithermal flow. The same paper states that the time scale of crack sealing cannot be determined independently from total flux (the introduction).
- Consequence for the sim: a fracture 10 cm tall at 1e-2 m/s is traversed in 10 s. A step is years. The fluid is therefore always in a steady flow state within a step; the sim cannot time-march advection at the real velocity (section 3, "Flow").
- Epithermal upflow rates, aperture of open veins, vug sizes: **not found in an opened source**. Left open.

### Growth rate at vein temperature (computed from this repo's calibration)

The repo's quartz calibration (`sim-model.md`, "Time calibration": 5.4e-8 cm/yr literal at 25 degrees C, rate scale 30, Arrhenius Ea 49.8 kJ/mol) gives about 1.6e-6 cm/yr at 25 degrees C and 120 ppm excess; the Arrhenius factor to 250 degrees C is about 5700, so about 9e-3 cm/yr at the same excess. A 1 cm quartz layer takes order 100 years. The thunderegg preset already runs at the lowest `yearsPerStep` (20, the range minimum) for its hot stages (`sim-model.md`, "Thunderegg preset"), and the roadmap risk list says high-temperature kinetics hit the 0.5 cell per step cap unless the step is 5 to 20 years. A vein stage at 200 to 280 degrees C needs a step of 1 to 5 years, so the `yearsPerStep` range minimum (20 now) must go down (a range change, not a behaviour change).

## 3. Mapping onto the sim

### Domain geometry: a slab window with an open planar fracture

Today (`cavity.ts`): a host nodule in a cubic box, an enclosed cavity inside, outside air beyond, recharge from the wall (permeability through the lining).

Proposed `fracture` cavity shape (an additive branch, like `crack` and `cauliflower`, a pure function of position and seed):

- Axes: x normal to the fracture plane, y up (+Y is up in the sim, which also makes flow upward), z along strike. The box is cubic and stays cubic. A 12 cm box at n = 128 gives a cell of 0.94 mm; a mean aperture of 2 to 4 cm (21 to 43 cells) sits inside both the Kestanelik wall-rock veins (3 to 26 cm) and the Japanese veins (0.5 to 10 cm). The window is a few-centimetre-thick cut out of a vein that is metres to hundreds of metres long: the sim shows a local slice, not a vein.
- Cavity: `|x - x_mid(y, z)| < w(y, z) / 2`. Mean aperture `w0`; wall roughness as low-frequency value noise on both walls independently (the existing `noiseAmp`, `noiseFreq`); a linear flare `w(y) = w0 (1 + flare (y / L - 0.5))` for the upward-widening geometry of [Gulyuz2018]; and 0 to 3 vugs, each an ellipsoid of radii 1 to 3 cm centred on one wall that bulges the gap locally (dimensions are sim choices; no vug-size source). Everything else in the box is host. Seed picks vug positions and noise phases.
- Boundary conditions: **flow-through, not wall recharge.** Row y = 0 is the inflow face (concentration `c_in` from the preset, as today's pulses), row y = n - 1 the outflow face (zero gradient). The host is tight: wall permeability for supply is 0 in a vein stage (a stage option, default as today). The x and z box faces stay no-flux (`inBounds` already skips them in `diffuse.wgsl`). A buffer of a few cells at each end where nucleation is switched off, so the end faces do not grow plugs that are an artefact of the box. The roadmap invariant "new cavities are enclosed (no fluid cell touches Outside)" must be restated for this shape as "the cavity touches Outside only at the two port faces".
- A crack-seal run changes the geometry mid-run (section "New: reopening events").

### What the existing kernels reuse

| Need | Reuse | Note |
|---|---|---|
| Colloform and crustiform banding | `growth` layer regime, regime blending, timeline pulses and oscillator, banded materials (chalcedony, opal-CT) | planar wall: bands are already wall-parallel; gravity layering and water-level bands are irrelevant for a vertical fracture |
| Comb quartz | wall quartz nucleation, secondary and late nucleation, Wulff polyhedron growth, geometric selection | selection on a planar wall is the classical comb-quartz mechanism |
| Boiling level | `Stage.depthM`, `Stage.boiling`, `water.ts`, steam fraction, silica concentration by flashing | the vein chooses its depth: 150 to 1100 m for 184 to 300 degrees C (computed above) |
| Calcite crystals | `calciteHabit`, calcite nucleation, `velCal`, calcite drive from a boiling flush (`calciteGain`, a proxy, unsourced) | the habit is new |
| Fringe | `calciteFringe` layer phase | not geologically needed for veins, may be useful for a carbonate wall lining |
| Determinism, hash, export, metrics, check page | unchanged | new metrics for the vein (below) |

### What is new

1. **Directional flow (advection).** Today's transport is Jacobi diffusion plus a wall recharge relaxation. A vein needs inflow at one end. Because the real transit time (seconds to minutes) is far below a step (years), a time-marching upwind scheme (Courant limit of one cell per iteration) cannot reach steady state in a step without hundreds of iterations. The proposal is a **steady-state sweep along y**, one pass per step: for each (x, z) column, from the inlet, `c_j = (c_{j-1} + beta_j c_eq,j) / (1 + beta_j)`, with `beta_j` the uptake of cell j (kinetic plus depletion) per pore volume passed; one thread per column, deterministic, no atomics. Flow velocity in the sim becomes a dimensionless "pore volumes per step" and the aperture dependence follows from conservation (`v w` constant along y, so flow is fastest where the gap is narrow, the cubic-law refinement `v` proportional to `w^2` is a second step). Unlike today's model, mass can be conserved in a flowing vein (deposit equals inflow minus outflow); a mass balance check is a natural test. The sweep is an addition: stages without flow keep today's kernels and hashes.
2. **Reopening events (crack-seal).** A new timeline track of discrete events: at a step, a planar slab of cells (at the wall-vein interface for crack-seal proper, or on the median plane for a median-line crack) of thickness `eventWidthCm` turns back into fluid, `born` reset, the lining thickness reduced. Cut crystals: crystals on that surface keep their ids and their Wulff polyhedra, so a reopened cell inside an old crystal's polyhedron is re-won by it, which looks like syntaxial overgrowth (stretched crystals, the [Ramsay1980] picture); cells that no crystal contains regrow by fresh nucleation. Whether that is the right rule is open (section 5). Events carry a pressure drop and so can trigger a boiling episode with the existing `boiling` stage option. [Gulyuz2018] ties exactly this (dilation, pressure drop, boiling, sealing) together.
3. **Bladed calcite habit.** A new entry in the crystal shape table (after the table exists): a plate or blade, much longer in one direction than the other, from the existing calcite lattice constants (`crystalShape.ts`). The face set, the aspect ratio and the lattice-like branching of blades are not sourced (section 5); the code already has the rhombohedron and the scalenohedron, so the first version can use a high aspect ratio of an existing form and be labelled as a sim choice. Nucleation: dense on walls during a boiling flush, plus secondary nucleation on blade faces at an angle for the lattice look.
4. **Replacement.** Pseudo-bladed quartz is a calcite-to-silica replacement at fixed outline ([Gulyuz2018]). The sim has no replacement step (the Keokuk preset replaces from the rim only by growth order, not by material change). Step V7 below makes it optional.
5. **Adularia.** Monoclinic KAlSi3O8, rhombic crystals in low-sulfidation veins; [Gulyuz2018] notes it is "a common mineral in low sulphidation systems" but did not find it in the Kestanelik veins. The habit, the solubility and the temperature range are memory. It needs the mineral table (`src/sim/minerals.ts`, `geology-roadmap.md`), not built yet.
6. **Sulfides** (pyrite, sphalerite, galena as the accessory phases of [Gulyuz2018]) later via the mineral table: materials 14 and 16 are already reserved in the roadmap data contract. A second transported solute is needed for any real sulfide control; out of scope, as in the roadmap.
7. **Metrics.** Aperture profile along y, fraction sealed per height (does the inlet seal first, as high flux and high supersaturation suggest, or the outlet?), flow reduction (`1 - permeability` equivalent through the gap), comb crystal count and size per wall, band symmetry across the median (crustiform), vug filling fraction. Science targets in `hillclimb/targets.json` would follow the photo targets.

### Photo targets the maintainer would need

`reference/` has none for veins (the catalogue is geodes, thundereggs, septarian and celestine). Needed, local only like the other reference photos, with the catalogue fields of `reference/README.md` (Shows, Locality / preset, Authenticity, View, Lighting, Target) and, for these, a **scale bar or a stated width** (without it aperture cannot become a target):

1. A polished or sawn section across a banded epithermal quartz vein, both walls visible, crustiform (symmetric) layers of chalcedony and quartz: banding, symmetry, layer thickness against vein width.
2. Comb quartz in an open vein or a vug: crystals normal to the wall, size against vein width.
3. A vug in a vein with a druse (quartz, with calcite or adularia if present): hollow share, crystal size, shape.
4. Bladed calcite, fresh, and lattice-bladed quartz (pseudo-bladed, calcite blades replaced by silica): blade size, spacing, lattice angles.
5. A crack-seal vein in section (wall-parallel laminations with inclusion trails): increment spacing, with scale.
6. A colloform band close-up with a cockade clast (optional, since cockade needs clasts the sim does not make).

Each should come with the locality and its temperature range if known, so the stage tracks can be set.

## 4. Build plan

Steps are issue-sized; each keeps the roadmap invariants (bit-identical existing presets at seed 1, n = 128; `npm test`; every new parameter with a source key and a range; the shader compile time rule). Titles are proposals.

| # | Title | Acceptance |
|---|---|---|
| V1 | Fracture cavity shape (slab, planar gap, flare, vugs) | `fracture` shape in `cavity.ts` as a pure function of position and seed; tests: mean aperture within a cell of the spec, flare and vug count as specified, cavity touches Outside only at the two port faces (replaces the enclosure test for this shape), existing preset grid hashes unchanged (as `tests/cavityCrack.test.ts`) |
| V2 | Open boundaries: inflow and outflow faces, buffer, tight wall | stage option for wall supply 0 and port faces; nucleation off in the end buffers; no-flux elsewhere; a no-growth run holds the inlet concentration along the gap; old presets bit-identical (options default off) |
| V3 | Directional flow sweep along y | sweep kernel (one thread per column); test: at constant uptake the profile matches the analytic exponential decay along y; mass balance (deposit equals inflow minus outflow within a tolerance, written down); deterministic hash; no change for stages without flow |
| V4 | Vein v1 preset without reopening (colloform bands, comb quartz, vug druse) | one preset using only existing materials; runs to the end at n = 128 in the time of the other presets; metrics of section 3 reported; science targets set from the photos once they exist; the sealing order along y is reported, not asserted |
| V5 | Crack-seal reopening events | timeline event track and a `reopen` step; deterministic from the seed; test: event width and plane as specified, cells reset to fluid, a stage's `born` stays monotone per cell after reopening, crystal records stay valid, run twice gives one hash; a preset with 3 or more events shows wall-parallel increments in the born-time section |
| V6 | Bladed calcite from a boiling flush | shape table entry (needs the shape table), dense wall nucleation in a boiling stage, optional secondary nucleation on blades; the habit is labelled as a sim choice until the habit is sourced; a boiling stage visibly flushes calcite blades while the silica band stays unchanged |
| V7 | Optional pseudomorph: silica replaces calcite blades | per-stage option; replaced cells keep the blade outline; mass and `born` rules written; off by default; old presets unchanged |
| V8 | Photo targets and vein science targets | reference photos catalogued, targets in `hillclimb/targets.json`, a science score for the vein preset, a hill-climb run logged |
| V9 | Adularia (mineral table) | after the mineral table exists; habit, solubility and range sourced first |
| V10 | Sulfides in veins (mineral table) | after V9; pyrite first (material 14 is reserved) |

Order: V1, V2, V3 are one chain, V4 the first visible result, V5 and V6 independent after V4, V7 after V6, V8 any time once the photos exist, V9 and V10 wait for the mineral table.

### Risky parts

- **V3, flow and time scale.** The step is years and the transit is seconds, so a steady sweep, not marching, is needed; whether a column sweep is enough in a gap with vugs (cross-column mixing, recirculation in a vug) is untested. A vug is a dead end for a forced flow: its fluid is fed by diffusion, so vugs may fill late or not at all, which is perhaps right physically and perhaps a model artefact. Real mass conservation brings back the pore volume problem (`formation.md` section 1: about 1700 L per 5 cm cavity): the calibration constant between pore volumes and years needs a decision.
- **V3, sealing runaway.** With flow the inlet sees the highest supersaturation and may seal first and starve the rest; the real vein pattern is not read from a source. Needs a `yearsPerStep` of 1 to 5 and the 0.5 cell per step rate cap interacts.
- **V5, reopening cuts crystals.** Crystal records (extents, support distances, alive flags, ids handed out in cell order) assume cells only turn solid, never back to fluid. Turning solid cells to fluid inside crystals touches the `crystal` and `nucleate` assumptions and the final hash guarantees (ids are stable by cell order today). This is the highest-risk step; a first version could restrict events to wall lining layers (no crystals cut) and add the crystal case later.
- **V6, habit unsourced.** Bladed calcite faces and blade size are not verified; coding them first risks a wrong and visible habit. Do not start before the habit is read in a source.
- **V1, scale.** A 12 cm window of a vein that is metres wide: aperture targets from photos need the scale bar; nucleation densities are per cell and calibrated at n = 128 for round geodes, so a planar wall may need preset overrides (roadmap risk 3).
- **Renderer.** Not read for this research: whether the renderer, the distance field and the cut plane assume a roughly spherical, centred nodule is unchecked. A slab with open ends and a far-from-centre cavity may need renderer work (camera, cut plane, outside shading at the ports). It is not in the steps above; it may need its own step.

## 5. Unresolved

1. Sources not opened (paywalled or blocked): [Simmons2005], [Hedenquist2000], [Dong1995], [SC1994], [Moncada2012], [Bons2012], [Etoh2002]; Ramsay and Bons only as abstracts. The maintainer or a session with access should read at least [Moncada2012] (bladed calcite), [Dong1995] (texture classes) and [Bons2012] (microstructures) before V6.
2. Bladed calcite habit (faces, aspect ratio, size, lattice angles), calcite fractions and CO2 contents: not verified.
3. Crack-seal increment size and event interval: memory only; not found in an opened source.
4. Epithermal flow rate, open-vein aperture and vug size: no opened source. The one flow number [Okamoto2009] is a model inference for a metamorphic vein at 0.25 GPa and an upper bound.
5. Boiling-point-for-depth table is computed from IF97 in this repo, not compared with Haas 1971 and without CO2 or salinity.
6. [Wiki-Vein] statements (the 0.5 GPa and 3 to 5 km limit, the crack-seal timing) are unsourced there; only the definitions are used.
7. Decisions for the maintainer (defaults taken, as in the roadmap): the sim shows a 12 cm window (not a whole vein); the flow axis is +y (upward) only in v1 (downflow and flow along strike later); crack-seal is a v2 event step (V5) and v1 (V4) is a single sealing history; cockade breccias and free clasts are out of scope; pseudomorphs (V7) are optional.
8. The renderer and the Blender export were not read for vein suitability.
9. The roadmap says boiling "is the pressure drop"; here boiling needs a per-stage or per-event pressure input, not a spatial pressure field (a 12 cm window changes pressure by about 0.01 bar). Whether an event should carry its own pressure drop or reuse the stage depth track is open.
