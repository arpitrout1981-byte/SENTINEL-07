import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Euler } from 'three'
import { createDetector } from '../src/collision.ts'
import {
  Simulation,
  guard,
  rotor,
  landing,
  clearance,
  pos,
  dockHeight,
  course,
  path,
  hitsFrame,
  gateAngle,
  structures,
  maxAltitude,
} from '../src/sim.ts'
import { fixtures } from '../src/station.ts'

const d = await createDetector()
after(() => d.dispose())
function craft(p, mode = 'free') {
  const g = new Simulation(mode)
  g.p = { ...p }
  g.detect = d
  assert.equal(
    g.blocked(g.p),
    false,
    'invalid test start ' + JSON.stringify(g.p),
  )
  return g
}
test('swept blade tips stay inside the padded cylinder through yaw, roll and pitch', () => {
  const v = new Vector3()
  for (const pitch of [-0.36, 0, 0.36])
    for (const roll of [-0.5, 0, 0.5])
      for (const yaw of [0, 0.27, 1.57, 2.8]) {
        const rotation = new Euler(pitch, -yaw, roll, 'YXZ')
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            for (let i = 0; i < 180; i++) {
              const t = (i * Math.PI) / 90
              for (const y of [0.305, 0.355]) {
                v.set(
                  sx * rotor.armX + rotor.radius * Math.cos(t),
                  y,
                  sz * rotor.armZ + rotor.radius * Math.sin(t),
                ).applyEuler(rotation)
                assert.ok(Math.hypot(v.x, v.z) < guard - 0.04)
                assert.ok(v.y > -1.04 && v.y < 1.56)
              }
            }
      }
})
test('strafe, descent and backed-up frames stop the propellers clear of walls and rooftops', () => {
  const g = craft(pos(-5, 4, 68))
  g.keys.add('KeyA')
  g.step(2)
  assert.ok(g.p.x < -10 && g.p.x > -12.5 + guard)
  assert.equal(g.vel.x, 0)
  g.keys.clear()
  g.keys.add('KeyE')
  g.step(3)
  assert.equal(d.blocked(g.p, false), false)
  const r = craft(pos(34, 19, -38))
  r.keys.add('ShiftLeft')
  r.step(4)
  assert.ok(r.p.y > 11.1 && r.p.y < 11.5)
  assert.ok(d.blocked(pos(34, 6, -38), false))
  assert.ok(d.blocked(pos(0, 36, -90), false))
})
test('swept footprint respects the ramp edge, tunnel ceiling, ground and clearance over lights', () => {
  for (const [x, z] of [
    [0, -38],
    [5.8, -38],
    [0, -28.7],
    [0, 6],
  ]) {
    const g = craft(pos(x, 8, z))
    g.keys.add('ShiftLeft')
    g.step(2)
    assert.ok(g.p.y >= clearance(g.p))
    assert.ok(g.p.y < clearance(g.p) + 0.15)
    assert.equal(g.vel.y, 0)
  }
  const g = craft(pos(0, 3, -54))
  g.keys.add('Space')
  g.step(2)
  assert.ok(g.p.y <= 5.82 - 1.56 && g.p.y > 4)
  assert.ok(d.blocked(pos(6.55, 1.38, 27), false))
})
test('the parked rover stops side approaches and descents in free flight, even at speed', () => {
  for (const [x, z, key] of [
    [0, -12, 'KeyW'],
    [0, -30, 'KeyS'],
    [8, -21, 'KeyA'],
  ]) {
    const g = craft(pos(x, 2, z))
    g.keys.add(key)
    g.step(2.5)
    assert.ok(Math.hypot(g.p.x, g.p.z - landing.z) > 4)
    assert.ok(g.p.z >= landing.z ? z >= landing.z : z <= landing.z)
    assert.equal(g.speed, 0)
  }
  const h = craft(pos(0, 9, landing.z))
  h.keys.add('ShiftLeft')
  h.step(3)
  assert.ok(h.p.y > 3.56 && h.p.y < 3.72)
  assert.equal(h.phase, 'free')
})
test('automatic docking first centres the drone above the masts and lowers it onto the deck', () => {
  const g = craft(pos(1, 4, landing.z + 0.7), 'flight')
  g.gate = 3
  g.yaw = 1.1
  let lowered = false
  for (let i = 0; i < 260; i++) {
    g.step(1 / 60)
    if (g.phase === 'dock' && g.p.y < 3.62) {
      lowered = true
      assert.ok(Math.hypot(g.p.x, g.p.z - landing.z) < 1e-6)
      assert.ok(Math.abs(g.yaw) < 1e-5)
      assert.ok(g.p.y >= dockHeight)
      assert.ok(g.p.y + rotor.y > 1.54)
      assert.ok(1.57 - rotor.armZ > rotor.radius + 0.05)
    }
  }
  assert.ok(lowered)
  assert.equal(g.phase, 'drive')
  assert.equal(d.blocked(g.p, true), false)
})
test('gate hoops and their signs block offset approaches, while a centre pass scores', () => {
  const g = craft(pos(2.8, 4, 48), 'flight')
  g.settings = { ...g.settings, assist: false }
  g.keys.add('KeyW')
  g.step(1.8)
  assert.equal(g.gate, 0)
  assert.ok(g.p.z > path[0].z + 2)
  const h = craft(pos(0, 4, 48), 'flight')
  h.keys.add('KeyW')
  h.step(1.2)
  assert.equal(h.gate, 1)
  for (const [i, center] of course.entries()) {
    const a = gateAngle(i)
    for (const r of [2.85, 3.15, 4.3]) {
      assert.equal(hitsFrame(center, center, a, r), false)
      assert.ok(
        hitsFrame(
          pos(center.x + r * Math.cos(a), center.y, center.z + r * Math.sin(a)),
          center,
          a,
          r,
        ),
      )
      assert.ok(
        hitsFrame(pos(center.x, center.y + r + 1, center.z), center, a, r),
      )
    }
  }
})
test('every station fixture has a matching body and the aerial start is clear', () => {
  for (const fixture of fixtures) {
    assert.ok(structures.includes(fixture))
    const [x, y, z, , h] = fixture
    assert.ok(
      d.blocked(pos(x, y + Math.max(1.36, h / 2), z), false),
      String(fixture),
    )
  }
  const g = new Simulation('free')
  g.detect = d
  g.overlook()
  assert.ok(!g.blocked(g.p))
  g.keys.add('Space')
  g.step(2)
  assert.equal(g.p.y, maxAltitude)
  assert.equal(g.vel.y, 0)
  g.p.x = 0
  g.recover()
  assert.deepEqual(g.p, pos(55, 36, 72))
})

test('new architectural details stop descending rotors and the hangar centre stays open', () => {
  for (const [x, top, z] of [
    [-34, 10.31, 38],
    [34, 10.21, -38],
    [39.13, 7.64, 18],
    [0, 11.92, 68],
    [-40, 17.41, -15],
    [-34, 7.64, -60],
  ]) {
    const g = craft(pos(x, 24, z))
    g.keys.add('ShiftLeft')
    g.step(5)
    assert.ok(g.p.y > top + 1.02 && g.p.y < top + 1.28, JSON.stringify(g.p))
    assert.equal(d.blocked(g.p, false), false)
  }
  for (let z = 57; z < 78; z += 0.25)
    assert.equal(d.blocked(pos(0, 4, z), false), false)
})
