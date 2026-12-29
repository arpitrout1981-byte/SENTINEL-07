// Short synthesized mechanical effects. Audio starts only on an explicit opt-in.
let ctx: AudioContext | undefined,
  master: GainNode,
  motor: OscillatorNode,
  level: GainNode,
  wind: GainNode
export function sound(on: boolean) {
  if (typeof AudioContext === 'undefined' || (!ctx && !on)) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    motor = ctx.createOscillator()
    motor.type = 'triangle'
    level = ctx.createGain()
    level.gain.value = 0
    motor.connect(level).connect(master)
    motor.start()
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const channel = noise.getChannelData(0)
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.loop = true
    src.buffer = noise
    wind = ctx.createGain()
    wind.gain.value = 0.05
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = 490
    src.connect(filter).connect(wind).connect(master)
    src.start()
  }
  if (on) void ctx.resume()
  master.gain.setTargetAtTime(on ? 0.48 : 0, ctx.currentTime, 0.025)
}
export function clickFx(deep = false) {
  if (!ctx) return
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime
  o.type = deep ? 'sawtooth' : 'sine'
  o.frequency.setValueAtTime(deep ? 165 : 980, t)
  o.frequency.exponentialRampToValueAtTime(deep ? 40 : 500, t + 0.06)
  g.gain.value = deep ? 0.25 : 0.12
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11)
  o.connect(g).connect(master)
  o.start()
  o.stop(t + 0.12)
}
export function engine(active: boolean, v = 0, drive = false) {
  if (!ctx) return
  const t = ctx.currentTime
  motor.frequency.setTargetAtTime(
    (drive ? 42 : 100) + v * (drive ? 5 : 13),
    t,
    0.085,
  )
  level.gain.setTargetAtTime(
    active ? (drive ? Math.min(0.17, v * 0.04) : 0.095) : 0,
    t,
    0.04,
  )
  wind.gain.setTargetAtTime(active ? 0.085 + v * 0.009 : 0.025, t, 0.12)
}
