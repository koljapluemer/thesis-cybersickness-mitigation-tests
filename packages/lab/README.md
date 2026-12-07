# @csm/lab

The sandbox: mitigations of our own, tried against the reference suite. Anything
goes here, as long as it goes through core's plugin API
(core's `doc/conditions.md`, "Adding a mitigation"), so every idea is
configured, validated, logged and compared exactly like a reference
mitigation. An idea that fails is deleted (git history keeps it; note it in
`ideas.md`); one that is published or validated moves to suite.

Dependencies: `@csm/core`, `@csm/suite`. The lab app runs core with the suite's
and the lab's mitigations.

```bash
npm run build                                          # playground → dist/
EXPERIMENT=experiments/example.json npm run build      # an experiment
```

## Mitigations

| id | doc | |
|---|---|---|
| `turn-cues` | `doc/turn-cues.md` | Turn detection from the rig-induced optical flow or the rig's angular acceleration; stereo tones per turn, or a continuous tone whose per-ear loudness follows the turn strength. |
| `inertial-sound` | `doc/inertial-sound.md` | An HRTF-spatialized, world-anchored motor sound deflected by the rig's acceleration through a spring and damper: on a sphere following the rig's rotation, or on a point mass below the user following its position. |
| `inertial-ambience` | `doc/inertial-ambience.md` | The same inertial sphere turning the scene's ambient sounds about the head, or tilting their levels (core's `ambient-sound` placement). |

`doc/ambisonic-field-rotation.md` is an idea only, not implemented.

## Presets

`LAB_PRESETS` (`src/presets.ts`), after core's `no-mitigation` and the suite's
presets. Under `no-mitigation`, turn cues are still detected and logged
(output `none`, the default): the silent control.

| id | label | mitigations |
|---|---|---|
| `turn-tone-optical-flow` | Turn Tone (Optical Flow) | stereo tones, turns from the optical flow (`doc/turn-cues.md`) |
| `flexible-tone-optical-flow` | Flexible Tone (Optical Flow) | continuous tone, per-ear loudness following the optical-flow turn rate |
| `turn-tone-rig-acceleration` | Turn Tone (Rig Angular Acceleration) | stereo tones, turns from the rig's angular acceleration about its local up axis |
| `flexible-tone-rig-acceleration` | Flexible Tone (Rig Angular Acceleration) | continuous tone, per-ear loudness following that angular acceleration |
| `inertial-motor-sound-constant` | Inertial Motor Sound (Constant Pitch) | world-anchored motor sound lagging behind the rig's rotation, constant timbre (`doc/inertial-sound.md`) |
| `inertial-motor-sound-revving` | Inertial Motor Sound (Revving Pitch) | as above, the motor revs (rising pitch) with the size of the lag |
| `inertial-motor-sound-linear` | Inertial Motor Sound (Linear Acceleration) | motor sound straight below the user, shifted against the rig's linear acceleration (incl. centripetal), constant timbre |
| `inertial-ambience-against-acceleration` | Inertial Ambience (Against Acceleration) | the scene's ambient sounds turn about the head by the inertial sphere's lag, in its sense (`doc/inertial-ambience.md`). Big Room only |
| `inertial-ambience-with-acceleration` | Inertial Ambience (With Acceleration) | as above, turned the opposite way. Big Room only |
| `inertial-ambience-loudness-against-acceleration` | Inertial Ambience Loudness (Against Acceleration) | the ambient sounds stay at their objects; their levels tilt by the same lag, towards the outside of a turn at its onset. Big Room only |
| `inertial-ambience-loudness-with-acceleration` | Inertial Ambience Loudness (With Acceleration) | as above, tilted the opposite way. Big Room only |

## Files

| File | Role |
|---|---|
| `src/index.ts` | `LAB_MITIGATIONS` (runtime, registers the systems), `LAB_PRESETS`. |
| `src/specs.ts` | `LAB_SPECS` (pure), for `vite.config.ts`. |
| `src/main.ts`, `index.html`, `vite.config.ts` | The lab app. |
| `src/turn-cues/`, `src/inertial-sound/`, `src/inertial-ambience/` | The mitigations; `inertial-sphere.ts` in `inertial-sound/` is shared with the ambience. |
| `experiments/` | Experiment files for the lab app; `example.json` is a template. |
