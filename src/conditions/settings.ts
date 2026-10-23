import 'aframe';
import type { Entity, Scene } from 'aframe';
import { motionParams, resolveCondition, type ConditionConfig, type ResolvedCondition } from '../config/condition-config';
import type { Unsubscribe } from '../optical-flow/types';
import { paramError, type ParamSpec, type ParamValue, type ParamValues } from '../params/param-spec';
import { MITIGATION_IDS, MITIGATION_PARAMS, SCENE_MOTION, type MitigationId, type SceneId } from '../params/registry';
import { findPreset, PRESET_IDS, type PresetId } from './presets';

/** A mitigation system, or the scene's motion component. */
export type SettingsTarget = MitigationId | 'motion';

export const SETTINGS_TARGETS: SettingsTarget[] = [...MITIGATION_IDS, 'motion'];

/** Section title of a target in the settings panels. */
export function targetTitle(target: SettingsTarget, scene: SceneId): string {
  return target === 'motion' ? `motion: ${SCENE_MOTION[scene].component}` : target;
}

export type SettingsState = {
  condition: ResolvedCondition;
  /** The preset last applied; null in an experiment. */
  presetId: PresetId | null;
  /** Whether a value was changed since the preset was applied. */
  modified: boolean;
  /** While locked (recording, experiment), nothing can be changed. */
  locked: boolean;
};

/**
 * The live condition: every mitigation's and the motion component's values.
 * The scene is built with the initial values (`buildScene`); every change is
 * written to the mitigation system or the motion entity, which know nothing
 * about settings.
 */
export class Settings {
  private readonly sceneEl: Scene;
  private readonly motionEl: Entity;
  private current: SettingsState;
  private locks = 0;
  private readonly listeners = new Set<(state: SettingsState) => void>();

  constructor(sceneEl: Scene, motionEl: Entity, condition: ResolvedCondition, presetId: PresetId | null) {
    this.sceneEl = sceneEl;
    this.motionEl = motionEl;
    this.current = { condition, presetId, modified: false, locked: false };
  }

  get state(): SettingsState {
    return this.current;
  }

  specs(target: SettingsTarget): Record<string, ParamSpec> {
    return target === 'motion' ? motionParams(this.current.condition.scene) : MITIGATION_PARAMS[target];
  }

  values(target: SettingsTarget): ParamValues {
    const { condition } = this.current;
    return target === 'motion' ? condition.motion : condition.mitigations[target];
  }

  /** Sets every mitigation to the preset, keeping the motion; false while locked. */
  applyPreset(id: PresetId): boolean {
    if (this.locks > 0) {
      return false;
    }

    const { scene, motion } = this.current.condition;
    const condition = resolveCondition({ scene, motion, mitigations: findPreset(id).mitigations });
    this.current = { ...this.current, condition, presetId: id, modified: false };
    MITIGATION_IDS.forEach((target) => this.write(target));
    this.notify();
    return true;
  }

  /** Applies the next preset, wrapping around; false while locked. */
  cycle(): boolean {
    const index = this.current.presetId === null ? -1 : PRESET_IDS.indexOf(this.current.presetId);
    return this.applyPreset(PRESET_IDS[(index + 1) % PRESET_IDS.length]);
  }

  /** Changes one value; false while locked. Throws on a value the parameter does not allow. */
  set(target: SettingsTarget, key: string, value: ParamValue): boolean {
    if (this.locks > 0) {
      return false;
    }

    const spec = this.specs(target)[key];
    const error = spec ? paramError(spec, value) : 'unknown parameter';

    if (error) {
      throw new Error(`${target}.${key}: ${error}`);
    }

    const { condition } = this.current;
    const values = { ...this.values(target), [key]: value };
    this.current = {
      ...this.current,
      condition: target === 'motion'
        ? { ...condition, motion: values }
        : { ...condition, mitigations: { ...condition.mitigations, [target]: values } },
      modified: true,
    };
    this.write(target);
    this.notify();
    return true;
  }

  /** The current values as an experiment condition, every parameter stated. */
  config(): ConditionConfig {
    const { scene, motion, mitigations } = this.current.condition;
    return { scene, motion: { ...motion }, mitigations: structuredClone(mitigations) };
  }

  /** Prevents changes until the returned function is called. */
  lock(): Unsubscribe {
    let released = false;
    this.locks += 1;
    this.update({ locked: true });

    return () => {
      if (released) {
        return;
      }

      released = true;
      this.locks -= 1;
      this.update({ locked: this.locks > 0 });
    };
  }

  /** Called with the new state whenever a value, the preset or the lock changes. */
  onChange(listener: (state: SettingsState) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private write(target: SettingsTarget): void {
    if (target === 'motion') {
      this.motionEl.setAttribute(SCENE_MOTION[this.current.condition.scene].component, { ...this.current.condition.motion });
    } else {
      this.sceneEl.setAttribute(target, AFRAME.utils.styleParser.stringify(this.current.condition.mitigations[target]));
    }
  }

  private update(changes: Partial<SettingsState>): void {
    this.current = { ...this.current, ...changes };
    this.notify();
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener(this.current));
  }
}
