import { places } from './content'
import { fixtures, helipads, solar, yards } from './station'
import type { PerspectiveCamera } from 'three'

// A single ground atlas, in world coordinates, for both graphics paths.
export const width = 140,
  depth = 192,
  west = -70,
  north = -105
export function apron(scale: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width * scale
  canvas.height = depth * scale
  const c = canvas.getContext('2d')!
  c.scale(scale, scale)
  c.translate(-west, -north)
  let seed = 87
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const cream = '#d2d6c2',
    ink = '#1b2d38',
    yellow = '#e2a357',
    blue = '#70ced5'
  function rect(x: number, z: number, w: number, d: number, color: string) {
    c.fillStyle = color
    c.fillRect(x - w / 2, z - d / 2, w, d)
  }
  function outline(
    x: number,
    z: number,
    w: number,
    d: number,
    color: string,
    line = 0.14,
  ) {
    c.strokeStyle = color
    c.lineWidth = line
    c.strokeRect(x - w / 2, z - d / 2, w, d)
  }
  function label(
    x: number,
    z: number,
    size: number,
    text: string,
    color = cream,
  ) {
    c.fillStyle = color
    c.font = 'bold ' + size * scale + 'px monospace'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.save()
    c.translate(x, z)
    c.scale(1 / scale, 1 / scale)
    c.fillText(text, 0, 0)
    c.restore()
  }
  function disk(x: number, z: number, r: number, color: string, stroke = 0) {
    c.beginPath()
    c.arc(x, z, r, 0, Math.PI * 2)
    if (stroke) {
      c.strokeStyle = color
      c.lineWidth = stroke
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  rect(0, -9, width, depth, ink)
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 20; j++) {
      const x = -65 + 10 * i,
        z = -100 + 10 * j
      rect(
        x,
        z,
        9.92,
        9.92,
        ['#40515b', '#4d5e68', '#435662', '#475862'][Math.floor(random() * 4)],
      )
      for (const s of [-1, 1])
        for (const t of [-1, 1])
          rect(x + 4.62 * s, z + 4.62 * t, 0.14, 0.14, '#21313c')
    }
  // Perimeter service loop, inset safety paint, and two transport spines.
  for (const s of [-1, 1]) {
    rect(s * 62, -9, 10.5, 189, '#203c3a')
    rect(s * 19, -9, 8.5, 181, ink)
    rect(s * 53, -9, 6, 181, ink)
    const end = s === 1 ? 79 : -97
    rect(0, end, 109, 6, ink)
    for (let x = -51; x < 51; x += 5) rect(x, end, 2, 0.15, cream)
    for (const t of [-1, 1]) {
      rect(s * 19 + 3.9 * t, -9, 0.14, 181, '#97a6a7')
      rect(s * 53 + 2.8 * t, -9, 0.12, 181, yellow)
    }
    for (let z = -95; z < 80; z += 5) {
      rect(19 * s, z, 0.18, 2, cream)
      rect(53 * s, z, 0.16, 1.8, cream)
      rect(66.8 * s, z, 0.45, 2.7, yellow)
    }
    for (const z of [36, 0, -56]) {
      rect(11.6 * s, z, 7.2, 5.6, ink)
      for (let i = 0; i < 7; i++)
        rect(s * 14, z - 2.1 + i * 0.7, 1.55, 0.33, cream)
    }
    for (let z = -86; z <= 66; z += 19) {
      rect(s * 10.6, z, 3.6, 6, '#233641')
      for (let j = 0; j < 6; j++) {
        c.save()
        c.translate(10.6 * s, z - 2.35 + j * 0.91)
        c.rotate(-0.3)
        rect(0, 0, 2.58, 0.22, yellow)
        c.restore()
      }
    }
  }
  rect(0, -7, 16, 162, '#223343')
  for (const [i, p] of places.entries()) {
    if (i === 3 || i === 6) continue
    const s = Math.sign(p.x)
    rect(p.x, p.z + 2, 18, 18, '#344854')
    outline(p.x, p.z + 2, 18, 18, yellow, 0.22)
    rect(s * 27, p.z + 9, 13, 4, ink)
    disk(p.x, p.z + 9, 3.34, ink)
    disk(p.x, p.z + 9, 2.81, blue, 0.18)
    label(p.x, p.z + 9, 2.25, '0' + (i + 1))
  }
  for (const [x, z] of yards) {
    rect(x, z, 19, 12.6, ink)
    outline(x, z, 18.72, 12.3, yellow, 0.25)
    for (let i = 0; i < 15; i++)
      rect(x - 8 + i * 1.15, z + 5.49, 0.5, 0.82, yellow)
  }
  for (const [x, z] of solar) outline(x, z, 10.2, 14, '#a7bbc2', 0.19)
  for (const [i, [x, z]] of helipads.entries()) {
    rect(x, z, 17.6, 17.6, '#263e46')
    outline(x, z, 17.5, 17.5, '#152830', 0.32)
    disk(x, z, 7.4, ink)
    disk(x, z, 6.88, yellow, 0.26)
    disk(x, z, 5.97, cream, 0.24)
    rect(x, z, 4.5, 1, cream)
    for (const s of [-1, 1]) {
      rect(x + s * 2.25, z, 1.1, 6, cream)
      for (const t of [-1, 1]) {
        rect(x + 7.9 * s, z + 7 * t, 0.31, 2, blue)
        rect(x + 7 * s, z + 7.9 * t, 2, 0.31, blue)
      }
    }
    label(x, z + 4.4, 1.42, 'H-0' + (i + 1), yellow)
  }
  // Short contact shadows remain in the baked layer on low detail devices.
  for (const [x, y, z, w, h, d] of fixtures) {
    if (y > 0) continue
    rect(x - h * 0.14, z + h * 0.21, w + 0.29 * h, d + 0.46 * h, '#04101c63')
  }
  for (const [i, p] of places.entries()) {
    if (i !== 3) rect(p.x - 1.3, p.z + 1.6, 16.7, 13, '#06142272')
  }
  for (let i = 0; i < 30000; i++)
    rect(
      west + random() * width,
      north + random() * depth,
      0.04 + random() * 0.29,
      0.085,
      random() > 0.5 ? '#070b1454' : '#dbf8fa27',
    )
  return canvas
}

// One inverse-perspective sample per visible ground pixel. A horizontal
// scanline corresponds to a constant distance because the horizon stays level.
export function drawDeck(
  c: CanvasRenderingContext2D,
  cam: PerspectiveCamera,
  deck: HTMLCanvasElement,
  F: number,
) {
  const w = c.canvas.width,
    h = c.canvas.height,
    e = cam.matrixWorld.elements
  let cache = decks.get(deck)
  if (!cache) {
    const data = deck
      .getContext('2d')!
      .getImageData(0, 0, deck.width, deck.height)
    const plane = document.createElement('canvas')
    cache = {
      plane,
      atlas: new Uint32Array(data.data.buffer),
      frame: c.createImageData(w, h),
    }
    decks.set(deck, cache)
  }
  const { plane, atlas } = cache
  if (plane.width !== w || plane.height !== h) {
    plane.width = w
    plane.height = h
    cache.frame = c.createImageData(w, h)
  }
  const dst = new Uint32Array(cache.frame.data.buffer)
  dst.fill(0)
  const scale = deck.width / width
  for (let j = 0; j < h; j++) {
    const vy = (h * 0.5 - j - 0.5) / F,
      dy = e[9] - vy * e[5]
    if (dy <= 0) continue
    const t = (cam.position.y + 0.018) / dy
    if (t > 290) continue
    const dx = ((t * e[0]) / F) * scale,
      dz = ((t * e[2]) / F) * scale
    let u =
      (cam.position.x - west + t * (vy * e[4] - e[8])) * scale -
      (w * 0.5 - 0.5) * dx
    let v =
      (cam.position.z - north + t * (vy * e[6] - e[10])) * scale -
      (w * 0.5 - 0.5) * dz
    for (let i = 0; i < w; i++, u += dx, v += dz) {
      if (u >= 0 && v >= 0 && u < deck.width && v < deck.height)
        dst[j * w + i] = atlas[(v | 0) * deck.width + (u | 0)]
    }
  }
  plane.getContext('2d')!.putImageData(cache.frame, 0, 0)
  c.drawImage(plane, 0, 0)
}
const decks = new WeakMap<
  HTMLCanvasElement,
  { plane: HTMLCanvasElement; atlas: Uint32Array; frame: ImageData }
>()
