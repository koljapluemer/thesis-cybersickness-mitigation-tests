// Pure module (no A-Frame): also imported by the Vite plugin to validate experiment files.
import type { DroneFlightParams } from '../big-room/drone-flight-params';
import { DRONE_FLIGHT_PARAMS } from '../big-room/drone-flight-params';
import { CAR_DRIVE_PARAMS } from '../car-race/car-drive-params';
import type { CarTuning } from '../car-race/car-physics';
import type { TourFlightParams } from '../tour-flight-params';
import { TOUR_FLIGHT_PARAMS } from '../tour-flight-params';
import type { ParamSpecs } from './param-spec';

/** Tunable parameters of each scene's motion component. */
export type MotionData = {
  'mountain-flight': TourFlightParams;
  'car-race': CarTuning;
  'big-room': DroneFlightParams;
};

export type SceneId = keyof MotionData;

/** Each scene's motion component and its tunable parameters, in scene select order. */
export const SCENE_MOTION: { [S in SceneId]: { component: string; params: ParamSpecs<MotionData[S]> } } = {
  'mountain-flight': { component: 'tour-flight', params: TOUR_FLIGHT_PARAMS },
  'car-race': { component: 'car-drive', params: CAR_DRIVE_PARAMS },
  'big-room': { component: 'drone-flight', params: DRONE_FLIGHT_PARAMS },
};

export const SCENE_IDS = Object.keys(SCENE_MOTION) as SceneId[];
