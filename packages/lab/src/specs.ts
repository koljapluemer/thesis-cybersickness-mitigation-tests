// Pure (no A-Frame at runtime): the lab mitigations' specs, for the Vite plugin.
import type { MitigationSpec } from '@csm/core/specs';
import { INERTIAL_AMBIENCE_SPEC } from './inertial-ambience/inertial-ambience-params';
import { INERTIAL_SOUND_SPEC } from './inertial-sound/inertial-sound-params';
import { TURN_CUES_SPEC } from './turn-cues/turn-cue-params';

export { INERTIAL_AMBIENCE_SPEC, INERTIAL_SOUND_SPEC, TURN_CUES_SPEC };

/** In settings panel order, as `LAB_MITIGATIONS`. */
export const LAB_SPECS: readonly MitigationSpec[] = [TURN_CUES_SPEC, INERTIAL_SOUND_SPEC, INERTIAL_AMBIENCE_SPEC];
