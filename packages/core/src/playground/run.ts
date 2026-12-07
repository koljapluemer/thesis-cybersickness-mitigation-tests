import { buildScene } from '../app/build-scene';
import { mountCreditsButton } from '../app/credits';
import { resolveCondition } from '../config/condition-config';
import { findPreset, type Catalog } from '../conditions/settings';
import { mountRecordingButton } from '../recording-button';
import { mountPresetSelect } from './preset-select';
import { mountSceneSelect } from './scene-select';
import { mountSettingsPanel } from './settings-panel';
import { readSelection, writeSelection } from './url-selection';
import { getVrPanel } from './vr-panel';

/**
 * The playground: scene and preset from the URL, every value editable on the
 * desktop panel and in the headset, recordings on demand.
 */
export async function startPlayground(app: HTMLElement, catalog: Catalog): Promise<void> {
  const selection = readSelection(catalog.presets.map((preset) => preset.id));
  const condition = resolveCondition(catalog.registry, { scene: selection.scene, mitigations: findPreset(catalog, selection.preset).mitigations });
  const { sceneEl, settings, recorder } = await buildScene(app, catalog, condition, selection.preset, ({ state }) => ({
    mode: 'playground',
    presetId: state.presetId,
    modified: state.modified,
  }));

  mountRecordingButton(app, recorder);
  mountSettingsPanel(app, settings);
  getVrPanel(sceneEl).attach(settings);

  const selects = document.createElement('div');
  selects.className = 'selects';
  app.append(selects);
  mountSceneSelect(selects, selection.scene, settings);
  mountPresetSelect(selects, settings);
  mountCreditsButton(selects);
  settings.onChange((state) => {
    if (state.presetId !== null) {
      writeSelection({ preset: state.presetId });
    }
  });
}
