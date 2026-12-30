import R from '@dimforge/rapier3d-compat'
import {
  pos,
  landing,
  relay,
  structures,
  guard,
  parked,
  clearance,
  type Detector,
} from './sim.ts'
let init: Promise<void> | undefined
export async function createDetector(): Promise<Detector> {
  await (init ??= R.init())
  const world = new R.World(pos(0, 0, 0)),
    q = { x: 0, y: 0, z: 0, w: 1 }
  for (const [x, y, z, w, h, l] of structures)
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
  // Covers every rotor, antenna and battery at the simulation's pitch
  // and bank limits. The rounded plan lets the craft rotate safely in place.
  const drone = new R.Cylinder(1.3, guard),
    rover = new R.Cylinder(1.76, 2.92),
    point = new R.Ball(0.05)
  return {
    blocked(p, driving) {
      if (!driving) {
        const [x, , z, w, h, l] = parked
        if (p.y < clearance(p)) return true
        if (
          p.y - 1.04 <= h &&
          Math.hypot(
            Math.max(0, Math.abs(p.x - x) - w / 2),
            Math.max(0, Math.abs(p.z - z) - l / 2),
          ) <= guard
        )
          return true
      }
      return !!world.intersectionWithShape(
        pos(p.x, p.y + (driving ? 1.72 : 0.26), p.z),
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
