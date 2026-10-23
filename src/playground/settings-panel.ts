import { SETTINGS_TARGETS, targetTitle, type Settings, type SettingsTarget } from '../conditions/settings';
import type { ParamSpec, ParamValue } from '../params/param-spec';

type Field = {
  target: SettingsTarget;
  key: string;
  /** Shows the current value and the lock. */
  render(value: ParamValue, locked: boolean): void;
};

function numberField(spec: Extract<ParamSpec, { kind: 'number' }>, onInput: (value: number) => void): [HTMLElement, Field['render']] {
  const wrapper = document.createElement('span');
  const range = document.createElement('input');
  const number = document.createElement('input');
  range.type = 'range';
  number.type = 'number';
  [range, number].forEach((input) => {
    input.min = String(spec.min);
    input.max = String(spec.max);
    input.step = String(spec.step);
  });
  range.addEventListener('input', () => onInput(range.valueAsNumber));
  number.addEventListener('change', () => {
    if (!Number.isNaN(number.valueAsNumber)) {
      onInput(Math.min(spec.max, Math.max(spec.min, number.valueAsNumber)));
    }
    number.blur();
  });
  wrapper.append(range, number);

  if (spec.unit) {
    wrapper.append(spec.unit);
  }

  return [wrapper, (value, locked) => {
    range.valueAsNumber = value as number;
    number.valueAsNumber = value as number;
    range.disabled = locked;
    number.disabled = locked;
  }];
}

function control(spec: ParamSpec, onInput: (value: ParamValue) => void): [HTMLElement, Field['render']] {
  switch (spec.kind) {
    case 'number':
      return numberField(spec, onInput);
    case 'boolean': {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.addEventListener('change', () => {
        onInput(checkbox.checked);
        checkbox.blur();
      });
      return [checkbox, (value, locked) => {
        checkbox.checked = value as boolean;
        checkbox.disabled = locked;
      }];
    }
    case 'enum': {
      const select = document.createElement('select');
      select.append(...spec.options.map((option) => new Option(option, option)));
      select.addEventListener('change', () => {
        onInput(select.value);
        select.blur();
      });
      return [select, (value, locked) => {
        select.value = value as string;
        select.disabled = locked;
      }];
    }
  }
}

/**
 * Desktop settings panel: every parameter of every mitigation and of the
 * scene's motion, generated from the specs, plus a button that copies the
 * current values as an experiment condition. Collapsed by default; disabled
 * while the settings are locked.
 */
export function mountSettingsPanel(container: HTMLElement, settings: Settings): void {
  const panel = document.createElement('aside');
  panel.className = 'settings-panel';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'settings-toggle';
  const body = document.createElement('div');
  body.className = 'settings-body';
  panel.append(toggle, body);
  container.append(panel);

  let open = false;
  const setOpen = (value: boolean) => {
    open = value;
    body.hidden = !open;
    toggle.textContent = open ? 'Hide settings' : 'Settings';
  };
  toggle.addEventListener('click', () => {
    setOpen(!open);
    toggle.blur();
  });
  setOpen(false);

  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy condition JSON';
  copy.title = 'The current values as a condition for an experiment file (doc/experiments.md)';
  copy.addEventListener('click', async () => {
    await navigator.clipboard.writeText(JSON.stringify(settings.config(), null, 2));
    copy.textContent = 'Copied';
    window.setTimeout(() => (copy.textContent = 'Copy condition JSON'), 1500);
    copy.blur();
  });
  body.append(copy);

  const fields: Field[] = SETTINGS_TARGETS.flatMap((target) => {
    const section = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = targetTitle(target, settings.state.condition.scene);
    section.append(legend);
    body.append(section);

    return Object.entries(settings.specs(target)).map(([key, spec]): Field => {
      const label = document.createElement('label');
      const [input, render] = control(spec, (value) => settings.set(target, key, value));
      label.append(key, input);
      section.append(label);
      return { target, key, render };
    });
  });

  const render = () => {
    const { locked } = settings.state;
    fields.forEach(({ target, key, render: renderField }) => renderField(settings.values(target)[key], locked));
  };

  settings.onChange(render);
  render();
}
