// How a lesson names its sources: node --test tools/lab-sources-test.mjs   (lab/kit/sources.js)
//
// Expected behaviour: every citation in every lesson has a short name a reader can use (whose words these are), no two
// sources of one lesson share a name, and a citation reads on from the words before it without saying the source twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sourceName, linkWords } from '../lab/kit/sources.js';
const lab = new URL('../lab/', import.meta.url), read = p => JSON.parse(fs.readFileSync(new URL(p, lab), 'utf8'));
const lessons = read('apps.json').map(a => [a.slug, read(`${a.slug}/clinical-values.json`).sources || {}]);

test('the usual forms', () => {
  const say = (c, name) => assert.equal(sourceName(c), name);
  say('Alahmadi MH, Haleem SM, Sharma S. Mitral Stenosis. In: StatPearls. Treasure Island (FL): StatPearls Publishing; 2026. NCBI Bookshelf NBK430742.', 'StatPearls: Mitral Stenosis');
  say('StatPearls, NCBI Bookshelf NBK482268, Alveolar Gas Equation. Treasure Island (FL).', 'StatPearls: Alveolar Gas Equation');
  say('Rauf N, Riya FNU. Anticoagulation Therapy In: StatPearls [Internet]. Treasure Island (FL). NCBI Bookshelf NBK560651, PMID 32809486. https://x', 'StatPearls: Anticoagulation Therapy');
  say('Mitral Stenosis. MSD Manual, Professional Version. https://www.msdmanuals.com/x', 'MSD Manual: Mitral Stenosis');
  say('Betts JG, Young KA, Wise JA, et al. Anatomy and Physiology 2e. OpenStax, Rice University; 2022. Section 19.3, Cardiac Cycle.', 'OpenStax Anatomy and Physiology 19.3');
  say('Hall JE, Hall ME. Guyton and Hall Textbook of Medical Physiology. 14th edition. Philadelphia: Elsevier; 2021.', 'Guyton and Hall, 14th edition');
  say('Levick JR, Michel CC. Microvascular fluid exchange. Cardiovasc Res. 2010;87:198-210.', 'Levick and Michel, 2010');
  say('Jost S, Rafflenbeul W, Lichtlen PR. Coronary dilatory effect. Journal. 1990;1:1.', 'Jost and others, 1990');
});
for (const [slug, sources] of lessons) {
  test(`${slug}: every source has a short name of its own`, () => {
    const names = Object.entries(sources).map(([id, c]) => [id, sourceName(c)]);
    for (const [id, n] of names) assert.ok(n.length > 5 && n.length < 90 && !/PMID|NBK|https?:|undefined|\bet al\b|[[\]]/.test(n), `${id}: "${n}"`);
    assert.equal(new Set(names.map(x => x[1])).size, names.length, names.map(x => x[1]).join(' | '));
  });
}
test('a citation reads on from the words before it', () => {
  assert.deepEqual(linkWords('Jost and others, 1990', 'Abstract'), { join: ', in ', text: 'Jost and others, 1990' });
  assert.deepEqual(linkWords('OpenStax Anatomy and Physiology 17.9', 'OpenStax Anatomy and Physiology 2e, section 17.9 The Endocrine Pancreas'), { join: '; ', text: 'full citation' });
  assert.deepEqual(linkWords('StatPearls: Lactic Acidosis', '“a lactate above 4” '), { join: ' ', text: 'StatPearls: Lactic Acidosis' });
});
