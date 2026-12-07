import type { Settings } from '../conditions/settings';
import { SCENE_IDS, type SceneId } from '../params/scene-motion';
import { SCENES } from '../scenes/scenes';
import { reloadWithScene } from './url-selection';

/**
 * Desktop select for the test scene. Choosing one reloads the page with it
 * (keeping the preset, not edited values). Disabled while the settings are
 * locked, i.e. while recording.
 */
export function mountSceneSelect(container: HTMLElement, current: SceneId, settings: Settings): void {
  const select = document.createElement('select');
  select.title = 'Test scene (reloads the page)';
  select.append(...SCENE_IDS.map((id) => new Option(SCENES[id].label, id)));
  select.value = current;
  container.append(select);

  select.addEventListener('change', () => {
    select.disabled = true;
    reloadWithScene(select.value as SceneId);
  });

  const render = () => {
    select.disabled = settings.state.locked;
  };

  settings.onChange(render);
  render();
}
