import { mitigationSpec, type ParamSpecs } from '@csm/core/specs';
import type { TurnCueData } from './turn-cue-system';

/** Thresholds and `fullScale` are in the source's unit (`TURN_SOURCE_UNITS`). */
export const TURN_CUE_PARAMS: ParamSpecs<TurnCueData> = {
  source: { kind: 'enum', default: 'optical-flow', options: ['optical-flow', 'rig-angular-acceleration', 'none'] },
  // Off by default: cues are detected and logged, nothing is played.
  output: { kind: 'enum', default: 'none', options: ['stereo-tone', 'flexible-tone', 'none'] },
  onThreshold: { kind: 'number', default: 5, min: 0, max: 100, step: 0.5 },
  offThreshold: { kind: 'number', default: 2, min: 0, max: 100, step: 0.5 },
  smoothingMs: { kind: 'number', default: 250, min: 0, max: 2000, step: 25, unit: 'ms' },
  toneFrequencyHz: { kind: 'number', default: 800, min: 100, max: 4000, step: 50, unit: 'Hz' },
  toneDurationMs: { kind: 'number', default: 1000, min: 50, max: 5000, step: 50, unit: 'ms' },
  fadeMs: { kind: 'number', default: 15, min: 1, max: 500, step: 1, unit: 'ms' },
  gain: { kind: 'number', default: 0.3, min: 0, max: 1, step: 0.05 },
  fullScale: { kind: 'number', default: 20, min: 1, max: 200, step: 1 },
};

export const TURN_CUES_SPEC = mitigationSpec<TurnCueData>({ id: 'turn-cues', params: TURN_CUE_PARAMS });
