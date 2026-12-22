# Opal type and flat banding: physical controls and replacements for the proxy gates

Scope: issues #57 and #59. The sim picks two things with gates that have no physical basis:

- opal-CT instead of chalcedony when `S_am > opalThreshold` (minimum 2, a guess; `src/sim/params.ts`, `bandHi` in `src/sim/minerals.ts`);
- extra layer deposit on floors (flat, gravity-controlled, Uruguay or onyx bands) when `S_am > gravityThreshold` (minimum 1.5, a guess), ramped by `gravityRamp` (`docs/sim-model.md`, growth step).

Here `S_am = c / c_eq,amorphous(T)`. This page collects the physical controls behind both choices, the measured ranges, and a method for turning them into sim parameters. It builds on `formation.md` ("Opal and gravity banding thresholds"), which already covers Rondeau 2004, Behl 1999, Eichhubl and Boles 1998, Gaillou 2008, Götze 2020, Löcse 2019 and Gliozzo 2019. Those findings are not repeated, only used.

## How to read this page

Every value carries a **status**:

| Status | Meaning |
|---|---|
| MEASURED | measured in a lab run or on a sample |
| MODELLED | a fit, a thermodynamic or kinetic model, or an isotope temperature with an assumed water composition |
| INFERRED | derived here (arithmetic or a script in this research step) or a reasoned guess; the derivation is given |

Every source carries an **access level**: full text read, abstract only, secondary (quoted in another paper that was read; that paper is named), or not accessed. Page numbers are printed pages unless marked "PDF p.". Nothing is cited as read that was not read. Papers behind a paywall are listed at the end for the maintainer to fetch.

Evidence strength is graded **strong** (several independent lines agree, or textbook physics), **weak** (one source, abstract level, or an extrapolation) or **contested** (sources disagree).

## Summary

1. **The opal-CT gate points the wrong way.** Above `S_am = 1` the fluid is supersaturated with every silica phase, and in nature fast deposition from strongly supersaturated fluid gives **opal-A**, at any temperature from 14 to about 300 °C. Opal-CT as a first deposit needs *lower* supersaturation (`0.66 to 0.78 < S_am < 1`) plus nuclei (Mg hydroxide, alkalinity). Most opal-CT is **aged opal-A**, and the ageing rates are measured (Arrhenius, three steps). Strong.
2. **"Opal type by temperature" does not survive as a deposition rule.** It fails in both directions: opal-A deposited at 14 to 101 °C (Iceland, measured) and amorphous silica in boiling veins at 184 to 300 °C, while Ethiopian opal-CT formed at about 20 °C (modelled; the most plausible of three isotope cases, section 1.3). What looks like a temperature rule in gem-opal data is mostly ageing: hot opal turns into opal-CT quickly. Strong.
3. **There is a measured, physically based supersaturation threshold, but it is the threshold for colloid (sol) formation, not for opal-CT.** Homogeneous nucleation of amorphous silica in the bulk fluid switches on at `S_crit` of about 3 at 50 °C, 2.5 at 75 °C and 2.2 at 100 °C (pH 7, Weres et al. 1980, Table 3.1). Classical nucleation theory fitted to those runs gives `S_crit(T, pH)` for the sim. Strong for 50 to 100 °C and pH 5.7 to 7.3; an extrapolation outside that range.
4. **Flat bands are settled particles.** Textures prove it (grain size grades within a band, free-grown euhedral grains, bands level with the palaeo-horizontal). The physics needs three things: particles in the bulk fluid (`S_am > S_crit`, or particles from elsewhere), flocculation (divalent and trivalent cations, salt, pH 5 to 7, cooling), and a sol dilute enough to sediment instead of gelling in place. Settling itself is never the bottleneck: any particle above about 0.1 µm crosses a 1 to 10 cm cavity in hours to weeks. Strong for the mechanism, weak for the numbers of the flocculation step.
5. **No paper gives an S_am value for opal-CT or for flat banding**, and the evidence says none should be expected: the controls are nucleation, cations and time. So `opalThreshold` and `gravityThreshold` can be replaced by quantities with a physical basis (`S_crit(T, pH)`, Arrhenius ageing, a flocculation input). A few inputs remain proxies (the flocculation strength per preset, the gel limit, the cation multipliers); the proposal names them.
6. **Correction:** the "about 0.1 MPa osmotic pressure" criterion for onyx bands in `formation.md` and on #59 is from Kigai 2019, not from Landmesser. The full text (p.873) takes the number from ultrafiltration of sols through collodion tubes (Duclaux 1929, secondary). It is an analogy, not a measurement on agate (section 2.3).
7. **Follow-up reading (section 6)** confirms the direction of both proposals: dilute monomeric fluid gives quartz, partly polymerised fluid gives chalcedony, colloidal fluid gives opal, and onyx bands come from a quiescent, concentrated fluid (Heaney 1993). In sinter, low oversaturation gives dense silica on surfaces and higher oversaturation gives colloid spheres (Herdianita et al. 2000). Horizontal and wall-lining agate in Thuringian lithophysae formed in the same 68 to 128 °C range (Holzhey 2001, isotopes), so temperature does not separate the two band types there either.
8. **Second batch (section 7)** changes two inputs. Mg plus alkalinity is a nucleation switch for opal-CT, not a factor of 10: at 150 °C it gives opal-CT lepispheres in 1 day where seawater alone gives none in 6 months (Kastner et al. 1977), so the proposal now treats it as a flag. And the opal-CT window has no fixed lower edge: opal-CT solubility runs from the α-cristobalite curve (well ordered, coarse) up to nearly the amorphous curve (fresh, high surface area), and only Mg-hydroxide nuclei let it nucleate well below opal-A saturation (Williams et al. 1985; Kastner 1977). Moxon et al. 2013 confirm the measured differences between horizontal and wall-lining bands with numbers.
9. **Third batch (section 8)**: Moxon 2002 measures how agate keeps ageing after it forms. Crystallite size grows with the log of the host-rock age (from about 360 Å at 38 Ma to about 510 Å, then flat after about 400 Ma), density rises about 2 %, and a diffuse amorphous-like XRD signal fades with age. So post-formation ageing is real but slow and logarithmic, which fits tension 2 of section 1.4. It does not change either gate; it gives `postFormationAgeing` a measured shape.
10. **Iler 1979 (section 9)** corrects one direction and fills two proxies in the flat-band proposal. Calcium makes silica sols coagulate more easily as the pH **rises** (critical Ca about 7 to 100 mM at pH 8 depending on particle size, about 1 to 2 mM at pH 9.5), so the earlier "pH falling toward 5 to 7" for flocculation was wrong; that is the salt-free gelling minimum. Sodium has a measured limit that falls with temperature. Iler also confirms the physical split the proposal rests on: a coagulated sol is denser than the liquid and settles as a precipitate, a gelling sol keeps the same density and sets in place, and a dilute sol of a few % silica or less settles rather than gels.

## 1. Opal-A, opal-CT, chalcedony, quartz: what decides

### 1.1 The solubility ladder

All datasets agree on the order of solubility at every temperature from 25 to 250 °C: amorphous silica (opal-A) > opal-CT (disordered cristobalite) > moganite (25 °C only) > α-cristobalite > chalcedony > quartz. Strong.

Solubility in mg/kg SiO2, pure water, neutral pH, saturation pressure (MODELLED; computed from the equations below):

| T (°C) | amorphous, FR1977 | opal-CT, Fournier 1977 | α-cristobalite | chalcedony | quartz, Rimstidt 1997 |
|---|---|---|---|---|---|
| 25 | 117 | 78 | 27 | 17 | 11 |
| 50 | 181 | 124 | 49 | 31 | 21 |
| 75 | 263 | 185 | 81 | 53 | 37 |
| 100 | 364 | 261 | 126 | 84 | 61 |
| 150 | 620 | 462 | 261 | 178 | 137 |
| 200 | 944 | 723 | 464 | 323 | 259 |

Equations (C in mg/kg, T in K): amorphous `log C = 4.52 - 731/T` [FR1977, full text read, see `pressure-temperature.md`]; opal-CT ("β-cristobalite") `log C = 4.51 - 781/T`, α-cristobalite `4.78 - 1000/T`, chalcedony `4.69 - 1032/T` [Fournier1977, secondary via Gulec 2003 Table 1 PDF p.4 and USGS OFR 78-858 PDF p.6]; quartz from Rimstidt 1997 (`formation.md`). PHREEQC's `phreeqc.dat` and `wateq4f.dat` use exactly these Fournier coefficients converted to molal (`SiO2(a) -analytic -0.26 0 -731`, `Chalcedony -0.09 0 -1032`, `Quartz 0.41 0 -1309`; files read in full for the silica entries). `llnl.dat` has five-term fits for α- and β-cristobalite, chalcedony, quartz and SiO2(am) that agree with Fournier within about 10 % above 50 °C. None of the PHREEQC databases has an opal-CT or moganite entry. Moganite: 44 mg/kg at 25 °C [Gislason1997, abstract only], no temperature dependence found.

Expressed as the `S_am` at which a fluid becomes saturated with each phase (INFERRED, `c_eq,i / c_eq,am`):

| T (°C) | opal-CT | α-cristobalite | chalcedony | quartz |
|---|---|---|---|---|
| 25 | 0.66 | 0.23 | 0.15 | 0.09 |
| 100 | 0.72 | 0.35 | 0.23 | 0.17 |
| 200 | 0.77 | 0.49 | 0.34 | 0.27 |

Consequences:

- **At `S_am >= 1` the fluid is supersaturated with every phase**, by a factor 1.3 (opal-CT) to 6 to 11 (quartz) at 25 to 100 °C. Solubility alone gives no window above `S_am = 1` in which opal-CT is favoured over opal-A.
- **The only window where opal-CT is supersaturated and opal-A is not is `0.66 to 0.78 <= S_am < 1`**, nearly independent of temperature. A constant 0.72 is within 10 % from 25 to 250 °C (INFERRED).
- **Ostwald step rule, field evidence.** In Guaymas Basin pore waters at 72 to 112 °C "the solution is near saturation with respect to opal-A. However, while opal-CT is above saturation, this phase does not precipitate. [...] It is only when the porewater silica concentrations are below saturation for opal-A (opal-CT) that the more stable opal-CT (quartz) phase begins to precipitate" [Aiello2024, full text read, p.80]. MEASURED pore water, saturation indices MODELLED with Gunnarsson and Arnórsson 2000. Strong as a tendency.
- **The opal-CT solubility itself is contested.** Fournier's curve gives 113 mg/kg at 45 °C; Williams and Crerar 1985, as quoted by Behl and Kassa 2026 (partial read), give about 45 mg/kg, which is the α-cristobalite curve. Williams, Parks and Crerar 1985 (now read in full) give 6 to 10 ppm for quartz, 20 to 30 ppm for cristobalite and 60 to 130 ppm for amorphous silica at 25 °C (p.303), and show that each phase's solubility rises with specific surface area (Freundlich-Ostwald, eq. 7, Figs 3 and 4, p.304). In their scheme fresh opal-CT nuclei of about 260 m²/g or more are about as soluble as aged opal-A (point 3 of Fig. 4, p.305), so opal-CT can only start where the fluid sits near opal-A saturation, and it then ripens down toward the cristobalite curve. So the opal-CT "window" is not a band with a fixed lower edge: its edge runs from about 0.23 of amorphous solubility (α-cristobalite at 25 °C, Fournier) to about 0.66 (Fournier's opal-CT) to nearly 1 (fresh nuclei), depending on ordering and size (INFERRED). The authors add that temperature is "not a necessary parameter" of the sequence; it sets the rate (pp.308-309). Kastner and Gieskes 1983 (abstract only) call Fournier's curve the solubility of "a considerably disordered opal-CT".
- **pH, salt, pressure do not change the ladder.** They act on the aqueous species, so they scale all phases by the same factor (MODELLED from PHREEQC constants; INFERRED for salt from the Azaroual 1997 abstract). Under 15 % between pH 6 and 8; at pH 9 a factor 1.15 at 25 °C and 1.8 to 2.4 above 100 °C. 5 wt% NaCl lowers solubility by 6.5 to 15 %. Pressure about +7 % per 100 bar [Willey1974, abstract]. A pH drop from 9 to 7 at 100 °C raises `S_am` by 1.8 at constant total silica, so a pH drop is a deposition trigger in its own right.
- **Particle size** matters only below about 5 nm radius (Ostwald-Freundlich with γ = 46 mJ/m², INFERRED): ×1.7 at 2 nm, ×1.2 at 5 nm. Opal-A spheres of 125 to 300 nm (Rondeau 2004) have bulk solubility.

Cooling paths (INFERRED): a fluid saturated with chalcedony at 150, 200 or 250 °C, cooled without deposition, reaches `S_am = 1` at 49, 90 or 132 °C, after crossing the opal-CT window during the 20 to 30 °C of cooling before that. At 25 °C it has `S_am` 1.5, 2.8 or 4.5. A fluid saturated with amorphous silica at 150 °C has `S_am` 5.3 at 25 °C. Cooling is the main way a geode fluid gets far above `S_am = 1`.

### 1.2 Nucleation: the measured supersaturation threshold for a sol

Growth on an existing surface needs only `S > 1` for the phase that grows. Forming new particles in the bulk fluid needs a much larger supersaturation, and for amorphous silica that threshold is measured.

- Weres, Yee and Tsao 1980 (LBL-7033, the report behind the 1981 J. Colloid Interface Sci. paper; full text read, Table 3.1 checked on the page image) describe a sharp "threshold S": below it homogeneous nucleation is effectively absent, above it fast; "under typical homogeneous nucleation conditions (S between 2 and 5) a change in the value of S by one usually changes the rate of nucleation by several orders of magnitude" (p.45). Their runs, clean lab solutions at pH about 7 (Table 3.1, p.112), MEASURED:

  | T (°C) | lowest S still homogeneous (pH) | highest S still heterogeneous (pH) |
  |---|---|---|
  | 50 | 3.30 (7.21) | 2.75 (7.19) |
  | 75 | 2.65 (7.00) | 1.90 (6.71) |
  | 100 | 2.32 (6.89) | 2.04 (7.02) |

- Induction time goes as `(ln S)^-12` at 95 °C (Makrides et al. 1978, secondary via Weres p.48): from S = 3 to S = 2 it is about 250 times longer (INFERRED). A sharp threshold is therefore a fair model. One pH unit up shortens it about 10 times (same source).
- Older thresholds (secondary via Weres pp.46-47): nothing observed below S = 2.1 at 95 °C (Makrides) or S = 3.3 at 30 °C (Baumann 1959). Cooling-tower water: no visible precipitate below S = 1.5, precipitation above S = 2.5 at 32 to 38 °C (Midkiff and Foyt). Field evidence is mixed.
- Tobler and Benning 2013 (accepted manuscript read, 30 °C, pH 7): 960 ppm nucleated "instantaneously", 640 ppm after an induction of 40 to 60 min (pp.11-15). With amorphous solubility of about 128 mg/kg at 30 °C these are S of about 7.5 and 5.0 (INFERRED). Ionic strength 0.03 to 0.06 had "little to no effect" (p.11).
- Silica-water interfacial energy: about 45 to 46 mJ/m² by three independent routes (induction times, particle-size solubility, sol data; secondary via Weres p.48); Weres' fit `γ = 63.68 - [0.049 + 0.2174 I(pH)] T` erg/cm² (eq. A3.1.5, p.138, MODELLED), where the ionized-site term lowers γ to about 41 at pH 7.

**Derived threshold (INFERRED, reproduced here with a script).** The classical nucleation barrier `ΔF*/kT = 16π γ³ / (3 ρ² (kT)³ (ln S)²)` (Weres eq. 2.17.1, p.44; ρ = 2.21322e22 SiO2 units per cm³) is 16.8, 21.9 and 23.1 kT for the three homogeneous runs and 23.9, 28.8 and 60.5 kT for the three heterogeneous runs (50, 75 and 100 °C, with the fitted γ below). Setting the crossover at 23.5 kT, between 23.1 and 23.9, gives

```
S_crit(T, pH) = exp( sqrt( 16 π γ³ / (3 ρ² (k T)³ · 23.5) ) )
γ(T, pH) = 63.68 - 0.049 T - 0.017 · 10^(0.84 (pH - 7)) · T     [erg/cm², T in K, pH clamped to 5.5 .. 7.3]
```

The ionization term is a fit to the γ values of Table 3.1 (valid for pH 5.7 to 7.3 only). The formula separates every Table 3.1 run correctly, but only just: the gap between the hardest homogeneous and the easiest heterogeneous run is 0.8 kT. An earlier version of this page used 25 kT and claimed the same, which misclassified the 50 °C heterogeneous run (S 2.75; found while building issue 52). Tobler 2013 at 30 °C (S_crit 3.6; S = 5 nucleated after an hour, S = 7.5 at once) is consistent.

| T (°C) | S_crit, pH 7 | S_crit, pH 6 | strength |
|---|---|---|---|
| 20 | 4.0 | 4.9 | weak below 50 °C (Tobler, Baumann consistent) |
| 50 | 3.05 | 3.7 | strong |
| 75 | 2.55 | 3.05 | strong |
| 100 | 2.2 | 2.65 | strong |
| 150 | 1.8 | 2.1 | weak (extrapolation) |
| 200 | 1.55 | 1.75 | weak (extrapolation) |

Range for barriers of 22 to 30 kT: about ±10 %. Above pH 7.3 the threshold keeps falling, but the data do not say how fast.

What this means: there are three regimes, not two.

1. `S_am < 1`: only crystalline silica can grow, on existing surfaces (chalcedony, quartz). Chalcedony grows from solution below amorphous saturation in nature (Guanajuato veins: amorphous silica during intense boiling, chalcedony as boiling wanes, quartz when it ends; Moncada and Bodnar 2012, full text read, p.306).
2. `1 < S_am < S_crit`: growth on the walls only (monomer attachment, heterogeneous nucleation), first order near `S_am` 1 to 1.3 and non-linear above [Carroll1998, full, pp.1386-1389; rates in section 7]. No sol forms in the bulk.
3. `S_am > S_crit`: a burst of colloids in the bulk fluid. The monomer drops back toward `S_am = 1` within hours (Tobler 2013 pp.11-12), so nucleation is an event at the moment `S_am` first crosses `S_crit`, for example on cooling, and the silica goes into a colloid pool.

Two independent lines support this split (follow-up reading):

- **Sinter, field textures** (Herdianita et al. 2000, full, p.61): "If oversaturation of silica in solution remains relatively low, then polymerisation does not occur (i.e. no spherical opal-A aggregates form) and silica can precipitate directly onto pre-existing solid surfaces to produce a dense, vitreous silica deposit". Higher oversaturation gives the colloidal opal-A spheres, 1 to 8 µm across (p.48). That is regimes 2 and 3 seen in one deposit. MEASURED (textures), the oversaturation itself not measured.
- **Chalcedony, structural model** (Heaney 1993, full, pp.66, 71-72): very dilute, monomeric fluid gives prismatic quartz; a partly polymerised fluid gives chalcedony by spiral growth from short linear chains; a heavily polymerised (colloidal) fluid gives ring structures and so cristobalite and tridymite "even when quartz is the thermodynamically stable phase". He reads the abrupt chalcedony to drusy quartz change in agates as the fluid falling below the concentration that sustains polymers. MODELLED, qualitative, no numbers. Note that Heaney names cristobalite and tridymite, not opal-A, as the product of the most polymerised fluid; his example is pelagic ooze, where opal-CT forms from opal-A (section 1.4). So it supports "the least ordered phase at the highest supersaturation" but does not settle whether that phase is opal-A or opal-CT at deposition.

Rimstidt and Barnes 1980 (abstract only) give one precipitation rate constant for all silica phases. So the growth constant does not pick the phase. Nucleation and the surface that is already there pick it.

### 1.3 The natural record: temperature does not separate opal-A from opal-CT

| Locality | Phase | T (°C), method, status | Source (access) |
|---|---|---|---|
| Hveravellir and Reykholt, Iceland: hot-spring sinter and geyserite, 77 samples | opal-A in all | water 14 to 101 at the sampling point, pH 8.0 to 8.5; MEASURED | Pineau et al. 2023, pp.950, 955 (full) |
| Opal Mound, Roosevelt Hot Springs, Utah: sinter | deposited as opal-A, now opal-A to quartz | deposited below 100; quartz in at most 1900 yr (14C); MEASURED | Lynne et al. 2004, pp.1, 5 (full) |
| Guanajuato, Mexico: epithermal veins | colloform bands deposited as amorphous silica, now chalcedony and quartz | fluid inclusions 184 to 300 in quartz and calcite, MEASURED; phase at deposition inferred from texture by the authors | Moncada and Bodnar 2012, pp.300, 306 (full) |
| Wegel Tena (Wollo), Ethiopia: weathered ignimbrite, a soil | opal-CT (phase from Rondeau 2010; Chauviré 2019 does not restate it) | 18 to 21, the third of three isotope hypotheses; MODELLED, see note below the table | Chauviré et al. 2019, p.135 (full); pedogenic setting in Rondeau et al. 2010, pp.91, 103-104 (full) |
| Taupo Volcanic Zone, New Zealand, plus three North American sites: 29 sinters, modern to Miocene | opal-A when deposited; opal-CT and opal-C after 10 to 20 kyr; quartz from about 20 kyr on, all quartz after 50 kyr; opal-A to opal-C in under 50 yr where calcite, sulfur, alunite or plant matter is present | surface ageing, temperature not measured; ages from 14C, pollen and living memory; MEASURED | Herdianita et al. 2000, pp.48, 60 (full) |
| Querétaro, Mexico: rhyolite | fire opal (CT/C) | about 160; fluid inclusions in one sample that homogenised as it decrepitated; inclusions hold silica gel; MEASURED (weak) | Spencer et al. 1992, pp.31, 33-34 (full) |
| Lake Tecopa, California: vesicles in volcanic ash | opal-AG, not converted in up to 2.1 Myr | 2 to 30, isotopes, MODELLED | Martin and Gaillou 2018, preprint pp.1, 12-13 (full) |
| Dubník (Slovakia), Australia | opal-AG | below 45 (maximum), isotopes, MODELLED | Rondeau 2004 (see `formation.md`) |
| Sidi Rahal, Morocco: agate in basalt | opal-CT wall rim, survives about 200 Myr | not determined | Dumańska-Słowik et al. 2013, p.148 (abstract and introduction) |
| El Picado, Cuba: agate in tuff | opal-CT survives 55 Myr | fluid inclusions 130 to 145, MEASURED | Götze et al. 2021 (WebFetch summary, section level only) |

Note on Wegel Tena (Chauviré 2019, full, p.135). The opal δ18O fits three cases: water evaporated to +5.2 to +19.3 ‰ at 100 to 200 °C (heating by an overlying hot ignimbrite), modern meteoric water at more than 46 °C, or Oligocene meteoric water of -11.2 to -6.5 ‰ at 18 to 21 °C. The authors reject the hot case on petrography (glass shards and clinopyroxene in the host survive, and δ18O is uniform over the area), not on the isotopes. So the 18 to 21 °C value is the most plausible of three, and the evidence for "opal-CT at ambient temperature" is moderate, not strong. The hot case would also fit the ageing argument of section 1.4 (decades at several hundred °C would make opal-CT from opal-A).

Review statements: opal-A forms "from room temperature up to 100 °C and probably more for opal-AN", opal-CT "ambient up to 160 °C" [Chauviré2023, full, pp.2-3]; the two ranges overlap from ambient to 100 °C. Martin and Gaillou 2018 (pp.1, 13) state the temperature rule (opal-AG at 45 °C or less, opal-CT at 160 °C or more), but their data contain nothing between 45 and 160 °C and predate the Ethiopian isotope result. Opal-A in agate is rare and "mainly restricted to recent siliceous sinters, where it relatively rapidly converts to opal-CT" [Gotze2020, full, p.9].

Verdict: **"opal type by temperature" fails as a deposition rule** (strong). The controls that the record supports are:

1. **Supersaturation picks opal-A** (strong): every rapid deposit from a strongly supersaturated fluid (geyser cooling, flash boiling, quenching on a cold wall) is amorphous, whatever the temperature.
2. **Ageing makes opal-CT, then chalcedony or quartz** (strong): section 1.4. The "hot means opal-CT" pattern is what ageing predicts, because hot opal ages fast.
3. **Cations favour opal-CT** (strong for Mg plus alkalinity): Mg hydroxide nuclei and alkalinity switch it on (Kastner et al. 1977, full, pp.1053-1055); early opal-CT in Cuban agate carries up to 0.55 wt% Al against 8 to 13 ppm in the quartz of the same sample (Götze 2020, full, p.35); opal-A persists in acid, cation-poor settings (Australia, Tecopa). Williams and Crerar 1985 (companion paper, abstract only): cations flocculate open polymers into opal-CT. No natural dataset varies cations at constant temperature and time, so the size of the effect is not known.
4. **Host type is not the control** (strong): volcanic hosts give opal-AG (Tecopa, Slovakia) and opal-AN (hyalite); a volcanic soil gives opal-CT at ambient temperature.

### 1.4 Ageing kinetics: opal-A to opal-CT to quartz

Three steps have measured or field-fitted Arrhenius parameters, `k = A exp(-Ea / RT)`:

| Step | A (1/yr) | Ea | Rate law | Basis | Status | Source (access) |
|---|---|---|---|---|---|---|
| opal-A to opal-CT | 2.37e4 | 66.9 kJ/mol | first order | natural deep-sea sediments | MODELLED | Mizutani 1970, as used by Aiello et al. 2024, Table 4 note, p.79 (secondary; Aiello full) |
| opal-A to opal-CT, slow fit | 8421 | 70.0 kJ/mol | first order | 10 sites with fast burial, R² 0.93 | MODELLED | Aiello et al. 2024, p.79, Table 4 (full) |
| opal-CT ordering, d(101) 4.12 to 4.05 Å | 2.62e7 | 83.7 kJ/mol (20.0 kcal) | `dS/dt = -kS`, S = d(101) - 4.040 Å | Ea from lab (19 to 23 kcal/mol, MEASURED, Kano and Taguchi 1982 p.38, full), A fitted to a borehole | MODELLED | Kano 1983 via Duffy 1993, Table I p.11 (secondary; Duffy full) |
| opal-CT to quartz | 1.11e9 | 97.1 kJ/mol (23.2 kcal) | zero order | lab 300 to 500 °C, extrapolated | MEASURED k at 300 to 500 °C | Ernst and Calvert 1969, pp.114, 126 (full, scan); A from Duffy 1993 p.11 |

Lab runs in KOH (pH 12.6, Mizutani 1966) are about 1e4 to 1e5 times faster than natural rates and should not be used (INFERRED from the ratio at 100 °C). In natural sequences quartz starts only after opal-CT is nearly ordered (d(101) about 4.05 Å; Duffy 1993 p.17; Kano and Taguchi 1982 p.33).

Times at temperature (INFERRED; t90 for first order, completion for zero order; the numbers reproduce Ernst and Calvert's Table 4 and Duffy's Tables II and III):

| T (°C) | opal-A to CT, Mizutani | opal-A to CT, Aiello | opal-CT ordering | opal-CT to quartz |
|---|---|---|---|---|
| 25 | 5e7 yr | 5e8 yr | 4e7 yr | 9e7 yr |
| 50 | 6e6 yr | 6e7 yr | 3e6 yr | 4e6 yr |
| 75 | 1.1e6 yr | 9e6 yr | 3e5 yr | 3e5 yr |
| 100 | 2.3e5 yr | 1.7e6 yr | 4e4 yr | 3.5e4 yr |
| 150 | 1.8e4 yr | 1.2e5 yr | 1.7e3 yr | 870 yr |
| 200 | 2.4e3 yr | 1.5e4 yr | 140 yr | 47 yr |

Field checks: Murata et al. 1977 (secondary via Duffy p.16) estimate 240 to 480 kyr for the opal-CT to quartz zone at Chico Martinez Creek; the Ernst and Calvert equation gives 73 to 80 °C, against an isotope temperature of 79 °C. Guaymas Basin opal-A survives to 74 to 79 °C and converts in 0.24 to 0.38 Myr (MEASURED, Aiello Table 4).

Other controls on the rates:

- **Water**: needed. No reaction in leaked, dry capsules (Ernst and Calvert, via Duffy p.6). Strong.
- **pH and OH⁻**: speed every step (strong); acid steam condensate also speeds sinter maturation through dissolution [Lynne2007, full, p.636].
- **Mg and alkalinity** switch opal-A to opal-CT on (Kastner et al. 1977, now full; strong for the direction, see section 7 for the numbers). At 150 °C and pH 8, radiolarians in 0.03 M MgCl2 plus 0.03 M NaHCO3 grew embryonic opal-CT lepispheres in 1 day and well-developed ones in 1 month; in plain seawater, in Mg-free artificial seawater and in NaHCO3 without Mg nothing formed in up to 6 months (Tables 2 and 3, pp.1044-1045; text pp.1052-1053). The nuclei are a Mg-OH compound that forms in a day (p.1054). Carbonate works only as an alkalinity source; borate alkalinity does the same (p.1053). Al, Fe and Mn hydroxides act the same way in preliminary runs (p.1055). Ionic strength from 0.12 to 1.0 has little effect (p.1053). **Clay** slows opal-A to opal-CT and speeds opal-CT to quartz (Behl 1999, Cady et al. 1996 p.1381; Kastner 1977, montmorillonite takes up the Mg and no opal-CT forms, p.1054; Williams et al. 1985, adsorption on clay, pp.307-308; strong). Removing cations shifts the transition by only 2 to 5 °C in Guaymas pore waters (Aiello p.80).
- **Silica saturation of the fluid**: water near opal-A saturation keeps opal-A metastable and slows conversion (Aiello p.80). In a sealed geode the fluid sits near saturation, so burial kinetics, not sinter kinetics, should apply.
- **Sinters are about 1000 times faster than burial kinetics** at the same temperature: opal-A to quartz in 456 yr (Sinter Island) to about 50 kyr (Taupo), MEASURED [Lynne2007, pp.613, 636-638]. Open, flushed, porous and often acid settings. Contested which factor dominates. Herdianita et al. 2000 (full, pp.48, 60) give the same order for 29 sinters: opal-A changes little for 10 kyr, becomes opal-CT and opal-C over the next 10 kyr, starts to turn into quartz after about 20 kyr and is all quartz after 50 kyr. Calcite, sulfur, alunite or plant matter in the sinter cut opal-A to opal-C to under 50 yr, "without opal-CT necessarily appearing as an intermediate phase"; fumarole heating converts 3500 yr old opal-A to opal-CT (p.60). At surface temperature the burial rates of the table above predict 5e7 yr or more for the first step alone, so the sinter rate is at least 1000 times faster (INFERRED). For the sim this keeps the earlier conclusion: a sealed geode is closer to burial than to an open sinter, and impurities are the strongest accelerator, which is what the cation multiplier stands for.

**Two tensions, both flagged:**

1. Above about 90 °C these parameters make opal-CT to quartz faster than opal-A to opal-CT (97 against 67 kJ/mol), so opal-CT is a short-lived transient. That comes from combining a sediment fit with a 300 to 500 °C lab extrapolation. Weak.
2. Opal-CT preserved for 55 to 200 Myr in agates (El Picado at 130 to 145 °C fluid inclusions, Sidi Rahal) and moganite preserved for up to about 400 Myr (Moxon and Rios 2004, full, p.269) mean that ageing in a sealed agate after the fluid leaves is far slower than the Ernst and Calvert extrapolation predicts at 25 °C (9e7 yr to quartz). Either the post-formation temperature was very low, or the cavity was dry, or the extrapolation is wrong at low temperature. For a sim run (1e3 to 1e6 yr at the formation temperature) this matters less than for "what does the geode look like 100 Myr later". Contested. Moxon 2002 (full) adds the measured shape of that slow ageing in wall-lining agate: mean crystallite size `= 106 log(host age, Ma) + 211` Å (r = 0.795, 11 regions, 38 to 1100 Ma), about 4.5 Å per 10 Ma over the first 400 Ma, then a plateau near 510 Å (pp.1111-1112, 1115, 1117). The chalcedony coarsens but stays chalcedony for at least 1100 Myr (section 8).

### 1.5 Direct opal-CT deposition

Moderate evidence that it happens: opal-CT and opal-C without an opal-A precursor in volcanic deposits (Graetsch et al. 1994, secondary) and in Cretaceous opoka (Jurkowska et al. 2026, snippet only); homogeneous precipitation of opal-C in Monterey chert [Cady1996, full, p.1394]. The mechanism is consistent: a fluid below opal-A saturation but above opal-CT saturation, plus nuclei (Mg hydroxide, carbonate). Evidence on the conditions, now moderate: in Kastner et al. 1977 opal-CT nucleated on Mg-OH nuclei while dissolved silica stayed below opal-A saturation, and the authors conclude that in calcareous sediments "embryonic opal-CT lepispheres could nucleate from solutions with silica concentrations in equilibrium with low-cristobalite" (p.1055). Without Mg-OH nuclei opal-CT did not form even at opal-A saturation in 6 months (p.1055). Oehler 1973 (secondary via Oehler 1976 p.1144) made opal-CT lepispheres from silica gel at 150 °C, 2 kb in 670 h. So direct opal-CT needs the nuclei; the window alone is not enough (Williams 1985 above). Oehler 1976 (now full) shows the opposite path for gel: silica gel at 100 to 300 °C, 3 kbar, crystallised straight to chalcedonic spherulites with no opal-CT (p.1144); see section 7.

## 2. Flat (gravity) bands against wall-lining bands

### 2.1 What the agate literature measures

- **Flat bands are settled particles.** A Uruguay band consists "of only euhedral quartz grains of 0.5 to 4 µm across, or only spherulites with diameter of up to 100 µm or both" (abstract, p.53; spherulites up to 200 µm, p.73); grain size grades from coarse at the base to fine at the top of a band, "in opposite to the size variations observed in agate banding" (p.71); spherulite rims are length-slow, wall-band fibres length-fast (pp.53, 71) [LuSunagawa1994, full text, scan]. MEASURED. Their model: particles of about 10 nm are drawn to the growing wall while small; past "a critical size" (no number) they stay suspended and later settle (p.53, MODELLED, qualitative).
- **Bands are level with the palaeo-horizontal**: Walger 1954 used Uruguay agates as fossil spirit levels (abstract only); Götze 2020 p.10; Petránek 2004 p.196. Strong.
- **Measured differences in the same agates:**
  - sub-particles 0.2 to 2.5 µm in horizontal bands against 0.07 to 0.7 µm in wall-lining agate (Holzhey 1999, secondary via Götze 2020 pp.10-11);
  - water 0.56 to 0.92 wt% in horizontal layers against 0.65 to 1.42 wt% in wall-lining chalcedony (Graetsch et al. 1985, secondary via Götze 2020 p.22);
  - Moxon et al. 2013 (full), seven Brazilian slabs with both band types: horizontal bands have mean Al 150 to 590 ppm against 28 to 213 ppm in the wall-lining bands of the same agate (Table 3, p.233); moganite 5 to 9 % against 11 to 14 %; α-quartz crystallite size C(101) 62 to 77 nm against 53 to 57 nm; defect-site water 0.78 to 0.87 % against 0.81 to 1.14 % (Table 2, pp.231-232). MEASURED. One old agate (LS-1, 1100 Ma host) shows no difference (both bands matured). Cristobalite in six samples leads the authors to an amorphous silica, opal-CT, opal-C, chalcedony pathway for both band types (abstract; p.245).
  - Temperatures of both band types, one paper: in Lower Permian rhyolite lithophysae of the Thuringian Forest, oxygen isotopes give 124 °C for a wall-layered agate and 68 and 128 °C for two horizontally layered agates, from different localities (Holzhey 2001, full, Table 9 p.176; T max with an assumed water of +3 ‰, p.181; MODELLED). The author puts all agate formation at 70 to 130 °C, below the 200 °C at which agate microstructure is destroyed (p.181, citing Graetsch 1985). So within one district the two band types do not differ in temperature.
  - Heaney 1993 (full, p.72): onyx bands are equigranular microquartz with opal, not radially fibrous chalcedony, and he reads them as deposits of "quiescent and highly concentrated" fluids. He explains onyx bands that cut wall-lining bands as partial dissolution by a second fluid, against Landmesser's reading of the same textures as simultaneous growth. MODELLED, qualitative.
- **What switches between them.** Petránek 2004 (full, pp.195, 200, 202-203): gravitational bands are "deposition of coagulated silicic acid by the force of gravity", adhesional bands "adhesion of silica to the walls"; coagulation from particle growth, long standing, cooling, falling pH and electrolytes, with divalent and trivalent cations (Mg, Ca, Fe, Al) the effective coagulants (citing Krauskopf 1967). He links high silica supply (early weathering of glass, olivine, Ca-plagioclase in thick flood basalts, humid climate) to gravitational bands and lower supply to adhesional bands; arid-climate volcanics (Permian Bohemia and Saar-Nahe, Triassic Morocco) have few or none. INFERRED by the author from occurrence statistics, weak to moderate. Götze 2020 p.10: "The formation of sol particles requires a high silica concentration".
- **The order is not universal (contested).** Brazilian agates: thin wall rind (1 to 3 mm), then horizontal layers (30 to 70 % of the agate in nine slabs), then wall-lining bands, often macroquartz last (Moxon and Palyanova 2020, full, pp.15-16). Lu and Sunagawa 1994: wall bands, coarse quartz, then Uruguay bands, "never reversed" (pp.54, 73). Petránek shows alternations (Fig. 3, p.197). Thuringian rhyolite spherulites (thunderegg-type cavities): a green phyllosilicate skin, then wall-layered agate, then horizontally layered agate, then macroquartz (Holzhey 2001, Fig. 17 p.170, one polished section); an internal breccia of rhyolite clasts in quartz and illite lies at the cavity "bottom" under wall-layered agate (Fig. 18 p.170), and phyllosilicates occur inside the horizontally layered agate (Fig. 23 p.173). MEASURED (textures), single sections.
- **Older, minority views**: horizontal layers from a partly filled chamber (Pilipenko 1934) or from molecular solutions (Kuzmin 1947), both secondary via Moxon and Palyanova 2020 pp.4-5 and contradicted by the particle textures. Kigai 2019 (full) puts onyx banding in amygdules still inside moving, partly liquid lava (pp.870-871, 880). His evidence is textural: onyx bands at different angles in one amygdule, read as the amygdule tilting while it rose in the flow (Fig. 5, about 50 to 60° of tilt), and channels read as extrusion paths, not feeders (p.872). His only temperatures are fluid inclusions of 320 to 470 °C in late geode quartz from the Urals and Kazakhstan (Yusupov 1982, secondary, p.871). This high-temperature view is contested by the isotope temperatures (39 to 130 °C: Holzhey 2001 above; Fallick et al. 1985 and Harris 1989 as reanalysed by Saunders 1990, all secondary via Heaney 1993 p.67). Kigai also reports that agates in limestone and the Paraná amethyst geodes (fluid inclusions below 80 to 90 °C, Gilg et al. 2014, secondary, p.878) have wall lining only and no onyx bands (pp.878-879). He explains that by the absence of pressure swings; the proposal in section 4.2 explains it by the absence of a sol (`S_am < S_crit`) or of flocculation. Both readings agree that low-temperature, slowly fed cavities should lack flat bands.
- **A cation dose that did not flocculate**: Fe³⁺ and Mg²⁺ at 10 to 40 ppm added to sols of 1600 to 6800 ppm had no visible effect after 16 months; a 1:96 Fe³⁺ to colloidal SiO2 ratio removed 90 % of the silica (Moxon and Palyanova 2020 p.11, MEASURED). This sits close to the lab critical salt concentrations below and partly contradicts them (contested). The pH dependence in Iler 1979 (section 9) would remove the conflict if those sols were not strongly alkaline (INFERRED; their pH was not checked).

No paper read gives a silica concentration, supersaturation, flow rate, pH or cavity size at which flat bands form.

### 2.2 Colloid physics

All settling numbers are INFERRED with standard formulas (Stokes velocity, Einstein diffusion, gravitational length `l_g = kT / (Δm g)`), with water viscosity from IAPWS R12-08 (full text read; 0.890 mPa·s at 25 °C, 0.282 at 100 °C, 0.183 at 150 °C) and particle density 2000 kg/m³.

| diameter | settle 1 cm, 25 °C | settle 10 cm, 25 °C | gravitational length |
|---|---|---|---|
| 8 nm (primary particle) | 8 yr | 81 yr | 1.6 m |
| 0.07 µm | 38 d | 1.1 yr | 2.3 mm |
| 0.2 µm | 4.7 d | 47 d | 0.10 mm |
| 1 µm | 4.5 h | 1.9 d | 0.8 µm |
| 2.5 µm | 43 min | 7.2 h | 51 nm |

At 150 °C all settling is 5.2 times faster.

- **Settling is not the bottleneck** (strong): on geological time any particle above a few tens of nm reaches the floor of a cm-size cavity. Settling beats diffusion to the side walls above about 40 to 90 nm diameter for 1 to 10 cm cavities. The size at which gravity energy over one radius equals kT is about 1.1 µm, which falls between the wall-lining (0.07 to 0.7 µm) and horizontal-band (0.2 to 2.5 µm) particle ranges. That match is suggestive only (secondary size data).
- **The bottleneck is whether particles exist and stay free.** Primary particles are a few nm (critical nucleus 1.4 to 2 nm, final about 8 nm; Tobler et al. 2009, abstract only). µm particles are aggregates or ripened particles, so they need **flocculation**.
- **Flocculation, measured** (Metin et al. 2010, full, pp.627-630; 25 nm silica, 0.5 to 2 wt%): critical salt concentration NaCl about 1 wt% (0.17 M), MgCl2 about 1.3 mM, CaCl2 about 2.3 mM; divalent cations about 100 times more effective; independent of silica concentration; lower at 70 °C than at 25 °C. Above it the sol turned turbid and **separated as a sediment** within days to 41 days; it did not gel. pH 2.5 to 10 alone did nothing without salt. Gel time is shortest near pH 5 to 6 without salt (Iler 1979 p.177, p.366; also as reproduced by Siahpoosh 2011, PDF pp.52-53). Strong for the lab chemistry, untested for natural fluids.
- **Flocculation, measured, from Iler 1979 (full, chapters 3 and 4; section 9).** Ca²⁺ critical coagulation concentration falls steeply with pH and with particle size: about 100 mM (5 nm), 35 mM (13 nm), 25 mM (24 nm) and 7 mM (extrapolated to large particles) at pH 8, and about 1 to 2 mM for all sizes at pH 9.5 (Fig. 4.17b, p.384; values read from the figure). Na⁺ at pH about 9 aggregates 5 to 25 nm sols within hours above `N = 0.26 - 0.005·C - 0.0012·(T - 40)` normal, with C in g SiO2 per 100 ml and T in °C (p.378): about 0.28 N at 25 °C and 0.13 N at 150 °C for a dilute sol. With salt above about 0.2 to 0.3 N the pH of fastest aggregation moves from 5 to 6 up to 7 and higher (pp.176-177, 268). Metin's 2.3 mM CaCl2 for 25 nm particles matches Iler's curve at about pH 9 (INFERRED; Metin's pH for the salt runs was not checked).
- **Gel or sediment** (INFERRED, fractal-floc scaling; the same physics as the critical volume fraction of Allain et al. 1995, abstract only): flocs sediment below a critical silica fraction of about 0.05 to 2 wt% (for 4 to 10 nm primaries) and percolate into a gel above it. Measured cross-checks: the minimum gel concentration is about 3 wt% SiO2 with 0.3 M NaCl (Siahpoosh 2011, PDF p.5, p.68), and salted 0.5 to 2 wt% sols sediment (Metin 2010). Iler 1979: a sol of particles under 3 nm gels at 1 wt% or less, because the minimum gelling concentration varies inversely with particle size (pp.220, 225); very dilute sols at low pH give only a viscous suspension (p.220); a 14 nm sol with 0.1 N NaCl at 25 °C gels in about 50 to 100 h at 10 wt% and 2 to 7 h at 40 wt% (Fig. 4.14, p.368); the gelling rate scales with silica surface per volume, that is concentration divided by particle diameter (p.367). The difference between the two outcomes is physical: gel regions keep the density and refractive index of the sol and do not settle even in a centrifuge, while a coagulum is denser and settles (pp.176, 231, 233, 364-365). "The differences will be noted mainly in dilute sols containing only a few percent of silica" (p.365).
- **Silica available for colloids in the sim** is `c_col = (S_am - 1) · c_am(T)` (INFERRED): at `S_am` 2 it is 0.012 wt% at 25 °C and 0.06 wt% at 150 °C; at `S_am` 10 it is 0.1 and 0.6 wt%. So at realistic `S_am` a flocculated sol is below the gel limit and **sediments**. Gel in place needs several wt%, which a dilute geode fluid reaches only by concentration (evaporation, diffusion into a gel, repeated fills). This fits the Wang and Merino requirement of a gel of at least about 1 g SiO2/cm³ for wall banding (quoted in `formation.md`; not verified in the 1995 pages read by this research step).
- **Mass per episode** (INFERRED): one filling of a 5 cm cavity at `S_am = 2` and 25 °C leaves a floor layer of about 6 µm (porosity 0.5, a guess); at 150 °C about 30 µm; at `S_am = 10` 50 to 270 µm. A visible onyx band needs a high `S_am`, many fills, or both. The physics gives no sharp `S_am` threshold for visibility, only mass per episode.
- **Temperature**: gel time follows an Arrhenius law with an apparent Ea of 89 to 91 kJ/mol for 17 wt% sols [Hunt2013, full, PDF p.8], about 1e4 times faster at 150 °C than at 25 °C, while settling is only 5 times faster. In a concentrated sol, heat favours gel in place over settling. In a dilute sol it only changes the time scale. Iler 1979 gives lower values for sols of known particle size: 7.6 to 16.4 kcal/mol (32 to 69 kJ/mol) for a 14 nm sol at 20 to 30 wt%, 23 to 60 °C, depending on pH and concentration, and 4.7 to 10.6 kcal/mol for Na-driven aggregation at 25 to 55 °C (pp.368-369, 378). He warns that an activation energy of gelling is "meaningless" unless pH, silica and electrolyte are stated (p.369). Heating a sol to 80 to 100 °C before it gels grows the particles and can prevent gelling for good (p.176), which again favours sediment over gel in a hot, dilute fluid (INFERRED).

### 2.3 The 0.1 MPa osmotic-pressure criterion

`formation.md` quoted "when the cavity pressure falls below the maximum osmotic pressure of a silica sol (about 0.1 MPa), percolation stops and coagulation gives horizontal onyx bands" and credited Landmesser via a secondary source. The sentence is from **Kigai 2019** (Can. Mineral. 57, 867-883, now read in full). The derivation (p.873): in Duclaux's experiments (1929, *Les Colloïdes*, secondary) a sol in a collodion tube with pores of 1 to 10 nm lost its dispersion medium through the wall and coated the wall with gel when its pressure exceeded the outside pressure by the "maximum osmotic pressure of the sol", about 0.1 MPa for silica sol; below that, gel settled as horizontal layers at the bottom of the tube. Kigai transfers this to amygdules, whose wall pores he takes as below 100 nm (citing Ovchinnikov et al. 1955 for metamorphic rocks): cavity overpressure above about 0.1 MPa gives concentric lining, below it gives onyx bands. The overpressure is supplied, in his model, by new lava flows loading older ones (pp.872, 875). Status: the 0.1 MPa is MEASURED only in a 1929 lab system (secondary); its use for agates is INFERRED by the author, with no measured cavity pressure. Landmesser's model (1984, 1995; secondary only) is diffusion of monomeric silicic acid through a semipermeable gel membrane, with horizontal bands from aggregates that sink; no pressure number from Landmesser was found. Physically (INFERRED), 0.1 MPa of ideal osmotic pressure is 40 mmol/L of solute: 2.4 g/L of monomeric SiO2 (about 20 times amorphous saturation at 25 °C) or 20 mM NaCl. Sol particles themselves exert only Pa or less (8 nm particles at 10 g/L: 73 Pa). So, if the 0.1 MPa is a real osmotic pressure, it comes from salt and monomer across a membrane, not from the colloid itself. Kigai's mechanism also needs a cavity overpressure against the host pore fluid, which the sim does not track (`pressure-temperature.md` covers hydrostatic and lithostatic fluid pressure, not a difference across the cavity wall). Weak; not proposed as a gate. It is worth keeping as the one published mechanism that ties the band type to pressure rather than to particles.

## 3. Parameter table

| Parameter | Value or law | Status | Source (access) | Strength |
|---|---|---|---|---|
| amorphous silica solubility | `log C = 4.52 - 731/T` mg/kg | MODELLED | Fournier and Rowe 1977 (full, `pressure-temperature.md`) | strong |
| opal-CT solubility | `log C = 4.51 - 781/T` mg/kg; 0.66 to 0.78 of amorphous | MODELLED | Fournier 1977 (secondary) | contested (ordering) |
| chalcedony solubility | `log C = 4.69 - 1032/T` mg/kg | MODELLED | Fournier 1977 (secondary); `phreeqc.dat` (full) | strong |
| opal-CT window | below `S_am = 1`; lower edge 0.23 (α-cristobalite) to 0.66 to 0.78 (Fournier opal-CT) by ordering and size; fresh nuclei need about 1 | INFERRED | Fournier curves; Williams et al. 1985 pp.303-305 (full) | strong for the sign; the edge is not one number |
| sol (colloid) nucleation threshold | `S_crit(T, pH)`: 2.95 (50 °C), 2.5 (75 °C), 2.15 (100 °C) at pH 7 | MEASURED crossover, MODELLED interpolation | Weres et al. 1980, Table 3.1, eqs. 2.17.1, A3.1.5 (full) | strong 50 to 100 °C, pH 5.7 to 7.3; weak outside |
| nucleation barrier at crossover | 23.5 kT (22 to 30) | INFERRED | fitted to Weres Table 3.1 | moderate |
| silica-water interfacial energy | 45 to 46 mJ/m² (41 at pH 7, ionized) | MEASURED, MODELLED fit | Weres 1980 p.48, p.138 (full) | strong |
| induction time | `∝ (ln S)^-12` | MEASURED fit | Makrides 1978 via Weres p.48 (secondary) | moderate |
| wall growth, near saturation | `r = 10^-1.89 · exp(-61.1 kJ/mol / RT) · (S_am - 1)` mol m⁻² s⁻¹ (pH 7.2), lab, `S_am < 1.3` | MEASURED | Carroll et al. 1998 eq. 13 p.1389 (full) | moderate |
| wall growth, field | `r = 1e-10 · S_am^4.4` mol m⁻² s⁻¹, 58 to 100 °C, `S_am` 1.35 to 2.2; up to 400 times the lab law | MEASURED | Carroll et al. 1998 eq. 14, Table 4, pp.1387-1389 (full) | moderate |
| no growth without seed | none in 3 days after cooling 120 to 100 °C without amorphous seed | MEASURED | Carroll et al. 1998 p.1386 | moderate |
| opal-A to opal-CT rate | A 2.37e4 /yr, Ea 66.9 kJ/mol (slow: 8421 /yr, 70.0 kJ/mol) | MODELLED | Mizutani 1970 via Aiello 2024 p.79; Aiello 2024 (full) | moderate (factor 8 between fits) |
| opal-CT ordering rate | A 2.62e7 /yr, Ea 83.7 kJ/mol | MODELLED | Kano 1983 via Duffy 1993 p.11 (secondary) | moderate |
| opal-CT to quartz rate | A 1.11e9 /yr, Ea 97.1 kJ/mol, zero order; quartz only after d(101) <= 4.05 Å | MEASURED at 300 to 500 °C, extrapolated | Ernst and Calvert 1969 (full); Duffy 1993 (full) | moderate; weak below 100 °C |
| Mg-OH nucleation switch for opal-CT | with Mg and alkalinity (5.6 to 30 meq/l, pH 8): opal-CT in 1 day to 1 month at 150 °C; without either: none in 6 months; clay suppresses | MEASURED | Kastner et al. 1977 Tables 2 and 3, pp.1044-1055 (full) | strong for the switch; the size of the speed-up outside the lab is not known |
| Mg-dosed sol at room temperature | opal-CT development within 14 years (1600 ppm sol, Mg at 0.6 % of the colloidal silica) | MEASURED | Moxon 1996 via Moxon et al. 2013 p.237 (secondary) | weak (one sample) |
| gel to quartz (chalcedony), 3 kbar | 50 % quartz after about 5200 h at 100 °C, 170 h at 165 °C, 40 h at 200 °C; apparent Ea about 70 kJ/mol; pH probably rose to about 10 | MEASURED, Ea INFERRED | Oehler 1976 Table 1, Fig. 4, pp.1143-1145 (full) | moderate for the path, weak for the rates |
| horizontal against wall bands, Brazil | Al 150 to 590 against 28 to 213 ppm; moganite 5 to 9 against 11 to 14 %; crystallite 62 to 77 against 53 to 57 nm | MEASURED | Moxon et al. 2013 Tables 2, 3 (full) | strong |
| primary sol particle size | 1.4 to 2 nm nucleus, about 8 nm final | MEASURED | Tobler 2009 (abstract), Tobler 2013 (full) | strong |
| particle size, horizontal against wall bands | 0.2 to 2.5 µm against 0.07 to 0.7 µm | MEASURED | Holzhey 1999 via Götze 2020 pp.10-11 (secondary) | moderate |
| grain size in Uruguay bands | quartz 0.5 to 4 µm, spherulites to 100 to 200 µm, coarse at base | MEASURED | Lu and Sunagawa 1994, pp.53, 71, 73 (full) | strong |
| size where settling beats wall diffusion | 40 to 90 nm (1 to 10 cm cavity) | INFERRED | Stokes, Einstein | strong |
| size where gravity beats Brownian motion | about 1.1 µm | INFERRED | Stokes, Boltzmann | strong |
| critical salt concentration | NaCl 0.17 M; MgCl2 1.3 mM; CaCl2 2.3 mM | MEASURED (25 nm silica) | Metin et al. 2010 (full) | moderate (one system) |
| gel limit | gel above about 1 wt% (range 0.05 to 3); under 3 nm particles gel at 1 wt% or less; limit varies inversely with particle size | INFERRED, with measured 3 wt% minimum | Siahpoosh 2011 (full); Iler 1979 pp.220, 225 (full); scaling | moderate |
| Ca critical coagulation concentration | about 100 / 35 / 25 / 7 mM at pH 8 for 5 / 13 / 24 nm / large particles; about 1 to 2 mM at pH 9.5; log-linear in pH | MEASURED (read from figure) | Iler 1979 Fig. 4.17b p.384 (full) | strong for the direction, moderate for the values |
| Na limit for aggregation, pH 9 | `N = 0.26 - 0.005·C - 0.0012·(T - 40)` normal (C g/100 ml, T °C), 5 to 25 nm, a few hours | MEASURED (empirical) | Iler 1979 p.378 (full) | moderate; over geological time the limit is probably lower |
| gelling rate scaling | proportional to silica surface per volume (concentration / diameter); 14 nm, 0.1 N NaCl, 25 °C: gel in 50 to 100 h at 10 wt% | MEASURED | Iler 1979 p.367, Fig. 4.14 p.368 (full) | moderate |
| gel-time activation energy | 89 to 91 kJ/mol (apparent) | MEASURED | Hunt et al. 2013 (full) | moderate |
| water in band types | horizontal 0.56 to 0.92 wt%, wall 0.65 to 1.42 wt% | MEASURED | Graetsch 1985 via Götze 2020 p.22 (secondary) | moderate |
| temperature of band types | horizontal 68 and 128 °C, wall 124 °C (Thuringian lithophysae) | MODELLED (isotopes, assumed water) | Holzhey 2001 Table 9 p.176 (full) | weak (three samples) |
| post-formation ageing of wall-lining agate | crystallite size `106 log(age, Ma) + 211` Å, r = 0.795; about 360 Å at 38 Ma to about 510 Å, flat after about 400 Ma; density 2.576 to 2.621 g/cm³ (quartz 2.648 to 2.652) | MEASURED (host-rock ages taken as agate ages) | Moxon 2002 pp.1111-1113, 1115, 1117 (full) | moderate for the trend; weak for reading an age off one sample |
| sinter ageing at the surface | opal-A 10 kyr, opal-CT/C 10 to 20 kyr, quartz from 20 kyr, all quartz by 50 kyr; under 50 yr to opal-C with impurities | MEASURED | Herdianita et al. 2000 pp.48, 60 (full) | strong for sinter; not for sealed geodes |
| cavity overpressure switch | lining above, onyx below about 0.1 MPa | MEASURED in collodion tubes, INFERRED for agate | Duclaux 1929 via Kigai 2019 p.873 (secondary) | weak |

## 4. Proposal for the gates

**Status:** 4.1 is built (issue 59, `docs/sim-model.md` "Opal"), with the test on the supply instead of the reservoir's monomer; 4.2 is built (issues 52 and 79). The text below is the proposal as written. Each proposal states what it replaces, which inputs it needs, and what stays a proxy.

### 4.1 Opal: replace `opalThreshold` with nucleation plus ageing

**Recommended (two parts).**

1. **Deposition gate: opal (amorphous) where the bulk fluid makes a sol.** A silica layer cell deposits opal when `S_am > S_crit(T, pH)` (section 1.2), with `pH` a stage input (default 7) and the smooth weight `1 / (1 + (ln S_crit / ln S_am)^12)` if a hard switch is unwanted (the induction-time law). This replaces `opalThreshold` (a constant of at least 2) with a function of temperature and pH that is measured between 50 and 100 °C. Below `S_crit`, layers grow as chalcedony as now.
2. **Ageing: what the opal is called is set by its time at temperature.** Each opal cell keeps its `born` time. At the end of each stage (T is uniform over the grid, so this is a CPU sum over stages), integrate `∫ k1(T(t)) dt` from `born` to the end of the run with the opal-A to opal-CT rate of section 1.4. Fraction converted `1 - exp(-∫k1 dt)`; above 0.5 the cell renders as opal-CT, below as opal-A. The same integral with the ordering and opal-CT to quartz rates can turn old opal-CT into chalcedony. Defaults: Mizutani 1970 (fast) with Aiello 2024 as the "slow" option. An optional `postFormationAgeing` (years and temperature after the run) would let a preset show what 100 Myr of burial does, but given tension 2 in section 1.4 it should stay off by default.

Expose `A` and `Ea` of each step as tunables. Replace the earlier "cation multiplier, 0.1 to 10" with a stage flag `mgNuclei` (fluid carries Mg and alkalinity, pH about 8 or more, and no clay sink). Kastner 1977 shows this is an on-off control of opal-CT nucleation, not a modest factor. With the flag, opal-CT ageing runs with a large multiplier (default 1e3, range 1e2 to 1e5; a labelled proxy: the lab runs used clean, high-area biogenic opal); without it, the burial rates apply. A clay flag sets the multiplier below 1.

**Optional third part: direct opal-CT.** Deposit opal-CT directly only when `S_am` lies below 1 and above the opal-CT curve (default 0.72) and `mgNuclei` is set. Kastner 1977 now gives the experiment: opal-CT nucleated on Mg-OH nuclei from solution below opal-A saturation (p.1055). Without the flag no direct opal-CT (Williams 1985: fresh nuclei need near opal-A saturation). It is only needed if a preset wants opal-CT that never was opal-A.

**What this does to the presets (INFERRED, `S_am` from Fournier and Rowe 1977 and `S_crit` at pH 7).** The sim's own `S_am` uses the van't Hoff law in `chemistry.ts`, which overestimates amorphous solubility by 15 to 30 % at 75 to 150 °C (`pressure-temperature.md`), so the sim's `S_am` is lower than these:

| preset stage | T (°C) | SiO2 (ppm) | S_am | S_crit | sol forms? | t90, opal-A to CT (Mizutani; Aiello) |
|---|---|---|---|---|---|---|
| Moroccan opal-CT rim | 80 | 900 | 3.2 | 2.5 | yes | 7.8e5; 6.3e6 yr |
| Thunderegg opal rim | 118 | 1000 | 2.2 | 2.03 | yes, just | 8.5e4; 6.2e5 yr |
| Thunderegg opal at 170 °C (no source: Götze 2023 does not mention opal, its 134 to 186 °C are of the quartz, p.34) | 170 | 1000 | 1.35 | 1.66 | no, needs about 1240 ppm or more | 7.6e3; 4.9e4 yr |
| Thunderegg banded chalcedony | 152 | 1000 | 1.6 | 1.77 | no | |
| Paraná chalcedony | 30 | 230 | 1.8 | 3.6 | no | |

So: the Moroccan rim forms as opal and would need a long hot history or the `mgNuclei` flag to be opal-CT when the run ends (Dumańska-Słowik 2013 shows it is opal-CT today, after about 200 Myr). The thunderegg rim can move above 150 °C only if its silica is raised above the current 1000 ppm cap (a sim choice) and the above-100 °C extrapolation of `S_crit` is accepted. At 170 °C a sol-born opal would be opal-CT within about 1e4 to 5e4 yr, which matches the "hot opal is CT" observation without a temperature rule.

**Why not the candidate "opal type by temperature" from #59.** Section 1.3: it fails in both directions, and the data behind it are two isotope maxima and one fluid-inclusion sample. Ageing reproduces the same correlation (hot opal-A turns into CT in 1e3 to 1e5 yr, cool opal-A stays A for 1e7 yr or more) and also explains the exceptions.

### 4.2 Flat bands: replace `gravityThreshold` with particles, flocculation and the gel limit

**Recommended.** A silica layer stage gets floor weight (the existing `gravityLayering` multiplier, or the `levelBands` sink rule of issue 52) only when all three conditions hold:

1. **Particles exist in the bulk fluid:** `S_am > S_crit(T, pH)` (the same function as 4.1). Below it, silica only grows on the walls, so the bands are wall-parallel. This replaces `gravityThreshold` (1.5, which lies below `S_crit` at every temperature under about 200 °C).
2. **The sol is flocculated:** a new stage input `flocculation` F, 0 to 1. Physically it rises with divalent and trivalent cations (Ca, Mg, Fe, Al), with sodium salinity, with temperature, and for Ca with **rising** pH (Iler 1979 Fig. 4.17b: critical Ca falls from 7 to 100 mM at pH 8, depending on particle size, to about 1 to 2 mM at pH 9.5). An earlier version of this page said "pH falling toward 5 to 7" and "with cooling"; the first is the salt-free gelling minimum (Iler pp.177, 366), not flocculation by cations, and both are withdrawn (Iler p.378 and Metin 2010 both find the salt limit lower when hot). Polyvalent Fe and Al hydroxo species coagulate silica at much lower concentrations, just below the pH where their hydroxide precipitates (Iler pp.379-380). If the sim gets salinity and pH inputs later, `F = clamp(max(Na / N_crit(T, C), Ca / Ca_crit(pH, d)), 0, 1)`, with `N_crit` from Iler p.378 (about 0.28 N at 25 °C, 0.13 N at 150 °C) and `log10 Ca_crit` linear in pH through the Fig. 4.17b values (13 nm: about 35 mM at pH 8 and 1.5 mM at pH 9.5). Below pH 8 there are no Ca data; the slope gives a few hundred mM at pH 7 (INFERRED), so Ca alone does not flocculate a neutral fluid. Mg is not in Iler; use Metin's 1.3 mM as a high-pH value. Until then F is a per-preset proxy, set from what the preset's sources say about the fluid (for example Paraná brines with 3 to 5 wt% NaCl are above the NaCl critical concentration).
3. **The sol is dilute enough to sediment, not gel:** `c_col = (S_am - 1) · c_am(T) < c_gel`, default 10 g/L (1 wt%), range 0.5 to 30 g/L (INFERRED). With the sim's silica of at most 1000 ppm, `c_col` is always below 1 g/L, so this condition only matters if a preset concentrates the fluid. It can be left out at first.

The floor weight then scales with the colloid mass, `g = gravityLayering · F · clamp(c_col / c_vis, 0, 1)`, which replaces `gravityRamp`. `c_vis` is the colloid load that gives a visible band per pulse (INFERRED: about 0.5 g/L gives about 25 µm per 5 cm fill). It is a labelled proxy: the physics says band thickness is mass per episode, not a threshold.

Measured properties that a floor layer may carry (direction only): coarser particles, higher Al, larger crystallites, less water and less moganite, grain size coarse at the base of each pulse, length-slow spherulite rims. Orientation must be exactly normal to gravity at deposition (strong). Supply pattern (from Moxon et al. 2013 p.244, their speculation): horizontal bands are "discrete" deposits "of limited duration", wall lining needs "a continuous and greater input of silica". This fits the proposal if a pulse is read as a short overshoot above `S_crit` that makes one burst of colloids and one floor band (the monomer falls back within hours, section 1.2), while steady supply keeps `S_am` between 1 and `S_crit` and feeds wall growth (INFERRED). So a pulsed silica input in a stage should favour floor bands and a steady one wall bands, at the same mean concentration. Do not hard-code the order: allow horizontal-first (Brazil) and horizontal-last (Lu and Sunagawa) and alternation.

**What this does to the presets (INFERRED, pH 7).** Paraná chalcedony at 30 °C and 230 ppm has `S_am` 1.8 against `S_crit` 3.6: no sol and no onyx floor bands. To keep the onyx bands that `presets.md` section 1 describes, that stage needs a silica pulse of at least about 465 ppm at 30 °C, which a cooling path from about 150 °C amorphous saturation provides. The thunderegg banded chalcedony at 152 °C and 1000 ppm (`S_am` 1.6, `S_crit` 1.77) also falls just below the threshold. The current thunderegg flat bands come from the `levelBands` sink rule of issue 52, which this proposal would also gate.

**Alternative if the maintainer wants to keep the S_am ramp.** The agate-literature agent proposed a smaller change: floor weight zero at `S_am <= 1`, ramping to full at `S_am = 1.5`, times a flocculation proxy. Onset at 1 is the thermodynamic floor for amorphous particles; it ignores the measured nucleation barrier and would keep bands in Paraná-type stages. Weaker than the recommendation, but no preset changes.

### 4.3 What must stay a proxy

- `S_crit` above 100 °C and above pH 7.3 (CNT extrapolation; no measurement read).
- The lower edge of the opal-CT window (opal-CT solubility depends on ordering and size; Williams 1985).
- The size of the `mgNuclei` speed-up outside the lab. The flocculation input F until the sim has salinity and pH: the Ca and Na limits are now measured (Iler 1979), but the fluid composition of each preset is not.
- `c_gel`, `c_vis` and the sediment porosity.
- Post-formation ageing at low temperature (tension 2 in section 1.4). Moxon 2002 gives the shape (logarithmic crystallite growth, section 8) but no temperature, so a rate per °C stays a proxy.

### 4.4 Side findings for other issues

- The current rule "layer growth needs `S_am > 1`" excludes chalcedony growth from solution below amorphous saturation, which the Guanajuato veins (Moncada and Bodnar 2012 p.306) and the Ostwald step data show. That rule is out of scope here (it is the `samThreshold` and regime blending of `docs/sim-model.md`), but the nucleation agent's three regimes (section 1.2) are the physical basis if it is revisited.
- For the mineral table (#64) and vein step V6 (#53): in the same spherulite cavities Holzhey 2001 records four calcite generations whose habit changes from scalenohedral (I) to platy (IIa), mainly rhombohedral (IIb), only rhombohedral (III) and prismatic (IV) while the temperature fell from above 200 to 70 °C (pp.174, 182; INFERRED by the author from habit). Calcite I is put above 150 °C and is cogenetic with the first wall-layered agate; a pH shift then made it unstable and it was replaced by quartz (p.181). Platy calcite IIa is read as precipitated from boiling, CO2-rich solutions (p.181, citing Simmons and Christenson 1994). Calcite III gives 74 to 107 °C from isotopes (Table 9 p.176, MODELLED). Chalcedony does not form above about 180 °C (p.181, citing Fournier 1973, 1985), an upper bound for the opal and chalcedony gates.
- The van't Hoff amorphous solubility in `chemistry.ts` is known to be high above 75 °C (`pressure-temperature.md`). Both proposals use `S_am`, so switching to Fournier and Rowe 1977 or Gunnarsson and Arnórsson 2000 first would make the thresholds match the sources.

## 5. Papers for the maintainer to fetch

Not obtainable (December 2026): the maintainer searched for both and found no digital copy. The other items of the earlier list arrived and are read; see sections 6 to 9. Neither gap blocks the proposal in section 4: the particle sizes of Holzhey 1999 are used through Götze 2020, and the direction of the Moxon 1996 sol experiments through Moxon 2002 and Moxon and Palyanova 2020.

1. Holzhey 1999, *Chemie der Erde* 59, 183-205. The particle sizes of the two band types. The follow-up paper, Holzhey 2001, is read in full and cites it for the 70 to 130 °C range and the +3 ‰ water value (p.181).
2. Moxon 1996, The co-precipitation of Fe³⁺ and SiO2 and its role in agate genesis. *N. Jb. Miner. Mh.* 1996, H. 1, 21-36 (reference identified in Moxon 2002 p.1118). The room-temperature sol experiments with Mg and Fe, and the coarser texture of clear against iron-stained chalcedony (Moxon 2002 p.1111). No DOI found; print journal.

Not found anywhere: a 2013 paper by Lüttich on Uruguay agates (a 2008 *Der Aufschluss* 59(3) article on a new theory of Uruguay agates exists, author not confirmed); Etoh 2002 is about bladed quartz at Hishikari, not about opal. Print only: Landmesser 1984 (*Mitt. Pollichia* 72), Petránek 2006 (*Der Aufschluss* 57), Pabian and Zarins 1994, Götze 2011 (*Achate III*).

## 6. Follow-up reading (December 2026)

The maintainer supplied nine PDFs. What each gave:

| File | Used for | Access |
|---|---|---|
| Kigai 2019, *Can. Mineral.* 57 | source of the 0.1 MPa (section 2.3); textural case for hot onyx banding; low-temperature agates without onyx (section 2.1) | full |
| Heaney 1993, *Contrib. Mineral. Petrol.* 115 | polymerisation ladder quartz, chalcedony, cristobalite (section 1.2); onyx from quiescent concentrated fluid (section 2.1); isotope temperatures of agate (secondary) | full |
| Herdianita et al. 2000, *Mineral. Deposita* 35 | sinter ageing times and impurity effect (sections 1.3, 1.4); low against high oversaturation textures (section 1.2) | full |
| Chauviré et al. 2019, *Appl. Geochem.* 101 | the 18 to 21 °C is one of three isotope hypotheses (section 1.3) | full (HAL copy) |
| Holzhey 2001, *Chem. Erde* 61 | isotope temperatures of horizontal and wall-lining agate, filling order (section 2.1); calcite habit sequence (section 4.4) | full (scan) |
| Murray 1994, *Sediment. Geol.* 90 | nothing for the gates: chemical criteria for the depositional setting of chert. Only general support that Si, Mn, Ca, Mg, P, Sr, Ba move during chert diagenesis while Al, Ti, Fe and REE stay (Fig. 1, p.215) | full |
| Goswami et al. 2023, *J. Sediment. Environ.* | nothing for the gates: a classification of Precambrian cherts and diagenetic nodules and geodes in India; no thresholds | skimmed (abstract, geode sections) |
| Dixit and Carroll 2007, *Geochem. Trans.* 8:3 | not relevant: diopside dissolution, not silica. Probably fetched in place of Carroll et al. 1998 | title only |
| "Iler 1980" | a one-page review of the book, not the book | full |

A text summarising Moxon, Petrone and Reed 2013 was also supplied. It was produced by a search assistant, not by the paper, and none of it is used. Checked afterwards against the paper (section 7): the band ages (43 to 63 Ma, wall lining 7 to 27 Ma later) and the two Al series (849 to 177 ppm and 397 to 222 ppm) are correct. Its "linear decay" model, rates, wt% ranges and ages per stage are not in the paper as stated, and its table mixes in numbers from other papers. Its claims about horizontal bands having less moganite and water and larger crystallites agree with the paper's direction.

## 7. Second batch (December 2026)

Five more papers, all read in full: Kastner et al. 1977, Williams, Parks and Crerar 1985, Oehler 1976, Carroll et al. 1998, Moxon et al. 2013.

**Kastner, Keene and Gieskes 1977** (*GCA* 41, 1041-1059). Cleaned Eocene radiolarians and Quaternary diatoms in seawater and artificial solutions, pH 8, at 150 °C (sealed Pyrex, 1 day to 6 months) and room temperature (pp.1044-1046).

- Seawater alone, 150 °C: dissolution only, no silica precipitation after 1 and 6 months, dissolved silica up to more than 10 000 µM, about opal-A saturation (Table 2, p.1044; p.1055). MEASURED.
- With foraminifera (CaCO3) in seawater: embryonic opal-CT lepispheres in 1 month, Mg falling by about 33 mM (Table 2; p.1052). With 0.03 M MgCl2 and 0.03 M NaHCO3: embryonic lepispheres after 1 day, well-developed lepispheres after 1 month, replacement of tests after 3 months (Table 3; p.1053). With only 5.6 meq/l alkalinity: few embryonic lepispheres. Without Mg, or with montmorillonite: none (pp.1053-1054). MEASURED.
- Mechanism: nuclei with Mg:OH about 1:2 form in a day and attract silanol groups (pp.1054, 1057). Conclusion 4: reactive clays retard opal-A to opal-CT; conclusion 1: geochemistry often reverses the depth (temperature) order of silica phases (p.1057).
- For the sim: section 1.4 (switch, not factor), section 1.5 (direct opal-CT), section 4.1 (`mgNuclei` flag). The speed-up relative to the burial fits is large (opal-CT in a month at 150 °C, against 1.8e4 yr t90 from Mizutani) but comes from clean, high-area tests and pH 8 with 30 meq/l alkalinity; how much carries over to a geode fluid is not known (weak).

**Williams, Parks and Crerar 1985** (*J. Sediment. Petrol.* 55, 301-311). A thermodynamic argument, no new experiments.

- Solubility at 25 °C: quartz 6 to 10, cristobalite 20 to 30, amorphous 60 to 130 ppm (p.303); dissolution rates at 25 °C, pH 8.5: silica glass 39e-6, cristobalite 6e-6, tridymite 4.5e-6, quartz 2.8e-6 g m⁻² day⁻¹ (Stöber 1966, secondary, p.304).
- Solubility grows with specific surface area (eq. 7, Figs 3 to 5, pp.304-305), so the sequence opal-A, opal-CT, quartz follows from Ostwald ripening alone; temperature only sets the rate (pp.308-309). MODELLED.
- Anything that lowers the H4SiO4 activity (Mg complexation, adsorption on clay, zeolite or clay growth) slows opal-CT and can let opal-A skip to quartz; the authors note there are "no well documented studies" of the skip in nature (pp.306-308).
- Activation energies quoted: opal-A to opal-CT 17.0 and opal-CT to quartz 14.3 kcal/mol in KOH (Mizutani), 23.2 kcal/mol in pure water (Ernst and Calvert); Stein and Kirkpatrick 1976 refit Ernst and Calvert as first-order nucleation and growth rather than zero order (p.302, secondary). The zero-order law in section 1.4 is therefore one of two fits.

**Oehler 1976** (*GSA Bull.* 87, 1143-1152). Ludox gel (30 wt% SiO2) set at pH 7 with 0.1 N NaCl, in silver capsules at 3 kbar, 100 to 300 °C, 25 to 5200 h (p.1143).

- Quartz only, mostly as chalcedony spherulites of about 20 µm, no opal-CT detected (pp.1144-1145). The pH probably rose to about 10 by reaction with the silver (pp.1143-1144). MEASURED.
- Percent quartz (Table 1, p.1143): 100 °C, 0 % up to 670 h, 50 % at 5200 h; 165 °C, traces to 100 h, then 52, 66, 71, 82 % at 170, 335, 505, 670 h; 200 °C, 17 % at 25 h and 72 % at 50 h; 300 °C, 83 % at 25 h. An induction period, a linear stage, then a slow stage (p.1145). From the half-times the apparent Ea is about 70 kJ/mol (INFERRED here, 100 to 200 °C). Absolute rates are 1e4 times or more faster than the Ernst and Calvert extrapolation, as expected for an alkaline, 30 wt% gel.
- Spherulitic chalcedony needs a viscous colloid; silica must be concentrated "well in excess" of monosilicic acid saturation, about 120 ppm at room temperature (p.1147). Once dissolved silica falls below what sustains a viscous colloid, euhedral quartz grows on the spherulites (p.1148). This is the lab counterpart of Heaney's ladder (section 1.2) and of the chalcedony-then-drusy-quartz order in agates.
- For the sim: if a preset ever deposits gel in place (`c_col > c_gel`, section 4.2), that layer should age to chalcedony directly, not through opal-CT. The rates are not transferable.

**Carroll, Mroczek, Alai and Ebert 1998** (*GCA* 62, 1379-1396).

- Lab, pH 3 to 8.7, 60 to 120 °C, `S_am` below 1.3: rate first order in (`S_am` - 1), Ea 61 ± 1 kJ/mol (eq. 13, p.1389; p.1386). No precipitation without amorphous seed for 3 days after cooling from 120 to 100 °C (p.1386): growth needs a surface below `S_crit`, which agrees with the nucleation threshold of section 1.2.
- Field, Wairakei, 58 to 100 °C, `S_am` 1.35 to 2.2: rate about `1e-10 · S_am^4.4` mol m⁻² s⁻¹, overall Ea 50 ± 3 kJ/mol, up to 400 times the lab law at lower temperature and higher supersaturation; the authors attribute it to surface nucleation, with Al enriched four orders of magnitude on the reacted sand (Table 4 p.1387; eq. 14, pp.1388-1389). MEASURED.
- Wall growth this implies (INFERRED, molar volume 2.9e-5 m³/mol): about 0.5 µm/yr at `S_am` 1.5 and about 2 µm/yr at `S_am` 2, in a flowing fluid. A 1 mm wall band then needs 500 to 2000 years of steady supply at those values, which is the right order for the sim's stage durations.

**Moxon, Petrone and Reed 2013** (*Mineral. Mag.* 77, 227-248). XRD, TGA and microprobe on Brazilian agates with lower horizontal and upper wall-lining chambers.

- Numbers in section 2.1 and the parameter table (Tables 2 and 3, pp.231-233). Al falls upward through the horizontal bands of Brazil-4 (849, 469, 414, 321, 177 ppm) but jumps around in Brazil-6 (397, 332, 584, 755, 222 ppm) (p.240).
- Ages: horizontal bands 43 to 63 Ma, wall lining 7 to 27 Ma later, against a 135 Ma host (abstract; Table 4, p.243). These are MODELLED from a crystallite-size against host-age calibration, not dated; weak as absolute ages, moderate as a relative order.
- Opal-C found in about 20 agates from hosts younger than 89 Ma, never in older ones (p.237). This supports tension 2 of section 1.4: opal-C survives tens of millions of years in agates, and ageing after formation is slow.
- Formation temperature: "still not known with certainty" whether below 40 °C or 40 to under 100 °C (p.237); the genesis model speculates below 50 °C (p.244).
- Horizontal bands are "discrete" deposits "of limited duration", wall lining needs "a continuous and greater input of silica" (p.244, speculation); geopetal banding is less common than wall lining (p.245). Used in section 4.2.

## 8. Third batch (December 2026)

**Moxon 2002** (*Eur. J. Mineral.* 14, 1109-1118), read in full. XRD crystallite size (Scherrer, mean of five quartz reflections, 32 to 52° 2θ), SEM and hydrostatic density on wall-lining agates from 11 regions with host rocks of 38 to 1100 Ma (Table 1, p.1110). Only wall-lining agate; horizontal bands are not studied.

- Crystallite size against host age: `size = 106 log(age, Ma) + 211` Å, r = 0.795 (Fig. 1, p.1111; p.1112). Means from 363 Å (Brazil, 133 Ma) and 367 Å (Mexico, 38 Ma) to 535 Å (East Midland Valley, 412 Ma) and 514 Å (Lake Superior, 1100 Ma) (Table 2, p.1113). MEASURED, with the host-rock age standing in for the agate age; the paper argues they are about the same ("penecontemporaneous", p.1117), an interpretation built on the correlation itself.
- Rate: about 4.5 Å per 10 Ma over the first 400 Ma, about 50 % growth in total, and no further growth between 412 and 1100 Ma (pp.1115, 1117). Density rises about 2 % with size (`density = 2.03e-4 · size + 2.510` g/cm³, r = 0.866; Fig. 5, Table 3, pp.1113, 1116); the author puts this down to dissolution and recrystallisation in the presence of water, with volume shrinking, not to a change in composition (p.1116).
- A diffuse XRD signal over 15 to 33° 2θ is stronger in young agates and fades with age (Fig. 2, p.1112). Its cause, residual amorphous silica or strain between crystallites, is left open (pp.1112, 1115).
- Extrapolating the line to zero age gives an initial deposit of about 211 Å, that is crystalline; the "region of development" curve below it in Fig. 1 is drawn, not measured (p.1115).
- The band in contact with the wall (about 2 mm) is more crystalline than the rest of the agate in all four agates compared (pp.1111, 1117). White, red, pale blue and iron-oxide bands from the same agate show no difference in crystallinity, but clear chalcedony is coarser than iron-stained chalcedony (Moxon 1996, secondary, p.1111).
- SEM: globulites of about 0.2 µm in young agates to units of up to 1 µm in the oldest; a plate-edge structure in white bands appears once the mean size passes about 400 Å (Figs 3, 4, p.1113).
- Secondary values quoted: isotope formation temperatures of 50 to 120 °C (Fallick et al. 1985, Harris 1989, p.1109); opal-A to opal-CT in marine sediments begins after about 5 to 10 Ma and reaches quartz after about 40 Ma at 500 m depth (Hesse 1988, p.1114); molecular water 0.1 to 0.8 % with no trend in age (Fallick et al. 1987, p.1116).

For the sim:

- Ageing after the fluid leaves continues, but on a log-time scale: going from 38 to 400 Ma changes the crystallite size by about 30 to 40 % (line and means respectively). Over a sim run of 1e3 to 1e6 yr this is nothing. If `postFormationAgeing` is ever built, a log law in age is the measured shape; no temperature is given, so its temperature dependence stays a proxy (section 4.3).
- The scatter is large. The Brazilian mean (363 Å at 133 Ma) lies 73 Å below the line; read backwards it would give about 27 Ma instead of 133 Ma (INFERRED). Ages read off such a calibration carry an error of a factor of several. Moxon et al. 2013 (section 7) date bands with a related calibration on the C(101) size; whether they used this exact line was not checked. This is another reason to treat their 43 to 63 Ma band ages as a relative order only.
- Supports the regime ladder of section 1.2: the paper quotes high polymeric silicic acid for fibrous chalcedony and dilute monomeric fluid for the central macro quartz (Moxon 1991, Heaney 1993, p.1109).

## 9. Fourth batch (December 2026)

**Iler 1979, *The Chemistry of Silica*** (Wiley), chapters 3 (Polymerization of Silica, pp.172-311) and 4 (Colloidal Silica, Concentrated Sols, pp.312-461), read in a scanned copy with OCR; figures read from the page images. Page numbers are the book's. The searches covered gelling, coagulation, flocculation, settling, cations and temperature; not every page of the two chapters was read.

- **Two kinds of polymerisation** (Fig. 3.1, pp.174-176). Above pH 7 and without salt, particles grow by Ostwald ripening and stay a sol; at low pH, or with salt above about 0.2 to 0.3 N, they aggregate into networks and gel. Monomer is stable below about 100 ppm SiO2 at 25 °C and polymerises above 100 to 200 ppm when no solid surface is present (pp.174-175), in line with section 1.2. Particles stop growing at 5 to 10 nm at ordinary temperature above pH 7, at 2 to 4 nm at low pH, and grow larger when hot (p.175).
- **Gel against precipitate** (pp.225, 231, 233, 364-365). Gelling links particles in branched chains through the whole volume without changing the local concentration; coagulation packs them into clumps denser than the sol, which settle; flocculation links them by bridges into an open floc. In neutral pH with coagulating salt a precipitate forms; with little or no salt, chains and gel (p.225). This is the measured basis of condition 3 in section 4.2. MEASURED.
- **Gel time** (pp.177, 366-369). Fastest gelling near pH 5 without salt, a temporary stability near pH 1.5 to 3, and stable sols at pH 8 to 10 without salt. Rate proportional to silica surface per volume, so 10 % of 10 nm particles gels about as fast as 20 % of 20 nm (p.367). Gel time against concentration at 25 °C, 14 nm, 0.1 N NaCl: Fig. 4.14 (p.368). Activation energies: section 2.2.
- **Coagulation by cations** (pp.373-384). Na: the empirical limit `N = 0.26 - 0.005·C - 0.0012·(T - 40)` (p.378), aggregation rate proportional to surface area at 55 °C, smaller particles more sensitive. Ca: adsorbs and bridges particles at pH 8 to 9.5, critical concentration strongly dependent on pH and particle size (Fig. 4.17b, p.384); Ca-coagulated silica can be redispersed by removing the Ca, because Ca keeps the particles from forming Si-O-Si bonds (p.383). Polyvalent metals (Fe, Al, Cu) coagulate silica at very low concentrations near the pH where their hydroxide precipitates, and co-precipitate with it above that pH (Cu at 1e-3 M at pH 5.2, p.379). MEASURED.
- **Settling** (pp.345, 323). Particles above about 100 nm settle on standing within days to weeks, leaving a clear layer; concentrated sols of large particles form a viscous layer at the bottom. This agrees with the Stokes table of section 2.2.
- **Opal** (pp.399-404, outside chapter 4's core but read). Precious opal needs uniform spheres of 0.1 to 1 µm, their orderly settling and later cementing; how nature makes the spheres is "unknown" (p.399). There is "some evidence" that the spheres settled through a slightly viscous medium such as a 0.1 % sol of small particles flocculated by salts (p.399). Australian opal fields hold groundwater with up to 3 % sulfates and chlorides and 80 ppm silica (Darragh et al., secondary, p.399). Not used for the gates.

For the sim:

- Condition 2 of section 4.2 is corrected (Ca flocculation rises with pH, salt limits fall with temperature) and gets measured limits for Ca and Na.
- Condition 3 keeps its default of 1 wt% for small particles, now with a measured basis, and the limit rises with particle size, so ripened or hot-grown particles are even less likely to gel.
- Consistency check (INFERRED): Moxon and Palyanova 2020 saw no effect of 10 to 40 ppm Mg or Fe (below 2 mM) on sols of 1600 to 6800 ppm over 16 months (section 2.1). That fits Iler and Metin if their sols were not strongly alkaline. A 1:96 Fe to SiO2 ratio did remove 90 %, which fits the low limits for polyvalent iron.
- Nothing here gives an `S_am` value for either gate. As before, the controls are nucleation, cations, pH and particle size.

## 10. Coagulation below the critical salt concentration (December 2026)

Question from issue 79: does a weakly salted sol settle slowly, or not at all? Iler 1979 gives a limit (aggregation "within hours", p.378), not a rate below it.

- **van der Linden et al. 2015** (arXiv:1508.07020 preprint, main text read, Table 1 and Fig. 2). Gelation time of Ludox silica against salt concentration is a power law. NaCl, volume fraction 0.140, 0.133, 0.105, 0.070 and 0.035: exponents -5.67, -5.77, -6.06, -6.47 and -6.60 (95 % intervals 0.10 to 0.56). KCl -5.92 to -7.03, LiCl -5.49, RbCl -7.33, CsCl -8.44. MEASURED. They quote -6 to -11 for AgI and -2 to -12 for other colloids. Classical DLVO theory alone does not explain the difference between the salts.
- **Chang, Ring and Trujillo** (undated author manuscript, University of Utah, read to p.12 of the text; figures not digitised). Rate constants of 0.57 µm silica at 25 °C in KCl: critical concentration 0.17 M at pH 6.2 and 1.18 M at pH 7.6 (Table 1). At pH 7.6 the stability ratio W has a plateau of about 15 between 0.01 and 0.1 M, not a steady power law (p.10). MEASURED. It partly contradicts the point above, for particles about 70 times larger than a fresh sol. The critical concentrations also differ a lot between authors (0.015 to 0.63 M KCl at pH 7, p.3).

For the sim: F below the limit is `(c / c_crit)^6`, `flocExponent`. The rate is never exactly zero, but at a fifth of the limit it is 1e-4 of the rate at the limit. INFERRED: the same power for divalent and trivalent ions, for hot fluid and for a sol of 0.05 wt%.

## References

Access level in brackets. "Secondary" names the paper it was read in.

- [Aiello2024] Aiello I.W. et al. (2024) Mineralization kinetics of biosiliceous sediments in hot subseafloors. *Geochim. Cosmochim. Acta* 380, 71-82. doi:10.1016/j.gca.2024.07.005 [full, open-access repository copy]
- [Allain1995] Allain C., Cloitre M., Wafra M. (1995) Aggregation and sedimentation in colloidal suspensions. *Phys. Rev. Lett.* 74, 1478-1481. doi:10.1103/PhysRevLett.74.1478 [abstract]
- [Azaroual1997] Azaroual M., Fouillac C., Matray J.M. (1997) Solubility of silica polymorphs in electrolyte solutions I. *Chem. Geol.* 140, 155-165. doi:10.1016/S0009-2541(97)00046-6 [abstract]
- [BehlKassa2026] Behl R.J., Kassa T.G. (2026) *Front. Earth Sci.* 14, 1754395. doi:10.3389/feart.2026.1754395 [partial]
- [Cady1996] Cady S.L., Wenk H.-R., Downing K.H. (1996) HRTEM of microcrystalline opal in chert and porcelanite from the Monterey Formation. *Am. Mineral.* 81, 1380-1395 [full]
- [Carroll1998] Carroll S., Mroczek E., Alai M., Ebert M. (1998) Amorphous silica precipitation (60 to 120 °C): comparison of laboratory and field rates. *Geochim. Cosmochim. Acta* 62, 1379-1396. doi:10.1016/S0016-7037(98)00052-0 [full]
- [Chauviré2019] Chauviré B. et al. (2019) Pedogenic origin of precious opals from Wegel Tena (Ethiopia). *Appl. Geochem.* 101, 127-139. doi:10.1016/j.apgeochem.2018.12.028 [full, HAL copy; p.135]
- [Chauviré2023] Chauviré B. et al. (2023) Cracking of gem opals. *Minerals* 13, 356. doi:10.3390/min13030356 [full, pp.2-3]
- [Duffy1993] Duffy C.J. (1993) Kinetics of silica-phase transitions. Los Alamos report LA-12564-MS, OSTI 138671 [full]
- [ChangRing] Chang S.Y., Ring T.A., Trujillo E.M. Coagulation kinetics of amorphous colloidal silica suspensions with and without hydroxypropyl cellulose polymer. Author manuscript, University of Utah, no date on the copy [text to p.12]
- [DumanskaSlowik2013] Dumańska-Słowik M. et al. (2013) Agates from Sidi Rahal, Morocco. *Gems & Gemology* 49, 148-159. doi:10.5741/GEMS.49.3.148 [abstract and introduction]
- [ErnstCalvert1969] Ernst W.G., Calvert S.E. (1969) An experimental study of the recrystallization of porcelanite. *Am. J. Sci.* 267-A, 114-133 [full, scan]
- [Fournier1977] Fournier R.O. (1977) Chemical geothermometers and mixing models for geothermal systems. *Geothermics* 5, 41-50. doi:10.1016/0375-6505(77)90007-4 [secondary: Gulec 2003 Table 1 PDF p.4; Mariner et al. 1978, USGS OFR 78-858, PDF p.6]
- [FR1977] Fournier R.O., Rowe J.J. (1977) *Am. Mineral.* 62, 1052-1056 [full, see `pressure-temperature.md`]
- [Gislason1997] Gislason S.R. et al. (1997) Kinetic and thermodynamic properties of moganite. *Geochim. Cosmochim. Acta* 61, 1193-1204. doi:10.1016/S0016-7037(96)00409-7 [abstract]
- [Gotze2020] Götze J., Möckel R., Pan Y. (2020) *Minerals* 10, 1037. doi:10.3390/min10111037 [full]
- [Gotze2021] Götze J. et al. (2021) Moganite and opal-CT in agates from El Picado (Cuba). *Minerals* 11, 531. doi:10.3390/min11050531 [full text via summary, section level only]
- [Goswami2023] Goswami S. et al. (2023) A re-classification of Precambrian cherts. *J. Sediment. Environ.* doi:10.1007/s43217-023-00137-7 [skimmed, not used]
- [Gulec2003] Güleç N. (2003) Applications of geothermometry, course notes [full]
- [Heaney1993] Heaney P.J. (1993) A proposed mechanism for the growth of chalcedony. *Contrib. Mineral. Petrol.* 115, 66-74. [full]
- [Herdianita2000] Herdianita N.R., Browne P.R.L., Rodgers K.A., Campbell K.A. (2000) Mineralogical and textural changes accompanying ageing of silica sinter. *Mineral. Deposita* 35, 48-62. doi:10.1007/s001260050005 [full]
- [Holzhey2001] Holzhey G. (2001) Contribution to petrochemical-mineralogical characterization of alteration processes within the marginal facies of rhyolitic volcanics of Lower Permian age, Thuringian Forest. *Chem. Erde* 61, 149-186 [full, scan]
- [Hunt2013] Hunt J.D., Ezzedine S.M., Bourcier W., Roberts S. (2013) Kinetics of the gelation of colloidal silica at geothermal conditions. 38th Stanford Geothermal Workshop, SGP-TR-198, OSTI 1068999 [full]
- [IAPWS2008] IAPWS R12-08, viscosity of ordinary water substance [full]
- [KanoTaguchi1982] Kano K., Taguchi K. (1982) Experimental study on the ordering of opal-CT. *Geochem. J.* 16, 33-41. doi:10.2343/geochemj.16.33 [full]
- [Iler1979] Iler R.K. (1979) *The Chemistry of Silica: Solubility, Polymerization, Colloid and Surface Properties, and Biochemistry.* Wiley, New York. [chapters 3 and 4, scanned copy with OCR; searched, key pages and figures read]
- [Kastner1977] Kastner M., Keene J.B., Gieskes J.M. (1977) *Geochim. Cosmochim. Acta* 41, 1041-1059. doi:10.1016/0016-7037(77)90099-0 [full]
- [KastnerGieskes1983] Kastner M., Gieskes J.M. (1983) Opal-A to opal-CT transformation: a kinetic study. *Dev. Sedimentol.* 36, 211-227. doi:10.1016/S0070-4571(08)70092-X [abstract]
- [Kigai2019] Kigai I.N. (2019) The genesis of agates and amethyst geodes. *Can. Mineral.* 57, 867-883. doi:10.3749/canmin.1900028 [full]
- [LuSunagawa1994] Lu Taijing, Sunagawa I. (1994) Texture formation of agate in geode. *Mineral. J.* 17, 53-76. doi:10.2465/minerj.17.53 [full, scan; pp.53, 54, 71-73]
- [Lynne2004] Lynne B.Y., Campbell K.A., Moore J., Browne P.R.L. (2004) Siliceous sinter diagenesis at the Opal Mound, Roosevelt Hot Springs, Utah. 26th NZ Geothermal Workshop [full]
- [Lynne2007] Lynne B.Y. et al. (2007) Tracking crystallinity in siliceous hot-spring deposits. *Am. J. Sci.* 307, 612-641. doi:10.2475/03.2007.03 [full, relevant sections]
- [MartinGaillou2018] Martin E., Gaillou E. (2018) Gem opal formation at Lake Tecopa. *Am. Mineral.* 103. doi:10.2138/am-2018-6131 [full, accepted preprint]
- [Metin2010] Metin C.O., Lake L.W., Miranda C.R., Nguyen Q.P. (2010) Stability of aqueous silica nanoparticle dispersions under subsurface conditions. NSTI-Nanotech 2010, vol. 3, 627-630 [full]
- [MoncadaBodnar2012] Moncada D., Bodnar R.J. (2012) Gangue mineral textures and fluid inclusion characteristics of the Santa Margarita vein, Guanajuato. *Cent. Eur. J. Geosci.* 4, 300-309. doi:10.2478/s13533-011-0057-8 [full]
- [Moxon2013] Moxon T., Petrone C.M., Reed S.J.B. (2013) *Mineral. Mag.* 77, 227-248. doi:10.1180/minmag.2013.077.3.02 [full]
- [Moxon2002] Moxon T. (2002) Agate: a study of ageing. *Eur. J. Mineral.* 14, 1109-1118. doi:10.1127/0935-1221/2002/0014-1109 [full]
- [MoxonPalyanova2020] Moxon T., Palyanova G. (2020) Agate genesis: a continuing enigma. *Minerals* 10, 953. doi:10.3390/min10110953 [full]
- [MoxonRios2004] Moxon T., Rios S. (2004) Moganite and water content as a function of age in agate. *Eur. J. Mineral.* 16, 269-278. doi:10.1127/0935-1221/2004/0016-0269 [full]
- [Murray1994] Murray R.W. (1994) Chemical criteria to identify the depositional environment of chert. *Sediment. Geol.* 90, 213-232. [full, not used for the gates]
- [Oehler1976] Oehler J.H. (1976) Hydrothermal crystallization of silica gel. *GSA Bull.* 87, 1143-1152. doi:10.1130/0016-7606(1976)87<1143:HCOSG>2.0.CO;2 [full]
- [Petranek2004] Petránek J. (2004) Gravitationally banded ("Uruguay-type") agates in basaltic rocks: where and when? *Bull. Geosci.* 79, 195-204 [full]
- [PHREEQC] Parkhurst D.L., Appelo C.A.J., database files `phreeqc.dat`, `wateq4f.dat`, `llnl.dat`, `minteq.v4.dat` (usgs-coupled/phreeqc3) [full, silica entries]
- [Pineau2023] Pineau M., Chauviré B., Rondeau B. (2023) Near-infrared signature of hydrothermal opal: Icelandic silica sinters. *Eur. J. Mineral.* 35, 949-967. doi:10.5194/ejm-35-949-2023 [full]
- [Rondeau2010] Rondeau B. et al. (2010) Play-of-color opal from Wegel Tena, Wollo Province, Ethiopia. *Gems & Gemology* 46, 90-105. doi:10.5741/GEMS.46.2.90 [full]
- [Siahpoosh2011] Siahpoosh S.M. (2011) Microstructure and gel kinetics in silica composite gels. MSc thesis, Chalmers University of Technology [full, relevant pages]
- [Spencer1992] Spencer R.J., Levinson A.A., Koivula J.I. (1992) Opal from Querétaro, Mexico: fluid inclusion study. *Gems & Gemology* 28, 28-34. doi:10.5741/GEMS.28.1.28 [full]
- [Tobler2009] Tobler D.J., Shaw S., Benning L.G. (2009) *Geochim. Cosmochim. Acta* 73, 5377-5393. doi:10.1016/j.gca.2009.06.002 [abstract]
- [Tobler2013] Tobler D.J., Benning L.G. (2013) In situ and time resolved nucleation and growth of silica nanoparticles under simulated geothermal conditions. *Geochim. Cosmochim. Acta* 114, 156-168. doi:10.1016/j.gca.2013.03.045 [full, accepted manuscript]
- [vanderLinden2015] van der Linden M., Conchúir B.O., Spigone E., Niranjan A., Zaccone A., Cicuta P. (2015) Microscopic origin of the Hofmeister effect in gelation kinetics of colloidal silica. arXiv:1508.07020 [preprint, main text]
- [Weres1980] Weres O., Yee A., Tsao L. (1980) Kinetics of silica polymerization. Lawrence Berkeley Laboratory report LBL-7033, OSTI 5195604 [full, key pages; Table 3.1 on the page image]
- [Willey1974] Willey J.D. (1974) *Mar. Chem.* 2, 239-250 [abstract]
- [Williams1985a] Williams L.A., Parks G.A., Crerar D.A. (1985) Silica diagenesis I: solubility controls. *J. Sediment. Petrol.* 55, 301-311. doi:10.1306/212F86AC-2B24-11D7-8648000102C1865D [full]
- Sources only quoted in the papers above (secondary): Mizutani 1970 (via Aiello 2024), Kano 1983 (via Duffy 1993), Makrides et al. 1978 and Baumann 1959 (via Weres 1980), Holzhey 1999 and Graetsch et al. 1985 (via Götze 2020), Murata et al. 1977 (via Duffy 1993), Krauskopf 1967 (via Petránek 2004), Pilipenko 1934 and Kuzmin 1947 (via Moxon and Palyanova 2020), Graetsch et al. 1994 and Jurkowska et al. 2026 (search snippets only), Duclaux 1929, Ovchinnikov et al. 1955, Yusupov 1982 and Gilg et al. 2014 (via Kigai 2019), Fallick et al. 1985, Harris 1989 and Saunders 1990 (via Heaney 1993), Graetsch 1985 (via Holzhey 2001), Oehler 1973 (via Oehler 1976), Stöber 1966 and Stein and Kirkpatrick 1976 (via Williams et al. 1985), Moxon 1996 and Hesse 1988 (via Moxon et al. 2013 and Moxon 2002), Fallick et al. 1987, Lange et al. 1984 and Moxon 1991 (via Moxon 2002).
