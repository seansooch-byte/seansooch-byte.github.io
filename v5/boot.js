// seansooch.dev, Vol. 05. Runs before the first paint, so a reader never sees the page flash another chapter, the other
// telling or another ground. Everything else is /v5/site.js.
//
// Expected behaviour:
//   - <html> gets class "js": controls that need scripts are only shown when scripts run.
//   - On the front page <html data-at> names what shows: "top" (the index) or a chapter's numeral. An address to a chapter,
//     or to any place inside one (a room, a paper, a film, a name an earlier edition used), opens that chapter. The
//     builder lists those places in data-chapters. Without this script every chapter shows, one after another.
//   - A reader who chose plain language or a ground gets it at once (kept in this browser only). Until a reader picks
//     one the ground is ivory, whatever the device prefers: the stone is the design.
//   - A reader who chose the Astra view is sent to it from the front page and the record, at the same place on the page.
//     ?view=opus chooses this edition again. Any other stored choice (an earlier edition's name) means this edition.
//   - Storage can be missing or blocked: the page then keeps its defaults.
//   - An address to an anchor the home page gave up (named in its data-moved, such as /#editions from a lesson's bar)
//     is sent on to the same anchor on the record page before anything is drawn.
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
  if (at && names('data-moved').indexOf(at) > -1) { location.replace('/record/#' + at); return; }
  d.classList.add('js');
  if (d.hasAttribute('data-chapters')) {
    var holds = d.getAttribute('data-chapters').split(',').map(function (c) { return c.split(' '); }).filter(function (c) { return at && c.indexOf(at) > -1; })[0];
    d.setAttribute('data-at', holds ? holds[0] : 'top');
  }
  try {
    if (localStorage.getItem('voice') === 'plain') d.setAttribute('data-voice', 'plain');
    var t = localStorage.getItem('theme');
    if (t === 'dark' || t === 'usa') d.setAttribute('data-theme', t);
  } catch (e) { /* defaults stand */ }
})();
