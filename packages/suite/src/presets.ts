import { settings, type Preset } from '@csm/core/specs';
import { FOV_RESTRICTION_SPEC } from './specs';

/** The reference conditions, each as published; in select and cycle order, after core's `no-mitigation`. */
export const SUITE_PRESETS: readonly Preset[] = [
  // Their two restriction groups: minimum OFOV 90° (the pilot's preferred minFOV) and 80°.
  {
    id: 'fov-restriction-90',
    label: 'FOV Restriction 90° (Fernandes & Feiner 2016)',
    mitigations: settings(FOV_RESTRICTION_SPEC, { enabled: true, minFovDeg: 90 }),
  },
  {
    id: 'fov-restriction-80',
    label: 'FOV Restriction 80° (Fernandes & Feiner 2016)',
    mitigations: settings(FOV_RESTRICTION_SPEC, { enabled: true, minFovDeg: 80 }),
  },
];
