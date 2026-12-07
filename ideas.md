# Ideas

Not planned, not implemented. Things that came up and might be worth doing.

## Experiments

- **Sickness measures**: SSQ before and after a trial, FMS ratings during
  exposure (e.g. an in-VR prompt every 60 s, answered with the thumbstick),
  timestamped in the log.
- **Counterbalancing**: condition orders (e.g. a Latin square) in the
  experiment file; the URL carries `participant` and `session` only, and the
  condition follows from them. Removes manual condition assignment.
- **Exposure control**: per-condition duration with auto-stop, and an explicit
  abort (by the participant) that is logged as such.
- **Log upload**: an endpoint in the experiment file to send logs to, instead of
  the headset's Downloads folder (needs a backend).
- **JSON Schema** for experiment files, generated from the parameter specs, for
  autocompletion and inline validation in editors.

## Playground

- Playground state (edited values, not just the preset) in a shareable URL.
- Laser-pointer UI in VR (sliders, clicks) instead of the thumbstick list.
- Tuning the scene structure (waypoints, track, path fitting), not only the
  motion parameters.

## Mitigations

- Visual baselines from the literature for comparison: FOV restriction
  (vignette), rest frames (virtual nose, cockpit).

## Audio

- `packages/lab/doc/ambisonic-field-rotation.md`: rotating an ambisonic sound field instead
  of the sources.
