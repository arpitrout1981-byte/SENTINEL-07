import R from '@dimforge/rapier3d-compat'
import { pos, landing, relay, solids, type Detector } from './sim.ts'
let init: Promise<void> | undefined
export async function createDetector(): Promise<Detector> {
  await (init ??= R.init())
  const world = new R.World(pos(0, 0, 0)),
    q = { x: 0, y: 0, z: 0, w: 1 }
  for (const [x, y, z, w, h, l] of solids)
    world.createCollider(
      R.ColliderDesc.cuboid(w / 2, h / 2, l / 2).setTranslation(
        x,
        y + h / 2,
        z,
      ),
    )
  const sensors = [landing, relay].map((p, i) =>
    world.createCollider(
      R.ColliderDesc.ball(i ? 4.8 : 3.6)
        .setTranslation(p.x, p.y, p.z)
        .setSensor(true),
    ),
  )
  world.step()
  const drone = new R.Ball(0.53),
    rover = new R.Cuboid(1.54, 0.72, 1.54),
    point = new R.Ball(0.05)
  return {
    blocked(p, driving) {
      return !!world.intersectionWithShape(
        driving ? pos(p.x, p.y + 0.83, p.z) : p,
        q,
        driving ? rover : drone,
        R.QueryFilterFlags.EXCLUDE_SENSORS,
      )
    },
    inZone(p, power) {
      return sensors[+power].intersectsShape(point, p, q)
    },
    dispose() {
      world.free()
    },
  }
}
