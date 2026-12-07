import { SUITE_SPECS } from '@csm/suite/specs';
import { cybersicknessApp } from '@csm/core/vite-plugin';
import { defineConfig } from 'vite';
import { LAB_SPECS } from './src/specs';

export default defineConfig({
  plugins: [cybersicknessApp({ mitigations: [...SUITE_SPECS, ...LAB_SPECS] })],
});
