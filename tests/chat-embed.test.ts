import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isChatGPTShareUrl, resolveEmbedValue} from '../src/lib/embeds'

test('shared chats normalize without losing the saved transcript', () => {
  const src = 'https://chatgpt.com/share/6b102994-b0a4-83eb-aeeb-43286c48ceb1?no_universal_links=1'
  const value = resolveEmbedValue({src, transcript: 'You said:\nHello\nChatGPT said:\nHello!'})
  assert.equal(value.embedType, 'chatgpt')
  assert.equal(value.src, src.split('?')[0])
  assert.match(value.transcript!, /ChatGPT said:/)
  for (const invalid of ['javascript:alert(1)', src.replace('chatgpt.com', 'chatgpt.com.evil.test'), src.replace('https:', 'http:')]) {
    assert.equal(isChatGPTShareUrl(invalid), false)
  }
})
