// The lab mitigations, runtime: importing this registers their A-Frame systems.
import type { Mitigation } from '@csm/core';
import { INERTIAL_AMBIENCE } from './inertial-ambience/inertial-ambience-system';
import { INERTIAL_SOUND } from './inertial-sound/inertial-sound-system';
import { TURN_CUES } from './turn-cues/turn-cue-system';

export { LAB_PRESETS } from './presets';
export { INERTIAL_AMBIENCE, INERTIAL_SOUND, TURN_CUES };

/** In settings panel order, as `LAB_SPECS`. */
export const LAB_MITIGATIONS: readonly Mitigation[] = [TURN_CUES, INERTIAL_SOUND, INERTIAL_AMBIENCE];
