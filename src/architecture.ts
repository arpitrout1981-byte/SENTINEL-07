import * as T from 'three'
import { places } from './content'
import { elevations } from './elevations'

type Kit = {
  box: (
    o: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    lit?: boolean,
    geo?: T.BufferGeometry,
  ) => T.Mesh
  rod: (
    o: T.Object3D,
    a: number[],
    b: number[],
    w: number,
    color: string,
    lit?: boolean,
  ) => T.Mesh
  batch: (o: T.Group) => void
}
const ink = '#172435',
  zinc = '#657989',
  chalk = '#dadbd4',
  oak = '#c28a52',
  amber = '#ffb437',
  ice = '#69efff',
  warm = '#ffe2ac'
const both = [-1, 1],
  pi = Math.PI

export function campus(
  root: T.Group,
  { box, rod, batch }: Kit,
  atlas?: CanvasImageSource,
) {
  const { room, fascia, cladding } = elevations(atlas)
  const tube = new T.CylinderGeometry(0.5, 0.5, 1, 16),
    leaf = new T.IcosahedronGeometry(0.5, 0)
  const glass = new Map<T.Texture, T.Material>()
  for (const [i, p] of places.entries()) {
    const b = new T.Group()
    b.name = p.name
    b.userData.facility = true
    b.position.set(p.x, 0, p.z)
    root.add(b)
    function panel(
      tex: T.Texture,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      angle = 0,
    ) {
      if (!glass.has(tex))
        glass.set(tex, new T.MeshBasicMaterial({ map: tex, toneMapped: false }))
      const plane = new T.Mesh(new T.PlaneGeometry(w, h), glass.get(tex))
      plane.position.set(x, y, z)
      plane.rotation.y = angle
      b.add(plane)
    }
    function volume(
      x: number,
      base: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: string,
      wrap = true,
    ) {
      box(b, x, base + h / 2, z, w, h, d, color)
      if (!wrap) return
      for (const s of both)
        panel(
          cladding(i),
          x + s * (w / 2 + 0.012),
          base + h / 2,
          z,
          d,
          h,
          (s * pi) / 2,
        )
      panel(cladding(i), x, base + h / 2, z - d / 2 - 0.012, w, h, pi)
    }
    function planter(x: number, y: number, z: number, w: number) {
      box(b, x, y + 0.23, z, w, 0.46, 0.76, ink)
      box(b, x, y + 0.42, z, w + 0.04, 0.06, 0.79, oak)
      const n = Math.round(w * 2.5)
      for (let k = 0; k < n; k++) {
        const h = 0.5 + 0.33 * Math.cos(k * 2.2)
        box(
          b,
          x + ((k + 0.5 - n / 2) * w) / n,
          y + 0.54,
          z,
          0.64,
          h + 0.42,
          0.66,
          k % 2 ? '#4c8169' : '#2a6255',
          false,
          leaf,
        ).rotation.y = k
      }
    }
    function entrance(row: number, h: number, trim: string) {
      volume(0, 0, -0.17, 13.46, h, 10.3, ink)
      panel(room(row), 0, 2.14, 5.01, 13.34, 3.76)
      box(b, 0, 0.15, 0.1, 14.36, 0.3, 11.54, zinc)
      box(b, 0, 0.31, 5.67, 12.8, 0.04, 0.12, trim, true)
      for (const s of both) {
        box(b, s * 6.83, h / 2, 5.28, 0.29, h, 0.82, ink)
        if (i !== 5) {
          for (let k = 0; k <= 4; k++) {
            const z = 4.68 - 2.45 * k
            box(
              b,
              s * 6.85,
              h / 2,
              z,
              0.23,
              h,
              0.23,
              i === 0 ? chalk : i === 2 ? zinc : ink,
            )
            if (i === 1) box(b, s * 6.98, 2.4, z, 0.04, 3.11, 0.08, ice, true)
          }
          if (i === 2) {
            box(b, s * 6.87, 1.91, -1.43, 0.38, 3.65, 4.68, ink)
            for (let j = 0; j < 12; j++)
              box(
                b,
                s * 7.09,
                0.39 + 0.26 * j,
                -1.43,
                0.11,
                0.212,
                4.3,
                '#7b8c95',
              )
            box(b, s * 7.13, 3.64, -1.43, 0.17, 0.1, 4.67, amber, true)
          }
        }
        box(b, s * 6.84, h / 2, 5.71, 0.24, h, 0.07, trim, true)
      }
    }
    if (i === 5) {
      // A print studio with north-light sawtooth glazing and an oak-lined porch.
      entrance(0, 5.56, warm)
      box(b, 0, 4.11, 5.47, 14.5, 0.21, 0.95, oak)
      box(b, 0, 4, 5.63, 13.72, 0.047, 0.15, warm, true)
      panel(fascia(i, true), 0, 4.9, 5.61, 13.9, 1.43)
      for (const s of both) {
        for (let k = 0; k < 6; k++)
          box(b, 6.57 * s, 2.14, 4.89 - k * 0.34, 0.41, 3.73, 0.13, oak)
        planter(s * 5.24, 0.31, 5.5, 2.24)
      }
      for (let k = 0; k < 3; k++) {
        const x = -4.7 + 4.7 * k
        const section = new T.Shape()
        section.moveTo(-2.35, 0)
        section.lineTo(2.35, 0)
        section.lineTo(2.35, 1.85)
        section.closePath()
        const ridge = new T.ExtrudeGeometry(section, {
          depth: 10.72,
          bevelEnabled: false,
        })
        box(b, x, 5.57, -5.34, 1, 1, 1, '#96b3bc', false, ridge)
        box(b, x, 6.56, 0.05, 5.12, 0.18, 11.37, chalk).rotation.z = 0.375
        box(b, x, 6.48, 5.45, 5.04, 0.12, 0.18, oak).rotation.z = 0.375
        box(b, x + 2.34, 6.46, 0, 0.11, 1.76, 10.74, '#54829b')
        for (let j = -5; j <= 5; j += 2)
          box(b, x + 2.42, 6.41, j, 0.08, 1.73, 0.09, ink)
        for (let j = 1; j <= 3; j++)
          box(b, x + 2.34 - j, 7.56 - j * 0.393, 0.09, 0.06, 0.075, 11.1, zinc)
      }
      // Return the mural onto the two side walls, visible from the runway.
      for (const s of both) {
        panel(cladding(i), 7.004 * s, 2.9, 0, 10.62, 5.16, (s * pi) / 2)
        for (let j = 0; j < 7; j++)
          box(b, 7.1 * s, 2.94, 5.35 - j * 0.24, 0.25, 5.32, 0.118, oak)
        box(b, 7.09 * s, 5.58, 0, 0.34, 0.2, 11.35, chalk)
      }
    }
    if (i === 0) {
      // Reception under a cantilevered office, set back on a planted terrace.
      entrance(3, 5.22, warm)
      box(b, 0, 4.13, 0.12, 14.59, 0.32, 11.53, chalk)
      box(b, 0, 5.09, 0, 14.07, 1.65, 10.85, ink)
      panel(fascia(i), 0, 4.98, 5.45, 13.98, 1.39)
      box(b, 0, 5.8, 0.12, 14.45, 0.27, 11.5, chalk)
      volume(-0.7, 5.91, -0.74, 11.87, 3.64, 8.92, ink)
      panel(cladding(i), -0.7, 7.73, 3.74, 11.87, 3.64)
      for (let k = 0; k <= 9; k++)
        box(b, -6.55 + k * 1.3, 7.71, 3.92, 0.1, 3.6, 0.58, k < 4 ? oak : chalk)
      box(b, -0.7, 9.65, -0.74, 12.73, 0.34, 9.64, chalk)
      box(b, -0.7, 9.45, 4.05, 12.36, 0.1, 0.1, warm, true)
      for (const s of both) {
        planter(s * 5.28, 0.31, 5.47, 2.64)
        planter(s * 3.36, 5.96, 5.03, 5.83)
        box(b, s * 6.58, 2.14, 5.48, 0.43, 3.88, 0.51, chalk, false, tube)
      }
      // Raised clerestory with skylight ribs.
      box(b, -2.12, 9.99, -0.58, 6.1, 0.37, 5.09, ink)
      for (let j = 0; j < 6; j++)
        box(b, -4.61 + j, 10.21, -0.58, 0.86, 0.1, 4.82, '#77aabf')
    }
    if (i === 1) {
      // Hardened operations centre, cyan status strips and a faceted radar dome.
      entrance(1, 5.68, ice)
      box(b, 0, 4.17, 0.13, 14.12, 0.25, 11.54, zinc)
      panel(fascia(i), 0, 5.01, 5.55, 13.35, 1.52)
      box(b, 0, 5.95, 0, 14.58, 0.43, 11.58, '#26384a')
      box(b, 0, 5.76, 5.83, 12.16, 0.055, 0.08, ice, true)
      for (const s of both) {
        rod(b, [s * 6.92, 0.32, 5.52], [s * 5.73, 4, 5.52], 0.63, zinc)
        rod(b, [s * 6.92, 0.32, 5.88], [s * 5.73, 4, 5.88], 0.094, ice, true)
        for (let k = 0; k < 4; k++) {
          const x = (4.55 + k * 0.47) * s
          box(b, x, 6.42, -1.1, 0.31, 0.56, 6.7, ink)
          box(b, x, 6.71, -1.1, 0.088, 0.035, 6.32, ice, true)
        }
      }
      box(b, 0, 6.63, 0, 5.25, 0.95, 5.25, ink, false, tube)
      box(b, 0, 7.11, 0, 5.08, 0.12, 5.08, ice, true, tube)
      box(
        b,
        0,
        7.69,
        0,
        4.94,
        4.94,
        4.94,
        '#c6dbe2',
        false,
        new T.IcosahedronGeometry(0.5, 1),
      )
    }
    if (i === 2) {
      // An industrial gantry above an illuminated assembly line.
      entrance(2, 6.42, amber)
      box(b, 0, 4.19, 5.47, 14.37, 0.23, 0.82, '#f69b22')
      panel(fascia(i), 0, 5.14, 5.31, 13.6, 1.53)
      for (const s of both) {
        box(b, s * 6.69, 2.3, 5.57, 0.71, 4.48, 0.62, '#e89722')
        for (let j = 0; j < 6; j++)
          box(
            b,
            s * 6.69,
            0.56 + j * 0.54,
            5.9,
            0.77,
            0.25,
            0.04,
            ink,
          ).rotation.z = s * 0.42
        box(b, s * 4.13, 6.94, 0, 3.19, 0.76, 8.75, zinc)
        for (const z of [-2.65, 0, 2.65]) {
          box(b, s * 4.13, 7.39, z, 2.36, 0.26, 2.36, ink, false, tube)
          for (let j = -2; j <= 2; j++)
            box(b, s * 4.13 + j * 0.36, 7.54, z, 0.12, 0.06, 1.95, zinc)
        }
      }
      for (let j = -6; j < 6; j++)
        rod(b, [j, 5.97, 5.48], [j + 1, 6.51, 5.48], 0.09, amber)
      box(b, 0, 6.61, 0, 14.51, 0.34, 11.62, zinc)
      box(b, 0, 6.45, 5.86, 14.35, 0.14, 0.08, amber, true)
      for (let k = -3; k <= 3; k++)
        box(b, k * 0.5, 6.85, 0, 0.32, 0.16, 10.94, '#bac6c6')
    }

    if (i === 4) {
      // A stepped archive frames a freestanding cup in a tall display niche.
      const gilt = '#edb967'
      volume(0, 0, -0.3, 14, 4.36, 10.86, ink)
      panel(fascia(i), 0, 3.47, 5.23, 13.73, 1.57)
      panel(cladding(i), 0, 1.35, 5.2, 13.78, 2.68)
      box(b, 0, 4.45, 0, 14.5, 0.25, 11.58, gilt)
      for (let k = 0; k < 3; k++) {
        const w = 10.75 - 2 * k
        volume(0, 4.55 + k * 4, -0.69, w, 3.86, w * 0.8, '#17222e')
        box(
          b,
          0,
          8.47 + k * 4,
          -0.69,
          w + 0.12,
          0.16,
          w * 0.8 + 0.12,
          gilt,
          true,
        )
        for (const s of both) {
          box(b, s * (w / 2 - 0.34), 6.48 + k * 4, 2.97, 0.56, 3.91, 2.3, ink)
          box(
            b,
            s * (w / 2 - 0.34),
            6.48 + k * 4,
            4.15,
            0.12,
            3.91,
            0.1,
            gilt,
            true,
          )
        }
      }
      box(b, 0, 16.89, -0.68, 5.98, 0.7, 4.76, ink)
      box(b, 0, 17.29, -0.68, 5.34, 0.12, 4.52, warm, true)
      box(b, 0, 9.83, 3.83, 6.24, 10.5, 0.43, '#0b1624')
      box(b, 0, 6, 4.95, 4.52, 2.89, 1.8, ink)
      box(b, 0, 7.53, 5, 3.84, 0.29, 1.74, gilt)
      for (const x of [-0.68, 0, 0.68])
        box(b, x, 6.19, 5.88, 0.26, 0.93, 0.045, gilt, true).rotation.z = -0.34
      box(b, 0, 8.15, 5, 1.09, 1.2, 0.69, gilt, false, tube)
      box(
        b,
        0,
        10.01,
        5,
        4,
        2.91,
        1.63,
        gilt,
        false,
        new T.CylinderGeometry(0.5, 0.14, 1, 20),
      )
      box(b, 0, 11.58, 5, 4.22, 0.22, 1.71, warm, true, tube)
      for (const s of both) {
        const handle = new T.TorusGeometry(0.77, 0.112, 6, 18)
        box(b, s * 1.82, 10.45, 4.88, 1, 1.18, 1, gilt, false, handle)
        rod(
          b,
          [s * 2.64, 12.61, 4.49],
          [s * 0.02, 14.16, 4.49],
          0.16,
          warm,
          true,
        )
      }
    }
    if (i === 3) {
      // Clear-span flight hangar. Both portals stay open for through-flight.
      box(b, 0, 8.39, 0, 27, 0.9, 11.4, ink)
      for (const s of both) {
        box(b, 13 * s, 4, 0, 1, 8, 11, zinc)
        panel(cladding(2), 13.52 * s, 4, 0, 10.92, 7.75, (s * pi) / 2)
        for (const j of both) {
          box(b, s * 13, 4, 5.56 * j, 1.03, 8, 0.22, amber)
          for (let k = 0; k < 8; k++)
            box(
              b,
              s * 13,
              k + 0.5,
              j * 5.69,
              1.07,
              0.43,
              0.04,
              ink,
            ).rotation.z = s * 0.33
          box(b, s * 12.55, 4.08, 5.72 * j, 0.08, 7.57, 0.09, warm, true)
        }
        for (let z = -5; z <= 5; z += 2) {
          box(b, s * 8, 7.84, z, 7, 0.13, 0.17, warm, true)
          rod(b, [s * 13.43, 8.89, z], [0, 11.47, z], 0.18, zinc)
        }
        box(b, 6.72 * s, 10.34, 0, 13.8, 0.27, 11.45, chalk).rotation.z =
          -s * 0.19
        for (let k = 0; k < 6; k++) {
          const x = 1.25 + 2.1 * k
          box(b, x * s, 11.82 - x * 0.193, 0, 0.11, 0.14, 11.45, zinc)
        }
        panel(fascia(i), 0, 9.24, 5.8 * s, 13.22, 1.5, s === 1 ? 0 : pi)
        panel(cladding(2), 12.49 * s, 4, 0, 10.91, 7.77, (-s * pi) / 2)
        for (let k = 0; k < 5; k++) {
          const z = 4.36 - k * 2.18
          box(b, 12.44 * s, 3.98, z, 0.1, 7.85, 0.13, ink)
          box(b, 12.38 * s, 5.34, z, 0.045, 3.55, 0.08, warm, true)
        }
        for (let k = 0; k < 9; k++) {
          const x = -12 + k * 3
          const h = 2.92 - Math.abs(x) * 0.19
          rod(
            b,
            [x - 1.48, 8.68, 5.45 * s],
            [x, 8.68 + h, 5.45 * s],
            0.14,
            amber,
          )
          rod(
            b,
            [x + 1.48, 8.68, 5.45 * s],
            [x, 8.68 + h, 5.45 * s],
            0.14,
            amber,
          )
        }
      }
    }
    if (i === 6) {
      // Equipment shelter and paired microwave dishes on the live relay mast.
      volume(0, 0, 0.15, 9.24, 4.35, 9.28, ink)
      panel(cladding(1), 0, 1.56, 4.81, 9.24, 3.12)
      panel(fascia(i), 0, 3.78, 5.34, 10.12, 1.23)
      for (const s of both) {
        const y = s < 0 ? 12.5 : 18
        const dish = new T.Group()
        dish.position.set(s * 3.78, y, 1.62)
        dish.rotation.order = 'YXZ'
        dish.rotation.set(-0.45, s * 0.66, 0)
        b.add(dish)
        rod(b, [s * 1.56, y - 2, 0], [s * 3.78, y, 1.62], 0.37, zinc)
        box(
          dish,
          0,
          0,
          0,
          4.37,
          0.79,
          4.37,
          chalk,
          false,
          new T.CylinderGeometry(0.5, 0.12, 1, 20),
        ).rotation.x = pi / 2
        box(
          dish,
          0,
          0,
          0.42,
          4.12,
          0.09,
          4.12,
          '#8ba2af',
          false,
          tube,
        ).rotation.x = pi / 2
        for (let k = 0; k < 3; k++) {
          const a = (k * 2 * pi) / 3
          rod(
            dish,
            [Math.sin(a) * 1.98, Math.cos(a) * 1.98, 0.4],
            [0, 0, 1.88],
            0.086,
            ink,
          )
        }
        box(dish, 0, 0, 1.94, 0.42, 0.42, 0.64, amber)
        for (const x of [-1, 1])
          box(b, s * 1.18, 26.3, x * 1.44, 0.51, 3.5, 0.53, chalk)
      }
    }
    batch(b)
    b.traverse((o) => {
      if (o instanceof T.Mesh) o.userData.facilityMesh = true
    })
  }
}
