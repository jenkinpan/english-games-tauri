import { test, expect, jest, afterEach } from 'bun:test'
import { createRenderer } from 'vue'
import { useGameLogic } from './script.ts'

const renderer = createRenderer({
  createComment: () => ({}),
  insert() {},
  remove() {},
})
const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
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
function setup() {
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  })
  jest.useFakeTimers()
  return mount()
}
afterEach(() => {
  app.unmount()
  jest.useRealTimers()
  if (original) Object.defineProperty(globalThis, 'localStorage', original)
  else delete globalThis.localStorage
})

test('默认词有离线图示，缺图的自定义词不会启动游戏', () => {
  const game = setup()
  for (const word of [...game.words.value]) {
    game.words.value = [word]
    game.startGame()
    expect(game.currentPicture?.value).toMatch(/\p{Extended_Pictographic}/u)
    game.resetGame()
  }
  game.words.value = ['unknown']
  game.startGame()
  expect(game.gameStarted.value).toBe(false)
  expect(game.pictureWarning.value).toContain('unknown')
})

test('连续提交只计分一次，重开时不执行上局换题', () => {
  const game = setup()
  game.startGame()
  game.guessInput.value = game.currentWord.value
  game.submitGuess()
  game.submitGuess()
  expect(game.score.value).toBe(100)
  game.resetGame()
  game.startGame()
  jest.advanceTimersByTime(2000)
  expect(game.currentWordIndex.value).toBe(0)
})

test('关卡数只统计本局非空词条，不随编辑变化；无语音设备禁用提示', () => {
  const game = setup()
  game.words.value = ['apple', ' ', 'cat']
  game.startGame()
  game.words.value = ['banana']
  expect(game.totalLevels.value).toBe(2)
  expect(game.speechSupported.value).toBe(false)
})

test('减词后重新进入，已删除的词不会恢复', () => {
  const game = setup()
  game.removeWord()
  app.unmount()
  expect(mount().words.value).toEqual(['apple', 'banana'])
})

test('旧词库混有缺图词时保留原词，另建分组后可以开局', () => {
  setup()
  app.unmount()
  const words = ['apple', 'rainbow']
  localStorage.setItem('guessWordGame', JSON.stringify({ words }))
  const game = mount()
  const originalId = game.currentGroupId.value
  expect(game.words.value).toEqual(words)
  expect(game.pictureWarning.value).toContain('rainbow')
  game.startGame()
  expect(game.gameStarted.value).toBe(false)
  jest.advanceTimersByTime(1)
  game.openSaveGroupModal()
  game.groupNameInput.value = '本节课'
  game.saveGroup()
  game.words.value[0] = 'cat'
  game.handleWordInput()
  game.startGame()
  expect(game.currentPicture.value).toBe('🐈')
  game.resetGame()
  game.selectGroup(originalId)
  expect(game.words.value).toEqual(words)
})
