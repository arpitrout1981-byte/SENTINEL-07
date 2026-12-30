import { apron, width, depth } from './apron'
import { decor } from './station'
import { useEffect, useMemo } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { chaseCamera } from './camera'
import { scenery, runwayLights } from './coast'
import { places } from './content'
import {
  Simulation,
  course,
  path,
  gateAngle,
  landing,
  dockHeight,
  rotor,
  clamp,
  floor,
  support,
  pad,
  solids,
} from './sim'

const blue = '#43f4ff',
  gold = '#ffac52',
  steel = '#485c70',
  navy = '#142232',
  black = '#09111e'
const pi = Math.PI
export function build(g: Simulation, low: boolean) {
  const root = new T.Group(),
    cache = new Map<string, T.Material>()
  function mat(color: string, lit = false) {
    const id = color + lit
    if (!cache.has(id))
      cache.set(
        id,
        lit
          ? new T.MeshBasicMaterial({ color })
          : new T.MeshStandardMaterial({
              color,
              roughness: color === steel ? 0.42 : 0.68,
              metalness: color === steel ? 0.67 : 0.18,
            }),
      )
    return cache.get(id)!
  }
  const cube = new T.BoxGeometry(),
    cy = new T.CylinderGeometry(0.5, 0.5, 1, 12),
    rock = new T.DodecahedronGeometry(1, 0)
  function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
    const o = new T.Group()
    parent.add(o)
    o.position.set(x, y, z)
    return o
  }
  function box(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: string,
    lit = false,
    geo: T.BufferGeometry = cube,
  ) {
    const m = new T.Mesh(geo, mat(col, lit))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    parent.add(m)
    return m
  }
  function rod(
    o: T.Object3D,
    a: number[],
    b: number[],
    w: number,
    color: string,
    lit = false,
  ) {
    const vec = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
    const r = box(
      o,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      w,
      vec.length(),
      w,
      color,
      lit,
    )
    r.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vec.normalize())
    return r
  }
  // Batch identical geometry and material into instanced meshes.
  function batch(o: T.Group) {
    const map = new Map<string, T.Mesh[]>()
    for (const m of [...o.children])
      if (m instanceof T.Mesh && !(m instanceof T.InstancedMesh)) {
        const key = m.geometry.uuid + m.material.uuid
        if (!map.has(key)) map.set(key, [])
        map.get(key)!.push(m)
      }
    map.forEach((set) => {
      if (set.length < 2) return
      const first = set[0],
        mesh = new T.InstancedMesh(first.geometry, first.material, set.length)
      set.forEach((m, i) => {
        m.updateMatrix()
        mesh.setMatrixAt(i, m.matrix)
        o.remove(m)
      })
      o.add(mesh)
    })
  }
  function sign(
    o: T.Object3D,
    title: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    col = blue,
  ) {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 96
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#07121f'
    ctx.fillRect(0, 0, 512, 96)
    ctx.fillStyle = col
    ctx.font = 'bold 53px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(title, 256, 65, 490)
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
    )
    o.add(m)
    m.position.set(x, y, z)
    return m
  }
  const ground = group(root)
  let seed = 42
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const foundation = box(ground, 0, -2.6, -9, 140, 5, 192, '#374455')
  foundation.userData.substrate = true
  const pavement = apron(low ? 7 : 11)
  const paint = new T.CanvasTexture(pavement)
  paint.colorSpace = T.SRGBColorSpace
  paint.anisotropy = 4
  const atlas = new T.Mesh(
    new T.PlaneGeometry(width, depth),
    new T.MeshStandardMaterial({ map: paint, roughness: 0.8 }),
  )
  atlas.rotation.x = -pi / 2
  atlas.position.set(0, -0.018, -9)
  atlas.userData.substrate = true
  root.userData.apron = pavement
  root.add(atlas)
  const foliage = new T.ConeGeometry(0.5, 1, 7)
  for (const {
    box: [x, y, z, w, h, d],
    colour,
    lit,
    shape,
    detail,
  } of decor) {
    if (low && detail) continue
    box(
      ground,
      x,
      y + h / 2,
      z,
      w,
      h,
      d,
      colour,
      lit,
      shape === 'cone' ? foliage : shape === 'cylinder' ? cy : cube,
    )
  }
  // Breakwaters lie beyond even the maximum flight envelope.
  const coast = group(root)
  for (let i = 0; i < 176; i++) {
    const side = i % 2 ? 1 : -1,
      along = i % 4 < 2
    const x = along ? side * (75 + rand() * 4) : rand() * 144 - 72
    const z = along ? rand() * 202 - 110 : -9 + side * (101 + rand() * 4)
    if (along && Math.abs(z - (side > 0 ? -34 : 21)) < 8) continue
    const boulder = box(
      coast,
      x,
      -2.66,
      z,
      2.3 + rand() * 3.9,
      1.3 + rand() * 2.5,
      2.8 + rand() * 3.4,
      rand() > 0.5 ? '#263848' : '#425260',
      false,
      rock,
    )
    boulder.rotation.y = rand() * pi
  }
  // Outlying headlands and marine lights give the horizon depth from above.
  const turbines: T.Group[] = []
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.38) * pi) / 6
    const x = 167 * Math.sin(a),
      z = 187 * Math.cos(a) - 9
    for (let k = -2; k <= 2; k++) {
      box(
        coast,
        x + k * 9,
        -6,
        z + Math.sin(k * 3.7) * 11,
        13 + rand() * 9,
        6 + rand() * 6,
        11 + rand() * 10,
        k % 2 ? '#233d48' : '#314b56',
        false,
        rock,
      )
    }
    if (i % 2 === 1) continue
    const mastX = x + 10
    box(coast, mastX, 11.75, z, 1.16, 29.5, 1.16, '#a4bbbf', false, cy)
    box(coast, mastX, 26.35, z, 2.9, 1.7, 2.9, steel)
    box(coast, mastX, 27.37, z, 0.56, 0.5, 0.56, '#ff5f46', true)
    const part = group(root, mastX, 26.35, z + (z < 0 ? 1.55 : -1.55))
    turbines.push(part)
    for (let j = 0; j < 3; j++) {
      const t = (j * 2 * pi) / 3
      rod(
        part,
        [0, 0, 0],
        [Math.cos(t) * 11, Math.sin(t) * 11, 0],
        0.61,
        '#c3d3d1',
      )
    }
    batch(part)
  }
  batch(coast)
  const runway = box(ground, 0, 0, -7, 16, 0.08, 162, '#23303c')
  const atmosphere = scenery(root, g, low, runway)
  const reflections = low ? null : runwayLights(root)
  // Paired touchdown markings and outboard safety stripes.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      box(
        ground,
        side * (1.55 + i * 0.72),
        0.056,
        48,
        0.36,
        0.014,
        5,
        '#b8c3c5',
      )
    for (let z = -73; z <= 60; z += 6)
      box(ground, side * 7.69, 0.055, z, 0.13, 0.014, 5.3, '#c99562')
    for (let z = -65; z < 60; z += 15) {
      box(ground, side * 15, 0.0, z, 0.16, 0.03, 11, '#936345')
      box(ground, side * 22, 0.0, z + 5.42, 14, 0.035, 0.18, '#936345')
    }
  }
  for (const s of [-1, 1]) {
    box(ground, s * 6, 0.056, -7, 0.14, 0.015, 160, '#dbd9c1')
    for (let j = -78; j < 74; j += 5) {
      box(ground, s * 6.55, 0.15, j, 0.54, 0.24, 0.95, black)
      box(
        ground,
        s * 6.55,
        0.31,
        j,
        0.39,
        0.1,
        0.65,
        j % 3 === 0 ? gold : blue,
        true,
      )
    }
    for (let z = -80; z < 77; z += 13) {
      box(ground, s * 58, 2, z, 0.25, 4, 0.25, navy)
      box(ground, s * 58, 4, z, 0.4, 0.18, 0.4, gold, true)
    }
  }
  for (let j = -77; j < 59; j += 6)
    box(ground, 0, 0.057, j, 0.19, 0.015, 2.5, '#ccc6a7')
  for (const [i, p] of places.entries()) {
    if (i === 6 || i === 3) continue
    const h = solids[i][4],
      b = group(root, p.x, 0, p.z)
    box(b, 0, h / 2, 0, 14, h, 11, steel)
    box(b, 0, h - 0.4, 0, 14.6, 0.8, 11.5, navy)
    box(b, 0, 1.7, 5.5, 6, 3.4, 0.2, black)
    for (let j = -6; j <= 6; j++) {
      box(b, j, 1.75, 5.61, 0.08, 3.45, 0.12, steel)
      box(
        b,
        j,
        h - 1.9,
        5.54,
        0.84,
        1.12,
        0.1,
        j % 3 === 0 ? '#89cbd6' : '#f6aa69',
        true,
      )
    }
    for (let k = -4; k < 5; k++) {
      box(b, 0, h / 2, k, 14.13, h, 0.23, navy)
      box(b, 0, h - 1.6, k, 14.21, 0.55, 0.7, k % 3 ? gold : navy, true)
    }
    for (const s of [-1, 1]) {
      box(b, 6.8 * s, h / 2, 5.5, 0.28, h, 0.6, navy)
      box(b, 6.8 * s, 2, 5.85, 0.12, 3.5, 0.12, blue, true)
    }
    sign(b, p.label.toUpperCase(), 0, 3.75, 5.8, 7, 1.24)
    box(b, 0, h + 1.1, 0, 4, 2, 3, navy)
    box(b, 1, h + 2.6, 0, 0.13, 3, 0.13, steel)
    box(b, 1, h + 4, 0, 0.22, 0.26, 0.22, '#ff505f', true)
    for (const s of [-1, 1]) {
      box(b, 6.1 * s, h + 0.28, -3, 1.1, 0.56, 3.2, steel)
      for (let k = 0; k < 5; k++)
        box(b, 6.1 * s, h + 0.6, -4 + k * 0.5, 1.06, 0.11, 0.17, black)
      rod(b, [s * 6.7, 0, 5.88], [s * 4.8, 2.35, 5.88], 0.18, steel)
    }
    batch(b)
  }
  // Open maintenance hangar and the ramp leading into the tunnel
  for (const row of solids.slice(7)) {
    const [x, y, z, w, h, l] = row
    box(ground, x, y + h / 2, z, w, h, l, Math.abs(x) === 13 ? steel : navy)
    if (h === 2) {
      for (const side of [-1, 1]) {
        box(
          ground,
          x + side * (w / 2 - 0.25),
          1.015,
          z,
          0.12,
          2.06,
          l + 0.06,
          steel,
        )
        box(ground, x, 0.24, z + (side * l) / 2, w, 0.19, 0.045, '#b6672d')
        box(ground, x, 1.76, z + (side * l) / 2, w, 0.1, 0.045, '#b6672d')
      }
      sign(ground, 'CARGO  07', x, 1.05, z + l / 2 + 0.04, 1.24, 0.41, gold)
    }
  }
  box(ground, 0, 8.45, 68, 27, 1, 11, navy)
  for (const s of [-1, 1])
    for (let z = 63; z <= 73; z += 2)
      box(ground, 8 * s, 7.83, z, 6, 0.13, 0.23, gold, true)
  const roof = sign(ground, 'HANGAR 07', 0, 8.15, 62.3, 9, 1.5)
  roof.rotation.y = pi
  for (let z = -46; z >= -64; z -= 3) {
    box(ground, 0, 5.91, z, 8, 0.17, 0.22, blue, true)
    for (const s of [-1, 1])
      box(ground, s * 4.48, 2.9, z, 0.14, 5.7, 0.2, steel)
  }
  sign(ground, 'RELAY   /   07', 0, 6.4, -45.85, 8, 1.3, gold)
  for (const s of [-1, 1]) {
    box(ground, 0, 0.78, -38 + s * 4, 9, 0.15, 8.16, steel).rotation.x =
      0.1974 * s
    for (let i = 0; i < 8; i++)
      box(
        ground,
        s * 4,
        0.15 + i * 0.2,
        -30 - i,
        0.23,
        0.11,
        1,
        gold,
        true,
      ).rotation.x = 0.1974
  }
  for (let y = 0; y < 30; y += 5) {
    const a = 5 - 0.13 * y,
      b = a - 0.65
    for (let s of [-1, 1])
      for (let k of [-1, 1]) {
        rod(
          ground,
          [s * a, y, -90 + k * a],
          [s * b, y + 5, -90 + k * b],
          0.34,
          navy,
        )
        rod(
          ground,
          [s * a, y, -90 + k * a],
          [-s * b, y + 5, -90 + k * b],
          0.14,
          steel,
        )
        rod(
          ground,
          [s * a, y, -90 + k * a],
          [s * b, y + 5, -90 - k * b],
          0.14,
          steel,
        )
      }
    box(ground, 0, y + 4.85, -90, 2 * b + 1, 0.29, 2 * b + 1, navy)
  }
  box(ground, 0, 32, -90, 0.35, 7, 0.35, steel)
  const pulse = group(root),
    bands: T.Mesh[] = []
  for (let i = 0; i <= 6; i++)
    bands.push(
      box(
        pulse,
        0,
        i * 5 + 0.25,
        -90,
        11.1 - i * 1.3,
        0.24,
        11.1 - i * 1.3,
        '#ff4359',
        true,
      ),
    )
  bands.push(box(pulse, 0, 35.55, -90, 0.68, 1, 0.68, '#ff4359', true))
  for (let i = 0; i < 26; i++)
    bands.push(box(pulse, 0, 0.07, -82 + i * 6, 3, 0.04, 0.4, blue, true))
  for (let i = 0; i < 4; i++)
    box(ground, 4, 1.15 + i * 0.64, -76.94, 1.5, 0.22, 0.07, gold, true)
  sign(ground, 'POWER', 4, 4.7, -77, 4, 1, gold)
  const pads = places.map((p, i) => {
    const o = group(root),
      v = pad(i)
    o.position.set(v.x, 0, v.z)
    const ring = new T.Mesh(new T.RingGeometry(2.4, 2.6, 32), mat(blue, true))
    ring.rotation.x = -pi / 2
    ring.position.y = 0.14
    o.add(ring)
    sign(o, p.name.toUpperCase(), 0, 4, 0, 8, 1.3)
    return o
  })
  const gates = (g.race ? course : path).map((p, i) => {
    const o = group(root, p.x, p.y, p.z)
    o.rotation.y = g.race ? -gateAngle(i) : 0
    const ring = new T.Mesh(
      new T.TorusGeometry(g.radius, 0.19, 8, 52),
      mat(blue, true),
    )
    o.add(ring)
    const halo = new T.Mesh(
      new T.TorusGeometry(g.radius, 0.42, 6, 52),
      new T.MeshBasicMaterial({
        color: blue,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
    )
    o.add(halo)
    for (let k = 0; k < 12; k++) {
      const a = (k * pi) / 6
      box(
        o,
        Math.cos(a) * g.radius,
        Math.sin(a) * g.radius,
        0,
        0.6,
        0.23,
        0.53,
        k % 3 ? navy : '#fff',
        k % 3 === 0,
      ).rotation.z = a
    }
    sign(
      o,
      (g.race ? 'GATE ' : 'RING ') + '0' + (i + 1),
      0,
      g.radius + 0.91,
      0,
      4,
      1.14,
    )
    batch(o)
    return { o, ring, halo }
  })
  batch(ground)
  const drone = group(root),
    discs: T.Mesh<T.CircleGeometry, T.MeshBasicMaterial>[] = [],
    rotors: T.Group[] = []
  box(drone, 0, 0, 0, 0.69, 0.34, 1.15, black)
  box(drone, 0, 0.21, 0, 0.75, 0.11, 1.23, steel)
  box(drone, 0, 0.44, 0.02, 0.56, 0.36, 1.04, black)
  for (const z of [-0.28, 0.28])
    box(drone, 0, 0.47, z, 0.585, 0.39, 0.125, steel)
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const color = z < 0 ? blue : '#ff519b'
      rod(drone, [0, 0, 0], [x, 0.02, z * 0.78], 0.19, black)
      box(drone, x, 0.125, z * 0.78, 0.34, 0.36, 0.34, steel, false, cy)
      box(drone, x, 0.18, z * 0.78, 0.354, 0.06, 0.354, color, true, cy)
      const r = group(drone, x * rotor.armX, rotor.y, z * rotor.armZ)
      box(drone, x, -0.09, z * 0.78, 0.28, 0.1, 0.28, navy, false, cy)
      box(drone, x, 0.267, z * 0.78, 0.32, 0.05, 0.32, black, false, cy)
      rod(
        drone,
        [x * 0.25, 0.105, 0.19 * z],
        [0.93 * x, 0.125, 0.73 * z],
        0.035,
        '#d67029',
      )
      rod(
        drone,
        [x * 0.3, -0.087, 0.19 * z],
        [0.96 * x, -0.085, 0.74 * z],
        0.035,
        steel,
      )
      const disc = new T.Mesh(
        new T.CircleGeometry(rotor.radius, 32),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.17,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      )
      disc.rotation.x = -pi / 2
      disc.position.copy(r.position)
      discs.push(disc)
      drone.add(disc)
      rotors.push(r)
      box(r, 0, 0.04, 0, 0.14, 0.13, 0.14, black, false, cy)
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * pi) / 3
        box(
          r,
          Math.cos(a) * 0.34,
          0,
          Math.sin(a) * 0.34,
          0.59,
          0.035,
          0.13,
          color,
          true,
        ).rotation.y = -a
      }
    }
  for (const i of [-1, 1])
    box(drone, 0.26 * i, 0.06, 0.59, 0.14, 0.085, 0.08, '#ff2948', true)
  rod(drone, [0.2, 0.19, 0.5], [0.4, 0.91, 0.8], 0.05, black)
  box(drone, 0.4, 0.91, 0.8, 0.12, 0.2, 0.12, navy)
  box(drone, 0, 0.04, -0.61, 0.44, 0.23, 0.44, black, false, cy).rotation.x =
    pi / 2
  box(drone, 0, 0.04, -0.75, 0.3, 0.12, 0.3, '#1f6a8d', false, cy).rotation.x =
    pi / 2
  // Antennas, motor leads, battery pack and protective standoffs.
  for (const side of [-1, 1]) {
    rod(
      drone,
      [side * 0.16, 0.1, 0.53],
      [side * 0.58, 0.21, 1.04],
      0.038,
      black,
    )
    rod(
      drone,
      [side * 0.51, 0.192, 0.95],
      [side * 0.58, 0.21, 1.04],
      0.048,
      gold,
      true,
    )
    for (const z of [-0.44, 0.44]) {
      box(drone, side * 0.33, 0.04, z, 0.065, 0.32, 0.065, '#c46b31', false, cy)
      box(
        drone,
        side * 0.33,
        0.28,
        z,
        0.074,
        0.037,
        0.074,
        '#91acc0',
        false,
        cy,
      )
    }
    box(drone, 0.345 * side, -0.12, 0, 0.063, 0.1, 1.09, steel)
    for (let i = 0; i < 6; i++)
      box(
        drone,
        side * 0.282,
        0.31 + 0.05 * i,
        0.02,
        0.018,
        0.013,
        0.92,
        '#566779',
      )
    rod(
      drone,
      [side * 0.15, 0.42, 0.52],
      [side * 0.15, 0.32, 0.72],
      0.054,
      side === 1 ? '#ef462d' : black,
    )
    rod(
      drone,
      [side * 0.15, 0.32, 0.72],
      [side * 0.08, 0.11, 0.61],
      0.051,
      side === 1 ? '#ef462d' : black,
    )
  }
  box(drone, 0, 0.32, 0.73, 0.31, 0.11, 0.11, '#dc9926')
  sign(drone, 'FALCON 07', 0, 0.48, 0.55, 0.5, 0.125, '#ffffff')
  batch(drone)
  const rover = group(root),
    treads = new T.InstancedMesh(cube, mat('#3a4855'), 52),
    tread = new T.Object3D()
  tread.scale.set(0.78, 0.12, 0.23)
  treads.instanceMatrix.setUsage(T.DynamicDrawUsage)
  treads.frustumCulled = false
  rover.add(treads)
  box(rover, 0, 0.8, 0, 2.5, 1.05, 3.7, '#b7642a')
  box(rover, 0, 1.32, 0, 2.68, 0.23, 3.7, navy)
  for (const side of [-1, 1]) {
    box(rover, side * 1.46, 1.2, 0, 0.89, 0.22, 3.48, '#c77834')
    box(rover, side * 1.5, 1.32, -1.41, 0.69, 0.04, 0.52, steel)
    box(rover, side * 0.81, 1.02, -1.88, 0.63, 0.24, 0.09, '#fffade', true)
    box(rover, side * 0.9, 0.58, 1.89, 0.25, 0.14, 0.1, gold, true)
    rod(
      rover,
      [side * 0.85, 1.42, 1.57],
      [side * 0.99, 2.42, 1.69],
      0.045,
      black,
    )
    box(rover, side * 0.99, 2.42, 1.69, 0.08, 0.08, 0.08, gold, true)
    for (let j = 0; j < 5; j++) {
      box(
        rover,
        side * 1.89,
        0.55,
        j * 0.75 - 1.5,
        0.39,
        0.07,
        0.39,
        navy,
        false,
        cy,
      ).rotation.z = pi / 2
      box(
        rover,
        side * 1.936,
        0.55,
        j * 0.75 - 1.5,
        0.17,
        0.065,
        0.17,
        '#be6c25',
        false,
        cy,
      ).rotation.z = pi / 2
      box(rover, side * 1.5, 1.33, -0.75 + j * 0.48, 0.61, 0.045, 0.22, black)
    }
  }
  box(rover, 0, 0.28, 1.91, 2.52, 0.21, 0.17, navy)
  for (let i = 0; i < 8; i++)
    box(
      rover,
      -0.87 + i * 0.25,
      0.28,
      2.01,
      0.14,
      0.18,
      0.026,
      gold,
    ).rotation.z = -0.4
  for (const s of [-1, 1]) {
    box(rover, s * 1.49, 0.54, 0, 0.68, 0.97, 4, black)
    box(rover, s * 0.95, 1.46, 0, 0.1, 0.06, 3.5, blue, true)
    box(rover, s * 0.88, 1, 1.87, 0.48, 0.29, 0.1, '#ff4d3b', true)
    for (let j = 0; j < 5; j++)
      box(
        rover,
        s * 1.82,
        0.55,
        j * 0.75 - 1.5,
        0.72,
        0.1,
        0.72,
        steel,
        false,
        cy,
      ).rotation.z = pi / 2
  }
  batch(rover)
  sign(rover, 'TITAN-07', 0, 0.74, 1.9, 1.38, 0.45)
  const dock = new T.Mesh(new T.RingGeometry(1.9, 2.1, 36), mat(gold, true))
  dock.rotation.x = -pi / 2
  dock.position.set(0, 1.56, landing.z)
  root.add(dock)
  const shade = new T.Mesh(
    new T.CircleGeometry(1.6, 24),
    new T.MeshBasicMaterial({
      color: 0x03090e,
      transparent: true,
      opacity: 0.48,
    }),
  )
  shade.rotation.x = -pi / 2
  root.add(shade)
  const camera = chaseCamera(g)
  if (!low)
    root.traverse((m) => {
      if (m instanceof T.Mesh && m.material instanceof T.MeshStandardMaterial) {
        m.receiveShadow = true
        m.castShadow = m !== runway
      }
    })
  let pitch = 0,
    roll = 0
  function update(cam: T.Camera, dt: number, scene?: T.Scene) {
    const { p, driving: drive, yaw } = g
    roof.visible = p.z < 54 || p.y > 10
    turbines.forEach((m, i) => {
      m.rotation.z = i * 0.8 + (g.settings.motion ? 0 : g.time * 0.44)
    })
    camera(cam, dt)
    atmosphere.update(cam, scene)
    if (reflections) reflections.visible = g.settings.effects
    const restore = g.phase === 'restore' ? g.phaseTime : g.restored ? 4 : 0
    bands.forEach((m, i) => {
      m.visible = i < 8 || restore > 0.062 * i
      m.material = mat(
        restore > i * 0.062 ? blue : drive ? gold : '#ff4554',
        true,
      )
    })
    pads.forEach((o, i) => {
      o.visible = g.mode === 'free'
      o.rotation.y = -yaw
      // The hovering map label dissolves as the pilot approaches the pad.
      o.children[1].visible =
        Math.hypot(p.x - o.position.x, p.z - o.position.z) > 6
      if (g.destination === i && !g.settings.motion)
        o.position.y = Math.sin(g.time * 2) * 0.18 + 0.2
    })
    gates.forEach(({ o, ring, halo }, i) => {
      o.visible = !drive && g.mode !== 'free' && g.gate <= i
      ring.material = mat(i === g.gate ? blue : '#4480a1', true)
      halo.visible = !low && g.settings.effects && i === g.gate
    })
    dock.visible = g.gate === 3 && !drive && !g.race
    rover.position.set(
      drive ? p.x : 0,
      drive ? p.y : 0,
      drive ? p.z : landing.z,
    )
    const base = support(rover.position, drive ? yaw : 0)
    const settle = g.settings.motion ? 1 : 1 - Math.exp(-dt * 17)
    pitch += (base.pitch - pitch) * settle
    roll += (base.roll - roll) * settle
    rover.position.y = base.y + 0.04
    rover.rotation.set(pitch, drive ? -yaw : 0, roll, 'YXZ')
    for (let i = 0; i < 2; i++) {
      const m = tread
      m.position.x = i === 0 ? -1.48 : 1.48
      for (let k = 0; k < 26; k++) {
        const a = ((((k / 26) * 9.6 - g.tracks[i]) % 9.6) + 9.6) % 9.6
        if (a < 3.8) {
          m.position.setZ(a - 1.9)
          m.position.y = 1.03
          m.rotation.x = 0
        } else if (a < 4.8) {
          m.position.z = 1.97
          m.position.y = 4.83 - a
          m.rotation.x = pi / 2
        } else if (a < 8.6) {
          m.position.z = 6.7 - a
          m.position.y = 0.075
          m.rotation.x = 0
        } else {
          m.position.z = -1.97
          m.position.y = a - 8.54
          m.rotation.x = pi / 2
        }
        m.updateMatrix()
        treads.setMatrixAt(i * 26 + k, m.matrix)
      }
    }
    treads.instanceMatrix.needsUpdate = true
    if (drive) {
      drone.position
        .set(0, dockHeight - 0.04, 0)
        .applyQuaternion(rover.quaternion)
        .add(rover.position)
      drone.quaternion.copy(rover.quaternion)
    } else {
      drone.position.set(p.x, p.y, p.z)
      drone.rotation.set(g.tilt, -yaw, g.bank, 'YXZ')
    }
    discs.forEach((m) => {
      m.visible = !drive && g.settings.effects && !g.settings.motion
      m.material.opacity =
        0.18 * (g.phase === 'dock' ? clamp(1 - g.phaseTime / 2.4, 0, 1) : 1)
    })
    drone.visible = !g.first
    rover.visible = !g.first || !drive
    rotors.forEach((r, i) => {
      if (!drive && !g.settings.motion)
        r.rotation.y +=
          dt *
          (i % 2 ? 1 : -1) *
          30 *
          (g.phase === 'dock' ? Math.max(0, 1 - g.phaseTime / 2.4) : 1)
    })
    shade.position.set(
      p.x,
      drive ? base.y + 0.125 : floor(p.z, p.x) + 0.12,
      p.z,
    )
    shade.rotation.set(-pi / 2 + (drive ? pitch : 0), -yaw, 0, 'YXZ')
    shade.scale.setScalar(drive ? 1.55 : 1)
    shade.material.opacity = drive ? 0.62 : 0.41 / (1 + p.y * 0.08)
    shade.visible = !g.first
  }
  return {
    root,
    update,
    dispose() {
      atmosphere.dispose()
      const resources = new Set<{ dispose: () => void }>()
      root.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          resources.add(obj.geometry)
          resources.add(obj.material)
          if (obj.material.map) resources.add(obj.material.map)
          if (obj instanceof T.InstancedMesh) resources.add(obj)
        }
      })
      resources.forEach((r) => r.dispose())
      cache.forEach((m) => m.dispose())
    },
  }
}
type Props = { g: Simulation; low: boolean; fail: () => void }
function Scene({ g, low, fail }: Props) {
  const island = useMemo(() => build(g, low), [g, low])
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const lost = () => fail()
    gl.domElement.addEventListener('webglcontextlost', lost)
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', lost)
      island.dispose()
    }
  }, [island, gl])
  useFrame(({ camera, scene }, dt) => {
    if (!g.paused) {
      island.update(camera, Math.min(0.12, dt), scene)
      g.ready = true
    }
  })
  return (
    <>
      <fog attach="fog" args={['#91a5b7', low ? 45 : 63, low ? 190 : 252]} />
      <hemisphereLight args={['#c5ddff', '#647e93', 1.7]} />
      <directionalLight
        position={[43, 49, -89]}
        castShadow={!low}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.00028}
        shadow-normalBias={0.032}
        shadow-camera-left={-84}
        shadow-camera-right={84}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-camera-far={260}
        color="#ffba8a"
        intensity={2.9}
      />
      <directionalLight
        position={[-32, 30, 30]}
        color="#92dfff"
        intensity={1.2}
      />
      <primitive object={island.root} />
    </>
  )
}
export default function Island({ g, low, fail }: Props) {
  return (
    <Canvas
      shadows={!low}
      camera={{ fov: 68, near: 0.08, far: 650 }}
      frameloop={g.paused ? 'never' : 'always'}
      dpr={low ? 1 : [1, 1.65]}
      gl={{
        antialias: !low,
        alpha: false,
        powerPreference: low ? 'low-power' : 'high-performance',
      }}
      fallback={<Failure fail={fail} />}
    >
      <Scene g={g} low={low} fail={fail} />
    </Canvas>
  )
}
function Failure({ fail }: { fail: () => void }) {
  useEffect(fail, [])
  return null
}
