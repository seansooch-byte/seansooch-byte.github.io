// seansooch.dev, Vol. 05 "Travertine". Behaviour for every edition page; the pages are written by tools/build.py.
//
// Expected behaviour:
//   - Chapters: the front page shows its index or one chapter, whichever the address names, and Back goes back. The page
//     starts at its top, the title follows, and the chapter's heading takes the focus. Where the browser can, the numeral
//     pressed in the index becomes the one the chapter opens with (not for a reader who asked for less motion).
//   - Rooms: in a wide window one room is always open, its picture at the left of the list. In a narrow one a room opens
//     under its own line, the line stays under the finger, and pressing it again closes it. The address follows without
//     filling the history, so an open room can be copied, kept and sent. The up and down arrows move along a list.
//   - Asking: on the record page each address in #probes is asked once from this tab (an opaque fetch with no cookies
//     and no referrer, stopped as soon as the host answers, so no page is downloaded). A host that has to wake reads
//     "waking" after four seconds and gets ninety; the rest get twenty. "Ask them all again" repeats it.
//   - Telling: "Plain language" switches every sentence that has two tellings, on every page, and is remembered.
//   - Ground: the foot of every page sets it (ivory, night, USA). It is remembered, and the browser's own bar follows.
//   - Thirty days: where a page carries #status, the status Worker's JSON fills the /status/ page (a mark a day for each
//     address, full height when every check answered) and the record's 30-day column. If it does not answer, nothing
//     else is held up.
//   - Films open in a dialog and stop when it closes.
//   - Index: "/" opens it anywhere outside a text field; typing filters every entry by title and keyword; arrows
//     move, Enter opens, Escape closes. No lesson is typed into its data: the first time it opens it reads the
//     Lab's ledger, so a lesson shipped after the page was built is found on every page.
//   - The Lab: the number of lessons in its room on the front page, and the lessons in the record's printed index, are
//     read from the same ledger. An entry that is not a lesson (a slug that is not plain words, a day that does not
//     exist, a title that is not text) is left out, and a title is only ever set as text.
//   - AMA guidance: two tabs, the framework open first and the timeline beside it. Arrows move between them;
//     a link to #guidance-timeline (or #guidance-framework) opens that tab. Without scripts both panels show.
//   - Nothing here is needed to read the page: without it every chapter, picture, link and sentence is still there.
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var store = function (k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* not kept */ } };
  var SVG = 'http://www.w3.org/2000/svg';

  // The other view of the same page, at the place the reader is on.
  function syncViews() {
    $$('.foot a[data-edition=astra]').forEach(function (a) { a.href = (location.pathname.indexOf('/record/') === 0 ? '/astra/record/' : '/astra/') + (location.pathname === '/' || location.pathname.indexOf('/record/') === 0 ? location.hash : ''); });
  }
  syncViews();
  addEventListener('hashchange', syncViews);

  /* ---------- telling and theme ---------- */
  function drawVoice() {
    var plain = root.getAttribute('data-voice') === 'plain';
    $$('[data-voice-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', String(plain)); });
  }
  $$('[data-voice-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var plain = root.getAttribute('data-voice') !== 'plain';
      root.setAttribute('data-voice', plain ? 'plain' : 'tech');
      store('voice', plain ? 'plain' : null);
      drawVoice();
    });
  });
  drawVoice();

  // The browser's own bar takes the ground's colour. "light" is the store's word for ivory: the Astra view reads the same
  // store, and calls its own light ground that.
  var chrome = $$('meta[name="theme-color"]');
  function drawTheme() {
    var t = root.getAttribute('data-theme') || 'light';
    $$('[data-theme-set]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-set') === t)); });
    chrome.forEach(function (m) { m.setAttribute('content', getComputedStyle(root).getPropertyValue('--ground').trim()); });
  }
  $$('[data-theme-set]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.getAttribute('data-theme-set');
      if (t === 'light') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
      store('theme', t);
      drawTheme();
    });
  });
  drawTheme();

  /* ---------- asking every address ---------- */
  var probes = [];
  try { probes = JSON.parse(($('script#probes') || {}).textContent || '[]'); } catch (e) { probes = []; }
  var answers = {};
  var STATES = ['asking', 'wake', 'yes', 'no'];
  var STATE = { asking: 'asking', wake: 'waking', no: 'no answer', yes: 'answered' };

  function show(id, state, ms) {
    answers[id] = { state: state, ms: ms };
    $$('[data-dot="' + id + '"]').forEach(function (d) { STATES.forEach(function (s) { d.classList.toggle('is-' + s, s === state); }); });
    $$('[data-ms="' + id + '"]').forEach(function (el) { el.textContent = state === 'yes' ? ms + ' ms' : ''; });
    $$('[data-state="' + id + '"]').forEach(function (el) { el.textContent = STATE[state]; });
  }

  function tally() {
    var yes = [], slow = null;
    probes.forEach(function (p) {
      var a = answers[p.id];
      if (!a || a.state !== 'yes') return;
      yes.push(p);
      if (!slow || a.ms > answers[slow.id].ms) slow = p;
    });
    var quick = yes.filter(function (p) { return !p.wake; }).map(function (p) { return answers[p.id].ms; }).sort(function (a, b) { return a - b; });
    var median = quick.length ? (quick.length % 2 ? quick[(quick.length - 1) / 2] : Math.round((quick[quick.length / 2 - 1] + quick[quick.length / 2]) / 2)) : null;
    $$('[data-answered]').forEach(function (el) { el.textContent = String(yes.length); });
    $$('[data-median]').forEach(function (el) { el.textContent = median === null ? '…' : median + ' ms'; });
    $$('[data-slowest]').forEach(function (el) { el.textContent = slow ? answers[slow.id].ms + ' ms' : '…'; });
    if (slow) {
      var name = ($('th a[href="/#' + slow.id + '"]') || {}).textContent || slow.id;      // its row in the record's table
      $$('[data-slowest-name]').forEach(function (el) { el.textContent = name + (slow.wake ? ', which had to wake' : ''); });
    }
  }

  function ask(p) {
    show(p.id, 'asking');
    var t0 = performance.now(), ctl = new AbortController(), settled = false;
    var limit = setTimeout(function () { ctl.abort(); }, p.wake ? 90000 : 20000);
    var waking = p.wake ? setTimeout(function () { if (!settled) show(p.id, 'wake'); }, 4000) : 0;
    return fetch(p.url, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal })
      .then(function () { settled = true; show(p.id, 'yes', Math.max(1, Math.round(performance.now() - t0))); ctl.abort(); })
      .catch(function () { settled = true; show(p.id, 'no'); })
      .then(function () { clearTimeout(limit); clearTimeout(waking); tally(); });
  }

  function askAll() {
    if (!probes.length) return;
    var at = new Date();
    $$('[data-asked]').forEach(function (el) {
      el.textContent = 'in your browser, at ' + at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    });
    answers = {};
    tally();
    probes.forEach(ask);
  }
  $$('[data-ask]').forEach(function (b) { b.addEventListener('click', askAll); });
  if (probes.length) {
    if (doc.readyState === 'complete') askAll(); else addEventListener('load', askAll);
  }

  /* ---------- thirty days of answers ---------- */
  // The status Worker (workers/status) asks every address every five minutes and keeps thirty days. Its JSON fills
  // the /status/ page and the 30-day column on the record page.
  // If it does not answer, those places say so; the probe from this tab is not affected.
  var status = null;
  try { status = JSON.parse(($('script#status') || {}).textContent || 'null'); } catch (e) { status = null; }
  function pct(x) {
    if (x === null || x === undefined) return 'no record';
    var p = x * 100;
    return (p === 100 ? '100' : p >= 99.95 ? '99.9' : p.toFixed(p >= 99 ? 2 : 1)) + '%';
  }
  // Thirty days as thirty marks: full height when every check of a day answered, shorter by the share that did not (a
  // tenth of a day unanswered is a quarter of the height), and nothing on a day with no record.
  function marks(days, daily) {
    var svg = doc.createElementNS(SVG, 'svg'), title = doc.createElementNS(SVG, 'title'), good = '', bad = '', said = [];
    daily.forEach(function (c, i) {
      if (!c || !c[1]) return;
      var lost = 1 - c[0] / c[1], y = (24 * Math.min(1, lost / 0.1)).toFixed(1), mark = 'M' + (i + .14) + ' ' + y + 'h.72V32h-.72z';
      if (lost > 0) { bad += mark; said.push(days[i] + ', ' + c[0] + ' of ' + c[1] + ' answered'); } else good += mark;
    });
    title.textContent = said.length ? 'Checks went unanswered on: ' + said.join('; ') : 'Every check on record answered';
    svg.setAttribute('viewBox', '0 0 ' + daily.length + ' 32');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    svg.append(title);
    [[good, ''], [bad, 'bad']].forEach(function (x) {
      var path = doc.createElementNS(SVG, 'path');
      path.setAttribute('d', x[0] || 'M0 0');
      if (x[1]) path.setAttribute('class', x[1]);
      svg.append(path);
    });
    return svg;
  }
  function when(t) {
    var d = new Date(t * 1000);
    return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function drawStatus(s) {
    var upNow = 0, named = {};
    s.works.forEach(function (w) {
      named[w.id] = w.name;
      if (w.now && w.now.ok) upNow++;
      $$('[data-spark="' + w.id + '"]').forEach(function (el) {
        el.replaceChildren(marks(s.days, w.daily));
      });
      $$('[data-up-pct="' + w.id + '"]').forEach(function (el) { el.textContent = pct(w.uptime.d30); });
      $$('[data-up-7="' + w.id + '"]').forEach(function (el) { el.textContent = pct(w.uptime.d7); });
      $$('[data-up-24="' + w.id + '"]').forEach(function (el) { el.textContent = pct(w.uptime.h24); });
      $$('[data-up-ms="' + w.id + '"]').forEach(function (el) { el.textContent = w.ms24 === null ? 'n/a' : w.ms24 + ' ms'; });
      $$('[data-now="' + w.id + '"]').forEach(function (el) {
        el.classList.toggle('is-yes', !!w.now && w.now.ok); el.classList.toggle('is-no', !!w.now && !w.now.ok);
        el.title = w.now ? (w.now.ok ? 'up' : 'down: ' + (w.now.err || 'no answer')) + ', ' + when(w.now.at) : 'not checked yet';
      });
    });
    $$('[data-up-now]').forEach(function (el) { el.textContent = String(upNow); });
    $$('[data-overall]').forEach(function (el) { el.textContent = pct(s.overall); });
    $$('[data-checked]').forEach(function (el) { el.textContent = s.checked ? 'last checked ' + when(s.checked) + ', your time' : 'not checked yet'; });
    $$('[data-fails]').forEach(function (list) {
      list.textContent = '';
      if (!s.failures.length) {
        var none = doc.createElement('li');
        none.className = 'lbl';
        none.textContent = 'None in the record. Every check answered.';
        list.appendChild(none);
      }
      s.failures.forEach(function (f) {
        var li = doc.createElement('li'), name = doc.createElement('a'), why = doc.createElement('span');
        name.href = '#s-' + f.work;
        name.textContent = named[f.work] || f.work;
        why.className = 'lbl';
        why.textContent = when(f.at) + ' · ' + (f.err || 'no answer');
        li.appendChild(name);
        li.appendChild(why);
        list.appendChild(li);
      });
    });
    $$('[data-status-msg]').forEach(function (el) { el.textContent = ''; });
  }
  function statusFailed() {
    $$('[data-status-msg]').forEach(function (el) { el.textContent = 'The status record did not answer just now. Try again in a minute.'; });
    $$('[data-up-pct],[data-up-7],[data-up-24],[data-up-ms],[data-up-now],[data-overall]').forEach(function (el) { if (el.textContent === '…') el.textContent = 'n/a'; });
    $$('[data-fails]').forEach(function (list) { list.textContent = ''; });
  }
  if (status && status.api) {
    fetch(status.api, { credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then(function (s) { if (!s || !Array.isArray(s.works)) throw new Error('shape'); drawStatus(s); })
      .catch(statusFailed);
  }

  /* ---------- the index, its chapters and their rooms ---------- */
  var chapters = (root.getAttribute('data-chapters') || '').split(',').map(function (c) { return c.split(' '); });
  var moved = (root.getAttribute('data-moved') || '').split(' ');
  var narrow = matchMedia('(max-width:800px)'), still = matchMedia('(prefers-reduced-motion:reduce)'), name = doc.title;

  function named() { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ''; /* not an address this page made */ } }
  // The room whose line, or whose place, an address names.
  function roomOf(id) { var el = id && doc.getElementById(id); return el && el.parentNode.classList.contains('rooms') ? el : null; }
  function openRoom(li, on) {
    $$('.rooms > li', li.closest('.chapter')).forEach(function (other) {
      var is = other === li && on;
      other.classList.toggle('is-on', is);
      $('.room', other).setAttribute('aria-expanded', String(is));
    });
    if (li.id === 'lab') countLessons();
  }
  // Whatever the address names: the index, a chapter, or a chapter with one of its rooms open.
  function go(first) {
    var id = named(), li = roomOf(id);
    // An anchor the home page gave up to the record page (boot.js sends a fresh load on; this catches a hash changed here).
    if (id && moved.indexOf(id) > -1) { location.replace('/record/#' + id); return; }
    var holds = chapters.filter(function (c) { return id && c.indexOf(id) > -1; })[0], to = holds ? holds[0] : 'top', from = root.getAttribute('data-at');
    var numeral = function (at, chapter) { return at === 'top' ? $('.front nav a[href="#' + chapter + '"] b') : $('#' + at + ' h2 i'); };
    var draw = function () {
      root.setAttribute('data-at', to);
      if (li) openRoom(li, true);
      doc.title = to === 'top' ? name : 'Sean Sooch · ' + $('#' + to).getAttribute('data-name');
    };
    var land = function () {
      if (li && narrow.matches) li.scrollIntoView(); else scrollTo(0, 0);
      if (!first) (to === 'top' ? $('.front nav a[href="#' + from + '"]') || $('.front nav a') : li && !narrow.matches ? $('.room', li) : $('#' + to + ' h2')).focus({ preventScroll: true });
    };
    if (first || from === to || still.matches || !doc.startViewTransition) { draw(); if (!first || li) land(); return; }
    var pair = from === 'top' || to === 'top' ? [numeral(from, to), numeral(to, from)] : [];
    if (pair[0]) pair[0].style.viewTransitionName = 'numeral';
    var turn = doc.startViewTransition(function () {
      draw();
      land();
      if (pair[0]) { pair[0].style.viewTransitionName = ''; pair[1].style.viewTransitionName = 'numeral'; }
    });
    turn.ready.catch(function () { /* a reader who turns the page again before it has turned skips the motion, not the page */ });
    turn.finished.finally(function () { if (pair[1]) pair[1].style.viewTransitionName = ''; });
  }
  if (root.hasAttribute('data-chapters')) {
    history.scrollRestoration = 'manual';
    addEventListener('hashchange', function () { go(false); });
    $$('.room').forEach(function (line) {
      var li = line.parentNode, picture = $('.shot img', li);
      line.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        var was = line.getBoundingClientRect().top;
        openRoom(li, !(narrow.matches && li.classList.contains('is-on')));
        // A room above that closes would carry this line away from the finger that pressed it.
        if (narrow.matches) scrollBy(0, line.getBoundingClientRect().top - was);
        history.replaceState(null, '', '#' + li.id);
        syncViews();
      });
      // The picture is asked for when a reader comes near its line, so it is there when they choose it.
      ['pointerenter', 'focus'].forEach(function (near) { line.addEventListener(near, function () { if (picture) picture.loading = 'eager'; }, { once: true }); });
    });
    $$('.rooms, .front nav').forEach(function (list) {
      list.addEventListener('keydown', function (e) {
        var step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0, lines = $$('.room, .front nav > a').filter(function (a) { return list.contains(a); }), i = lines.indexOf(doc.activeElement);
        if (step && i > -1 && lines[i + step]) { e.preventDefault(); lines[i + step].focus(); }
      });
    });
  }

  /* ---------- films ---------- */
  var film = $('#film-dialog');
  if (film && film.showModal) {
    var video = $('video', film);
    $$('[data-film]').forEach(function (b) {
      b.addEventListener('click', function () {
        $('#film-title', film).textContent = b.getAttribute('data-title') || '';
        if (b.getAttribute('data-poster')) video.poster = b.getAttribute('data-poster'); else video.removeAttribute('poster');
        video.src = b.getAttribute('data-film');
        film.showModal();
        var playing = video.play();
        if (playing && playing.catch) playing.catch(function () { /* the reader presses play */ });
      });
    });
    film.addEventListener('close', function () { video.pause(); video.removeAttribute('src'); video.load(); });
    film.addEventListener('click', function (e) { if (e.target === film) film.close(); });
    $$('[data-film-close]', film).forEach(function (b) { b.addEventListener('click', function () { film.close(); }); });
  } else {
    // No dialog element: a film opens as a file.
    $$('[data-film]').forEach(function (b) { b.addEventListener('click', function () { location.href = b.getAttribute('data-film'); }); });
  }

  /* ---------- the Lab's ledger ---------- */
  // Lessons ship without these pages being rebuilt, so whatever names a lesson here can be read from the ledger. It
  // is written outside this repo: a slug must be plain words, a date a real day, a title text. Asked once a page.
  var ledger = null;
  function realDay(d) {
    if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    var t = new Date(d + 'T00:00:00Z');
    return !isNaN(t) && t.toISOString().slice(0, 10) === d;
  }
  function lessons() {
    if (!ledger) {
      ledger = fetch('/lab/apps.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (apps) {
        var seen = Object.create(null);
        return (Array.isArray(apps) ? apps : []).filter(function (a) {
          if (!a || typeof a.slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug) || seen[a.slug]) return false;
          if (typeof a.title !== 'string' || !a.title.trim() || !realDay(a.date)) return false;
          return (seen[a.slug] = true);
        }).map(function (a) {
          // The same entry the builder prints in the index: title, address, the words it answers to, where it is.
          return { slug: a.slug, title: a.title, t: a.title + ' (lesson)', h: '/lab/' + a.slug + '/',
            k: 'lab lesson medicine ' + (typeof a.description === 'string' ? a.description : ''), s: 'The Lab' };
        });
      }).catch(function () { return []; });
    }
    return ledger;
  }
  // The order of the index, as the builder sorts it.
  function indexKey(t) { return t.toLowerCase().replace(/^(the|a) /, ''); }

  /* ---------- index ---------- */
  var palette = $('#palette'), entries = [];
  try { entries = JSON.parse(($('script#index-data') || {}).textContent || '[]'); } catch (e) { entries = []; }
  if (palette && palette.showModal && entries.length) {
    var q = $('#palette-q'), list = $('#palette-list'), at = 0, shown = [], asked = false;
    var draw = function () {
      var terms = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      shown = entries.filter(function (e) {
        var hay = (e.t + ' ' + (e.k || '') + ' ' + (e.s || '')).toLowerCase();
        return terms.every(function (t) { return hay.indexOf(t) > -1; });
      }).slice(0, 40);
      at = Math.min(at, Math.max(0, shown.length - 1));
      list.replaceChildren.apply(list, shown.map(function (e, i) {
        var li = doc.createElement('li'), name = doc.createElement('span'), where = doc.createElement('small');
        li.setAttribute('role', 'option');
        li.id = 'palette-' + i;
        li.setAttribute('aria-selected', String(i === at));
        name.textContent = e.t;
        where.textContent = e.s || '';
        li.append(name, where);
        li.addEventListener('click', function () { open(e); });
        return li;
      }));
      q.setAttribute('aria-activedescendant', shown.length ? 'palette-' + at : '');
      var sel = $('[aria-selected=true]', list);
      if (sel) sel.scrollIntoView({ block: 'nearest' });
    };
    var open = function (e) {
      palette.close();
      // An entry leads to a place on this page or to a path on this site, and nowhere else.
      if (/^#[\w-]+$/.test(e.h)) { location.hash = e.h; } else if (/^\/(?![\/\\])[^\\\s]*$/.test(e.h)) location.href = e.h;
    };
    var openPalette = function () {
      if (palette.open) return;
      q.value = '';
      at = 0;
      draw();
      palette.showModal();
      q.focus();
      if (asked || !window.fetch) return;
      asked = true;
      lessons().then(function (found) {
        if (!found.length) return;
        entries = entries.concat(found).sort(function (a, b) { var x = indexKey(a.t), y = indexKey(b.t); return x < y ? -1 : x > y ? 1 : 0; });
        draw();
      });
    };
    q.setAttribute('role', 'combobox');
    q.setAttribute('aria-controls', 'palette-list');
    q.setAttribute('aria-expanded', 'true');
    q.addEventListener('input', function () { at = 0; draw(); });
    q.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { at = Math.min(shown.length - 1, at + 1); draw(); ev.preventDefault(); }
      else if (ev.key === 'ArrowUp') { at = Math.max(0, at - 1); draw(); ev.preventDefault(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); if (shown[at]) open(shown[at]); }
      // A search field spends its first Escape on clearing itself; here one press closes the index, as its foot says.
      else if (ev.key === 'Escape') { ev.preventDefault(); palette.close(); }
    });
    palette.addEventListener('click', function (e) { if (e.target === palette) palette.close(); });
    $$('[data-palette-open]').forEach(function (b) { b.addEventListener('click', openPalette); });
    addEventListener('keydown', function (ev) {
      if (ev.key !== '/' || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var el = doc.activeElement, tag = el && el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el && el.isContentEditable)) return;
      if ($('dialog[open]')) return;
      ev.preventDefault();
      openPalette();
    });
  }

  /* ---------- the lessons, from the ledger ---------- */
  // The Lab's room says how many there are, the first time it is opened.
  var count = $('[data-lessons]');
  function countLessons() {
    if (!count || !count.hidden) return;
    lessons().then(function (found) {
      if (!found.length || !count.hidden) return;
      var li = doc.createElement('li'), n = doc.createElement('b');
      n.textContent = String(found.length);
      li.append(n, ' lessons');
      count.append(li);
      count.hidden = false;
    });
  }
  // The record's printed index: every lesson under its letter, in its alphabetical place.
  var printed = $('.ix-cols');
  function indexLine(e) {
    var key = indexKey(e.t), c = key.charAt(0), letter = c.toUpperCase() !== c.toLowerCase() ? c.toUpperCase() : '#';
    var groups = $$('.ix-g', printed);
    var group = groups.filter(function (g) { return $('h3', g).textContent === letter; })[0];
    if (!group) {
      group = doc.createElement('div');
      group.className = 'ix-g';
      group.append(doc.createElement('h3'));
      group.firstChild.textContent = letter;
      printed.insertBefore(group, groups.filter(function (g) { return $('h3', g).textContent > letter; })[0] || null);
    }
    var line = doc.createElement('a');
    line.className = 'ix';
    line.href = e.h;
    line.textContent = e.t;
    group.insertBefore(line, $$('a.ix', group).filter(function (x) { return indexKey(x.textContent) > key; })[0] || null);
  }
  if (printed && window.fetch) {
    lessons().then(function (found) {
      found.forEach(indexLine);
      $$('[data-ix-n]').forEach(function (el) { el.textContent = String($$('a.ix', printed).length); });
    });
  }

  // AMA guidance: tabs. The framework panel carries is-open from the build; the sheet hides the rest when scripts run.
  var gtabs = $$('[data-gtab]');
  function openTab(tab, focus) {
    gtabs.forEach(function (t) {
      var on = t === tab, panel = doc.getElementById(t.getAttribute('aria-controls'));
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (panel) panel.classList.toggle('is-open', on);
    });
    if (focus) tab.focus();
  }
  gtabs.forEach(function (t, i) {
    t.addEventListener('click', function () { openTab(t); });
    t.addEventListener('keydown', function (e) {
      var step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (step) { e.preventDefault(); openTab(gtabs[(i + step + gtabs.length) % gtabs.length], true); }
    });
  });
  function tabFromHash() {
    var t = gtabs.filter(function (b) { return '#' + b.getAttribute('aria-controls') === location.hash; })[0];
    if (t) { openTab(t); doc.getElementById('guidance').scrollIntoView(); }
  }
  window.addEventListener('hashchange', tabFromHash);
  tabFromHash();
  if (root.hasAttribute('data-chapters')) go(true);      // last, when everything a room may ask for is ready
})();
