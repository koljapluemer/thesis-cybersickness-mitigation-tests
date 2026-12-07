/// <reference path="../vite-env.d.ts" />
import 'aframe';
import experiment from 'virtual:experiment';
import { NO_MITIGATION, type Preset } from '../conditions/presets';
import type { Catalog } from '../conditions/settings';
import { validateCondition } from '../config/validate-experiment';
import { startExperiment } from '../experiment/run';
import { MitigationRegistry, type Mitigation } from '../mitigation';
import { startPlayground } from '../playground/run';
import { SCENE_IDS } from '../params/scene-motion';

export type AppOptions = {
  /** In settings panel order. Their modules register their A-Frame systems when imported. */
  mitigations: readonly Mitigation[];
  /** Playground presets, after `NO_MITIGATION`. */
  presets: readonly Preset[];
};

/**
 * Starts the app in `#app`: the experiment it was built for (`EXPERIMENT=…`,
 * see doc/experiments.md, validated by the Vite plugin), otherwise the
 * playground. The presets are validated here, against the same mitigations.
 */
export function startApp(options: AppOptions): Promise<void> {
  const app = document.querySelector<HTMLDivElement>('#app');

  if (!app) {
    throw new Error('App root not found.');
  }

  const registry = new MitigationRegistry(options.mitigations.map((mitigation) => mitigation.spec));
  const presets = [NO_MITIGATION, ...options.presets];
  const presetIds = new Set(presets.map((preset) => preset.id));

  if (presetIds.size !== presets.length) {
    throw new Error(`Preset ids must be unique: ${presets.map((preset) => preset.id).join(', ')}`);
  }

  presets.forEach((preset) => validateCondition(registry, { scene: SCENE_IDS[0], mitigations: preset.mitigations }, `preset ${preset.id}`));

  const catalog: Catalog = { mitigations: options.mitigations, registry, presets };
  return experiment ? startExperiment(app, catalog, experiment) : startPlayground(app, catalog);
}
