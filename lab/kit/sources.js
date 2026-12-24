// The Lab kit: a source named in words wherever a lesson cites it, linked to its full entry in the list on the same tab.
//
// Expected behaviour (tests: tools/lab-sources-test.mjs; tools/lab-walk.mjs looks for codes left on the page):
//   - A lesson writes its sources as it always has: the list as "[id] citation" in #sources, and "[id]" after whatever
//     rests on one. The reader never sees an id. The list opens each entry with the source's short name, and every
//     "[id]" on the Clinical values and Explore freely tabs becomes that name, a link down to the entry.
//   - Where the words before an id already name the source ("OpenStax Anatomy and Physiology 2e, section 17.9 ..."), the
//     link says "full citation" instead of naming it twice; otherwise it reads on: "Abstract, in Jost and others, 1990".
//   - The short name is read off the citation: "StatPearls: Mitral Stenosis", "OpenStax Anatomy and Physiology 19.3",
//     "MSD Manual: Mitral Stenosis", "Guyton and Hall, 14th edition", or the first author and the year.
//   - The tabs redraw themselves as the reader moves a control, so this watches them and names what is new. An id that is
//     not in the list is left alone. Text in pictures and menus is not touched.
const tidy = s => s.replace(/\s*\[Internet\]/g, '').replace(/\s+/g, ' ').trim();

/** The short name of a citation, for a reader who wants to know whose words these are. */
export function sourceName(citation) {
  const c = tidy(citation), year = (c.match(/\b(19|20)\d\d\b/) || [])[0];
  const title = rest => rest.replace(/[\s.,:]+$/, '');
  if (/StatPearls/.test(c)) {
    const coded = c.match(/^StatPearls, NCBI Bookshelf NBK\d+, (.+?)\. /), led = c.match(/^(.+?)\.?\s+(?:In: )?StatPearls\b/);
    if (coded) return `StatPearls: ${title(coded[1])}`;
    // "Authors AB, Others C. Title": the authors end at the first full stop that follows an initial.
    const own = led ? led[1].replace(/^(?:[^.]*?\b[A-Z]{1,3}|FNU)\.\s+/, '') : '';
    return own ? `StatPearls: ${title(own)}` : 'StatPearls';
  }
  if (/OpenStax/i.test(c)) {
    const book = (c.match(/(Anatomy and Physiology|Pharmacology for Nurses|Biology for AP|Biology|Medical-Surgical Nursing|Fundamentals of Nursing)/) || [])[1];
    const part = /\bSections\b/.test(c) ? null : (c.match(/\b(?:section|Section|Chapter)\s+(\d+\.\d+)/) || c.match(/\bsection\s+\S+\s+\((\d+\.\d+)/) || [])[1];
    return ['OpenStax', book, part].filter(Boolean).join(' ');
  }
  const manual = c.match(/\b(MSD|Merck) Manual\b/);
  if (manual) { const own = c.replace(/https?:\S+/g, '').split(/\.\s+/).find(x => x && !/Manual|Reviewed|Version/.test(x)); return `${manual[1]} Manual${own ? `: ${title(own)}` : ''}`; }
  if (/Guyton and Hall/.test(c)) return ['Guyton and Hall', (c.match(/\d+th edition/) || [])[0]].filter(Boolean).join(', ');
  if (/Cardiovascular Physiology Concepts/.test(c)) return `Klabunde: ${title(c.split(/\.\s+/)[1] || 'Cardiovascular Physiology Concepts')}`;
  const first = (c.match(/^([\p{L}'-]+(?:\s[a-z]+)?(?:\s\p{Lu}[\p{Ll}'-]+)?)\s+\p{Lu}{1,3}\b/u) || [])[1];
  if (!first) return title(c.split(/\.\s+/)[0]);
  const authors = c.split(/\.\s+/)[0].split(', '), many = authors.length > 2 || /et al/.test(authors.join()), two = authors.length === 2 && !many;
  return `${first}${many ? ' and others' : two ? ` and ${authors[1].replace(/\s+\p{Lu}{1,3}$/u, '')}` : ''}${year ? `, ${year}` : ''}`;
}

/** How a citation reads on from the words before it: { join, text }. */
export function linkWords(name, said) {
  if (said.includes(name.split(/[\s:,]/)[0])) return { join: '; ', text: 'full citation' };
  return { join: /[”":(]\s*$/.test(said) ? ' ' : ', in ', text: name };
}

const CODE = /\[([\w.-]+(?:\s*[,;]\s*[\w.-]+)*)\]/;
/** Watch a lesson's reference tabs and name every source on them. */
export function nameSources(...panels) {
  const names = new Map(), list = () => document.getElementById('sources');
  const entry = id => `source-${id.replace(/[^\w-]/g, '-')}`;
  function read() {
    for (const li of list()?.children || []) {
      const m = !li.dataset.source && li.textContent.match(/^\s*\[([\w.-]+)\]\s*([\s\S]*)$/);
      if (!m) continue;
      const cite = tidy(m[2]), b = document.createElement('b');
      li.dataset.source = m[1]; li.id = entry(m[1]); li.tabIndex = -1;
      names.set(m[1], sourceName(cite));
      b.textContent = `${names.get(m[1])}. `;
      li.replaceChildren(b, cite);
    }
  }
  function name(panel) {
    const it = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT), found = [];
    for (let n = it.nextNode(); n; n = it.nextNode()) if (CODE.test(n.data) && !n.parentElement.closest('svg,option,#sources,a')) found.push(n);
    for (const n of found) {
      const out = document.createDocumentFragment();
      let rest = n.data, hit = false;
      const block = n.parentElement.closest('p,li,div,td,dd') || n.parentElement;
      let before = block.textContent.slice(0, Math.max(0, block.textContent.indexOf(n.data)));
      for (let m = rest.match(CODE); m; m = rest.match(CODE)) {
        const ids = m[1].split(/\s*[,;]\s*/), known = ids.every(id => names.has(id)), said = before + rest.slice(0, m.index);
        if (!known) out.append(rest.slice(0, m.index), m[0]);
        else {
          hit = true;
          const lead = rest.slice(0, m.index).replace(/\s+$/, '').replace(/([^.]{2})\.$/, '$1');
          out.append(lead);
          ids.forEach((id, i) => {
            const a = document.createElement('a'), words = linkWords(names.get(id), said);
            Object.assign(a, { href: `#${entry(id)}`, className: 'lx-cite', textContent: words.text });
            a.dataset.cite = id;
            if (words.text !== names.get(id)) a.setAttribute('aria-label', `Full citation: ${names.get(id)}`);
            out.append(i ? '; ' : said.trim() ? words.join : '', a);
          });
        }
        before = ''; rest = rest.slice(m.index + m[0].length);
      }
      out.append(rest);
      if (hit) n.replaceWith(out);
    }
  }
  const all = () => { read(); if (names.size) panels.forEach(name); };
  const watch = new MutationObserver(all);
  for (const p of panels) {
    watch.observe(p, { childList: true, subtree: true, characterData: true });
    p.addEventListener('click', e => {
      const a = e.target.closest('.lx-cite'), li = a && document.getElementById(entry(a.dataset.cite));
      if (!li) return;
      e.preventDefault();
      e.stopPropagation();
      if (!li.closest('[hidden]')) { for (let d = li.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; li.scrollIntoView({ block: 'center' }); li.focus({ preventScroll: true }); }
      else document.querySelector('[role=tab][aria-controls=clinical]')?.click();
    });
  }
  all();
}
