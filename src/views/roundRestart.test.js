import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { createRenderer, nextTick } from 'vue'
import { useWitchGame } from './WitchPoisonGame/script.ts'
import { useGameLogic as useDefenseGame } from './LexiconDefenseGame/script.ts'
import { useNamePicker } from './RandomNameGame/script.ts'

let app
let previous
const globals = {
  localStorage: { getItem: () => null, setItem() {} },
  document: { body: { style: {} } },
  requestAnimationFrame: () => 1,
  cancelAnimationFrame() {},
  window: {
    setInterval: (...args) => setInterval(...args),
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

test('塔防按实际答对数结算，区分超时、跳过和全部答对', async () => {
  const game = await mount(useDefenseGame)
  Object.defineProperty(globalThis, 'localStorage', { value: {
    getItem: () => JSON.stringify(Array(2).fill({ correct: 'a', clue: '字母' })),
  } })
  const answer = () => {
    game.moveLetterToSlot(0)
    game.checkAnswer()
  }
  game.startGame()
  jest.advanceTimersByTime(36000)
  expect(game.logText.value).toContain('答对 0/2')
  expect(game.hintText.value).not.toContain('所有错词已被纠正')
  game.startGame()
  answer()
  game.skipWave()
  expect(game.hintText.value).toContain('答对 1/2')
  game.startGame()
  answer()
  answer()
  expect(game.hintText.value).toContain('所有错词已被纠正。答对 2/2')
})

test('点名时重置会停止计时，不开奖也不触发庆祝', async () => {
  const game = await mount(useNamePicker)
  game.startSelection()
  jest.advanceTimersByTime(1000)
  expect(game.duration.value).toBe(1)
  game.resetSystem()
  await nextTick()
  jest.advanceTimersByTime(1000)
  expect(game.isSelecting.value).toBe(false)
  expect(game.duration.value).toBe(0)
  expect(game.selectedId.value).toBe('')
  expect(game.screenFlash.value).toBe(false)
  expect(game.showModal.value).toBe(false)
  expect(game.records.value).toHaveLength(0)
})
