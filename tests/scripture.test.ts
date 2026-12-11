import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderScripture } from '../portfolio/src/scripture';

test('scripture extracts retain line breaks and place references outside the quotation', () => {
  const result = renderScripture('Psalm 9:15–18<br>Line one<br>Line two', 'Psalm 9:15–18\nLine one\nLine two');
  assert.match(result!, /<cite>Psalm 9:15–18<\/cite>/);
  assert.match(result!, /<blockquote>Line one<br>Line two<\/blockquote>/);
  assert.match(renderScripture('“Quotation.” — Qur’an 2:24', '“Quotation.” — Qur’an 2:24')!, /<blockquote>“Quotation.”<\/blockquote>/);
});

test('analysis remains ordinary text and paraphrases are not direct quotations', () => {
  assert.equal(renderScripture('This reflects how actions...', 'This reflects how actions...'), undefined);
  assert.equal(renderScripture('I researched Qur’an 2:24.', 'I researched Qur’an 2:24.'), undefined);
  const summary = renderScripture('Qur’an 18:29 describes the people...', 'Qur’an 18:29 describes the people...');
  assert.match(summary!, /scripture-summary/);
  assert.doesNotMatch(summary!, /blockquote/);
});
