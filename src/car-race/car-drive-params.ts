import type { ParamSpecs } from '../params/param-spec';
import type { CarTuning } from './car-physics';

export const CAR_DRIVE_PARAMS: ParamSpecs<CarTuning> = {
  topSpeed: { kind: 'number', default: 45, min: 5, max: 100, step: 1, unit: 'm/s' },
  acceleration: { kind: 'number', default: 8, min: 1, max: 30, step: 0.5, unit: 'm/s²' },
  brakeDeceleration: { kind: 'number', default: 16, min: 1, max: 50, step: 1, unit: 'm/s²' },
  reverseSpeed: { kind: 'number', default: 8, min: 1, max: 20, step: 0.5, unit: 'm/s' },
  maxSteerDeg: { kind: 'number', default: 30, min: 5, max: 60, step: 1, unit: '°' },
  steerFalloffSpeed: { kind: 'number', default: 12, min: 1, max: 50, step: 1, unit: 'm/s' },
  grip: { kind: 'number', default: 1.6, min: 0.2, max: 4, step: 0.1, unit: 'g' },
};
