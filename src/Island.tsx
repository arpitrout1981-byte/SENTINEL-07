import { useEffect, useMemo } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { places } from './content'
import {
  Simulation,
  course,
  path,
  gateAngle,
  landing,
  clamp,
  angle,
  facing,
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
              roughness: 0.7,
              metalness: 0.18,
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
      if (m instanceof T.Mesh) {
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
  const sky = new T.Mesh(
    new T.SphereGeometry(480, 36, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
 varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;
 void main(){
 vec3 d=normalize(dir);float h=max(d.y,0.);
 vec3 sky=mix(vec3(.97,.58,.35),vec3(.28,.43,.61),smoothstep(.0,.21,h));
 sky=mix(sky,vec3(.018,.063,.145),smoothstep(.12,.72,h));
 float sun=max(dot(d,normalize(vec3(.39,.083,-1.))),0.);
 sky+=vec3(.76,.38,.12)*pow(sun,65.)+vec3(1.,.8,.4)*smoothstep(.9994,.99955,sun);
 float clouds=sin(d.x*13.+d.z*4.+sin(d.y*78.))*sin(d.y*108.+d.x*8.);
 sky+=.024*clouds*(1.-smoothstep(.2,.65,h));
 gl_FragColor=vec4(sky,1.);}`,
    }),
  )
  sky.renderOrder = -5
  root.add(sky)
  const water = new T.Mesh(
    new T.PlaneGeometry(800, 800),
    new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float uTime;varying vec2 p;
 void main(){float f=sin(p.y*4.+sin(p.x*.52+uTime)*1.4+uTime)+sin(p.y*2.5-p.x*.14+uTime*.5);float sun=exp(-abs(p.x-.42*p.y)*.05);
 vec3 col=mix(vec3(.06,.18,.25),vec3(.42,.55,.62),.16*f+.33)+sun*vec3(.48,.24,.08)*(.6+.24*f);gl_FragColor=vec4(col,1.);}`,
    }),
  )
  water.rotation.x = -pi / 2
  water.position.y = -3
  root.add(water)
  let seed = 42
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let i = 0; i < 98; i++) {
    const a = rand() * pi * 2,
      r = 160 + rand() * 94
    const mountain = box(
      ground,
      Math.cos(a) * r,
      -8,
      Math.sin(a) * r,
      28 + rand() * 31,
      16 + rand() * 34,
      38,
      '#35445a',
      false,
      rock,
    )
    mountain.rotation.y = a
  }
  box(ground, 0, -2.6, -9, 139, 5, 192, '#374455')
  for (let i = 0; i < 160; i++) {
    const side = i % 2,
      x = side ? rand() * 142 - 71 : i % 4 === 0 ? 72 : -72,
      z = side ? (i % 4 === 1 ? 89 : -107) : rand() * 198 - 107
    box(
      ground,
      x,
      -2,
      z,
      3 + rand() * 5,
      2 + rand() * 2,
      4 + rand() * 6,
      steel,
      false,
      rock,
    )
  }
  for (let i = -3; i < 4; i++)
    for (let j = -5; j <= 3; j++) {
      box(
        ground,
        20 * i,
        -0.07,
        j * 20 + 5,
        19.9,
        0.1,
        19.85,
        rand() > 0.5 ? '#455362' : '#424f5c',
      )
    }
  box(ground, 0, 0, -7, 16, 0.08, 162, '#23303c')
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
    batch(b)
  }
  // Open maintenance hangar and the ramp leading into the tunnel
  for (const row of solids.slice(7)) {
    const [x, y, z, w, h, l] = row
    box(ground, x, y + h / 2, z, w, h, l, Math.abs(x) === 13 ? steel : navy)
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
      const r = group(drone, x, 0.33, z * 0.78)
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
  batch(drone)
  const rover = group(root),
    tracks: T.Mesh[][] = [[], []]
  box(rover, 0, 0.8, 0, 2.5, 1.05, 3.7, '#b7642a')
  box(rover, 0, 1.32, 0, 2.68, 0.23, 3.7, navy)
  for (const [i, s] of [-1, 1].entries()) {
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
    for (let j = 0; j < 26; j++)
      tracks[i].push(box(rover, s * 1.48, 0, 0, 0.78, 0.12, 0.23, '#3a4855'))
  }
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
  let lastRev = -1
  function update(cam: T.Camera, dt: number) {
    const { p, driving: drive, yaw } = g,
      s = Math.sin(yaw),
      c = Math.cos(yaw)
    roof.visible = p.z < 54
    sky.position.copy(cam.position)
    water.material.uniforms.uTime.value = g.settings.motion ? 0 : g.time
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
      if (g.destination === i && !g.settings.motion)
        o.position.y = Math.sin(g.time * 2) * 0.18 + 0.2
    })
    gates.forEach(({ o, ring, halo }, i) => {
      o.visible = !drive && g.mode !== 'free' && g.gate <= i
      ring.material = mat(i === g.gate ? blue : '#4480a1', true)
      halo.visible = !low && i === g.gate
    })
    dock.visible = g.gate === 3 && !drive && !g.race
    rover.position.set(
      drive ? p.x : 0,
      drive ? p.y : 0,
      drive ? p.z : landing.z,
    )
    rover.rotation.y = drive ? -yaw : 0
    tracks.forEach((ts, i) =>
      ts.forEach((m, k) => {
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
      }),
    )
    drone.position.set(p.x, p.y + (drive ? 1.68 : 0), p.z)
    drone.rotation.set(drive ? 0 : g.tilt, -yaw, drive ? 0 : g.bank, 'YXZ')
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
    shade.position.set(p.x, drive ? p.y + 0.11 : 0.12, p.z)
    shade.scale.setScalar(drive ? 1.6 : 1)
    const t =
      g.phase === 'dock' ? clamp(g.phaseTime / 2.4, 0, 1) : drive ? 1 : 0
    const offset = g.first
      ? 0
      : (7.4 + 1.25 * t) *
        (cam instanceof T.PerspectiveCamera && cam.aspect < 0.92 ? 1.23 : 1)
    const height = g.first ? (drive ? 1.75 : 0) : 2.55 + 1.15 * t
    let cp = new T.Vector3(p.x - offset * s, p.y + height, p.z + offset * c),
      look = new T.Vector3(
        p.x + s * 8,
        p.y + (g.first ? (drive ? 1.7 : 0) : 0.7),
        p.z - c * 8,
      )
    if (g.phase === 'restore' && !g.settings.motion) {
      const n = clamp(g.phaseTime / 3.25, 0, 1)
      cp.set(17 + 30 * n, 12 + 28 * n, -53 + n * 84)
      look.set(0, 12, -90 + n * 77)
    }
    const snap = lastRev !== g.rev || g.first || g.settings.motion
    cam.position.lerp(cp, snap ? 1 : 1 - Math.exp(-dt * 12))
    cam.lookAt(look)
    lastRev = g.rev
  }
  return {
    root,
    update,
    dispose() {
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
  useFrame(({ camera }, dt) => {
    if (!g.paused) {
      island.update(camera, Math.min(0.12, dt))
      g.ready = true
    }
  })
  return (
    <>
      <fog attach="fog" args={['#91a5b7', low ? 45 : 63, low ? 190 : 252]} />
      <hemisphereLight args={['#c5ddff', '#647e93', 1.7]} />
      <directionalLight
        position={[55, 46, -70]}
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
