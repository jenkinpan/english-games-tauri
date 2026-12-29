import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { createRenderer } from 'vue'
import { useBubblePopGame } from './script.ts'

const renderer = createRenderer({
  createComment: () => ({}),
  insert() {},
  remove() {},
})

let app, game, frame
const originals = new Map()

beforeEach(() => {
  jest.useFakeTimers()
  const globals = {
    window: {
      innerHeight: 800,
      AudioContext: class {
        createOscillator() {
          return {
            frequency: {
              setValueAtTime() {},
              exponentialRampToValueAtTime() {},
            },
            connect() {},
            start() {},
            stop() {},
          }
        }
        createGain() {
          return {
            connect() {},
            gain: {
              setValueAtTime() {},
              linearRampToValueAtTime() {},
              exponentialRampToValueAtTime() {},
            },
          }
        }
        close() {}
      },
    },
    document: {
      addEventListener() {},
      removeEventListener() {},
      body: { style: {} },
    },
    ResizeObserver: class {
      disconnect() {}
    },
    localStorage: { getItem: () => null },
    requestAnimationFrame(callback) {
      frame = callback
      return 1
    },
    cancelAnimationFrame() {
      frame = null
    },
  }
  for (const [key, value] of Object.entries(globals)) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { configurable: true, value })
  }
  app = renderer.createApp({
    setup() {
      game = useBubblePopGame()
      return () => null
    },
  })
  app.mount({})
  game.currentGroup.value.pairs.splice(2)
})

afterEach(() => {
  app?.unmount()
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete globalThis[key]
  }
  jest.useRealTimers()
})

function popTarget() {
  frame(performance.now())
  const target = game.activeBubbles.value.find(
    (bubble) => bubble.word === game.currentTarget.value.english,
  )
  game.handleBubbleClick(target.id)
}

test('答对后立即重开，旧回调不会换题或删除新局气泡', async () => {
  await game.startGame()
  popTarget()
  await game.startGame()
  frame(performance.now())
  const target = game.currentTarget.value
  const bubble = game.activeBubbles.value[0]
  jest.advanceTimersByTime(700)
  expect(game.currentTarget.value).toBe(target)
  expect(game.activeBubbles.value[0]).toBe(bubble)
  expect(game.clueFading.value).toBe(false)
})

test('最后一条命耗尽后重开，不会被旧局判负', async () => {
  await game.startGame()
  frame(performance.now())
  game.lives.value = 1
  game.activeBubbles.value[0].y = -121
  frame(performance.now())
  expect(game.lives.value).toBe(0)
  await game.startGame()
  jest.advanceTimersByTime(500)
  expect(game.gamePhase.value).toBe('playing')
  expect(game.lives.value).toBe(3)
})

for (const action of ['reset', 'unmount']) {
  test(`最后一题答对后 ${action}，不再触发胜利`, async () => {
    await game.startGame()
    popTarget()
    jest.advanceTimersByTime(150)
    popTarget()
    if (action === 'reset') game.resetGame()
    else {
      app.unmount()
      app = null
    }
    const phase = game.gamePhase.value
    jest.advanceTimersByTime(700)
    expect(game.gamePhase.value).toBe(phase)
    expect(game.highScore.value).toBe(0)
  })
}

for (const hz of [60, 120]) {
  test(`${hz} Hz 运行一秒的位移相同，恢复时不计入暂停时间`, async () => {
    await game.startGame()
    frame(0)
    const bubble = game.activeBubbles.value[0]
    const startY = bubble.y
    bubble.speed = 48
    for (let i = 1; i <= hz; i++) frame((1000 * i) / hz)
    expect(startY - bubble.y).toBeCloseTo(48)
    game.pauseGame()
    game.resumeGame()
    frame(31000)
    expect(startY - bubble.y).toBeCloseTo(48)
    frame(31000 + 1000 / hz)
    expect(startY - bubble.y).toBeCloseTo(48 + 48 / hz)
  })
}
