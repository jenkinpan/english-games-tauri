import test from 'node:test'
import assert from 'node:assert/strict'
import { prepareRound } from './round'

const pairs = (words: string[]) =>
  words.map((english, i) => ({ id: String(i), english, chinese: '释义' }))

test('相同英文只出一次，不改原词库；短局使用实际题数', () => {
  const words = pairs(['apple', ' Apple ', 'banana', 'dog', 'cat', ' '])
  const round = prepareRound(words)
  assert.equal(round.length, 4)
  assert.deepEqual(
    new Set(round.map((w) => w.english)),
    new Set(['apple', 'banana', 'dog', 'cat']),
  )
  assert.equal(words[1].english, ' Apple ')
})

test('四条重复记录不足以开局，长词库一局最多十题', () => {
  assert.equal(prepareRound(pairs(['cat', 'CAT', 'cat ', 'cat'])).length, 0)
  assert.equal(
    prepareRound(pairs(Array.from({ length: 14 }, (_, i) => `word${i}`)))
      .length,
    10,
  )
})
