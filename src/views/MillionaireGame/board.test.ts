import test from 'node:test'
import assert from 'node:assert/strict'

import { buildPathMap, generateBoardCells } from './board.ts'

test('buildPathMap: 8×6 生成 48 格蛇形路径', () => {
  const path = buildPathMap(8, 6)
  assert.equal(path.length, 48)
  assert.deepEqual(path[0], { r: 1, c: 1 })
  assert.deepEqual(path[7], { r: 1, c: 8 })
  assert.deepEqual(path[8], { r: 2, c: 8 })
  assert.deepEqual(path[15], { r: 2, c: 1 })
  assert.deepEqual(path[40], { r: 6, c: 8 })
  assert.deepEqual(path[47], { r: 6, c: 1 })
})

test('buildPathMap: 非方形棋盘也能生成', () => {
  const path = buildPathMap(3, 2)
  assert.equal(path.length, 6)
  assert.deepEqual(path[0], { r: 1, c: 1 })
  assert.deepEqual(path[2], { r: 1, c: 3 })
  assert.deepEqual(path[3], { r: 2, c: 3 })
  assert.deepEqual(path[5], { r: 2, c: 1 })
})

test('generateBoardCells: 起点终点与长度正确', () => {
  const path = buildPathMap(8, 6)
  const cells = generateBoardCells(path, () => 0.5)
  assert.equal(cells.length, 48)
  assert.equal(cells[0].status, 'start')
  assert.equal(cells[0].content, 'fas fa-flag-checkered')
  assert.equal(cells[47].status, 'end')
  assert.equal(cells[47].content, 'fas fa-trophy')
})

test('generateBoardCells: 至少 2 个护盾格', () => {
  const path = buildPathMap(8, 6)
  const cells = generateBoardCells(path, () => 0.5)
  const shields = cells.filter((c) => c.type === 'shield')
  assert.ok(shields.length >= 2)
})

test('generateBoardCells: warp_win 只出现在最后 5 格', () => {
  const path = buildPathMap(8, 6)
  const cells = generateBoardCells(path, () => 0)
  cells.forEach((c, i) => {
    if (c.type === 'warp_win') {
      assert.ok(i >= path.length - 5)
    }
  })
})

test('generateBoardCells: 连续负面格不超过 2', () => {
  const path = buildPathMap(8, 6)
  const negatives = new Set(['bad', 'freeze', 'attack', 'freeze_spell'])
  const cells = generateBoardCells(path, () => 0.25)
  let run = 0
  for (const c of cells) {
    if (negatives.has(c.type)) {
      run++
      assert.ok(run <= 2)
    } else {
      run = 0
    }
  }
})
