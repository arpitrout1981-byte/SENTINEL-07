import { buildingView } from './buildingView'
import { drawDeck } from './apron'
import { useEffect, useRef } from 'react'
import * as T from 'three'
import { build } from './Island'
import { type Simulation, clamp } from './sim'
// CPU renderer for machines that disable WebGL. Project the very same vehicle
// transforms and obstacle meshes onto a Canvas, using a depth-sorted face list.
type Face = {
  x: number[]
  y: number[]
  depth: number
  color: string
  tile?: ReturnType<typeof buildingView>
  tex?: HTMLCanvasElement
  effect?: 'ground' | 'lamp' | 'rotor' | 'shadow' | 'rim'
}
type P = [number, number, number]
const coords: P[] = [
  [-0.5, -0.5, -0.5],
  [0.5, -0.5, -0.5],
  [0.5, 0.5, -0.5],
  [-0.5, 0.5, -0.5],
  [-0.5, -0.5, 0.5],
  [0.5, -0.5, 0.5],
  [0.5, 0.5, 0.5],
  [-0.5, 0.5, 0.5],
]
const sides = [
  [0, 3, 2, 1],
  [5, 6, 7, 4],
  [4, 7, 3, 0],
  [1, 2, 6, 5],
  [3, 7, 6, 2],
  [0, 1, 5, 4],
]
export function paint(
  c: CanvasRenderingContext2D,
  cam: T.PerspectiveCamera,
  world: T.Group,
  g: Simulation,
) {
  const w = c.canvas.width,
    h = c.canvas.height,
    F = h / 2 / Math.tan((cam.fov * Math.PI) / 360)
  cam.updateMatrixWorld()
  world.updateMatrixWorld()
  const horizon =
    h * 0.5 - (F * cam.matrixWorld.elements[9]) / cam.matrixWorld.elements[5]
  const background = world.userData.backdrop
  const sky = c.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#0e2843')
  sky.addColorStop(clamp(horizon / h, 0.05, 0.91), '#de9870')
  sky.addColorStop(clamp(horizon / h + 0.08, 0.14, 1), '#13293f')
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)
  // Use the camera's actual heading for the fly-by and handover shots.
  const yaw = Math.atan2(
    -cam.matrixWorld.elements[8],
    cam.matrixWorld.elements[10],
  )
  if (background) {
    const span = Math.max(F * Math.PI, w * 0.8),
      height = span / 3
    for (let i = -2; i <= 2; i++) {
      const center = w * 0.5 + span * (i - yaw / Math.PI)
      if (center + span / 2 < 0 || center - span / 2 > w) continue
      c.save()
      c.translate(center, 0)
      if (i % 2) c.scale(-1, 1)
      c.drawImage(
        background,
        -span * 0.5,
        horizon - height * 0.795,
        span + 1,
        height,
      )
      c.restore()
    }
  }
  // Continue the distant panorama down to the near water in every bearing.
  // The runway and all the scenery are projected over this layer.
  const ocean = c.createLinearGradient(0, horizon, 0, Math.max(horizon + 1, h))
  ocean.addColorStop(0, '#253f5000')
  ocean.addColorStop(0.12, '#344d61ea')
  ocean.addColorStop(0.5, '#133649')
  ocean.addColorStop(1, '#0a2535')
  c.fillStyle = ocean
  c.fillRect(0, horizon, w, h)
  const sun = Math.cos(yaw) < 0 ? Math.PI - 0.39 : 0.39
  const lightX =
    w / 2 + F * Math.atan2(Math.sin(sun - yaw), Math.cos(sun - yaw))
  const sunFacing = lightX > -100 && lightX < w + 100
  for (let i = 0; i < 630; i++) {
    const t = ((i + 1) / 630) ** 1.48
    const x = w * ((i * 0.61803399) % 1)
    const shimmer = g.settings.motion ? 0 : Math.sin(i * 4.7 + g.time) * 3
    c.fillStyle = i % 2 ? '#9acced26' : '#09263454'
    c.fillRect(x, horizon + t * (h - horizon) + shimmer, 1 + t * 31, 1 + t)
    if (sunFacing && i % 3 === 0) {
      c.fillStyle = t < 0.2 ? '#ffc88684' : '#ffae772b'
      c.fillRect(
        lightX + Math.sin(i * 5.6) * t * 110 + shimmer,
        horizon + t * (h - horizon),
        4 + t * 29,
        1 + t,
      )
    }
  }
  if (world.userData.apron) drawDeck(c, cam, world.userData.apron, F)
  const list: Face[] = [],
    view = new T.Matrix4(),
    combined = new T.Matrix4(),
    inst = new T.Matrix4()
  function renderMesh(mesh: T.Mesh, model: T.Matrix4) {
    if (mesh.userData.substrate) return
    const m = view.multiplyMatrices(cam.matrixWorldInverse, model).elements
    const z = -m[14],
      width = Math.hypot(m[0], m[1], m[2]),
      height = Math.hypot(m[4], m[5], m[6]),
      depth = Math.hypot(m[8], m[9], m[10])
    const material = mesh.material as T.MeshStandardMaterial,
      kind = mesh.geometry.type
    if (kind === 'PlaneGeometry' && z < 1.8) return
    if (kind === 'SphereGeometry' || !material.color) return
    if (
      z > 285 ||
      z < -Math.max(width, height, depth) ||
      ((Math.max(width, height, depth) * F) / z < 0.75 &&
        z > 0 &&
        kind === 'BoxGeometry')
    )
      return
    if (
      (width + height + depth) * F < z * 4 &&
      z > 20 &&
      kind === 'BoxGeometry'
    )
      return
    if (
      kind === 'BoxGeometry' &&
      Math.abs(m[12]) > (z * w) / (2 * F) + width + height + depth
    )
      return
    const base = material.color.getHex(),
      light = material.type === 'MeshBasicMaterial'
    function p([x, y, d]: P): P {
      return [
        m[0] * x + m[4] * y + m[8] * d + m[12],
        m[1] * x + m[5] * y + m[9] * d + m[13],
        -(m[2] * x + m[6] * y + m[10] * d + m[14]),
      ]
    }
    const fog = clamp(
      (z - 28) / 220,
      0,
      kind === 'DodecahedronGeometry' ? 0.24 : 0.68,
    )
    const lamp =
      light &&
      height <= 0.31 &&
      width < 0.6 &&
      depth < 1.1 &&
      kind === 'BoxGeometry' &&
      (width > 0.35 || width < 0.19)
    const ground = kind === 'BoxGeometry' && depth > 100 && width > 10
    function face(
      v: P[],
      shade: number,
      layer = 0,
      one = true,
      texture?: HTMLCanvasElement,
    ) {
      const near = 0.24
      if (v.every((a) => a[2] < near)) return
      if (v.some((a) => a[2] < near)) {
        const clipped: P[] = []
        for (let i = 0; i < v.length; i++) {
          const a = v[i],
            b = v[(i + 1) % v.length]
          if (a[2] >= near) clipped.push(a)
          if (a[2] < near !== b[2] < near) {
            const f = (near - a[2]) / (b[2] - a[2])
            clipped.push([
              a[0] + f * (b[0] - a[0]),
              a[1] + f * (b[1] - a[1]),
              near,
            ])
          }
        }
        v = clipped
      }
      const x = v.map((a) => w * 0.5 + (F * a[0]) / a[2]),
        y = v.map((a) => h * 0.5 - (F * a[1]) / a[2])
      if (
        one &&
        (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]) >= 0
      )
        return
      if (
        Math.max(...x) < 0 ||
        Math.min(...x) > w ||
        Math.max(...y) < 0 ||
        Math.min(...y) > h
      )
        return
      const tint = (value: number, mix: number) =>
        Math.min(
          255,
          Math.round(value * (light ? 1 : shade) * (1 - fog) + mix * fog),
        )
      const col =
        'rgb(' +
        tint(base >> 16, 113) +
        ',' +
        tint((base >> 8) & 255, 136) +
        ',' +
        tint(base & 255, 158) +
        ')'
      list.push({
        x,
        y,
        depth: layer + v.reduce((total, a) => total + a[2], 0) / v.length,
        color: col,
        tex: texture,
        effect:
          kind === 'CircleGeometry'
            ? base === 0x03090e
              ? 'shadow'
              : 'rotor'
            : ground && shade === 1.44
              ? 'ground'
              : lamp && shade === 1.44
                ? 'lamp'
                : !light && z < 14
                  ? 'rim'
                  : undefined,
      })
    }
    if (kind === 'ConeGeometry' || kind === 'DodecahedronGeometry') {
      if (z < 0.3 || Math.abs(m[12]) > (z * w) / (2 * F) + width * 1.8) return
      const stone = kind === 'DodecahedronGeometry'
      const r = stone ? 0.88 : 0.5
      const edge = (i: number, scale: number, y: number) =>
        p([
          r * scale * Math.sin((i * Math.PI) / 3),
          y,
          r * scale * Math.cos((i * Math.PI) / 3),
        ])
      const apex = p([0, stone ? 0.94 : 0.5, 0])
      const sea = (-3 - model.elements[13]) / height
      const top = (i: number) =>
        edge(i, 0.56, 0.55 + 0.2 * Math.cos(i * 2.094 + model.elements[12]))
      for (let i = 0; i < 6; i++) {
        if (stone) {
          face(
            [edge(i, 1, sea), edge(i + 1, 1, sea), top(i + 1), top(i)],
            0.37 + 0.083 * i,
          )
          face([top(i), top(i + 1), apex], 0.82 + 0.08 * i)
        } else
          face([edge(i, 1, -0.5), edge(i + 1, 1, -0.5), apex], 0.68 + 0.13 * i)
      }
    } else if (kind === 'CircleGeometry') {
      const radius = (mesh.geometry as T.CircleGeometry).parameters.radius
      face(
        Array.from({ length: 24 }, (_, i) =>
          p([
            radius * Math.cos((i * Math.PI) / 12),
            radius * Math.sin((i * Math.PI) / 12),
            0,
          ]),
        ),
        1,
        base === 0x03090e ? 210 : 0,
        false,
      )
    } else if (
      kind === 'CylinderGeometry' &&
      (z < 13 || (width > 3.5 && z < 110))
    ) {
      const edge = (y: number): P[] =>
        Array.from({ length: 10 }, (_, i) =>
          p([
            Math.sin((i * Math.PI) / 5) * 0.5,
            y,
            Math.cos((i * Math.PI) / 5) * 0.5,
          ]),
        )
      const top = edge(0.5),
        bottom = edge(-0.5)
      face(top, 1.48)
      for (let i = 0; i < 10; i++) {
        const j = (i + 1) % 10
        face(
          [bottom[i], bottom[j], top[j], top[i]],
          0.9 + Math.sin(i * 0.63) * 0.35,
        )
      }
      face(bottom.reverse(), 0.62)
    } else if (kind === 'BoxGeometry' || kind === 'CylinderGeometry') {
      const points = coords.map(p)
      const layer =
        width > 8.9 && width < 9.1 && depth > 8 && height < 0.16
          ? 195
          : width > 100
            ? 200
            : depth > 100
              ? width > 1
                ? 520
                : 410
              : width > 19 && depth > 19
                ? 640
                : height < 0.11 && model.elements[13] < 0.19
                  ? 270
                  : 0
      sides.forEach((s, i) =>
        face(
          s.map((k) => points[k]),
          [0.67, 0.93, 0.71, 0.84, 1.44, 0.55][i],
          layer,
        ),
      )
    } else if (kind === 'PlaneGeometry' && material.map) {
      const { width: w0, height: h0 } = (mesh.geometry as T.PlaneGeometry)
        .parameters
      face(
        [
          p([-w0 / 2, h0 / 2, 0]),
          p([w0 / 2, h0 / 2, 0]),
          p([w0 / 2, -h0 / 2, 0]),
          p([-w0 / 2, -h0 / 2, 0]),
        ],
        1,
        -0.12,
        false,
        material.map.image as HTMLCanvasElement,
      )
    } else if (kind === 'TorusGeometry' || kind === 'RingGeometry') {
      if (material.transparent) return
      const a = (mesh.geometry as T.TorusGeometry).parameters,
        r =
          a.radius ?? (mesh.geometry as T.RingGeometry).parameters.outerRadius,
        t = a.tube ?? 0.1
      function at(i: number, len: number) {
        return p([
          len * Math.cos((i * Math.PI) / 24),
          len * Math.sin((i * Math.PI) / 24),
          0,
        ])
      }
      for (let i = 0; i < 48; i++)
        face(
          [
            at(i, r + t),
            at(i + 1.04, r + t),
            at(i + 1.04, r - t),
            at(i, r - t),
          ],
          1,
          0,
          false,
        )
    }
  }
  for (const group of world.children)
    if (group instanceof T.Group && group.visible && group.userData.facility) {
      const tile = buildingView(group, cam, w, h, F)
      if (tile) list.push({ tile, depth: tile.depth, color: '', x: [], y: [] })
    }
  world.traverseVisible((m) => {
    if (m.userData.facilityMesh) return
    if (m instanceof T.InstancedMesh) {
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, inst)
        renderMesh(m, combined.multiplyMatrices(m.matrixWorld, inst))
      }
    } else if (m instanceof T.Mesh) renderMesh(m, m.matrixWorld)
  })
  list.sort((a, b) => b.depth - a.depth)
  for (const v of list) {
    if (v.tile) {
      const { canvas, left, top, width, height } = v.tile
      c.drawImage(canvas, 0, 0, width, height, left, top, width, height)
      continue
    }
    const { x, y, color, tex } = v
    if (tex) {
      // Keep type aligned to the face, including during the docking orbit.
      if (x.length === 4) {
        const dx = x[1] - x[0],
          dy = y[1] - y[0],
          bx = x[3] - x[0],
          by = y[3] - y[0]
        if (dx * by - dy * bx > 0) {
          c.setTransform(
            dx / tex.width,
            dy / tex.width,
            bx / tex.height,
            by / tex.height,
            x[0],
            y[0],
          )
          c.drawImage(tex, 0, 0)
          c.resetTransform()
        } else
          c.drawImage(
            tex,
            Math.min(...x),
            Math.min(...y),
            Math.max(...x) - Math.min(...x),
            Math.max(...y) - Math.min(...y),
          )
      }
      continue
    }
    c.fillStyle = color
    c.beginPath()
    c.moveTo(x[0], y[0])
    for (let j = 1; j < x.length; j++) c.lineTo(x[j], y[j])
    c.closePath()
    if (v.effect === 'rotor' || v.effect === 'shadow') {
      c.globalAlpha = v.effect === 'rotor' ? 0.17 : 0.48
      c.fill()
      c.globalAlpha = 1
    } else c.fill()
    if (v.effect === 'ground') {
      c.save()
      c.clip()
      const road = c.createLinearGradient(0, horizon, 0, h)
      road.addColorStop(0, '#dda88087')
      road.addColorStop(0.24, '#557b9359')
      road.addColorStop(0.82, '#0f253ab5')
      road.addColorStop(1, '#081421')
      c.fillStyle = road
      c.fillRect(0, 0, w, h)
      if (g.settings.effects) {
        const center = lightX
        const tint = c.createRadialGradient(
          center,
          horizon,
          0,
          center,
          horizon,
          h * 0.71,
        )
        tint.addColorStop(0, '#ffb36366')
        tint.addColorStop(1, '#de854000')
        c.fillStyle = tint
        c.fillRect(0, 0, w, h)
        for (let i = 0; i < 350; i++) {
          const t = (i / 350) ** 1.5
          c.fillStyle = i % 2 ? '#04142325' : '#d6e9ff16'
          c.fillRect(w * ((i * 0.61803399) % 1), horizon + t * h, 1 + 53 * t, 1)
        }
      }
      c.restore()
    } else if (v.effect === 'rim' && g.settings.effects) {
      c.strokeStyle = '#d6ecff30'
      c.lineWidth = 0.7
      c.stroke()
    } else if (g.settings.effects && v.effect === 'lamp') {
      const left = Math.min(...x),
        top = Math.min(...y),
        d = Math.max(...x) - left
      if (d < 3 || d > 100) continue
      const cx = left + d / 2,
        cy = (top + Math.max(...y)) / 2
      const light = c.createRadialGradient(cx, cy, 0, cx, cy, d * 2.2)
      light.addColorStop(0, color)
      light.addColorStop(1, '#00000000')
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = 0.34
      c.fillStyle = light
      c.fillRect(cx - d * 2.2, cy - d * 2.2, d * 4.4, d * 4.4)
      c.globalCompositeOperation = 'source-over'
      c.globalAlpha = 1
    }
  }
  if (g.settings.effects) {
    const edge = c.createRadialGradient(
      w / 2,
      h / 2,
      h * 0.24,
      w / 2,
      h / 2,
      Math.hypot(w, h) / 2,
    )
    edge.addColorStop(0, '#02091300')
    edge.addColorStop(1, '#02091380')
    c.fillStyle = edge
    c.fillRect(0, 0, w, h)
  }
}
export default function Software({
  g,
  fail,
}: {
  g: Simulation
  fail: () => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!,
      c = canvas.getContext('2d', { alpha: false })
    if (!c) {
      fail()
      return
    }
    const scene = build(g, true),
      camera = new T.PerspectiveCamera(68, 1, 0.08, 650)
    let raf = 0,
      prev = -100
    let budget =
      g.settings.quality === 'Low'
        ? 720
        : g.settings.quality === 'High'
          ? 1300
          : 1080
    let cost = 0,
      samples = 0
    function frame(time: number) {
      if (!c) return
      if (!g.paused && time - prev >= 32) {
        const ratio = Math.min(
          1,
          budget / canvas.clientWidth,
          Math.min(850, budget * 0.92) / canvas.clientHeight,
        )
        const w = Math.round(canvas.clientWidth * ratio),
          h = Math.round(canvas.clientHeight * ratio)
        if (w && h) {
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w
            canvas.height = h
            camera.aspect = w / h
            camera.updateProjectionMatrix()
          }
          try {
            const began = performance.now()
            scene.update(camera, Math.min(0.12, (time - prev) / 1000))
            paint(c, camera, scene.root, g)
            if (g.settings.quality === 'Auto') {
              cost += performance.now() - began
              if (++samples >= 20) {
                if (cost / samples > 27) budget = Math.max(640, budget - 160)
                else if (cost / samples < 13)
                  budget = Math.min(1300, budget + 80)
                cost = samples = 0
              }
            }
            prev = time
            g.ready = true
          } catch {
            fail()
            return
          }
        }
      }
      raf = requestAnimationFrame(frame)
    }
    frame(performance.now())
    return () => {
      cancelAnimationFrame(raf)
      scene.dispose()
    }
  }, [g])
  return <canvas ref={ref} aria-label="Flight simulator, software 3D view" />
}
