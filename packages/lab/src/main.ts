// The lab app: core with the suite's and the lab's mitigations.
import '@csm/core/style.css';
import { startApp } from '@csm/core';
import { SUITE_MITIGATIONS, SUITE_PRESETS } from '@csm/suite';
import { LAB_MITIGATIONS, LAB_PRESETS } from './index';

void startApp({
  mitigations: [...SUITE_MITIGATIONS, ...LAB_MITIGATIONS],
  presets: [...SUITE_PRESETS, ...LAB_PRESETS],
});
