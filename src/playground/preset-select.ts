import { PRESETS, type PresetId } from '../conditions/presets';
import type { Settings } from '../conditions/settings';

/**
 * Desktop select for the preset. Mirrors every change (also from cycling in
 * VR), marks an edited preset as modified and is disabled while locked.
 */
export function mountPresetSelect(container: HTMLElement, settings: Settings): void {
  const select = document.createElement('select');
  select.title = 'Mitigation preset (B on the right controller cycles in VR)';
  const options = PRESETS.map(({ id, label }) => new Option(label, id));
  select.append(...options);
  container.append(select);

  select.addEventListener('change', () => {
    settings.applyPreset(select.value as PresetId);
    // Keys belong to the scene (driving), not to the focused select.
    select.blur();
  });

  const render = () => {
    const { presetId, modified, locked } = settings.state;
    options.forEach((option, index) => {
      option.text = PRESETS[index].label + (option.value === presetId && modified ? ' (modified)' : '');
    });
    select.value = presetId ?? '';
    select.disabled = locked;
  };

  settings.onChange(render);
  render();
}
