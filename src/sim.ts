import { places, defaults, type Level, type Settings } from './content.ts'
export type Mode = 'flight' | 'drive' | 'free' | 'race'
export type Phase = Mode | 'dock' | 'console' | 'restore' | 'finish' | 'result'
export type Point = { x: number; y: number; z: number }
export const pos = (x: number, y: number, z: number): Point => ({ x, y, z })
export const clamp = (v: number, a: number, b: number) =>
  Math.min(b, Math.max(a, v))
export const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v))
export const distance = (p: Point, b: Point) =>
  Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z)
export const path = [pos(0, 4, 39), pos(0, 4, 17), pos(0, 4, -5)]
export const landing = pos(0, 3.5, -21),
  relay = pos(0, 0, -78)
export const course = [
  pos(-19, 6, 25),
  pos(-19, 7, -13),
  pos(-17, 9, -51),
  pos(17, 9, -51),
  pos(19, 7, -13),
  pos(19, 6, 25),
]
export const takeoff = pos(0, 4, 59),
  start = pos(-19, 6, 52)
export const floor = (z: number, x = 0) =>
  Math.abs(x) > 4.5
    ? 0
    : Math.max(0, Math.min(1, (-z - 30) / 8, (46 + z) / 8)) * 1.6
// Four points of contact on the two tracks. Local forward is -Z.
export function support(p: Point, yaw: number) {
  const s = Math.sin(yaw),
    c = Math.cos(yaw)
  const height = (x: number, z: number) =>
    floor(p.z + x * s + z * c, p.x + x * c - z * s)
  const fl = height(-1.45, -1.72),
    fr = height(1.45, -1.72),
    bl = height(-1.45, 1.72),
    br = height(1.45, 1.72)
  return {
    pitch: Math.atan((fl + fr - bl - br) / 6.88),
    roll: Math.atan((fr + br - fl - bl) / 5.8),
    y: Math.max(p.y, (fl + fr + bl + br) / 4),
  }
}
export const pad = (i: number) =>
  pos(places[i].x, 3, places[i].z + (i === 3 ? -9 : 9))
export const solids = [
  ...places.map((p, i) => [
    p.x,
    i === 3 ? 8 : 0,
    p.z,
    i === 3 ? 27 : 14,
    [10, 6, 7, 1, 17, 6, 30][i],
    11,
  ]),
  [-13, 0, 68, 1, 8, 11],
  [13, 0, 68, 1, 8, 11],
  [-5, 0, -55, 1, 6, 18],
  [5, 0, -55, 1, 6, 18],
  [0, 6, -55, 11, 1, 18],
  [4, 0, -78, 2, 4, 2],
  [-6, 0, -21, 2, 2, 2],
  [7, 0, 19, 3, 2, 2],
]
export function facing(a: Point, b: Point) {
  return Math.atan2(b.x - a.x, a.z - b.z)
}
export function gateAngle(i: number) {
  const g = course[i],
    p = course[i - 1] ?? start,
    n = course[i + 1] ?? pos(19, 6, 50)
  return facing(p, g) + angle(facing(g, n) - facing(p, g)) / 2
}
// Test the segment against the plane, then the circular opening, in gate space.
export function crossing(a: Point, b: Point, g: Point, yaw: number, r: number) {
  const signed = (p: Point) =>
    (p.x - g.x) * Math.sin(yaw) - (p.z - g.z) * Math.cos(yaw)
  const s = signed(a),
    e = signed(b)
  if (s < 0 === e < 0) return 0
  const t = s / (s - e),
    point = pos(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t,
      a.z + (b.z - a.z) * t,
    )
  return distance(point, g) <= r ? (s < 0 ? 1 : -1) : 0
}
export type Detector = {
  blocked: (p: Point, drive: boolean) => boolean
  inZone: (p: Point, relay: boolean) => boolean
  dispose: () => void
}
export class Simulation {
  mode: Mode = 'flight'
  phase: Phase = 'flight'
  level: Level = 'Rookie'
  settings: Settings = defaults
  p = { ...takeoff }
  vel = pos(0, 0, 0)
  yaw = 0
  speed = 0
  tilt = 0
  bank = 0
  keys = new Set<string>()
  sticks = [0, 0, 0, 0]
  first = false
  guided = false
  tour = false
  destination = -1
  gate = 0
  elapsed = 0
  countdown = 0
  times: number[] = []
  phaseTime = 0
  dwell = 0
  restored = false
  msg = ''
  msgTime = 0
  time = 0
  paused = false
  ready = false
  rev = 0
  tracks = [0, 0]
  dockFrom = { ...landing }
  checkpoint = { ...takeoff }
  safeYaw = 0
  detect?: Detector
  opening: (id: string) => void = () => {}
  effect: (low?: boolean) => void = () => {}
  constructor(mode: Mode, level: Level = 'Rookie') {
    this.mode = this.phase = mode
    this.level = level
    if (mode === 'drive') this.p = pos(0, 0, landing.z)
    if (mode === 'race') {
      this.p = { ...start }
      this.countdown = 3
    }
    this.checkpoint = { ...this.p }
  }
  get driving() {
    return ['drive', 'console', 'restore', 'finish'].includes(this.phase)
  }
  get race() {
    return this.mode === 'race'
  }
  get radius() {
    return !this.race
      ? 3.4
      : { Rookie: 4.3, Intermediate: 3.15, Expert: 2.35 }[this.level]
  }
  get goal() {
    if (this.race) return course[Math.min(5, this.gate)]
    if (this.mode === 'free')
      return this.destination >= 0 ? pad(this.destination) : null
    return this.driving ? relay : (path[this.gate] ?? landing)
  }
  get near() {
    return places.findIndex((_, i) => distance(this.p, pad(i)) < 7.8)
  }
  get hint() {
    if (this.msgTime > 0) return this.msg
    if (this.phase === 'console') return 'Check the telemetry.'
    if (this.phase === 'finish') return 'Signal restored.'
    if (this.phase === 'dock') return 'Magnetic clamps engaged'
    if (this.phase === 'restore') return 'Power restored. Signal transmitting…'
    if (this.phase === 'drive')
      return this.inZone(true)
        ? 'Activate the relay.'
        : this.p.z > -39
          ? 'Drive over the ramp.'
          : this.p.z > -62
            ? 'Drive through the tunnel.'
            : 'Reach the amber relay.'
    if (this.mode === 'free')
      return this.near >= 0
        ? 'Explore ' + places[this.near].name
        : this.destination < 0
          ? 'Explore the island.'
          : 'Travel to ' + places[this.destination].name
    if (this.race)
      return this.countdown > 0
        ? 'Get ready.'
        : 'Cross gate ' + Math.min(this.gate + 1, 6) + ' of 6.'
    if (this.gate < 3)
      return this.gate === 0
        ? 'Fly through the blue ring.'
        : 'Fly through ring ' + (this.gate + 1) + ' of 3.'
    return this.dwell > 0 ? 'Hold position to dock.' : 'Hover over the rover.'
  }
  clear() {
    this.keys.clear()
    this.sticks.fill(0)
  }
  notify(message: string, seconds = 1.6) {
    this.msg = message
    this.msgTime = seconds
  }
  change(phase: Phase) {
    this.phase = phase
    this.msgTime = 0
    this.phaseTime = 0
    this.clear()
    this.vel = pos(0, 0, 0)
    this.speed = this.bank = this.tilt = 0
    this.rev++
  }
  recover() {
    if (!['drive', 'free', 'race', 'flight'].includes(this.phase)) return
    this.p = { ...this.checkpoint }
    this.yaw = this.safeYaw
    this.dwell = 0
    this.change(this.phase)
    this.notify('Position recovered.')
  }
  guideTo(i: number, instant = false) {
    this.destination = i
    this.guided = !instant
    if (instant) {
      this.p = pad(i)
      this.yaw = i === 3 ? Math.PI : 0
      this.checkpoint = { ...this.p }
      this.safeYaw = this.yaw
      this.change('free')
    }
  }
  inZone(isRelay: boolean) {
    return (
      this.detect?.inZone(this.p, isRelay) ??
      distance(this.p, isRelay ? relay : landing) < (isRelay ? 5 : 3.5)
    )
  }
  action() {
    if (this.phase === 'drive' && this.inZone(true)) {
      this.effect(true)
      this.change('console')
    } else if (this.phase === 'free' && this.near >= 0)
      this.opening(places[this.near].id)
    else if (this.phase === 'drive') this.notify('Get closer to the relay.')
    else if (this.phase === 'flight' || this.phase === 'free')
      this.notify(
        this.mode === 'free'
          ? 'Approach a facility or open the map.'
          : 'Follow the illuminated route.',
      )
  }
  step(dt: number) {
    if (this.paused) return
    this.time += dt
    this.phaseTime += dt
    this.msgTime -= dt
    if (this.phase === 'dock') {
      const t = clamp(this.phaseTime / 2.4, 0, 1),
        k = t * t * (3 - 2 * t)
      this.p = pos(
        this.dockFrom.x * (1 - k),
        this.dockFrom.y * (1 - k) + 1.68 * k,
        this.dockFrom.z * (1 - k) + landing.z * k,
      )
      this.yaw *= 1 - dt * 4
      if (t >= 1) {
        this.effect(true)
        this.p = pos(0, 0, landing.z)
        this.checkpoint = { ...this.p }
        this.safeYaw = this.yaw = 0
        this.change('drive')
      }
      return
    }
    if (this.phase === 'restore') {
      if (this.phaseTime > 3.3) {
        this.restored = true
        this.change('finish')
      }
      return
    }
    if (
      this.phase === 'result' ||
      this.phase === 'console' ||
      this.phase === 'finish'
    )
      return
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt)
      return
    }
    this.elapsed += dt
    const down = (k: string) => +this.keys.has(k),
      d = this.driving,
      goal = this.goal,
      p = this.p,
      old = { ...p }
    let forward = clamp(down('KeyW') - down('KeyS') + this.sticks[3], -1, 1),
      strafe = d
        ? 0
        : clamp(down('KeyD') - down('KeyA') + this.sticks[2], -1, 1)
    let lift =
        down('Space') - down('ShiftLeft') - down('ShiftRight') + this.sticks[1],
      turn = d
        ? down('KeyD') - down('KeyA') + this.sticks[2]
        : down('KeyE') - down('KeyQ') + this.sticks[0]
    const top = d ? 7.8 : this.race ? 16 : 11
    if (this.guided && goal) {
      let target = goal
      if (this.phase === 'flight' && this.gate < 3 && p.z <= goal.z) {
        this.recover()
        return
      }
      if (this.mode === 'free' && distance(p, goal) > 8)
        target = pos(goal.x, 23, goal.z)
      if (this.mode === 'free' && Math.hypot(p.x - goal.x, p.z - goal.z) < 4)
        target = goal
      if (
        this.mode === 'free' &&
        p.y < 19 &&
        Math.hypot(p.x - goal.x, p.z - goal.z) > 8
      )
        target = pos(p.x, 23, p.z)
      const diff = angle(facing(p, target) - this.yaw),
        flat = Math.hypot(p.x - target.x, p.z - target.z)
      turn = flat > 0.9 ? clamp(diff * 2.7, -1, 1) : 0
      forward =
        flat > 0.45 && Math.abs(diff) < 0.7 ? Math.min(0.67, flat * 0.37) : 0
      lift = clamp((target.y - p.y) * 0.7, -1, 1)
      strafe = 0
      if (this.mode === 'free' && distance(p, goal) < 1.5) {
        this.guideTo(this.destination, true)
        this.destination = -1
        return
      }
      if (d && this.inZone(true)) {
        this.action()
        return
      }
    }
    this.yaw = angle(
      this.yaw +
        turn *
          dt *
          (d ? 2.05 : 1.7) *
          (this.guided ? 1 : this.settings.sensitivity),
    )
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw)
    let v = this.vel,
      brake = d && !!down('Space')
    let vx = (forward * s + strafe * c) * top,
      vz = (-forward * c + strafe * s) * top,
      vy = d ? 0 : lift * 6.2
    if (
      goal &&
      !d &&
      !this.guided &&
      this.mode !== 'free' &&
      this.settings.assist &&
      (!this.race || this.level !== 'Expert')
    ) {
      const a = distance(p, goal),
        factor = this.race && this.level === 'Intermediate' ? 0.28 : 0.68
      if (a < 14 && a > 0.02 && forward > 0) {
        let side = clamp(
          ((goal.x - p.x) * c + (goal.z - p.z) * s) * factor,
          -3,
          3,
        )
        if (!strafe) {
          vx += c * side
          vz += s * side
        }
        if (!lift) vy += clamp((goal.y - p.y) * factor * 1.8, -4, 4)
        if (!this.race && this.gate === 3 && a < 7) {
          vx *= Math.min(1, a / 9)
          vz *= Math.min(1, a / 9)
        }
      }
    }
    const drag = 1 - Math.exp(-dt * (brake ? 24 : d ? 6 : 4.8))
    v.x += ((brake ? 0 : vx) - v.x) * drag
    v.z += ((brake ? 0 : vz) - v.z) * drag
    v.y += (vy - v.y) * drag
    if (d) {
      this.tracks[0] += dt * (v.x * s - v.z * c + turn * 2)
      this.tracks[1] += dt * (v.x * s - v.z * c - turn * 2)
    }
    for (const axis of ['x', 'z', 'y'] as const) {
      const before = p[axis]
      p[axis] += v[axis] * dt
      if (d) p.y = floor(p.z, p.x)
      else p.y = clamp(p.y, 0.84 + floor(p.z, p.x), 36)
      if (
        Math.abs(p.x) > (d ? 12 : 66) ||
        p.z < -102 ||
        p.z > 84 ||
        this.detect?.blocked(p, d)
      ) {
        p[axis] = before
        v[axis] = 0
        if (d) p.y = floor(p.z, p.x)
        if (!this.msg || this.msgTime < 0)
          this.notify('Obstacle · Steer clear or recover', 1)
      }
    }
    this.speed = Math.hypot(v.x, v.z, v.y)
    this.tilt = (v.z * c - v.x * s) * 0.022
    this.bank = -(v.x * c + v.z * s) * 0.031 - turn * 0.095
    if (this.phase === 'free') {
      if (
        !this.guided &&
        this.destination >= 0 &&
        this.near === this.destination
      )
        this.destination = -1
      return
    }
    if (this.phase === 'drive') {
      if (p.z < -65 && this.checkpoint.z > -64) {
        this.checkpoint = pos(0, 0, -65)
        this.safeYaw = 0
      }
      return
    }
    if (!goal) return
    if (this.phase === 'flight' && this.gate === 3) {
      const zone = this.inZone(false)
      this.dwell = zone && this.speed < 4 ? this.dwell + dt : 0
      if (this.dwell > 0.65) {
        this.first = false
        this.dockFrom = { ...p }
        this.change('dock')
        this.effect(true)
      } else if (p.z < -26 && this.msgTime < 0)
        this.notify('Rover behind you · Recover for approach.')
      return
    }
    const hit = crossing(
      old,
      p,
      goal,
      this.race ? gateAngle(this.gate) : 0,
      this.radius,
    )
    if (hit === 1) {
      this.gate++
      this.effect()
      this.times.push(this.elapsed)
      this.checkpoint = { ...goal }
      this.safeYaw = facing(goal, this.goal ?? landing)
      if (this.gate === 6) {
        this.change('result')
        return
      }
      if (this.race) this.notify('Gate ' + this.gate + ' cleared', 0.8)
    } else if (hit === -1) this.notify('Wrong way · Turn around.')
    else if (
      this.race &&
      course.some(
        (g, i) =>
          i > this.gate && crossing(old, p, g, gateAngle(i), this.radius),
      )
    )
      this.notify('Out of order · Find gate ' + (this.gate + 1))
    else if (
      !this.guided &&
      distance(p, goal) > 6 &&
      Math.abs(angle(facing(p, goal) - this.yaw)) > 2.3 &&
      this.msgTime < 0
    )
      this.notify('Target behind · Turn or recover.', 1)
  }
}
