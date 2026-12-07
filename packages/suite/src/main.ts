// The suite app: core with the reference mitigations only.
import '@csm/core/style.css';
import { startApp } from '@csm/core';
import { SUITE_MITIGATIONS, SUITE_PRESETS } from './index';

void startApp({ mitigations: SUITE_MITIGATIONS, presets: SUITE_PRESETS });
