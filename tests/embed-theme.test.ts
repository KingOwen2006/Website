import assert from 'node:assert/strict';
import { test } from 'node:test';
import { themedFigmaUrl } from '../portfolio/src/embed-theme';

test('Figma theme follows the site while preserving file, node and viewer options', () => {
  const source = 'https://embed.figma.com/design/example?node-id=207-2&embed-host=kingowen&theme=system';
  for (const theme of ['light', 'dark'] as const) {
    const result = new URL(themedFigmaUrl(source, theme)!);
    assert.equal(result.searchParams.get('theme'), theme);
    assert.equal(result.searchParams.get('node-id'), '207-2');
    assert.equal(result.searchParams.get('embed-host'), 'kingowen');
    assert.equal(themedFigmaUrl(result.href, theme), result.href);
  }
});

test('theme handling does not modify unrelated or unsafe embed sources', () => {
  for (const source of ['https://sketchfab.com/models/example/embed', 'https://embed.figma.com.evil.example/design/test', 'http://embed.figma.com/design/test', 'javascript:alert(1)', '/relative']) {
    assert.equal(themedFigmaUrl(source, 'dark'), undefined);
  }
});
