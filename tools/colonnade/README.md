# The place on the front page

`v5/colonnade.js` draws seven Roman numerals on a terrace by the sea, with a panel for a work before each. This folder
makes what that script looks up, and nothing here is sent to a reader. There is no library: the script is plain WebGL2.

The light is worked out once, by a small path tracer, and kept as three pictures for each look. The script looks the light
up, adds the panels' own shadows (they move, the numerals do not), and averages a few dozen exposures through a lens.

## The commands

Run them from the top of the repository, in this order. Each stands alone.

| Command | What it does | When |
| --- | --- | --- |
| `node tools/colonnade/compose.mjs --write` | Finds where the numerals and panels stand from how the first picture should look, and writes `ROW` and `PLACE` into `v5/colonnade.js` | The composition changes |
| `node tools/colonnade/bake.mjs both 256` | Works out the light, some minutes for each look. `day` or `night` does one; `both 24` is a quick draft | `ROW`, the letters or the sun change |
| `node tools/colonnade/bake.mjs print` | Writes only the colors, `v5/light/light.json`, at once | A color in `looks.mjs` changes |
| `node tools/colonnade/shoot.mjs` | Takes the six stills again, from the home page as it is built now (`first-tall` or `first-wide` takes only those) | After any of the above, or when a front panel's work or a chapter's name changes. If the record changed, run `python3 tools/build.py` first |
| `python3 tools/build.py` | Stamps the new files into the pages | Always, last |
| `node tools/colonnade/check.mjs` | Tries what the scene promises in a real browser, in about a minute | Before a commit |

They need Node, clang, `cwebp`, an installed Chrome, and `playwright-core` (looked for in `~/aa-main/node_modules`, or in the
folder that `PLAYWRIGHT_FROM` names).

## The files

- `compose.mjs`: the first picture as numbers in a frame of 1440 by 900: how tall each numeral is, how wide each panel, the
  gaps. The plan follows from the picture, not the other way round.
- `looks.mjs`: the three looks. Day and night each have a sun, a sky and a set of colors. The posted look has colors only and
  uses the day's light.
- `bake.mjs`, `bake.c`: the light. `bake.mjs` lays the numerals out, `bake.c` follows the rays.
- `shoot.mjs`: the stills.
- `check.mjs`: the promises: weight, everything whole at six window sizes and on a phone, 60 frames a second, no growth over
  a hundred walks, a lost graphics card.
- `stage.html`, `serve.mjs`: the scene without the page. `node tools/colonnade/serve.mjs 8541`, then
  `/tools/colonnade/stage.html?at=3&work=0&look=dark`. The server also answers, from git, for files that a sparse checkout leaves out.
- `numerals.json`: the seven numerals as outlines, written by `bake.mjs`. `tools/edition_test.py` holds the widths of
  the page's own numerals to it.
- `scene.mjs`: gives these tools the plan and the letters out of `v5/colonnade.js`, so there is one drawing of each.

## What ships, in `v5/light/`

- `light.json`: the sun, the sky and the colors of each look.
- `*-sun.webp`: where the sun reaches the floor. `*-sky.webp`: how much sky and bounced light each part of the floor has.
- `*-atlas.webp`: all the light on every face of every numeral.
- `first-wide`, `first-tall`, and the same with `-night` and `-usa`: the first view as pictures, for the time before the scene opens and
  for a reader who has no WebGL or no scripts. They cover more than the window; `STILL` in `v5/colonnade.js` says which part of
  the frame they hold.

## Changing it safely

The seven panels of the first view must stay whole and the seventh at least 150 px wide in a window of 1440 by 900; `check.mjs`
measures both. `STAND` in `v5/colonnade.js` holds the height of the camera and the turn for each chapter. The turns were chosen
so that no neighbor is cut by the text column at 1440 by 900.
