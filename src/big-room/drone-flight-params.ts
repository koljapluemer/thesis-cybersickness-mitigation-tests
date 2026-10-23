import type { ParamSpecs } from '../params/param-spec';
import type { DroneFlightData } from './drone-flight';

/** The tunable part of `drone-flight`; `waypoints` is the scene's. */
export type DroneFlightParams = Omit<DroneFlightData, 'waypoints'>;

export const DRONE_FLIGHT_PARAMS: ParamSpecs<DroneFlightParams> = {
  cruiseSpeed: { kind: 'number', default: 1.8, min: 0.2, max: 10, step: 0.1, unit: 'm/s' },
  maxSpeed: { kind: 'number', default: 4, min: 0.5, max: 15, step: 0.1, unit: 'm/s' },
  maxAcceleration: { kind: 'number', default: 5, min: 0.5, max: 20, step: 0.5, unit: 'm/s²' },
  tiltCoupling: { kind: 'number', default: 1, min: 0, max: 1, step: 0.05 },
};
