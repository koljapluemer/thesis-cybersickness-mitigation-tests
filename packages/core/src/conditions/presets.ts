import type { ConditionConfig } from '../config/condition-config';

/** Mitigation settings to start from in the playground; mitigations left out are off. */
export type Preset = {
  id: string;
  /** Shown in the preset select. */
  label: string;
  mitigations: NonNullable<ConditionConfig['mitigations']>;
};

/** Every mitigation at its defaults (off): the control. Always the first preset of an app. */
export const NO_MITIGATION: Preset = {
  id: 'no-mitigation',
  label: 'No Mitigation',
  mitigations: {},
};
