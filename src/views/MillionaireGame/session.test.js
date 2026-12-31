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
    FileReader: class {
      readAsText(text) {
        this.result = text
        this.onload()
      }
    },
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

test('删除题组时 Esc 先取消确认，再关闭设置', () =>
  withSession(async ({ mount }) => {
    let keydown
    window.addEventListener = (event, handler) => {
      if (event === 'keydown') keydown = handler
    }
    const game = mount()
    game.showSettings.value = true
    game.createGroup()
    game.deleteGroup(game.currentGroupId.value)
    assert.equal(game.showDeleteGroupConfirm.value, true)
    keydown({ key: 'Escape' })
    assert.equal(game.showDeleteGroupConfirm.value, false)
    assert.equal(game.showSettings.value, true)
    keydown({ key: 'Escape' })
    assert.equal(game.showSettings.value, false)
  }))

test('题库存档损坏后仍可编辑和重载，自动保存不会覆盖原文', () =>
  withSession(async ({ mount, leave, storage }) => {
    const key = 'millionaire_data_v2'
    const damaged = '[{"name":"我的题库","questions":['
    storage.set(key, damaged)
    const game = mount()
    assert.equal(storage.get(key), damaged)
    game.currentGroup.value.name = '恢复后的题库'
    await nextTick()
    leave()
    assert.equal(mount().currentGroup.value.name, '恢复后的题库')
    assert.equal(storage.get(key), damaged)
  }))

test('导入题库写入失败时保留原题库和选择，重试成功后立即持久化', () =>
  withSession(async ({ mount, storage }) => {
    const game = mount()
    const key = 'millionaire_data_v2'
    const previous = storage.get(key)
    const selected = game.currentGroupId.value
    const file = JSON.stringify({
      name: '水果',
      questions: [{ q: '苹果', a: 'apple' }],
    })
    document.createElement = () => ({
      click() {
        this.onchange({ target: { files: [file] } })
      },
    })
    const setItem = localStorage.setItem
    localStorage.setItem = () => {
      throw new Error('存储空间不足')
    }
    try {
      game.importGroups()
      assert.equal(game.gameModal.show, true)
      assert.match(game.gameModal.title, /导入失败/)
      assert.match(game.gameModal.body, /存储空间不足/)
      assert.equal(storage.get(key), previous)
      assert.deepEqual(game.questionGroups.value, JSON.parse(previous))
      assert.equal(game.currentGroupId.value, selected)
    } finally {
      localStorage.setItem = setItem
    }
    game.importGroups()
    assert.match(game.gameModal.title, /导入成功/)
    const saved = JSON.parse(storage.get(key))
    assert.deepEqual(saved.slice(0, -1), JSON.parse(previous))
    assert.equal(saved.at(-1).name, '水果 (导入)')
    assert.equal(game.currentGroupId.value, saved.at(-1).id)
    await nextTick()
  }))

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
