import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sketchfabEmbedUrl} from '../src/lib/sketchfab'
import {extractEmbeddableUrlFromClipboard, extractEmbeddableUrlFromHtml, extractEmbeddableUrlFromText, resolveEmbedValue} from '../src/lib/embeds'

const id = 'd6c802a74a174c8c805deb20186d1877'
const embed = `https://sketchfab.com/models/${id}/embed`
test('Sketchfab links and pasted embed HTML resolve to the viewer', () => {
  for (const src of [embed, `https://sketchfab.com/models/${id}`, `https://sketchfab.com/3d-models/hand-low-poly-${id}`]) {
    assert.equal(sketchfabEmbedUrl(src), embed)
    assert.equal(resolveEmbedValue({src}).embedType, 'sketchfab')
  }
  const html = `<div><iframe title="Hand" src="${embed}?ui_theme=dark&amp;autostart=0"></iframe></div>`
  assert.equal(extractEmbeddableUrlFromHtml(html), embed + '?ui_theme=dark&autostart=0')
  assert.equal(extractEmbeddableUrlFromText(`<iframe src="${embed}"></iframe>`), embed)
  assert.equal(extractEmbeddableUrlFromClipboard({getData: type => type === 'text/html' ? html : ''} as DataTransfer), embed + '?ui_theme=dark&autostart=0')
})
test('Sketchfab embeds reject unrelated URLs and strip tracking parameters', () => {
  for (const value of [embed.replace('sketchfab.com', 'sketchfab.com.evil.test'), embed.replace('https:', 'javascript:'), 'https://sketchfab.com/username', embed.replace('/embed', '/embed/extra')])
    assert.equal(sketchfabEmbedUrl(value), undefined)
  assert.equal(sketchfabEmbedUrl(embed + '?ui_theme=dark&utm_source=foo'), embed + '?ui_theme=dark')
})
