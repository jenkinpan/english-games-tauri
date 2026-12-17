import test from 'node:test'
import assert from 'node:assert/strict'

import { rollDiceValue } from './dice.ts'

test('rollDiceValue: 正常掷出 1-6', () => {
  for (const v of [0, 0.2, 0.5, 0.99]) {
    const r = rollDiceValue(
      { totalRolls: 0, lastDiceResult: null, justHitTrap: false },
      () => v,
    )
    assert.ok(r >= 1 && r <= 6)
  }
})

test('rollDiceValue: 踩陷阱后下一掷强制 3-6', () => {
  for (const v of [0, 0.5, 0.99]) {
    const r = rollDiceValue(
      { totalRolls: 0, lastDiceResult: null, justHitTrap: true },
      () => v,
    )
    assert.ok(r >= 3 && r <= 6)
  }
})

test('rollDiceValue: 前 8 掷不与上一掷重复', () => {
  let i = 0
  const rng = () => [0.4, 0.9][i++] ?? 0.9
  // 0.4 → 3（与上一掷相同，触发重掷），0.9 → 6
  const r = rollDiceValue(
    { totalRolls: 5, lastDiceResult: 3, justHitTrap: false },
    rng,
  )
  assert.equal(r, 6)
})

test('rollDiceValue: 第 8 掷之后允许重复', () => {
  const r = rollDiceValue(
    { totalRolls: 8, lastDiceResult: 3, justHitTrap: false },
    () => 0.4,
  )
  assert.equal(r, 3)
})
