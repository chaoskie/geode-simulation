# Geode presets: staged parameter sets with sources

Scope: eight presets the simulation can load, each as a staged timeline (temperature, silica regime, impurities and redox, salinity, pH, phases, habit), plus cavity and host, the look of a cut specimen, and a machine-friendly table. The physics behind the regimes (solubility, Sunagawa regimes, face rates) is in `formation.md`; optics are in `rendering.md`. Research date: December 2026.

## Conventions

- **Source keys** like [Gilg2014] resolve in the reference list at the end. Each reference says what was actually seen: full text, abstract, or search snippet. Values that rest only on a snippet or a secondary source are marked **(uncertain)**.
- **"sim choice"** means a value picked for the simulation where no source gives a number. It is not a literature value.
- **Relative durations** are always sim choices. No source dates the stages of a single geode; total infill time is uncertain by orders of magnitude (see `formation.md` section 8).
- **Silica regime** uses the proxy from `formation.md`:
  - `chalcedony`: S_am > 1. Many nuclei, fibrous or spherulitic growth, banding.
  - `quartz`: S_qz > 1 and S_am < 1. Growth on existing seeds only, faceted points, fewer and larger crystals inward.
  - `none`: no silica supply in that stage.
- **Preset ids** match `reference/README.md`: `parana-amethyst`, `moroccan-agate`, `enhydro`, `thunderegg`, `keokuk`, `celestine`, `laguna-coyamito`, `septarian`.
- **Access notes.** Several sources could not be opened:
  - The BORIS (University of Bern) PDF of [Gilg2014] sits behind a bot challenge page, which was not worked around.
  - ResearchGate, ScienceDirect, Wiley, MDPI and the scispace copy of [Gotze2020] returned 403.
  - PMC showed a captcha. The [Powolny2024] full text was read through the Europe PMC open-access API instead.
  - Where a paper could not be opened, its abstract came from OpenAlex, Semantic Scholar or a search snippet, as marked per reference.

## 0. Temperature mapping by environment (check of the user's notes)

| Claim in the notes | Verdict | Evidence |
|---|---|---|
| Pegmatite vugs 200-300 °C, high gas and salinity | **Too cold for pocket crystallisation**, though late fluids reach that range | Pocket minerals crystallise at about 430 to 360 °C [London2020, snippet, uncertain]. In amethyst from a Brazilian pegmatite, the first fluid generation has minimum trapping temperatures of 268-375 °C at 15-25 wt% NaCl eq., and a second generation 125-247 °C [Dias2021, abstract]. Use about 350-450 °C for the pocket stage and 125-375 °C for late quartz or amethyst. |
| Epithermal veins 160-270 °C, low salinity | **Roughly right** | Epithermal ore deposition is about 150-300 °C, shallower than 1.5 km, with low-sulfidation fluids under about 5 wt% NaCl eq. [Simmons2005, snippet]. Vein amethyst in Brazil: a first generation at 249-391 °C, a second at 82-203 °C [Dias2021, abstract]. |
| Agate nodules < 100 °C | **Right for mafic hosts; agate in general spans 20-230 °C** | Below 100 °C in basic volcanic hosts [Moxon2020, abstract]. 20-230 °C over all agates [Gotze2020, abstract]. Saxon lithophysae (thundereggs): 134-186 °C in the quartz [Gotze2023 p.34]. Paraná geodes: 15-60 °C [ArduinRode2025]. |
| Septarian concretions < 50 °C | **Confirmed** | Clumped isotopes give 9-19 °C for the body and early cements, with late spar up to 43 ± 6 °C [Paxton2021, abstract]. Another study gives 20-50 °C [Loyd2014, snippet]. |
| Attribution of this mapping to Mineralogical Magazine | **Not found** | The one Mineralogical Magazine paper among the user's links [Dias2021] covers amethyst from basalt, veins and pegmatites only. |

---

## 1. `parana-amethyst`: Ametista do Sul (Brazil) and Los Catalanes / Artigas (Uruguay)

### Summary

Giant amethyst geodes sit in the Early Cretaceous (about 134-135 Ma) Paraná-Etendeka flood basalts [ArduinRode2025; Hartmann2012].
- **Brazil (Ametista do Sul):** high-Ti lavas (2-4 wt% TiO2) [ArduinRode2025].
- **Uruguay (Los Catalanes):** low-Ti lavas (< 2 wt% TiO2), in the upper levels of three flows, each under 60 m thick. Mineralised levels are subhorizontal and 5-9 m thick [ArduinRode2025].

How the cavity opened is disputed:
- **Magmatic protogeode:** a bubble of CO2-rich basalt-derived fluid [Morteani2010, abstract].
- **Epigenetic opening:** in brittle basalt already altered to more than 60 vol% clay, by overpressured aqueous fluid at 100-150 °C and 1.2-5.5 bar [Duarte2009, snippet, uncertain].
- **Ballooning model:** finite-element modelling shows that only altered rock with a Young's modulus of 1-2 GPa can "balloon". That happens at a water vapour pressure of about 0.5 MPa under 5-20 m of altered basalt cover. A transition (yield) point below 0.18 MPa gives prolate cavities, above it oblate ones [Hartmann2012, abstract].

The infill is low temperature and much later than the lava:
- **Ametista do Sul:**
  - Colourless quartz and amethyst formed at 40-80 °C, with pulses of rising fluid up to 80-90 °C into host rock below 45 °C.
  - Calcite generations and late gypsum formed below 45 °C.
  - Salinity modes for stages II, III and IV are about 5.3, 3.4 and 0.3 wt% NaCl eq.
  - The fluids were chloride-sulfate sedimentary brines from deeper parts of the Guaraní aquifer system [Gilg2014, abstract via snippets].
- **Los Catalanes:** primary one-phase inclusions and triple-oxygen isotopes give 15-60 °C, with meteoric, groundwater-like fluid from pure water up to rarely over 3 wt% NaCl eq. [ArduinRode2025, full text].
- **Artigas (earlier study):** amethyst at 50-120 °C from fluid inclusions, and calcite at about 24 °C from oxygen isotopes [Morteani2010, abstract].
- **Rejected high values:** temperatures of 152-238 °C, or 200-300 °C, from two-phase inclusions are attributed to leaked inclusions [ArduinRode2025 discussing Proust and Fontaine 2007].

### User claims checked

| Claim | Verdict |
|---|---|
| Amethyst 40-90 °C | **Supported for Ametista do Sul**: 40-80 °C with pulses to 80-90 °C [Gilg2014]. Uruguay is colder, 15-60 °C [ArduinRode2025]. |
| "Some pulses to 120 °C" | **Not in [Gilg2014]**. The 120 °C upper bound is Morteani's Artigas range, 50-120 °C [Morteani2010]. |
| 4.7-5.8 wt% NaCl eq. | **Partly supported.** The 5.3 wt% stage II mode is in [Gilg2014] (abstract). The 4.7-5.8 range appears in a citing paper and a garbled snippet of the [Gilg2014] PDF **(uncertain)**. Uruguay is much lower, under 3 wt% [ArduinRode2025]. |
| Oxidising chloride-sulfate brine in stage II | **Supported**: the stages after stage I turn more oxidising and microbial sulfate reduction stops [Gilg2014, snippet]. |
| Young's modulus 1-2 GPa | **Supported** [Hartmann2012, abstract]. |
| Vapour pressure 0.12-0.55 MPa | **Supported as 1.2-5.5 bar** at 100-150 °C [Duarte2009, snippet, uncertain]. [Hartmann2012] uses about 0.5 MPa. |
| 5-20 m cover | **Supported**: altered basalt cover of 5-20 m during ballooning [Hartmann2012]. This is the overburden within the lava pile at the time, not today's cover. |
| Celadonite + biogenic sulfate reduction in stage I | **Supported**: stage I celadonite, chalcedony and pyrite under reducing conditions. Pyrite δ34S of -25 to -32 ‰ points to bacterial (organotrophic) sulfate reduction [Gilg2014, snippet]. |
| Late calcite, gypsum, barite below 45 °C | **Supported for calcite and gypsum** [Gilg2014]. Barite is in stage IV [Gilg2014, snippet], but no separate barite temperature was seen. |
| "Down to about 24 °C" | That number is Artigas calcite [Morteani2010], not Ametista do Sul. |
| Radiation from the basalt activates the Fe centres | **Not verified.** Irradiation creating the amethyst colour centre is established (Lehmann and Moore 1966, see `rendering.md`). That the dose comes from the basalt itself was not found in a source read here. |

### Staged timeline

| # | Stage | Rel. duration (sim choice) | T (°C) | Silica regime | Fe, redox | Salinity (wt% NaCl eq.) | pH | Phases | Habit |
|---|---|---|---|---|---|---|---|---|---|
| 0 | Cavity opening | 0.05 | 100-150 at opening [Duarte2009] (disputed; magmatic bubble in [Morteani2010]) | none | n/a | n/a | n/a | void in clay-altered basalt | cap-shaped, oblate or prolate [Gilg2003; Hartmann2012] |
| I | Rim | 0.25 | 15-35 for chalcedony (Uruguay, isotopes) [ArduinRode2025]; celadonite 22-60 (literature cited there) | chalcedony; optional brownish opal-A spherulites at the wall [ArduinRode2025] | reducing; pyrite from bacterial sulfate reduction [Gilg2014] | no inclusions to measure [Gilg2014]; early calcite up to 1.6 (Uruguay) | n/a | celadonite (mm rim) + zeolite + smectite, then chalcedony, early calcite [ArduinRode2025] | fibrous radial chalcedony, spherulites, wall-lining bands plus horizontal (onyx) bands [ArduinRode2025] |
| II | Quartz then amethyst | 0.4 | 40-80, pulses to 80-90 (Brazil) [Gilg2014]; 15-60 (Uruguay) [ArduinRode2025] | quartz (falling supersaturation, competitive growth) [ArduinRode2025] | turning oxidising; Fe for amethyst; goethite and hematite inclusions [Gilg2014; ArduinRode2025] | about 5.3 (Brazil) [Gilg2014]; up to 3.0 (Uruguay) [ArduinRode2025] | n/a | colourless quartz grading into amethyst; anhydrite (Brazil) [Gilg2014]; occasional prasiolite | mm-scale anhedral quartz growing coarser inward, ending in euhedral amethyst points [ArduinRode2025] |
| III | Early calcite (Brazil) / late calcite (Uruguay) | 0.15 | < 45 [Gilg2014]; 17-60 [ArduinRode2025]; about 24 at Artigas [Morteani2010] | none | oxidising | about 3.4 (Brazil); up to 1.5 (Uruguay) | groundwater today pH 7.2-8.0 [ArduinRode2025] | calcite | mm- to dm-scale calcite, euhedral to light yellow anhedral [ArduinRode2025] |
| IV | Late sulfates and accessories | 0.15 | < 45 [Gilg2014] | none | oxidising; sulfate δ34S 7.5-9.9 ‰ [Gilg2014] | about 0.3 (Brazil) [Gilg2014] | n/a | barite, late calcite, gypsum (Brazil) [Gilg2014]; white fluorite spherulites, goethite needles, pyrite (Uruguay) [ArduinRode2025] | small accessory crystals on the amethyst |

Notes for the model:
- Stage II can alternate with a return to stage I (chalcedony, then quartz, then chalcedony again), which is evidence of a second pulse of highly supersaturated fluid. Some geodes hold only stage I, and some are empty [ArduinRode2025].
- Present-day groundwater in the basalt carries 19.2-24.2 mg/L Si, about 41-52 mg/L SiO2 [ArduinRode2025 p.712, MEASURED].
- Water budget [ArduinRode2025 p.717]: from 23.24 mg/L "dissolved Si" and a limit of 7 mg/L the authors get at least 163 L of water per cm³ of quartz, over "millions of years" (their interpretation, not a date). The 163 L only follows if the drop of 16.24 mg/L is read as SiO2 (2650 / 16.24). Read as Si, the unit of the measurement, the drop is 34.7 mg/L SiO2 and the need is about 76 L per cm³ (INFERRED), so the published figure is about 2.1 times too high.
- Exchange in the sim: 20 cavity volumes per kyr (PROXY, docs/sim-model.md "Exchange rate per preset").
- Silica geothermometers on that groundwater give 30-39 °C (amorphous silica) and 62-70 °C (quartz). That fits a quartz-saturated fluid with S_am < 1, i.e. the faceted regime.

### Cavity and host

- **Size, Ametista do Sul:** a few cm to 6 m [Gilg2003, as in `formation.md`].
- **Size, Los Catalanes** [ArduinRode2025]:
  - Flow 3 has geodes up to 5 m long and about 10 t.
  - Flow 2 has mostly prolate geodes with horizontal long axes, typically 50-70 cm and up to 100 kg.
  - Flow 4 has cylindrical "capillas" with planar bases and vertical long axes up to 2 m, exceptionally 3 m.
- **Shapes:** irregular, spherical, oblate and prolate, mostly with horizontal long axes [ArduinRode2025].
- **Host:** altered (clay, zeolite, smectite) basalt or basaltic andesite. The basalt is dark grey and the geode skin is green-grey celadonite.

### Visual signature (cut or broken specimen)

From the wall inward [ArduinRode2025, Fig. 2 and petrography]:
1. A thin (mm) green fibrous celadonite skin, sometimes with brownish opal spherulites.
2. Grey-white to blue-grey concentric chalcedony. Its thickness varies from a few mm to the whole fill (sim choice: 2-15 mm), and it may have horizontal onyx bands at the base.
3. A thin zone of colourless, sugary mm-scale quartz.
4. Amethyst points growing larger toward the void. Colour is concentrated at the tips and in the r sectors (see `rendering.md`).
5. Optional late crystals on top: clear to light yellow calcite (mm to dm), small white fluorite spheres, golden pyrite specks.

Hematite inclusions show as small brownish plates inside the amethyst. Amethyst crystal size is not given in the sources read; sim choice 5-30 mm.

### Machine table

| parameter | value / range | unit | sim default | source |
|---|---|---|---|---|
| host | altered basalt / basaltic andesite, flows < 60 m | n/a | altered basalt | ArduinRode2025 |
| host Young's modulus (ballooning) | 1-2 | GPa | 1.5 | Hartmann2012 |
| vapour overpressure at opening | about 0.5 (Hartmann); 0.12-0.55 (Duarte) | MPa | 0.5 | Hartmann2012; Duarte2009 (uncertain) |
| cover during opening | 5-20 | m | 10 | Hartmann2012 |
| opening T | 100-150 (epigenetic model; disputed) | °C | 120 | Duarte2009 (uncertain) |
| prolate/oblate switch (yield point) | < 0.18 prolate, > 0.18 oblate | MPa | 0.15 | Hartmann2012 |
| geode length | 0.05-6 (Uruguay flows: 0.5-0.7, up to 5) | m | 0.4 | Gilg2003; ArduinRode2025 |
| aspect | oblate or prolate, horizontal long axis; capillas vertical | ratio | 1.4 horizontal | ArduinRode2025 |
| celadonite rim | mm-thick | mm | 1 | ArduinRode2025 |
| stage I T (chalcedony) | 15-35 | °C | 30 | ArduinRode2025 |
| stage II T (quartz, amethyst) | 40-80, pulses 80-90 (BR); 15-60 (UY) | °C | 55 | Gilg2014; ArduinRode2025 |
| stage III-IV T (calcite, gypsum) | < 45; calcite about 24 at Artigas | °C | 30 | Gilg2014; Morteani2010 |
| salinity stage II / III / IV (BR) | 5.3 / 3.4 / 0.3 | wt% NaCl eq. | same | Gilg2014 (abstract) |
| salinity (UY) | 0 to about 3 | wt% NaCl eq. | 1 | ArduinRode2025 |
| fluid silica (groundwater analogue) | 19.2-24.2 as Si (41-52 as SiO2) | mg/L | 22 as Si | ArduinRode2025 p.712 |
| exchange of the cavity fluid | not found; 30-60 from the groundwater budget (INFERRED) | per kyr | 20 (proxy) | none |
| redox switch | reducing (stage I) to oxidising (II-IV) | n/a | at stage II start | Gilg2014 (snippet) |
| pyrite δ34S stage I | -25 to -32 | ‰ | n/a | Gilg2014 (snippet) |
| late phases | calcite, gypsum, barite (BR); calcite, fluorite, pyrite, goethite (UY) | n/a | calcite on | Gilg2014; ArduinRode2025 |
| repeat stage I after II | sometimes | probability | 0.2 (sim choice) | ArduinRode2025 (qualitative) |
| amethyst point length | not found | mm | 15 (sim choice) | none |

---

## 2. `moroccan-agate`: Sidi Rahal, Bou Hamza, Western Atlas (Asni, Agouim)

### Summary

The agates fill amygdales (and some fissures) in Upper Triassic doleritic basalts of the Central Atlantic Magmatic Province, mostly dated at 200 ± 1 Ma [Powolny2024, full text]. Localities:
- High Atlas: Tizi-n-Tichka, Agouim, Asni, Sidi Rahal.
- Between the Middle and High Atlas: Kerrouchen, Bou Hamza (Midelt province).

Sidi Rahal [DumanskaSlowik2013, abstract and page summary]:
- Lens-shaped bodies up to 25 cm; the studied samples were 4-15 cm.
- Pink outer rim of opal-CT.
- Then a red to red-brown layer coloured by hematite and goethite. Rim layers are 0.1-1.0 cm thick.
- Then a blue-grey or white-grey interior of fibrous α-quartz with minor moganite.
- Cu sulfides in the centre, Ti oxides, calcite and an organic substance.
- Formation was linked to Fe3+ activity in silica-rich fluids.
- No formation temperature was reported.

Bou Hamza [Powolny2024, full text]:
- Mostly monocentric bodies with quartz-rich centres, no more than several centimetres across.
- The outermost layer is a thin, bluish, translucent chalcedony, followed by alternating orange-to-yellow bands. Hematite gives the red, goethite the yellow.
- Moganite is up to 31 wt% in length-fast chalcedony and up to 18 wt% in quartzine. Total water is 0.5-0.7 wt%.
- Raman on carbonaceous material gives a deposition temperature of about 74 °C.
- The paper summarises agate formation as roughly below 120 °C, with some fluid-inclusion data above 150 °C that may reflect burial re-equilibration.

Western Atlas, Asni and Agouim [Prsek2020, abstract]:
- Jigsaw-puzzle and feathery quartz are read as recrystallisation of metastable silica (opal, massive chalcedony).
- Lattice-bladed quartz (after barite and calcite) is ascribed to boiling, which may also have triggered Cu and Fe sulfides.
- Moganite ranges from 0 to 78 wt%. Inclusions are hematite, celadonite, carbonaceous material and rutile.

### User claims checked

| Claim | Verdict |
|---|---|
| Triassic basalts | **Supported** (Upper Triassic, CAMP, about 200 Ma) [Powolny2024; DumanskaSlowik2013]. |
| Lens cavities up to 25 cm | **Supported** for Sidi Rahal [DumanskaSlowik2013]. Bou Hamza bodies are only several cm [Powolny2024]. |
| < 120 °C with "early pulses > 150 °C" | **Partly wrong.** [Powolny2024] says < 120 °C generally, and that some > 150 °C fluid-inclusion values exist but may come from burial re-equilibration, not early pulses. Its own estimate for Bou Hamza is about 74 °C. |
| Fe3+-rich fluids, trace Ti, Cu sulfides, organic C | **Supported** [DumanskaSlowik2013; Powolny2024; Prsek2020]. |
| Pink opal-CT rim, then red/brown hematite-goethite band, then blue-grey fibrous quartz + moganite core | **Supported for Sidi Rahal** [DumanskaSlowik2013]. Bou Hamza instead starts with a bluish translucent chalcedony layer [Powolny2024]. |
| Boiling gives pseudobladed quartz and jigsaw textures | **Half right.** Boiling is invoked for lattice-bladed quartz only. Jigsaw and feathery textures are attributed to recrystallisation of metastable silica [Prsek2020]. |
| "Powolny et al. 2020, Minerals 10(2):198" | **Wrong first author.** The paper is Pršek, Dumańska-Słowik, Powolny et al. 2020 (Crossref). |

### Staged timeline

| # | Stage | Rel. duration (sim choice) | T (°C) | Silica regime | Fe, redox, other | Salinity, pH | Phases | Habit |
|---|---|---|---|---|---|---|---|---|
| 1 | Wall contact | 0.05 | < 120 [Powolny2024] | none / clay | celadonite, Fe oxides | alkaline suggested by moganite [DumanskaSlowik2013] | celadonite, relict pyroxene contact [Powolny2024] | thin skin |
| 2 | Outer rim | 0.15 | sim 80 | chalcedony / opal (S_am >> 1) | Fe3+ | n/a | opal-CT, pink (Sidi Rahal) [DumanskaSlowik2013] **or** bluish translucent chalcedony (Bou Hamza) [Powolny2024] | wall-lining, 1-10 mm |
| 3 | Pigmented bands | 0.4 | about 74 (CM thermometer) [Powolny2024] | chalcedony | hematite (red), goethite (yellow), rutile; minor carbonaceous matter | n/a | length-fast chalcedony and quartzine, moganite up to 31 wt% | fortification bands, 0.1-1 cm packets [DumanskaSlowik2013] |
| 4 | Interior | 0.3 | sim 60 | chalcedony grading to quartz | low Fe; Cu sulfides in centre [DumanskaSlowik2013] | boiling locally (Western Atlas) [Prsek2020] | blue-grey to white fibrous quartz + moganite; mosaic and feathery quartz; lattice-bladed quartz after barite/calcite (W Atlas) | wall-lining, then a drusy quartz centre [Powolny2024] |
| 5 | Late | 0.1 | low | none | Mn2+ in calcite (CL) | n/a | calcite in voids and fissures [DumanskaSlowik2013; Powolny2024] | small rhombs, fissure fill |

### Implementation (Moroccan look round)

What `src/sim/presets/moroccan-agate.ts` takes beyond the table above (all sim choices unless a source is named; photos ref-31 and ref-12 are of uncertain locality, geometry and colour sequence only):
- Hematite red packets are broad (pulse 40 kyr, duty 0.7, slow oscillator) rather than many fine lines; packets of 1 to 10 mm [DumanskaSlowik2013].
- The interior chalcedony carries pale pink hematite pulses (Fe3+ throughout, [DumanskaSlowik2013]) and two dark bands for the carbonaceous matter that [Prsek2020] and [DumanskaSlowik2013] list (the dark channel of the timeline).
- The quartz druse gets Al so it grades towards smoky (ref-12 shows a dark druse; hematite dusting of the quartz is not modelled).
- The rim is laid down as opal-A and ages to the opal-CT measured today (DumanskaSlowik2013 pp.153, 157-158; Prsek2020 p.12 gives the same path, opal-A to opal-CT). The ageing after the run is MODELLED: 200 Myr at 25 °C (docs/sim-model.md "Opal").
- The opal band under the celadonite skin is darker (Mn 60 ppm), as the dark olive-grey band of ref-12.

### Visual signature

- **Exterior:** grey-brown basalt skin, lens-shaped.
- **Cut face:**
  - a pink to salmon outer rim a few mm thick (Sidi Rahal);
  - then red to red-brown bands;
  - then a wide, blue-grey to white-grey translucent interior with fine fortification banding;
  - a small quartz druse or a solid centre;
  - often an infiltration channel (osculum) crossing the rim [Powolny2024; DumanskaSlowik2013].
- **Bou Hamza variant:** a bluish translucent outer layer, then orange and yellow bands, then a quartz centre [Powolny2024].
- **Band packets:** 1-10 mm [DumanskaSlowik2013]. Individual bands are sub-mm (sim choice 0.2-0.5 mm).

### Machine table

| parameter | value / range | unit | sim default | source |
|---|---|---|---|---|
| host | Upper Triassic doleritic basalt (CAMP) | n/a | basalt | Powolny2024 |
| host age | 200 ± 1 | Ma | 200 | Powolny2024 (citing CAMP dating) |
| nodule size | 4-25 (Sidi Rahal); several cm (Bou Hamza) | cm | 10 | DumanskaSlowik2013; Powolny2024 |
| shape | lens-shaped, monocentric | n/a | lens, aspect 1.45, 5.5 x 3.8 cm (sim choice, ref-12) | DumanskaSlowik2013 |
| formation T | < 120 general; about 74 (Bou Hamza) | °C | 75 | Powolny2024 |
| outer rim | opal-CT pink / bluish chalcedony | n/a | opal-CT pink | DumanskaSlowik2013; Powolny2024 |
| rim layer thickness | 0.1-1.0 | cm | 0.4 | DumanskaSlowik2013 |
| red pigment | hematite | n/a | Fe-oxide 0.5 | DumanskaSlowik2013; Powolny2024 |
| yellow pigment | goethite | n/a | 0.3 | Powolny2024 |
| moganite | 0-78 (W Atlas); up to 31 (Bou Hamza LF) | wt% | 15 | Prsek2020; Powolny2024 |
| water in chalcedony | 0.5-0.7 | wt% | 0.6 | Powolny2024 |
| boiling textures | lattice-bladed quartz (W Atlas only) | on/off | off | Prsek2020 |
| centre | drusy quartz or solid; Cu sulfide specks | n/a | small druse | Powolny2024; DumanskaSlowik2013 |

---

## 3. `enhydro`: water-sealed agate or chalcedony geode

### Summary

- **What it is:** an agate or chalcedony nodule whose central void still holds liquid water and a movable bubble. No primary study of enhydro formation was found.
- **What the sources show:**
  1. Basalt geodes in the Paraná province crystallised from groundwater-like fluid at 15-60 °C [ArduinRode2025] or 40-90 °C [Gilg2014]. The fluid ranged from pure water up to about 3-5 wt% NaCl eq.
  2. Closed geodes still hold water today. In a closed Uruguayan geode, that water resembles present groundwater but is depleted in silica: under 7 mg/L Si, against 19.2-24.2 mg/L Si in groundwater (MEASURED, p.712). The paper mixes units: p.712 gives the 7 mg/L as Si, p.714 as SiO2. Its isotopes are slightly shifted from the groundwater baseline. The authors read this as interconnectivity that is "not instantaneous" [ArduinRode2025]. So the water in a closed geode is probably not the original mineralising fluid, but it exchanges only slowly.
  3. Wikipedia's statement that the chalcedony shell is permeable is tagged "dubious" there [Enhydro-WP, pointer only]. Point 2 is the better evidence for slow exchange.
- **Butler et al. 2014 (GSA abstract only, a poster; not peer reviewed) [Butler2014]:**
  - Enhydro agates from Rio Grande do Sul, Brazil, are said to have begun forming 60-40 Ma ago. That age conflicts with the 134 Ma host and is not supported by the papers above.
  - Water was drilled out aseptically. It showed cell-like forms about 1 µm across, with motility-like movement. Nucleic acid yields were low. Black needles inside were Mn oxides (manganite to psilomelane).
  - The abstract proposes thermophilic, chemolithotrophic microbes as a hypothesis, not a result.
  - No 2018 paper by the same group was found; only the 2014 abstract was seen.
- **User note "trapped 50-150 °C":** not found in any source. For Paraná-type enhydros the evidence points to 15-90 °C.

### Bubble volume fraction from thermal contraction

Assumptions:
- The cavity is sealed full of liquid at the trapping temperature T and the volume stays constant (isochoric).
- On cooling to 20 °C the liquid contracts, and the freed volume becomes vapour (its mass is negligible).
- Then the vapour fraction is `phi = 1 - rho_liquid(T) / rho_liquid(20 °C)`.

Densities are from the NIST Chemistry WebBook, which uses the IAPWS-95 formulation [NIST-WebBook; Wagner2002]. Liquid density is at 0.1 MPa, or at saturation where Psat > 0.1 MPa. The 20 °C reference is saturated liquid, 998.162 kg/m3.

| trapping T (°C) | rho_liquid (kg/m3) | bubble fraction at 20 °C |
|---|---|---|
| 25 | 997.047 | 0.11 % |
| 40 | 992.216 | 0.60 % |
| **50** | 988.034 | **1.0 %** |
| 60 | 983.195 | 1.5 % |
| 80 | 971.790 | 2.6 % |
| **100** | 958.349 (saturated) | **4.0 %** |
| **150** | 917.008 (saturated) | **8.1 %** |

Caveats:
- **Pressure:** 1 MPa raises the density by only about 0.04 % (NIST values at 50 °C: 988.034 vs 988.427).
- **Salinity:** a few wt% NaCl raises the density but changes the contraction only slightly (not quantified here).
- **Host contraction:** the cavity itself shrinks slightly on cooling, which makes the bubble a little smaller. This is my estimate; it was not taken from a source.
- **Bubbles may not appear at all.** Liquid trapped below about 50-70 °C is often metastable and stays one-phase, so no bubble nucleates. That is exactly why [Gilg2014] and [ArduinRode2025] had to nucleate bubbles with a femtosecond laser, and why about 90 % of the Uruguayan inclusions were one-phase.
- **Consequence for the sim:** contraction alone gives at most a few percent of gas for realistic Paraná temperatures. Specimens with large, freely moving bubbles (tens of percent) therefore need partial filling, water loss or exchange through the shell. This is an inference from the numbers above, not a sourced statement.

### Staged timeline

Base it on `parana-amethyst` or a plain agate preset, then add the sealing stage.

| # | Stage | Rel. duration (sim choice) | T (°C) | Silica regime | Impurities | Salinity | Phases | Habit |
|---|---|---|---|---|---|---|---|---|
| 1 | Rim and banding | 0.5 | 15-60 [ArduinRode2025] | chalcedony | Fe oxides; Mn oxide needles possible [Butler2014] | 0-3 wt% | chalcedony, agate | wall-lining bands |
| 2 | Quartz lining (optional) | 0.2 | same | quartz | low | same | drusy quartz | small points |
| 3 | Seal | instant | same | none | n/a | n/a | the shell becomes effectively impermeable (sim switch) | n/a |
| 4 | Cooling to the surface | long | to 20 | none | n/a | n/a | vapour bubble = contraction fraction (table above) | n/a |
| 5 | Slow exchange or loss (optional) | very long | ambient | none | silica-depleted water (under 7 mg/L Si, p.712; written as SiO2 on p.714) [ArduinRode2025] | as groundwater | bubble grows if water is lost (sim choice) | n/a |

### Visual signature

- **Cut or polished window:** a translucent grey to white chalcedony shell, often thin (sim choice 3-10 mm), polished so the water is visible.
- **Inside:**
  - a clear liquid with a meniscus and a gas bubble that moves when tilted;
  - submerged quartz points nearly vanish, because the quartz/water reflectance F0 is 0.0054 (see `rendering.md`);
  - black Mn-oxide needles in some specimens [Butler2014].

### Machine table

| parameter | value / range | unit | sim default | source |
|---|---|---|---|---|
| trapping T | 15-60 (UY); 40-90 (BR) | °C | 50 | ArduinRode2025; Gilg2014 |
| bubble fraction from contraction | 0.1 (25 °C) to 4.0 (100 °C), 8.1 (150 °C) | vol % | 1.0 | NIST-WebBook / Wagner2002, computed here |
| rho_liquid at 20 °C (reference) | 998.162 | kg/m3 | 998.162 | NIST-WebBook |
| metastable no-bubble probability at T < 60 °C | high (about 90 % of inclusions are one-phase in UY) | fraction | 0.5 (sim choice for a visible cavity) | ArduinRode2025 |
| extra water loss | 0 to free | vol % | 0 (slider) | inference; Enhydro-WP flagged dubious |
| enclosed water SiO2 | about 7 | mg/L | 7 | ArduinRode2025 |
| enclosed water pH | 7.5 | pH | 7.5 | ArduinRode2025 |
| salinity | 0-3 | wt% NaCl eq. | 0.5 | ArduinRode2025 |
| Mn-oxide needles | present in some | on/off | off | Butler2014 (abstract) |

---

## 4. `thunderegg`: rhyolite lithophysae with a star-shaped core

### Summary

Hosts:
- **Oregon:** high-silica rhyolite flows and welded ash-flow tuffs, for example the John Day Formation (late Oligocene to early Miocene) at Priday Ranch and the Ochoco Mountains, plus Succor Creek, Buchanan and others [OreBin1965].
- **Saxony:** Permian rhyolitic ignimbrite and lava of the NW-Saxonian and Sub-Erzgebirge basins (St. Egidien, Chemnitz, Kemmlitz) [Gotze2023, abstract; Gotze2016, snippet].

The egg starts as a high-temperature crystallisation domain:
- A spherulite of radial cristobalite and alkali feldspar grows in hot glass [Staples1965, quoting Ross 1941 and Peck 1964], with tridymite also named [Breitkreuz2013, snippet].
- A cavity then opens inside it. Ross attributed this to volatiles released by crystallisation plus shrinkage, rupturing along symmetric planes.
- The ideal cavity is a pyritohedron with 12 inward-projecting pyramids, so a cut shows a 4- or 5-pointed star [Staples1965].
- Breitkreuz favours transient tensional stress at the crystallisation front above the glass transition [Breitkreuz2013, snippet]. Tg of rhyolite glass is roughly 620-700 °C (snippet value, **uncertain**).
- In thick ignimbrites the lithophysae lie in the vapour-phase zone. They are mostly under 2.5 cm but can reach a foot or more [OreBin1970].

Infill comes later, at lower temperature [Staples1965, thin sections]:
- Colloform opal at the rim, then a thin spherulitic length-slow shell.
- Then length-fast fibrous chalcedony normal to the walls, with Liesegang rings and sector growth inward.
- Euhedral quartz in any remaining void.
- Moss and plume textures are iron hydroxide and silicate filaments grown into the gel.

Temperatures:
- Saxon lithophysae [Gotze2023, full]: fluid inclusions in the macrocrystalline quartz of the agates homogenize at 134 to 186 °C (MEASURED, p.34, Table 6 p.37; host mineral p.39). The lowest value per site is a minimum trapping temperature: 157 °C (Börtewitz), 177 °C (Mügeln), 134 °C (Gröppendorf) (p.34). They constrain the quartz, not the rim.
- The paper does not mention opal, and no opened source identifies the rim opal of a thunderegg as opal-A or opal-CT.
- Buchanan, Oregon: cinnabar-red chalcedony puts deposition below 344 °C [Staples1965].

### Staged timeline

| # | Stage | Rel. duration (sim choice) | T (°C) | Silica regime | Fe, redox | Phases | Habit |
|---|---|---|---|---|---|---|---|
| 1 | Spherulite growth in hot glass | 0.05 | above Tg, about 620-700 (uncertain) | n/a (melt/glass) | n/a | cristobalite + alkali feldspar (tridymite) | radial fibres, warty shell [Staples1965] |
| 2 | Cavity opening | 0.02 | near Tg | n/a | n/a | star or pyritohedral void, 4-5 points | ribs on the exterior match the star points [Staples1965] |
| 3 | Glass alteration, opal rim | 0.1 | no source for the rim | chalcedony / opal (S_am >> 1) | Fe oxyhydroxide traces | opal, then length-slow spherulitic shell; host glass turns to illite-smectite [Gotze2023] | colloform |
| 4 | Banded fill | 0.5 | 134-186 in the later quartz (Saxony) [Gotze2023 p.34]; 20-230 for agate in general [Gotze2020] | chalcedony | Fe gives moss/plume, red-yellow; Hg (cinnabar) red at Buchanan | length-fast chalcedony, Liesegang-like bands, sectors; horizontal water-level bands possible | wall-parallel bands following the star outline |
| 5 | Quartz centre (if a void remains) | 0.3 | same or lower | quartz | clear | euhedral quartz | druse [Staples1965] |
| 6 | Weathering | 0.03 | ambient | none | Fe oxidation | host turns to clay, eggs weather out | n/a |

Salinity: 4.96 to 9.21, average 7.45 wt% NaCl eq., in the same quartz inclusions (MEASURED, [Gotze2023] p.34). No data for the rim and the chalcedony, and no pH data.

### Visual signature

- **Size and shape:** under 2.5 cm to 120 cm, most about baseball size (7-8 cm), spherical to ellipsoidal [OreBin1965].
- **Exterior:** drab brown rhyolite shell, warty or ribbed, with ribs that cross [Staples1965].
- **Cut face:**
  - a brown spherulitic rhyolite shell 1-3 cm thick (sim choice; not measured in a source);
  - a 4- or 5-pointed star core of grey-blue to white chalcedony, or opal;
  - bands parallel to the star walls, sometimes horizontal water-level layers;
  - moss or plume inclusions in green, red, yellow or orange (Priday);
  - a quartz druse if the centre is open [Staples1965].
- Not verified: band widths and the exact colours of the Saxon material.

### What the sim preset takes (`src/sim/presets/thunderegg.ts`, issue 38)

- Stages 3 to 5 of the table only: stages 1, 2 and 6 are pre-history or weathering and are not simulated. The cavity is the crack generator's result at t = 0 (4 to 5 pointed star, [Staples1965]).
- Host nodule radius 7.5 cm, within the baseball size of [OreBin1965]; shell thickness is the sim choice of the table.
- Temperatures: chalcedony 152 °C (an analogue: [Gotze2023] measured 134 to 186 °C in the later quartz), quartz 145 to 134 °C (inside that range). The opal rim is at 118 °C (INFERRED): no source gives its temperature, and at the 1000 ppm cap the fluid makes a sol only below about 128 °C.
- Salinity: the measured 7.45 wt% NaCl eq. in the quartz stage only. The earlier stages keep the 0.2 wt% proxy, because 7.45 wt% there would flocculate the rim sol completely (docs/sim-model.md "Opal").
- Round 2 (issue 38): wedge cavity with a polygonal core (ref-26), Mn track for the dark wall band, little pigment so the bands are blue-grey and white, wider pulse bands.
- Details round (ref-26): the Mn wall track now holds 50 ppm (fully dark) for the first 14 % of the chalcedony stage and falls to 0 at 22 % (was 7 % and 12 %), so the dark translucent band along the wall is thicker; a short `white chalcedony` stage (1.5 kyr, no Fe, no pigment, same temperature and silica as the banded stage) sits between the banded chalcedony and the quartz, for the white band before the drusy centre in ref-26. Staples1965 gives opal then chalcedony then quartz and the Fe and Mn oxides in the first layers; the white band and the widths are read off ref-26 (sim choices, no source gives them).
- Order opal, chalcedony, quartz, with Fe oxyhydroxide traces and Liesegang-like bands [Staples1965]. Horizontal water-level bands: strong gravity layering (a sim choice, the mechanism is the settling of silica sol [Gotze2020]).
- Flat-band gate (issue 52): the stages follow the Holzhey 2001 order for Thuringian lithophysae (Fig. 17 p.170): opal skin, wall-layered chalcedony (152 °C, steady supply, S_am under the sol threshold S_crit), water-level chalcedony (118 °C, inside Holzhey's 68 and 128 °C for horizontal agate, Table 9 p.176; short silica pulses above S_crit), the white band, quartz. Before the quartz stage the fluid has no source: pH 7 and 0.2 wt% NaCl eq. (SC1994 parent water as an analogue) and, in the water-level stage, 1 mM Al are labelled proxies (`src/sim/presets/thunderegg.ts`, docs/sim-model.md "Flat-band gate").
- Not taken: moss and plume inclusions, the spherulitic length-slow shell, cinnabar red, the host alteration to illite-smectite.
- Durations are sim choices: at these temperatures the supply limits the fill, so the stages last 1.3 to 10.5 kyr in the sim. The cavity fluid is exchanged 700 times per kyr (PROXY, docs/sim-model.md "Exchange rate per preset").

### Machine table

| parameter | value / range | unit | sim default | source |
|---|---|---|---|---|
| egg diameter | 2.5-120 (mostly about 8) | cm | 8 | OreBin1965 |
| lithophysa size in ignimbrite | mostly < 2.5, up to > 30 | cm | n/a | OreBin1970 |
| star points | 4 or 5 (12-pyramid pyritohedron) | count | 5 | Staples1965 |
| cavity-opening T | above Tg, about 620-700 | °C | 650 | Breitkreuz2013 (snippet, uncertain) |
| infill T | 134-186 (Saxony, quartz); 20-230 (agate generally) | °C | 160 | Gotze2023 p.34; Gotze2020 |
| infill upper bound (cinnabar) | < 344 | °C | n/a | Staples1965 |
| infill order | opal, spherulitic shell, chalcedony, quartz | n/a | same | Staples1965 |
| host | rhyolite flow or welded tuff; host glass altered to illite-smectite | n/a | rhyolite | Staples1965; Gotze2023 |
| host age | late Oligocene to early Miocene (OR); Permian (SN) | n/a | n/a | OreBin1965; Gotze2023 |
| shell thickness | not found | cm | 2 (sim choice) | none |
| salinity (quartz) | 4.96-9.21, average 7.45 | wt% NaCl eq. | 7.45 in the quartz stage, 0.2 before (proxy) | Gotze2023 p.34 |
| pH | not found | n/a | neutral (sim choice) | none |

---

## 5. `keokuk`: silicified anhydrite nodules in Mississippian carbonate

### Summary

The geodes come mainly from the lower Warsaw Formation (Mississippian, about 340 Ma): shale, shaly dolomite and limestone around Keokuk, Iowa [IGS-EM3; ISGS-Geobit3]. Similar geodes occur in the Fort Payne and Warsaw near Woodbury, Tennessee [Chowns1974].

Origin:
- Chowns and Elkins showed the Tennessee geodes are pseudomorphs after early-diagenetic anhydrite nodules of sabkha type. Silicification began before compaction, with silica probably from sponge spicules [Chowns1974, abstract fragments].
- Maliva instead put nodule growth in the shallow subsurface. Reflux of hypersaline brine dolomitised the sediment, and the Ca released raised anhydrite saturation [Maliva1987, snippet and Warren2016].
- An older model (calcite concretions dissolved and replaced) is in [Hayes1964, abstract fragment].
- The cauliflower exterior is the outline of the coalesced, chicken-wire anhydrite nodule [Warren2016; Chowns1974 title].

Silicification sequence [Warren2016, citing Milliken 1979 and Chowns1974]:
1. Volume-for-volume replacement at the margin by length-slow chalcedony (quartzine, lutecite), which copies the felted anhydrite laths. Length-slow chalcedony is the evaporite indicator of Folk and Pittman (1971).
2. Megaquartz grows inward, with anhydrite inclusions and crystal size increasing toward the centre.
3. Coarse, inclusion-free drusy euhedral quartz.
4. If the fill stops, a hollow remains. Later burial cements (calcite, dolomite, kaolinite, sulfides, barite) can fill it.

Silicification usually starts at less than about 500-1000 m burial [Warren2016]. A Tunisian analogue shows silica replacing outer anhydrite at pH < 9 while pH > 9 in the core blocked it [Warren2016].

Late mineral suite:
- One geode alone contains chalcedony, quartz and pyrite; then calcite, kaolinite, dolomite, siderite, hollandite, barite and celestine; goethite after pyrite; bitumen; and Au and Ag grains in the chalcedony shell [Mahaffey2022, abstract].
- Sphalerite and millerite are also reported, and petroleum in some geodes [ISGS-Geobit3].

Temperature:
- No measurement on Keokuk geodes was found.
- Regional analogue: Mississippi Valley-type fluids in the same formations of the Ozark region had Th 85-140 °C, salinity mostly 22-26 wt% NaCl eq., and were reducing (CH4-bearing) [Wenz2012, full text]. That the late geode sulfides formed from these fluids is plausible but **not shown**.

### Staged timeline

| # | Stage | Rel. duration (sim choice) | T (°C) | Silica regime | Fe, redox, other | Salinity, pH | Phases | Habit |
|---|---|---|---|---|---|---|---|---|
| 1 | Anhydrite nodule growth | 0.1 | near surface, sim 25-40 | none | n/a | hypersaline reflux brine [Maliva1987] | anhydrite nodule | coalesced nodules, cauliflower outline [Warren2016] |
| 2 | Rim silicification | 0.15 | shallow burial, sim 30-40 | chalcedony | early pyrite; reducing [Hayes1964; Mahaffey2022] | sulfate/Mg-rich; pH < 9 at the rim (analogue) [Warren2016] | length-slow chalcedony (quartzine, lutecite) | replacement rind, copies the lath fabric |
| 3 | Anhydrite dissolution + megaquartz | 0.3 | shallow to intermediate | quartz (moderate) | pyrite inclusions [Mahaffey2022] | fresher water dissolves anhydrite | megaquartz with anhydrite inclusions; mammillary blue-grey chalcedony layers [ISGS-Geobit3] | inward-coarsening quartz |
| 4 | Drusy quartz | 0.2 | burial, sim 40-90 (uncertain) | quartz (low) | clear | n/a | euhedral quartz | points, larger and fewer toward the centre [IGS-EM3] |
| 5 | Late cements | 0.2 | 85-140 if MVT-linked (analogue, uncertain) | none | sphalerite, millerite, pyrite, chalcopyrite; barite, celestine; bitumen [Mahaffey2022; ISGS-Geobit3] | basinal brine 22-26 wt% (analogue) [Wenz2012] | calcite (brownish early generation), dolomite, kaolinite, siderite | rhombs, hair-like millerite |
| 6 | Weathering | 0.05 | ambient | none | pyrite to goethite, iron staining | meteoric | n/a | geodes weather out [IGS-EM3] |

### Implementation (issue 49)

`presets/keokuk.ts` implements stages 2 to 5 for the cauliflower cavity (union of 5 to 12 spheres, docs/sim-model.md "Cauliflower cavity and the keokuk preset"). Durations 150 / 250 / 250 / 60 kyr and temperatures of 35, 45 to 60, 65 to 45 and 60 °C are sim choices inside the table above. The late calcite stage is kept small and below the 85 to 140 °C of the MVT analogue (that link is not shown, see Temperature). Late stages added: pyrite (a `late pyrite` stage of 50 kyr at 55 °C, reducing, a few small cubes, drive 0.25) and dolomite (a `dolomite crust` stage of 60 kyr at 65 °C, drive 0.3, a thin crust of small rhombs), after the calcite or before it as in the Mahaffey2022 order; all temperatures and durations are sim choices below the 85 to 140 °C MVT analogue (not shown for these geodes). Sphalerite, kaolinite, siderite, barite, celestine and millerite are not built. Sources opened for the rows: Handbook of Mineralogy pyrite (cubic Pa-3, a 5.4179, reflectance table 400 to 700 nm: R 45.5 at 460, 54.2 at 550, 55.3 at 610 per cent, which gives the f0 of the metal model) and dolomite (R-3, a 4.812, c 16.020, omega 1.679, epsilon 1.500, habit {10-11} in the old setting = {10-14} in this cell, colour colourless, white, pale pink, yellow, brown). Photos: ref-16 shows brown blocky crystals (calcite or dolomite) and a few bright glints on the lining; ref-19 no late phase. Targets come from ref-16 (rim, hollow share), ref-19 (points) and ref-13 (exterior), all uncertain as to locality, and from Warren2016 for inward coarsening (the only size metric is the p90 / p10 prism width and the per-shell crystal count).

### Visual signature

- **Size:** typically 5-15 cm, up to 76 cm [IGS-EM3]. Illinois: under 2.5 cm to over 60 cm, average 7.5-13 cm [ISGS-Geobit3].
- **Exterior:** roughly spherical, lumpy cauliflower surface, grey to tan or brown, harder than the grey dolomitic mudstone matrix.
- **Cut face:**
  - a white to grey chalcedony rind (sim choice 2-5 mm);
  - inner chalcedony layers in white, pink, grey, blue, yellow or orange [IGS-EM3];
  - transparent to white quartz points, larger toward the centre;
  - optional brownish calcite rhombs, bronze millerite hairs, brown iron staining, black bitumen.
  - Hollow, partly filled or solid [IGS-EM3; ISGS-Geobit3].
- Not verified: rind thickness and quartz crystal sizes. Sim choice: points 1-20 mm.

### Machine table

| parameter | value / range | unit | sim default | source |
|---|---|---|---|---|
| diameter | 2.5-76 (typ. 5-15) | cm | 10 | IGS-EM3; ISGS-Geobit3 |
| exterior | cauliflower (coalesced anhydrite nodule) | n/a | cauliflower | Chowns1974; Warren2016 |
| host | Warsaw Fm shale, shaly dolomite, limestone; about 340 Ma | n/a | dolomitic mudstone | IGS-EM3 |
| rim phase | length-slow chalcedony | n/a | quartzine | Warren2016; Chowns1974 |
| silicification depth | < 500-1000 | m | 300 | Warren2016 |
| silicification T | not measured (shallow burial) | °C | 40 (sim choice) | none |
| late cement T | 85-140 (regional MVT analogue) | °C | 100 | Wenz2012 (analogue) |
| salinity early / late | hypersaline / 22-26 wt% (analogue) | n/a | n/a | Maliva1987; Wenz2012 |
| pH rim / core | < 9 / > 9 (Tunisian analogue) | pH | 8.5 / 9.5 | Warren2016 |
| quartz size trend | increasing inward | n/a | x1.5 per shell (sim choice) | IGS-EM3; Warren2016 |
| hollow fraction | many hollow, many solid; no number | fraction | 0.6 (sim choice) | IGS-EM3 |
| late phases | calcite, dolomite, kaolinite, pyrite, sphalerite, millerite, barite, celestine, bitumen | n/a | calcite + pyrite | Mahaffey2022; ISGS-Geobit3 |

---

## 6. `celestine`: Sakoany (Madagascar); also small Moroccan "break your own" geodes

### Summary

- **Literature:** no peer-reviewed study of how the Sakoany celestine geodes formed was found. The main descriptive paper is [Wilson2010] (Mineralogical Record), which could not be opened. Everything below rests on a museum factsheet, a mineral database and dealer descriptions, so this preset is **thin**.
- **Host and size** [AustMuseum]:
  - The celestine layer is up to 30 m thick, between crinoidal limestone and sandy greywacke, deposited about 65 Ma ago.
  - Geodes reach 60 cm and 54 kg.
  - Dealer descriptions give a Paleocene age, more than 20 cm typical, and up to about 1 m. They are not cited by name and are **uncertain**.
- **Mechanism:** the general model is replacement of gypsum or anhydrite nodules. Sr-bearing water dissolves the Ca sulfate and celestine lines the void. This is documented for a hydrothermal analogue at Makhtesh Ramon, Israel, where Sr came from the host dolostone and S from dissolved marine gypsum [Anenburg2014, abstract]. That locality is hot (fluid inclusions around 200 °C next to a dyke), so it is a mechanism analogue only. For Sakoany, low-temperature diagenesis is assumed, not measured.
- **Colour** [Bernstein1979, abstract via snippets]: SO3-, SO2- and O- radical centres, stabilised mainly by K+ substituting for Sr2+. The colour bleaches at about 200 °C and is restored by irradiation, so the crystals were not heated above about 200 °C after colouring (inference).
- **Habit:** elongated, tapering, spear-like prisms dominated by {210}, with {101} and {011}. Crystals are a few cm up to about 15 cm, and the colour is usually even [Mindat, snippet; dealer descriptions].
- **Moroccan "break your own" geodes:** dealer descriptions only. They say a limestone exterior with quartz or chalcedony inside, from the Errachidia-Taouz area or "the Atlas". No geological literature was found, so this variant has no sourced parameters. Treat it as a small `keokuk`-like sedimentary geode with a carbonate rind, and mark it as unsourced.

### Staged timeline (all temperatures are sim choices unless sourced)

| # | Stage | Rel. duration | T (°C) | Supply regime | Chemistry, redox | Phases | Habit |
|---|---|---|---|---|---|---|---|
| 1 | Marine deposition | n/a | ambient | n/a | marine, organic-bearing | marl, limestone | n/a |
| 2 | Ca-sulfate nodule (general model) | 0.2 | < 40 | sulfate | sulfate-rich pore water | gypsum or anhydrite | nodular |
| 3 | Dissolution, Sr influx, cavity | 0.1 | 25-40 | Sr + SO4 | Sr from seawater or carbonate [Anenburg2014 analogue] | thin celestine rim | n/a |
| 4 | Celestine growth | 0.6 | < 200 (colour survives) [Bernstein1979] | low supersaturation, few large crystals | trace K (colour centre stabiliser) [Bernstein1979] | celestine only | {210} spear prisms pointing inward, 2-15 cm |
| 5 | Colour centre formation | post-growth | < 200 | n/a | natural irradiation (secondary sources only) | n/a | pale to medium blue |
| 6 | Weathering near the top of the unit | 0.1 | ambient | n/a | oxidising, Fe oxides | brownish staining | n/a |

### Implementation (issue 48)

`presets/celestine.ts` is the mineral-table pilot: a mineral row `celestine` (track driven by the stage track `celestine`, no Sr or SO4 transport), a shape row (spear prism {210} with {101} and {011} terminations), material `Celestine` (id 11) and no new WGSL function. Stages: a 120 kyr chalcedony lining (30 °C), a 60 kyr thin white quartz druse (40 °C, the white crust of ref-14, dealer descriptions only) and a 400 kyr celestine stage (30 °C, drive 0.3), all temperatures, durations and drives sim choices inside the table above. The cavity is a squat ellipsoid (5.0 by 4.2 by 6.6 cm).

Sources opened for this step: the Handbook of Mineralogy celestine entry (PDF from the Mineral Data Publishing site; cell a 8.359, b 5.352, c 6.866 in Pnma; forms {001}, {210}, {011}, {101}, {102}, {122}; elongated along [010] or [001], to 45 cm; optics alpha 1.619 to 1.622, beta 1.622 to 1.624, gamma 1.630 to 1.632, mean used 1.625; pleochroism weak, indigo-blue when blue). The webmineral page (cell and axial ratio 1.5618:1:1.2828, the same cell; optics 1.621 to 1.632) agrees. Mindat sits behind a bot challenge page and was not opened. Not opened: Bernstein1979 (the 200 °C bleach is taken from the snippets above), Wilson2010.

Interfacial angles: neither opened source lists them, so the angles are computed from the Handbook cell with `g = (h/a, k/b, l/c)`: (210) to (2-10) 75.98 degrees, {101} normal 39.4 degrees from c (78.8 between the two faces), {011} normal 52.1 degrees from c (104.1 between). They are not checked against a printed table; the one comparison is the 78 degrees of the barite {210} prism "from memory" in pressure-temperature.md section 7. Flagged. The Pnma/Pbnm mapping is used as written there ({210} Pnma = {021} Pbnm); axes of the shape are (a, b, c) = (x, y, z).

Flagged sim choices: the termination supports (3.6 and 2.9 times the prism one, a spear of about three widths; ref-14 shows chunkier blades); the rate (`celestineRateScale`, `celestineEaKJ`) and nucleation (`celestineNucleation`, `celestineSpacingCm`) parameters, none with a source; the absorption `sigma` (0.45, 0.12, 0) per cm and haze, fitted by eye to ref-14; the bleach range 150 to 250 °C around the single 200 °C number. Solubility: only the 1983 database value (log K -6.578, dH +0.228 kcal/mol, pressure-temperature.md section 4) exists and it is not used, the stage track sets the drive. Targets in `hillclimb/targets.json` are ranges chosen around the first run (photo estimates), so a score of 0 says the preset sits inside its own estimates, not that it matches Sakoany.

### Visual signature

- **Exterior:** not documented in the sources read. Sim choice: dull grey-beige marly limestone rind, roughly spheroidal.
- **Cut or broken face:**
  - a thin pale rind;
  - then a palisade of glassy, pale sky-blue to medium-blue celestine blades pointing into a large open void;
  - few, large crystals;
  - little or no banding.

### Machine table

| parameter | value / range | unit | sim default | source |
|---|---|---|---|---|
| geode diameter | up to 60 (dealers: to about 100) | cm | 30 | AustMuseum (dealers uncertain) |
| crystal length | few to 15 | cm | 5 | Mindat (snippet) |
| host | marl / crinoidal limestone, sandy greywacke above | n/a | marly limestone | AustMuseum |
| age | about 65 (Paleocene; sources disagree) | Ma | 60 | AustMuseum (uncertain) |
| growth T | low, diagenetic; < 200 for colour survival | °C | 30 (sim choice) | Bernstein1979 (inference) |
| colour bleaching T | about 200 | °C | 200 | Bernstein1979 |
| colour centres | SO3-, SO2-, O-, K+-stabilised; bands 425, 575-585, 605-618 nm | n/a | blue absorption near 600 nm | Bernstein1979 (snippet) |
| mineralogy | celestine only (calcite, limestone associates) | n/a | celestine | Mindat (snippet); AustMuseum |
| salinity, pH | not found | n/a | marine-like (sim choice) | none |

---

## 7. `laguna-coyamito`: Chihuahua (Mexico) banded agate with a drusy centre

### Summary

This is the only preset with a recent full mineralogical study [Mrozik2023, full text], covering Rancho Coyamito, Ojo Laguna, Moctezuma, Huevos del Diablo and Agua Nueva.

Host:
- All the agates sit in the Rancho el Agate andesite, a quartz-free latite (trachyandesite), probably even a single lava flow.
- Its age of about 39-38 Ma is assumed from the K-Ar ages of the units above and below.
- The Ojo Laguna host is more SiO2-rich and strongly altered.

Fill:
- The agates fill vesicles together with Fe oxides/hydroxides and carbonates.
- Earlier calcite was often replaced by chalcedony or quartz.
- Celadonite lines some host amygdales.
- Banding is wall-parallel (fortification) only, with no horizontal layering, and all the chalcedony is length-fast.
- The sequence is microcrystalline, then spherulitic, then fibrous chalcedony, then macrocrystalline quartz. It sometimes repeats within one agate (multi-stage filling). Quartz forms when SiO2 in the fluid falls.

Colour and trace elements:
- Red is hematite, yellow and brown are goethite, and Mn is high only in brown areas. White bands are low in Fe. Part of the Fe arrived by later infiltration.
- U is up to more than 30 ppm. Sb is above 300 ppm only at Ojo Laguna, a sign of hydrothermal input.
- Fe in two chalcedony bands is about 456 and 969 ppm, read from a garbled table **(uncertain)**.

Genesis: meteoric alteration fluids mixed with magmatic-hydrothermal fluids from the later rhyolitic volcanism [Mrozik2023]. No formation temperature has been measured for Chihuahua. Use the agate range (< 100 °C in basic-intermediate hosts [Moxon2020]; 20-230 °C overall [Gotze2020]).

Size [Cross2019, a collector's symposium abstract, read in full]:
- Laguna nodules run from hen's egg to large cantaloupe (about 5-18 cm).
- Coyamito agates can exceed 30 cm.

### Staged timeline

| # | Stage | Rel. duration (sim choice) | T (°C) | Silica regime | Fe, Mn, redox | Phases | Habit |
|---|---|---|---|---|---|---|---|
| 1 | Vesicles in the upper part of the flow | instant | magmatic | n/a | n/a | latite / andesite | spherical to irregular vesicles |
| 2 | Wall alteration | 0.05 | < 100 [Moxon2020]; sim 70 | none | Fe, Mg, K; oxidising | celadonite / clay, Fe-oxide film | thin rind |
| 3 | Optional early calcite | 0.05 | low | none | n/a | calcite (later pseudomorphed) [Mrozik2023] | rhombs, blades |
| 4 | Banded chalcedony, repeated cycles | 0.6 | sim 50-90 | chalcedony (micro- to spherulitic to fibrous) | hematite red, goethite yellow, Mn brown; U, Sb (Ojo Laguna) | length-fast chalcedony | very tight wall-parallel bands |
| 5 | Macrocrystalline quartz | 0.25 | same or lower | quartz | low Fe | quartz | drusy euhedral points pointing inward, or a thin crust |
| 6 | Late Fe infiltration | 0.05 | low | none | Fe oxides into pores | goethite, hematite | spots, diffuse staining |

### Visual signature

- **Exterior:** pitted grey-brown to reddish andesite crust. Moctezuma has a chalky white rind [Cross2019].
- **Laguna cut face:**
  - very tight fortification bands with "holly-leaf" outlines;
  - raspberry red, orchid, soft yellow, orange and grey, alternating with clear chalcedony;
  - the brightest colours toward the centre [Cross2019];
  - sharply delineated, very fine bands [Mrozik2023].
- **Coyamito:** strong violet, dark red and yellow, with smooth colour boundaries [Mrozik2023]. The brightest colours are at the perimeter [Cross2019].
- **Moctezuma:** pastel pink, yellow and red [Mrozik2023].
- **Centre:** solid, or a small drusy quartz pocket.
- **Band width:** not measured in a source. A "100+ bands per inch" claim exists only in a dealer snippet. Sim choice: 0.1-0.5 mm.

### Machine table

| parameter | value / range | unit | sim default | source |
|---|---|---|---|---|
| host | Rancho el Agate andesite (latite) | n/a | andesite | Mrozik2023 |
| host age | 39-38 (assumed) | Ma | 38 | Mrozik2023 |
| nodule diameter | about 5-18 (Coyamito > 30) | cm | 8 | Cross2019 |
| formation T | not measured; < 100 (basic hosts); 20-230 (agate generally) | °C | 70 (sim choice) | Moxon2020; Gotze2020 |
| banding | wall-parallel only, no horizontal layers | n/a | fortification | Mrozik2023 |
| chalcedony type | length-fast only | n/a | LF | Mrozik2023 |
| band width | sub-mm (qualitative) | mm | 0.3 (sim choice) | Mrozik2023 (qualitative) |
| Fe in chalcedony | about 456-969 (two bands) | ppm | 500 | Mrozik2023 (uncertain) |
| red / yellow / brown pigment | hematite / goethite / Mn-rich | n/a | 0.6 / 0.3 / 0.1 (sim choice) | Mrozik2023 |
| repeat cycles | sometimes | count | 2 | Mrozik2023 |
| quartz centre | thin crust to dominant druse | n/a | small druse | Mrozik2023 |
| hollow fraction | not quantified | fraction | 0.2 (sim choice) | none |

---

## 8. `septarian`: carbonate concretion with shrinkage cracks

### Summary

Setting:
- Septarian concretions are common in Phanerozoic marine and marginal-marine shales and mudstones. They range from a few cm to several m and are spherical to ellipsoidal [Pratt2001, abstract via snippets].
- Moeraki boulders reach about 2 m [Boles1985, snippet].

Body:
- The body grows at shallow burial, in the zone of bacterial sulfate reduction to methanogenesis, around clay and minor pyrite [Raiswell2000, snippet; Hendry2006, abstract].
- In Jurassic examples from Skye it is ferroan calcite microspar with δ13C of -10 to -17.3 ‰ [Hendry2006, abstract].

Crack origin is disputed:
- decay of bacterial extracellular polymers plus syneresis during early cementation, with up to 43 % volume reduction [Hendry2006];
- earthquake shaking at shallow burial [Pratt2001];
- tensile failure under overpressure, for example London Clay concretions cracked at about 50 m depth [Astin1986, snippet].

Crack fill [Hendry2006]:
- Brown fibrous calcite forms the wall fringe. It is brown from included gel-like organic matter, and its Fe and δ13C rise through the fringe.
- Then siderite and calcite.
- Then strongly ferroan yellow sparry calcite from meteoric water.

Temperatures for British Jurassic septarians [Paxton2021, abstract]:
- body 9-18 ± 5 °C;
- brown fibrous calcite 15-19 ± 5 °C;
- later spar up to 43 ± 6 °C.

Utah (Orderville area):
- The nodules are said to come from the Tropic Shale (Cenomanian-Turonian, about 95-92 Ma) [UGS, snippets].
- Dealers call the brown layer aragonite and the yellow layer calcite. In the peer-reviewed British and NZ studies the brown layer is fibrous **calcite**. Aragonite for Utah is **not verified**.
- Issue 58 search: no peer-reviewed or survey source determines the brown layer's mineralogy for Utah. Mindat lists aragonite for the locality as "visual identification, inferred" [Mindat8050, snippet]. The Fluorescent Mineral Database lists aragonite and calcite with no method [FMDB1254, full page]. The only reported measurement is an anonymous forum post saying XRD found calcite in both layers (not opened, unverified). The Utah Geological Survey collector's guide, read in full from a text extract the maintainer supplied, says the Orderville nodules "dried and cracked upon shrinking", that "the cracks and interior were later filled with calcite or chalcedony", and that they are "often hollow with pleasing yellow calcite crystals contrasting with the gray limestone"; the Henrieville nodules of the same Tropic Shale concretionary zone are "seldom hollow". It never mentions aragonite [UGS-MP95-4, full]. Mesozoic aragonite survives mainly in sealed clay-rich settings, so an original aragonite fringe that later inverted would now look like brown fibrous calcite anyway.
- Decision (issue 58): no aragonite variant. The brown fibrous calcite model stands. The only survey source names calcite and chalcedony, not aragonite. Reopen if an XRD, Raman or Meigen or Feigl stain test on a specimen shows aragonite.

### Crack mechanism and depth (issue 56)

Question from issue 51: can depth and fluid pressure crack the rock, and only in some settings?

- Overpressure cracking at shallow burial is supported, but it depends on setting and burial rate, not on depth alone. Astin names high pore-fluid pressure plus low horizontal stress, "most likely during rapid burial", with London Clay and Kimmeridge Clay concretions fractured under as little as 50 m [Astin1986, abstract].
- The overpressure can be local to the concretion: early cement lowers its permeability, so burial raises the pore pressure inside it. The cracks are tensile and grow sub-critically [Hounslow1997, abstract via snippet].
- In the Skye concretions the rupture is syneresis during early cementation. Hydraulic fracturing came later as a separate event [Hendry2006, abstract via snippet]. Earthquake shaking is the third candidate [Pratt2001, full, see below].
- General criterion: a tensile crack opens when Pf > σ3 + T [Secor1965, abstract via snippet]. Raising the pore pressure also raises the least horizontal stress, by about 0.7 per unit [EngelderFischer1994, abstract], which partly offsets the effect.
- Most shallow overpressure comes from disequilibrium compaction of rapidly buried, low-permeability mud. Mudstones are more overpressured than sandstones. Volume-change sources (clay dehydration, heating, hydrocarbon generation) need a near-perfect seal, and hydrocarbon generation is unproven [OsborneSwarbrick1997, abstract].
- Hydrofractures in low-permeability sediment normally heal unless cement preserves them [Cosgrove2001, secondary]. Sand injectites form within a few metres of the surface, mostly triggered by earthquakes [JollyLonergan2002, secondary].

Numbers:
- Depth: as little as 50 m [Astin1986]. No upper bound verified.
- Vertical stress at 50 m is about 1 MPa (arithmetic). Hydrostatic Pf/σv is about 0.4 to 0.45, lithostatic 1. With σ3 = K0 σv and K0 about 0.5 to 0.8 for muds, the criterion needs Pf/σv of roughly 0.5 to 0.9 plus T/σv (derivation, unverified).
- Tensile strength: Opalinus Clay 1.1 MPa normal to bedding, soft mudstone analogues 0.16 to 1.2 MPa (search summaries, unverified). No value found for carbonate concretions.

Pratt 2001, full text (supplied by the maintainer; journal pages):
- Cracking happened "under a few metres of burial such that overburden pressure was not the cause" (p.205, Table 2), at partial cementation, with a soft interior shrinking against a stiffer exterior (p.195). Pratt rejects overpressure: a rim cannot keep inflating while ever stiffer interiors crack, pore pressure would dissipate, cracks "taper in all cases", and Hounslow's sealed-concretion failure (under 1 MPa at about 100 m) cannot break fossils that need 5 to 9 MPa (p.201, p.204-209). His own mechanism is earthquake shaking, M about 6 or more (p.207), and he calls it "necessarily speculative" (p.207).
- Geometry: radial and concentric lenticular cracks forming polygonal networks, concentric-only patterns rare (p.199); widths "several millimetres to several centimetres", crack share "from less than a few per cent... to 70%", the 70 % example from the Mancos Shale of southern Utah (p.199, Fig. 1C); cracks die out toward the margin (p.195). A second type is parallel-sided and narrow, "less than a few millimetres" (p.199).
- Timing: rupture is near-instantaneous, "rapid opening, relative to the rate of cementation" (p.201), and repeats: 1 to 3 phases, lenticular cracks first, then narrower parallel-sided cracks that break the first fibrous lining (p.197-201, Fig. 12). Diameters are typically 15 cm to 1 m (p.192).
- Fill: isopachous fibrous or bladed calcite, Mg-enriched, non-ferroan, sometimes fluorescent, then colourless, white or yellow blocky calcite; cracks occasionally empty; injected mud or silt and fallen flakes as geopetal sediment (p.197-198). No aragonite cement.

Conclusion: depth alone does not crack rock in any source. Overpressure cracking needs rapid burial of clay-rich, low-permeability mud, or a sealed concretion inside compacting mud. Gas, CO2 and hydrothermal overpressure at shallow depth are not supported by what was verified. The default stays: depth is a fluid input only. A later opt-in trigger is possible for the septarian (crack when Pf/σv passes about 0.7 to 0.9, with rapid-burial and low-permeability flags, tied to cementation timing), but Pratt 2001 argues against overpressure for septarians, so it would need new support first.

### Staged timeline

| # | Stage | Rel. duration (sim choice) | T (°C) | Supply | Chemistry, redox | Phases | Habit, colour |
|---|---|---|---|---|---|---|---|
| 1 | Body cementation | 0.4 (Moeraki large ones about 4 Myr, snippet) | 9-18 [Paxton2021] | high local supersaturation from organic decay [Raiswell2000] | marine pore water, Fe2+, minor pyrite; reducing | ferroan calcite microspar around clay | grey, massive |
| 2 | Septarian rupture | 0.02, may repeat | about 10-20 | n/a | EPS decay + syneresis, overpressure, or seismic | cracks (up to 43 % contraction) [Hendry2006] | radial + concentric, widest in the centre, closing toward the rim [Pratt2001] |
| 3 | Brown fibrous fringe | 0.2 | 15-19 [Paxton2021] | marine pore water, moderate supply | rising Fe, organic gel inclusions, reducing | fibrous calcite (aragonite claimed for Utah, unverified) | brown, fibres normal to the crack wall |
| 4 | Siderite/calcite envelope (Skye) | 0.05 | about 20 | n/a | Fe-rich | siderite, calcite | thin dark rind |
| 5 | Yellow sparry calcite | 0.3 | up to 43 ± 6 [Paxton2021]; 20-50 [Loyd2014] | low supersaturation, meteoric mixing | strongly ferroan | equant to scalenohedral calcite | amber-yellow, mm to cm crystals; sometimes a central void with terminations |
| 6 | Late cements (optional) | 0.03 | < 50 | n/a | n/a | barite, pyrite (Utah, dealer); quartz, ferroan dolomite (Moeraki) [Boles1985] | clear to white |

### Visual signature

- **Exterior:** grey to brown mudstone-like rind, sometimes with a polygonal crack network where the septa reach the surface (sim choice for that detail).
- **Cut face:**
  - a grey body cut by a network of tapering cracks, widest at the centre and closing toward the rim (lenticular shrinkage type [Pratt2001]);
  - each crack lined with a thin brown fibrous layer (sim choice 1-5 mm);
  - then filled with yellow-amber calcite spar, sometimes leaving a central void with crystal points.
- **Sizes:** sold specimens are usually 10-50 cm (sim choice). Natural concretions run up to 2 m (Moeraki) or several m [Pratt2001].

### What the sim preset takes (`src/sim/presets/septarian.ts`, issue 41)

- Stages 3 and 5 of the table are simulated: the brown fibrous fringe (45 kyr, 15 °C, [Paxton2021]) and the yellow spar on the walls (150 kyr, `calciteSubstrate: 'wall'`, 15 °C). Stage 1 (body) is an idle stage of 10 kyr (sim choice): the body is ferroan calcite Host (grey by the look entry, cemented at 9 to 18 °C [Paxton2021]) and nothing grows. Stage 2 (rupture) is a cavity event at the start of the fringe stage (issue 55, docs/sim-model.md "Cavity events"): the crack network opens in one step [Pratt2001], so the run shows the closed body cracking. Stages 4 and 6 are not taken. Before issue 55 the cracked body was written at t = 0.
- Cracks: 16 thin radial septa (30 % open), a 44-cell Voronoi block network, two partial shells and a wide polygonal centre, all thin and tapering to zero at the rim [Pratt2001]. Tens of polygonal blocks and thin septa are read from ref-38 (and ref-32), not from a source: sim choices.
- Contraction: [Hendry2006] gives up to 43 % volume reduction; the sim takes 18 to 19 % of the nodule volume as a section of the photos suggests (target crackFraction 0.10 to 0.20, sim default 20 % in the table above).
- Fringe 0.43 cm (target 0.1 to 0.5 cm, sim choice; the table says 1 to 5 mm). Spar temperature is 15 °C although [Paxton2021] allows up to 43 °C: warmer spar closes the central void on every seed.
- Not taken: siderite envelope, late cements, the aragonite claim for Utah.
- Details round (ref-38): the single spar stage is split into `white calcite` (65 kyr, Fe 4 ppm) and `yellow spar` (72 kyr, Fe ramp 30 to 90 ppm), both wall-seeded scalenohedral calcite at 15 °C. [Hendry2006] names only the later spar strongly ferroan and yellow, so the first generation is the low-Fe one, and ref-38 shows a white zone between the brown fringe and the yellow centre. The spar time falls from 150 to 137 kyr so a central void stays open (void share 0.06 to 0.37 on seeds 1 to 4; the centre had closed completely). Durations and Fe amounts are sim choices. The white and yellow generations differ only in the timeline for now: calcite crystals take their colour from the optics table per crystal, not from the Fe of the fluid (only the fibrous fringe is Fe driven), so showing them needs a look or shader change. The `calciteFraction` lower bound goes from 0.25 to 0.2 (photo estimate in `hillclimb/targets.json`): with a void left, the spar is a smaller share of the cavity.

### Machine table

| parameter | value / range | unit | sim default | source |
|---|---|---|---|---|
| diameter | few cm to several m (Moeraki up to 2 m) | cm | 25 | Pratt2001; Boles1985 |
| body T | 9-18 (UK); 20-22 (Moeraki, secondary) | °C | 15 | Paxton2021; Thyne1989 (secondary, uncertain) |
| brown fibrous calcite T | 15-19 | °C | 17 | Paxton2021 |
| yellow spar T | up to 43 ± 6 | °C | 30 | Paxton2021; Loyd2014 |
| max T overall | < 50 | °C | 45 | Paxton2021; Loyd2014 |
| volume contraction at rupture | up to 43 | % | 20 | Hendry2006 |
| crack depth example (London Clay) | about 50 | m burial | n/a | Astin1986 (snippet) |
| body δ13C | -10 to -17.3 | ‰ PDB | n/a | Hendry2006 |
| brown colour cause | organic gel inclusions in fibrous calcite | n/a | brown tint | Hendry2006 |
| yellow spar | strongly ferroan, meteoric | n/a | amber | Hendry2006 |
| crack geometry | radial + concentric, tapering outward | n/a | lenticular | Pratt2001 |
| brown layer mineral (Utah) | aragonite claimed, not verified; no published determination (issue 58) | n/a | calcite | Mindat8050, FMDB1254 (weak) |

---

## Thin vs well-supported presets

| preset | support | weakest points |
|---|---|---|
| parana-amethyst | strong (two full or near-full papers plus several abstracts) | amethyst crystal size; the cavity-opening model is disputed |
| moroccan-agate | good (two full texts, one abstract) | no fluid-inclusion temperatures; band widths |
| laguna-coyamito | good mineralogy (one full study) | no temperatures, band widths or hollow fraction |
| septarian | good (several abstracts with numbers) | crack mechanism disputed; Utah aragonite unverified; overpressure cracking only conditional (issue 56) |
| thunderegg | medium (old full-text survey plus abstracts) | infill temperatures for Oregon; shell thickness; colours |
| keokuk | medium | no geode-specific temperature or salinity; analogues only |
| enhydro | thin on origin; strong on the physics of the bubble | no study of enhydro trapping; the Butler work is an abstract only |
| celestine | thin | no peer-reviewed formation study for Sakoany; Moroccan small geodes unsourced |

## References

Access level in brackets: **full** = full text read; **abstract** = abstract read (publisher, OpenAlex, Semantic Scholar or ADS); **snippet** = only search-engine excerpts; **not opened** = cited for context only.

- [Anenburg2014] Anenburg M., Bialik O.M., Vapnik Y., Chapman H.J., Antler G., Katzir Y., Bickle M.J. (2014) The origin of celestine-quartz-calcite geodes associated with a basaltic dyke, Makhtesh Ramon, Israel. *Geological Magazine* 151(5), 798-815. doi:10.1017/S0016756813000800 [abstract]
- [ArduinRode2025] Arduin-Rode F., Sosa G., van den Kerkhof A., Krüger Y., Bajnai D., Pack A., Di Rocco T., Oyhantçabal P., Wemmer K., Herwartz D., Klipsch S., Wiegand B., Siegesmund S., Hueck M. (2025, online 2024) World-class amethyst-agate geodes from Los Catalanes, Northern Uruguay: genetic implications from fluid inclusions and stable isotopes. *Mineralium Deposita* 60, 697-721. doi:10.1007/s00126-024-01310-2 [full, open access CC BY]
- [Astin1986] Astin T.R. (1986) Septarian crack formation in carbonate concretions from shales and mudstones. *Clay Minerals* 21(4), 617-631. doi:10.1180/claymin.1986.021.4.12 [abstract, Cambridge page]
- [AustMuseum] Australian Museum, Celestine factsheet (australian.museum; exact URL not recorded). [full page, read by a helper]
- [Bernstein1979] Bernstein L.R. (1979) Coloring mechanisms in celestite. *American Mineralogist* 64, 160-168. [abstract via snippets; the publisher page was refused]
- [Boles1985] Boles J.R., Landis C.A., Dale P. (1985) The Moeraki Boulders: anatomy of some septarian concretions. *Journal of Sedimentary Petrology* 55(3), 398-406. doi:10.1306/212F86E3-2B24-11D7-8648000102C1865D [snippet]
- [Breitkreuz2013] Breitkreuz C. (2013) Spherulites and lithophysae: 200 years of investigation on high-temperature crystallization domains in silica-rich volcanic rocks. *Bulletin of Volcanology* 75, 705. doi:10.1007/s00445-013-0705-6 [snippet]
- [Butler2014] Butler E., Carmichael A., Callaghan J., Dickson L., Calabrese J. (2014) An inquiry into microorganisms contained in enhydro agate water: a geochemical and geomicrobiological study. GSA Northeastern Section 49th Annual Meeting, Paper 22-1 (poster). https://gsa.confex.com/gsa/2014NE/webprogram/Paper236092.html [abstract only; conference abstract, not peer reviewed]
- [Chowns1974] Chowns T.M., Elkins J.E. (1974) The origin of quartz geodes and cauliflower cherts through the silicification of anhydrite nodules. *Journal of Sedimentary Petrology* 44(3), 885-903. doi:10.1306/212F6BD1-2B24-11D7-8648000102C1865D [abstract fragments via snippet and Warren2016]
- [Cosgrove2001] Cosgrove J.W. (2001) Hydraulic fracturing during the formation and deformation of a basin: a factor in the dewatering of low-permeability sediments. *AAPG Bulletin* 85, 737-748. [secondary summary]
- [Cross2019] Cross B.L. (2019) The agates and geodes of northern Chihuahua and southern New Mexico. 40th New Mexico Mineral Symposium, 22-24. https://geoinfo.nmt.edu/museum/nmms/abstracts/2019/2019-NMMS_p22.pdf [full; semi-popular]
- [Dias2021] Dias C.H., Chaves M.L.S.C., Figueiredo e Silva R.C., Gomes S.D. (2021) Fluid inclusions in amethyst quartz of different geological environments from Brazil. *Mineralogical Magazine* 85(3), 332-347. doi:10.1180/mgm.2021.38 [abstract]
- [Duarte2009] Duarte L.C., Hartmann L.A., Vasconcellos M.A.Z., Medeiros J.T.N., Theye T. (2009) Epigenetic formation of amethyst-bearing geodes from Los Catalanes gemological district, Artigas, Uruguay, southern Paraná Magmatic Province. *Journal of Volcanology and Geothermal Research* 184(3-4), 427-436. doi:10.1016/j.jvolgeores.2009.05.019 [snippet; ScienceDirect returned 403]
- [DumanskaSlowik2013] Dumańska-Słowik M., Natkaniec-Nowak L., Wesełucha-Birczyńska A., Gaweł A., Lankosz M., Wróbel P. (2013) Agates from Sidi Rahal, in the Atlas Mountains of Morocco: gemological characteristics and proposed origin. *Gems & Gemology* 49(3), 148-159. doi:10.5741/GEMS.49.3.148 [abstract plus the publisher's article page]
- [EngelderFischer1994] Engelder T., Fischer M.P. (1994) Influence of poroelastic behavior on the magnitude of minimum horizontal stress, Sh, in overpressured parts of sedimentary basins. *Geology* 22, 949-952. [abstract]
- [Enhydro-WP] Wikipedia, Enhydro agate. https://en.wikipedia.org/wiki/Enhydro_agate [pointer only]
- [FMDB1254] Fluorescent Mineral Database, septarian specimen 1254. https://uvminerals.org/fmdb/specimen/1254 [full page; database entry, no method given]
- [Gilg2003] Gilg H.A. et al. (2003) Genesis of amethyst geodes in basaltic rocks of the Serra Geral Formation (Ametista do Sul, Brazil). *Mineralium Deposita* 38, 1009-1025. doi:10.1007/s00126-002-0310-7 [as in `formation.md`]
- [Gilg2014] Gilg H.A., Krüger Y., Taubald H., van den Kerkhof A.M., Frenz M., Morteani G. (2014) Mineralisation of amethyst-bearing geodes in Ametista do Sul (Brazil) from low-temperature sedimentary brines: evidence from monophase liquid inclusions and stable isotopes. *Mineralium Deposita* 49(7), 861-877. doi:10.1007/s00126-014-0522-7 [abstract and text fragments via snippets; the open BORIS copy, https://boris-portal.unibe.ch/bitstreams/a51173ff-9545-4ced-a523-337e2d28a29f/download, was behind a bot challenge and was not opened]
- [Gotze2016] Götze J., Möckel R., Vennemann T., Müller A. (2016) Origin and geochemistry of agates in Permian volcanic rocks of the Sub-Erzgebirge basin, Saxony (Germany). *Chemical Geology* 428, 77-91. doi:10.1016/j.chemgeo.2016.02.023 [snippet]
- [Gotze2020] Götze J., Möckel R., Pan Y. (2020) Mineralogy, geochemistry and genesis of agate: a review. *Minerals* 10, 1037. doi:10.3390/min10111037 [abstract; full text 403]
- [Gotze2023] Götze J., Möckel R., Pan Y., Müller A. (2024, online 2023) Geochemistry and formation of agate-bearing lithophysae in Lower Permian volcanics of the NW-Saxonian Basin (Germany). *Mineralogy and Petrology* 118, 23-40. doi:10.1007/s00710-023-00841-2 [full]
- [Hartmann2012] Hartmann L.A., Medeiros J.T.N., Petruzzellis L.T. (2012) Numerical simulations of amethyst geode cavity formation by ballooning of altered Paraná volcanic rocks, South America. *Geofluids* 12(2), 133-141. doi:10.1111/j.1468-8123.2011.00346.x [abstract via OpenAlex]
- [Hayes1964] Hayes J.B. (1964) Geodes and concretions from the Mississippian Warsaw Formation, Keokuk region, Iowa, Illinois, Missouri. *Journal of Sedimentary Petrology* 34(1), 123-133. [truncated abstract via snippet]
- [Hendry2006] Hendry J.P., Pearson M.J., Trewin N.H., Fallick A.E. (2006) Jurassic septarian concretions from NW Scotland record interdependent bacterial, physical and chemical processes of marine mudrock diagenesis. *Sedimentology* 53(3), 537-565. doi:10.1111/j.1365-3091.2006.00779.x [abstract]
- [Hounslow1997] Hounslow M.W. (1997) Significance of localized pore pressures to the genesis of septarian concretions. *Sedimentology* 44(6), 1133-1147. doi:10.1046/j.1365-3091.1997.d01-64.x [abstract via snippet; publisher page refused]
- [IGS-EM3] Iowa Geological Survey (1995) Geode: Iowa's State Rock. Educational Materials EM-3. [full]
- [ISGS-Geobit3] Reinertsen D.L., Beaty D.S., Goodwin J.H. (2004) Geodes: small treasure vaults in Illinois. Illinois State Geological Survey, Geobit 3. https://library.isgs.illinois.edu/Pubs/pdfs/geobits/geobit3.pdf [full]
- [JollyLonergan2002] Jolly R.J.H., Lonergan L. (2002) Mechanisms and controls on the formation of sand intrusions. *Journal of the Geological Society* 159, 605-617. doi:10.1144/0016-764902-025 [secondary summary]
- [London2020] London D., Hunt L.E., Duval C.L. (2020) Temperatures and duration of crystallization within gem-bearing cavities of granitic pegmatites. *Lithos* 360-361, 105417. doi:10.1016/j.lithos.2020.105417 [snippet]
- [Loyd2014] Loyd S.J., Dickson J.A.D., Boles J.R., Tripati A.K. (2014) Clumped-isotope constraints on cement paragenesis in septarian concretions. *Journal of Sedimentary Research* 84(12), 1170-1184. doi:10.2110/jsr.2014.91 [snippet]
- [Mahaffey2022] Mahaffey N., Finkelman R.B. (2022) The extraordinary variety and complexity of minerals in a single Keokuk geode from the Lower Warsaw Formation, Hamilton, Illinois, USA. *Minerals* 12(7), 914. doi:10.3390/min12070914 [abstract]
- [Maliva1987] Maliva R.G. (1987) Quartz geodes: early diagenetic silicified anhydrite nodules related to dolomitization. *Journal of Sedimentary Petrology* 57, 1054-1059. doi:10.1306/212F8CE7-2B24-11D7-8648000102C1865D [snippet and via Warren2016]
- [Mindat] Mindat locality entry for Sakoany celestine (locentry 21598). [snippet; page returned 403]
- [Mindat8050] Mindat, Orderville locality. https://www.mindat.org/loc-8050.html [snippet; aragonite listed as visual identification]
- [Morteani2010] Morteani G., Kostitsyn Y., Preinfalk C., Gilg H.A. (2010) The genesis of the amethyst geodes at Artigas (Uruguay) and the paleohydrology of the Guaraní aquifer. *International Journal of Earth Sciences* 99(4), 927-947. doi:10.1007/s00531-009-0439-z [abstract via snippets]
- [Moxon2020] Moxon T., Palyanova G. (2020) Agate genesis: a continuing enigma. *Minerals* 10, 953. doi:10.3390/min10110953 [abstract]
- [Mrozik2023] Mrozik M., Götze J., Pan Y., Möckel R. (2023) Mineralogy, geochemistry, and genesis of agates from Chihuahua, northern Mexico. *Minerals* 13(5), 687. doi:10.3390/min13050687 [full; PDF text partly garbled]
- [NIST-WebBook] Lemmon E.W., McLinden M.O., Friend D.G., Thermophysical Properties of Fluid Systems, NIST Chemistry WebBook, SRD 69 (water, isothermal data at 20-150 °C, queried December 2026). https://webbook.nist.gov/chemistry/fluid/ [data read directly]
- [OreBin1965] Oregon DOGAMI (1965) Thunderegg: Oregon's state rock. *The ORE BIN* 27(10), 189-194. https://pubs.oregon.gov/dogami/og/OBv27n10.pdf [full]
- [OreBin1970] Walker G.W. (1970) Cenozoic ash-flow tuffs of Oregon. *The ORE BIN* 32(6), 97-115. https://pubs.oregon.gov/dogami/og/OBv32n06.pdf [full, relevant section]
- [OsborneSwarbrick1997] Osborne M.J., Swarbrick R.E. (1997) Mechanisms for generating overpressure in sedimentary basins: a reevaluation. *AAPG Bulletin* 81(6), 1023-1041. doi:10.1306/8626D379-173B-11D7-8645000102C1865D [abstract via OSTI]
- [Paxton2021] Paxton R., Dennis P., Marca A., Hendry J., Hudson J.D., Andrews J. (2021) Taking the heat out of British Jurassic septarian concretions. *The Depositional Record* 7, 333-343. doi:10.1002/dep2.139 [abstract]
- [Powolny2024] Powolny T., Dumańska-Słowik M., Szczerbowska-Boruchowska M., Woszczyna M. (2024) Water and moganite participation in agates from Bou Hamza (Morocco). *Scientific Reports* 14, 22473. doi:10.1038/s41598-024-73136-x [full, via Europe PMC open-access text]
- [Pratt2001] Pratt B.R. (2001) Septarian concretions: internal cracking caused by synsedimentary earthquakes. *Sedimentology* 48(1), 189-213. doi:10.1046/j.1365-3091.2001.00366.x [full, supplied by the maintainer]
- [Prsek2020] Pršek J., Dumańska-Słowik M., Powolny T., Natkaniec-Nowak L., Toboła T., Zych D., Skrepnicka D. (2020) Agates from Western Atlas (Morocco): constraints from mineralogical and microtextural characteristics. *Minerals* 10(2), 198. doi:10.3390/min10020198 [full text opened for issue 59, only the opal discussion on p.12 read; the rest of this page uses the abstract]
- [Raiswell2000] Raiswell R., Fisher Q.J. (2000) Mudrock-hosted carbonate concretions: a review of growth mechanisms and their influence on chemical and isotopic composition. *Journal of the Geological Society* 157, 239-251. doi:10.1144/jgs.157.1.239 [snippet]
- [Secor1965] Secor D.T. (1965) Role of fluid pressure in jointing. *American Journal of Science* 263(8), 633-646. doi:10.2475/ajs.263.8.633 [abstract via snippet]
- [Simmons2005] Simmons S.F., White N.C., John D.A. (2005) Geological characteristics of epithermal precious and base metal deposits. *Economic Geology 100th Anniversary Volume*, 485-522. doi:10.5382/AV100.16 [snippet]
- [Staples1965] Staples L.W. (1965) Origin and history of the thunder egg. *The ORE BIN* 27(10), 195-204 (same PDF as OreBin1965). [full; it quotes Ross 1941, Peck 1964 and Brown 1957, which were not opened]
- [Thyne1989] Thyne G.D., Boles J.R. (1989) Isotopic evidence for origin of the Moeraki septarian concretions, New Zealand. *Journal of Sedimentary Petrology* 59(2), 272-279. doi:10.1306/212F8F6C-2B24-11D7-8648000102C1865D [metadata only; numbers via a secondary page, uncertain]
- [UGS] Utah Geological Survey, Miscellaneous Publication 95-4 and Open-File Report 690. https://ugspub.nr.utah.gov/publications/misc_pubs/MP-95-4.pdf ; https://ugspub.nr.utah.gov/publications/open_file_reports/ofr-690.pdf [snippets]
- [UGS-MP95-4] Wilson J.R. (1995) A collector's guide to rock, mineral, and fossil localities of Utah. Utah Geological Survey Miscellaneous Publication 95-4. https://ugspub.nr.utah.gov/publications/misc_pubs/MP-95-4.pdf [full: text extract supplied by the maintainer; the PDF is geo-blocked]
- [Wagner2002] Wagner W., Pruß A. (2002) The IAPWS formulation 1995 for the thermodynamic properties of ordinary water substance for general and scientific use. *Journal of Physical and Chemical Reference Data* 31(2), 387-535. doi:10.1063/1.1461829 [not opened; named by the NIST WebBook as its source for water]
- [Warren2016] Warren J.K. (2016) Silica mobility and replaced evaporites: 2, silicified anhydrite nodules. *Salty Matters*, Saltwork Consultants. https://www.saltworkconsultants.com/downloads/17.%20Silica%20mobility-%202%20replaced%20nodules%20copy.pdf [full; secondary synthesis citing Milliken 1979 and Folk and Pittman 1971]
- [Wenz2012] Wenz Z.J., Appold M.S., Shelton K.L., Tesfaye S. (2012) Geochemistry of Mississippi Valley-type mineralizing fluids of the Ozark Plateau: a regional synthesis. *American Journal of Science* 312, 22-80. doi:10.2475/01.2012.02 [full, relevant parts]
- [Wilson2010] Wilson W.E. (2010) The Sakoany celestine deposit, Mahajanga Province, Madagascar. *Mineralogical Record* 41(5), 405-416. [not opened, 403; cited by Mindat]

Note on sources read by helpers: the thunderegg, Keokuk, celestine, Chihuahua and septarian sections were researched by helper agents. Their reported access levels are carried over as given. DOIs for those sections were checked against Crossref; the page contents were not re-read.
