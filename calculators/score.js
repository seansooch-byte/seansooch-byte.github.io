// One score on its sheet. The builder writes the first one into the page with this; the page draws the rest with it.
// Served at /calculators/score.js.
import { say, esc, num, resultHTML, questionHTML, untouched, stripWords } from '../toolkit/range.js?v=01ae847882';
import { fieldsOf } from '../toolkit/engine.js?v=a62f35cba2';

const list = items => `<ul class="plain">${items.map(x => `<li>${x}</li>`).join('')}</ul>`;
const TOOLS = { 'antibiotic-coverage': 'Antibiotics', differentials: 'Differentials', 'lab-values': 'Lab values' };

/** "Under review: ..." for one score, with the source that was read. On a phone it is one line until it is opened, so that the first answers stay in reach. */
export const reviewHTML = items => (!items?.length ? '' : `<div class="note note--fold"><button class="note-open" type="button" aria-expanded="false"><b>${items.length === 1 ? 'A note' : `${items.length} notes`} under review</b><span>Read</span></button>${items.map(i => `<p><b>Under review:</b> ${say(i.note)} <a href="${esc(i.url)}">${say(i.source)}</a></p>`).join('')}</div>`);

const sourceHTML = x => (x.who ? `${say(x.who)}. <a href="${esc(x.url)}">${say(x.title)}</a>. ${say(x.where)}.` : `<a href="${esc(x.url)}">${say(x.title)}</a>.`);

export function scoreHTML(score, { scores, reviews, sources, notice }) {
  const goes = score.related.map(id => {
    const s = scores.find(x => x.id === id);
    return s ? `<a href="#${id}">${say(s.name)}</a>` : `<a href="/${id}/">${TOOLS[id]}</a>`;
  });
  const from = sources[score.id] || [];
  // the reading belongs to the result: beside the number on a wide screen, below the questions on a phone
  const result = resultHTML(score, untouched(score)).replace(/<\/section>$/, '<div class="result-text"><span class="lead"></span><span class="rest"></span> <button class="link result-read" type="button">What it means</button></div><p class="result-made" hidden>Made-up patient</p></section>');
  // the standing notice: beside the title where there is room, and where the reading is on a phone
  const flag = where => `<p class="flag flag--${where}">${notice}</p>`;
  return `<div class="ask"><div class="title"><div><p class="for">${say(score.condition)}</p><h1 id="name" tabindex="-1">${say(score.name)}</h1><p class="read">${say(score.desc)}</p></div>${flag('top')}</div>`
    + reviewHTML(reviews[score.id])
    + result
    + `<p class="given" hidden></p><ul class="qs">${score.questions.map(q => questionHTML(score, q)).join('')}</ul>`
    + `<div class="acts"><button class="btn" type="button" data-do="no" hidden></button><button class="btn btn--quiet" type="button" data-do="undo" hidden>Undo</button>`
    + `<span class="clash" hidden></span><button class="btn" type="button" data-do="gcs" hidden></button><button class="link" type="button" data-do="wipe" hidden>Clear these answers</button></div></div><div class="tell">`
    + `<section class="after" id="means" tabindex="-1" aria-label="What it means"><h2>What it means</h2><p class="means"></p>${flag('means')}`
    + `<div class="two"><div><h3>Next steps</h3>${list(score.nextSteps.map(say))}</div><div><h3>Pitfalls</h3><p>${say(score.pitfalls)}</p>`
    + `${goes.length ? `<h3>Goes with</h3>${list(goes).replace('class="plain"', 'class="plain goes"')}` : ''}</div></div></section>`
    + `<section class="after"><div class="two"><div><h2>Where it comes from</h2>${from.length ? list(from.map(sourceHTML)) : '<p>No source is named for this version.</p>'}</div>`
    + `<div><h2>On paper</h2><p>A 3 by 5 inch card of this score. It prints the tool and never what you entered.</p><p><button class="btn btn--quiet" type="button" data-do="print">Print the pocket card</button></p></div></div></section></div>`;
}

/** The line under a question: who answered it, or why the strip could not. Facts from the engine, words from here.
 *  bad: what is typed cannot be used. invented: the answer is the made-up patient's own. */
export function noteFor(q, rq, values, fields, bad, invented) {
  const words = stripWords(fieldsOf(q), values, fields, true);
  if (bad) return `Not used. This box takes ${num(q.limits[0])} to ${num(q.limits[1])}.`;
  if (rq.conflict) return `${invented ? 'From the made-up history.' : 'You changed this.'} The strip says ${words}.`;
  if (rq.by === 'hand') return invented ? 'From the made-up history.' : '';
  if (rq.status === 'answered') return `From the strip: ${words}.${q.caution ? ` ${q.caution}` : ''}`;
  if (!words) return '';
  if (rq.note === 'between') return `${words} falls between two rows. Choose one.`;
  if (rq.note === 'two rows') return `${words} is printed on two rows. Choose one.`;
  if (rq.note === 'outside') return `${words} is outside the rows printed here.`;
  if (rq.asks.length) return `${words} does not settle it. Still to ask: ${rq.asks.join(', ')}.`;
  return rq.by === 'strip' ? `${words} narrows it.` : '';
}
