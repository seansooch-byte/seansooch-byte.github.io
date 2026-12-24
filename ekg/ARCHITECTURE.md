# Read This - Architecture

A browser tool for clinical pattern interpretation, built on one principle: **read it the same way every time.** Clinical truth lives in data; rendering never improvises morphology.

**Edition 3 "Projection" (Claude Opus 5.6, 2026-12-22):** the page is new from a blank file. It opens on one figure (a heart's electrical force inside a chest, and the twelve leads drawing it live), and every study shares one screen: the record, and one question docked beside it (`data-lay=side`) or under it (`data-lay=stack`). On a wide screen the read so far stands beside or under the record. After an answer the finding is marked on the record. Edition 2 is frozen at ekg-v2.pages.dev and Edition 1 at ekg-v1.pages.dev; the footer links both.

Deployed at `seansooch.dev/ekg/` (Cloudflare Pages project `sean-sooch-portfolio`) by the site repo: `tools/stage.sh` builds what ships from a commit. This file and `DECISIONS.md`
lie in the served folder because the repo keeps them beside the app; its `.gitattributes` marks every `*.md` export-ignore, so they never reach the site. For the same reason this folder
is never uploaded by hand.

## Modules

| Module | Address | Purpose |
|---|---|---|
| **Opening figure** | no hash | One heartbeat, twelve directions. Twelve hearts to pick from; an infarct swings one arrow to the damaged wall and the leads that face it rise. |
| **12-lead ECG** | `#read` | 14 cases, a fixed 8-step read. Learn: every step answered and marked. Quiz: asks first, then marks. Calipers. |
| **Rhythm strips** | `#rhythms` | 28 rhythms on a live monitor and on six seconds of paper. Once the name is known, what gives the rhythm its name is marked on the strip. |
| **Chest films** | `#cxr` | 18 drawn films and 5 real ones, the same 8-step discipline from outside in. A drawn film can show the same chest without its finding. |
| **Missed** | `#missed` | Single questions that were missed, asked again after ten minutes, one day and four days. Kept on the device only. |

## Files

| File | Role |
|---|---|
| `index.html` | Built by `src/build.py`. Never edited by hand. |
| `og.jpg` | The share image, taken from the opening figure by `src/og.mjs`. |
| `src/page/shell.html`, `style.css` (not served) | The page's frame and its look. |
| `src/page/figure.js` | `HOME_CASES` (each heart with the six leads a phone shows first), `makeFigure()`: the opening figure, one chest and one or two sheets of paper. |
| `src/page/paper.js` | Everything that shows a record: ECG paper, marks, calipers (`makePaper`), the 12-lead sheet (`paper12`), the strip (`paperStrip`) and its marks (`stripSigns`: pure, mm in and mm out), the live monitor (`monitor`; every strip opened makes a new one, and `stop()` takes its frame and its listener off the page), a film with its marks (`filmBox`). |
| `src/page/study.js` | The studies: one state per route, one `render()` for all of them, the lists, the tables, the missed page. `lay()` picks side or stack; in stack the record is sized to the share that `style.css` leaves it, so change the two together. A phone on its side (560 to 1100 px wide, under 500 high) keeps `stack` with its frame turned: record left, question right. `sideways()` here and the SIDEWAYS block in `style.css` hold the same three conditions. `printed()` decides which given steps a quiz may show. |
| `src/page/missed.js`, `takeout.js` | When a missed question comes back; which drawing values to change to take one step's finding out of a drawn film. Both pure and tested. |
| `src/page/app.js` | Addresses, lights, keys, resize. The address is the route and nothing else: the skip link moves the focus without touching it, and no element may have a route's name as its id. |
| `src/part2-rhythm.js`, `src/part2-cxr.js` | The strip's signal and the radiograph engine (below). |
| `src/walk.js`, `src/test-page.mjs`, `src/test-logic.mjs` | The page walked in a browser at 1440, 1024, 375 and 740x360 (a phone on its side), and looked at briefly in 16 odd windows (`fit`), with a check that every answer can be reached and pressed, and a check that no label covers another label, a lead's name or a mark on a film; its rules checked without a browser, and a hand-written table of the label that must stand on every strip. |
| `src/test-engine.mjs`, `src/engines.mjs`, `src/ecg-measure.mjs` | The 12-lead's tests. `engines.mjs` puts Edition 1's engine and this one behind one interface; `ecg-measure.mjs` reads the voltages the way a person with calipers does and never sees the engine's own notes. |
| `src/films.js`, `src/test-films.mjs` | Every drawn film measured (ribs above the dome, borders lost or kept, both costophrenic angles, fluid, knob) against what its key says. |
| `src/lab.html`, `contact.html`, `loop.html` | Contact sheets, for looking: films and strips, 12-leads, vector loops. |
| `rhythms.js` | `window.RHYTHMS`: 28 rhythm objects (clinical criteria, `marks`: what is marked on the strip, the mark that names the rhythm first, and single-lead render params). Source of truth for the Rhythms module. `quiz: false` (PEA) keeps an entry out of the quiz. |
| `vectors.js` | `window.ECG_VECTORS` - 14 hearts as one vector each (rate, intervals, P, QRS, ST, T loops). The only source of what the 12-lead draws. |
| `vector.js` | `window.ECG_VECTOR` - the 12-lead engine: matrix, ten-second record, paper layout, measurements, marks, loop geometry. |
| `reads.js` | `window.ECG_READS`: `{ algorithm, teaching, cases, asked(case) }`. Source of truth for the 12-lead study: 8 steps, 14 cases, keys, words, `given` steps, and per step `evidence` (a line and the marks that show it) and `notes` (territory notes with their source). No drawing values. |
| `cxr.js` | `window.CXR_READS`: `{ algorithm (8 outside-in steps), teaching, cases, asked(case), answers }`. Source of truth for the chest film drill: 18 cases (`render` + keys + `given` + `evidence` with marks as fractions of the film + `notes`). |
| `cxr-films.js` | `window.CXR_FILMS`: 5 real, licence-cleared films (under `films/`, at most 1400 px tall), each with finding, options, 8-step key, evidence marks, and credit, licence, source and what was changed. `pending: true` films are for study in Learn and never enter a scored quiz; the quiz's list says where they are. Load after `cxr.js`. |
| `signoff.json`, `SIGNOFF.html` (app folder, not served) | Every clinical change, old beside new beside the source's words. Only Sean approves. `src/signoff.py` builds the sheet and stamps `pending` on the films. |
| `src/check-data.mjs` | Proves that no single answer is right more than 40 percent of the time it is asked, that every key holds exactly the options that are true of what is drawn (worked out from `render` and from the engine's measurements), and that titles, marks, notes and links hold together. |

## Engine layers

Calibration is fixed and honored everywhere: **25 mm/s, 10 mm/mV** (1 small box = 0.04 s / 0.1 mV).

```
synth(rhythm, seconds)        one lead at 1 kHz -> { sig, beats, atria, spikes }    -> paperStrip, monitor
ECG_VECTOR.record(id)         twelve leads at 1 kHz from one vector                -> paper12, makeFigure
drawFilm(id, values)          a 600 x 720 radiograph (the last 12 are kept)        -> filmBox
```

### Rhythm strip engine (Edition 2, 2026-09-23; source `src/part2-rhythm.js`; Edition 3 made it say what it drew: `atria`, `beats` with `early` or `fusion`, `flutter`, `spikes`, `nodes`, so that a mark never has to guess)
- A beat is built from QRS **vertices** (onset, q, R, S, J; one shape per `qrs.morph`) joined by straight slopes, plus
  asymmetric raised-cosine P and T waves; the whole trace is then smoothed with a 3 ms Gaussian (5 ms for VF and
  torsades). PR = P onset to QRS onset from the data; QT from Bazett (QTc 0.40 s); `t.discordant` puts T opposite
  the dominant QRS deflection; `p.pseudo` adds a pseudo-S (retrograde P); `fusionBeats` gives AIVR an occasional
  P plus intermediate QRS. Sinus rhythms carry about 1.5% heart-rate variability; every strip has slow baseline
  wander and a little muscle noise. Seeded by rhythm id, so a strip is repeatable.
- Rhythm-specific signals: fibrillatory waves (oscillators at 5.6 to 7.5 Hz), inverted sawtooth flutter locked to
  the conduction ratio, second-degree block by group (Wenckebach lengthens then drops; Mobitz II drops with a
  constant PR), complete block with independent P and escape timelines, compensatory versus non-compensatory
  pauses, torsades as a continuously twisting envelope, VF as drifting oscillators with no complexes, and pacing
  spikes 2 ms wide added after smoothing.
- Printed strip: 1 mV x 200 ms calibration pulse, exactly 6 s of rhythm, 3-second marks, and calipers. Monitor: erase-bar
  sweep over a 60 s buffer; no rate on the screen, because rate is part of the quiz.
- `src/test-logic.mjs` measures the rate of every organized rhythm from the SIGNAL (a peak finder, not the engine's own
  notes) against the data.

### 12-lead engine (Edition 3, 2026-12-22; `vector.js` + `vectors.js`, accuracy-critical)
- One vector in space (Frank axes, mV) carries the P, QRS, ST and T loops. The 8 independent leads are its product with Dower's
  1980 matrix; III, aVR, aVL and aVF are made from I and II, so Einthoven's law holds at every sample.
- `vectors.js` (`window.ECG_VECTORS`) is the only source of what is drawn: rate, PR, QRS, QT, axis, and the loops of 14 hearts.
  `reads.js` holds the answer keys, the words and the marks, and no drawing values.
- `vector.js` (`window.ECG_VECTOR`) builds ten continuous seconds at 1 kHz (`record`), lays them out on paper in mm (`sheet`: columns are
  consecutive 2.5 s windows of the one record over a lead II strip of the same ten seconds, which a phone prints on two lines of five, each row as tall as its own tallest wave, a
  calibration pulse per row), measures it (`measure`), turns the marks in `reads.js` into boxes round real beats (`place`), and gives
  the opening figure its data (`cycle`, `shape`, `injury`, `GEOMETRY`, `view`).
- An infarct is one injury vector. ST elevation, its territory and the reciprocal depression all follow from it.
- Full contract, sources and limits: `src/ENGINE.md`. Tests: `src/test-engine.mjs`.

### CXR radiograph engine (Edition 2, 2026-09-23; separate from the ECG engines)
The chest film is **synthesized as a radiograph on a canvas**, replacing Edition 1's schematic SVG. A radiograph is a
projection, so `drawFilm(id, values)` builds an **attenuation field** (600 x 720, about 16.7 px per cm) and
develops it like film: soft tissue (neck, shoulders, chest wall, thicker centrally) minus lung air (deeper laterally
and basally), plus the mediastinum and heart (width = `ctr x thoracic width`, about 1/3 right : 2/3 left of the
midline, with SVC, aortic knob, aortopulmonary window, pulmonary artery, LA appendage and LV contours), descending
aorta, hila, a trachea and main bronchi of air (deviation from `trachea`), spine (bodies, pedicles, spinous
processes), 12 ribs per side with cortical rims (posterior arcs, fainter anterior ribs; 10 posterior ribs above the
dome on a good inspiration), clavicles, scapulae (lateral on PA, over the lungs on AP), humeral heads, a seeded
branching vessel tree clipped to aerated lung, parenchymal mottle, diaphragm domes with deep costophrenic recesses,
the gastric bubble with an air-fluid level, and the lead R marker ("AP PORTABLE" on AP films). Development: 3-pass
box blur (unsharpness), quantum mottle, a sigmoid characteristic curve (penetration shifts it).
Findings are drawn only when present in `case.render`, and because density adds, their signs are physical:
`consolidation` (lobar, fluffy above, air bronchograms, silhouettes its `silhouette` border; a lower lobe leaves the costophrenic angle aerated, so that only fluid blunts it), `effusion` (meniscus,
erases the dome and angle), `pneumothorax` (visceral pleural line, no markings beyond it; tension collapses the lung
onto the hilum, depresses and flattens the dome, widens the rib spaces), `edema` (upper-lobe diversion, perihilar
haze, Kerley B lines, cuffing), `freeAir`, `mass`, `subcutaneousEmphysema`, `mediastinum` shift or widening,
`rotation` (spinous processes and clavicular heads move opposite ways), `inspiration`, `projection`, `lines`
(ETT with radiopaque stripe, NG, CVC, chest tube). Films are seeded by case id and cached; each layer starts from a
reset canvas state, so a film never depends on render order. Source: `src/part2-cxr.js`. In Edition 3
the grain has its own seed, so a film with its finding taken out keeps the same grain and only the finding changes.

## What is kept on the device

`readthis:lights` (on or off, as before), `readthis:edition` (3 once the lights were set here: Edition 2 wrote "off" for everybody at every
visit, so an older "off" is not taken as a choice), `readthis:mode` (learn or quiz), `readthis:missed` (`{ "read/inferior/axis": { n, due } }`).

## Outside addresses

| Who asks | Where | What for |
|---|---|---|
| The page | `fonts.googleapis.com`, `fonts.gstatic.com` | Spectral and Albert Sans. Without them the page uses Georgia and the system's own face. |
| The page | `seansooch.dev/favicon.svg` | The site's mark, from the site repo. |
| `src/check-data.mjs --online`, by hand | `litfl.com`, `www.ebi.ac.uk` (Europe PMC's index) and each linked publisher | Whether every source link still leads somewhere. |

Nothing a visitor types or answers is sent anywhere. Source links and the two archives open only when they are pressed.

## Data flow (mermaid)

```mermaid
flowchart TD
    VS[vectors.js: 14 hearts] --> V[vector.js: one vector, 12 leads]
    V --> FIG[figure.js: the opening figure]
    V --> P12[paper.js: 12-lead sheet, marks, calipers]
    R[rhythms.js] --> SY[part2-rhythm.js: synth]
    SY --> PS[paper.js: strip and monitor]
    X[cxr.js] --> DF[part2-cxr.js: drawFilm]
    X --> TO[takeout.js: without the finding] --> DF
    DF --> FB[paper.js: filmBox]
    F[cxr-films.js: 5 real films] --> FB
    SO[signoff.json: Sean approves] -->|src/signoff.py stamps pending| F
    E[reads.js: steps, keys, words, marks] --> ST
    X --> ST
    R --> ST
    P12 --> ST[study.js: record, read so far, question]
    PS --> ST
    FB --> ST
    ST <--> MI[missed.js: ten minutes, one day, four days]
    MI <--> LS[(this device)]
    APP[app.js: addresses, lights, keys] --> FIG
    APP --> ST
    SRC[src/page + engines] -->|src/build.py| IDX[index.html]
    GF[Google Fonts] -.-> IDX
    EP[Europe PMC, LITFL, publishers] -.->|check-data.mjs --online| E
    IDX -->|footer| V2[(ekg-v2 and ekg-v1.pages.dev)]
```

## Sourcing
All clinical values grounded in the LITFL ECG Library, StatPearls/NCBI, ECGpedia, and AHA/ACC (Fourth Universal Definition of MI for STEMI criteria). Every rhythm and every read case carries a `source` URL. Known source disagreements (axis boundary −30 vs 0, QTc thresholds, posterior vs inferobasal naming, posterior culprit artery by coronary dominance) are encoded as tolerances/dual labels rather than single hard values.
