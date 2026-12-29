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
  tex?: HTMLCanvasElement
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
function paint(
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
    h * 0.5 + (F * cam.matrixWorld.elements[6]) / cam.matrixWorld.elements[5]
  const sky = c.createLinearGradient(0, 0, 0, Math.max(1, horizon))
  sky.addColorStop(0, '#081b36')
  sky.addColorStop(0.56, '#466187')
  sky.addColorStop(0.85, '#e19b83')
  sky.addColorStop(1, '#ffe3a0')
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)
  const sunX = w * 0.5 + F * Math.tan(0.39 - g.yaw)
  if (Math.cos(0.39 - g.yaw) > 0) {
    const light = c.createRadialGradient(
      sunX,
      horizon - 0.06 * F,
      4,
      sunX,
      horizon - 0.06 * F,
      F * 0.38,
    )
    light.addColorStop(0, '#fffee6')
    light.addColorStop(0.06, '#fdd398')
    light.addColorStop(1, '#ff913200')
    c.fillStyle = light
    c.fillRect(0, 0, w, h)
  }
  for (let l = 0; l < 3; l++) {
    c.fillStyle = ['#686684', '#444f6b', '#213b53'][l]
    c.beginPath()
    c.moveTo(0, horizon)
    for (let i = 0; i <= w + 7; i += 7) {
      const a = Math.atan((i - w / 2) / F) + g.yaw
      const y =
        F *
        (0.098 -
          l * 0.024 +
          0.034 * Math.sin(13 * a + l * 2) +
          0.012 * Math.sin(49 * a - l) +
          0.006 * Math.sin(121 * a + l * 0.4))
      c.lineTo(i, horizon - y)
    }
    c.lineTo(w, horizon)
    c.fill()
  }
  c.fillStyle = '#2b5266'
  c.fillRect(0, horizon, w, h)
  for (let k = 0; k < 130; k++) {
    c.fillStyle = k % 3 ? '#7ea3bd66' : '#d9c0ae88'
    c.fillRect(
      w * (0.5 + 0.49 * Math.sin(49 * k)),
      horizon + Math.pow(k / 130, 2) * 0.45 * h,
      12 + k * 0.79,
      1,
    )
  }
  const list: Face[] = [],
    view = new T.Matrix4(),
    combined = new T.Matrix4(),
    inst = new T.Matrix4()
  function renderMesh(mesh: T.Mesh, model: T.Matrix4) {
    const m = view.multiplyMatrices(cam.matrixWorldInverse, model).elements
    const z = -m[14],
      width = Math.hypot(m[0], m[1], m[2]),
      height = Math.hypot(m[4], m[5], m[6]),
      depth = Math.hypot(m[8], m[9], m[10])
    const material = mesh.material as T.MeshStandardMaterial,
      kind = mesh.geometry.type
    if (kind === 'PlaneGeometry' && z < 1.8) return
    if (
      kind === 'SphereGeometry' ||
      kind === 'DodecahedronGeometry' ||
      !material.color ||
      kind === 'CircleGeometry'
    )
      return
    if (
      z > 165 ||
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
    const fog = clamp((z - 38) / 154, 0, 0.88)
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
      })
    }
    if (kind === 'BoxGeometry' || kind === 'CylinderGeometry') {
      const points = coords.map(p)
      const layer =
        width > 100
          ? 800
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
  world.traverseVisible((m) => {
    if (m instanceof T.InstancedMesh) {
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, inst)
        renderMesh(m, combined.multiplyMatrices(m.matrixWorld, inst))
      }
    } else if (m instanceof T.Mesh) renderMesh(m, m.matrixWorld)
  })
  list.sort((a, b) => b.depth - a.depth)
  for (const v of list) {
    const { x, y, color, tex } = v
    if (tex) {
      const left = Math.min(...x),
        top = Math.min(...y)
      c.drawImage(tex, left, top, Math.max(...x) - left, Math.max(...y) - top)
      continue
    }
    c.fillStyle = color
    c.beginPath()
    c.moveTo(x[0], y[0])
    for (let j = 1; j < x.length; j++) c.lineTo(x[j], y[j])
    c.closePath()
    c.fill()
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
    function frame(time: number) {
      if (!c) return
      if (!g.paused && time - prev >= 32) {
        const ratio = Math.min(
          1,
          1300 / canvas.clientWidth,
          850 / canvas.clientHeight,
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
            scene.update(camera, Math.min(0.12, (time - prev) / 1000))
            paint(c, camera, scene.root, g)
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
