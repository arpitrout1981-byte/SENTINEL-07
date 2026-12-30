export const identity = {
  name: 'Arpit Rout',
  source: 'https://github.com/arpitrout1981-byte/SENTINEL-07',
  roles: 'Cybersecurity student · Robotics builder · FPV pilot',
  linkedin: 'https://www.linkedin.com/in/arpit-rout-208480382',
}
export const places = [
  {
    id: 'about',
    name: 'Headquarters',
    label: 'About me',
    title: 'Arpit Rout',
    category: 'About & education',
    x: -34,
    z: 38,
    intro:
      'I study cybersecurity, build tracked robots and fly FPV drones in Bhubaneswar, Odisha. I like working where code meets hardware.',
    info: [
      [
        'Education',
        'B.Tech in Computer Science and Engineering, with a focus on Cyber Security.',
      ],
      ['University', 'ITER, Siksha ‘O’ Anusandhan, Bhubaneswar, India.'],
      [
        'My next step',
        'I’m looking for a cybersecurity internship where I can learn from a team and put my skills to work.',
      ],
    ],
  },
  {
    id: 'security',
    name: 'AEGIS operations',
    label: 'Cybersecurity',
    title: 'Cyber defence',
    category: 'Skills & interactive demo',
    x: 34,
    z: -38,
    intro:
      'I’m learning how to tell a real change in a system from a fault in the data we see. I use Python, Linux and networking fundamentals to work through those questions.',
    info: [
      [
        'Telemetry lab',
        'In this fictional exercise, one sensor repeats an old reading. Check its timestamp and sequence number, then choose a working backup.',
      ],
      [
        'Local terminal',
        'Try a command in the terminal to explore my work. All responses are simulated in this browser.',
      ],
    ],
  },
  {
    id: 'robotics',
    name: 'Robotics workshop',
    label: 'Robotics',
    title: 'Tracked rover',
    category: 'Robotics & radio control',
    x: 35,
    z: 18,
    intro:
      'My tracked robot takes two stick inputs and turns them into independent commands for the left and right motors.',
    info: [
      [
        'The challenge',
        'I wanted forward and reverse on the right stick, with steering on the left. Diagonal inputs made the controls hard to predict.',
      ],
      [
        'My approach',
        'I worked on differential mixing for a RadioMaster Boxer with two motors and two 20 A controllers. One track adds steering and the other subtracts it.',
      ],
      [
        'Try it',
        'Set drive to zero and move steering. The tracks spin in opposite directions, turning the robot in place.',
      ],
    ],
  },
  {
    id: 'fpv',
    name: 'Hangar 07',
    label: 'FPV drones',
    title: '5-inch FPV quad',
    category: 'Hardware & flight',
    x: 0,
    z: 68,
    intro:
      'I built my quad around a SpeedyBee Master 5 frame. The ice-blue front props and pink rear props give me a quick visual check of its orientation.',
    info: [
      [
        'Build choices',
        'The build pairs 1750KV motors with a 6S setup and an ELRS control link.',
      ],
      [
        'What I learned',
        'Troubleshooting a slow motor taught me to check the motor, ESC and flight controller separately.',
      ],
    ],
  },
  {
    id: 'achievements',
    name: 'Achievement tower',
    label: 'Achievements',
    title: 'KIIT Fest 9.0',
    category: 'Competition results',
    x: -40,
    z: -15,
    intro:
      'My team took second place in the robot race at KIIT Fest 9.0 in Bhubaneswar.',
    info: [
      ['Event', 'Trial BlazeX · Robot race'],
      ['When', '6–7 March 2026'],
      ['Result', 'Second place · Team event'],
    ],
  },
  {
    id: 'studio',
    name: 'Creative studio',
    label: 'Clubs & design',
    title: 'Beyond the lab',
    category: 'Design & communities',
    x: -36,
    z: -60,
    intro:
      'I work across engineering and design. Some days that means building a robot. Other days it means making a poster that gets people to stop and read.',
    info: [
      [
        'ITER Robotics Club',
        'Technical core member · I work on robotics builds and competitions.',
      ],
      [
        'SOA Flying Community',
        'Technical core member and pilot · I build and fly FPV drones.',
      ],
      [
        'JAAGO',
        'Graphic designer · I’ve created posters and banners for the team.',
      ],
    ],
  },
  {
    id: 'contact',
    name: 'Communications tower',
    label: 'Contact',
    title: 'Let’s connect',
    category: 'Contact',
    x: 0,
    z: -90,
    intro:
      'I’m open to cybersecurity internships and conversations about robotics, FPV and student projects.',
    info: [
      ['Based in', 'Bhubaneswar, Odisha, India'],
      ['Reach me', 'LinkedIn is the best place to send me a message.'],
    ],
  },
] as const
export const parts = [
  [
    'Propellers',
    'Gemfan 51477',
    'Three blades per motor. Front and rear colours make orientation easier to read.',
  ],
  [
    'Motors',
    'Vimana 2207 · 1750KV',
    'Four brushless motors drive the propellers.',
  ],
  [
    'Flight controller',
    'Skystars F7 HD Pro',
    'Reads the gyro and pilot commands, then adjusts each motor.',
  ],
  [
    'Speed controller',
    'KO60A ESC',
    'Drives the motors using commands from the flight controller.',
  ],
  [
    'Receiver',
    'RadioMaster XR1 Nano ELRS',
    'Receives stick and switch inputs over the radio link.',
  ],
  [
    'Frame',
    'SpeedyBee Master 5',
    'Carbon arms and plates hold the electronics and motors in alignment.',
  ],
]
export const levels = ['Rookie', 'Intermediate', 'Expert'] as const
export type Level = (typeof levels)[number]
export type Settings = {
  effects: boolean
  motion: boolean
  sound: boolean
  sensitivity: number
  quality: 'Auto' | 'Low' | 'High'
  assist: boolean
}
export const defaults: Settings = {
  effects: true,
  motion: false,
  sound: false,
  sensitivity: 1,
  quality: 'Auto',
  assist: true,
}
export type RecordsData = {
  visited: string[]
  best: Partial<Record<Level, number>>
}
export const feeds = [
  { name: 'North', samples: [10, 11, 12], seq: [381, 382, 383] },
  { name: 'East', samples: [-18, -18, -18], seq: [706, 706, 706] },
  { name: 'West', samples: [10, 11, 12], seq: [516, 517, 518] },
]
export function stale(i: number) {
  const f = feeds[i]
  return f?.samples[2] === f?.samples[0] && f?.seq[0] === f?.seq[2]
}
export const mix = (drive: number, turn: number) =>
  [drive + turn, drive - turn].map((n) => Math.min(100, Math.max(-100, n)))
export function clock(sec: number) {
  return (
    Math.floor(sec / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    (sec % 60).toFixed(2).padStart(5, '0')
  )
}

export const project = {
  id: 'sentinel',
  label: 'SENTINEL 07',
  category: 'Interactive portfolio · Case study',
  title: 'Lost Signal',
  intro:
    'How do you show a drone build, a tracked robot and a security exercise in one place? I turned them into a short rescue mission on a fictional island.',
  info: [
    [
      'The handover',
      'The drone lands on the rover. Both vehicles share a camera that eases through the handover so the next destination stays in view.',
    ],
    [
      'The engineering',
      'TypeScript runs the simulation at 60 steps per second. Three.js draws the island, Rapier checks collisions, and a Canvas renderer keeps the mission playable without WebGL.',
    ],
    [
      'The design choice',
      'A guided tour handles the controls. The portfolio and telemetry lab also open directly, so you can explore the work without flying.',
    ],
  ],
} as const
export const sections = [places[0], project, ...places.slice(1)] as const
export const gallery = [
  [
    'Base',
    'aerial',
    'The 36 m view over the station. Each new installation shares its footprint with the collision system.',
  ],
  [
    'Takeoff',
    'takeoff',
    'FALCON-07 above the runway with blue front and pink rear propellers.',
  ],
  [
    'Approach',
    'approach',
    'The pilot approaches the last gate. Each crossing checks direction and position inside the ring.',
  ],
  [
    'Docking',
    'docking',
    'The camera swings alongside TITAN-07 as the drone settles onto its deck.',
  ],
  [
    'Tunnel',
    'tunnel',
    'The rover crosses the ramp and enters the tunnel on the way to the telemetry relay.',
  ],
] as const
