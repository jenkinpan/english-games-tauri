import { test, expect } from 'bun:test'
import { createRenderer, nextTick } from 'vue'
import { useListenPickGame } from './script'

const renderer = createRenderer({
  createComment: () => ({}),
  insert() {},
  remove() {},
})

async function withGame(platform, check) {
  const globals = {
    window: platform,
    document: { body: { style: {} } },
    localStorage: { getItem: () => null, setItem() {} },
  }
  const originals = Object.getOwnPropertyDescriptors(globalThis)
  let game
  const app = renderer.createApp({
    setup() {
      game = useListenPickGame()
      return () => null
    },
  })
  try {
    for (const [key, value] of Object.entries(globals)) {
      Object.defineProperty(globalThis, key, { configurable: true, value })
    }
    app.mount({})
    game.startGame()
    await check(game)
    await nextTick()
  } finally {
    app.unmount()
    for (const key of Object.keys(globals)) {
      if (originals[key]) Object.defineProperty(globalThis, key, originals[key])
      else delete globalThis[key]
    }
  }
}

test('在线播放被拒后保留题号、分数和连击；重试成功才可判分', async () => {
  let audio
  let offline = false
  class Audio {
    constructor(src) {
      this.word = new URL(src).searchParams.get('audio')
      audio = this
    }
    pause() {}
    play() {
      return offline ? Promise.reject(new Error('offline')) : Promise.resolve()
    }
  }
  await withGame({ Audio }, async (game) => {
    const answer = () =>
      game.options.value.find((option) => option.word.english === audio.word)
    audio.onended()
    game.selectOption(answer())
    game.pauseGame()
    offline = true
    game.resumeGame()
    game.selectOption(answer())
    await Promise.resolve()
    expect(game.playback.value).toBe('failed')
    game.selectOption(answer())
    expect(game.answered.value).toBe(false)
    expect(game.score.value).toBe(10)
    expect(game.combo.value).toBe(1)

    const failed = audio
    offline = false
    game.replay()
    failed.onended()
    expect(game.playback.value).toBe('pending')
    expect(audio.word).toBe(failed.word)
    expect(game.questionNumber.value).toBe(2)
    audio.onended()
    game.selectOption(answer())
    expect(game.score.value).toBe(22)
  })
})

test('本地朗读失败可退出，已退出的播放回调不会解锁新题', async () => {
  let utterance
  const platform = {
    SpeechSynthesisUtterance: class {},
    speechSynthesis: {
      getVoices: () => [],
      addEventListener() {},
      removeEventListener() {},
      cancel() {},
      speak(request) {
        utterance = request
      },
    },
  }
  await withGame(platform, (game) => {
    utterance.onerror()
    expect(game.playback.value).toBe('failed')
    game.exitToStart()
    expect(game.isPlaying.value).toBe(false)
    game.startGame()
    const cancelled = utterance
    game.exitToStart()
    game.startGame()
    cancelled.onend()
    game.selectOption(game.options.value[0])
    expect(game.answered.value).toBe(false)
    utterance.onend()
    expect(game.playback.value).toBe('ready')
  })
})
