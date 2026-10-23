# Cybersickness Mitigation Lab

A WebXR (A-Frame) test bed for cybersickness mitigations, for desktop and VR
headsets. Three scenes move the viewer: an automatic helicopter flight over a
mountain landscape, a car race driven from the cockpit, and a drone flight
through a furnished loft. Mitigations (turn cue tones, an inertial motor sound,
inertially displaced ambient sounds) can be combined freely with any scene.

It is meant for two uses:

1. **Playground**: try scenes, presets and every parameter yourself, on the
   desktop or inside the headset, then hide the settings and experience the
   result. Copy the values you like as an experiment condition.
2. **Experiment**: write a JSON file with your conditions (scene + motion +
   mitigations), build the app for it and run participants with
   `?condition=a&participant=P07`. The condition is fixed and hidden; entering
   VR starts the recording, leaving VR downloads the log.

Code is MIT licensed (`LICENSE`); the assets keep their own licenses
(`CREDITS.md`). Ideas not (yet) implemented are in `ideas.md`.

## Quickstart

```bash
npm install
npm run build                                          # playground
EXPERIMENT=experiments/example.json npm run build      # an experiment
npm run lint
```

Deploy `dist/` to any static host with HTTPS (WebXR needs a secure context).
An invalid experiment file fails the build and lists every problem. See
`doc/experiments.md`.

### Playground controls

| | desktop | VR |
|---|---|---|
| scene | scene select (bottom left, reloads) | – |
| preset | preset select (bottom left) | B (right controller) cycles |
| every parameter | "Settings" panel (top right) | X (left controller) shows/hides the panel; left stick ↕ picks, ↔ changes |
| record | "Record optical flow" (top left) | – |

Everything is locked while recording. "Copy condition JSON" in the settings
panel copies the current values, ready to paste into an experiment file.

## Origin of the codebase

Bootstrapped from a university A-Frame template (commit `65239b8`, "take over
structure from prepo repo", is the plain Vite + TypeScript + A-Frame baseline)
and developed for a thesis on cybersickness mitigation.

## Core files

| File | Role |
|---|---|
| `src/main.ts` | Starts the experiment the app was built for (`virtual:experiment`) or the playground. |
| `src/params/` | Parameter specs (`param-spec.ts`: kind, default, range, step, unit; `toSchema`) and the registry of every mitigation's and scene motion's parameters (`registry.ts`). The single source of the A-Frame schemas, both settings panels and experiment validation. Pure, no A-Frame. |
| `src/config/` | Conditions (`ConditionConfig`, `resolveCondition`, the only place defaults are merged), the experiment file type and its validation (run by `vite.config.ts`). Pure, no A-Frame. See `doc/experiments.md`. |
| `src/conditions/` | `Settings` (the live condition: applies presets and edits to the mitigation systems and the motion component, locks) and the playground presets. See `doc/conditions.md`. |
| `src/app/` | `buildScene`: the `<a-scene>` for a condition, its settings and recorder; the credits dialog. |
| `src/playground/` | Playground: URL selection, scene and preset selects, desktop settings panel, VR settings panel (`vr-settings-panel` system). |
| `src/experiment/` | Experiment trials: URL check, status overlay, recording per VR session. |
| `src/scenes/` | Test scene registry (`SCENES`), the shared rig markup, the scenes. See `doc/scenes.md`. |
| `src/tour-flight.ts` | `tour-flight` component that flies the camera rig along the path (Mountain Flight). |
| `src/big-room/` | Big Room: `drone-flight` component flying the rig on a closed minimum-snap loop through waypoints editable in the A-Frame inspector, with quadcopter attitude (thrust axis along a + g). See `doc/scenes.md`. |
| `src/car-race/` | Car Race: `car-drive` component, car physics (dynamic bicycle model), wall collision and keyboard / thumbstick input. See `doc/scenes.md`. |
| `src/rig-fixed.ts` | `rig-fixed` component: puts geometry that moves with the rig (the car body) on its own render layer, which the flow meter measures separately. |
| `src/layers.ts` | Render layers: rig-fixed geometry, and the VR settings panel, which the flow meter never measures. |
| `src/xr-gamepad.ts` | XR controllers (xr-standard mapping) and which thumbsticks a UI currently captures. |
| `src/optical-flow/` | Live optical flow measurement (`optical-flow` A-Frame system) and session recorder. See `doc/optical-flow.md`. |
| `src/turn-cues/` | Turn cues (`turn-cues` A-Frame system): turn strength from the live rig-induced flow or from the rig's angular acceleration about its local up axis → detector → left/right stereo tone, or a continuous tone whose per-ear loudness follows the turn strength. See `doc/turn-cues.md`. |
| `src/rig-kinematics/` | `rig-kinematics` A-Frame system: per-frame rig orientation and angular velocity (world frame), and the yaw rate and angular acceleration about the rig's local up axis. |
| `src/inertial-sound/` | Inertial motor sound (`inertial-sound` A-Frame system): an HRTF-spatialized, world-anchored motor sound deflected by the rig's acceleration through a spring and damper: on a sphere that follows the rig's rotation (it swings out when the rotation accelerates), or on a point mass below the user that follows the rig's position (it slides against linear acceleration). See `doc/inertial-sound.md`. |
| `src/inertial-ambience/` | Inertial ambience (`inertial-ambience` A-Frame system): the same inertial sphere, turning the scene's ambient sounds about the head or tilting their levels, instead of moving a motor sound. See `doc/inertial-ambience.md`. |
| `src/rig.ts` | Finds the rig (the camera entity's parent) and the head's world matrix; shared by `optical-flow`, `rig-kinematics` and `inertial-sound`. Also the rig teleport signal (`announceRigTeleport`). |
| `src/rotation.ts` | Quaternion ↔ rotation vector (log/exp map). |
| `src/audio/` | `audio` A-Frame system: the scene's shared, gesture-unlocked `AudioContext`; `ambient-sound` component and system: looped HRTF point sources, placed every frame (turned or level-tilted by `inertial-ambience` when enabled). |
| `src/recording-button.ts` | Start/stop button for flow recording in the playground; stopping downloads the session log as JSON. |
| `experiments/` | Experiment files; `example.json` is a template. |
| `doc/experiments.md` | Experiment files, building, trial URLs, the trial flow and its logs. |
| `doc/conditions.md` | Conditions, presets and settings: architecture, adding a parameter, a preset or a mitigation. |
| `doc/scenes.md` | Test scenes: selection and URL, motion parameters, architecture, rig teleports and rig-fixed geometry, the Car Race controls, car model and assets, adding a scene. |
| `doc/optical-flow.md` | How flow tracking, the live API, the log format and offline validation work. |
| `doc/turn-cues.md` | Turn cue pipeline, configuration and audio unlock. |
| `doc/inertial-sound.md` | Inertial sound: model, sound, configuration and logging. |
| `doc/inertial-ambience.md` | Inertial ambience: placement, the two signs, where to tune it, logging and analysis. |
| `doc/ambisonic-field-rotation.md` | Idea only, not implemented: rotating an ambisonic sound field instead of the sources. |
| `doc/pose-flow-agreement.md` | Rig and head kinematics from the logged poses and the statistics of their agreement with the optical flow. |
| `analysis/` | uv project; `replay_session.py` replays a session log offline, validates the live flow measurement and compares it with the pose kinematics; `sound_sphere.py` and `ambient_sound.py` animate the inertial motor sound and the ambient sources. |
| `src/style.css` | Layout of the embedded `<a-scene>` and the overlays. |
| `index.html` | Entry point, mounts the app into `#app`. |
| `public/tour-path.json` | `{ duration, points: [{ t, position }] }` — the pre-baked flight path (600 samples over 120 s, `duration` must equal the last `t`), flown as a closed loop with Catmull-Rom interpolation at runtime. |
| `public/export_tour_path.py` | Blender script: samples a curve object named `TourPath` in a `.blend` file and exports it to `tour-path.json`, converting Blender's Z-up axis convention to A-Frame's Y-up. Run inside Blender's scripting console, not part of the app build. |
| `public/mountains/` | The glTF landscape flown over (CC BY 4.0). |
| `public/car-race/` | Race track and formula car (glTF, CC0) and `track.json` with walls, spawn and car dimensions. |
| `public/big_room.glb`, `public/*.mp3` | The Big Room model and its ambient sounds (`CREDITS.md`). |

## Scene structure

Each test scene (`doc/scenes.md`) supplies the world and what moves the rig;
the rig itself (the camera) and all systems are shared.

- **`tour-flight` component** (Mountain Flight) — drives the camera rig. On `init` it fetches
  `tour-path.json`; on every `tick` it samples the current position and a
  short look-ahead position (`samplePath`, time-parameterized Catmull-Rom
  spline through the keyframes, looping seamlessly via a closing segment back
  to the first keyframe), transforms both into world space (`applyWorldTransform`: scale →
  rotate by a fixed `rotationY` → offset), then sets `object3D.position` and
  calls `object3D.lookAt(lookTarget)` before applying a fixed pitch tilt. This
  is what makes the camera *bank and turn on its own*.
- **`car-drive` component** (Car Race) — drives the car entity from
  keyboard or thumbstick input with a planar car model and wall collision.
  The rig is the seat inside the car.
- The `<a-camera>` is nested inside the rig with
  `wasd-controls-enabled="false"`. In Mountain Flight the user cannot steer,
  only rotate their view; in Car Race WASD drives the car. In VR mode, WebXR writes the headset's real orientation onto the camera
  object on top of whatever the `tour-flight` component sets on its parent. On
  desktop, A-Frame's default `look-controls` provide mouse-drag look as a
  debugging stand-in for head rotation (recorded as head motion, like in VR).
- **`optical-flow` system** (configured on `<a-scene>`) — measures the optical
  flow of every rendered frame per eye, split into total flow and flow caused
  by the rig motion alone. Its API is `getOpticalFlow(sceneEl)`. The
  "Record optical flow" button logs every frame and downloads the log as JSON.
  Details: `doc/optical-flow.md`.
- **`turn-cues` system** (configured on `<a-scene>`) — detects turns from the
  live rig-induced flow or the rig's angular acceleration and plays an 800 Hz
  tone on the left or right channel.
  Configured by the settings. Details: `doc/turn-cues.md`.
- **`inertial-sound` system** (configured on `<a-scene>`) — a motor sound,
  world-anchored and spatialized, that lags behind the rig's rotation or
  slides against its linear acceleration.
  Configured by the settings. Details: `doc/inertial-sound.md`.
- **`inertial-ambience` system** (configured on `<a-scene>`) — turns the Big
  Room's ambient sounds about the head by the same inertial lag, or tilts their
  levels by it, each in one of two senses. Configured by the settings. Details: `doc/inertial-ambience.md`.
- **`Settings`** (`src/conditions/settings.ts`) — the live condition: every
  mitigation's and the motion component's values. Built into the scene markup
  on load, then changed by presets and the settings panels (playground) or
  fixed for the whole trial (experiment). Locked while recording.
  Details: `doc/conditions.md`.
