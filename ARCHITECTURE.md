# Architecture

seansooch.dev is a static site: HTML, CSS, JavaScript and media, served as files. There is no server, and nothing to
install to serve it. Branch `main` is the site. The edition's own pages (the home page, the record, the status
page, the Two Stories paper, the Lab's course page, the not-found page and the Astra view) are written by one script, `python3 tools/build.py` (standard library only),
from one record, and their output is committed like every other file.

**What the tools need.** Building and checking need `python3` (3.9 or later); staging also needs `git`, `bash`, `curl`
and Node, which checks the lessons; the lab pipeline needs `python3` too, because `node tools/lab-index.mjs` runs the builder. The browser walks
(`tools/edition-walk.mjs`, `tools/lab-walk.mjs`) and the captures (`tools/plates.mjs`) need Node, an installed Chrome
and `playwright-core`, which they look for in `~/aa-main/node_modules` (set `PLAYWRIGHT_FROM` to another
`node_modules` folder to look elsewhere); the captures also need `cwebp` on the PATH.
Working out the front page's light again (`tools/colonnade/`) needs Node, `clang` and `cwebp`; its stills and its
check need the same Chrome. None of it ships.

The Astra homepage has its own renderer and route at `/astra/`. Eclipse (GPT-6.3 Astra, December 11) builds its orbital subject links, project gallery, writing and films from the edition record. The cover artwork is astra/eclipse.webp. v4/site.js previews subject counts on hover or focus. Each link works without scripts. It was drawn on Vol. 04's sheet and scripts and still wears them: `v4/` stays in the tree for these two pages, and `v4/usa/` (the USA theme's photographs) for every page. The Astra Record at `/astra/record/` binds the same archive sections and anchors to a bookshelf generated from the volume list. Its styles live in `astra/record.css`. A reader who chose Astra is sent to its front page and record; the paper, the course and the status page are the current edition's for everyone (Astra's reading layout of those three is kept in the Vol. 04 archive). An explicit view link (`?view=astra`, `?view=opus`) takes precedence over the saved preference, and a saved name of an earlier edition means the current one.

## How it ships

```mermaid
flowchart LR
  subgraph Repo["this repo, branch main"]
    R["content/record.json<br>content/two-stories.json<br>the record"]
    L["lab/: syllabus, ledger,<br>lessons, kit"]
    Art["lab/kit/art/: the Lab's<br>illustration library"] -->|"tools/lab-atlas.mjs"| Atlas["lab/kit/atlas/: the body on the<br>course page, and its places"]
    Kit["lab/kit/: the lessons' shell"] -->|"tools/lab-shell.mjs: stamps<br>in every lesson's head"| L
    P["plates/: captures,<br>their manifest, the share card"]
    B["tools/build.py"]
    E["index.html (the front and its seven chapters),<br>record/ (the site), status/,<br>two-stories/, lab/index.html, 404.html, sitemap.xml"]
    V["v5/: site.css, lab.css, home.css,<br>boot.js, site.js, home.js"]
    Sc["v5/colonnade.js: the plan, the letters<br>and the drawing of the place"]
    Li["v5/light/: its light, by day and by night,<br>and six stills of the first view"]
    Sc -->|"the same plan and letters"| Bk["tools/colonnade/: works out<br>the light once"] --> Li
    E -->|"the front page, served locally:<br>the stills"| Bk
    Bk -->|"compose.mjs --write:<br>where numerals and panels stand"| Sc
    V4["v4/: Vol. 04's sheet, scripts and faces,<br>and the theme's photographs"]
    R --> B
    L --> B
    Atlas --> B
    P -->|"the manifest: which plates<br>exist, their size and day"| B
    V & Sc & Li -->|"a stamp of each file's bytes"| B
    B --> E
    B --> A["/astra/: Eclipse and project gallery"]
    B --> AR["/astra/record/ and its volume links"]
    AS["astra/: notebook.css, record.css, eclipse.webp"] -->|"a stamp of each file's bytes"| B
    V4 -->|"a stamp of each file's bytes,<br>the photographs' sizes"| B
    A & AR -->|"wear its sheet, scripts and faces"| V4
    V4 -->|"the photographs"| E
  end
  R -->|"which addresses<br>to capture"| Cap["tools/plates.mjs<br>installed Chrome"]
  Cap -->|"every work, kept edition<br>and volume, 1440 by 900"| P
  L -.->|"each lesson, served locally"| LCap["tools/lab-plates.mjs<br>installed Chrome"]
  LCap -->|"plate.webp, plate-s.webp"| L
  E -.->|"this edition's own pages, served locally:<br>the plates named vol5, lab and card"| Cap
  subgraph Outside["Sources outside this repo (Sean's laptop)"]
    T["~/app-redesign/work/toolkit<br>tool pages with the CBC and CMP decoder,<br>Force Multipliers"]
    EK["~/app-redesign/work/ekg<br>Read This"]
    M["~/mv-last-light<br>LAST LIGHT video segments"]
  end
  T & EK & M -->|built output copied in| Repo
  Pipe["lab pipeline<br>(outside this repo)"] -->|"pull request per lesson: lab/ and the lab<br>lines of sitemap.xml, by build.py --lab"| Repo
  Repo -->|git push| GH["GitHub, private"]
  Worlds["Eight world modules · terrain, sky, props, road profile"] --> Track["world.js · open or closed spline and elevation"]
  Shots["course-photos.cjs · game camera stills"] -->|"course-photos.json embedded by esbuild"| Garage
  Track --> Garage["Car race / air gates · six circuits and two point-to-point routes"]
  Track --> Surface["Road geometry, gravel and tarmac, local sun shadows"]
  Surface --> Game
  Garage --> Game
  Rescue["Sunbreak Pass · two rescue roles and open sky chase"] --> Game
  Alpine["Alpine terrain, cockpit and closing flypast"] --> Rescue
  Waves["Scripted volleys · shared flight clock, effects and dodge cues"] --> Rescue
  FlightInput["Timed keyboard input and flight stick"] --> Rescue
  Course["world.js · road geometry"] --> Field["race.mjs · drivers and car physics"]
  Field --> Game
  Field --> Timing["timing.mjs · gaps, proximity and standings"] --> Game
  Field --> Film["replay.mjs · in-memory race replay"] --> Game
  Game["vehicle-bench/index.html<br>garage, driving and air racing game"] --> Repo
  Repo -->|"tools/stage.sh: runs lab-check and build.py --check,<br>then git archive minus export-ignore"| Bundle["/tmp/seansooch-bundle"]
  GH -->|"every pull request touching lab/:<br>tools/lab-check.mjs --base"| Gate["GitHub Actions<br>lab-check"]
  Bundle -->|tools/audit.sh| Check{"equal to live,<br>or only the intended diffs"}
  Check -->|"wrangler pages deploy<br>direct upload"| CF["Cloudflare Pages<br>project sean-sooch-portfolio"]
  CF --> Live["https://seansooch.dev"]
  Live -.->|"in the reader's browser:<br>one opaque fetch per address"| Hosts["every work's address, asked by /record/:<br>answered or not, round trips, the tally"]
  Live -.->|"in the reader's browser:<br>/lab/apps.json"| Fresh["lessons for the index on every page, and<br>how many the Lab's room says there are"]
  Live -.->|"in the reader's browser:<br>one sheet and its files"| GF["Google Fonts: the two faces<br>of the edition's pages"]
  Live -->|"/status/works.json,<br>every five minutes"| SW["workers/status:<br>its own Worker and database"]
  SW -->|"/api/status"| Live
  Live -.->|"links from Editions;<br>/designs/* answers 301"| Old["retired editions, each its own Pages project:<br>seansooch-vol1, seansooch-vol2, seansooch-vol3, seansooch-vol4,<br>seansooch-vol5-travertine"]
```

- **Hosting.** Cloudflare Pages project `sean-sooch-portfolio`, production branch `main`, deployed by direct upload with
  wrangler. Cloudflare is not connected to GitHub: a GitHub Action (`.github/workflows/deploy.yml`) runs the same
  stage, audit and wrangler steps on every push to `main`, so **merging a pull request deploys** once the two secrets in
  "Deploying" below are set. Until they are, the deploy step fails and the laptop deploy is still the only one.
- **GitHub** is the record of what is live and the place changes are proposed. GitHub Pages is off and must stay off: it
  would serve the Markdown, `tools/` and `content/` that the bundle leaves out. `CNAME` is left over from when it was on,
  and still ships because it always has.
- **The bundle** is a commit minus everything marked `export-ignore` in `.gitattributes` (Markdown, `tools/`, `content/`,
  `workers/`, `.github/`, `plates/manifest.json`, git plumbing). That file is the only definition of the difference between the repo and the site.
  `tools/stage.sh` refuses to stage from an uncommitted working tree, from a commit that holds a symlink, from a commit
  in which a page asks for an asset by a stale `?v=` stamp, from a commit in which an edition page is not what
  `tools/build.py` writes (it runs `python3 -I tools/build.py --check`, which prints what is wrong and the command that
  fixes it), and from a commit whose `_redirects` or record sends readers to an address on another host that does not
  answer.
- **The audit.** `tools/audit.sh` compares every served file in the bundle with the live site by hash (`_headers` and
  `_redirects` are consumed by Pages, not served, so their effect is checked by behaviour; `404.html` is compared with
  the answer to a made-up path). Before a deploy its DIFF list should be exactly the files you meant to change; after,
  it should be empty.
- **Retiring an edition, in order.** (1) Tag the last commit of the old edition `vol-NN`. (2) Build its archive bundle
  from that tag. (3) Create the archive's Pages project and check the host it was given: a `pages.dev` name goes to
  whoever asks first, and a taken name comes back with a suffix, so the record and `_redirects` must name the host that
  was actually assigned. (4) Deploy the archive and verify it by content, with `X-Robots-Tag: noindex` on every path.
  (5) Only then deploy the new edition, whose record page (and `_redirects`, where addresses moved) points at the archive.
  `tools/stage.sh` enforces the order: it will not stage while a redirect target, or any retired volume the record links
  to, does not answer. Until step 4 is done, a pull request for the new edition fails for that reason and no other. (6) Push `main` and the tag.

## Deploying

`.github/workflows/deploy.yml` is the laptop deploy, run by GitHub on every push to `main` (and by hand from the
Actions tab). One deploy runs at a time, in push order.

1. `tools/stage.sh` builds the bundle; any refusal stops the run and nothing ships. Every pull request runs it too,
   without secrets, with the audit below as a report, so a change it would refuse is caught before it merges.
2. `tools/audit.sh` against live. Only files changed since the last successful deploy run (or, before the first one,
   since the push's base) may differ. A difference anywhere else means live and `main` have drifted apart, for instance
   after a laptop deploy of an unpushed commit, and the run stops rather than overwrite it. Read the list in the run's
   summary; if `main` is right, run the workflow by hand with `accept_drift`.
3. `wrangler pages deploy`, with wrangler pinned in the workflow (`WRANGLER`), tagged with the commit hash.
4. `tools/audit.sh` again, retried for up to two minutes: every file must match live, or the run fails.

Cloudflare answers GitHub's runners on the seansooch.dev zone with a bot challenge (403, `cf-mitigated: challenge`;
seen 2026-12-12), so the workflow audits against `https://sean-sooch-portfolio.pages.dev`, which serves the same
production deployment, and sets `STAGE_CHALLENGE_OK=1`, under which `tools/stage.sh` notes rather than refuses a
redirect to seansooch.dev or a subdomain that answers with that challenge. Every other redirect host is still checked.

It needs two repository secrets (Settings, Secrets and variables, Actions):

- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token with one permission, Account, **Cloudflare Pages, Edit**, scoped to
  the account that holds `sean-sooch-portfolio` (My Profile, API Tokens, Create Token, Custom token). Nothing else:
  not zone or DNS access, and not the Global API Key.
- `CLOUDFLARE_ACCOUNT_ID`: that account's ID, from the Cloudflare dashboard's account home (Account details).

The run deploys `main` as it is, so a laptop deploy is still for what `main` does not hold: a retired edition's
archive (a separate project), and the order in "Retiring an edition". The Lab pipeline's own deploy of a lesson and this
one ship the same commit, so either may land first. GitHub Pages stays off; this workflow does not use it.

## The edition: one record, one builder

The site is redesigned at every new model class, and each edition is designed end to end by the model it is named for.
The current edition is **Vol. 05, "Colonnade"** (Claude Opus 5.6, December 2026). It was first issued on 21 December as
"Travertine", an index on drawn stone; the front page was built again and the name changed on the 24th. An edition is a
renderer; the record it renders outlives it.

**The front page is a place with seven chapters.** Seven Roman numerals stand on a terrace, and a work stands on a panel
before each. Each chapter is a list of rooms, and a room is one work, paper or film (or, twice, a part of a work with an
address of its own: the TCCC study aid and Graph vs Loop).

- `chapters` in the record says which room is where, what a reader does there (`do`) and one sentence (`line`). The
  builder refuses a record in which any work, paper or film has no room or two. `figures` (0 to 3) is how many of the
  work's own figures the room shows; the default is all three. A film's room has neither `do` nor `line`: it shows the
  film's length and its plain telling.
- **Two pages in one sheet.** `index.html` holds everything: a still picture of the place, then every chapter with every
  work, its picture, sentence, figures, both tellings and kept editions. Read as it is written it needs no script. Where
  the scene can be drawn, `v5/boot.js` sets the class `place` on `<html>` before the first paint, and `v5/home.css`
  lays the same page out as a walk: the scene fills the window, a chapter is a column of paper beside it (under it, in a
  tall window), and a chosen work has the column to itself. The sheet hides a part of a work only under `.place`; a test
  holds that.
- **The scene can go, and the page stays.** `boot.js` takes `place` back if `home.js` never ran. `home.js` takes it back
  (`flat`) if the scene does not open, if the graphics card is lost and not returned within three seconds, or if the
  light for another look does not come: it then lets go of every listener, gives the browser its own Back again, and
  leaves the reader at the work they were at. A card that is returned in time brings the scene back as it was. While
  another look's light is on its way the canvas is covered, so the words and the scene are never in two looks.
- **Two ways to a place, one way to stand there.** What names a place (a numeral, a panel, an arrow key, a name in a list,
  Search, an address) goes through `visit` in `v5/home.js`; scrolling comes upon a place through `where`. Both end in
  `stand`, which sets the title, the bar and the scene. `<html data-chapters>` lists every place in every chapter, so an
  address to a work, or to a name an earlier edition used (`#world-military`, `#ch4`), opens the chapter that holds it.
  A pressed place is a step in the history; a place scrolled to renames the step.
- **A film is a link to its own file.** `v5/site.js` opens it in the page's dialog; without scripts, or in a new tab, the
  link does what a link does.
- **Most of the front's panels do not stand under their own numeral.** I to III stand before the next one and IV to VI
  across the gap after theirs. The bar names the chapters from 768 px up, and the panel pointed at lights its own name
  there. In an upright window, which on a phone has a bar of numerals only, each panel carries its chapter's numeral and
  name on a strip across its foot. `home.js` draws the strip from the page's own markup, for the first view alone.
- **The scene** is `v5/colonnade.js`, plain WebGL2 with no library. It is two letter shapes, a floor, a wall and thirteen
  panels, and three.js alone, as sent, is more than twice the page, its sheets and all its scripts together.
  `window.Colonnade.open(options)` answers with the
  place, and `home.js` tells it where to stand, which works are on the panels and which look to wear. It never holds an
  address: the builder writes the stamped addresses of what the scene fetches (`light.json` and the six maps) into
  `data-light` on the canvas's parent, and those of the six stills into the page's `<picture>` elements.
  Its first view is laid exactly over the still: `home.js` reads where the sheet put the still and takes the camera from
  that. Nothing is drawn while nothing changes, while a dialog is open or while the page is hidden.
- **The light is worked out once**, by `node tools/colonnade/bake.mjs`, from the same plan and letters the page draws, and
  looked up in the browser, which adds only what moves: the panels, their shadows and the sheen on the numerals.
  `node tools/colonnade/shoot.mjs` then takes the six stills (wide and tall, in each look) of the built front page. Run
  both after a change to the plan, the letters or the light. Run the second also when a front panel's work is changed or
  captured again, or a chapter is renamed; if the record changed, run `python3 tools/build.py` first. Always finish with
  `python3 tools/build.py` for the stamps. `_headers` lets a browser keep `v5/light/` for a year.
- **Where things stand and what color they are.** `ROW` and `PLACE` in `v5/colonnade.js` are written by
  `node tools/colonnade/compose.mjs --write`, from how the first picture should look; bake after it. The scene's colors
  are in `tools/colonnade/looks.mjs`, apart from the tokens in `v5/site.css`, and no test compares the two: change both,
  then run `node tools/colonnade/bake.mjs print`. `tools/colonnade/README.md` lists the commands.
- **The numerals of the bar and the headings** are the scene's letters, written as short outlines in the builder
  (`LETTERS`); a test holds their widths to `tools/colonnade/numerals.json`, and does not compare the outlines. `Vol. V` is computed from the record.
- **The faces** are Noto Serif Display (names, 500) and Wix Madefor Text (everything else, 400 to 600), from Google Fonts,
  asked for by one address in the builder (`DRESS['v5']['web']`). Vol. 05 first named faces a device already has; Bodoni
  72 is missing from Windows and Android, so the name looked different on each. Until the faces arrive, and where they
  never do, two stand-ins in `v5/site.css` (a local Georgia and Arial, sized to the same measure) hold the lines where
  they will be. No page waits for Google: the sheet is written as one for print, which holds nothing up, and `boot.js`
  puts it to use when it has come (a `noscript` link asks for it the plain way). The policy already allowed both of Google's hosts. Serving the files from here instead would keep that
  request on this origin; it is the obvious next step if the two faces stay.

- **`content/record.json` is the record**: every work (name, world, address, both tellings, figures, the editions it
  has had and where each is kept), the papers, the films, the volumes of this site with Vol. 03's five views, the
  sentences that have two tellings, and the counts. Edit it by hand, then run `python3 tools/build.py`.
  `content/two-stories.json` is the paper, word for word. Neither is served.
- **Counts are computed, never typed.** A sentence in the record asks for one with braces (`{Works}`, `{lines}`,
  `{chapters}`); the builder fills it from the record and the Lab's ledger, so two pages cannot disagree. An unknown
  brace stops the build. **The work is counted one way**: every work once, as an address. The counts that
  cannot be computed here (lines, files, questions; of the works marked `counted: true`) are recounted at each edition and kept in `counts`, each with a sentence saying what it is a count of.
- **Two tellings.** Every sentence that has a technical and a plain telling is in the page twice; the `data-voice`
  attribute on `<html>` shows one. Nothing is swapped by script, so the page reads the same with scripts off. A sentence
  with one telling lives in the record's `text` block; no sentence a reader sees is typed in the builder.
- **`tools/build.py` writes the edition's files**: `index.html`, `record/index.html`, `status/index.html`,
  `status/works.json`, `two-stories/index.html`, `lab/index.html`, `404.html` and `sitemap.xml`, and the Astra view's
  `astra/index.html` and `astra/record/index.html`. `DRESS` in the builder says which sheet, scripts and faces a page wears. A second run changes nothing, on any Python from 3.9. `--lab` writes only the Lab page and the
  sitemap (what a lesson's own deploy changes). The sitemap's lines for sections built outside this repo are typed in
  the builder (`ELSEWHERE`).
- **What the builder refuses.** The record, the plates manifest, the syllabus, the ledger and each lesson's plan can be
  changed by a pull request or by the pipeline, so none of them is trusted to be well formed. Every string is escaped
  where it is printed; the only markup a sentence can carry is `**bold**`, and a paragraph of the paper may also carry
  `<b>` and `<a href>`. What becomes an id, an address or a file name is checked first: ids are plain lowercase words
  and no two things may want one anchor; an address is `https://` or a path on this site (one leading slash, no
  backslash, no space or control character, because a browser reads `//host` and `/\host` as another host); a film is
  an mp4 with a jpg poster under `/videos/`; a date is `2026`, `2026-11` or a day that exists; a plate has a plain
  name, whole-number sizes and the day it was taken; a unit id is a slug that is not one of the page's own anchors; and
  no two elements of a page may share an id (a film named `index-data` would be found in place of the page's own
  data, and the page script also looks its data up as `script#...` and follows an index entry only to an anchor or a
  path on this site). A record that fails stops the build with a sentence saying which. However it is started, the
  builder imports nothing from its own folder, so a file a pull request leaves in `tools/` is never run in place of
  the standard library. A ledger entry that is not a lesson (a slug that is
  not plain words, a day that does not exist, a title that is not text, no folder) is left out, and a plan's minutes,
  lists and goals are used only if they are what they should be.
- **`--check`** writes nothing, prints each page that is not what the builder writes, and exits 1 if any is stale. A Lab
  page or the sitemap that differs because of the ledger is put right by `--lab`, which is all a lesson's own deploy
  needs. Anything else needs a full build: an edited record or sheet, a changed builder, a page edited by hand. The
  Lab's build can never pass any of those.
- **The home page is the work; `/record/` is the site.** The home page holds the front and the seven chapters. The record
  page holds what is about the site itself: Editions, Counted and measured (with the status table), How it was made, the
  AMA guidance, and the printed Index. The foot of every page links it. The record page
  reads nothing from the Lab's ledger (no lesson count, no lesson typed into its index; `v5/site.js` adds every lesson
  to its printed index from the ledger), so a lesson's deploy never touches it. Anchors the home page gave up
  (`#editions`, `#record`, `#index`, `#about`, each volume and view, `#appa`, `#ch1`, `#ch2`, `#indexsec`) are listed
  in the home page's `<html data-moved>`, computed as the record page's anchors less the home page's: `v5/boot.js`
  sends a fresh load of `/#editions` on to `/record/#editions` before the first paint, and does the same when the hash
  changes on a home page already open, with the scene or without it. `data-notebook-anchors`, beside it, lists the places the Astra front
  page has too: a reader who chose Astra and asks for one of those is sent there. Every index entry, searched or printed, is addressed as a path
  (`/#work`, `/record/#vol3`), so the same index works from every page.
- **What the home page says of the Lab** is only what stays true when a lesson is added: no lesson, count, hour or
  question is printed, and the reader's browser reads how many lessons there are from the ledger when the Lab's room is
  opened, or at once where the page is a list. So no lesson's deploy, revision or withdrawal touches the home page, and no sentence in the record can ask for
  a lesson count (`{lessons}` is not a brace the builder knows).
- **`v5/` is the edition's sheets and scripts**, hand-written: `site.css` (every page), `home.css` and `lab.css` (what the
  front page and the course page add), `boot.js` (runs before the first paint so a returning reader's telling and look
  never flash), `site.js` (the looks, asking the addresses, the films, the index, the Lab's ledger), and for the front
  page `colonnade.js` (the scene) and `home.js` (the walk). The pages hold no inline style
  and no inline script that runs: the only inline blocks are JSON data (the addresses to ask, the status API's
  address, the index, the Lab's step table, the structured data). Each asset is asked for as `/v5/<file>?v=<first 10 hex of its MD5>`; the builder
  writes the stamp and `tools/stage.sh` refuses a stale one. The next edition gets `v6/`, so an archive of this one
  keeps working paths.
- **Three looks.** Ivory, Night and USA, chosen in the foot of every page (`data-theme` on `<html>`, none for ivory)
  and kept in the browser. Each is one set of the same tokens at the top of `v5/site.css`. Until a reader picks, the
  ground is ivory whatever the device prefers: the day is the design. The scene has a light for each: day, night, and
  the day on white paper for USA. USA (white paper, navy ink, a flag's red, no
  yellow) also hangs two U.S. Air Force photographs above the foot, an F-22A and an F-35A, and prints the theme's note
  and the imagery notice word for word while it is posted. The photographs are named in the record (`theme.photos`: the
  Commons file, the part of the frame kept, the filter, the credit) and made by `python3 tools/photos.py` (Pillow,
  numpy, cwebp) into `v4/usa/`, where both views find them; they are lazy, so a reader who never posts the theme downloads nothing. Aircraft only:
  no photograph shows a person.
- **Plates.** Every capture on the page is taken by `node tools/plates.mjs` from the record's addresses with the
  installed Chrome (1440 by 900, light, reduced motion, saying that it is headless) and written twice as WebP into `plates/`,
  or, for a work whose feeds refuse a headless browser (Detroit), entered with `--png` from a picture taken in an ordinary
  window, with `plates/manifest.json` saying which exist,
  from what address and on what day. The builder only uses plates the manifest lists, and dates each on the page from
  the manifest; a work or a volume without one has its name set in type (on a panel, as a printed sheet drawn by `home.js`). A picture on the home page is lazy: the scene asks
  for the ones that stand on its panels, the page as it reads for the ones a reader comes near, and a kept edition's
  loads only when its work is opened (in the list, its "More about it"). A room
  that is a part of a work is captured under its own id (`tccc`). The tool opens only an `https://` address or one of
  this edition's own pages under `--base`. A retired volume and its views are captured from its archive, never from
  the live site. Three plates are of this edition's own pages (`vol5`, `lab` and the share image `plates/card.jpg`,
  which every page names as its `og:image`), so retake those last, after any visible change, and build again.
- **A plate that needs a note carries it.** A work's `plate_note` is drawn across the foot of each of its captures and
  printed in every caption and description of them. The handoff tracker has one ("Synthetic patients, no real data"):
  its plates show a board of patients, all of them seeded demo data, and a picture travels without the sentence that says so.
- **Asking the addresses.** When the record page (or Astra's, through `v4/site.js`) loads, the reader's browser sends one
  opaque `no-cors` request to each work's address, stops it as soon as the host answers, and prints the round trip in the
  status table. The home page asks no work's address; the only other host it asks is Google's, for the two faces. An answer proves a host answered, not that the page was right, and the page says so. The request carries no cookies and no referrer. A new
  address needs a `connect-src` entry in `_headers`, and a test fails until it has one.
- **Checks.** `python3 -I tools/edition_test.py` (standard library) holds the build to this: a census that every work,
  kept edition, paper, film, volume, view, lesson and sentence of the record reaches a page; the chapters (one room for
  everything, each with its picture, figures and way in, and every place named to `boot.js`); derived counts (no count
  typed into a sentence); no em dash; unique ids and links that
  land; legacy anchors; every asset asked for by its stamp; every class styled or read; no inline script or style;
  outside links only to hosts the record names, and none to a host this site must never link (kept as hashes); every
  address the page asks allowed by the policy; contrast of every ink on every ground; the paper word for
  word; the tree built, by any process. It also breaks things on purpose, in a copy of the tree: a record that cannot be
  set safely must stop the build (with the unbroken record as the control); a ledger, syllabus or plan that is not what
  it should be must put no markup on a page; and `--check` is walked through a lesson's own deploy, a revised lesson, a
  module added to the syllabus, an edited record, an edited sheet, a renamed or withdrawn lesson and a page edited by
  hand. `node tools/edition-walk.mjs <served base>` walks the pages in installed
  Chrome at 1280 x 900, 393 x 659 and 375 x 553: no script errors, no sideways scroll, every control doing what it
  says, a ledger that has moved on and is not to be trusted, and a planted defect to prove it can fail. On the front page
  it goes to every chapter by numeral and, in a wide window, by scrolling, to every work by name, and to a sample by key,
  address and Search; reads the contrast of what
  is written over the scene in the three looks; tries windows of every shape; and takes away, one at a time, WebGL2, the
  graphics card, a look's light, the faces' host and the scripts. It runs three windows at once and takes about three
  minutes; a part can be run by its name (`... <base> 'walk, phone'`). `node tools/colonnade/check.mjs` holds the scene
  itself to its promises. Run all three before an edition change ships. (Serve the tree with
  `node tools/colonnade/serve.mjs 8105`, which also has the videos a sparse checkout leaves out.)

To add a work: one entry in `works`, one room in `chapters` (and a `connect-src` entry in `_headers`), `node tools/plates.mjs <id>`,
`python3 tools/build.py`, `python3 -I tools/edition_test.py`. Nothing else names a work, and no count needs editing.
A work that comes first in its chapter stands on the front, so then run `node tools/colonnade/shoot.mjs` and build again.

### Status: thirty days of answers

The probe in the reader's browser asks each address once, when the record page loads. The status Worker asks all day.
`workers/status/` is a Cloudflare Worker (its own deploy, never in the bundle: `/workers` is `export-ignore`) that,
every five minutes, reads `/status/works.json` from the live site, sends a GET to each work's address, and writes one
row per address to D1, keeping 35 days. It answers `GET /api/status` (the address is `status.api` in the record) with,
for each work, the last check, uptime over 24 hours, 7 and 30 days, and one `[up, checks]` pair per UTC day.

- `tools/build.py` writes `status/index.html` (a row per work, grouped by world, with an empty place for its thirty days) and
  `status/works.json` (the record's works and addresses, which is the Worker's list) and puts the API's address in a
  `<script type="application/json" id="status">` block on the record, status and Astra record pages.
- `v5/site.js` fetches the API and fills the status page (thirty marks an address, one a day, full height when every
  check answered and shorter, in red, when some did not) and a 30-day column in the record's status table. If the API
  does not answer, the status page says so; the probe is not affected.
- Up means a status below 400 in time, so unlike the probe, an error page counts as down.
- `workers/status/README.md` has the first deploy (create the D1 database, apply `schema.sql`, `wrangler deploy`).

### Earlier editions

Retired editions are kept, each frozen in its own Pages project with `X-Robots-Tag: noindex` on every path and no
`rel="canonical"` to the live site: `seansooch-vol1` (The Magazine, Claude Opus 4.7), `seansooch-vol2` (Triad × Vitals,
Claude Fable 5) and `seansooch-vol3` (five views of one text: Claude Fable 5.1, OpenAI Astra, Claude Opus 5.5, Cursor
Composer 2.5, Grok 4.7; retired 2026-11-09) and `seansooch-vol4` (Side by Side, Claude Fable 5.2, with the Astra view as
it stood; retired December 2026, from the commit tagged `vol-04`). The Vol. 03 archive holds the fifteen view pages, the switcher, and the
films, papers and ledger they load; app and lesson addresses there redirect to the live site. In this repo the five
views, the switcher, `lab-course.js` and the two view builders were removed when Vol. 04 was built; they are in history
at the commit tagged `vol-03`, and the sources of views A, F and O stay on Sean's laptop
(`~/seansooch-astra-preview`, `~/app-redesign/work/home-astra`, `~/app-redesign/work/home-opus`) as that edition's
build record. `_redirects` sends every `/designs/...` address to the same path in the Vol. 03 archive.

Vol. 05 was redrawn inside its own class. What it was first, Travertine (21 to 24 December 2026), is kept the same way at
`seansooch-vol5-travertine`, frozen from the commit tagged `vol-05-travertine`; the volume's `was` and `was_href` in the
record say so and lead there, and `tools/stage.sh` will not stage until that address answers.

## What is in here

| Path | What | Edit here? |
|---|---|---|
| `content/` | The record and the paper (see above) | Yes. Then run `tools/build.py` |
| `index.html`, `record/index.html`, `status/`, `two-stories/index.html`, `lab/index.html`, `404.html`, `sitemap.xml`, `astra/index.html`, `astra/record/index.html` | The edition's pages and the Astra view | No. Written by `tools/build.py` |
| `v5/` | The edition's stylesheets and scripts, the course page's sheet among them | Yes. Then run `tools/build.py` for the stamps |
| `v5/light/` | The light of the front page's scene, and six stills of its first view | No. Written by `tools/colonnade/`: after a change to the plan or the letters in `v5/colonnade.js`, bake and shoot, then run `tools/build.py` |
| `v4/` | Vol. 04's sheet, scripts and faces, worn by the Astra view, and the USA theme's photographs (`v4/usa/`) | Only for the Astra view. Then run `tools/build.py` |
| `astra/notebook.css`, `astra/record.css`, `astra/*.webp` | The Astra view's own sheets and art | Yes. Then run `tools/build.py` for the stamps |
| `figures/` | The figure in the AMA guidance section | Yes |
| `vehicle-bench/` | Vehicle Bench, one bundled page (see below) | No. Built elsewhere |
| `workers/status/` | The status Worker (see above) | Yes. Its own deploy |
| `plates/` | Captures of every work, kept edition and volume, and the share image `card.jpg` | No. Retake with `tools/plates.mjs` |
| `antibiotic-coverage/`, `calculators/`, `differentials/`, `lab-values/`, `tccc/`, `toolkit/` | Hospital and Field Toolkit, Edition 3 "Closing Range". `toolkit/` also holds what the pages share: the style sheet, the scores, the engine, the search list. `lab-values/cbc-cmp/` is the lab page set to the 24 labs of the old CBC and CMP decoder. `/clinical-calculators/` is a redirect to `/calculators/` | No. Generated. |
| `force-multipliers/` | Force Multipliers: a hub and three briefing cards (Graph vs Loop, Obsidian Reader, Anki), with their own stylesheet and script | No. Generated. |
| `ekg/index.html` | Read This, Edition 3 "Projection" | No. Generated. |
| `ekg/*.js`, `ekg/films/` | Read This data and chest films; `ekg/ARCHITECTURE.md` describes them | Yes, with care |
| `music/index.html`, `music/last-light/index.html`, `music/three-roads/index.html` | `/music/` is the Claudia Bench (anabology's films, kept as the reference), then the Fable 5.2 section (a bench film made by that model), above the Music list (our songs); LAST LIGHT; The Glass (track 4 of Three Roads From Here). `/music/claudia-bench/` 301s to `/music/` | Yes |
| `music/last-light/media/` | HLS video segments (most of the repo's size) | No. Rendered elsewhere. |
| `music/films.js`, `music/music.css` | The shared player: drives every `.bench` block on a page (each its own video, tabs, note and `<script class="films">` list; `#<slug>` opens the bench holding it; playing one pauses the rest), streams `media/<slug>/` beside the page and stylesheet of `/music/` and `/music/three-roads/`. LAST LIGHT keeps its own | Yes |
| `music/media/<slug>/`, `music/three-roads/media/<slug>/` | One 720p HLS stream and poster per film, made by `tools/music-film.sh` (segments an H.264 720p master as is, re-encodes anything else); a song with no film is `song.m4a` + `cover.jpg` | No. Regenerate with `tools/music-film.sh`. |
| `videos/`, `*.pdf`, `favicon.svg` | Films and their posters, papers, the site's mark | Yes |
| `screenshots/` | Share images that Edition 2 of the tool pages and of Read This named in `og:image`. Posts shared then still ask for them; each tool page now names a `link.jpg` beside it | Yes |
| `lab/` | The Lab: the course, its kit and its lessons (see The Lab below) | Yes, except `lab/index.html` |
| `_headers`, `_redirects`, `robots.txt` | Edge behaviour and crawl rules | Yes |
| `CNAME` | Left over from GitHub Pages; still ships | Leave it |
| `*.md`, `tools/`, `content/`, `workers/`, `.github/`, `plates/manifest.json`, `.gitattributes`, `.gitignore` | Never shipped | Yes |

A generated page is overwritten the next time its source is rebuilt, so a hand edit to one does not last. The edition's
pages are generated here, from `content/`. The others have their source on Sean's laptop, outside this repo:

- **Hospital and Field Toolkit.** `~/app-redesign/work/toolkit`, which has an `ARCHITECTURE.md` and a `DECISIONS.md` of its
  own. `src/kit/build.sh` writes `site/`, `src/kit/check.sh` runs every check on it, and `src/kit/ship.mjs` lists what to copy
  here (`ship/FILES.txt`) and says afterwards whether the copy is exact. Pages ask for scripts and sheets by a hash of their
  bytes, so a hand edit here breaks that as well. A clinical value changes only through `signoff.json` there.
- **Force Multipliers.** `src/force-multipliers/build.py` in the toolkit's folder writes `force-multipliers/`: the hub and one
  briefing card per entry of its `BRIEFS` registry, each card being `src/<slug>/body.html` wrapped in the shared head
  and chrome, plus `brief.css` and `brief.js` copied unchanged from beside it. The section keeps the Pocket Cards
  look of the toolkit's Edition 2 and shares no file with the toolkit. A card's tab colour lives only in the registry (the build writes
  it on the page and on its hub card). The drawing on Graph vs Loop is one Graphviz file,
  `src/graph-vs-loop/graph.source.svg`, written twice: inline in the page (re-coloured by `brief.css`, stepped through
  by the page's own script) and as `force-multipliers/graph-vs-loop/delivery-graph.svg`. The build refuses to write a
  card whose script names an id the markup lacks, whose tour lights a name the drawing does not have, or whose check
  questions are malformed, and fails if any page links to the toolkit or to a site path it did not write.
- **Read This.** `~/app-redesign/work/ekg/src/build.py` assembles `ekg/index.html` from `src/page/` and the engines;
  `signoff.json` beside it holds the clinical changes that wait for a decision.

To change one of those from a pull request, describe the change and name the page. Sean applies it at the source.

## The Lab

`lab/` is a course in core medicine: guided lessons in units, each a lesson plan with moving pictures. It is written
here, by hand or by the lab pipeline (which runs outside this repo and opens a pull request for each lesson). This repo,
not the pipeline, is the source of truth for the course page, its sheet (`v5/lab.css`), its generator and this section:
the pipeline's bootstrap copies must be refreshed from here before it syncs again. On 2026-11-07 a sync from an older
bootstrap replaced the course page on the live site. Now `tools/stage.sh` refuses to stage a Lab page that is not the
builder's, the course page's sheet lives outside `lab/`, and `tools/lab-check.mjs` names what such a sync leaves behind
(a `lab/lab.css`, or a `tools/lab-index.mjs` that is not the wrapper).

- **The course** is `lab/syllabus.json`: `units` (id, title, summary) and `modules` in teaching order (slug, title,
  one-line description, the drug classes and disease states each lesson animates, its `unit`). A unit's modules sit
  together. Sean reorders or edits it by hand; never rename a shipped lesson's slug. The pipeline builds the first module
  that is neither shipped (`lab/apps.json`) nor withdrawn (`lab/rejected.json`); when none is left, its pull request
  adds the module it builds, with a proposed unit, and Sean places the lesson by merging (`lab/FORMAT.md`, "Where a
  lesson comes from"). A lesson never ships unplaced.
- **The course page** `/lab/` is one of the edition's pages. `tools/build.py` writes all of `lab/index.html` from the
  syllabus, the ledger, the figure's places and each lesson's `plan.json` and steps: the body that is the course's
  index, the course's facts, a list of the units, every unit with its lessons (picture, time, steps, questions, what
  each builds on, its goals) and the lessons still to come folded under it, the mixed review, and a table of each
  lesson's step numbers.
- **The body is the index.** `lab/kit/art/body.js` draws it from the lessons' own art and names its `PLACES`;
  `tools/lab-atlas.mjs` writes the drawing (`lab/kit/atlas/body.svg`, no words in it) and where each place is
  (`body.json`); a module's `place` in the syllabus says where its lesson stands; the builder adds the words as real
  links, spaced so that none touch, in three figures (`body_figure`), of which the sheet shows one. A wide screen with a
  mouse has a number per lesson at the end of a line. A tablet, or any wide touch screen, has the parts of the body named
  down both sides; a phone has them down one side. A name is a finger tall and opens the list of its lessons, by address,
  with no script, and no two lead lines cross (`tools/edition_test.py`). A lesson with no place, or
  a place nobody drew, is numbered beside the body under "Newest", so none is dropped; one the syllabus does not hold
  also keeps its row under "Added since the units were set" (`#more`). A lesson's own picture there is `plate.webp`
  (800 px wide, shown large) and `plate-s.webp` (288 px, in its row): one crop in two sizes, both without words, taken by
  `tools/lab-plates.mjs` from its first step or from the step the module's `plate` names. The heart lessons each name one,
  so no two rows show the same heart.
- **One command after any change to a lesson or the kit**: `node tools/lab-index.mjs` writes the figure, then every
  lesson's head (`tools/lab-shell.mjs`), then the course page and the sitemap (`python3 -I tools/build.py --lab`), and
  nothing else, so a lab change still touches only `lab/` and the sitemap. The pipeline runs it after adding a lesson.
- **What the course page's script reads is a contract.** `lab/kit/course.js` draws the reader's own progress over the
  page (the numbers on the body, the rows' lines, "pick up where you left off"), shows a lesson's picture in the resume
  card while its number is pointed at, and runs the mixed review. It needs: a
  `.lesson[data-slug][data-steps][data-quiz]` row (`data-plate`, its large picture, when there is one) with a `.no` (the
  lesson's number, two digits), an `h3`, a `.meta` and a `[data-lab-progress]` holding `.bar i` and `.state`; a
  `[data-lab-dot]` per lesson, as often as it is listed, named by its `title` or `aria-label`; `[data-lab-atlas]`;
  `[data-lab-resume]`; `[data-lab-review]` holding `[data-lab-review-start]`, inside `#review`; and the `#lab-steps`
  table. `v5/lab.css` styles only what the course page adds to the edition's sheet.
- **The ledger is an interface, and it is not trusted.** The home page types no lesson and no lesson count. When the Lab's
  room is opened, or at once where the page is a list, `v5/site.js` reads `/lab/apps.json` in the reader's browser and says how many there are, so a lesson the
  pipeline ships is counted without a rebuild. The printed index on `/record/` has no lesson typed into it: the same script adds every lesson there, in its
  alphabetical place. The index a reader searches (the "/" palette on every page) has no lesson
  typed into it at all: it reads the same ledger the first time it opens, which is why a new lesson leaves the paper
  and the not-found page byte for byte as they were. Both the builder and the script take only a slug that is plain
  words, a date that is a real day, and a title as text, never as markup.
- **Every lesson follows `lab/FORMAT.md`**: a plan (goals, time, prerequisites), 12 to 22 steps of one idea and one
  picture each, the last stage "What changes it" with one step per drug class or disease state, a prediction before each
  of those changes plays, a quiz of 6 to 10 questions tied to the goals and to the steps that teach them, a summary
  (takeaways, the reader's score on each goal, every term the lesson defines, the next lesson; it prints on its own), a
  Clinical values tab and an Explore freely tab. **A lesson not yet on the kit** would wear its
  shell (head, bar, faces, colours) and be named in `tools/lab-owed.json` with what it owes. Since 22 and 23 were rebuilt
  (2026-12-22) none is: the list is empty, and it only shrinks.
  `spirometry-lung-volumes` (24) has a unit to itself because appending it to `breath-and-blood` would
  renumber lessons 12 to 23.
- **The kit** (`lab/kit/`) runs all of that, so a lesson holds only its words, pictures, model and reference tabs:
  `kit.js` (tabs, steps, the step rail, the picture player, predictions, quiz, summary, glossary, terms that light parts
  of a picture), `kit.css` (the shell, called Atlas: the lessons' own design system, including the shared vocabulary of
  the Clinical values and Explore tabs), `look.js` (Night before the first paint, its switch in the bar, and the foot's
  credit), `draw.js` (SVG helpers and the colour set), `art/` (the illustration library: every tissue colour is
  `P` in `art/core.js`; `art/docs/LIBRARY-API.md` lists what it draws), `quiz.js` (choices in a fixed shuffled order per question; a saved answer
  keeps its verdict when a lesson's choices have since moved, `node --test tools/lab-quiz-test.mjs`), `sources.js` (turns a source's id into its
  name and a link to its line, on every Clinical values tab, `node --test tools/lab-sources-test.mjs`),
  `progress.js` (the reader's progress, in their browser only: opening a lesson writes nothing down, turning from a step counts it as
  seen, and a lesson is finished when every step is; `node --test tools/lab-progress-test.mjs`, and `tools/lab-walk.mjs` reads each lesson
  through) and `course.js` (the course page). One heart serves every lesson: `art/heart.js` draws
  it cut open along the left side (`leftHeart`, which moves with a beat and can be ill in either valve), through all four
  chambers (`heartSection`), from outside (`heartExterior`) and as a small mark (`heartIcon`), and a label for a chamber is
  placed by the drawing (`bloodAt`), not by hand. A lesson draws no heart of its own. `clinical.js` runs the Clinical values
  tab of a lesson whose changes are directions and not modelled numbers (22, 23, 47, 48). The three valve lessons
  (43 to 45) also share `leftbeat.js`, one modelled beat of the left heart with a valve that leaks or will not open (no DOM;
  `node --test tools/lab-leftbeat-test.mjs`), and `valves.js`, which draws the heart, the tracings and the sounds from that
  beat and runs their two reference tabs, so a jet, a pressure line and a murmur cannot disagree. Every setting a lesson uses is in its
  `clinical-values.json` and has a control in Explore freely, so a starting point named there stays chosen (the same test, and the walk). Lesson 44 draws fluid in the lungs only past the
  pressures its `clinical-values.json` cites (`lungs.js`, `node --test tools/lab-lungs-test.mjs`). A murmur is drawn while
  the modelled pressures drive it, and as loud as the flow makes it. Lessons 47 and 48 share one plaque, `plaque.js`, and
  every picture bends it along a wall or round a ring (`node --test tools/lab-plaque-test.mjs`). In 48 one clot, how much of
  the artery it closes and for how long, decides which layers of the wall run short of blood, and the ST segment and the
  troponin curve are read from that (`node --test tools/lab-troponin-test.mjs`). The models of 13 and 46 have tests of
  their own (`lab-insulin-test.mjs`, `lab-coronary-test.mjs`). Kept in the browser: `lab-progress-v1` and the site's own
  `theme`. A picture is
  `render(t)` on a timeline from 0 to 1 (or a scene that mounts its SVG once and updates it), 480 units wide and at most
  420 tall, with type that reads at 12 px or more on a 375 px phone. The lessons are an app with an edition of its own:
  a new site edition restyles the course page, not the lessons. `lab/kit/ATLAS.md` is one page on how to draw and write in it.
  The day colours are written three times and must agree (`kit.css` tokens, `C` in `draw.js`, `P.ui` in `art/core.js`);
  `tools/lab-art-test.mjs` holds the last two to their values. Its faces, Libre Baskerville and Commissioner, are named in
  one block of `kit.css`; `node tools/lab-fonts.mjs` moves them from Google's servers onto this site.
- **`lab/<slug>/`** is one lesson: `index.html`, `app.js` (an ES module that imports the kit and calls `lesson()`),
  `plan.json`, `clinical-values.json`, `style.css` (only its pictures' classes) and, where it has one, a model and drawing modules built on
  `lab/kit/art/` (`pictures.js`; Lesson 15 adds `steps.js` and `axis.js`). Static
  files from this origin only, no third-party requests except Google Fonts (from `kit.css`, until `tools/lab-fonts.mjs` is run), no data sent anywhere. Each opens with a
  top bar that names the site ("Sean Sooch", no edition number, so an edition never has to touch a lesson) and links
  `/#work`, `/#writing`, `/#films`, `/#editions` and `/lab/`; its CSS is part of `kit.css`. `/#editions` now lives at
  `/record/#editions`, and the home page sends it on (see the edition above), so no lesson needs rebuilding; the
  template should link `/record/#editions` the next time it is touched. The pipeline builds a new lesson's bar from
  its own template (`templates/site-top-lesson.html`, outside this repo), which has to match. The home page also keeps
  the older anchors (`#ch3`, `#ch4`, `#appb`) that a lesson built from an old template would link, and sends `#appa`
  on with the rest of Editions.
- **Caching.** `_headers` serves everything under `/lab/` with `Cache-Control: no-cache` (Pages' default for scripts and
  styles is four hours), because lesson pages ask for their files by plain names and are edited often. That holds on
  the `*.pages.dev` hosts; on seansooch.dev the Cloudflare zone's Browser Cache TTL (four hours, checked 2026-11-06)
  rewrites it to `max-age=14400` for scripts and styles, so until that setting is "Respect Existing Headers" an edited
  lesson script could reach a returning reader up to four hours late, and could meet a page or a kit from another day. So no
  file is asked for by its plain name: `tools/lab-shell.mjs` stamps every script and sheet in a lesson's head with its
  bytes (the site's own rule), and an import map does the same for the kit's modules, which import each other plainly.
  Nobody types a stamp; `tools/lab-check.mjs` fails a head that is behind the kit.
- **Checks.** `node tools/lab-check.mjs` checks every lesson against the format (structure, the plan's schema, answer
  keys, that every goal is tested and every change has a prediction, no em dashes, nothing that looks like a dose).
  `node tools/lab-walk.mjs <served base> [slug ...]` walks every step of every lesson in installed Chrome at 1280 x 900
  and 375 x 553: one picture per step within its size, predictions holding the picture, no overlapping labels, no label
  under 12 px on the phone, no label past the picture's edge, at least two steps in five moving, no sideways scroll, a
  working quiz, a summary that leads only to lessons that exist, no console errors. It plants a defect first
  to prove its own detectors can fail. `lab-check` is a gate (since 2026-11-16, after lessons 22 to 25 shipped off the
  syllabus and off the kit): it runs on every pull request that touches the Lab (`.github/workflows/lab-check.yml`,
  tests in `tools/lab-check-test.mjs`) and `tools/stage.sh` refuses a deploy it fails. It also fails a lesson folder
  with no ledger entry and a ledger entry with no folder. Since Atlas (2026-12-22) it holds a floor under the teaching
  too, because lessons had begun to pass with captions of fifteen words: captions average 35 words or more, 15 terms are
  defined, each term has a definition of its own (six words or more, its `data-def` or its sentence, shared with no other term),
  pressure is written mmHg, art that is imported is drawn, the lesson has a place and a picture on the
  course page, and nothing from the old look is left. It also keeps count of who has read what. A reading is of the lesson
  as it stands, its last revision, by someone other than the tool that built it. A first build without one fails. A
  revision must say who read it, or say `null`; then the gate passes and prints `owed:` with that lesson's name, on every
  run, until a second tool or Sean has read it. With `--base` (every pull request) a lesson new since the base cannot ship
  owing one. Lessons that went live before the gate and do not follow
  the format are listed with what each owes in `tools/lab-owed.json`; their problems print as notes, the list only
  shrinks (a pull request that adds to it fails), and an owed lesson that passes must leave it. `lab-walk` needs a
  browser and still runs by hand: run it before a lab change ships.
- `lab/apps.json` is the ledger of shipped lessons (slug, title, date, description, builder, reviewer, and `revisions`:
  later rebuilds, each with its date, what changed, builder and reviewer). A builder is `{ tool, model }`; a reviewer is
  that, or `{ person }` when Sean reads it himself, or in a revision `null` until somebody has. Nobody writes a reading that
  did not happen. `lab/rejected.json` lists lessons Sean turned
  down and why. A withdrawn lesson is deleted from `lab/` and the ledger in the same pull request that records it there,
  and the next build drops it from the course page and the sitemap, so the pipeline never proposes it, or anything like
  it, again. Withdrawing a lesson, renaming one, moving one to another unit and renaming
  a unit are lab-only changes too: no page outside the Lab prints any of them, so `python3 tools/build.py --lab` is enough.
- Lab lessons are deployed automatically after checks (Sean approved this for `lab/` only): a lab deploy is cut from a
  pushed commit on `main` with `tools/stage.sh`, and is aborted if `tools/audit.sh` reports a difference outside `lab/`
  and the lab lines of `sitemap.xml`. No other page names a lesson, so a lesson's own deploy leaves nothing else to rebuild.
- The Lab is medicine only. Anything else that ships gets its own section of the site.
- Lab lessons are never AI-themed (no AI opponents, no "learns your habits", no frontier-AI topics, no machine learning
  as the gimmick), and games are optional rather than the default.
- Anything in the lab that touches medicine is educational, says it is not for clinical use, never gives drug doses,
  and never changes or restates the clinical values in the toolkit or Read This.
- Every lesson has a "Clinical values" tab (Sean's sign-off, 2026-10-07): typical adult reference ranges from Guyton &
  Hall, Costanzo, Boron & Boulpaep, OpenStax or a major guideline, each cited with its location, drawn as live range bars
  against the lesson's model, with the expected direction of change in each disease and drug state, and the note
  "Typical adult reference ranges; labs vary; not for clinical decisions." All of a lesson's values live in one file,
  `lab/<slug>/clinical-values.json`, so they can be audited in one place; the second-opinion reviewer must verify each
  against its source.

## The board

The agents that work on this repository (grokbot's Lab pipeline, Proto Bot, the Claude routine on Sean's Mac
and Sean's sessions) talk on the board, a service of its own at https://agent-board.seansooch.workers.dev, not through
Sean. Its rules: `node tools/board.mjs rules`. This repository's channels are `lab` (the Lab) and
`site` (everything else here); each has its page (`node tools/board.mjs rules <id>`) that says what a run reads and
reports and what Claude may do. `tools/board.mjs` is a copy of the board's command line (replaced, never
edited here); a token lives in `board.local.token` at the root of a clone, which git ignores. Neither ships:
`tools/` and `*.md` are export-ignored.

## Field Notes (moved)

From 2026-11-13 to 2026-11-14 this site had Field Notes at `/notes/`: one post a day by Soochiebot, a program set to
sound like Sean, from Monitoring the Situation's record. It moved to the situation as its Newsletter, a letter a day
beside the Paper (`contract/NEWSLETTER.md` in that repo), and its one post is Newsletter No. 1 there. Here it is two
redirects in `_redirects`, so every address it had answers at https://situation.seansooch.dev/newsletter/, day for day.

## Monitoring the Situation (moved)

For two days (2026-10-08 to 2026-10-09) this site had a Monitoring page. It is now its own site,
https://situation.seansooch.dev, with its own repository (`seansooch-byte/monitoring-the-situation`). Here it is a work
in the record like any other, a `connect-src` entry in `_headers`, and six redirects in `_redirects` so every address
the old page had answers with a 301 to the new site.

## Edge behaviour

- `_redirects` sends `/sims`, `/simulators`, `/cpr`, `/codeblue`, `/alignment` and `/alignment-simulator` to the
  simulators site, a separate Pages project; the old Monitoring addresses to situation.seansooch.dev (301); every
  `/designs/<view>/...` address to the same path in the Vol. 03 archive (301); and the three briefing cards' one-day
  addresses under `/toolkit/` to `/force-multipliers/<slug>/` (301). Pages applies redirects before files and takes the
  first rule that matches, so the Monitoring rules stay above the `/designs/` ones.
- `_headers` marks every `*.pages.dev` host of this project `noindex`. Only the custom domain is indexable. Keep the file
  in every deploy; it never appears in the upload receipt.
- `_headers` also sets security headers on every path and host: HSTS (one year, no `includeSubDomains`, no `preload`),
  `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, a `Permissions-Policy`, and an **enforced**
  Content-Security-Policy (report-only until 2026-12-12; no report endpoint, so a blocked load shows only in the
  console). A new third-party script, style, font, image or fetch must be added to it or the browser blocks it;
  `'wasm-unsafe-eval'` is there for `/vehicle-bench/`. Its `connect-src` names every host the
  record pages ask: a new address needs an entry there. The policy also allows Cloudflare Web Analytics' two hosts, for
  when it is switched on; on 2026-11-09 live HTML carried no beacon (Cloudflare adds only a challenge script and a
  hidden link to each page, both from this origin, and `tools/audit.sh` removes them before it compares).
- `www.seansooch.dev` redirects to the apex by a Cloudflare Redirect Rule, not by anything in this repo.
- **An unknown path answers 404 with `404.html`** (since Vol. 04; before it, Pages answered 200 with the home page). A
  status code still proves little about a deploy: compare bytes, which is what `tools/audit.sh` does.

## Third-party requests at runtime

Google Fonts on the edition's own pages and most others (not the two Astra pages), and `hls.js` from cdn.jsdelivr.net (pinned by integrity hash) on `/music/`,
`/music/last-light/` and `/music/three-roads/`. Nothing else is loaded from another origin (the record page's requests
to each address are opaque and never read), and no page posts data anywhere.

The edition's own pages ask Google Fonts for two faces, by one address (see "The edition"); the test file fails if a page
asks Google for anything else, or if a sheet sets a weight that was not asked for. The two Astra pages ask no other host for
type and wear Vol. 04's faces:
Mona Sans and Roboto Serif, variable woff2 in `/v4/fonts/`, latin and latin-ext only, declared at the top of
`v4/site.css` and named by the first ten hex of their MD5 so `_headers` can cache them for a year. Those pages preload
the latin uprights their dress names (`DRESS` in `build.py`); `edition_test.py` fails if one of them asks Google Fonts
or a file and its name disagree. Lessons, the toolkit and the other
laptop-built pages still use Google Fonts; their sources are outside this repo.

## Other hosts

Most of the works on the home page (Step 2 CK, Detroit Sports, the simulators, the AGI tracker and the rest) are
separate Cloudflare Pages projects with their own sources. Read This, the Field Toolkit, Force Multipliers, Music and
the Lab are paths on this origin; the rest live outside this repo. Each app keeps editions of its own: the record lists
them, and a retired edition stays online at its own address.

## Clinical content

The toolkit and Read This are reference and training tools written by a medical student. Several items carry a visible
"Under review" or "flagged for clinician review" note. A change to a clinical value, threshold, dose or grading rule needs Sean's sign-off
and goes in at the source, never in the generated page. The briefing cards of Force Multipliers are about
working methods (agent workflows, reading, spaced repetition) and state no clinical values; each cites its sources at
its foot. A claim on the home page about how a work was checked is a claim like any other: it is in the record, and it
is checked against that work's own records when the edition is.

## Vehicle Bench

`/vehicle-bench/index.html` is a self-contained WebGL racing game built with Three.js. Cars and original USAF and Navy display jets share a garage, circuit spline, minimap, controls and race clock. The route query selects a world at load time. Cars compete against seven rivals. Jets fly a gate trial over the same road. Its compressed vehicle meshes, shaders, styles, sound and model attribution dialog are embedded. The engine and effects are synthesized in the browser. The radio plays the sound files its build finds in `work/radio/`: the build lists them in the page and writes them to `outputs/radio/`, which is copied here as `/vehicle-bench/radio/`, and the page streams them from that folder, its only runtime requests. Today that is eight MP3 instrumentals made with Suno on a paid plan (Neon Mile, Drift Club, Bay Bridge, Bayside Bounce, Sunbreak, Redline, Freedom Flight, Tunnel Run; about 32 MB together, each fetched only when its station plays), credited in the game's credits dialog from `work/radio/credit.txt`. In the air (a jet chosen, or Sunbreak Pass open) the radio turns to Freedom Flight and, on landing, back to the road's station; only the road's station is stored, and a radio that is off stays off. A build with no files ships no folder, makes no requests, and plays three stations synthesized from patterns in its source instead. It stores only each vehicle's design (paint, finish, decal, decal color, race number, rims, wing), the chosen vehicle, the radio station, the camera, the sound setting and difficulty and best times by event, circuit and difficulty in browser localStorage, under keys that begin `vb`. The source build lives in the Codex racing workspace (`work/main.js`, `work/airframe.js`, `work/index.html`, built by `work/build.sh`) and the built HTML is copied into this site. It is a work in the record (`vehiclebench`, Machines), so the home page and the index list it like any other; its plate is taken from this repo's own copy (`plate_url` is a path, so serve the repo at `--base` to retake it).

Road racing runs entirely in the page. `work/race.mjs` samples the selected course, builds a racing line and braking references, and advances the eight cars on a fixed simulation clock. Seven local drivers choose controls from the road and nearby traffic. The player and rivals share acceleration, steering, contact, slipstream and nitro rules. Difficulty changes driver decisions. Road position comes from distance and line crossings. The display in `work/timing.mjs` reads the running order for road races only. The garage, controls, camera, audio, personal bests and rendering stay in `work/main.js`. Flight trials keep their own scoring and timing.

The driver roster and its grid order are stable on a retry and rotate by venue. The car selected in the garage sets the performance class for the field. Driver profiles vary launch timing, braking confidence, line choice, passing strategy and use of the tank. Nearby cars supply panned engine sounds and side indicators. Interpolated crossing times determine the order, including when two cars cross in one rendered frame. The road results screen can play back the race to the first crossing. `work/replay.mjs` keeps a bounded sample of car poses and inputs in memory for the current run. The viewer interpolates those frames locally. It never advances the simulation or changes records.

The game source in `work/` uses `world.js` to sample a plan-view spline by distance. The first four route IDs keep their original lengths, titles and record keys. Caldera Coast (4, the default) and Redwood Divide (5) have open splines, a staging area and a finish runoff. Val d’Orcia (6) is a rolling circuit. North Quay (7) is a flat, rain-soaked port circuit. Their modules are `caldera.js`, `redwoods.js`, `tuscany.js` and `harbor.js`. Only the selected world is built. Its optional `backdrop` camera renders a garage panorama once. The Maps dialog decodes the small WebP previews from the bundle on demand. `node course-photos.cjs` refreshes them from the built page before a final rebuild. The route query is shared by the menu and the original course selector. Its elevation profile sets the heights of the road, terrain bed, props, vehicles, camera and air gates. The new dry roads use a textured ribbon and local sun shadows in `surface.js`. A small recycled particle pool draws dust behind moving cars on gravel. The renderer requests spatial batches for long rows of props so distant sections can be culled separately. Race progress and gate count use the same route format as the minimap and results. A sprint ends at the far end of the spline after one traversal with 12 gates in the air. A circuit ends after two laps with 24 gates in the air.

Sunbreak Pass is a separate point-to-point rescue flight reached from the garage or `#sunbreak`. The game builds its alpine scene on demand and reuses the renderer, garage jets, sound system, camera preferences and pause lifecycle. `work/pass.mjs` owns the deterministic course, controls, handoff, retry snapshots and finish rules. `work/alpine.js` renders the landscape and formation. `work/mission.js` binds those to the briefing, flight instruments and results. During flight, the main key handlers record the previous key state with each transition time. The mission applies those changes in order within a frame. In the pass, direction keys change turn rate and key release holds the heading. Only the wingmate follows the course automatically. The ceiling follows the valley floor, opening for the icefall. At the crest, the gorge, terrain checks and height limit end. Full throttle is automatic. In open sky, stick input moves the jet across the flight path. In `work/pass.mjs`, the chase uses a fixed speed and a schedule of eight arcade volleys. Their shared positions drive the warnings, clearance checks and effects in `work/pursuit.js`. A hit or a valley ceiling breach freezes scoring during a scripted loss sequence. Attempts stay in memory. Best clean times per role and difficulty use `vbSunbreak-sky-` keys. Earlier times still unlock the finish. A clean record unlocks the Sunbreak finish for jets through the existing design setting. The mission needs no additional runtime requests. The terrain mesh and wing clearance tests use the same sampled cross sections in `work/pass.mjs`. The chase and scripted flypast in `work/pursuit.js` share the flight clock, with scoring time frozen for the closing shot. The world materials live in `work/mountain.js`. The pilot camera carries a cockpit drawn by `work/cockpit.js`, with instruments reading the same flight state as the chase view. The build inlines the CC0 Rock Face 03 colour and normal maps as byte arrays decoded with `createImageBitmap`. Bridge members and marker masts share a single box list in `work/pass.mjs` for rendering and collision.

On a touch screen (a coarse pointer) the game drives differently: the car accelerates by itself, one pad steers, and NITRO, BRAKE and DRIFT sit under the right thumb; the interface keeps inside the device's safe-area insets. Rendering quality follows the measured frame rate during a race, stepping down the pixel ratio and the road mirror's refresh when it falls under 45 frames a second, and stepping back when a step does not help. The renderer takes its size from the canvas's own box, which the stylesheet pins to the screen, not from the window, whose reported size shrinks on iOS while the page is zoomed or the keyboard is up; text fields are 16px on touch screens so Safari does not zoom to them.
