import test from 'node:test'
import assert from 'node:assert/strict'

import { getFreezeTargets, chooseShieldCandidate } from './rules.ts'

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

const cells = [
  { id: 0, type: 'normal', status: 'start' },
  { id: 1, type: 'shield', status: 'unknown' },
  { id: 2, type: 'normal', status: 'unknown' },
  { id: 3, type: 'lucky', status: 'unknown' },
  { id: 4, type: 'normal', status: 'unknown' },
  { id: 5, type: 'normal', status: 'end' },
]

test('chooseShieldCandidate: 只在普通非起终点格里随机', () => {
  assert.equal(chooseShieldCandidate(cells, () => 0)!.id, 2)
  assert.equal(chooseShieldCandidate(cells, () => 0.99)!.id, 4)
})

test('chooseShieldCandidate: 无候选时返回 null', () => {
  const noCand = [
    { id: 0, type: 'normal', status: 'start' },
    { id: 1, type: 'shield', status: 'unknown' },
    { id: 2, type: 'normal', status: 'end' },
  ]
  assert.equal(
    chooseShieldCandidate(noCand, () => 0.5),
    null,
  )
})
