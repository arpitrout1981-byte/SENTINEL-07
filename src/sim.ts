import { fixtures, type Bounds } from './station.ts'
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
export const landing = pos(0, 3.95, -21),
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
// Envelope of the complete swept rotor disks, independent of yaw. Including
// the offset from the origin makes this conservative even while banking.
export const rotor = { armX: 1, armZ: 0.78, y: 0.33, radius: 0.65 }
export const guard =
  Math.hypot(Math.hypot(rotor.armX, rotor.armZ) + rotor.radius, 0.44) + 0.09
export const maxAltitude = 36
export const dockHeight = 1.76
export const parked: Bounds = [0, 0, landing.z, 4.02, 2.53, 4.2]
export const structures: Bounds[] = [
  ...solids.slice(0, 7).flatMap(([x, , z, , h], i): Bounds[] => {
    if (i === 6)
      return [
        [x, 0, z, 14, 30.4, 11.3],
        [x, 30.4, z, 0.8, 5.72, 0.8],
      ]
    if (i === 3)
      return [
        [x, 7.73, z, 27.32, 1.52, 11.75],
        ...[27.32, 23, 16, 9.5].map((width, k): Bounds => [
          x,
          9 + k * 0.7,
          z,
          width,
          0.82,
          11.75,
        ]),
        ...[-13, 13].map((side): Bounds => [side, 0, z, 1.38, 8, 11.58]),
      ]
    if (i === 4)
      return [
        [x, 0, z, 14.6, 4.6, 11.74],
        ...[11, 9, 7].map((width, k): Bounds => [
          x,
          4.5 + 4 * k,
          z - 0.5,
          width,
          4.1,
          9.7,
        ]),
        [x, 4.5, z + 5, 5.62, 10.7, 1.82],
        [x, 16.5, z - 0.68, 6.14, 0.91, 4.96],
      ]
    if (i === 0)
      return [
        [x, 0, z + 0.1, 14.72, 7.14, 11.89],
        [x - 0.7, 5.92, z - 0.68, 12.85, 3.97, 9.94],
        [x - 2.12, 9.8, z - 0.58, 6.23, 0.51, 5.2],
      ]
    if (i === 5)
      return [
        [x, 0, z + 0.1, 14.66, 6.64, 11.9],
        ...[-4.7, 0, 4.7].map((offset): Bounds => [
          x + offset + 1.25,
          6.49,
          z + 0.1,
          2.58,
          1.15,
          11.62,
        ]),
      ]
    if (i === 2)
      return [
        [x, 0, z + 0.04, 14.68, 6.98, 11.94],
        ...[-4.13, 4.13].map((offset): Bounds => [
          x + offset,
          6.5,
          z,
          3.35,
          1.14,
          8.9,
        ]),
      ]
    return [
      [x, 0, z + 0.04, 14.7, h + 0.78, 11.94],
      [x, h, z, 5.36, 3.44, 5.36],
      [x, h + 3.4, z, 3.8, 0.81, 3.8],
    ]
  }),
  ...solids
    .slice(9)
    .map(([x, y, z, w, h, d]): Bounds => [
      x,
      y,
      z,
      w + 0.14,
      h + 0.07,
      d + 0.14,
    ]),
  [4, 4.18, -77, 4.05, 1.06, 0.15],
  [0, 5.7, -45.85, 8.1, 1.4, 0.12],
  [0, 5.8, -55, 9, 0.21, 18.3],
  [-4.47, 0, -55, 0.17, 5.8, 18.25],
  [4.47, 0, -55, 0.17, 5.8, 18.25],
  ...fixtures,
]
for (const side of [-1, 1]) {
  for (let z = -80; z < 77; z += 13)
    structures.push([58 * side, 0, z, 0.46, 4.13, 0.46])
  for (let z = -78; z < 74; z += 5)
    structures.push([6.55 * side, 0, z, 0.56, 0.37, 0.99])
}
// Highest terrain under any part of the horizontal footprint. The ramp
// has a triangular cross-section and spans x = -4.5 to 4.5.
export function clearance(p: Point) {
  const dx = Math.max(0, Math.abs(p.x) - 4.5)
  const reach = Math.sqrt(Math.max(0, guard * guard - dx * dx))
  const top = dx > guard ? 0 : floor(clamp(-38, p.z - reach, p.z + reach))
  return 1.34 + top
}
export function facing(a: Point, b: Point) {
  return Math.atan2(b.x - a.x, a.z - b.z)
}
export function gateAngle(i: number) {
  const g = course[i],
    p = course[i - 1] ?? start,
    n = course[i + 1] ?? pos(19, 6, 50)
  return facing(p, g) + angle(facing(g, n) - facing(p, g)) / 2
}
// Compute distance in gate coordinates to the torus centreline. The extra
// thickness includes the white mounts and the sign above each opening.
export function hitsFrame(p: Point, g: Point, yaw: number, r: number) {
  const dx = p.x - g.x,
    dz = p.z - g.z,
    dy = p.y - g.y
  const along = dx * Math.sin(yaw) - dz * Math.cos(yaw)
  if (Math.abs(along) > guard + 0.43) return false
  const side = dx * Math.cos(yaw) + dz * Math.sin(yaw)
  const rim = Math.hypot(side, dy) - r
  const sign = Math.hypot(
    along,
    Math.max(0, Math.abs(side) - 2),
    Math.max(0, Math.abs(dy - r - 0.91) - 0.57),
  )
  return Math.hypot(along, rim) < guard + 0.425 || sign < guard + 0.04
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
      : { Rookie: 4.3, Intermediate: 3.15, Expert: 2.85 }[this.level]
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
    return this.dwell > 0
      ? 'Hold position to dock.'
      : 'Hover over the rover at 4 m.'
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
  overlook() {
    this.change('free')
    this.mode = 'free'
    this.guided = this.first = this.tour = false
    this.destination = -1
    this.p = pos(55, maxAltitude, 72)
    this.checkpoint = { ...this.p }
    this.yaw = this.safeYaw = -0.67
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
  blocked(point: Point) {
    if (this.detect?.blocked(point, this.driving)) return true
    if (this.driving || this.mode === 'free') return false
    const route = this.race ? course : path
    for (let i = this.gate; i < route.length; i++) {
      if (hitsFrame(point, route[i], this.race ? gateAngle(i) : 0, this.radius))
        return true
    }
    return false
  }
  step(dt: number) {
    if (this.paused || dt <= 0) return
    // Keep the travel distance of any individual obstacle check below 0.4 m.
    if (dt > 1 / 60) {
      const n = Math.ceil(dt * 60)
      for (let i = 0; i < n; i++) this.step(dt / n)
      return
    }
    this.time += dt
    this.phaseTime += dt
    this.msgTime -= dt
    if (this.phase === 'dock') {
      const t = clamp(this.phaseTime / 2.4, 0, 1)
      // First align over the deck, then lower vertically between the masts.
      const a = clamp(t / 0.44, 0, 1),
        b = clamp((t - 0.44) / 0.56, 0, 1)
      const k = a * a * (3 - 2 * a),
        h = b * b * (3 - 2 * b)
      this.p = pos(
        this.dockFrom.x * (1 - k),
        this.dockFrom.y * (1 - h) + dockHeight * h,
        this.dockFrom.z * (1 - k) + landing.z * k,
      )
      this.yaw *= 1 - a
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
      if (!v[axis]) continue
      p[axis] += v[axis] * dt
      if (d) p.y = floor(p.z, p.x)
      else if (axis === 'y') {
        const y = clamp(p.y, clearance(p), maxAltitude)
        if (y !== p.y) v.y = 0
        p.y = y
      }
      if (
        Math.abs(p.x) > (d ? 12 : 66) ||
        p.z < -102 ||
        p.z > 84 ||
        (!this.detect && !d && p.y < clearance(p)) ||
        this.blocked(p)
      ) {
        p[axis] = before
        v[axis] = 0
        if (d) p.y = floor(p.z, p.x)
        if (!this.msg || this.msgTime < 0)
          this.notify(
            d
              ? 'Obstacle · Steer clear or recover'
              : 'Rotor clearance · Move away',
            1,
          )
      }
    }
    this.speed = Math.hypot(v.x, v.z, v.y)
    this.tilt = clamp((v.z * c - v.x * s) * 0.022, -0.36, 0.36)
    this.bank = clamp(-(v.x * c + v.z * s) * 0.031 - turn * 0.095, -0.5, 0.5)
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
      const zone =
        this.inZone(false) &&
        Math.hypot(p.x - landing.x, p.z - landing.z) < 1.65 &&
        p.y >= 3.62 &&
        p.y <= 5.35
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
