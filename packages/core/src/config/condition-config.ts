// Pure module (no A-Frame): also imported by the Vite plugin to validate experiment files.
import type { MitigationRegistry } from '../mitigation';
import { defaultValues, type ParamSpec, type ParamValues } from '../params/param-spec';
import { SCENE_MOTION, type SceneId } from '../params/scene-motion';

/**
 * A condition as written in an experiment file or copied from the playground:
 * the scene, its motion and the mitigations, keyed by id. Parameters left out
 * take their defaults; a mitigation left out is off.
 */
export type ConditionConfig = {
  scene: SceneId;
  motion?: ParamValues;
  mitigations?: Record<string, ParamValues>;
};

/** A condition with every parameter of every registered mitigation stated. */
export type ResolvedCondition = {
  scene: SceneId;
  motion: ParamValues;
  mitigations: Record<string, ParamValues>;
};

export function motionParams(scene: SceneId): Record<string, ParamSpec> {
  return SCENE_MOTION[scene].params;
}

/** The only place where defaults are merged in. The config must be valid (`validateCondition`). */
export function resolveCondition(registry: MitigationRegistry, config: ConditionConfig): ResolvedCondition {
  return {
    scene: config.scene,
    motion: { ...defaultValues(motionParams(config.scene)), ...config.motion },
    mitigations: Object.fromEntries(registry.ids.map((id) => [
      id,
      { ...defaultValues(registry.spec(id).params), ...config.mitigations?.[id] },
    ])),
  };
}
