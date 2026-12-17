import test from 'node:test'
import assert from 'node:assert/strict'

import {
  coinsForAnswer,
  computeWarpTarget,
  computeWrongPenalty,
} from './balance.ts'

test('coinsForAnswer: 难度1-3 分别得 3/6/9 金币', () => {
  assert.equal(coinsForAnswer(10), 3)
  assert.equal(coinsForAnswer(20), 6)
  assert.equal(coinsForAnswer(30), 9)
})

test('computeWarpTarget: 领先时前进 5 格', () => {
  assert.equal(computeWarpTarget(30, [20, 25], 47), 35)
})

test('computeWarpTarget: 并列领先时前进 5 格', () => {
  assert.equal(computeWarpTarget(30, [30, 20], 47), 35)
})

test('computeWarpTarget: 明显落后(差>2)时反超领先者 1 格', () => {
  assert.equal(computeWarpTarget(10, [20, 15], 47), 21)
})

test('computeWarpTarget: 落后 1~2 格时前进 5 格', () => {
  assert.equal(computeWarpTarget(18, [20, 15], 47), 23)
  assert.equal(computeWarpTarget(19, [20, 15], 47), 24)
})

test('computeWarpTarget: 目标不超过终点前一格', () => {
  assert.equal(computeWarpTarget(10, [46, 40], 47), 46)
  assert.equal(computeWarpTarget(45, [40, 30], 47), 46)
})

test('computeWarpTarget: 已在终点前一格时冲线获胜', () => {
  assert.equal(computeWarpTarget(46, [40, 30], 47), 47)
})

test('computeWarpTarget: 无对手时前进 5 格', () => {
  assert.equal(computeWarpTarget(20, [], 47), 25)
})

test('computeWrongPenalty: 扣分 = max(5, 奖励一半)，不超过当前分', () => {
  assert.equal(computeWrongPenalty(100, 10), 5)
  assert.equal(computeWrongPenalty(100, 20), 10)
  assert.equal(computeWrongPenalty(100, 30), 15)
  assert.equal(computeWrongPenalty(3, 30), 3)
  assert.equal(computeWrongPenalty(0, 30), 0)
})
