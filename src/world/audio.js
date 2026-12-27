// Every sound is synthesised with Web Audio, so the world ships no audio files.
const MUTE_KEY = 'sb-world-muted'

export const isMuted = () => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export function createAudio() {
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return { drive() {}, ambience() {}, play() {}, setMuted() {}, dispose() {} }
  const ctx = new Context()
  const master = ctx.createGain()
  master.gain.value = isMuted() ? 0 : 0.7
  master.connect(ctx.destination)

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  const chain = (...nodes) => nodes.reduce((a, b) => (a.connect(b), b))
  const gainNode = (value = 0) => {
    const g = ctx.createGain()
    g.gain.value = value
    return g
  }
  const filter = (type, frequency, q = 1) => {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = frequency
    f.Q.value = q
    return f
  }
  const loop = (...through) => {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    chain(source, ...through, master)
    source.start()
  }

  // surf: low noise that swells and falls
  const sea = gainNode(0.05)
  loop(filter('lowpass', 420), sea)
  const swell = ctx.createOscillator()
  swell.frequency.value = 0.13
  chain(swell, gainNode(0.03)).connect(sea.gain)
  swell.start()
  const fountain = gainNode()
  loop(filter('highpass', 1800), filter('lowpass', 6000), fountain)
  const skid = gainNode()
  loop(filter('bandpass', 1100, 6), skid)

  // engine: two detuned saws whose pitch follows the revs
  const engineGain = gainNode()
  const engineTone = filter('lowpass', 300)
  chain(engineTone, engineGain, master)
  const cylinders = [1, 0.503].map((ratio) => {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = 40 * ratio
    o.connect(engineTone)
    o.start()
    return { o, ratio }
  })

  const ease = (param, value, time = 0.08) => param.setTargetAtTime(value, ctx.currentTime, time)

  // one-shot building blocks
  const tone = (from, to, length, volume, type = 'sine', delay = 0) => {
    const t = ctx.currentTime + delay
    const o = ctx.createOscillator()
    const g = gainNode()
    o.type = type
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + length)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(volume, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.001, t + length)
    chain(o, g, master)
    o.start(t)
    o.stop(t + length + 0.05)
  }
  const hiss = (type, frequency, length, volume, delay = 0) => {
    const t = ctx.currentTime + delay
    const source = ctx.createBufferSource()
    const g = gainNode()
    source.buffer = noise
    g.gain.setValueAtTime(volume, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + length)
    chain(source, filter(type, frequency), g, master)
    source.start(t, Math.random())
    source.stop(t + length + 0.05)
  }

  const sounds = {
    step: () => hiss('lowpass', 900, 0.07, 0.16),
    jump: () => tone(240, 520, 0.18, 0.14, 'triangle'),
    land: () => hiss('lowpass', 500, 0.14, 0.3),
    door: () => { tone(130, 70, 0.14, 0.35, 'square'); hiss('lowpass', 1200, 0.08, 0.25) },
    ignition: () => { tone(45, 120, 0.45, 0.18, 'sawtooth', 0.12); tone(120, 60, 0.3, 0.12, 'sawtooth', 0.55) },
    horn: () => { tone(392, 390, 0.45, 0.16, 'square'); tone(494, 492, 0.45, 0.14, 'square') },
    crash: (k = 1) => { hiss('lowpass', 2200, 0.3, 0.55 * k); tone(110, 35, 0.3, 0.55 * k) },
    splash: (k = 1) => { hiss('bandpass', 1400, 0.45, 0.45 * k); hiss('highpass', 3500, 0.3, 0.2 * k, 0.05) },
    bounce: (k = 1) => tone(320 + Math.random() * 90, 150, 0.14, 0.28 * k),
    discover: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.35, 0.14, 'triangle', i * 0.08)),
    firework: () => {
      tone(90, 40, 0.5, 0.35)
      for (let i = 0; i < 9; i++) hiss('highpass', 4000, 0.06, 0.16, 0.1 + Math.random() * 0.6)
    },
  }
  const last = {}

  // browsers keep audio suspended until the visitor interacts
  // resume/suspend reject if the world closes while they are still pending
  const ignore = () => {}
  const wake = () => { if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(ignore) }
  const visibility = () => (document.hidden ? ctx.suspend() : ctx.resume()).catch(ignore)
  window.addEventListener('pointerdown', wake)
  window.addEventListener('keydown', wake)
  document.addEventListener('visibilitychange', visibility)
  wake()

  return {
    // speed 0..1, only audible while sitting in a car
    drive(active, speed = 0, throttle = 0, slide = 0) {
      cylinders.forEach(({ o, ratio }) => ease(o.frequency, (42 + speed * 115 + Math.abs(throttle) * 14) * ratio))
      ease(engineTone.frequency, 260 + speed * 1100 + Math.abs(throttle) * 250)
      ease(engineGain.gain, active ? 0.07 + speed * 0.06 + Math.abs(throttle) * 0.03 : 0)
      ease(skid.gain, active ? slide * 0.22 : 0, 0.05)
    },
    // closeness 0..1 to the nearest fountain
    ambience(closeness) {
      ease(fountain.gain, closeness * closeness * 0.09, 0.2)
    },
    // `gap` stops a repeating contact from machine-gunning the same sound
    play(name, strength, gap = 0) {
      if (ctx.state !== 'running' || ctx.currentTime - (last[name] ?? -9) < gap) return
      last[name] = ctx.currentTime
      sounds[name](strength)
    },
    setMuted(value) {
      try {
        localStorage.setItem(MUTE_KEY, value ? '1' : '0')
      } catch {
        // storage disabled: the choice just won't persist
      }
      ease(master.gain, value ? 0 : 0.7, 0.03)
    },
    dispose() {
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
      document.removeEventListener('visibilitychange', visibility)
      ctx.close()
    },
  }
}
