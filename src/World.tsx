import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { places } from './content'
import { createDetector } from './collision'
import {
  course,
  path,
  landing,
  relay,
  pad,
  structures,
  type Simulation,
} from './sim'
const Island = lazy(() => import('./Island'))
const Software = lazy(() => import('./software'))
class Recover extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
// A lightweight radar view shares the full flight and collision model.
function Radar({ g }: { g: Simulation }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let id = 0
    const canvas = ref.current!,
      c = canvas.getContext('2d')!
    function draw() {
      id = requestAnimationFrame(draw)
      if (g.paused) return
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      const scale = Math.min(w / 110, h / 115)
      c.fillStyle = '#092133'
      c.fillRect(0, 0, w, h)
      c.save()
      c.translate(w / 2, h * 0.61)
      c.scale(scale, scale)
      c.rotate(-g.yaw)
      c.translate(-g.p.x, -g.p.z)
      c.fillStyle = '#193544'
      c.fillRect(-66, -102, 132, 186)
      c.strokeStyle = '#335161'
      c.lineWidth = 0.08
      for (let i = -100; i < 100; i += 5) {
        c.beginPath()
        c.moveTo(i, -104)
        c.lineTo(i, 90)
        c.moveTo(-70, i)
        c.lineTo(70, i)
        c.stroke()
      }
      c.fillStyle = '#3b515d'
      c.fillRect(-4, -84, 8, 150)
      for (const [x, y, z, width, , l] of structures) {
        c.fillStyle = y ? '#29455588' : '#06121a'
        c.fillRect(x - width / 2, z - l / 2, width, l)
      }
      function circle(x: number, z: number, r: number, col: string, name = '') {
        c.beginPath()
        c.lineWidth = 0.5
        c.strokeStyle = col
        c.arc(x, z, r, 0, 2 * Math.PI)
        c.stroke()
        if (name) {
          c.save()
          c.translate(x, z)
          c.rotate(g.yaw)
          c.scale(1 / scale, 1 / scale)
          c.textAlign = 'center'
          c.font = 'bold 13px monospace'
          c.fillStyle = '#fff'
          c.fillText(name, 0, -r * scale - 5)
          c.restore()
        }
      }
      places.forEach((p, i) => {
        if (g.mode === 'free') circle(pad(i).x, pad(i).z, 4, '#88b4bc', p.label)
      })
      if (!g.driving && g.mode !== 'free')
        (g.race ? course : path).forEach((p, i) => {
          if (i >= g.gate)
            circle(
              p.x,
              p.z,
              g.radius,
              i === g.gate ? '#6effff' : '#7491a2',
              'G' + (i + 1) + ' · ' + p.y + 'm',
            )
        })
      if (!g.race) circle(landing.x, landing.z, 3.3, '#ffb563', 'Rover')
      circle(relay.x, relay.z, 4, '#ffaa44', 'Relay')
      if (g.goal) circle(g.goal.x, g.goal.z, 4.7, '#fff')
      c.restore()
      c.save()
      c.translate(w / 2, h * 0.61)
      c.fillStyle = '#61f4ff'
      c.beginPath()
      c.moveTo(0, -12)
      c.lineTo(10, 9)
      c.lineTo(0, 5)
      c.lineTo(-10, 9)
      c.fill()
      c.restore()
      c.font = '12px monospace'
      c.fillStyle = '#cdedf6'
      c.fillText('2D • RADAR', 15, h * 0.33)
      g.ready = true
    }
    draw()
    return () => cancelAnimationFrame(id)
  }, [g])
  return <canvas ref={ref} aria-label="Top-down radar flight view" />
}
export default function World({
  g,
  low,
  onError,
}: {
  g: Simulation
  low: boolean
  onError: () => void
}) {
  const [radar, setRadar] = useState(false)
  const [ready, start] = useState(false),
    [flat, flatMode] = useState(() => {
      try {
        return !document.createElement('canvas').getContext('webgl2')
      } catch {
        return true
      }
    })
  useEffect(() => {
    let live = true
    createDetector()
      .then((d) => {
        if (!live) {
          d.dispose()
          return
        }
        g.detect = d
        start(true)
      })
      .catch(() => {
        if (live) onError()
      })
    return () => {
      live = false
      g.detect?.dispose()
      g.detect = undefined
    }
  }, [g])
  return (
    <div className="scene">
      {ready &&
        (flat ? (
          radar ? (
            <Radar g={g} />
          ) : (
            <Recover onFail={() => setRadar(true)}>
              <Suspense fallback={null}>
                <Software g={g} fail={() => setRadar(true)} />
              </Suspense>
            </Recover>
          )
        ) : (
          <Recover onFail={() => flatMode(true)}>
            <Suspense fallback={null}>
              <Island g={g} low={low} fail={() => flatMode(true)} />
            </Suspense>
          </Recover>
        ))}
    </div>
  )
}
