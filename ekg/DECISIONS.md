# Decisions

Append-only. Newest entries supersede older ones; never edit a past entry.

---

## 2026-05-28 - CXR rendering: schematic SVG engine for the drill, real images for recognition

**Context.** The Read the CXR module needs chest films to read. The EKG reader synthesizes its waveforms procedurally because an ECG is a 1D signal that can be reproduced faithfully from sourced numeric parameters. A chest radiograph is a complex grayscale image and cannot be procedurally generated to look real from parameters.

**Decision.** Two-part approach:
1. **Schematic SVG engine** drives the systematic-read *drill*. Anatomy and findings are drawn as SVG from `cxr.js` case data (`render` block). This preserves the project's core principle - clinical truth in data, rendering never improvises morphology - and keeps the single-file/0-dependency pattern.
2. **Real, license-cleared images** drive a separate *recognition* mode, so learners train on real radiographic texture and subtle findings the schematic cannot convey.

**Alternatives considered.**
- *Real images only.* Most authentic, but you cannot guarantee one-unambiguous-finding-per-step on a real film, licensing must be cleared per image, and it abandons the data-is-truth rendering discipline.
- *Schematic only.* Clean and fully controllable, but a diagram cannot teach real-film pattern recognition - a gap the user (the accuracy verifier) correctly flagged.

**Rationale.** The drill is about *the method* (fixed outside-in order, what each finding means, how it changes the read) - a schematic is sufficient and superior for control. Recognition is about *the eye* - only real films do that. Splitting the two lets each mode be honest about what it teaches. SVG (not Canvas, which the EKG engine uses) was chosen for the schematic because anatomy is naturally expressed as vector paths, gradients, and opacity.

**Constraints that follow.**
- Real images must be public domain, CC0, or CC-BY/BY-SA with attribution; license + source URL recorded per film in the manifest. Bundling licensed image files does not violate the "0 dependencies" claim (that refers to JS/build tooling).
- Read order is "outside-in" (adequacy, periphery, airway, lungs, heart/mediastinum, diaphragm, lines, impression), matching how films are read on the wards rather than the RIPE+ABCDE or A-G mnemonics.

---

## 2026-05-28 - Recognition ships with 5 real films; pneumoperitoneum dropped from recognition

**Context.** Recognition mode needed real, license-cleared chest films, sourced "I propose, you approve". Six findings were targeted to mirror the schematic drill: normal, consolidation, pneumothorax, pleural effusion, cardiomegaly, and pneumoperitoneum.

**Decision.** Ship 5 films, all from Wikimedia Commons, every one visually verified against its claimed finding before wiring in:
- normal (CC0, Mikael Häggström), right middle lobe pneumonia (CC0, Häggström), left pneumothorax (CC BY-SA 2.5, Ves Dimov / Clinical Cases), left pleural effusion (CC BY-SA 2.5, Clinical Cases), cardiomegaly (CC BY-SA 3.0, SCiardullo).
- A "Right middle lobe consolidation" option was added to the lungs step because the only well-licensed CC0 pneumonia film is RML, not lower-lobe; mislabeling it "lower lobe" would have been clinically wrong (RML silhouettes the right heart border, not the diaphragm).
- **Pneumoperitoneum is excluded from recognition.** No erect, un-annotated, acceptably-licensed chest film with a subdiaphragmatic free-air crescent exists on Commons; candidates were either supine abdominal films, composites with a CT panel, or had the answer burned into the image. The canonical teaching examples are almost all CC-BY-NC (Radiopaedia), which is excluded. The schematic drill still teaches pneumoperitoneum.

**Rationale.** Better to ship 5 films that are each unambiguous and correctly labeled than to pad the set with a weak or mislabeled image. Accuracy of the labeled finding is the whole point of recognition.

**Constraints that follow.**
- Read-key judgment calls on real films default to the conservative call when a secondary finding cannot be confirmed from the image (e.g. tracheal/mediastinal shift on the pneumothorax and effusion films is left "central" because deviation was not clearly visible, even though the source pages mention it).
- The ECG calibration header (25 mm/s, 10 mm/mV) is hidden on the CXR module; it is meaningless for a radiograph.

## 2026-09-22 - Edition 2 "Reading Room": the read becomes a report that fills in

**Context:** App redesign program (Claude Opus 5.5). Edition 1 (dark teal/rose cards, Fraunces/Inter) presented each read step as a card that replaced the previous one, so a finished read left nothing on screen but the impression.

**Decision:** A reading-room layout: worklist, lightbox, report. The 8-step read is a single report: finished steps stay written with their answers (and a tick or cross in quiz mode), the open step shows question, method and choices, and finishing writes the impression. One `makeReader` drives both the 12-lead and chest-film reads. Any case can be opened from the worklist (Edition 1 only cycled "New case"). Keyboard: digits choose, Enter advances, L toggles room lights. Engines untouched.

**Also fixed:** the rhythm quiz printed the rhythm's rate range in the strip header, which gave the answer away; it now reads "rate: measure it" until answered. Real-film titles (which name the finding) stay hidden in the worklist until answered. On phones the 12-lead keeps a readable 720 px width and scrolls sideways.

**Alternatives considered:** keeping the card-per-step flow in a new skin (rejected: the report metaphor is the redesign, and it teaches the systematic read better because the whole read stays visible).

## 2026-09-23 - The chest-film drill renders synthesized radiographs, not a schematic (supersedes "deliberately not photorealistic")

**Context:** Sean: "Repair the chest films in Read This. The SVG generated ones can look so much better." Edition 1's schematic (flat shapes, evenly spaced rib arcs, no lung markings) could not show what a film is read for: markings stopping at a pleural line, a border lost against an opacity, overlap of bone and soft tissue.

**Decision:** Replace the SVG schematic with a radiograph synthesizer (Edition 2 engine, `part2-cxr.js`): build an attenuation field from anatomy plus the case's findings, then develop it (blur, mottle, characteristic curve). Signs fall out of the physics instead of being drawn: the silhouette sign, the meniscus, the deep lateral recesses, the spine fading behind the heart. The data contract is unchanged (cxr.js is untouched; nothing is drawn that is not in `case.render`).

**Alternatives considered:** a better SVG (gradients and filters can soften shapes but cannot sum overlapping densities, so every sign would still be painted by hand); licensed real films for the drill (the multi-finding cases need films that exactly match each answer key; recognition mode already uses the 5 real films that could be cleared).

**Also fixed:** Edition 1 drew the rotated film's spinous process as a red marker (a colour a real film never has); rotation is now shown the way it is read, by the spinous processes and clavicular heads moving opposite ways. Verified: all 8 cases render (about 150 ms first paint, cached after), identical pixels in forward and reverse render order, desktop and 375 px.

## 2026-09-23 - Rhythm strips: a new single-lead engine, and three accuracy fixes

**Context:** Sean: "Improve the rhythm strips next." Edition 1 summed Gaussians for every wave, so complexes were round humps (VT looked like a sine wave), the monitor scrolled a 14 s loop with a seam, VF was per-sample noise, and three render flags in rhythms.js were silently ignored (t.discordant, p.pseudo, fusionBeats).

**Decision:** A new rhythm engine (`part2-rhythm.js`, spliced by build.py in place of Edition 1's block, keeping the helpers the 12-lead engine shares): vertex-built QRS complexes smoothed into a real trace, asymmetric P and T, rate-dependent QT, every render flag honoured, rhythm-specific signals, real paper (calibration pulse, 3-second marks, calipers) and an erase-bar monitor. Data stays the single source of truth.

**Accuracy fixes found on the way:**
- **Mobitz II was drawn as high-grade block.** Its data said ratio '3:1' and the engine conducted one P in three, while the entry teaches an intermittent drop with a constant PR. rhythms.js now says '4:3' (three conducted, one dropped) with a comment.
- **"Compensatory" PVCs and PJCs were interpolated.** Edition 1 drew the next sinus beat 0.34 s after the PVC; a compensatory pause means that sinus impulse is not conducted and the next beat lands two RRs after the last normal beat. Fixed; the blocked sinus P still fires on time, hidden in the PVC's ST-T.
- **VT and idioventricular T waves were concordant** although the data said discordant.

**Verified:** `lab_rhythm.py` measures the rate of every organized rhythm from the signal with an R-peak detector: all within 3% of the data (NSR 74.9 vs 75, flutter 150.0 at 2:1, Wenckebach 49.6 vs 48.75, Mobitz II 45.5 vs 45, complete block 38.0). Calipers read 800 ms / 75 per min / 20 small boxes for a 0.8 s drag. Quiz still masks the rate header.

## 2026-12-22 - The 12-lead is one vector, projected (supersedes the per-lead synthesis of Edition 1)

**Context:** Edition 1 drew each lead by its own rules: limb leads from the cosine of the axis, chest leads from a profile, ST shifts typed in per lead. The audit measured the result: Einthoven's law broken by up to 1.14 mV, ST shifts cut off at the T peak, a VT like a sine wave, an LBBB with no notch and an axis 45 degrees off, a long QT that measured 450 for a stated 520, and columns that did not line up with the strip.

**Decision:** One vector per case, with P, QRS, ST and T loops, projected through Dower's 1980 matrix. ST elevation, reciprocal depression and R-wave progression are results. Drawing values live in `vectors.js`; `reads.js` keeps only keys, words and marks.

**The matrix:** the 1980 paper was not open to read. Its inverse is printed, identically, in two open papers (PMC9106114, PMC6678609), and the pseudo-inverse of the matrix used here gives all 24 of those numbers to three decimals.

**Alternatives considered:** Kors regression (published in the direction ECG to vector; its inverse is not a designed synthesis matrix); textbook hexaxial angles for the limb leads with Dower for the chest (keeps the familiar 60 degree star, but then the twelve leads are not one projection); recorded ECGs (licensing, and no recording matches a key step by step).

**Consequences:** ten QT values and two axes changed so that key, words and trace agree (table in `src/FOR-DATA.md`). Leads are tied together, so a lateral infarct also lowers V1 a little, as it does in people. Right-sided and posterior leads are not drawn: no published coefficients were found.

**Verified:** `src/test-engine.mjs`: 15 tests taken from the audit's numbers, all failing on Edition 1's engine and passing here, and 41 criteria. All 14 cases were looked at beside real examples. No cardiologist has reviewed them.

## 2026-12-22 - Some steps are given, so that "always normal" stops paying

**Context:** Every case asked all eight steps, and most steps are normal in most cases. Picking the commonest answer for each step scored 67 percent on the 12-lead, 79 percent on the drawn films and 89 percent on the real ones. Case titles also gave answers away ("Case 9 - Dyspnea, fast and regular").

**Decision:** All eight steps stay in every case and in order, but a case names the steps that are printed already read and not scored (`given`). "Normal" was split where the difference is real and drawn (PA or AP; sinus rhythm or sinus bradycardia; a normal axis or one that leans left). Ten chest cases were added. Titles are neutral. `src/check-data.mjs` fails when any single answer, or any fixed position, is right more than 40 percent of the time. Now: 37 percent on the 12-lead, 35 percent on the drawn films.

**Alternatives considered:** only abnormal cases (teaches that every film is abnormal); weighting the score (hides the problem from the learner); dropping normal steps (breaks the fixed order, which is the point of the app).

## 2026-12-22 - Clinical changes go through a sign-off file, and three real films are held back

**Context:** The keys of three real films contradicted the films and the pages they came from: a tension pneumothorax keyed "trachea central", a massive effusion keyed "lungs clear", a right middle lobe pneumonia said to hide a heart border that is plainly there.

**Decision:** Each clinical change is an entry in `signoff.json` (old, new, source, its words, date, status) and is shown in `SIGNOFF.html`. The three films carry the proposed key and `pending: true`, and stay out of the scored quiz. The full read of a real film is study only: five films cannot be balanced over eight steps.

**Alternatives considered:** replacing the films (few open-licence films say what they show, and these teach well once read rightly); keeping the old keys until approval (the study view would go on teaching the error).

## 2026-12-22 - Radiology Masterclass and open-access papers as the chest sources

**Context:** Two of its pages were linked at dead addresses, and Radiopaedia, StatPearls and NCBI Bookshelf refuse automated reading, so nothing taken from them could be checked.

**Decision:** Chest steps and cases now cite Radiology Masterclass pages and Europe PMC papers that were opened on 2026-12-22. LITFL links are checked against LITFL's own index, because the site refuses scripts on pages that exist.

## 2026-12-22 - Edition 3 opens on the vector figure, and the page is built from one folder

**Context:** Edition 2 opened on a list of rhythms in a dark room. A newcomer saw a worklist and had to know what to pick. Its page was glued together from Edition 1 engines, a shell and a UI file kept in another folder.

**Decision:** The page opens on one figure: the heart's force inside a chest, twelve leads around it, and twelve live traces. Picking an infarct swings an arrow to the damaged wall. The limb leads are shown from the front; when a chest lead is picked, the view tips and looks down on a slice through the heart, because the two planes do not fit in one view. `src/build.py` makes `index.html` from `src/` alone, and puts each data file's checksum in its address so a new page never meets old data.

**Alternatives considered:** a hexaxial wheel (correct, but it needs the lesson it is meant to give); a 3D library (a dependency and a loading time for one shape); keeping the lead discs of both planes in one view (V4 to V6 sit on top of each other from the front).

**Consequences:** `#read`, `#rhythms` and `#cxr` open what they always did. A visit without a hash used to open the rhythms and now opens the figure.

## 2026-12-22 - Every step is marked on the record, and the record and the question share the screen

**Context:** In Edition 2 the answer was a sentence in a report below the trace. The learner had to find the finding again without help, and on a phone the trace and the question were never on screen together.

**Decision:** The record takes the width. The question is docked beside it, or under it on tablets and phones, where the record scrolls to the marked beat. The marks come from `evidence` in the data and are placed on real beats by the engine. Learn shows every step answered and marked; Quiz asks first.

**Alternatives considered:** a separate "show me" button (one more thing to press for the part that teaches most); marks drawn by hand for each case (they would drift from the trace).

## 2026-12-22 - Take the finding out, on drawn films only

**Context:** A sign is easiest to see against the same chest without it. No real pair of films can show that.

**Decision:** `without(case, step)` changes only the drawing values behind that step, and the film cross-fades. Shifts that the finding causes go with it (tension: air, trachea and heart return together; gas in the chest wall belongs to another step and stays). Real films have no such button.

**Consequences:** the film grain got a seed of its own, so nothing else changes between the two pictures. Consolidation is drawn lighter (density 0.74 to 0.60): at the old value the lobe was whiter than the heart and the liver beside it, so the border it touches showed as a step where the key says it is lost (measured in `src/FROM-DATA.md`).

## 2026-12-22 - Missed questions come back on a short schedule, on this device only

**Decision:** A missed question is kept by itself, not with its whole case. It is asked again after ten minutes, one day and four days, and leaves after three right answers in a row. A right answer before it is due changes nothing. The list is in localStorage; there is no account.

**Alternatives considered:** a full spaced-repetition algorithm (needs months of use and a grade for every answer; this is a short course); repeating the whole case (seven answers to practise one).

## 2026-12-22 - Lights are on unless they were turned off here (supersedes the dark room default of Edition 2)

**Context:** The paper and the films are the bright things on the page. Edition 2 stored "off" for every visitor on every visit, so its value says nothing about a choice.

**Decision:** The page is the grey of an unlit view box. The key `readthis:lights` stays; an "off" counts only when `readthis:edition` says it was chosen in Edition 3.

## 2026-12-23 - A phone gets six leads first, and all twelve below (changes the opening figure of 2026-12-22)

**Context:** On a phone the twelve leads pushed the chest, the sentence or the way in off the first screen, so the figure did not explain itself.

**Decision:** Each heart names the six leads that carry its lesson. A phone shows those under the sentence, on the same screen as the chest and the first door; the full twelve follow further down. The browser walk fails if a sentence names a lead that the six leave out.

**Alternatives considered:** twelve leads at a smaller scale (labels under 12 px); a strip that scrolls sideways (hides the leads that move).

## 2026-12-23 - The record and the question share the screen by fixed shares (extends the entry of 2026-12-22)

**Context:** When the record was sized from the room the words left over, a long text made the record small, and the page scrolled itself to make up for it.

**Decision:** Stacked, the record gets its share first and long words scroll inside the panel. The page itself does not move on arrival.

## 2026-12-23 - A quiz prints only what comes before the question

**Context:** Steps that are given and not scored were all printed from the start, and some of them answered a later question.

**Decision:** A given step appears once the read has passed it. The data test and the browser walk both check it.

## 2026-12-23 - The LBBB note no longer says that guidelines differ

**Context:** The paper cited says that the American and the European guideline agree about a new LBBB without symptoms. No source opened says that they disagree about one with symptoms.

**Decision:** The note states what the European guideline of 2023 advises and that a negative Sgarbossa score does not rule out an infarct, both from ECGpedia's LBBB page. It waits for sign-off with the rest.

## 2026-12-23 - A key is every option that is true of the record, and a test works that out from the drawing

**Context:** Two films marked true answers wrong: "A dome border is lost" beside a blunted angle, and "Cannot be sized on this film" on an AP film whose heart is also pushed aside. Looking for the same fault elsewhere found more: the right heart border lost under the large effusion, a blunted angle drawn on both lower lobe pneumonias, and "Normal size, sharp borders" on the wide mediastinum.

**Decision:** `check-data.mjs` derives the true options of every step from the values that draw the record, and fails unless the key is exactly that set. Where a finding was drawn by accident (the pneumonia angles) the drawing changed and the key stayed. Where a normal answer could be true beside another finding, its words now say "Normal".

**Alternatives considered:** accepting the two reported answers only (leaves the cause); taking the extra options away on those films (tells the learner something by their absence).

## 2026-12-23 - A phone prints ten seconds of lead II on two lines (changes the phone layout of 2026-12-22)

**Context:** The method for an irregular rhythm is to count the QRS complexes in ten seconds and multiply by 6. The phone printed about five.

**Decision:** Lead II runs over two lines of five seconds, labelled with their times, and the beats are numbered 1 to 21 once the step is answered. On a phone the intervals are marked there too, because the lead II cell is too narrow for three labels.

**Alternatives considered:** changing the words to "count five seconds and multiply by 12" (doubles the error of a miscount, and is a second method to learn); a strip that scrolls sideways (the beats counted leave the screen).

## 2026-12-23 - The label placer looks for free space, and the walk fails when it finds none

**Context:** Labels were put at fixed offsets from their mark, so on a phone some covered each other, a lead's name or the ring they named.

**Decision:** A film label takes the nearest side that covers no label, no outline and no printed text; an ECG label also keeps off the lead names. `walk.js` measures every label at every step at 1440, 1024 and 375.

## 2026-12-23 - A phone on its side has the study frame turned, and the question under a strip has a least height

**Context:** On a phone held sideways the strips took the whole height, and the question and its four answers were left 0 to 20 px. The same happened in any window up to 820 px wide and lower than about 600.

**Decision:** Between 560 and 1100 px wide and under 500 high, the one-screen frame is turned: the record stands on the left at the scale of an upright phone, and the question has the rest of the width. All three studies use it. In every other low window the question panel under a strip keeps 220 px, and the page scrolls. A sliding browser bar no longer redraws the record there; turning the phone does.

**Alternatives considered:** the wide layout with its fixed side panel (its large type and heading leave about 120 px for the words at 844 by 390); only a least height (it works, but the strip and the answers are then not on one screen); a smaller 12-lead that fits whole (under 2.8 px to the mm the values beside the lead names run together).

## 2026-12-23 - The marks of a strip are named in the data, and the engine says what it drew

**Context:** Every strip got the same three marks: the first P and PR, and one QRS. On the premature atrial and junctional strips they sat on normal beats, and the early beat, which is the whole finding, had none. Flutter waves, pacing spikes, the twist of torsades, the rsR' of a right bundle branch block and the delta wave had none either.

**Decision:** Each entry of `rhythms.js` lists its `marks`, the one that names the rhythm first, as `reads.js` does for the 12-lead. `synth()` returns what it drew (early and fusion beats, flutter waves, spikes, the places where torsades turns over), and `stripSigns()` in `paper.js` turns names into places. An early beat takes the paper for itself: a box round it with its own PR or QRS, its own P, and the distance from the beat before to the beat after, two RR or less. A table written by hand in `test-logic.mjs` says which label each strip must carry, and the test finds the early beat in the signal and checks that the box stands round it.

**Alternatives considered:** a special case for the two reported strips (the other eight would still say nothing); keeping the normal PR beside the early one (two PR values on one strip is what misled the reader).

## 2026-12-23 - A lead that rises beside an infarct is named, and the drawing stays

**Context:** The lateral case has V4 up 1.7 mm, as high as V5, and the septal case has V3 up 1.8 mm. Neither was mentioned.

**Decision:** Both stand in the words and carry a mark (`beside: true` in `reads.js`). The opening figure shades them and does not list them, because its sentence names the leads that face the wall. A test fails when a lead over its STEMI limit is left out.

**Alternatives considered:** lowering V4 in the drawing. With one vector, V4 drops under 1 mm only when V5 is down to about 1.1 mm, which is hardly an infarct any more.

## 2026-12-23 - The skip link moves the focus, and the address stays the route

**Context:** The skip link pointed at `#main`, which the router read as an unknown page and opened the home page. The steps on the 12-lead had the id `read`, the same as the page's address, so the browser started the first Tab there.

**Decision:** The link focuses the page and leaves the address alone; `#main` typed by hand changes nothing. The section is called `sofar` now. The browser walk presses the link on every route and fails if an element has a route's name as its id.

## 2026-12-23 - The page says where the three re-keyed films are, and nothing about who has still to read them (changes how the entry of 2026-12-22 on the sign-off file is shown)

*By Claude Opus 5.6.*

**Context:** Learn printed "This key was re-read in December 2026 and waits for a second look", and the quiz's list printed a line like it three times. That is a note about how the app is made. Sean's call, passed on for the launch: visitors get no line about wording that waits for his review.

**Decision:** The three films stay out of the scored quiz. The quiz's list says once that they are for study in Learn. No page says that Sean or any clinician reviewed or approved a key, and the footer keeps the plain fact that no cardiologist or radiologist has reviewed the cases. In `signoff.json` every entry stays `pending`, and `signoff.py` still decides from it what the quiz may ask. `test-logic.mjs` reads every served file for both halves of this.

**Alternatives considered:** saying nothing at all (the quiz then holds two real films where the door promises five, with no reason given); putting the films in the quiz (their keys are new, so they would be scored before anyone checked them).

## 2026-12-23 - Edition 2 has an address of its own, and the footer links it

*By Claude Opus 5.6.*

**Decision:** Edition 2 is frozen at ekg-v2.pages.dev before this edition replaces it. The footer names this edition in a sentence and gives the two archives, the home page and the lights as one row of links, each 44 px high, in place of a sentence with links inside it.

**Consequences:** the archive has to answer before the site repo is staged, so that no visitor meets a dead link.

## 2026-12-23 - A monitor ends with stop()

*By Claude Opus 5.6.*

**Context:** Each strip opened made a live monitor whose listener stayed on the document until the browser tab was next hidden. The listener looked for itself whether its box had left the page.

**Decision:** The page already calls `stop()` whenever a strip gives way to another view, so `stop()` now cancels the frame and removes the listener, and the listener no longer has to ask. `test-logic.mjs` opens six strips with a stand-in for the browser and counts what is left.

**Alternatives considered:** one monitor kept and handed a new rhythm (its canvas, gain and loop are all sized to the strip, so nothing would be saved).

## 2026-12-23 - 44 px holds for every control on a phone, links included

*By Claude Opus 5.6.*

**Context:** The browser walk let Learn and Quiz pass at 36 px and did not look at the name of the site or the source links. They were 41, 43 and 15 to 21 px high.

**Decision:** Learn and Quiz are 44 px at every size, with their frame drawn inside that height so nothing else moves. On a phone a link that stands alone is 44 px high; a link inside a sentence is padded to the same reach, which does not change the lines. The walk has one limit now, and measures these too.

## 2026-12-23: The footer no longer says who has not read the cases

By Claude Opus 5.6. Supersedes one sentence of the entry on the three re-keyed films.

**Decision:** The footer drops the sentence "No cardiologist or radiologist has reviewed the cases yet." Sean asked for no line on the
page about wording that waits for review, and will see to the review himself. The footer keeps "For learning, not for care." Still true, and tested:
no page says that anybody reviewed or approved a case, the three films stay out of the scored quiz, and every entry in `signoff.json` is pending.
