// Pure (no A-Frame at runtime): the suite mitigations' specs, for the Vite plugin.
import type { MitigationSpec } from '@csm/core/specs';
import { FOV_RESTRICTION_SPEC } from './fov-restriction/fov-restriction-params';

export { FOV_RESTRICTION_SPEC };

/** In settings panel order, as `SUITE_MITIGATIONS`. */
export const SUITE_SPECS: readonly MitigationSpec[] = [FOV_RESTRICTION_SPEC];
