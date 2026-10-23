# Conditions, presets and settings

A **condition** is one scene, its motion parameters and one configuration of
every cybersickness mitigation. The same shape (`ConditionConfig`,
`src/config/condition-config.ts`) is used everywhere:

```json
{
  "scene": "big-room",
  "motion": { "cruiseSpeed": 2 },
  "mitigations": {
    "turn-cues": { "output": "stereo-tone" },
    "inertial-sound": { "enabled": true, "revWithLag": true }
  }
}
```

- A parameter left out takes its default; a mitigation left out is off. Every
  mitigation's defaults are off (`turn-cues` detects and logs turns, but plays
  nothing with its default `output: 'none'`).
- `resolveCondition` turns it into a `ResolvedCondition` with every value
  stated. It is the only place where defaults are merged in.

In the **playground**, the condition starts from the URL's scene and preset
and is edited live. In an **experiment**, it comes from the experiment file and
is fixed (`experiments.md`).

## Parameters

Every tunable value has a spec (`src/params/param-spec.ts`): `number` with
`default`, `min`, `max`, `step` and an optional `unit`; `boolean`; `enum` with
`options`. The specs live in pure files next to their system or component
(`turn-cue-params.ts`, `inertial-sound-params.ts`, `inertial-ambience-params.ts`,
`tour-flight-params.ts`, `car-drive-params.ts`, `drone-flight-params.ts`), typed
`ParamSpecs<Data>` so TypeScript requires one spec of the right kind per
property. `src/params/registry.ts` collects them: `MITIGATION_PARAMS` per
mitigation system, `SCENE_MOTION` per scene.

Everything else is generated from the specs:

- the A-Frame schemas (`toSchema`),
- both settings panels (controls, ranges, steps, units),
- the validation of experiment files (unknown keys, types, options, ranges),
- the defaults (`resolveCondition`).

## Presets

`PRESETS` (`src/conditions/presets.ts`) are the playground's starting points:
mitigation configurations with an id and label. Applying one replaces every
mitigation's values and keeps the motion.

| id | label | mitigations |
|---|---|---|
| `no-mitigation` | No Mitigation | none (turn cues detected and logged, not played) |
| `turn-tone-optical-flow` | Turn Tone (Optical Flow) | stereo tones, turns from the optical flow (`turn-cues.md`) |
| `flexible-tone-optical-flow` | Flexible Tone (Optical Flow) | continuous tone, per-ear loudness following the optical-flow turn rate |
| `turn-tone-rig-acceleration` | Turn Tone (Rig Angular Acceleration) | stereo tones, turns from the rig's angular acceleration about its local up axis |
| `flexible-tone-rig-acceleration` | Flexible Tone (Rig Angular Acceleration) | continuous tone, per-ear loudness following that angular acceleration |
| `inertial-motor-sound-constant` | Inertial Motor Sound (Constant Pitch) | world-anchored motor sound lagging behind the rig's rotation, constant timbre (`inertial-sound.md`) |
| `inertial-motor-sound-revving` | Inertial Motor Sound (Revving Pitch) | as above, the motor revs (rising pitch) with the size of the lag |
| `inertial-motor-sound-linear` | Inertial Motor Sound (Linear Acceleration) | motor sound straight below the user, shifted against the rig's linear acceleration (incl. centripetal), constant timbre |
| `inertial-ambience-against-acceleration` | Inertial Ambience (Against Acceleration) | the scene's ambient sounds turn about the head by the inertial sphere's lag, in its sense (`inertial-ambience.md`). Big Room only |
| `inertial-ambience-with-acceleration` | Inertial Ambience (With Acceleration) | as above, turned the opposite way. Big Room only |
| `inertial-ambience-loudness-against-acceleration` | Inertial Ambience Loudness (Against Acceleration) | the ambient sounds stay at their objects; their levels tilt by the same lag, towards the outside of a turn at its onset. Big Room only |
| `inertial-ambience-loudness-with-acceleration` | Inertial Ambience Loudness (With Acceleration) | as above, tilted the opposite way. Big Room only |

## Settings

`Settings` (`src/conditions/settings.ts`) holds the live condition. It is
created by `buildScene` (`src/app/build-scene.ts`) once the scene has loaded;
the scene itself is built with the initial values already in the markup, so
every system and the motion component start right.

- State: the `ResolvedCondition`, the preset last applied (`presetId`, null in
  an experiment), whether a value was edited since (`modified`), and `locked`.
- `applyPreset(id)`, `cycle()`, `set(target, key, value)` (target: a
  mitigation system or `'motion'`), `config()` (the current values as a
  `ConditionConfig`, every parameter stated), `lock()`, `onChange(listener)`.
- A change is written to the mitigation system (`sceneEl.setAttribute(system, …)`,
  every property stated) or to the scene's motion entity. The mitigations and
  motion components know nothing about settings.
- While locked (a recording; an experiment for its whole duration), every
  change is refused and the panels and selects are disabled.

## Playground UI

- **Desktop**: preset select (bottom left; "(modified)" after an edit), and
  the "Settings" panel (top right, `src/playground/settings-panel.ts`): one
  section per mitigation plus the scene's motion, and "Copy condition JSON".
- **VR**: the `vr-settings-panel` system (`src/playground/vr-panel.ts`), a
  head-locked panel drawn on a canvas. X on the left controller shows or hides
  it; while shown, the left stick picks a row (↕) and steps its value (↔,
  repeating while held), and scene input ignores that stick
  (`src/xr-gamepad.ts`). B on the right controller applies the next preset.
  The panel is on its own render layer (`src/layers.ts`), which the optical
  flow meter never measures.

## Adding a preset

Add an entry to `PRESETS` in `src/conditions/presets.ts`. The select, the
cycle order, the URL parameter and the `PresetId` type follow from it.

## Adding a parameter

Add the property to the system's data type and its spec to the params file.
The schema, the panels, validation and logging follow. The system's `update`
must apply it.

## Adding a mitigation

1. Implement it as an A-Frame system whose data type has a spec file
   (`ParamSpecs<Data>`, pure: no A-Frame import) and whose schema is
   `toSchema(SPEC)`. Its defaults must be off: a condition that leaves it out
   expects it off.
2. Register it in `MitigationData` and `MITIGATION_PARAMS`
   (`src/params/registry.ts`). It then appears in the panels, in experiment
   validation and on `<a-scene>` with every condition's values.
3. Import the system before the scene is built (e.g. in
   `src/app/build-scene.ts`).
4. Sounds use `getAudio(sceneEl).runningContext()` from
   `src/audio/audio-system.ts`.
5. Add what analysis needs to the session log (`session-recorder.ts`).
