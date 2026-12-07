import { mitigationSpec, type ParamSpecs } from '@csm/core/specs';
import type { InertialAmbienceData } from './inertial-ambience-system';

export const INERTIAL_AMBIENCE_PARAMS: ParamSpecs<InertialAmbienceData> = {
  enabled: { kind: 'boolean', default: false },
  swing: { kind: 'enum', default: 'against-acceleration', options: ['against-acceleration', 'with-acceleration'] },
  effect: { kind: 'enum', default: 'rotation', options: ['rotation', 'loudness'] },
  naturalPeriodMs: { kind: 'number', default: 8000, min: 100, max: 20000, step: 100, unit: 'ms' },
  dampingRatio: { kind: 'number', default: 1, min: 0.05, max: 3, step: 0.05 },
  lagGain: { kind: 'number', default: 2, min: 0.1, max: 20, step: 0.1 },
  maxLagDeg: { kind: 'number', default: 45, min: 1, max: 180, step: 1, unit: '°' },
  maxGainDb: { kind: 'number', default: 6, min: 0, max: 24, step: 0.5, unit: 'dB' },
};

export const INERTIAL_AMBIENCE_SPEC = mitigationSpec<InertialAmbienceData>({ id: 'inertial-ambience', params: INERTIAL_AMBIENCE_PARAMS });
