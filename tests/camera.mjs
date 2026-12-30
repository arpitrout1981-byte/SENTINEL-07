import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { Simulation, floor, support, pos } from '../src/sim.ts'
import { chaseCamera } from '../src/camera.ts'
import { sections, places, gallery } from '../src/content.ts'
import { access } from 'node:fs/promises'

test('the ramp is nine metres wide and supports the front and rear tracks independently', () => {
  assert.equal(floor(-38, 5), 0)
  assert.equal(floor(-38, -5), 0)
  assert.equal(floor(-38, 4.5), 1.6)
  const pose = (z, yaw) => support(pos(0, floor(z), z), yaw)
  assert.ok(pose(-34, 0).pitch > 0.18)
  assert.ok(pose(-42, 0).pitch < -0.18)
  assert.ok(pose(-34, Math.PI / 2).roll < -0.18)
  assert.ok(Math.abs(pose(-34, 0).roll) < 1e-10)
  assert.ok(pose(-30, 0).y > 0)
})
test('portrait and landscape follow the full tour at 20, 30 and 60 frames per second', () => {
  for (const aspect of [16 / 9, 0.46])
    for (const cadence of [1, 2, 3]) {
      const g = new Simulation('flight')
      g.guided = g.tour = true
      const cam = new PerspectiveCamera(60, aspect, 0.08, 650)
      const follow = chaseCamera(g)
      const prev = new Vector3()
      let last = 'flight'
      for (let tick = 0; tick < 60 * 35; tick++) {
        g.step(1 / 60)
        if (tick % cadence) continue
        follow(cam, cadence / 60)
        cam.updateMatrixWorld()
        const v = new Vector3(
          g.p.x,
          g.p.y + (g.driving ? 1.25 : 0),
          g.p.z,
        ).project(cam)
        assert.ok(
          Math.abs(v.x) < 0.85 && Math.abs(v.y) < 0.85 && v.z < 1 && v.z > 0,
          JSON.stringify({ aspect, tick, phase: g.phase, v }),
        )
        assert.ok(cam.position.y > floor(cam.position.z, cam.position.x))
        if (last === 'dock' && g.phase === 'drive')
          assert.ok(cam.position.distanceTo(prev) < 0.3)
        prev.copy(cam.position)
        last = g.phase
        if (g.phase === 'console') break
      }
      assert.equal(g.phase, 'console')
      assert.equal(g.gate, 3)
    }
})
test('chase camera shortens for the hangar wall, first-person is immediate and reduced motion skips the orbit', () => {
  const g = new Simulation('free')
  const cam = new PerspectiveCamera()
  const follow = chaseCamera(g)
  g.p = pos(10, 3, 68)
  g.yaw = -Math.PI / 2
  follow(cam, 1 / 60)
  assert.ok(cam.position.x > 10 && cam.position.x < 12.5)
  g.first = true
  follow(cam, 1 / 60)
  assert.equal(cam.position.x, 10)
  const h = new Simulation('flight')
  h.settings = { ...h.settings, motion: true }
  h.guided = h.tour = true
  chaseCamera(h)(cam, 1 / 60)
  assert.equal(cam.position.x, 0)
  assert.equal(cam.fov, 60)
})
test('project deep link is unique, gallery assets exist, and map still has seven exhibits', async () => {
  assert.equal(places.length, 7)
  assert.equal(sections.length, 8)
  assert.equal(new Set(sections.map((s) => s.id)).size, sections.length)
  assert.equal(sections[1].id, 'sentinel')
  for (const [, name] of gallery) await access('public/' + name + '.webp')
})

test('each arrival frames the drone, switches back to chase on steering and has a gallery view', async () => {
  for (const [i, place] of places.entries()) {
    await access('public/campus-' + place.id + '.webp')
    for (const aspect of [0.46, 16 / 9]) {
      const g = new Simulation('free')
      const cam = new PerspectiveCamera(60, aspect, 0.08, 650)
      const follow = chaseCamera(g)
      g.guideTo(i, true)
      g.step(1 / 60)
      follow(cam, 1 / 60)
      cam.updateMatrixWorld()
      const point = new Vector3(g.p.x, g.p.y, g.p.z)
      const projected = point.clone().project(cam)
      assert.ok(
        Math.abs(projected.x) < 0.95 &&
          Math.abs(projected.y) < 0.95 &&
          projected.z < 1,
        place.name + ' ' + aspect,
      )
      assert.ok(cam.position.distanceTo(point) > 10)
      g.keys.add('KeyE')
      for (let k = 0; k < 36; k++) {
        g.step(1 / 60)
        follow(cam, 1 / 60)
      }
      assert.ok(cam.position.distanceTo(point) < 9, place.name)
      g.first = true
      follow(cam, 1 / 60)
      assert.ok(cam.position.distanceTo(point) < 1e-6)
    }
  }
})
