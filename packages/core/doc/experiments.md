# Experiments

An experiment build serves a fixed set of conditions to participants. The
conditions are written in a JSON file, checked at build time, and baked into
the app; nothing can be changed at run time.

## The experiment file

```json
{
  "id": "turn-tone-pilot",
  "conditions": {
    "a": { "scene": "big-room" },
    "b": {
      "scene": "big-room",
      "mitigations": { "turn-cues": { "output": "stereo-tone" } }
    }
  }
}
```

- `id`: letters, digits, `-` and `_`. It goes into every log and log file
  name.
- `conditions`: keyed by short, opaque ids (`[a-z0-9-]`), which participants'
  URLs carry. Use ids that do not reveal the condition.
- Each condition is a `ConditionConfig` (`conditions.md`): `scene`, optional
  `motion` (that scene's motion parameters, `scenes.md`) and optional
  `mitigations`. A parameter left out takes its default; a mitigation left out
  is off.

The parameters, their types, options and ranges are those of the specs in
the app's mitigations and of core's scene motion (`conditions.md`); the
settings panel of the playground shows all of them. A condition may only name
mitigations the app it is built with has: suite mitigations in either app,
lab mitigations only in the lab app. The quickest way to write a condition: set it up in the
playground and use "Copy condition JSON", which states every value. That also
protects the condition from a default changing later.

Experiment files live with the app that runs them:
`packages/suite/experiments/` (reference mitigations only, e.g.
`fov-restriction.json`) and `packages/lab/experiments/` (`example.json` is a
template).

## Building

From the app's package directory, with the path relative to it:

```bash
cd packages/lab
EXPERIMENT=experiments/turn-tone-pilot.json npm run build
```

Core's Vite plugin (`cybersicknessApp`, `src/vite-plugin.ts`, used by the
app's `vite.config.ts`) reads the file, validates it against the app's
mitigations (`validateExperiment`, `src/config/validate-experiment.ts`) and
serves it to the app as `virtual:experiment`. An invalid file fails the build
and lists every problem: unknown keys at any level (typos), a mitigation the
app lacks, a scene that does not exist, a motion parameter of another scene,
wrong types, options or out-of-range values, malformed ids. Without
`EXPERIMENT`, the build is the playground.

Deploy the app's `dist/` to a static HTTPS host. Build each experiment once and keep its
deploy unchanged while it runs; every log records the git commit it was built
from (`build`, `-dirty` with uncommitted changes).

## Running a trial

Open

```
https://…/?condition=b&participant=P07
```

on the headset. The page shows the experiment id and participant, never the
condition. A missing or unknown condition or participant shows an error and
builds no scene; the error does not list the known conditions.

1. Enter VR: recording starts.
2. Leave VR (e.g. the headset's menu button): recording stops and the log
   downloads as `<experiment>_<participant>_<condition>_<start time>.json`.
3. Entering VR again starts a new recording and file. Load the next trial's
   URL for the next condition.

There are no selects, settings panels, preset cycling or record button;
the settings are locked for the whole page.

## The log

The regular session log (`optical-flow.md`), with
`run: { mode: 'experiment', experimentId, condition, participant }` and the
effective configuration of every mitigation and of the motion
(`scene.motion.config`). `analysis/` reads it like any other log; pass the
file explicitly.
