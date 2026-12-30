import { places } from './content.ts'
import { Box3, PerspectiveCamera, Ray, Vector3, type Camera } from 'three'
import {
  angle,
  distance as separation,
  pad,
  clamp,
  floor,
  structures,
  parked,
  type Simulation,
} from './sim.ts'

// Analytic critical damping keeps the camera independent of simulation cadence.
class Spring {
  value = new Vector3()
  velocity = new Vector3()
  advance(target: Vector3, dt: number, omega: number, snap: boolean) {
    if (snap) {
      this.velocity.setScalar(0)
      return this.value.copy(target)
    }
    const decay = Math.exp(-omega * dt)
    for (const k of ['x', 'y', 'z'] as const) {
      const delta = this.value[k] - target[k]
      const slope = this.velocity[k] + omega * delta
      this.value[k] = target[k] + (delta + slope * dt) * decay
      this.velocity[k] = (this.velocity[k] - omega * slope * dt) * decay
    }
    return this.value
  }
}
const blockers = [...structures, parked].map(([x, y, z, w, h, d]) =>
  new Box3()
    .setFromCenterAndSize(new Vector3(x, y + h / 2, z), new Vector3(w, h, d))
    .expandByScalar(0.14),
)
function ease(t: number) {
  const x = clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}
export function chaseCamera(g: Simulation) {
  const eye = new Spring(),
    target = new Spring(),
    to = new Vector3(),
    aim = new Vector3(),
    pivot = new Vector3()
  const ray = new Ray(),
    hit = new Vector3()
  let rev = -1,
    previous = g.phase,
    first = false
  return (cam: Camera, dt: number) => {
    const { p, yaw, phase, phaseTime: t, driving, settings } = g
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      still = settings.motion
    const portrait =
      cam instanceof PerspectiveCamera
        ? clamp((1 - cam.aspect) * 1.95, 0, 1)
        : 0
    const dock = phase === 'dock',
      cut = phase === 'restore' && !still
    const blend = dock ? ease(t / 2.4) : Number(driving)
    const glide = g.tour && g.guided && !still && !g.first
    const flyBy = glide && phase === 'flight' ? 1 - ease((t - 0.4) / 2.4) : 0
    const coast =
      glide && phase === 'flight'
        ? ease((t - 3) / 2) * (1 - ease((t - 6) / 2))
        : 0
    const handover = still
      ? 0
      : dock
        ? ease(t / 1.45)
        : phase === 'drive' && g.mode === 'flight'
          ? 1 - ease(t / 1.5)
          : 0
    const curve = 1.02 * handover + 0.85 * flyBy - 0.65 * coast
    const distance =
      (5.35 + 1.75 * blend - 0.72 * flyBy - 0.95 * handover) *
      (1 + portrait * 0.57)
    const aerial = driving ? 0 : ease((p.y - 8) / 28)
    const height =
      1.87 +
      0.47 * blend -
      0.72 * flyBy +
      0.52 * coast +
      aerial * (1.8 + portrait)
    const center = p.y + (driving ? 1.35 : 0)
    pivot.set(p.x, center, p.z)
    to.set(
      p.x - Math.sin(yaw - curve) * distance,
      center + height,
      p.z + Math.cos(yaw - curve) * distance,
    )
    const focus = 1 - Math.max(flyBy, coast, handover)
    aim.set(
      p.x + s * focus * 5.4,
      center + 0.37 - 0.54 * blend - aerial * 1.03,
      p.z - c * focus * 5.4,
    )
    // An establishing view at each travel pad. Let the pilot take back
    // the normal chase view simply by moving, turning or entering FPV.
    const site =
      g.mode === 'free' && !g.guided && !g.first && g.speed < 0.4 ? g.near : -1
    if (
      site >= 0 &&
      separation(p, pad(site)) < 0.65 &&
      Math.abs(angle(yaw - (site === 3 ? Math.PI : 0))) < 0.04
    ) {
      const { x, z } = places[site]
      const r = [16.7, 15.8, 15.4, 24, 24, 15.35, 38][site]
      const extra = (site === 3 ? 26 : site === 6 ? 0 : 15) * portrait
      const y = [7.45, 6.7, 6.85, 7.8, 9.6, 6.14, 14.5][site]
      to.set(
        x + [10.4, -9.7, -10.1, -6.08, 10, 10.25, -14][site],
        y + portrait * 3.4,
        z + (site === 3 ? -1 : 1) * (r + extra),
      )
      aim.set(
        x,
        [4.55, 4.22, 3.7, 5.04, 8.22, 3.49, 15.22][site],
        z + (site === 3 ? -2 : 2),
      )
    }
    if (g.first) {
      to.set(p.x, p.y + (driving ? 1.88 : 0), p.z)
      aim.set(p.x + s * 8, to.y - (driving ? 0.18 : 0), p.z - c * 8)
    } else if (cut) {
      const k = ease(t / 3.25)
      to.set(16 + 30 * k, 11 + 23 * k, -53 + k * 78)
      aim.set(0, 12, -90 + k * 69)
    }
    const continuous =
      (previous === 'flight' && dock) ||
      (previous === 'dock' && phase === 'drive')
    const snap =
      (rev !== g.rev && !continuous) || still || first !== g.first || g.first
    cam.position.copy(eye.advance(to, dt, driving ? 16 : 19, snap))
    const look = target.advance(aim, dt, 26, snap)
    if (!g.first && !cut) {
      ray.origin.copy(pivot)
      ray.direction.subVectors(cam.position, pivot).normalize()
      let length = pivot.distanceTo(cam.position)
      for (const box of blockers)
        if (
          !(box === blockers.at(-1) && (driving || dock)) &&
          ray.intersectBox(box, hit)
        )
          length = Math.min(length, Math.max(0.2, pivot.distanceTo(hit) - 0.1))
      ray.at(length, cam.position)
      cam.position.y = Math.max(
        cam.position.y,
        floor(cam.position.z, cam.position.x) + 0.42,
      )
    }
    cam.lookAt(look)
    if (cam instanceof PerspectiveCamera) {
      const fov =
        (g.first ? 76 : 60) +
        portrait * 7 +
        (still ? 0 : Math.min(10, g.speed * 0.61) - 4 * flyBy)
      if (Math.abs(cam.fov - fov) > 0.02) {
        cam.fov += (fov - cam.fov) * (snap ? 1 : 1 - Math.exp(-dt * 4.5))
        cam.updateProjectionMatrix()
      }
    }
    rev = g.rev
    previous = phase
    first = g.first
  }
}
