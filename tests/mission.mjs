import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import {
  Simulation,
  pos,
  course,
  path,
  crossing,
  gateAngle,
  landing,
  floor,
  relay,
} from '../src/sim.ts'
import { createDetector } from '../src/collision.ts'
import { places, levels, stale, mix } from '../src/content.ts'
const d = await createDetector()
after(() => d.dispose())
function make(mode = 'flight', level) {
  const g = new Simulation(mode, level)
  g.detect = d
  return g
}
function run(g, n) {
  for (let i = 0; i < n * 60; i++) g.step(1 / 60)
}
test('assisted flight, docking, ramp, tunnel, relay and restoration', () => {
  const g = make()
  g.guided = true
  const seen = new Set()
  let max = 0
  for (let i = 0; i < 60 * 40; i++) {
    g.step(1 / 60)
    seen.add(g.phase)
    if (g.driving) max = Math.max(g.p.y, max)
  }
  assert.deepEqual([...seen], ['flight', 'dock', 'drive', 'console'])
  assert.equal(g.gate, 3)
  assert.ok(max > 1.5)
  assert.ok(g.inZone(true))
  g.change('restore')
  run(g, 4)
  assert.equal(g.phase, 'finish')
  assert.equal(g.restored, true)
})
test('manual flight and assisted hover transition to rover, activate relay only close up', () => {
  const g = make()
  g.keys.add('KeyW')
  run(g, 13)
  assert.equal(g.phase, 'drive')
  assert.equal(g.keys.size, 0)
  g.action()
  assert.equal(g.phase, 'drive')
  g.keys.add('KeyW')
  run(g, 7.5)
  g.keys.clear()
  g.action()
  assert.equal(g.phase, 'console')
})
test('pause freezes time and release clears both sticks and keys', () => {
  const g = make()
  g.sticks = [1, 1, 1, 1]
  g.keys.add('KeyW')
  g.paused = true
  run(g, 3)
  assert.equal(g.elapsed, 0)
  g.clear()
  g.paused = false
  run(g, 2)
  assert.equal(g.p.z, 59)
  assert.equal(g.speed, 0)
})
test('Rapier contacts test structures, open tunnel, both sensors and track ramp', () => {
  assert.ok(d.blocked(pos(34, 2, -38), false))
  assert.ok(!d.blocked(pos(0, 0, -52), true))
  assert.ok(d.blocked(pos(4, 0, -52), true))
  assert.ok(d.inZone(landing, false))
  assert.ok(!d.inZone(landing, true))
  assert.ok(d.inZone(relay, true))
  assert.equal(floor(-38), 1.6)
})
test('out-of-order crossing ignored, reverse flight warns, misses do not count', () => {
  const g = make('race')
  g.countdown = 0
  g.p = pos(-19, 7, -12.99)
  g.keys.add('KeyW')
  run(g, 0.3)
  assert.equal(g.gate, 0)
  assert.match(g.hint, /Out of order/)
  g.p = pos(-19, 6, 24.99)
  g.keys.clear()
  g.vel = pos(0, 0, 0)
  g.keys.add('KeyS')
  run(g, 0.3)
  assert.match(g.hint, /Wrong way/)
  assert.equal(crossing(pos(10, 4, 41), pos(10, 4, 35), path[0], 0, 3), 0)
})
test('racing countdown, all six plane orientations, splits and restart at each difficulty', () => {
  for (const level of levels) {
    const g = make('race', level)
    run(g, 2)
    assert.equal(g.elapsed, 0)
    run(g, 2)
    g.keys.add('KeyW')
    course.forEach((point, i) => {
      const a = gateAngle(i)
      g.yaw = a
      g.p = pos(
        point.x - 0.6 * Math.sin(a),
        point.y,
        point.z + 0.6 * Math.cos(a),
      )
      g.vel = pos(0, 0, 0)
      run(g, 0.25)
      assert.equal(g.gate, i + 1)
    })
    assert.equal(g.phase, 'result')
    assert.ok(g.times.every((t, i) => !i || t > g.times[i - 1]))
    const restart = make('race', level)
    assert.equal(restart.gate, 0)
    assert.equal(restart.countdown, 3)
  }
})
test('map visits, guided and instant, all seven exhibits', () => {
  places.forEach((p, i) => {
    for (const instant of [true, false]) {
      const g = make('free')
      g.guideTo(i, instant)
      run(g, 42)
      assert.equal(g.near, i, p.name)
      assert.ok(!g.guided)
      let exhibit = ''
      g.opening = (id) => {
        exhibit = id
      }
      g.action()
      assert.equal(exhibit, p.id)
    }
  })
})
test('track mixing, stale feed and fresh alternatives', () => {
  assert.deepEqual(mix(0, 60), [60, -60])
  assert.deepEqual(mix(80, 60), [100, 20])
  assert.deepEqual([0, 1, 2].map(stale), [false, true, false])
})
test('recovery uses cleared gate and preserves progress', () => {
  const g = make()
  g.keys.add('KeyW')
  run(g, 3)
  g.recover()
  assert.deepEqual(g.p, path[0])
  assert.equal(g.gate, 1)
  assert.equal(g.speed, 0)
})

import { read, save, updateRecord } from '../src/records.ts'
test('personal best survives reload, separates difficulty, keeps faster time and resets', () => {
  const data = new Map()
  globalThis.localStorage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  }
  const blank = { visited: [], best: {} }
  const first = updateRecord(blank, 'Rookie', 31.2)
  save('records', first)
  const reloaded = read('records', blank)
  assert.deepEqual(reloaded, first)
  const next = updateRecord(updateRecord(reloaded, 'Rookie', 40), 'Expert', 51)
  assert.deepEqual(next.best, { Rookie: 31.2, Expert: 51 })
  assert.equal(updateRecord(next, 'Rookie', 30).best.Rookie, 30)
  save('records', blank)
  assert.deepEqual(read('records', blank), blank)
  delete globalThis.localStorage
  assert.deepEqual(read('records', blank), blank)
})
