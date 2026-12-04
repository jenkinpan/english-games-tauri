import test from 'node:test'
import assert from 'node:assert/strict'

import { getFreezeTargets } from './rules.ts'

const p = (id: number, frozen = false) => ({ id, frozen })

test('getFreezeTargets: 排除自己与已石化玩家', () => {
  const players = [p(1), p(2, true), p(3), p(4, true)]
  const targets = getFreezeTargets(players, 3)
  assert.deepEqual(
    targets.map((x) => x.id),
    [1],
  )
})

test('getFreezeTargets: 全被石化或无对手时返回空数组', () => {
  assert.equal(getFreezeTargets([p(1), p(2, true)], 1).length, 0)
  assert.equal(getFreezeTargets([p(1)], 1).length, 0)
})
