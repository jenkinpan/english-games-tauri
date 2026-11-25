export interface ToneOptions {
  gain?: number
  attack?: number
  decay?: number
}

export interface AudioHandle {
  ensureAudioContext: () => AudioContext | null
  playTone: (
    frequency: number,
    duration: number,
    type?: OscillatorType,
    options?: ToneOptions,
  ) => void
  close: () => void
}

export function useAudio(): AudioHandle {
  let ctx: AudioContext | null = null

  function ensureAudioContext(): AudioContext | null {
    if (!ctx) {
      const Ctor: typeof AudioContext =
        window.AudioContext || (window as any).webkitAudioContext
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  }

  function playTone(
    frequency: number,
    duration: number,
    type: OscillatorType = 'sine',
    options: ToneOptions = {},
  ): void {
    const context = ensureAudioContext()
    if (!context) return
    const { gain = 0.3, attack = 0.02, decay = 0.001 } = options

    const osc = context.createOscillator()
    const gainNode = context.createGain()

    osc.connect(gainNode)
    gainNode.connect(context.destination)

    osc.frequency.value = frequency
    osc.type = type

    const now = context.currentTime
    gainNode.gain.setValueAtTime(0, now)
    gainNode.gain.linearRampToValueAtTime(gain, now + attack)
    gainNode.gain.exponentialRampToValueAtTime(decay, now + duration)

    osc.start(now)
    osc.stop(now + duration + 0.1)
  }

  function close(): void {
    if (ctx) {
      ctx.close()
      ctx = null
    }
  }

  return { ensureAudioContext, playTone, close }
}
