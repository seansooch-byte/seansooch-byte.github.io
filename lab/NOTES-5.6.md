# The Lab, Pass 5.6

Claude Opus 5.6, 22 and 23 December 2026. Branch `edition/apps-5.6`, nothing committed or deployed. The shell and the course page come
first, then each lesson job, then the assembly that put them together, then the repairs. Where two sections differ, the later one is right.

**Before the pull request, merge `main`.** This branch was cut from `069c41a`; `main` was at `ceaf895` on 23 December, and it may have moved
again. The steps are in the last section, under "The merge".

## What changed, and why

**Every lesson wears Atlas.** The old page was a green-grey poster: Anton capitals, a title taking half the first screen,
the picture under the fold. Now the lesson is a plate and its legend. The picture is on the first screen at 1440 and 1024
wide, with its step, title and caption beside it. On a phone the step and title come first and the picture under them; after Next both are
whole on a 375 x 667 screen, and the caption is a short scroll below. Two colours mean something: oxblood is pressed, blue
is what changed. Faces are Libre Baskerville and Commissioner. Night is one press in the bar and is the site's own
choice (the same saved `theme`), set before the first paint. The steps are a numbered margin on a wide screen and a list
opened from "Step 3 of 18" on a small one.

**The art library's paused integration is in** (`d8eedf2`): its changes to the blood, cell, core, kidney, lung, molecules and
vessels modules and their tests, recoloured for a white plate, with labels measured again in the new face. The six half-done
lesson redraws in that commit (Frank-Starling, nephron, renin, insulin, HPA, calcium) were finished by the lesson jobs below.

**The course page opens on a body.** 48 numbers stand where their lessons happen, drawn from the lessons' own art, with
one cell under a lens for what is too small to place. Pointing at a number shows that lesson's picture; pressing it opens
the lesson. Lessons you have finished are inked. On a phone, a tablet or any touch screen the parts of the body are named and each opens its lessons.
Every lesson has its own small picture in its row, and the 30 planned ones are folded under their units. The page is
half as long (wide 17,701 to 9,145 px, phone 28,739 to 17,826).

**The gate has a floor under the teaching.** Lessons 39 and 43 to 46 had shipped with captions of 15 to 27 words and 3 to
8 defined terms, because nothing measured it. See the pipeline note below for what is now an error.

**Nobody types `?v=` again.** `node tools/lab-index.mjs` stamps every script and sheet by its bytes, in every lesson.

Smaller things: a motion with named parts says which is playing without squeezing its slider; three labels that ran off
their pictures (lessons 17, 20, 33) are back inside; titles wrap by themselves, which gives a phone's first screen a line
back where the title is short.

## What was dropped

- Anton, Space Grotesk, the green panel behind pictures, the giant titles, the arrows in Back and Next.
- The course page's map of dots, replaced by the body. `[data-lab-dot]` still marks every lesson, so progress still shows.
- Nothing a reader had: no lesson, step, caption, question, address (`#step-N`, `#quiz`, `#clinical` ...), saved progress or
  clinical value changed by the shell. The seven rebuilt lessons (22, 23, 39, 43 to 46) have new words, and all but 22 have new step counts: see their sections. Titles lost their forced line break, not their words.

## Decisions, with what else was considered

- **Night dims the plate and does not invert it.** Tissue colours are the lesson; an inverted heart teaches the wrong thing.
- **An import map stamps the kit's modules**, instead of a build step or typed versions: lessons stay plain files, and a
  reader can never mix two days' modules.
- **The figure is written to a file** (`lab/kit/atlas/body.svg`, 29 KB compressed), not drawn in the reader's browser: the course
  page then needs none of the art library.
- **The five thin lessons were not added to `tools/lab-owed.json`.** That list only shrinks. They were rebuilt instead, and the list is now empty.
- **The moving-steps floor is in the walk, not the gate**: only a browser can tell a moving picture from a still.

## Build, test, deploy

```
node tools/lab-plates.mjs http://localhost:8120 <slug>   # only for a lesson whose first picture changed; needs Chrome and cwebp
node tools/lab-index.mjs                                  # figure, heads, course page, sitemap; run after every change in lab/
node tools/lab-check.mjs                                  # the gate
node --test tools/lab-check-test.mjs                      # the gate's own tests
node --test tools/lab-{leftbeat,lungs,insulin,plaque,coronary,troponin,sources,quiz,progress}-test.mjs   # the models, the citations, saved answers and progress
node tools/lab-water-calcium-test.mjs && node tools/pv-beat-test.mjs    # lessons 22 and 23; lesson 1
node tools/lab-art-test.mjs                               # the art library
python3 tools/edition_test.py                             # the site
node tools/lab-walk.mjs http://localhost:8120 [slug ...]   # every step in Chrome, then a read-through; about 17 seconds a lesson
```

Serve the repository's root. This folder is a sparse checkout without `two-stories/`, so four tests in `edition_test.py`
and `build.py --check` fail here on that page alone. Deploy is the site's own (`tools/stage.sh`, then `tools/audit.sh`), and
`stage.sh` runs the gate, which passes and prints the lessons owed a reading. Outside `lab/` this changes `v5/lab.css`,
two sentences in `content/record.json`, `ARCHITECTURE.md` and `tools/`.

## Known

- Two time budgets in `lab-art-test.mjs` (a heart frame, the hemoglobin) missed on this Mac before this work and still do.
- After a lesson's plate step is redrawn, take its pictures again with `lab-plates.mjs`.
- **The next lessons to redraw** are 11 (acid-base), 10 (ventilation and perfusion), 14 (thyroid), 17 (pharmacokinetics) and 20 (immune response),
  then 9 and 29. They are correct, and plainer than their neighbours: 17's organs are boxes, 14's glands are pills, 20's cells are discs and stars, 9 to 11 draw lungs of their
  own and 29 its own brain. Their fixed blues are gone, so blue means a change in every lesson.

## For Sean to decide

1. **The faces come from Google today.** `node tools/lab-fonts.mjs` downloads four files and their licences and points the kit at
   them. It was not run, because downloading is yours to allow.
2. **The outside pipeline must change the same day this merges**, or its next lesson will fail the gate. The note is below.
3. **Who reads the 48 lessons that are owed a reading?** It was 21 before the repairs. Every lesson has since gained written definitions, so none has been
   read as it stands. `node tools/lab-check.mjs` names them on every run. A second tool, or you, reads the
   lesson as it stands; its last revision in `lab/apps.json` then gets that name in place of `null`. Today an owed reading prints and does not
   stop a deploy of a lesson that is already live. If it should, say so: it is one line in the gate.
4. **Cloudflare still adds four hours** to scripts and styles on seansooch.dev. The stamps make that harmless; "Respect
   Existing Headers" would end it.
5. **Merging to `main` is what the lab's automatic deploy reads.** Merge only when you are ready for all of this to be live.
6. **No clinician has read** the rebuilt lessons (22, 23, 39, 43 to 48), or the numbers and wording listed under "Clinical points" in the last five sections.

## Paste-ready note for the lab pipeline

> The Lab has a new shell, Atlas. Before your next lesson, take fresh copies from the repo of `lab/kit/`, `lab/FORMAT.md`,
> `tools/lab-*.mjs` and `tools/build.py`, and drop your own templates for the page head and the top bar.
>
> 1. Read `lab/kit/ATLAS.md` (one page) before drawing or writing. The lesson to match is `lab/heart-sounds-murmurs/`.
> 2. The head template is in `lab/FORMAT.md`. Leave `<!-- shell -->` and `<!-- /shell -->` in it; do not write what goes between
>    them, any `?v=`, or any link to Google Fonts. Titles are plain text with no `<br>`.
> 3. In `lab/syllabus.json` give the module a `place`, one of the ids in `lab/kit/atlas/body.json`.
> 4. When the lesson works, serve the repo's root and run `node tools/lab-plates.mjs <base> <slug>`, then `node tools/lab-index.mjs`.
>    Commit what they write: `plate.webp`, `plate-s.webp`, the head, `lab/index.html`, `sitemap.xml`.
> 5. `node tools/lab-check.mjs <slug>` now also fails: captions averaging under 35 words; fewer than 15 `<dfn>` terms; art imported and
>    never drawn; a new lesson nobody but its builder has read; a revision in `lab/apps.json` that does not say who read it (write
>    `"reviewer": null` if nobody has, and never a name for a reading that did not happen); no place or picture; any colour or
>    face from the old look; a head behind the kit. It prints `owed:` for each lesson still waiting for its second reader.
> 6. The gate also fails: a term with no definition of its own (write a `data-def` on the `<dfn>`: at least six words, shared with no other term, unless its
>    sentence defines it alone); "mm Hg" outside a quotation; a `plate` or `plateAt` in the syllabus that names no moment of the lesson.
>    `node tools/lab-walk.mjs <base> <slug>` now also fails: a label past the picture's edge, at the end of a motion or, on a phone, on the way there; fewer than two steps in five moving; a lesson
>    read to its last step with Next that the course page does not count as finished.
> 7. Never add to `tools/lab-owed.json`. Never change a clinical value without a source you opened.

## Lessons 2, 3 and 5 redrawn (job redraw-a, 22 December 2026)

Finished from `git show d8eedf2:lab/<slug>/...`. Captions, quiz answers, models and `clinical-values.json` are untouched.
All colour comes from the art library's palette; no file in `lab/kit/` changed.

**Lesson 3, Frank-Starling.** Every heart is the shared cutaway and is larger. Step 4 shows a sarcomere across the plate.
Step 10 was a map of boxes; it is now one heart with filling, strength and afterload named where they act, over the sum
"blood per beat x heart rate = cardiac output". Steps 11 to 16 have a lower graph and two hearts a third larger, full and
emptied, with the change named under each. What is left behind is named only when the squeeze itself changed.

**Lesson 2, the nephron.** The tissue is a lobe of kidney: capsule, cortex, and a medullary pyramid that narrows to the
papilla. The words that sat on pink tissue in white halos now stand on the plate beside it. Step 2's filter is a tuft of
four folded capillary lobes with podocytes, a wide arteriole in and a narrow one out, inside a closed capsule. The chart in
Explore freely names its last values beside the lines instead of on them.

**Lesson 5, renin.** Steps 10 to 15 and both tabs were two columns of bars. They are now the organs that run the relay:
kidney, liver, lungs, arteriole and dial on the left; adrenal gland, tube cells and the potassium in a vessel on the right.
The arteriole's opening, the dial and the potassium follow the model; every bar is kept. "Felt by the kidney" is inside the
picture on a phone. Potassium now hangs from the tube cells, not from aldosterone, so an aldosterone antagonist's one cross
cuts both of its effects. Step 6 adds the arteriole cut across. Step 9 fills its frame. Kidneys are drawn once and kept, which
took a frame from about 18 ms to about 4. Terms that light a part inside a lens now light it; the lens had been dimming it.

**Dropped.** The box map, the bar-only relay, the small molecule beside each relay name, and a liver drawn only for lesson 5.

**Punctuation.** The gate bans en dashes in redrawn lessons, so "Frank-Starling" and "Renin-Angiotensin-Aldosterone" have
hyphens in these lessons' pages and in lesson 3's `plan.json`. (The assembly gave `lab/apps.json` and `lab/syllabus.json` the same.)

**Checked.** Gate clean on all three; walk 844 checks, all pass; every step looked at wide, a sample of steps at 1024, on a
phone and at night. Art tests 276 pass, 2 fail: the two time budgets named above. No second tool has read the new pictures:
`lab/apps.json` says so in a revision for each.

## Lessons 13 and 15 redrawn (job redraw-b, 22 December 2026)

Started from `git show d8eedf2:lab/<slug>/...`. Captions, quiz answers, models' numbers and `clinical-values.json` are
untouched. No file in `lab/kit/` changed except one row in `FORMAT.md`'s table for `pictures.js`.

**Lesson 13, insulin and glucose, 19 steps.** Bars and boxes became tissue. The gut is villi with their cells, brush
border and capillary loops. The pancreas has its head in the curve of the duodenum and its duct; one lens shows an islet with beta,
alpha and delta cells mixed round a capillary, and the digestive cells around it. The liver opens onto liver cells beside a blood
channel, with glycogen that grows and shrinks. Insulin docks on its receptor and GLUT4 rises to the membrane as a separate thing.
SGLT2 sits on the urine side of the tubule cell, GLUT2 on the blood side. Steps 12 to 19 keep one place in the body above
the two curves. Step 11 is the library's body with its organs.

**Lesson 15, the HPA axis, 17 steps.** `steps.js` draws steps 1 to 5: both kidneys and adrenals in the trunk with one gland cut
open, a cortex cell, the liver fed by muscle, inflamed skin, and the tubule cells aldosterone acts on. `axis.js` draws steps 6 to
17 and both tabs from one layout. The brain is a section down the middle of the head in a lens: hypothalamus, stalk, both lobes and
the bone they sit in. CRH starts in the hypothalamus (it started in a fluid space) and runs down the stalk. Hormones leave
the gland by its vein. The ACTH arrow is pink, so blue means only "changed". A dashed outline is drawn only where something moved.
Step 8 shows blood sugar beside its line about blood sugar. The stopping chart has a dose strip, and the body's own cortisol runs
inside the total, where one line used to hide the other.

**In both.** Blood is a pale channel with each red cell drawn. Picture descriptions for screen readers were rewritten to match.

**Fixed on the way.** Lesson 15's sodium range printed as "136146" on the Clinical values tab. The two tablets in Explore freely were
drawn on top of each other. Lesson 13's reference label sat on the chart's axis.

**Dropped.** The vase-shaped trunk, the egg-shaped liver, the blue tube labelled "blood", the drop of urine, the flame.

**Decisions.** Each lesson keeps its own small `bloodVessel` helper: the art library takes a drawing at its third lesson. In step 1
the glands are the size the library draws them, so the lens does the work. Lesson 15 keeps the bars' log scale, so
step 17's "higher still" is a small move on the bar.

**Punctuation.** Lesson 15 has a hyphen in "renin-angiotensin" and "to" in its printed ranges, as the gate asks.

**Checked.** Gate clean on both; walk 640 checks, all pass; every step looked at wide, at its start and end or in mid-move; samples at
1024, on a phone and at night. Art tests 276 pass, 2 fail (the two time budgets above). `lab/apps.json` has a revision for
each, naming the builder only: no second tool and no clinician has read the new pictures.

## Lessons 43, 44 and 45 rebuilt (job thin-b, 22 December 2026)

Mitral regurgitation is 15 steps, mitral stenosis 16, aortic regurgitation 15, with 9, 10 and 10 questions. They were 13, 15
and 13 steps of boxes and arrows, on three separate models. Captions average 55 to 56 words; each lesson defines 37 to 40 terms.

**One heart, one beat.** `lab/kit/leftbeat.js` works out one beat of the left heart with a valve that leaks or will not open.
`lab/kit/valves.js` draws the heart, the pressure lines, the sounds and the two reference tabs from that beat. A jet is drawn
only while the model has blood going that way, so the picture, the tracing and the murmur cannot disagree. A fourth valve lesson
could start from the same two files. (Aortic stenosis, 42, now uses the same heart, on its own model.)

**The shared heart learned to be ill.** `leftHeart` in `lab/kit/art/heart.js` takes a gap in either valve, a flail or tethered
leaflet, a stiff domed mitral valve, backward jets, a larger atrium and more muscle. All default to healthy, and the healthy
drawing is byte for byte what it was, so Lesson 1 and the others that use it have not moved.

**Considered.** A separate model in each lesson, as before: three hearts that could contradict each other. Hand-drawn curves:
easier to shape, but nothing would keep them true to the picture. `heartSection` for every step: it does not move with a beat;
it is used once, for the right side of the heart.

**The model is illustrative.** Its settings were tuned so a normal beat is about 119 over 81 with a pulse pressure of 38, inside the
cited 30 to 40. It has no reflexes, so the fast rate, tight arteries and weaker squeeze of a sudden aortic leak are set by
hand. Coronary flow, clots, fluid in the lungs and the right heart are drawn from the sources and are not calculated.

**Clinical values.** No cited number changed. Added, each with its source: the average gradient grades for mitral stenosis, and
states for early and severe stenosis and for a sudden aortic leak. NBK557428 was cited with the wrong authors and title;
it is Heaton and Azzam, "Aortic Regurgitation". Ranges that were quoted with an en dash now read "30 to 49".

**Sources read.** Klabunde's cvphysiology.com pages, the MSD Manual's three valve pages, StatPearls NBK553135, NBK430742, NBK538483,
NBK557428 and NBK555944, the British Society of Echocardiography's mitral guideline, OpenStax 19.2, 19.3 and 20.2, and abstracts
for heart rate and vasodilators in aortic regurgitation. The Clinical values tab of each lesson lists its own.

**Not settled.** The ejection fraction ranges in Lesson 43 (52 to 72 and 54 to 74) were kept, but the guideline would not open, so
they were not checked again. StatPearls gives a normal mitral area of 4 to 6 cm², the MSD Manual 4 to 5: the lesson keeps 4 to 6.
Severe stenosis is 1.5 cm² or less in StatPearls and below 1 cm² in the British guideline: the tab says both.

**Dropped.** The three old `model.js` files, their box diagrams, and the head nod and nail-bed signs in Lesson 45's caption.

**Checked.** `node --test tools/lab-leftbeat-test.mjs` (13 tests), four new tests in `tools/art-tests/heart.test.mjs`, the gate and
the walk on all three. No clinician has read them.

## Lessons 39 and 46 rebuilt (job thin-a, 22 December 2026)

Starling forces is 17 steps, coronary flow 18, with 10 questions each. Captions average 56 words; the lessons define 30 and 34
terms. Each lesson folder now has `model.js` (the numbers) and `pictures.js` (the drawing); `app.js` only wires the tabs.

**Lesson 39, Starling forces and edema.** One capillary, its tissue and the lymph vessel that drains it, at one scale. Arrows
follow the pressures. The textbook sum (out at one end, in at the other) is taught first, then corrected: in most tissues a slight
leak runs all the way along, and lymph clears it. Edema starts when the leak passes what lymph can carry.

**Lesson 46, coronary flow and oxygen demand.** A block of the ventricle's wall, with an artery and a vein in the fat and branches
through the muscle. The squeeze pinches them, the inner layer most, and red cells stop; they surge when it lets go. From step 12 on, two bars
carry the lesson: oxygen needed, and the most that can be delivered. Every medicine moves one or both, over a dashed
"before". Coronary blood was drawn blue in the old version; it is red. "Only the brain" and its like are gone from the quiz.

**Considered.** The textbook balance alone (simpler, and most exams still ask for it) or the revised view alone (current, but at odds
with what students are taught): the lesson gives both, in that order. For 46, reusing `leftbeat.js` from Lessons 43 to 45: it was being
edited at the time and has no setting for filling, so 46 has its own small model on the timing rule of Lessons 40 and 41.

**The models are illustrative.** How far a drug moves a bar, how fast a tissue swells and where lymph reaches its limit were
set to show the pattern. Lesson 46 has no reflexes, so the fast heart after a quick drop in pressure is said, not drawn.

**Clinical values.** No number that was there changed. Lesson 39's 25 mmHg in mid-capillary now cites OpenStax 20.3; it had cited a
PDF of Guyton. Added to 39: 35 and 18 mmHg at the two ends (OpenStax) and -1.4 mmHg in the tissue (Woodcock and Michel, from a
study of ten people). Added to 46: more than 70% of oxygen taken at rest, and flow rising 4 to 5 times (Brandt and others, 2021).

**Sources that disagree.** OpenStax Pharmacology 18.5 says dihydropyridines lower the heart rate; the Merck Manual says they have no
such effect and that short-acting ones can speed the heart. The lesson follows Merck and shows no arrow for the rate.

**Read as abstracts only.** Levick and Michel 2010, Wu and Baldwin 1992, Murdoch and Heel 1991, Jost 1990. The source list says so.

**Dropped.** Old step pictures of both lessons, the single-slider Explore in 46, the Clinical Nursing Skills citation in 46 (not reopened).

**Not traced to a page opened in this pass.** Three small supporting lines in 46: each squeeze lasts slightly longer at a slower rate (the
timing rule of Lessons 40 and 41), blood with few red cells flows more easily (OpenStax 20.2 says only that anemia can alter
viscosity), and red cells pass a capillary in single file.

**Checked.** Gate clean on both; walk 613 checks, all pass. Looked at wide: all of 46, and 39 except steps 3 and 4, which were seen only as
loose drawings. Samples on a phone, at 1024 and at night. `lab/apps.json` has a revision for each, naming the builder only: no
second tool and no clinician has read the new text.

## Lessons 22 and 23 rebuilt on the kit (22 December 2026)

Both ran on scripts of their own and were the last two names in `tools/lab-owed.json`. That list is now empty. The kit's new
`clinical.js` runs their Clinical values tab: arrows for what a state moves, each with the sentence it rests on.

**Lesson 22, ADH and water balance.** The same 16 steps in the same order at the same addresses, with new captions, quiz and
pictures. Reference numbers are the ones it had. Beakers, one head cut open, the pituitary's two lobes, a kidney with one duct cut across
and one stretch of duct wall that stays the same from step 5 to the end, so only the channels, the water and the urine change.

**Lesson 23, calcium, PTH and vitamin D.** 15 steps where there were 12. Vitamin D shortage and failing kidneys have their own change
steps, and step 15 sets the four causes side by side by the direction of calcium, PTH and phosphate. Saved answers from the old page are
carried over.

**Clinical numbers in 23.** Low phosphate as under 2.5 mg/dL (StatPearls NBK493172) is new. The vitamin D bands (25-OH vitamin D under 12, 12 to 30 and over 30
ng/mL, StatPearls NBK532266) are not: the live lesson already had 12 and 30, and an earlier version of these notes was wrong to call them new. Sources differ on where
deficiency starts, and the tab now says so. **A clinician should look at both before they go live.** The other numbers are unchanged.

## The assembly (22 December 2026)

Every finding of the first review is repaired, and all 46 lessons were then looked at as contact sheets, every step, wide and on a phone.

**One heart.** Mitral stenosis pointed "left ventricle" at muscle. The label's point is no longer typed by hand: the drawing gives it
(`leftHeart(...).bloodAt(state)`), and a test walks it through a beat and through each illness. Lessons 42, 7 and 6 had hearts of their own and 4 and 14 a
valentine; all are now the library's, whose outside view was redrawn to match its cut one (the coronary arteries lie in their grooves). The
livers in 28 and 35 are the library's too.

**One picture a lesson on the course page.** The large picture is now without words, like the small one, because its labels were cut or too small
to read there. Six heart lessons name the step that stands for them, so no two rows look alike.

**The course page on a touch tablet.** It showed the phone's narrow figure on a wide page. There are now three figures: numbers for a mouse, names down both
sides for a tablet, names down one side for a phone. Each name is a finger tall (88 px or more on a tablet, 41 at 375 wide), and no two lines cross; a test measures both.

**The gate counts readings.** It used to pass if two tools were named anywhere in a lesson's history, even for a version long gone. It now asks who has
read the last revision. The rebuilds are recorded with `"reviewer": null`, and the gate prints the 21 lessons owed a reading. 24 and 25 are among them
from November: their reader was their builder.

**Labels.** Lower case everywhere, as in running text (it is now a rule in `ATLAS.md`). Moved: labels that sat on lines or on each other in 12, 18, 20, 22, 23, 26 and
43. En dashes left the titles and the syllabus.

**Two faults the last checks found.** The newest lesson's summary sent its reader to a planned lesson that is not built, a page that does not
exist; that fault is on the live site too. The kit now reads the ledger and names the next lesson that is live, and the walk tests it. And `lab-walk` could wait for ever
on a Chrome that had already gone, with its results unprinted: it now waits five seconds and reports.

**Decisions, with what else was considered.**
- *An owed reading prints and does not fail.* Failing would block every deploy of the Lab until 21 lessons are read, and the quickest way
  out would be a false name. A new lesson still cannot ship without one.
- *The step's name stands above the picture on a phone.* Below it, a reader pressing Next saw a new picture and no words. The picture alone, as in the first
  version, is kept on wide screens where the words are beside it.
- *Three figures in the page, one shown by the sheet*, rather than one that a script rearranges: the course page works with no script.
- *Decisions are kept here and in `ARCHITECTURE.md`*: this repository has no `DECISIONS.md`.

**Not done.** The fonts still come from Google (item 1 above). The ejection-fraction ranges in 43 and three supporting lines in 46 are as their
section says. No second tool and no clinician has read anything new.

## The repairs (22 December 2026)

Two reviewers read the assembled Lab and left 25 findings. All are closed. One of them, finding 24, was in part a mistake; the proof is below.

**What a reader would notice**
- **The murmurs are where their captions say** (43 to 45). The leak of the aortic valve had a silent gap and then a swell; it now starts at the second sound, at its loudest, and fades.
  The leak of the mitral valve ran past the second sound; it now ends there. The rumble of a narrow mitral valve began before the snap; it now follows it. The modelled ventricle
  relaxes faster than it did, and a murmur is drawn from the flow, inside the times a stethoscope would hear it (`HEARD` in `valves.js`).
- **A DPP-4 inhibitor lowers fasting blood sugar a little** (13). The lesson said "about the same", here and on the live site, against its own source. The drug also makes alpha cells
  release less glucagon, so the liver lets out less glucose between meals. The caption, the model and the readout now say so. Source opened: the Januvia label.
- **Every term in the summary has a definition that stands alone.** 940 terms in lessons 1 to 46 were given one of their own (`data-def`), because two terms often shared a sentence, or
  leaned on the sentence before.
- **On a phone, Explore keeps the picture in view** while its controls pass under it, in every lesson that has such a pair.
- **Arrow keys turn the steps from anywhere on the page**, and never from inside a slider, a menu, a tab or an answer.
- **A source is called by its name.** The page used to print ids such as `[NBK430912]`.
- **A saved answer keeps its verdict.** Some rewritten questions have their choices in another order, so an old right answer could show "Right." beside a choice marked wrong.
- Labels that were cut or crossed in 8 lessons have room. Pressure is written mmHg, except inside quotations. Lessons 44 and 45 have course page pictures of their
  own. The button beside a lesson's time says "Goals", and the course page promises what a lesson holds:
  goals and time at the top, a quiz, a summary and a Clinical values tab.

**Lesson 47, atherosclerosis and plaque rupture,** went live from the pipeline on 22 December in the old look, and this folder did not have it. It is here now, rebuilt: the same 13
steps, kinds, address and question ids, so saved progress carries over. One plaque in `model.js` sits behind every picture, so a view along the artery and a view across it cannot
disagree. The amounts are illustrative and the directions are cited. One question is new (`build`: which cells make the cap). Its LDL categories are the live ones. The cap thickness is new.

**Finding 24, in part mistaken.** It says six labels in the nephron's Explore draw at 10.2 px on a phone. They are set at an angle of 40 degrees, and that number is
the height of a tilted box. The letters are 13.3 px. The subscripts it names in lesson 1 were too small, and are fixed; so are the links under 44 px.

**Clinical points for a clinician to read**
1. *DPP-4 inhibitors and fasting blood sugar* (13): new source, new wording and new model behaviour. The live page still has the error.
2. *Severe mitral stenosis* (44): a mean gradient above 10 mmHg is a new row (British Society of Echocardiography, 2021, Table 11).
3. *Fibrous cap under 65 micrometers* (47): new number (Animati and others, 2026, doi 10.3390/jcm15051678; Sun and Yu, 2026, give the same).
4. *Vitamin D deficiency* (23): 12 or 20 ng/mL? The page keeps 12 and says that a 2026 study used 20.
5. *The definitions*: 940 in lessons 1 to 46 and 30 in lesson 47.

**The merge**
1. `git fetch`, then look at `main` again. If a new lesson has gone live, it needs what lesson 47 needed: the head and shell from `lab/FORMAT.md`, a `place`, a `plate`, definitions, and drawings in the new colours.
2. Merge `main`. Git will report conflicts in `lab/apps.json`, `lab/index.html`, `sitemap.xml` and the five files of `lab/atherosclerosis-plaque-rupture/`. Keep this branch's side of all of them.
3. `tccc/index.html` changed on `main` only (`bf6756d`, the notice that doses are under review). Let the merge bring it in. A deploy of this folder without the merge would take that notice off the live site.
4. Run `node tools/lab-index.mjs`, the gate, its tests and the walk.

**Decisions, with what else was considered**
- *Definitions are attributes on the term, not a glossary file.* They stay beside the sentence they explain, and the gate can compare the two.
- *All 47 lessons are now owed a reading.* The new definitions could have been left out of the ledger, and the count would have stayed at 22. It would then have said that somebody had read words nobody has.
- *The cited thickness of a dangerous cap is given as a threshold with a warning*, because it is measured from inside an artery and is no forecast.
- *A state on the Clinical values tab can say what it is compared with* (`against`): a drug starts from the illness, and "compared with healthy" was untrue of it.

**Not done.** The fonts still come from Google. No second tool and no clinician has read anything new.

## The last two repairs (22 December 2026)

A reviewer read the repaired Lab as a new visitor and found two faults. Both are fixed, and each now has a test.

**A lesson read from first step to last now counts as finished.** The step a lesson opens on was never written down, so a reader who only pressed Next
was offered "Continue" for ever. The live edition has the same gap unless "Start the lesson" is pressed.
- Turning from a step counts it as seen: Next, Back, an arrow key or the list of steps. Opening a lesson at its start still writes nothing down, so it never moves a
  saved place. Going to another tab and back used to move it to step 1; it no longer does.
- Readers who finished a lesson before this get their mark too: a saved record that has step 2 is read as having step 1 (`seenSteps` in `lab/kit/progress.js`).
- `tools/lab-walk.mjs` now opens each lesson as a new reader, presses Next to the end, and looks at the course page: every step seen, the number filled, the card
  on the next lesson. All 47 pass. `tools/lab-progress-test.mjs` holds the rule for old records.
- The walk's check on itself failed about one run in two when it began on a lesson whose first picture moves (44 does). It now stops the picture before it plants its
  test labels.

**Lesson 44, step 13: no fluid in the lungs until the pressure that puts it there.** The picture filled an air sac at 16 mmHg, starting from 11. That was new in this
branch and never live. The valve in this step now closes further (0.45 cm² in the model), and the pressure climbs steadily to about 27. A scale under the picture
shows it. Past 20, fluid gathers round the vessel, in the lung's wall. Past 25 it pools in the air sac. The two numbers are read from `clinical-values.json`, so the picture, its
scale and the cited values cannot part; `tools/lab-lungs-test.mjs` holds the caption and the names of the stages to them as well.
- In Explore freely the valve closes down to 0.45 cm² (it stopped at 0.8), and the pressure chart runs to 60, because the atrium's peak was already cut off at 40.

**Clinical points for a clinician to read** (they follow the five above)

6. *Fluid leaves the lung's vessels from about 20 mmHg* (44, new). Barile, 2020: "As the hydrostatic pressure increases to 20-25 mmHg, fluid is driven from the intravascular space
   into the surrounding interstitium." Klabunde (cvphysiology.com, hf008): above 20 "pulmonary edema is likely to occur". Zanza and others, 2023: as low as 18 when the rise is sudden.
7. *Fluid reaches the air sacs above 25 mmHg* (44, new). Zanza and others, 2023, Table 4: bat-wing (alveolar) edema "correlates with pulmonary capillary hydrostatic greater than 25 mmHg".
   The same paper says that after a long time at high pressure edema comes only at "significantly higher" pressures. That fits many people with mitral stenosis; the
   Clinical values tab says so and the caption does not.
8. *Normal pressure in the lung's finest vessels, 6 to 13 mmHg* (44, new, the same paper). Klabunde gives 8 to 10 for the left atrium. The model's healthy heart is at 6.

**Considered.** Keeping the old valve and showing only swollen vessels: true, but the step is about edema. A faster heart to reach the pressure: closer to life, but it is the
next step's subject. One threshold of 20 for all the fluid: simpler, but sources put the air sacs later than the walls.

**Seen and left alone**
- The sudden leaks of Lessons 43 and 45 ran at 14 and 15 mmHg in the lung veins while their captions said the lungs flood. Since put right: see the next section.
- The course page asks for `progress.js` by its plain name, so for up to four hours after a deploy a returning reader can have the old one there (item 4 for Sean). It
  puts itself right.

**Not done.** As before: the fonts still come from Google, and no second tool and no clinician has read anything new.

## Eight findings from the review (22 December 2026)

A reviewer went through Lessons 43 to 46 and the Summary tab and listed eight faults. All eight were real and all are fixed. Where a machine can hold a fix, a test now does.

**The leaking mitral valve keeps time (43, steps 5 and 6).** The ventricle took about 140 ms to relax, so the jet ran on in silence over the word "diastole".
- The modelled ventricle now lets go when the aortic valve shuts. From the second sound to filling is 67 to 97 ms in every state of the lesson. Hearts with no mitral leak are unchanged.
- The jet and the murmur are read from one number, the speed of the blood through the hole. They start and stop together, just past the second sound.
- The v wave peaks about 40 ms after the second sound, and the caption says "just as systole ends".

**Starting points stay chosen (43, Explore freely).** "Secondary: a stretched, weak ventricle" jumped to "Custom settings" because the tab had no control for the strength of the squeeze.
- That control is there now, as in Lesson 45. The preset's ejection fraction is 44% (it was 64%, above the healthy 59%).
- A test asks every setting of every starting point in 43, 44 and 45 for a control that can land on it. The walk chooses every starting point in every lesson and looks that it stays.

**Sudden leaks reach the pressure that floods lungs (43 step 15, 45 step 13).** The lung veins now average 28 and 27 mmHg, past the 25 that Lesson 44 cites for fluid in the air sacs. Both steps print the number and call it the model's.
Long-standing leaks stay between 7 and 9. A test reads the 20 and the 25 from Lesson 44's own file.
- To get there the model has one new setting, how tight the veins are (`veins`), with a slider in both lessons. Klabunde (cvphysiology.com, hf003) is the source: in heart failure "Veins are also constricted to elevate venous pressure".
- Lesson 45's caption said the ventricle was "still its old, stiffer size". The modelled one is stretched tight, so the caption now says that it has had no time to grow.

**One leak, one set of numbers.** The counting steps show the model's own rounded volumes, and a test holds the captions to them.
- 43: 110 mL out, 40 back, 70 forward, 36%. The caption used to say 100, 40 and 60.
- 45: 120 out, 50 back, 70 forward, 42%. The caption is as it was; the model now matches it.

**Smaller ones**
- 44 step 5: the leader ends on a cord to the left of the jet, the cords are drawn thicker, and the label reads "thick, short cords".
- 46 step 10: the leader ends on the amber arrow at every size of the chamber.
- 46, Clinical values: in the five states with effort the row is named "Heart rate during effort", and the band is called the resting range, "shown for comparison". No number changed.
- Summary tab, every lesson: the "Step N" links are 45 px tall to a finger, and no line moved. The walk measures them on the phone.

**Considered**
- *A sac round the heart*, to stop a sudden leak stretching the ventricle. It is real anatomy. It took the ventricle in Lesson 45 only from 210 mL to about 182, and more mixes of the sliders ended with a valve that never shut.
- *Lung veins that stiffen as they fill*: tried and taken out, with no source opened for the curve.
- *Keeping the low pressures and saying that the model runs low*: honest, but the step is about flooding.
- *Tuning Lesson 43 to its old 100, 60 and 40*: a forward flow of 60 is below the healthy 70, and this is the heart that has had years to make up for its leak.

**Clinical points for a clinician to read** (they follow the eight above). No cited number or range changed.

9. *The settings of the leaks* in 43 and 45 are illustrative and were retuned, and `veins` is new.
10. *The murmur of a mitral leak is drawn to just past the second sound.* The MSD Manual says that it runs from S1 to S2. The model's ventricle is still above the atrium for about 50 ms more.
11. *A sudden aortic leak in the model still widens the pulse pressure to 53 mmHg* (65 in the slow leak, 39 in health). The caption says that it "may look nearly normal".

**Checked.** The gate; 140 tests in `lab-check-test`, `lab-leftbeat-test`, `lab-lungs-test` and the five others; the two older model tests; the walk over all 47 lessons in three parts at once
(13,781 checks), and again on 43 to 46 after the last change of wording. Still failing, as before: two time budgets in `lab-art-test.mjs`, and four tests in `edition_test.py` that want
`two-stories/`, which this folder does not hold. Building, testing and deploying are as described under "Build, test, deploy". Nothing is committed or deployed.

## Four findings and Lesson 48 (23 December 2026)

**The four findings of the last review are fixed.** Each has a test that failed first.
- **The word under the picture is the phase the picture shows (43 to 45).** The player had fixed times for "systole" and "diastole", and every heart in these lessons keeps its own.
  The word, the bracket under the tracing and the picture now come from one function, `phaseAt` in `lab/kit/valves.js`. A picture can hand the player its own list of phases (`stage`, in `lab/FORMAT.md`).
- **The headline and the player agree (46, steps 4 and 5).** Each moment has one row that holds both, and the later moments are worked out from the model.
- **"Calcium channel" sits on the calcium channel (13, step 16).** The label said "calcium", in the color of insulin, beside the insulin.
- **The site's name and the links at the foot are 44 px tall to a finger**, in every lesson. The walk measures them on the phone, and compares the player's word with the picture.

**Lesson 48, acute coronary syndromes and troponin,** went live from the pipeline on 23 December in the old look. It is here now, rebuilt like the others.
- *Kept:* the address, the 13 steps with their titles and order, the question and prediction ids, every published value, source, quotation and note. An old saved record opens with its answers in place.
- *New:* the pictures, the captions (58 to 68 words), 30 defined terms, the wording of the questions, answers, goals and takeaways, two more clinical states (STEMI and clot-restraining drugs), and Explore.
- *One clot runs through it.* `model.js` takes how much of the artery is closed, and for how long, and answers with flow, starved muscle, dead muscle, ST segment and troponin.
  Every picture and Explore read that answer, so the wall, the ECG and the blood cannot disagree.
- *The amounts are illustrative* and the page says so. The directions are cited. The shape of the troponin curve (up within hours, a peak in the first day, over the limit for days) follows the Merck Manual
  and Haizler and others, 2025.

**Lessons 47 and 48 share one plaque.** Its drawing moved from Lesson 47's folder to `lab/kit/plaque.js`. Lesson 47's pictures were compared before and after, and nothing visible changed.

**Clinical points for a clinician to read** (they follow the eleven above)

12. *Troponin limit, 14 ng/L* (48, as published). Its source, the 2015 health technology assessment, could not be opened: one site refused the request and the other asked for a human. An open review
    (Chaulin, Life, 2023) gives the same limit for the same kind of test.
13. *A raised ST segment "usually" means a closed artery* (48). Kraler and others, 2025: about 5% of people with STEMI have no closed artery. The caption also says that some closed arteries never raise it.
14. *What else raises troponin* (48, step 8: myocarditis, a clot in the lungs, failing kidneys, severe infection). Source: Chaulin, BioMed Research International, 2022.
15. *Unstable angina is shown with no dead cell at all.* That is the definition the lesson publishes. The published source adds that troponin can be detectable under its limit.
16. *The order of death, from the inner layer outward* (48, steps 5, 10 and 11). Source: Dziewierz and others, 2025.

**Decisions, with what else was considered**
- *One block of the heart's wall for all five change steps*, with the two tests under it. A separate picture for each name would have hidden that they are one event at different sizes.
- *The troponin clock runs slowly at first.* At an even pace the hours before the limit, which are the point of the step, pass in a blink.
- *Explore names the pattern the clot earned*, and reopening the artery does not take the name back.
- *The published builder and reviewer stay in the ledger.* They are the same tool, so the first version had no second reader either. The rebuild is owed one.

**The merge** (this replaces the list in "The repairs")
1. `git fetch`, then look at `main` again. A newer lesson needs what 47 and 48 needed: the head and shell from `lab/FORMAT.md`, a `place`, a `plate`, definitions and new drawings.
2. Commit this branch first: `lab/acs-troponin/`, `lab/atherosclerosis-plaque-rupture/` and `lab/kit/plaque.js` are not tracked yet, and git refuses to merge over untracked files.
3. Merge `main`. Conflicts: `lab/apps.json`, `lab/index.html`, `sitemap.xml`, five files in `lab/atherosclerosis-plaque-rupture/` and six in `lab/acs-troponin/`. Keep this branch's side of all of them.
4. `tccc/index.html` changed on `main` only (`bf6756d`, the notice that doses are under review). Let the merge bring it in. A deploy of this folder without the merge would take that notice off the live site.
5. Run `node tools/lab-index.mjs`, the gate, its tests and the walk.

**Seen and left alone**
- The four links at the foot of the course page are 32 px tall on a phone. Their sheet is `v5/lab.css`, outside this job's folder.
- `ARCHITECTURE.md` still says that the plaque lives in Lesson 47's `model.js`. It is in `lab/kit/plaque.js`.

**Checked.** The gate and its tests; 152 tests of the models, citations, saved answers and progress in nine files; the two older model tests; the walk over all 48 lessons in four parts (14,333 checks). Every picture of
Lesson 48 was looked at wide, on a phone and in part at Night, and so were the changed steps of 13 and 43 to 46, wide and on a phone. An old saved record, every tab link and five step links were opened on Lesson 48. Still failing, as before: two time budgets in
`lab-art-test.mjs`, and four tests in `edition_test.py` that want `two-stories/`. Nothing is committed or deployed.

## The last touches (23 December 2026)

A review of the section above left two blockers, four warnings and four small points. All are closed except one that needs a person: the source of the 14 ng/L limit. Each fix has a test that failed first.

**Lesson 48: the pictures now obey the lesson's own rule.** Step 6 teaches that the ST segment lifts when the whole thickness of the wall runs short of blood. Steps 9 and 10 drew the whole
thickness short and no lift.
- *The shortage has a depth.* In `model.js` the outer layers are served first, so a partial blockage starves the inner ones and only a closed artery starves them all. The ST segment is worked out from
  the outermost layer, and the depth of the dead muscle from the same shortage. NSTEMI is now dead inside, dusky over that and pink outside.
- *Step 6 shows both halves of the rule*: first the inner layers alone, and the ST segment sinks a little; then the whole wall, and it lifts. The caption follows the same order.
- "Short of blood" always points at a dusky cell. The tests read the drawn cells and the drawn tracing, in every board, every clinical state and 65 settings of Explore.

**Step 8: troponin comes from the heart and from nowhere else.** One heart stands between the four causes and the blood. Each cause in turn injures it, and the beads leave from the injured patch.
"The same result" waits for the second cause.

**Step 9: unstable angina comes and goes.** A spell, the clot partly clears, the muscle and the ST segment recover, days pass, another spell. The caption, the quiz, the takeaway, the clinical state and Explore say so too,
and NSTEMI is now a shortage that goes on. Explore cannot show spells, because its clot is set by hand, and it says that.

**Smaller ones in 48.** Step 13 says "Time until troponin peaks: sooner" with a down arrow, and says in words that the level stays over its limit for days. The clinical state names the healthy limit.
A fibrinolytic is "in STEMI only". The healthy heart has no plaque. "No flow" is a closed artery and nothing less. "Spreading outward" ran off a phone's edge in mid-motion and is now "spreading".

**Lesson 43, step 2: the mitral valve stays open until the squeeze.** Late in diastole it swung shut under the words "nothing gets back". In `lab/kit/leftbeat.js` the resting leaflets now drift half closed as early
filling fades, and only a ventricle that pushes back shuts them. Lessons 44 and 45 use the same beat. No volume or pressure that a page prints moved. A sudden aortic leak still shuts the valve early, as before.

**Lesson 46, step 4.** The player says "flow almost stops", and the caption agrees.

**The walk looks at labels on the way, too.** `tools/lab-walk.mjs` checked for cut labels only at the end of a motion. On the phone it now looks at nine moments before that, in every lesson.

**Sources opened for this**
- Merck Manual Professional, Overview of Acute Coronary Syndromes. Unstable angina is "transient myocardial ischemia". NSTEMI has ischemia "that is ongoing rather than transient as in unstable angina". Fibrinolytics are
  "for STEMI only". Clots can dissolve by themselves ("spontaneous thrombolysis").
- Theofilis and others, 2023: "transient ischemia without myocardial injury".
- The 2015 report behind 14 ng/L (Westwood and others): Europe PMC's open service gave its abstract and list of contents, and neither holds the number. Chapter 1, page 5, is still unread.

**Clinical points for a clinician to read** (they follow the sixteen above). No published number, unit, source or quotation changed.

17. *How deep the shortage reaches* in 48 is illustrative: at 92% closed about half of the wall dies and the outer third keeps enough. The order, from the inner layer outward, is the cited one.
18. *The ST segment sinks while only the inner layers run short.* The caption says "may sink or hardly move". The drawing always sinks.
19. *Unstable angina is drawn with a first spell of half an hour and another on day 3.* The times are illustrative. The Merck Manual describes pain at rest that usually lasts more than 20 minutes.
20. *No cell dies in the lesson's unstable angina.* The same page adds that some cells probably die even in mild ischemia, and that the groups are "somewhat arbitrary". The lesson keeps the definition and does not say this.
21. *Failing kidneys act through the heart in step 8.* Whether slower clearance by the kidneys also plays a part is not shown and was not looked up.

**Decisions, with what else was considered**
- *One shortage by depth, and the ST segment read from it*, instead of painting the outer rows pink by hand: the picture and the tracing now cannot part.
- *Step 9 ends inside a spell.* Ending between spells would leave a healthy-looking wall as the picture of unstable angina, and that is also the frame a reader with reduced motion sees.
- *Explore keeps a small shortage harmless however long it lasts.* Letting it kill after some hours would be closer to life, but it needs a time that no opened source gives.
- *The resting valve floats in the model*, not in the drawing alone, so all three lessons on valves have it.

**The merge.** The steps in the section above still hold, with the same files and the same sides. One addition to step 2: the three paths it names are the ones that would stop the merge, but 136 paths in `lab/` and `tools/`
are untracked in all, among them files that pages load (`lab/kit/leftbeat.js`, `valves.js`, `clinical.js`, `sources.js` and every `plate.webp`). `git commit -a` leaves untracked files out, so add `lab/` and `tools/` whole.
`leftbeat.js` and `valves.js` do not exist on main, so they cannot conflict.

**Seen and left alone.** The two items in the section above: `v5/lab.css` and `ARCHITECTURE.md` are outside this job's folder.

**Checked.** The gate and its 22 tests; 163 tests of the models, citations, saved answers and progress in nine files; the two older model tests; the walk over all 48 lessons in four parts, one after another. Every
changed screen of 46 and 48 and step 2 of 43 were looked at 1440 and 375 wide, and so was a sample of the resting valve elsewhere: step 6 of 43, steps 2 and 3 of 44, steps 5 and 8 of 45.
The walk's look in mid-motion skips labels of one or two letters, because lettered cells drift in from outside the picture (the "T" of the helper T cell in Lesson 20, step 7). The course picture of Lesson 48 was taken again. Still failing, as before: four tests in `edition_test.py` that want `two-stories/`. `lab-art-test.mjs` was not run again,
because no file of the art library changed. Nothing is committed or deployed.
