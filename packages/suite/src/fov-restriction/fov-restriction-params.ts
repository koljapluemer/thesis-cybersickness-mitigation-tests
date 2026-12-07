import { mitigationSpec, type ParamSpecs } from '@csm/core/specs';
import type { FovRestrictionData } from './fov-restriction-system';

/** Defaults from Fernandes & Feiner 2016 unless `doc/fov-restriction.md` marks them as ours. */
export const FOV_RESTRICTION_PARAMS: ParamSpecs<FovRestrictionData> = {
  enabled: { kind: 'boolean', default: false },
  minFovDeg: { kind: 'number', default: 80, min: 40, max: 120, step: 1, unit: '°' },
  maxSpeedMps: { kind: 'number', default: 1.5, min: 0.1, max: 50, step: 0.1, unit: 'm/s' },
  stationaryAngularSpeedDegPerSec: { kind: 'number', default: 1, min: 0, max: 30, step: 0.5, unit: '°/s' },
  stationarySpeedMps: { kind: 'number', default: 0.05, min: 0, max: 1, step: 0.01, unit: 'm/s' },
};

export const FOV_RESTRICTION_SPEC = mitigationSpec<FovRestrictionData>({
  id: 'fov-restriction',
  params: FOV_RESTRICTION_PARAMS,
  citation: 'Fernandes & Feiner 2016',
});
