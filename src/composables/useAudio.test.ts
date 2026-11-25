import test from 'node:test'
import assert from 'node:assert/strict'

class FakeOscillator {
  frequency: { value: number } = { value: 0 }
  type: OscillatorType = 'sine'
  started = false
  stopped = false
  connect() {}
  start() {
    this.started = true
  }
  stop() {
    this.stopped = true
  }
}

class FakeGain {
  gain = {
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  }
  connect() {}
}

class FakeAudioContext {
  static instances = 0
  static lastInstance: FakeAudioContext | null = null
  state = 'suspended'
  currentTime = 0
  destination = {}
  closed = false
  oscillators: FakeOscillator[] = []
  constructor() {
    FakeAudioContext.instances++
    FakeAudioContext.lastInstance = this
  }
  resume() {
    this.state = 'running'
  }
  createOscillator() {
    const osc = new FakeOscillator()
    this.oscillators.push(osc)
    return osc
  }
  createGain() {
    return new FakeGain()
  }
  close() {
    this.closed = true
  }
}

;(globalThis as any).window = {
  AudioContext: FakeAudioContext,
  webkitAudioContext: FakeAudioContext,
}

import { useAudio } from './useAudio.ts'

test('lazy_context_creation', () => {
  FakeAudioContext.instances = 0
  const { playTone } = useAudio()
  assert.equal(FakeAudioContext.instances, 0)
  playTone(440, 0.2)
  assert.equal(FakeAudioContext.instances, 1)
  playTone(880, 0.1, 'sawtooth', { gain: 0.5 })
  assert.equal(FakeAudioContext.instances, 1)
})

test('playTone_sets_frequency_type_and_envelope', () => {
  FakeAudioContext.instances = 0
  const { playTone } = useAudio()
  playTone(440, 0.2)
  const ctx = FakeAudioContext.lastInstance!
  const osc = ctx.oscillators[0]
  assert.equal(osc.frequency.value, 440)
  assert.equal(osc.type, 'sine')
  assert.equal(osc.started, true)
  assert.equal(osc.stopped, true)
})

test('close_releases_context', () => {
  FakeAudioContext.instances = 0
  const { playTone, close } = useAudio()
  playTone(440, 0.2)
  close()
  assert.equal(FakeAudioContext.lastInstance!.closed, true)
})
