/// <reference types="vite/client" />

declare module 'virtual:experiment' {
  import type { Experiment } from './config/experiment';

  /** The experiment the app was built for (`EXPERIMENT=… npm run build`), validated; null for the playground. */
  const experiment: Experiment | null;
  export default experiment;
}

/** Git commit the app was built from, see `vite.config.ts`. */
declare const __BUILD_COMMIT__: string;
