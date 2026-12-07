# Rendering a growing geode: optics and real-time techniques

Scope: optics and rendering only (geology is covered elsewhere). Target: browser, WebGPU, TypeScript, WGSL or TSL, three.js WebGPURenderer, a ~128^3 voxel grid with material, formation time, crystal id and orientation, and impurity per cell. Research date: December 2026.

Conventions: "measured" means taken from a cited source; "derived" means computed here from cited data; "estimate" means an engineering starting value without a measured source, to be tuned against a reference render.

## 1. Optical properties

### 1.1 Quartz (alpha-quartz, uniaxial positive)

| Property | Value | Source |
|---|---|---|
| n_o (ordinary, omega) | 1.544 (gemmological), 1.54425 at ~590 nm | LibreTexts Gemology [Q1]; KLA database citing Ghosh [Q3] |
| n_e (extraordinary, epsilon) | 1.553, 1.55338 at ~590 nm | [Q1], [Q3] |
| Birefringence | 0.009 | [Q1] |
| Dispersion (B-G, 430.8 to 686.7 nm) | 0.013 (measured, gem convention); 0.0133 (derived from Ghosh) | [Q1]; derived from [Q2] |
| Dispersion formula, n_o | n^2 - 1 = 0.28604141 + 1.07044083 L^2/(L^2 - 1.00585997e-2) + 1.10202242 L^2/(L^2 - 100), L in um, valid 0.198 to 2.05 um | Ghosh 1999 [Q2], via refractiveindex.info |
| Abbe number V_d (n_o) | 69.7 (derived: n_d = 1.54427, n_F = 1.54967, n_C = 1.54185) | derived from [Q2] |
| Per-channel IOR for RGB rendering | n(450 nm) = 1.5525, n(550 nm) = 1.5460, n(650 nm) = 1.5421 (n_o) | derived from [Q2] |
| Fresnel F0, quartz/air | 0.046 | derived from n_o |
| Fresnel F0, quartz/water | 0.0054 | derived, with n_water = 1.333 |
| Critical angle (TIR) quartz/air | 40.4 degrees | derived |
| Critical angle quartz/water | 59.7 degrees | derived |
| Transparency of pure quartz | colourless and transparent from ~145 nm to ~2700 nm at mm to cm thickness | Rossman 1994 [Q4] |

Rendering consequences:
- Birefringence of 0.009 produces a visible double image only through thick, polished, clear crystals. In a geode with small druzy points it is invisible. Skip it in V1; at most offset the refracted ray by a tiny amount in the HQ version.
- Dispersion is weak (V_d ~70, comparable to crown glass at 59 [R6]). In glTF terms the KHR_materials_dispersion value is 20/V_d = 0.29 [R6]. Fire will be subtle; faking it with three per-channel IORs is cheap and correct enough.
- Crystals submerged in water reflect almost nothing (F0 0.0054 vs 0.046 in air): a filled cavity makes quartz points "disappear". This is a strong visual cue the sim gets for free if the shader uses the relative IOR n_quartz/n_medium.
- TIR inside a quartz point starts at 40 degrees, so a lot of light bounces internally in air, which is what gives the sparkle of prism terminations. Real-time shaders should keep at least one internal bounce.

### 1.2 Colour: amethyst, citrine, smoky quartz

Measured band positions:
- Amethyst: broad absorption bands at ~350, ~545 and ~950 nm; the 545 nm band (absorbing green-yellow, transmitting violet-red) produces the colour. Lehmann and Moore 1966 tied it to an iron-related hole centre (Fe3+ substitution, often written Fe4+) and found colour intensity scaled up to fivefold with X-ray dose [Q5]. GIA confirms 545 nm in Moroccan amethyst [Q6]. Heat treatment around 420 C removes the 545 nm band [Q7]. Colour is often zoned in sectors along rhombohedral faces (use the impurity field per cell, not a per-crystal colour).
- Citrine: yellow to brown [Q4]; mostly absorption rising steeply into the blue and UV. Natural citrine is rare, most commercial citrine is heat-treated amethyst [Q4].
- Smoky quartz: aluminium-related trapped-hole centres created by natural irradiation, not iron [Q8]; broad absorption across the visible, stronger toward blue, giving grey-brown.

I did not find published absorption coefficients (alpha, cm^-1) in the sources I opened. The GIA Gubelin database PDF has plots with an "Absorption Coefficient (cm-1)" axis [Q9] that can be digitised; Rossman 1994 [Q4], Cox 1977 and Lehmann and Bambauer 1973 are the primary sources to read for numbers. Until then, use these estimates for Beer-Lambert T = exp(-sigma_a * d), d in cm, scaled per cell by the impurity level:

| Variety (medium saturation) | sigma_a R | sigma_a G | sigma_a B | Basis |
|---|---|---|---|---|
| Amethyst | 0.4 | 1.6 | 0.5 | estimate, peak at G from 545 nm band |
| Citrine | 0.05 | 0.35 | 1.8 | estimate, blue/UV edge |
| Smoky | 0.7 | 1.0 | 1.4 | estimate, broad, blue-weighted |
| Clear quartz | ~0 | ~0 | ~0 | [Q4] |

These are not measured. Tune them so that a 1 cm amethyst point matches reference photos or a Cycles render, and preferably replace them by spectra integrated against CIE colour matching functions once digitised data exist.

### 1.3 Chalcedony and agate

- Refractive index 1.530 to 1.543, slightly below quartz, birefringence not measurable in gem testing because crystallites are sub-microscopic [Q10].
- Agate chalcedony holds about 0.5 to 3 percent water [Q10]. Its translucency comes from scattering at boundaries between fibrous crystallites and pores. White bands carry thick plate-like crystallites that strongly reflect; clearer bands hold globular crystallites that transmit; a bluish tint in some agate is attributed to Tyndall scattering by microparticles. Source: the review in arXiv 2412.18999, citing Gotze et al. [Q11]. (The other sources returned on this topic were gem-trade sites, used here only for qualitative agreement.)
- Rendering model: a participating medium with a low absorption coefficient and a scattering coefficient that varies per band. Practical mapping from the voxel grid: formation time -> band index -> (sigma_s, sigma_a, colour); impurity (iron oxides) -> sigma_a tint toward red/brown; scattering phase function mildly forward (Henyey-Greenstein g ~0.3 to 0.6, estimate). Clear bands: mean free path several mm; white bands: well under 1 mm (estimates). No measured scattering coefficients for agate were found.

### 1.4 Surfaces

No peer-reviewed roughness measurements per surface type were found in this pass. GGX roughness estimates to tune:
- As-grown crystal faces (prism, rhombohedron): 0.02 to 0.08; prism faces often carry horizontal striations, which can be faked with anisotropic roughness along the c-axis.
- Conchoidal fracture surfaces (a broken geode): 0.05 to 0.15 for quartz, with strong normal variation at mm scale; chalcedony fracture is waxy, roughness 0.2 to 0.35 plus subsurface.
- Polished cut face (slab): 0.0 to 0.03, uniform across materials, which is exactly why polished slabs show the banding: the specular layer is identical everywhere and colour comes from the volume.

### 1.5 Basalt host rock

Basalt is dark with a nearly flat visible spectrum: albedo ~0.11 is a commonly quoted figure (tutorial-level source) [B1]; lab work on lunar-analogue basalts gives 6 to 14 percent reflectance for massive and 10 to 25 percent for vesicular basalt, with plagioclase raising albedo [B2]. Weathered basalt brightens at 0.5 to 0.7 um due to Fe3+ (reddish rinds) [B3]. Shader values: base colour linear ~0.06 to 0.12 grey, with an iron-stained rind near the outer surface and a thin altered (celadonite or clay, often green) lining at the cavity wall; roughness 0.6 to 0.9 broken, 0.05 polished.

### 1.6 Water

IOR 1.333 (as given). Absorption is negligible at geode scale: pure water absorbs 0.0044 m^-1 at 418 nm and 0.624 m^-1 at 700 nm (Pope and Fry 1997 [W1]), so through 5 cm the red loss is about 3 percent. Water matters through the IOR change at interfaces (section 1.1), not through colour. A slight meniscus and the air/water interface in a partially filled cavity are worth rendering.

## 2. Real-time techniques for WebGPU

Budget assumption: mid-range GPU (for example an RTX 3060 laptop or Intel Iris Xe class integrated), 1080p, 16.6 ms per frame.

| Technique | Cost | Quality | 60 fps in browser? |
|---|---|---|---|
| Screen-space refraction (single interface, sample opaque backbuffer with offset) | <1 ms | Plausible for thin or small objects; wrong for thick crystals, no TIR | Yes. three.js MeshPhysicalMaterial transmission already does this |
| Two-interface image-space refraction (Wyman 2005 [R1]: render back-face depth and normals, refract twice) | 1 to 2 ms | Good for single convex crystals; misses inner geometry, aliasing | Yes |
| Gemstone method (Guy and Soler 2004 [R2]): bounded internal bounces in a faceted convex shape, cube-map environment, Fresnel, per-channel IOR | 1 to 4 ms depending on bounces | Very good for clear faceted objects incl. TIR and dispersion | Yes for tens of crystals on screen |
| Analytic ray tracing inside SDF or convex polyhedron prisms (per-fragment, 2 to 4 internal bounces, exact TIR) | 2 to 6 ms for a few hundred instances, scales with overdraw | Best clear-crystal look; handles Beer-Lambert path length exactly | Yes with bounded bounces and per-tile culling; verify on Iris Xe |
| Hardware ray tracing | n/a | n/a | No: WebGPU has no ray-tracing API in shipping browsers (my reading of the spec status, verify) |
| Beer-Lambert absorption (exp(-sigma_a * d) with d from the internal path) | negligible once path length is known | Physically correct colour vs thickness | Yes |
| Dispersion via three IORs (KHR_materials_dispersion suggests tracing each colour channel with its own IOR [R6]) | x1.5 to x3 the refraction cost | Correct for weak dispersion like quartz | Yes; can be restricted to first interface |
| Separable subsurface scattering (Jimenez et al. 2015 [R3]: two 1D screen-space convolutions, ~7 samples, <0.5 ms) | <1 ms | Good for skin-like soft translucency on agate surfaces; no real band depth | Yes |
| Volume ray marching through the voxel grid (single scattering toward light + ambient term, Beer-Lambert) | 2 to 8 ms at 64 to 128 steps on 128^3, half resolution plus upsample | Real depth in banding, translucent glow | Yes at half resolution with empty-space skipping |
| Glints on many small facets (Deliot and Belcour 2023 [R4], binomial counting on anisotropic grids, HPG 2023; IBL version arXiv 2507.02674 [R5]) | ~1 ms | Stable, non-aliased sparkle for druzy surfaces | Yes; port needed, no three.js node available |
| IBL with prefiltered HDRI (PMREM) + ACES or AgX tone mapping | <1 ms | Essential baseline; HDR highlights drive sparkle | Yes, built into three.js |

Notes:
- Screen-space refraction is the default in three.js (transmission samples a mip-chain of the opaque pass). It is fine for agate seen as a thin translucent layer but looks like glass for thick quartz.
- The Guy and Soler approach [R2] is the closest published fit to quartz points: a convex polyhedron with known facet planes, light paths followed for a few bounces with Fresnel at each, environment lookup on exit. Prism plus rhombohedral termination is convex, so internal tracing reduces to plane intersections in a fragment shader, cheap in WGSL.
- Beer-Lambert needs the internal path length; analytic tracing gives it exactly, screen-space methods need a back-face depth pass (Wyman [R1]).
- For banded agate seen through a cut face, a screen-space SSS blur cannot show bands seen at depth. Volume marching of the voxel grid can, and matches the data structure already used by the sim.
- Glints: druzy quartz lining (thousands of sub-mm points) should not be meshed. Use a glint NDF [R4][R5] on the cavity surface, driven by the crystal orientation field.

## 3. Crisp facets from a voxel sim

At 128^3, a 10 cm geode gives ~0.8 mm voxels; a 1 cm crystal spans ~12 voxels per side.

- Marching cubes (Lorensen and Cline 1987, SIGGRAPH; not re-opened in this pass): smooth, chamfers every edge and corner at voxel scale. Crystals look like melted wax. Acceptable for host rock and agate.
- Dual contouring of Hermite data (Ju, Losasso, Schaefer, Warren 2002, ACM TOG 21(3):339-346, DOI 10.1145/566654.566586 [M1]): places one vertex per cell by minimising a quadratic error function over edge intersections and normals, recovering sharp edges and corners without explicit feature detection (their example: a mechanical part on a 64^3 grid). Needs good normals per edge; for crystals, the normals can come analytically from crystal id plus orientation (face normals of the hexagonal prism and rhombohedra), which makes the edges exact. Can run in a WebGPU compute shader; dense 128^3 extraction is a few ms, so do it incrementally when the sim changes.
- Analytic crystals (recommended for quartz): the sim keeps per-crystal seed, orientation (c-axis), and per-face growth distances. The renderer draws each crystal as an instanced convex polyhedron (6 prism faces plus 6 rhombohedral faces, with r and z faces having different sizes) or as an SDF intersection of half-spaces. Facets are exact at any zoom, internal tracing is analytic, and growth animation is a uniform update. The voxel grid only stores which cells are occupied by crystal id for collision and agate filling.
- Hybrid: voxel grid -> marching cubes or surface nets for rock and agate shell; analytic polyhedra for quartz and calcite (calcite: scalenohedra or rhombohedra, n_o ~1.658, n_e ~1.486 (standard handbook values from memory; Ghosh 1999 [Q2] gives calcite dispersion formulas, not opened for calcite), strong birefringence that is visible and worth rendering for calcite only); volume ray marching for the agate interior at a cut face.

## 4. The role of Blender

Realistic uses:
1. Host rock: sculpt or scan basalt nodules, author PBR textures (vesicles, iron rind, altered lining), bake to glTF base colour, normal and ORM maps. The glTF exporter maps Principled BSDF to glTF metal/rough; procedural noise must be baked to textures first [BL1].
2. Ground truth: rebuild the same scene (export a sim snapshot as meshes plus a VDB or voxel volume) and render in Cycles with spectral-correct IORs, Volume Absorption and Volume Scatter for agate, Principled BSDF transmission with IOR 1.544 for quartz. Use identical HDRI and camera, then tune real-time constants (sigma_a, sigma_s, roughness, glint density) against image diffs. This is the most valuable use.
3. Look development for colour: test amethyst sigma_a estimates in Cycles (Volume Absorption density and colour), then copy values to the web shader.

Export to the web:
- Blender's glTF exporter writes KHR_materials_transmission, KHR_materials_volume (Volume Absorption colour -> attenuationColor, density -> inverse attenuationDistance), KHR_materials_ior (only with transmission, volume or specular; Blender's default IOR is 1.45, glTF's 1.5), and KHR_materials_dispersion (requires volume, set through the glTF Material Output node) [BL1].
- three.js GLTFLoader reads transmission, volume, ior and dispersion natively and maps them to MeshPhysicalMaterial [T3]; dispersion only acts on transmissive materials [T4].
- Subsurface scattering is not in ratified glTF. KHR_materials_volume_scatter has been superseded by the proposed KHR_materials_scatter (glTF PR 2579) [BL2]; stock three.js does not support it.
- Procedural materials: a MaterialX route exists (Blender MaterialX export -> three.js MaterialXLoader producing TSL node materials), and three.js PR 31439 aligned the loader with Blender's exporter, but a fidelity test suite still reports WGSL type errors in noise and fractal nodes with three 0.186 [BL3][BL4]. Treat as experimental.
- Geometry Nodes do not export as procedures; only evaluated geometry exports. The geode growth logic must live in the TypeScript/WGSL sim, not in Blender.

## 5. WebGPU and three.js state, late 2026

- Chrome and Edge: shipping on Windows, macOS, ChromeOS, Android. On Linux: on by default since Chrome 144 for Intel Gen12+ (Mesa >= 22) and since Chrome 147 for NVIDIA proprietary driver >= 535.183.01 on Wayland; AMD and other Mesa GPUs still not enabled by default as of Chrome 159 according to a recent guide [W2][W3]. On X11 with NVIDIA it needs flags (--enable-unsafe-webgpu, Vulkan).
- Firefox: shipped on Windows in 141, Apple Silicon macOS in 145/147; Linux enabled by default only in Nightly as of the gpuweb status page; FF 152 stable had it behind dom.webgpu.enabled (gpuweb issue 6331) [W3][W4]. I found no confirmation that Firefox 161 (current stable) enables it on Linux. Treat Firefox Linux as unsupported unless the user flips the flag.
- Safari: WebGPU since Safari 26 (September 2025) on macOS, iOS, iPadOS, visionOS [W3].
- Specific note for this machine: the development laptop has Intel Iris Xe (Gen12) plus an RTX 3060 Mobile. Chrome on Fedora with Wayland should expose WebGPU on both; test that the high-performance adapter (powerPreference) actually picks the NVIDIA GPU.
- three.js WebGPURenderer: several 2026 guides call it production-ready since r171 with automatic WebGL 2 fallback [T1], while a reference doc still labels it experimental at r185 [T1]. TSL compiles to WGSL or GLSL. Compute shaders work through `Fn(...)().compute(n)` and `renderer.compute()`, but compute does not carry over to the WebGL 2 fallback [T2]. ShaderMaterial and onBeforeCompile are not supported under WebGPURenderer [T1]. Since the sim needs compute anyway, the project should require WebGPU and not count on the fallback.
- Raw WGSL can be embedded through TSL `wgslFn`, which is the escape hatch for the crystal ray tracer and the volume marcher.

## Recommended rendering approach

### V1 (first playable, weeks)
1. Sim on WebGPU compute (128^3 voxel textures, r8/r16 storage).
2. Host rock and agate shell: surface nets or marching cubes in compute on the agate/rock boundary, MeshPhysicalMaterial with baked basalt PBR textures from Blender; agate colour from formation-time banding via a 3D texture lookup, translucency via three.js transmission plus thickness from voxel distance.
3. Quartz: instanced analytic convex prisms (one draw call), custom TSL/WGSL fragment shader: Fresnel reflection to PMREM HDRI, one refraction in, analytic exit point, one internal bounce with TIR test, Beer-Lambert with the estimated sigma_a table scaled by impurity, per-channel IOR for dispersion on the exit only.
4. Cut face: clip plane; on the cap, ray-march the voxel grid 32 to 64 steps at half resolution with absorption only (no scattering) to show band depth.
5. HDRI, AgX or ACES tone mapping, bloom on highlights.
6. A Cycles reference scene for two or three snapshots.

### HQ version (later)
1. Crystal tracer with 3 to 4 bounces, full per-channel dispersion, birefringence for calcite, water-filled cavity handled by relative IOR.
2. Agate as a true participating medium: single scattering to light plus a precomputed ambient or diffusion term, per-band sigma_s/sigma_a, Henyey-Greenstein phase, temporal accumulation to keep cost down; optional separable SSS [R3] on the outer surface.
3. Glint NDF [R4][R5] for druzy linings, driven by the orientation field.
4. Dual contouring with analytic normals for crystal-to-agate contact surfaces and broken (fractured) geode halves.
5. Optional offline mode: progressive path tracer in WebGPU compute for stills, compared against Cycles.

### Main risks
- Linux browser coverage: Firefox and AMD-on-Chrome may have no WebGPU; there is no fallback for compute.
- Absorption coefficients are estimates; colour realism depends on tuning against photos or spectra.
- Overdraw from many transparent crystals with multi-bounce shaders on integrated GPUs; needs depth-sorting strategy (or weighted blended OIT) and a quality tier.
- three.js WebGPURenderer API churn between releases; pin the version.
- MaterialX and KHR_materials_scatter are immature; do not plan on exporting procedural agate from Blender.

## References

- [Q1] LibreTexts Geosciences, Gemology, "16.05: Quartz". https://geo.libretexts.org/Bookshelves/Geology/Gemology/16:_Gemstones/16.05:_Quartz
- [Q2] G. Ghosh (1999), Dispersion-equation coefficients for the refractive index and birefringence of calcite and quartz crystals, Optics Communications 163, 95-102. DOI 10.1016/S0030-4018(99)00091-7. Formula via https://refractiveindex.info/?shelf=main&book=SiO2&page=Ghosh-o
- [Q3] KLA refractive index database, quartz. https://www.kla.com/products/instruments/refractive-index-database/quartz
- [Q4] G.R. Rossman (1994), Colored varieties of the silica minerals, Reviews in Mineralogy 29, 433-467 (ed. Heaney, Prewitt, Gibbs), Mineralogical Society of America. https://pubs.geoscienceworld.org/msa/rimg/article/29/1/433/110569 (abstract read, full text not read)
- [Q5] G. Lehmann, W.J. Moore (1966), Color center in amethyst quartz, Science 152, 1061. https://ui.adsabs.harvard.edu/abs/1966Sci...152.1061L
- [Q6] GIA Gems and Gemology, Spring 2015, Gem News, Amethyst from Morocco: an update. https://www.gia.edu/gems-gemology/spring-2015-gemnews-amethyst-morocco-update
- [Q7] Study on the effect of heat treatment on amethyst color and the cause of coloration (2020), PMC7483767. https://pmc.ncbi.nlm.nih.gov/articles/PMC7483767/
- [Q8] Wikipedia, Smoky quartz (secondary). https://en.wikipedia.org/wiki/Smoky_quartz
- [Q9] GIA Edward J. Gubelin Collection, quartz-amethyst 33388 (absorption plots). https://www.gia.edu/doc/quartz-amethyst-33388.pdf
- [Q10] Wikipedia, Agate; Chalcedony gem references (RI 1.530 to 1.543, water 0.5 to 3 percent; secondary). https://en.wikipedia.org/wiki/Agate
- [Q11] Self-Organized Pattern Formation in Geological Soft Matter, arXiv 2412.18999 (review citing Gotze et al.). https://arxiv.org/pdf/2412.18999
- [B1] T. Smith, Reflectance Spectra Tutorial (albedo basalt ~0.11; tutorial-level). https://tobyrsmith.github.io/Astro150/Tutorials/Spectra/
- [B2] Reflectance spectra of analog basalts; implications for remote sensing of lunar geology. https://www.researchgate.net/publication/256830235
- [B3] Remote Mapping of Bedrock for Future Cosmogenic Nuclide Exposure Dating Studies in Unvisited Areas of Antarctica, Remote Sensing 17(2):314 (2025). https://www.mdpi.com/2072-4292/17/2/314
- [W1] R.M. Pope, E.S. Fry (1997), Absorption spectrum (380-700 nm) of pure water. II. Integrating cavity measurements, Applied Optics 36(33), 8710-8723. DOI 10.1364/AO.36.008710. Data: https://omlc.org/spectra/water/abs/pope97.html
- [R1] C. Wyman (2005), An approximate image-space approach for interactive refraction, ACM TOG 24(3), 1050-1053 (SIGGRAPH 2005). DOI 10.1145/1073204.1073310. https://cwyman.org/papers/sig05_approxISRefr.pdf
- [R2] S. Guy, C. Soler (2004), Graphics gems revisited: fast and physically-based rendering of gemstones, ACM TOG 23(3), 231-238 (SIGGRAPH 2004). DOI 10.1145/1015706.1015708. https://maverick.inria.fr/Publications/2004/GS04/GraphicsGemsRevisited.letter.pdf
- [R3] J. Jimenez et al. (2015), Separable Subsurface Scattering, Computer Graphics Forum 34(6), 188-197. DOI 10.1111/cgf.12529. https://www.iryoku.com/separable-sss/
- [R4] T. Deliot, L. Belcour (2023), Real-Time Rendering of Glinty Appearances using Distributed Binomial Laws on Anisotropic Grids, Computer Graphics Forum 42(8), e14866 (HPG 2023). DOI 10.1111/cgf.14866. arXiv 2306.05051
- [R5] Real-Time Image-based Lighting of Glints (2025), arXiv 2507.02674. https://arxiv.org/html/2507.02674v1
- [R6] Khronos, KHR_materials_dispersion specification (dispersion = 20/V_d). https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_materials_dispersion/README.md ; example values in the Filament Materials Guide, https://google.github.io/filament/Materials.md.html
- [M1] T. Ju, F. Losasso, S. Schaefer, J. Warren (2002), Dual contouring of Hermite data, ACM TOG 21(3), 339-346. DOI 10.1145/566654.566586. https://www.cse.wustl.edu/~taoju/research/dualContour.pdf
- [BL1] Blender Manual, glTF 2.0 add-on (5.3). https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html
- [BL2] Khronos glTF PR 2579, Add KHR_materials_scatter. https://github.com/KhronosGroup/glTF/pull/2579
- [BL3] three.js PR 31439, Improved MaterialX import support to align with Blender's MaterialX exporter. https://github.com/mrdoob/three.js/pull/31439
- [BL4] bhouston/material-fidelity and mtlx-fidelity PR 40 (fidelity tests, WGSL errors). https://github.com/bhouston/material-fidelity ; https://github.com/bhouston/mtlx-fidelity/pull/40
- [T1] utsubo, Migrate Three.js to WebGPU (2026); threejs-game-studio webgpu.md (status "experimental" at r185). https://www.utsubo.com/blog/webgpu-threejs-migration-guide ; https://github.com/chrislaupama/threejs-game-studio/blob/main/references/webgpu.md
- [T2] Fragments, WebGPU vs WebGL for creative coding (compute does not port to WebGL fallback). https://www.fragments.supply/writing/44-webgpu-vs-webgl-creative-coding
- [T3] three.js GLTFLoader docs (built-in extensions). https://github.com/mrdoob/three.js/blob/dev/docs/pages/GLTFLoader.html.md
- [T4] three.js MeshPhysicalMaterial docs. https://threejs.org/docs/pages/MeshPhysicalMaterial.html
- [W2] BrowserGaming, WebGPU not working guide (Chrome Linux GPU gating, Chrome 159). https://browsergaming.com/guides/webgpu-not-working/
- [W3] gpuweb Implementation Status wiki; Wikipedia, WebGPU. https://github.com/gpuweb/gpuweb/wiki/Implementation-Status ; https://en.wikipedia.org/wiki/WebGPU
- [W4] gpuweb issue 6331, Firefox 152 release channel on Linux behind about:config flag. https://github.com/gpuweb/gpuweb/issues/6331

Source quality note: most references were checked through search-result abstracts and summaries, not full reads; the Ghosh formula page was opened directly. Secondary or trade sources ([Q8], [Q10], [B1], [T1], [T2], [W2]) should be re-checked before anything depends on them.
