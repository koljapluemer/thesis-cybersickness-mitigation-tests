import { settings, type Preset } from '@csm/core/specs';
import { INERTIAL_AMBIENCE_SPEC, INERTIAL_SOUND_SPEC, TURN_CUES_SPEC } from './specs';

/**
 * Turn strength from the rig's angular acceleration about its local up axis,
 * in °/s². Untuned: the smoothed signal of a recorded tour stays below ~10 °/s²
 * 90 % of the time and peaks around 40 °/s².
 */
const RIG_ANGULAR_ACCELERATION = {
  source: 'rig-angular-acceleration',
  onThreshold: 10,
  offThreshold: 4,
  fullScale: 30,
} as const;

/**
 * In select and cycle order, after core's `no-mitigation`. Under that one, turn
 * cues are still detected and logged (output `none`, the default): the silent control.
 */
export const LAB_PRESETS: readonly Preset[] = [
  {
    id: 'turn-tone-optical-flow',
    label: 'Turn Tone (Optical Flow)',
    mitigations: settings(TURN_CUES_SPEC, { output: 'stereo-tone' }),
  },
  {
    id: 'flexible-tone-optical-flow',
    label: 'Flexible Tone (Optical Flow)',
    mitigations: settings(TURN_CUES_SPEC, { output: 'flexible-tone' }),
  },
  {
    id: 'turn-tone-rig-acceleration',
    label: 'Turn Tone (Rig Angular Acceleration)',
    mitigations: settings(TURN_CUES_SPEC, { ...RIG_ANGULAR_ACCELERATION, output: 'stereo-tone' }),
  },
  {
    id: 'flexible-tone-rig-acceleration',
    label: 'Flexible Tone (Rig Angular Acceleration)',
    mitigations: settings(TURN_CUES_SPEC, { ...RIG_ANGULAR_ACCELERATION, output: 'flexible-tone' }),
  },
  {
    id: 'inertial-motor-sound-constant',
    label: 'Inertial Motor Sound (Constant Pitch)',
    mitigations: settings(INERTIAL_SOUND_SPEC, { enabled: true, revWithLag: false, lagGain: 7 }),
  },
  {
    id: 'inertial-motor-sound-revving',
    label: 'Inertial Motor Sound (Revving Pitch)',
    mitigations: settings(INERTIAL_SOUND_SPEC, { enabled: true, revWithLag: true }),
  },
  {
    id: 'inertial-motor-sound-linear',
    label: 'Inertial Motor Sound (Linear Acceleration)',
    // Straight below the listener (rig frame), shifted by the rig's linear acceleration only. Untuned.
    mitigations: settings(INERTIAL_SOUND_SPEC, { enabled: true, motion: 'translation', elevationDeg: -90, naturalPeriodMs: 2000 }),
  },
  // Inertial ambience: the scene's own ambient sounds follow the inertial
  // sphere's lag (doc/inertial-ambience.md), turned about the head
  // (`effect: 'rotation'`, the default) or tilted in level (`effect: 'loudness'`).
  // Only the Big Room has ambient sounds; elsewhere these play nothing.
  {
    id: 'inertial-ambience-against-acceleration',
    label: 'Inertial Ambience (Against Acceleration)',
    mitigations: settings(INERTIAL_AMBIENCE_SPEC, { enabled: true, swing: 'against-acceleration' }),
  },
  {
    id: 'inertial-ambience-with-acceleration',
    label: 'Inertial Ambience (With Acceleration)',
    mitigations: settings(INERTIAL_AMBIENCE_SPEC, { enabled: true, swing: 'with-acceleration' }),
  },
  {
    id: 'inertial-ambience-loudness-against-acceleration',
    label: 'Inertial Ambience Loudness (Against Acceleration)',
    mitigations: settings(INERTIAL_AMBIENCE_SPEC, { enabled: true, effect: 'loudness', swing: 'against-acceleration' }),
  },
  {
    id: 'inertial-ambience-loudness-with-acceleration',
    label: 'Inertial Ambience Loudness (With Acceleration)',
    mitigations: settings(INERTIAL_AMBIENCE_SPEC, { enabled: true, effect: 'loudness', swing: 'with-acceleration' }),
  },
];
