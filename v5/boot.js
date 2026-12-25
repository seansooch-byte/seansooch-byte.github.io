// seansooch.dev, Vol. 05. Runs before the first paint, so a reader never sees the page flash another chapter, the other
// telling or another ground. Everything else is /v5/site.js.
//
// Expected behaviour:
//   - <html> gets class "js": controls that need scripts are only shown when scripts run.
//   - On the front page <html data-at> names the place a reader is in: "top" (the front) or a chapter's numeral. An
//     address to a chapter, or to any place inside one (a work, a paper, a film, a name an earlier edition used), opens
//     that chapter. The builder lists those places in data-chapters.
//   - On the front page <html> gets class "place" where the browser can draw the scene: the page is then a walk
//     (/v5/home.js, and the rules under .place in /v5/home.css). Where it cannot, or when the scripts that walk it did not
//     arrive, the page stays as it is written, every chapter after another.
//   - A reader who chose plain language or a ground gets it at once (kept in this browser only). Until a reader picks
//     one the ground is ivory, whatever the device prefers: that is the design.
//   - A reader who chose the Astra view is sent to it from the front page and the record, at the same place on the page.
//     ?view=opus chooses this edition again. Any other stored choice (an earlier edition's name) means this edition.
//   - Storage can be missing or blocked: the page then keeps its defaults.
//   - An address to an anchor the home page gave up (named in its data-moved, such as /#editions from a lesson's bar)
//     is sent on to the same anchor on the record page: before anything is drawn, and also when the address of an open
//     page is changed to one.
//   - The faces come from another host, so their sheet is written into the page as one for print, which no browser waits
//     for, and is put to use when it arrives. Until then, and where it never does, the stand-ins in /v5/site.css hold.
(function () {
  var d = document.documentElement, at = location.hash.slice(1);
  var path = location.pathname.replace(/index\.html$/, '');
  var view = new URLSearchParams(location.search).get('view');
  var names = function (attribute) { return (d.getAttribute(attribute) || '').split(' '); };
  try {
    if (view === 'astra' || view === 'opus') localStorage.setItem('edition-view', view);
    else view = localStorage.getItem('edition-view');
  } catch (e) { /* an address still chooses without storage */ }
  if (view === 'astra' && path === '/record/') { location.replace('/astra/record/' + location.hash); return; }
  if (view === 'astra' && path === '/' && (!at || names('data-notebook-anchors').indexOf(at) > -1)) { location.replace('/astra/' + location.hash); return; }
  var moved = function () { return names('data-moved').indexOf(location.hash.slice(1) || '-') > -1; };
  var send = function () { location.replace('/record/#' + location.hash.slice(1)); };
  if (moved()) { send(); return; }
  addEventListener('hashchange', function (e) { if (moved()) { e.stopImmediatePropagation(); send(); } });
  d.classList.add('js');
  var faces = document.querySelector('link[data-faces]');
  var wear = function () { faces.media = 'all'; };
  if (faces) { if (faces.sheet) wear(); else faces.addEventListener('load', wear); }
  if (d.hasAttribute('data-chapters')) {
    var holds = d.getAttribute('data-chapters').split(',').map(function (c) { return c.split(' '); }).filter(function (c) { return at && c.indexOf(at) > -1; })[0];
    d.setAttribute('data-at', holds ? holds[0] : 'top');
    if (window.WebGL2RenderingContext) {
      d.classList.add('place');
      addEventListener('load', function () { if (!d.hasAttribute('data-ready')) d.classList.remove('place'); });
    }
  }
  try {
    if (localStorage.getItem('voice') === 'plain') d.setAttribute('data-voice', 'plain');
    var t = localStorage.getItem('theme');
    if (t === 'dark' || t === 'usa') d.setAttribute('data-theme', t);
  } catch (e) { /* defaults stand */ }
})();
