import assert from 'node:assert/strict';
import test from 'node:test';
import { formatBriefing } from '../web/briefing.mjs';

const paper = { kind: 'Paper', id: '32437507', title: 'CheckMate 143', date: '2020' };
const trial = { kind: 'Trial', id: 'NCT02017717', title: 'CheckMate 143 registry' };
const today = '2026-12-21';

test('one saved pair keeps its original links, draft status and edited notes', () => {
  const notes = { finding: 'No significant difference.', relevance: 'Compare the outcomes.' };
  const text = formatBriefing(paper, trial, notes, today);
  assert.equal(text.match(/^## /gm).length, 2);
  assert.ok(text.includes('https://europepmc.org/article/MED/32437507'));
  assert.ok(text.includes('https://clinicaltrials.gov/study/NCT02017717?tab=history'));
  assert.ok(text.includes(notes.finding) && text.includes(notes.relevance));
  assert.ok(text.includes('First observed') && text.includes('Source checks pending'));
  assert.doesNotMatch(text, /Registry update posted|undefined|null/);
});

test('a posting date stays distinct from the processing and manual review dates', () => {
  const snapshot = { ...trial, date: '2026-12-15', processed: '2026-12-16T10:00:00Z' };
  const text = formatBriefing(paper, snapshot, { verified: true }, today);
  assert.ok(text.includes('Registry update posted 2026-12-15'));
  assert.ok(text.includes('Registry data processed 2026-12-16'));
  assert.ok(text.includes('checked by the author on ' + today));
  assert.ok(text.includes('First observed'));
});

test('titles and notes cannot replace the links or add extra headings', () => {
  const odd = { ...paper, title: '[title](example.org)\n## Extra', url: 'https://example.org' };
  const text = formatBriefing(odd, trial, { plan: '<img src=x>' }, today);
  assert.equal(text.match(/^## /gm).length, 2);
  assert.ok(text.includes('\\[title\\](example.org)'));
  assert.ok(text.includes('\\<img src=x\\>'));
  assert.ok(!text.includes('https://example.org'));
  assert.throws(() => formatBriefing(paper, { ...trial, id: 'bad-id' }, {}, today));
});
