import type { ConditionConfig } from '../config/condition-config';

/** Mitigation settings to start from in the playground; mitigations left out are off. */
export type Preset = {
  id: string;
  /** Shown in the preset select. */
  label: string;
  mitigations: NonNullable<ConditionConfig['mitigations']>;
};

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

/** In select and cycle order. */
export const PRESETS = [
  {
    id: 'no-mitigation',
    label: 'No Mitigation',
    // Turn cues are still detected and logged (output `none`, the default): the silent control.
    mitigations: {},
  },
  {
    id: 'turn-tone-optical-flow',
    label: 'Turn Tone (Optical Flow)',
    mitigations: { 'turn-cues': { output: 'stereo-tone' } },
  },
  {
    id: 'flexible-tone-optical-flow',
    label: 'Flexible Tone (Optical Flow)',
    mitigations: { 'turn-cues': { output: 'flexible-tone' } },
  },
  {
    id: 'turn-tone-rig-acceleration',
    label: 'Turn Tone (Rig Angular Acceleration)',
    mitigations: { 'turn-cues': { ...RIG_ANGULAR_ACCELERATION, output: 'stereo-tone' } },
  },
  {
    id: 'flexible-tone-rig-acceleration',
    label: 'Flexible Tone (Rig Angular Acceleration)',
    mitigations: { 'turn-cues': { ...RIG_ANGULAR_ACCELERATION, output: 'flexible-tone' } },
  },
  {
    id: 'inertial-motor-sound-constant',
    label: 'Inertial Motor Sound (Constant Pitch)',
    mitigations: { 'inertial-sound': { enabled: true, revWithLag: false, lagGain: 7 } },
  },
  {
    id: 'inertial-motor-sound-revving',
    label: 'Inertial Motor Sound (Revving Pitch)',
    mitigations: { 'inertial-sound': { enabled: true, revWithLag: true } },
  },
  {
    id: 'inertial-motor-sound-linear',
    label: 'Inertial Motor Sound (Linear Acceleration)',
    // Straight below the listener (rig frame), shifted by the rig's linear acceleration only. Untuned.
    mitigations: { 'inertial-sound': { enabled: true, motion: 'translation', elevationDeg: -90, naturalPeriodMs: 2000 } },
  },
  // Inertial ambience: the scene's own ambient sounds follow the inertial
  // sphere's lag (doc/inertial-ambience.md), turned about the head
  // (`effect: 'rotation'`, the default) or tilted in level (`effect: 'loudness'`).
  // Only the Big Room has ambient sounds; elsewhere these play nothing.
  {
    id: 'inertial-ambience-against-acceleration',
    label: 'Inertial Ambience (Against Acceleration)',
    mitigations: { 'inertial-ambience': { enabled: true, swing: 'against-acceleration' } },
  },
  {
    id: 'inertial-ambience-with-acceleration',
    label: 'Inertial Ambience (With Acceleration)',
    mitigations: { 'inertial-ambience': { enabled: true, swing: 'with-acceleration' } },
  },
  {
    id: 'inertial-ambience-loudness-against-acceleration',
    label: 'Inertial Ambience Loudness (Against Acceleration)',
    mitigations: { 'inertial-ambience': { enabled: true, effect: 'loudness', swing: 'against-acceleration' } },
  },
  {
    id: 'inertial-ambience-loudness-with-acceleration',
    label: 'Inertial Ambience Loudness (With Acceleration)',
    mitigations: { 'inertial-ambience': { enabled: true, effect: 'loudness', swing: 'with-acceleration' } },
  },
] as const satisfies readonly Preset[];

export type PresetId = (typeof PRESETS)[number]['id'];

export const PRESET_IDS: PresetId[] = PRESETS.map((preset) => preset.id);

export function findPreset(id: PresetId): Preset {
  return PRESETS.find((preset) => preset.id === id) as Preset;
}
