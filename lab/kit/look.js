// The Lab kit: a lesson page's appearance, and the parts of its bar and foot that no lesson writes.
//
// Expected behaviour:
//   - Asked for from <head> as a plain script, before the stylesheet: a reader who chose Night anywhere on
//     seansooch.dev (the site keeps the choice as "theme" in their browser) gets it before the first paint. Until a
//     reader chooses, a lesson is day whatever the device prefers, as on the rest of the site.
//   - Adds one button to the bar, "Night" or "Day", which sets the same choice. The site's third look ("usa") has no
//     lesson version: it reads as day here, and is only replaced if the reader presses the button.
//   - Adds the design credit, the way to earlier editions and the way home to the foot, once, whatever page asks.
//   - The kit also imports it, so a page built from an older template still gets all of this, a moment later.
//   - Storage can be missing or blocked: the page stays day and the button still works for this visit.
(function () {
  if (window.LabLook) return;
  var root = document.documentElement, KEY = 'theme', LEAF = { day: '#fffaf1', night: '#181d23' };
  window.LabLook = true;
  function chosen() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(night) {
    if (night) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    var meta = document.querySelector('meta[name="theme-color"]'), button = document.querySelector('.site-night');
    if (meta) meta.setAttribute('content', night ? LEAF.night : LEAF.day);
    if (button) button.textContent = night ? 'Day' : 'Night';
  }
  set(chosen() === 'dark');

  function furnish() {
    var bar = document.querySelector('.site-top .site-nav'), foot = document.querySelector('main > footer');
    if (bar && !document.querySelector('.site-night')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'site-night';
      b.addEventListener('click', function () {
        var night = root.getAttribute('data-theme') !== 'dark';
        try { localStorage.setItem(KEY, night ? 'dark' : 'light'); } catch (e) { /* kept for this visit only */ }
        set(night);
      });
      bar.append(b);
    }
    if (foot && !foot.querySelector('.lx-credit')) {
      var p = document.createElement('p');
      p.className = 'lx-credit';
      p.innerHTML = 'Pages set in Atlas, designed by Claude Opus 5.6, December 2026. <a href="/record/#editions">Earlier editions</a> · <a href="/">seansooch.dev</a>';
      foot.append(p);
    }
    set(root.getAttribute('data-theme') === 'dark');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', furnish); else furnish();
  addEventListener('storage', function (e) { if (e.key === KEY) set(chosen() === 'dark'); });
  addEventListener('pageshow', function (e) { if (e.persisted) set(chosen() === 'dark'); });
})();
