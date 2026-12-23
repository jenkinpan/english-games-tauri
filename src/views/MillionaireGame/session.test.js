import test from 'node:test'
import assert from 'node:assert/strict'
import { createRenderer, nextTick } from 'vue'
import { useGameLogic } from './script.ts'

// Mount the real composable, including its save and restore lifecycle.
const renderer = createRenderer({
  createComment: () => ({}),
  insert() {},
  remove() {},
})

async function withSession(run) {
  const storage = new Map([['millionaire_sound_enabled', '0']])
  const globals = {
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    window: {
      setTimeout: (fn, ms) => setTimeout(fn, ms === 500 ? 15 : 1),
      setInterval: (fn) => setInterval(fn, 1),
      clearInterval, clearTimeout, addEventListener() {}, removeEventListener() {},
    },
    document: { body: { style: {} }, querySelector: () => null },
  }
  const original = Object.getOwnPropertyDescriptors(globalThis)
  let app
  function mount() {
    let game
    app = renderer.createApp({
      setup() {
        game = useGameLogic()
        return () => null
      },
    })
    app.mount({})
    return game
  }
  function leave() {
    app.unmount()
    app = undefined
  }
  try {
    for (const [key, value] of Object.entries(globals)) {
      Object.defineProperty(globalThis, key, { configurable: true, value })
    }
    await run({ mount, leave, storage })
  } finally {
    if (app) leave()
    for (const key of Object.keys(globals)) {
      if (original[key]) Object.defineProperty(globalThis, key, original[key])
      else delete globalThis[key]
    }
  }
}

async function reachQuestion(game) {
  game.rollDice()
  for (let i = 0; i < 200 && !game.gameModal.show; i++) {
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
  assert.match(game.gameModal.title, /智慧试炼/)
  assert.ok(game.players.value[game.currentPlayer.value - 1].position > 0)
}

test('答题中自动存档、离开再进入均恢复掷骰前的回合', () =>
  withSession(async ({ mount, leave, storage }) => {
    let game = mount()
    await reachQuestion(game)
    await new Promise((resolve) => setTimeout(resolve, 30))
    const saved = JSON.parse(storage.get('millionaire_game_state'))
    assert.equal(saved.players[0].position, 0)
    leave()
    game = mount()
    assert.equal(game.currentPlayer.value, 1)
    assert.equal(game.players.value[0].position, 0)
    assert.deepEqual(game.gameLog.value, [])
    await reachQuestion(game)
  }))

test('事件结算后撤销并续局，完整恢复掷骰前存档', () =>
  withSession(async ({ mount, leave, storage }) => {
    const game = mount()
    // 火箭格直接结算，确保本次回合会改变棋盘、玩家位置和得分。
    for (const cell of game.boardCells.value) cell.type = 'warp_win'
    await reachQuestion(game)
    const checkpoint = JSON.parse(storage.get('millionaire_game_state'))
    game.gameModal.buttons.find((button) => button.text.includes('答对')).action()
    assert.equal(game.currentPlayer.value, 2)
    assert.ok(game.players.value[0].score > 0)
    game.undo()
    leave()
    assert.deepEqual(JSON.parse(storage.get('millionaire_game_state')), checkpoint)
    const resumed = mount()
    assert.equal(resumed.currentPlayer.value, 1)
    assert.equal(resumed.players.value[0].position, 0)
    await reachQuestion(resumed)
  }))

test('完成答题后续局保留抽题记录，切换题组才清空', () =>
  withSession(async ({ mount, leave, storage }) => {
    let game = mount()
    game.createGroup()
    const group = game.currentGroup.value
    group.questions = ['one', 'two'].map((q) => ({ id: q, q, a: q }))
    await reachQuestion(game)
    const first = game.gameModal.body
    game.gameModal.buttons.find((b) => b.text.includes('答错')).action()
    leave()
    const counts = JSON.parse(storage.get('millionaire_game_state')).questionUseCount
    assert.equal(counts.length, 1)
    game = mount()
    await nextTick()
    assert.equal(game.currentGroupId.value, group.id)
    assert.equal(game.currentPlayer.value, 2)
    await reachQuestion(game)
    assert.deepEqual(JSON.parse(storage.get('millionaire_game_state')).questionUseCount, counts)
    assert.notEqual(game.gameModal.body, first)
    game.gameModal.buttons.find((b) => b.text.includes('答错')).action()
    game.currentGroupId.value = game.questionGroups.value[0].id
    leave()
    assert.deepEqual(JSON.parse(storage.get('millionaire_game_state')).questionUseCount, [])
  }))

test('战队商店仅在有未石化敌人时出售寒冰锁链', () =>
  withSession(async ({ mount }) => {
    const game = mount()
    for (let i = 0; i < 2; i++) {
      game.confirmChangePlayerCount(1)
      game.gameModal.buttons[0].action()
    }
    game.toggleTeamMode()
    const [buyer, enemy, , otherEnemy] = game.players.value
    buyer.coins = 20
    enemy.frozen = otherEnemy.frozen = true
    const item = game.SHOP_ITEMS.find((s) => s.id === 'freeze')
    assert.equal(game.shopItemAvailable(item), false)
    game.buyShopItem('freeze')
    assert.equal(game.gameModal.show, false)
    assert.equal(buyer.coins, 20)
    enemy.frozen = false
    assert.equal(game.shopItemAvailable(item), true)
    game.buyShopItem('freeze')
    assert.equal(game.gameModal.buttons.length, 2) // 唯一敌人和取消按钮
    game.gameModal.buttons[0].action()
    assert.equal(enemy.frozen, true)
    assert.equal(buyer.coins, 20 - item.cost)
  }))
