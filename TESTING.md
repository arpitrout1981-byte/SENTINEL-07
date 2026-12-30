# Release checks

## Automated checks

Run `npm test` with Node.js 24. The suite uses the same simulation and Rapier queries as the app. The tests cover the following cases.

- Guided flight through all three rings and docking, driving on the ramp and through the tunnel, powering the relay, and restoring the signal.
- Keyboard flight, hover and relay interaction with distance checks.
- Paused simulation, released keyboard and stick inputs, obstacle contact, sensor volumes, checkpoint recovery and both sides of the ramp.
- Wrong direction, misses, out-of-order gates, ordered splits at each difficulty, countdown and restart. Tests position the vehicle for each crossing individually.
- Instant and guided travel to all seven exhibits, track mixing, stale packet detection and fresh alternatives.
- Faster and slower personal bests, independent difficulty records, reloading and clearing records with a storage test double.

The production command type-checks TypeScript and bundles the app with Vite.

The camera suite projects the vehicle into landscape and portrait views at simulated render rates of 20, 30 and 60 frames per second. It checks wall clearance, reduced motion, first-person view, ramp width and chassis attitude. It also checks gallery files, unique deep links and map count. These synthetic rates are inputs to the tests.

## Rotor clearance and station review

- The clearance tests sample spinning blade edges at pitch, bank and heading limits. They check high-speed approaches to walls, rooftop and mast descent, ramp edges, tunnel lights, the rover, gate frames and the docking sequence.
- The fixture test queries Rapier for each new on-base obstacle. Aerial start and recovery are checked at 36 m.
- Run `npm run capture -- --aerial` and `npm run capture -- --aerial --portrait` to reproduce the wide and narrow views. Check the runway, reverse heading, coastline and open sea in the numbered base frames.
- In desktop Chromium with the software renderer, launched Aerial view from the island map and checked the 36 m readout. Travelled to Robotics, held forward into the workshop approach and observed the rotor clearance warning and a stop at zero speed.

## Guided tour review

- Captured the full approach to the telemetry exercise in landscape and portrait with the software renderer. The automated run reached the relay at 24.90 seconds of simulation time with Rapier enabled.
- In desktop Chromium, opened the portfolio, followed Behind the mission, changed gallery frames, checked the repository URL and exercised all three track mixer presets and reset.
- Started the guided route from the case study, opened the FPV exhibit, selected the flight controller in the exploded view and resumed. Confirmed the handover, security prompt, East fault, West backup, signal restoration and return to the portfolio.
- The browser used Canvas. After that review, the software path gained adaptive resolution and simplified glow drawing. The GPU path uses separate shaders, lighting and instanced tread geometry. Hardware performance needs measurement on device.

## Earlier browser review

Reviewed in desktop Chromium with WebGL unavailable. The browser exercised the Canvas software projection, which shares the model, vehicle state and collision engine with the WebGL view. The lightweight radar was also exercised during development.

- Examined the start screen at desktop size and in 390 × 844, 780 × 360 and 768 × 1024 CSS-pixel frames.
- Ran guided flight through docking and the rover section, tried an incorrect telemetry answer, requested a hint, selected the stale feed and a valid backup, and reached the completion screen.
- Opened the portfolio after completion, toggled the exploded FPV view, selected motors, ran the projects command, refreshed the security deep link, and checked saved exhibit visits.
- Toggled audio on and off. Checked race selection, countdown, restart, pause, instant travel, a workshop exhibit and Escape returning focus to the same location.

## Remaining verification

Hardware-accelerated WebGL, sustained frame rates, physical touch and simultaneous joystick input on real devices, audio balance on speakers, full screen-reader review, and a manually flown complete race with a browser reload are unverified. Timing in the remote software-rendered preview was slow. The automated race and persistence checks exercise these systems independently. The performance goals of 60 FPS desktop and 30 FPS mobile remain targets.
