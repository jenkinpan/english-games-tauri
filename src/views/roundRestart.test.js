import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { createRenderer, nextTick } from 'vue'
import { useWitchGame } from './WitchPoisonGame/script.ts'
import { useGameLogic as useDefenseGame } from './LexiconDefenseGame/script.ts'

let app
let previous
const globals = {
  localStorage: { getItem: () => null, setItem() {} },
  window: {
    AudioContext: class {
      createOscillator() {
        return {
          frequency: { setValueAtTime() {} },
          connect() {},
          start() {},
          stop() {},
        }
      }
      createGain() {
        return {
          gain: {
            setValueAtTime() {},
            linearRampToValueAtTime() {},
            exponentialRampToValueAtTime() {},
          },
          connect() {},
        }
      }
      close() {}
    },
  },
}
beforeEach(() => {
  jest.useFakeTimers()
  previous = Object.getOwnPropertyDescriptors(globalThis)
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, value })
  }
})
afterEach(() => {
  app.unmount()
  jest.useRealTimers()
  for (const key of Object.keys(globals)) {
    if (previous[key]) Object.defineProperty(globalThis, key, previous[key])
    else delete globalThis[key]
  }
})

async function mount(useGame) {
  let game
  app = createRenderer({
    createComment: () => ({}),
    insert() {},
    remove() {},
  }).createApp({
    setup() {
      game = useGame()
      return () => null
    },
  })
  app.mount({})
  await nextTick()
  return game
}

test('藏毒只接受首次选择，停止和重开都会取消旧的阶段切换', async () => {
  const game = await mount(useWitchGame)
  game.restartGame()
  game.handleCellClick(0)
  game.handleCellClick(1)
  expect(game.team1PoisonIndex.value).toBe(0)
  game.stopGame()
  jest.advanceTimersByTime(500)
  expect(game.gameState.value).toBe('setup')
  game.restartGame()
  game.handleCellClick(1)
  game.restartGame()
  jest.advanceTimersByTime(500)
  expect(game.gameState.value).toBe('team1Poison')
  game.handleCellClick(2)
  jest.advanceTimersByTime(500)
  expect(game.gameState.value).toBe('team2Poison')
})

test('塔防立即结算，快速重开后仍显示新局提示', async () => {
  const game = await mount(useDefenseGame)
  game.startGame()
  game.quitGame()
  expect(game.logText.value).toContain('最终得分：0')
  game.startGame()
  const prompt = game.logText.value
  jest.advanceTimersByTime(500)
  expect(game.logText.value).toBe(prompt)
})
