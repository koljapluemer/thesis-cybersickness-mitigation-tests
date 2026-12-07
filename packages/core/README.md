# @csm/core

The platform every mitigation runs on: the test scenes and what moves the
viewer, the rig, its kinematics, the optical flow meter, audio, parameters and
conditions, the playground, the experiment runner and the session log. Core
knows no mitigation; apps pass theirs to `startApp` (`doc/conditions.md`).

Dependencies: `aframe` only. Core never imports suite or lab.

## Docs

| Doc | |
|---|---|
| `doc/conditions.md` | Conditions, presets, settings, the mitigation plugin API; adding a parameter, preset or mitigation. |
| `doc/experiments.md` | Experiment files, building, trial URLs, the trial flow and its logs. |
| `doc/scenes.md` | Test scenes: selection and URL, motion parameters, architecture, rig teleports and rig-fixed geometry, the Car Race controls, car model and assets, adding a scene. |
| `doc/optical-flow.md` | Flow tracking, the live API, the session log format and offline validation. |
| `doc/pose-flow-agreement.md` | Rig and head kinematics from the logged poses and the statistics of their agreement with the optical flow. |

## Files

| File | Role |
|---|---|
| `src/mitigation.ts` | The plugin API: `MitigationSpec` (pure: id, params, citation), `Mitigation` (spec + recording into the session log), `MitigationRegistry`, `settings()` for typed presets. See `doc/conditions.md`. |
| `src/index.ts`, `src/specs.ts` | The package's API: `@csm/core` (runtime, registers core's systems) and `@csm/core/specs` (pure, for `vite.config.ts` and spec files). Nothing else of core may be imported. |
| `src/vite-plugin.ts` | `cybersicknessApp({ mitigations })`, `@csm/core/vite-plugin`: validates and serves `virtual:experiment`, defines `__BUILD_COMMIT__`, serves `public/`. |
| `CREDITS.md` | Licenses of the assets in `public/`, shown by the credits dialog. |
| `src/params/` | Parameter specs (`param-spec.ts`: kind, default, range, step, unit; `toSchema`) and every scene motion's parameters (`scene-motion.ts`). The single source of the A-Frame schemas, both settings panels and experiment validation. Pure, no A-Frame. |
| `src/config/` | Conditions (`ConditionConfig`, `resolveCondition`, the only place defaults are merged), the experiment file type and its validation (run by the Vite plugin). Pure, no A-Frame. See `doc/experiments.md`. |
| `src/conditions/` | `Settings` (the live condition: applies presets and edits to the mitigation systems and the motion component, locks) and the `Preset` type with core's `no-mitigation`. See `doc/conditions.md`. |
| `src/app/` | `buildScene`: the `<a-scene>` for a condition, its settings and recorder; the credits dialog; `startApp`, the entry every app calls (experiment or playground, presets validated). |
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
| `src/rig-kinematics/` | `rig-kinematics` A-Frame system: per-frame rig orientation and angular velocity (world frame), and the yaw rate and angular acceleration about the rig's local up axis. |
| `src/rig.ts` | Finds the rig (the camera entity's parent) and the head's world matrix; shared by `optical-flow`, `rig-kinematics` and mitigations. Also the rig teleport signal (`announceRigTeleport`). |
| `src/rotation.ts` | Quaternion ↔ rotation vector (log/exp map). |
| `src/audio/` | `audio` A-Frame system: the scene's shared, gesture-unlocked `AudioContext`; `ambient-sound` component and system: looped HRTF point sources, placed every frame (moved by the placement a mitigation sets, `setPlacement`). |
| `src/recording-button.ts` | Start/stop button for flow recording in the playground; stopping downloads the session log as JSON. |
| `src/style.css` | Layout of the embedded `<a-scene>` and the overlays; apps import it as `@csm/core/style.css`. |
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
- **Mitigation systems** (suite, lab) — configured on `<a-scene>` by the
  attribute named after their id, from the condition.
- **`Settings`** (`src/conditions/settings.ts`) — the live condition: every
  mitigation's and the motion component's values. Built into the scene markup
  on load, then changed by presets and the settings panels (playground) or
  fixed for the whole trial (experiment). Locked while recording.
  Details: `doc/conditions.md`.
