import {test} from 'node:test'
import assert from 'node:assert/strict'
import {unitEmbed, legacySketchfabEmbed} from '../portfolio/src/education-media'

test('Education renders Sketchfab model links as responsive, titled viewers', () => {
  const id = 'd6c802a74a174c8c805deb20186d1877'
  const html = unitEmbed({src: `https://sketchfab.com/3d-models/hand-low-poly-${id}`, linkText: 'Hand <model>'})
  assert.match(html, new RegExp(`src="https://sketchfab.com/models/${id}/embed"`))
  assert.match(html, /unit-embed--video/)
  assert.match(html, /title="Hand &lt;model&gt;"/)
  assert.match(html, /fullscreen; xr-spatial-tracking/)
  assert.ok(!unitEmbed({src: `https://sketchfab.com.evil.test/models/${id}/embed`}).includes('<iframe'))
})

test('legacy pasted embed paragraphs render the viewer and preserve creator credit safely', () => {
  const source = 'https://sketchfab.com/models/d6c802a74a174c8c805deb20186d1877/embed'
  const text = `<div class="sketchfab-embed-wrapper"><iframe title="Hand (low poly)" src="${source}"></iframe><p>by <a href="https://sketchfab.com/scribbletoad" style="color:red">scribbletoad</a> on Sketchfab</p><script>alert(1)</script></div>`
  const html = legacySketchfabEmbed(text)!
  assert.match(html, /<iframe/)
  assert.match(html, /Hand \(low poly\)/)
  assert.match(html, /scribbletoad/)
  assert.ok(!html.includes('<script>'))
  assert.equal(legacySketchfabEmbed(text.replace('sketchfab.com/models', 'evil.test/models')), undefined)
  assert.equal(legacySketchfabEmbed('An ordinary paragraph about models'), undefined)
})
