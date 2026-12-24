// The front page of seansooch.dev, Vol. 05 "Colonnade": the walk. /v5/colonnade.js draws the place, tools/build.py writes
// the page, and what every page shares (Search, the looks, Plain language, films) is /v5/site.js.
//
// Expected behaviour:
//   - One place at a time: the front, a chapter, or one work of a chapter. A numeral, a panel, an arrow key, a name in a
//     list, Search and an address all ask for it by its address (visit); scrolling comes upon it (where). Either way the
//     reader is stood there by one function (stand), so the page, its title, the bar and the scene cannot disagree. A
//     place that is pressed is a new step in the history, and Back undoes it; a place that is scrolled to only renames
//     the step. Back from a work leaves the reader at its line in the list.
//   - An address is opened where it leads, without a walk. After that the camera walks, unless the reader asked for less
//     motion: then every step is a cut.
//   - In a list, the work under the pointer or the focus is brought to the front panel and its sentence is said. Its name
//     opens the work on the column: the picture, the figures, both tellings, the kept editions. Escape goes back.
//   - Beside the list the scene can be pressed too: a numeral or a panel of another chapter goes there, a panel at the
//     back comes to the front, and the front panel is the way in to the work itself.
//   - Works that have no picture stand on their panel as a printed sheet: their own name and sentence. A film's still is
//     shown whole, between two black bands, with the mark that says it plays; a film whose still did not come has a sheet.
//   - On the front of an upright window each panel carries its chapter's numeral and name across its foot, as the bar has
//     no room for the names on a phone. In a wide window the bar says them, and the panel pointed at lights its own.
//   - A window that is turned, or made another size, keeps the reader at their chapter: on the column as in the scene.
//   - A reader never waits for the scene: the page works while it loads. If it does not open, or later goes for good (the
//     graphics card is lost or cannot hold the picture, the light for another look does not come), "place" is taken off
//     <html>, everything here lets go of the page, and it is read as it is written: every chapter, every work, every
//     picture, from where the reader was.
(() => {
  'use strict';
  const doc = document, root = doc.documentElement;
  root.setAttribute('data-ready', '');
  if (!root.classList.contains('place')) return;
  const $ = (s, e = doc) => e.querySelector(s), $$ = (s, e = doc) => [...e.querySelectorAll(s)];
  const stage = $('.stage'), canvas = $('canvas', stage), end = $('.end'), numerals = $$('.numerals a');
  const chapters = $$('.chapter'), pages = $$('.page'), places = [$('.front'), ...chapters], lists = $$('.works').map(l => $$('.work', l));
  const holds = root.getAttribute('data-chapters').split(',').map(c => c.split(' '));
  const stacked = matchMedia('(max-width:699px),(max-aspect-ratio:1/1)'), tall = matchMedia('(max-aspect-ratio:1/1)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const LAST = chapters.length, title = doc.title;
  const chosen = lists.map(() => 0), turned = lists.map(() => -1);       // in each chapter: the work in front, and the one opened (or none)
  let at = 0, near = null, place = null;
  const over = new AbortController(), on = (what, kind, does, more) => what.addEventListener(kind, does, { signal: over.signal, ...more });      // the walk listens until it is over

  // ---------- where we are ----------
  const px = name => parseFloat(getComputedStyle(root)[name]) || 0;
  // where the column of a chapter begins, for the scene to stand above it or beside it
  const box = i => stacked.matches ? { x: 0, y: px('scrollPaddingTop') } : { x: pages[i - 1].getBoundingClientRect().left, y: 0 };
  function front() { // the first view is the still picture's own: the scene takes over exactly where the sheet has laid it
    const r = $$('.still img', stage).find(i => i.offsetWidth).getBoundingClientRect(), { HOME, STILL } = place.S;
    const [x, y, w] = STILL[tall.matches ? 'tall' : 'wide'], k = r.width / w;
    return { ...place.view(0), f: HOME.f * k, cx: r.left + (HOME.cx - x) * k, cy: r.top + (HOME.cy - y) * k };
  }
  function mark() {
    numerals.forEach((a, j) => { if (j === at - 1) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); a.classList.toggle('is-near', !at && near === j); });
  }
  function stand(i, now) {
    at = i;
    root.setAttribute('data-at', i ? holds[i - 1][0] : 'top');
    doc.title = !i ? title : (turned[i - 1] < 0 ? chapters[i - 1].getAttribute('data-name') : $('h3', lists[i - 1][turned[i - 1]]).textContent) + ' · ' + $('.me').textContent;
    mark();
    if (!place) return;
    place[now || calm.matches ? 'jump' : 'walk'](i ? place.view(i, box(i)) : front());
    place.paint(i ? i - 1 : near);
    if (i) place.show(i - 1, chosen[i - 1]); else place.home();
  }
  function choose(c, w) {
    chosen[c] = w;
    lists[c].forEach((li, j) => li.classList.toggle('is-on', j === w));
    if (place && at === c + 1) place.show(c, w);
  }
  function turn(c, w) { // open a work on the column, or (-1) the list again
    if (turned[c] === w) return;
    turned[c] = w;
    pages[c].classList.toggle('is-turned', w >= 0);
    lists[c].forEach((li, j) => li.classList.toggle('is-open', j === w));
    if (w < 0) return;
    choose(c, w);
    const li = lists[c][w], more = $('.more', li);
    if (more) more.open = true;
    li.dispatchEvent(new Event('open'));
  }

  // ---------- addresses ----------
  function read() {
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* not an address this page made */ }
    const c = id ? holds.findIndex(h => h.includes(id)) : -1;
    return { id, i: c + 1, w: c < 0 ? -1 : lists[c].findIndex(li => li.id === id) };
  }
  const nameOf = i => !i ? '' : turned[i - 1] < 0 ? holds[i - 1][0] : lists[i - 1][turned[i - 1]].id;
  function visit(first) {
    const to = read(), foot = to.id === end.id, list = to.i ? lists[to.i - 1] : [];
    const left = to.w < 0 && at === to.i && list[turned[to.i - 1]];       // the work the reader comes back from, if any
    if (to.i) turn(to.i - 1, to.w);
    if (foot) scrollTo(0, root.scrollHeight); else if (to.i) (left && left !== list[0] && stacked.matches ? left : places[to.i]).scrollIntoView(); else scrollTo(0, 0);
    stand(foot ? LAST : to.i, first);
    if (first) return;
    if (to.i && !calm.matches) { const p = pages[to.i - 1]; p.classList.remove('is-new'); void p.offsetWidth; p.classList.add('is-new'); }
    const target = foot ? $('.foot a', end) : !to.i ? $('h1') : to.w >= 0 || left ? $('.name', left || list[to.w]) : $('h2', places[to.i]);
    target.focus({ preventScroll: true });
    if (left) target.scrollIntoView({ block: 'nearest' });
  }
  function open(id) {
    const url = id && id !== 'top' ? '#' + id : location.pathname + location.search;
    if (id === location.hash.slice(1) || (!location.hash && url[0] !== '#')) history.replaceState(null, '', url); else history.pushState(null, '', url);
    visit(false);
  }
  // Back, Forward, and an address typed into the open page. It is told after the browser has made a jump of its own to the
  // element of that name, which is not where a chapter rests.
  let settle = 0;                                                            // a scroll about to rename the step: not once the reader has left it
  on(window, 'popstate', () => clearTimeout(settle));
  on(window, 'hashchange', () => visit(false));

  // ---------- a window of another shape ----------
  // Turned or made another size, the window lays the chapters elsewhere and the browser stays at the old height, so the
  // reader is put back before anything asks which chapter is showing. A phone's own bar comes and goes with the scroll and
  // says "resize" each time, though nothing here is laid by it: that is no other shape, and must not cut a walk short.
  const shape = () => [stage.clientWidth, stage.clientHeight, devicePixelRatio, stacked.matches, ...Object.values(box(1))].join();
  let was = shape();
  function fit() {
    if (shape() === was) return false;
    was = shape();
    if (read().id === end.id) scrollTo(0, root.scrollHeight);
    else if (showing() !== at) (stacked.matches && at && turned[at - 1] < 0 && chosen[at - 1] ? lists[at - 1][chosen[at - 1]] : places[at]).scrollIntoView();
    if (place) try { place.size(stage.clientWidth, stage.clientHeight); } catch (e) { flat(e); return true; }
    stand(at, true);
    return true;
  }
  on(window, 'resize', fit);

  // ---------- scrolling ----------
  function showing() { // which place the window is at
    const mid = stacked.matches ? px('scrollPaddingTop') + 110 : innerHeight * .5; let i = 0;
    places.forEach((s, j) => { if (s.getBoundingClientRect().top < (j || !stacked.matches ? mid : 1)) i = j; });
    return i;
  }
  function where() {
    if (fit()) return;
    const h = innerHeight, i = showing();
    if (stacked.matches) {
      const line = px('scrollPaddingTop') + 70;
      if (i && turned[i - 1] < 0) { // the picture follows the list
        let b = 0;
        lists[i - 1].forEach((li, w) => { if (li.getBoundingClientRect().top < line) b = w; });
        const key = doc.activeElement.closest('.work'), y = key && doc.activeElement.matches(':focus-visible') ? key.getBoundingClientRect().top : h;      // but not away from a line the keys are on
        if (chosen[i - 1] !== b && !(y > line - 90 && y < h)) choose(i - 1, b);
      }
    }
    if (i !== at) stand(i);
    clearTimeout(settle);
    settle = setTimeout(() => {
      const to = read(), name = nameOf(at);
      if (to.id === end.id || to.i === at && (to.w >= 0 ? to.id : '') === (turned[at - 1] >= 0 ? name : '')) return;
      history.replaceState(null, '', name ? '#' + name : location.pathname + location.search);
    }, 250);
  }
  on(window, 'scroll', where, { passive: true });

  // ---------- pointers and keys ----------
  lists.forEach((list, c) => list.forEach((li, w) => {
    on(li, 'pointerenter', e => { if (e.pointerType === 'mouse' && turned[c] < 0) choose(c, w); });
    on(li, 'focusin', () => { if (turned[c] < 0) choose(c, w); });
  }));
  const hover = j => { near = j; if (at) return; if (place) place.paint(j); mark(); };
  numerals.forEach((a, j) => {
    on(a, 'pointerenter', e => { if (e.pointerType === 'mouse') hover(j); });
    on(a, 'pointerleave', () => hover(null));
    on(a, 'focus', () => { if (a.matches(':focus-visible')) hover(j); });
    on(a, 'blur', () => hover(null));
  });

  // The front panel is a link, laid over the picture of it, so it can be opened in a new tab and shows where it leads.
  const press = doc.createElement('a');
  press.className = 'press';
  press.tabIndex = -1;
  press.hidden = true;
  press.setAttribute('aria-hidden', 'true');
  stage.after(press);
  const way = () => $('.open', lists[at - 1][chosen[at - 1]]);
  press.addEventListener('click', e => { if (way().hasAttribute('data-film') && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); way().click(); } });
  const under = (x, y) => place ? place.boxes().find(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) : undefined;
  function trace(still) {
    const b = at && still && place.boxes().find(b => b.seat === 0);
    press.hidden = !b;
    if (!b) return;
    const to = way();
    press.href = to.href;
    press.target = to.target || '';
    press.rel = 'noopener';
    const bottom = stacked.matches ? px('scrollPaddingTop') : innerHeight, x0 = Math.max(0, b.x0), y0 = Math.max(0, b.y0);
    Object.assign(press.style, { left: x0 + 'px', top: y0 + 'px', width: Math.max(0, Math.min(b.x1, innerWidth) - x0) + 'px', height: Math.max(0, Math.min(b.y1, bottom) - y0) + 'px' });
  }
  on(stage, 'pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const b = under(e.clientX, e.clientY);
    stage.classList.toggle('is-over', !!b);
    if (!at && near !== (b ? b.ch : null)) hover(b ? b.ch : null);
  }, { passive: true });
  on(stage, 'pointerleave', () => { if (!at) hover(null); });

  on(window, 'click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href*="#"]');
    if (a && a.origin === location.origin && a.pathname === location.pathname) { e.preventDefault(); open(a.hash.slice(1)); return; }      // a place on this page, also as Search asks for it
    if (!stage.contains(e.target)) return;
    const b = under(e.clientX, e.clientY);
    if (!b) return;
    if (!at || b.ch !== at - 1) { open(holds[b.ch][0]); return; }
    if (!(b.seat > 0)) return;
    const list = lists[at - 1], w = (chosen[at - 1] + b.seat) % list.length;
    if (turned[at - 1] >= 0) open(list[w].id); else choose(at - 1, w);
  });

  on(window, 'keydown', e => {
    const el = doc.activeElement;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || $('dialog[open]') || /^(INPUT|TEXTAREA|SELECT|VIDEO)$/.test(el.tagName)) return;
    if (e.key === 'Escape' && at && turned[at - 1] >= 0) { open(holds[at - 1][0]); return; }
    const across = { ArrowRight: 1, ArrowLeft: -1 }[e.key], down = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key];
    if (!across && !down) return;
    if (down && at && el.closest('.work') && e.key.startsWith('Arrow') && turned[at - 1] < 0) { // along the list
      const next = lists[at - 1][lists[at - 1].indexOf(el.closest('.work')) + down];
      if (next) { e.preventDefault(); $('.name', next).focus(); return; }
    }
    if (down && (stacked.matches || at && places[at].offsetHeight > innerHeight + 4)) return;      // there is more of this one to read
    const foot = scrollY > end.offsetTop - innerHeight + 40, i = (foot ? LAST + 1 : at) + (across || down);
    if (i < 0 || i > LAST + 1) return;
    e.preventDefault();
    open(!i ? 'top' : i > LAST ? end.id : nameOf(i));
  });

  // ---------- what stands on the panels ----------
  function canvasOf(w, h, ground) { const c = doc.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; x.fillStyle = ground; x.fillRect(0, 0, w, h); return [c, x]; }
  // The faces come from another host, so what is drawn with them waits for them, three seconds at most: then it is drawn in
  // their stand-ins.
  const link = $('link[data-faces]'), late = new Promise(ok => setTimeout(ok, 3000));
  const named = !link || link.media === 'all' ? Promise.resolve() : new Promise(ok => ['load', 'error'].forEach(k => link.addEventListener(k, ok)));
  const faces = (font, words) => Promise.race([late, named.then(() => doc.fonts.load(font, words)).catch(() => { /* drawn in the stand-in */ })]);
  // A work without a picture stands as a printed sheet: its own name, a red bar, its own sentence.
  const sheet = li => async () => {
    const name = $('h3', li).textContent, line = $('.line', li).firstChild.textContent.trim();
    await Promise.all([faces('500 100px "Noto Serif Display"', name), faces('500 60px "Wix Madefor Text"', line)]);
    const style = getComputedStyle(root), [c, x] = canvasOf(1440, 900, '#fbf7ef'), W = 1240;
    const wrap = s => s.split(' ').reduce((rows, word) => { const t = (rows[rows.length - 1] + ' ' + word).trim(); if (rows[rows.length - 1] && x.measureText(t).width > W) rows.push(word); else rows[rows.length - 1] = t; return rows; }, ['']);
    let z = 236, rows;
    x.fillStyle = '#111d29';
    do { z -= 6; x.font = `500 ${z}px ${style.getPropertyValue('--name')}`; rows = wrap(name); } while (z > 90 && (rows.length * z > 480 || rows.some(r => x.measureText(r).width > W)));
    rows.forEach((r, i) => x.fillText(r, 92, 84 + z * .82 + i * z * 1.02));
    x.font = `500 62px ${style.getPropertyValue('--text')}`;
    const said = wrap(line);
    x.fillStyle = '#79222c';
    x.fillRect(98, 808 - said.length * 80, 150, 8);
    x.fillStyle = '#111d29';
    said.forEach((r, i) => x.fillText(r, 98, 820 - (said.length - 1 - i) * 80));
    return createImageBitmap(c);
  };
  // A film stands as its still, whole between two black bands, with the mark the list gives it: this plays.
  const film = (li, src) => async () => {
    let still;
    try { still = await picture(src); } catch (e) { return sheet(li)(); }
    const [c, x] = canvasOf(1440, 900, '#000'), h = 1440 * still.height / still.width;
    x.drawImage(still, 0, (900 - h) / 2, 1440, h);
    still.close();
    x.fillStyle = '#111d29';
    x.fillRect(0, 720, 190, 180);
    x.fillStyle = '#fbf7ef';
    x.translate(95, 810);
    x.fill(new Path2D('M-34 -48 48 0-34 48z'));
    return createImageBitmap(c);
  };
  async function picture(src) {
    const r = await fetch(src);
    if (!r.ok) throw new Error(src);
    return createImageBitmap(await r.blob());
  }
  // On the front of an upright window a panel says whose it is: its chapter's numeral and name, on a strip across its foot.
  const marked = (a, src) => async () => {
    const [b] = await Promise.all([typeof src === 'function' ? src() : picture(src), faces('500 100px "Wix Madefor Text"', 'I')]), [c, x] = canvasOf(1440, 900, '#fbf7ef');
    const drawn = $('.num', a), wide = drawn.viewBox.baseVal.width, tall = 144, foot = 228;
    x.drawImage(b, 0, 0, b.width, b.height * (900 - foot) / 900, 0, 0, 1440, 900 - foot);
    b.close();
    x.save();
    x.translate(56, 900 - foot / 2 - tall / 2);
    x.scale(tall / 1000, tall / 1000);
    x.fillStyle = '#79222c';
    x.fill(new Path2D($('path', drawn).getAttribute('d')));
    x.restore();
    x.fillStyle = '#111d29';
    x.font = `500 150px ${getComputedStyle(root).getPropertyValue('--text')}`;
    const from = 56 + wide * tall / 1000 + 50;
    x.fillText($('.named', a).textContent, from, 900 - foot / 2 + 52, 1400 - from);
    return createImageBitmap(c);
  };
  const works = lists.map((list, c) => list.map(li => {
    const img = $('.shot img', li), src = img && img.getAttribute('src'), small = !img ? sheet(li) : $('.shot', li).hasAttribute('data-film') ? film(li, src) : src;
    const strip = marked(numerals[c], small);
    return { id: li.id, get front() { return tall.matches ? strip : null; }, small, big: small === src ? img.getAttribute('srcset').split(', ').pop().split(' ')[0] : null };
  }));

  // ---------- opening the place, and leaving it ----------
  function flat(why) { // no scene, or no longer one: read the page as it is written, from where the reader was
    console.warn('The scene is not there; the page is a list.', why);
    const id = read().id === end.id ? end.id : nameOf(at);
    over.abort();
    clearTimeout(settle);
    if (place) place.stop();
    place = null;
    press.remove();
    near = null;
    numerals.forEach(a => { a.removeAttribute('aria-current'); a.classList.remove('is-near'); });      // the list is all of it at once
    doc.title = title;
    root.classList.remove('place');
    history.scrollRestoration = 'auto';
    $$('.work').forEach(li => li.dispatchEvent(new Event('open')));
    if (id) doc.getElementById(id).scrollIntoView();
  }
  const look = () => root.getAttribute('data-theme') || 'light';
  async function start() {
    const assets = Object.fromEntries(stage.getAttribute('data-light').split(' ').map(a => [a.replace(/^.*\/|\.\w+(\?.*)?$/g, ''), a]));
    let worn = look();
    try {
      place = await window.Colonnade.open({ canvas, assets, works, look: worn, reduce: calm, onFrame: (c, still) => { if (place) trace(still); }, onGone: flat });
      place.size(stage.clientWidth, stage.clientHeight);
    } catch (e) { flat(e); return; }
    if (!fit()) stand(at, true);
    const wear = () => { if (place && look() !== worn) place.look(worn = look()); };
    wear();                                                                  // another may have been picked while it opened
    new MutationObserver(wear).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    const rest = () => { if (place) place.pause(doc.hidden || !!$('dialog[open]')); };       // nothing is drawn behind a film or the index
    on(doc, 'visibilitychange', rest);
    $$('dialog').forEach(d => new MutationObserver(rest).observe(d, { attributes: true, attributeFilter: ['open'] }));
  }
  history.scrollRestoration = 'manual';
  lists.forEach((l, c) => choose(c, 0));
  visit(true);
  // The browser goes to the address by itself once more when everything has loaded, and a work's name is not its chapter's
  // top. That may be late (the faces come from another host), and a reader who has moved by then is left where they are.
  let moved = false;
  ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach(k => on(window, k, () => { moved = true; }, { passive: true, once: true }));
  on(window, 'load', () => setTimeout(() => { if (!moved && !over.signal.aborted && at && at === read().i) places[at].scrollIntoView(); }), { once: true });
  requestAnimationFrame(() => setTimeout(start, 0));
})();
