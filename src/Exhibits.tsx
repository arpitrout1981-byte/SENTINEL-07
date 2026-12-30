import { useState, type FormEvent } from 'react'
import {
  Check,
  ChevronRight,
  ChevronLeft,
  Code2,
  Github,
  Clapperboard,
  ArrowUpRight,
  Copy,
  Cpu,
  Drone,
  GraduationCap,
  Layers,
  RadioTower,
  ShieldCheck,
  Terminal,
  Trophy,
  Wrench,
  Compass,
  Palette,
  Send,
  RotateCcw,
} from 'lucide-react'
import {
  feeds,
  sections,
  gallery,
  identity,
  mix,
  parts,
  places,
  stale,
  type RecordsData,
  type Level,
} from './content'
import { type Simulation, type Mode } from './sim'
const icons = [
  GraduationCap,
  Code2,
  ShieldCheck,
  Wrench,
  Drone,
  Trophy,
  Palette,
  RadioTower,
]
function RadioLab() {
  const [drive, D] = useState(38),
    [steer, S] = useState(42)
  const speeds = mix(drive, steer)
  return (
    <div className="widget">
      <div className="kicker">
        <Cpu />
        Differential mixer
      </div>
      <div className="bot">
        {speeds.map((v, i) => (
          <div key={i}>
            <div
              className="belt"
              style={{
                animationDuration: Math.abs(6 / (v || 1)) + 's',
                animationDirection: v > 0 ? 'normal' : 'reverse',
                animationPlayState: v ? 'running' : 'paused',
              }}
            ></div>
            <small>
              {i ? 'Right' : 'Left'} {v}%
            </small>
          </div>
        ))}
        <div className="chassis">
          <div>TITAN</div>
          <b>07</b>
        </div>
      </div>
      <label>
        Drive {drive}%
        <input
          aria-label="Drive"
          type="range"
          min="-100"
          max="100"
          value={drive}
          onChange={(e) => D(+e.target.value)}
        />
      </label>
      <label>
        Steering {steer}%
        <input
          aria-label="Steering"
          type="range"
          min="-100"
          max="100"
          value={steer}
          onChange={(e) => S(+e.target.value)}
        />
      </label>
      <button
        onClick={() => {
          D(0)
          S(0)
        }}
      >
        <RotateCcw />
        Centre sticks
      </button>
      <div className="presets">
        {(
          [
            ['Straight', 65, 0],
            ['Pivot', 0, 70],
            ['Arc', 60, 30],
          ] as const
        ).map(([title, d, s]) => (
          <button
            key={title}
            aria-pressed={d === drive && s === steer}
            onClick={() => {
              D(d)
              S(s)
            }}
          >
            {title}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {drive === 0 && steer === 0
          ? 'Both tracks stopped.'
          : speeds[0] * speeds[1] < 0
            ? 'The tracks oppose each other. The rover turns tightly.'
            : speeds[0] === speeds[1]
              ? 'Equal track speeds keep the rover straight.'
              : 'The faster track travels farther, curving the rover’s path.'}
      </p>
    </div>
  )
}
function TerminalLab() {
  const [logs, log] = useState<string[]>([
      'Type help to see available commands.',
    ]),
    [input, set] = useState('')
  const commands: Record<string, string> = {
    help: 'whoami  •  skills  •  projects  •  contact  •  clear',
    whoami: identity.name + ' · ' + identity.roles,
    skills: 'Python, Linux, networking and radio control',
    projects: 'Tracked rover / 5-inch FPV quad / AEGIS simulation',
    contact: identity.linkedin,
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    const key = input.toLowerCase().trim()
    if (!key) return
    set('')
    log(
      key === 'clear'
        ? []
        : [
            ...logs.slice(-4),
            '$ ' + key,
            Object.hasOwn(commands, key)
              ? commands[key]
              : 'Unknown command. Try help.',
          ],
    )
  }
  return (
    <form className="widget term" onSubmit={submit}>
      <div className="kicker">
        <Terminal />
        Sandbox terminal
      </div>
      <pre aria-live="polite">{logs.join('\n')}</pre>
      <div className="row">
        <b>$</b>
        <input
          value={input}
          maxLength={48}
          onChange={(e) => set(e.target.value)}
          placeholder="help"
          aria-label="Terminal command"
        />
        <button aria-label="Run command">
          <Send />
        </button>
      </div>
    </form>
  )
}
function Inspect() {
  const [index, pick] = useState(0),
    [open, explode] = useState(false)
  return (
    <div className="widget inspect">
      <div className="between">
        <div className="kicker">
          <Drone />
          Parts viewer
        </div>
        <button aria-pressed={open} onClick={() => explode(!open)}>
          <Layers />
          {open ? 'Assemble' : 'Explode'}
        </button>
      </div>
      {open ? (
        <svg
          className="parts"
          viewBox="0 0 350 255"
          role="img"
          aria-label="Exploded schematic of six groups of components"
        >
          <path
            stroke="#387581"
            strokeDasharray="3 4"
            d="M54 25v165M134 25v165M216 25v165M296 25v165M175 54v181"
          />
          {parts.map((p, i) => (
            <g
              key={i}
              fill={i === index ? '#51e7fa' : '#233848'}
              stroke={i === index ? 'white' : '#85aabb'}
              onClick={() => pick(i)}
              style={{ cursor: 'pointer' }}
            >
              {i < 2 ? (
                [54, 134, 216, 296].map((x) => (
                  <g
                    key={x}
                    transform={
                      'translate(' + x + ' ' + (i === 0 ? 27 : 65) + ')'
                    }
                  >
                    {i === 0 ? (
                      [0, 120, 240].map((r) => (
                        <ellipse
                          key={r}
                          fill={
                            index === 0
                              ? x < 175
                                ? '#68edff'
                                : '#fb70ad'
                              : '#344c61'
                          }
                          cx="23"
                          cy="0"
                          rx="27"
                          ry="6"
                          transform={'scale(.78 .51) rotate(' + r + ')'}
                        />
                      ))
                    ) : (
                      <>
                        <rect x="-15" y="-12" width="30" height="24" rx="6" />
                        <ellipse cy="-9" rx="15" ry="5" />
                        <ellipse cy="-10" rx="5" ry="2.5" fill="#081726" />
                        {[-9, -3, 3, 9].map((x) => (
                          <path
                            key={x}
                            stroke="#d78c41"
                            strokeWidth={2}
                            d={'M' + x + ' -1v8'}
                          />
                        ))}
                      </>
                    )}
                  </g>
                ))
              ) : i === 5 ? (
                <path d="M62 181l20-8 91 32 91-32 22 8-88 35 88 22-22 8-91-21-91 21-20-8 86-22Z" />
              ) : (
                <>
                  <path
                    transform={'translate(175 ' + (i * 39 + 11) + ')'}
                    d="M-52 0L0-14 52 0 52 6 0 20-52 6Z"
                  />
                  <g transform={'translate(175 ' + (i * 39 + 11) + ')'}>
                    <path d="M-19 0L0-6 19 0 0 6Z" fill="#0a1926" />
                    {[-1, 1].map((sign) => (
                      <g key={sign} transform={'scale(' + sign + ' 1)'}>
                        <circle cx="42" r="2.6" fill="#d69f52" />
                        <path
                          d="M14 -5l9 -2 9 3M14 5l9 2 9-3"
                          stroke="#dda74f"
                          fill="none"
                        />
                      </g>
                    ))}
                    <text
                      x="68"
                      y="4"
                      fill="#bfdceb"
                      stroke="none"
                      fontSize="12"
                      fontFamily="monospace"
                    >
                      {['FC', 'ESC', 'RX'][i - 2]}
                    </text>
                  </g>
                </>
              )}
            </g>
          ))}
        </svg>
      ) : (
        <div
          className="photo"
          role="img"
          aria-label="Illustration of a five-inch FPV quadcopter"
        />
      )}
      <div className="partslist">
        {parts.map((p, i) => (
          <button
            aria-pressed={i === index}
            className={i === index ? 'selected' : ''}
            key={i}
            onClick={() => pick(i)}
          >
            {p[0]}
          </button>
        ))}
      </div>
      <h4>{parts[index][1]}</h4>
      <p>{parts[index][2]}</p>
    </div>
  )
}
function FlightGallery() {
  const [shot, setShot] = useState(1)
  const [, file, caption] = gallery[shot]
  return (
    <div className="gallery">
      <div className="still">
        <img src={'/' + file + '.webp'} alt={caption} />
        <span>IN ENGINE / 0{shot + 1}</span>
      </div>
      <div className="strip" aria-label="Scene selection">
        {gallery.map(([name, img], i) => (
          <button
            key={img}
            aria-pressed={shot === i}
            onClick={() => setShot(i)}
          >
            <img alt="" src={'/' + img + '.webp'} />
            {name}
          </button>
        ))}
      </div>
      <p aria-live="polite">{caption}</p>
    </div>
  )
}
const tourOrder = [5, 2, 1, 0, 4, 3, 6]
function CampusGallery({ visit }: { visit?: (site: number) => void }) {
  const [current, show] = useState(0)
  const index = tourOrder[current],
    p = places[index]
  const caption = [
    'An office terrace shades the reception lobby.',
    'A faceted radar dome sits above the blue-lit operations room.',
    'A pair of assembly arms frame the workbench under the gantry.',
    'A clear span between the trusses leaves a path for the drone.',
    'A gold cup marks the competition archive on the west side of the runway.',
    'A print mural wraps the studio. Behind the glass are design benches and a photography set.',
    'Two dishes and a relay shelter sit below the signal mast.',
  ][index]
  const turn = (dir: number) =>
    show((current + tourOrder.length + dir) % tourOrder.length)
  return (
    <div className="gallery campus-gallery">
      <div className="still">
        <img src={'/campus-' + p.id + '.webp'} alt={caption} />
        <span>
          ISLAND TOUR · {current + 1} / {tourOrder.length}
        </span>
      </div>
      <div className="between">
        <button aria-label="Previous building" onClick={() => turn(-1)}>
          <ChevronLeft />
        </button>
        <strong aria-live="polite">{p.name}</strong>
        <button aria-label="Next building" onClick={() => turn(1)}>
          <ChevronRight />
        </button>
      </div>
      <p>{caption}</p>
      {visit && (
        <button className="btn campus-visit" onClick={() => visit(index)}>
          <Drone />
          Fly here
        </button>
      )}
    </div>
  )
}
export function Portfolio({
  id,
  select,
  lab,
  demo,
  visit,
}: {
  visit?: (index: number) => void
  demo?: (mode: 'flight' | 'drive') => void
  id: string
  select: (id: string) => void
  lab: () => void
}) {
  const [copied, copy] = useState(false)
  const index = sections.findIndex((p) => p.id === id),
    place = sections[index],
    Icon = icons[index]
  return (
    <div className="portfolio">
      <div className="kicker">
        <img src="/mark.svg" alt="" />
        Arpit Rout / Portfolio
      </div>
      <div className="tabs">
        {sections.map((p, i) => (
          <button
            key={i}
            aria-current={p.id === id ? 'page' : undefined}
            onClick={() => select(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="cols">
        <article>
          <div className="kicker">
            <Icon />
            {place.category}
          </div>
          <h2>{place.title}</h2>
          <p className="intro">{place.intro}</p>
          {place.info.map(([a, b]) => (
            <div className="fact" key={a}>
              <strong>{a}</strong>
              <p>{b}</p>
            </div>
          ))}
          {demo && ['sentinel', 'fpv', 'robotics'].includes(id) && (
            <button
              className="btn primary"
              onClick={() => demo(id === 'robotics' ? 'drive' : 'flight')}
            >
              {id === 'robotics' ? (
                <>
                  <Wrench />
                  Drive the rover
                </>
              ) : (
                <>
                  <Clapperboard />
                  Start guided tour
                </>
              )}
            </button>
          )}
          {id === 'security' && (
            <button className="btn primary" onClick={lab}>
              Try telemetry lab
            </button>
          )}
          {['about', 'contact'].includes(id) && (
            <a
              className="btn primary"
              href={identity.linkedin}
              target="_blank"
              rel="noreferrer"
            >
              Connect on LinkedIn
            </a>
          )}
          {['contact', 'sentinel', 'about'].includes(id) && (
            <a
              className="repo-link"
              href={identity.source}
              target="_blank"
              rel="noreferrer"
            >
              <Github /> View source <ArrowUpRight />
            </a>
          )}
        </article>
        <aside>
          {id === 'robotics' ? (
            <RadioLab />
          ) : id === 'security' ? (
            <TerminalLab />
          ) : id === 'fpv' ? (
            <Inspect />
          ) : id === 'about' ? (
            <div className="feature">
              <div className="bioart">
                <div>
                  <small>FEATURED PROJECT</small>
                  <span>
                    SENTINEL <em>07</em>
                  </span>
                </div>
              </div>
              <button onClick={() => select('sentinel')}>
                <Code2 /> Behind the mission <ChevronRight />
              </button>
              {demo && (
                <button onClick={() => demo('flight')}>
                  <Clapperboard /> Take the guided tour <ChevronRight />
                </button>
              )}
            </div>
          ) : id === 'sentinel' ? (
            <FlightGallery />
          ) : id === 'achievements' ? (
            <div className="poster medal">
              <Trophy />
              <strong>2ND</strong>KIIT FEST 9.0
            </div>
          ) : id === 'studio' ? (
            <CampusGallery visit={visit} />
          ) : (
            <div className="poster contact">
              <RadioTower />
              Bhubaneswar <small>Odisha, India · IST</small>
            </div>
          )}
        </aside>
      </div>
      <div className="between footnav">
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href)
              copy(true)
            } catch {
              window.prompt('Copy this link', location.href)
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? 'Link copied' : 'Copy link'}
        </button>
        <button
          aria-label={
            'Next exhibit, ' + sections[(index + 1) % sections.length].label
          }
          onClick={() => select(sections[(index + 1) % sections.length].id)}
        >
          {sections[(index + 1) % sections.length].label}
          <ChevronRight />
        </button>
      </div>
    </div>
  )
}
export function Console({
  standalone,
  done,
  quit,
}: {
  standalone: boolean
  done: () => void
  quit: () => void
}) {
  const [phase, step] = useState(0),
    [message, say] = useState(''),
    [hint, help] = useState(false)
  function choose(i: number) {
    if (phase === 0 && stale(i)) {
      step(1)
      say(
        'East has repeated the same packet for 30 seconds. Choose either working feed.',
      )
      help(false)
    } else if (phase === 1 && !stale(i)) {
      step(2)
      say(
        feeds[i].name + ' is supplying current samples. The backup is online.',
      )
    } else
      say(
        phase === 0
          ? 'This feed is updating. Look for a repeated sequence number.'
          : 'East is still stale. Select a different feed.',
      )
  }
  return (
    <div className="console">
      <div className="kicker">
        <ShieldCheck />
        AEGIS / Local simulation
      </div>
      <h2>
        {
          [
            'Which feed stopped updating?',
            'Select a fresh backup',
            'Telemetry restored',
          ][phase]
        }
      </h2>
      <p>
        Station time <b>19:42:12</b> · The tower sends one update per second.
      </p>
      <div className="feeds">
        {feeds.map((f, i) => (
          <button
            key={i}
            onClick={() => choose(i)}
            disabled={phase === 2 || (phase === 1 && i === 1)}
            className={phase > 0 && i === 1 ? 'fault' : ''}
          >
            <strong>
              {f.name} {phase > 0 && i === 1 ? '· Stale' : ''}
            </strong>
            {f.samples.map((s, j) => (
              <span key={j}>
                {s < 0 ? '19:41:42' : '19:42:' + s} <b>#{f.seq[j]}</b>
              </span>
            ))}
          </button>
        ))}
      </div>
      <p role="status">
        {message || 'Compare each timestamp and packet sequence number.'}
      </p>
      {phase === 2 ? (
        <>
          <p>
            Time tells you how old a reading is. A repeated sequence number
            tells you no new packet arrived. A faulty sensor or network
            interruption could explain it. Stale data alone cannot establish a
            cyberattack.
          </p>
          <button className="btn primary" onClick={done}>
            {standalone ? 'Finish demo' : 'Restore signal'}
          </button>
        </>
      ) : (
        <>
          <div className="between">
            <button onClick={() => help(!hint)}>
              {hint ? 'Hide hint' : 'Show hint'}
            </button>
            {!standalone && <button onClick={quit}>Exit mission</button>}
          </div>
          {hint && (
            <p>
              Fresh timestamps advance from 19:42:10 to 19:42:12. Look at the
              seconds and check whether the packet numbers also advance.
            </p>
          )}
        </>
      )}
    </div>
  )
}
type MapProps = {
  aerial: () => void
  records: RecordsData
  g: Simulation | null
  go: (mode: Mode, l?: Level, i?: number, instant?: boolean) => void
  select: (id: string) => void
  race: () => void
  resume: () => void
  lab: () => void
}
export function IslandMap({
  aerial,
  g,
  records,
  go,
  select,
  race,
  resume,
  lab,
}: MapProps) {
  const [index, set] = useState(g && g.near >= 0 ? g.near : 3)
  const place = places[index]
  return (
    <>
      <div className="kicker">
        <Compass /> Coastal research station
      </div>
      <h2>Island map</h2>
      <div className="cols mapcols">
        <div className="chart">
          <svg
            viewBox="0 0 400 360"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M151 22L227 12 270 38 291 70 343 96 366 192 350 221 367 238 318 305 230 303 212 342 165 340 140 318 103 319 71 293 31 253 56 214 31 167 52 95 101 44Z"
              fill="#173441"
              stroke="#45818a"
              strokeWidth="2"
            />
            <path
              d="M200 36V305M200 87H96V245H200M200 120H300V217H200M190 170h20M190 184h20"
              fill="none"
              stroke="#50a1b2"
              strokeWidth="3"
              strokeDasharray="5 4"
            />
          </svg>
          {places.map((p, i) => {
            const Icon = icons[i]
            return (
              <button
                style={{
                  left: 50 + p.x * 0.68 + '%',
                  top: 50 + p.z * 0.42 + '%',
                }}
                aria-pressed={index === i}
                onClick={() => set(i)}
                key={p.id}
                title={p.name}
              >
                <Icon />
                <span>{p.label}</span>
              </button>
            )
          })}
          {g && (
            <i
              title="You"
              style={{
                left: 50 + g.p.x * 0.68 + '%',
                top: 50 + g.p.z * 0.42 + '%',
              }}
            />
          )}
        </div>
        <div className="stack">
          <div className="kicker">{records.visited.length} / 7 visited</div>
          <h3>{place.name}</h3>
          <button className="btn primary" onClick={() => select(place.id)}>
            Open exhibit
          </button>
          <button
            className="btn"
            onClick={() => go('free', 'Rookie', index, true)}
          >
            Instant travel
          </button>
          <button
            className="btn"
            onClick={() => {
              if (g?.mode === 'free') {
                g.guideTo(index)
                resume()
              } else go('free', 'Rookie', index)
            }}
          >
            Guided flight
          </button>
          {g && <button onClick={resume}>Resume</button>}
        </div>
      </div>
      <div className="tabs modes">
        {(
          [
            ['Mission', () => go('flight')],
            ['Rover', () => go('drive')],
            ['AEGIS', lab],
            ['Free flight', () => go('free')],
            ['Aerial view', aerial],
            ['Time trial', race],
          ] as const
        ).map(([name, action]) => (
          <button key={name} onClick={action}>
            {name}
          </button>
        ))}
      </div>
    </>
  )
}
