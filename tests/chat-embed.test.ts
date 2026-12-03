import {test} from 'node:test'
import assert from 'node:assert/strict'
import {unitEmbed} from '../portfolio/src/education-media'

const src = 'https://chatgpt.com/share/6b102994-b0a4-83eb-aeeb-43286c48ceb1?no_universal_links=1'
test('shared chats render as safe links without a transcript or iframe', () => {
  const html = unitEmbed({src, linkText: '<script>alert(1)</script>'})
  assert.ok(!html.includes('<iframe'))
  assert.ok(!html.includes('<script>'))
  assert.match(html, /&lt;script&gt;/)
  assert.ok(!html.includes('Conversation transcript'))
  assert.match(html, /rel="noopener noreferrer"/)
})
