import { cybersicknessApp } from '@csm/core/vite-plugin';
import { defineConfig } from 'vite';
import { SUITE_SPECS } from './src/specs';

export default defineConfig({
  plugins: [cybersicknessApp({ mitigations: SUITE_SPECS })],
});
