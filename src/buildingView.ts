import * as T from 'three'

// Overlapping eaves, mullions and recessed walls cannot be sorted by average
// face depth. Give each static building a small depth-tested image, then
// composite it into the existing painter in its place in the landscape.
type Vertex = { p: T.Vector3; u: number; v: number }
type Triangle = {
  a: number
  b: number
  c: number
  colour: number
  map?: T.CanvasTexture
}
type Pixels = {
  data: Uint32Array
  width: number
  height: number
  version: number
}
const maps = new WeakMap<T.CanvasTexture, Pixels>()
function pixels(tex: T.CanvasTexture) {
  let cached = maps.get(tex)
  if (!cached || cached.version !== tex.version) {
    const c = tex.image as HTMLCanvasElement
    const { width, height } = c
    const image = c.getContext('2d')!.getImageData(0, 0, width, height)
    cached = {
      width,
      height,
      data: new Uint32Array(image.data.buffer),
      version: tex.version,
    }
    maps.set(tex, cached)
  }
  return cached
}

function prepare(group: T.Group) {
  const points: Vertex[] = [],
    faces: Triangle[] = []
  const instance = new T.Matrix4(),
    model = new T.Matrix4(),
    light = new T.Vector3(0.55, 0.9, 0.36).normalize()
  const normal = new T.Vector3(),
    edge = new T.Vector3()
  group.traverse((m) => {
    if (!(m instanceof T.Mesh)) return
    const geo = m.geometry as T.BufferGeometry
    const { position, uv } = geo.attributes
    const mat = m.material as T.MeshStandardMaterial
    const basic = mat.type === 'MeshBasicMaterial'
    const base = mat.color.getHex()
    for (let j = 0; j < (m instanceof T.InstancedMesh ? m.count : 1); j++) {
      if (m instanceof T.InstancedMesh) {
        m.getMatrixAt(j, instance)
        model.multiplyMatrices(m.matrixWorld, instance)
      } else model.copy(m.matrixWorld)
      const start = points.length
      for (let k = 0; k < position.count; k++) {
        const p = new T.Vector3()
          .fromBufferAttribute(position, k)
          .applyMatrix4(model)
        points.push({ p, u: uv.getX(k), v: 1 - uv.getY(k) })
      }
      const index = (k: number) => start + (geo.index?.getX(k) ?? k)
      for (let k = 0; k < (geo.index?.count ?? position.count); k += 3) {
        const a = index(k),
          b = index(k + 1),
          c = index(k + 2)
        const origin = points[a].p
        normal
          .subVectors(points[b].p, origin)
          .cross(edge.subVectors(points[c].p, origin))
          .normalize()
        const shade = basic
          ? 1
          : 0.62 + 0.68 * Math.max(0, normal.dot(light)) + 0.09 * normal.y
        const tint = (n: number) => Math.min(255, Math.round(n * shade))
        const colour =
          0xff000000 |
          tint(base >> 16) |
          (tint((base >> 8) & 255) << 8) |
          (tint(base & 255) << 16)
        faces.push({
          a,
          b,
          c,
          colour,
          map: mat.map as T.CanvasTexture | undefined,
        })
      }
    }
  })
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const textures = [
    ...new Set(
      faces.map((t) => t.map).filter((t): t is T.CanvasTexture => !!t),
    ),
  ]
  return {
    points,
    faces,
    canvas,
    ctx,
    textures,
    projected: points.map(({ u, v }) => ({ x: 0, y: 0, z: 0, u, v })),
    image: ctx.createImageData(1, 1),
    depth: new Float32Array(1),
  }
}

type Tile = {
  canvas: HTMLCanvasElement
  left: number
  top: number
  width: number
  height: number
  depth: number
}
const previous = new WeakMap<
  T.Group,
  {
    view: T.Matrix4
    w: number
    h: number
    f: number
    revision: number
    tile?: Tile
  }
>()
const cache = new WeakMap<T.Group, ReturnType<typeof prepare>>()
type Screen = { x: number; y: number; z: number; u: number; v: number }
export function buildingView(
  group: T.Group,
  camera: T.PerspectiveCamera,
  w: number,
  h: number,
  f: number,
) {
  let model = cache.get(group)
  if (!model) {
    model = prepare(group)
    cache.set(group, model)
  }
  // Reuse the tile at a stationary pad, even while the rotors turn.
  // Repaint as soon as the locally decoded interior atlas reaches the glass.
  const revision = model.textures.reduce((v, t) => v + t.version, 0)
  const last = previous.get(group)
  if (
    last &&
    last.w === w &&
    last.h === h &&
    last.f === f &&
    last.revision === revision &&
    last.view.equals(camera.matrixWorldInverse)
  )
    return last.tile
  const frame: {
    view: T.Matrix4
    w: number
    h: number
    f: number
    revision: number
    tile?: Tile
  } = { view: camera.matrixWorldInverse.clone(), w, h, f, revision }
  previous.set(group, frame)
  const { points, faces, canvas, ctx, projected } = model
  const m = camera.matrixWorldInverse.elements
  let minX = w,
    minY = h,
    maxX = 0,
    maxY = 0,
    near = Infinity,
    far = 0
  for (let i = 0; i < points.length; i++) {
    const { x, y, z } = points[i].p
    const q = projected[i]
    q.z = -(m[2] * x + m[6] * y + m[10] * z + m[14])
    near = Math.min(near, q.z)
    far = Math.max(far, q.z)
    q.x = (m[0] * x + m[4] * y + m[8] * z + m[12]) * f
    q.y = -(m[1] * x + m[5] * y + m[9] * z + m[13]) * f
    if (q.z < 0.08) continue
    const sx = q.x / q.z + w / 2,
      sy = q.y / q.z + h / 2
    minX = Math.min(minX, sx)
    maxX = Math.max(maxX, sx)
    minY = Math.min(minY, sy)
    maxY = Math.max(maxY, sy)
  }
  if (far <= 0.08) return
  if (near < 0.08) {
    minX = minY = 0
    maxX = w
    maxY = h
  }
  const left = Math.max(0, Math.floor(minX)),
    top = Math.max(0, Math.floor(minY))
  const width = Math.min(w, Math.ceil(maxX)) - left,
    height = Math.min(h, Math.ceil(maxY)) - top
  if (width < 1 || height < 1) return
  // Grow in blocks to avoid allocating new pixel buffers every flight step.
  if (model.image.width < width || model.image.height < height) {
    canvas.width = Math.max(model.image.width, Math.ceil(width / 64) * 64)
    canvas.height = Math.max(model.image.height, Math.ceil(height / 64) * 64)
    model.image = ctx.createImageData(canvas.width, canvas.height)
    model.depth = new Float32Array(canvas.width * canvas.height)
  }
  const { image, depth } = model
  const data = new Uint32Array(image.data.buffer)
  depth.fill(0, 0, height * image.width)
  data.fill(0, 0, height * image.width)
  function draw(a: Screen, b: Screen, c: Screen, face: Triangle) {
    const az = 1 / a.z,
      bz = 1 / b.z,
      cz = 1 / c.z
    const ax = a.x * az + w / 2 - left,
      ay = a.y * az + h / 2 - top
    const bx = b.x * bz + w / 2 - left,
      by = b.y * bz + h / 2 - top
    const cx = c.x * cz + w / 2 - left,
      cy = c.y * cz + h / 2 - top
    const area = (by - ay) * (cx - ax) - (bx - ax) * (cy - ay)
    if (area < 0.001) return
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))),
      x1 = Math.min(width, Math.ceil(Math.max(ax, bx, cx)))
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))),
      y1 = Math.min(height, Math.ceil(Math.max(ay, by, cy)))
    const map = face.map && pixels(face.map)
    const du = (ay - cy) / area,
      dv = (by - ay) / area
    for (let y = y0; y < y1; y++) {
      let u = (x0 + 0.5 - ax) * du + ((y + 0.5 - ay) * (cx - ax)) / area
      let v = (x0 + 0.5 - ax) * dv + ((y + 0.5 - ay) * (ax - bx)) / area
      for (
        let x = x0, k = y * image.width + x0;
        x < x1;
        x++, k++, u += du, v += dv
      ) {
        const t = 1 - u - v
        if (u < -0.000001 || v < -0.000001 || t < -0.000001) continue
        const z = t * az + u * bz + v * cz
        if (depth[k] >= z) continue
        depth[k] = z
        if (map) {
          const tx = (t * az * a.u + u * bz * b.u + v * cz * c.u) / z
          const ty = (t * az * a.v + u * bz * b.v + v * cz * c.v) / z
          data[k] =
            map.data[
              Math.min(map.height - 1, Math.floor(ty * map.height)) *
                map.width +
                Math.min(map.width - 1, Math.floor(tx * map.width))
            ]
        } else data[k] = face.colour
      }
    }
  }
  for (const face of faces) {
    const a = projected[face.a],
      b = projected[face.b],
      c = projected[face.c]
    if (Math.min(a.z, b.z, c.z) >= 0.08) draw(a, b, c, face)
    else if (Math.max(a.z, b.z, c.z) > 0.08) {
      // Clip to the eye plane when passing through the hangar.
      const polygon: Screen[] = []
      let last = c
      for (const next of [a, b, c]) {
        if (last.z < 0.08 !== next.z < 0.08) {
          const t = (0.08 - last.z) / (next.z - last.z)
          const mix = (n: number, m: number) => n + (m - n) * t
          polygon.push({
            x: mix(last.x, next.x),
            y: mix(last.y, next.y),
            z: 0.08,
            u: mix(last.u, next.u),
            v: mix(last.v, next.v),
          })
        }
        if (next.z >= 0.08) polygon.push(next)
        last = next
      }
      for (let j = 2; j < polygon.length; j++)
        draw(polygon[0], polygon[j - 1], polygon[j], face)
    }
  }
  ctx.putImageData(image, 0, 0, 0, 0, width, height)
  frame.tile = {
    canvas,
    left,
    top,
    width,
    height,
    depth: Math.max(0.2, (near + far) / 2),
  }
  return frame.tile
}
