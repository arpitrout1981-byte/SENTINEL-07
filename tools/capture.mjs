// Fixed-clock render check for the software path. No browser or GPU required.
import { build as bundle } from 'esbuild'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const output = await bundle({
  stdin: {
    contents: `
 export {Simulation} from './src/sim'
 export {build} from './src/Island'
 export {paint} from './src/software'
 export {PerspectiveCamera} from 'three'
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
globalThis.document = { createElement: () => createCanvas(1, 1) }
const g = new Simulation('flight')
g.guided = g.tour = true
g.detect = await createDetector()
const scene = build(g, true)
scene.root.userData.backdrop = await loadImage('./public/coast.webp')
const portrait = process.argv.includes('--portrait')
const w = portrait ? 450 : 960,
  h = portrait ? 900 : 540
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

if (process.argv.includes('--aerial')) {
  const flight = new Simulation('free')
  const island = build(flight, true)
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
  island.dispose()
}
