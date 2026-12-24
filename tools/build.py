#!/usr/bin/env python3
"""Build the edition's pages from the record. Never shipped (tools/ is export-ignore).

    python3 tools/build.py            write every edition page
    python3 tools/build.py --lab      write only the Lab course page and sitemap.xml (what a new lesson changes)
    python3 tools/build.py --check    write nothing; say which pages are not what the builder writes; exit 1 if
                                      any is stale

Expected behaviour:
  - Reads content/record.json (works, papers, films, chapters, volumes, prose), content/two-stories.json (the paper),
    the Lab's ledger (lab/syllabus.json, lab/apps.json, each lesson's plan.json and index.html) and
    plates/manifest.json (which captures exist). Writes index.html, record/, status/, two-stories/, lab/index.html,
    404.html, sitemap.xml and the Astra view (astra/, astra/record/). Nothing else is written, no address is asked, and
    a second run changes nothing.
  - Every count a page prints is computed here. A sentence in the record asks for one with {braces}.
  - Every string from the record or the ledger is escaped. The only markup a sentence can carry is **bold**;
    a paragraph of the paper may also carry <b> and <a href>.
  - The pages hold no inline script and no inline style: behaviour is /v5/boot.js and /v5/site.js, looks are
    /v5/site.css, each asked for by a stamp of its bytes (tools/stage.sh refuses a stale one). The front page adds
    /v5/home.css, /v5/home.js and the scene, /v5/colonnade.js, and names every file the scene fetches, stamped.
  - Both tellings of a sentence (technical and plain) are in the page; <html data-voice> shows one.
  - The front page is the front and its chapters. Every work, paper and film is in one chapter; the build stops if one is
    in none or two. Every place an earlier edition's address could name still leads somewhere: to a chapter, to a work,
    or on to the record page.
  - A work with no capture has a title page in its place, and a volume with none has its name set in type.
  - The record, the plates manifest and the ledger can be changed by a pull request or by a pipeline outside
    this repo, so nothing in them is trusted to be well formed: an id that is not plain lowercase words, an
    address that is not https, a film that is not under /videos/, a unit id that is not a slug, or two things
    wanting one anchor stops the build with a sentence saying which. A lesson whose slug or date is not what
    it should be is left out, as the Lab's own generator always did.
  - Only the Lab's own pages read the Lab's ledger, so a lesson's own deploy, which rewrites only those, leaves every
    other page exactly as the builder would write it. The browser reads the ledger for the Lab's room and the search.

tools/edition_test.py holds the build to this.
"""
import os       # loaded before any script starts, so never looked up beside this file
import sys

# However this file is started, nothing left beside it is imported in place of the standard library. Python puts a
# script's own folder first on its path, and a pull request can leave an html.py in tools/. (stage.sh also runs it -I.)
if sys.path and os.path.realpath(sys.path[0]) == os.path.dirname(os.path.realpath(__file__)):      # realpath: /tmp is a link
    del sys.path[0]

import datetime  # noqa: E402
import hashlib   # noqa: E402
import math      # noqa: E402
import html      # noqa: E402
import json      # noqa: E402
import re        # noqa: E402
from collections import Counter  # noqa: E402
from pathlib import Path         # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ORIGIN = 'https://seansooch.dev'
SLUG = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*\Z')
ID = re.compile(r'^[a-z][a-z0-9]*\Z')
# An address on another host, and a path on this one. A browser reads "//host", "/\\host" and a path with a tab or a
# line break in it as another host, so a path has one leading slash, no backslash and no space or control character.
# Each pattern ends with \Z: in Python, $ also matches before a last line break.
HTTPS = re.compile(r'^https://[A-Za-z0-9.-]+(:\d+)?(/[^\\\x00-\x20]*)?\Z')
PATH = re.compile(r'^/(?![/\\])[^\\\x00-\x20]*\Z')
DAY = re.compile(r'^\d{4}(-\d{2}){0,2}\Z')
# Anchors the pages use for themselves: no work, paper or film may take one.
RESERVED = {'top', 'foot', 'name', 'work', 'writing', 'guidance', 'films', 'editions', 'record', 'index', 'about', 'course', 'review', 'more',
            'palette', 'ld', 'probes', 'status', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'appa', 'appb', 'indexsec'}
LAB_PAGES = ('lab/index.html', 'sitemap.xml')    # what a lesson's own deploy rewrites (--lab)
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
WORDS = ('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen '
         'seventeen eighteen nineteen').split()
TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split()
# Sections of this origin that are not built here. They ship from their own sources; the sitemap lists them, undated,
# because nothing here knows when they last changed.
ELSEWHERE = [
    '/ekg/', '/antibiotic-coverage/', '/calculators/', '/lab-values/cbc-cmp/', '/lab-values/', '/differentials/',
    '/tccc/', '/toolkit/', '/force-multipliers/', '/force-multipliers/graph-vs-loop/',
    '/force-multipliers/obsidian-reader/', '/force-multipliers/anki/', '/music/', '/music/last-light/',
    '/music/three-roads/',
]


# ---------------------------------------------------------------- words and numbers

def esc(s):
    return html.escape(str(s), quote=True)


def inline(s):
    """A sentence from the record as markup: escaped, with **bold** as the only thing it can ask for."""
    return re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', esc(s))


def word(n):
    if n < 20:
        return WORDS[n]
    if n < 100:
        return TENS[n // 10 - 2] + ('-' + WORDS[n % 10] if n % 10 else '')
    return f'{n:,}'


def day(iso):
    """'2026-09-22' -> '22 Sep 2026'; '2026-11' -> 'November 2026'; '2026' -> '2026'. Anything else is not a date."""
    if not isinstance(iso, str) or not DAY.match(iso) or not 1 <= int((iso + '-01')[5:7]) <= 12 or (len(iso) == 10 and not real_day(iso)):
        raise ValueError(f'{iso!r} is not a date: write 2026, 2026-11 or 2026-11-09')
    p = iso.split('-')
    if len(p) == 1:
        return p[0]
    if len(p) == 2:
        return f'{MONTHS[int(p[1]) - 1]} {p[0]}'
    return f'{int(p[2])} {MONTHS[int(p[1]) - 1][:3]} {p[0]}'


def month(iso):
    """'2026-11-09' or '2026-11' -> 'November 2026'."""
    day(iso)
    return day(iso[:7] if len(iso) > 4 else None)


def duration(minutes):
    """Whole minutes as a reader says them: 'about 9 and a half hours'."""
    if minutes < 60:
        return f'about {minutes} min'
    halves = round(minutes / 30) / 2
    if halves == 1:
        return 'about an hour'
    return f"about {int(halves)}{' and a half' if halves % 1 else ''} hours"


def fill(site, s):
    """Fill the {braces} in a sentence from the record. An unknown brace stops the build; it is never printed."""
    n = site['n']

    def one(m):
        key = m.group(1)
        if key not in n:
            raise ValueError(f'the record asks for {{{key}}}, which the build does not compute')
        return str(n[key])
    return re.sub(r'\{([A-Za-z_]+)\}', one, s)


def said(site, item, cls='say', tag='p'):
    """Both tellings of one sentence. /v5/site.css shows the one <html data-voice> asks for."""
    return (f'<{tag} class="{cls}"><span class="t">{inline(fill(site, item["tech"]))}</span>'
            f'<span class="p">{inline(fill(site, item["plain"]))}</span></{tag}>')


def breakable(name):
    """A name written as one word (AdmissionsAcademy) may break where its capitals meet."""
    return re.sub(r'(?<=[a-z])(?=[A-Z][a-z])', '<wbr>', esc(name))


def has_kept(w):
    """A work with an earlier edition that is still online at its own address."""
    return any(e.get('url') for e in w['editions'][:-1])


def roman(n):
    """5 -> 'V'."""
    out = ''
    for value, letters in ((1000, 'M'), (900, 'CM'), (500, 'D'), (400, 'CD'), (100, 'C'), (90, 'XC'), (50, 'L'), (40, 'XL'), (10, 'X'), (9, 'IX'), (5, 'V'), (4, 'IV'), (1, 'I')):
        while n >= value:
            out, n = out + letters, n - value
    return out


def told(site, key):
    """A sentence of the record that has one telling."""
    return inline(fill(site, site['record']['text'][key]))


def plate_note(w, before):
    """What has to be said wherever a work's plate is shown (that its patients are made up, say). tools/plates.mjs
    also draws it into the capture, so the picture carries it when it travels without its caption."""
    return before + w['plate_note'] if w.get('plate_note') else ''


def edition_label(e):
    return f"Edition {e['n']}" + (f", {e['name']}" if e.get('name') else '')


def stamp(root, asset):
    return hashlib.md5((root / asset.lstrip('/')).read_bytes()).hexdigest()[:10]


def webp_size(path):
    """(width, height) of a WebP file, read from its header: lossy, lossless or extended."""
    d = path.read_bytes()[:40]
    if d[12:16] == b'VP8 ':
        return int.from_bytes(d[26:28], 'little') & 0x3fff, int.from_bytes(d[28:30], 'little') & 0x3fff
    if d[12:16] == b'VP8L':
        bits = int.from_bytes(d[21:25], 'little')
        return (bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1
    if d[12:16] == b'VP8X':
        return int.from_bytes(d[24:27], 'little') + 1, int.from_bytes(d[27:30], 'little') + 1
    raise ValueError(f'{path.name} is not a WebP file the pages can size')


# ---------------------------------------------------------------- reading

def real_day(d):
    """'2026-11-09' and nothing looser: a day that exists."""
    try:
        return bool(re.match(r'^\d{4}-\d{2}-\d{2}\Z', d)) and bool(datetime.date.fromisoformat(d))
    except (TypeError, ValueError):
        return False


def vol_key(v):
    """'Vol. 04' -> 'vol4': a volume's anchor and the name of its plate."""
    return 'vol' + str(int(re.search(r'\d+', v['vol']).group()))


def validate(record, essay, plates):
    """Stop the build on a record that could not be set safely. Every string is escaped where it is printed;
    this is about the strings that become ids, addresses and file names."""
    def need(cond, what):
        if not cond:
            raise ValueError(f'the record cannot be built: {what}')

    def dated(d):
        try:
            return bool(day(d))
        except ValueError:
            return False

    ed, site = record['edition'], record['site']
    need(real_day(ed.get('issued')) and real_day(ed.get('counted')), 'the edition needs the day it was issued and the day it was counted, as 2026-11-09')
    need(isinstance(site.get('first_deploy'), str) and re.match(r'^\d{4}-\d{2}\Z', site['first_deploy']) and dated(site['first_deploy']), 'the site needs the month of its first deploy, as 2026-04')
    st = record.get('status') or {}
    need(HTTPS.match(str(st.get('api', ''))) and isinstance(st.get('days'), int) and 0 < st['days'] <= 90,
         'the record needs status.api, the https address of the status Worker, and status.days, a whole number of days up to 90')
    worlds = set()
    for w in record['worlds']:
        need(ID.match(str(w.get('id', ''))) and SLUG.match(str(w.get('slug', ''))), f"world {w.get('id')!r} needs a plain id and slug")
        worlds.add(w['id'])
    anchors = set(RESERVED)

    def claim(anchor, who):
        need(anchor not in anchors, f'{who} wants the anchor #{anchor}, which is taken')
        anchors.add(anchor)

    for w in record['works']:
        wid = str(w.get('id', ''))
        need(ID.match(wid), f'work id {wid!r} is not plain lowercase letters and digits')
        claim(wid, f'work {wid}')
        need(w.get('world') in worlds and set(w.get('also', [])) <= worlds - {w.get('world')}, f'{wid}: unknown world')
        need(w.get('tier') in ('major', 'minor'), f'{wid}: tier is major or minor')
        need(HTTPS.match(str(w.get('url', ''))), f'{wid}: its address must be https')
        need(w.get('plate_url') is None or HTTPS.match(str(w['plate_url'])) or PATH.match(str(w['plate_url'])), f'{wid}: its plate is taken from an https address or a path on this site')
        need(w.get('plate_scroll') is None or re.match(r'^#[a-z0-9-]+\Z', str(w['plate_scroll'])), f'{wid}: plate_scroll is the #id of something on the page')
        need(w.get('stats') == 'ledger' or isinstance(w.get('stats'), list) and all(isinstance(x, list) and len(x) == 2 for x in w['stats']), f'{wid}: a stat is a figure and a label')
        eds = w.get('editions', [])
        need(all(type(e.get('n')) is int for e in eds), f'{wid}: an edition needs a number')
        need(all(e.get('date') is None or dated(e['date']) for e in eds), f'{wid}: an edition is dated 2026, 2026-11 or 2026-11-09')
        need(not eds or eds[-1].get('current') is True, f'{wid}: editions are listed oldest first, the current one last')
        need(all(e.get('url') is None or HTTPS.match(str(e['url'])) for e in eds[:-1]), f'{wid}: a kept edition needs an https address, or null if it was not kept')
    for p in record['papers']:
        need(SLUG.match(str(p.get('id', ''))), f"paper id {p.get('id')!r} is not a slug")
        claim(p['id'], f"paper {p['id']}")
        need(all(HTTPS.match(str(link.get('href', ''))) or PATH.match(str(link.get('href', ''))) for link in p['links']), f"{p['id']}: a link is https or a path on this site")
    g = record['guidance']
    need(re.match(r'^https://www\.ama-assn\.org/', str(g.get('href', ''))), 'the guidance links to its source at the issuer')
    need(real_day(g.get('published')), 'the guidance needs the day the issuer published it, as 2026-11-12')
    need(isinstance(g.get('note'), str) and g['note'].strip(), 'the guidance needs its note on tracking what the issuer publishes next')
    for e in g.get('timeline', []):
        need(real_day(e.get('published')) and real_day(e.get('checked')), 'a timeline entry needs the day it was published and the day the site was checked against it')
        need(all(isinstance(c, list) and len(c) == 3 and type(c[2]) is bool for c in e.get('checks', [])), 'a timeline check is an area, the check, and true or false')
    need(re.match(r'^/figures/[a-z0-9-]+\.webp\Z', str(g['figure'].get('src', ''))) and type(g['figure'].get('w')) is int and type(g['figure'].get('h')) is int,
         'the guidance figure is a sized webp under /figures/')
    need(all(isinstance(pt, list) and len(pt) == 3 for pt in g['points']), 'a guidance point is a heading, the question and the answer')
    need(all(isinstance(g.get(k), str) and g[k].strip() for k in ('title', 'label', 'name', 'issuer', 'reviewed', 'rights', 'link')), 'the guidance needs its title, label, name, issuer, link, rights line and the line that it has not reviewed this site')
    for f in record['films']:
        need(SLUG.match(str(f.get('id', ''))), f"film id {f.get('id')!r} is not a slug")
        claim(f['id'], f"film {f['id']}")
        need(re.match(r'^/videos/[A-Za-z0-9._-]+\.mp4\Z', str(f.get('src', ''))), f"{f['id']}: a film is an mp4 under /videos/")
        need(re.match(r'^/videos/[A-Za-z0-9._-]+\.jpg\Z', str(f.get('poster', ''))), f"{f['id']}: a film needs a jpg poster under /videos/")
    for v in record['volumes']:
        need(re.search(r'\d+', str(v.get('vol', ''))), 'a volume needs its number')
        if v['status'] != 'awaiting':
            claim(vol_key(v), v['vol'])
        need(HTTPS.match(str(v['href'])) if v.get('href') or v['status'] == 'retired' else True, f"{v['vol']}: a retired volume needs the https address of its archive")
        need(HTTPS.match(str(v.get('was_href', ''))) if v.get('was') or 'was_href' in v else True, f"{v['vol']}: a volume that was something else needs the https address where that is kept")
        for view in v.get('views', []):
            need(re.match(r'^[A-Z]\Z', str(view.get('siglum', ''))) and re.match(r'^([a-z]+/)*\Z', str(view.get('path', 'x'))), f"{v['vol']}: a view needs a one-letter siglum and a plain path")
            claim(f"{vol_key(v)}-{view['siglum'].lower()}", f"view {view['siglum']}")
    # The front page: every work, paper and film in one room of one chapter, and nothing in two.
    chs, shown = record.get('chapters') or [], Counter()
    need(chs and all(re.match(r'^[IVX]+\Z', str(c.get('id', ''))) and str(c.get('name', '')).strip() and c.get('rooms') for c in chs), 'a chapter needs a Roman numeral, a name and rooms')
    need([c['id'] for c in chs] == ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][:len(chs)], 'the chapters are numbered in order from I')
    all_items = {x['id'] for k in ('works', 'papers', 'films') for x in record[k]}
    for c in chs:
        for room in c['rooms']:
            if room.get('of'):
                need(room['of'] in all_items, f"chapter {c['id']}: there is no work, paper or film called {room['of']!r}")
                shown[room['of']] += 1
                need(type(room.get('figures', 3)) is int and 0 <= room.get('figures', 3) <= 3, f"{room['of']}: a room shows up to three figures")
            else:
                need(ID.match(str(room.get('id', ''))) and HTTPS.match(str(room.get('url', ''))) and all(isinstance(room.get(k), str) and room[k].strip() for k in ('name', 'do', 'line')),
                     f"chapter {c['id']}: a room of its own needs a plain id, a name, what a reader does there, a sentence and an https address")
                need(room.get('part') in {w['id'] for w in record['works']}, f"{room['id']}: a room of its own names the work it is part of")
                claim(room['id'], f"room {room['id']}")
    need(all(shown[x] == 1 for x in all_items), 'every work, paper and film has one room: ' + ', '.join(sorted(x for x in all_items if shown[x] != 1)) + ' does not')
    theme = record['theme']
    need(ID.match(str(theme.get('id', ''))) and all(isinstance(theme.get(k), str) and theme[k].strip() for k in ('label', 'hint', 'note', 'notice')), 'the theme needs a plain id, a label, a hint, a note and the imagery notice')
    for photo in theme['photos']:
        need(ID.match(str(photo.get('id', ''))), f"theme photograph id {photo.get('id')!r} is not plain lowercase letters and digits")
        need(HTTPS.match(str(photo.get('source', ''))), f"{photo['id']}: a photograph names the https address it came from")
        need(dated(photo.get('taken')), f"{photo['id']}: a photograph is dated 2026-11-09")
    for name, p in plates.items():
        need(SLUG.match(name) and type(p.get('w')) is int and type(p.get('h')) is int, f'plates/manifest.json: {name!r} needs a plain name and whole-number sizes')
        need(real_day(p.get('taken')), f'plates/manifest.json: {name!r} needs the day it was taken')
    for part in essay['parts']:
        need(SLUG.match(str(part.get('id', ''))), f"the paper: part id {part.get('id')!r} is not a slug")
        need('rows' in part or re.match(r'^[A-Z]+\Z', str(part.get('mark', ''))), f"the paper: {part['id']} needs a mark of capital letters")


def read_lab(root):
    """The Lab's ledger and what each lesson's own files say. The ledger is written by a pipeline outside
    this repo, so nothing in it is trusted: a slug must be plain words, a date a real day."""
    lab = root / 'lab'
    apps = [a for a in json.loads((lab / 'apps.json').read_text(encoding='utf-8'))
            if isinstance(a, dict) and SLUG.match(str(a.get('slug', ''))) and real_day(a.get('date'))
            and isinstance(a.get('title'), str) and a['title'].strip() and (lab / a['slug'] / 'index.html').is_file()]
    syl = json.loads((lab / 'syllabus.json').read_text(encoding='utf-8'))
    mods = [m for m in syl.get('modules', []) if isinstance(m, dict) and SLUG.match(str(m.get('slug', '')))]
    units = syl.get('units', [])
    for u in units:
        if not SLUG.match(str(u.get('id', ''))) or u['id'] in RESERVED:
            raise ValueError(f"lab/syllabus.json: unit id {u.get('id')!r} is not a slug the course page can use as an address")
        u['title'] = u['title'] if isinstance(u.get('title'), str) and u['title'].strip() else u['id']
    for item in apps + mods:
        item['description'] = item['description'] if isinstance(item.get('description'), str) else ''
        item['title'] = item['title'] if isinstance(item.get('title'), str) and item['title'].strip() else item['slug']
    by = {a['slug']: a for a in apps}
    known = {m['slug'] for m in mods}
    # A lesson the syllabus has not placed yet is numbered after the ones it has, oldest first.
    extra = sorted((a for a in apps if a['slug'] not in known), key=lambda a: (a['date'], a['slug']))
    number = {m['slug']: i + 1 for i, m in enumerate(mods + extra)}
    facts = {}
    for a in apps:
        page = (lab / a['slug'] / 'index.html').read_text(encoding='utf-8')
        kinds = [(k, int(n)) for n, k in re.findall(r'<article data-step="(\d+)"[^>]*data-kind="([^"]+)"', page)]
        plan_file = lab / a['slug'] / 'plan.json'
        plan = json.loads(plan_file.read_text(encoding='utf-8')) if plan_file.is_file() else {}
        if not isinstance(plan, dict):
            plan = {}
        # A plan is written by whoever built the lesson: its minutes are a whole number or they are not used, and a
        # list that is not a list is an empty one.
        plan['minutes'] = plan['minutes'] if type(plan.get('minutes')) is int and 0 < plan['minutes'] < 600 else 0
        for key, kind in (('quiz', list), ('checks', dict), ('objectives', list), ('prerequisites', list)):
            plan[key] = plan[key] if isinstance(plan.get(key), kind) else kind()
        plan['objectives'] = [o for o in plan['objectives'] if isinstance(o, str)]
        plan['prerequisites'] = [p for p in plan['prerequisites'] if isinstance(p, str)]
        facts[a['slug']] = {'plan': plan, 'steps': len(kinds), 'step_of': dict(kinds)}
    groups = [{'unit': u, 'mods': [m for m in mods if m.get('unit') == u['id']]} for u in units]
    groups = [g for g in groups if g['mods']] or [{'unit': {'id': 'course', 'title': 'Core medicine', 'summary': ''}, 'mods': mods}]
    # The places on the course page's figure (tools/lab-atlas.mjs writes them), and the pictures each lesson has.
    atlas = json.loads((lab / 'kit' / 'atlas' / 'body.json').read_text(encoding='utf-8'))
    for item in mods + extra:
        item['plates'] = [n for n in ('plate-s.webp', 'plate.webp') if (lab / item['slug'] / n).is_file()]
    minutes = sum(f['plan']['minutes'] for f in facts.values())
    n_quiz = sum(len(f['plan']['quiz']) for f in facts.values())
    n_checks = sum(len(f['plan']['checks']) for f in facts.values())
    dates = sorted(a['date'] for a in apps)
    out = {
        'apps': apps, 'mods': mods, 'units': [g['unit'] for g in groups], 'groups': groups, 'extra': extra, 'by': by,
        'number': number, 'facts': facts, 'atlas': atlas, 'n_lessons': len(apps), 'n_units': len(groups), 'minutes': minutes,
        'n_quiz': n_quiz, 'n_checks': n_checks, 'first': dates[0] if dates else None, 'latest': dates[-1] if dates else None,
    }
    return out


def load(root=ROOT):
    record = json.loads((root / 'content' / 'record.json').read_text(encoding='utf-8'))
    essay = json.loads((root / 'content' / 'two-stories.json').read_text(encoding='utf-8'))
    manifest = root / 'plates' / 'manifest.json'
    plates = json.loads(manifest.read_text(encoding='utf-8')) if manifest.is_file() else {}
    validate(record, essay, plates)
    lab = read_lab(root)
    c = record['counts']
    first = record['site']['first_deploy'].split('-')
    counted = record['edition']['counted'].split('-')
    months = (int(counted[0]) - int(first[0])) * 12 + int(counted[1]) - int(first[1])
    kept = sum(1 for w in record['works'] if has_kept(w))
    views = next((len(v['views']) for v in record['volumes'] if v.get('views')), 0)
    n = {
        # One count of the work: every work, once. Every brace here is asked for by a sentence of the record.
        # No brace for lessons, hours or units: they move with every lesson shipped, and only the Lab's pages are rebuilt then.
        'works': word(len(record['works'])), 'Works': word(len(record['works'])).capitalize(),
        'addresses': len(record['works']), 'lines': f"{c['lines']:,}", 'files': f"{c['files']:,}", 'test_lines': f"{c['test_lines']:,}",
        'previous_lines': f"{c['previous']['lines']:,}", 'previous_files': f"{c['previous']['files']:,}",
        'months': word(months),
        'banks': word(c['banks']), 'subjects': word(c['subjects']),
        'kept': word(kept),
        'first': month(record['site']['first_deploy']), 'now': month(record['edition']['counted']),
        'designer': record['edition']['by'], 'issued': month(record['edition']['issued']), 'name': record['site']['name'],
        'chapters': word(len(record['chapters'])),
        'views_more': word(max(views - 1, 0)),
    }
    return {'root': root, 'record': record, 'essay': essay, 'lab': lab, 'plates': plates, 'n': n, 'months': months}


# ---------------------------------------------------------------- shared parts

# What a page is dressed in: its sheets, its scripts, and its faces, from this origin ('fonts') or from Google Fonts
# ('web', one address: two families, in the weights the sheets set). The edition's own pages wear 'v5'. The Astra view (/astra/, Eclipse) was drawn on Vol. 04's
# sheet and scripts and still wears them: they are its files now, and nothing of this edition asks for them.
DRESS = {
    # It is ivory by day and by night until the reader picks another ground, so both of the browser's bars are told the
    # one colour.
    'v5': {'sheets': ['/v5/site.css'], 'boot': '/v5/boot.js', 'script': '/v5/site.js', 'fonts': None, 'faces': (),
           'web': 'https://fonts.googleapis.com/css2?family=Noto+Serif+Display:wght@500&family=Wix+Madefor+Text:wght@400..600&display=swap',
           'light': '#f6efe3', 'dark': '#f6efe3'},
    'v4': {'sheets': ['/v4/site.css', '/astra/notebook.css'], 'boot': '/v4/boot.js', 'script': '/v4/site.js', 'fonts': 'v4/fonts',
           'faces': ('mona-sans-latin', 'roboto-serif-latin'), 'light': '#d1d1ce', 'dark': '#1b1b1a'},
}


def head(site, title, description, path, kind='website', more='', data='', dress='v5'):
    """The head every edition page shares. A page with no address of its own (the not-found page) passes path=None;
    a page with a sheet or script of its own passes them as `more`, and what boot.js must know before the first paint
    as `data`, the attributes of <html>."""
    root, wear = site['root'], DRESS[dress]
    where = (f'\n<link rel="canonical" href="{ORIGIN}{path}">', f'\n<meta property="og:url" content="{ORIGIN}{path}">') if path else ('', '')
    card = site['plates'].get('card')
    share = (f'\n<meta property="og:image" content="{ORIGIN}/plates/card.jpg?v={stamp(root, "/plates/card.jpg")}">\n<meta property="og:image:width" content="{card["w"]}">\n'
             f'<meta property="og:image:height" content="{card["h"]}">\n<meta name="twitter:card" content="summary_large_image">') if card else ''
    sheets = '\n'.join(f'<link rel="stylesheet" href="{s}?v={stamp(root, s)}">' for s in wear['sheets'])
    return f'''<!doctype html>
<html lang="en" data-voice="tech"{data}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">{where[0]}
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}">
<meta property="og:type" content="{kind}">{where[1]}{share}
<meta name="theme-color" content="{wear['light']}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="{wear['dark']}" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
{sheets}
{ask_fonts(root, wear)}<script src="{wear['boot']}?v={stamp(root, wear['boot'])}"></script>
<script src="{wear['script']}?v={stamp(root, wear['script'])}" defer></script>{more}'''


def ask_fonts(root, wear):
    """The links for a dress's faces. The ones held here are preloaded: each file is named <face>.<hash>.woff2, exactly
    one per face. The ones from Google Fonts are one sheet, after a preconnect to the host of the sheet and of the files. A
    page does not wait for another host: the sheet is written as one for print, which holds nothing up, and boot.js puts
    it to use when it has come."""
    links = [f'<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
             f'<link rel="stylesheet" href="{esc(wear["web"])}" media="print" data-faces fetchpriority="high">\n'
             f'<noscript><link rel="stylesheet" href="{esc(wear["web"])}"></noscript>'] if wear.get('web') else []
    for face in wear['faces']:
        found = sorted((root / wear['fonts']).glob(f'{face}.*.woff2'))
        if len(found) != 1:
            raise SystemExit(f'{wear["fonts"]}/ should hold exactly one {face}.*.woff2, not {len(found)}')
        links.append(f'<link rel="preload" href="/{wear["fonts"]}/{found[0].name}" as="font" type="font/woff2" crossorigin>')
    return ''.join(link + '\n' for link in links)


def bar(site, home='/'):
    """The head of every page but the front page: the name, and the way back to it."""
    return f'<header class="bar"><a href="{home}">{esc(site["record"]["site"]["name"])}</a><a href="{home}">↑ &nbsp; Front page</a></header>'


def foot(site, dated=False, lead=''):
    """The foot of every page: where the rest is, how the page looks, and who made it. The theme's photographs hang above
    it, on the page only while the theme is posted. The front page leads it with a line of its own."""
    r = site['record']
    ed, theme = r['edition'], r['theme']
    taken = sorted(p['taken'] for p in site['plates'].values())
    plates = f' Pictures taken {day(taken[0])}.' if taken and taken[0] == taken[-1] else f' Pictures taken {day(taken[0])} to {day(taken[-1])}.' if taken else ''
    when = f' Counts recounted {day(ed["counted"])}.{plates}' if dated else ''
    looks = ' '.join(f'<button class="link" type="button" data-theme-set="{k}" aria-pressed="{"true" if k == "light" else "false"}">{esc(v)}</button>'
                     for k, v in (('light', 'Ivory'), ('dark', 'Night'), (theme['id'], theme['label'])))
    return f'''{posted(site)}
<footer class="foot wrap">{lead}
  <nav aria-label="About this site"><button class="link js-only" type="button" data-palette-open aria-haspopup="dialog">Search</button> <a href="/status/">Is everything up?</a> <a href="/record/">How this site is made</a> <a href="/record/#editions">Older versions</a> <a href="/astra/" data-edition="astra">Astra view</a></nav>
  <p class="js-only" role="group" aria-label="Appearance">{looks} <button class="link" type="button" data-voice-toggle aria-pressed="false">Plain language</button></p>
  <p class="soft">{told(site, 'colophon')} {esc(ed['vol'])}, {esc(ed['name'])}.{when} © 2026 {esc(r['site']['name'])}.</p>
  <p class="soft when-posted">{esc(theme['note'])} {esc(theme['notice'])}</p>
</footer>'''


def bar_v4(site):
    """Vol. 04's bar, on the Astra view's record page."""
    ed, theme = site['record']['edition'], site['record']['theme']
    links = [('work', '/#work', 'Work'), ('lab', '/lab/', 'The Lab'), ('writing', '/#writing', 'Writing'),
             ('films', '/#films', 'Films'), ('record', '/record/', 'Record')]
    nav = ''.join(f'<a href="{h}"{" aria-current=" + chr(34) + "page" + chr(34) if key == 'record' else ""}>{esc(label)}</a>' for key, h, label in links)
    return f'''<header class="topbar">
  <div class="wrap topbar-in">
    <a class="mark" href="/" aria-label="{esc(site['record']['site']['name'])}, home">{esc(site['record']['site']['name'])} <span class="mark-vol">{esc(ed['vol'])}</span></a>
    <nav class="topbar-nav" aria-label="Sections">{nav}</nav>
    <div class="topbar-ctl js-only">
      <button class="btn" type="button" data-voice-toggle aria-pressed="false">Plain language</button>
      <button class="btn" type="button" data-theme-flip="{theme['id']}" aria-pressed="false" title="{esc(theme['hint'])}">{esc(theme['label'])}</button>
      <button class="btn" type="button" data-palette-open aria-haspopup="dialog">Index<kbd aria-hidden="true">/</kbd></button>
    </div>
  </div>
</header>
{posted(site, 'v4')}'''


def colophon_v4(site, by):
    """Vol. 04's foot, on the Astra view's record page. It says who drew that view."""
    r = site['record']
    ed = r['edition']
    taken = sorted(p['taken'] for p in site['plates'].values())
    plates = f' Plates captured {day(taken[0])}.' if taken and taken[0] == taken[-1] else f' Plates captured {day(taken[0])} to {day(taken[-1])}.' if taken else ''
    when = f'\n      <p class="lbl">Counts recounted {day(ed["counted"])}.{plates} Round trips measured in your browser, now.</p>'
    return f'''<footer class="colophon">
  <div class="wrap pair">
    <div>
      <p class="colophon-name">{esc(ed['vol'])}, {esc(ed['name'])}</p>
      <p class="say-s">{esc(by)}</p>
      <p class="say-s when-posted">{esc(r['theme']['note'])}</p>
      <p class="lbl when-posted">{esc(r['theme']['notice'])}</p>
    </div>
    <div class="colophon-facts">
      {when}
      <p class="lbl js-only" role="group" aria-label="Appearance">Appearance: <button class="link" type="button" data-theme-set="auto" aria-pressed="true">as your device</button> <button class="link" type="button" data-theme-set="light" aria-pressed="false">light</button> <button class="link" type="button" data-theme-set="dark" aria-pressed="false">dark</button> <button class="link" type="button" data-theme-set="{r['theme']['id']}" aria-pressed="false">{esc(r['theme']['label'])}</button></p>
      <p class="lbl">© 2026 {esc(r['site']['name'])} · <a href="/record/#editions">Earlier volumes are kept</a> · <a href="#top">Top</a></p>
      <nav class="edition-choice" aria-label="Design view"><a href="/astra/" data-edition="astra">Astra view ↗</a><a href="?view=opus" data-edition="opus">Opus view ↗</a></nav>
    </div>
  </div>
</footer>'''


def posted(site, dress='v5'):
    """What the theme adds: its photographs, side by side, above the foot (on the Astra view, under its bar). The sheet
    shows it only while the theme is posted, and the images are lazy, so a reader who never posts it downloads nothing. Vol. 04's sheet, which the Astra
    view wears, frames each aircraft by its name."""
    root, figs = site['root'], []
    for p in site['record']['theme']['photos']:
        full, small = f"/v4/{site['record']['theme']['id']}/{p['id']}.webp", f"/v4/{site['record']['theme']['id']}/{p['id']}-800.webp"
        w, h = webp_size(root / full.lstrip('/'))
        figs.append(f'''<figure class="jet{f" jet-{p['id']}" if dress == 'v4' else ''}">
    <img src="{small}?v={stamp(root, small)}" srcset="{small}?v={stamp(root, small)} 800w, {full}?v={stamp(root, full)} {w}w" sizes="(max-width: 860px) 100vw, 50vw" width="{w}" height="{h}" alt="{esc(p['alt'])}" loading="lazy" decoding="async">
    <figcaption><b class="craft">{esc(p['craft'])}</b><span class="lbl">{esc(p['name'])} · {esc(p['where'])}, {day(p['taken'])} · <a href="{esc(p['source'])}" target="_blank" rel="noopener">{esc(p['credit'])}</a></span></figcaption>
  </figure>''')
    return f'''<div class="posted" role="group" aria-label="{esc(site['record']['theme']['hint'])}">
  {''.join(figs)}
</div>'''


def palette(entries):
    """The index as a dialog, opened with "/". Its entries are data; /v5/site.js draws and filters them, and adds the
    lessons from the Lab's ledger when the index is first opened."""
    data = json.dumps(entries, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return f'''<dialog class="palette" id="palette" aria-label="Index">
  <form method="dialog" class="palette-in">
    <label class="lbl" for="palette-q">Index: every work, lesson, paper, film and edition</label>
    <input id="palette-q" type="search" autocomplete="off" spellcheck="false" placeholder="Type to search">
    <ol class="palette-list" id="palette-list" role="listbox" aria-label="Matches"></ol>
    <p class="lbl palette-keys">↑ ↓ move · ↵ open · esc close</p>
  </form>
</dialog>
<script type="application/json" id="index-data">{data}</script>'''


def plate_img(site, name, alt, sizes):
    """A capture as a matted plate, or None when it has not been taken."""
    p = site['plates'].get(name)
    if not p:
        return None
    # A plate is retaken under the same name and the host keeps an image four hours, so each is asked for by a
    # stamp of its bytes, as the sheets and scripts are: a retaken plate reaches a returning reader at once.
    root = site['root']
    small = f'/plates/{name}-720.webp?v={stamp(root, f"/plates/{name}-720.webp")}'
    full = f'/plates/{name}.webp?v={stamp(root, f"/plates/{name}.webp")}'
    return (f'<img src="{small}" srcset="{small} 720w, {full} {p["w"]}w" sizes="{sizes}" width="{p["w"]}" height="{p["h"]}" '
            f'alt="{esc(alt)}" decoding="async" loading="lazy">')


QUARTER = '(max-width: 800px) 45vw, 23vw'


# ---------------------------------------------------------------- the front page: the front, and its chapters

SHOT = '(max-width: 700px) 92vw, 420px'
# Names of places on the front page that earlier editions used, and where each leads now. Lesson pages and old links ask
# for them. The worlds are the record's own grouping (the Astra view is still set by them); a chapter takes theirs over.
WORK_ALIASES = ('work', 'ch3', 'ch5')
CHAPTER_ALIASES = {'I': ('world-medicine',), 'II': ('world-military',), 'III': ('world-machines',), 'IV': ('world-sports',),
                   'V': ('world-humanities', 'world-music'), 'VI': ('writing', 'ch4'), 'VII': ('films', 'appb')}
OUT = '<svg class="way" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 12.5 12 4M5 4h7v7"/></svg>'
PLAY = '<svg class="way is-play" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5 13 8l-9 5.5z"/></svg>'
BACK = '<svg class="way" viewBox="0 0 16 16" aria-hidden="true"><path d="M14 8H2.5M7 3.5 2.5 8 7 12.5"/></svg>'
# The two letters the numerals are made of, as they stand in the scene (/v5/colonnade.js), on a cap height of 1000: how
# wide each is, where its outline starts and the outline.
LETTERS = {'I': (212, 0, 'h212v-30c-23-6-44-34-47-80c-3.5-250-3.5-530 0-780c3-46 24-74 47-80v-30h-212v30c23 6 44 34 47 80c3.5 250 3.5 530 0 780c-3 46-24 74-47 80z'),
           'V': (585.1, 260.8, 'h45.8l188.7-892c12.9-60.8 32.6-78 89.8-78v-30h-181.9v30c45.6 0 54.9 17.2 42 78l-133.3 630.5l-126.7-630.5c-12.2-60.8-3-78 41.8-78v-30h-227v30c51.4 0 69.4 17.2 81.6 78z')}
LETTER_GAP = 0


def outside(href):
    """What a link needs to open another site, or a file, beside this one."""
    return '' if href.startswith(('/', '#')) else ' target="_blank" rel="noopener"'


def numeral(s):
    """A Roman numeral as a drawing: (its width, its outline) on a cap height of 1000."""
    x, d = 0, ''
    for c in s:
        if c not in LETTERS:
            raise ValueError(f'the numeral {s} needs the letter {c}, which nobody has drawn')
        wide, start, outline = LETTERS[c]
        d += f'M{x + start:g} 1000{outline}'
        x += wide + LETTER_GAP
    return round(x - LETTER_GAP), d


def works_of(site, chapter):
    """A chapter's works in order: what each is called, what a reader does there, and the thing in the record it is. A
    work's figures are the record's; a chapter may ask for fewer, where the later ones mean something only to a builder."""
    r = site['record']
    held = {x['id']: (kind, x) for kind in ('works', 'papers', 'films') for x in r[kind]}
    for room in chapter['rooms']:
        kind, item = held[room['of']] if room.get('of') else ('part', room)
        yield {'id': item['id'], 'kind': kind, 'item': item, 'name': item['name'], 'do': room.get('do') or item['length'],
               'line': room.get('line') or item['plain'], 'figures': room.get('figures', 3)}


def sheet(name, foot):
    """A title page, for what has no picture of its own: a paper, or a work that is not captured."""
    return f'<span class="sheet"><span>{breakable(name)}</span><small>{esc(foot)}</small></span>'


def lineage(w):
    """What edition a work is on, and a link to each earlier one that is kept."""
    eds = w['editions']
    if not eds:
        return ''
    cur = eds[-1]
    bits = [esc(edition_label(cur))] + ([f'by {esc(cur["by"])}'] if cur.get('by') else []) + ([day(cur['date'])] if cur.get('date') else [])
    line = f'<span>{", ".join(bits)}.</span>'
    kept = [e for e in eds[:-1] if e.get('url')]
    if kept:
        line += ' <span>Kept: ' + ', '.join(f'<a href="{esc(e["url"])}" target="_blank" rel="noopener">{esc(edition_label(e))}</a>' for e in reversed(kept)) + '.</span>'
    if w.get('editions_note'):
        line += f' <span>{esc(w["editions_note"])}</span>'
    return f'<p class="soft">{line}</p>'


def before(site, w):
    """The pictures of a work's kept editions, newest first. Lazy, and inside a summary that opens when it is asked, so
    nobody downloads one they did not want."""
    figs = []
    for e in reversed(w['editions'][:-1]):
        img = plate_img(site, f'{w["id"]}-e{e["n"]}', f'{w["name"]}, {edition_label(e)}, as it is kept{plate_note(w, ". ")}', QUARTER) if e.get('url') else None
        if img:
            facts = ', '.join([esc(edition_label(e))] + ([day(e['date'])] if e.get('date') else []))
            figs.append(f'<figure data-ed="{e["n"]}"><a href="{esc(e["url"])}" target="_blank" rel="noopener">{img}</a><figcaption class="soft">{facts}{esc(plate_note(w, ". "))}</figcaption></figure>')
    return f'<div class="before">{"".join(figs)}</div>' if figs else ''


def show(site, work):
    """One work: its picture, its name (which is its address here), what a reader does there, one sentence, the way in,
    and the rest about it. The scene draws the picture on its panels, so with it the page keeps this one back; the sheet
    shows the rest for the work a reader chose."""
    x, kind, wid = work['item'], work['kind'], work['id']
    called, note, figures, more = breakable(work['name']), '', '', ''
    if kind == 'films':
        press = f'href="{esc(x["src"])}" data-film="{esc(x["src"])}" data-title="{esc(x["title"])}" data-poster="{esc(x["poster"])}"'      # a link to the file; site.js opens it in the page
        picture = f'<a class="shot" {press} aria-label="Play {esc(x["name"])}, {esc(x["length"])}"><img src="{esc(x["poster"])}" width="1280" height="720" alt="" loading="lazy" decoding="async"></a>'
        way = f'<a class="open" {press}><span>Watch<span class="visually-hidden"> {called}</span></span>{PLAY}</a>'
        more = said(site, x) + f'<p class="soft">Made with: {esc(x["made_with"])}.</p>'
    else:
        if kind == 'papers':
            go, label = x['links'][0]['href'], x['links'][0]['label']
            drawn = sheet(x['name'], f"{site['record']['site']['name']}, {x['when']}")
            note = '<p class="also">' + ' '.join(f'<a href="{esc(k["href"])}"{outside(k["href"])}>{esc(k["label"])}</a>' for k in x['links'][1:]) + '</p>' if x['links'][1:] else ''
            more = said(site, x) + '<ol class="points">' + ''.join(f'<li><b>{esc(a)}</b> <span>{esc(b)}</span></li>' for a, b in x['points']) + '</ol>'
        else:
            go, label = x['url'], x.get('go') or 'Open'
            taken = site['plates'].get(wid, {}).get('taken')
            drawn = plate_img(site, wid, (f'{x["name"]}, as it looked on {day(taken)}' if taken else x['name']) + plate_note(x, '. '), SHOT)
            drawn = drawn or sheet(x['name'], f"{site['record']['site']['name']}, {x['when']}" if x.get('when') else x.get('sub') or '')
        if kind == 'works':
            rows = [] if x['stats'] == 'ledger' else x['stats'][:work['figures']]
            # The Lab's lessons ship without this page being rebuilt, so their count is not printed: the browser reads it.
            figures = ('<ul class="figures" data-lessons hidden></ul>' if x['stats'] == 'ledger' else
                       '<ul class="figures">' + ''.join(f'<li><b>{esc(a)}</b> {esc(b)}</li>' for a, b in rows) + '</ul>' if rows else '')
            more = said(site, x) + lineage(x) + before(site, x)
        picture = f'<a class="shot" href="{esc(go)}"{outside(go)}>{drawn}</a>'
        way = f'<a class="open" href="{esc(go)}"{outside(go)}><span class="short">Open<span class="visually-hidden"> {called}</span></span><span class="full">{esc(label)}<span class="visually-hidden">: {called}</span></span>{OUT}</a>'
    aside = f' <span class="soft">{esc(x["note"][0].upper() + x["note"][1:])}.</span>' if x.get('note') else ''
    more = f'<details class="more"><summary>More about it</summary>{more}</details>' if more else ''
    return f'''<li class="work" id="{wid}">
        {picture}
        <a class="name" href="#{wid}"><h3>{called}</h3> <span class="do">{esc(work['do'])}</span></a>
        <p class="line">{esc(work['line'])}{aside}</p>
        {way}
        <div class="about">{figures}{note}{more}</div>
      </li>'''


def chapters(site):
    """The seven chapters, every work of every one in the page, one after another. Where the scene can be drawn it is the
    page and each chapter is a column beside it (/v5/home.css, under .place); otherwise this is the page as it reads."""
    out = []
    for c in site['record']['chapters']:
        works = [show(site, x) for x in works_of(site, c)]
        aliases = ''.join(f'<span class="alias" id="{a}"></span>' for a in CHAPTER_ALIASES.get(c['id'], ()))
        note = f'<p class="note">{esc(c["note"])}</p>' if c.get('note') else ''
        wide, _d = numeral(c['id'])
        out.append(f'''<section class="chapter" id="{c['id']}" data-name="{esc(c['name'])}" aria-labelledby="{c['id']}-h">
    {aliases}<div class="page wrap">
      <a class="back" href="#{c['id']}">{BACK}{esc(c['name'])}</a>
      <h2 id="{c['id']}-h" tabindex="-1"><svg class="num" viewBox="0 0 {wide} 1000" aria-hidden="true"><use href="#n-{c['id']}"/></svg><span class="visually-hidden">{c['id']}. </span>{esc(c['name'])}</h2>
      {note}<ol class="works{' is-few' if len(works) <= FEW else ''}" role="list">{''.join(works)}</ol>
    </div>
  </section>''')
    return '\n  '.join(out)


# A chapter with this many works or fewer has room to say each one's sentence in the list.
FEW = 4


def front(site):
    """The first screen: the name, the roles, the volume, and the chapters along the foot of the window."""
    r = site['record']
    aliases = ''.join(f'<span class="alias" id="{a}"></span>' for a in WORK_ALIASES)
    roles = ' '.join(f'<span>{esc(x)}</span>' for x in re.split(r'(?<=\.) ', r['site']['roles']))
    rows = []
    for c in r['chapters']:
        wide, d = numeral(c['id'])
        rows.append(f'<li><a href="#{c["id"]}"><svg class="num" viewBox="0 0 {wide} 1000" aria-hidden="true"><path id="n-{c["id"]}" d="{d}"/></svg><span class="visually-hidden">{c["id"]}. </span><span class="named">{esc(c["name"])}</span></a></li>')
    return f'''<section class="front">
    {aliases}<h1 tabindex="-1">{esc(r['site']['name'])}</h1>
    <p class="roles">{roles}</p>
    <p class="vol">Vol. {roman(r['edition']['n'])}</p>
    <p class="rest"><a href="#foot">About this site</a></p>
  </section>
  <nav class="numerals" aria-label="Chapters"><ol role="list">{''.join(rows)}</ol></nav>'''


STILLS = {'day': '', 'night': '-night', 'usa': '-usa'}      # the scene as it looks from the front, wide and tall, in each look


def stage(site):
    """The place behind the page: a still picture of it, in the HTML, and the canvas the scene is drawn on. The addresses
    of what the scene fetches (its light) are written here with their stamps, and /v5/home.js reads them."""
    root = site['root']
    ask = lambda name: f'/v5/light/{name}?v={stamp(root, f"/v5/light/{name}")}'
    pictures = []
    for ground, look in STILLS.items():
        w, h = webp_size(root / 'v5' / 'light' / f'first-wide{look}.webp')
        first = 'fetchpriority="high"' if ground == 'day' else 'loading="lazy"'
        pictures.append(f'<picture class="still {ground}"><source media="(max-aspect-ratio: 1/1)" srcset="{ask(f"first-tall{look}.webp")}">'
                        f'<img src="{ask(f"first-wide{look}.webp")}" width="{w}" height="{h}" alt="" decoding="async" {first}></picture>')
    stills = {f'first-{shape}{look}.webp' for look in STILLS.values() for shape in ('wide', 'tall')}
    light = ' '.join(ask(p.name) for p in sorted((root / 'v5' / 'light').iterdir()) if p.name not in stills)
    return f'''<div class="stage" aria-hidden="true" data-light="{light}">{''.join(pictures)}<canvas></canvas></div>'''


def guidance(site):
    """An outside standard, set beside this site's answer to each of its questions, and a timeline of the site's
    alignment with each publication since. Two tabs; without scripts both panels show, one after the other. The
    issuer's figure is held here, credited and linked; the section says the issuer has not reviewed the site."""
    g, root = site['record']['guidance'], site['root']
    fig = g['figure']
    points = ''.join(f'<li><b>{esc(h)}</b><span class="g-q">{esc(q)}</span><span class="g-a">{esc(a)}</span></li>' for h, q, a in g['points'])
    entries = []
    for i, e in enumerate(g['timeline']):
        met = sum(1 for c in e['checks'] if c[2] is True)
        checks = ''.join(f'<li{"" if ok else ' class="is-open"'}><b>{esc(area)}</b><span>{esc(check)}</span>'
                         f'<span class="g-mark">{"Met" if ok else "Open"}</span></li>' for area, check, ok in e['checks'])
        entries.append(f'''<li class="g-entry">
            <p class="cap-top lbl"><span>{i + 1:02d} · {esc(e['kind'])}</span><span>Published <time datetime="{e['published']}">{day(e['published'])}</time> · checked <time datetime="{e['checked']}">{day(e['checked'])}</time></span></p>
            <div class="g-entry-h"><h4>{esc(e['title'])}</h4><p class="g-score"><strong>{met}/{len(e["checks"])}</strong><span>checks met</span></p></div>
            <p class="say">{esc(e['text'])}</p>
            <ol class="g-checks">{checks}</ol>
          </li>''')
    return f'''<section class="sec" id="guidance" aria-labelledby="guidance-h">
    <header class="sec-h"><h2 id="guidance-h">{esc(g['title'])}</h2><p class="lbl">{esc(g['label'])}</p></header>
    <p class="guide-note g-track">{esc(g['note'])}</p>
    <div class="g-tabs js-only" role="tablist" aria-label="AMA guidance">
      <button class="btn" type="button" role="tab" id="guidance-framework-tab" aria-controls="guidance-framework" aria-selected="true" data-gtab>Framework</button>
      <button class="btn" type="button" role="tab" id="guidance-timeline-tab" aria-controls="guidance-timeline" aria-selected="false" tabindex="-1" data-gtab>Timeline</button>
    </div>
    <article class="guide pair g-panel is-open" id="guidance-framework" role="tabpanel" aria-labelledby="guidance-framework-tab">
      <figure class="guide-fig">
        <a href="{esc(g['href'])}" target="_blank" rel="noopener"><img src="{esc(fig['src'])}?v={stamp(root, fig['src'])}" width="{fig['w']}" height="{fig['h']}" alt="{esc(fig['alt'])}" loading="lazy" decoding="async"></a>
        <figcaption class="lbl">{esc(g['rights'])}</figcaption>
      </figure>
      <div>
        <p class="cap-top lbl"><span>{esc(g['issuer'])}</span><span>Published <time datetime="{g['published']}">{day(g['published'])}</time></span></p>
        <h3>{esc(g['name'])}</h3>
        {said(site, g)}
        <p class="guide-note">{esc(g['reviewed'])}</p>
        <div class="paper-parts">
          <p class="lbl">Its questions, and this site's answers</p>
          <ol class="guide-qs">{points}</ol>
        </div>
        <p class="paper-links"><a class="go" href="{esc(g['href'])}" target="_blank" rel="noopener">{esc(g['link'])}<span aria-hidden="true"> ↗</span></a></p>
      </div>
    </article>
    <div class="g-panel" id="guidance-timeline" role="tabpanel" aria-labelledby="guidance-timeline-tab">
      <p class="lbl g-panel-h">Timeline: the site's alignment with each AMA publication, newest last</p>
      <ol>{''.join(entries)}</ol>
    </div>
  </section>'''


def editions(site):
    r = site['record']
    ed = r['edition']
    vols = []
    for v in r['volumes']:
        if v['status'] == 'awaiting':
            continue
        key = vol_key(v)
        by = ', '.join(v['by']) if v.get('by') else ', '.join(x['by'] for x in v['views'])
        here = v['status'] == 'current'
        img = plate_img(site, v.get('plate', key), f'{v["vol"]}, {v["name"]}', QUARTER)
        inner = img or f'<span class="plate-type"><span>{esc(v["vol"])}</span></span>'
        frame = (f'<div class="plate">{inner}</div>' if here else
                 f'<a class="plate" href="{esc(v["href"])}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">{inner}</a>')
        status = 'Current. You are here.' if here else f'Retired with honors{", " + esc(v["retired"]) if v.get("retired") else ""}.'
        link = '' if here else f'<a class="go" href="{esc(v["href"])}" target="_blank" rel="noopener">Open the archive<span aria-hidden="true"> ↗</span></a>'
        if v.get('was'):
            link += f'<a class="go" href="{esc(v["was_href"])}" target="_blank" rel="noopener">Open it as first issued<span aria-hidden="true"> ↗</span></a>'
        vols.append(f'''<article class="vol" id="{key}">
        {frame}
        <p class="cap-top lbl"><span>{esc(v['vol'])}</span><span>{esc(v['issued'])}</span></p>
        <h3>{esc(v['name'])}</h3>
        <p class="say-s">{esc(v['design'][0].upper() + v['design'][1:])}. Designed by {esc(by)}.{' ' + esc(v['was']) if v.get('was') else ''}</p>
        <p class="lbl">{status}</p>
        {link}
      </article>''')
    v3 = next(v for v in r['volumes'] if v.get('views'))
    views = []
    order = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh']
    for i, view in enumerate(v3['views']):
        href = v3['href'] + view['path']
        anchor = f'{vol_key(v3)}-{view["siglum"].lower()}'
        img = plate_img(site, anchor, f'{view["name"]}, the {v3["vol"]} view by {view["by"]}', '(max-width: 860px) 92vw, 18vw')
        inner = img or f'<span class="plate-type"><span>{esc(view["siglum"])}</span></span>'
        views.append(f'''<article class="vol" id="{anchor}">
        <a class="plate" href="{esc(href)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">{inner}</a>
        <p class="cap-top lbl"><span>View {esc(view['siglum'])} · {order[i]} in line</span></p>
        <h4>{esc(view['name'])}</h4>
        <p class="say-s">{esc(view['blurb'])} Designed by {esc(view['by'])}.</p>
        <a class="go" href="{esc(href)}" target="_blank" rel="noopener">Open this view<span aria-hidden="true"> ↗</span></a>
      </article>''')
    rows = []
    for w in r['works']:
        if not w['editions']:
            continue
        cur = w['editions'][-1]
        kept = ', '.join(f'<a href="{esc(e["url"])}" target="_blank" rel="noopener">{esc(edition_label(e))}</a>' for e in reversed(w['editions'][:-1]) if e.get('url')) or '<span class="quiet">none yet</span>'
        rows.append(f'<tr><th scope="row"><a href="/#{w["id"]}">{breakable(w["name"])}</a></th><td>{esc(edition_label(cur))}</td>'
                    f'<td>{esc(cur.get("by") or "")}</td><td>{day(cur["date"]) if cur.get("date") else ""}</td><td>{kept}</td></tr>')
    nxt = next(v for v in r['volumes'] if v['status'] == 'awaiting')
    n_models = len({b for v in r['volumes'] if v['status'] != 'awaiting' for b in (v.get('by') or [x['by'] for x in v['views']])})
    return f'''<section class="sec" id="editions" aria-labelledby="editions-h">
    <span class="alias" id="appa"></span>
    <header class="sec-h"><h2 id="editions-h">Editions</h2><p class="lbl">{told(site, 'editions')}</p></header>
    <div class="pair">
      <div>{said(site, r['prose']['practice'], 'say lead')}</div>
      <dl class="facts">
        <div><dt>This volume</dt><dd>{esc(ed['vol'])}, {esc(ed['name'])}</dd></div>
        <div><dt>Designed by</dt><dd>{esc(ed['by'])}</dd></div>
        <div><dt>Issued</dt><dd>{month(ed['issued'])}</dd></div>
        <div><dt>Designers so far</dt><dd>{word(n_models).capitalize()} models, {word(len([v for v in r['volumes'] if v['status'] != 'awaiting']))} volumes</dd></div>
        <div><dt>{esc(nxt['vol'])}</dt><dd>{esc(nxt['design'])} · {esc(nxt['by'][0])}</dd></div>
      </dl>
    </div>
    <h3 class="sub-h">The volumes, side by side</h3>
    <div class="vols">{''.join(vols)}</div>
    <h3 class="sub-h">{esc(v3['vol'])} was {word(len(v3['views']))} views of one text</h3>
    <p class="say-s wide">{told(site, 'vol3_story')}</p>
    <div class="views">{''.join(views)}</div>
    <h3 class="sub-h">The apps keep editions too</h3>
    <div class="table-wrap"><table class="eds">
      <thead><tr><th scope="col">App</th><th scope="col">Current edition</th><th scope="col">Designed by</th><th scope="col">Issued</th><th scope="col">Kept</th></tr></thead>
      <tbody>{''.join(rows)}</tbody>
    </table></div>
    {said(site, r['prose']['since'], 'say-s wide') if 'since' in r['prose'] else ''}
  </section>'''


def record_section(site):
    r = site['record']
    c = r['counts']
    ed = r['edition']
    note = {k: fill(site, v) for k, v in c['notes'].items()}
    counted = [
        ('Lines of source', f"{c['lines']:,}", note['lines']),
        ('Source files', f"{c['files']:,}", note['files']),
        ('Board-style questions', f"{c['questions']:,}", note['questions']),
        ('Months since first deploy', str(site['months']), note['months']),
    ]      # no lesson count: the record page reads nothing from the Lab's ledger, so a lesson shipped tomorrow leaves it as it is
    left = ''.join(f'<div><dt>{esc(k)}</dt><dd>{esc(v)}</dd><dd class="std lbl">{esc(s)}</dd></div>' for k, v, s in counted)
    world = {w['id']: w['name'] for w in r['worlds']}
    rows = ''.join(
        f'<tr><th scope="row"><a href="/#{w["id"]}">{breakable(w["name"])}</a></th><td><a href="{esc(w["url"])}" target="_blank" rel="noopener">{esc(w["host"])}</a></td>'
        f'<td>{esc(world[w["world"]])}</td><td><i class="dot" data-dot="{w["id"]}"></i><span data-state="{w["id"]}">not asked yet</span></td><td class="num" data-ms="{w["id"]}" data-bare></td><td class="num"><a href="/status/#s-{w["id"]}" data-up-pct="{w["id"]}">…</a></td></tr>'
        for w in r['works'])
    return f'''<section class="sec" id="record" aria-labelledby="record-h">
    <span class="alias" id="ch1"></span><span class="alias" id="ch2"></span>
    <header class="sec-h"><h2 id="record-h">Counted and measured</h2><p class="lbl">{told(site, 'record')}</p></header>
    <div class="pair">
      <div>
        <h3 class="sub-h first">Counted <span class="lbl">from source, {day(ed['counted'])}</span></h3>
        <dl class="ledger">{left}</dl>
      </div>
      <div>
        <h3 class="sub-h first">Measured <span class="lbl" data-asked>in your browser, when this page loaded</span></h3>
        <dl class="ledger">
          <div><dt>Addresses answering</dt><dd><span data-answered>…</span> <span class="of">of {len(r['works'])}</span></dd><dd class="std lbl">each asked once, from this tab</dd></div>
          <div><dt>Median round trip</dt><dd><span data-median>…</span></dd><dd class="std lbl">milliseconds, the server that has to wake left out</dd></div>
          <div><dt>Slowest answer</dt><dd><span data-slowest>…</span></dd><dd class="std lbl" data-slowest-name>of the addresses that answered</dd></div>
        </dl>
        <p class="js-only"><button class="btn" type="button" data-ask>Ask them all again</button></p>
        <noscript><p class="lbl">The measurement needs scripts. Without them every dot stays open: nothing was asked.</p></noscript>
      </div>
    </div>
    <div class="table-wrap"><table class="eds status">
      <thead><tr><th scope="col">Work</th><th scope="col">Address</th><th scope="col">World</th><th scope="col">Answer</th><th scope="col" class="num">Round trip</th><th scope="col" class="num">30 days</th></tr></thead>
      <tbody>{rows}</tbody>
    </table></div>
    {said(site, r['prose']['caution'], 'say-s wide')}
    <h3 class="sub-h">How it was made, and how it is checked</h3>
    <div class="pair" id="about">
      <div>{said(site, r['prose']['purpose'])}{said(site, r['prose']['scope'])}</div>
      <div>{said(site, r['prose']['method'])}{said(site, r['prose']['note'])}</div>
    </div>
  </section>'''


def status_data(site):
    """Where /v5/site.js reads the status Worker's answer, on each page that prints it."""
    st = site['record']['status']
    data = json.dumps({'api': st['api'], 'days': st['days']}, separators=(',', ':')).replace('<', '\\u003c')
    return f'<script type="application/json" id="status">{data}</script>'


def works_json(site):
    """/status/works.json: the addresses the status Worker asks. It reads them from the site on every run, so a work
    added to the record is checked from the deploy that adds it."""
    r = site['record']
    world = {w['id']: w['name'] for w in r['worlds']}
    works = [{'id': w['id'], 'name': w['name'], 'url': w['url'], 'world': world[w['world']], 'wake': bool(w['wake'])} for w in r['works']]
    return json.dumps({'about': 'The addresses the status Worker (workers/status) asks. Written by tools/build.py from content/record.json.',
                       'works': works}, ensure_ascii=False, indent=1) + '\n'


def render_status(site):
    """/status/: thirty days of answers for every work, from the status Worker. The rows are written here; the
    reader's browser fills them from the Worker's JSON. Without scripts the page says so and links the JSON."""
    r, st = site['record'], site['record']['status']
    n = st['days']
    groups = []
    for world in r['worlds']:
        works = [w for w in r['works'] if w['world'] == world['id']]
        rows = ''.join(
            f'<tr id="s-{w["id"]}"><th scope="row"><i class="dot" data-now="{w["id"]}"></i><a href="/#{w["id"]}">{breakable(w["name"])}</a>'
            f'<span class="lbl host">{esc(w["host"])}</span></th>'
            f'<td class="days-cell"><span class="spark wide" data-spark="{w["id"]}"></span></td>'
            f'<td class="num" data-up-24="{w["id"]}">…</td><td class="num" data-up-7="{w["id"]}">…</td>'
            f'<td class="num" data-up-pct="{w["id"]}">…</td><td class="num" data-up-ms="{w["id"]}">…</td></tr>'
            for w in works)
        groups.append(f'<tbody><tr class="grp"><th scope="rowgroup" colspan="6">{esc(world["name"])}</th></tr>{rows}</tbody>')
    return f'''{head(site, 'Status · ' + r['site']['name'], told(site, 'status_page'), '/status/')}
</head>
<body>
<a class="skip" href="#top">Skip to the page</a>
<main class="wrap" id="top">
  {bar(site)}
  <section class="mast pair" aria-labelledby="status-top">
    <div>
      <p class="lbl">{esc(r['site']['name'])} · {esc(r['edition']['vol'])}</p>
      <h1 id="status-top">Status</h1>
      <p class="lede">{told(site, 'status_page')}</p>
    </div>
    <aside>
      <dl class="ledger">
        <div><dt>Up now</dt><dd><span data-up-now>…</span> <span class="of">of {len(r['works'])}</span></dd><dd class="std lbl" data-checked>waiting for the record</dd></div>
        <div><dt>Thirty-day uptime</dt><dd><span data-overall>…</span></dd><dd class="std lbl">every check of every address</dd></div>
      </dl>
      <p class="lbl" data-status-msg aria-live="polite"></p>
      <noscript><p class="lbl">The record is drawn by a script. Without it, read it as JSON: <a href="{esc(st['api'])}">{esc(st['api'])}</a></p></noscript>
    </aside>
  </section>
  <section class="sec" id="history" aria-labelledby="history-h">
    <header class="sec-h"><h2 id="history-h">Every address, {word(n)} days</h2><p class="lbl">{told(site, 'status_key')}</p></header>
    <div class="table-wrap"><table class="eds uptime">
      <thead><tr><th scope="col">Work</th><th scope="col">Each day</th><th scope="col" class="num">24 hours</th><th scope="col" class="num">7 days</th><th scope="col" class="num">{n} days</th><th scope="col" class="num">Answer, 24 h</th></tr></thead>
      {''.join(groups)}
    </table></div>
    {said(site, r['prose']['status_method'], 'say-s wide')}
  </section>
  <section class="sec" id="failures" aria-labelledby="failures-h">
    <header class="sec-h"><h2 id="failures-h">Recent failed checks</h2><p class="lbl">the last 25 in {word(n)} days, newest first</p></header>
    <ol class="fails" data-fails><li class="lbl">…</li></ol>
  </section>
</main>
{foot(site)}
{palette(index_entries(site))}
{status_data(site)}
</body>
</html>
'''


def probes(site):
    """The addresses /v5/site.js asks, on each page that prints their answers."""
    data = json.dumps([{'id': w['id'], 'url': w['url'], 'wake': bool(w['wake'])} for w in site['record']['works']], separators=(',', ':')).replace('<', '\\u003c')
    return f'<script type="application/json" id="probes">{data}</script>'


def index_entries(site):
    """Everything a reader can look up: its title, the address of the page and the place that hold it, and the words it
    answers to. Every entry is addressed as a path, so the same index works from any page. No lesson is typed into it:
    the browser reads them from the ledger (into the index a reader searches when it first opens, and into the printed
    one on the record page), so a lesson shipped tomorrow leaves every page but the Lab's as it is."""
    r = site['record']
    out = []
    for w in r['works']:
        out.append({'t': w['index'], 'h': f'/#{w["id"]}', 'k': w['kw'], 's': 'Work'})
    for p in r['papers']:
        out.append({'t': p['index'], 'h': f'/#{p["id"]}', 'k': p['kw'], 's': 'Writing'})
    out.append({'t': 'The two stories, side by side (table)', 'h': '/two-stories/#table43', 'k': 'paper cosmology comparison big bang', 's': 'Writing'})
    out.append({'t': r['guidance']['index'], 'h': '/record/#guidance', 'k': r['guidance']['kw'], 's': 'Writing'})
    out.append({'t': 'AMA guidance: the alignment timeline', 'h': '/record/#guidance-timeline', 'k': 'ama alignment timeline correspondence checks', 's': 'Writing'})
    for f in r['films']:
        out.append({'t': f['index'], 'h': f'/#{f["id"]}', 'k': f['kw'], 's': 'Films'})
    for v in r['volumes']:
        if v['status'] == 'awaiting':
            continue
        key = vol_key(v)
        out.append({'t': f'{v["vol"]}, {v["name"]}' + (' (archive)' if v['status'] == 'retired' else ''), 'h': f'/record/#{key}', 'k': v.get('kw', 'editions'), 's': 'Editions'})
        for view in v.get('views', []):
            out.append({'t': f'{view["name"]} ({v["vol"]}, view {view["siglum"]})', 'h': f'/record/#{key}-{view["siglum"].lower()}', 'k': f'editions archive view {view["by"]}', 's': 'Editions'})
    for t, h, k in [(f'{c["id"]}. {c["name"]}', f'/#{c["id"]}', 'chapter section ' + c['name'].lower()) for c in r['chapters']] + [
                    ('Status: thirty days of every address', '/status/', 'status uptime history outages down monitor'),
                    ('Record: how this site is made and kept', '/record/', 'section record colophon about'),
                    ('Editions', '/record/#editions', 'section volumes archive'),
                    ('Counted and measured (record)', '/record/#record', 'lines files questions round trip readiness status'),
                    ('How it was made, and how it is checked', '/record/#about', 'purpose scope method verification'),
                    ('App editions (table)', '/record/#editions', 'retired editions redesign'),
                    ('The Lab, the course page', '/lab/', 'course lessons units progress')]:
        out.append({'t': t, 'h': h, 'k': k, 's': 'Sections'})
    return sorted(out, key=lambda e: re.sub(r'^(the|a) ', '', e['t'].lower()))


def index_section(entries):
    letters = {}
    for e in entries:
        key = re.sub(r'^(the|a) ', '', e['t'].lower())[0].upper()
        letters.setdefault(key if key.isalpha() else '#', []).append(e)
    cols = ''.join(
        f'<div class="ix-g"><h3>{esc(letter)}</h3>' + ''.join(
            f'<a class="ix" href="{esc(e["h"])}">{esc(e["t"])}</a>' for e in items) + '</div>'
        for letter, items in sorted(letters.items()))
    return f'''<section class="sec" id="index" aria-labelledby="index-h">
    <span class="alias" id="indexsec"></span>
    <header class="sec-h"><h2 id="index-h">Index</h2><p class="lbl"><span data-ix-n>{len(entries)}</span> entries, alphabetically. Press <kbd>/</kbd> to search them.</p></header>
    <div class="ix-cols">{cols}</div>
  </section>'''


def film_dialog():
    return '''<dialog class="film-dialog" id="film-dialog" aria-labelledby="film-title">
  <div class="film-in">
    <p class="film-bar lbl"><span id="film-title"></span><button class="link" type="button" data-film-close>Close</button></p>
    <video controls playsinline preload="none"></video>
  </div>
</dialog>'''


def anchors(fragment):
    return re.findall(r'\sid="([^"]*)"', fragment)


def record_parts(site):
    """What the record page holds below its title: the editions, what is counted and measured, how the site stands beside
    the AMA's guidance, and the index."""
    return f'''{editions(site)}
  {record_section(site)}
  {guidance(site)}
  {index_section(index_entries(site))}'''


def render_notebook(site):
    """Astra 6.3. Six subjects orbit the cover and link to the project gallery."""
    r = site['record']
    groups, orbit, tabs = [], [], []
    number = 0
    for world in r['worlds']:
        entries = [w for w in r['works'] if w['world'] == world['id']]
        section = 'world-' + world['slug']
        name = esc(world['name'])
        count = len(entries)
        orbit.append(f'<a href="#{section}" data-count="{count}"><span>{name}</span></a>')
        tabs.append(f'<a href="#{section}">{name} <sup>{count}</sup></a>')
        rows = []
        for w in entries:
            number += 1
            capture = plate_img(site, w['id'], w['name'] + plate_note(w, '. '), '(max-width:620px) 92vw, (max-width:960px) 45vw, 30vw')
            archives = ' · '.join(f'<a href="{esc(e["url"])}">{esc(edition_label(e))}</a>' for e in w['editions'][:-1] if e.get('url'))
            url = '/lab/' if w['id'] == 'lab' else esc(w['url'])
            rows.append(f'''<article class="object" id="{w['id']}" data-entry="{w['id']}">
              <a href="{url}" class="exposure">{capture or '<strong>AdmissionsAcademy</strong>'}
              <span><small>{number:02}</small>{breakable(w['name'])} <i aria-hidden="true">↗</i></span></a>
              {said(site, w)}
              <div class="object-foot"><a href="{url}">{esc(w['go'])} ↗</a>
              {f'<details><summary>Archive</summary>{archives}</details>' if archives else ''}</div></article>''')
        groups.append(f'<section class="sector" id="{section}"><h3>{name} <sup>{count:02}</sup></h3><div>{"".join(rows)}</div></section>')
    papers = ''.join(f'''<article id="{p['id']}"><small>{esc(p['when'])}</small>
      <h3><a href="{esc(p['href'])}">{esc(p['name'])} ↗</a></h3><div>{said(site,p)}
      <p>{' · '.join(f'<a href="{esc(l["href"])}">{esc(l["label"])}</a>' for l in p['links'])}</p></div></article>''' for p in r['papers'])
    movies = []
    for f in r['films']:
        poster = f'<img src="{esc(f["poster"])}" width="1280" height="720" alt="" loading="lazy">' if f['poster'] else ''
        movies.append(f'''<a class="reel" id="{f['id']}" href="{esc(f['src'])}"><span>{poster}<i aria-hidden="true">▶</i></span>{esc(f['name'])}<small>{esc(f['length'])}</small></a>''')
    return f'''{head(site, 'Sean Sooch · Eclipse / GPT-6.3 Astra', 'Explore Sean Sooch’s projects in medicine, military service, AI, sports, humanities and music.', '/astra/', dress='v4')}
</head><body class="atlas"><a class="skip" href="#work">Skip to projects</a>
<header class="observatory"><a class="signature" href="/astra/"><i aria-hidden="true">✦</i> Astra <small>6.3</small></a>
<nav aria-label="Sections"><a href="#work">Work</a><a href="#writing">Writing</a><a href="#films">Films</a><a href="/lab/">Lab</a><a href="/astra/record/">Record</a></nav>
<button class="js-only" type="button" data-theme-flip="usa">USA</button><button class="js-only" type="button" data-palette-open>Search <kbd>/</kbd></button><a class="switch" data-edition="opus" href="/?view=opus">Opus view ↗</a></header>
{posted(site, 'v4')}
<aside class="when-posted"><p>{esc(r['theme']['note'])}</p><p>{esc(r['theme']['notice'])}</p></aside>
<main id="top">
<section class="totality">
<div class="identity"><small>Vol. 04 &nbsp; / &nbsp; Eclipse</small>
<h1>Sean <em>Sooch</em></h1>
<p>Medical student. Military officer.<br>Building software with frontier AI.</p>
<a href="#work">Explore the work <span aria-hidden="true">↓</span></a></div>
<nav class="orbits" aria-label="Explore projects by subject">
<img src="/astra/eclipse.webp?v={stamp(site['root'], '/astra/eclipse.webp')}" width="1254" height="1254" fetchpriority="high" alt="">
{''.join(orbit)}
<div aria-hidden="true"><b>{len(r['works'])}</b><small>Projects</small></div></nav>
</section>
<section id="work"><header class="axis"><small>01 / {len(r['works'])} projects</small><h2>Work</h2>
<nav aria-label="Subjects">{''.join(tabs)}</nav></header>{''.join(groups)}</section>
<section class="papers" id="writing"><header class="axis"><small>02 / {len(r['papers'])} papers</small><h2>Writing</h2></header>{papers}</section>
<section class="screen" id="films"><header class="axis"><small>03 / {len(movies)} films</small><h2>Films</h2></header><div>{''.join(movies)}</div></section>
</main>
<footer class="meridian"><div><a class="signature" href="#top"><i aria-hidden="true">✦</i> Sean Sooch ↑</a><p>Eclipse · Designed by OpenAI GPT-6.3 Astra</p></div>
<nav aria-label="Reading options"><a href="/astra/record/">The Record</a>
<button type="button" class="js-only" data-voice-toggle>Plain language</button>
<button type="button" class="js-only" data-theme-set="usa">USA</button>
<button type="button" class="js-only" data-theme-set="auto">Device appearance</button></nav></footer>
{palette(index_entries(site))}
</body></html>'''


def render_home(site):
    r = site['record']
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'Person', 'name': r['site']['name'], 'url': ORIGIN + '/',
                     'description': r['site']['roles']}, ensure_ascii=False).replace('<', '\\u003c')
    root = site['root']
    main = f'''{front(site)}
  {chapters(site)}'''
    here = set(anchors(main))
    # What boot.js needs before the first paint, and home.js after it. Every place in a chapter, so an address to one opens
    # that chapter; the places the front page gave up to the record page, which older pages and the lessons still ask for;
    # and the places the Astra view also has.
    inside = ','.join(' '.join([c['id']] + [a for a in anchors(part) if a not in (c['id'], c['id'] + '-h')])
                      for c, part in zip(r['chapters'], re.split(r'(?=<section class="chapter)', main)[1:]))
    moved = sorted(set(anchors(record_parts(site))) - here)
    notebook = ['top', 'work', 'writing', 'films'] + [x['id'] for k in ('works', 'papers', 'films') for x in r[k]] + ['world-' + w['slug'] for w in r['worlds']]
    data = f' data-chapters="{inside}" data-moved="{" ".join(moved)}" data-notebook-anchors="{" ".join(notebook)}"'
    more = f'\n<link rel="stylesheet" href="/v5/home.css?v={stamp(root, "/v5/home.css")}">' + ''.join(f'\n<script src="{s}?v={stamp(root, s)}" defer></script>' for s in ('/v5/colonnade.js', '/v5/home.js'))
    lead = '<p class="lead">' + ' '.join(told(site, 'front').split('\n')) + '</p>'
    return f'''{head(site, r['site']['title'], told(site, 'description'), '/', more=more, data=data)}
<script type="application/ld+json" id="ld">{ld}</script>
</head>
<body>
<a class="skip" href="#{r['chapters'][0]['id']}">Skip to the work</a>
{stage(site)}
<a class="me" href="#top">{esc(r['site']['name'])}</a>
<main id="top">
  {main}
</main>
<div class="end" id="foot">
{foot(site, lead=lead)}
</div>
{film_dialog()}
{palette(index_entries(site))}
</body>
</html>
'''


def render_astra_record(site):
    """A second binding for the same archive. Keep every section anchor interchangeable."""
    r = site['record']
    volumes = [v for v in r['volumes'] if v['status'] != 'awaiting']
    spines = ''.join(f'''<a href="#{vol_key(v)}"><small>{esc(v['vol'])}</small>
      <span>{esc(v['name'])}</span><i aria-hidden="true">✳</i></a>''' for v in reversed(volumes))
    sheet = stamp(site['root'], '/astra/record.css')
    return f'''{head(site, 'The Record · Sean Sooch / GPT-6.3 Astra', fill(site, r['text']['record_page']), '/astra/record/', dress='v4')}
<link rel="stylesheet" href="/astra/record.css?v={sheet}">
</head>
<body class="page-record bindings">
<a class="skip" href="#top">Skip to the archive</a>
{bar_v4(site)}
<main class="wrap" id="top">
  <section class="bookcase" aria-labelledby="record-top">
    <div><a class="shelfmark" href="/astra/">✳ &nbsp; Eclipse &nbsp; / &nbsp; Astra 6.3</a>
    <h1 id="record-top">The <em>Record.</em></h1>
    <p>Each volume is a different answer to the same question. How do you put a life’s work on one page?</p></div>
    <nav class="bindings-stack" aria-label="Jump to a volume">{spines}</nav>
  </section>
  <nav class="contents-line" aria-label="In this volume"><a href="#editions">Editions</a><a href="#record">Measurements</a><a href="#about">Making the site</a><a href="#index">Index</a></nav>
  {record_parts(site)}
</main>
{colophon_v4(site, 'Eclipse, designed by OpenAI GPT-6.3 Astra: another view of the same record.')}
{palette(index_entries(site))}
{probes(site)}
{status_data(site)}
</body></html>'''


def render_record(site):
    """The record of the site itself, apart from the work: its editions, what is counted and what the reader's
    browser measures, how it was made and checked, and the index. It reads nothing from the Lab's ledger."""
    r = site['record']
    return f'''{head(site, 'Record · ' + r['site']['name'], fill(site, r['text']['record_page']), '/record/')}
</head>
<body>
<a class="skip" href="#top">Skip to the page</a>
<main class="wrap" id="top">
  {bar(site)}
  <section class="mast pair" aria-labelledby="record-top">
    <div>
      <p class="lbl">{esc(r['site']['name'])} · {esc(r['edition']['vol'])}</p>
      <h1 id="record-top">Record</h1>
      <p class="lede">{told(site, 'record_page')}</p>
    </div>
    <aside>
      <p class="lbl">On this page</p>
      <p class="lost-links"><a class="go" href="#editions">Editions</a><a class="go" href="#record">Counted and measured</a><a class="go" href="#about">How it was made</a><a class="go" href="#guidance">AMA guidance</a><a class="go" href="#index">Everything, A to Z</a></p>
    </aside>
  </section>
  {record_parts(site)}
</main>
{foot(site, dated=True)}
{palette(index_entries(site))}
{probes(site)}
{status_data(site)}
</body>
</html>
'''


# ---------------------------------------------------------------- the paper

def essay_inline(s):
    """A paragraph of the paper. It may carry <b> and <a href>, and nothing else gets through."""
    out, pos = [], 0
    for m in re.finditer(r'<(/?)(b|a)(?:\s+href="([^"]*)")?>', s):
        out.append(esc(html.unescape(s[pos:m.start()])))
        close, tag, href = m.groups()
        if close:
            out.append(f'</{tag}>')
        elif tag == 'b':
            out.append('<b>')
        elif href and (HTTPS.match(href) or PATH.match(href) or re.match(r'^#[A-Za-z0-9_-]+\Z', href)):
            outside = href.startswith('https://')
            out.append(f'<a href="{esc(href)}"' + (' target="_blank" rel="noopener"' if outside else '') + '>')
        else:
            out.append('<a>')
        pos = m.end()
    out.append(esc(html.unescape(s[pos:])))
    return ''.join(out)


def render_essay(site):
    e = site['essay']
    parts = []
    toc = []
    for part in e['parts']:
        toc.append(f'<a href="#{part["id"]}">{esc(part["label"])}: {esc(part["title"])}</a>')
        if 'rows' in part:
            body = ''.join(
                f'<tr{" class=" + chr(34) + "same" + chr(34) if row["same"] else ""}><th scope="row">{essay_inline(row["row"])}</th><td>{essay_inline(row["first"])}</td><td>{essay_inline(row["second"])}</td></tr>'
                for row in part['rows'])
            headcells = ''.join(f'<th scope="col">{esc(h)}</th>' if h else '<td></td>' for h in part['head'])
            parts.append(f'''<section class="part" id="{part['id']}" aria-labelledby="{part['id']}-h">
    <header class="sec-h"><h2 id="{part['id']}-h">{esc(part['title'])}</h2><p class="lbl">{esc(part['label'])} · {esc(part['meta'])}</p></header>
    <div class="table-wrap"><table class="two">
      <thead><tr>{headcells}</tr></thead>
      <tbody>{body}</tbody>
    </table></div>
    <p class="lbl cap-note">{essay_inline(part['caption'])}</p>
  </section>''')
            continue
        paras = ''.join(
            f'<div class="para{" key" if p["key"] else ""}" id="{part["mark"].lower()}-{i + 1}"><span class="lbl">{esc(part["mark"])}.{i + 1}</span><p>{essay_inline(p["html"])}</p></div>'
            for i, p in enumerate(part['paras']))
        parts.append(f'''<section class="part" id="{part['id']}" aria-labelledby="{part['id']}-h">
    <header class="sec-h"><h2 id="{part['id']}-h">{esc(part['title'])}</h2><p class="lbl">{esc(part['label'])} · {esc(part['meta'])}</p></header>
    <div>{paras}</div>
  </section>''')
    facts = ''.join(f'<div><dt>{esc(k)}</dt><dd>{essay_inline(v)}</dd></div>' for k, v in e['facts'])
    abstract = ''.join(f'<p>{essay_inline(p)}</p>' for p in e['abstract'])
    description = re.sub(r'<[^>]+>', '', e['abstract'][0])
    return f'''{head(site, e['title'] + ' · ' + site['record']['site']['name'], description, '/two-stories/', 'article')}
</head>
<body>
<a class="skip" href="#part1">Skip to the argument</a>
<main class="wrap" id="top">
  {bar(site)}
  <header class="mast pair essay-mast">
    <div>
      <p class="lbl"><a href="/#writing">Writing</a> · {esc(e['tag'])} · {esc(e['when'])}</p>
      <h1>{esc(e['title'])}</h1>
      <p class="lede">{essay_inline(e['standfirst'])}</p>
    </div>
    <aside class="abstract" aria-labelledby="abstract-h">
      <h2 class="lbl" id="abstract-h">Abstract</h2>
      {abstract}
      <dl class="facts">{facts}</dl>
      <nav class="lbl essay-toc" aria-label="Parts of the paper">{''.join(toc)}</nav>
    </aside>
  </header>
  {''.join(parts)}
  <section class="part">
    <p class="say wide">{essay_inline(e['note'])}</p>
  </section>
</main>
{foot(site)}
{palette(index_entries(site))}
</body>
</html>
'''


# ---------------------------------------------------------------- the Lab's course page

def lesson_picture(site, m):
    """A lesson's own small picture (tools/lab-plates.mjs takes it), or nothing when it has not been taken. Its title
    is always beside it, so it is not described twice."""
    if 'plate-s.webp' not in m['plates']:
        return ''
    src = f'/lab/{m["slug"]}/plate-s.webp'
    w, h = webp_size(site['root'] / src.lstrip('/'))
    return f'<img src="{src}?v={stamp(site["root"], src)}" width="{w}" height="{h}" alt="" decoding="async" loading="lazy">'


def lesson_row(site, m, n):
    lab = site['lab']
    app = lab['by'].get(m['slug'])
    if not app:
        return f"""<li class="lesson soon"><span class="no" aria-hidden="true">{n:02d}</span>
          <div><h3>{esc(m['title'])}</h3><p class="desc">{esc(m['description'])}</p></div></li>"""
    f = lab['facts'][m['slug']]
    plan = f['plan']
    quiz = len(plan['quiz'])
    builds = sorted(lab['number'][s] for s in plan['prerequisites'] if s in lab['number'])
    if len(builds) == 1:
        on = f'Builds on Lesson {builds[0]}'
    elif builds:
        on = 'Builds on Lessons ' + ', '.join(str(b) for b in builds[:-1]) + f' and {builds[-1]}'
    else:
        on = 'A good place to start'
    meta = ' · '.join(x for x in [f"{plan['minutes']} min" if plan['minutes'] else '', f"{f['steps']} steps", f'{quiz} questions' if quiz else '', on] if x)
    goals = ''
    if plan['objectives']:
        goals = '<details class="goals"><summary>Goals</summary><ol>' + ''.join(f'<li>{esc(o)}</li>' for o in plan['objectives']) + '</ol></details>'
    large = f' data-plate="/lab/{m["slug"]}/plate.webp?v={stamp(site["root"], "/lab/" + m["slug"] + "/plate.webp")}"' if 'plate.webp' in m['plates'] else ''
    return f"""<li class="lesson" data-slug="{m['slug']}" data-steps="{f['steps']}" data-quiz="{quiz}"{large}>
        <div class="pic">{lesson_picture(site, m)}</div>
        <div>
          <span class="no" aria-hidden="true">{n:02d}</span>
          <h3><a href="/lab/{m['slug']}/">{esc(m['title'])}</a></h3>
          <p class="desc">{esc(m['description'])}</p>
          <p class="progress lbl" data-lab-progress><span class="track" aria-hidden="true"><span class="bar"><i></i></span></span><span class="state">Not started</span></p>
          <div class="under"><p class="meta lbl">{esc(meta)}</p>{goals}</div>
        </div>
      </li>"""


# The course page's figure. The drawing is lab/kit/atlas/body.svg; everything here is the words and lines round it, in
# the drawing's own units (1000 x 800), so a number is a link a keyboard and a screen reader can use.
CHIP, ROW, NAME = 38, 45, 8.9      # a number's width, a label's height, and about a letter of its name, in those units
LEFT, RIGHT = 182, 556             # where the labels at the reader's left end, and where those at the right begin


def spread(wanted, sizes, top, bottom):
    """Where to stand things of these heights so that none overlap and each is as near as can be to where it wants to
    be, in their order: neighbours that press on each other move as one block (pool adjacent violators)."""
    blocks = []
    offset = 0
    for i, (y, size) in enumerate(zip(wanted, sizes)):
        blocks.append([y - size / 2 - offset, 1])       # the shift this one would like for everything laid end to end
        offset += size
        while len(blocks) > 1 and blocks[-2][0] > blocks[-1][0]:
            shift, n = blocks.pop()
            blocks[-1] = [(blocks[-1][0] * blocks[-1][1] + shift * n) / (blocks[-1][1] + n), blocks[-1][1] + n]
    shifts = [min(max(s, top), bottom - offset) for s, n in blocks for _ in range(n)]
    out, offset = [], 0
    for s, size in zip(shifts, sizes):
        out.append(s + offset + size / 2)
        offset += size
    return out


def sight(a, b):
    """The two lines from a small circle to the round picture that is a closer look at it: (x, y, r) each."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    way, half = math.atan2(dy, dx), math.acos((b[2] - a[2]) / math.hypot(dx, dy))
    ends = [[c[i] - c[2] * f(way + k * half) for c in (a, b) for i, f in ((0, math.cos), (1, math.sin))] for k in (1, -1)]
    return f'<circle class="sight" cx="{a[0]:g}" cy="{a[1]:g}" r="{a[2]:g}"/><path class="sight" d="' + ''.join('M{:.1f} {:.1f}L{:.1f} {:.1f}'.format(*e) for e in ends) + '"/>'


def crosses(a, b):
    """Whether two straight lines, each a pair of points, cross."""
    turn = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return turn(*a, b[0]) * turn(*a, b[1]) < 0 and turn(*b, a[0]) * turn(*b, a[1]) < 0


def untangle(ends, tips):
    """Which tip each end is joined to, so that no two straight lines cross: start in order and swap any two that do.
    Every swap makes the lines shorter together, so it ends. A tip of None (nothing to point at) keeps its place."""
    order, moved = list(range(len(ends))), True
    while moved:
        moved = False
        for i in range(len(ends)):
            for j in range(i + 1, len(ends)):
                a, b = tips[order[i]], tips[order[j]]
                if a and b and crosses((ends[i], a), (ends[j], b)):
                    order[i], order[j], moved = order[j], order[i], True
    return order


def chip(site, m, x, y):
    n = site['lab']['number'][m['slug']]
    return (f'<a class="chip" href="/lab/{m["slug"]}/" data-lab-dot="{m["slug"]}" transform="translate({x:g} {y:g})" aria-label="Lesson {n}: {esc(m["title"])}">'
            f'<rect x="{-CHIP / 2:g}" y="{-ROW / 2:g}" width="{CHIP}" height="{ROW}"/><circle r="15.5"/><path d="M0 -15.5A15.5 15.5 0 0 0 0 15.5Z"/><text y="5.3">{n}</text></a>')


def body_figure(site, lessons):
    """The course's map: the body with a line to each part a lesson teaches and the lessons' numbers at its end. On a
    phone, and on a tablet, where a number is too small to press, the parts are named instead, and each name opens the
    list of its lessons."""
    lab = site['lab']
    atlas = lab['atlas']
    art = f'/lab/kit/atlas/body.svg?v={stamp(site["root"], "/lab/kit/atlas/body.svg")}'
    # A lesson the syllabus has not placed, or placed somewhere nobody drew, is numbered beside the figure instead.
    drawn, here = {p['id'] for p in atlas['places']}, {}
    for m in lessons:
        here.setdefault(m.get('place') if m.get('place') in drawn else None, []).append(m)
    places = [p for p in atlas['places'] if p['id'] in here]

    def label(p, x, y, lead, side, wide):
        """One place: its name, its numbers (in rows of what fits) and its line. (x, y) is the end nearest the body."""
        mods = here[p['id']]
        beside = side != 'over' and len(p['name']) * NAME + 8 + len(mods) * CHIP <= wide
        per = len(mods) if beside else max(1, wide // CHIP)
        rows = [mods[i:i + per] for i in range(0, len(mods), per)]
        height = 44 if beside else 24 + ROW * len(rows)
        sign = -1 if side == 'left' else 1
        top = y - height / 2
        out = []
        for r, row in enumerate(rows):
            cy = y if beside else top + 24 + ROW * (r + .5)
            for i, m in enumerate(row):
                k = i if sign > 0 else len(row) - 1 - i
                out.append(chip(site, m, round(x + sign * (k + .5) * CHIP, 1), round(cy, 1)))
        tx, ty = (x + sign * (len(mods) * CHIP + 7), y + 5.5) if beside else (x + sign * 3, top + 17)
        name = f'<text class="name{" end" if sign < 0 else ""}" x="{tx:g}" y="{ty:.1f}">{esc(p["name"])}</text>'
        ax, ay = p['at']
        return f'<g class="at">{lead(ax, ay)}<circle class="tip" cx="{ax:g}" cy="{ay:g}" r="3.5"/>{name}{"".join(out)}</g>'

    def bent(x, y, sign):
        # level from the label, then down or up to the place at 45 degrees where there is room for it
        def go(ax, ay):
            ex = ax + sign * abs(ay - y)
            via = f'L{ex:g} {y:g}' if (x - ex) * sign > 0 else ''
            return f'<path class="lead" d="M{x:g} {y:g}{via}L{ax:g} {ay:g}"/>'
        return go

    marks = []
    for side, x, top, bottom, wide in (('left', LEFT, 10, 790, LEFT - 4), ('right', RIGHT, 10, 478, 380)):
        mine = sorted((p for p in places if p['side'] == side), key=lambda p: p['at'][1])
        sizes = [ROW if len(p['name']) * NAME + 8 + len(here[p['id']]) * CHIP <= wide else 24 + ROW * -(-len(here[p['id']]) // (wide // CHIP)) for p in mine]
        for p, y in zip(mine, spread([p['at'][1] for p in mine], sizes, top, bottom)):
            y = round(y, 1)
            marks.append(label(p, x, y, bent(x + (4 if side == 'left' else -4), y, -1 if side == 'left' else 1), side, wide))
    for p in (p for p in places if p['side'] == 'cell'):
        x, y, how = p['seat']
        if how == 'over':       # the numbers under the name, the line from whichever edge faces the cell
            start = (x + 60, y + 35) if y < atlas['lens']['y'] - atlas['lens']['r'] else (x - 5, y + 11)
        else:
            start = (x + 40, y - 17)
        marks.append(label(p, x, y, lambda ax, ay, s=start: f'<path class="lead" d="M{s[0]:g} {s[1]:g}L{ax:g} {ay:g}"/>', how, 300 if y < atlas['lens']['y'] - atlas['lens']['r'] else 114 if how == 'over' else 300))
    loose = here.get(None, [])
    if loose:
        marks.append('<g class="at"><text class="name" x="559" y="26">Newest</text>' + ''.join(chip(site, m, RIGHT + 90 + (i % 8) * CHIP, 20 + ROW * (i // 8)) for i, m in enumerate(loose)) + '</g>')
    lens = atlas['lens']
    wide = f"""<svg class="atlas-wide" viewBox="0 0 {atlas['w']} {atlas['h']}" role="group" aria-label="The body, with the number of each lesson at the part it teaches">
      <image href="{art}" width="{atlas['w']}" height="{atlas['h']}"/>{sight(tuple(lens['from'][k] for k in 'xyr'), (lens['x'], lens['y'], lens['r']))}{''.join(marks)}</svg>"""

    # Where a number is too small to press, the parts by name: down one side on a phone, down both on a tablet.
    parts = []
    for o in atlas['organs']:
        mods = [m for p in atlas['places'] if p['organ'] == o['name'] for m in here.get(p['id'], [])]
        if mods:
            parts.append((o['name'], o['at'], sorted(mods, key=lambda m: lab['number'][m['slug']])))
    if loose:
        parts.append(('Newest', None, loose))
    key_of = lambda name: 'at-' + re.sub(r'[^a-z]+', '-', name.lower())
    cx, cy, cw, ch = atlas['crop']

    def named(cls, w, h, body, glass, sides):
        """body (x, y, height) and glass (x, y, r) place the two pictures; sides are the columns of names: (the line's
        end, where the names start, how wide, which way, the parts)."""
        bx, by, bh = body
        k = bh / ch
        seen = lambda p: (bx + (p[0] - cx) * k, by + (p[1] - cy) * k)
        rows = []
        for x, tx, wide, way, mine in sides:
            step = h / len(mine)
            slots = [round((i + .5) * step, 1) for i in range(len(mine))]
            tips = [None if at is None else (glass[0] + way * glass[2] * .97, glass[1]) if at[0] > cx + cw else seen(at) for _n, at, _m in mine]
            for y, i in zip(slots, untangle([(x, y) for y in slots], tips)):
                name, _at, mods = mine[i]
                line = f'<path class="lead" d="M{x:g} {y:g}L{tips[i][0]:.1f} {tips[i][1]:.1f}"/><circle class="tip" cx="{tips[i][0]:.1f}" cy="{tips[i][1]:.1f}" r="2.5"/>' if tips[i] else ''
                left = tx if way > 0 else tx - wide
                rows.append(f'<a class="part-of-body" href="#{key_of(name)}">{line}<rect x="{left:g}" y="{y - step / 2:.1f}" width="{wide:g}" height="{step:.1f}"/>'
                            f'<text{"" if way > 0 else " class=" + chr(34) + "end" + chr(34)} x="{tx + 5 * way:g}" y="{y + 5:g}">{esc(name)}<tspan class="count" dx="8">{len(mods)}</tspan></text></a>')
        gx, gy, gr = glass
        r = lens['r'] + 2
        small = (*seen((lens['from']['x'], lens['from']['y'])), 5)
        return f"""<svg class="{cls}" viewBox="0 0 {w:g} {h:g}" role="group" aria-label="The body, by part">
      <svg x="{bx:g}" y="{by:g}" width="{cw * k:.1f}" height="{bh:g}" viewBox="{cx} {cy} {cw} {ch}"><image href="{art}" width="{atlas['w']}" height="{atlas['h']}"/></svg>
      <svg x="{gx - gr:g}" y="{gy - gr:g}" width="{2 * gr:g}" height="{2 * gr:g}" viewBox="{lens['x'] - r} {lens['y'] - r} {2 * r} {2 * r}"><image href="{art}" width="{atlas['w']}" height="{atlas['h']}"/></svg>{sight(small, (gx, gy, gr - 1)) if len(sides) > 1 else ''}{''.join(rows)}</svg><!-- {cls} -->"""

    tall = max(500, 44 * len(parts) + 4)
    narrow = named('atlas-narrow', 343, tall, (0, 0, 404), (83, 455, 37), [(184, 184, 159, 1, parts)])
    middle = cx + cw / 2 - 8
    west = [p for p in parts if p[1] and p[1][0] < middle]
    mid = named('atlas-mid', 744, 600, (190, 0, 600), (498, 534, 54), [(172, 172, 172, -1, west), (558, 558, 186, 1, [p for p in parts if p not in west])])
    panels = []
    for name, _at, mods in parts:
        items = ''.join(f"""<li><a href="/lab/{m['slug']}/" data-lab-dot="{m['slug']}" title="Lesson {lab['number'][m['slug']]}: {esc(m['title'])}"><span class="pic">{lesson_picture(site, m)}</span><b>{lab['number'][m['slug']]}</b><span>{esc(m['title'])}</span></a></li>""" for m in mods)
        panels.append(f'<section class="organ" id="{key_of(name)}" aria-label="{esc(name)}"><h2 class="lbl">{esc(name)}</h2><ol>{items}</ol></section>')
    return f"""<figure class="atlas" data-lab-atlas>
      {wide}
      {mid}
      {narrow}
      <div>{''.join(panels)}</div>
      <figcaption class="lbl map-key"><span><i class="dot"></i>not started</span><span><i class="dot is-wake"></i>started</span><span><i class="dot is-yes"></i>every step seen</span></figcaption>
    </figure>"""


def render_lab(site):
    lab = site['lab']
    r = site['record']
    shipped = [m for m in lab['mods'] if m['slug'] in lab['by']] + lab['extra']
    total = len(shipped)
    # The units, then whatever shipped since the units were set: one shape for both, in the index and in the list.
    sections = [(f'Unit {i + 1}', g['unit']['id'], g['unit']['title'], esc(g['unit'].get('summary') or ''), g['mods']) for i, g in enumerate(lab['groups'])]
    if lab['extra']:
        sections.append(('Newest', 'more', 'Added since the units were set', told(site, 'lab_newest'), lab['extra']))
    index, units = [], []
    for label, uid, title, summary, mods in sections:
        ready = [m for m in mods if m['slug'] in lab['by']]
        coming = [m for m in mods if m['slug'] not in lab['by']]
        mins = sum(lab['facts'][m['slug']]['plan']['minutes'] for m in ready)
        count = ', '.join(x for x in (f"{len(ready)} lesson{'' if len(ready) == 1 else 's'}" if ready else '', f'{len(coming)} to come' if coming else '') if x)
        index.append(f'<li><a href="#{uid}"><small>{label.replace("Unit ", "")}</small><span>{esc(title)}<em>{count}</em></span></a></li>')
        planned = f"""<details class="planned"><summary>{len(coming)} more to come</summary><ol>
      {''.join(lesson_row(site, m, lab['number'][m['slug']]) for m in coming)}</ol></details>""" if coming else ''
        units.append(f"""<section class="unit" id="{uid}" aria-labelledby="unit-{uid}">
    <header class="unit-head pair">
      <div><p class="lbl">{label} · {count}{' · ' + duration(mins) if mins else ''}</p>
      <h2 id="unit-{uid}">{esc(title)}</h2></div>
      {f'<p class="say-s">{summary}</p>' if summary else ''}
    </header>
    <ol class="lessons">
      {''.join(lesson_row(site, m, lab['number'][m['slug']]) for m in ready)}
    </ol>{planned}
  </section>""")
    steps = json.dumps({a['slug']: lab['facts'][a['slug']]['step_of'] for a in lab['apps']}, separators=(',', ':')).replace('<', '\\u003c')
    root = site['root']
    title = 'The Lab · ' + r['site']['name']
    description = (f"The Lab: a course in core medicine in {word(lab['n_units'])} units, taught one picture at a time. Step-by-step visual lessons in plain "
                   'language, each with goals, predictions, a quiz and a summary. Educational only, not for clinical use.')
    course_js = ''.join(f'<link rel="modulepreload" href="/lab/kit/{n}.js">' for n in ('progress', 'quiz'))
    page_head = head(site, title, description, '/lab/', more=(
        f'\n<link rel="stylesheet" href="/v5/lab.css?v={stamp(root, "/v5/lab.css")}">\n{course_js}\n<script type="module" src="/lab/kit/course.js?v={stamp(root, "/lab/kit/course.js")}"></script>'))
    return f"""{page_head}
</head>
<body>
<a class="skip" href="#course">Skip to the lessons</a>
<main class="wrap" id="top">
  {bar(site)}
  <header class="mast lab-mast">
    <div class="lab-say">
      <p class="lbl">A course in core medicine · since {month(lab['first'])}</p>
      <h1>The Lab</h1>
      <p class="lede">{told(site, 'lab_lede')}</p>
      <div class="resume" data-lab-resume></div>
    </div>
    {body_figure(site, shipped)}
  </header>
  <section class="lab-facts pair" aria-label="About the course">
    <dl class="facts">
      <div><dt>Lessons</dt><dd>{total}</dd></div>
      <div><dt>Units</dt><dd>{lab['n_units']}</dd></div>
      <div><dt>To work through</dt><dd>{duration(lab['minutes']).replace('about ', '')}</dd></div>
      <div><dt>Practice questions</dt><dd>{lab['n_quiz'] + lab['n_checks']}</dd></div>
    </dl>
    <p class="say-s">{told(site, 'lab_rules')}</p>
  </section>
  <nav class="unit-index" aria-label="Units">
    <ol>{''.join(index)}</ol>
  </nav>
  <div id="course">
  {''.join(units)}
  </div>
  <section class="sec review pair" id="review" aria-labelledby="review-h">
    <header class="unit-head">
      <h2 id="review-h">Mixed review</h2>
      <p class="say-s">{told(site, 'lab_review')}</p>
    </header>
    <div class="review-box" data-lab-review><button class="btn" type="button" data-lab-review-start>Start a mixed review</button></div>
  </section>
  <script type="application/json" id="lab-steps">{steps}</script>
</main>
{foot(site)}
{palette(index_entries(site))}
</body>
</html>
"""


# ---------------------------------------------------------------- not found, sitemap

def render_404(site):
    r = site['record']
    worlds = ''.join(f'<a class="go" href="/#{c["id"]}">{c["id"]}. {esc(c["name"])}</a>' for c in r['chapters'])
    return f'''{head(site, 'Nothing at this address · ' + r['site']['name'], 'There is no page at this address on seansooch.dev.', None)}
<meta name="robots" content="noindex">
</head>
<body>
<a class="skip" href="#top">Skip to the page</a>
<main class="wrap" id="top">
  {bar(site)}
  <section class="mast pair">
    <div>
      <p class="lbl">404</p>
      <h1>Nothing at this address</h1>
      <p class="lede">{told(site, 'lost')}</p>
    </div>
    <aside>
      <p class="lbl">Where things are</p>
      <p class="lost-links"><a class="go" href="/">The front page</a><a class="go" href="/lab/">The Lab</a><a class="go" href="/record/#editions">Editions</a></p>
      <p class="lbl">The chapters</p>
      <p class="lost-links">{worlds}</p>
    </aside>
  </section>
</main>
{foot(site)}
{palette(index_entries(site))}
</body>
</html>
'''


def render_sitemap(site):
    """Every address, each built page dated by the newest day the record or the ledger gives for what it shows
    (the record page: the edition and its counts).
    Google reads <lastmod> to decide what to crawl again (it ignores changefreq and priority), so a page whose date
    moves is fetched again soon. Only days that are written down are used, never the day of the build: the
    sitemap is the same bytes from the same record. The home page's day leaves the ledger out, so a lesson
    shipping moves the Lab's dates and not the front page's, as with the page itself (see verdicts)."""
    r, ed, lab = site['record'], site['record']['edition'], site['lab']
    g = r.get('guidance') or {}
    home = [ed['issued'], ed['counted'], g.get('published')] + [d for t in g.get('timeline', []) for d in (t.get('published'), t.get('checked'))]
    home += [e.get('date') for w in r['works'] for e in w.get('editions', [])]
    lessons = [(a['slug'], max([a['date']] + [v.get('date') for v in a.get('revisions') or [] if isinstance(v, dict) and real_day(v.get('date'))]))
               for a in lab['apps']]
    rows = [('/', max(d for d in home if real_day(d))), ('/record/', max(ed['issued'], ed['counted'])), ('/two-stories/', ed['issued']), ('/status/', None)] + [('/astra/', None), ('/astra/record/', None)] + [(p, None) for p in ELSEWHERE]
    rows += [('/lab/', max((d for _, d in lessons), default=None))] + [(f'/lab/{s}/', d) for s, d in lessons]
    body = '\n'.join(f'  <url><loc>{ORIGIN}{p}</loc>' + (f'<lastmod>{d}</lastmod>' if d else '') + '</url>' for p, d in rows)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}\n</urlset>\n'


# ---------------------------------------------------------------- writing

def pages(site):
    out = {
        'index.html': render_home(site),
        'astra/index.html': render_notebook(site),
        'record/index.html': render_record(site),
        'astra/record/index.html': render_astra_record(site),
        'two-stories/index.html': render_essay(site),
        'lab/index.html': render_lab(site),
        'status/index.html': render_status(site),
        'status/works.json': works_json(site),
        '404.html': render_404(site),
        'sitemap.xml': render_sitemap(site),
    }
    # No two elements of a page share an id. A film or a unit named after one of the page's own parts (its index
    # data, say) would otherwise be found in that part's place by the page's script.
    for p, text in out.items():
        if not p.endswith('.html'):
            continue
        twice = sorted(i for i, n in Counter(re.findall(r'\sid="([^"]*)"', text)).items() if n > 1)
        if twice:
            raise ValueError(f'{p} would have two elements with the id {twice[0]!r}: rename the work, paper, film, part or unit that takes it')
    return out


def verdicts(site, out):
    """Each page on disk that is not what the builder writes, and what puts it right:
      'lab'      one of the Lab's pages: a lesson's own deploy rewrites those (--lab), and no other page reads the ledger;
      'edition'  anything else: the record, the design or the builder has changed since, or a page was edited by hand or
                 came from somewhere else. Only a full build puts that right, so the Lab's build cannot pass any of it."""
    return {p: 'lab' if p in LAB_PAGES else 'edition' for p, text in out.items()
            if not (site['root'] / p).is_file() or (site['root'] / p).read_text(encoding='utf-8') != text}


def main(argv, root=ROOT):
    unknown = [a for a in argv if a not in ('--lab', '--check')]
    if unknown:
        print(f"usage: build.py [--lab] [--check]   (unknown: {' '.join(unknown)})", file=sys.stderr)
        return 2
    site = load(root)
    out = pages(site)
    if '--lab' in argv:
        out = {p: out[p] for p in LAB_PAGES}
    found = verdicts(site, out)
    if '--check' in argv:
        says = {'lab': "stale: {} (not what the builder writes from the Lab's ledger)",
                'edition': 'stale: {} (the record, the design or the builder has changed since it was written, or it was edited by hand)'}
        for p, why in found.items():
            print(says[why].format(p))
        if found:
            print('run: python3 tools/build.py --lab, then commit' if set(found.values()) == {'lab'} else 'run: python3 tools/build.py, then commit')
        return 1 if found else 0
    for p in found:
        (root / p).parent.mkdir(parents=True, exist_ok=True)
        (root / p).write_text(out[p], encoding='utf-8')
    lab = site['lab']
    print(f"built {len(out)} pages ({len(found)} changed): {len(site['record']['works'])} works, {lab['n_lessons']} lessons in {lab['n_units']} units, "
          f"{len(site['plates'])} plates")
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except ValueError as stop:      # a record, ledger or manifest that cannot be set safely: say which, and build nothing
        sys.exit(f'build.py: {stop}')
    except (KeyError, TypeError, AttributeError) as stop:      # one that is the wrong shape altogether
        sys.exit(f'build.py: the record, the ledger or the manifest is not the shape the pages need ({type(stop).__name__}: {stop})')
