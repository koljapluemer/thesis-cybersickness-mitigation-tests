# @csm/suite

The reference suite: cybersickness mitigations from the literature,
implemented as published, to test new ideas (lab) against.

Rules for a suite mitigation:

- a `citation` in its spec (shown in the settings panels),
- a doc giving the source of every default and every rule, marking what the
  publication leaves open and what we chose ("ours"),
- presets for the published conditions,
- no silent changes: a change to a reference mitigation is a change to the
  benchmark, so it gets its own commit; every log carries the build commit.

Dependencies: `@csm/core` only. The suite app runs core with the suite's
mitigations only.

```bash
npm run build                                                 # playground → dist/
EXPERIMENT=experiments/fov-restriction.json npm run build     # an experiment
```

## Mitigations

| id | doc | publication |
|---|---|---|
| `fov-restriction` | `doc/fov-restriction.md` | Fernandes & Feiner, "Combating VR Sickness through Subtle Dynamic Field-Of-View Modification", IEEE 3DUI 2016 |

## Presets

`SUITE_PRESETS` (`src/presets.ts`), after core's `no-mitigation`:

| id | label | |
|---|---|---|
| `fov-restriction-90` | FOV Restriction 90° (Fernandes & Feiner 2016) | their study's minimum OFOV 90° |
| `fov-restriction-80` | FOV Restriction 80° (Fernandes & Feiner 2016) | their study's minimum OFOV 80° |

## Files

| File | Role |
|---|---|
| `src/index.ts` | `SUITE_MITIGATIONS` (runtime, registers the systems), `SUITE_PRESETS`. |
| `src/specs.ts` | `SUITE_SPECS` (pure), for `vite.config.ts`. |
| `src/main.ts`, `index.html`, `vite.config.ts` | The suite app. |
| `src/fov-restriction/` | FOV restriction: `fov-restrictor.ts` (pure cutout model), the system (drive, render, log), params. |
| `experiments/` | Experiment files for the suite app. |
