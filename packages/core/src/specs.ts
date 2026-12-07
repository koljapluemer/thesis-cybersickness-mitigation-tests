// The pure part of core's API (no A-Frame at runtime): what a package's
// `specs` entry needs, which the Vite plugin imports to validate experiments.
export type { Preset } from './conditions/presets';
export { mitigationSpec, settings } from './mitigation';
export type { Mitigation, MitigationRecording, MitigationSink, MitigationSpec } from './mitigation';
export { toSchema } from './params/param-spec';
export type { ParamSpecs, ParamValues } from './params/param-spec';
