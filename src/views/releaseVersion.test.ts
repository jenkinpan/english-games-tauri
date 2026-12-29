import test from 'node:test'
import assert from 'node:assert/strict'
import { isNewerRelease } from './releaseVersion'

test('只对严格更高的正式版本提示更新', () => {
  assert.equal(isNewerRelease('3.7.0', '3.8.0'), false)
  assert.equal(isNewerRelease('3.8.0', '3.8.0'), false)
  assert.equal(isNewerRelease('3.10.0', '3.9.12'), true)
  assert.equal(isNewerRelease('4.0.0', '3.10.1'), true)
  assert.throws(() => isNewerRelease('latest', '3.8.0'))
})
