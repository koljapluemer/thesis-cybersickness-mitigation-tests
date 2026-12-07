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
  mitigation's defaults are off (lab's `turn-cues` detects and logs turns, but
  plays nothing with its default `output: 'none'`).
- `mitigations` may only name mitigations the app was built with: the suite
  app knows only suite mitigations, the lab app both.
- `resolveCondition` turns it into a `ResolvedCondition` with every value
  stated. It is the only place where defaults are merged in.

In the **playground**, the condition starts from the URL's scene and preset
and is edited live. In an **experiment**, it comes from the experiment file and
is fixed (`experiments.md`).

## Parameters

Every tunable value has a spec (`src/params/param-spec.ts`): `number` with
`default`, `min`, `max`, `step` and an optional `unit`; `boolean`; `enum` with
`options`. The specs live in pure files next to their system or component
(e.g. `tour-flight-params.ts`, `car-drive-params.ts`, `drone-flight-params.ts`
here, `fov-restriction-params.ts` in suite, `turn-cue-params.ts` in lab), typed
`ParamSpecs<Data>` so TypeScript requires one spec of the right kind per
property. Scene motion is collected in `SCENE_MOTION`
(`src/params/scene-motion.ts`); mitigations come with the app
(`MitigationRegistry`, below).

Everything else is generated from the specs:

- the A-Frame schemas (`toSchema`),
- both settings panels (controls, ranges, steps, units),
- the validation of experiment files and presets (unknown keys, types, options, ranges),
- the defaults (`resolveCondition`).

## Mitigations

Core knows no mitigation. An app (suite's or lab's `src/main.ts`) passes its
mitigations to `startApp`; their specs, the same ones, to `cybersicknessApp`
in its `vite.config.ts`. Both are built from `src/mitigation.ts`:

- `MitigationSpec` (pure): the A-Frame system name (`id`, the key in
  conditions, presets and the log), its `params`, and a `citation` for suite
  mitigations, shown in the settings panels. Made with `mitigationSpec<Data>()`.
- `Mitigation` (runtime): the spec and `recording(sceneEl)`, which returns
  `config()` (the effective values) and `record(sink)`, which sends the
  mitigation's samples and events into its section of the session log.
- `MitigationRegistry`: the app's specs in panel order; `resolveCondition`,
  validation and `Settings` look mitigations up there.

## Presets

Presets are the playground's starting points: mitigation configurations with
an id and label (`Preset`, `src/conditions/presets.ts`). Applying one replaces
every mitigation's values and keeps the motion. Core's `no-mitigation`
(everything at its defaults, off) is always first and the default; each
package adds its own (`SUITE_PRESETS` in `packages/suite/src/presets.ts`,
`LAB_PRESETS` in `packages/lab/src/presets.ts`, see their docs), written with
`settings(SPEC, values)`, which types the values by the spec. `startApp`
validates every preset against the app's mitigations, so a preset naming a
mitigation the app lacks fails at startup.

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

Add an entry to the package's presets (`SUITE_PRESETS` or `LAB_PRESETS`). The
select, the cycle order and the URL parameter follow from it.

## Adding a parameter

Add the property to the system's data type and its spec to the params file.
The schema, the panels, validation and logging of the config follow. The
system's `update` must apply it.

## Adding a mitigation

1. Choose the package: **suite** for a mitigation as published (with
   `citation`, a doc giving the source of every default, and presets for the
   published conditions); **lab** for everything else. A lab mitigation moves
   to suite once it is published or validated.
2. Implement it as an A-Frame system whose data type has a spec file
   (`ParamSpecs<Data>` and `mitigationSpec`, pure: imports only from
   `@csm/core/specs`) and whose schema is `toSchema(PARAMS)`. Its defaults
   must be off: a condition that leaves it out expects it off. Register the
   system under `SPEC.id`.
3. Export a `Mitigation` from the system module: the spec and a `recording`
   that forwards its samples and events to the sink.
4. Add it to the package's `*_SPECS` (`src/specs.ts`) and `*_MITIGATIONS`
   (`src/index.ts`), in the same order. It then appears in the panels, in
   experiment validation and on `<a-scene>` with every condition's values, in
   every app that includes the package.
5. Use core's runtime API from `@csm/core` only: `getRigKinematics`,
   `getOpticalFlow`, `getAudio(sceneEl).runningContext()` for sounds,
   `getAmbientSound(sceneEl).setPlacement()` to move the scene's ambient
   sources, `UI_LAYER` for geometry the optical flow meter must not measure.
   If core lacks something, add it to core's API (`src/index.ts`) rather than
   reaching into its files; lint and `exports` refuse that anyway.
