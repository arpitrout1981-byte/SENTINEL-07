// Fixed-clock render check for the software path. No browser or GPU required.
import { build as bundle } from 'esbuild'
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const output = await bundle({
  stdin: {
    contents: `
 export {places} from './src/content'
 export {Simulation,structures} from './src/sim'
 export {build} from './src/Island'
 export {paint} from './src/software'
 export {PerspectiveCamera,Matrix4,Vector3} from 'three'
 export {createDetector} from './src/collision'
 `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
})
const tmp = './.capture-' + process.pid + '.mjs'
await writeFile(tmp, output.outputFiles[0].contents)
const api = await import(new URL('../' + tmp, import.meta.url)).finally(() =>
  unlink(tmp),
)
const { Simulation, build, paint, PerspectiveCamera, createDetector } = api
GlobalFonts.registerFromPath(
  './node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2',
  'Space Grotesk Variable',
)
globalThis.document = { createElement: () => createCanvas(1, 1) }
const g = new Simulation('flight')
g.guided = g.tour = true
g.detect = await createDetector()
const interiors = await loadImage('./public/interiors.webp')
const scene = build(g, true, interiors)
// Check real vertices and edge midpoints against the shared Rapier boxes.
function verifyBuildings(root) {
  root.updateMatrixWorld()
  const { Vector3, Matrix4, structures } = api
  for (const b of root.children.filter((o) => o.userData.facility)) {
    const misses = []
    let count = 0
    const check = ({ x, y, z }) => {
      if (
        !structures.some(
          ([cx, y0, cz, w, h, d]) =>
            Math.abs(x - cx) < w / 2 + 0.001 &&
            Math.abs(z - cz) < d / 2 + 0.001 &&
            y >= y0 - 0.001 &&
            y <= y0 + h + 0.001,
        )
      ) {
        count++
        if (misses.length < 3)
          misses.push(
            [x - b.position.x, y, z - b.position.z].map((n) => n.toFixed(2)),
          )
      }
    }
    b.traverse((m) => {
      if (!m.isMesh) return
      const geo = m.geometry,
        positions = geo.attributes.position
      const mat = new Matrix4(),
        prev = new Vector3(),
        p = new Vector3(),
        mid = new Vector3()
      for (let i = 0; i < (m.isInstancedMesh ? m.count : 1); i++) {
        if (m.isInstancedMesh) {
          m.getMatrixAt(i, mat)
          mat.premultiply(m.matrixWorld)
        } else mat.copy(m.matrixWorld)
        for (let j = 0; j < (geo.index?.count ?? positions.count); j += 3) {
          for (let k = 0; k < 4; k++) {
            const idx = j + (k % 3)
            p.fromBufferAttribute(
              positions,
              geo.index?.getX(idx) ?? idx,
            ).applyMatrix4(mat)
            if (k !== 3) check(p)
            if (k) check(mid.addVectors(p, prev).multiplyScalar(0.5))
            prev.copy(p)
          }
        }
      }
    })
    if (count) {
      console.error(b.name, count, misses)
      process.exitCode = 1
    }
  }
}
if (process.argv.includes('--buildings') || process.argv.includes('--gallery'))
  verifyBuildings(scene.root)
scene.root.userData.backdrop = await loadImage('./public/coast.webp')
const portrait = process.argv.includes('--portrait')
const hiRes = process.argv.includes('--gallery')
const w = portrait ? 450 : hiRes ? 1920 : 960,
  h = portrait ? 900 : hiRes ? 1080 : 540
const canvas = createCanvas(w, h),
  ctx = canvas.getContext('2d')
const cam = new PerspectiveCamera(60, w / h, 0.08, 650)
const dir = 'captures/' + (portrait ? 'portrait' : 'landscape')
await mkdir(dir, { recursive: true })
const encoder = process.argv.includes('--video')
  ? spawn(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s',
        w + 'x' + h,
        '-r',
        '30',
        '-i',
        'pipe:0',
        '-c:v',
        'libx264',
        '-crf',
        '17',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        dir + '/tour.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
  : null
const done = encoder && once(encoder, 'close')
const trace = ['time_s,phase,gate,altitude_m,speed_m_s']
const frames = [0, 2.1, 5, 8, 11.5, 13, 14, 15, 17, 19.5, 21, 23].map((t) =>
  Math.round(t * 60),
)
for (let step = 0; step <= 60 * 40; step++) {
  if (step) g.step(1 / 60)
  scene.update(cam, 1 / 60)
  const still = frames.includes(step) || g.phase === 'console'
  if (still || (encoder && step % 2 === 0)) {
    paint(ctx, cam, scene.root, g)
    if (still)
      await writeFile(
        dir + '/' + step + '.jpg',
        canvas.toBuffer('image/jpeg', 91),
      )
    if (encoder && step % 2 === 0 && !encoder.stdin.write(canvas.data()))
      await once(encoder.stdin, 'drain')
  }
  if (step % 6 === 0)
    trace.push(
      [
        g.time.toFixed(2),
        g.phase,
        g.gate,
        g.p.y.toFixed(2),
        g.speed.toFixed(2),
      ].join(','),
    )
  if (g.phase === 'console') break
}
if (encoder) {
  encoder.stdin.end()
  if ((await done)[0] !== 0) throw Error('FFmpeg failed')
}
await writeFile(dir + '/flight.csv', trace.join('\n') + '\n')
scene.dispose()
g.detect.dispose()
if (g.phase !== 'console') throw Error('Guided run missed relay')
console.log(
  'Captured ' +
    g.gate +
    ' gates, dock and rover in ' +
    g.time.toFixed(2) +
    ' seconds under ' +
    dir,
)

const buildings = hiRes || process.argv.includes('--buildings')
if (process.argv.includes('--aerial') || buildings) {
  const flight = new Simulation('free')
  const island = build(flight, true, interiors)
  island.root.userData.backdrop = scene.root.userData.backdrop
  const views = [
    [0, 36, 80, 0],
    [55, 36, 72, -0.67],
    [-63, 36, 45, -1.57],
    [26, 36, -100, Math.PI],
    [0, 36, 0, 0],
    [0, 4, 59, 0],
    [11, 36, -101, 0],
    [-53, 15, 6, -0.98],
  ]
  for (const [i, [x, y, z, yaw]] of views.entries()) {
    flight.p = { x, y, z }
    flight.yaw = yaw
    flight.rev++
    island.update(cam, 1 / 60)
    paint(ctx, cam, island.root, flight)
    await writeFile(
      dir + '/base-' + i + '.jpg',
      canvas.toBuffer('image/jpeg', 93),
    )
  }
  if (buildings)
    for (const [i, place] of api.places.entries()) {
      flight.guideTo(i, true)
      flight.step(1 / 60)
      island.update(cam, 1 / 60)
      paint(ctx, cam, island.root, flight)
      await writeFile(
        dir + '/' + place.id + '.jpg',
        canvas.toBuffer('image/jpeg', 96),
      )
    }
  island.dispose()
}
