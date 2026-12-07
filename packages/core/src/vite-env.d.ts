/// <reference types="vite/client" />

declare module 'virtual:experiment' {
  import type { Experiment } from './config/experiment';

  /** The experiment the app was built for (`EXPERIMENT=…`, see `vite-plugin.ts`), validated; null for the playground. */
  const experiment: Experiment | null;
  export default experiment;
}

/** Git commit the app was built from, see `vite-plugin.ts`. */
declare const __BUILD_COMMIT__: string;
