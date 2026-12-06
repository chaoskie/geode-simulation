# Heat treatment of amethyst and smoky quartz (issue 8)

What the renderer shows for `heatTreatmentC` (`src/render/heat.ts`), and where each number comes from. Display only: heating a finished stone does not change the simulation.

## Sources

| Key | What it says | Status |
|---|---|---|
| [Cheng2020] Cheng R., Guo Y. (2020) *Sci. Rep.* 10, 14927, doi:10.1038/s41598-020-71786-1 | Amethyst heated in air in 20 °C steps from 300 to 600 °C, 10 min per step, buried in quartz powder, cooled at 1.5 °C/min. Colour does not change significantly below 360 °C. Violet starts to fade at 380 °C. The 545 nm band (charge transfer Fe3+ and O2-) has almost gone and the stone is almost colourless at 420 °C. Light green at 420 to 440 °C (prasiolite stage, colour centre most unstable at 420 °C). Yellow above 440 °C, deepening with temperature. Best citrine near 560 °C (most "fancy intense" samples at 560 and 600 °C). A sample heated to 400, 500 and 600 °C was light violet, yellow and milky white. Above the alpha to beta transition (573 °C) the colour centre is destroyed for good and gamma irradiation no longer restores it. The stronger the initial colour, the larger the colour change. Cites Czaja: Moessbauer found only Fe3+ in both prasiolite and amethyst. | Opened and read for this note (the open access article text). |
| Wikipedia "Prasiolite", "Citrine", "Smoky quartz", "Amethyst" | Secondary source. Most amethyst turns yellow, orange or brown when heated, some turns green; prasiolite production began with amethyst from the Montezuma mine, Minas Gerais, Brazil, heated to about 400 to 500 °C. Heat-treated amethyst colour comes from Fe oxides (hematite, goethite) from the original iron. Amethyst loses its violet above about 200 to 300 °C (this disagrees with Cheng2020, who saw no change below 360 °C; sample dependent). Smoky quartz fades above about 200 to 300 °C and can turn pale yellow. | Opened and read. Secondary, so used only where nothing better was found. |

Not verified, from memory only (do not rely on them): Rossman's work on Fe3+ sites in amethyst (Cheng2020 cites it: violet only where specific sites hold Fe3+); Lehmann and Bambauer (1973) on the Fe centres; Nassau's heat treatment tables for amethyst, citrine and smoky quartz. I did not open these. The smoky bleaching range below is therefore only the Wikipedia range.

## What the code does

`heatColour(tC)` returns four shares:

| Temperature | Amethyst left | Smoky left | Green (prasiolite) | Yellow (citrine) |
|---|---|---|---|---|
| 0 (off) | 1 | 1 | 0 | 0 |
| up to 200 | 1 | 1 | 0 | 0 |
| 200 to 300 | 1 | falls to 0 | 0 | 0 |
| 360 | 1 | 0 | 0 | 0 |
| 380 to 420 | falls to 0 (smoothstep) | 0 | rises (from 390) | 0 |
| 420 to 430 | 0 | 0 | peak | 0 (starts at 430) |
| 430 to 460 | 0 | 0 | falls to 0 | rises |
| 560 and up | 0 | 0 | 0 | 1 (held, also at 600) |

- Smoothsteps are used between the thresholds so the dial moves smoothly. The thresholds themselves (360, 420, 420 to 440, 440, 560, 573) are Cheng2020's.
- There is no time dependence: Cheng2020 held every step 10 min and reports none. Time is not a parameter.
- Citrine and prasiolite absorption scale with the crystal's own amethyst absorption before heating (Fe share, sector, tip, dose and the look gain). That follows Cheng2020 (darker amethyst changes more) and the Fe oxide origin of the colour. Colourless quartz stays colourless; there is no yellow from Al or from smoky quartz (Wikipedia mentions pale yellow smoky quartz; left out).
- Green or yellow: the literature says it depends on the material and locality (Montezuma). Cheng2020 found Fe3+ in both, and the simulation has no Fe2+ or locality variable, so no chemistry can choose. Display choice: every amethyst follows Cheng2020's three stages, so the green window is 420 to 440 °C everywhere, drawn as a light green (`PRASIOLITE_PEAK` 0.4 of the yellow). Montezuma-type stones that stay green over a wider range are not modelled.
- The 573 °C transition and the milky white at 600 °C are not drawn: Cheng2020 says it "may appear" in one sample, and other 600 °C samples graded as intense citrine.
- The colours (`CITRINE_SIGMA`, `PRASIOLITE_SIGMA`, per cm per unit of amethyst absorption) are render-side estimates: citrine absorbs blue steeply and green a little, prasiolite absorbs red and blue.

## Related checks (issue 8, other parts)

- Irradiation dose: wired end to end. `irradiationDose` (0 to 1) is packed into the top byte of the chemistry word in `Simulation.packUniform`, `nucleate.wgsl` stores it in crystal word 12, and `crystalSigma` reads it (`quartzSigmaFe`: amethyst and smoky absorption both scale with it). It is one value per run, not a function of time.
- Smoky quartz: Al byte times dose (`smokySigma`, `smokyGain` in `look.ts`), now bleached by the heat dial.
- Agate pigment: the timeline carries Fe in the fluid, Mn, redox and an Fe oxide pigment track (`timeline.ts`, `layout.ts`); `agateMedium` colours a band from the pigment (olive, yellow-brown or red by redox) and darkens it with Mn. So Fe oxide pigment in bands comes from the timeline. Mn only darkens; it has no colour of its own (a gap, not changed here).
