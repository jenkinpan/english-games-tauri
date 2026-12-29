import type { WordPair } from './script'

export const OPTION_COUNT = 4

export function shuffle<T>(list: T[]): T[] {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function prepareRound(words: WordPair[]): WordPair[] {
  const unique = new Map<string, WordPair>()
  for (const word of words) {
    const english = word.english.trim()
    const key = english.toLowerCase()
    if (english && word.chinese.trim() && !unique.has(key))
      unique.set(key, { ...word, english })
  }
  return unique.size < OPTION_COUNT
    ? []
    : shuffle([...unique.values()]).slice(0, 10)
}
