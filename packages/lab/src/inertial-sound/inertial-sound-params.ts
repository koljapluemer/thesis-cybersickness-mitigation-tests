import { mitigationSpec, type ParamSpecs } from '@csm/core/specs';
import type { InertialSoundData } from './inertial-sound-system';

export const INERTIAL_SOUND_PARAMS: ParamSpecs<InertialSoundData> = {
  enabled: { kind: 'boolean', default: false },
  motion: { kind: 'enum', default: 'rotation', options: ['rotation', 'translation'] },
  naturalPeriodMs: { kind: 'number', default: 8000, min: 100, max: 20000, step: 100, unit: 'ms' },
  dampingRatio: { kind: 'number', default: 1, min: 0.05, max: 3, step: 0.05 },
  lagGain: { kind: 'number', default: 1, min: 0.1, max: 20, step: 0.1 },
  maxLagDeg: { kind: 'number', default: 150, min: 1, max: 180, step: 1, unit: '°' },
  offsetGain: { kind: 'number', default: 1, min: 0.1, max: 20, step: 0.1 },
  maxOffsetM: { kind: 'number', default: 0.5, min: 0.01, max: 2, step: 0.01, unit: 'm' },
  elevationDeg: { kind: 'number', default: -30, min: -90, max: 90, step: 1, unit: '°' },
  revWithLag: { kind: 'boolean', default: false },
  gain: { kind: 'number', default: 0.3, min: 0, max: 1, step: 0.05 },
  fadeMs: { kind: 'number', default: 50, min: 1, max: 1000, step: 1, unit: 'ms' },
};

export const INERTIAL_SOUND_SPEC = mitigationSpec<InertialSoundData>({ id: 'inertial-sound', params: INERTIAL_SOUND_PARAMS });
