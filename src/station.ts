// Metres, with Y measured up from the apron. The same plan feeds both
// renderers, the camera boom and Rapier. Never give scenery its own offset.
export type Bounds = [
  x: number,
  base: number,
  z: number,
  w: number,
  h: number,
  d: number,
]
export const fixtures: Bounds[] = []
export const decor: {
  box: Bounds
  colour: string
  lit: boolean
  shape: 'box' | 'cylinder' | 'cone'
  detail: boolean
}[] = []
function add(
  box: Bounds,
  colour: string,
  lit = false,
  shape: 'box' | 'cylinder' | 'cone' = 'box',
  detail = false,
) {
  decor.push({ box, colour, lit, shape, detail })
}
const ink = '#172936',
  paint = '#bdc7c4',
  rust = '#c96535',
  amber = '#ffbb5d',
  aqua = '#66edff',
  steel = '#536b79'
const both = [-1, 1]
export const helipads = [
  [33, 55],
  [-34, 5],
  [36, -66],
  [-33, -83],
]
export const yards = [
  [-38, 66],
  [37, -5],
  [-34, -36],
  [34, 77],
]
export const solar = [
  [-51, 32],
  [50, 1],
  [-51, -54],
  [49, -44],
]
// Staggered stacks of ISO containers with corner rails and locking bars.
for (const [i, [x, z]] of yards.entries()) {
  for (let j = 0; j < 3; j++) {
    const Z = z + j * 3.25 - 3.25,
      X = x + (j === 1 ? 3 : -1)
    const height = j === i % 3 ? 2 : 1
    fixtures.push([X, 0, Z, 10.35, height * 2.65, 2.97])
    for (let k = 0; k < height; k++) {
      const y = 2.65 * k
      add(
        [X, y, Z, 10, 2.6, 2.8],
        [rust, '#30637b', '#788c80', '#a49573'][(i + j + k) % 4],
      )
      add([X, y + 2.54, Z, 10.12, 0.11, 2.91], ink)
      for (const a of both) {
        add([X + a * 4.86, y, Z, 0.19, 2.6, 2.91], ink)
        for (const b of both)
          add(
            [X + 5.05 * a, y + 0.2, Z + b * 0.48, 0.08, 2.1, 0.09],
            paint,
            false,
            'box',
            true,
          )
        for (let l = -4; l <= 4; l += 2)
          add(
            [X + l, y + 0.1, Z + a * 1.42, 0.09, 2.38, 0.05],
            steel,
            false,
            'box',
            true,
          )
      }
    }
  }
}
// Hazard bands, access hatches and service risers on the tank farm.
for (const [x, z] of [
  [-49, -81],
  [51, 37],
  [31, -88],
  [-52, 58],
]) {
  for (const s of both) {
    const X = x + 3.4 * s,
      h = s === 1 ? 6.3 : 4.9
    fixtures.push([X, 0, z, 5.65, h + 0.63, 5.65])
    add([X, 0, z, 5.4, h, 5.4], paint, false, 'cylinder')
    add([X, h - 0.05, z, 5.6, 0.2, 5.6], ink, false, 'cylinder')
    add([X, h + 0.15, z, 1.6, 0.46, 1.6], steel, false, 'cylinder')
    add([X, h * 0.62, z, 5.46, 0.68, 5.46], rust, false, 'cylinder')
    add([X, 0.1, z, 5.55, 0.43, 5.55], ink, false, 'cylinder')
    add([X, h + 0.54, z, 0.45, 0.09, 0.45], amber, true, 'cylinder')
  }
}
// Photovoltaic panels in reserved service bays.
for (const [x, z] of solar)
  for (let j = -1; j <= 1; j++) {
    const Z = z + j * 4.5
    fixtures.push([x, 0, Z, 9.5, 1.41, 3.7])
    add([x, 1.15, Z, 9.4, 0.17, 3.6], steel)
    for (const s of both) {
      add([x + s * 3, 0, Z, 0.4, 1.18, 0.45], ink)
      add([x + s * 2.31, 1.31, Z, 4.49, 0.058, 3.35], '#164165')
    }
    for (let i = -3; i <= 3; i++)
      add(
        [x + i * 1.15, 1.37, Z, 0.053, 0.019, 3.36],
        steel,
        false,
        'box',
        true,
      )
  }
// Low, amber-capped approach pylons flank the flight path.
for (const s of both)
  for (const z of [50, 28, 6, -16, -39, -70]) {
    const x = 10.4 * s
    fixtures.push([x, 0, z, 1.2, 5.7, 1.2])
    add([x, 0, z, 1.15, 0.73, 1.15], ink)
    add([x, 0.73, z, 0.43, 4.58, 0.43], steel)
    add([x, 1, z, 0.48, 1, 0.48], rust)
    add([x, 4.21, z, 0.54, 0.98, 0.54], aqua, true)
    add([x, 5.2, z, 1.1, 0.32, 0.92], ink)
    add([x, 5.52, z, 0.96, 0.15, 0.75], amber, true)
  }
// Harbor edge with an inset curb, illuminated bollards and planted strips.
for (const side of both) {
  const x = side * 68.5
  fixtures.push([x, 0, -9, 1.4, 1.35, 191])
  add([x, 0, -9, 1.4, 0.72, 191], ink)
  for (let z = -100; z < 86; z += 8) {
    add([x, 0.7, z, 0.85, 0.57, 1.1], steel)
    add([x, 1.25, z, 0.79, 0.1, 1.05], amber, true)
  }
  const Z = side === 1 ? 86 : -104
  fixtures.push([0, 0, Z, 138, 1.3, 1.4])
  add([0, 0, Z, 138, 0.74, 1.4], ink)
  for (let x = -64; x <= 64; x += 8)
    add([x, 0.74, Z, 0.82, 0.36, 0.86], aqua, true)
  for (let i = 0; i < 18; i++) {
    const z = -94 + i * 10 + (i % 2) * 2
    const X = side * (62 + Math.sin(i * 21) * 1.5)
    const height = 4 + ((i * 13) % 5) * 0.84
    fixtures.push([X, 0, z, 4.5, height + 0.05, 4.5])
    add([X, 0, z, 0.52, height * 0.51, 0.52], '#483d38')
    add(
      [X, height * 0.18, z, 4.4, height * 0.61, 4.4],
      '#153e40',
      false,
      'cone',
    )
    add(
      [X, height * 0.46, z, 3.3, height * 0.54, 3.3],
      '#286060',
      false,
      'cone',
    )
  }
}
// Port gantries outside the flight box. Their piers reach into the ocean.
for (const side of both) {
  const x = side * 79,
    z = side === 1 ? -34 : 21
  add([x, -3, z, 22, 3, 12], steel)
  for (const s of both) {
    add([x + 6 * s, 0, z, 1.3, 16, 1.6], rust)
    add([x + 6 * s, 14.6, z, 1.52, 0.42, 1.78], amber, true)
    add([x, 0, z + s * 5.66, 21, 0.26, 0.26], amber, true)
  }
  add([x + side * 5, 16, z, 29, 1.36, 1.9], rust)
  add([x + side * 5, 17.36, z, 29, 0.18, 1.9], paint)
  add([x + side * 10, 14.33, z, 3.46, 1.72, 2.31], ink)
  add([x + side * 10, 14.75, z, 3.53, 0.63, 2.4], aqua, true)
  add([x + side * 17, 6, z, 0.14, 10, 0.14], ink)
  add([x + side * 17, 5.5, z, 1.65, 0.64, 0.71], amber, true)
}
// Navigation beacons across open water.
for (let i = 0; i < 32; i++) {
  const a = (i * Math.PI) / 16,
    x = 119 * Math.cos(a),
    z = 145 * Math.sin(a) - 9
  add([x, -3, z, 2.7, 1.04, 2.7], rust, false, 'cylinder')
  add([x, -2, z, 0.42, 2, 0.42], paint)
  add([x, 0, z, 0.89, 0.78, 0.89], i % 2 ? aqua : amber, true)
}
