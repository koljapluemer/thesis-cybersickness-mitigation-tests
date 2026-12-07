import 'aframe';
import type { Entity, Scene } from 'aframe';
import type { ParamValues } from '../params/param-spec';
import { SCENE_MOTION, type SceneId } from '../params/scene-motion';

/** Static description of the scene, needed to reproduce the rendered views offline. */
export type SceneDescription = {
  /** Scene id, see `SCENES`. */
  id: string;
  /** Models fixed in the world: glTF path (under `public/`) and world matrix of the glTF root, column-major. */
  staticModels: { src: string; matrixWorld: number[] }[];
  /** Models moving with the rig (`rig-fixed`): glTF path and matrix of the glTF root relative to the rig, column-major. */
  rigFixedModels: { src: string; matrixRig: number[] }[];
  /** The component moving the rig and its configuration. */
  motion: { component: string; config: Record<string, unknown> };
};

/** What the session recorder needs from a scene. */
export type SceneRecording<FrameState> = {
  /** Called when a recording starts. */
  describe(): SceneDescription;
  /** Called every recorded frame; logged as the frame's `sceneState`. */
  frameState(): FrameState;
};

/**
 * One test scene. It is chosen once per page load (see `url-selection.ts`),
 * so a scene never needs to tear down or reset anything for another.
 */
export type SceneDefinition<Id extends SceneId, FrameState> = {
  id: Id;
  /** Shown in the scene select. */
  label: string;
  /**
   * WebXR reference space. With `local`, the headset's origin is the head pose
   * at session start, so the camera starts at the rig origin (a seated eye).
   */
  referenceSpaceType: 'local' | 'local-floor';
  /** The entity carrying the scene's motion component (`SCENE_MOTION`), which settings write to. */
  motionSelector: string;
  /**
   * `<a-assets>`, the world and the rig (built with `rigMarkup`), placed inside
   * `<a-scene>`. `motion` holds every tunable parameter of the motion component,
   * see `motionAttribute`.
   */
  markup(motion: ParamValues): string;
  /** Called once the scene has loaded. */
  recording(sceneEl: Scene): SceneRecording<FrameState>;
};

/** The scene's motion component attribute: its fixed properties (paths, scene fitting) and the tunable `motion`. */
export function motionAttribute(scene: SceneId, fixed: Record<string, string | number>, motion: ParamValues): string {
  return `${SCENE_MOTION[scene].component}="${AFRAME.utils.styleParser.stringify({ ...fixed, ...motion })}"`;
}

export function queryEntity(sceneEl: Scene, selector: string): Entity {
  const el = sceneEl.querySelector<Entity>(selector);

  if (!el) {
    throw new Error(`Scene markup has no ${selector}.`);
  }

  return el;
}

export function worldModel(el: Entity, src: string): SceneDescription['staticModels'][number] {
  el.object3D.updateWorldMatrix(true, false);
  return { src, matrixWorld: el.object3D.matrixWorld.toArray() };
}

export function rigModel(el: Entity, rigEl: Entity, src: string): SceneDescription['rigFixedModels'][number] {
  el.object3D.updateWorldMatrix(true, false);
  rigEl.object3D.updateWorldMatrix(true, false);
  const matrixRig = rigEl.object3D.matrixWorld.clone().invert().multiply(el.object3D.matrixWorld);
  return { src, matrixRig: matrixRig.toArray() };
}
