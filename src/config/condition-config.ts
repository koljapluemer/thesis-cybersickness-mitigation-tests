// Pure module (no A-Frame): also imported by `vite.config.ts` to validate experiment files.
import { defaultValues, type ParamSpec, type ParamValues } from '../params/param-spec';
import { MITIGATION_IDS, MITIGATION_PARAMS, SCENE_MOTION, type MitigationData, type MitigationId, type SceneId } from '../params/registry';

/**
 * A condition as written in an experiment file or copied from the playground:
 * the scene, its motion and the mitigations. Parameters left out take their
 * defaults; a mitigation left out is off.
 */
export type ConditionConfig = {
  scene: SceneId;
  motion?: ParamValues;
  mitigations?: { [M in MitigationId]?: Partial<MitigationData[M]> };
};

/** A condition with every parameter stated. */
export type ResolvedCondition = {
  scene: SceneId;
  motion: ParamValues;
  mitigations: MitigationData;
};

export function motionParams(scene: SceneId): Record<string, ParamSpec> {
  return SCENE_MOTION[scene].params;
}

/** The only place where defaults are merged in. */
export function resolveCondition(config: ConditionConfig): ResolvedCondition {
  const mitigations = Object.fromEntries(MITIGATION_IDS.map((id) => [
    id,
    { ...defaultValues(MITIGATION_PARAMS[id]), ...config.mitigations?.[id] },
  ])) as MitigationData;

  return {
    scene: config.scene,
    motion: { ...defaultValues(motionParams(config.scene)), ...config.motion },
    mitigations,
  };
}
