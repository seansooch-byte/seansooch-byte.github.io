# lab/kit/art: the complete current API (for lesson porters)

State as of 2026-12-22. Every module is a plain ES module. Import it **unversioned** as
`/lab/kit/art/<name>.js` (`./<name>.js` from a sibling). Classic-script lessons load
`<script type="module" src="/lab/kit/art/global.js">` and read `window.LabArt`, which spreads every module
below into one frozen namespace. A test checks that a name means one thing across modules.

One command runs every library test: `node tools/lab-art-test.mjs [filter]`. It runs the core, heart and
chart tests, the library-wide checks and lints, and every `tools/art-tests/*.test.mjs`.

Galleries: `tools/lab-art-gallery.html` (core, left heart, chart) links to `tools/art-gallery/<module>.html`
for heart, vessels, blood, cell, molecules, kidney and lung. `body.js` has no gallery: its figure is the course page. Each accepts `?only=<section>` and `&w=480,375,200`.

## 0. Conventions that hold for every primitive

- **Common options:** `{ x = 0, y = 0, s = 1, rot = 0, flip = false, emphasis = [], parts = {}, key }`.
  - The heart primitives take `x, y, s, parts, key` only (no `rot` or `flip`).
  - `kidneySection` and `walledTubule` take `rot` and `flip`; `tubuleCellRow` uses `facing` instead.
- **Return value: an Art.** It has the shape `{ svg, box: [x, y, w, h], at: { name: [x, y] }, outline(state) }`,
  and `toString()` returns the svg, so `${art}` works in a template string.
  - `box`, `at` and `outline()` are in **picture coordinates**, already placed.
  - Some primitives return extra fields (listed per primitive).
  - Three helpers return a plain string instead of an Art: `streamline`, `rbcMark`, and the chart marks.
- **Parts.** Every `data-part` group is a **leaf**; a test checks that none are nested.
  - A group with several names, such as `"vessel artery wall"`, lights with any of its names.
  - `parts: { old: 'new' }` renames words through `core.partName`.
  - Keep the lesson's `<dfn data-part>` names by renaming parts, not by wrapping a primitive in another part.
- **Strokes.**
  - Weight strokes keep their on-screen weight at any `s`. They use the `SW` tiers (outline 1.75, internal 1.1, detail 0.9, leader 1.25); molecule outlines are clamped to 1.25 to 1.75.
  - Geometry strokes are model widths and are never compensated: tube walls, lumens, flow bands.
- **Detail.** Fine detail carries `ax-d2` or `ax-d3`; `kit.css` hides it in small pictures. Naming a part in `emphasis` keeps its detail.
- **Text and colour.**
  - Primitives draw **no text**. The two exceptions are `molecules.ionLabel` and the `molecules.drug` name tag, which use kit classes only.
  - Primitives contain **no hex**: every colour is a `P` entry or a `mix()` of one.
- **Ids** start with `ax-`. Scope them per picture with the kit's `svg()` or `scopeArt()` for string scenes, or `artContext(svgEl)` for mount scenes.
- **Light** comes from the upper left. A rotated or flipped glyph moves its highlight to stay there (`litGradient`).
- **Change steps.** Pass `outline(normalState)` to `artGhost()`. For morphing, `outline()` keeps one command structure across states.

## 1. core.js

### Palette and numbers
- **`P`** is the one palette. `P.ui` holds the kit colours (ink, blue, blueWash, red, redWash, amber, green, purple, muted, ghost, rule, panel, paper, teal, white). Every other row is `{ hi?, base, lo?, line, ... }`. The rows are:
  - **Blood:** oxy, deoxy, plasma, rbc {base, rim, line, deoxyRim, deoxyCentre, deoxyLine}, lymph, hbAlpha, hbBeta, heme, iron.
  - **Tissues and organs:** myo (plus cut, cutEdge, epiMid, epiLo, papLine, rvot), septum, skeletal, smooth, artery, intima, adventitia, vein, elastic, capillary, valve (plus cord), conduction, cytoplasm, nucleus, nucleolus, mito, er, lipid, boneCortical, boneTrabecular, marrow, cartilage, nerve, myelin, grey, whiteMatter, pitAnterior, pitPosterior, thyroid, colloid, parathyroid, adrenalCortex, adrenalMedulla, kidneyCortex, kidneyMedulla, tubulePt, tubuleThin, tubuleTal, tubuleDct, tubuleCd, pelvis, liver, gallbladder, pancreas, islet, mucosa, muscularis, mucus, lung, alveolarWall, epidermis, corneum, dermis, collagen.
  - **Cells:** bacterium, peptidoglycan, neutrophil, lymphocyte, macrophage, plasmaCell, platelet, fibrin, exudate.
  - **Membranes and enzymes:** lipidHead, lipidTail, bilayerCore, protein, protein2, glyco, renin.
  - **Ions and atoms:** na, k, ca, cl, h, hco3, po4, mg, oxygen, carbon, sulfur, water, glucose, adenine, ribose.
  - **Drug:** drug {hi, base, line}.
  - **Messengers, each `{ base, line }`:** ach, noradrenaline, histamine, insulin, glucagon, glp1, adh, angiotensin, aldosterone, cortisol, cholesterol, thyronine (plus iodine), tsh, acth, crh, trh, pth, calcitriol, calcitonin, prostaglandin, thromboxane, leukotriene, tnf, il2, arachidonic.
  - **`P.space` (flat tints):** ecf, filtrate, gutLumen, air, paper, lensRim, renalCortex, renalOuter, renalInner, renalEdge.
- **Strokes:** `SW` holds the tiers. `sw(tier, s)` gives a compensated weight. `D2` and `D3` are the detail classes.
- **Number and colour helpers:**
  - `f(n)` rounds to 2 decimal places.
  - `pt(p)` writes a point as `"x y"`.
  - `mix(a, b, k)` mixes two hex colours.
  - `fill(mat)` gives `url(#ax-mat)`, the shared radial for materials that have hi, base and lo. It is for fills only.
  - `uid(base, key)` makes an id.
  - `clamp`, `lerp`.

### Ids and defs
- `artDefs(used)`, `scopeIds(markup, prefix)`, `scopeArt(svgString)` (idempotent).
- `artContext(svgEl)` returns `{ prefix, svg, url(mat), id(base, key), html(parent, markup) }`, for mount scenes.

### Art and placement
- `artOf(svg, box, at, outline, extra)`.
- `placer(opts, origin)` returns `{ map, mapD, boxOf, tf, angle, wrap, identity }`.
- `place(art, opts, origin)`.
- `partName(parts, names)` and `partAttr(parts, names)`.

### Light and shading
- `light(box)`, `volumeGradient(id, mat, box, { stops })`, `cutGradient(id, c, r, from, to)`.
- `litGradient(id, mat, { rot, flip })`.
- `behind(art|string, k = .3)` is the depth tier: it mixes colours toward the panel.
- `occlusionBreak(d, w)`, `innerShadow(d, mat, id, { w, opacity, cls })`.
- `rim(d, mat, gradId, { w, s })`, `spec(x, y, rx, ry, rot)`, `contactShade(d, mat)`.

### Paths and geometry
- **Parsing and writing:** `parsePath(d)` reads M, L, H, V, C, S, Q, T, A and Z, absolute and relative. `pathOf(segs, map)` writes segments back out.
- **Sampling:** `flatten(d, k)`, `samplePath(d, n)`, `pathLength(d)`, `sampleAlong(d, n)` (returns `[x, y, angleDeg]`).
- **Polygons:** `areaOf(pts)`, `pointInPolygon`, `distToPolygon`, `lineCrossings(poly, p, e)`, `rayHit(p, u, poly, { min })`, `widthAcross(poly, p, e, clip)`, `nearestOn(poly, p)`.
- **Curves:** `crCubics(points)`, `cubicsD(cs)`, `framesOf(d, step)` (gives `[[pt], [normal]]`), `litEdge(d, off, { min })`, `smooth(points, { closed })`.
- **Changing paths:** `lerpPath(a, b, t, { n })`, `offsetPath(d, dist, n)`, `blob(cx, cy, r, { lobes, wobble, seed, n })`.

### Tubes and flow
- `tube(d, { wall, lumen, w, lumenW, highlight, cut, into, s, hiCls, cap })` returns an Art plus `mouth`.
- `cutFace(x, y, rx, ry, { wall, lumen, rot, lumenR })`.
- **`streamline(d, opts)` or `streamline({ d, ...opts })`.** Options are `{ phase, opacity, w = 3, head = true, cls, x, y, s }`. It returns a string with no parts, and phase loops every 1. This is the library's only streamline; vessels.js re-exports it.
- `chevronD(x, y, ang, size)`, `chevron(x, y, ang, size, col, op)`.
- `arrowFixed(a, b, { col, w = 2.5, s, head: { l = 7, w = 4.2 }, attrs })` draws a fixed head with no marker id.

### Labels
- `textWidth(str, cls)` returns a measured width.
- `leaderPoints(from, to, { elbow, angle })` and `leader(from, to, { elbow, angle, s, col })`.
- `labelBudget(items, { margin, gap })` returns `{ width, fits(artW, scale, W) }`.
- `placeLabels(items, { column, side, minGap, keepOut, top, bottom, elbow })` returns `[{ svg, leader, box, points, x, y, anchor }]`.
  - Each item is `{ text, at, cls = 'sm b', sub, subCls = 'xs muted' }`.
  - Run it once per scene. Leaders never cross, and blocks of different heights are restacked after a swap.

### Insets, inhibition and ghosts
- `magnifier({ from: { x, y, r }, to: { x, y, r }, body, id, lines = true })` returns an Art with part `inset`.
  `lines: false` leaves out the small circle and its two lines, for a page that draws them itself.
- `inhibit(d, { w, bar })`.
- `activationWash(clipD, k, id, { from, r, opacity })`.
- **`artGhost(d, { dash, s })`** is the change-step ghost: a panel underlay with a muted dash.

**Not built in core:** `tube({ sinus })`.

## 2. metrics.js
`CHARS`, `W500`, `W700` are the glyph-width tables behind `textWidth`.

## 3. chart.js (graph marks; every function returns a string)

| Export | Signature and what it draws |
|---|---|
| `curveAttrs` | `curveAttrs(role, col)` returns the attribute object for a role: live (red, 4), ghost (3, dashed 6 5), ref (1.5 ink), untreated (dotted 2.5). |
| `axes` | `axes({ x0, y0, x1, y1, xLabel, yLabel, ticks, arrows = true, cls = 'sm b' })` |
| `curve` | `curve(pts, { role, col, close, extra })` |
| `loop` | `loop(pts, { role, col, fill = true, extra })` |
| `areaFill` | `areaFill(pts, baseY, col, opacity)` |
| `betweenFill` | `betweenFill(a, b, col, opacity)` |
| `changeArrow` | `changeArrow(from, to, words, { side, col, cls = 'sm b blue', gap, keepOut, W, place })` draws inside a `data-delta` group. |
| `endLabel` | `endLabel(pts, words, { col, cls, dx })` |
| `marker` | `marker(x, y, { kind = 'dot', col, r })` |
| `valveEvent` | `valveEvent(x, y, opens, { col })` draws a ring where a valve opens and a dot where it shuts. |
| `bar` | `bar({ x, y, w, h, ghostH, col, rounded })` |
| `band` | `band({ x0, x1, y0, y1, col, label, cls })` |
| `bracket` | `bracket(x0, x1, y, words, { col, cls })` |

## 4. heart.js

### `heartSection(opts)`: the four-chamber section
- **Native box:** 240 x 280, anchored top-left.
- **Options:**
  - `valves: { tricuspid, mitral, aortic, pulmonary }`, each 0 to 1 open (default diastole).
  - `volume: { lv, rv }`, an area fraction from 0.30 to 1.25.
  - `squeeze` 0 to 1.
  - `conduction: false | { sa, atria, av, his, bundles, purkinje, ventricles }`.
  - `flow: false | { inflow, outflow, phase }`.
  - `rvot: 'solid' | 'ghost'`.
  - `emphasis`.
- **Parts:** aorta, pulmonary-trunk, vena-cava, pulmonary-veins, ra, la, lv, rv, heart, septum, interatrial-septum, tricuspid, mitral, aortic-valve, `rv rvot`, pulmonary-valve. With conduction, the conduction parts are added.
- **`at`:** aorta, pulmonary-trunk, aortic-valve, pulmonary-valve, mitral, tricuspid, septum, svc, ivc, pulmonary-veins, apex, sa, av, rvot, ra, rv, la, lv.

### `heartConduction(opts)`: the conducting system as an overlay
- **Native box:** the same 240 x 280 box; give it the section's `x`, `y`, `s`.
- **Options:** `stage: { sa, atria, av, his, bundles, purkinje, ventricles }` 0 to 1, and `volume: { lv, rv }`.
- **Parts:** conduction, sa, av, his, `bundle-branches lbb`, `bundle-branches rbb`, purkinje.
  - The atrial wave is `ra la`; the ventricular wave is `lv rv septum`.
  - For cardiac-action-potential, rename `ra` and `la` to `atria`, and `lv` and `rv` to `ventricles`.
- **`at`:** sa, av, his, lbb, rbb, bundle-branches, purkinje.
- **Extra:** `paths`.

### `heartExterior(opts)`: the heart from the front
- **Native box:** 200 x 230, anchored top-left.
- **Options:** `beat` 0 to 1, `sa = true`, `saGlow`, `coronaries = true`, `activation: { atria, ventricles }`.
- **Parts:** `heart atria ra`, `heart atria la`, `heart ventricles rv`, `heart ventricles lv`, sa, aorta, pulmonary-trunk, vena-cava, coronary.
- **`at`:** sa, aorta, pulmonary-trunk, svc, ivc, ra, rv, lv, la, apex, coronary.
- **Limit:** it omits the right pulmonary artery, the descending aorta and the pulmonary veins. Say so in the aria-label.

### `heartIcon(opts)`: a small heart for rows, maps and flow diagrams
- **Native box:** 48 x 56 about its centre `(x, y)`.
- **Options:** `beat`.
- **Part:** heart. No detail drops out at any size.

### `leftHeart(opts)`: the pressure-volume-loop heart
- **Native box:** 196 x 238, anchored top-left.
- **Options:** `edv`, `refs`, `mark`, `emphasis = ['mitral', 'aortic']`, `flow`, `rv`, `squeezeK`.
  - For a diseased valve: `jets: true` (draw backward streams and the jet of a stiff valve), `atrium` 0 to 1 (how enlarged), `muscle` (x normal).
- **State, for a diseased valve:** `mitralGap` and `aorticGap` 0 to 1 (what stays open when shut), `mitralHow: 'gap' | 'flail' | 'tethered'`, `mitralStiff` 0 to 1 (thick, fused, doming), `aorticStiff` 0 to 1 (thick, with calcium) and `aorticArea` 0 to 1 (the share of its opening a stiff aortic valve keeps), `mitralBack` and `aorticBack` 0 to 1 (strength of the backward jet). All default to healthy.
  - The three lessons about a leaking or tight mitral valve and a leaking aortic one (43 to 45) do not set these by hand: `lab/kit/valves.js` reads them off the modelled beat of `lab/kit/leftbeat.js`. Aortic stenosis (42) sets `aorticStiff` and `aorticArea`.
- **Returns** `{ markup, box, at, frame(state), atFor(state), bloodAt(state), outline(state), atriumOutline(state, size), epicardium(state), cusps(state), still(state) }`.
  - Point every "left ventricle" label at `bloodAt(state)`: open blood in the chamber, clear of muscle, wall and leaflet at that moment. `at.ventricle` is a fixed point, and in some states it lies on muscle.
- **Parts:** aorta, rv, ventricle, `atrium pulmonary-veins`, mitral, aortic.
- **`at`:** atrium, atrium-upper, pulmonary-veins, mitral, ventricle, aortic, aorta, apex, rv, septum, mitral-anterior, aortic-valve, mitral-open, mitral-hinge, mitral-gap, mitral-posterior, aortic-gap, chordae, papillary, cusp-left, cusp-right.

### `mountLeftHeart(g, ctx, opts)`: the left heart as a mount scene
- **Returns** `{ el, box, at, set(state), outline(state), light(test) }`.
- `set()` writes attributes only, so it is cheap per frame.

### Geometry exports
- **`lvGeometry`:** BOX, rows, RANGE, sizeForVolume, volume, area, axes, wall, muscleVolume, cavity, refOutline, outline, walls, endoApex, descent, extent.
- **`sectionGeometry`:** area, sizeForArea, cavity, and `landmarks` (section outlines and points).

### Heart notes
- The first heart on a page takes about 165 ms to build in node (a one-off papillary table solve), up from 24 ms.
- **Not built:** `valveAV`, `valveSemilunar`.

## 5. vessels.js

### `vessel(opts)`: a vessel along a path
- **Anchor:** the path's own coordinates. The path direction is the direction of flow.
- **Options:**
  - `d`.
  - `kind`: artery, arteriole, vein, venule, capillary, portal or lymphatic.
  - `lumen`, `restLumen`.
  - `blood`: `'oxy'`, `'deoxy'`, a 0 to 1 mix, or `[from, to]`.
  - `cutaway = true`.
  - `cells: { n, phase }`, drawn with blood.js `rbcMark`.
  - `tone`.
  - `valves: true | { n, open, at }` (limb veins and lymphatics only).
  - `site`, `gaps`.
  - `flow: { phase, opacity }`.
  - `cut`: `'start'`, `'end'` or `'both'`.
- **Parts:** `vessel <kind> wall`, `vessel <kind> lumen`, `vessel <kind> rbc`, `vessel <kind> valves`.
- **`at`:** start, end, mid, lumen, wall, valve.
- **Extra:** `wallT`, `outerW`, `lumen`.
- **`outline({ lumen })`:** both outer edges.

### `vesselSection(opts)`: a vessel in cross-section
- **Anchor:** the centre. The box is the lumen plus the wall (r 20 gives 64 x 64).
- **Options:** `r`, `kind`, `restR`, `tone`, `blood`, `cells`.
- **Parts:** `vessel <kind> adventitia | media | intima | lumen | rbc`.
- **`at`:** centre, lumen, intima, media, adventitia, wall.
- **Extra:** `wallT`, `outerR`.
- **`outline({ r })`:** the outer edge.

### `capillaryBed(opts)`: a terminal arteriole, its capillaries and a venule
- **Native box:** default 260 x 150, anchored top-left.
- **Options:** `w`, `h`, `from`, `to`, `cells`, `tissue: 'polygon' | 'muscle' | 'none'`, `n`, `flow`, `lumens`, `seed`.
- **Parts:** tissue, capillary, arteriole, venule.
- **`at`:** in, out, arteriole, venule, capillary, tissue.
- **Extra:** `paths`, `arteriole`, `venule`.

### `flowArrow(opts)`: a model-width flow band
- **Options:** `d`, `w` (the shaft is exactly `w` wide), `ghostW`, `col` (a kit accent name, a P row or a colour), `head: { l = 14, w = 20 }` (a fixed size), `phase`, `part`, `attrs`.
- At `w = 0` no live arrow is drawn.
- **Part:** only the caller's `part`.
- **Hooks:** `data-arrow`, `data-w`.
- **`at`:** tip, tail, mid.
- **Extra:** `shaftW`, `headL`, `headW`.

### Other vessels exports
- **`streamline` and `chevron`:** core.js's own functions, re-exported.
- **`vesselGeometry`:** `{ KINDS, wall(kind, L, rest), layers, outer }`.
- **`bloodColour(blood)`:** returns `{ k, hi, base, lo, line, cut }` for the lumen. A red cell's colours are `blood.rbcColours(k)`.

## 6. blood.js

### `rbc(opts)`: one red blood cell
- **Anchor:** the cell's centre. The box is 2r across.
- **Options:** `view: 'face' | 'oblique' | 'edge'`, `ox` 0 to 1, `r = 7`, `cutaway`.
- **Part:** rbc.
- **`at`:** centre, rim, pallor, and cut when cut away.
- **Hooks:** `data-cell`, `data-hb`.

### `rbcStream(opts)`: red cells along a path
- **Options:** `d`, `n = 6`, `phase`, `ox` (a number, `[from, to]`, or a function of u), `r`, `views`, `fade = .08`, `tumble`.
- Phase loops: phase 0 and phase 1 draw the same frame.
- **Part:** rbc.
- **`at`:** start, end, first.
- **Extra:** `cells: [{ x, y, u, ox, opacity, view, angle }]`.

### `rbcMark(x, y, opts)`: the lumen-scale red cell
- **Options:** `{ ox = 1, rx = 6, ry = .86 rx, angle, opacity, s }`.
- **Returns a string:** two ellipses, with no part and no id; it carries `data-rbc`.
- vessels, lung and kidney use it for their cells. Use `rbc()` where one cell is the subject.

### `hemoglobin(opts)`: the tetramer
- **Native box:** 80 x 80, centred.
- **Options:** `seats` (4 of `'o2' | 'co' | 'empty'`), `r` (0 is T, 1 is R), `bpg`, `missing`, `lod: 'auto' | 'full' | 'row' | 'symbol'`.
- **Parts:** molecule, `molecule seat`, bpg.
- **`at`:** centre, alpha, beta, cavity, heme, seat0 to seat3.
- **Hooks:** `data-molecule`, `data-seat`, `data-subunit`, `data-heme`, `data-fe`, `data-bridge`, `data-bpg`.

### Helpers
- `rbcColours(ox)` returns `{ rim, centre, line, torus, hi, lo, cut }`.
- `rbcGeometry`, `hbGeometry(r)`, `hbLod(s)`.

## 7. cell.js

Membrane proteins are anchored at the membrane midplane, with the outside up and the cytoplasm down. `MEMBRANE.thick` is 24, so a protein on a band of width w takes `s = w / 24`. Ions, messengers, drugs and steroid ligands are drawn with molecules.js glyphs.

| Export | Options | Native box | Parts | `at` |
|---|---|---|---|---|
| `bilayer` | `d` or `x1, y1, x2, y2`; `gap = 7`; `highlight`; `snipped`; `clear`; `kinked` | path ± 12 | membrane | start, mid, end, outer. Extra: lipids, tails, length, closed |
| `membraneBand` | `d`; `w = 8` | path ± w/2 | membrane | start, mid, end |
| `gpcr` | `ligand: 'agonist' \| 'antagonist'`; `ligandCol`; `bound`; `gprotein` (null hides it); `mat` | 64 x 90 at (-31, -46) | receptor, gprotein, ligand or drug | pocket, ligand, n, c, alpha, beta, icl3, top, bottom |
| `channel` | `kind`: nav, cav, kv, kir, katp, enac, cl, lgic, generic; `open`; `inactivated`; `ion`; `phase`; `dir`; `plug`; `bound`; `ligandCol`; `sites`; `collar` | about 64 x 78 | channel, ion, inactivation-gate, drug, ligand | pore, top, bottom, gate, left, right, lid, drug. Extra: assembly |
| `transporter` | `kind`: uniporter, symporter, antiporter, pump, reuptake; `phase`; `cargo`; `beta`; `atp`; `blocked`; `arrows` | about 62 x 88 | pump or carrier, cargo, atp, drug | mouth, site, top, bottom, left, right, head, atp, drug. Extra: cargo, facing |
| `vesicle` | `r`, `w`, `cargo`, `n`, `fuse`, `proteins`, `outside`, `inside` | centre | vesicles, cargo, vesicle-protein | centre, membrane, pore, cargo. Extra: fuse |
| `cellBody` | `shape`: round, cuboidal, columnar, polygon, pyramidal, squamous, spindle; `w`, `h`, `nucleus`, `organelles`, `membrane`, `polarity` | 120 x 90 centred | cell, nucleus, membrane | centre, nucleus, apical, basal, left, right |
| `nucleus` | `r`, `aspect`, `pores`, `nucleolus`, `chromatin: 'loose' \| 'condensed'`, `breakdown`, `dna` | 2r, centred | nucleus, dna | centre, envelope, nucleolus |
| `epithelium` | `n`, `kind`, `cw`, `h`, `brush`, `junctions`, `apical`, `basal`, `basement` | top-left, n x cw by h | epithelium, tight-junction, basement-membrane | cellN, apical, basal, lumen, interstitium, junction, basement. Extra: slots |
| `enzyme` | `shape`: globular, bilobed, dimer; `cleft`; `state`: zymogen, active, blocked; `anchor`: free, membrane, tethered; `glow`; `sidePocket`; `plug`: reversible, selective, acetyl | 58 x 51 centred | enzyme, propeptide, drug | site, mouth, top, drug, foot |
| `nuclearReceptor` | `where`; `ligand`: cortisol, aldosterone, glucocorticoid (drug), thyronine, thyroxine, or a messenger; `bound`; `dna`; `mat` | about 49 x 41 centred | receptor, ligand or drug, dna | pocket, ligand, lbd, dbd, dna |

Also exported: `MEMBRANE`, `channelGeometry`, `transporterGeometry`, `vesicleGeometry`. The old cell.js exports `glyph` and `drugGlyph` are gone; use molecules.js.

## 8. molecules.js

Each glyph is anchored at its centre and has one leaf part. Pass `part: false` to draw a glyph inside a group that already names it. There are no ids and no gradients.

| Export | Options or keys | Box at s 1 | Part | `at` |
|---|---|---|---|---|
| `ion(key, opts)` | keys na, k, ca, cl, h, hco3, po4, mg; `charge` (true, false, or a string such as `'2-'`) | Na 12 across | sodium, potassium, calcium, chloride, hydrogen, bicarbonate, phosphate, magnesium | centre |
| `species(key, { r = 6 })` | any small species at a common size (`r` is sodium's radius): an ion, glucose, water, else `messenger` | Na 2r | the species' own | centre |
| `messenger(key, { r = 5 })` | a sphere in a P messenger colour or a literal colour | 2r | the key, else messenger | centre |
| `ionLabel(key, { x, y (baseline), cls = 'xs b', anchor, charge })` | kit text plus a vector charge superscript | text | none | baseline, charge |
| `ionSymbols(keys)` | `<symbol id="ax-ion-k">` defs for mount scenes | | | |
| `ION` | per-species table | | | |
| `o2`, `co2`, `co` | the gas molecules | about 15 x 9 | oxygen, co2, co | centre (o2 also a, b) |
| `water` | a drop, point up | 10 x 15 | water | centre, tip |
| `glucose` | a pyranose ring | 17 x 14 | glucose | centre, oxygen |
| `atp({ phosphates, release })` | ATP, ADP or AMP | 54 x 10 | atp | adenine, ribose, alpha, beta, gamma, centre |
| `camp` | cyclic AMP | 36 x 18 | camp | centre, adenine, ribose, phosphate |
| `acetylcholine({ split })` | split separates choline from acetate | 17 x 10 | ach | choline, acetate, centre |
| `noradrenaline`, `adrenaline` | spheres | | ne, adrenaline | centre |
| `histamine` | ring with tail | 18 x 9 | histamine | centre, ring |
| `transmitter(key)` | ach, ne, adrenaline, histamine | | | |
| `peptide({ kind, n, col, ring, tail, chains, layout, cleave: { at, gap } })` | kinds in `PEPTIDES`: angI, angII, adh, trh, insulin, glucagon, glp1 | angI 65 x 9 | the kind's name, else peptide | centre, first, last, cut, ring, a, b |
| `steroid({ kind, tail })` | kind: cortisol, aldosterone, cholesterol, drug; calcitriol throws | 40 x 24 | the kind (drug for the drug form) | centre, a, d, tail. Hooks: `data-ring` A to D |
| `drug({ family, name, tag })` | the 13 families in `DRUG_FAMILIES` | plug 12 x 17.5 | drug | centre, tag. Extra: glyphBox, tagBox |

Also exported: `steroidGeometry()`.

## 9. kidney.js

### `kidneySection(opts)`: the coronal section
- **Native box:** 140 x about 230, anchored at the hilum.
- **Options:** `side: 'right' | 'left'`, `shrink`, `scar`, `adrenal`, `nephron: true | { lobe }`, `hilum`.
- **Parts:** `kidney cortex`, `kidney` (sinus fat), `kidney medulla`, renal-artery, `kidney pelvis`, ureter, renal-vein, adrenal, `kidney nephron`.
- **`at`:** hilum, cortex, cortex-lateral, medulla, medulla-lateral, pyramid, papilla, calyx, pelvis, ureter, renal-artery, renal-vein, capsule, lobe, nephron, adrenal.
- **Extra:** `geometry`.
- **`outline({ shrink, scar })`:** the ghost for a change step.

### `walledTubule(opts)`: one nephron
- **Native box:** 300 x 380, anchored top-left.
- **Options:** `geom = NEPHRON_GEOM`, `juxtamedullary = true`, `afferentW = 10`, `efferentW = 7`, `jg`, `focus`, `tissue`, `g`, `capillaries`, `radial`, `others`, `phase`.
- **Parts:** cortex, medulla, radial-artery, afferent, efferent, jg, capillary, vasa-recta, `nephron glomerulus`, `nephron proximal`, `nephron loop descending`, `nephron loop thin-ascending`, `nephron loop tal`, `nephron loop tal macula-densa`, `nephron distal`, collecting.
- **`at`:** glomerulus, capsule, vascular-pole, urinary-pole, afferent, efferent, jg, macula-densa, proximal, proximal-straight, descending, thin-ascending, tal, distal, collecting, papilla, bend, capillary, vasa-recta, cortex, medulla.
- **Extra:** `widths`, `along(key, s)`, `geometry`.

### `tubuleCellRow(opts)`: a row of tubule cells
- **Native box:** w x h (default 300 x 170), anchored top-left.
- **Options:**
  - `segment`: pct, tal, dct or principal.
  - `facing`: up, down, left or right.
  - `apical` and `basolateral` slot lists.
  - `n`, `repeat`, `brush`, `capillary`, `ions`, `phase`, `flux`, `block`, `aqp2`, `glyphScale`.
- Ions are molecules.js `species` at `ION_SIZE` 9; capillary cells are `rbcMark`.
- **Parts:** lumen, interstitium, capillary, epithelium, and one part per transporter kind (rename with, for example, `{ sglt: 'sglt2' }`).
- **`at`:** lumen, capillary, interstitium, epithelium, nucleus, apical, basolateral, each kind, `kind-<cell>`, `block-kind`.
- **Extra:** `slots`.

### Other kidney exports
`kidneyGeometry`, `nephronGeometry`, `NEPHRON_GEOM`, `TUBULE`, `TUBULE_W`, `TRANSPORT`, `SEGMENT_CELLS`, `ION_SIZE`.

## 10. lung.js

### `alveolus(opts)`: one alveolar sac in section
- **Anchor:** the sac centre. The box is about 2.2r square, plus the duct.
- **Options:** `r = 56`, `gas`, `fluid` 0 to 1, `fluidCells`, `mouth = -90`, `duct = false | len | { len, w, lumen }`, `cells = true`, `hooks`.
- **Parts:** alveoli, wall, `wall type1`, `wall type2`, fluid, airway.
- **`at`:** centre, lumen, wall, mouth, duct, type1, type2, septum, bottom, fluid.
- **`outline({ r })`:** the sac surface. **`outline({ duct })`:** the duct's lumen edges.
- **Extra:** `geom`.

### `alveolarCapillary(opts)`: the capillary on the alveolar wall
- **Placement:** the same as its alveolus. Pass `around` (an alveolus Art, or `{ x, y, r, s }`).
- **Options:** `w` (the model lumen width; 0 draws a collapsed vessel), `from`, `to`, `equil = .45`, `span = 270`, `cells: { n, phase }` (drawn with `rbcMark`), `exchange: { phase, sites, o2, co2, arrows, cols }`, `feeders`, `net`, `flow`.
- **Parts:** capillary, arteriole, venule, exchange.
- **`at`:** capillary, contact, start, end, in, out, arteriole, venule.
- **Extra:** `along(s)` returns `{ x, y, angle, sat }`; also `geom`, including `geom.ends` and `geom.cells`.
- **`outline({ w })`:** the channel's two edges.

### `lungsFrontal(opts)`: both lungs from the front
- **Native box:** 300 x 260, anchored at the top centre of the trachea.
- **Options:** `breathe` 0 to 1, `lobes` (any of rul, rml, rll, lul, lll), `tree = true`, `under` (markup in picture coordinates, drawn behind the lungs, for example a heart placed at `at.heart`).
- **Parts:** `lungs right-lung`, `lungs left-lung`, `airways trachea`, airways, diaphragm.
- **`at`:** trachea, carina, right-main, left-main, right-lung, left-lung, lungs, notch, lingula, apex-r, apex-l, fissure-h, fissure-r, fissure-l, rul, rml, rll, lul, lll, twig-r, twig-l, heart, diaphragm.
- **`outline({ breathe })`:** both lung outlines.

### Other lung exports
- `alveolusGeometry(opts)`.
- `o2Glyph(x, y, ang, k, s)` and `co2Glyph(...)` are string wrappers over molecules.js `o2` and `co2`.

**Not shared (draw lesson-locally from core helpers, under section 4.0a):** acinus, barrierInset, bronchiole, airwayTree, vqConfluence, exudate.

## 11. body.js (front views; common options `{ x, y, s, rot, flip, parts, key }`)

| Export | Box, anchor | Parts | Points in `at` |
|---|---|---|---|
| `brain(opts)` | 100 x 96, top centre | brain, brainstem, pituitary | cortex, stem, pituitary |
| `thyroid({ parathyroids })` | 56 x 46, middle of the isthmus | thyroid, parathyroid | lobe, isthmus, parathyroid |
| `liver(opts)` | 170 x 96, top of the notch between the lobes | liver | centre, right-lobe, left-lobe |
| `stomach(opts)`, `pancreas(opts)`, `bladder(opts)` | see the comment over each | the organ's name | centre and the organ's own |
| `torso({ height = 780 })` | 344 wide, the crown of the head | body, muscle | arm, shoulder, flank, thigh, armpit |

The reader's left is the body's right: the liver at the reader's left, the stomach at the reader's right.

- `PLACES` is the one list of places a lesson can teach (the syllabus's `place`): `{ name, organ, side, seat? }`.
  `ORGANS` groups them for a phone. To add a place: a line in `PLACES`, a point in `bodyFigure()`'s `at`, then
  `node tools/lab-index.mjs`; `tools/art-tests/body.test.mjs` fails a place with no point.
- `bodyFigure({ key })` is the course page's figure, 1000 x 800, with `at`, `lens` and `crop`. Lessons do not draw it.

## 12. Which module a lesson reaches for

| Need | Use |
|---|---|
| Heart, whole or cut | heart.js `heartSection`, `heartExterior`, `heartIcon`, `heartConduction` |
| Vessel, flow band, streamline | vessels.js (`streamline` is core's) |
| A red cell as the subject | blood `rbc` |
| Red cells in a lumen | blood `rbcMark`, or the `cells` option of vessel, alveolarCapillary or tubuleCellRow |
| Ion, messenger, drug or small molecule | molecules.js (`species` for mixed cargo) |
| Membrane protein, cell, nucleus | cell.js |
| Kidney, nephron, tubule cells | kidney.js |
| Lung, alveolus | lung.js |
| Brain, pituitary, thyroid, liver, stomach, pancreas, bladder, the whole body | body.js |
| Graph marks | chart.js |
| Labels | core `placeLabels` (once per scene) |
| Change-step ghost | core `artGhost(art.outline(normal))` |
