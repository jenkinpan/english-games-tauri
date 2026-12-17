import test from 'node:test'
import assert from 'node:assert/strict'

import { getFreezeTargets, pickOpponents } from './rules.ts'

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

test('pickOpponents: 非战队模式返回所有其他玩家', () => {
  const players = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
  assert.deepEqual(
    pickOpponents(players, 1, false).map((x) => x.id),
    [2, 3, 4],
  )
})

test('pickOpponents: 战队模式只返回对方战队', () => {
  const players = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
  assert.deepEqual(
    pickOpponents(players, 1, true).map((x) => x.id),
    [2, 4],
  )
  assert.deepEqual(
    pickOpponents(players, 2, true).map((x) => x.id),
    [1, 3],
  )
})

test('pickOpponents: 战队模式排除自己', () => {
  const players = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
  assert.deepEqual(
    pickOpponents(players, 3, true).map((x) => x.id),
    [2, 4],
  )
})

test('pickOpponents: 空玩家返回空数组', () => {
  assert.deepEqual(pickOpponents([], 1, true), [])
})
