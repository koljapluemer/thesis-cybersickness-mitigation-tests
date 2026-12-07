// The suite mitigations, runtime: importing this registers their A-Frame systems.
import type { Mitigation } from '@csm/core';
import { FOV_RESTRICTION } from './fov-restriction/fov-restriction-system';

export { SUITE_PRESETS } from './presets';
export { FOV_RESTRICTION };

/** In settings panel order, as `SUITE_SPECS`. */
export const SUITE_MITIGATIONS: readonly Mitigation[] = [FOV_RESTRICTION];
