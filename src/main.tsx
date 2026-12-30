import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createRoot } from 'react-dom/client'
import {
  AudioLines,
  VolumeX,
  Expand,
  Shrink,
  Settings2,
  Gamepad2,
  Map,
  MapPin,
  Play,
  Clapperboard,
  Pause,
  Layers3,
  Drone,
  Flag,
  X,
  RotateCcw,
  Keyboard,
  House,
  Crosshair,
  Camera,
  Compass,
  Navigation,
  Signal,
  Check,
} from 'lucide-react'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource-variable/space-grotesk/index.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import {
  defaults,
  identity,
  places,
  sections,
  levels,
  clock,
  type Settings,
  type RecordsData,
  type Level,
} from './content'
import { Simulation, angle, distance, facing, type Mode } from './sim'
import { engine, clickFx, sound } from './audio'
import { Portfolio, Console, IslandMap } from './Exhibits'
import './style.css'
class LoadGuard extends Component<
  { children: ReactNode; fail: () => void },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.fail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
const World = lazy(() => import('./World'))
type Page =
  | 'map'
  | 'controls'
  | 'settings'
  | 'race'
  | 'pause'
  | 'lab'
  | 'error'
  | 'reset'
  | ''
type Action = (
  mode: Mode,
  level?: Level,
  index?: number,
  instant?: boolean,
) => void
import { read, save, updateRecord } from './records'
const empty: RecordsData = { visited: [], best: {} }
function hash() {
  return sections.find((p) => p.id === location.hash.slice(1))?.id || ''
}
function Panel({
  children,
  close,
  name,
  wide = false,
}: {
  children: ReactNode
  close?: () => void
  name: string
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={name}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close?.()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close?.()
      }}
    >
      <div className="surface">
        {close && (
          <button aria-label="Close" className="close icon" onClick={close}>
            <X />
          </button>
        )}
        {children}
      </div>
    </dialog>
  )
}
function Sticks({ g }: { g: Simulation }) {
  function stick(offset: number) {
    const label =
      offset === 0
        ? 'Altitude and yaw'
        : g.driving
          ? 'Drive and steer'
          : 'Forward and strafe'
    function move(e: React.PointerEvent<HTMLDivElement>) {
      const el = e.currentTarget
      if (!el.hasPointerCapture(e.pointerId)) return
      const rect = el.getBoundingClientRect(),
        r = rect.width * 0.33
      const x = (e.clientX - rect.left - rect.width / 2) / r,
        y = (e.clientY - rect.top - rect.height / 2) / r,
        mag = Math.max(1, Math.hypot(x, y))
      g.guided = false
      g.sticks[offset] = x / mag
      g.sticks[offset + 1] = -y / mag
    }
    return (
      <div
        role="group"
        aria-label={label}
        className={'stick s' + offset + (g.driving ? ' driveStick' : '')}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          move(e)
        }}
        onPointerMove={move}
        onLostPointerCapture={() => {
          g.sticks[offset] = g.sticks[offset + 1] = 0
        }}
      >
        <i
          style={{
            left: 50 + g.sticks[offset] * 33 + '%',
            top: 50 - g.sticks[offset + 1] * 33 + '%',
          }}
        />
        <span>{label}</span>
      </div>
    )
  }
  return (
    <div className="touch">
      {!g.driving && stick(0)}
      {stick(2)}
      {g.driving && (
        <button
          className="brake btn"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            g.guided = false
            g.keys.add('Space')
          }}
          onLostPointerCapture={() => g.keys.delete('Space')}
        >
          Brake
        </button>
      )}
    </div>
  )
}
function Hud({
  g,
  go,
  page,
  exhibit,
  retry,
}: {
  g: Simulation
  go: Action
  page: (p: Page) => void
  exhibit: (i: string) => void
  retry: () => void
}) {
  const b = g.goal,
    d = b ? Math.round(distance(b, g.p)) : null,
    dir = b ? angle(facing(g.p, b) - g.yaw) : 0
  const race = g.race,
    drive = g.driving,
    canAct =
      g.phase === 'drive' ? g.inZone(true) : g.phase === 'free' && g.near >= 0
  const transitioning = ['dock', 'restore'].includes(g.phase)
  const touring = g.tour && g.guided && g.phase !== 'restore'
  const chapter =
    drive && g.p.z < -57
      ? {
          id: 'security',
          name: 'Telemetry lab',
          line: 'Compare packet times to find a stale sensor.',
        }
      : drive || g.phase === 'dock'
        ? {
            id: 'robotics',
            name: 'Tracked rover',
            line: 'Two motors steer by changing track speed.',
          }
        : {
            id: 'fpv',
            name: 'FPV build',
            line: 'Blue props mark the front. Pink marks the rear.',
          }
  if (!g.ready)
    return (
      <div className="load">
        <div className="kicker">SENTINEL 07</div>
        <h2>Loading island</h2>
        <progress aria-label="Loading island scene" />
        <button className="btn" onClick={() => exhibit('about')}>
          View portfolio
        </button>
        <button onClick={retry}>Return to hangar</button>
      </div>
    )
  return (
    <div className="hud">
      <div className="hudbar">
        <button
          className="tele"
          title="Open vehicle exhibit"
          onClick={() => exhibit(drive ? 'robotics' : 'fpv')}
        >
          <img alt="" src="/mark.svg" />
          {drive ? 'TITAN-07' : 'FALCON-07'}
        </button>
        <div className="row">
          <button
            aria-label="Island map"
            className="icon"
            onClick={() => page('map')}
          >
            <Map />
          </button>
          <button
            className="icon"
            aria-label="Camera"
            onClick={() => {
              g.first = !g.first
              g.rev++
            }}
          >
            <Camera />
          </button>
          <button
            className="icon"
            aria-label="Recover"
            onClick={() => g.recover()}
          >
            <RotateCcw />
          </button>
          <button
            className="icon"
            aria-label="Pause"
            onClick={() => page('pause')}
          >
            <Pause />
          </button>
        </div>
      </div>
      <div className="objective">
        <div>
          <b>TONY</b>{' '}
          <span>
            {touring
              ? 'GUIDED TOUR'
              : race
                ? g.level + ' / ' + clock(g.elapsed)
                : g.mode === 'free'
                  ? 'FREE FLIGHT'
                  : drive
                    ? 'GROUND'
                    : 'FLIGHT'}
          </span>
        </div>
        <strong aria-live="polite">{touring ? chapter.line : g.hint}</strong>
        {race && g.times.length > 0 && (
          <small>
            Split {g.times.length} · {clock(g.times.at(-1)!)}
          </small>
        )}
      </div>
      {b && !transitioning && !touring && (
        <div className="bearing">
          <Navigation
            size={18}
            style={{ transform: 'rotate(' + (dir - Math.PI / 4) + 'rad)' }}
            fill="currentColor"
          />
          {d} m
        </div>
      )}
      {g.countdown > 0 && <div className="count">{Math.ceil(g.countdown)}</div>}
      {g.first && <Crosshair className="reticle" />}
      {!transitioning && (
        <>
          <Sticks g={g} />
          <div className="actionbar">
            {canAct ? (
              <button className="btn primary" onClick={() => g.action()}>
                {drive ? 'Activate relay' : 'Open exhibit'} <kbd>F</kbd>
              </button>
            ) : race ? (
              <button className="mini" onClick={() => go('race', g.level)}>
                <RotateCcw />
                Restart
              </button>
            ) : g.mode === 'free' && g.destination < 0 ? (
              <button className="mini" onClick={() => page('map')}>
                <Compass />
                Travel
              </button>
            ) : (
              <button
                className={'mini ' + (g.guided ? 'active' : '')}
                onClick={() => {
                  if (
                    !g.guided &&
                    g.mode === 'flight' &&
                    g.gate < 3 &&
                    g.goal &&
                    g.p.z < g.goal.z
                  )
                    g.recover()
                  g.guided = !g.guided
                  g.clear()
                }}
              >
                <Crosshair />
                {g.guided
                  ? 'Take control'
                  : drive
                    ? 'Guide drive'
                    : 'Guide flight'}
              </button>
            )}
          </div>
        </>
      )}
      <div className="instruments">
        <span>
          {g.speed.toFixed(1)} m/s{' '}
          {drive ? '' : ' · ' + g.p.y.toFixed(1) + ' m ALT'}
        </span>
        <button
          className={touring ? 'chapter' : ''}
          onClick={() => exhibit(touring ? chapter.id : 'about')}
        >
          {touring ? (
            <>
              {chapter.name} <Layers3 />
            </>
          ) : (
            'View portfolio'
          )}
        </button>
        <button onClick={() => page('controls')}>
          <Gamepad2 size={18} /> Controls
        </button>
      </div>
    </div>
  )
}
function App() {
  const [runId, setRunId] = useState(0)
  const [game, setGame] = useState<Simulation | null>(null),
    [page, setPage] = useState<Page>(''),
    [section, setSection] = useState<string>(hash()),
    [prefs, setPrefs] = useState<Settings>(() => ({
      ...read('settings', {
        ...defaults,
        motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      }),
      sound: false,
    })),
    [records, setRecords] = useState(() => read('records', empty)),
    [full, setFull] = useState(false)
  const [, redraw] = useState(0),
    [best, setBest] = useState(false)
  const back = useRef<Page>(''),
    last = useRef(''),
    menu = useRef<HTMLDivElement>(null)
  const g = game
  function settings(p: Partial<Settings>) {
    const next = { ...prefs, ...p }
    setPrefs(next)
    save('settings', next)
    if ('sound' in p) {
      sound(next.sound)
      clickFx()
    }
  }
  function visit(id: string) {
    if (!places.some((p) => p.id === id)) return
    setRecords((old) => {
      if (old.visited.includes(id)) return old
      const v = { ...old, visited: [...old.visited, id] }
      save('records', v)
      return v
    })
  }
  function exhibit(id: string) {
    back.current = ''
    if (id) visit(id)
    if (id !== hash()) {
      if (id && !section) history.pushState(null, '', '#' + id)
      else
        history.replaceState(
          null,
          '',
          id ? '#' + id : location.pathname + location.search,
        )
    }
    setSection(id)
    setPage('')
  }
  function nav(p: Page) {
    if (p === 'pause') back.current = ''
    setPage(p)
    if (p) clickFx()
  }
  function close() {
    if (section) {
      exhibit('')
      return
    }
    if (page === 'lab' && last.current) {
      const id = last.current
      last.current = ''
      exhibit(id)
      return
    }
    if (page === 'reset') {
      nav('settings')
      return
    }
    if (back.current && page !== 'pause') {
      const a = back.current
      back.current = ''
      nav(a)
    } else nav('')
  }
  function sub(p: Page) {
    back.current = page
    nav(p)
  }
  function home() {
    setGame(null)
    back.current = ''
    last.current = ''
    exhibit('')
    nav('')
    setBest(false)
  }
  const launch = (
    mode: Mode,
    level: Level = 'Rookie',
    index?: number,
    instant?: boolean,
    tour = false,
  ) => {
    home()
    setRunId((id) => id + 1)
    clickFx(true)
    const sim = new Simulation(mode, level)
    sim.tour = sim.guided = tour
    if (index !== undefined) sim.guideTo(index, instant)
    setGame(sim)
    return sim
  }
  const end =
    g && ['result', 'console', 'finish'].includes(g.phase) ? g.phase : ''
  const paused = !!(section || page || end)
  if (g) {
    g.paused = paused
    g.settings = prefs
    g.opening = exhibit
    g.effect = clickFx
  }
  useLayoutEffect(() => {
    g?.clear()
    if (paused) engine(false)
  }, [paused, g, page, section])
  useEffect(() => {
    if (section) visit(section)
    function route() {
      const id = hash()
      setSection(id)
      setPage('')
      if (id) visit(id)
    }
    function fs() {
      setFull(!!document.fullscreenElement)
    }
    window.addEventListener('hashchange', route)
    document.addEventListener('fullscreenchange', fs)
    return () => {
      window.removeEventListener('hashchange', route)
      document.removeEventListener('fullscreenchange', fs)
    }
  }, [])
  useEffect(() => {
    if (!g) return
    let raf = 0,
      prev = performance.now(),
      tick = 0,
      remain = 0,
      scored = false
    function loop(now: number) {
      if (!g) return
      if (!g.paused && g.ready) {
        remain += Math.min(0.4, (now - prev) / 1000)
        while (remain >= 1 / 60) {
          g.step(1 / 60)
          remain -= 1 / 60
        }
        if (now - tick > 62) {
          redraw((i) => i + 1)
          tick = now
          engine(
            !['finish', 'result', 'console'].includes(g.phase),
            g.speed,
            g.driving,
          )
        }
        if (g.phase === 'result' && !scored) {
          scored = true
          setRecords((old) => {
            const v = updateRecord(old, g.level, g.elapsed)
            save('records', v)
            return v
          })
          setBest(g.elapsed < (records.best[g.level] ?? Infinity))
        }
        if (g.phase === 'finish' && !scored) {
          scored = true
          visit('security')
        }
      }
      prev = now
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      engine(false)
      g.clear()
    }
  }, [g])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        paused ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      const code = e.code
      if (
        e.target instanceof HTMLButtonElement &&
        code === 'Space' &&
        e.target.matches(':focus-visible')
      )
        return
      if (
        [
          'Space',
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ShiftLeft',
          'ShiftRight',
          'KeyQ',
          'KeyE',
        ].includes(code) &&
        g
      ) {
        e.preventDefault()
        if (g.phase !== 'dock') g.guided = false
        g.keys.add(code)
        return
      }
      if (e.repeat) return
      if (code === 'KeyM') {
        nav('map')
        return
      }
      if (!g) return
      if (code === 'Escape') {
        e.preventDefault()
        nav('pause')
      }
      if (code === 'KeyC') {
        g.first = !g.first
        g.rev++
      }
      if (code === 'KeyF') g.action()
      if (code === 'KeyR') g.recover()
    }
    const up = (e: KeyboardEvent) => g?.keys.delete(e.code)
    const blur = () => {
      g?.clear()
      if (g && !paused && g.ready) nav('pause')
    }
    const clear = () => g?.clear()
    const visibility = () => {
      if (document.hidden) {
        blur()
        sound(false)
      } else if (prefs.sound) sound(true)
    }
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    window.addEventListener('orientationchange', clear)
    window.addEventListener('pointercancel', clear)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      window.removeEventListener('orientationchange', clear)
      window.removeEventListener('pointercancel', clear)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [paused, g, prefs.sound])
  const entry = section || page || end
  function startRace() {
    back.current = ''
    nav('race')
  }
  function portfolio() {
    exhibit('about')
  }
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setFull(!!document.fullscreenElement)
    }
  }
  return (
    <main className={prefs.motion ? 'reduce' : ''}>
      {!g ? (
        <div className="home" ref={menu}>
          <div className="art" />
          <div className="shade" />
          <header>
            <div className="identity">
              <img alt="" src="/mark.svg" />
              <div>
                <strong>{identity.name}</strong>
                <div>{identity.roles}</div>
              </div>
            </div>
            <nav>
              <button onClick={() => nav('controls')} aria-label="Controls">
                <Gamepad2 />
                <span>Controls</span>
              </button>
              <i />
              <button
                onClick={() => settings({ sound: !prefs.sound })}
                aria-label={prefs.sound ? 'Sound on' : 'Sound off'}
              >
                {prefs.sound ? <AudioLines /> : <VolumeX />}
                <span>Sound {prefs.sound ? 'on' : 'off'}</span>
              </button>
              <button onClick={() => nav('settings')} aria-label="Settings">
                <Settings2 />
              </button>
              {document.fullscreenEnabled && (
                <button
                  onClick={fullscreen}
                  aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
                >
                  {full ? <Shrink /> : <Expand />}
                </button>
              )}
            </nav>
          </header>
          <div className="hero">
            <div className="eyebrow">
              <div className="slashes">
                <i />
                <i />
                <i />
              </div>
              Lost signal
              <span />
            </div>
            <h1>
              SENTINEL <em>07</em>
            </h1>
            <p>
              Fly the drone. Drive the rover. <span>Restore the signal.</span>
            </p>
            <div className="actions">
              <button className="primary btn" onClick={() => launch('flight')}>
                <Play fill="currentColor" strokeWidth={1.5} />
                Start mission
              </button>
              <button className="btn" onClick={portfolio}>
                <Layers3 />
                View portfolio
              </button>
            </div>
            <div className="extras">
              <button
                onClick={() =>
                  launch('flight', undefined, undefined, false, true)
                }
              >
                <Clapperboard /> Guided tour
              </button>
              <i />
              <button onClick={() => launch('free')}>
                <Drone />
                Free flight
              </button>
              <i />
              <button onClick={startRace}>
                <Flag />
                Time trial
              </button>
            </div>
          </div>
          <button
            className="locator"
            aria-label="Inspect Falcon-07"
            onClick={() => exhibit('fpv')}
          >
            <i />
            <b />
            FALCON-07
          </button>
          <footer>
            <div className="loc">
              <MapPin />
              <span>Hangar 07</span>
              <i /> <span className="sub">Coastal research station</span>
            </div>
            <button onClick={() => nav('map')}>
              <Map /> Island map <kbd>M</kbd>
            </button>
          </footer>
        </div>
      ) : (
        <div className="play">
          <LoadGuard key={runId} fail={() => nav('error')}>
            <Suspense fallback={null}>
              <World
                key={prefs.quality}
                g={g}
                low={
                  prefs.quality === 'Low' ||
                  (prefs.quality === 'Auto' && innerWidth < 900)
                }
                onError={() => nav('error')}
              />
            </Suspense>
          </LoadGuard>
          <Hud g={g} go={launch} page={nav} exhibit={exhibit} retry={home} />
        </div>
      )}
      {entry && (
        <Panel
          key={entry}
          wide={
            !!section || page === 'map' || page === 'lab' || entry === 'console'
          }
          name={section ? 'Portfolio' : entry}
          close={entry === end || page === 'error' ? undefined : close}
        >
          {section && (
            <Portfolio
              id={section}
              select={exhibit}
              visit={
                g
                  ? undefined
                  : (index) => launch('free', undefined, index, true)
              }
              demo={
                g
                  ? undefined
                  : (mode) =>
                      launch(
                        mode,
                        undefined,
                        undefined,
                        false,
                        mode === 'flight',
                      )
              }
              lab={() => {
                last.current = section
                exhibit('')
                nav('lab')
              }}
            />
          )}
          {entry === 'controls' && (
            <>
              <div className="kicker">
                <Gamepad2 /> Pilot guide
              </div>
              <h2>Controls</h2>
              <p>
                Centre the drone in each ring to clear all four propellers.
                Hover above the rover at 4 m to dock, then drive through the
                tunnel to the relay.
              </p>
              <div className="keygrid">
                {[
                  ['Fly / Drive', 'W S'],
                  ['Strafe / Steer', 'A D'],
                  ['Rotate drone', 'Q E'],
                  ['Rise / Descend', 'Space Shift'],
                  ['Rover brake', 'Space'],
                  ['Interact / Camera', 'F C'],
                  ['Recover / Map', 'R M'],
                  ['Pause', 'Esc'],
                ].map(([a, b]) => (
                  <div key={a}>
                    {a}{' '}
                    <span>
                      {b.split(' ').map((k) => (
                        <kbd key={k}>{k}</kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
              <p>
                On touch screens, use the left stick for height and rotation,
                the right for movement. Tap Guide flight for assistance.
              </p>
              <button className="btn primary" onClick={close}>
                Got it
              </button>
            </>
          )}
          {entry === 'settings' && (
            <>
              <div className="kicker">
                <Settings2 /> System
              </div>
              <h2>Settings</h2>
              {(['sound', 'motion', 'assist', 'effects'] as const).map(
                (k, i) => (
                  <label key={k}>
                    {
                      [
                        'Sound effects',
                        'Reduced motion',
                        'Flight assist',
                        'Reflections and glow',
                      ][i]
                    }
                    <input
                      type="checkbox"
                      checked={prefs[k]}
                      onChange={(e) => settings({ [k]: e.target.checked })}
                    />
                  </label>
                ),
              )}
              <label>
                Turn speed · {prefs.sensitivity.toFixed(1)}×
                <input
                  type="range"
                  min=".5"
                  max="1.6"
                  step=".1"
                  value={prefs.sensitivity}
                  onChange={(e) => settings({ sensitivity: +e.target.value })}
                />
              </label>
              <label>
                Graphics
                <select
                  value={prefs.quality}
                  onChange={(e) =>
                    settings({ quality: e.target.value as Settings['quality'] })
                  }
                >
                  <option>Auto</option>
                  <option>Low</option>
                  <option>High</option>
                </select>
              </label>
              <p>
                Settings and race records stay on this device. Sound starts off
                when you reopen the site.
              </p>
              <button className="mini" onClick={() => nav('reset')}>
                <RotateCcw /> Reset saved data
              </button>
            </>
          )}
          {entry === 'reset' && (
            <>
              <h2>Reset data?</h2>
              <p>This clears local records, visited exhibits and settings.</p>
              <div className="row">
                <button className="btn" onClick={() => nav('settings')}>
                  Cancel
                </button>
                <button
                  className="btn primary"
                  onClick={() => {
                    setRecords(empty)
                    save('records', empty)
                    settings(defaults)
                    nav('settings')
                  }}
                >
                  Reset
                </button>
              </div>
            </>
          )}
          {entry === 'pause' && (
            <>
              <div className="kicker">SENTINEL 07</div>
              <h2>Paused</h2>
              <div className="stack">
                <button className="primary btn" onClick={close}>
                  <Play />
                  Resume
                </button>
                <button className="btn" onClick={portfolio}>
                  <Layers3 />
                  View portfolio
                </button>
                <button className="btn" onClick={() => sub('map')}>
                  <Map />
                  Island map
                </button>
                <button className="btn" onClick={() => sub('controls')}>
                  <Keyboard />
                  Controls
                </button>
                <button className="btn" onClick={() => sub('settings')}>
                  <Settings2 />
                  Settings
                </button>
                <button onClick={home}>
                  <House />
                  Return to hangar
                </button>
              </div>
            </>
          )}
          {entry === 'map' && (
            <IslandMap
              records={records}
              g={g}
              go={launch}
              aerial={() => launch('free').overlook()}
              select={exhibit}
              race={() => sub('race')}
              resume={close}
              lab={() => {
                last.current = ''
                nav('lab')
              }}
            />
          )}
          {entry === 'race' && (
            <>
              <div className="kicker">
                <Flag /> Six-gate circuit
              </div>
              <h2>Time trial</h2>
              <p>
                Fly through the gates in sequence. Follow the direction marker
                and beat your best time.
              </p>
              <div className="stack">
                {levels.map((l, i) => (
                  <button
                    className="btn choice"
                    key={l}
                    onClick={() => launch('race', l)}
                  >
                    <div>
                      {l}
                      <small>
                        {
                          [
                            'Wide gates · Full assist',
                            'Medium gates · Light assist',
                            'Tight gates · Unassisted',
                          ][i]
                        }
                      </small>
                    </div>
                    <span>
                      {records.best[l] ? clock(records.best[l]!) : 'No time'}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          {entry === 'result' && g && (
            <>
              <div className="kicker">
                <Flag />
                {g.level} · {best ? 'New best' : 'Circuit complete'}
              </div>
              <h2>{clock(g.elapsed)}</h2>
              <div className="keygrid">
                {g.times.map((t, i) => (
                  <div key={t}>
                    Gate {i + 1}
                    <kbd>{clock(t)}</kbd>
                  </div>
                ))}
              </div>
              <div className="stack">
                <button
                  className="btn primary"
                  onClick={() => launch('race', g.level)}
                >
                  Race again
                </button>
                <button className="btn" onClick={startRace}>
                  Change difficulty
                </button>
                <button onClick={home}>Return to hangar</button>
              </div>
            </>
          )}
          {(entry === 'lab' || entry === 'console') && (
            <Console
              standalone={entry === 'lab'}
              quit={home}
              done={() => {
                if (entry === 'lab') close()
                else {
                  g?.change('restore')
                  clickFx(true)
                  redraw((i) => i + 1)
                }
              }}
            />
          )}
          {entry === 'finish' && (
            <>
              <div className="kicker">
                <Signal />
                Mission complete
              </div>
              <h2>Signal restored</h2>
              <p>
                FALCON-07 docked. TITAN-07 powered the relay. AEGIS is receiving
                fresh telemetry.
              </p>
              <div className="stack">
                <button className="btn primary" onClick={portfolio}>
                  See Arpit’s work
                </button>
                <button className="btn" onClick={() => launch('free')}>
                  <Drone />
                  Free flight
                </button>
                <button className="btn" onClick={startRace}>
                  <Flag />
                  Start race
                </button>
                <button onClick={home}>Return to hangar</button>
              </div>
            </>
          )}
          {entry === 'error' && (
            <>
              <h2>Scene unavailable</h2>
              <p>
                The 3D scene couldn’t start on this device. Try again or explore
                the lightweight portfolio.
              </p>
              <div className="stack">
                <button
                  className="btn primary"
                  onClick={() => {
                    home()
                    exhibit('about')
                  }}
                >
                  View portfolio
                </button>
                <button className="btn" onClick={() => location.reload()}>
                  Reload and retry
                </button>
                <button onClick={home}>Return to hangar</button>
              </div>
            </>
          )}
        </Panel>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
