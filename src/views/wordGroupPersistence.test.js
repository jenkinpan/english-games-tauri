import { test, expect, beforeEach, afterEach } from 'bun:test'
import { createRenderer } from 'vue'
import { useGameLogic as bomb } from './BombGame/script.ts'
import { useGameLogic as lucky } from './LuckyOneGame/script.ts'
import { useFlashcardGame as flashcard } from './FlashcardGame/script.ts'

const renderer = createRenderer({
  createComment: () => ({}),
  insert() {},
  remove() {},
})
const globals = ['localStorage', 'document']
let original
let app

beforeEach(() => {
  original = globals.map((key) =>
    Object.getOwnPropertyDescriptor(globalThis, key),
  )
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    },
  })
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { body: { style: {} } },
  })
})

afterEach(() => {
  app?.unmount()
  app = null
  globals.forEach((key, i) => {
    if (original[i]) Object.defineProperty(globalThis, key, original[i])
    else delete globalThis[key]
  })
})

function mount(useGame) {
  app?.unmount()
  let game
  app = renderer.createApp({
    setup() {
      game = useGame()
      return () => null
    },
  })
  app.mount({})
  return game
}

for (const [key, useGame] of [
  ['wordMemoryCards', flashcard],
  ['wordBombGame', bomb],
  ['luckyOneGame', lucky],
]) {
  test(`${key}: 分组增删词后切组和重载均保留修改`, () => {
    const groups = ['a', 'b'].map((id) => ({
      id,
      name: id,
      words: [id, 'last'],
    }))
    localStorage.setItem(key, JSON.stringify({ groups, currentGroupId: 'a' }))
    let game = mount(useGame)
    game.removeWord()
    game.selectGroup('b')
    expect(game.words.value).toEqual(['b', 'last'])
    game.addWord()
    game = mount(useGame)
    expect(game.words.value).toEqual(['b', 'last', ''])
    game.selectGroup('a')
    expect(game.words.value).toEqual(['a'])
  })

  test(`${key}: 临时词表增词后重载不影响已存分组`, () => {
    const groups = [{ id: 'a', name: 'a', words: ['saved'] }]
    localStorage.setItem(
      key,
      JSON.stringify({ groups, currentGroupId: null, words: ['draft'] }),
    )
    let game = mount(useGame)
    game.addWord()
    game = mount(useGame)
    expect(game.currentGroupId.value).toBeNull()
    expect(game.words.value).toEqual(['draft', ''])
    game.selectGroup('a')
    expect(game.words.value).toEqual(['saved'])
  })

  if (useGame !== flashcard) {
    test(`${key}: 旧版词表可加载，清空后临时词表独立保存`, () => {
      localStorage.setItem(key, JSON.stringify({ words: ['cat', 'dog'] }))
      let game = mount(useGame)
      const id = game.currentGroupId.value
      expect(id).toBeTruthy()
      game.confirmClearWords()
      game.removeWord()
      game.words.value[0] = 'temp'
      game.handleWordInput(0)
      game = mount(useGame)
      expect(game.currentGroupId.value).toBeNull()
      expect(game.words.value).toEqual(['temp'])
      game.selectGroup(id)
      expect(game.words.value).toEqual(['cat', 'dog'])
    })
  }
}
