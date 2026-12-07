# Hydrothermal veins and vugs: domain spec

Research step for issue #50 (part of #21, design in `docs/geology-roadmap.md`, where the row "Veins and vugs" is the highest-effort formation and has no photo targets yet). Nothing here is coded. It says what a vein is, which numbers are known and how well, how the domain would map onto the current sim (`docs/sim-model.md`), and how to build it in issue-sized steps.

## How to read this page

Same access levels as `docs/research/pressure-temperature.md` ("How to read this page"): **full text read**, **secondary, full text read**, **abstract only**, **bibliographic record only**, **not obtained**, **from memory**. A number without a source key is either computed from this repo's code (marked "computed") or from memory (marked "memory"). Memory items are not to be coded before a check.

What this research could not do: the veins literature that matters most here is mostly paywalled (Simmons and Christenson 1994, Dong et al. 1995, Hedenquist et al. 2000, Simmons et al. 2005, the bladed calcite paper of Moncada et al. 2012). The two papers read in full are an open-access-style author manuscript on a Turkish epithermal vein system and a publisher PDF held in a university repository on blocky quartz veins in metamorphic rock. They cover geometry, textures, boiling trigger and flow rate. They do not cover bladed calcite habit, crack-seal increment sizes or epithermal flow rates; those stay open (see "Unresolved").

Update (issues 53 and 54): the maintainer supplied full texts of [Dong1995], [SC1994], [Bons2012] and [Renard2005], plus [Virgo2014], [Laubach2003], [Williams2017], [EichhublBoles1998] and [Turner2013]. Their findings are in section 6, which replaces several memory items below; where an older line and section 6 disagree, section 6 holds.

## Source overview

| Key | Source | Used for | Access level |
|---|---|---|---|
| [Gulyuz2018] | Gulyuz N., Shipton Z.K., Kuscu I., Lord R.A., Kaymakci N., Gulyuz E., Gladwell D.R. (2018) Repeated reactivation of clogged permeable pathways in epithermal gold deposits: Kestanelik epithermal vein system, NW Turkey. *J. Geol. Soc.* doi:10.1144/jgs2017-039 | vein dimensions, textures (comb, cockade, colloform, pseudo-bladed), boiling trigger, episodic reopening | **full text read** (author submitted manuscript from a university repository, text layer of the PDF, tables checked) |
| [Okamoto2009] | Okamoto A., Tsuchiya N. (2009) Velocity of vertical fluid ascent within vein-forming fractures. *Geology* 37, 563-566. doi:10.1130/G25680A.1 | flow rate in a vertical vein, blocky vein textures, crack-seal layering | **full text read** (publisher PDF from a university repository). Metamorphic setting, not epithermal. |
| [MoncadaBodnar2012] | Moncada D., Bodnar R.J. (2012) Gangue mineral textures and fluid inclusion characteristics of the Santa Margarita Vein, Guanajuato. *Cent. Eur. J. Geosci.* 4, 300-309. doi:10.2478/s13533-011-0057-8 | temperature and salinity of a boiling epithermal vein | **abstract only** (paywalled page; the reference list was also read and is the origin of the bibliographic keys below) |
| [Moncada2012] | Moncada D., Mutchler S., Nieto A., Reynolds T.J., Rimstidt J.D., Bodnar R.J. (2012) Mineral textures and fluid inclusion petrography of the epithermal Ag-Au deposits at Guanajuato, Mexico. *J. Geochem. Explor.* 114, 20-35. doi:10.1016/j.gexplo.2011.12.001 | the paper the brief names for bladed calcite | **bibliographic record only** (Crossref, OpenAlex: closed access). Not opened. |
| [Ramsay1980] | Ramsay J.G. (1980) The crack-seal mechanism of rock deformation. *Nature* 284, 135-139. doi:10.1038/284135a0 | crack-seal definition | **abstract only** (one paragraph on the journal page) |
| [Bons2000] | Bons P.D. (2000) The formation of veins and their microstructures. *J. Virtual Explorer* 2, paper 4. doi:10.3809/jvirtex.2000.00007 | vein types, transport modes | **abstract only** (landing page; the full paper is in the journal viewer, not fetched) |
| [Bons2012] | Bons P.D., Elburg M.A., Gomez-Rivas E. (2012) A review of the formation of tectonic veins and their microstructures. *J. Struct. Geol.* 43, 33-62. doi:10.1016/j.jsg.2012.07.005 | vein types (syntaxial, antitaxial, stretching), growth competition, crack-seal, transport modes | **full text read** (publisher PDF supplied by the maintainer; its graphical abstract was supplied as a separate image and matches Fig. 14a and the other figures) |
| [Wiki-Vein] | Wikipedia, "Vein (geology)" | vocabulary: open-space filling, crack-seal | full text read. Tertiary, flagged by Wikipedia itself as needing citations; used for definitions only. |
| [Dong1995] | Dong G., Morrison G., Jaireth S. (1995) Quartz textures in epithermal veins, Queensland: classification, origin, and implication. *Econ. Geol.* 90, 1841-1856 | the standard quartz texture classification, origin of each texture, boiling and silica gel, calcite replacement | **full text read** (publisher scan supplied by the maintainer; the text layer is garbled, pp. 1849-1854 were read as page images) |
| [Simmons2005] | Simmons S.F., White N.C., John D.A. (2005) Geological characteristics of epithermal precious and base metal deposits. *Econ. Geol. 100th Anniv. Vol.*, 485-522 | epithermal setting (see also `presets.md`, snippet) | **bibliographic record only** here |
| [Hedenquist2000] | Hedenquist J.W., Arribas A., Gonzalez-Urien E. (2000) Exploration for epithermal gold deposits. *Rev. Econ. Geol.* 13, 245-277 | epithermal setting | **bibliographic record only** |
| [SC1994] | Simmons S.F., Christenson B.W. (1994) Origins of calcite in a boiling geothermal system. *Am. J. Sci.* 294, 361-400 | platy (bladed) calcite from boiling, where and how fast it grows | **full text read** (scanned PDF supplied by the maintainer, read as page images; pp. 361-397, the reference pages not read; the rotated tables only in part) |
| [Etoh2002] | Etoh J., Izawa E., Watanabe K., Taguchi S., Sekine R. (2002) Bladed quartz and its relationship to gold mineralization in the Hishikari deposit. *Econ. Geol.* 97, 1841-1851 | bladed quartz after calcite | **bibliographic record only** (title in the [MoncadaBodnar2012] reference list) |
| [IF97] | IAPWS-IF97, as coded in `src/sim/water.ts` | boiling point for depth (computed) | see `pressure-temperature.md` |
| [Renard2005] | Renard F., Andréani M., Boullier A.-M., Labaume P. (2005) Crack-seal patterns: records of uncorrelated stress release variations in crustal rocks. In Gapais D., Brun J.P., Cobbold P.R. (eds.) *Deformation mechanisms, rheology and tectonics*. Geol. Soc. London Spec. Publ. 243, 81-95 | crack-seal increment widths, counts and their statistics | **full text read** (HAL author copy hal-00105219; cited as "HAL p." for the PDF page of that copy, not journal pages) |
| [Virgo2014] | Virgo S., Abe S., Urai J.L. (2014) The evolution of crack seal vein and fracture networks in an evolving stress field: insights from Discrete Element Models of fracture sealing. *J. Geophys. Res. Solid Earth* 119, 8708-8727. doi:10.1002/2014JB011520 | where a sealed vein breaks again | **full text read** (publisher PDF supplied by the maintainer). A model study in model units. |
| [Laubach2003] | Laubach S.E. (2003) Practical approaches to identifying sealed and open fractures. *AAPG Bulletin* 87(4), 561-579 | open versus sealed fractures, bridges, the emergent threshold | **full text read** (publisher PDF supplied by the maintainer). Sedimentary basins at 1.8 to 6.4 km, not epithermal. |
| [Williams2017] | Williams J.N., Toy V.G., Smith S.A.F., Boulton C. Fracturing, fluid-rock interaction and mineralisation during the seismic cycle along the Alpine Fault. Author manuscript after review (journal and year not on the copy; probably *J. Struct. Geol.*, unverified) | single-event vein fill, sealing times | **full text read** (author manuscript supplied by the maintainer, a replacement; cited by manuscript line numbers) |
| [EichhublBoles1998] | Eichhubl P., Boles J.R. (1998) Vein formation in relation to burial diagenesis in the Miocene Monterey Formation, Arroyo Burro Beach, Santa Barbara, California. In Eichhubl P. (ed.) *Diagenesis, Deformation, and Fluid Flow in the Miocene Monterey Formation*. Pacific Section SEPM Spec. Publ. 83, 15-36 | crack-seal versus open-space vein growth, bladed calcite botryoids replaced by silica | **full text read** (chapter supplied by the maintainer, a replacement; the text layer drops the micro sign in places) |
| [Turner2013] | Turner L.D. (2013) A mineralogical means of avoiding fruitless exploration expenditures on deeply eroded low-S Au-Ag bonanza vein deposits. Company report (DIR Exploration), not peer reviewed | bladed quartz as the paleo-boiling level | **full text read** (supplied by the maintainer, a replacement; mostly a secondary summary of [Etoh2002]; cited by PDF page) |

Tried and not opened (so they are not sources): the MDPI paper on noncrystalline silica in sinters and quartz veins (Taksavasu et al. 2018, *Minerals* 8, 331), a Geophysical Research Letters paper on incomplete crack sealing in quartz veins (2022), a HAL copy of Renard et al. 2005 on crack-seal patterns (since read, from a copy the maintainer supplied: [Renard2005]), and a repository copy of the 2017 La Luz boiling paper. The publishers' servers refused an automated fetch (HTTP 403, a robot check, a timeout); these were not pursued further. They are the first things the maintainer should open by hand. USGS Bulletin 1666 (Mosier et al. 1986, 215 vein districts) was found, but only its abstract page is open here; its tables might give vein size statistics and were not read.

## 1. What a vein is

**Definition** [Wiki-Vein, Bons2000 abstract]: a sheet-like body of minerals precipitated from an aqueous fluid in a fracture. Forming a vein is two steps: transport of the material to the fracture (diffusion, Darcy flow, or mobile hydrofractures) and precipitation of the mineral. [Bons2000] sorts vein structures by macroscopic shape, by microscopic texture (fibrous, blocky) and by growth direction (syntaxial, antitaxial).

**Open-space filling versus crack-seal** [Wiki-Vein]: in open-space filling, crystals grow from the walls into a fluid-filled gap (epithermal veins, stockworks). In crack-seal growth the rock fractures again and again and each cycle seals with a thin layer ([Ramsay1980] abstract: the walls of the open micro-crack are sealed together by crystalline material; the vein is built from a succession of crack-seal increments). Wikipedia states the open-space regime needs a confining pressure below about 0.5 GPa (3 to 5 km); that figure is Wikipedia's own, with no source given. Epithermal veins are shallower than that (section 2). [Okamoto2009] adds that a blocky vein with euhedral, zoned, double-terminated crystals records crystals suspended in an upward-moving fluid (section 3).

**Textures** (names and definitions as used in [Gulyuz2018], citing Dong et al. 1995 and others, whose papers were not opened):

| Texture | What it is | Reading for the sim |
|---|---|---|
| Comb | quartz crystals perpendicular to the vein wall, growing into open space ([Gulyuz2018]: wall-rock veins of 3 to 26 cm with comb quartz) | what the quartz druse already does on a wall |
| Cockade | isolated wall rock or earlier vein fragments rimmed by fine rhythmic bands of quartz or chalcedony ([Gulyuz2018]) | needs free-floating clasts: out of scope, see section 4 |
| Colloform | fine rhythmic bands of chalcedony ([Gulyuz2018] definition) | the existing banded chalcedony layer, now on planar walls |
| Crustiform | "successive, narrow (up to a few centimeters), and subparallel bands" that differ in texture, mineral proportions or colour, "commonly" symmetric from both walls ([Dong1995] pp. 1841-1842) | a symmetry check on a two-walled domain |
| Pseudo-bladed | quartz or chalcedony aggregates replacing bladed or platy calcite along the original crystal outlines, "immediately after the boiling and removal of CO2" ([Gulyuz2018]) | a replacement step on a calcite habit (section 4, step V6) |
| Saccharoidal | quartz replacing massive granular carbonate, sugar-like ([Gulyuz2018]) | not needed |
| Blocky, equant (sugary) | equant grains, sizes under 0.01 to 1.6 mm, double-terminated, concentric zoning ([Okamoto2009]) | crystals nucleated in the fluid, not on a wall: not in the sim |
| Fibrous, stretched crystal | diffusion-fed, or crack-seal with wall-attached crystals ([Bons2000] abstract: fibrous textures form by diffusional transport to low-pressure sites; elongate blocky and stretched textures need repeated crack-seal). [Bons2012] restricts "fibrous" to long smooth-walled crystals that form only when growth competition is inhibited (pp. 46, 57); section 6 | not in v1 |

**Bladed calcite and boiling.** [Gulyuz2018] gives the chain "boiling, loss of CO2, platy or bladed calcite, then replacement by quartz or chalcedony" (pseudo-bladed texture) and names pseudo-bladed quartz as typical of low-sulfidation systems. [Etoh2002] names bladed quartz (title only). The habit of bladed calcite was **not verified** when this was written; [SC1994] and [Dong1995] now give the plate habit (basal pinacoid), sizes, growth rate, depth window and the replacement steps (section 6). Aspect ratio and lattice angles are still not given as numbers.

**Vugs** are open pockets inside a vein. Where they come from is not established by an opened source. [Gulyuz2018] gives the geometry that makes them: veins with variable thickness along strike and dip, changing dip at depth (vertically segmented sections), growth and coalescence of small planar segments, thickness decreasing with depth (a flaring-upward geometry). A vug is therefore a locally wide part of the gap that does not seal before the flow stops (memory for the "dilational jog" wording; not read).

## 2. Typical settings and numbers

### Geometry (opened sources)

- Kestanelik, 9 major quartz veins in schist and porphyry, outcrop data ([Gulyuz2018] Table 1): strike length 47 to 510 m (veins 47, 52, 86, 150, 154, 185, 230, 240, 280, 350 m), width 0.6 to 13.6 m, mean dips 43 to 77 degrees. The deepest drill intersection is 90 to 215 m below the present surface. The authors place emplacement in "the very shallowest part of the hydrothermal system" (about 150 m of topographic relief exposed).
- Veins thin with depth and flare upward ([Gulyuz2018]).
- Wall-rock extensional veins around the main veins, with comb quartz normal to the walls: 4 to 26 cm wide near one vein, 3 to 20 cm near another; veinlets too thin to see in hand specimen show inequant granular quartz, which the authors read as opening faster than the crystals grew (citing Ramsay 1980).
- Blocky quartz-albite-calcite veins in Japanese metamorphic rock ([Okamoto2009]): 5 to 100 mm thick, 1 to 10 m long, wall-parallel laminations 0.5 to 5 mm thick separated by sharp boundaries (read by the authors as multiple crack-seal events with fluids of different composition), quartz grains under 10 micrometres to 1.6 mm, aspect ratio 1 to 3 (mean 1.5 to 1.7).
- Crack-seal increment size: now sourced. Increments of several to several tens of micrometres, commonly several hundred in one vein ([Renard2005] HAL p. 4); measured means 29 to 44 µm in quartz-tourmaline veins, 149 µm in calcite shear veinlets, 2 to 4 µm in serpentine, single increments 0.8 to about 200 µm ([Renard2005] Table 1, HAL p. 23; section 6). The old memory value (up to about a millimetre) is too high for single increments.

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
- **V6, habit partly sourced.** [SC1994] gives plates dominated by the basal pinacoid, 1 to 20 mm long, and [Dong1995] the replacement geometry; blade aspect ratio and lattice angles are still unsourced and stay sim choices.
- **V1, scale.** A 12 cm window of a vein that is metres wide: aperture targets from photos need the scale bar; nucleation densities are per cell and calibrated at n = 128 for round geodes, so a planar wall may need preset overrides (roadmap risk 3).
- **Renderer.** Not read for this research: whether the renderer, the distance field and the cut plane assume a roughly spherical, centred nodule is unchecked. A slab with open ends and a far-from-centre cavity may need renderer work (camera, cut plane, outside shading at the ports). It is not in the steps above; it may need its own step.

## 5. Unresolved

1. Sources not opened (paywalled or blocked): [Simmons2005], [Hedenquist2000], [Moncada2012], [Etoh2002]; [Ramsay1980] and [Bons2000] only as abstracts. [Dong1995], [SC1994] and [Bons2012] are now read (section 6). [Moncada2012] (bladed calcite textures and inclusions at Guanajuato) and [Etoh2002] (bladed quartz at Hishikari) are still worth reading before V6.
2. Bladed calcite: habit (plates on the basal pinacoid), size (1 to 20 mm), growth rate (0.1 mm/day in pipes), depth window and CO2 contents now from [SC1994]; replacement steps from [Dong1995]. Still missing: a blade aspect ratio and the angles of the lattice network as numbers.
3. Crack-seal increment size: now sourced ([Renard2005], [Bons2012]). Event interval: still no direct value; the only timing found is four growth phases in one vein over 24 to 12 ka (Uysal et al. 2011, cited in [Bons2012] p. 53) and sealing of thin calcite veins within years to centuries ([Williams2017]).
4. Epithermal flow rate and vug size: no opened source. Open-vein aperture: [Laubach2003] gives the size above which fractures stay open in sedimentary basins (0.01 to 1 mm), not an epithermal value. The one flow number [Okamoto2009] is a model inference for a metamorphic vein at 0.25 GPa and an upper bound.
5. Boiling-point-for-depth table is computed from IF97 in this repo, not compared with Haas 1971 and without CO2 or salinity.
6. [Wiki-Vein] statements (the 0.5 GPa and 3 to 5 km limit, the crack-seal timing) are unsourced there; only the definitions are used.
7. Decisions for the maintainer (defaults taken, as in the roadmap): the sim shows a 12 cm window (not a whole vein); the flow axis is +y (upward) only in v1 (downflow and flow along strike later); crack-seal is a v2 event step (V5) and v1 (V4) is a single sealing history; cockade breccias and free clasts are out of scope; pseudomorphs (V7) are optional.
8. The renderer and the Blender export were not read for vein suitability.
9. The roadmap says boiling "is the pressure drop"; here boiling needs a per-stage or per-event pressure input, not a spatial pressure field (a 12 cm window changes pressure by about 0.01 bar). Whether an event should carry its own pressure drop or reuse the stage depth track is open.

## 6. Supplied papers, second round (issues 53 and 54)

Read from texts the maintainer supplied. Page references are journal pages unless marked otherwise. Facts are from the papers; inferences are marked.

### Dong et al. 1995: texture classes and how each forms [Dong1995, full]

The paper we wanted. Thirteen quartz textures, from about 400 specimens and 150 thin sections of more than 20 epithermal deposits (adularia-sericite type, north Queensland), grouped into three genetic classes (p. 1841, Fig. 1 pp. 1843-1844, conclusions p. 1854):

| Class | Texture | Definition (page) | Growth condition the authors give (page) |
|---|---|---|---|
| Primary growth | Massive | homogeneous, no banding (p. 1841) | not discussed |
| | Crustiform | successive narrow bands (up to a few cm), commonly symmetric from both walls (pp. 1841-1842) | simple bands from any change in fluid conditions (cooling, mixing, wall-rock reaction, boiling); complex repetitive bands from "episodic pressure release": boiling, sealing cap, pressure rise, hydrofracture, boiling again (p. 1849) |
| | Cockade | crustiform bands around breccia fragments (p. 1842) | fragments separated by the force of growing crystals; hydrothermal brecciation comes first (p. 1849) |
| | Colloform | spherical, botryoidal, reniform or mammillary surfaces; microfibrous chalcedony in fine rhythmic bands (p. 1842) | silica gel precursor; nuclei on the wall or on earlier vein rock (p. 1849) |
| | Moss | turbid aggregates with spheres "usually ranging from 0.1-1 mm" outlined by impurities (p. 1842) | silica gel precursor; nuclei suspended in the gel (p. 1849) |
| | Comb | parallel or subparallel crystals perpendicular to the wall, uniform size, euhedral free ends (p. 1842) | geometrical selection must act; needs "relatively slow changing conditions in an open space" (p. 1849) |
| | Zonal | alternating clear and milky (inclusion-rich) zones parallel to growth faces (p. 1842) | fluid "only slightly saturated with respect to quartz", slow or mildly fluctuating conditions (p. 1849) |
| Recrystallization | Mosaic (jigsaw) | interpenetrating irregular grain boundaries (p. 1842) | recrystallized massive chalcedony or amorphous silica (pp. 1849-1850) |
| | Feathery (plumose) | splintery extinction in crystal rims or patches (p. 1842) | small crystals grown or accumulated on a host crystal, then recrystallized in near-continuity with it (p. 1849) |
| | Flamboyant | radial extinction, rounded outline (p. 1842) | recrystallized fibrous chalcedony spheroids from gel (p. 1849, Fig. 7 p. 1851) |
| | Ghost-sphere | cloudy spheres of impurities in microcrystalline quartz (p. 1842) | recrystallized moss-textured silica; impurities kept by their low solubility (p. 1849) |
| Replacement | Lattice-bladed | network of intersecting silica blades with polyhedral cavities partly filled by comb quartz (p. 1842) | quartz replaces bladed calcite, starting along crystal outlines and the basal lamellar partings, crystals from both sides meet in a central seam (p. 1850, Fig. 8 p. 1852) |
| | Ghost-bladed | blades shown only by impurities, no cavities (p. 1842) | replacement of calcite intergrown with quartz (pp. 1850-1851) |
| | Parallel-bladed | parallel blades in groups, granular outline (p. 1842) | replacement of massive granular calcite along lamellar partings (p. 1851) |
| | Pseudo-acicular | radial acicular silica, often with adularia (p. 1843) | quartz and adularia replace calcite along radial acicular structures, possibly silica gel incorporated in calcite (p. 1851) |
| | Saccharoidal | loosely packed sugary quartz (p. 1843) | quartz nucleates on defects in massive granular calcite (p. 1851) |

Conditions and numbers (Implications section, pp. 1851-1854):

- Gel textures (colloform, moss, ghost-sphere, flamboyant, pseudo-acicular) need a fluid "highly supersaturated with respect to amorphous silica" (p. 1851). Cooling alone rarely gets there at high temperature: a 230 °C fluid with 388 ppm SiO2 (quartz saturation) reaches amorphous silica saturation only at about 100 °C; amorphous silica saturation at 220 °C needs about 1070 ppm (p. 1852, values cited from Fournier 1985).
- Boiling does it: a 300 °C, 200 bar reservoir water holds about 750 ppm SiO2, saturated with amorphous silica only at about 170 °C; isenthalpic boiling from 300 to 200 °C loses 25 % of the water (30 % taken as the maximum with steam loss), raising silica to about 1070 ppm, amorphous silica saturation at about 220 °C (p. 1852). So gel-derived textures with high-temperature evidence indicate boiling (pp. 1852-1853).
- Calcite: boiling removes CO2 and makes CO3 2- from HCO3-; calcite is also deposited where cooler marginal fluids meet hotter rock, by retrograde solubility, mainly at the margins and shallow parts (p. 1852, citing [SC1994]). In active geothermal systems bladed calcite is "commonly restricted to the boiling zone", but the authors do not claim it forms only there (p. 1852).
- When quartz replaces calcite (p. 1854): boiling with CO2 loss and no rapid cooling (isothermal boiling), or heating by hot rock, gives a fluid supersaturated with calcite but undersaturated with quartz: calcite grows alone and is later replaced (lattice-bladed, parallel-bladed, saccharoidal). Boiling with CO2 loss and rapid cooling (isenthalpic) supersaturates both calcite and quartz or amorphous silica, which then grow together (ghost-bladed, pseudo-acicular). Early calcite that is not segregated from the fluid is dissolved and replaced when the fluid cools further (calcite is more soluble at lower temperature, less soluble at lower CO2 partial pressure).
- Bladed barite usually dissolves and leaves spindle-shaped moulds instead of being replaced (p. 1850).

### Simmons and Christenson 1994: platy calcite and boiling [SC1994, full]

The paper we wanted (Broadlands-Ohaaki geothermal field, New Zealand, 52 wells of about 370 to 2600 m, p. 364). It never uses the word "bladed": its term is **platy calcite**, "the crystal shape dominated by the basal pinacoid form" (p. 369); the SEM image (Fig. 6B, p. 378) shows thin intersecting plates. [Inference: this is the habit the epithermal literature calls bladed calcite.] It says nothing about quartz replacing the plates; that part comes from [Dong1995].

- Two calcite occurrences (abstract p. 361, p. 369): replacement calcite in the rock, and platy calcite filling open space (vugs, fractures, well pipe scale). Platy calcite "forms over a restricted vertical interval of a few hundred meters within the upflow zone" and "precipitates from boiling fluids through exsolution of carbon dioxide" (p. 361): 2HCO3- + Ca++ = calcite + H2O + CO2 (eq. 6, p. 390).
- Where: in wells calcite scale forms only within 300 m above the level where the fluid starts to boil (p. 371, after Tulloch 1982); 100 to 300 m above first boiling (p. 390); a narrow interval of 300 m or less on the inner margin of the two-phase (boiling) cone, so the central upflow above it is calcite-poor (pp. 393-395, Fig. 16). Platy calcite in New Zealand systems occurs at depths of 100 to more than 1000 m (p. 371).
- Size and rate (p. 371): pipe-scale plates up to 1 to 3 mm long, natural vug crystals up to 20 mm; plates grow outward from the pipe wall perpendicular to the c axis; growth rate in well pipes about 0.1 mm/day (Tulloch 1982). Less than 3 wt% MgO, MnO, FeO.
- Boiling during growth: coeval liquid-rich and vapour-rich inclusions in tabular zones parallel to the basal pinacoid (about 5 to 15 vol% locally, pp. 371, 375), one to three inclusion-rich zones per crystal (Fig. 7 caption, p. 381). Homogenization temperatures about 160 to 310 °C, varying about 20 °C within one crystal (p. 375).
- Fluids: parent water with 0.75 mol/kg CO2 and 0.2 wt% NaCl eq. starts boiling at about 320 °C and 2000 m; diluted by about 50 % steam-heated water (0.53 m CO2) it starts boiling at about 245 °C and 900 to 1000 m (pp. 361, 381-383, 393). The steam-heated end member is about 150 °C, 0.3 m CO2, no chloride (pp. 368, 393). Both chloride and steam-heated waters are slightly undersaturated in calcite before boiling (p. 365).
- Saturation path (Fig. 15, p. 392; isenthalpic boiling in 5 °C steps from 270 to 100 °C): the fluid starts slightly undersaturated; "Initiation of boiling results in a sharp decrease in dissolved carbon dioxide, causing increasing calcite supersaturation over the first few temperature decrements of gas loss" (p. 390); once most CO2 has gone, further cooling makes it undersaturated again. Read from the figure (approximate): log(Q/K) about -0.2 at 270 °C, a peak of about +0.3 at about 240 to 245 °C, back to 0 at about 150 °C.
- Retrograde solubility: slight heating of a near-saturated fluid precipitates calcite (a steam-heated water reaches saturation when heated to about 160 °C), restricted to margins and shallow levels; it "may explain the common occurrence of barren late stage calcite in epithermal deposits" (p. 392).
- Silica: the only silica content is Fig. 14 (p. 391), with CO2-rich water at 150 °C plotted at chalcedony saturation and chloride water at 260 °C at quartz saturation. Adularia occurs with replacement calcite above about 170 °C (p. 371).

### Bons et al. 2012: vein types and crack-seal [Bons2012, full]

The paper we wanted. Its graphical abstract (supplied as a separate image) shows the same scheme as Fig. 14a (p. 44): a continuum from antitaxial fibrous veins (no crack events in the growing part, good tracking of opening), through syntaxial blocky and elongate-blocky veins (one or more crack events, growth competition, inclusion bands), to stretching veins (distributed cracking, stretched crystals), to cracks spreading into the wall rock.

- **Syntaxial** (Table 1 p. 44; pp. 42-43): growth from the walls inward, usually from both sides to a median line; one or more crack events; new nucleation "usually inhibited, as it is energetically less favourable than extending existing crystals" (p. 42); strong growth competition makes elongate-blocky crystals that coarsen from the walls to the centre; tracking of the opening absent or partial; inclusion bands common. Syntaxial crack-seal happens when the crack always reopens at the growth front (pp. 42-43).
- **Blocky** (p. 43): crystals growing into open fluid-filled space form a front of facets; "ongoing nucleation of new crystals suppresses the elongate shape", giving equant grains.
- **Stretching (ataxial)** (pp. 44-45): the crack does not reopen on the same material plane; it cuts earlier vein material (localised) or the wall rock (delocalised). Cut grains reseal by epitaxial growth, so crystals are "stretched by the repeated insertion of disks", with serrated or "radiator" boundaries; no growth competition; they track only the total opening.
- **Antitaxial** (pp. 46-48): growth from a median zone outward at both walls; the median zone shows one or more crack-seal events, after which growth goes on "without any further brittle failure" (p. 48); fibres with smooth boundaries, little or no competition, very good tracking. The authors favour growth on a closed vein-wall interface because "growth competition is proportional to the width of a crack" (p. 47).
- **One vein, four regions** (pp. 45-46, Fig. 17, after Cervantes and Wiltschko 2010): from the wide centre to the narrow tips, single-event syntaxial growth, multiple-event syntaxial growth, localised stretched crystals, delocalised stretched crystals. Narrow parts seal more perfectly, so the next crack goes elsewhere: "Perfect sealing of the narrow cracks at the tip leads to a delocalisation of fracturing" (Fig. 17 caption, p. 46).
- **Where the next crack goes** (p. 38): a broken plane keeps little cohesion, so failure "will most likely happen along the same plane again"; if sealing recovers cohesion completely, new fractures may form at different sites. An imperfectly sealed crack is the likely site of the next cycle (p. 43, citing Holland and Urai 2010).
- **Increments and counts**: inclusion-band spacing "is typically in the order of tens of microns (Renard et al., 2005)" (p. 44); figured examples with about a dozen crack-seal events (Fig. 16f, p. 45) and 15 events in an antitaxial median zone (Fig. 19e, p. 47). No numeric rule of opening rate against growth rate for fibrous versus blocky is given; the criteria are qualitative (crack width and roughness, nucleation against extension, competition inhibited or not, pp. 42-47).
- **Open space and sealing** (pp. 42, 55): fluid-filled voids exist at all depths; minerals "can eventually, but must not, fill the entire fluid-filled space", for example "amethyst-encrusted geoids" at shallow levels (p. 42). Advective flow through a vein with deposition on its walls is "difficult to achieve, as the growth of crystals within the vein will hinder fluid flow"; growth continues only while open space remains, so it is difficult to fill the vein completely without alternating diffusion stages or collapse; syntaxial veins with strong growth competition are the most likely to have grown into open space carrying the flow (p. 55).
- **Transport, four modes** (abstract p. 33; pp. 38, 54-55), with rising rate and falling fluid-rock interaction: diffusion through stagnant pore fluid (scale under a metre, yet veins up to 10 cm thick; advection dominates above a Péclet number of about ten, p. 54); porous flow; flow through fractures; mobile hydrofractures, observed at about 0.01 to 0.1 m/s with bursts separated by weeks to months of stagnation (pp. 38, 55). Episodic flow is "the rule" (p. 55).
- **Temperatures** (p. 51): fluid inclusions in blocky calcite veins from 50 °C (4 wt% NaCl eq.) to 270 °C (35 wt%); quartz veins 50 to 450 °C. Calcite veins form at lower temperature than quartz veins because of calcite's retrograde solubility (p. 54). Boiling matters mainly in shallow geothermal systems (p. 56).
- **Timing**: one crack-seal vein dated by U-Th grew in four phases between 24 and 12 ka (Uysal et al. 2011, p. 53).

### Renard et al. 2005: crack-seal increment statistics [Renard2005, full, HAL author copy]

Identified: the file was supplied under another name, but its title page is Renard et al. 2005, the paper listed above as tried and not opened.

- Opening per crack event "generally in the order of several micrometers to several tens of micrometers"; "It is common to observe several hundred successive crack-seals" (HAL p. 4).
- Tracking needs a rough wall and fibre growth "sufficiently fast to fill the open space before the next cracking event" (HAL p. 5, after Urai et al. 1991 and Hilgers 2000).
- Measured veins (Table 1, HAL p. 23):

| Vein | Mineral | Cracks counted | Vein thickness | Mean increment | Std | Min |
|---|---|---|---|---|---|---|
| Abitibi (3 sections) | quartz + tourmaline | 229, 436, 1106 | 10.1, 16.3, 31.9 mm | 44.4, 37.6, 28.9 µm | 48.7, 35.5, 30.8 µm | 12.0, 8.1, 7.2 µm |
| Santa Ynez (2 samples) | chrysotile | 88, 251 | 0.35, 0.57 mm | 4.1, 2.3 µm | 2.1, 0.8 µm | 1.3, 0.8 µm |
| Apennines | calcite | 379 | 56.4 mm | 148.7 µm | 86.9 µm | 21.8 µm |

- The Abitibi vein is 60 cm thick, made of cm-scale ribbons whose increments range "between 7 and 200 µm" (HAL p. 7); tourmaline rosettes on the inclusion bands show growth in fluid-filled open space; cracks followed the weak boundary between host and the last sealed crack.
- Increment widths follow an **exponential distribution** n(w) proportional to exp(-w/w0), not a power law, with mean about equal to standard deviation (HAL pp. 11-12, Fig. 5); successive widths are **uncorrelated** (flat spectra, autocorrelation drops to zero at once, HAL pp. 12-13); cumulative opening grows almost linearly with crack number, so the average growth rate is steady (HAL p. 14). The authors read this as a memoryless process with a constant failure probability under roughly constant pressure and temperature (HAL pp. 14-16).
- Driving pressure per event: sigma = wE/(4c) gives "minimum effective driving pressure variations ranging from 10 to 50 bars" (HAL p. 16; Table 1 lists 7.5 to 66 bar).
- No absolute time between events is given.

### Virgo et al. 2014: where a sealed vein breaks again [Virgo2014, full]

A discrete element model (model units, no physical rates). Relevant as the rule for the V5 reopening step.

- The strength of the vein relative to the host decides it: weak veins are cracked again inside the vein (crack-seal, ataxial veins that grow in length and thickness each cycle); veins twice as strong as the host make new fractures beside them, a bundle of subparallel microveins ("crack jump") (pp. 8714-8715); "the relative strength of the vein controls whether the crack seal or crack jump process are active" (p. 8721).
- The change is gradual but results fall into two classes, "weak vein" and "strong vein" (p. 8721). Veins built from three successive increments behave as weak even when their bonds are twice as strong, because the interfaces between generations break again (pp. 8719, 8721).
- Weak veins reactivate even when strongly misoriented to the new stress, fully up to about 40 degrees (pp. 8715-8717).
- Syntaxial growth can come from imperfect cementation or a cement weaker than the host; antitaxial growth from repeated fracture of the vein-wall interfaces where cement and host adhere weakly (pp. 8708-8709).

### Laubach 2003: open versus sealed fractures [Laubach2003, full]

- **Emergent threshold**: the fracture size "where porosity development predominates over rates of synkinematic-cement precipitation during fracture opening"; about 0.01 to 1 mm kinematic aperture in sandstone and dolomite, 1 to 10 mm or more in limestone (p. 568). Below it fractures seal while they open, above it they stay open unless a later cement fills them (pp. 568-569). Large fractures stay open by their size, their smaller surface-to-volume ratio and perhaps more frequent reopening (pp. 564, 569); "the default is thus for large fractures to remain open" (p. 577).
- **Bridges** (pp. 566-567): from isolated narrow pillars (under 0.05 mm) to wide masses touching the walls over tens of square millimetres or more; some hold dozens to hundreds of sealed micrometre-scale cracks; between bridges the same cement is only a micrometre- to millimetre-thick veneer. An intact bridge means the fracture stopped widening (p. 568). Bridging increases toward narrower parts and fill is more complete near the tips (p. 568).
- Crystals projecting into open fractures "may increase in size but decrease in number toward fracture centers" (p. 565). Faceted crystals in open cavities cannot record wall movement (Fig. 4 caption, p. 566). Crack-seal texture is absent in the narrowest fractures because they sealed after one opening increment (pp. 567-568).
- Cement order: a synkinematic cement matching the host (quartz in sandstone, calcite in limestone) during opening, then later patchy cements (calcite, ferroan dolomite, ankerite and others) after opening stops (pp. 569-570).

### Williams et al., Alpine Fault: single-event fill [Williams2017, full, author manuscript]

A replacement paper (fault zone, not epithermal), useful as the end member opposite to crack-seal.

- Calcite veins 1 to 1500 µm thick with equant crystals of 50 to 1500 µm; veins thinner than 300 µm are mostly spanned by single crystals (lines 194-198). No crack-seal banding in cathodoluminescence: each vein "opened and sealed in one episode" (lines 26-27, 203-205).
- The fractures "opened more rapidly than the rate at which calcite was precipitated", so crystals grew into an open void (lines 264-268).
- Sealing time: models cited there seal 0.6 to 60 µm calcite fractures within the 291 ± 23 year earthquake interval; boreholes elsewhere sealed completely in under 10 years (lines 281-299).
- K-feldspar in the veins may be adularia, known from low-temperature (under 400 °C) hydrothermal settings; not confirmed (lines 336-340).

### Eichhubl and Boles 1998: vein growth during burial [EichhublBoles1998, full]

A replacement paper (Monterey Formation, burial temperatures under about 80 °C).

- Crack-seal (host inclusion seams parallel to the walls) shows "the rate of cementation kept up with the rate of fracture extension"; most veins instead grew into open space (euhedral terminations), and permeability depends on "a balance between the rate of fracture opening and the rate of fracture cementation" (pp. 22-23).
- Fault zones are cemented by "radiating aggregates of bladed crystals forming 10-30 cm thick botryoids" of calcite (p. 21; 10 to 20 cm in the Plate 4 caption), with inclusion-rich and inclusion-poor bands, cathodoluminescence banding on about 100 µm and about 1 µm scales (p. 24), partly replaced by chalcedony or megaquartz (p. 25). A non-epithermal case of silica replacing bladed calcite.
- During upward flow the drop in CO2 partial pressure usually outweighs cooling, so carbonate precipitates (pp. 30-32).

### Turner 2013: bladed quartz as the boiling level [Turner2013, full]

A replacement (company report, not peer reviewed; mostly a summary of [Etoh2002]).

- Low-sulfidation bonanza veins form "rapidly (<500,000 years) and shallowly (~1000-2000 feet)" (PDF p. 2), so about 300 to 600 m.
- Hishikari veins 0.5 to 4 m wide, 300 to 400 m long, dipping 70 degrees to vertical (PDF p. 2, from [Etoh2002]).
- "Bladed quartz is pseudomorphic after calcite and represents calcite specifically and immediately precipitated from solution ... at the paleo-level of boiling" (PDF p. 3); it is most frequent at the level of strongest boiling, the base of the ore, and becomes rarer upward (PDF pp. 6-7).
- No temperatures.

### What this means for the simulation (candidates with sources, not code)

| Parameter | Published value | Source | Note |
|---|---|---|---|
| crack-seal increment width (`eventWidthCm`) | single increments 0.8 to about 200 µm; means 29 to 44 µm (quartz), 149 µm (calcite), 2 to 4 µm (serpentine) | Renard2005 Table 1; Bons2012 p. 44 | far below one cell (0.94 mm at n = 128). [Inference: one sim event stands for tens of real increments, or the increment is drawn as a sim choice and labelled so.] |
| increment width distribution | exponential with mean w0, successive widths uncorrelated | Renard2005 HAL pp. 11-13 | directly codable as a seeded exponential draw |
| number of events per vein | about 12 to 15 in figured veins; 88 to 1106 counted; "several hundred" common | Bons2012 pp. 45, 47; Renard2005 Table 1, HAL p. 4 | |
| where the next crack opens | same plane if sealing is imperfect or the vein is weaker than the host; elsewhere (beside the vein, crack jump) if sealing restores full strength or the vein is stronger; narrow parts seal first and push cracking elsewhere | Bons2012 pp. 38, 43, 46; Virgo2014 pp. 8714-8715, 8721 | a rule for V5: reopen at the last growth front (syntaxial) or at the wall interface (antitaxial) |
| texture against regime | open space plus continuing nucleation: blocky; open space, no new nucleation, competition: elongate blocky or comb, coarsening inward; narrow rough crack refilled each event: tracking, stretched crystals; no competition: fibrous | Bons2012 pp. 42-47; Dong1995 p. 1849 | qualitative; no published rate ratio |
| comb quartz condition | geometric selection, "relatively slow changing conditions in an open space" | Dong1995 p. 1849 | already how the sim grows quartz on walls |
| open versus sealed | fractures wider than about 0.01 to 1 mm (1 to 10 mm in limestone) stay open; wider means more likely open | Laubach2003 p. 568 | [Inference: a cm-wide sim vein is far above it, so the V4 vein stays open at the centre unless a late cement or a long stage fills it; consistent with Bons2012 p. 55.] |
| sealing by flow | deposition chokes the flow it depends on, full sealing needs alternating diffusion or collapse | Bons2012 p. 55 | matches the V3 risk "sealing runaway" |
| gel textures (colloform, moss) need | supersaturation with amorphous silica; reached by boiling: 300 °C water at about 750 ppm SiO2, isenthalpic boiling to 200 °C (25 to 30 % water loss) gives about 1070 ppm, amorphous silica saturation at about 220 °C | Dong1995 pp. 1851-1852 (citing Fournier 1985) | the sim's `S_am > 1` gate for chalcedony and opal on a boiling stage has published support as a direction, not as a threshold value |
| platy (bladed) calcite window | 100 to 300 m above the first-boiling level, 160 to 310 °C | SC1994 pp. 371, 375, 390 | a stage flag "boiling, first few hundred metres", not a depth field |
| calcite supersaturation during boiling | peaks over the first few steps of gas loss, then falls; from the figure about log(Q/K) +0.3 near 240 °C for boiling from 270 °C | SC1994 p. 390, Fig. 15 p. 392 (figure reading approximate) | supports a short calcite pulse at the start of a boiling stage (today's `calciteGain` flush, unsourced as a number) |
| platy calcite habit and size | plates on the basal pinacoid; 1 to 3 mm in pipes, up to 20 mm in vugs; growth perpendicular to c | SC1994 pp. 369, 371 | V6 shape table entry; aspect ratio still a sim choice |
| platy calcite growth rate | about 0.1 mm/day in well pipes | SC1994 p. 371 (Tulloch 1982) | pipe scale; far faster than the sim's quartz; natural vug rates not given |
| when quartz replaces calcite | boiling with CO2 loss but little cooling, or heating: calcite alone, replaced later (lattice-bladed, parallel-bladed, saccharoidal); boiling with fast cooling: calcite and silica together (ghost-bladed, pseudo-acicular) | Dong1995 p. 1854 | a V7 rule: replacement only when the later stage is cooler and silica-saturated |
| lattice-bladed geometry | intersecting blades with polyhedral cavities partly filled by comb quartz; quartz grows in from blade surfaces and meets at a central seam | Dong1995 pp. 1842, 1850, Fig. 8 p. 1852 | the V7 output texture |
| late barren calcite | heating of near-saturated water (about 160 °C) precipitates calcite at margins and shallow levels | SC1994 p. 392 | optional late calcite stage |
| crustiform band width | bands up to a few centimetres | Dong1995 pp. 1841-1842 | upper bound for a band in the vein preset |
| epithermal vein size and depth | Hishikari veins 0.5 to 4 m wide; bonanza veins form at about 300 to 600 m in under 500 ky | Turner2013 PDF p. 2 | secondary source |
| crack-seal pressure drop per event | 10 to 50 bar | Renard2005 HAL p. 16 | an event's pressure drop for the V5 boiling trigger (open question 9 in section 5) |
