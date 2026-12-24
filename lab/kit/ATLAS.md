# Atlas: how to draw and write a lesson

One page for whoever makes a lesson. `lab/FORMAT.md` is the contract (files, fields, counts); this is how it should
look and sound. The model to match is lesson 41, `lab/heart-sounds-murmurs/`. Open it before you start.

## The idea

A lesson is a plate and its legend. The picture leads, on the first screen, on white; beside it are the step, its
title and its caption (on a phone the step and title stand over it, so the first screen says what it shows). Two colours carry meaning and nothing else does:

- **Oxblood** (`--press`) is something you press. Never use it in a picture.
- **Blue** (`C.blue`, `#0a6ebd`) is what changed. Use it for the one thing this step moves, its arrow and its label.

Everything else is ink on a leaf. Tissue has its own colours, and they live in the art library.

## Never write these again

The kit does them: tabs, the plan line, the numbered margin, the player, predictions, quiz, summary, Night, the footer
credit, the faces, the head. A lesson's `style.css` holds only classes its own pictures use; most lessons need none.
No hex from before Atlas and no `Anton` or `Space Grotesk`: the gate names each one and its replacement.
Do not write the block between `<!-- shell -->` and `<!-- /shell -->`: `node tools/lab-index.mjs` writes it.

## Drawing

1. **Draw the real thing.** Ask `lab/kit/art/docs/LIBRARY-API.md` first: heart (cut and whole), valves, vessels, blood,
   lungs, alveolus, kidney, nephron, cell, membrane, organelles, molecules, charts, and in `body.js` the brain, thyroid,
   liver, stomach, pancreas, bladder and torso. A box with a word in it is a last resort. If the library lacks an
   organ, add it to the library, with a test in `tools/art-tests/`, so the next lesson has it.
2. **480 wide, at most 420 tall**, on the white plate. Do not paint a background panel, a border or a title inside it.
3. **Fill the frame.** The structure being taught takes at least half the picture. Labels stand beside it with a leader
   (`placeLabels`, `leader`), never on top of it, never past the edge: the walk now fails a label that is cut off.
   Labels are in lower case, as in running text: "left ventricle", not "Left ventricle".
4. **Type** by class only: none (20), `sm`, `xs`, `lg`, `b`. It steps down by itself on a wide plate. Two lines at most:
   the name in `sm b`, a plain gloss under it in `xs muted` ("mitral valve" / "inlet door").
5. **Colour words by class**: `blue` changed, `red` blocked or harmful, `purple` a drug, `amber` a hormone or messenger,
   `green` a gain or a passing ion, `muted` secondary. Never by `fill="#..."`: names come from `C` (draw.js) and `P` (art/core.js).
6. **Parts.** Put `data-part="name"` on each structure the caption names, and `<dfn data-part="name">` in the caption.
7. **Motion explains.** A process moves; a structure holds still. At least two steps in five move, and every
   "What changes it" step does: normal at `t = 0`, drawn on as a dashed ghost, changed at `t = 1`, with the change named on the
   picture in blue words and an arrow ("fills more"). `t` is the only clock, so pausing and reduced motion just work.
   Nothing loops unless the body does (a heartbeat, a breath).
8. **Look at it.** Every step, at 1440 and at 375 wide, at the start and at the end of its motion. Then Night.

## Writing

- **Title of a step**: what is true, in four to seven words. "The valve shuts, and you hear it", not "Valve closure".
- **Caption**: 45 to 65 words is right; the mean may not fall under 35 and none may pass 75. First sentence: what you are
  looking at. Then what happens and why. Last: what it means for the patient, or for the next step.
- **Terms**: at least 15 in a lesson, each explained where it first stands. The summary shows the same term alone, so give it a
  `data-def` of its own (six words or more) unless its sentence defines it, and it only, without the sentence before.
- Plain English, short sentences, present tense, "you" and "your". No em dashes. No jokes, no exclamation marks, no
  "simply", no "not just X but Y". Say pressure in mmHg (one word) once and in words the rest of the time.
- The page never talks about how it was made: no sources in captions, no "this lesson was built", no tool names.
- **Predictions**: state the mechanism, ask for the consequence. **Quiz**: wrong answers are real misconceptions.
- Clinical numbers live in `clinical-values.json`, each with a source you opened. Do not change one without a source.

## Its place on the body

`lab/syllabus.json` gives the module `"place"`: one of the ids in `lab/kit/atlas/body.json` (`pump`, `valves`, `kidneys`,
`membrane` ...). The course page draws the line and the number. Its picture there is the lesson's first step at rest; if
another step stands for it better, add `"plate": "<that step's data-kind>"`, and `"plateAt": 0.5` for a moment of it other than
the end.

## When you are done

```
python3 ~/app-redesign/tools/serve.py . 8120                       # any port; serve the repo's root
node tools/lab-plates.mjs http://localhost:8120 <slug>              # its two pictures for the course page
node tools/lab-index.mjs                                           # figure, heads, course page
node tools/lab-check.mjs <slug>                                     # the format, without a browser
node tools/lab-walk.mjs http://localhost:8120 <slug>                 # every step, wide and on a phone
```

Run the middle one again after every change to `app.js`, `style.css` or `lab/kit/`: it is what gets the change past a
reader's cache. In `lab/apps.json`, add a revision with its date, what changed, who built it, and `"reviewer": null`. Put a
name there only when a second tool, or Sean, has read the lesson as it now stands; until then the gate prints it as owed a
reading. A new lesson needs that reading before it ships.
