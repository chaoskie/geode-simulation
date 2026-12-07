# Pressure, temperature and carbonate laws: verified equations and access levels

Scope: research step for issue #33 (part of #21, see `docs/geology-roadmap.md`). It collects the equations the depth, pressure and temperature work needs: silica solubility (amorphous and quartz, with a pressure term), water properties (IAPWS-IF97), calcite solubility, boiling, geothermal and fluid pressure gradients, and lattice constants for the new minerals. Nothing here is coded yet. Existing code is in `src/sim/chemistry.ts`; formation background is in `docs/research/formation.md`.

## How to read this page

Every equation and coefficient below was copied from a document that was opened in this research session, or is marked otherwise. Each source carries an access level:

| Level | Meaning |
|---|---|
| **full text read** | The whole paper or release was opened and the quoted lines were read in it (scans were checked on the page image where the text layer was garbled). |
| **secondary, full text read** | The numbers come from a different document that quotes the source. The primary was not opened. |
| **abstract only** | Only the abstract was read. |
| **bibliographic record only** | Only a catalogue record (Crossref) was seen. |
| **from memory** | Not looked up. Not to be coded without a check. |

Where a secondary copy had a typo or a lost sign, the page says so and states how it was resolved. Two such resolutions (the sign of the constant term in the quartz equation, and the form of the last term in the amorphous silica polynomial) rest on numerical cross-checks, not on the primary text. They are listed again under "Unresolved".

## Source overview

| Key | Source | Used for | Access level |
|---|---|---|---|
| [FR1977] | Fournier and Rowe 1977, *Am. Mineral.* 62, 1052-1056 | amorphous silica, 0 to 250 °C | **full text read** (society PDF, scan checked) |
| [FP1982] | Fournier and Potter 1982, *Geochim. Cosmochim. Acta* 46, 1969-1973 | quartz solubility vs specific volume | **bibliographic record only** for the paper; coefficients **secondary, full text read** via [WS1983] |
| [WS1983] | Witcher and Stone 1983, Arizona Solar Energy Commission report, OSTI 6691452 | carrier of the FP1982 coefficients (Table 3, page image read) | full text read (a secondary document) |
| [Manning1994] | Manning 1994, *Geochim. Cosmochim. Acta* 58, 4831-4839 | quartz solubility at 5 to 20 kbar, 500 to 900 °C | **full text read** (abstract page image, body text) |
| [GA2000] | Gunnarsson and Arnórsson 2000, *Geochim. Cosmochim. Acta* 64, 2295-2307 | amorphous silica polynomial | **bibliographic record only** for the paper; polynomial **secondary, full text read** via [Bowman2026] |
| [Bowman2026] | Bowman et al. 2026, *Front. Earth Sci.*, doi:10.3389/feart.2025.1706071 (open access) | carrier of the GA2000 polynomial | full text read (a secondary document) |
| [IF97] | IAPWS R7-97(2012), Revised Release on the IAPWS Industrial Formulation 1997 | region 1 volume, region 4 saturation | **full text read** (release PDF from the IAPWS site) |
| [NIST] | NIST Chemistry WebBook, fluid properties for water (IAPWS-95 based) | check values for IF97 code | data pages queried and read |
| [PB1982] | Plummer and Busenberg 1982, *Geochim. Cosmochim. Acta* 46, 1011-1040 | calcite log K(T) | **bibliographic record only** for the paper; coefficients **secondary, full text read** via [FP1983] |
| [FP1983] | Fleming and Plummer 1983, USGS Water-Resources Investigations Report 83-4236 | carrier of the calcite coefficients (mineral data file) | full text read (a secondary document) |
| [SC1994] | Simmons and Christenson 1994, *Am. J. Sci.* 294, 361-400 | boiling and calcite | **full text read** (scan supplied by the maintainer; findings in `veins-vugs.md` section 6) |
| [McNamara2016] | McNamara, Lister, Prior 2016, *J. Volcanol. Geotherm. Res.*, doi:10.1016/j.jvolgeores.2016.04.042 | what [SC1994] is cited for | full text read (accepted manuscript) |
| [Tester2006] | Tester et al. 2006, *The Future of Geothermal Energy*, MIT / INL/EXT-06-11746 (OSTI 911903) | geothermal gradient range | full text read for the quoted lines |
| [YB2014] | Yardley and Bodnar 2014, *Fluids in the Continental Crust*, Geochemical Perspectives 3(1) | hydrostatic vs lithostatic fluid pressure; CO2 and silica | full text read for the quoted passages |
| [HB] | Handbook of Mineralogy (Mineral Data Publishing) entries for celestine, baryte, dolomite | lattice constants, space groups | full text read (page image for dolomite) |
| [Miyake1978] | Miyake et al. 1978, *Am. Mineral.* 63, 506-510 | barite and celestite structure, axis setting | **full text read** (page image of the first page) |

## 1. Amorphous silica

### Fournier and Rowe 1977 [FR1977], full text read

Experiments in an Inconel bomb, 180 to 382 °C and 200 to 1379 bar, with silica gel and vitreous silica. Equations as printed in the paper (C is mg SiO2 per kg water, T in K):

- Along the vapour-pressure curve, 0 to 250 °C (eq. 2): `log C = -731/T + 4.52`. Errors of the regressed slope and intercept: 21 and 0.01 (read from the scan's text layer, "t2l"); R^2 = 0.998.
- At a constant 1034 bar, 0 to 380 °C (eq. 1): `log C = -810/T + 4.82`. Errors 6 and 0.01; R^2 = 0.998. (The abstract's OCR text reads "-8102"; the body text and the later use of 810 in eq. 3 show it is `-810/T`.)
- Differential heat of solution at 1034 bar: 3.71 ± 0.05 kcal/mol (15.5 kJ/mol); differential entropy 13.9 ± 0.05 cal/(mol K).
- Maximum solubility at the vapour pressure of the solution: 1660 mg/kg at 340 °C; extrapolated solubility at the critical point 890 mg/kg.
- Above 300 °C the vapour-pressure values were obtained from the 1034 bar runs by extrapolation along isotherms plotted against solvent density.

### Gunnarsson and Arnórsson 2000 [GA2000], polynomial via [Bowman2026]

The paper itself was not opened. Bowman et al. (2026, open access, eq. 6) quote it for 0 to 350 °C at saturation pressure, reaction `SiO2 + 2 H2O = H4SiO4`, T in K:

```
log K = -8.476 - 485.24/T - 2.268e-6 * T^2 + 3.068 * log10(T)
```

Important: the secondary prints the third term as `2.268E-6 / T^2`. That reading gives log K = -2.51 (185 mg/kg) at 25 °C, which contradicts [FR1977] (117 mg/kg), the value of 116 ppm quoted in `formation.md` from Rimstidt 1997, and log K = -2.70 from Thermoddem. Multiplying by `T^2` gives log K = -2.714 (116.2 mg/kg) and fits all three. The `T^2` form is therefore what this page uses, but it is an inference; the primary should be checked before coding. A full-text search index for the primary lists the number 485.24, so at least that coefficient is in the paper.

Comparison, computed (mg/kg SiO2, mass fraction of SiO2 = `10^logK * 60.08 * 1000`):

| T (°C) | repo van't Hoff (`chemistry.ts`) | GA2000 polynomial | FR1977 | repo / FR1977 |
|---|---|---|---|---|
| 25 | 119.9 | 116.2 | 117.0 | 1.025 |
| 50 | 197.2 | 183.3 | 181.1 | 1.089 |
| 75 | 302.0 | 270.5 | 263.2 | 1.147 |
| 100 | 436.9 | 377.6 | 363.9 | 1.201 |
| 125 | 603.3 | 502.8 | 483.1 | 1.249 |
| 150 | 802.0 | 642.7 | 620.1 | 1.293 |
| 200 | 1294.9 | 947.0 | 944.1 | 1.372 |
| 250 | 1907.8 | 1245.1 | 1326.5 | 1.438 |

Reading: the current van't Hoff law overestimates by 15 % at 75 °C and 20 % at 100 °C (this confirms the note in `chemistry.ts`). FR1977 and the GA2000 polynomial agree within 4 % from 0 to 200 °C and differ by 6 % at 250 °C, so FR1977 is a good stand-in for the polynomial in the 25 to 200 °C range. The roadmap's plan to join FR1977 to the current law at 75 °C is not continuous as it stands: at 75 °C the current law is 14.7 % above FR1977, so a join needs a blend or a rescale, not a switch. This is a design point for the coding step, not a finding about the sources.

Enthalpy implied by the polynomial (derived, `dH = ln10 R T^2 dlogK/dT`): 14.6 kJ/mol at 25 °C, 14.3 kJ/mol at 100 °C. The repo uses 15.95 kJ/mol (Thermoddem value quoted in `formation.md`). The two differ by 9 % at 25 °C. The PHREEQE-era mineral file [FP1983] lists silica gel with log K = -2.70 and dH = 5.50 kcal/mol (23.0 kJ/mol), an older and clearly different value; it is not used.

## 2. Quartz solubility and the pressure effect

### Fournier and Potter 1982 [FP1982]

Form (from [WS1983] Table 3 and the description in [Manning1994]): `log m = A + B log V + C (log V)^2`, with m the molality of dissolved silica, V the specific volume of pure water in cm^3/g, T in K:

```
A = -4.66206 + 0.0034063 T + 2179.7/T - 1.1292e6/T^2 + 1.3543e8/T^3
B = -0.0014180 T - 806.97/T
C = 3.9465e-4 T
```

Stated range: 25 to 900 °C, pressure up to 10,000 bar (title of the paper, bibliographic record). [Manning1994] says the equation was fitted to 10 kbar, is strongly weighted by the data of Anderson and Burnham (1965), and does not reproduce data beyond about 10 kbar. FP1982 suggested that isotherms turn nonlinear at water densities below 0.322 g/cm^3 (about 3.1 cm^3/g); that region is irrelevant here (V is 1.0 to 1.2 cm^3/g).

Reading problems in the secondary and how they were resolved:

1. The printed table in [WS1983] shows `A = 4.66206 + 0.0034063 T + ...` with a plus sign. With a plus sign the equation gives log m = +5.4 at 25 °C, which is impossible. With a minus sign the values are close to those of [Manning1994] and Rimstidt 1997 (table below). The leading constant is taken as **negative**. This is a numerical inference; the primary was not opened.
2. The exponents on the `1/T^2` and `1/T^3` terms are 6 and 8 in the page image of [WS1983] (the text layer lost them).
3. Units: log m is log10 of mol/kg and V is in cm^3/g. Both follow from the cross-check below (V near 1 and log m near -3.9 to -2.4).

Cross-check, log10 m (mol/kg) for pure water at saturation pressure, V from IF97 region 1 at Psat:

| T (°C) | FP1982 (as read) | Manning 1994 eq. | Rimstidt 1997 |
|---|---|---|---|
| 25 | -3.933 | -4.003 | -3.739 |
| 100 | -3.103 | -3.060 | -2.992 |
| 150 | -2.683 | -2.690 | -2.642 |
| 200 | -2.358 | -2.403 | -2.365 |

In ppm SiO2: FP1982 gives 7.0, 14.0, 47.5, 124.8, 263.3 at 25, 50, 100, 150, 200 °C; Rimstidt (used in the repo) gives 11.0, 21.2, 61.1, 137.1, 259.1. So FP1982 sits 36 % below Rimstidt at 25 °C and 1.6 % above at 200 °C. This is why the roadmap uses FP1982 only as a **ratio** against its own value at saturation pressure and never as an absolute: the absolute level is Rimstidt's.

### Manning 1994 [Manning1994], range note

Quartz solubility measured at 5 to 20 kbar and 500 to 900 °C with rapid quench. From the abstract (read on the page image):

```
log K = 4.2620 - 5764.2/T + 1.7513e6/T^2 - 2.2869e8/T^3
        + [2.8454 - 1006.9/T + 3.5689e5/T^2] * log10(rho_H2O)
```

with `log K = log m(SiO2,aq)`, T in K and rho the density of H2O in g/cm^3 (Manning used the Halbach and Chatterjee 1982 equation of state; this page uses IF97 density for the comparisons). Isothermal log m is linear in log rho between 200 and 900 °C; the paper says the equation reproduces data from 25 °C and 1 bar to the conditions of the study and can be extrapolated beyond 20 kbar if the linearity holds. At 25 °C and 1 bar the paper states log K = -4.003 (5.9 mg/kg).

When it applies: deep crustal and upper mantle fluids, 500 to 900 °C and kilobar pressures. It is not for the geode work (below 250 °C and below 500 bar), where FP1982 is the pressure term and Rimstidt the absolute level. As a check, the Manning equation with IF97 densities gives pressure ratios close to FP1982 (next section): +1.6, +3.9, +7.7 % at 25 °C and 100, 250, 500 bar, against +1.4, +3.5, +6.9 % from FP1982; at 200 °C +1.7, +4.5, +8.9 % against +1.7, +4.6, +9.0 %. The two independent fits agree to within 1 percentage point at 500 bar, which supports using the FP1982 ratio as read here.

### Pressure effect on quartz solubility (computed)

Method: for each temperature T, `c(T, P) / c(T, Psat) = 10^( logm_FP(T, V(T, P)) - logm_FP(T, V(T, Psat)) )`, with `logm_FP` the FP1982 equation above and V = 1000 * v from IF97 region 1 (section 3), P in bar, v in m^3/kg. Psat is the IF97 region 4 value (0.0317, 0.1235, 1.0142, 4.761, 15.547 bar at 25, 50, 100, 150, 200 °C). At 25 and 50 °C, "1 bar" is within 0.1 % of the Psat column in volume, so only the Psat column is shown. The numbers were produced by a throwaway script outside the repo; the implementation in step "pressure" should reproduce them (see the test values in section 3).

Ratio c(T, P) / c(T, Psat), and the increase in percent:

| T (°C) | V at Psat (cm^3/g) | 100 bar | 250 bar | 500 bar |
|---|---|---|---|---|
| 25 | 1.00301 | 1.0141 (+1.41 %) | 1.0349 (+3.49 %) | 1.0688 (+6.88 %) |
| 50 | 1.01214 | 1.0129 (+1.29 %) | 1.0320 (+3.20 %) | 1.0631 (+6.31 %) |
| 100 | 1.04346 | 1.0129 (+1.29 %) | 1.0320 (+3.20 %) | 1.0627 (+6.27 %) |
| 150 | 1.09050 | 1.0145 (+1.45 %) | 1.0366 (+3.66 %) | 1.0714 (+7.14 %) |
| 200 | 1.15651 | 1.0172 (+1.72 %) | 1.0460 (+4.60 %) | 1.0903 (+9.03 %) |

V(T, P) used (cm^3/g): at 100, 250, 500 bar: 25 °C 0.99854, 0.99208, 0.98190; 50 °C 1.00775, 1.00140, 0.99139; 100 °C 1.03850, 1.03131, 1.02013; 150 °C 1.08422, 1.07492, 1.06078; 200 °C 1.14818, 1.13463, 1.11486.

Reading: the effect is 1.3 to 1.7 % per 100 bar at low pressure and 6 to 9 % at 500 bar. The roadmap sentence "a few percent" holds up to about 250 bar and is closer to "up to 9 %" at 500 bar, 200 °C. Hydrostatic pressure at 2 km depth is about 200 bar, so the pressure term is a few percent for realistic geode depths. These ratios are only as good as the FP1982 reading; the independent Manning check above agrees.

## 3. IAPWS-IF97, regions 1 and 4

Source: IAPWS R7-97(2012), full text read from the release PDF (August 2007 revision text, page numbers 7 to 8 for region 1, 34 to 35 for region 4). All coefficients below were extracted from that PDF by script and then used to reproduce the release's own verification tables (next subsections); no number was typed by hand.

### Region 4: saturation pressure, eqs. (29b) and (30), Table 34

With `p* = 1 MPa`, `T* = 1 K`, T in K, p in MPa:

```
theta = T/T* + n9 / ( T/T* - n10 )
A = theta^2 + n1 theta + n2
B = n3 theta^2 + n4 theta + n5
C = n6 theta^2 + n7 theta + n8
ps / p* = [ 2C / ( -B + sqrt(B^2 - 4 A C) ) ]^4
```

| i | n_i | i | n_i |
|---|---|---|---|
| 1 | 0.11670521452767e4 | 6 | 0.14915108613530e2 |
| 2 | -0.72421316703206e6 | 7 | -0.48232657361591e4 |
| 3 | -0.17073846940092e2 | 8 | 0.40511340542057e6 |
| 4 | 0.12020824702470e5 | 9 | -0.23855557567849 |
| 5 | -0.32325550322333e7 | 10 | 0.65017534844798e3 |

Valid from the triple point to the critical point; the release says it can be extrapolated to 273.15 K, so the range is 273.15 K <= T <= 647.096 K. Test values (Table 35): T = 300 K gives ps = 0.353658941e-2 MPa; 500 K gives 0.263889776e1 MPa; 600 K gives 0.123443146e2 MPa. The implementation used for this page reproduces all three to the printed digits (0.0035365894, 2.6388978, 12.344315). The saturation-temperature backward equation (eq. 31) is in the same release if a boiling-point lookup is needed; it is not copied here.

### Region 1: specific volume, eq. (7), Table 2

Region 1 is compressed liquid water: 273.15 K <= T <= 623.15 K and ps(T) <= p <= 100 MPa. The basic equation is the dimensionless Gibbs energy

```
gamma(pi, tau) = sum_{i=1..34} n_i (7.1 - pi)^I_i (tau - 1.222)^J_i
pi = p / 16.53 MPa,  tau = 1386 K / T,  R = 0.461526 kJ/(kg K)
```

Specific volume (Table 3 of the release): `v = (R T / p) * pi * gamma_pi`, with

```
gamma_pi = - sum n_i I_i (7.1 - pi)^(I_i - 1) (tau - 1.222)^J_i
```

(p in kPa and R in kJ/(kg K) give v in m^3/kg.)

| i | I | J | n_i |
|---|---|---|---|
| 1 | 0 | -2 | 0.14632971213167 |
| 2 | 0 | -1 | -0.84548187169114 |
| 3 | 0 | 0 | -0.37563603672040e1 |
| 4 | 0 | 1 | 0.33855169168385e1 |
| 5 | 0 | 2 | -0.95791963387872 |
| 6 | 0 | 3 | 0.15772038513228 |
| 7 | 0 | 4 | -0.16616417199501e-1 |
| 8 | 0 | 5 | 0.81214629983568e-3 |
| 9 | 1 | -9 | 0.28319080123804e-3 |
| 10 | 1 | -7 | -0.60706301565874e-3 |
| 11 | 1 | -1 | -0.18990068218419e-1 |
| 12 | 1 | 0 | -0.32529748770505e-1 |
| 13 | 1 | 1 | -0.21841717175414e-1 |
| 14 | 1 | 3 | -0.52838357969930e-4 |
| 15 | 2 | -3 | -0.47184321073267e-3 |
| 16 | 2 | 0 | -0.30001780793026e-3 |
| 17 | 2 | 1 | 0.47661393906987e-4 |
| 18 | 2 | 3 | -0.44141845330846e-5 |
| 19 | 2 | 17 | -0.72694996297594e-15 |
| 20 | 3 | -4 | -0.31679644845054e-4 |
| 21 | 3 | 0 | -0.28270797985312e-5 |
| 22 | 3 | 6 | -0.85205128120103e-9 |
| 23 | 4 | -5 | -0.22425281908000e-5 |
| 24 | 4 | -2 | -0.65171222895601e-6 |
| 25 | 4 | 10 | -0.14341729937924e-12 |
| 26 | 5 | -8 | -0.40516996860117e-6 |
| 27 | 8 | -11 | -0.12734301741641e-8 |
| 28 | 8 | -6 | -0.17424871230634e-9 |
| 29 | 21 | -29 | -0.68762131295531e-18 |
| 30 | 23 | -31 | 0.14478307828521e-19 |
| 31 | 29 | -38 | 0.26335781662795e-22 |
| 32 | 30 | -39 | -0.11947622640071e-22 |
| 33 | 31 | -40 | 0.18228094581404e-23 |
| 34 | 32 | -41 | -0.93537087292458e-25 |

Test values (Table 5 of the release, v in m^3/kg), reproduced by the implementation to the printed digits:

| T (K) | p (MPa) | v from the release | v from the implementation |
|---|---|---|---|
| 300 | 3 | 0.100215168e-2 | 0.0010021516797 |
| 300 | 80 | 0.971180894e-3 | 0.00097118089402 |
| 500 | 3 | 0.120241800e-2 | 0.0012024180034 |

For boiling work note the region 1 range ends at the saturation line: below Psat the liquid is metastable and the volume formula does not apply.

### NIST WebBook check values (for tests later)

The WebBook fluid-property tables for water (formulation IAPWS-95) were queried for isotherms with pressure in bar and specific volume in m^3/kg (reciprocal of the density column). IF97 region 1 agrees with these to 0.0013 % or better at all 15 points tried (25 to 200 °C; 100, 250, 500 bar), so a test tolerance of 1e-5 relative is safe; 1e-4 leaves margin.

| T (°C) | P (bar) | Psat(T) (bar), NIST | v liquid (m^3/kg), NIST | IF97 minus NIST |
|---|---|---|---|---|
| 25 | 1 | 0.03169929 | 0.001002962 | -0.0001 % |
| 50 | 100 | 0.1235195 | 0.001007752 | -0.0001 % |
| 100 | 250 | 1.014180 | 0.001031305 | +0.0005 % |
| 150 | 500 | 4.761645 | 0.001060787 | -0.0004 % |
| 200 | 500 | 15.54928 | 0.001114864 | -0.0005 % |

Saturated liquid volume, for the Psat column: 25 °C 0.001003006, 50 °C 0.001012150, 100 °C 0.001043461, 150 °C 0.001090503, 200 °C 0.001156526 m^3/kg. IF97 region 4 against NIST Psat: 100 °C identical to the printed digits; 25 °C 0.031697 vs 0.03169929 (0.007 %); 150 °C 4.761014 vs 4.761645 bar (0.013 %); 200 °C 15.546719 vs 15.54928 (0.016 %). Psat tests should therefore use the release's own Table 35 values (exact), and use NIST for Psat only with a tolerance of about 2e-4 relative.

## 4. Calcite solubility

### Plummer and Busenberg 1982 [PB1982]

The paper (0 to 90 °C, calcite, aragonite and vaterite in CO2-H2O solutions) was not opened; only its Crossref record was seen. The coefficients were read in [FP1983], the PHRQINPT/PHREEQE mineral data file (Attachment E, and the worked examples), which lists calcite as `CaCO3 = Ca2+ + CO3^2-` with log K(25 °C) = -8.480, dH = -2.297 kcal/mol and an analytical expression with these five numbers:

```
log K_calcite = -171.9065 - 0.077993 T + 2839.319 / T + 71.595 log10(T)      (T in K)
```

(the aragonite line in the same file is `-171.9773, -0.077993, 2903.293, 71.595`). The printed equation in the report lost its formatting in the text layer, so the position of each term was checked numerically: the form above gives log K = -8.4798 at 25 °C, equal to the tabulated -8.480. It also gives -8.381 at 0 °C, -8.663 at 50 °C, -8.927 at 75 °C and -9.122 at 90 °C, a retrograde trend (log K falls as T rises). The report does not name the source of the numbers; the match to the paper itself is not confirmed here. Range: 0 to 90 °C (title of [PB1982]). Beyond 90 °C the expression is an extrapolation; for 140 to 300 °C boiling systems a different source is needed (unresolved).

The same file gives, for later mineral work and as an old secondary check only: celestite log K(25 °C) = -6.578, dH = +0.228 kcal/mol; barite log K = -9.978, dH = +6.141 kcal/mol; dolomite log K = -17.09, dH = -9.436 kcal/mol (column meanings: log K at 25 °C, then the van't Hoff dH in kcal/mol, as the report's input description states). By the van't Hoff sign, celestite solubility is nearly flat with temperature and barite solubility rises with temperature. These are 1983 database values, not a verified source for the mineral table.

CO2 dependence: the same file has a CO2 gas entry with analytical constants `108.3865, 0.01985076, -6919.53, -40.45154, 669365.0` for log K_H(T) (log K at 25 °C -1.468, dH -4.776 kcal/mol), in the five-term form `A1 + A2 T + A3/T + A4 log10 T + A5/T^2`. Reading the five terms in that order was not verified numerically against a known Henry constant, so it is listed here for orientation only.

## 5. Boiling: calcite and silica

### Simmons and Christenson 1994 [SC1994]

Reference: Simmons S.F., Christenson B.W. (1994) Origins of calcite in a boiling geothermal system. *American Journal of Science* 294, 361-400. Now read in full from a scan the maintainer supplied; the findings (platy calcite from CO2 loss within a few hundred metres above first boiling, the saturation path during boiling, retrograde solubility) are in `veins-vugs.md` section 6 and are not repeated here. The paper confirms the CO2-loss mechanism below (eq. 6, p. 390) but a steam-fraction, CO2-partitioning or pH-shift formula usable in the sim was not found in the pages read. The paragraphs below were written before it was read.

What a secondary full text says (McNamara et al. 2016, accepted manuscript, lines 95 to 106): calcite is usually found in geothermal systems at about 140 to 300 °C where fluids have high dissolved CO2, and its precipitation is controlled dominantly by the movement of CO2 in the reservoir, as governed by boiling, dilution and condensation, and to a lesser extent by pH, temperature and aqueous calcium activity (citing Simmons and Christenson 1994 and Fournier 1985).

What an open review says about the CO2 and silica coupling (Yardley and Bodnar 2014, section on Si): dissolved CO2 lowers the activity of water and so inhibits solvated aqueous silica; if CO2-bearing fluids exsolve gas on pressure drop they become silica-undersaturated and dissolve additional quartz. This runs against a pure "steam loss concentrates silica" picture and needs to be kept in mind before the roadmap's boiling rule is coded.

From memory only, not verified and not to be coded: the textbook mechanism is that boiling removes CO2 into the vapour, raises pH, and drives calcite supersaturation; it also cools the liquid to the boiling-point curve and concentrates silica by the steam fraction, so amorphous silica can precipitate when concentration exceeds its solubility at the cooler temperature. The quantities needed (steam fraction from enthalpy balance, CO2 partitioning coefficient, pH shift) were not found in an opened source. IF97 regions 1 and 4 do not give enthalpies; the steam fraction by adiabatic flash would need the enthalpy relations of regions 1 and 2 as well (not opened for this step).

## 6. Depth, temperature and fluid pressure

### Geothermal gradient range [Tester2006]

From *The Future of Geothermal Energy* (MIT-led panel, INL/EXT-06-11746), full text read for the lines quoted:

- Section 2.2.2: the mean thermal gradient of the sedimentary section ranges "from less than 15 °C/km to more than 50 °C/km on a regional basis"; within one well it can vary by up to a factor of 5 or more with lithology.
- Appendix A (glossary): the gradient "averages 25 to 30 °C/km in normal regions" and "can be several times larger in high-grade geothermal regions".

Use: the roadmap range of 15 to 60 °C/km with a default of 30 is within and slightly above this source (it says 15 to more than 50, mean 25 to 30). A default of 25 to 30 is supported; 60 as an upper dial limit is not a figure from this source.

### Hydrostatic and lithostatic pressure

[YB2014] (open access, full text read for the quoted passages) defines the two end members qualitatively: where permeability is connected to the surface, fluid pressure is hydrostatic, "defined by the weight of the overlying column of water"; where pores and fractures collapse (high temperature, weak rocks, devolatilisation), fluid pressure approaches lithostatic and the fluid is "overpressured" relative to hydrostatic. The paper gives no numeric gradient. The numbers below are derived from `P = rho g z` with g = 9.80665 m/s^2, not from a source:

- Hydrostatic, rho_w = 1000 kg/m^3: 9.81 MPa/km (98.1 bar/km). A column of warm water is slightly lighter, so this is an upper estimate for hot fluids.
- Lithostatic, rho_rock = 2700 kg/m^3 (an assumed typical crustal density, **from memory**): 26.5 MPa/km, a ratio of 2.7 to the hydrostatic gradient. With 2500 to 2800 kg/m^3 the ratio is 2.5 to 2.8. The roadmap's "1 to about 2.6" for the fluid pressure ratio sits in this range.
- The 1 bar surface term in the roadmap's `P = 1 bar + rho_w g z` is atmospheric pressure at the surface.

## 7. Lattice constants and axis settings

Space-group settings matter because the same crystal is indexed differently in Pnma and in Pbnm (the old setting). Both are the same group (no. 62); the axes are permuted.

### Barite (BaSO4) and celestine (SrSO4)

[HB] (Pnma setting, Z = 4):

| Mineral | a (Å) | b (Å) | c (Å) | Source detail |
|---|---|---|---|---|
| Barite | 8.884(2) | 5.457(3) | 7.157(2) | Handbook entry `baryte`, space group Pnma |
| Celestine | 8.359 | 5.352 | 6.866 | Handbook entry `celestine`, space group Pnma; no standard deviations printed |

[Miyake1978] (full text, first page image): refinements of natural crystals (barite from Tamagawa, Japan; celestite from Clay Center, Ohio) in space group **Pbnm**, Z = 4, with cell dimensions from powder diffraction:

| Mineral | a (Å) | b (Å) | c (Å) |
|---|---|---|---|
| Barite | 7.157(2) | 8.884(2) | 5.457(3) |
| Celestite | 6.870(3) | 8.371(3) | 5.355(2) |

Axis map, checked on barite where both sources give the same crystal: the Pbnm cell (a, b, c) = (7.157, 8.884, 5.457) becomes the Pnma cell (a, b, c) = (8.884, 5.457, 7.157), that is `a_Pnma = b_Pbnm`, `b_Pnma = c_Pbnm`, `c_Pnma = a_Pbnm`. The Miyake celestite cell maps to a = 8.371, b = 5.355, c = 6.870 in Pnma, which differs by 0.1 to 0.2 % from the Handbook's 8.359, 5.352, 6.866 (different crystals and measurement). Use one source consistently; the Handbook values are in the Pnma setting directly.

A plane index changes with the setting: `(h k l)_Pnma = (l h k)_Pbnm`. So `{210}` in Pnma is `{021}` in Pbnm.

What this means for `{210}` (computed from the cells, not read from a source): in the Pnma cell, the two faces (210) and (2-10) have normals 78.3° apart for barite (a = 8.884, b = 5.457) and 76.0° for celestine (Handbook cell). If the same Miller indices are applied to the Pbnm axes (a = 7.157, b = 8.884) the angle comes out at 44.0° for barite, a very different prism. The Handbook lists `{210}` as a main form and a good cleavage for both minerals and gives its cell in Pnma. Whether the Handbook's form indices are in the same setting as its printed cell was not independently checked here; the match with the barite prism angle of about 78° that I remember from the literature (from memory, unverified) suggests they are. The coding step should pick one cell and one index set, document it, and test that the `{210}` face normals use the Pnma `a` and `b` as listed above.

The Handbook gives for both minerals the optical orientation X = c, Y = b, Z = a in the Pnma setting, and says celestine forms a series with barite.

### Dolomite (CaMg(CO3)2)

[HB], hexagonal axes, space group R-3 (point group -3 confirmed on the page image; the text layer drops the overbar), Z = 3 (hexagonal cell): **a = 4.812(1) Å, c = 16.020(3) Å**. Handbook gives the crystal form as {10-11} rhombohedron and {11-20}, perfect cleavage on {10-11}. The Handbook's references for the cell are Effenberger, Mereiter and Zemann 1981 (*Z. Kristallogr.* 156, 233-243) and Howie and Broadhurst 1958; neither was opened. The rhombohedral face indexing in older handbooks ({10-11}) and in structure-based work ({10-14}, the cleavage rhomb of calcite and dolomite) differ by a cell-choice convention; this was not checked and should be settled in the coding step before the dolomite shape table is written.

No celestine or barite structure from a primary paper other than [Miyake1978] was opened.

## Unresolved and unverified

1. **FP1982 sign of the constant term.** The only copy opened prints `+4.66206`. The negative sign is inferred from agreement with Manning and Rimstidt. Open the paper (or another quoting source) before coding.
2. **GA2000 last-term form.** The open quoting source prints `-2.268E-6 / T^2`; `* T^2` fits all other data and is used here. The primary should be checked. The polynomial's validity of 0 to 350 °C is from the paper's title.
3. **Plummer and Busenberg 1982.** Coefficients come from a 1983 USGS database file, not the paper. Applies 0 to 90 °C only. No source was found for calcite at 140 to 300 °C, which is the range of the boiling work.
4. **Simmons and Christenson 1994.** Not obtained. No numbers (calcite fractions, CO2 contents, steam fractions) are verified. The boiling rule in the roadmap rests on a one-sentence secondary citation and on memory.
5. **Boiling enthalpy balance.** Not researched here. IF97 regions 2 and the enthalpy relations of regions 1 and 4 would be needed for a steam fraction; they are in the same release but were not extracted.
6. **Geothermal gradient upper bound.** The source gives 15 to more than 50 °C/km with a mean of 25 to 30; the 60 °C/km upper bound in the roadmap has no source here.
7. **Lithostatic rock density** (2700 kg/m^3) is from memory.
8. **Barite and celestine {210} setting.** The cell values are verified in both settings; the setting of the Handbook's form indices was inferred from the prism angle, which itself is from memory.
9. **Dolomite rhombohedron indexing** ({10-11} against {10-14}) was not checked.
10. **Mineral solubility trends** for celestine and barite (the roadmap's "from memory" item) only have the 1983 database values above; no primary source was opened.

## References

- [Bowman2026] Bowman et al. (2026) Physicochemical kinetic reactive transport modeling in quartz arenite: implications on geothermal potential. *Frontiers in Earth Science*. doi:10.3389/feart.2025.1706071 (open access, opened; used only for the GA2000 equation)
- [FP1982] Fournier R.O., Potter R.W. II (1982) An equation correlating the solubility of quartz in water from 25° to 900°C at pressures up to 10,000 bars. *Geochim. Cosmochim. Acta* 46, 1969-1973. doi:10.1016/0016-7037(82)90135-1 (bibliographic record only)
- [FR1977] Fournier R.O., Rowe J.J. (1977) The solubility of amorphous silica in water at high temperatures and high pressures. *American Mineralogist* 62, 1052-1056. (full text read, society PDF)
- [FP1983] Fleming G.W., Plummer L.N. (1983) PHRQINPT, an interactive computer program for constructing input data sets to the geochemical simulation program PHREEQE. USGS Water-Resources Investigations Report 83-4236. doi:10.3133/wri834236 (full text read)
- [GA2000] Gunnarsson I., Arnórsson S. (2000) Amorphous silica solubility and the thermodynamic properties of H4SiO4 in the range of 0 to 350 °C at Psat. *Geochim. Cosmochim. Acta* 64, 2295-2307. doi:10.1016/S0016-7037(99)00426-3 (bibliographic record only; same item as [Gunnarsson2000] in `formation.md`)
- [HB] Anthony J.W., Bideaux R.A., Bladh K.W., Nichols M.C., *Handbook of Mineralogy*, Mineral Data Publishing, entries for celestine, baryte, dolomite (full text read)
- [IF97] IAPWS (2007, revision of 1997) R7-97(2012), Revised Release on the IAPWS Industrial Formulation 1997 for the Thermodynamic Properties of Water and Steam. https://iapws.org/ (full text read)
- [Manning1994] Manning C.E. (1994) The solubility of quartz in H2O in the lower crust and upper mantle. *Geochim. Cosmochim. Acta* 58, 4831-4839. doi:10.1016/0016-7037(94)90214-3 (full text read)
- [McNamara2016] McNamara D.D., Lister A., Prior D.J. (2016) Calcite sealing in a fractured geothermal reservoir: insights from combined EBSD and chemistry mapping. *J. Volcanol. Geotherm. Res.* doi:10.1016/j.jvolgeores.2016.04.042 (accepted manuscript, read)
- [Miyake1978] Miyake M., Minato I., Morikawa H., Iwai S. (1978) Crystal structures and sulphate force constants of barite, celestite, and anglesite. *American Mineralogist* 63, 506-510. (full text read, first page checked as image)
- [NIST] NIST Chemistry WebBook, thermophysical properties of fluid systems, water. https://webbook.nist.gov/chemistry/fluid/ (queried)
- [PB1982] Plummer L.N., Busenberg E. (1982) The solubilities of calcite, aragonite and vaterite in CO2-H2O solutions between 0 and 90 °C, and an evaluation of the aqueous model for the system CaCO3-CO2-H2O. *Geochim. Cosmochim. Acta* 46, 1011-1040. doi:10.1016/0016-7037(82)90056-4 (bibliographic record only)
- [SC1994] Simmons S.F., Christenson B.W. (1994) Origins of calcite in a boiling geothermal system. *American Journal of Science* 294, 361-400. (full text read, scan supplied by the maintainer)
- [Tester2006] Tester J.W. et al. (2006) *The Future of Geothermal Energy: Impact of Enhanced Geothermal Systems (EGS) on the United States in the 21st Century*. MIT; INL/EXT-06-11746; doi:10.2172/911903 (full text read for the quoted lines)
- [WS1983] Witcher J.C., Stone C. (1983) A CO2-silica geothermometer for low temperature geothermal resource assessment, with application to resources in the Safford Basin, Arizona. Arizona Solar Energy Commission. doi:10.2172/6691452 (full text read; Table 3 page image checked)
- [YB2014] Yardley B.W.D., Bodnar R.J. (2014) Fluids in the continental crust. *Geochemical Perspectives* 3(1). doi:10.7185/geochempersp.3.1 (read for the quoted passages)
- Rimstidt 1997 and the other keys used in passing are in `formation.md`.
