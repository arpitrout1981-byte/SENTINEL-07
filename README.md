# SENTINEL 07 / Lost Signal

A playable portfolio for **Arpit Rout**, a cybersecurity student, robotics builder and FPV pilot at ITER, Siksha ‘O’ Anusandhan in Bhubaneswar.

![Original key art of the quad in Hangar 07](public/hangar.webp)

![Creative Studio viewed from the travel pad](public/campus-studio.webp)

Open **Clubs & design** or visit `#studio` for a seven-building gallery. Use the arrows to compare the station designs, then choose **Fly here** to start free flight at that building. Moving or turning returns the camera to chase mode. You can still view the gallery during a mission without losing your position.

## Run it locally

Use **Node.js 24 LTS** with npm. From the repository root run

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Run the tests and preview the optimized build with

```sh
npm test
npm run build
npm run preview
```

The static site lives in `dist/`. Deploy that folder at the root of a static host. No server, API keys, external fonts, analytics, account or database are needed. The website and repository have independent deployment histories. Uploading source alone does not update the live site.

## Choose a route

- **Guided tour** takes the controls through the flight, docking and rover sections. Open the current project from the bottom of the screen to pause and explore the hardware or security exercise. Close it to resume, take control manually at any point before docking or after handover, and solve the last telemetry puzzle yourself.
- **Start mission** flies FALCON-07 through three gates. Hover over the marked rover until the docking sequence starts. Drive TITAN-07 along the ramp, through the tunnel, and activate the relay. Use the timestamps and sequence numbers in AEGIS to choose a current backup feed. Guide flight and Guide drive can handle the approach.
- **View portfolio** opens the HTML portfolio without loading the game. Direct links work with `#about`, `#sentinel` (engineering case study), `#security`, `#robotics`, `#fpv`, `#achievements`, `#studio` and `#contact`.
- **Free flight** gives access to all seven exhibits. Open the island map to choose a destination, navigate there or travel instantly.
- **Time trial** runs a six-gate circuit with three difficulty levels. Best times, settings and visited exhibits are saved in this browser only. Settings includes a local reset.
- **Island map → Aerial view** starts free flight at 36 m with a view over the entire station. The map also offers standalone rover and telemetry practice.

![Free flight over the harbour, runway and workshops](public/aerial.webp)

## Clearance and docking

The drone uses a padded cylinder around the complete sweep of all four propellers. It stays clear of buildings, lights, gates, scenery, the ramp and the parked rover even when yawing or banking. A conservative footprint means the drone may stop before an opening that appears just wide enough. Fly through the middle of the hoops. The Expert ring radius is 2.85 m so the rotor guard fits through its mounts.

After clearing the mission rings, hover close to the centre of the rover at about 4 m. The landing sequence aligns the aircraft above the antennas before lowering it vertically. Free flight keeps the rover solid and never starts this sequence.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Fly forward / back / strafe | W S A D | Right stick |
| Climb / descend / yaw | Space Shift Q E | Left stick |
| Drive / steer / brake | W S A D Space | Drive stick and brake |
| Interact | F | Context action |
| Camera / recover | C / R | Camera and reset buttons |
| Map / pause | M / Escape | Map and pause buttons |

## Display and recording

Auto graphics adjusts the software renderer resolution to recent frame cost. Low skips the high-detail WebGL shadow and environment passes. Switch off reflections and glow independently in Settings. Reduced motion skips the cinematic camera arcs and lens changes. Sound is opt-in.

Run `npm run capture` under Node 24 to save selected views and a flight log to `captures/landscape/`. Add `-- --buildings` to inspect the seven arrivals and check model vertices and edge midpoints against the collision volumes. Use `-- --gallery` to render these views at 1920 × 1080 for the web gallery. Add `-- --aerial` for station and shoreline checks, `-- --portrait` to review a narrow screen or `-- --video` to encode a silent 960 × 540, 30 fps H.264 tour with FFmpeg on your PATH. The capture uses the same fixed 60 Hz simulation, collision queries, camera and Canvas projection as the app. It stops at the first interactive security decision and excludes the HTML controls. The renderer runs offline, so the export does not measure browser performance. Capture dependencies are development-only.

## Change the content

Start in `src/content.ts`. Keep the seven facility IDs and their order stable because map locations, saved visits and links refer to them. Edit the first-person copy, component details, contact URL and project facts there. The mission is fiction. Only add real achievements, competition results, photographs and certificates that you can verify and publish.

For a new project, add its details under the relevant facility in the info array. To display a photo, put an optimized image you own under `public/projects/`, reference it with a path such as `/projects/rover.webp` in that facility's panel in `src/Exhibits.tsx`, and add descriptive alt text. To replace the opening image update `public/hangar.webp` and keep the subject on the right for the title. The opening hangar artwork, coastal panorama and the four interior views in `public/interiors.webp` are AI-generated concept art. The building models, glazing, murals and signs come from `src/architecture.ts` and `src/elevations.ts`. Interior views are window textures. Only Hangar 07 has an open flight path. The case study uses five frames captured from the software renderer. These illustrations depict the fictional station and vehicles.

## Code guide

- `src/main.tsx` owns navigation, dialogs, input, preferences and the fixed-step simulation loop.
- `src/sim.ts` implements vehicle movement, checkpoints, race gates, docking, guided travel and mission states. Motion is independent of React rendering.
- `src/collision.ts` uses the Rapier WebAssembly engine directly for obstacle queries and proximity sensors.
- `src/Island.tsx` builds original procedural models and a Three.js scene rendered with React Three Fiber. `src/software.tsx` projects the same geometry into Canvas 2D when WebGL is unavailable. `src/World.tsx` includes the low-detail radar fallback.
- `src/station.ts` defines scenery and its solid footprints. `src/apron.ts` draws the ground markings for both renderers. `src/sim.ts` shares the obstacle dimensions between camera and collision checks.
- `src/camera.ts` tracks the aircraft and rover with damped springs, obstruction checks and a timed handover. `src/coast.ts` supplies the sky, water, runway surface and lights.
- `src/Exhibits.tsx` contains the interactive exhibits, fictional telemetry lab and local command simulator. Commands are matched against a fixed list and never executed on a system.
- `src/audio.ts` synthesizes mechanical effects after opt-in.
- `tests/mission.mjs` exercises the simulation and Rapier without a browser.

See [verification notes](TESTING.md) for the checks and limitations of this build.
