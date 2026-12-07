# FOV restriction

Dynamic field-of-view restriction after

> A. S. Fernandes and S. K. Feiner, "Combating VR Sickness through Subtle
> Dynamic Field-Of-View Modification," *IEEE Symposium on 3D User Interfaces
> (3DUI)*, 2016, pp. 201–210.

A black, soft-edged circular cutout in front of each eye contracts while the
user virtually moves and opens again while they stand still. Section numbers
below are the paper's.

Code lives in `src/fov-restriction/`: `fov-restrictor.ts` (pure: the cutout
over time), `fov-restriction-system.ts` (the `fov-restriction` A-Frame
system: drive, render, log), `fov-restriction-params.ts`.

## Cutout (Sec. 4.1)

The paper's restrictor is a plane in front of each eye, perpendicular to its
view axis, textured with a hole whose opacity rises **linearly in the texture**
from 0 at the inner FOV (IFOV) to 1 at the outer FOV (OFOV). It is scaled
about its centre, so IFOV and OFOV change together with
tan(IFOV/2) / tan(OFOV/2) fixed.

- Texture: they chose texture 6, IFOV = 50° at OFOV = 100° (unanimous
  preference; harder edges gave Mach bands, softer ones too much darkening).
- At rest: IFOV = 120°, outside the DK2's FOV; then OFOV ≈ 155°.
- Each eye's restrictor is rendered by its own camera, on top of the scene.

Here: a head-locked inverted sphere, child of the camera, with a shader that
takes the angle θ of each fragment's **view-space** direction from the view
axis and sets opacity linearly in tan θ between tan(IFOV/2) and tan(OFOV/2),
the same as their plane. In XR each eye renders with its own view, so the
cutout is centred on each eye's axis as theirs. It renders last without depth
test, on `UI_LAYER`, so core's optical flow meter measures the **unrestricted**
flow; the cutout is logged, so the visible flow can be derived offline from
the eccentricity bands. Colour: black (ours; the paper's figures show black,
the text does not say).

## Dynamics (Sec. 4.2)

Only virtual motion drives it, not head motion: theirs by the gamepad, here by
the rig (core's `rig-kinematics`).

While **moving**, the cutout contracts at

    CRate = |angularVelocity| / 20 + overallSpeed · 4      (°/s)

with angularVelocity in °/s and overallSpeed in m/s, capped at 1.5 m/s (their
gamepad's maximum), then by OFOV band:

| OFOV | rate |
|---|---|
| > 130° | CRate · 3 (IFOV > 80°, outside the view: fast is unnoticed) |
| 120°–130° | CRate |
| minFOV–120° | CRate · 0.5 (movements most noticeable) |
| = minFOV | hold |

While **stationary**, it opens: at 3 °/s while IFOV < 80°, at 9 °/s from IFOV
80° up to the resting IFOV 120°.

Study conditions (Sec. 5.1): minimum OFOV 90° (their pilot's preferred
minFOV) for half the participants, 80° (the largest FOV that detracted) for
the other half. The suite presets are those two, `fov-restriction-90` and
`fov-restriction-80`.

## Parameters

| parameter | default | source |
|---|---|---|
| `enabled` | false | – |
| `minFovDeg` | 80 | paper: 80° (Sec. 4.2), study 80° / 90° |
| `maxSpeedMps` | 1.5 | paper: gamepad speed cap |
| `stationaryAngularSpeedDegPerSec` | 1 | **ours** |
| `stationarySpeedMps` | 0.05 | **ours** |

The rate constants, bands, texture and rest IFOV are fixed in
`fov-restrictor.ts`, as in the paper.

## Where this deviates (ours)

- **Moving vs. stationary.** Theirs is gamepad input or none. Rig motion is
  never exactly zero, so the rig counts as stationary below both thresholds.
- **Angular velocity.** Theirs is yaw from the gamepad; here the magnitude of
  the rig's full angular velocity, since scenes also pitch and roll the rig
  (Mountain Flight, Big Room).
- **Which angle the rates move.** The paper gives the rates in °/s without
  saying whether OFOV or IFOV changes at that rate; here OFOV does, since the
  minimum is stated as OFOV. IFOV follows from the texture.
- **Speeds above 1.5 m/s.** Their users could not exceed it; here the car and
  the flight do, and the speed term is capped at `maxSpeedMps` as theirs.
- **Teleports.** After a rig teleport or a long frame (`isIntegrable`) the
  cutout returns to rest.

## Logging

The session log's `mitigations['fov-restriction']` section has the
configuration (`config`) and one sample per frame while enabled:
`outerFovDeg`, `innerFovDeg`, `angularSpeedDegPerSec`, `speedMps`, `moving`,
keyed by `sceneTimeMs`. `analysis/replay_session.py` plots them in
`timeseries.png`.
