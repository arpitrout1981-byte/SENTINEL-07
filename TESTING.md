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

## Browser review

Reviewed in desktop Chromium with WebGL unavailable. The browser exercised the Canvas software projection, which shares the model, vehicle state and collision engine with the WebGL view. The lightweight radar was also exercised during development.

- Examined the start screen at desktop size and in 390 × 844, 780 × 360 and 768 × 1024 CSS-pixel frames.
- Ran guided flight through docking and the rover section, tried an incorrect telemetry answer, requested a hint, selected the stale feed and a valid backup, and reached the completion screen.
- Opened the portfolio after completion, toggled the exploded FPV view, selected motors, ran the projects command, refreshed the security deep link, and checked saved exhibit visits.
- Toggled audio on and off. Checked race selection, countdown, restart, pause, instant travel, a workshop exhibit and Escape returning focus to the same location.

## Remaining verification

Hardware-accelerated WebGL, sustained frame rates, physical touch and simultaneous joystick input on real devices, audio balance on speakers, full screen-reader review, and a manually flown complete race with a browser reload are unverified. Timing in the remote software-rendered preview was slow. The automated race and persistence checks exercise these systems independently. The performance goals of 60 FPS desktop and 30 FPS mobile remain targets.

