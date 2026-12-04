import test from 'node:test'
import assert from 'node:assert/strict'

import { canBuyItem, SHOP_ITEMS } from './shop.ts'
import type { Player } from './types.ts'

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 1,
    position: 10,
    frozen: false,
    hasShield: false,
    justHitTrap: false,
    score: 0,
    coins: 100,
    canReroll: false,
    style: {},
    ...overrides,
  }
}

test('SHOP_ITEMS: 5 种商品', () => {
  assert.equal(SHOP_ITEMS.length, 5)
  assert.deepEqual(
    SHOP_ITEMS.map((s) => s.id),
    ['reroll', 'shield', 'freeze', 'swap', 'push'],
  )
})

test('canBuyItem: 金币不足一律不能买', () => {
  const p = makePlayer({ coins: 3 })
  const item = SHOP_ITEMS.find((s) => s.id === 'shield')!
  assert.equal(canBuyItem(item, p, []), false)
})

test('canBuyItem: 已有护盾不能再买护盾', () => {
  const p = makePlayer({ hasShield: true })
  const item = SHOP_ITEMS.find((s) => s.id === 'shield')!
  assert.equal(canBuyItem(item, p, []), false)
})

test('canBuyItem: 已有再投不能再买再投', () => {
  const p = makePlayer({ canReroll: true })
  const item = SHOP_ITEMS.find((s) => s.id === 'reroll')!
  assert.equal(canBuyItem(item, p, []), false)
})

test('canBuyItem: 无对手时不能买 freeze/swap/push', () => {
  const p = makePlayer()
  const others: Player[] = []
  assert.equal(
    canBuyItem(SHOP_ITEMS.find((s) => s.id === 'freeze')!, p, others),
    false,
  )
  assert.equal(
    canBuyItem(SHOP_ITEMS.find((s) => s.id === 'swap')!, p, others),
    false,
  )
  assert.equal(
    canBuyItem(SHOP_ITEMS.find((s) => s.id === 'push')!, p, others),
    false,
  )
})

test('canBuyItem: freeze 只对未石化对手可用', () => {
  const p = makePlayer({ id: 1 })
  const freeze = SHOP_ITEMS.find((s) => s.id === 'freeze')!
  assert.equal(
    canBuyItem(freeze, p, [makePlayer({ id: 2, frozen: true })]),
    false,
  )
  assert.equal(canBuyItem(freeze, p, [makePlayer({ id: 3 })]), true)
})

test('canBuyItem: 正常情况可购买', () => {
  const p = makePlayer()
  const other = makePlayer({ id: 2 })
  for (const item of SHOP_ITEMS) {
    assert.equal(canBuyItem(item, p, [other]), true)
  }
})
