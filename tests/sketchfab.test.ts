import {test} from 'node:test'
import assert from 'node:assert/strict'
import {unitEmbed} from '../portfolio/src/education-media'

test('Education renders Sketchfab model links as responsive, titled viewers', () => {
  const id = 'd6c802a74a174c8c805deb20186d1877'
  const html = unitEmbed({src: `https://sketchfab.com/3d-models/hand-low-poly-${id}`, linkText: 'Hand <model>'})
  assert.match(html, new RegExp(`src="https://sketchfab.com/models/${id}/embed"`))
  assert.match(html, /unit-embed--video/)
  assert.match(html, /title="Hand &lt;model&gt;"/)
  assert.match(html, /fullscreen; xr-spatial-tracking/)
  assert.ok(!unitEmbed({src: `https://sketchfab.com.evil.test/models/${id}/embed`}).includes('<iframe'))
})
