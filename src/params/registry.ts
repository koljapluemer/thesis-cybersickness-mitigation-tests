// Pure module (no A-Frame): also imported by `vite.config.ts` to validate experiment files.
import type { DroneFlightParams } from '../big-room/drone-flight-params';
import { DRONE_FLIGHT_PARAMS } from '../big-room/drone-flight-params';
import { CAR_DRIVE_PARAMS } from '../car-race/car-drive-params';
import type { CarTuning } from '../car-race/car-physics';
import { INERTIAL_AMBIENCE_PARAMS } from '../inertial-ambience/inertial-ambience-params';
import type { InertialAmbienceData } from '../inertial-ambience/inertial-ambience-system';
import { INERTIAL_SOUND_PARAMS } from '../inertial-sound/inertial-sound-params';
import type { InertialSoundData } from '../inertial-sound/inertial-sound-system';
import type { TourFlightParams } from '../tour-flight-params';
import { TOUR_FLIGHT_PARAMS } from '../tour-flight-params';
import { TURN_CUE_PARAMS } from '../turn-cues/turn-cue-params';
import type { TurnCueData } from '../turn-cues/turn-cue-system';
import type { ParamSpecs } from './param-spec';

/** Configuration of every mitigation, keyed by its A-Frame system name. */
export type MitigationData = {
  'turn-cues': TurnCueData;
  'inertial-sound': InertialSoundData;
  'inertial-ambience': InertialAmbienceData;
};

export type MitigationId = keyof MitigationData;

/** The mitigations' parameters, in panel order. Each defaults to off. */
export const MITIGATION_PARAMS: { [M in MitigationId]: ParamSpecs<MitigationData[M]> } = {
  'turn-cues': TURN_CUE_PARAMS,
  'inertial-sound': INERTIAL_SOUND_PARAMS,
  'inertial-ambience': INERTIAL_AMBIENCE_PARAMS,
};

export const MITIGATION_IDS = Object.keys(MITIGATION_PARAMS) as MitigationId[];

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
