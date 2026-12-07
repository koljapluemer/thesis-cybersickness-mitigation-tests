# Cybersickness Mitigation Lab

A WebXR (A-Frame) test bed for cybersickness mitigations, for desktop and VR
headsets. Three scenes move the viewer: an automatic helicopter flight over a
mountain landscape, a car race driven from the cockpit, and a drone flight
through a furnished loft. Mitigations can be combined freely with any scene.

The repo holds three npm workspace packages:

| Package | | Depends on |
|---|---|---|
| [`packages/core`](packages/core/README.md) (`@csm/core`) | The platform: scenes, rig, kinematics, optical flow, audio, conditions, playground, experiment runner, session log, the mitigation plugin API. Knows no mitigation. | – |
| [`packages/suite`](packages/suite/README.md) (`@csm/suite`) | Reference mitigations from the literature, each cited, with the published conditions as presets. Its app runs core + suite. | core |
| [`packages/lab`](packages/lab/README.md) (`@csm/lab`) | Our own ideas, tried against the suite. Its app runs core + suite + lab. | core, suite |

The dependency chain core ← suite ← lab is enforced by lint: a package may
import only the packages its `package.json` declares, only through their
`exports` (`@csm/core`, `@csm/core/specs`, …), never by a relative path into
another package (`eslint.config.js`). A lab idea moves to suite once it is
published or validated, with a citation and a doc giving the source of every
default.

Each app has two uses:

1. **Playground**: try scenes, presets and every parameter yourself, on the
   desktop or inside the headset, then hide the settings and experience the
   result. Copy the values you like as an experiment condition.
2. **Experiment**: write a JSON file with your conditions (scene + motion +
   mitigations), build the app for it and run participants with
   `?condition=a&participant=P07`. The condition is fixed and hidden; entering
   VR starts the recording, leaving VR downloads the log.

Code is MIT licensed (`LICENSE`); the assets keep their own licenses
(`packages/core/CREDITS.md`). Ideas not (yet) implemented are in `ideas.md`.
`analysis/` (Python, uv) replays and analyses the session logs of either app.

## Quickstart

```bash
npm install
npm run build        # typecheck all packages, build both apps' playgrounds
npm run lint

cd packages/lab && EXPERIMENT=experiments/example.json npm run build        # a lab experiment
cd packages/suite && EXPERIMENT=experiments/fov-restriction.json npm run build
```

Deploy an app's `dist/` (`packages/suite/dist`, `packages/lab/dist`) to any
static host with HTTPS (WebXR needs a secure context). An invalid experiment
file, or one naming a mitigation the app lacks, fails the build and lists every
problem. See `packages/core/doc/experiments.md`.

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
