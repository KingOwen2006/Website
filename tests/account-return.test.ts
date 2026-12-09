import {test} from 'node:test'
import assert from 'node:assert/strict'
import {accountReturn} from '../portfolio/src/account-return'

test('sign-in can resume a saved basket without automatically starting checkout', () => {
  assert.equal(accountReturn('?returnTo=%2Fshop%2F%3Fbasket%3D1'), '/shop/?basket=1')
  assert.equal(accountReturn('?sign-up=1&returnTo=%2Fshop%2F%3Fbasket%3D1'), '/shop/?basket=1')
})
test('account return ignores external redirects and unexpected internal actions', () => {
  for (const value of ['https://evil.example', '//evil.example', '/api/checkout', '/shop/?checkout=1', '']) {
    assert.equal(accountReturn(`?returnTo=${encodeURIComponent(value)}`), '/account/')
  }
})
