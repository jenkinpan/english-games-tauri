import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { createRenderer } from 'vue'
import { useCategoryGame } from './script.ts'

const renderer = createRenderer({
  createComment: () => ({}),
  insert() {},
  remove() {},
})

const originals = new Map()
let app, game, playCount

beforeEach(() => {
  jest.useFakeTimers()
  playCount = 0
  const audioParam = {
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  }
  const globals = {
    document: { body: { style: {} } },
    localStorage: { getItem: () => null, setItem() {} },
    window: {
      AudioContext: class {
        createOscillator() {
          return {
            frequency: audioParam,
            connect() {},
            start() {
              playCount++
            },
            stop() {},
          }
        }
        createGain() {
          return { gain: audioParam, connect() {} }
        }
        close() {}
      },
    },
  }
  for (const [key, value] of Object.entries(globals)) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, value })
  }
  app = renderer.createApp({
    setup() {
      game = useCategoryGame()
      return () => null
    },
  })
  app.mount({})
  game.startGame()
  for (const word of game.poolWords.value) {
    game.handleWordClick(word)
    game.handleCategoryClick(word.categoryId)
  }
})

afterEach(() => {
  app?.unmount()
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete globalThis[key]
  }
  jest.useRealTimers()
})

test('最后一词匹配后延迟 500 毫秒显示胜利弹窗并播放音效', () => {
  const sounds = playCount
  jest.advanceTimersByTime(499)
  expect(game.showWinModal.value).toBe(false)
  jest.advanceTimersByTime(1)
  expect(game.showWinModal.value).toBe(true)
  expect(playCount).toBeGreaterThan(sounds)
})

for (const action of ['resetGame', 'startGame', 'unmount']) {
  test(`最后一词匹配后 ${action}，旧局不再弹窗或播放音效`, () => {
    if (action === 'unmount') {
      app.unmount()
      app = null
    } else game[action]()
    const sounds = playCount
    jest.advanceTimersByTime(500)
    expect(game.showWinModal.value).toBe(false)
    expect(playCount).toBe(sounds)
  })
}
