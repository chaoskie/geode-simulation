# Geode formation: geology and chemistry for the simulation

Scope: how a geode cavity forms and fills, which silica phases grow in which order, the kinetics behind it, crystal habit, agate banding, colour causes and time scales. Optics and rendering are in `rendering.md`.

Source note: every number below carries a source key (for example [Gotze2020]) that resolves in the reference list at the end. "Verified" sources were opened or their abstract was read on a publisher, ADS or PMC page. Items marked **(uncertain)** rest on secondary summaries or disagree between sources.

## 1. Cavity origin, silica entry, hollow vs filled

**Cavity types**
- **Vesicles in basalt and andesite.** Gas bubbles trapped in lava leave cavities that later fill with silica [Cartwright2026]. In the Paraná flood basalts (Ametista do Sul, Brazil), amethyst geodes sit in a 40 to 50 m thick lava flow and range from a few cm up to 6 m. They are cap shaped (flat or dimpled base, domed top) and sometimes vertically elongated [Gilg2003]. The "protogeode" cavity is magmatic: a CO2-rich bubble or immiscible fluid. The infill came much later, at low temperature [Gilg2003; Morteani2010]. Alternative cavity models (bubble coalescence, inflation of clay-altered basalt) are still debated **(uncertain)** [Morteani2010 summary].
- **Lithophysae / thundereggs in rhyolite and welded tuff.** These are spherical to ovoid cavities in silicic volcanic rocks, often at rhyolite/perlite contacts or in the vapour-phase zone of ignimbrites. They form during or shortly after emplacement and are filled later by chalcedony, agate or opal [DOGAMI1970; Thunderegg-WP]. A thunderegg is usually filled solid. A geode is by definition hollow [Geode-WP].
- **Sedimentary nodules in carbonates.** Quartz geodes in dolostones (Fort Payne and Warsaw formations, Tennessee; the Midwest "Keokuk" geode type) are pseudomorphs after early diagenetic anhydrite nodules that grew in sabkha settings. The anhydrite was replaced by chalcedony from the rim inward, and euhedral quartz grew where a void remained [Chowns1974].

**Silica entry.** The silica comes mostly from late or post-volcanic alteration of the host rock, especially leaching of reactive interstitial glass [Gotze2020; Gilg2003]. At Ametista do Sul the fluids were brines rising from underlying aquifers, at 40 to 80 °C [Gilg2014]. Silica enters through the cavity wall by diffusion and infiltration. "Infiltration channels" (bulbous tubes through the outer chalcedony layer) are interpreted as entry points, as pressure-release valves, or as gel deformation features: their role is disputed [Cartwright2026]. Mass balance: at about 100 mg/L dissolved silica, filling a 5 cm cavity takes about 1700 L of solution [Landmesser, as summarised in Cartwright2026]. So many pore volumes of fluid must pass, and the supply rate, not the growth kinetics, sets the time scale.

**Hollow, filled or water-sealed (enhydro).** No single quantitative criterion exists in the literature. The defensible model rule:
- **Filled (agate nodule, thunderegg):** high, sustained silica supply, so deposition keeps pace until the cavity closes. Popular accounts describe this as rapid and continuous supply [Geode-WP, secondary].
- **Hollow geode:** the supply stops or falls below saturation before closure. The final stage is low-supersaturation macrocrystalline quartz, amethyst or calcite pointing into the void [Gilg2003].
- **Enhydro:** the chalcedony shell becomes nearly impermeable while aqueous fluid still fills the void, so liquid stays trapped. Whether the water is original or slowly exchanged through the porous shell is disputed **(uncertain)** [Enhydro-WP].

## 2. Phase sequence and what drives it

The typical wall-to-centre sequence in basalt geodes: **celadonite/clay rim, then banded agate (chalcedony with quartz bands), then colourless macrocrystalline quartz, then amethyst, then late calcite** (± gypsum, barite) [Gilg2003; Gilg2014]. Calcite can appear throughout, but most often as late euhedral crystals in the central cavity [Gilg2003].

Driving mechanism (Ostwald step sequence):
- At high silica concentration, dense colloids form and **amorphous silica (opal-A)** precipitates. With abundant cations, open polymers flocculate into **opal-CT**. When opal-CT dissolves, the pore water is left low in silica, and **quartz grows slowly from monomeric solution** [Williams1985b]. Particle size and solubility alone can explain opal-A to opal-CT to quartz [Williams1985a]. In sedimentary diagenesis the opal-CT to quartz step is often placed at about 60 to 80 °C [citations of Williams1985b, uncertain as a threshold].
- In agate, silica sols and probably amorphous silica are the precursors of the banded microstructure [Gotze2020]. Heaney and Davis instead argue for crystallisation directly from solution, with quartz and chalcedony alternating as saturation varies [Heaney1995].
- **Chalcedony** is fibrous. Most of it is **length-fast** (c-axis perpendicular to the fibre). **Length-slow** chalcedony (quartzine, c-axis parallel) is linked to sulphate and Mg-rich or evaporitic conditions [Folk1971].
- **Moganite** is a metastable silica polymorph intergrown with chalcedony. In sinters it peaks at 13 wt% (20 to 220 ka) [Moxon2020]. Agates from a 23 Ma host contain about 19 wt% [Moxon2020]. It falls sharply with host age between 13 and 60 Ma, is present up to about 400 Ma, and is absent in agates older than 1100 Ma [Moxon summary in Onega2024]. Ageing (1 to 1000 Ma) lowers water and metastable phases and coarsens crystallites [Gotze2020; Moxon2020].
- **Temperature.** Agate forms at 20 to 230 °C (fluid inclusions and oxygen isotopes) [Gotze2020]. Agates in mafic hosts form at < 100 °C [Moxon2020]. Scottish agates: about 50 °C [Fallick, in Cartwright2026]. Geode calcite at Ametista do Sul: < 100 °C (δ18O = 24.9 ± 1.1 ‰, n = 34) [Gilg2003]. Amethyst: 40 to 80 °C [Gilg2014 summaries]. Artigas, Uruguay: 50 to 120 °C [Morteani2010]. A competing study measured 152 to 238 °C in amethyst inclusions, but those inclusions may have leaked **(uncertain)** [Proust2007, via Gilg summaries].

## 3. Growth kinetics

**Solubility (pure water, saturation pressure)**
- Quartz [Rimstidt1997]: `log m = -1107.12/T - 0.0254` (m in mol/kg, T in K, 0 to 300 °C). This gives 11.0 ± 1.1 ppm SiO2 at 25 °C.
- Amorphous silica [Gunnarsson2000, value from the Thermoddem database]: log K = -2.70 at 25 °C, ΔH°r = 15.95 kJ/mol. Rimstidt quotes 116 ppm at 25 °C [Rimstidt1997]. A van't Hoff extrapolation from those two values is fine to about 75 °C and overestimates by roughly 15 to 20 % at 100 °C (my estimate; the full GA2000 polynomial was not verified here).
- Higher temperatures, the pressure effect on quartz, water properties and calcite: see `pressure-temperature.md`, which has the GA2000 polynomial (read in a secondary source), Fournier and Rowe 1977, the IAPWS-IF97 coefficients and the access level of each source.

Values computed from the equations above:

| T (°C) | quartz (ppm SiO2) | amorphous silica (ppm SiO2, van't Hoff) | k- precipitation (s⁻¹) |
|---|---|---|---|
| 25 | 11 | 120 | 3.8e-10 |
| 50 | 21 | 197 | 1.8e-9 |
| 75 | 37 | 302 | 6.8e-9 |
| 100 | 61 | ~437 (high) | 2.1e-8 |
| 150 | 137 | n/a | 1.4e-7 |

**Rate law** [Rimstidt1980]: for SiO2(s) + 2H2O = H4SiO4(aq),
`d a(H4SiO4)/dt = (A/M) * k- * (K - a(H4SiO4))`, with k+ = K·k-.
Here A/M is the solid surface area per mass of water. The precipitation constant is the same for all silica phases: `log k- = -0.707 - 2598/T`, Ea = 49.8 kJ/mol. Dissolution Ea is about 60 to 65 kJ/mol for amorphous silica [Rimstidt1980, as cited]. The exact units of k- follow the original's conventions. Use it as a relative Arrhenius factor rather than an absolute rate **(uncertain on units)**. On cooling, supersaturation rises while k- falls, so the precipitation rate peaks 25 to 50 °C below the saturation temperature [Rimstidt1980, as cited].

**Supersaturation and morphology selection.** Sunagawa's framework has two critical driving forces, σ* and σ** [Sunagawa1999]:
- σ < σ*: spiral growth, smooth faces, **polyhedral (faceted) crystals**. This gives few, large quartz points, the late hollow-geode stage.
- σ* < σ < σ**: 2D nucleation growth, giving hopper and skeletal forms.
- σ > σ**: rough interface, diffusion-controlled growth, **dendritic to spherulitic and fibrous aggregates**. This is chalcedony. At even higher σ, nucleation recurs in front of the tips and gives fine-grained masses [Sunagawa1999].

In silica terms: a solution supersaturated with respect to amorphous silica gives colloids, opal and chalcedony. One saturated only with respect to quartz (11 to 120 ppm at 25 °C) gives slow, faceted quartz [Williams1985b]. A good simulation proxy is S_amorph = c / c_eq,amorph. If S_amorph > 1, nucleate many sites and grow fibrous chalcedony. If S_quartz > 1 but S_amorph < 1, grow faceted quartz on existing seeds only, with no new nucleation.

## 4. Crystal habit, anisotropy, competitive growth

**Habit.** Natural quartz is bounded by hexagonal prism faces m{10-10} and capped by major r{10-11} and minor z{01-11} rhombohedra. Relative growth rates on synthetic hydrothermal quartz [Laudise 1985, cited in Byrappa2001]:

| face | rate (mm/day) | normalised |
|---|---|---|
| basal (0001), absent in nature because it grows fastest | 0.25 to 0.50 | ~2.5 |
| X (11-20) direction | 0.23 to 0.30 | ~1.8 |
| prism m (10-10) | 0.12 to 0.15 | 1.0 |
| major rhomb r (10-11) | 0.15 | ~1.1 |
| minor rhomb z (01-11) | 0.12 | ~0.9 |

These rates come from about 350 °C alkaline autoclaves, so only the **ratios** carry over. Slow faces survive, and so the m + r + z habit results [Byrappa2001]. In NaCl solutions R > r and the prism faces become striated [Byrappa2001].

**Anisotropic speed function (proposed, built on the ratios above).** For a crystal with c-axis unit vector **c**, growth direction **n** and θ = angle(**n**, **c**), use a polar plot of the face normal speeds and take the Wulff-type kinetic shape (minimum over the faces):
`v(n) = v0 * min over faces f of ( R_f / max(eps, n·n_f) )`
with R_m = 1.0, R_r = 1.1, R_z = 0.9 and the six prism normals at θ = 90°. The rhombohedral normals sit at θ ≈ 51.8° (r and z, from c/a = 1.10). A cheaper scalar version: `v(θ) = v0 * (1 + A·cos²θ)` with A ≈ 1.5 to 2.5 elongates crystals along c and gives the right druse statistics, though not crisp faces. The r vs z ratio (about 1.1 to 1.25) makes the alternating large and small rhomb faces seen on amethyst points.

**Geometric selection.** On a wall of randomly oriented nuclei, crystals whose fastest direction points along the local growth normal (toward the cavity centre) overgrow inclined neighbours. The druse evolves from many randomly oriented crystals to fewer, parallel-columnar crystals. Once columnar, selection stops [Kolmogorov1949; Grigoriev via TPU textbook; vanderDrift1967]. This is why quartz points face the centre and why crystal count falls and size rises inward. Kolmogorov's paper is often cited as 1940, but Dokl. Akad. Nauk SSSR vol. 65 is 1949 [GarciaRuiz1994]. The surviving-grain scaling exponent (about h^-1/2 in 2D models) is **uncertain**: it was not verified in a primary source here. Treat it as emergent: the voxel sim gets it for free if growth is anisotropic and voxels are claimed first-come.

## 5. Agate banding

- **Self-organisation (internal rhythm).** Wang and Merino model banding as autocatalytic Al-assisted quartz crystallisation coupled to diffusion. Their stability analysis needs an initial medium of ≥ 1 g SiO2/cm³, which means a gel, not a dilute solution [Wang1990]. Heaney and Davis found self-organised quartz/chalcedony alternation driven by local silica depletion at the fibre tips: rapid depletion favours slower growth of larger, less defective crystals [Heaney1995; Cartwright2026]. Adjacent agates do not share band sequences, which argues against purely external pulses [Cartwright2026].
- **Liesegang.** Classical Liesegang rings follow Jabłczyński spacing, which agates do not show, and they lack agate's sharp corners [Landmesser in Cartwright2026]. Pabian and Zarins proposed Belousov-Zhabotinsky-type oscillation [Cartwright2026]. A 2024 paper revisits chemically oscillating reactions [Minerals2024-203].
- **Episodic supply (external rhythm).** Direct U-Pb dating of the Golobradovo agate shows four successive stages over about 12 Ma (19.3 ± 0.3 Ma, 13.2 Ma and later) [Golobradovo2026]. So coarse banding packets can be separate fluid pulses.
- **Band scales.** Iris micro-banding is about 2 µm. Defect oscillations are 0.5 to 5 µm. Visible main banding is about 100 µm [Cartwright2026]. Oscillations span at least five orders of magnitude, from hundreds of nm to cm [Minerals2024-203]. A sim works at voxel scale, so model the visible bands (0.1 to a few mm) as a two-level pattern: fine self-organised oscillation plus coarse supply pulses.
- **Horizontal (Uruguay-type, onyx) layering.** Fast coagulation of silicic acid makes sol particles that settle under gravity into flat layers. This needs high silica concentration [Gotze2020, full, p.10]. The layers are granular, of spherulites and small quartz, often at the cavity base or later in the centre. Opal-C is a typical matrix [Flörke 1991 via QuartzPage, uncertain]. The layers act as a frozen spirit level. Wall-lining (adhesional) bands and horizontal bands commonly alternate in one agate.
  - Sources checked for issue 52 (access level): [Cartwright2026] full text (arXiv): calls the horizontal parallel layers "Uruguay or gravitational banding" and gives no mechanism or number for them; for opal it names sedimentation of silica spheres under gravity as the classical packing model (older view, an electrostatic aggregation view is newer). [ArduinRode2025] full text (open access): in Los Catalanes geodes a "horizontal banded" chalcedony zone lies between the wall chalcedony and the colourless quartz (Fig. 2b, d); described, not explained. [Gotze2020] abstract only (Crossref): silica sols and amorphous precursors, rapid crystallisation, self-organisation; it does not mention horizontal bands, so the settling statement above stays second hand. [Heaney1995] abstract only (Crossref): iris texture from Ostwald-Liesegang cycles; about wall-parallel zonation, not horizontal bands. [Moxon2006] Moxon T., Reed S.J.B. (2006) Agate and chalcedony from igneous and sedimentary hosts aged from 13 to 3480 Ma: a cathodoluminescence study. *Mineralogical Magazine* 70 (pages not checked), doi:10.1180/0026461067050347, abstract only (Crossref): a cathodoluminescence and age study, nothing on banding geometry. [Pabian and Zarins 1994] could not be located with a text (Crossref search found no matching record); not read. Verdict: the mechanism (settling of sol into flat layers) is qualitative and second hand; no opened source supports a rate, a level or a geometry, so the simulation rule is a sim choice (docs/sim-model.md, "Water-level bands").

## 6. Colour causes as inputs

- **Amethyst:** Fe³⁺ substitutes for Si⁴⁺, and natural ionising radiation converts it to an [FeO4]⁰ colour centre (absorption near 545 nm) [Cheng2020; Amethyst-WP]. Iron levels: 19 to 40 ppm Fe in purple r sectors, 68 to 125 ppm in yellow z sectors of ametrine [Vasconcelos 1994, as cited in RPC2013, uncertain]. Amethyst and citrine samples generally have > 20 ppm Fe [Lameiras 2009, cited in RPC2013]. Colour concentrates in r sectors and gives sector zoning.
- **Citrine from heated amethyst:** violet fades below 420 °C, a green (prasiolite) window at 420 to 440 °C, yellow above 440 °C, an optimum near 560 °C, and loss of reversibility near the 573 °C α-β transition [Cheng2020]. These conditions are irrelevant to geodes forming at < 100 °C, but useful as a "heat treatment" toy control. Sources, the thresholds used and what is unverified: `heat-treatment.md`.
- **Smoky quartz:** Al³⁺ for Si⁴⁺ (about 1 per 10⁴ Si, the most common impurity, up to about 1000 ppm), compensated by H⁺/alkali. Irradiation gives [AlO4]⁰ hole centres. One study saw smoky colour at about 3400 ppm Al after ≥ 100 kGy, but none at 322 ppm. The centre saturates near 10⁶ Gy and fades above 200 to 300 °C [Rezaee; SmokyQuartz-WP; Sawakuchi2005; sources disagree **(uncertain)**].
- **Rose quartz (massive):** dumortierite-like nanofibres 0.1 to 0.5 µm wide. Fe-Ti charge transfer gives absorption at 500 nm. Stable to about 575 °C. Euhedral pink quartz is different: Al/P radiation centres, photosensitive [Goreva2001]. Not a geode phase.
- **Agate pigments:** red and yellow from Fe and Mn oxides/hydroxides (hematite red, goethite yellow-brown). White bands come from thick plate-like crystallites. Blue-grey comes from scattering [Cartwright2026]. Associated minerals are clay minerals, Fe oxides, zeolites and calcite [Gotze2020]. The green outer rim in basalt geodes is **celadonite** [Gilg2003].

## 7. Fluid inclusions and enhydros

Inclusions form when growth steps overgrow fluid at defects or between fibres. Fluid in geode quartz and amethyst at Ametista do Sul is mostly **monophase liquid**, meaning trapping at low temperature (< 100 °C, probably < 50 °C). Salinity is up to 3 wt% NaCl eq. in one study [Gilg2003 as summarised], with concentrated chloride brines in stages II to IV [Gilg2014]. In monophase inclusions the vapour bubble must be nucleated artificially (fs-laser pulses) [Gilg2014]. A visible bubble in a natural specimen therefore points to two-phase trapping or later leakage. Heating to bubble disappearance gives the minimum trapping temperature [FluidInclusion-WP]. Enhydro agates hold free water in the central void: a partial fill with a moving bubble, often audible when shaken [Enhydro-WP]. Typical volume fractions were not found in a reliable source **(gap)**. A sim can expose "fill fraction" as a free cosmetic parameter.

## 8. Time scales

No direct growth-rate measurement of a natural geode exists. Constraints:
- Most agates form roughly contemporaneous with their host, within a few Myr, but some form much later. Brazilian (Paraná) agate is estimated at about 100 Myr after its 130 Ma host [Moxon2020 summaries].
- Celadonite in amygdules: alteration continued ≥ 10 to 16 Myr after eruption (DSDP 597) [Peterson1986]. In the Paraná, celadonite ages are 81 to 107 Ma against an eruption at 127 to 137 Ma [summary, uncertain].
- Golobradovo agate grew in pulses over about 12 Myr [Golobradovo2026].
- The supply limit is about 1700 L of 100 mg/L fluid per 5 cm cavity [Cartwright2026].

The defensible statement: the infill took place in episodes over 10⁴ to 10⁷ years, total duration poorly known (uncertain by orders of magnitude). The popular "50 million years" figure is unsourced and probably confuses host age with growth duration.

## Simulation parameters

| parameter | physical meaning | realistic range | default | source |
|---|---|---|---|---|
| T | fluid temperature | 20 to 230 °C (mafic hosts < 100 °C) | 60 °C | Gotze2020, Moxon2020, Gilg2014 |
| c_SiO2 | dissolved silica in incoming fluid | 10 to ~1000 ppm (quartz sat. to amorphous sat. at T) | 150 ppm | Rimstidt1997, Gunnarsson2000 |
| c_eq,qz(T) | quartz solubility | 11 ppm (25 °C) to 137 ppm (150 °C) | eq. | Rimstidt1997 |
| c_eq,am(T) | amorphous silica solubility | 116 to 120 ppm (25 °C), ~200 ppm (50 °C) | van't Hoff ΔH = 15.95 kJ/mol | Gunnarsson2000, Rimstidt1997 |
| Ea_precip | Arrhenius factor for growth | 49.8 kJ/mol | 49.8 | Rimstidt1980 |
| S_am threshold | amorphous saturation ratio for chalcedony/opal nucleation | > 1 | 1.0 | Williams1985b, Sunagawa1999 |
| S_qz window | faceted quartz on seeds only | 1 < S_qz, S_am < 1 | n/a | Williams1985b |
| face rate ratios | m : r : z | 1 : 1.1 to 1.25 : 0.8 to 1.0 | 1 : 1.1 : 0.9 | Byrappa2001 (Laudise) |
| c-axis anisotropy A | v(θ) = v0(1 + A cos²θ) | 1.5 to 2.5 (derived) | 2.0 | derived from Byrappa2001 |
| nucleation density on wall | seeds per mm² at start | free (emergent selection) | 5 / mm² | (no source, cosmetic) |
| supply pulses | number of fluid episodes | 1 to ~5 major | 3 | Golobradovo2026 |
| band period (visible) | agate band thickness | 0.1 mm to several mm (micro 2 µm) | 0.5 mm | Cartwright2026 |
| gravity layering | horizontal onyx bands when supply high | on/off, triggered by S_am >> 1 | on above S_am 3 (guess) | Gotze2020 |
| cavity size | geode diameter | few cm to 6 m | 15 cm | Gilg2003 |
| cavity shape | flattened base, domed top | aspect 1 to 2 vertical | 1.2 | Gilg2003 |
| Fe in quartz | amethyst colour potential | 0 to ~125 ppm (amethyst ~20 to 40) | 30 ppm | Vasconcelos/RPC2013 (uncertain) |
| Al in quartz | smoky colour potential | 0 to ~3400 ppm | 100 ppm | Rezaee; SmokyQuartz-WP |
| irradiation dose | activates colour centres | 0 to 10⁶ Gy (Al centre saturates ~10⁶ Gy) | moderate | Sawakuchi2005 (uncertain) |
| heat treatment | amethyst to prasiolite/citrine | < 420 / 420 to 440 / > 440 °C | off | Cheng2020 |
| Fe-oxide pigment | red/yellow bands in agate | 0 to 1 (relative) | 0.3 | Cartwright2026, Gotze2020 |
| celadonite rim | green outer skin thickness | 0 to few mm | 1 mm | Gilg2003 |
| late calcite | rhombs/scalenohedra on quartz | on/off, final stage | on | Gilg2003 |
| enhydro fill | water fraction of final void | 0 to 1 | 0 | Enhydro-WP (cosmetic) |
| geologic time per sim second | display scaling | 10³ to 10⁶ yr/s | 10⁴ | section 8 (very uncertain) |

## Model simplifications that are defensible

1. **Single solute (SiO2) plus a late calcite flag.** Al, Fe and Mn only tint voxels and switch habit. Real speciation and pH effects are second order to the saturation ratio [Williams1985a].
2. **Supersaturation regime instead of full nucleation theory.** Map S_am and S_qz onto the three Sunagawa regimes (fibrous, skeletal, faceted). The literature gives qualitative thresholds, not universal numbers [Sunagawa1999].
3. **Skip gel rheology and the sol-gel debate.** Its own literature does not settle it [Cartwright2026]. The visual result (concentric wall-parallel bands plus horizontal layers) can be imposed by the band model.
4. **Isothermal or slowly varying T.** Formation spans tens of °C at most in mafic geodes [Gilg2014; Moxon2020], so T mainly scales solubility and the Arrhenius rate.
5. **Diffusion-limited supply from the wall only.** Model infiltration as a source term on the shell. Channels are optional decoration, since their role is disputed.
6. **Kinetic Wulff shape rather than step-flow growth.** Face rate ratios reproduce habit and geometric selection emerges from voxel competition [Kolmogorov1949; vanderDrift1967].
7. **Ignore ageing (moganite loss, crystallite coarsening).** It acts over 10⁷ to 10⁹ years and is invisible at hand-specimen scale [Moxon2020].
8. **Compressed geological time.** Duration is uncertain by orders of magnitude, so a free time-scale slider is honest.

### Opal and gravity banding thresholds (issue 57)

(Both gates below are gone: `gravityThreshold` since issue 52, `opalThreshold` since issue 59, see `docs/sim-model.md` "Opal".) The sim gated opal-CT on `S_am > opalThreshold` (minimum 2) and horizontal layering on `S_am > gravityThreshold` (minimum 1.5). A search for published values found none:

- **Opal is controlled by cations and particle size, not by an S_am number.** Opal-A forms from dense colloids in supersaturated, alkaline solution with few other ions; opal-CT forms when abundant cations flocculate open polymers; quartz grows slowly from monomeric solution after opal-CT dissolves [Williams1985b, abstract]. Sinters mature opal-A to opal-CT to quartz by dissolution and reprecipitation over time [Herdianita2000, record and summaries only]. A first-order silica rate law holds only below S of about 1.3 and gives no nucleation threshold [Carroll1998, secondary].
- **Temperature points the other way.** Gaillou found "no systematic chemical differences between opal-A and -CT", so opal type does not follow host-rock chemistry (p.124). Citing Rondeau et al. 2004, it puts crystallinity on formation temperature: "'low' for opal-A (about 45 °C) and 'high' for opal-CT (about 170 °C). Other, non-chemical parameters may possibly come into play" (p.124-125) [Gaillou2008, full]. Lab synthesis points to pH as important, but it cannot be measured in natural opal (p.125). The sim's rule (opal-CT at high S_am, so at low temperature) is the opposite. The Saxony thunderegg paper says nothing about opal: the word does not occur in it, and its 134 to 186 °C are measured in the quartz of the agates [Gotze2023, full, pp.34, 37, 39].
- **Rondeau et al. 2004, the source of those two figures, read in full** [Rondeau2004, full, publisher PDF read as page images]. Both are upper bounds from oxygen isotopes, not measured formation temperatures. Six samples were measured: Slovakian and Australian opal-A at δ18O about 31 ‰ (29.3 to 32.3 ‰), one Mexican opal-CT at 13.0 ‰ (Table 5, p. 797). The water's δ18O is unknown; taking 0 ‰ (sea water) as its highest value "gives the maximum temperature of opal formation: 45°C for Slovakian and Australian opals, and 190°C for Mexican opals" (p. 796). The abstract calls the isotope results "preliminary" and says "lower than 45°C" and "possibly up to 190°C" (p. 789). The 190 °C is supported by about 160 °C from fluid inclusions in Mexican volcanic opal (Spencer et al. 1992, cited p. 797). Gaillou's "about 170 °C" therefore does not appear in Rondeau; the paper gives 190 °C as a maximum and 160 °C from another study. The conclusion proposes "low temperature" and "high temperature" instead of "sedimentary" and "volcanic" for gem opal-A and opal-CT (p. 798): the Slovakian opal-A sits in an andesite but has all the properties of sedimentary-type opal and formed in a low-temperature tectonic (breccia) event, not from the volcanism (pp. 790, 798). Other structural differences: opal-A spheres 125 to 300 nm, opal-CT spheres 20 to 50 nm (pp. 797-798). Whether the two types in one deposit come from one event crossing "a threshold temperature" or from two events "cannot be known from the present data" (p. 798). No silica concentration or supersaturation is given.
- **Burial diagenesis gives a second, independent temperature scale.** In Monterey siliceous mudstones and porcelanites, opal-A turns to opal-CT at about 40 to 50 °C and 0.5 to 2 km, opal-CT to quartz at about 65 to 80 °C and 1.5 to 3 km, each by complete dissolution and reprecipitation; the transition can be spread over a zone up to 300 m thick (p. 305) [Behl1999, full, citing Pisciotto 1981 and Keller and Isaacs 1985]. Composition changes the rate: the opal-A to opal-CT step "is retarded and the opal-CT to quartz transition is accelerated in more detrital- or clay-mineral-rich sediments" (p. 305). The purest siliceous sediments convert earlier, opal-CT chert at 2 to 33 °C and quartz chert at 36 to 76 °C (p. 305, citing Behl 1992 and Behl and Garrison 1994). Silica "becomes increasingly well ordered with depth, temperature, or time" (p. 305); no durations or rates are given. [EichhublBoles1998, full] gives the same pair, 45 to 50 °C and 65 to 80 °C for detritus-bearing siliceous mudstone after Keller and Isaacs 1985, with lower temperatures in pure silica rocks (p. 16, Table 1 p. 17), and adds that better-ordered opal-CT converts to quartz at lower temperature and that the opal-CT to quartz step comes earlier in clay-poor dolostone than in porcelanite (p. 31). These are marine sediments heated over millions of years (Monterey deposited about 16 to 6 Ma, Behl p. 302), not open cavities fed by a fluid, so the numbers are a time-temperature path for ageing, not a precipitation gate.
- **Maturation and conditions** [Gotze2020, full; pages of the 51-page PDF]: the sequence is "amorphous SiO2 → opal-CT/cristobalite → moganite → chalcedony → macrocrystalline quartz" by Ostwald ripening, water falling from up to 12 % to almost 0 (p.35-36). Opal-A is rare in agate and converts fairly quickly to opal-CT in sinters (p.9). Agate formed "between surface temperatures and ca. 230 °C" by oxygen isotopes; fluid-inclusion minimums are about 95 and 186 °C for German volcanic agates (p.22, 31-32). Amorphous silica solubility is 100 to 140 mg/L at 20 °C and 300 to 380 mg/L at 90 °C (p.33). Supersaturated silica does not precipitate at once because a stable negative sol forms; precipitation and flocculation are promoted by cooling, lower pH and positively charged Al and Fe hydroxides (p.34-35). Agate holds 0.5 to 3 wt% water, opal up to 10 wt% (p.22). Neither paper supports the web lead of opal-A to opal-CT at 35 to 50 °C and opal-CT to quartz at 65 to 80 °C; [Behl1999] and [EichhublBoles1998] now do, for burial diagenesis (see above; Keller and Isaacs 1985 itself not read).
- **Australian sedimentary opal** is the low-temperature end member: acid, oxidative weathering of the host [Rey2013, secondary], silica sourced locally [Dutkiewicz2015, full], with pH-dependent sol formation [LiesegangMilke2014, abstract fragments]. No source gives the silica concentration of the weathering fluid, so it cannot calibrate a threshold.
- **Horizontal banding** [Gotze2020, full, p.10-11]: "gravitational sedimentation of sols with flocculated, large SiO2 particles" under fast coagulation; "the formation of sol particles requires a high silica concentration". Particles are 0.07 to 0.7 µm in wall-lining agates and 0.2 to 2.5 µm in horizontally banded agates (Holzhey 1999, cited there); horizontal layers hold less water (0.56 to 0.92 wt%) than wall-lining chalcedony (0.65 to 1.42 wt%). No silica concentration, flow rate or timing is given. Horizontal bands are reported as Al-richer with larger crystallites and less moganite [Moxon2013, abstract via search, not read]. The other quantitative criterion found: when the cavity pressure falls below the maximum osmotic pressure of a silica sol (about 0.1 MPa), percolation stops and coagulation gives horizontal onyx bands [Kigai 2019, *Can. Mineral.* 57, abstract only; earlier credited here to Landmesser by mistake, see `opal-banding-thresholds.md` section 2.3]. No concentration, flow-rate or particle-size criterion was found.
- **Horizontal banding, two more papers.** [Locse2019, full] (a review for collectors of the giant agates of St. Egidien, Saxony; the maintainer's file has the end of another article on its first page) states only that wall-banded agate forms by overlapping crystallisation fronts of many nuclei, while horizontally banded Uruguay agates "entstehen durch gravitativ bedingte Sedimentation" (form by gravity-driven sedimentation), citing Lüttich 2013; mixed forms are common, and the horizontal bands record the cavity's orientation at the time, tilted band sets meaning the cavity was rotated (p. 34). The silica is described, after Landmesser and Götze 2011, as monosilicic acid that condenses above its solubility into a negatively charged sol of 5 to 100 nm particles, moved by diffusion, no flow needed (pp. 29-30); banding comes from crystallisation at the interface and diffusion refilling the depleted sol (p. 31). Order of fill: jasper, then opal, chalcedony and quartz; agate formation below 400 °C is "considered established", narrowed to below 250 °C by Götze 2011 (p. 31). No concentration, flocculation trigger or particle-size criterion. [Gliozzo2019, full] reports wall-lining and horizontal banding in the same suite of basalt-hosted agates (Windsorton, Vaal River gravels; PDF p. 5) and oxygen isotope temperatures of about 81 to 143 °C for the whole suite (quartz-water fractionation of Matsuhisa et al. 1979, fluid δ18O taken as 0 ‰; Table 1, PDF p. 8). It gives no mechanism for which banding forms; thin alternating bands are purer in SiO2 (99.8 to 99.9 wt%) than fan-shaped spherulitic zones (99.5 to 99.7 wt%), a correlation the authors call a working hypothesis (PDF pp. 13, 18-19). [Inference: with the fluid at negative, meteoric δ18O the temperatures would be lower; the authors do not test that.]

Result: both minimums are numerical proxies, labelled as such in `src/sim/params.ts`. The batch of papers read for issues 57 and 59 ([Rondeau2004], [Behl1999], [EichhublBoles1998], [Locse2019], [Gliozzo2019]) does not change that: none gives a silica concentration or supersaturation at which opal-CT or flat layers form. Modelling opal and gravity banding from first principles would need these extra variables:

| variable | role | source |
|---|---|---|
| sol particle size and age | size-dependent solubility, opal-A to opal-CT to quartz | Williams1985b, Herdianita2000 |
| cation strength (Mg, Al, carbonate) | separates opal-A from opal-CT | Williams1985b |
| pH and gelation time | when a sol gels | Iler 1979 (secondary) |
| critical supersaturation for nucleation | separate from S_am > 1 | Carroll1998 (secondary) |
| temperature | gem opal-A below about 45 °C, gem opal-CT possibly up to 190 °C (isotope maxima, water δ18O assumed 0 ‰; about 160 °C from fluid inclusions in another study); Gaillou's "about 170 °C" is not in the source | Rondeau2004 (full); Gaillou2008 (full) |
| temperature, time and host during burial | opal-A to opal-CT about 40 to 50 °C, opal-CT to quartz about 65 to 80 °C in clay-bearing sediment; 2 to 33 °C and 36 to 76 °C in the purest silica; clay slows the first step and speeds the second | Behl1999 (full); EichhublBoles1998 (full) |
| cavity pressure against sol osmotic pressure (about 0.1 MPa) | gate for horizontal bands | Kigai 2019 p.873 (full; not Landmesser), after collodion-tube experiments of Duclaux 1929; an analogy, see `opal-banding-thresholds.md` section 2.3 |
| settling velocity from particle size (0.2 to 2.5 µm) | flat layers | Gotze2020 (citing Holzhey 1999); Stokes law |
| flocculant (Al, Fe hydroxides), cooling, pH drop | trigger for flocculation | Gotze2020 |

What this means for the simulation (candidates, not code):

1. (Superseded: `gravityThreshold` by issue 52, `opalThreshold` by issue 59, both built on `opal-banding-thresholds.md` section 4.) Keep `opalThreshold` and `gravityThreshold` as labelled proxies. No paper read gives an S_am value for either; all controls found are temperature, cations, pH, particle size or gravity settling.
2. Candidate opal type by temperature instead of by S_am: opal-A only in stages below about 45 °C, opal-CT allowed in hot stages (Rondeau2004 maxima of 45 °C and 190 °C, from isotopes with an assumed water δ18O). This inverts the current rule (opal-CT at high S_am, which in the sim means cool) and would need a maintainer decision.
3. Candidate ageing rule for the colour or texture of old silica (not a precipitation rule): opal-A to opal-CT at about 40 to 50 °C and opal-CT to quartz at about 65 to 80 °C over burial times of millions of years, earlier in pure silica (Behl1999 p. 305). Only relevant for presets with a long burial history.
4. Gravity banding: the published support is qualitative only (gravity sedimentation of sol particles, Locse2019 p. 34 and Gotze2020 p. 10). Horizontal and wall-lining bands occur in one agate suite at about 80 to 145 °C (Gliozzo2019), so a temperature gate on gravity banding has no support either.
5. Silica sol particle size 5 to 100 nm (Locse2019 p. 30, citing Götze 2011) and 0.2 to 2.5 µm particles in horizontally banded agate (Gotze2020 citing Holzhey 1999) are the inputs a settling-velocity rule (Stokes) would need; no paper links them to a concentration.

Follow-up (issues 57 and 59): `opal-banding-thresholds.md` derives replacements for both gates from solubility, nucleation (Weres et al. 1980), ageing kinetics and colloid physics, and shows that opal type by temperature fails as a deposition rule.

Still to read: Moxon et al. 2013 (Mineralogical Magazine 77, 227-248), Landmesser 1984 (Mitt. Pollichia 72), Petránek 2006 (Der Aufschluss 57), Lüttich 2013 (Der Aufschluss 64, 362-371, on Uruguay agates, cited by Locse2019 for the sedimentation mechanism), Keller and Isaacs 1985 and Kastner et al. 1977 (rates of the opal transformations, cited by Behl1999), Götze 2011 (*Achate III*, cited by Locse2019 for the sol and the 250 °C limit). Rondeau et al. 2004 is now read.

## References

- [Behl1999] Behl R.J. (1999) Since Bramlette (1946): the Miocene Monterey Formation of California revisited. In Moores E.M., Sloan D., Stout D.L. (eds.) *Classic Cordilleran Concepts: A View from California*. Geol. Soc. America Special Paper 338, 301-313. [full, supplied by the maintainer]
- [Byrappa2001] Byrappa K., Yoshimura M. (2001) *Handbook of Hydrothermal Technology*, Noyes. Quartz face rates from Laudise (1985) as quoted there. https://www.academia.edu/63856780 (secondary, rates as cited)
- [Carroll1998] Carroll S. et al. (1998) *Geochimica et Cosmochimica Acta* 62. doi:10.1016/S0016-7037(98)00052-0 [secondary; title not checked]
- [Cartwright2026] Cartwright J.H.E. et al. (2026) Self-organized pattern formation in geological soft matter. *Physics Reports* 1183, 1-98. doi:10.1016/j.physrep.2026.03.004; arXiv:2412.18999 (opened)
- [Cheng2020] Cheng R., Guo Y. (2020) Study on the effect of heat treatment on amethyst color and the cause of coloration. *Scientific Reports* 10, 14927. doi:10.1038/s41598-020-71786-1 (opened)
- [Chowns1974] Chowns T.M., Elkins J.E. (1974) The origin of quartz geodes and cauliflower cherts through the silicification of anhydrite nodules. *J. Sedimentary Petrology* 44, 885-903. https://www.semanticscholar.org/paper/b4b0a4ed73db76b0a6deee60dc0b412bc3998be8
- [DOGAMI1970] Oregon Dept. of Geology and Mineral Industries (1970) *The Ore Bin* 32(6). https://pubs.oregon.gov/dogami/og/OBv32n06.pdf (via search summary)
- [Dutkiewicz2015] Dutkiewicz A. et al. (2015) Geochemistry of Australian sedimentary opal host rocks. *Gondwana Research* (volume not recorded). [full]
- [EichhublBoles1998] Eichhubl P., Boles J.R. (1998) Vein formation in relation to burial diagenesis in the Miocene Monterey Formation, Arroyo Burro Beach, Santa Barbara, California. In Eichhubl P. (ed.) *Diagenesis, Deformation, and Fluid Flow in the Miocene Monterey Formation*. Pacific Section SEPM Special Publication 83, 15-36. [full, supplied by the maintainer as a replacement]
- [Enhydro-WP] Wikipedia: Enhydro agate. https://en.wikipedia.org/wiki/Enhydro_agate (pointer only)
- [FluidInclusion-WP] Wikipedia: Fluid inclusion. https://en.wikipedia.org/wiki/Fluid_inclusion (pointer only)
- [Folk1971] Folk R.L., Pittman J.S. (1971) Length-slow chalcedony: a new testament for vanished evaporites. *J. Sedimentary Petrology* 41, 1045-1058. doi:10.1306/74D723F1-2B21-11D7-8648000102C1865D
- [Gaillou2008] Gaillou E. et al. (2008) The geochemistry of gem opals as evidence of their origin. *Ore Geology Reviews* 34, 113-126. doi:10.1016/j.oregeorev.2007.07.004 [full, supplied by the maintainer]
- [GarciaRuiz1994] García-Ruiz J.M., Rodriguez-Navarro A., Patterns of competitive crystal growth. *MRS Proc.* 355, 107. https://link.springer.com/article/10.1557/PROC-355-107 (citation source for Kolmogorov 1949)
- [Geode-WP] Wikipedia: Geode. https://en.wikipedia.org/wiki/Geode (opened, pointer only)
- [Gliozzo2019] Gliozzo E., Cairncross B., Vennemann T. (2019) A geochemical and micro-textural comparison of basalt-hosted chalcedony from the Jurassic Drakensberg and Neoarchean Ventersdorp Supergroup (Vaal River alluvial gravels), South Africa. *Int. J. Earth Sci.* doi:10.1007/s00531-019-01737-3 (volume and pages not on the supplied online-first copy) [full, supplied by the maintainer as a replacement; cited by PDF page]
- [Gotze2023] Götze J. et al. (2023) Agate formation in rhyolite lithophysae, Kemmlitz, NW Saxony. *Mineralogy and Petrology* 118, 23-40. doi:10.1007/s00710-023-00841-2 [full]
- [Herdianita2000] Herdianita N.R. et al. (2000) *Mineralium Deposita* 35. doi:10.1007/s001260050005 [Crossref record and summaries; title not checked]
- [LiesegangMilke2014] Liesegang M., Milke R. (2014) *American Mineralogist* 99, 1488-1499. doi:10.2138/am.2014.4791 [abstract fragments; title not checked]
- [Locse2019] Löcse F., Rössler R. (2019) Von palaeovulkanischen Bomben zu high temperature crystallization domains: Entstehung und Forschungs(G)eschichte(n) der Riesen-Achate von St. Egidien/Sachsen. *Der Aufschluss* 70(1), 17-39. In German. [full, supplied by the maintainer; printed pages assigned from the two-page spreads, best effort]
- [Moxon2013] Moxon T., Petrone C.M., Reed S.J.B. (2013) Characterization and genesis of horizontal banding in Brazilian agate. *Mineralogical Magazine* 77(3), 227-248. [abstract via search; title from the publisher URL]
- [Randolph1977] Randolph A.D., White E.T. (1977) Modeling size dispersion in the prediction of crystal-size distribution. *Chem. Eng. Sci.*, doi:10.1016/0009-2509(77)80144-9 (bibliographic record checked, not read)
- [Garside1976] Garside J., Jancic S.J. (1976) Growth and dissolution of potash alum crystals in the subsieve size range. *AIChE J.*, doi:10.1002/aic.690220512 (record checked, not read)
- [Rey2013] Rey P.F. (2013) *Australian Journal of Earth Sciences* 60, 291-314. [secondary; title not checked]
- [Rondeau2004] Rondeau B., Fritsch E., Guiraud M., Renac C. (2004) Opals from Slovakia ("Hungarian" opals): a re-assessment of the conditions of formation. *Eur. J. Mineral.* 16, 789-799. doi:10.1127/0935-1221/2004/0016-0789 [full, supplied by the maintainer; scanned, read as page images]
- [Zumstein1987] Zumstein R.C., Rousseau R.W. (1987) Growth rate dispersion by initial growth rate distributions and growth rate fluctuations. *AIChE J.*, doi:10.1002/aic.690330114 (record checked, not read)
- [Ulrich1989] Ulrich J. (1989) Growth rate dispersion - a review. *Cryst. Res. Technol.*, doi:10.1002/crat.2170240302 (record checked, not read)
- [Ristic1990] Ristic R.I., Sherwood J.N., Shripathi T. (1990) Strain variation in the {100} growth sectors of potash alum single crystals and its relationship to growth rate dispersion. *J. Cryst. Growth*, doi:10.1016/0022-0248(90)90907-3 (record checked, not read)
- [Garside1980] Garside J., Davey R.J. (1980) Secondary contact nucleation: kinetics, growth and scale-up. *Chem. Eng. Commun.*, doi:10.1080/00986448008935918 (record checked, not read)
- [Eberl2002] Eberl D.D., Kile D.E., Drits V.A. (2002) On geological interpretations of crystal size distributions: constant vs. proportionate growth. *Am. Mineral.*, doi:10.2138/am-2002-8-923 (record checked, not read)
- [Gilg2003] Gilg H.A., Morteani G., Kostitsyn Y., Preinfalk C., Gatter I., Strieder A.J. (2003) Genesis of amethyst geodes in basaltic rocks of the Serra Geral Formation (Ametista do Sul, Brazil). *Mineralium Deposita* 38, 1009-1025. doi:10.1007/s00126-002-0310-7
- [Gilg2014] Gilg H.A., Krüger Y., Taubald H., van den Kerkhof A.M., Frenz M., Morteani G. (2014) Mineralisation of amethyst-bearing geodes in Ametista do Sul (Brazil) from low-temperature sedimentary brines. *Mineralium Deposita* 49, 861-877. doi:10.1007/s00126-014-0522-7 (40 to 80 °C from secondary summaries)
- [Golobradovo2026] Periodic SiO2 mineralization dated by LA-ICP-MS and ID-TIMS, Golobradovo agate, Rhodopes, Bulgaria. *Chemical Geology* (2026). https://www.sciencedirect.com/science/article/pii/S000925412600450X (abstract only, authors not checked)
- [Goreva2001] Goreva J.S., Ma C., Rossman G.R. (2001) Fibrous nanoinclusions in massive rose quartz: the origin of rose coloration. *American Mineralogist* 86, 466-472. doi:10.2138/am-2001-0410
- [Gotze2020] Götze J., Möckel R., Pan Y. (2020) Mineralogy, geochemistry and genesis of agate: a review. *Minerals* 10, 1037. doi:10.3390/min10111037 [full, supplied by the maintainer]
- [Gunnarsson2000] Gunnarsson I., Arnórsson S. (2000) Amorphous silica solubility and the thermodynamic properties of H4SiO4° in the range of 0 to 350 °C at Psat. *Geochim. Cosmochim. Acta* 64, 2295-2307. doi:10.1016/S0016-7037(99)00426-3; values via Thermoddem https://thermoddem.brgm.fr/species/amorphoussilica
- [Heaney1995] Heaney P.J., Davis A.M. (1995) Observation and origin of self-organized textures in agates. *Science* 269, 1562-1565. doi:10.1126/science.269.5230.1562 (content via citing reviews)
- [Kolmogorov1949] Kolmogorov A.N., On the "geometric selection" of crystals. *Dokl. Akad. Nauk SSSR* 65, 681-684 (year given as 1940 or 1949 in citing works; 1949 more likely).
- [Minerals2024-203] Chemically oscillating reactions as a new model for the formation of mineral patterns in agate geodes and concretions. *Minerals* 14(2), 203 (2024). https://www.mdpi.com/2075-163X/14/2/203 (via search summary)
- [Morteani2010] Morteani G. et al. (2010) The genesis of the amethyst geodes at Artigas (Uruguay) and the paleohydrology of the Guaraní aquifer. *Mineralium Deposita*. https://www.researchgate.net/publication/226756525 (via summary)
- [Moxon2020] Moxon T., Palyanova G. (2020) Agate genesis: a continuing enigma. *Minerals* 10, 953. doi:10.3390/min10110953
- [Onega2024] Agate mineralization in Paleoproterozoic organic carbon-rich sedimentary rocks of the Onega Basin. *Minerals* 14, 447 (2024). doi:10.3390/min14050447 (summary of Moxon's moganite-age trend)
- [Peterson1986] Peterson C. et al. (1986) K-Ar determinations for DSDP Site 92-597 basalts. doi:10.1594/PANGAEA.792591
- [Rezaee] Rezaee R., Feghhi S.A.H., Masoudi F., *Journal of Gems & Precious Metals*. https://gem.sbu.ac.ir/article_101026_b2b1fb5ae0081c007f032262c11e1988.pdf (via summary)
- [Rimstidt1980] Rimstidt J.D., Barnes H.L. (1980) The kinetics of silica-water reactions. *Geochim. Cosmochim. Acta* 44, 1683-1699. doi:10.1016/0016-7037(80)90220-3
- [Rimstidt1997] Rimstidt J.D. (1997) Quartz solubility at low temperatures. *Geochim. Cosmochim. Acta* 61, 2553-2558. doi:10.1016/S0016-7037(97)00103-8
- [RPC2013] Spectroscopic study of natural quartz samples. *Radiation Physics and Chemistry* (2013). https://www.sciencedirect.com/science/article/abs/pii/S0969806X13002697 (quotes Vasconcelos 1994 and Lameiras 2009; uncertain)
- [Sawakuchi2005] Sawakuchi et al. (2005) The role of aluminium and titanium in the point defects of gamma irradiated natural quartz. *physica status solidi (c)*. doi:10.1002/pssc.200460241 (via summary)
- [SmokyQuartz-WP], [Amethyst-WP], [Thunderegg-WP] Wikipedia articles, pointers only.
- [Sunagawa1999] Sunagawa I. (1999) Growth and morphology of crystals. *Forma* 14, 147-166. https://forma.katachi-jp.com/pdf/1401/14010147.pdf
- [vanderDrift1967] van der Drift A. (1967) Evolutionary selection, a principle governing growth orientation in vapour-deposited layers. *Philips Research Reports* 22, 267-288.
- [Wang1990] Wang Y., Merino E. (1990) Self-organizational origin of agates: banding, fiber twisting, composition, and dynamic crystallization model. *Geochim. Cosmochim. Acta* 54, 1627-1638. doi:10.1016/0016-7037(90)90396-3
- [Williams1985a] Williams L.A., Parks G.A., Crerar D.A. (1985) Silica diagenesis I: solubility controls. *J. Sedimentary Petrology* 55, 301-311. doi:10.1306/212F86AC-2B24-11D7-8648000102C1865D
- [Williams1985b] Williams L.A., Crerar D.A. (1985) Silica diagenesis II: general mechanisms. *J. Sedimentary Petrology* 55, 312-321. doi:10.1306/212F86B1-2B24-11D7-8648000102C1865D
