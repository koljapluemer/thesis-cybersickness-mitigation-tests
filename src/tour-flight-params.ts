import type { ParamSpecs } from './params/param-spec';
import type { TourFlightData } from './tour-flight';

/** The tunable part of `tour-flight`; `src`, `scale`, `offset` and `rotationY` fit the path to the landscape. */
export type TourFlightParams = Pick<TourFlightData, 'lookAhead' | 'pitch'>;

export const TOUR_FLIGHT_PARAMS: ParamSpecs<TourFlightParams> = {
  lookAhead: { kind: 'number', default: 1.2, min: 0.1, max: 5, step: 0.1, unit: 's' },
  pitch: { kind: 'number', default: 30, min: -90, max: 90, step: 1, unit: '°' },
};
