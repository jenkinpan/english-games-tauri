import test from 'node:test'
import assert from 'node:assert/strict'

import { buildChestPool, pickThreeChests, weightedRandom } from './chests.ts'

test('weightedRandom: 按权重命中', () => {
  const items = [
    { weight: 1, name: 'a' },
    { weight: 3, name: 'b' },
  ]
  assert.equal(weightedRandom(items, () => 0).name, 'a')
  assert.equal(weightedRandom(items, () => 0.3).name, 'b')
  assert.equal(weightedRandom(items, () => 0.99).name, 'b')
})

test('buildChestPool: 落后时偏向奖励权重', () => {
  const pool = buildChestPool([10, 30, 28], 10, false)
  const lucky = pool.find((p) => p.gameType === 'lucky')
  assert.equal(lucky!.weight, 35)
  const bad = pool.find((p) => p.gameType === 'bad')
  assert.equal(bad!.weight, 10)
})

test('buildChestPool: 领先时偏向惩罚权重', () => {
  const pool = buildChestPool([5, 8, 30], 30, false)
  const lucky = pool.find((p) => p.gameType === 'lucky')
  assert.equal(lucky!.weight, 10)
  const bad = pool.find((p) => p.gameType === 'bad')
  assert.equal(bad!.weight, 28)
})

test('buildChestPool: 已有护盾时改为魔法宝石', () => {
  const pool = buildChestPool([10, 20], 10, true)
  assert.equal(
    pool.find((p) => p.gameType === 'shield'),
    undefined,
  )
  assert.equal(pool.filter((p) => p.gameType === 'lucky').length, 2)
})

test('pickThreeChests: 返回 3 个宝箱且至少 1 个正面', () => {
  const pool = buildChestPool([10, 20], 10, false)
  const chests = pickThreeChests(pool, () => 0.3)
  assert.equal(chests.length, 3)
  const positive = new Set(['shield', 'lucky', 'again'])
  assert.ok(chests.some((c) => positive.has(c.gameType)))
})

test('pickThreeChests: 负面不超过 1 个且非可重复类型不重复', () => {
  const pool = buildChestPool([10, 20], 10, false)
  const chests = pickThreeChests(pool, () => 0.3)
  const negative = new Set(['bad', 'freeze', 'attack'])
  assert.ok(chests.filter((c) => negative.has(c.gameType)).length <= 1)

  const nonDupTypes = chests
    .map((c) => c.gameType)
    .filter((t) => t !== 'lucky' && t !== 'empty')
  assert.equal(new Set(nonDupTypes).size, nonDupTypes.length)
})
