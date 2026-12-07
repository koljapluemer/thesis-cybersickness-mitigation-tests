// Pure module (no A-Frame): run by the Vite plugin, so an invalid experiment file fails the build.
import type { MitigationRegistry } from '../mitigation';
import { paramError, type ParamSpec } from '../params/param-spec';
import { SCENE_IDS, type SceneId } from '../params/scene-motion';
import { motionParams, type ConditionConfig } from './condition-config';
import { CONDITION_KEY_PATTERN, ID_PATTERN, type Experiment } from './experiment';

type Errors = string[];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function known(names: readonly string[]): string {
  return names.join(', ');
}

/** Checks that `value` is an object with only `allowed` keys; returns it or null. */
function checkObject(value: unknown, path: string, allowed: readonly string[], errors: Errors): Record<string, unknown> | null {
  if (!isObject(value)) {
    errors.push(`${path}: must be an object`);
    return null;
  }

  Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .forEach((key) => errors.push(`${path}.${key}: unknown key (known: ${known(allowed)})`));
  return value;
}

function checkParams(value: unknown, path: string, specs: Record<string, ParamSpec>, errors: Errors): void {
  const params = checkObject(value, path, Object.keys(specs), errors);

  Object.entries(params ?? {})
    .filter(([key]) => key in specs)
    .forEach(([key, param]) => {
      const error = paramError(specs[key], param);

      if (error) {
        errors.push(`${path}.${key}: ${error}`);
      }
    });
}

function checkCondition(registry: MitigationRegistry, value: unknown, path: string, errors: Errors): void {
  const condition = checkObject(value, path, ['scene', 'motion', 'mitigations'], errors);

  if (!condition) {
    return;
  }

  const scene = condition.scene;

  if (typeof scene !== 'string' || !SCENE_IDS.includes(scene as SceneId)) {
    errors.push(`${path}.scene: must be one of ${known(SCENE_IDS)}, got ${JSON.stringify(scene)}`);
  } else if (condition.motion !== undefined) {
    checkParams(condition.motion, `${path}.motion`, motionParams(scene as SceneId), errors);
  }

  if (condition.mitigations === undefined) {
    return;
  }

  const mitigations = checkObject(condition.mitigations, `${path}.mitigations`, registry.ids, errors);

  registry.ids
    .filter((id) => mitigations?.[id] !== undefined)
    .forEach((id) => checkParams(mitigations?.[id], `${path}.mitigations.${id}`, registry.spec(id).params, errors));
}

function fail(source: string, errors: Errors): void {
  if (errors.length > 0) {
    throw new Error(`Invalid ${source}:\n${errors.map((error) => `  - ${error}`).join('\n')}`);
  }
}

/** Throws listing every problem of the condition (a playground preset, for instance). */
export function validateCondition(registry: MitigationRegistry, value: unknown, source: string): ConditionConfig {
  const errors: Errors = [];
  checkCondition(registry, value, 'condition', errors);
  fail(source, errors);
  return value as ConditionConfig;
}

/** Returns the experiment, or throws listing every problem in it. */
export function validateExperiment(registry: MitigationRegistry, value: unknown, source: string): Experiment {
  const errors: Errors = [];
  const experiment = checkObject(value, 'experiment', ['id', 'conditions'], errors);

  if (experiment) {
    if (typeof experiment.id !== 'string' || !ID_PATTERN.test(experiment.id)) {
      errors.push(`experiment.id: must match ${ID_PATTERN}, got ${JSON.stringify(experiment.id)}`);
    }

    const conditions = experiment.conditions;

    if (!isObject(conditions)) {
      errors.push('experiment.conditions: must be an object');
    } else if (Object.keys(conditions).length === 0) {
      errors.push('experiment.conditions: needs at least one condition');
    }

    Object.entries(isObject(conditions) ? conditions : {}).forEach(([key, condition]) => {
      if (!CONDITION_KEY_PATTERN.test(key)) {
        errors.push(`experiment.conditions.${key}: key must match ${CONDITION_KEY_PATTERN}`);
      }

      checkCondition(registry, condition, `experiment.conditions.${key}`, errors);
    });
  }

  fail(`experiment ${source}`, errors);
  return value as Experiment;
}
