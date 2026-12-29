import { ref, computed, onUnmounted } from 'vue'
import type { Ref, ComputedRef } from 'vue'

export interface SpeakOptions {
  rate?: number
  pitch?: number
  volume?: number
  lang?: string
  onResult?: (played: boolean) => void
}

export interface SpeechState {
  isSupported: ComputedRef<boolean>
  isSpeaking: Ref<boolean>
  speak: (text: string, options?: SpeakOptions) => void
  cancel: () => void
}

const isSpeaking = ref(false)
let requestId = 0

let cachedVoice: SpeechSynthesisVoice | null = null
let voicesResolved = false
let usageCount = 0
let onVoicesChanged: (() => void) | null = null

let fallbackAudio: HTMLAudioElement | null = null

function pickEnglishVoice(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices()
  if (voices.length === 0) return null

  const target = lang.toLowerCase()
  return (
    voices.find((v) => v.lang.toLowerCase() === target) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    voices.find((v) => /english/i.test(v.name)) ||
    voices[0]
  )
}

function resolveVoice(lang: string) {
  if (voicesResolved) return
  const voice = pickEnglishVoice(lang)
  if (voice) {
    cachedVoice = voice
    voicesResolved = true
  }
}

function youdaoUrl(text: string, lang: string): string {
  const type = lang.toLowerCase().startsWith('en-gb') ? 1 : 2
  return `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&type=${type}`
}

export function useSpeech(): SpeechState {
  const localSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window
  const audioSupported = typeof window !== 'undefined' && 'Audio' in window
  if (localSupported) {
    usageCount++
    if (!voicesResolved && !onVoicesChanged) {
      resolveVoice('en-US')
      if (!voicesResolved) {
        onVoicesChanged = () => resolveVoice('en-US')
        window.speechSynthesis.addEventListener(
          'voiceschanged',
          onVoicesChanged,
        )
      }
    }
  }

  const cancel = () => {
    requestId++
    if (localSupported) window.speechSynthesis.cancel()
    if (fallbackAudio) fallbackAudio.pause()
    fallbackAudio = null
    isSpeaking.value = false
  }

  const speak = (text: string, options: SpeakOptions = {}) => {
    if (!text.trim()) return options.onResult?.(false)

    cancel()

    const id = requestId
    const start = () => {
      if (id === requestId) isSpeaking.value = true
    }
    const finish = (played: boolean) => {
      if (id !== requestId) return
      requestId++
      isSpeaking.value = false
      options.onResult?.(played)
    }
    const lang = options.lang ?? 'en-US'
    try {
      if (!localSupported) {
        if (!audioSupported) return finish(false)
        const audio = new window.Audio(youdaoUrl(text, lang))
        fallbackAudio = audio
        audio.playbackRate = options.rate ?? 0.9
        audio.volume = options.volume ?? 1
        audio.onplaying = start
        audio.onended = () => finish(true)
        audio.onerror = () => finish(false)
        audio.play()?.catch(() => finish(false))
        return
      }
      if (!voicesResolved) resolveVoice(lang)
      const utterance = new window.SpeechSynthesisUtterance(text)
      utterance.lang = lang
      utterance.rate = options.rate ?? 0.85
      utterance.pitch = options.pitch ?? 1
      utterance.volume = options.volume ?? 1
      if (cachedVoice) utterance.voice = cachedVoice

      utterance.onstart = start
      utterance.onend = () => finish(true)
      utterance.onerror = () => finish(false)

      window.speechSynthesis.speak(utterance)
    } catch {
      finish(false)
    }
  }

  onUnmounted(() => {
    cancel()
    if (localSupported) {
      usageCount = Math.max(0, usageCount - 1)
      if (usageCount === 0 && onVoicesChanged) {
        window.speechSynthesis.removeEventListener(
          'voiceschanged',
          onVoicesChanged,
        )
        onVoicesChanged = null
      }
    }
  })

  return {
    isSupported: computed(() => localSupported || audioSupported),
    isSpeaking,
    speak,
    cancel,
  }
}
