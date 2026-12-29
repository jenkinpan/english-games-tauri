import test from 'node:test'
import assert from 'node:assert/strict'
import { createRenderer } from 'vue'
import { useGameLogic } from './script.ts'

test('关闭结算弹窗后，另一方继续点击不能得分或改判', () => {
  const originals = Object.getOwnPropertyDescriptors(globalThis)
  const globals = {
    localStorage: { getItem: () => null, setItem() {} },
    document: { body: { style: {} } },
  }
  let game
  const app = createRenderer({
    createComment: () => ({}),
    insert() {},
    remove() {},
  }).createApp({
    setup() {
      game = useGameLogic()
      return () => null
    },
  })

  function clearCards(index) {
    const cards = game.players[index].cards
    for (const card of cards.filter((c) => c.type === 'english')) {
      game.handleCardClick(index, card)
      game.handleCardClick(
        index,
        cards.find((c) => c.id === `cn-${card.wordId}`),
      )
    }
  }

  try {
    for (const [key, value] of Object.entries(globals)) {
      Object.defineProperty(globalThis, key, { configurable: true, value })
    }
    app.mount({})
    game.startGame()
    clearCards(0)
    assert.equal(game.showResult.value, true)
    assert.match(game.winnerText.value, /蓝方全部通关/)
    game.showResult.value = false
    clearCards(1)
    assert.equal(game.players[1].score, 0)
    assert.match(game.winnerText.value, /蓝方全部通关/)
    assert.equal(game.showResult.value, false)
  } finally {
    app.unmount()
    for (const key of Object.keys(globals)) {
      if (originals[key]) Object.defineProperty(globalThis, key, originals[key])
      else delete globalThis[key]
    }
  }
})
