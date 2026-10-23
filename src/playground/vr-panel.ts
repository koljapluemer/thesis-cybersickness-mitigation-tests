import 'aframe';
import type { Scene, System } from 'aframe';
import type { Mesh } from 'three';
import { SETTINGS_TARGETS, targetTitle, type Settings, type SettingsTarget } from '../conditions/settings';
import { findPreset } from '../conditions/presets';
import { UI_LAYER } from '../layers';
import type { ParamSpec, ParamValue } from '../params/param-spec';
import { isStickCaptured, PRIMARY_BUTTON, SECONDARY_BUTTON, setStickCaptured, THUMBSTICK_AXES, xrGamepads, type XrGamepad } from '../xr-gamepad';

const THREE = AFRAME.THREE;

const CANVAS_SIZE = 1024;
const PANEL_SIZE_M = 0.6;
/** In front of and slightly below the eyes, head-locked. */
const PANEL_POSITION = [0, -0.05, -0.8] as const;
const ROW_HEIGHT = 44;
const VISIBLE_ROWS = 18;
const STICK_ON = 0.6;
const STICK_OFF = 0.3;
const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 120;

type Row = { kind: 'header'; target: SettingsTarget } | { kind: 'param'; target: SettingsTarget; key: string };

type StickAxis = { direction: number; nextRepeatMs: number };

function decimals(step: number): number {
  return (String(step).split('.')[1] ?? '').length;
}

/** The value one step up (`direction` 1) or down (−1): clamped numbers, wrapping enums, toggled booleans. */
function stepValue(spec: ParamSpec, value: ParamValue, direction: number): ParamValue {
  switch (spec.kind) {
    case 'number': {
      const next = Math.min(spec.max, Math.max(spec.min, (value as number) + direction * spec.step));
      return Number(next.toFixed(decimals(spec.step)));
    }
    case 'boolean':
      return !value;
    case 'enum': {
      const index = spec.options.indexOf(value as string);
      return spec.options[(index + direction + spec.options.length) % spec.options.length];
    }
  }
}

function formatValue(spec: ParamSpec, value: ParamValue): string {
  switch (spec.kind) {
    case 'number':
      return `${(value as number).toFixed(decimals(spec.step))}${spec.unit ? ` ${spec.unit}` : ''}`;
    case 'boolean':
      return value ? 'on' : 'off';
    case 'enum':
      return value as string;
  }
}

/**
 * The playground's settings in the headset: a head-locked panel drawn on a
 * canvas, on `UI_LAYER` so the optical flow meter never sees it. Left X shows
 * or hides it; while shown, the left stick picks a row (↕) and changes its
 * value (↔), and scene input ignores that stick. Right B applies the next
 * preset whether or not the panel is shown.
 */
class VrSettingsPanel {
  private readonly sceneEl: Scene;
  private readonly settings: Settings;
  private readonly rows: Row[];
  private readonly canvas = document.createElement('canvas');
  private readonly texture: InstanceType<typeof THREE.CanvasTexture>;
  private readonly mesh: Mesh;
  private selected: number;
  private readonly buttonsDown = { toggle: false, cycle: false };
  private readonly vertical: StickAxis = { direction: 0, nextRepeatMs: 0 };
  private readonly horizontal: StickAxis = { direction: 0, nextRepeatMs: 0 };

  constructor(sceneEl: Scene, settings: Settings) {
    this.sceneEl = sceneEl;
    this.settings = settings;
    this.rows = SETTINGS_TARGETS.flatMap((target): Row[] => [
      { kind: 'header', target },
      ...Object.keys(settings.specs(target)).map((key): Row => ({ kind: 'param', target, key })),
    ]);
    this.selected = this.rows.findIndex((row) => row.kind === 'param');

    this.canvas.width = CANVAS_SIZE;
    this.canvas.height = CANVAS_SIZE;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(PANEL_SIZE_M, PANEL_SIZE_M),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false }),
    );
    this.mesh.position.set(...PANEL_POSITION);
    this.mesh.renderOrder = 1000;
    this.mesh.layers.set(UI_LAYER);
    this.mesh.visible = false;

    // Children of the camera follow the head pose in XR as well.
    sceneEl.camera.add(this.mesh);
    sceneEl.camera.layers.enable(UI_LAYER);
    sceneEl.addEventListener('exit-vr', () => this.show(false));
    settings.onChange(() => this.draw());
    this.draw();
  }

  tick(timeMs: number): void {
    const gamepads = xrGamepads(this.sceneEl);
    const left = gamepads.find((pad) => pad.handedness === 'left');
    const right = gamepads.find((pad) => pad.handedness === 'right');

    if (this.pressed(right, SECONDARY_BUTTON, 'cycle')) {
      this.settings.cycle();
    }

    if (this.pressed(left, PRIMARY_BUTTON, 'toggle')) {
      this.show(!this.mesh.visible);
    }

    if (!left || !isStickCaptured('left')) {
      return;
    }

    const move = this.stick(this.vertical, left.gamepad.axes[THUMBSTICK_AXES[1]] ?? 0, timeMs);
    const change = this.stick(this.horizontal, left.gamepad.axes[THUMBSTICK_AXES[0]] ?? 0, timeMs);

    if (move !== 0) {
      this.moveSelection(move);
    }

    if (change !== 0) {
      this.changeValue(change);
    }
  }

  private show(visible: boolean): void {
    this.mesh.visible = visible;
    setStickCaptured('left', visible);
    this.draw();
  }

  /** True in the frame the button went down. */
  private pressed(pad: XrGamepad | undefined, button: number, name: keyof VrSettingsPanel['buttonsDown']): boolean {
    const down = pad?.gamepad.buttons[button]?.pressed ?? false;
    const wasDown = this.buttonsDown[name];
    this.buttonsDown[name] = down;
    return down && !wasDown;
  }

  /** −1, 0 or 1 when the axis fires: once on deflection, then repeating while held. */
  private stick(axis: StickAxis, value: number, timeMs: number): number {
    const direction = Math.abs(value) > STICK_ON ? Math.sign(value) : Math.abs(value) < STICK_OFF ? 0 : axis.direction;

    if (direction === 0 || direction !== axis.direction) {
      axis.direction = direction;
      axis.nextRepeatMs = timeMs + REPEAT_DELAY_MS;
      return direction;
    }

    if (timeMs < axis.nextRepeatMs) {
      return 0;
    }

    axis.nextRepeatMs = timeMs + REPEAT_INTERVAL_MS;
    return direction;
  }

  /** `direction` as on the stick: −1 = pushed forward = up the list. */
  private moveSelection(direction: number): void {
    let index = this.selected;

    do {
      index = (index + direction + this.rows.length) % this.rows.length;
    } while (this.rows[index].kind !== 'param');

    this.selected = index;
    this.draw();
  }

  private changeValue(direction: number): void {
    const row = this.rows[this.selected];

    if (row.kind !== 'param') {
      return;
    }

    const spec = this.settings.specs(row.target)[row.key];
    this.settings.set(row.target, row.key, stepValue(spec, this.settings.values(row.target)[row.key], direction));
  }

  private draw(): void {
    if (!this.mesh.visible) {
      return;
    }

    const context = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    const { presetId, modified, locked } = this.settings.state;
    const width = CANVAS_SIZE;
    const padding = 32;

    context.clearRect(0, 0, width, CANVAS_SIZE);
    context.fillStyle = 'rgb(12 16 24 / 88%)';
    context.beginPath();
    context.roundRect(0, 0, width, CANVAS_SIZE, 32);
    context.fill();

    context.textBaseline = 'middle';
    context.font = 'bold 34px system-ui, sans-serif';
    context.fillStyle = '#ffffff';
    const preset = presetId === null ? 'no preset' : findPreset(presetId).label;
    context.fillText(`${preset}${modified ? ' (modified)' : ''}`, padding, 48);

    if (locked) {
      context.fillStyle = '#ff6b6b';
      context.font = 'bold 28px system-ui, sans-serif';
      context.fillText('Locked while recording', padding, 92);
    }

    const first = Math.max(0, Math.min(this.selected - Math.floor(VISIBLE_ROWS / 2), this.rows.length - VISIBLE_ROWS));
    this.rows.slice(first, first + VISIBLE_ROWS).forEach((row, offset) => {
      const y = 140 + offset * ROW_HEIGHT;
      const index = first + offset;

      if (row.kind === 'header') {
        context.fillStyle = '#7fb8ff';
        context.font = 'bold 26px system-ui, sans-serif';
        context.fillText(targetTitle(row.target, this.settings.state.condition.scene).toUpperCase(), padding, y);
        return;
      }

      const isSelected = index === this.selected;

      if (isSelected) {
        context.fillStyle = 'rgb(255 255 255 / 14%)';
        context.fillRect(padding / 2, y - ROW_HEIGHT / 2, width - padding, ROW_HEIGHT);
      }

      const spec = this.settings.specs(row.target)[row.key];
      const value = formatValue(spec, this.settings.values(row.target)[row.key]);
      context.fillStyle = locked ? '#8a8f98' : '#ffffff';
      context.font = '28px system-ui, sans-serif';
      context.textAlign = 'left';
      context.fillText(`${isSelected ? '▶ ' : '   '}${row.key}`, padding, y);
      context.textAlign = 'right';
      context.fillText(isSelected ? `◂ ${value} ▸` : value, width - padding, y);
      context.textAlign = 'left';
    });

    context.fillStyle = '#b8c0cc';
    context.font = '24px system-ui, sans-serif';
    context.fillText('X: hide   stick ↕: select   stick ↔: change   B: next preset', padding, CANVAS_SIZE - 40);

    this.texture.needsUpdate = true;
  }
}

type VrPanelInternals = System & {
  sceneEl: Scene;
  panel: VrSettingsPanel | null;
};

export type VrPanelSystem = System & {
  /** Creates the panel for the settings; until then the system does nothing. */
  attach(settings: Settings): void;
};

AFRAME.registerSystem('vr-settings-panel', {
  init(this: VrPanelInternals) {
    this.panel = null;
  },

  attach(this: VrPanelInternals, settings: Settings) {
    this.panel = new VrSettingsPanel(this.sceneEl, settings);
  },

  tick(this: VrPanelInternals, time: number) {
    this.panel?.tick(time);
  },
});

export function getVrPanel(sceneEl: Element): VrPanelSystem {
  return (sceneEl as unknown as { systems: Record<string, unknown> }).systems['vr-settings-panel'] as VrPanelSystem;
}
